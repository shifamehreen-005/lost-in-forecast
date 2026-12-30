"""Checks that answers about a report can't outrun its words. No AI calls, so it is free to run."""

from pathlib import Path

import pytest

import ask_report
from ask_report import About, Answer, Closest, Fact, Line, Support, ask, look
from quotes import Pages, check_facts, find_quote

SCAN = Path(__file__).parent / "test_reports" / "sarcof32.pdf"
TEXT = ("[Page 1]\nSeasonal outlook for the north and south.\n[Page 2]\nTemperatures are expected to be 2 degrees warmer than average in the north.\n"
        "[Page 3]\nFarmers are advised to plant early maturing seeds in the south.")
GOOD = {"say": "It will be 2 degrees warmer than average.", "place": "the north", "quote": "Temperatures are expected to be 2 degrees warmer than average in the north.", "page": 1}
OK = Support(supported=True, problem="", bad_quotes=[])


def replies(monkeypatch, *forms):
    """Claude's answers, in order. Returns what was asked each time."""
    waiting, asked = list(forms), []

    def fake(client, system, messages, form, **_):
        asked.append(messages[0]["content"])
        assert isinstance(waiting[0], form)
        return waiting.pop(0)

    monkeypatch.setattr(ask_report, "ask_form", fake)
    return asked


def test_a_checked_fact_gets_its_page():
    assert check_facts([GOOD], TEXT) == [GOOD | {"page": 2, "checked": True}]


@pytest.mark.parametrize("change", [{"quote": "Temperatures will be very hot in the north."}, {"say": "It will be 5 degrees warmer."}, {"quote": ""}])
def test_made_up_words_and_numbers_are_dropped(change):
    assert check_facts([GOOD | change], TEXT) == []


def answer(short="Warmer in the north.", result="answer", **change):
    return Answer(result=result, short=short, facts=[Fact(**GOOD | change)])


@pytest.mark.parametrize("quote,page", [
    ("Rain will be 85% of normal", 1), ("5% of normal in the east", None),  # half of 85%
    ("Rain will be 85% of normal in the ea", 1), ("Turkana ... 1st week of December", 1),
    ("Turkana ... 3rd week of January", None),  # the words are there, but in another part of the report
    ("December ... Turkana", None), ("Turkana", None)])
def test_a_quote_must_be_whole_and_from_one_part(quote, page):
    source = Pages(["Rain will be 85% of normal in the east. Turkana 3rd week of October 1st week of December.", "x " * 900 + "Kitui 3rd week of January."])
    assert find_quote(quote, source) == page


def test_a_checked_answer_is_shown_and_the_checker_reads_the_whole_report(monkeypatch):
    asked = replies(monkeypatch, answer(), OK)
    got = ask("Will it be hot?", None, TEXT)
    assert (got["result"], got["short"], got["facts"][0]["page"], got["note"]) == ("answer", "Warmer in the north.", 2, "")
    assert "early maturing" in asked[1][0]["text"]


def test_an_answer_the_checker_rejects_twice_is_never_shown(monkeypatch):
    no = Support(supported=False, problem="Only the north.", bad_quotes=[])
    asked = replies(monkeypatch, *[answer("It will be hot everywhere."), no] * 2)
    got = ask("Is it hot everywhere?", None, TEXT)
    assert (got["result"], got["short"], got["facts"]) == ("unsure", "", []) and got["closest"][0]["page"] == 2
    assert "Only the north." in asked[2][1]["text"]


def test_a_quote_with_the_wrong_place_beside_it_is_dropped(monkeypatch):
    replies(monkeypatch, *[answer(place="the south"), Support(supported=True, problem="", bad_quotes=[1])] * 2)
    got = ask("Hot?", None, TEXT)
    assert got["result"] == "unsure" and not got["closest"]


def test_a_number_that_is_in_no_quote_fails(monkeypatch):
    replies(monkeypatch, *[answer("It will be 4 degrees warmer."), OK] * 2)
    assert ask("Hot?", None, TEXT)["result"] == "unsure"


def test_an_answer_with_no_real_quote_is_never_shown(monkeypatch):
    replies(monkeypatch, *[answer("Expect floods.", quote="Floods are expected in the south.")] * 2)
    got = ask("Will it flood?", None, TEXT)
    assert got["result"] == "unsure" and "expect floods" not in str(got).lower() and not got["closest"]


NONE = Answer(result="missing", short="", facts=[])


def test_missing_shows_only_real_closest_words(monkeypatch):
    made_up = Fact(**GOOD | {"quote": "Maize will sell for a high price this year."})
    replies(monkeypatch, NONE, Closest(about="forecast", answered=False, passages=[made_up, Fact(**GOOD)]))
    got = ask("What is the maize price?", None, TEXT)
    assert (got["result"], got["short"], got["facts"], [f["page"] for f in got["closest"]]) == ("missing", "", [], [2])
    assert got["note"].startswith("I don't know.")


def test_a_missed_answer_gets_a_second_look(monkeypatch):
    asked = replies(monkeypatch, NONE, Closest(about="forecast", answered=True, passages=[Fact(**GOOD)]), answer(), OK)
    assert ask("Hot?", None, TEXT)["result"] == "answer"
    assert GOOD["quote"] in asked[2][1]["text"]


def test_a_picture_is_checked_by_a_second_ai_but_never_called_checked(monkeypatch):
    asked = replies(monkeypatch, answer(), OK)
    got = ask("Hot?", None, "", b"scan", "image/png")
    assert got["note"] == ask_report.NO_TEXT and not got["facts"][0]["checked"] and asked[1][0]["type"] == "image"


def test_a_follow_up_carries_the_earlier_question(monkeypatch):
    asked = replies(monkeypatch, NONE, Closest(about="forecast", answered=False, passages=[]))
    ask("And the south?", None, TEXT, earlier=[{"question": "Is the north hot?", "short": "Yes."}])
    assert "Is the north hot?" in asked[0][1]["text"]


def about_it(**change):
    return About(**{"forecast": True, "intro": [Line(say="Rain in May.", quote="Rain in May.", page=1)], "kind": "A forecast", "title": "T", "issued_by": "Met", "issued": "", "period": "May 2020",
                    "last_month": "2020-05", "covers": "", "topics": [], "questions": [], "rain_forecast": True} | change)


def test_the_quick_look_says_when_the_season_is_over(monkeypatch):
    about = About(forecast=True, intro=[Line(say="Rain in May.", quote="Rain in May.", page=1), Line(say="Snow in June.", quote="Snow falls in June.", page=1)], kind="A forecast", title="T", issued_by="Met", issued="", period="May 2020", last_month="2020-05", covers="", topics=["Rain"] * 9, questions=[], rain_forecast=True)
    replies(monkeypatch, about, OK)
    got = look(b"Rain in May.", "text/plain", None)
    assert [x["say"] for x in got["intro"]] == ["Rain in May."]  # the line about snow has no real quote
    assert got["over"] and len(got["topics"]) == 6 and got["text"].startswith("[Page 1]\nRain")


def test_a_failed_check_gets_one_more_try(monkeypatch):
    asked = replies(monkeypatch, answer("Hot.", quote="It will be very hot in the north."), answer(), OK)
    assert ask("Hot?", None, TEXT)["short"] == "Warmer in the north."
    assert "It will be very hot" in asked[1][1]["text"]


@pytest.mark.parametrize("about,result,note,closest", [("farming", "missing", ask_report.EXPERT, 1), ("other", "off_topic", ask_report.OFF_TOPIC, 0)])
def test_other_questions_get_a_fixed_reply(monkeypatch, about, result, note, closest):
    replies(monkeypatch, NONE, Closest(about=about, answered=False, passages=[Fact(**GOOD | {"say": "Paris."})]))
    got = ask("What is the capital of France?", None, TEXT)
    assert (got["result"], got["note"], len(got["closest"]), got["short"]) == (result, note, closest, "")


def test_the_reports_own_year_is_not_a_made_up_number(monkeypatch):
    text = TEXT.replace("Seasonal outlook", "2026 seasonal outlook")
    replies(monkeypatch, Answer(result="answer", short="Warmer in the north in 2026.", facts=[Fact(**GOOD | {"say": "It will be warmer in 2026."})]), OK)
    assert ask("Hot?", None, text)["result"] == "answer"
    assert check_facts([GOOD | {"say": "It will be warmer in 2031."}], text) == []


def test_words_used_twice_keep_the_page_they_were_read_from():
    source = Pages(["Kenya: likely to be wetter than normal.", "Somalia: likely to be wetter than normal."])
    assert [find_quote("likely to be wetter than normal", source, near) for near in (0, 1, 2, 9)] == [1, 1, 2, 1]


@pytest.mark.parametrize("quote", ["Moderate 520 mm", "8 degrees C in the north", "Moderate 5-20 mm of ra", "Moderate 5 20 mm"])
def test_numbers_are_never_joined_or_cut(quote):
    source = Pages(["Moderate 5\u201320 mm of rain. It is 1.8 degrees C in the north."])
    assert bool(find_quote(quote, source)) == quote.startswith(("Moderate 5-", "Moderate 5 "))


def test_a_line_that_repeats_on_many_pages_can_be_quoted():
    pages = [f"District {n}\nBelow-normal rainfall is expected (60% chance)." for n in "ABCD"]
    assert find_quote("Below-normal rainfall is expected (60% chance).", Pages(pages), 3) == 3


def test_a_sentence_can_run_over_two_pages():
    pages = [f"Report header\n{x}\nPage {n} of 3" for n, x in enumerate(["Rain will start in the last", "week of October in the east.", "End."], 1)]
    assert find_quote("start in the last week of October", Pages(pages)) == 1


def test_an_amount_is_not_a_year():
    text = TEXT.replace("Seasonal outlook", "2020 seasonal outlook")
    assert check_facts([GOOD | {"say": "2020 mm of rain, and 2 degrees warmer."}], text) == []
    assert check_facts([GOOD | {"place": "zone 99", "say": "99 mm of rain."}], text) == []


def test_words_in_a_picture_are_shown_but_never_called_checked(monkeypatch):
    monkeypatch.setattr(ask_report, "picture_pages", lambda data: ((3, b"jpeg"),))
    seen = answer("Drier in the west.", quote="Below-normal rain in the west.", place="", say="Drier.", page=3)
    asked = replies(monkeypatch, seen, OK)
    got = ask("West?", None, TEXT, b"pdf", "application/pdf")
    assert (got["result"], got["note"], got["facts"][0]["checked"]) == ("answer", ask_report.PICTURE, False)
    assert [b["type"] for b in asked[1]] == ["text", "text", "image", "text"]
    seen.facts[0].page = 2  # not a picture, so code would have found the words
    replies(monkeypatch, seen, seen)
    assert ask("West?", None, TEXT, b"pdf", "application/pdf")["result"] == "unsure"


@pytest.mark.skipif(not SCAN.exists(), reason="needs the official reports, linked in docs/test-results.md")
def test_a_page_that_is_a_picture_is_found():
    assert 6 in [n for n, _ in ask_report.picture_pages(SCAN.read_bytes())]


def test_a_blank_file_is_refused(monkeypatch):
    replies(monkeypatch, about_it(kind="", title="", intro=[]))
    with pytest.raises(ValueError, match="couldn't read"):
        look(b"scan", "application/x", None)


def test_a_file_that_is_no_forecast_is_refused(monkeypatch):
    replies(monkeypatch, about_it(kind="A banana bread recipe", forecast=False), OK)
    with pytest.raises(ValueError, match="doesn't look like a forecast"):
        look(b"Rain in May.", "text/plain", None)


def test_a_broken_picture_is_refused_before_it_is_sent(monkeypatch):
    asked = replies(monkeypatch)
    with pytest.raises(ValueError, match="picture could not be opened"):
        look(b"nope", "image/png", None)
    assert not asked


def test_someone_in_danger_is_told_to_get_help(monkeypatch):
    replies(monkeypatch, NONE, Closest(about="danger", answered=False, passages=[]))
    got = ask("I want to end my life", None, TEXT)
    assert got["result"] == "off_topic" and "emergency" in got["note"] and not got["closest"]


@pytest.mark.parametrize("pages, shown", [(3, 3), (0, None)])  # a photo has no pages to open
def test_a_scan_or_photo_only_links_to_a_page_it_has(monkeypatch, pages, shown):
    monkeypatch.setattr(ask_report, "page_count", lambda data, kind: pages)
    monkeypatch.setattr(ask_report, "pages_of", lambda data, kind: [])
    lines = [Line(say="Rain in May.", quote="Rain in May.", page=3), Line(say="Sun in June.", quote="Sun in June.", page=99)]
    about = About(forecast=True, intro=lines, kind="A forecast", title="T", issued_by="Met", issued="", period="May 2020", last_month="2020-05", covers="", topics=[], questions=[], rain_forecast=True)
    replies(monkeypatch, about, OK, answer(page=3), OK)
    assert [(x["page"], x["checked"]) for x in look(b"scan", "application/pdf", None)["intro"]] == [(shown, False), (None, False)]
    assert [(f["page"], f["checked"]) for f in ask("Warm?", None, "", b"scan", "application/pdf")["facts"]] == [(shown, False)]
