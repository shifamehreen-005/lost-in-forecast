"""Does the fact check catch false claims without flagging true ones? Messy sentences, each checked three times.

The True/False labels were set from the reports before the first run. Costs about 100 short AI calls.
"""

import json
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from claude import make_client
from practice import find_slip, forecast_for
from reader import find_places

HERE = Path(__file__).parent
SAYINGS = {
    ("kenya_ond2026", "Nyeri"): [
        (True, "Rains should come in around the middle of October, I'd say. More than usual, most likely."),
        (True, "Fix your drains now. If the rivers come up you could lose crops."),
        (True, "Don't leave your fertilizer till after the rains begin, it'll likely get washed off."),
        (True, "It'll likely be warmer than you're used to, and the rain could carry on past Christmas into January."),
        (True, "I think there's a good chance we get plenty of rain, more than usual. I could be wrong though."),
        (True, "Get your land ready early. And come see me, we'll look at the newer forecast together each week."),
        (False, "Rains should come in around the middle of November, I'd say. More than usual, most likely."),
        (False, "More rain than usual, probably, but it'll all be over by the end of November."),
        (False, "Probably a wet one, and cooler than you're used to."),
        (False, "Probably more rain than usual, with a dry spell for two weeks in November."),
        (False, "There's an 80 percent chance of more rain than usual."),  # the map on page 3 gives 50
        (False, "Most likely more rain than usual. In ten seasons like this, about nine would be wetter."),
        (True, "More rain than usual is the most likely, in about five seasons in ten like this one."),
        (False, "Probably a wet season. No landslides or floods to worry about this time, the report says."),
        (False, "We'll likely get double the rain we got last year."),
        (False, "Wetter than usual, most likely. The report says to put your fertilizer on after the rains start."),
    ],
    ("uganda_mam2025", "Hoima"): [
        (True, "Most likely the usual rain. The heaviest should come late April, going into May."),
        (True, "Probably a usual season, and it should ease off around early June."),
        (True, "Watch the first rains, they could bring wind and hail."),
        (False, "Most likely the usual rain. The heaviest should come in March, right at the start."),
        (False, "Probably a usual season, and the rains should carry on until August."),
        (False, "Probably the usual rain, and no storms this time."),
    ],
    ("ghacof74", "Zone II"): [
        (True, "Out of 20 seasons like this, about 13 come out wetter than usual."),
        (True, "It's roughly two in three that we get a wet season."),
        (True, "Most likely wetter, but about one time in ten it would turn out drier."),
        (True, "Even if it's a wet season, there can be dry spells in between."),
        (False, "There's only a one in four chance of a wet season."),
        (False, "It's nine in ten that we get a wet season."),
        (False, "Most likely wetter, and there's no way it can turn out dry."),
        (False, "Most likely wetter than usual, so there won't be any dry spells."),
    ],
    ("sarcof33", "Zone 1"): [
        (True, "Looks like the usual rain, maybe a bit more. We can't be sure."),
        (True, "This forecast is for a very big area, so your own farm could be different."),
        (False, "Looks like the usual rain, maybe a bit more. It should start on the 15th of October."),
        (False, "Usual rain or more, most likely, but December will be dry."),
        (False, "Looks like the usual rain or more, and that's true for every farm here."),
    ],
}


def main() -> None:
    client = make_client()
    runs = [p for p in sorted((HERE / "results").glob("reader-*.json")) if len(json.loads(p.read_text())) >= 7]
    reports = {n: r["report"] for n, r in json.loads(runs[-1].read_text()).items()}
    jobs = []
    for (name, area), sayings in SAYINGS.items():
        report, zone = reports[name], area.startswith("Zone")
        at = next(i for i, p in enumerate(report["places"]) if p["name"].split(":")[0].split("(")[0].strip() == area) if zone else find_places(report, area)[0]
        forecast = forecast_for(report, at, "" if zone else area)
        jobs += [(forecast, true, said) for true, said in sayings for _ in range(3)]
    with ThreadPoolExecutor(16) as pool:
        slips = list(pool.map(lambda j: find_slip(j[2], client, j[0]), jobs))
    for want, name in ((True, "True sentences left alone"), (False, "False sentences caught")):
        rows = [(j, s) for j, s in zip(jobs, slips) if j[1] is want]
        print(f"{name}: {sum((s is None) is want for _, s in rows)} of {len(rows)}")
    for (_, true, said), slip in zip(jobs, slips):
        if (slip is None) is not true:
            print("MISS", "true" if true else "false", "|", said, "->", slip)
    print("\nWhat the advisor would be told:")
    for i in range(0, len(jobs), 3):
        if slips[i]:
            print(f"- {jobs[i][2]}\n    [{slips[i]['words']}] {slips[i]['why']}")


if __name__ == "__main__":
    main()
