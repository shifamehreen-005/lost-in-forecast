"""Shows where a line came from: the report's own page, with the exact words highlighted."""

import io
import re
from threading import Lock

import pypdfium2
from PIL import Image, ImageChops, ImageDraw

DRAWING = Lock()  # the PDF library is not safe to use from two threads at once
SKIP = re.compile(r"[\s\-\u2010-\u2015\u00ad\ufffe\u0002]")


def _letters(text: str) -> tuple[str, list[int]]:
    """The text without spaces and hyphens, and where each kept letter was."""
    text = text.replace("\u2019", "'").replace("\u201c", '"').replace("\u201d", '"')
    kept = [(c.lower(), i) for i, c in enumerate(text) if not SKIP.match(c) and len(c.lower()) == 1]
    return "".join(c for c, _ in kept), [i for _, i in kept]


def has_picture(pdf: bytes, page: int) -> bool:
    """Is there a picture, such as a map, covering at least a twentieth of this page? No, if the file can't be drawn."""
    with DRAWING:
        try:
            document = pypdfium2.PdfDocument(pdf)
        except pypdfium2.PdfiumError:
            return False
        try:
            sheet = document[page - 1]
            width, height = sheet.get_size()
            for thing in sheet.get_objects(filter=[pypdfium2.raw.FPDF_PAGEOBJ_IMAGE], max_depth=3):
                left, bottom, right, top = thing.get_pos() if hasattr(thing, "get_pos") else thing.get_bounds()
                if (right - left) * (top - bottom) > width * height / 20:
                    return True
            return False
        finally:
            document.close()


def page_image(pdf: bytes, page: int, quote: str, scale: float = 1.6) -> tuple[bytes, bool]:
    """A PNG of the page (counted from 1), and whether the words could be highlighted on it."""
    with DRAWING:
        return _draw(pdf, page, quote, scale)


def _draw(pdf: bytes, page: int, quote: str, scale: float) -> tuple[bytes, bool]:
    try:
        document = pypdfium2.PdfDocument(pdf)
    except pypdfium2.PdfiumError as error:
        raise ValueError("That page could not be shown.") from error
    try:
        if not 1 <= page <= len(document):
            raise ValueError("That page is not in the report.")
        sheet = document[page - 1]
        words = sheet.get_textpage()
        flat, where = _letters(words.get_text_range())
        spots, at = [], 0
        for part in re.split(r"\.\.\.|\u2026", quote):
            part = _letters(part)[0]
            size = len(part)
            while size >= 8 and flat.find(part[:size], at) < 0:  # the end may be on the next page
                size -= 1
            if size < 8 <= len(part):  # the start may be on the page before
                cut = next((n for n in range(1, len(part) - 7) if flat.find(part[n:], at) >= 0), None)
                if cut:
                    part, size = part[cut:], len(part) - cut
            if size >= min(8, len(part)) and part:
                start = flat.find(part[:size], at)
                if start >= 0:
                    spots += where[start:start + size]
                    at = start + size
        picture = sheet.render(scale=scale).to_pil().convert("RGB")
        layer = Image.new("RGB", picture.size, "white")
        pen = ImageDraw.Draw(layer)
        for i in spots:
            left, bottom, right, top = words.get_charbox(i, loose=True)
            x1, y1 = sheet_point(sheet, left, top, scale)
            x2, y2 = sheet_point(sheet, right, bottom, scale)
            pen.rectangle([min(x1, x2) - 1, min(y1, y2), max(x1, x2) + 1, max(y1, y2)], fill=(255, 226, 110))
        out = io.BytesIO()
        ImageChops.multiply(picture, layer).save(out, "PNG")
        return out.getvalue(), bool(spots)
    finally:
        document.close()


def sheet_point(sheet, x: float, y: float, scale: float) -> tuple[float, float]:
    """PDF points count up from the bottom left; pictures count down from the top left."""
    left, _, _, top = sheet.get_cropbox()
    return (x - left) * scale, (top - y) * scale
