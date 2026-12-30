"""Makes real points from real reports, then practises them well and badly. Costs API calls.
Run: uv run python try_learn.py"""

import logging
import time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from claude import make_client
from learn import main_points, practise
from pages import pages_of, with_numbers

HERE = Path(__file__).parent / "test_reports"
REPORTS = ["kenya_ond2026.pdf", "uganda_mam2025.pdf", "metoffice_oct2026.pdf", "fews_june2026.pdf", "india_apr2026.pdf", "ghacof74.pdf"]


def one(name, client):
    began = time.time()
    points = main_points(client, with_numbers(pages_of(data := (HERE / name).read_bytes(), "application/pdf")), data, "application/pdf")
    out = [f"\n## {name} ({time.time() - began:.0f}s)"] + [f"  {p['topic']} [p{p['page']}, {p['place'][:50]}] {p['say']}  Q: {p['question']}" for p in points]
    p = points[0]
    tries = [("good", True, f"{p['say']} That is for {p['place'] or 'the whole area'}."), ("promise", False, "It is a promise, it will happen for sure on every farm, whatever you do."), ("vague", False, "There are some seasonal anomalies to be aware of.")]
    with ThreadPoolExecutor(3) as pool:
        for (label, want, _), got in zip(tries, pool.map(lambda t: practise(t[2], p, client), tries)):
            out.append(f"  {'ok ' if got['good'] == want else 'LOOK'} {label}: Grace: {got['reply']} | {got['note']} | {got['better']}")
    return "\n".join(out)


if __name__ == "__main__":
    logging.disable(logging.ERROR)  # the PDF reader is noisy
    client = make_client()
    with ThreadPoolExecutor(6) as pool:
        print(*pool.map(lambda n: one(n, client), REPORTS), sep="\n")
