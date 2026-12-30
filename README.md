# Lost in forecast

A correct rain forecast can still be misunderstood. "30% chance of above-normal rain" often reaches a farmer as "30% more rain".

This is a practice tool for co-op advisors, the people who explain seasonal forecasts to coffee farmers. The advisor explains the forecast to Grace, an AI farmer who never sees it. She says what she understood, and a coach helps fix whatever got lost.

**[Open the live site](https://lost-in-forecast.onrender.com)**. It sleeps when nobody is using it, so the first visit can take up to a minute.

![The advisor says "thirty percent more rain". Grace expects a much wetter season, and the coach points out that a chance became an amount.](docs/img/practice-3d.jpg)

## What it does

| Page | What happens |
|---|---|
| Report | Add a real forecast report and name your county. You get the main message, and every line links to the page it came from |
| Practise | Explain it to Grace, see what she heard, and try again |
| Learn | Six short lessons on what forecast words mean, with a coach to ask |
| Tests | Run 36 ready-made explanations, clear and confusing, on the real AI |

## How one try works

```mermaid
flowchart TD
    A([Advisor explains]) --> G[Grace<br/>never sees the forecast]
    A --> F[Fact check<br/>sees the forecast]
    G --> J{Judge<br/>plain code}
    F --> J
    J -->|understood| D([Done])
    J -->|something got lost| C[Coach<br/>explains the gap]
    C --> K[Its suggestion is tried on<br/>a fresh Grace and fact-checked]
    K --> A

    classDef ai fill:#e2eaff,stroke:#0d4bd1,color:#111a44
    classDef code fill:#ffe9a8,stroke:#b98900,color:#111a44
    class G,F,C,K ai
    class J code
```

Blue boxes are Claude. The yellow one is ordinary code, so the same answer always gets the same verdict.

## Try it

The [live site](https://lost-in-forecast.onrender.com) needs your own Claude API key. Click **Add your key** at the top of the page. It uses **Claude Opus 5.6** (`claude-opus-5-6`), billed to your account: about 1 to 3 US cents for a practice try, and about 15 to 50 cents to read a report. The key is never saved. It is deleted when you close or reload the tab, after 30 minutes without use, or when you press **Delete key**. You can look around and take the lessons without one.

To run it on your own computer, install [uv](https://docs.astral.sh/uv/), then:

```bash
git clone https://github.com/shifamehreen-005/lost-in-forecast.git
cd lost-in-forecast
uv run --project grace python forecast-valley/server.py
```

Open http://localhost:8792 and add your key there, or save it as `ANTHROPIC_API_KEY=...` in `grace/.env`, which git ignores.

## Where to look

```
grace/              the AI side, in Python
  grace.py          Grace, the listener
  compare.py        the judge
  coach.py          the coach
  practice.py       one full try, with the fact check
  reader.py         reads a forecast report and checks what it found
forecast-valley/    the website: a small Python server and plain JavaScript
docs/               the thinking behind it
```

- [How it works, and why](docs/how-it-works.md)
- [Test results, and what they don't prove](docs/test-results.md)
- [Evidence: how forecasts get misread](docs/evidence.md)

The free tests make no AI calls: `uv run --project grace pytest grace forecast-valley`

## Limits

- No advisor or farmer has tried it yet. AI wrote the test answers and did the checking, and no person has reviewed them.
- Grace answers almost the same way every time. Real farmers vary more.
- The fact check can miss a false sentence, and some risks for named districts are left out.
- Chances printed on a map are shown only when two reads agree and fit the written forecast, so some places show none.
- Text in photos can't be checked word for word, so it is always marked "check". If a map shows zones only by colour, the advisor has to find theirs.
- Reading a report takes from about 10 seconds to 2 minutes.
