"""An exam for what isn't text: bar charts, line graphs, a table that is a picture, a scan and a photo. Costs API calls.

The chart answers were read off the figures by eye before the tool was asked. None of them are in the reports' words.
The scan and the photo are pages of SARCOF-33 turned into pictures, marked with that report's own answers.
Run: uv run python try_pictures.py"""

import io
import json
import logging
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime
from pathlib import Path

import pypdfium2

from claude import make_client
from reader import read_report
from try_ask import HORN, ISLANDS, KENYA, NO, SAYS, one
from try_reader import OND, SARCOF, matches

HERE = Path(__file__).parent
CASES = {
    "bar chart": [
        (KENYA, "How much rain did Nyahururu get in June to August 2026?", SAYS, r"\b(9\d|10\d|110) ?(mm|milli)", ""),
        (KENYA, "How much rain did Kakamega get in June to August 2026?", SAYS, r"\b3[0-3]\d ?(mm|milli)", ""),
        (KENYA, "Nakuru got more rain than usual in June to August 2026", NO, r"below|less|drier|under", ""),
        (KENYA, "How much warmer than average was Kakamega in June to August 2026?", SAYS, r"\b2\.[23]", ""),
        (KENYA, "How much warmer than average was Marsabit in June to August 2026?", SAYS, r"\b0\.(3|4)", ""),
    ],
    "line graph": [
        (HORN, "What is the Niño 3.4 index forecast to be in October 2026?", SAYS, r"\b(2\.9|3(\.0)?\b)", ""),
        (HORN, "What was the Niño 3.4 index in July 2026?", SAYS, r"\b(1\.9|2(\.[01])?\b)", ""),
        (HORN, "Was the Niño 3.4 index higher in July 2026 than in July 1997?", {"answer", "true"}, r"higher|yes|above|warmer", r"^no\b"),
        (HORN, "What was the Indian Ocean Dipole index (DMI) in June 2026?", SAYS, r"[-−–]\s?0\.[45]|minus 0\.[45]", ""),
    ],
    "picture of a table": [
        (ISLANDS, "In the table of El Niño years, how confident is the pattern for southern Madagascar?", SAYS, r"moderate", r"severe"),
        (ISLANDS, "In the table of El Niño years, which season was the exception for Mozambique?", SAYS, r"1997", ""),
        (ISLANDS, "In the table of El Niño years, what climate signal is listed for the Comoros?", SAYS, r"no clear", ""),
    ],
}


def as_pictures(numbers: list[int]) -> list:
    pages = pypdfium2.PdfDocument(HERE / "test_reports" / "sarcof33.pdf")
    return [pages[n - 1].render(scale=2).to_pil().convert("RGB") for n in numbers]


def zones(kind: str, client) -> dict:
    """Read pages with the October to December zones as a picture only. A right answer must also be marked to check."""
    out, sheets = io.BytesIO(), as_pictures([5, 6] if kind == "scan" else [5])
    if kind == "scan":
        sheets[0].save(out, "PDF", save_all=True, append_images=sheets[1:])
    else:
        sheets[0].save(out, "PNG")
    report = read_report(out.getvalue(), "application/pdf" if kind == "scan" else "image/png", client)
    rows = []
    for i, right in enumerate(SARCOF[OND][:9 if kind == "scan" else 6], 1):
        found = [p for p in report["places"] if matches(p, f"Zone {i}", OND)]
        got = [p["outlook"] for p in found]
        rows.append({"zone": i, "right": right, "got": got, "ok": got == [right] and not found[0]["checked"]})
    return {"kind": kind, "rows": rows, "warnings": report["warnings"]}


def main() -> None:
    logging.disable(logging.ERROR)  # the PDF reader is noisy
    client = make_client()
    with ThreadPoolExecutor(8) as pool:
        reads = [pool.submit(zones, kind, client) for kind in ("scan", "photo")]
        asked = [(kind, pool.submit(one, case, client)) for kind, cases in CASES.items() for case in cases]
        questions = [{"figure": kind, **a.result()} for kind, a in asked]
        reads = [r.result() for r in reads]
    for q in questions:
        print(f"{q['kind']:7} {q['figure']} | {q['question']} -> {q['result']}: {q['short']} {'; '.join(q['why'])}")
    for r in reads:
        print(r["kind"], sum(x["ok"] for x in r["rows"]), "of", len(r["rows"]), [x for x in r["rows"] if not x["ok"]])
    out = HERE / "results" / f"pictures-{datetime.now():%Y%m%d-%H%M%S}.json"
    out.write_text(json.dumps({"questions": questions, "reads": reads}, ensure_ascii=False, indent=1))
    print(out.name)


if __name__ == "__main__":
    main()
