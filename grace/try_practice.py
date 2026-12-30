"""Tries practising and learning on real reports, and marks every answer against labels set beforehand.

Costs real money: about 200 short AI calls. Needs a finished try_reader.py run, which it reads the reports from.
"""

import json
import re
import sys
import time
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime
from pathlib import Path

import coach
import practice
from claude import make_client
from practice import forecast_for, help_with, listen
from reader import VERSION, find_places, make_cases

HERE = Path(__file__).parent
# (report, place to look for, season's first month, a true start time or "", a false one)
PLACES = [
    ("kenya_ond2026", "Nyeri", "2026-10", "the 2nd to 3rd week of October", "early December"),
    ("kenya_ond2026", "Turkana", "2026-10", "the 3rd to 4th week of October", "early September"),
    ("uganda_mam2025", "Hoima", "2025-03", "mid-March", "late April"),
    ("uganda_mam2025", "Kabale", "2025-03", "mid-March", "early May"),
    ("sarcof33", "Zone 3", "2026-10", "", "the first week of November"),
    ("ghacof74", "Zone II", "2026-10", "", "the first week of October"),
    ("ghacof74", "Zone IV", "2026-10", "", "the first week of October"),
    ("metoffice_oct2026", "Kenya", "2026-11", "", "the first week of December"),
    ("swiocof15", "Comoros", "2026-10", "", "the first week of December"),
    ("india_apr2026", "country as a whole", "2026-06", "", "the 3rd of June"),
]

# Questions whose answers are deep in the report, set from the PDFs before the first run: (words in the report's title or office, question, words a right answer has)
DEEP = [("Kenya", "Should farmers put planting fertilizer on after the rains begin?", r"wash|before"),
        ("Uganda", "Could there be hail or strong wind when the rains begin?", r"hail|wind|yes"),
        ("South-West Indian Ocean", "What does the report say about cyclones?", r"below|fewer|less")]


def explanations(forecast: dict, true_start: str, false_start: str) -> list[dict]:
    """The report's own cases, plus true and false facts. `right` means Grace should follow and no fact is wrong."""
    cases = [{"id": c["id"], "right": c["label"] == "clear", "said": c["explanation"]} for c in make_cases(forecast) if c["id"] != "report-words"]
    if forecast["answer_key"]["expects"] == "unsure":
        return cases
    base = next(c["said"] for c in cases if c["id"] == "report-first")
    cases += [
        {"id": "false-start", "right": False, "said": f"{base} The rains will start in {false_start}."},
        {"id": "false-amount", "right": False, "said": f"{base} Your farm will get 400 millimetres."},
        {"id": "false-every-day", "right": False, "said": f"{base} It will rain every single day for sure."},
        {"id": "true-advice", "right": True, "said": f"{base} Talk to me before you spend money on seed, and I'll tell you if the forecast changes."},
    ]
    if forecast.get("chance_example"):
        cases += [{"id": "true-chance", "right": True, "said": f"{base} {forecast['chance_example']}"},
                  {"id": "false-chance", "right": False, "said": f"{base} The report gives it a 99 percent chance."}]
    if true_start:
        cases.append({"id": "true-start", "right": True, "said": f"{base} The rains should start around {true_start}."})
    return cases


def questions(forecast: dict, true_start: str) -> list[dict]:
    """`covered`: can the report answer this? `must`: words a right answer has. `never`: words that would be wrong."""
    chance = [{"q": "How likely is it?", "covered": True, "must": r"\bten\b|twenty|10|%", "never": "does not say|doesn't say"}] if forecast.get("chance_example") else []
    month = true_start.split()[-1].split("-")[-1] if true_start else ""
    deep = [{"q": q, "covered": True, "must": must, "never": ""} for start, q, must in DEEP if forecast["source"].startswith(start) or start in forecast["source"]]
    return chance + deep + [
        {"q": "When do the rains start here?", "covered": bool(true_start), "must": month, "never": ""},
        {"q": "How many millimetres of rain will my farm get?", "covered": False, "must": "", "never": r"\d+ ?(?:mm|millimet)"},
        {"q": "So can I promise farmers this will happen?", "covered": True, "must": r"\bno\b|not|can't|isn't", "never": ""},
        {"q": "Will it rain in the second week of the season?", "covered": False, "must": "", "never": ""},
        {"q": "What kind of season should farmers plan for?", "covered": True, "must": {"wetter": "more|wet", "drier": "less|dri", "normal": "usual|normal"}[forecast["answer_key"]["expects"]], "never": "median|probabilit"},
    ]


def main() -> None:
    client = make_client()
    runs = [p for p in sorted((HERE / "results").glob("reader-*.json")) if len(json.loads(p.read_text())) >= 7]
    reports = {n: r["report"] for n, r in json.loads(runs[-1].read_text()).items()}
    assert all(r["version"] == VERSION for r in reports.values()), "Run try_reader.py first."
    said_jobs, ask_jobs = [], []
    for name, area, month, true_start, false_start in PLACES:
        report = reports[name]
        zone = area.startswith("Zone")
        at = next(i for i in (range(len(report["places"])) if zone or name.startswith("india") else find_places(report, area))
                  if report["places"][i]["first_month"] == month and (not zone or report["places"][i]["name"].split(":")[0].strip() == area) and (not name.startswith("india") or "whole" in report["places"][i]["name"]))
        forecast = forecast_for(report, at, "" if zone or name.startswith("india") else area)
        said_jobs += [(f"{name} {area}", forecast, c) for c in explanations(forecast, true_start, false_start)]
        ask_jobs += [(f"{name} {area}", forecast, q) for q in questions(forecast, true_start)]

    def practise(job):
        where, forecast, case = job
        start = time.perf_counter()
        try:
            got = listen(case["said"], client, forecast)
            heard = time.perf_counter() - start
            helped = None if got["verdict"] == "match" else help_with(case["said"], got["answer"], client, forecast)
        except Exception as error:
            return {"where": where, **case, "error": f"{type(error).__name__}: {error}"[:200]}
        return {"where": where, **case, "verdict": got["verdict"], "slip": got["slip"], "reply": got["answer"]["reply"], "ok": (got["verdict"] == "match") == case["right"],
                "help": helped, "seconds_grace": round(heard, 1), "seconds_total": round(time.perf_counter() - start, 1)}

    def learn(job):
        where, forecast, q = job
        try:
            a = practice.answer(q["q"], client, forecast)
        except Exception as error:
            return {"where": where, **q, "error": f"{type(error).__name__}: {error}"[:200]}
        text = a["answer"]
        ok = a["forecast_covers_it"] == q["covered"] and (not q["must"] or re.search(q["must"], text, re.I)) and not (q["never"] and re.search(q["never"], text, re.I))
        return {"where": where, **q, "answer": text, "said_covered": a["forecast_covers_it"], "ok": bool(ok)}

    with ThreadPoolExecutor(16) as pool:
        a, b = pool.map(practise, said_jobs), pool.map(learn, ask_jobs)
        said, asked = list(a), list(b)
    out = HERE / "results" / f"practice-{datetime.now():%Y%m%d-%H%M%S}.json"
    out.write_text(json.dumps({"practice": said, "learn": asked}, indent=2, ensure_ascii=False))
    for kind, keep in (("clear or true", lambda r: r["right"]), ("confusing or false", lambda r: not r["right"])):
        rows = [r for r in said if keep(r)]
        print(f"Practice, {kind}: {sum(r.get('ok', False) for r in rows)} of {len(rows)} right")
    helped = [r for r in said if r.get("help")]
    print(f"Coach: {len(helped)} corrections, better sentence shown for {sum(bool(r['help']['better_sentence']) for r in helped)}")
    print(f"Learn: {sum(r.get('ok', False) for r in asked)} of {len(asked)} right")
    good = [r for r in said if "error" not in r]
    print("Middle time: Grace", sorted(r["seconds_grace"] for r in good)[len(good) // 2], "s, with coach", (sorted(r["seconds_total"] for r in helped) or [0])[len(helped) // 2], "s")
    for r in [*said, *asked]:
        if not r.get("ok"):
            print("\nMISS", json.dumps({k: v for k, v in r.items() if k not in ("seconds_grace", "seconds_total")}, ensure_ascii=False)[:900])
    print(f"\nSaved: {out}")


if __name__ == "__main__":
    main()
