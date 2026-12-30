"""Checks the coach's code with a fake AI, so it is free to run."""

import json
from types import SimpleNamespace

import pytest

from claude import AnswerError
import coach
from coach import Correction, Lesson, correct, easy_to_hear, quote_is_real, teach
from grace import GraceAnswer

SAID = "There's a chance of above-normal rain this season, so keep that in mind."
WETTER = {"reply": "Good, rain!", "expects": "wetter", "how_sure": "likely", "action": "", "because_words": ""}


class FakeClaude:
    """Gives back prepared answers in order, and remembers what it was sent."""

    def __init__(self, *answers, stop_reason="end_turn"):
        self.answers, self.sent, self.stop_reason = list(answers), [], stop_reason
        self.messages = SimpleNamespace(parse=self.parse)

    def parse(self, **request):
        self.sent.append(request)
        return SimpleNamespace(stop_reason=self.stop_reason, parsed_output=self.answers.pop(0))


def fix(cause="a chance of above-normal rain", better="Most likely drier, but not certain."):
    return Correction(problem="It hides that the chance is small.", cause_words=cause, better_sentence=better)


def grace(expects="drier", how_sure="likely"):
    return GraceAnswer(reply="", expects=expects, how_sure=how_sure, action="", because_words="")


@pytest.mark.parametrize("quote, real", [
    ("a chance of above-normal rain", True),
    ("“A chance of above-normal  rain.”", True),  # case, spacing and quote marks don't matter
    ("There’s a chance", True),  # curly apostrophe
    ("a small chance of rain", False),
    ("hance of above", False),  # must be whole words
    ("", False),
])
def test_quote_must_be_in_what_was_said(quote, real):
    assert quote_is_real(quote, SAID) is real


def test_practice_shows_a_real_quote_and_a_sentence_that_worked():
    result = correct(SAID, WETTER, "wrong_direction", FakeClaude(fix(), grace()))
    assert result["cause_words"] == "a chance of above-normal rain"
    assert result["better_sentence"] == "Most likely drier, but not certain."


def test_practice_hides_an_invented_quote():
    result = correct(SAID, WETTER, "wrong_direction", FakeClaude(fix(cause="it will pour"), grace()))
    assert result["cause_words"] is None
    assert result["problem"]


def test_practice_hides_a_sentence_a_fresh_grace_misunderstands():
    result = correct(SAID, WETTER, "wrong_direction", FakeClaude(fix(), grace("wetter")))
    assert result["better_sentence"] is None


def test_fresh_grace_hears_only_the_new_sentence():
    client = FakeClaude(fix(), grace())
    correct(SAID, WETTER, "wrong_direction", client)
    assert client.sent[1]["messages"] == [{"role": "user", "content": "Most likely drier, but not certain."}]


def test_no_ai_call_when_grace_understood():
    client = FakeClaude()
    assert correct(SAID, WETTER, "match", client) is None
    assert client.sent == []


def test_learn_sends_the_forecast_and_the_earlier_chat():
    client = FakeClaude(Lesson(on_topic=True, answer="It is the middle season.", forecast_covers_it=True))
    history = [{"role": "user", "content": "What is this?"}, {"role": "assistant", "content": "A rain forecast."}]
    assert teach("What is a median?", client, history)["answer"] == "It is the middle season."
    assert client.sent[0]["messages"] == history + [{"role": "user", "content": "What is a median?"}]
    assert "30% chance" in client.sent[0]["system"]


def test_learn_rejects_an_empty_question():
    with pytest.raises(ValueError):
        teach("  ", FakeClaude())


def test_a_refused_answer_is_an_error_not_a_lesson():
    with pytest.raises(AnswerError):
        teach("Hi?", FakeClaude(None, stop_reason="refusal"))


@pytest.mark.parametrize("text, easy", [
    ("Less rain than usual is more likely this season. About 7 out of 10 seasons like this turn out drier. It's not certain.", True),
    ("It will probably be drier than the middle season.", False),
    ("There is a 70% chance of less rain.", False),
    ("There is a seventy percent chance of less rain.", False),
    ("The rain " + "really " * 20 + "might not come.", False),  # too long to follow by ear
    ("One. Two. Three. Four. Five.", False),  # too many sentences
])
def test_better_sentence_must_be_easy_to_hear(text, easy):
    assert easy_to_hear(text) is easy


def test_practice_hides_hard_wording_without_asking_grace():
    client = FakeClaude(fix(better="A drier season than the median is likely."))
    assert correct(SAID, WETTER, "wrong_direction", client)["better_sentence"] is None
    assert len(client.sent) == 1


def test_an_off_topic_answer_is_never_shown():
    client = FakeClaude(Lesson(on_topic=False, answer="The capital of France is Paris.", forecast_covers_it=True))
    lesson = teach("What is the capital of France?", client)
    assert lesson["answer"] == coach.OFF_TOPIC and not lesson["forecast_covers_it"]
