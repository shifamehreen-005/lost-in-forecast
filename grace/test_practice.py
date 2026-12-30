"""Checks a full practice round on a real report, with fake AI answers, so it is free to run."""

from types import SimpleNamespace

import pytest

import coach
import practice
from grace import GraceAnswer
from practice import FactCheck, FullAnswer, Support, forecast_for, help_with, listen
from test_reader import COUNTIES, COUNTY_TEXT, ROW, read

SAID = "Most likely more rain than usual, but it is not certain."
RIGHT = GraceAnswer(reply="Good.", expects="wetter", how_sure="likely", action="Dig.", because_words="more rain")


def report():
    advice = {"topic": "advice", "say": "Clean your ditches.", "area": "", "quote": "Kitui, Taita/Taveta, Tana River, Lamu, Kilifi"}
    return read([COUNTIES], [advice], COUNTY_TEXT, times=[ROW])


def fake(wrong=False, words="", why="", better="More rain than usual is likely. It is not certain.", grace=RIGHT, bad_better=False, missing=False, more=None):
    """Grace always answers `grace`. The fact check says `wrong` for the advisor and `bad_better` for the coach's sentence."""
    calls = []

    def parse(output_format, messages, **_):
        calls.append(output_format)
        if output_format is GraceAnswer:
            out = grace
        elif more and output_format in more:
            out = more[output_format]
        elif output_format is FactCheck:
            own = messages[0]["content"] == better
            out = FactCheck(words=better if own else words, why=why, only_missing=missing, wrong=bad_better if own else wrong)
        else:
            out = coach.Correction(problem="You said a wrong date.", cause_words=words, better_sentence=better)
        return SimpleNamespace(stop_reason="end_turn", parsed_output=out)
    return SimpleNamespace(messages=SimpleNamespace(parse=parse), calls=calls)


def test_the_coach_is_told_the_countys_dates_and_advice():
    facts = coach.facts(forecast_for(report(), 0, "Kitui"))
    assert "3rd to 4th week of October" in facts and "Clean your ditches." in facts
    assert "nothing in the report about" in facts and "dry spells" in facts


def test_the_coach_never_gets_another_countys_date():
    facts = coach.facts(forecast_for(report(), 0, "Lamu"))
    assert "3rd to 4th week" not in facts


def test_a_right_season_with_a_wrong_fact_is_not_a_pass():
    said = SAID + " The rains start in June."
    got = listen(said, fake(True, "The rains start in June.", "The report says October."), forecast_for(report(), 0, "Kitui"))
    assert got["verdict"] == "wrong_amount" and got["slip"]["words"] == "The rains start in June."


def test_a_true_explanation_passes():
    assert listen(SAID, fake(), forecast_for(report(), 0, "Kitui"))["verdict"] == "match"


def test_a_flag_on_words_the_advisor_never_said_is_ignored():
    assert listen(SAID, fake(True, "It will flood.", "No."), forecast_for(report(), 0, "Kitui"))["verdict"] == "match"


def test_an_amount_is_caught_by_code_even_if_the_ai_misses_it():
    heard = listen("We will likely get 65% more rain.", fake(), forecast_for(report(), 0, "Kitui"))
    assert heard["verdict"] == "wrong_amount" and heard["slip"]["words"] == "65% more rain"
    assert heard["slip"]["why"].startswith("You turned a chance into an amount of rain.")


def test_help_for_a_wrong_fact_names_it_and_hides_a_wrong_better_sentence():
    forecast, said = forecast_for(report(), 0, "Kitui"), SAID + " They start in June."
    good, bad = fake(True, "They start in June.", "The report says October."), fake(True, "They start in June.", "The report says October.", bad_better=True)
    helped = help_with(said, RIGHT.model_dump(), good, forecast)
    assert helped["problem"] == "The report says October." and helped["cause_words"] == "They start in June." and helped["better_sentence"]
    practice._slips.clear()  # as if this were another try
    assert help_with(said, RIGHT.model_dump(), bad, forecast)["better_sentence"] is None


def test_no_help_is_paid_for_when_all_is_well():
    client, forecast = fake(), forecast_for(report(), 0, "Kitui")
    listen(SAID, client, forecast)
    before = len(client.calls)
    assert help_with(SAID, RIGHT.model_dump(), client, forecast) is None and len(client.calls) == before


@pytest.mark.parametrize("quote, passes", [("Clean your ditches before the storm.", True), ("Hail is certain.", False)])
def test_the_whole_report_is_checked_before_saying_it_is_missing(quote, passes):
    forecast = forecast_for(report(), 0, "Kitui") | {"report_text": "[Page 1]\nIntro.\n[Page 2]\nClean your ditches before the storm."}
    said = SAID + " A storm is coming."
    more = {Support: Support(quote=quote, supported=True)}
    result = listen(said, fake(wrong=True, words="A storm is coming", why="I couldn't find that.", missing=True, more=more), forecast)
    assert (result["slip"] is None) is passes


def test_a_contradiction_gets_no_second_chance():
    client = fake(wrong=True, words="not certain", why="Wrong.", more={Support: Support(quote="x", supported=True)})
    assert listen(SAID, client, forecast_for(report(), 0, "Kitui"))["slip"] and Support not in client.calls


def test_learn_finds_an_answer_in_the_whole_report_and_gives_its_page():
    forecast = forecast_for(report(), 0, "Kitui") | {"report_text": "[Page 1]\nIntro.\n[Page 2]\nClean your ditches before the storm."}
    lesson = coach.Lesson(on_topic=True, answer="I don't know.", forecast_covers_it=False)
    good = FullAnswer(answer="Clean them first.", quote="Clean your ditches before the storm.", answered=True)
    assert practice.answer("Ditches?", fake(more={coach.Lesson: lesson, FullAnswer: good}), forecast)["page"] == 2
    made_up = good.model_copy(update={"quote": "Dig a well."})
    assert practice.answer("Ditches?", fake(more={coach.Lesson: lesson, FullAnswer: made_up}), forecast)["answer"] == "I don't know."


def test_an_off_topic_question_never_reaches_the_report():
    lesson = coach.Lesson(on_topic=False, answer="Paris.", forecast_covers_it=False)
    client = fake(more={coach.Lesson: lesson})  # it has no FullAnswer, so asking for one would fail
    assert practice.answer("Capital of France?", client, coach.FORECAST | {"report_text": "[Page 1]\nRain."})["answer"] == coach.OFF_TOPIC
