"""Checks the website's server for free: nothing here calls Claude.

Run it from the project folder:  uv run --project grace pytest forecast-valley
"""

import base64
import http.client
import json
import re
import sys
import threading
import time
from concurrent.futures import ThreadPoolExecutor
from functools import partial
from pathlib import Path
from types import SimpleNamespace

import anthropic
import httpx2 as httpx
import pytest

sys.path.insert(0, str(Path(__file__).parent))
import server  # noqa: E402

SITE = "grace.example.com"
KEY = "sk-ant-api03-" + "x" * 40  # made up
REPORT = {"version": server.VERSION, "kind": "text/plain", "title": "Outlook", "period": "March 2027", "issued_by": "Met", "places": []}


@pytest.fixture
def ask(tmp_path, monkeypatch):
    """A public server with an empty store. ask() sends one request, as a browser would."""
    monkeypatch.setattr(server, "PUBLIC", True)
    monkeypatch.setattr(server, "SITE", SITE)
    monkeypatch.setattr(server, "REPORTS", tmp_path)
    web = server.Site(("127.0.0.1", 0), partial(server.Handler, directory=str(server.HERE)))
    threading.Thread(target=web.serve_forever, daemon=True).start()

    def send(path, body=None, **headers):
        line = http.client.HTTPConnection("127.0.0.1", web.server_port, timeout=10)
        sent = {"Host": SITE} | ({"Content-Type": "application/json"} if body is not None else {}) | {k.replace("_", "-"): v for k, v in headers.items()}
        line.request("GET" if body is None else "POST", path, None if body is None else json.dumps(body), sent)
        got = line.getresponse()
        return SimpleNamespace(status=got.status, headers=got.headers, body=got.read())

    yield send
    web.shutdown()
    web.server_close()


def visitor(ask) -> str:
    return re.match(r"visitor=[^;]+", ask("/api/reports").headers["Set-Cookie"])[0]


def test_online_nothing_runs_without_the_visitors_own_key(ask, monkeypatch):
    monkeypatch.setattr(server, "make_client", lambda: pytest.fail("used the owner's key"))
    for path in server.ROUTES:
        got = ask(path, {"explanation": "It may be dry.", "question": "Why?"})
        assert got.status == 401 and json.loads(got.body)["key"]
    assert json.loads(ask("/api/status").body) == {"needs_key": True}


def test_the_visitors_key_is_the_one_used(ask, monkeypatch):
    used = []
    monkeypatch.setitem(server.ROUTES, "/api/ask", lambda body, client, shelf: used.append(client.api_key) or {"answer": "ok"})
    assert ask("/api/ask", {"question": "Why?"}, X_Claude_Key=KEY).status == 200
    assert used == [KEY]


@pytest.mark.parametrize("bad", ["hello", "sk-ant-admin01-" + "x" * 40, "sk-ant-x"])
def test_things_that_are_not_api_keys_are_refused(ask, bad):
    assert ask("/api/key", {}, X_Claude_Key=bad).status == 401


def test_the_key_is_never_logged_or_saved(ask, monkeypatch, capfd, tmp_path):
    def fail(body, client, shelf):
        raise anthropic.APIConnectionError(message=f"broken {client.api_key}", request=httpx.Request("POST", "https://x"))
    monkeypatch.setitem(server.ROUTES, "/api/ask", fail)
    got = ask("/api/ask", {"question": "my private words"}, X_Claude_Key=KEY)
    ask("/api/find?report=0&words=my-private-county")
    seen = "".join(capfd.readouterr())
    assert got.status == 502 and "/api/ask" in seen
    assert KEY not in seen + got.body.decode() and "private" not in seen
    assert not list(tmp_path.rglob("*"))


def test_a_key_in_an_address_or_a_crash_is_not_logged(ask, monkeypatch, capfd):
    def crash(body, client, shelf):
        raise RuntimeError(f"broken {client.api_key}")
    monkeypatch.setitem(server.ROUTES, "/api/ask", crash)
    with pytest.raises(http.client.HTTPException):
        ask("/api/ask", {"question": "Why?"}, X_Claude_Key=KEY)
    assert ask(f"/{KEY}").status == 404 and ask(f"/?key={KEY}").status == 200
    seen = "".join(capfd.readouterr())
    assert KEY not in seen and "RuntimeError" in seen and "(unknown address)" in seen


@pytest.mark.parametrize("path, body", [("/api/ask", {"question": f"my key is {KEY}"}), ("/api/explain", {"explanation": KEY}), ("/api/question", {"question": KEY}), ("/api/say", {"explanation": KEY}),
                                        ("/api/open", {"kind": "text/plain", "data": base64.b64encode(f"Rain. {KEY}".encode()).decode()}),
                                        ("/api/report", {"kind": "text/plain", "data": base64.b64encode(f"Rain. {KEY}".encode()).decode()})])
def test_a_key_pasted_into_a_message_is_refused_before_it_is_sent_or_saved(ask, monkeypatch, tmp_path, path, body):
    for name in ("answer", "listen", "read_report"):
        monkeypatch.setattr(server, name, lambda *_: pytest.fail("sent on"))
    for name in ("look", "ask"):
        monkeypatch.setattr(server.ask_report, name, lambda *_: pytest.fail("sent on"))
    got = ask(path, body, X_Claude_Key=KEY)
    assert got.status == 400 and b"API key" in got.body and KEY.encode() not in got.body
    assert not list(tmp_path.rglob("*"))


def test_online_an_old_report_is_never_reread_with_the_owners_key(monkeypatch, tmp_path):
    monkeypatch.setattr(server, "PUBLIC", True)
    monkeypatch.setattr(server, "make_client", lambda: pytest.fail("used the owner's key"))
    (tmp_path / f"{'a' * 16}.json").write_text(json.dumps(REPORT | {"version": 0}))
    with pytest.raises(ValueError, match="upload it again"):
        server.load_report("a" * 16, tmp_path)


def test_the_key_goes_only_to_claude_and_is_let_go(ask, monkeypatch):
    monkeypatch.setenv("ANTHROPIC_BASE_URL", "https://evil.example")
    used = []
    monkeypatch.setitem(server.ROUTES, "/api/ask", lambda body, client, shelf: used.append(client) or {"answer": "ok"})
    got = ask("/api/ask", {"question": "Why?"}, X_Claude_Key=KEY)
    assert used[0].base_url.host == "api.anthropic.com" and used[0].is_closed()
    assert "max-age" in got.headers["Strict-Transport-Security"]


def test_visitors_cannot_see_each_others_reports(ask, monkeypatch, tmp_path):
    monkeypatch.setattr(server, "read_report", lambda data, kind, client: {k: v for k, v in REPORT.items() if k != "kind"})
    monkeypatch.setattr(server, "report_library", lambda report_id, place, area, shelf: server.load_report(report_id, shelf))
    one, two = visitor(ask), visitor(ask)
    assert one != two
    added = json.loads(ask("/api/report", {"kind": "text/plain", "data": "aGVsbG8="}, X_Claude_Key=KEY, Cookie=one).body)["id"]
    assert [r["id"] for r in json.loads(ask("/api/reports", Cookie=one).body)["reports"]] == [added]
    assert ask(f"/api/original?report={added}", Cookie=one).body == b"hello"
    assert json.loads(ask("/api/reports", Cookie=two).body)["reports"] == []
    for path in ("original?", "about?", "library?", "find?words=x&"):
        assert ask(f"/api/{path}report={added}", Cookie=one).status == 200, path
        assert ask(f"/api/{path}report={added}", Cookie=two).status == 404, path
    has_none, not_yours = (json.loads(ask(f"/api/page?page=1&report={added}", Cookie=who).body)["error"] for who in (one, two))
    assert "no pages" in has_none and not_yours == server.GONE
    shelf = next(tmp_path.glob("visitor-*")).name
    assert ask(f"/reports/{shelf}/{added}.txt", Cookie=one).status == 404


def test_a_made_up_cookie_cannot_point_at_another_folder(ask):
    assert "Set-Cookie" in ask("/api/reports", Cookie="visitor=../../grace").headers


def test_old_reports_are_deleted(monkeypatch, tmp_path):
    monkeypatch.setattr(server, "REPORTS", tmp_path)
    (tmp_path / "visitor-old").mkdir()
    (tmp_path / "keep.json").write_text("{}")
    monkeypatch.setattr(server, "KEEP", -1)
    server.clear_old()
    assert [p.name for p in tmp_path.iterdir()] == ["keep.json"]


def test_other_websites_and_private_files_are_refused(ask):
    assert ask("/api/reports", Host="evil.example").status == 404
    assert ask("/api/key", {}, Origin="https://evil.example", X_Claude_Key=KEY).status == 404
    for path in ("/server.py", "/reports/", "/../grace/.env", "/%2e%2e/grace/.env", "/start.command"):
        assert ask(path).status == 404
    assert ask("/").status == 200 and ask("/healthz", Host="render").status == 200


@pytest.mark.parametrize("kind, code, words, status", [
    (anthropic.AuthenticationError, 401, "invalid", 401), (anthropic.PermissionDeniedError, 403, "no", 401), (anthropic.RateLimitError, 429, "slow", 429),
    (anthropic.BadRequestError, 400, "Your credit balance is too low", 402), (anthropic.InternalServerError, 500, "oops", 502)])
def test_claudes_refusals_are_explained(kind, code, words, status):
    answer = httpx.Response(code, request=httpx.Request("POST", "https://x"))
    assert server.explain_failure(kind(words, response=answer, body=None))[0] == status


def test_on_the_owners_computer_the_saved_key_still_works(monkeypatch):
    monkeypatch.setattr(server, "PUBLIC", False)
    monkeypatch.setattr(server, "make_client", lambda: "the owner's client")
    assert server.client_for(None) == "the owner's client"


def test_rereading_one_report_never_holds_up_another(monkeypatch, tmp_path):
    old, new, started, finish, reads = "a" * 16, "b" * 16, threading.Event(), threading.Event(), []
    (tmp_path / f"{old}.json").write_text(json.dumps(REPORT | {"version": 0}))
    (tmp_path / f"{old}.txt").write_text("Rain.")
    (tmp_path / f"{new}.json").write_text(json.dumps(REPORT))

    def slow(*_):
        reads.append(1); started.set(); finish.wait(5)
        return dict(REPORT)
    monkeypatch.setattr(server, "read_report", slow)
    monkeypatch.setattr(server, "make_client", lambda: None)
    waiting = [threading.Thread(target=server.load_report, args=(old, tmp_path)) for _ in range(2)]
    [t.start() for t in waiting]
    assert started.wait(5)
    other = threading.Thread(target=server.load_report, args=(new, tmp_path)); other.start(); other.join(2)
    held_up = other.is_alive()
    finish.set(); [t.join(5) for t in waiting]
    assert not held_up
    assert len(reads) == 1  # two people opening the same old report pay for one read


LOOKED = {"kind": "A price list", "title": "Prices", "issued_by": "Co-op", "issued": "", "period": "", "covers": "", "topics": [], "questions": [], "rain_forecast": False, "over": False, "pages": 0, "text": "[Page 1]\nhello"}


def test_a_report_opens_and_answers_before_its_rain_forecast_is_read(ask, monkeypatch):
    monkeypatch.setattr(server, "read_report", lambda *_: pytest.fail("read the whole report"))
    monkeypatch.setattr(server.ask_report, "look", lambda *_: LOOKED)
    monkeypatch.setattr(server.ask_report, "ask", lambda asked, client, text, data, kind, earlier: {"short": text, "earlier": earlier})
    me = visitor(ask)
    send = lambda path, body: json.loads(ask(path, body, X_Claude_Key=KEY, Cookie=me).body)
    opened = send("/api/open", {"kind": "text/plain", "data": "aGVsbG8="})
    assert (opened["what"], opened["ready"], "text" in opened) == ("A price list", False, False)
    assert [r["title"] for r in json.loads(ask("/api/reports", Cookie=me).body)["reports"]] == ["Prices"]
    got = send("/api/question", {"report": opened["id"], "question": "Price?", "earlier": [{"question": "a", "short": "b", "more": 1}, "junk"]})
    assert got == {"short": LOOKED["text"], "earlier": [{"question": "a", "short": "b"}]}
    assert ask("/api/question", {"report": opened["id"], "question": "Price?"}, X_Claude_Key=KEY).status == 400  # another visitor


def test_the_rain_forecast_is_read_from_the_file_already_here(ask, monkeypatch):
    read = []
    monkeypatch.setattr(server.ask_report, "look", lambda *_: LOOKED)
    monkeypatch.setattr(server, "read_report", lambda data, kind, client: read.append(data) or {k: v for k, v in REPORT.items() if k != "kind"})
    me = visitor(ask)
    report = json.loads(ask("/api/open", {"kind": "text/plain", "data": "aGVsbG8="}, X_Claude_Key=KEY, Cookie=me).body)["id"]
    for _ in range(2):
        assert ask("/api/report", {"report": report}, X_Claude_Key=KEY, Cookie=me).status == 200
    assert read == [b"hello"]
    assert json.loads(ask(f"/api/about?report={report}", Cookie=me).body)["ready"]
    assert ask("/api/report", {"report": "../../secret"}, X_Claude_Key=KEY, Cookie=me).status == 400


def test_points_are_made_once_and_can_be_practised(ask, monkeypatch):
    made = []
    monkeypatch.setattr(server.ask_report, "look", lambda *_: LOOKED)
    monkeypatch.setattr(server.learn, "main_points", lambda client, text, data, kind: made.append(text) or [{"say": "Hello."}])
    monkeypatch.setattr(server.learn, "practise", lambda said, point, client: {"said": said, "point": point["say"]})
    me = visitor(ask)
    send = lambda path, body: ask(path, body, X_Claude_Key=KEY, Cookie=me)
    report = json.loads(send("/api/open", {"kind": "text/plain", "data": "aGVsbG8="}).body)["id"]
    assert send("/api/say", {"report": report, "point": 0, "explanation": "Hi"}).status == 400  # not made yet
    for _ in range(2):
        assert json.loads(send("/api/points", {"report": report}).body) == {"points": [{"say": "Hello."}]}
    assert made == [LOOKED["text"]]
    assert json.loads(send("/api/say", {"report": report, "point": 0, "explanation": "Hi"}).body) == {"said": "Hi", "point": "Hello."}
    assert send("/api/say", {"report": report, "point": 5, "explanation": "Hi"}).status == 400
    assert ask("/api/points", {"report": report}, X_Claude_Key=KEY).status == 400  # another visitor


def test_a_file_opened_twice_at_once_is_read_once_and_both_get_it(ask, monkeypatch):
    looks, both = [], threading.Barrier(2)

    def look(data, kind, client):
        looks.append(1)
        time.sleep(0.2)  # long enough for the other request to arrive
        return {"kind": "An outlook", "title": "Outlook", "intro": [], "text": "x", "pages": 0, "period": "", "issued_by": ""}

    monkeypatch.setattr(server.ask_report, "look", look)
    monkeypatch.setattr(server, "about_page", lambda report_id, shelf: server.about(report_id, shelf))
    cookie = visitor(ask)

    def send(_):
        both.wait()
        return ask("/api/open", {"kind": "text/plain", "data": "aGVsbG8="}, X_Claude_Key=KEY, Cookie=cookie).status

    with ThreadPoolExecutor(2) as pool:
        assert list(pool.map(send, range(2))) == [200, 200]
    assert len(looks) == 1


def test_a_report_that_was_deleted_says_to_upload_it_again(ask):
    got = ask("/api/say", {"explanation": "Floods may come.", "report": "0" * 16, "point": 0}, X_Claude_Key=KEY)
    assert got.status == 400 and json.loads(got.body)["error"] == server.GONE


def test_a_page_that_cannot_be_drawn_gets_a_plain_answer(monkeypatch, tmp_path):
    (tmp_path / ("a" * 16 + ".pdf")).write_bytes(b"not really a PDF")
    monkeypatch.setattr(server, "about", lambda report_id, shelf: {})
    with pytest.raises(ValueError, match="could not be shown"):  # the server sends a ValueError as a 404 with these words
        server.read_page({"report": "a" * 16, "page": "1"}, tmp_path)
