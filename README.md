# Lost in forecast

A correct rain forecast can still be misunderstood. "30% chance of above-normal rain" often reaches a farmer as "30% more rain".

This is a practice tool for co-op advisors, the people who explain seasonal forecasts to coffee farmers. The advisor explains the forecast to Grace, an AI farmer who never sees it. She says what she understood, and a coach helps fix whatever got lost.

[![Watch the 3-minute demo of Lost in Forecast](docs/img/demo-video.jpg)](https://github.com/shifamehreen-005/lost-in-forecast/releases/download/demo-video/lost-in-forecast-live-demo.mp4)

**[Watch the demo](https://github.com/shifamehreen-005/lost-in-forecast/releases/download/demo-video/lost-in-forecast-live-demo.mp4)** (3 minutes, recorded on the live site). It downloads as an 18 MB video, and you don't need a key to watch it.

**[Open the live site](https://lost-in-forecast.onrender.com)**. It sleeps when nobody is using it, so the first visit can take up to a minute.

![The advisor says "thirty percent more rain". Grace expects a much wetter season, and the coach points out that a chance became an amount.](docs/img/practice-3d.jpg)

## Why I made it

When Helios and COSA tried AI forecasts with coffee co-ops in Rwanda and Uganda, co-op leaders gave trust 8.4 out of 10 and their own understanding 6.6. In an Australian study, 29% of 73 farmers heard a low chance of extra rain as a wetter season. The forecast was fine in both cases. The trouble started when someone had to understand it or pass it on.

[Evidence: how forecasts get misread](docs/evidence.md) has the sources, and says which are strong and which are weak.

## What it does

| Page | What you can do there |
|---|---|
| Report | Add a forecast report and read what it is in a few lines. Ask it anything, or paste a claim to check. Every answer links to its page |
| Practise | Explain the forecast to Grace, see what she heard, and try again. You can type or speak, and watch it as a simple chat or a 3D farm |
| Learn | Short lessons on what forecast words mean, with a coach to ask. The example has six, and a region's forecast gets its own |
| Tests | Run ready-made explanations, clear and confusing, on the real AI. The example has 36, and a region's forecast gets its own |

It reads words, tables, graphs, maps and scans. When an answer came from a picture, it says so and asks you to check it on the page. When the report doesn't answer a question, it says that too and shows the closest things it does say.

You can practise three things: the short example, a report's main points, or the rain forecast for your own region.

## An example

The report says a drier season is more likely, with a 30% chance of more rain than the median.

| Who | What they say |
|---|---|
| Advisor | "We will get 30% more rain this season." |
| Grace | She expects a wetter season |
| Coach | You turned a chance into an amount of rain |
| Advisor, trying again | "It will probably be drier, but it could still rain more." |
| Grace | She expects a drier season, and knows it could change |

## How a report is read

```mermaid
flowchart TD
    F([PDF, picture or text]) --> P[Get the words from each page,<br/>and find pages that are pictures]
    P --> R[Claude finds the rain outlook,<br/>dates, risks and advice]
    R --> Q[Check that each quote<br/>is in the report]
    Q --> S[Claude reads the quotes again.<br/>It never sees its first rain answer]
    S --> J{Do both agree?}
    J -->|yes| Y([Shown, with a link to the page])
    J -->|no| N([Marked for checking,<br/>or left out])

    classDef ai fill:#fff0bd,stroke:#e0a800,color:#111a44
    classDef code fill:#dfeaff,stroke:#0d4bd1,color:#111a44
    class R,S ai
    class P,Q,J code
```

Yellow boxes are Claude, and blue ones are ordinary code. Some PDFs have pages that are really pictures, and maps with the chances printed inside. Code can't check those words, so they are read twice and used only if both reads agree. In a full scan, every line is marked "check".

Questions work in a similar way. Claude has to quote the report, code checks the quotes and numbers, and a second read looks for mistakes. If the answer still doesn't hold up, the tool says it isn't sure.

It can read printed words, tables, maps, bar charts, line graphs, pictures inside a PDF, scans and photos. The [tech page](https://lost-in-forecast.onrender.com/#tech) shows a real example of each.

[How it works, and why](docs/how-it-works.md) has more, and [test results](docs/test-results.md#report-reading-the-forecast) shows how each step was tested on 10 official reports.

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

    classDef ai fill:#fff0bd,stroke:#e0a800,color:#111a44
    classDef code fill:#dfeaff,stroke:#0d4bd1,color:#111a44
    class G,F,C,K ai
    class J code
```

Yellow boxes are Claude. The blue one is ordinary code, so the same answer always gets the same verdict.

This is the path for the short example and for a region's rain forecast. A report's main points can be about anything, from floods to planting, so there Claude decides whether Grace understood, and the coach's suggestion is only checked for new numbers and the right place.

[How it works, and why](docs/how-it-works.md) explains each choice.

## Try it

The [live site](https://lost-in-forecast.onrender.com) needs your own Claude API key. Click **Add your key** at the top of the page. It uses **Claude Opus 5.6** (`claude-opus-5-6`), billed to your account: about 1 to 3 US cents for a practice try, and about 15 to 50 cents to read a report. The key is never saved. It is deleted when you close or reload the tab, after 30 minutes without use, or when you press **Delete key**. You can look around and take the lessons without one.

If the site is down, or you want to look inside, you can [run it on your own computer](#run-it-on-your-own-computer).

## Run it on your own computer

You need [Git](https://git-scm.com/downloads), [uv](https://docs.astral.sh/uv/getting-started/installation/) and a [Claude API key](https://platform.claude.com/settings/keys). uv gets the right version of Python and everything else. We tested these steps on a Mac. The commands should be the same on Windows and Linux.

1. Download the code:

   ```bash
   git clone https://github.com/shifamehreen-005/lost-in-forecast.git
   cd lost-in-forecast
   ```

2. Start the site. The first time takes about a minute:

   ```bash
   uv run --project grace python forecast-valley/server.py
   ```

3. Open http://localhost:8792 and click **Add your key**. The lessons work without one.

4. Check that it works: open **Practise** and tell Grace "We will get 30% more rain this season." She should expect a wetter season, and the coach should say what went wrong.

Press Ctrl+C in the terminal to stop it.

To avoid pasting your key each time, create a file called `.env` in the `grace` folder with this line, then start the site again. Git ignores this file, so the key stays on your computer.

```
ANTHROPIC_API_KEY=your-key
```

If port 8792 is busy, start it on another one. On Mac and Linux:

```bash
PORT=8800 uv run --project grace python forecast-valley/server.py
```

To check the code without a key, [run the tests](#run-the-tests).

## How I built it

I built it with Claude Code, one step at a time. Each step had to work before the next one started.

1. I read about how forecasts get misread, and wrote 36 explanations based on those mistakes, with the right answers and pass marks set first.
2. I checked whether an AI farmer could misunderstand honestly. If Grace had worked out every confusing sentence, the idea would have stopped there.
3. I added the judge in plain code, then the coach, then the website.
4. I tried it on real reports from East Africa, Southern Africa, India and the UK. That is where most of the mistakes turned up.
5. I tested every button in a real browser, and had separate AI reviewers look for mistakes I had missed.

[Problems we fixed](docs/problems-we-fixed.md) tells the story of what broke and how I found out.

## Where to look

```
grace/              the AI side, in Python
  grace.py          Grace, the listener
  compare.py        the judge
  coach.py          the coach
  practice.py       one full try on a forecast, with the fact check
  learn.py          a report's main points, and practising them
  ask_report.py     questions about a report
  reader.py         reads the rain forecast for every place in a report
  pages.py          gets the words and pictures out of a file
  quotes.py         proves a quote is in the report, and on which page
  forecast.py       turns one place's outlook into a forecast to practise
  brief.py          the short version an advisor sees
  cite.py           draws the page with the words in yellow
  claude.py         the only file that talks to Claude
  test_*.py         free tests, with no AI calls
  try_*.py          tests on the real AI, which cost money
forecast-valley/    the website: a small Python server and plain JavaScript
  server.py         the server
  app.js            Practise and Learn
  report.js         the Report page
  picture.js        the rules every picture follows, in both views
  stage.js          the 3D farm
e2e/                tests that click through the site in a real browser
docs/               the thinking behind it
```

## Run the tests

These are free. The first makes no AI calls, and the second uses a stand-in for Claude.

```bash
uv run --project grace pytest grace forecast-valley
```

```bash
cd e2e && npm install && npx playwright test
```

The second needs Node and Google Chrome. [Test results](docs/test-results.md) goes through each part of the site: what was tested, on which cases, and what the results don't prove.

## Limits

- No advisor or farmer has tried it yet. AI wrote the test answers and did the checking, and no person has reviewed them.
- Grace answers almost the same way every time. Real farmers vary more.
- The fact check can miss a false sentence, and some risks for named districts are left out.
- Chances printed on a map are shown only when two reads agree and fit the written forecast, so some places show none.
- Text in photos and scans can't be checked word for word, so it is always marked "check". If a map shows zones only by colour, the advisor has to find theirs.
- Reading a report takes from about 10 seconds to 2 minutes.
- It is made for computer screens, in English.

## What comes next

The first step is for a person to check the answers, and the second is to try it with a few co-op advisors. [Next steps](docs/next-steps.md) has the full list, what to do when something fails, and what must be in place before real farmers depend on it.
