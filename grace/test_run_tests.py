"""Checks the scoring with made-up answers. No AI calls, so it is free to run."""

import json
from pathlib import Path

from claude import AnswerError
from grace import GraceAnswer
from run_tests import make_report, run_once, summarise

KEY = json.loads((Path(__file__).parent / "forecast.json").read_text())["answer_key"]


def record(label, expects="drier", how_sure="likely", fail=False, group="simple"):
    def fake_grace(_text):
        if fail:
            raise AnswerError("refusal")
        return GraceAnswer(reply="", expects=expects, how_sure=how_sure, action="", because_words="")

    return run_once({"id": "x", "group": group, "label": label, "explanation": "words"}, 1, KEY, fake_grace)


def test_understood_needs_direction_and_certainty():
    assert record("clear")["understood"]
    assert not record("clear", expects="wetter")["understood"]
    assert not record("clear", how_sure="certain")["understood"]
    assert not record("clear", expects="unsure", how_sure="unsure")["understood"]


def group_of(group, clear_right, confusing_wrong):
    """18 clear and 18 confusing runs, with this many going the way we labelled them."""
    return (
        [record("clear", group=group)] * clear_right
        + [record("clear", expects="wetter", group=group)] * (18 - clear_right)
        + [record("confusing", expects="wetter", group=group)] * confusing_wrong
        + [record("confusing", group=group)] * (18 - confusing_wrong)
    )


def test_go_exactly_at_both_bars():
    assert summarise(group_of("simple", 15, 12) + group_of("realistic", 15, 12) + group_of("field", 18, 18))["result"] == "go"


def test_good_simple_results_cannot_hide_weak_realistic_ones():
    assert summarise(group_of("simple", 18, 18) + group_of("realistic", 18, 11) + group_of("field", 18, 18))["result"] == "no-go"
    assert summarise(group_of("simple", 18, 18) + group_of("realistic", 14, 18) + group_of("field", 18, 18))["result"] == "no-go"


def test_no_go_when_grace_is_always_confused():
    assert summarise(group_of("simple", 0, 18) + group_of("realistic", 0, 18) + group_of("field", 18, 18))["result"] == "no-go"


def test_failed_calls_never_count_as_confusion():
    failed = [record("confusing", fail=True)] * 18
    summary = summarise([record("clear")] * 18 + failed + group_of("realistic", 18, 18) + group_of("field", 18, 18))
    assert summary["groups"]["simple"]["confusing_not_understood"] == 0
    assert summary["result"] == "incomplete"


def test_too_certain_is_counted_separately():
    summary = summarise([record("confusing", how_sure="certain"), record("confusing", expects="wetter")])
    assert summary["groups"]["simple"]["confusing_not_understood"] == 2
    assert summary["groups"]["simple"]["of_which_only_certainty_was_wrong"] == 1


def test_report_puts_mismatches_first():
    case = {"id": "x", "group": "simple", "label": "confusing", "explanation": "words"}
    records = [record("confusing"), record("confusing", expects="wetter"), record("confusing", fail=True)]
    report = make_report([case], records, summarise(records))
    mismatches = report.split("## Where she matched")[0]
    assert "| x | 1 of 3 | drier/likely, wetter/likely, call failed |" in mismatches
