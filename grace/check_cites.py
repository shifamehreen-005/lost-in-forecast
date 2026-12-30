"""Checks every citation the tool can show, in the newest full try_reader.py run. Free: no AI calls.

A citation passes if its words are on the page it opens, that page can highlight them, and, when the report
repeats the same words, the highlighted text also names the place.
"""

from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import pypdf

from cite import page_image
from pages import squash
from brief import brief_for
from quotes import Source
from try_reader import saved_reads

HERE = Path(__file__).parent


def check(name: str) -> tuple[str, int, list[str]]:
    report = saved_reads()[name]
    pdf = (HERE / "test_reports" / f"{name}.pdf").read_bytes()
    source = Source([p.extract_text() or "" for p in pypdf.PdfReader(HERE / "test_reports" / f"{name}.pdf").pages])
    seen, bad = set(), []
    for i, place in enumerate(report["places"]):
        areas = [t["areas"][0] for t in report["times"]] or [""]
        for area in areas:
            brief = brief_for(report, i, area)
            for x in [brief["main"], *brief["lines"], *brief["more"]]:
                key = (x["page"], x["quote"], place["name"] if x is brief["main"] else "")
                if key in seen or not x["checked"]:
                    continue
                seen.add(key)
                if x is brief["main"] and squash(place["quote"].split("...")[0])[-25:] not in squash(source.pages[x["page"] - 1] + (source.pages + [""])[x["page"]]):
                    bad.append(f"forecast words not on page {x['page']}: {place['name'][:40]}")
                elif x is brief["main"] and squash(place["quote"].split("...")[0])[:12] not in squash(source.pages[x["page"] - 1]):
                    bad.append(f"forecast starts on another page than {x['page']}: {place['name'][:40]}")
                elif not page_image(pdf, x["page"], x["quote"], 0.4)[1]:
                    bad.append(f"not highlighted: page {x['page']} {x['quote'][:80]}")
                elif source.repeats(x["quote"]) and (x is brief["main"] or (x["area"] and squash(x["area"])[:5] not in squash(x["quote"]))) and not (x is brief["main"] and squash(place["name"].split("(")[0]) in squash(x["quote"])):
                    bad.append(f"repeated words, place unclear: {place['name'][:40]} page {x['page']} {x['quote'][:80]}")
    return name, len(seen), bad


if __name__ == "__main__":
    names = sorted(p.stem for p in (HERE / "test_reports").glob("*.pdf"))
    with ProcessPoolExecutor() as pool:
        for name, n, bad in pool.map(check, names):
            print(f"{name}: {n - len(bad)} of {n} citations right")
            for b in bad:
                print("   ", b)
