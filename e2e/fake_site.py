"""The real website and server, with a stand-in for Claude, so every button can be tested for free.

Only Claude is replaced. Routes, saved files, quote checks, page pictures and the judge are the real ones.
The stand-in gives fixed answers that depend on simple words in what it is asked. It never looks at a real report.
"""

import logging
import os
import re
import sys
import tempfile
from functools import partial
from pathlib import Path
from types import SimpleNamespace

HERE = Path(__file__).resolve().parent
sys.path[:0] = [str(HERE.parent / "forecast-valley"), str(HERE.parent / "grace")]
import ask_report  # noqa: E402
import coach  # noqa: E402
import grace  # noqa: E402
import learn  # noqa: E402
import practice  # noqa: E402
import reader  # noqa: E402
import server  # noqa: E402

NORTH = "The North Region is likely to receive near-normal to above-normal rainfall."
SOUTH = "The South Region is likely to receive below-normal rainfall."
STARTS = "Rains are expected to begin around mid-March in the North Region."
FLOOD = "Floods may occur in low areas of Lira."
ADVICE = "Farmers are advised to dig drainage channels before the rains."
PAGES = [
    ["Made-up Seasonal Outlook, March to May 2099", "Issued by the Test Weather Office on 1 February 2099.", "This report was made up to test a website. It is not a real forecast.", *["Background text that fills the page so the file counts as words."] * 12],
    ["Rainfall outlook", "North Region (Districts: Gulu, Lira)", NORTH, STARTS, "South Region (Districts: Masaka, Rakai)", SOUTH, *["More background text about how the outlook was prepared."] * 8],
    ["Advice and risks", FLOOD, ADVICE, *["More background text about where to get help."] * 8],
]


def make_pdf(pages: list[list[str]]) -> bytes:
    """A small PDF with real, selectable words."""
    parts = ["<< /Type /Catalog /Pages 2 0 R >>", f"<< /Type /Pages /Count {len(pages)} /Kids [{' '.join(f'{4 + 2 * i} 0 R' for i in range(len(pages)))}] >>", "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>"]
    for i, lines in enumerate(pages):
        words = "BT /F1 12 Tf 50 780 Td 20 TL " + " ".join(f"({line.replace('(', chr(92) + '(').replace(')', chr(92) + ')')}) Tj T*" for line in lines) + " ET"
        parts += [f"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R >> >> /Contents {5 + 2 * i} 0 R >>", f"<< /Length {len(words)} >>\nstream\n{words}\nendstream"]
    out, at = "%PDF-1.4\n", []
    for n, part in enumerate(parts, 1):
        at.append(len(out))
        out += f"{n} 0 obj\n{part}\nendobj\n"
    table = "".join(f"{x:010} 00000 n \n" for x in at)
    return (out + f"xref\n0 {len(at) + 1}\n0000000000 65535 f \n{table}trailer << /Size {len(at) + 1} /Root 1 0 R >>\nstartxref\n{len(out)}\n%%EOF").encode()


def place(name, covers, outlook, quote, starts="", timing=""):
    return dict(name=name, covers=covers, period="March to May 2099", first_month="2099-03", last_month="2099-05", outlook=outlook, below=[], normal=[], above=[],
                quote=quote, starts=starts, peak="", ends="", timing_quote=timing, how_likely="", how_likely_quote="")


def fact(say, quote, page, where=""):
    return dict(say=say, place=where, quote=quote, page=page)


def answer_for(form, system: str, asked: str) -> dict:
    """The stand-in's answer to one form."""
    last = asked.rsplit("Now they ask: ", 1)[-1]
    if form is grace.GraceAnswer:
        expects, sure = ("wetter", "likely") if "more rain" in asked else ("drier", "certain") if "for sure" in asked else ("drier", "likely") if "drier" in asked else ("unsure", "unsure")
        if "usual rain, or more" in asked:
            expects, sure = "normal", "likely"
        return dict(reply=f"I hear you. Test reply: {expects}.", expects=expects, how_sure=sure, action="I will wait.", because_words="")
    if form is practice.FactCheck:
        wrong = "every day" in asked
        return dict(words="every day" if wrong else "", why="The report covers a whole season, not single days." if wrong else "", only_missing=False, wrong=wrong)
    if form is coach.Correction:
        return dict(problem="Test note: a chance became an amount of rain.", cause_words="30% more rain", better_sentence="It will most likely be a drier season. It is not certain.")
    if form is coach.Lesson:
        return dict(on_topic="joke" not in asked, answer="Test answer: a drier season is more likely.", forecast_covers_it=True)
    if form is practice.FullAnswer:
        return dict(answer="", quote="", answered=False)
    if form is ask_report.About:
        return dict(forecast=True, kind="A seasonal rain forecast", title=PAGES[0][0], issued_by="Test Weather Office", issued="1 February 2099", period="March to May 2099", last_month="2099-05",
                    covers="A made-up country", topics=["Rain"], questions=["When do the rains start?", "Is there a flood risk?", "What should farmers do?"], rain_forecast=True,
                    intro=[dict(say="This is a made-up seasonal outlook.", quote=PAGES[0][2], page=1), dict(say="The south may get less rain.", quote=SOUTH, page=2)])
    if form is ask_report.Support:
        return dict(problem="", supported=True, bad_quotes=[])
    if form is ask_report.Answer:
        if "price" in last or "joke" in last:
            return dict(result="missing", short="", facts=[])
        if "guaranteed" in last:
            return dict(result="false", short="The report gives chances, not a guarantee.", facts=[fact("The north may get more rain.", NORTH, 2, "North Region")])
        return dict(result="answer", short="The rains may start around mid-March in the north.", facts=[fact("The rains may start around mid-March.", STARTS, 2, "North Region")])
    if form is ask_report.Closest:
        return dict(about="other" if "joke" in last else "farming", answered=False, passages=[])
    if form is learn.Points:
        return dict(points=[dict(topic="Floods", say="Low areas may flood.", place="Lira", quote=FLOOD, page=3, question="Is my land at risk?"),
                            dict(topic="Drainage", say="Dig drainage channels before the rains.", place="", quote=ADVICE, page=3, question="What should I do first?")])
    if form is learn.Wrong:
        return dict(wrong=[], problems="")
    if form is learn.Heard:
        return dict(reply="Test reply from Grace.", believes="Low areas may flood.")
    if form is learn.Verdict:
        good = "may" in asked.split("Grace says:")[0] or "ig drainage" in asked.split("Grace says:")[0]
        return dict(understood=good, wrong_words="", note="Test note: you said it clearly." if good else "Test note: she can't tell what may happen.", better="" if good else "Low areas may flood.")
    if form is reader.Places:
        return dict(title=PAGES[0][0], issued_by="Test Weather Office", issued="1 February 2099", normal_means="", times=[], map_only=[],
                    places=[place("North Region", "Gulu, Lira", "normal_to_above", NORTH, "around mid-March", STARTS), place("South Region", "Masaka, Rakai", "below", SOUTH)])
    if form is reader.Points:
        return dict(points=[dict(topic="risks", say="Low areas may flood.", area="Lira", quote=FLOOD), dict(topic="advice", say="Dig drainage channels before the rains.", area="", quote=ADVICE)])
    if form is reader.Checks:
        read = lambda outlook: dict(outlook=outlook, below=[], normal=[], above=[], chance_fits=True)
        return dict(outlooks=[dict(id=0, **read("normal_to_above")), dict(id=1, **read("below"))], points=[dict(id=i, supported=True, places=[]) for i in range(len(re.findall(r"^\d+\. Sentence:", asked, re.M)))])
    if form is reader.PicturePlaces:
        return dict(places=[])
    raise SystemExit(f"The stand-in has no answer for {form.__module__}.{form.__name__}")


def words_in(messages: list[dict]) -> str:
    content = messages[-1]["content"]
    return content if isinstance(content, str) else "\n".join(b["text"] for b in content if b["type"] == "text")


def parse(output_format, system, messages, **_):
    return SimpleNamespace(stop_reason="end_turn", parsed_output=output_format.model_validate(answer_for(output_format, system, words_in(messages))))


def stand_in(*_, **__):
    return SimpleNamespace(messages=SimpleNamespace(parse=parse), models=SimpleNamespace(retrieve=lambda _: None), close=lambda: None)


def no_key():
    raise SystemExit("no key")


if __name__ == "__main__":
    logging.disable(logging.ERROR)
    server.Handler.log_message = lambda *_: None
    (HERE / ".made").mkdir(exist_ok=True)
    (HERE / ".made" / "report.pdf").write_bytes(make_pdf(PAGES))
    server.make_client = no_key if os.environ.get("NO_KEY") else stand_in
    server.anthropic.Anthropic = stand_in  # a key typed on the page never leaves this computer
    with tempfile.TemporaryDirectory() as shelf:
        server.REPORTS = Path(shelf)
        server.Site(("127.0.0.1", server.PORT), partial(server.Handler, directory=str(server.HERE))).serve_forever()
