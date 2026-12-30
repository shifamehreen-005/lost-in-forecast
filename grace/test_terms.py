"""Checks the term finder. No AI calls, so it is free to run."""

import json
from pathlib import Path

from terms import TERMS, find_terms


def names(text):
    return [t["term"] for t in find_terms(text)]


def test_finds_the_terms_in_our_forecast():
    forecast = json.loads((Path(__file__).parent / "forecast.json").read_text())["forecast_text"]
    assert names(forecast) == ["30% chance", "median"]


def test_finds_technical_words_an_advisor_repeats():
    assert names("The probability of exceedance for median seasonal rainfall is 0.3.") == [
        "probability", "median", "exceedance"]
    assert names("A negative rainfall ANOMALY, with seventy percent confidence.") == ["anomaly", "confidence"]


def test_plain_words_need_no_help():
    assert names("Most likely we'll get less rain than usual, but it could still surprise us.") == []


def test_matches_whole_words_only():
    assert names("The abnormal medians") == []


def test_every_term_is_complete():
    for t in TERMS:
        assert t["meaning"] and t["say_instead"] and t["watch_out"]


def test_what_we_tell_advisors_to_say_has_no_technical_words():
    for t in TERMS:
        assert find_terms(t["say_instead"]) == [], t["term"]
