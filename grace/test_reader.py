"""Checks the report reader's code. No AI calls, so it is free to run."""

from datetime import date
from types import SimpleNamespace

import pytest

import reader
from compare import compare
from pages import clean_pages
from brief import brief_for, find_places, no_lean_note
from forecast import WORDS, _chance_count, _how_likely, count, lean, make_cases, make_forecast, terms_for
from practice import amount_slip
from quotes import Source
from reader import Checks, MapZone, MapZones, Places, PointCheck, Points, _map_chances, problem_with, read_report
from wording import season_over

TEXT = "Zone II: In this zone (green), the prob-\nability for above normal\n category is 65%; the probabilities for the normal and below normal categories are 25% and \n10%, respectively."
QUOTE = "the probability for above normal category is 65%; the probabilities for the normal and below normal categories are 25% and 10%, respectively."
REPORT = {"title": "Outlook", "issued_by": "Centre", "period": "October to December 2026"}


def place(below=10, normal=25, above=65, quote=QUOTE):
    return {"name": "Zone II", "covers": "green", "below": below, "normal": normal, "above": above, "quote": quote, "checked": True, "outlook": "none"}


def test_numbers_must_add_up():
    assert problem_with(place()) is None
    assert problem_with(place(above=90))


@pytest.mark.parametrize("shares, n, counts", [([10, 25, 65], 20, [2, 5, 13]), ([5, 5, 90], 20, [1, 1, 18]), ([45, 35, 20], 20, [9, 7, 4]),
                                               ([20, 30, 50], 10, [2, 3, 5]), ([33, 33, 34], 20, [7, 6, 7]), ([33, 33, 33], 20, [7, 7, 6])])
def test_counts_match_the_percentages(shares, n, counts):
    assert count(shares) == (n, counts)
    assert sum(counts) == n


@pytest.mark.parametrize("shares, expects", [([10, 25, 65], "wetter"), ([45, 35, 20], "drier"), ([25, 50, 25], "normal"), ([33, 33, 34], "unsure"), ([20, 39, 41], "unsure")])
def test_code_works_out_the_lean(shares, expects):
    assert lean(shares) == expects


def test_the_key_works_with_the_judge():
    key = make_forecast(REPORT, place())["answer_key"]
    assert compare("wetter", "likely", key) == "match"
    assert compare("wetter", "certain", key) == "too_certain"
    assert compare("drier", "likely", key) == "wrong_direction"
    level = make_forecast(REPORT, place(33, 33, 34))["answer_key"]
    assert compare("unsure", "unsure", level) == "match"
    assert compare("wetter", "likely", level) == "wrong_direction"


@pytest.mark.parametrize("said, slip", [
    ("The forecast says 65 percent more rain than normal.", "65 percent more rain"), ("Expect sixty-five per cent more rain!", "sixty-five per cent more rain"),
    ("There is a 65% chance of more rain.", None), ("That doesn't mean 65% more rain.", None)])
def test_a_chance_turned_into_an_amount_is_caught(said, slip):
    assert amount_slip(said) == slip


@pytest.mark.parametrize("shares", [(10, 25, 65), (45, 35, 20), (25, 50, 25), (33, 33, 34)])
def test_cases_and_terms_fit_every_kind_of_report(shares):
    forecast = make_forecast(REPORT, place(*shares))
    cases = make_cases(forecast)
    assert {"clear", "confusing", "open"} == {c["label"] for c in cases}
    assert len({c["id"] for c in cases}) == len(cases)
    assert all(0 < len(c["explanation"]) <= 600 for c in cases)
    assert "30%" not in str(terms_for("a 65% chance of above normal rainfall", forecast))


# ---- Reading a report, with a fake AI --------------------------------------------------------

UGANDA = [
    "Outlook page 1\nNear normal means 75% to 125% of the average.\nNorth Region (Districts: Gulu, Lira) Rain is expected to begin around mid-March and to\nOffice 1",
    "Outlook page 2\nease by early June. The region is likely to get near-normal to above-\nnormal rainfall.\nOffice 2",
    "Outlook page 3\nFloods may occur in low areas of Lira. Farmers should dig drainage channels.\nOffice 3",
]
WORDED = {"name": "North Region", "covers": "Gulu, Lira", "period": "March to May 2026", "first_month": "2026-03", "last_month": "2026-05",
          "outlook": "normal_to_above", "below": [], "normal": [], "above": [], "quote": "The region is likely to get near-normal to above-normal rainfall.",
          "starts": "around mid-March", "peak": "", "ends": "by early June",
          "timing_quote": "Rain is expected to begin around mid-March and to ease by early June.", "how_likely": "", "how_likely_quote": ""}
FLOOD = {"topic": "risks", "say": "Low places may flood.", "area": "Lira", "quote": "Floods may occur in low areas of Lira."}


def fake_ai(places, points, second=None, supported=True, times=None):
    """Answers each kind of question with prepared data. `second` is what the blind checker reads."""
    def parse(output_format, **_):
        if output_format is Places:
            out = Places(title="Outlook", issued_by="Office", issued="", normal_means="Near normal means 75% to 125% of the average.", places=places, times=times or [])
        elif output_format is Points:
            out = Points(points=points)
        else:
            reads = second or [{k: p[k] for k in ("outlook", "below", "normal", "above")} | {"chance_fits": True} for p in places]
            out = Checks(outlooks=[{"id": i, "chance_fits": True} | r for i, r in enumerate(reads)], points=[{"id": i, "supported": supported, "places": [0]} for i in range(len(points))])
        return SimpleNamespace(stop_reason="end_turn", parsed_output=out)
    return SimpleNamespace(messages=SimpleNamespace(parse=parse))


def read(places=(WORDED,), points=(FLOOD,), text="\n".join(clean_pages(UGANDA)), **options):
    return read_report(text.encode(), "text/plain", fake_ai(list(places), list(points), **options))


def test_a_sentence_over_two_pages_is_found_and_footers_are_ignored():
    source = Source(UGANDA)
    assert source.find(WORDED["timing_quote"]) == 1
    assert source.find(WORDED["quote"]) == 2
    assert source.find("Farmers should dig ... channels.") == 3
    assert source.find("channels ... Floods may occur in low areas") is None  # wrong order
    assert source.find("The rains will fail.") is None
    assert source.find("") is None


def test_a_report_in_words_gives_a_checked_answer_without_numbers():
    report = read()
    place_ = report["places"][0]
    assert place_["checked"] and place_["starts"] == "around mid-March"
    forecast = make_forecast(report, place_)
    assert "125%" in forecast["note"] and forecast["shares"] is None
    assert not any(c.isdigit() for c in forecast["answer_key"]["plain_meaning"])
    key = forecast["answer_key"]
    assert compare("normal", "likely", key) == compare("wetter", "likely", key) == "match"
    assert compare("drier", "likely", key) == "wrong_direction"
    assert not any("None" in c["explanation"] or " 0 " in c["explanation"] for c in make_cases(forecast))


@pytest.mark.parametrize("outlook", list(WORDS))
def test_every_worded_outlook_makes_a_forecast_and_cases(outlook):
    report = read([WORDED | {"outlook": outlook}])
    assert make_cases(make_forecast(report, report["places"][0]))


def test_a_time_that_is_not_in_the_report_is_not_shown():
    report = read([WORDED | {"starts": "around early April"}])
    assert report["places"][0]["starts"] == ""


def test_places_are_unchecked_when_the_second_read_disagrees():
    different = {"outlook": "below", "below": [], "normal": [], "above": []}
    assert not read(second=[different])["places"][0]["checked"]


def test_swapped_percentages_are_caught():
    numbers = {k: "" for k in ("starts", "peak", "ends", "timing_quote")} | {"covers": "green", "quote": QUOTE, "outlook": "none"}
    right, swapped = {"below": [10], "normal": [25], "above": [65]}, {"below": [65], "normal": [25], "above": [10]}
    check = {"outlook": "none"} | right
    assert read([WORDED | numbers | right], [], TEXT, second=[check])["places"][0]["checked"]
    assert not read([WORDED | numbers | swapped], [], TEXT, second=[check])["places"][0]["checked"]


def test_split_categories_are_added_up_by_code():
    table = "Deficient 35 16\nBelow Normal 31 17\nNormal 27 33\nAbove Normal 6 16\nExcess 1 17"
    report = read([WORDED | {"covers": "", "below": [35, 31], "normal": [27], "above": [6, 1], "quote": table, "timing_quote": ""}], [], table)
    p = report["places"][0]
    assert (p["below"], p["normal"], p["above"], p["checked"]) == (66, 27, 7, True)


def test_unproven_points_are_left_out_and_said_so():
    invented = FLOOD | {"quote": "The rains will be late."}
    wrong_number = FLOOD | {"say": "9 places may flood."}
    for points, options in (([invented], {}), ([wrong_number], {}), ([FLOOD], {"supported": False})):
        brief = brief_for(read(points=points, **options), 0)
        assert not brief["lines"][1:]
        assert "What could go wrong" in brief["check_yourself"]
        assert "What could go wrong" not in brief["not_found"]


def test_the_short_version_puts_the_main_message_and_timing_first():
    brief = brief_for(read(), 0)
    assert brief["main"]["short"] == "The usual rain, or more than usual."
    assert [line["key"] for line in brief["lines"]] == ["start", "risks"]
    assert brief["lines"][0]["say"] == "The rains should start around mid-March."
    assert "Dry spells" in brief["not_found"]


def test_a_busy_advisor_sees_two_lines_and_nothing_is_lost():
    more = [FLOOD | {"topic": t, "say": f"About {t}."} for t in ("risks", "advice", "dry_spells", "heat")]
    brief = brief_for(read(points=more), 0)
    assert [x["key"] for x in brief["lines"]] == ["start", "advice"]
    assert {"risks", "dry_spells", "heat", "end"} <= {x["key"] for x in brief["more"]}


def test_a_district_finds_its_region():
    report = read()
    assert find_places(report, "lira") == [0]
    assert find_places(report, "Kampala") == [] == find_places(report, "")


def test_an_old_season_is_flagged():
    today = date(2026, 5, 31)
    assert season_over("2026-05", today) is False
    assert season_over("2026-04", today) is True
    assert season_over("soon") is None
    assert "already ended" in read([WORDED | {"last_month": "2020-05"}])["warnings"][0]


def test_a_report_without_a_rain_forecast_is_refused():
    with pytest.raises(ValueError):
        read([])


# ---- Problems found by reading the results on real reports -----------------------------------

def test_words_that_are_not_a_time_are_never_shown_as_one():
    sentence = "El Nino may delay the onset of seasonal rains."
    report = read([WORDED | {"starts": "may delay the onset of seasonal rains", "timing_quote": sentence, "ends": ""}], [],
                  WORDED["quote"] + " Gulu, Lira. " + sentence)
    assert report["places"][0]["starts"] == ""


def test_an_area_named_as_an_exception_is_not_a_match():
    places = [{"name": "Many parts", "covers": "many parts of the country except some areas over Northeast"}, {"name": "Northeast", "covers": ""}]
    assert find_places({"places": places}, "Northeast") == [1]


def test_different_news_for_different_areas_is_shown_together():
    report = read([WORDED | {"starts": "", "ends": "", "timing_quote": ""}])
    item = {"places": [], "quote": "q", "page": 1, "checked": True}
    report["brief"][0]["items"] = [item | {"say": "Early.", "area": "the east"}, item | {"say": "Late.", "area": "the west"}]
    assert [x["say"] for x in brief_for(report, 0)["lines"]][:2] == ["Early.", "Late."]


def test_normal_is_not_called_a_third_when_the_report_uses_its_own_ranges():
    table = "Deficient 35 Below Normal 31 Normal 27 Above Normal 6 Excess 1"
    report = read([WORDED | {"covers": "", "below": [35, 31], "normal": [27], "above": [6, 1], "quote": table, "timing_quote": ""}], [], table)
    assert "third" not in make_forecast(report, report["places"][0])["note"]


TABLE = "Counties Onset Cessation\nKitui, Taita-\nTaveta and inland parts of Tana-\nRiver County\n3rd to 4th week of\nOctober\nContinues into January Fair\nLamu and Kilifi 2nd week of October 1st week of December Fair"
ROW = {"covers": "Kitui, Taita-Taveta and inland parts of Tana-River County", "starts": "3rd to 4th week of October", "ends": "Continues into January",
       "quote": "Kitui, Taita-Taveta and inland parts of Tana-River County 3rd to 4th week of October Continues into January"}
COUNTIES = WORDED | {"covers": "Kitui, Taita/Taveta, Tana River, Lamu, Kilifi", "starts": "", "ends": "", "timing_quote": ""}
COUNTY_TEXT = WORDED["quote"] + " Kitui, Taita/Taveta, Tana River, Lamu, Kilifi.\n" + TABLE


def test_dates_from_a_separate_table_are_matched_to_the_advisors_county():
    report = read([COUNTIES], [], COUNTY_TEXT, times=[ROW])
    for county in ("Kitui", "Taita/Taveta", "tana river"):
        brief = brief_for(report, 0, county)
        assert brief["lines"][0]["say"] == "The rains should start in the 3rd to 4th week of October."
        assert "The rains should continue into January." in [m["say"] for m in brief["more"]]
    assert brief_for(report, 0)["ask_area"] and not brief_for(report, 0)["lines"]
    assert not brief_for(report, 0, "Lamu")["lines"]
    assert {"Kitui", "Lamu"} <= set(report["areas"])
    assert sum("tana" in a.lower() and "river" in a.lower() for a in report["areas"]) == 1  # one spelling, not two


def test_another_countys_date_is_never_shown():
    other = {"topic": "start", "say": "Rains start in October.", "area": "Lamu and Kilifi", "quote": "Lamu and Kilifi 2nd week of October"}
    report = read([COUNTIES], [other], COUNTY_TEXT, times=[ROW])
    assert "October." not in str([x["say"] for x in brief_for(report, 0)["lines"]])


@pytest.mark.parametrize("change", [{"covers": "Lamu"}, {"starts": "2nd week of October"}, {"quote": "Kitui ... Continues into January"}])
def test_a_table_row_that_mixes_groups_is_not_used(change):
    report = read([COUNTIES], [], COUNTY_TEXT, times=[ROW | change])
    assert report["times"] == [] and any("start and end dates" in w for w in report["warnings"])


def test_a_quote_over_two_pages_points_to_the_right_page():
    source = Source(UGANDA)
    assert source.find(WORDED["timing_quote"], "around mid-March") == 1
    assert source.find(WORDED["timing_quote"], "by early June") == 2


def test_news_for_other_counties_is_not_shown():
    coast = {"topic": "heat", "say": "Extra heat is likely.", "area": "Lamu and Kilifi", "quote": "Lamu and Kilifi 2nd week of October"}
    report = read([COUNTIES], [coast], COUNTY_TEXT, times=[ROW])
    said = lambda county: str(brief_for(report, 0, county)["more"])
    assert "Extra heat" not in said("Kitui")
    assert "Extra heat" in said("Lamu") and "Extra heat" in said("")


def test_the_forecast_can_be_named_after_the_advisors_county():
    report = read([COUNTIES], [], COUNTY_TEXT)
    forecast = make_forecast(report, report["places"][0], "Kitui")
    assert forecast["place"] == "Kitui" and "Lamu" not in forecast["note"]


# ---- Reports that repeat the same words for many places ---------------------------------------

REPEATS = ["Ghana Rainfall Likely to be wetter than normal\nSomalia Temperature Hot Rainfall Likely to be wetter than normal\nSouth Sudan Rainfall Likely to be wetter than normal",
         "Mali Rainfall Climatological odds\nSudan Rainfall Likely to be wetter than normal\nKenya Temperature Hot\nRainfall Likely to be wetter than normal Likely to be wetter than normal\nUganda Rainfall none"]
NAMES_ = ["Ghana", "Somalia", "South Sudan", "Sudan", "Mali", "Kenya (north)", "Uganda"]
SAME = "Likely to be wetter than normal"


@pytest.mark.parametrize("name, page, starts, times", [("Kenya (north)", 2, "Kenya", 2), ("Sudan", 2, "Sudan", 1), ("South Sudan", 1, "South Sudan", 1), ("Ghana", 1, "Ghana", 1)])
def test_a_repeated_sentence_is_cited_from_the_places_own_row(name, page, starts, times):
    cite, at = Source(REPEATS).row_for(SAME, name, "", NAMES_)
    assert at == page and cite.startswith(starts) and cite.count(SAME) == times


def test_a_repeated_sentence_with_no_row_for_the_place_is_not_cited():
    assert Source(REPEATS).row_for(SAME, "Uganda", "", NAMES_) is None


def test_the_same_zone_name_in_two_seasons_is_told_apart_by_its_areas():
    source = Source(["Zone 1: Lesotho.\nMore rain is likely.\nZone 10: Malawi.\nMore rain is likely.", "Zone 1: Zambia.\nMore rain is likely."])
    assert source.row_for("More rain is likely.", "Zone 1", "Zambia", ["Zone 1", "Zone 10"]) == ("Zone 1: Zambia.\nMore rain is likely.", 2)


def test_a_name_inside_another_name_is_not_a_match():
    report = {"places": [{"name": n, "covers": ""} for n in ["Nigeria", "Somalia", "South Sudan", "Sudan (south)", "Niger"]] + [{"name": "Zone 1", "covers": "north Malawi, Taita-Taveta"}]}
    assert find_places(report, "Niger") == [4] and find_places(report, "Mali") == []
    assert find_places(report, "sudan") == [3] and find_places(report, "South Sudan") == [2]
    assert find_places(report, "Malawi") == [5] and find_places(report, "taita taveta") == [5]


def test_no_lean_is_said_plainly_and_only_to_that_place():
    text = "\n".join(clean_pages(UGANDA)) + "\nMali Rainfall Climatological odds this season."
    none = WORDED | {"name": "Mali", "covers": "", "outlook": "none", "quote": "Mali Rainfall Climatological odds", "starts": "", "peak": "", "ends": "", "timing_quote": ""}
    report = read([WORDED, none], text=text)
    assert no_lean_note(report, "Mali") == f"The report doesn't lean towards more or less rain in Mali for {WORDED['period']}. That doesn't mean a usual season: it could go any way."
    assert no_lean_note(report, "Hoima") == "" and "Mali" not in str(report["warnings"]) + str(brief_for(report, 0)["warnings"])


# ---- Mistakes two independent checkers found ----------------------------------------------------

def meaning(place_, extra=""):
    report = read([WORDED | place_], text="\n".join(clean_pages(UGANDA)) + "\n" + extra)
    return make_forecast(report, report["places"][0])["answer_key"]["plain_meaning"], report


def test_the_reports_own_chance_is_passed_on_and_an_unproven_one_is_not():
    glossary = "Likely to be above normal: probability of upper tercile is 51-75%"
    said, _ = meaning({"how_likely": "51-75%", "how_likely_quote": glossary}, glossary)
    assert said.endswith("It is not certain. The report puts the chance at 51% to 75%.")
    said, _ = meaning({"how_likely": "80%", "how_likely_quote": glossary}, glossary)
    assert said.endswith("It is not certain.") and "%" not in said
    said, _ = meaning({"how_likely": "High confidence", "how_likely_quote": "(High confidence)"}, "(High confidence)")
    assert said.endswith("It is not certain, but the report marks it \"high confidence\".")


def test_a_general_word_list_is_not_the_chance_of_this_forecast():
    # Kenya's glossary says "expected" means 76 to 90%, but its map gives 50% for above-average rain.
    glossary = "Expected 76-90% There is high confidence."
    said, _ = meaning({"how_likely": "76-90%", "how_likely_quote": glossary}, glossary)
    assert said.endswith("It is not certain.") and "76" not in said


def test_we_never_claim_the_report_gives_no_chance():
    said, report = meaning({})
    assert "does not say how likely" not in said + str(make_forecast(report, report["places"][0]))


def test_a_raised_chance_is_not_called_the_most_likely():
    quote = "There is an increased likelihood of above-average rainfall in Gulu, Lira."
    said, report = meaning({"outlook": "above", "quote": quote}, quote)
    assert said.startswith("The chance of more rain than usual is higher than normal.") and brief_for(report, 0)["main"]["lead"] == "Higher chance than normal"
    said, _ = meaning({"outlook": "above", "quote": quote}, quote + " Blue shows the category with the highest probability.")
    assert said.startswith("Most likely more rain")


@pytest.mark.parametrize("ends, quote, say", [
    ("a slight decrease around early June", "with a slight decrease around early June.", "The rains should drop slightly around early June, not stop."),
    ("around early June", "The rains are expected to relax around early June.", "The rains should ease around early June."),
    ("by early June", "with cessation by early June.", "The rains should end by early June.")])
def test_easing_is_not_called_ending(ends, quote, say):
    _, report = meaning({"starts": "", "ends": ends, "timing_quote": quote}, quote)
    assert say in [x["say"] for x in brief_for(report, 0)["more"]]


def test_a_forecast_over_two_pages_opens_the_page_with_the_forecast():
    source = Source(["North (Districts: Gulu)\nrain comes in March", "Usual rain is expected.\nSouth (Districts: Lira)\nUsual rain is expected."])
    assert source.row_for("Usual rain is expected.", "North", "Gulu", ["North", "South"])[1] == 2


def test_the_same_zone_in_two_seasons_is_told_apart_by_the_season():
    source = Source(["NOVEMBER-DECEMBER-JANUARY\nZone 12: Seychelles.\nMore rain is likely.", "DECEMBER-JANUARY-FEBRUARY\nZone 12: Seychelles.\nMore rain is likely."])
    assert source.row_for("More rain is likely.", "Zone 12", "Seychelles", ["Zone 12"], "2026-12")[1] == 2


def test_a_report_that_contradicts_itself_is_flagged():
    text = "Zone 1: Most of Lira. Less rain is expected there. Zone 2: Lira. More rain is expected there."
    base = WORDED | {"starts": "", "ends": "", "timing_quote": ""}
    report = read([base | {"name": "Zone 1", "covers": "Most of Lira", "outlook": "below", "quote": "Less rain is expected there."},
                   base | {"name": "Zone 2", "covers": "Lira", "outlook": "above", "quote": "More rain is expected there."}], [], text)
    assert any("Lira" in w and "two different" in w for w in brief_for(report, 0)["warnings"])
    for p in report["places"]:
        p["covers"] = "North and east Lira" if p["name"] == "Zone 1" else "North and west Gulu"
    assert not any("two different" in w for w in brief_for(report, 0)["warnings"])


def test_a_topic_missed_by_one_read_is_kept_from_the_other():
    client, turn = fake_ai([WORDED], []), []
    real = client.messages.parse
    def parse(output_format, **k):
        if output_format is Points:
            turn.append(1)
            return SimpleNamespace(stop_reason="end_turn", parsed_output=Points(points=[FLOOD] if len(turn) == 2 else []))
        got = real(output_format=output_format, **k)
        if output_format is Checks:
            got.parsed_output.points = [PointCheck(id=0, supported=True, places=[0])]
        return got
    client.messages.parse = parse
    brief = brief_for(read_report("\n".join(clean_pages(UGANDA)).encode(), "text/plain", client), 0)
    assert "What could go wrong" not in brief["not_found"]


@pytest.mark.parametrize("words, count", [("40-70%", "About 4 to 7 of them"), ("76–90%", "About 8 to 9 of them"), ("over 60%", "More than 6 of them"), ("High confidence", "")])
def test_a_chance_is_given_as_seasons_out_of_ten(words, count):
    assert (count in _chance_count(words)) if count else _chance_count(words) == ""


# ---- Chances printed on a map ---------------------------------------------------------------

def map_reads(*reads):
    """A fake AI whose reads of the map return these (below, normal, above) numbers, one after the other."""
    left = list(reads)
    def parse(output_format, **_):
        b, n, a = left.pop(0)
        return SimpleNamespace(stop_reason="end_turn", parsed_output=MapZones(zones=[MapZone(id=0, below=b, normal=n, above=a)]))
    return SimpleNamespace(messages=SimpleNamespace(parse=parse))


@pytest.mark.parametrize("outlook, one, two, chance", [
    ("above", (15, 35, 50), (15, 35, 50), "50%"),            # Kenya, most counties
    ("normal_to_above", (25, 40, 35), (25, 40, 35), "75%"),  # Turkana: usual or more is 40 + 35
    ("above", (15, 35, 50), (35, 15, 50), ""),               # the two reads disagree
    ("above", (15, 35, 70), (15, 35, 70), ""),               # does not add up to 100
    ("below", (15, 35, 50), (15, 35, 50), ""),               # goes against the report's words
    ("above", (None, None, None), (None, None, None), "")])
def test_a_chance_on_a_map_needs_two_reads_that_agree_and_fit_the_words(outlook, one, two, chance):
    place = {"name": "Nyeri", "covers": "", "period": "October to December 2026", "outlook": outlook, "below": None, "how_likely": ""}
    _map_chances([place], [3], b"", map_reads(one, two), draw=lambda *_: (b"png", False))
    assert place["how_likely"] == chance and place.get("how_likely_page") == (3 if chance else None)


def test_a_chance_that_is_not_a_round_ten_uses_twenty_seasons():
    assert "twenty seasons" in _chance_count("75%") and "About 15 of them" in _chance_count("75%")
    assert "ten seasons" in _chance_count("50%") and "About 5 of them" in _chance_count("50%")


def test_a_sum_is_not_called_the_reports_own_number():
    quote = "On the map: above normal 35%, normal 40%, below normal 25%."
    for chance in ("75%", "40%"):  # a sum and a single number read the same way, so two places can be compared
        said = _how_likely({"how_likely": chance, "how_likely_quote": quote})
        assert "The map gives wetter 35%, usual 40% and drier 25%." in said and "75%" not in said


def test_the_coach_says_what_a_summed_chance_is_a_chance_of():
    place = WORDED | {"below": None, "checked": True, "how_likely": "75%", "how_likely_quote": "On the map: above normal 35%, normal 40%, below normal 25%."}
    example = make_forecast({"title": "T", "issued_by": "O", "period": "", "normal_means": ""}, place)["chance_example"]
    assert example == "Think of twenty seasons like this one. About 15 of them would bring the usual rain, or more than usual."


# ---- What the first screen must not leave out ------------------------------------------------

def test_a_forecast_for_the_whole_country_says_where_it_differs():
    whole = WORDED | {"name": "India (the country as a whole)", "covers": "", "outlook": "below", "quote": "Rain over the country is most likely to be below normal.", "timing_quote": ""}
    south = WORDED | {"name": "Some areas over South Peninsular India", "covers": "", "outlook": "normal_to_above", "timing_quote": "",
                      "quote": "some areas over South Peninsular India, where normal to above-normal rainfall is likely"}
    text = whole["quote"] + " This holds except in " + south["quote"] + "."
    brief = brief_for(read([whole, south], [], text), 0)
    first = brief["lines"][0]
    assert first["say"] == "Some areas over South Peninsular India may get the usual rain, or more than usual."
    assert first["quote"] == south["quote"] and first["page"] == 1
    assert not [x for x in brief_for(read([whole, south], [], text), 1)["lines"] if x["key"] == "differs"]  # the south itself needs no such line
    later = south | {"first_month": "2026-10", "last_month": "2026-12"}
    assert not [x for x in brief_for(read([whole, later], [], text), 0)["lines"] if x["key"] == "differs"]  # another season is not an exception


LONG = {"topic": "advice", "say": "Plant slow-maturing maize, as rains may last longer.", "area": "", "quote": "plant long-maturing maize suited to extended rainfall"}


def spread_brief(spread, quote_has_it=True):
    row = ROW | {"spread": spread, "quote": ROW["quote"] + (f" {spread}" if quote_has_it else "")}
    report = read([COUNTIES], [LONG], COUNTY_TEXT.replace("into January Fair", "into January Poor to Fair") + " Farmers should " + LONG["quote"] + ".", times=[row])
    return brief_for(report, 0, "Kitui")


@pytest.mark.parametrize("quote_has_it", [True, False])  # the AI may stop its quote at the last date
def test_poorly_spread_rain_is_on_the_first_screen(quote_has_it):
    brief = spread_brief("Poor to Fair", quote_has_it)
    assert [x["key"] for x in brief["lines"]] == ["start", "spread"]
    assert "poor to fair" in brief["lines"][1]["say"] and "Poor to Fair" in brief["lines"][1]["quote"]
    advice = next(x for x in brief["more"] if x["key"] == "advice")
    assert "whole report" in advice["area"]  # general advice for a long season must not look like advice for this county


def test_a_spread_the_report_does_not_give_is_never_shown():
    brief = spread_brief("Good")
    assert not [x for x in brief["lines"] + brief["more"] if x["key"] == "spread"]


def test_an_exception_in_the_name_does_not_hide_the_list_of_counties():
    kenya = {"name": "Most of Kenya (except Turkana)", "covers": "Baringo, Nyeri and Wajir Counties"}
    assert find_places({"places": [kenya]}, "Nyeri") == [0] and find_places({"places": [kenya]}, "Turkana") == []


# ---- Forecasts a PDF's text leaves out -------------------------------------------------------

def test_a_forecast_line_that_repeats_on_many_pages_is_kept():
    dry = "Increased chances of below-normal rainfall."
    pages = [f"Outlook {n}\nZone 1: The north.\n{dry}\nZone 2: The south.\n{dry}\nPage {n}" for n in range(1, 5)]
    assert clean_pages(pages) == [f"Zone 1: The north.\n{dry}\nZone 2: The south.\n{dry}"] * 4


PICTURED = WORDED | {"name": "Zone 5", "covers": "Most of Madagascar", "period": "June to August 2026", "first_month": "2026-06", "last_month": "2026-08", "outlook": "normal_to_below",
                     "quote": "Normal rainfall with increased chances of below-normal rainfall", "starts": "", "ends": "", "timing_quote": "", "page": 4}


def read_with_picture(monkeypatch, *reads, page_text="JUNE-JULY-AUGUST 2026"):
    """A PDF whose fourth page is a picture. `reads` are what the AI sees there, one list for each look."""
    pages, left = [p + "\n" + "Background. " * 40 for p in clean_pages(UGANDA)] + [page_text], list(reads)
    monkeypatch.setattr(reader, "pages_of", lambda data, kind: pages)
    monkeypatch.setattr(reader, "picture_pages", lambda data: ((4, b"jpeg"),))
    monkeypatch.setattr(reader, "_map_pages", lambda *_: [])
    text_ai = fake_ai([WORDED], [FLOOD]).messages.parse

    def parse(output_format, **asked):
        if output_format is not reader.PicturePlaces:
            return text_ai(output_format, **asked)
        return SimpleNamespace(stop_reason="end_turn", parsed_output=reader.PicturePlaces(places=left.pop(0)))
    return read_report(b"%PDF", "application/pdf", SimpleNamespace(messages=SimpleNamespace(parse=parse)))


def test_a_forecast_printed_inside_a_picture_is_found_and_marked_to_check(monkeypatch):
    report = read_with_picture(monkeypatch, [PICTURED], [PICTURED])
    at = find_places(report, "Madagascar")
    assert [(report["places"][i]["outlook"], report["places"][i]["page"], report["places"][i]["checked"]) for i in at] == [("normal_to_below", 4, False)]
    assert "picture on page 4" in " ".join(brief_for(report, at[0])["warnings"])
    assert "picture" not in " ".join(brief_for(report, 0)["warnings"])


def test_a_picture_read_two_ways_is_not_used_but_the_advisor_is_told(monkeypatch):
    report = read_with_picture(monkeypatch, [PICTURED], [PICTURED | {"outlook": "above"}])
    assert not find_places(report, "Madagascar")
    assert "Zone 5" in " ".join(report["warnings"])


def test_a_place_only_one_look_at_the_picture_found_is_not_lost_silently(monkeypatch):
    assert "Zone 5" in " ".join(read_with_picture(monkeypatch, [PICTURED], [])["warnings"])


def test_a_forecast_the_text_already_has_is_not_listed_twice(monkeypatch):
    twice = PICTURED | {k: WORDED[k] for k in ("name", "first_month", "last_month", "outlook")}
    assert len(read_with_picture(monkeypatch, [twice], [twice])["places"]) == 1


# ---- Scans ----------------------------------------------------------------------------------


def test_a_scan_says_which_page_to_check_and_is_never_called_checked(monkeypatch):
    def parse(output_format, **_):
        if output_format is reader.ScanPlaces:
            out = output_format(title="Outlook", issued_by="Office", issued="", normal_means="", times=[], places=[WORDED | {"page": 2}])
        else:
            out = reader.ScanPoints(points=[FLOOD | {"page": 3}, FLOOD | {"page": 9, "say": "Dig drains.", "quote": "Farmers should dig drains.", "topic": "advice"}])
        return SimpleNamespace(stop_reason="end_turn", parsed_output=out)

    monkeypatch.setattr(reader, "pages_of", lambda data, kind: [])
    monkeypatch.setattr(reader, "page_count", lambda data, kind: 3)
    report = read_report(b"scan", "application/pdf", SimpleNamespace(messages=SimpleNamespace(parse=parse)))
    brief = brief_for(report, 0)
    assert (brief["main"]["page"], brief["main"]["checked"]) == (2, False)
    shown = {x["key"]: (x["page"], x["checked"]) for x in brief["lines"] + brief["more"]}
    assert shown == {"start": (2, False), "end": (2, False), "risks": (3, False), "advice": (None, False)}


def test_a_pdf_whose_pages_cannot_be_drawn_is_still_read_from_its_words(monkeypatch):
    monkeypatch.setattr(reader, "pages_of", lambda data, kind: clean_pages([UGANDA[0], UGANDA[1] + "\nSee the rainfall map.", UGANDA[2]]))
    report = read_report(b"%PDF that only one of the two PDF tools can open", "application/pdf", fake_ai([WORDED], [FLOOD]))
    assert [p["name"] for p in report["places"]] == ["North Region"]


# ---- Words and percentages together ---------------------------------------------------------

BOTH = "Normal to below normal rains are likely: 25% above, 40% normal and 35% below normal."


@pytest.mark.parametrize("second_words, may_say_drier", [("normal_to_below", True), ("normal", False)])
def test_the_reports_own_words_are_right_too_when_it_also_gives_percentages(second_words, may_say_drier):
    place = WORDED | {"outlook": "normal_to_below", "below": [35], "normal": [40], "above": [25], "quote": BOTH, "timing_quote": "", "starts": "", "ends": ""}
    again = [{"outlook": second_words, "below": [35], "normal": [40], "above": [25]}]
    report = read([place], [], text=f"North Region (Districts: Gulu, Lira)\n{BOTH}", second=again)
    key = make_forecast(report, report["places"][0])["answer_key"]
    assert compare("normal", "likely", key) == "match"
    assert (compare("drier", "likely", key) == "match") is may_say_drier
    assert compare("wetter", "likely", key) == "wrong_direction"


def both(worded, below, normal, above):
    """The answer key for a report that says it in words and in percentages."""
    place = WORDED | {"outlook": "normal", "worded": worded, "below": below, "normal": normal, "above": above, "checked": True}
    return make_forecast({"title": "T", "issued_by": "M", "period": "", "normal_means": ""}, place)


@pytest.mark.parametrize("worded, shares, wrong", [("normal_to_below", (25, 40, 35), "drier"), ("normal_to_above", (35, 40, 25), "wetter")])
def test_words_that_go_against_the_percentages_never_make_a_wrong_season_right(worded, shares, wrong):
    key = both(worded, *shares)["answer_key"]
    assert compare("normal", "likely", key) == "match" and compare(wrong, "likely", key) == "wrong_direction"


def test_the_reports_words_are_right_even_when_its_top_two_chances_are_close():
    key = both("normal_to_below", 38, 40, 22)["answer_key"]
    assert [compare(e, s, key) for e, s in (("normal", "likely"), ("drier", "likely"), ("unsure", "unsure"), ("wetter", "likely"), ("drier", "certain"))] \
        == ["match", "match", "match", "wrong_direction", "too_certain"]


def test_saying_normal_is_not_a_trick_case_when_the_report_says_it_too():
    assert "report-nothing" not in {c["id"] for c in make_cases(both("normal_to_below", 45, 35, 20))}
    assert "report-nothing" in {c["id"] for c in make_cases(both("below", 45, 35, 20))}
