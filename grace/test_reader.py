"""Checks the report reader's code. No AI calls, so it is free to run."""

from datetime import date
from types import SimpleNamespace

import pytest

from compare import compare
from reader import _chance_count, _how_likely, _map_chances, Checks, MapZone, MapZones, Places, PointCheck, Points, Source, WORDS, brief_for, clean_pages, find_places, no_lean_note, read_report, season_over, amount_slip, count, lean, make_cases, make_forecast, problem_with, terms_for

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

TABLE = ["Ghana Rainfall Likely to be wetter than normal\nSomalia Temperature Hot Rainfall Likely to be wetter than normal\nSouth Sudan Rainfall Likely to be wetter than normal",
         "Mali Rainfall Climatological odds\nSudan Rainfall Likely to be wetter than normal\nKenya Temperature Hot\nRainfall Likely to be wetter than normal Likely to be wetter than normal\nUganda Rainfall none"]
NAMES_ = ["Ghana", "Somalia", "South Sudan", "Sudan", "Mali", "Kenya (north)", "Uganda"]
SAME = "Likely to be wetter than normal"


@pytest.mark.parametrize("name, page, starts, times", [("Kenya (north)", 2, "Kenya", 2), ("Sudan", 2, "Sudan", 1), ("South Sudan", 1, "South Sudan", 1), ("Ghana", 1, "Ghana", 1)])
def test_a_repeated_sentence_is_cited_from_the_places_own_row(name, page, starts, times):
    cite, at = Source(TABLE).row_for(SAME, name, "", NAMES_)
    assert at == page and cite.startswith(starts) and cite.count(SAME) == times


def test_a_repeated_sentence_with_no_row_for_the_place_is_not_cited():
    assert Source(TABLE).row_for(SAME, "Uganda", "", NAMES_) is None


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
    assert "Adding the map's numbers gives a chance of 75%" in _how_likely({"how_likely": "75%", "how_likely_quote": quote})
    assert "The report puts the chance at 40%" in _how_likely({"how_likely": "40%", "how_likely_quote": quote})
