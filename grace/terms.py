"""Finds technical forecast words in a text and explains them simply. Plain code, no AI.

The explanations are written by hand in terms.json, so they can be checked once and never change.
"""

import json
import re
from pathlib import Path

TERMS = json.loads((Path(__file__).parent / "terms.json").read_text())


def find_terms(text: str) -> list[dict]:
    """Return the help for each technical word in the text, in the order of terms.json."""
    return [
        {k: t[k] for k in ("term", "meaning", "say_instead", "watch_out")}
        for t in TERMS
        if re.search(rf"(?<!\w)(?:{t['pattern']})(?!\w)", text, re.IGNORECASE)
    ]
