"""Small jobs with the words, months and place names that reports use. Plain code, no AI."""

import calendar
import re
from datetime import date

MONTHS = [m.lower() for m in calendar.month_name[1:]]
SEASON = re.compile(rf"\b({'|'.join(MONTHS)})[\s\-\u2010-\u2015]+(?:{'|'.join(MONTHS)})[\s\-\u2010-\u2015]+(?:{'|'.join(MONTHS)})\b", re.I)
MONTH = re.compile(r"\b(?:january|february|march|april|may|june|july|august|september|october|november|december|jan|feb|mar|apr|jun|jul|aug|sept?|oct|nov|dec)\b", re.I)
TOPICS = {"start": "When the rains start", "peak": "When the rains are heaviest", "end": "When the rains end", "spread": "How well the rain is spread", "dry_spells": "Dry spells",
          "heat": "Heat", "risks": "What could go wrong", "advice": "What the report says to do", "updates": "Good to know"}


def is_time(words: str) -> bool:
    """True for "around mid-March". False for "may delay the onset", where "may" is not a month."""
    return any(m.group() != "may" for m in MONTH.finditer(words))


def season_over(last_month: str, today: date | None = None) -> bool | None:
    """Has the season already ended? None if the report's month can't be read."""
    m = re.fullmatch(r"(\d{4})-(\d{2})", last_month or "")
    if not m or not 1 <= int(m[2]) <= 12:
        return None
    y, month = int(m[1]), int(m[2])
    return (today or date.today()) > date(y, month, calendar.monthrange(y, month)[1])


def days_left(last_month: str) -> int:
    """Days until the season's last day. Negative if it is over, and large if the month can't be read."""
    if season_over(last_month) is None:
        return 999
    y, m = map(int, last_month.split("-"))
    return (date(y, m, calendar.monthrange(y, m)[1]) - date.today()).days


def areas_in(covers: str) -> list[str]:
    """ "Kitui, Taita-Taveta and inland parts of Tana-River County" -> ["Kitui", "Taita-Taveta", "Tana-River"] """
    covers = re.sub(r"(?<=\w)-\s*\n\s*(?=\w)", "-", covers)
    names = re.split(r"[,;()]|\band\b|\bexcept\b.*", re.sub(r"\s+", " ", covers))
    names = [re.sub(r"^(?:much of|most of|(?:a )?few parts of|some parts of|inland parts of|parts of|the|districts:|counties:)\s+|\s+(?:county|counties|districts?)$", "", n.strip(" ."), flags=re.I) for n in names]
    return [n for n in names if len(n) > 2 and n[0].isupper()]


def plain(text: str) -> str:
    return " ".join(re.sub(r"[\s/\-\u2010-\u2015\u00ad]+", " ", text.replace("\u2019", "'")).lower().split())


def joined(quote: str) -> str:
    """One line, with words the PDF split across lines put back together."""
    return re.sub(r"\s+", " ", re.sub(r"(?<=\w)-\s*\n\s*(?=[a-z])", "-", quote)).strip()


def first_up(text: str) -> str:
    return text[0].upper() + text[1:]
