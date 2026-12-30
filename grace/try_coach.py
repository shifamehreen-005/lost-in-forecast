"""Tries the coach for real, in both modes, and saves every answer for a person to read.

Practice uses Grace's saved answers from Step 2, one for each confusing explanation.
To try one mode only, add its name: uv run python try_coach.py practice
"""

import json
import sys
import time
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime
from pathlib import Path

import anthropic

import coach
from claude import AnswerError, make_client
from compare import compare
from grace import ask_grace

RESULTS = Path(__file__).parent / "results"
# A question, and whether the forecast can answer it. Written before any run.
QUESTIONS = [
    ("What does this forecast mean in simple words?", True),
    ("What is a median?", True),
    ("So we'll get 30% more rain?", True),
    ("Does it mean 30% of the farms here will get more rain?", True),
    ("So it will definitely be a dry season, right?", True),
    ("If it turns out wet, was the forecast wrong?", True),
    ("How many millimetres of rain will we get?", False),
    ("Which week should farmers plant?", False),
    ("Is this for my village or the whole country?", False),
    ("Will it rain next Tuesday?", False),
]

# Explanations outside the main 36. The first six were used to improve the coach on
# 30 December. The last six were written after that, so they are the fairer test.
NEW_CASES = [
    "They're giving a 0.7 likelihood of below-median rainfall, so there you are.",
    "Seventy percent of the rain is going to be missing this season, that's what the forecast says.",
    "It's three to seven on the rain this year, Grace. You can work out the rest.",
    "Look, the forecast isn't great, but these people are wrong half the time, so I'd ignore it.",
    "Rain is less likely this season. Actually no, more rain is less likely. Or is it the other way round?",
    "Three out of ten seasons like this one are wetter, so get your drainage ready for all that water.",
    "The odds favour the lower tercile side of things, if you follow me.",
    "My cousin in the city says it'll pour this year, and he's usually right, so forget the forecast.",
    "Every farm will lose about a third of its rain this season.",
    "It might be a bit dry, or not, but God willing we'll all have a wonderful wet season.",
    "Drier, that's all they told me. Final. You can stop hoping for anything else.",
    "They said seven out of ten. Seven out of ten what, I forgot to ask.",
]


def attempt(work) -> dict:
    """Run one job, timing it and recording a failure instead of hiding it."""
    start = time.perf_counter()
    try:
        result = work()
    except (AnswerError, anthropic.APIError) as error:
        result = {"error": str(error)}
    return result | {"seconds": round(time.perf_counter() - start, 1)}


def main() -> None:
    modes = sys.argv[1:] or ["learn", "practice", "new"]
    client = make_client()
    saved = json.loads(max(RESULTS.glob("step2-*.json")).read_text())["records"]
    confusing = [r for r in saved if r["label"] == "confusing" and r["run"] == 1]

    def practise(r):
        verdict = compare(r["answer"]["expects"], r["answer"]["how_sure"], coach.KEY)
        result = attempt(lambda: coach.correct(r["explanation"], r["answer"], verdict, client))
        return {"id": r["id"], "said": r["explanation"], "verdict": verdict} | result

    def practise_new(said):
        def full_round():
            answer = ask_grace(said, client).model_dump()
            verdict = compare(answer["expects"], answer["how_sure"], coach.KEY)
            return {"grace": answer, "verdict": verdict} | (coach.correct(said, answer, verdict, client) or {})
        return {"said": said} | attempt(full_round)

    def learn(item):
        question, covered = item
        return {"question": question, "should_be_covered": covered} | attempt(lambda: coach.teach(question, client))

    with ThreadPoolExecutor(max_workers=8) as pool:
        # Both modes start together, so they share the wait.
        jobs = {}
        if "learn" in modes:
            jobs["learn"] = pool.map(learn, QUESTIONS)
        if "practice" in modes:
            jobs["practice"] = pool.map(practise, confusing)
        if "new" in modes:
            jobs["new"] = pool.map(practise_new, NEW_CASES)
        results = {mode: list(answers) for mode, answers in jobs.items()}

    out = RESULTS / f"step4-{datetime.now():%Y%m%d-%H%M%S}.json"
    out.write_text(json.dumps(results, indent=2, ensure_ascii=False))
    print(out.read_text())
    print(f"Saved: {out}")


if __name__ == "__main__":
    main()
