"""Tries the report reader on real reports and marks it against answers a person can check.

The answers were written by reading each report, before the reader was run on it.
Costs real money: about five AI calls' worth of reading for all six reports.
Run one report by adding its name: uv run python try_reader.py sarcof33
"""

import json
import sys
import time
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime
from pathlib import Path

from claude import make_client
from pages import squash
from brief import brief_for, find_places
from reader import VERSION, read_report

HERE = Path(__file__).parent
A, NA, N, NB, B = "above", "normal_to_above", "normal", "normal_to_below", "below"
OND, NDJ, DJF, JFM = ("2026-10", "2026-12"), ("2026-11", "2027-01"), ("2026-12", "2027-02"), ("2027-01", "2027-03")

# Each answer: (words that must be in the place's name or areas, first and last month, right answer, start of rains)
# The last answers for India and FEWS were added after the first run, by checking the report again.
# A right answer is a word, or (below, normal, above) percentages.
NONE, FMA27 = "none", ("2027-02", "2027-04")
MAM25, MAM26 = ("2025-03", "2025-05"), ("2026-03", "2026-05")
SARCOF = {OND: [NA, A, B, NB, NA, NB, NA, NB, A], NDJ: [B, NA, A, NB, B, B, NA, B, NB, NA, NB, NA],
          DJF: [B, NA, A, NB, B, NB, NA, NB, NA, NB, NA, NA], JFM: [NA, A, B, NB, A, NB, NA, NA, NA]}
ANSWERS = {
    "ghacof74": [("Zone I", OND, (5, 5, 90), ""), ("Zone II", OND, (10, 25, 65), ""), ("Zone III", OND, (15, 30, 55), ""), ("Zone IV", OND, (45, 35, 20), "")],
    "uganda_mam2025": [("Kabale", MAM25, NA, "mid-March"), ("Hoima", MAM25, N, "mid-March"), ("Luwero", MAM25, N, "mid-March"), ("Masaka", MAM25, NA, "between early and mid-March"),
                       ("Mukono", MAM25, NA, "between early and mid-March"), ("Jinja", MAM25, NA, "mid-March"), ("Soroti", MAM25, NA, "mid to late March"),
                       ("Kapchorwa", MAM25, NA, "mid to late March"), ("Moroto", MAM25, N, "between late March and early April"), ("Arua", MAM25, N, "mid to late March"),
                       ("Gulu", MAM25, N, "mid to late March"), ("Kitgum", MAM25, N, "mid to late March")],
    "uganda_mam2026": [("Ankole", MAM26, N, ""), ("Karamoja", MAM26, N, ""), ("West Nile", MAM26, NA, ""), ("Kigezi", MAM26, NA, "")],
    "sarcof33": [(f"Zone {i}", months, right, "") for months, zones in SARCOF.items() for i, right in enumerate(zones, 1)],
    "india_apr2026": [("country as a whole", ("2026-06", "2026-09"), (66, 27, 7), ""), ("Many parts", ("2026-06", "2026-09"), B, ""),
                      ("South Peninsular", ("2026-06", "2026-09"), NA, "")],
    "kenya_ond2026": [],  # marked by county instead, see KENYA
    "fews_june2026": [("bimodal", OND, A, ""), ("western Kenya", ("2026-06", None), B, ""), ("Karamoja", ("2026-06", None), B, "")],
    # The three below were written before the reader first saw these reports. NONE: the report gives no lean, so none may be shown.
    "sarcof32": [(f"Zone {i}", ("2026-02", "2026-04"), r, "") for i, r in enumerate([NB, NA, NB, NB, NA, NA, NA, NA], 1)]
              + [(f"Zone {i}", ("2026-04", "2026-06"), r, "") for i, r in enumerate([NB, NB, NA, NB, NA, NA, NB, B, NA, NA], 1)]
              # Page 6 is a picture. The reader and these answers both missed it until 30 December 2026.
              + [(f"Zone {i}", ("2026-03", "2026-05"), r, "") for i, r in enumerate([NB, NA, NB, NA, NB, NB, NA, NB], 1)],
    "swiocof15": [(w, OND, r, "") for w, r in [("South Africa", B), ("south-west Madagascar", B), ("South Malawi", NB), ("south-east Madagascar", NB), ("North Madagascar", N),
                                               ("Comoros", N), ("Tanzania", A), ("north Malawi", A), ("Seychelles", A), ("Mauritius", A), ("Réunion", A)]]
               + [(w, JFM, r, "") for w, r in [("North-east South Africa", B), ("Malawi", B), ("north Mozambique", NB), ("west Madagascar", NB), ("South-east Madagascar", N), ("Réunion", N),
                                               ("Comoros", NA), ("south-east Tanzania", NA), ("south-west Tanzania", A), ("Seychelles", A), ("Rodrigues", A), ("Mauritius", NONE), ("South-east South Africa", NONE)]],
    "metoffice_oct2026": [(w, NDJ, r, "") for w, r in [("Kenya", A), ("Uganda", A), ("Rwanda", A), ("Ethiopia", A), ("South Sudan", A), ("Zimbabwe", B), ("Madagascar", B), ("South Africa", B), ("Mauritania", NONE)]]
                       + [(w, FMA27, r, "") for w, r in [("Kenya", A), ("Uganda", A), ("Rwanda", A), ("Niger", N), ("Ghana", B), ("Zambia", B), ("Malawi", B), ("Tanzania", NONE), ("South Sudan", NONE)]],
}


# When the rains peak and end in each region of the 2025 Uganda report, also added after the first run.
PEAKS = {"Kabale": "mid and late April", "Hoima": "late April to early May", "Luwero": "late April and early May", "Masaka": "mid to late April", "Mukono": "mid to late April",
         "Jinja": "mid-April to early May", "Soroti": "late April to early May", "Kapchorwa": "late April to early May", "Moroto": "mid to late May", "Arua": "early to mid-May",
         "Gulu": "early May", "Kitgum": "early May"}


# Kenya was kept back until the reader was finished for the other six. Written before the first run on it.
# County: outlook, start, end. Samburu is left out, as the report puts parts of it in both groups.
JAN, DEC12 = "continues into january", "1st to 2nd week of december"
KENYA = {"Nyeri": (A, "2nd to 3rd week of october", JAN), "Nairobi": (A, "2nd to 3rd week of october", JAN), "Kitui": (A, "3rd to 4th week of october", JAN),
         "Taita/Taveta": (A, "3rd to 4th week of october", JAN), "Kisumu": (A, "continues from september", JAN), "Homa Bay": (A, "continues from september", JAN),
         "Trans Nzoia": (A, "continues from september", JAN), "Mombasa": (A, "2nd to 3rd week of october", DEC12), "Mandera": (A, "2nd to 3rd week of october", DEC12),
         "Turkana": (NA, "3rd to 4th week of october", "1st week of december")}


def saved_reads() -> dict[str, dict]:
    """The newest saved read of each report, by this version of the reader. Used by the other checks, so they cost less."""
    found = {}
    for run in sorted((HERE / "results").glob("reader-*.json")):
        found |= {name: r["report"] for name, r in json.loads(run.read_text()).items() if r["report"].get("version") == VERSION}
    if missing := sorted({p.stem for p in (HERE / "test_reports").glob("*.pdf")} - set(found)):
        raise SystemExit(f"Run try_reader.py first. Not read yet: {', '.join(missing)}")
    return found


def mark_kenya(report: dict) -> dict:
    out = {"right": 0, "wrong": []}
    for county, (outlook, start, end) in KENYA.items():
        at = find_places(report, county)
        row = next((t for t in report["times"] if squash(county) in map(squash, t["areas"])), None)
        got = ([report["places"][i]["outlook"] for i in at], row and flat(row["starts"]), row and flat(row["ends"]))
        good = got == ([outlook], start, end) and report["places"][at[0]]["checked"]
        out["right"] += good
        out["wrong"] += [] if good else [f"{county}: {got}"]
    return out


def flat(text: str) -> str:
    return " ".join(text.replace("‑", "-").replace("–", "-").replace("- ", "-").lower().split())


def matches(place: dict, words: str, months: tuple) -> bool:
    if place["first_month"] != months[0] or months[1] not in (None, place["last_month"]):  # None: the report gives two end months
        return False
    if words.startswith("Zone"):
        return flat(place["name"]).split(":")[0].split("(")[0].strip() == flat(words)
    return bool(find_places({"places": [place]}, words))


def mark(name: str, report: dict) -> dict:
    """Compare with the answers. The worst result is `wrong_but_checked`: a mistake shown as if it were safe."""
    out = {"right": 0, "right_from_picture": 0, "right_but_unchecked": [], "wrong_but_checked": [], "wrong_and_flagged": [], "missing": []}
    for words, months, right, start in ANSWERS[name]:
        found = [p for p in report["places"] if matches(p, words, months)]
        if right == NONE:  # right means no lean is shown for this area
            leans = [p["outlook"] for p in found if p["outlook"] in (A, NA, N, NB, B)]
            out["right"] += not leans
            out["wrong_but_checked"] += [f"{words} {months[0]}: {x}, but the report gives no lean" for x in leans]
            continue
        if not found:
            out["missing"].append(f"{words} {months[0]}")
        for p in found:
            got = (p["below"], p["normal"], p["above"]) if isinstance(right, tuple) else p["outlook"]
            good = got == right and (not start or flat(start) in flat(p["starts"]) and flat(PEAKS[words]) in flat(p["peak"]) and "early june" in flat(p["ends"]))
            label = f"{words} {months[0]}: {got} {p['starts']}".strip()
            if good and p["checked"]:
                out["right"] += 1
            elif good and p.get("pictured"):  # code can't check a picture, and the page says so
                out["right_from_picture"] += 1
            else:
                out["right_but_unchecked" if good else "wrong_but_checked" if p["checked"] else "wrong_and_flagged"].append(label)
    return out


def main() -> None:
    client, names = make_client(), sys.argv[1:] or list(ANSWERS)

    def run(name):
        start = time.perf_counter()
        try:
            report = read_report((HERE / "test_reports" / f"{name}.pdf").read_bytes(), "application/pdf", client)
        except Exception as error:  # one bad report must not hide the others
            return name, {"error": f"{type(error).__name__}: {error}"[:300]}
        return name, {"seconds": round(time.perf_counter() - start), "places": len(report["places"]), "answers": len(ANSWERS[name]),
                      "marks": mark_kenya(report) if name == "kenya_ond2026" else mark(name, report), "report": report, "briefs": [brief_for(report, i) for i in range(len(report["places"]))]}

    with ThreadPoolExecutor(6) as pool:
        results = dict(pool.map(run, names))
    out = HERE / "results" / f"reader-{datetime.now():%Y%m%d-%H%M%S}.json"
    out.write_text(json.dumps(results, indent=2, ensure_ascii=False))
    for name, r in results.items():
        print(name, r.get("error") or {k: r[k] for k in ("seconds", "places", "answers", "marks")})
    print(f"Everything it read: {out}")


if __name__ == "__main__":
    main()
