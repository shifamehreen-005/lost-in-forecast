"""Checks the judge with made-up answers. No AI calls, so it is free to run."""

import json
from pathlib import Path
from typing import get_args

import pytest

from compare import MESSAGES, compare
from grace import GraceAnswer

FORECAST = json.loads((Path(__file__).parent / "forecast.json").read_text())
KEY = FORECAST["answer_key"]  # drier, likely


@pytest.mark.parametrize("expects, how_sure, verdict", [
    ("drier", "likely", "match"),
    ("drier", "certain", "too_certain"),
    ("drier", "unsure", "unsure"),
    ("wetter", "likely", "wrong_direction"),
    ("wetter", "certain", "wrong_direction"),  # direction is the bigger problem, so it wins
    ("wetter", "unsure", "wrong_direction"),
    ("normal", "likely", "wrong_direction"),
    ("unsure", "unsure", "unsure"),
    ("unsure", "likely", "unsure"),
])
def test_verdict(expects, how_sure, verdict):
    assert compare(expects, how_sure, KEY) == verdict


def test_follows_the_answer_key():
    """The right direction comes from the forecast, not from the code."""
    wetter_key = {"expects": "wetter", "how_sure": "likely"}
    assert compare("wetter", "likely", wetter_key) == "match"
    assert compare("drier", "likely", wetter_key) == "wrong_direction"


def test_every_possible_answer_has_a_message():
    choices = {name: get_args(field.annotation) for name, field in GraceAnswer.model_fields.items()}
    for expects in choices["expects"]:
        for how_sure in choices["how_sure"]:
            assert MESSAGES[compare(expects, how_sure, KEY)]


def test_rejects_a_value_that_is_not_on_the_form():
    with pytest.raises(ValueError):
        compare("dryer", "likely", KEY)
    with pytest.raises(ValueError):
        compare("drier", "very", KEY)
