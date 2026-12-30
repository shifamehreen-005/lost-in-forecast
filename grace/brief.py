"""The short version of a report for one place: the main message, a few lines, and the rest kept back. Plain code, no AI."""

import re

from forecast import WORDS, make_forecast
from pages import squash
from wording import MONTHS, TOPICS, areas_in, first_up, joined, plain

FIRST = ["start", "advice", "risks", "dry_spells"]  # the first two of these the report has are shown, the rest wait behind "More"
WHOLE = re.compile(r"\b(?:whole|entire|overall)\b", re.I)
LONG_SEASON = re.compile(r"\b(?:slow|long|late)[- ]*maturing|\blast longer|\bextended\b|\bprolonged\b", re.I)
SHORT = {"differs": "Not everywhere", "start": "Rains start", "spread": "Spread of rain", "advice": "What to do", "risks": "Watch out for", "dry_spells": "Dry spells"}


def brief_for(report: dict, at: int, area: str = "") -> dict:
    """Everything the screen needs for one place: the main message, a few lines, and the rest kept back.
    `area` is the district the advisor works in. Some reports give its dates in a separate table."""
    place, forecast = report["places"][at], make_forecast(report, report["places"][at])
    found: dict[str, list] = {k: [] for k in TOPICS}
    for key, field in (("start", "starts"), ("peak", "peak"), ("end", "ends")):
        if place[field]:
            found[key].append({"say": _time_sentence(key, place[field], place["timing_quote"]), "area": "", "quote": place["timing_quote"], "page": place.get("pages", {}).get(field), "checked": place["checked"]})
    row = next((t for t in report["times"] if area and squash(area) in map(squash, t["areas"])), None)
    for key, field in (("start", "starts"), ("end", "ends")):
        if row and row[field]:
            found[key] = [{"say": _time_sentence(key, row[field]), "area": "", "quote": row["quote"], "page": row["pages"][field], "checked": True}]
    for entry in report["brief"]:
        if entry["key"] in ("start", "end") and (found[entry["key"]] or report["times"]):
            continue  # the report's own time for this place beats a general one, or one for another county
        # A point for named places is shown only there. One for an area that fits no listed place is shown with its area.
        found[entry["key"]] += [i for i in entry["items"] if (not i["places"] or at in i["places"]) and _is_for(i["area"], area, report)]
    if row and row.get("spread"):
        found["spread"] = [{"say": f"How well the rain is spread over the season: {joined(row['spread']).lower()}.", "area": "", "quote": row["quote"], "page": _row_page(row), "checked": True}]
    poor = bool(row) and "poor" in row.get("spread", "").lower()
    if poor:  # advice for a long season is written for the whole report, and may not suit this county
        found["advice"] = [i | {"area": "the whole report, so check it against when your rains end"} if not i["area"] and LONG_SEASON.search(i["say"] + " " + i["quote"]) else i for i in found["advice"]]
    order = (["start", "spread"] + FIRST[1:]) if poor else FIRST
    # News for areas we can't match to this place is shown together, so nobody sees "early" and misses "late".
    first = {k: [i for i in found[k] if i["area"]] if found[k] and found[k][0]["area"] else found[k][:1] for k in order}
    first = {k: first[k] for k in [k for k in order if first[k]][:2]}
    if differs := _differs(report, place):  # goes first, as it changes who the main message is for
        first = {"differs": differs} | dict(list(first.items())[:1])
    lines = [{"key": k, "label": SHORT[k]} | i for k in first for i in first[k]]
    more = [{"key": k, "label": TOPICS[k]} | i for k in TOPICS for i in found[k] if i not in first.get(k, [])]
    unsure = {e["key"] for e in report["brief"] if e["unsure"]}
    empty = [k for k in TOPICS if not found[k] and k not in ("updates", "spread")]
    return {
        "area": area, "ask_area": bool(report["times"]) and row is None, "place": place["name"], "covers": place["covers"], "period": place["period"], "season_over": place["season_over"],
        "main": {"say": forecast["answer_key"]["plain_meaning"], "lead": "Higher chance than normal" if place.get("raised") else "Most likely", "how_likely": place.get("how_likely", ""), "how_likely_quote": place.get("how_likely_quote", ""), "how_likely_page": place.get("how_likely_page"), "short": forecast["short"], "outlook": place["outlook"], "quote": place.get("cite") or place["quote"], "page": place["page"], "checked": place["checked"]},
        "lines": lines, "more": more, "warnings": report["warnings"] + [n for n in [_picture_note(place), no_lean_note(report, area or place["name"].split("(")[0]), _conflict(report, at, area)] if n],
        "not_found": [TOPICS[k] for k in empty if k not in unsure], "check_yourself": [TOPICS[k] for k in empty if k in unsure],
    }


def _picture_note(place: dict) -> str:
    return f"This forecast is in a picture on page {place['page']}, so it could be misread. Please check it on the page." if place.get("pictured") else ""


def _row_page(row: dict) -> int | None:
    return row["pages"]["ends"] or row["pages"]["starts"]


def _differs(report: dict, place: dict) -> list[dict]:
    """For a forecast that covers a whole country: the areas the same report expects to go another way."""
    if not WHOLE.search(place["name"]):
        return []
    side = lambda p: set(WORDS[p["outlook"]][1]) if p["outlook"] in WORDS else set()
    return [{"say": f"{first_up(joined(p['name']))} may get {WORDS[p['outlook']][0]}.", "area": "", "quote": p.get("cite") or p["quote"], "page": p["page"], "checked": True}
            for p in report["places"] if p["checked"] and p["quote"] and (p["first_month"], p["last_month"]) == (place["first_month"], place["last_month"])
            and side(p) and side(place) and not side(p) & side(place)]


def _conflict(report: dict, at: int, area: str) -> str:
    """A warning when the report puts the same area in two forecasts for the same season."""
    def items(p):
        parts = (re.sub(r"^(?:the |most of |much of |(?:a few |some )?parts of )+|(?: county| counties)$", "", plain(x)) for x in re.split(r"[,;()]|\band\b|\bas well as\b", p["covers"]))
        return {x for x in parts if len(x) > 3 and re.sub(r"\b(?:north|south|east|west|central|ern|most)+\b|\s", "", x)}  # "north" alone is not a place

    here = report["places"][at]
    for other in report["places"]:
        if other["first_month"] == here["first_month"] and other["last_month"] == here["last_month"] and other["outlook"] != here["outlook"]:
            for a in sorted(items(here) & items(other)):
                if not area or plain(area) in a:
                    name = re.search(re.escape(a).replace(r"\ ", r"[\s\-]+"), here["covers"], re.I)
                    return f"The report puts {joined(name.group()) if name else a} in two different forecasts for this season. Check its map to see which one fits you."
    return ""


def _is_for(point_area: str, area: str, report: dict) -> bool:
    """False only when a point names districts the report lists, and the advisor's is not one of them."""
    known, named = {squash(a) for a in report["areas"]}, {squash(a) for a in areas_in(point_area)}
    return not area or squash(area) not in known or not named or not named <= known or squash(area) in named


def _time_sentence(key: str, words: str, quote: str = "") -> str:
    if key == "end" and quote:
        near = quote[max(0, quote.find(words) - 60):] if words in quote else quote
        when = re.search(r"\b(?:around|by|in|from|between|during|towards?|late|early|mid|" + "|".join(MONTHS) + r")\b.*", words, re.I | re.S)
        when = _when(when.group() if when else words)
        if re.search(r"slight(?:ly)?\s+(?:decrease|reduc|declin|drop)|decrease\s+slightly", near, re.I):
            return f"The rains should drop slightly {when}, not stop."
        if not re.search(r"cessation|cease|\bend|withdraw|stop|continu", near, re.I):
            return f"The rains should ease {when}."
        if not re.match(r"continu", words, re.I):
            return f"The rains should end {when}."
    if re.match(r"continu", words, re.I):  # "Continues from September", "Continues into January"
        return f"The rains should continue {joined(words).split(' ', 1)[1]}."
    return {"start": "The rains should start {}.", "peak": "The heaviest rain is expected {}.", "end": "The rains should end {}."}[key].format(_when(words))


def _when(words: str) -> str:
    words = re.sub(r"\s+", " ", re.sub(r"-\s*\n\s*", "-", words)).strip(" .,")
    words = re.sub(r"^(?=\d(?:st|nd|rd|th) )", "in the ", words)
    return words if re.match(r"(?:around|by|in|from|between|during|late|early|mid|about|towards?|at|on|after|before)\b", words, re.I) else f"in {words}"


def find_places(report: dict, words: str) -> list[int]:
    """Places whose name or area list contains what the advisor typed, such as a district."""
    return _named(report["places"], words)


def _named(places: list[dict], words: str) -> list[int]:
    """Whole words only, so "Niger" is not Nigeria. A place with exactly this name beats one that only contains it."""
    want, texts = plain(words), [" , ".join(re.split(r"\bexcept\b", p[k])[0] for k in ("name", "covers")) for p in places]
    if len(want) < 3:
        return []
    if exact := [i for i, p in enumerate(places) if plain(p["name"].split("(")[0]) == want]:
        return exact
    if found := [i for i, t in enumerate(texts) if re.search(rf"(?<!\w){re.escape(want)}(?!\w)", plain(t))]:
        return found
    # A PDF can split or join words, so long names may also match with the spaces ignored.
    return [i for i, t in enumerate(texts) if len(want) > 7 and squash(want) in squash(t)]


def no_lean_note(report: dict, words: str) -> str:
    """What to tell an advisor whose area the report names without leaning either way. Empty if there is nothing to say."""
    skipped, groups = report.get("no_lean", []), {}
    for i in _named(skipped, words):
        name = skipped[i]["name"]  # "Tanzania (rest of country)" is only part of it
        groups.setdefault(f"parts of {words.strip()}" if "(" in name else words.strip(), []).append(skipped[i]["period"])
    said = [f"in {where} for {' or '.join(dict.fromkeys(periods))}" for where, periods in groups.items()]
    return f"The report doesn't lean towards more or less rain {', or '.join(said)}. That doesn't mean a usual season: it could go any way." if said else ""
