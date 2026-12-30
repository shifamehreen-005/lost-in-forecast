"""Checks that a citation highlights the right words on the right page."""

import io
from pathlib import Path

import pytest
from PIL import Image

from cite import page_image

REPORTS = Path(__file__).parent / "test_reports"
if not (REPORTS / "ghacof74.pdf").exists():
    pytest.skip("needs the official reports, linked in docs/test-results.md", allow_module_level=True)
PDF = (REPORTS / "ghacof74.pdf").read_bytes()
QUOTE = "In this zone (dark green), the probability for the above normal category is the highest (90%)."


def yellow(png: bytes) -> int:
    return sum(n for n, c in Image.open(io.BytesIO(png)).convert("RGB").getcolors(10**7) if c == (255, 226, 110))


def test_the_quoted_words_are_highlighted():
    png, found = page_image(PDF, 4, QUOTE)
    assert found and yellow(png) > 500


def test_words_that_are_not_there_are_not_highlighted():
    png, found = page_image(PDF, 4, "The rains will fail this year.")
    assert not found and yellow(png) == 0


def test_a_missing_page_is_refused():
    with pytest.raises(ValueError):
        page_image(PDF, 99, QUOTE)


def test_a_sentence_from_the_page_before_is_still_highlighted():
    uganda = (Path(__file__).parent / "test_reports" / "uganda_mam2025.pdf").read_bytes()
    quote = "Peak rainfall will occur between mid and late April, with cessation by early June."
    assert page_image(uganda, 6, quote)[1] and page_image(uganda, 7, quote)[1]
