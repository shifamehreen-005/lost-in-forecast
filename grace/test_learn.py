"""Checks learning and practising without AI calls, so it is free to run."""

import pytest

import learn
from claude import AnswerError
from learn import Heard, Point, Points, Verdict, Wrong, main_points, practise, with_place

TEXT = "[Page 1]\nHeavy rain may cause floods in the south.\n[Page 2]\nIt will be 2 degrees warmer than average in the north."
FLOOD = dict(topic="Floods", say="Heavy rain may cause floods.", place="the south", quote="Heavy rain may cause floods in the south.", page=1, question="Is my land at risk?")
HEAT = dict(topic="Heat", say="It will be 2 degrees warmer than average.", place="the north", quote="It will be 2 degrees warmer than average in the north.", page=2, question="Will it be hot?")


def replies(monkeypatch, *forms):
    waiting, asked = list(forms), []

    def fake(client, system, messages, form, **_):
        asked.append(system + str(messages))
        assert isinstance(waiting[0], form)
        return waiting.pop(0)

    monkeypatch.setattr(learn, "ask_form", fake)
    return asked


def verdict(**change):
    return Verdict(**dict(understood=True, wrong_words="", note="Clear.", better="") | change)


def test_only_points_that_pass_both_checks_are_taught(monkeypatch):
    made_up = Point(**FLOOD | {"quote": "Locusts will arrive in the south soon."})
    replies(monkeypatch, Points(points=[Point(**FLOOD), made_up, Point(**HEAT)]), Wrong(wrong=[2], problems="Only the north."),
            Points(points=[Point(**FLOOD), made_up, Point(**HEAT)]), Wrong(wrong=[2], problems="Only the north."))
    got = main_points(None, TEXT)
    assert [(p["topic"], p["page"]) for p in got] == [("Floods", 1)]


def test_nothing_is_taught_if_nothing_passes(monkeypatch):
    replies(monkeypatch, *[Points(points=[Point(**FLOOD)]), Wrong(wrong=[1], problems="Not said.")] * 2)
    with pytest.raises(AnswerError):
        main_points(None, TEXT)


def test_grace_never_sees_the_point(monkeypatch):
    asked = replies(monkeypatch, Heard(reply="Oh.", believes="Floods may come."), verdict())
    assert practise("Water may cover low land.", FLOOD, None)["good"]
    assert FLOOD["say"] not in asked[0] and FLOOD["quote"] not in asked[0] and FLOOD["say"] in asked[1]


def test_a_wrong_word_counts_even_if_grace_understood(monkeypatch):
    replies(monkeypatch, Heard(reply="Oh.", believes="Floods may come."), verdict(wrong_words="on Monday", better="Heavy rain may cause floods."))
    got = practise("Floods may come on Monday.", FLOOD, None)
    assert not got["good"] and got["words"] == "on Monday"


def test_words_the_advisor_never_said_are_not_blamed(monkeypatch):
    replies(monkeypatch, Heard(reply="Oh.", believes="Floods may come."), verdict(wrong_words="on Friday"))
    assert practise("Floods may come.", FLOOD, None)["good"]


def test_a_better_sentence_with_a_new_number_is_replaced_by_the_checked_point(monkeypatch):
    replies(monkeypatch, Heard(reply="Eh?", believes="I am unsure."), verdict(understood=False, better="Expect 80 floods."))
    assert practise("Hydrological hazard.", FLOOD, None)["better"] == FLOOD["say"] + " This is for the south."


@pytest.mark.parametrize("sentence,place,wanted", [
    ("Very likely wet, above 90%.", "southern Ethiopia and north-eastern Kenya", "Very likely wet, above 90%. This is for southern Ethiopia and north-eastern Kenya."),
    ("Wet in southern Ethiopia.", "southern Ethiopia and north-eastern Kenya", "Wet in southern Ethiopia. This is for southern Ethiopia and north-eastern Kenya."),
    ("Wet in Ethiopia and Kenya.", "southern Ethiopia and north-eastern Kenya", "Wet in Ethiopia and Kenya."), ("It will be wet.", "", "It will be wet.")])
def test_a_better_sentence_always_says_where(sentence, place, wanted):
    assert with_place(sentence, place) == wanted


def test_a_gap_in_the_list_is_filled(monkeypatch):
    asked = replies(monkeypatch, Points(points=[Point(**FLOOD)]), Wrong(wrong=[], problems="The north is missing."),
                    Points(points=[Point(**FLOOD), Point(**HEAT)]), Wrong(wrong=[], problems=""))
    assert [p["topic"] for p in main_points(None, TEXT)] == ["Floods", "Heat"]
    assert "The north is missing." in asked[2]


def test_a_scan_keeps_the_page_each_point_came_from_but_is_never_called_checked(monkeypatch):
    monkeypatch.setattr(learn, "page_count", lambda data, kind: 2)
    lost = Point(**HEAT | {"page": 9})  # the scan has two pages
    replies(monkeypatch, Points(points=[Point(**FLOOD), lost]), Wrong(wrong=[], problems=""))
    assert [(p["page"], p["checked"]) for p in main_points(None, "", b"scan", "application/pdf")] == [(1, False), (None, False)]
