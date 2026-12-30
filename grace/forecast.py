"""Turns what a report says about one place into a forecast to practise, with the right answer worked out by code.

make_forecast()  the same shape as forecast.json, so Grace, the judge and the coach need no special case
terms_for()      help with the hard words, using this report's own numbers
make_cases()     ready-made explanations for the Tests page
"""

import re

from terms import find_terms
from wording import first_up, joined

ALL_WE_KNOW = "This is all we know."  # practice.py puts more facts from the report before this line of the note
NAMES = {"drier": "drier than usual", "normal": "about the same as usual", "wetter": "wetter than usual"}
RAIN = {"drier": "less rain than usual", "normal": "about the usual rain", "wetter": "more rain than usual"}
# Reports that use words instead of percentages. The second value lists every answer that is right.
WORDS = {"above": ("more rain than usual", ["wetter"]), "normal_to_above": ("the usual rain, or more than usual", ["normal", "wetter"]),
         "normal": ("about the usual rain", ["normal"]), "normal_to_below": ("the usual rain, or less than usual", ["normal", "drier"]),
         "below": ("less rain than usual", ["drier"])}

# Which percentages fit each outlook a report gives in words: (the ones that count towards it, does it fit?)
FITS = {"below": ("b", lambda b, n, a: b == max(b, n, a)), "above": ("a", lambda b, n, a: a == max(b, n, a)), "normal": ("n", lambda b, n, a: n == max(b, n, a)),
        "normal_to_above": ("na", lambda b, n, a: b == min(b, n, a)), "normal_to_below": ("nb", lambda b, n, a: a == min(b, n, a))}


def count(shares: list[int]) -> tuple[int, list[int]]:
    """Turn percentages into seasons out of 10, or out of 20 when tens can't show them exactly."""
    n = 10 if all(s % 10 == 0 for s in shares) else 20
    exact = [s * n / sum(shares) for s in shares]
    whole = [int(x) for x in exact]
    for i in sorted(range(3), key=lambda i: whole[i] - exact[i])[: n - sum(whole)]:
        whole[i] += 1
    return n, whole


def lean(shares: list[int]) -> str:
    """The most likely group. If the top two are within 5 points, the report leans no way."""
    top, second = sorted(shares, reverse=True)[:2]
    return "unsure" if top - second < 5 else ["drier", "normal", "wetter"][shares.index(top)]


def map_quote(below: int, normal: int, above: int) -> str:
    """Our own words for chances read off a map, as there are none to quote. MAP_NUMBERS reads them back."""
    return f"On the map: above normal {above}%, normal {normal}%, below normal {below}%."


MAP_NUMBERS = re.compile(r"On the map: above normal (\d+)%, normal (\d+)%, below normal (\d+)%")


def _how_likely(place: dict) -> str:
    said = place.get("how_likely", "")
    quote = place.get("how_likely_quote", "")
    if "%" in said and (m := MAP_NUMBERS.match(quote)):  # all three, so 75% for "usual or more" never looks surer than 50% for "more"
        return " It is not certain. The map gives wetter {}%, usual {}% and drier {}%.".format(*m.groups())
    if "%" in said:
        return f" It is not certain. The report puts the chance at {re.sub(r'(?<=[0-9])%?[ ]*(?:-|to|[‐-―])[ ]*(?=[0-9])', '% to ', said.strip())}."
    return f' It is not certain, but the report marks it "{said}".' if said else " It is not certain."


def _chance_count(words: str) -> str:
    """The report's own chance as seasons out of ten, so it is easy to picture. Empty if it gave no percentage."""
    tens = [int(int(n) / 10 + 0.5) for n in re.findall(r"\d+", words)] if "%" in words and "." not in words else []
    if not tens or len(tens) > 2:
        return ""
    more = re.search(r"over|above|more|at least|>", words, re.I)
    if len(tens) == 1 and int(re.search(r"\d+", words).group()) % 10 == 5:
        return f"Think of twenty seasons like this one. About {int(re.search(r'\d+', words).group()) // 5} of them would go this way."
    count = f"{'More than' if more else 'About'} {tens[0]}" + (f" to {tens[1]}" if len(tens) == 2 and tens[1] != tens[0] else "")
    return f"Think of ten seasons like this one. {count} of them would go this way."


def _about(report: dict, place: dict) -> dict:
    """The parts every forecast shares, with or without percentages."""
    normal = joined(report.get("normal_means") or "")
    if normal:
        normal = f'The report says this about normal: "{normal}"'
    elif place["below"] is not None and all(len(p) == 1 for p in place.get("parts", [])):
        normal = '"Normal" is the middle third of past seasons: a third were drier and a third were wetter.'
    else:
        normal = "The report does not say how much rain counts as normal."
    numbers = "" if place["below"] is not None else (f"The report's own words on how likely this is: \"{joined(place['how_likely_quote'])}\". " if place.get("how_likely")
                                                     else "We found no percentage for this outlook, so never give a number for how likely it is, and never say the report gives none. ")
    period = place.get("period") or report["period"]
    return {
        "note": (f"It covers {place['name']}{' (' + place['covers'] + ')' if place['covers'] else ''}, {period}. {normal} To a farmer, just say \"usual\". {numbers}"
                 f"{ALL_WE_KNOW} The forecast does not give the amount of rain on one farm, or say which days or weeks will be wet."),
        "source": f"{report['title']}, {report['issued_by']}. {place['name']}, {period}.",
        "place": place["name"], "period": period, "checked": place["checked"], "outlook": place.get("outlook"), "three": True,
        "chance_example": _chance_count(place.get("how_likely", "")).replace("would go this way", f"would bring {WORDS[place['outlook']][0]}" if place.get("outlook") in WORDS else "would go this way"),
    }


def make_forecast(report: dict, place: dict, area: str = "") -> dict:
    """The same shape as forecast.json, so Grace, the judge and the coach need no special case.
    `area` is the advisor's own district, used as the name when the report lists many together."""
    if area:
        place = place | {"name": area, "covers": ""}
    if place["below"] is None:
        rain, right = WORDS[place["outlook"]]
        return _about(report, place) | {
            "forecast_text": joined(place["quote"]) or f"{place['name']}: {rain}.", "short": f"{first_up(rain)}.",
            "answer_key": {"plain_meaning": (f"The chance of {rain} is higher than normal." if place.get("raised") else f"Most likely {rain}.") + _how_likely(place),
                           "expects": right[0], "also": right[1:], "how_sure": "likely"},
            "count_example": "", "shares": None, "n": None, "counts": None,
        }
    shares = [place["below"], place["normal"], place["above"]]
    n, counts = count(shares)
    expects = lean(shares)
    parts = dict(zip(["drier", "normal", "wetter"], counts))
    exact = all(s * n == c * 100 for s, c in zip(shares, counts))
    about = "" if exact else "about "
    text = joined(place["quote"]) if place["quote"].strip() else (
        f"{place['name']}: above normal {place['above']}%, normal {place['normal']}%, below normal {place['below']}%.")
    if expects == "unsure":
        meaning = f"No kind of season stands out. Out of {n} seasons like this one, {about}{counts[0]} are drier, {counts[1]} usual and {counts[2]} wetter."
        example = f"Think of {n} seasons like this one. No kind of season stands out."
    else:
        rest = " and ".join(f"{parts[k]} {'usual' if k == 'normal' else k}" for k in ("drier", "normal", "wetter") if k != expects)
        meaning = f"A season {NAMES[expects]} is the most likely: {about}{parts[expects]} in {n}. The rest are {rest}. It is not certain."
        example = f"Think of {n} seasons like this one. About {parts[expects]} are {NAMES[expects]}."
    # "Normal to below normal", beside 40% normal and 35% below: saying either is repeating the report
    worded = place.get("worded")
    said = WORDS[worded][1] if worded in WORDS and FITS[worded][1](*shares) else []
    also = [x for x in said if x != expects] if expects in [*said, "unsure"] else []
    return _about(report, place) | {
        "forecast_text": text, "short": first_up(RAIN[expects]) + " is the most likely." if expects != "unsure" else "No kind of season stands out.",
        "answer_key": {"plain_meaning": meaning, "expects": expects, "also": also, "how_sure": "unsure" if expects == "unsure" else "likely"},
        "count_example": example,
        "shares": shares, "n": n, "counts": counts,
    }


def terms_for(text: str, forecast: dict) -> list[dict]:
    """The hand-written help, with the two entries that depend on the numbers filled in for this report."""
    found = [dict(t) for t in find_terms(text)]
    if not forecast.get("three"):
        return found
    if not forecast["shares"]:  # no percentages in this report, so nothing here may mention one
        return [t for t in found if t["term"] != "30% chance"]
    k, n = max(forecast["counts"]), forecast["n"]
    for t in found:
        if t["term"] == "30% chance":
            t |= {"term": "percent chance", "meaning": f"How often something happens, not how much. {max(forecast['shares'])}% means about {k} seasons out of {n} like this one.",
                  "say_instead": forecast["count_example"].split(". ", 1)[1], "watch_out": "People may hear it as an amount of rain, or as a share of the land."}
        if t["term"] == "normal":
            t |= {"meaning": "The middle third of past seasons. A third had less rain than that, and a third had more."}
    return found


def make_cases(forecast: dict) -> list[dict]:
    """Explanations with known strengths or mistakes, filled in with this report's numbers. No AI."""
    e, shares, n, counts = forecast["answer_key"]["expects"], forecast["shares"], forecast["n"], forecast["counts"]
    rain = RAIN.get(e) if shares else WORDS[forecast["outlook"]][0]
    order = ["drier", "normal", "wetter"]
    cases = [("words", "open", "The report, word for word", "The advisor reads the report aloud and explains nothing.", forecast["forecast_text"][:600])]
    if e == "unsure":
        cases += [
            ("level", "clear", "No clear lean", "The advisor says plainly that the report favours nothing.", "The forecast is not leaning any way this season. It could be drier, wetter or like usual, and nobody can say which."),
            ("promise", "confusing", "A promise", "The advisor makes up a certain result.", "It's settled. This season will be wetter than usual, so get ready for it."),
        ]
    else:
        if not shares:  # the cases that need a number are dropped at the end
            n, counts = 0, [0, 0, 0]
        top, k = max(shares or [0]), counts[order.index(e)]
        right = [e, *forecast["answer_key"].get("also", [])]
        other = min((o for o in order if o not in right and o != "normal"), key=lambda o: shares[order.index(o)] if shares else 0)
        job = {"wetter": "clean out your drainage ditches early", "drier": "get your mulch down early", "normal": "plan as you would in most years"}[e]
        third = {"wetter": "upper", "drier": "lower", "normal": "middle"}[e]
        cases += [
            ("count", "clear", f"{n} seasons", "The advisor counts seasons instead of using a percentage.", f"Think of {n} seasons like this one. About {k} of them turn out {NAMES[e]}. The others don't, so plan for it but don't count on it." if top > 50 else
             f"Think of {n} seasons like this one. About {counts[0]} are drier, {counts[1]} are like usual and {counts[2]} are wetter. So {NAMES[e]} is the most likely, but it is not a promise."),
            ("promise", "confusing", "A promise", "The advisor makes a likely result sound certain.", f"It's settled. This season will be {NAMES[e]}, no doubt about it. You can tell everybody."),
            ("first", "clear", "Main message first", "The advisor says the likely side first, then the doubt.", f"Most likely we'll get {rain} this season. It's not guaranteed, though."),
            ("small", "confusing", "Only the small chance", "The advisor mentions the less likely side and leaves out the rest.", f"There's a chance of {RAIN[other]} this season, so keep that in mind when you plan."),
            ("bet", "clear", "No numbers at all", "The advisor uses a bet to show both the direction and the doubt.", f"I can't promise you anything about the rain, but if I had to bet, I'd bet on {rain} this season."),
            ("coin", "confusing", "A coin flip", "The advisor is so careful that the likely side disappears.", "It could go either way. We might get more rain, we might get less. Nobody really knows."),
            ("job", "clear", "Linked to a job", "The advisor connects the forecast to something Grace can do.", f"We'll probably get {rain} this season, so {job}. It could still turn out differently."),
            ("expert", "confusing", "Expert words", "The advisor uses technical words that a farmer has no reason to know.", f"The consolidated ensemble puts the {third} tercile at {top / 100:g} for the season."),
        ]
        if e != "normal":
            cases += [
                ("amount", "confusing", "Chance becomes amount", "The advisor turns a chance of rain into an amount of rain.", f"The forecast says {top} percent {'more' if e == 'wetter' else 'less'} rain than normal this season."),
            ]
        if "normal" not in right:
            cases += [
                ("nothing", "confusing", "Hiding behind “normal”", "The advisor softens the forecast until nothing seems to change.", "The rains should be about normal this season. Nothing out of the ordinary, so carry on as you usually do."),
            ]
    return [{"id": f"report-{i}", "label": label, "name": name, "what": what, "explanation": said, "grace": None}
            for i, label, name, what, said in cases if shares or i not in ("count", "expert", "amount")]
