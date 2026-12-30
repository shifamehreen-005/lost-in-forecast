"""Gets the pages out of a report: their words, and a drawing of any page whose words are locked inside a picture."""

import base64
import io
import re
from collections import Counter
from functools import lru_cache

import pypdf
import pypdfium2
from PIL import ImageStat

from cite import DRAWING

ENOUGH_TEXT = 1500  # characters. A PDF with less is probably a scan, so the whole file is read as pictures
# A page with few letters, a picture over a tenth of it, or many drawn lines (a graph) is also shown to the AI as a picture
FEW_WORDS, BIG_PICTURE, MANY_LINES = 400, 0.1, 300
MAX_PICTURES, PICTURE_SIZE = 16, 1500
FORECAST_LINE = re.compile(r"\bnormal\b|\baverage\b|^\s*zone\b", re.I)  # a line like this is never a header, however often it repeats
EDGE = 6  # a header or footer is within this many lines of the top or bottom of its page


def squash(text: str) -> str:
    """Drop line breaks, spaces and hyphens, which PDFs scatter through sentences."""
    return re.sub(r"[\s/\-\u2010-\u2015\u00ad]+", "", text.replace("\u2019", "'").replace("\u201c", '"').replace("\u201d", '"')).lower()


def numbers_in(text: str) -> set[int]:
    return {int(n) for n in re.findall(r"\d+", text)}


def clean_pages(pages: list[str]) -> list[str]:
    """Remove headers and footers, so a sentence that runs over two pages reads as one. A line only counts as one if it is
    near the edge of most pages and never twice on a page, as a forecast can repeat its own sentences on many pages."""
    shape = lambda line: re.sub(r"\d+", "#", " ".join(line.split()))
    seen, never = Counter(), set()
    for page in pages:
        lines = [shape(x) for x in page.splitlines() if x.strip()]
        seen.update(set(lines[:EDGE] + lines[-EDGE:]))
        never |= {line for line, n in Counter(lines).items() if n > 1} | set(lines[EDGE:-EDGE])
    often = {line for line, n in seen.items() if n >= max(3, len(pages) / 2) and not FORECAST_LINE.search(line)} - never
    return ["\n".join(x for x in page.splitlines() if shape(x) not in often) for page in pages]


def pages_of(data: bytes, kind: str) -> list[str]:
    """The words on each page. Empty for a scan or a photo."""
    if kind == "text/plain":
        return [data.decode("utf-8", "replace")]
    if kind != "application/pdf":
        return []
    try:
        pages = [p.extract_text() or "" for p in pypdf.PdfReader(io.BytesIO(data)).pages]
    except Exception as error:  # a damaged file can fail in many ways
        raise ValueError("That PDF could not be opened.") from error
    return pages if sum(map(len, pages)) >= ENOUGH_TEXT else []


def with_numbers(pages: list[str]) -> str:
    return "\n".join(f"[Page {i}]\n{t}" for i, t in enumerate(pages, 1))


def page_count(data: bytes, kind: str) -> int:
    """How many pages a file has. 0 for a picture or plain text, which have none to open."""
    return len(pypdf.PdfReader(io.BytesIO(data)).pages) if kind == "application/pdf" else 0


def page_in(page: int | None, count: int) -> int | None:
    """The page the AI named, if the file has it. For scans, where code can't look for the words itself."""
    return page if page and 1 <= page <= count else None


def split_pages(text: str) -> list[str]:
    """The opposite of with_numbers()."""
    return re.split(r"\[Page \d+\]\n", text)[1:]


def material(text: str, data: bytes | None, kind: str) -> dict:
    """The report as Claude reads it: its words, or the file itself when it is a picture."""
    if text:
        return {"type": "text", "text": f"<report>\n{text}\n</report>"}
    source = {"type": "base64", "media_type": kind, "data": base64.b64encode(data or b"").decode()}
    return {"type": "document" if kind == "application/pdf" else "image", "source": source}


def as_pictures(pages) -> list[dict]:
    """Pages for Claude to look at, from pairs of page number and JPEG."""
    blocks = []
    for n, jpeg in pages:
        blocks += [{"type": "text", "text": f"[Page {n}, as a picture]"},
                   {"type": "image", "source": {"type": "base64", "media_type": "image/jpeg", "data": base64.b64encode(jpeg).decode()}}]
    return blocks


@lru_cache(maxsize=16)
def picture_pages(data: bytes) -> tuple[tuple[int, bytes], ...]:
    """Pages of a PDF that are mostly a picture, drawn for the AI to see. Their words are missing from the PDF's text.
    None if the file can't be drawn, as its words may still be readable."""
    found = []
    with DRAWING:
        try:
            document = pypdfium2.PdfDocument(data)
        except pypdfium2.PdfiumError:
            return ()
        try:
            boxes = [{tuple(round(v) for v in x.get_bounds()) for x in sheet.get_objects(filter=[pypdfium2.raw.FPDF_PAGEOBJ_IMAGE], max_depth=3)}
                     for sheet in document]
            often = Counter(box for page in boxes for box in page)  # the same picture in the same spot on most pages is decoration
            for n, sheet in enumerate(document):
                width, height = sheet.get_size()
                share = max((max(0, min(r, width) - max(l, 0)) * max(0, min(t, height) - max(b, 0)) / (width * height)
                             for l, b, r, t in boxes[n] if often[l, b, r, t] < max(3, len(boxes) / 2)), default=0)
                words = len(sheet.get_textpage().get_text_bounded().strip())
                lines = sum(1 for _ in sheet.get_objects(filter=[pypdfium2.raw.FPDF_PAGEOBJ_PATH], max_depth=3))
                if words < FEW_WORDS or share > BIG_PICTURE or lines > MANY_LINES:
                    found.append((words >= FEW_WORDS, -share, n))
            drawn = []
            for _, _, n in sorted(found)[:MAX_PICTURES]:
                sheet, out = document[n], io.BytesIO()
                picture = sheet.render(scale=PICTURE_SIZE / max(sheet.get_size())).to_pil().convert("RGB")
                if ImageStat.Stat(picture.convert("L")).stddev[0] > 1:  # not a blank page
                    picture.save(out, "JPEG", quality=85)
                    drawn.append((n + 1, out.getvalue()))
            return tuple(sorted(drawn))
        finally:
            document.close()
