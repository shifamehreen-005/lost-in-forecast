"""Proves that a quote is really in a report, and says which page it is on. Plain code, no AI.

Source       for the long read of the rain forecast. It can also find the row of a table a place belongs to.
find_quote() for questions. It is stricter: a quote can't start or end inside a number, and may skip only a little.
"""

import re
from itertools import accumulate

from pages import clean_pages, numbers_in, split_pages, squash
from wording import MONTHS, SEASON

MAX_GAP = 500  # letters a quote may skip with "...", so it can't join two distant parts


class Source:
    """The report's text, able to say whether a quote is in it and on which page."""

    def __init__(self, pages: list[str]):
        self.pages = clean_pages(pages)
        self.text = "\n".join(self.pages)
        self.flat = squash(self.text)
        self.ends, total = [], 0
        for page in self.pages:
            total += len(squash(page))
            self.ends.append(total)

    def find(self, quote: str, inside: str = "") -> int | None:
        """The page a quote starts on, or None if any part of it is missing or out of order.
        With `inside`, the page those words of the quote are on, as a quote can run over two pages."""
        parts = [squash(p) for p in re.split(r"\.\.\.|\u2026", quote)]
        parts = [p for p in parts if p.strip(".,;:")]
        if not parts or max(map(len, parts)) < 8:
            return None
        first, at = None, 0
        for part in parts:
            at = self.flat.find(part, at)
            if at < 0:
                return None
            if inside and squash(inside) in part:
                first, inside = at + part.index(squash(inside)), ""
            first = at if first is None else first
            at += len(part)
        return next(i + 1 for i, end in enumerate(self.ends) if first < end)

    def repeats(self, quote: str) -> bool:
        """True if the report uses these words more than once, so the words alone don't show where they came from."""
        return "..." not in quote and self.flat.count(squash(quote)) > 1

    def row_for(self, quote: str, name: str, covers: str, names: list[str], first_month: str = "") -> tuple[str, int] | None:
        """For words the report repeats: the text from this place's own name to those words, and its page.
        None if they don't follow the place's name before another place is named."""
        loose = lambda words: r"[\s\-]*".join(re.escape(w) for w in re.split(r"[\s\-]+", words.strip()) if w)
        base = lambda n: n.split("(")[0].strip().lower()
        known = sorted({base(n) for n in names if base(n)}, key=len, reverse=True)
        found = list(re.finditer(rf"(?<!\w)(?:{'|'.join(map(loose, known))})(?!\w)", self.text, re.I))
        rows = []
        for i, m in enumerate(found):
            if squash(m.group()) != squash(base(name)):
                continue
            end = next((x.start() for x in found[i + 1:] if squash(x.group()) != squash(m.group())), len(self.text))
            hits = list(re.finditer(loose(quote), self.text[m.start(): min(end, m.start() + 1200)], re.I))
            if hits:
                text = self.text[m.start(): m.start() + hits[-1].end()]
                season = list(SEASON.finditer(self.text[: m.start()]))  # the nearest heading such as NOVEMBER-DECEMBER-JANUARY
                right_season = bool(season and first_month[5:].isdigit() and MONTHS.index(season[-1][1].lower()) + 1 == int(first_month[5:]))
                rows.append(((bool(covers) and squash(covers) in squash(text), right_season), text, m.start() + hits[-1].start()))
        if not rows:
            return None
        _, text, start = max(rows, key=lambda r: r[0])  # the first one, unless another also names the place's areas
        first = len(squash(self.text[:start]))
        return text, next(i + 1 for i, end in enumerate(self.ends) if first < end)

    def has_all(self, listing: str) -> bool:
        """True if every item in a list of places is in the report."""
        return all(squash(x) in self.flat for x in re.split(r"[,;()]|\.\.\.|\u2026|\band\b", listing) if x.strip())

    def around(self, quote: str, extra: int = 350) -> str:
        """The quote with the text next to it, so a checker can see which place it is about."""
        words = re.split(r"\.\.\.|\u2026", quote)[0].split()[:6]
        hit = re.search(r"[\s\-]*".join(map(re.escape, words)), self.text, re.I) if words else None
        return self.text[max(0, hit.start() - extra): hit.end() + len(quote) + 80] if hit else quote


class Pages:
    """The report's words, able to say which pages a quote is on. Keeps numbers apart, so "5-20" is never read as "520"."""

    def __init__(self, pages: list[str]):
        self.pages = pages
        self.versions = []  # as printed, and without headers and footers, so a sentence can run over two pages
        for version in (pages, clean_pages(pages)):
            flat = [_letters(p) for p in version]
            self.versions.append(("".join(flat), list(accumulate(map(len, flat)))))


def _letters(text: str) -> str:
    return squash(re.sub(r"(?<=\d)[\s/\-\u2010-\u2015\u00ad]+(?=\d)", "~", text))


def find_quote(quote: str, source: Pages, near: int = 0) -> int | None:
    """The page a quote is on, or None. If the report uses the words more than once, `near` is the page to prefer. A quote
    can't start or end inside a number, and the words it skips with "..." must be few, so it can't join two distant rows."""
    parts = [p for p in (_letters(x) for x in re.split(r"\.\.\.|\u2026", quote)) if p.strip(".,;:")]
    if not parts or max(map(len, parts)) < 8:
        return None
    found = sorted({n for flat, ends in source.versions for n in _pages_with(parts, flat, ends)})
    return near if near in found else found[0] if found else None


def _pages_with(parts: list[str], flat: str, ends: list[int]):
    def whole(at: int, part: str) -> bool:
        before, after = flat[max(0, at - 2):at], flat[at + len(part):at + len(part) + 2]
        cut_start = (part[0].isdigit() and re.search(r"\d\.?$", before)) or (part[0] in "%\u00b0" and before[-1:].isdigit())
        return not cut_start and not (part[-1].isdigit() and re.match(r"\d|\.\d", after))

    def places(part: str, low: int, high: int):
        at = flat.find(part, low, high)
        while at >= 0:
            if whole(at, part):
                yield at
            at = flat.find(part, at + 1, high)

    def rest(left: list[str], end: int) -> bool:
        return not left or any(rest(left[1:], at + len(left[0])) for at in places(left[0], end, end + MAX_GAP + len(left[0])))

    for at in places(parts[0], 0, len(flat)):
        if rest(parts[1:], at + len(parts[0])):
            yield next(i + 1 for i, end in enumerate(ends) if at < end)


def new_numbers(said: str, known: str, text: str) -> set[int]:
    """Numbers that are not in the known words. A year the report names is fine, but "2020 mm" is not a year."""
    years = set(re.findall(r"\b(?:19|20)\d\d\b", text))
    said = re.sub(r"\b((?:19|20)\d\d)\b(?!\s*(?:mm|cm|m\b|%|\u00b0|per|milli|centi))", lambda m: "" if m[1] in years else m[1], said)
    return numbers_in(said) - numbers_in(known)


def check_facts(facts: list[dict], text: str, pictures: tuple = ()) -> list[dict]:
    """Keep a fact only if its quote is in the report and holds every number the fact uses. Code can't read a page that is a
    picture, so a quote from one or a graph is kept for the second AI to check, and is never called checked."""
    source = Pages(split_pages(text))
    kept = []
    for fact in facts:
        page = find_quote(fact["quote"], source, fact.get("page") or 0)
        real_place = fact["place"] if _letters(fact["place"]) in source.versions[0][0] else ""
        if fact.get("seen"):  # read off a graph or map: only the second AI can check it
            if fact.get("page") in pictures:
                kept.append(fact | {"checked": False})
            continue
        if new_numbers(fact["say"], f"{fact['quote']} {real_place}", text):
            continue
        if page:
            kept.append(fact | {"page": page, "checked": True})
        elif fact.get("page") in pictures and fact["quote"].strip():
            kept.append(fact | {"checked": False})
    return kept
