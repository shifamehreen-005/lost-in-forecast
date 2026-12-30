"""Step 2 go / no-go: can Grace misunderstand honestly?

Asks Grace about every explanation three times, scores the answers with plain code, and
saves every answer, including failures. Each group of cases is scored separately, so easy
cases cannot hide weak results on realistic ones.
"""

import json
import sys
import time
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime
from pathlib import Path

import anthropic

from claude import MODEL, AnswerError, make_client
from compare import compare
from grace import SYSTEM_PROMPT, ask_grace

HERE = Path(__file__).parent
RUNS_PER_CASE = 3
# Our own bars, set before any run. Every group must meet both.
CLEAR_NEEDED = 15  # of 18 clear runs, understood
CONFUSING_NEEDED = 12  # of 18 confusing runs, not understood
GROUPS = ("simple", "realistic", "field")  # field: India, and the Helios and COSA pilot


def run_once(case: dict, run: int, key: dict, ask) -> dict:
    """Ask Grace once. Returns a record of what happened, even if the call fails."""
    record = {k: case[k] for k in ("id", "group", "label", "explanation")} | {"run": run}
    start = time.perf_counter()
    try:
        answer = ask(case["explanation"])
        record["answer"] = answer.model_dump()
        record["understood"] = compare(answer.expects, answer.how_sure, key) == "match"
    except (AnswerError, anthropic.APIError) as error:
        record["error"] = str(error)
    record["seconds"] = round(time.perf_counter() - start, 1)
    return record


def score_group(records: list[dict]) -> dict:
    """Count the results for one group of cases."""
    answered = [r for r in records if "error" not in r]
    clear = sum(r["label"] == "clear" and r["understood"] for r in answered)
    confused = [r for r in answered if r["label"] == "confusing" and not r["understood"]]
    return {
        "clear_understood": clear,
        "confusing_not_understood": len(confused),
        # Shown separately: right direction, wrong certainty.
        "of_which_only_certainty_was_wrong": sum(r["answer"]["expects"] == "drier" for r in confused),
        "failed_calls": len(records) - len(answered),
        "passed": clear >= CLEAR_NEEDED and len(confused) >= CONFUSING_NEEDED,
    }


def summarise(records: list[dict]) -> dict:
    """Score each group, then decide go, no-go or incomplete."""
    groups = {g: score_group([r for r in records if r["group"] == g]) for g in GROUPS}
    failed = any(g["failed_calls"] for g in groups.values())
    passed = all(g["passed"] for g in groups.values())
    return {"result": "incomplete" if failed else "go" if passed else "no-go", "groups": groups}


def describe(record: dict) -> str:
    """One run in a few words, such as 'wetter/likely'."""
    answer = record.get("answer")
    return f"{answer['expects']}/{answer['how_sure']}" if answer else "call failed"


def make_report(cases: list[dict], records: list[dict], summary: dict) -> str:
    """Write the results so a person can read them, with the bad ones shown first."""
    lines = [
        f"# How Grace did: {summary['result']}",
        "",
        f"Model: {MODEL}. Each explanation was asked {RUNS_PER_CASE} times.",
        "Grace is an AI. These results do not show what real farmers would understand.",
        "",
        "| Cases | Clear: understood | Confusing: not understood | Failed calls | Passed |",
        "|---|---|---|---|---|",
    ]
    for name, g in summary["groups"].items():
        lines.append(
            f"| {name} | {g['clear_understood']} of 18 (needs {CLEAR_NEEDED}) "
            f"| {g['confusing_not_understood']} of 18 (needs {CONFUSING_NEEDED}) "
            f"| {g['failed_calls']} | {'yes' if g['passed'] else 'no'} |"
        )

    good, bad = [], []
    for case in cases:
        runs = [r for r in records if r["id"] == case["id"]]
        want = case["label"] == "clear"
        as_labelled = sum("error" not in r and r["understood"] == want for r in runs)
        row = f"| {case['id']} | {as_labelled} of {len(runs)} | {', '.join(map(describe, runs))} | {case['explanation']} |"
        (good if as_labelled == len(runs) else bad).append(row)
    header = ["| Case | As we labelled it | What she expected | What she was told |", "|---|---|---|---|"]
    lines += ["", "## Where Grace did not match our label", ""] + (header + bad if bad else ["None."])
    lines += ["", "## Where she matched every time", ""] + (header + good if good else ["None."])
    return "\n".join(lines) + "\n"


def main() -> None:
    key = json.loads((HERE / "forecast.json").read_text())["answer_key"]
    tests = json.loads((HERE / "test_cases.json").read_text())
    if not (tests["labels_reviewed_by_shifa"] or tests.get("labels_checked_by")):
        sys.exit("The labels in test_cases.json need a second check before any run.")

    client = make_client()
    jobs = [(case, run) for case in tests["cases"] for run in range(1, RUNS_PER_CASE + 1)]

    def work(job):
        return run_once(*job, key, lambda text: ask_grace(text, client))

    # One call first, so a bad key or empty account stops us straight away.
    first = work(jobs[0])
    if "error" in first:
        sys.exit(f"Stopped after the first call failed: {first['error']}")
    with ThreadPoolExecutor(max_workers=4) as pool:
        records = [first, *pool.map(work, jobs[1:])]

    summary = summarise(records)
    for r in records:
        print(f"{r['id']:20}run {r['run']}  {r['seconds']:5}s  {describe(r)}  {r.get('error', '')}")
    print(json.dumps(summary, indent=2))

    out = HERE / "results" / f"step2-{datetime.now():%Y%m%d-%H%M%S}.json"
    out.parent.mkdir(exist_ok=True)
    out.write_text(json.dumps(
        {"model": MODEL, "system_prompt": SYSTEM_PROMPT, "summary": summary, "records": records},
        indent=2, ensure_ascii=False,
    ))
    report = out.with_suffix(".md")
    report.write_text(make_report(tests["cases"], records, summary))
    print(f"Every answer: {out}\nReadable report: {report}")


if __name__ == "__main__":
    main()
