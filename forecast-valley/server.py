"""Runs the website and connects it to the real Grace and coach in ../grace.

On your own computer:  uv run --project ../grace python server.py
It uses the key in ../grace/.env, or asks for one on the page.

Online (PUBLIC=1):  every visitor brings their own Claude API key. It arrives with each request, is used for that
request, and is never saved or logged. Each visitor sees only the reports they added.
"""

import base64
import binascii
import hashlib
import json
import os
import re
import secrets
import shutil
import sys
import time
from functools import partial
from http.cookies import CookieError, SimpleCookie
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from collections import defaultdict
from threading import BoundedSemaphore, Lock
from urllib.parse import parse_qs, urlsplit

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / "grace"))

import anthropic  # noqa: E402
import ask_report  # noqa: E402
import coach  # noqa: E402
import learn  # noqa: E402
from claude import MODEL, AnswerError, make_client  # noqa: E402
from compare import compare  # noqa: E402
from practice import answer, forecast_for, help_with, listen  # noqa: E402
from cite import page_image  # noqa: E402
from pages import pages_of, with_numbers  # noqa: E402
from brief import brief_for, find_places, no_lean_note  # noqa: E402
from forecast import make_cases, make_forecast, terms_for  # noqa: E402
from reader import VERSION, read_report  # noqa: E402
from terms import TERMS, find_terms  # noqa: E402

PUBLIC = os.environ.get("PUBLIC") == "1"
PORT = int(os.environ.get("PORT", 8792))
SITE = os.environ.get("RENDER_EXTERNAL_HOSTNAME", "")  # Render sets this to the site's own address
MAX_WORDS = 600  # characters in one explanation or question
REPORTS = HERE / "reports"  # uploaded reports and what was read from them, on this computer only
KINDS = {"application/pdf": ".pdf", "image/png": ".png", "image/jpeg": ".jpg", "text/plain": ".txt"}
MAX_REPORT = 20_000_000  # bytes
REREAD = defaultdict(Lock)  # one lock for each report, so nobody pays twice for the same one and nobody waits for another
READING = BoundedSemaphore(2)  # online, only this many reports are read at once: the server is small
KEEP = 6 * 3600  # seconds an online visitor's reports are kept
MAX_SAVED = 10  # reports one online visitor can keep
A_KEY = re.compile(r"sk-ant-[A-Za-z0-9_\-]{10}")  # a key pasted where words belong
GONE = "That report is no longer here. Please upload it again."
NEED_KEY = "Add your Claude API key first. The button is at the top of the page."
PAGE_FILES = {".html", ".css", ".js", ".txt", ".png"}  # never serve this file or anything private


class KeyProblem(Exception):
    """There is no key, or it can't be one. The page opens the key box."""


def client_for(key: str | None) -> anthropic.Anthropic:
    """The visitor's own key, if they sent one. The key in .env is only ever used on the owner's computer."""
    if key:
        if not re.fullmatch(r"sk-ant-[A-Za-z0-9_\-]{20,300}", key) or key.startswith("sk-ant-admin"):
            raise KeyProblem("That doesn't look like a Claude API key. It should start with sk-ant-api.")
        return anthropic.Anthropic(api_key=key, base_url="https://api.anthropic.com")  # the key goes nowhere else
    if PUBLIC:
        raise KeyProblem(NEED_KEY)
    try:
        return make_client()
    except SystemExit as error:
        raise KeyProblem(NEED_KEY) from error


def explain_failure(error: Exception) -> tuple[int, str]:
    """What to tell the visitor when Claude says no."""
    if isinstance(error, anthropic.AuthenticationError):
        return 401, "Claude didn't accept that key. Check it, or make a new one."
    if isinstance(error, anthropic.PermissionDeniedError):
        return 401, "That key isn't allowed to use this model."
    if isinstance(error, anthropic.RateLimitError):
        return 429, "Your Claude account has reached its limit for now. Wait a minute, then try again."
    if isinstance(error, anthropic.APIStatusError) and (error.status_code == 402 or "credit balance" in str(error).lower()):
        return 402, "Your Claude account has no credit left. Add some in the Claude Console, then try again."
    return 502, "The connection to Claude didn't work this time. Your words are still here, so please try again."


def clear_old() -> None:
    """Online, delete what visitors added once it is old."""
    for shelf in REPORTS.glob("visitor-*"):
        try:
            if time.time() - shelf.stat().st_mtime > KEEP:
                shutil.rmtree(shelf)
        except FileNotFoundError:
            pass  # another request got there first


def text(value) -> str:
    if not isinstance(value, str) or not value.strip():
        raise ValueError("Please write something first.")
    if len(value) > MAX_WORDS:
        raise ValueError(f"Please keep it under {MAX_WORDS} characters.")
    if A_KEY.search(value):
        raise ValueError("That looks like an API key. Please delete it from your message.")
    return value.strip()


def kept(report_id, end: str, shelf: Path) -> Path:
    """Where one file about a report is: the original (.pdf), the quick look (.about), the rain forecast (.json) or the
    main points (.points). Refuses anything that is not a report's id, so it can't point outside the shelf."""
    if not isinstance(report_id, str) or not re.fullmatch(r"[0-9a-f]{16}", report_id):
        raise ValueError(GONE)
    return shelf / f"{report_id}{end}"


def save(path: Path, what: dict) -> None:
    """Swapped in whole, so nobody reads half a file."""
    path.parent.mkdir(parents=True, exist_ok=True)
    fresh = path.with_suffix(f"{path.suffix}.new")
    fresh.write_text(json.dumps(what, ensure_ascii=False, indent=2))
    fresh.replace(path)


def load_report(report_id, shelf: Path) -> dict:
    saved = kept(report_id, ".json", shelf)
    if not saved.exists():
        raise ValueError(GONE)
    report = json.loads(saved.read_text())
    if report.get("version") == VERSION:
        return report
    with REREAD[saved]:
        report = json.loads(saved.read_text())  # someone else may have just finished it
        if report.get("version") == VERSION:
            return report
        if PUBLIC:  # never use the owner's key for a visitor
            raise ValueError("That report is out of date. Please upload it again.")
        # The reader has improved since this was saved, so read the kept original again.
        try:
            kind = report["kind"]
            report = read_report(kept(report_id, KINDS[kind], shelf).read_bytes(), kind, make_client()) | {"kind": kind}
        except (AnswerError, anthropic.APIError, SystemExit) as error:
            print(f"Reading {report_id} again failed: {type(error).__name__}" + ("" if PUBLIC else f": {error}"), file=sys.stderr)
            raise ValueError("That report could not be read this time. Please try again.") from error
        save(saved, report)
        return report


def is_current(path: Path) -> bool:
    return json.loads(path.read_text()).get("version") == VERSION


def chosen(body: dict, shelf: Path) -> dict:
    """The forecast being practised: a place in an uploaded report, or the practice example."""
    if not body.get("report"):
        return coach.FORECAST
    report, place = load_report(body["report"], shelf), body.get("place")
    if not isinstance(place, int) or not 0 <= place < len(report["places"]):
        raise ValueError("That place is not in the report.")
    area = body.get("area")
    return forecast_for(report, place, area[:80] if isinstance(area, str) else "")


def about(report_id, shelf: Path) -> dict:
    """What the report is, from the quick look. Older reports were read before there was one, so use what was read then."""
    for path in (kept(report_id, ".about", shelf), kept(report_id, ".json", shelf)):
        if path.exists():
            break
    else:
        raise ValueError(GONE)
    known = json.loads(path.read_text())
    if path.suffix == ".json":
        text = known.get("text", "")
        known = {"kind": known["kind"], "what": "", "title": known.get("title", ""), "issued_by": known.get("issued_by", ""), "issued": known.get("issued", ""),
                 "period": known.get("period", ""), "covers": "", "topics": [], "questions": [], "rain_forecast": True,
                 "over": bool(known.get("places")) and all(p.get("season_over") for p in known["places"]),
                 "pages": text.count("[Page ") if known["kind"] == "application/pdf" else 0, "text": text}
    return known


def about_page(report_id: str, shelf: Path) -> dict:
    """The same, for the page: without the full text, and saying whether practice is ready."""
    return {k: v for k, v in about(report_id, shelf).items() if k != "text"} | {
        "id": report_id, "ready": kept(report_id, ".json", shelf).exists()}


def named_or_new(body: dict, shelf: Path) -> tuple[str, str, bytes]:
    """The id, kind and bytes of a report that is already here, or of a new file."""
    if body.get("report"):
        report_id, kind = body["report"], about(body["report"], shelf)["kind"]
        return report_id, kind, kept(report_id, KINDS[kind], shelf).read_bytes()
    kind, data = file_in(body)
    return hashlib.sha256(data).hexdigest()[:16], kind, data


def keep_original(report_id: str, kind: str, data: bytes, shelf: Path) -> None:
    shelf.mkdir(parents=True, exist_ok=True)
    kept(report_id, KINDS[kind], shelf).write_bytes(data)


def open_report(body: dict, client, shelf: Path) -> dict:
    """Keep a new file and take a quick look at it, so the advisor can say whether it is the right one."""
    report_id, kind, data = named_or_new(body, shelf)
    look = kept(report_id, ".about", shelf)
    with REREAD[look]:  # the same file sent twice at once is only paid for once
        if not kept(report_id, KINDS[kind], shelf).exists():
            make_room(shelf)
        if not look.exists() or "intro" not in about(report_id, shelf):  # a report saved before there were descriptions gets one
            found = ask_report.look(data, kind, client)
            keep_original(report_id, kind, data, shelf)
            save(look, found | {"what": found["kind"], "kind": kind})
    return about_page(report_id, shelf)


def whole(report_id: str, known: dict, shelf: Path) -> tuple[str, bytes | None]:
    """All the report's words, and its file, as some of its pages may be pictures. Read afresh, as older saved text can lack lines."""
    file = kept(report_id, KINDS[known["kind"]], shelf)
    if not file.exists():
        return known["text"], None
    data = file.read_bytes()
    return with_numbers(pages_of(data, known["kind"])), data


def question(body: dict, client, shelf: Path) -> dict:
    """Answer from the whole report. No place is needed."""
    asked, known, earlier = text(body.get("question")), about(body.get("report"), shelf), body.get("earlier")
    earlier = [{k: x[k][:MAX_WORDS] for k in ("question", "short")} for x in (earlier if isinstance(earlier, list) else [])[-3:]
               if isinstance(x, dict) and isinstance(x.get("question"), str) and isinstance(x.get("short"), str)]
    words, data = whole(body["report"], known, shelf)
    return ask_report.ask(asked, client, words, data, known["kind"], earlier)


def points(body: dict, client, shelf: Path) -> dict:
    """The main points to learn. They are made once for each report, then kept."""
    known, saved = about(body.get("report"), shelf), kept(body.get("report"), ".points", shelf)
    with REREAD[saved]:
        made = json.loads(saved.read_text()) if saved.exists() else {}
        if made.get("version") != learn.VERSION:
            words, data = whole(body["report"], known, shelf)
            made = {"version": learn.VERSION, "points": learn.main_points(client, words, data, known["kind"])}
            save(saved, made)
    return {"points": made["points"]}


def say(body: dict, client, shelf: Path) -> dict:
    """Explain one of those points to Grace."""
    said, at, saved = text(body.get("explanation")), body.get("point"), kept(body.get("report"), ".points", shelf)
    about(body.get("report"), shelf)  # says so if the report has been deleted
    made = json.loads(saved.read_text())["points"] if saved.exists() else []
    if type(at) is not int or not 0 <= at < len(made):
        raise ValueError("That point is no longer here. Please open the report again.")
    return learn.practise(said, made[at], client)


def make_room(shelf: Path) -> None:
    if PUBLIC:
        clear_old()
        if len({p.name.split(".")[0] for p in shelf.glob("*")}) >= MAX_SAVED:
            raise ValueError(f"You can keep {MAX_SAVED} reports here. They are deleted after a few hours.")


def file_in(body: dict) -> tuple[str, bytes]:
    """The file someone sent, checked."""
    kind = body.get("kind")
    if kind not in KINDS:
        raise ValueError("Please use a PDF, a PNG or JPG picture, or a text file.")
    try:
        data = base64.b64decode(body.get("data") or "", validate=True)
    except (binascii.Error, TypeError) as error:
        raise ValueError("That file could not be read.") from error
    if not data.strip():
        raise ValueError("That file is empty.")
    if kind == "text/plain" and A_KEY.search(data.decode("utf-8", "ignore")):
        raise ValueError("That text has an API key in it. Please delete the key first.")
    return kind, data


def upload(body: dict, client, shelf: Path) -> dict:
    """Read the rain forecast in a report once, check it, and keep it. The same file is never paid for twice."""
    report_id, kind, data = named_or_new(body, shelf)
    saved = kept(report_id, ".json", shelf)
    with REREAD[saved]:
        if not saved.exists() or not is_current(saved):
            if not kept(report_id, KINDS[kind], shelf).exists():
                make_room(shelf)
            report = read_report(data, kind, client) | {"kind": kind}
            keep_original(report_id, kind, data, shelf)
            save(saved, report)
    return summary(report_id, shelf)


def summary(report_id: str, shelf: Path) -> dict:
    report = {k: v for k, v in load_report(report_id, shelf).items() if k != "text"}  # the page never needs the full text
    return report | {"id": report_id, "places": [p | {"short": make_forecast(report, p)["short"]} for p in report["places"]]}


def reports(shelf: Path) -> dict:
    """Names only. A report is read again, if it needs it, when someone opens it."""
    ids = dict.fromkeys(p.stem for p in sorted([*shelf.glob("*.json"), *shelf.glob("*.about")], key=lambda p: p.stat().st_mtime))
    return {"reports": [{"id": i} | {k: r.get(k, "") for k in ("title", "period", "issued_by")} for i in ids for r in [about(i, shelf)]]}


def explain(body: dict, client, shelf: Path) -> dict:
    """Grace hears the advisor's words and nothing else, while a fact check compares them with the report."""
    said, forecast = text(body.get("explanation")), chosen(body, shelf)
    return listen(said, client, forecast)


def correct(body: dict, client, shelf: Path) -> dict:
    return help_with(text(body.get("explanation")), body.get("answer"), client, chosen(body, shelf)) or {}


def ask(body: dict, client, shelf: Path) -> dict:
    return answer(text(body.get("question")), client, chosen(body, shelf))


def check_key(body: dict, client, shelf: Path) -> dict:
    """Ask Claude about the model. It costs nothing, and fails if the key doesn't work."""
    client.models.retrieve(MODEL)
    return {"ok": True}


def report_library(report_id: str, place: int, area: str, shelf: Path) -> dict:
    report, forecast = load_report(report_id, shelf), chosen({"report": report_id, "place": place, "area": area}, shelf)
    return {
        "forecast": {k: forecast[k] for k in ("source", "place", "period", "checked", "shares", "n", "counts", "three")}
        | {"text": forecast["forecast_text"], "meaning": forecast["answer_key"]["plain_meaning"], "expects": forecast["answer_key"]["expects"], "also": forecast["answer_key"].get("also", [])},
        "brief": brief_for(report, place, area[:80]),
        "terms": [t | {"in_report": True} for t in terms_for(forecast["forecast_text"], forecast)],
        "cases": make_cases(forecast),
        "report": summary(report_id, shelf),
    }


def library() -> dict:
    """What the lessons teach from: the report, the hard words, the test cases and Grace's saved answers."""
    grace = HERE.parent / "grace"
    forecast = coach.FORECAST
    here = {t["term"] for t in find_terms(forecast["forecast_text"])}
    tests = json.loads((grace / "test_cases.json").read_text())
    saved: dict[str, list] = {}
    # Later runs replace earlier ones. Only finished answers count.
    for path in sorted((grace / "results").glob("step2-*.json")):
        run: dict[str, list] = {}
        for record in json.loads(path.read_text())["records"]:
            if record.get("answer"):
                run.setdefault(record["id"], []).append((record["explanation"], record["answer"]))
        saved |= run

    def heard(case: dict) -> dict | None:
        answers = [a for said, a in saved.get(case["id"], []) if said == case["explanation"]]
        if not answers:
            return None
        right = [compare(a["expects"], a["how_sure"], coach.KEY) == "match" for a in answers]
        first = answers[0]
        return {"expects": first["expects"], "how_sure": first["how_sure"], "reply": first["reply"],
                "understood": right[0], "right": sum(right), "runs": len(right)}

    return {
        "forecast": {"text": forecast["forecast_text"], "source": "Sample forecast written for this demo.", "meaning": coach.KEY["plain_meaning"],
                     "expects": coach.KEY["expects"], "shares": [70, 0, 30], "n": 10, "counts": [7, 0, 3], "three": False},
        "terms": [{k: t[k] for k in ("term", "meaning", "say_instead", "watch_out")} | {"in_report": t["term"] in here} for t in TERMS],
        "cases": [{k: c.get(k) for k in ("id", "label", "explanation", "why")} | {"grace": heard(c)} for c in tests["cases"]],
    }


# What the page can read. Each gives data, or a file as its type and bytes.

def read_status(query: dict, shelf: Path) -> dict:
    """Does the page need to ask for a key?"""
    try:
        client_for(None)
        return {"needs_key": False}
    except KeyProblem:
        return {"needs_key": True}


def read_library(query: dict, shelf: Path) -> dict:
    return report_library(query["report"], int(query.get("place", 0)), query.get("area", ""), shelf) if query.get("report") else library()


def read_places(query: dict, shelf: Path) -> dict:
    report, words = load_report(query.get("report"), shelf), query.get("words", "")[:80]
    if A_KEY.search(words):
        raise ValueError("That looks like an API key. Please type a place instead.")
    return {"places": find_places(report, words), "note": no_lean_note(report, words)}


def read_page(query: dict, shelf: Path) -> tuple[str, bytes]:
    """The report's real page, with the quoted words in yellow."""
    pdf = kept(query.get("report"), ".pdf", shelf)
    about(query.get("report"), shelf)  # says so if the report has been deleted
    if not pdf.exists():
        raise ValueError("This report has no pages to show.")
    return "image/png", page_image(pdf.read_bytes(), int(query["page"]), query.get("quote", "")[:3000])[0]


def read_original(query: dict, shelf: Path) -> tuple[str, bytes]:
    kind = about(query.get("report"), shelf)["kind"]
    return kind + ("; charset=utf-8" if kind == "text/plain" else ""), kept(query["report"], KINDS[kind], shelf).read_bytes()


READS = {"/api/status": read_status, "/api/library": read_library, "/api/find": read_places, "/api/page": read_page, "/api/original": read_original,
         "/api/about": lambda query, shelf: about_page(query.get("report"), shelf), "/api/reports": lambda query, shelf: reports(shelf)}
PAGES = {"/", "/healthz"} | {
    "/" + p.relative_to(HERE).as_posix() for p in HERE.rglob("*") if p.suffix in PAGE_FILES and not p.is_relative_to(REPORTS)}
ROUTES = {"/api/explain": explain, "/api/coach": correct, "/api/ask": ask, "/api/open": open_report, "/api/question": question, "/api/points": points, "/api/say": say, "/api/report": upload, "/api/key": check_key}
TAKE_FILES = (upload, open_report)


def page_rules() -> str:
    """What the page may load. It can only send data back to this site, so a visitor's key can't leak elsewhere."""
    inline = re.findall(r"<script type=\"importmap\">(.*?)</script>", (HERE / "index.html").read_text(), re.S)
    hashes = " ".join(f"'sha256-{base64.b64encode(hashlib.sha256(s.encode()).digest()).decode()}'" for s in inline)
    return (f"default-src 'self'; script-src 'self' {hashes}; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; "
            "font-src https://fonts.gstatic.com; img-src 'self' data: blob:; connect-src 'self'; object-src 'none'; "
            "base-uri 'none'; form-action 'self'; frame-ancestors 'none'")


RULES = page_rules()


class Handler(SimpleHTTPRequestHandler):
    new_visitor = None

    def is_ours(self) -> bool:
        """Refuse other websites, so they can't use this server from someone's browser."""
        origin = self.headers.get("Origin")
        if PUBLIC:
            return self.headers.get("Host") == SITE and origin in (None, f"https://{SITE}")
        hosts = {f"localhost:{PORT}", f"127.0.0.1:{PORT}"}
        return self.headers.get("Host") in hosts and (origin is None or origin.removeprefix("http://") in hosts)

    def shelf(self) -> Path:
        """Where this visitor's reports are kept. Online, a random cookie tells visitors apart."""
        if not PUBLIC:
            return REPORTS
        try:
            cookie = SimpleCookie(self.headers.get("Cookie", "")).get("visitor")
        except CookieError:
            cookie = None
        visitor = cookie.value if cookie and re.fullmatch(r"[A-Za-z0-9_\-]{43}", cookie.value) else None
        if visitor is None:
            visitor = self.new_visitor = secrets.token_urlsafe(32)
        return REPORTS / f"visitor-{hashlib.sha256(visitor.encode()).hexdigest()[:32]}"

    def log_message(self, form, *args):
        """Online, log only which page was asked for, never what someone typed. An address we don't know could hold anything."""
        if not PUBLIC:
            super().log_message(form, *args)
        elif form.startswith('"%s"'):
            path = urlsplit(getattr(self, "path", "")).path
            known = path in PAGES or path in READS or path in ROUTES
            print(self.command if known and self.command in {"GET", "HEAD", "POST"} else "?", path if known else "(unknown address)", *args[1:2], file=sys.stderr)

    def do_GET(self):
        url = urlsplit(self.path)
        if url.path == "/healthz":  # Render asks this to see if the site is up
            return self.reply(200, {"ok": True})
        if url.path.startswith("/api/") and self.is_ours():
            return self.get_data(url.path, {k: v[0] for k, v in parse_qs(url.query).items()})
        path = Path(self.translate_path(self.path))
        if path.is_relative_to(REPORTS) or not self.is_ours() or not (path == HERE or path.suffix in PAGE_FILES):
            return self.send_error(404)
        super().do_GET()

    do_HEAD = do_GET

    def get_data(self, route: str, query: dict):
        try:
            if route not in READS:
                raise KeyError(route)
            found = READS[route](query, self.shelf())
        except (KeyError, ValueError, OSError) as error:
            return self.reply(404, {"error": str(error) if isinstance(error, ValueError) else "Not found."})
        if isinstance(found, dict):
            return self.reply(200, found)
        kind, data = found
        self.send_response(200)
        self.send_header("Content-Type", kind)
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def do_POST(self):
        route = ROUTES.get(self.path)
        if route is None or not self.is_ours() or self.headers.get("Content-Type") != "application/json":
            return self.reply(404, {"error": "Not found."})
        shelf, busy, client, theirs = self.shelf(), False, None, self.headers.get("X-Claude-Key")
        try:
            client = client_for(theirs)  # before the file, so nothing big is read without a key
            if PUBLIC and route in TAKE_FILES:
                busy = READING.acquire(timeout=60)
                if not busy:
                    raise ValueError("Other people are adding reports right now. Please try again in a minute.")
            size = int(self.headers.get("Content-Length", 0))
            if size > (MAX_REPORT * 4 // 3 + 1000 if route in TAKE_FILES else 20_000):
                self.close_connection = True
                raise ValueError("That file is over 20 MB." if route in TAKE_FILES else "That is too long.")
            body = json.loads(self.rfile.read(size))
            if not isinstance(body, dict):
                raise ValueError("Please write something first.")
            self.reply(200, route(body, client, shelf))
        except KeyProblem as error:
            self.close_connection = True
            size = int(self.headers.get("Content-Length") or 0)
            if size <= 20_000:  # finish reading a small request, so the answer arrives cleanly
                self.rfile.read(size)
            self.reply(401, {"error": str(error), "key": True})
        except json.JSONDecodeError:
            self.reply(400, {"error": "That didn't look right. Please try again."})
        except ValueError as error:  # also covers bad JSON and a badly filled form
            self.reply(400, {"error": str(error) if len(str(error)) < 90 else "That didn't look right. Please try again."})
        except (AnswerError, anthropic.APIError) as error:
            print(f"{self.path} failed: {type(error).__name__}" + ("" if PUBLIC else f": {error}"), file=sys.stderr)
            status, message = explain_failure(error)
            self.reply(status, {"error": message, "key": status == 401})
        finally:
            if busy:
                READING.release()
            if theirs and client:
                client.close()  # nothing keeps the visitor's key once they have their answer

    def reply(self, status: int, data: dict):
        out = json.dumps(data).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(out)))
        self.end_headers()
        self.wfile.write(out)

    def end_headers(self):
        self.send_header("Cache-Control", "no-cache")
        self.send_header("Content-Security-Policy", RULES)
        self.send_header("Referrer-Policy", "strict-origin-when-cross-origin")
        self.send_header("X-Content-Type-Options", "nosniff")
        if PUBLIC:
            self.send_header("Strict-Transport-Security", "max-age=31536000")  # never send a key unencrypted
        if self.new_visitor:
            self.send_header("Set-Cookie", f"visitor={self.new_visitor}; Path=/; Max-Age={KEEP}; HttpOnly; Secure; SameSite=Lax")
        super().end_headers()


class Site(ThreadingHTTPServer):
    def handle_error(self, request, client_address):
        """Online, note only what kind of error it was. The details could hold something private."""
        if not PUBLIC:
            return super().handle_error(request, client_address)
        print(f"Request failed: {type(sys.exc_info()[1]).__name__}", file=sys.stderr)


if __name__ == "__main__":
    if PUBLIC and not SITE:
        raise SystemExit("Set RENDER_EXTERNAL_HOSTNAME to this site's address, such as my-site.onrender.com")
    print(f"Open https://{SITE}" if PUBLIC else f"Open http://localhost:{PORT}")
    Site(("0.0.0.0" if PUBLIC else "127.0.0.1", PORT), partial(Handler, directory=str(HERE))).serve_forever()
