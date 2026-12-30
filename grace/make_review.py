"""Makes review.html: ten answers beside the original report pages, for a person to check. Free: no AI calls."""

import base64
import html
import io
import json
from pathlib import Path

from PIL import Image

from cite import page_image
from reader import brief_for, find_places

HERE = Path(__file__).parent
PICKS = [("kenya_ond2026", "Nyeri", "2026-10"), ("kenya_ond2026", "Turkana", "2026-10"), ("uganda_mam2025", "Hoima", "2025-03"), ("uganda_mam2025", "Mukono", "2025-03"),
         ("ghacof74", "Zone II", "2026-10"), ("sarcof33", "Zone 3", "2026-10"), ("sarcof32", "Zone 1", "2026-02"), ("swiocof15", "Comoros", "2026-10"),
         ("metoffice_oct2026", "Kenya", "2026-11"), ("india_apr2026", "country as a whole", "2026-06")]


def picture(name: str, page: int, quote: str) -> str:
    png, _ = page_image((HERE / "test_reports" / f"{name}.pdf").read_bytes(), page, quote, 1.7)
    out = io.BytesIO()
    Image.open(io.BytesIO(png)).convert("RGB").save(out, "JPEG", quality=80)
    return f'<figure><figcaption>Page {page}</figcaption><img alt="Page {page} of the report" src="data:image/jpeg;base64,{base64.b64encode(out.getvalue()).decode()}"></figure>'


def main() -> None:
    runs = [json.loads(p.read_text()) for p in sorted((HERE / "results").glob("reader-*.json"))]
    reports = next(r for r in reversed(runs) if len(r) >= 10)
    cards = []
    for n, (name, words, month) in enumerate(PICKS, 1):
        report = reports[name]["report"]
        at = next(i for i in find_places(report, words) if report["places"][i]["first_month"] == month)
        brief, place = brief_for(report, at, words), report["places"][at]
        start = [x for x in brief["lines"] + brief["more"] if x["key"] == "start" and x["checked"]][:1]
        says = [brief["main"]["say"]] + [x["say"] + (f" (for {x['area']})" if x["area"] else "") for x in start]
        shots = {brief["main"]["page"]: brief["main"]["quote"]}
        for page, quote in [(brief["main"]["how_likely_page"], brief["main"]["how_likely_quote"])] + [(x["page"], x["quote"]) for x in start]:
            if page:
                shots.setdefault(page, quote)
        title = f"{n}. {words[0].upper() + words[1:]}, {place['period']}"
        cards.append(f'''<section><div><h2>{html.escape(title)}</h2><p class="from">{html.escape(report["title"])}</p>{"".join(f"<p class=say>{html.escape(s)}</p>" for s in says)}
<label><input type="radio" name="q{n}" value="matches"> Matches the page</label><label><input type="radio" name="q{n}" value="is wrong"> Something is wrong</label>
<input type="text" aria-label="What is wrong in answer {n}" placeholder="What is wrong?"></div><div>{"".join(picture(name, p, q) for p, q in sorted(shots.items()))}</div></section>''')
    (HERE / "review.html").write_text('''<!DOCTYPE html><html lang="en"><meta charset="utf-8"><title>Check ten answers</title><style>
body{font:17px/1.5 system-ui,sans-serif;color:#14193a;margin:0 auto;max-width:1200px;padding:32px}section{display:grid;grid-template-columns:360px 1fr;gap:32px;border-top:1px solid #ccd;padding:28px 0}
section>div:first-child{position:sticky;top:20px;align-self:start}h2{margin:0;font-size:21px}.from{color:#555b78;font-size:14px}.say{font-weight:600}label{display:block;margin:8px 0}
input[type=text],textarea{width:100%;box-sizing:border-box;font:inherit;padding:8px}img{width:100%;border:1px solid #ccd}figure{margin:0 0 20px}@media(max-width:800px){section{grid-template-columns:1fr}section>div:first-child{position:static}}</style>
<h1>Check ten answers</h1><p>Read each answer, then look at the report page. Does it say the same thing? Yellow shows the words the tool used. Numbers on maps are not marked.</p>'''
        + "".join(cards) + '''<section><h2>Your result</h2><textarea id="out" rows="11" readonly aria-label="Your result"></textarea></section>
<script>const show=()=>{out.value=[...document.querySelectorAll('section')].slice(0,-1).map((s,i)=>{const r=s.querySelector(':checked'),t=s.querySelector('[type=text]').value;return `${i+1}: ${r?r.value:'not checked'}${t?'. '+t:''}`}).join('\\n')};document.addEventListener('input',show);show()</script></html>''')
    print("Saved review.html")


if __name__ == "__main__":
    main()
