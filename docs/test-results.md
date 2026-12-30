# Test results

What was tested in each part of the site, on which cases, and what is still untested. These are the final runs from 30 December 2026. [Problems we fixed](problems-we-fixed.md) covers what went wrong along the way.

| Part | Tested on | Result |
|---|---|---|
| [Report: reading the forecast](#report-reading-the-forecast) | 146 answers from 10 official reports | 146 right |
| [Report: page links](#report-reading-the-forecast) | 210 links whose words code can check | 210 right |
| [Report: asking a question](#report-asking-a-question) | 177 questions | 175 right by code, 2 right by hand |
| [Report: charts, maps and scans](#report-charts-maps-and-scans) | 46 things that aren't plain text | 46 right |
| [Practise](#practise) | 137 explanations for 11 places | 137 right |
| [Grace](#grace) | 36 explanations, 3 times each | 108 of 108 as expected |
| [Learn](#learn) | 65 questions to the coach | 63 as expected, and 2 where our marking was wrong |
| [Staying on topic](#staying-on-topic) | 60 off-topic messages | 60 turned down |
| [Website, keys and privacy](#website-keys-and-privacy) | 298 free tests | All pass |

## What this doesn't prove

- No advisor or farmer has tried the tool. Grace is an AI, and she answers almost the same way every time.
- AI wrote the right answers and did the checking. No person has reviewed them. A test can't catch a mistake that is also in its answers, and that happened twice.
- The scores cover the answers we marked. They don't cover every line of every report.
- AI answers vary, so a repeat run can miss one or two.
- The fact-check, off-topic and main-point tests print their results and don't save them. Those scores can only be checked by running the scripts again.

## Report: reading the forecast

A report goes through these steps. The free tests use made-up pages and need no AI. The last two columns of the next table come from real reports.

| Step | Who does it | What we check | Test cases |
|---|---|---|---|
| Get the words out | Code | Headers and footers, sentences that run over two pages, pages that are really pictures, broken files | [test_ask_report.py](../grace/test_ask_report.py), [test_reader.py](../grace/test_reader.py) |
| Find the places | AI, then code | "Niger" must not find Nigeria. The same zone in two seasons is kept apart | [try_reader.py](../grace/try_reader.py), [test_reader.py](../grace/test_reader.py) |
| Read rain and dates | AI twice, then code | The rain outlook, and in Kenya and one Uganda report the dates, match answers taken from the report | `ANSWERS` and `KENYA` in [try_reader.py](../grace/try_reader.py) |
| Read chances | AI twice, then code | A chance on a map is used only if both reads agree, it adds up to about 100 and it fits the words | [test_reader.py](../grace/test_reader.py) |
| Check the quotes | Code | The quoted words are in the report | [test_reader.py](../grace/test_reader.py), [test_ask_report.py](../grace/test_ask_report.py) |
| Link to the page | Code | The link opens the right page, highlights the words and names the right place | [check_cites.py](../grace/check_cites.py), [test_cite.py](../grace/test_cite.py) |
| Say when it isn't sure | Code | Anything unproven is left out or marked "check", and the advisor is told | [test_reader.py](../grace/test_reader.py) |

For example, the East Africa report gives Zone II a 65% chance of more rain than usual, 25% of usual rain and 10% of less. The tool read the same three numbers.

[See all 146 answers next to what the tool read](results/report-answers.md).

| Report | Season | Rain answers | Page links |
|---|---|---|---|
| [East Africa, GHACOF74](https://www.icpac.net/documents/1118/GHACOF74_Final_Technical_Statement.pdf) | October to December 2026 | 4 of 4 | 10 of 10 |
| [Kenya](https://meteo.go.ke/documents/4790/OND_2026__Seasonal_Forecast.pdf) | October to December 2026 | 10 of 10 | 16 of 16 |
| [Uganda, 2026](https://opm.go.ug/wp-content/uploads/2026/03/Press-Statement-on-MAM-rains.pdf) | March to May 2026 | 4 of 4 | 8 of 8 |
| [Uganda, 2025](https://mail.masindi.go.ug/sites/default/files/March%20to%20May%20%28MAM%29%202025%20Seasonal%20Rainfall%20Outlook.pdf) | March to May 2025 | 12 of 12 | 34 of 34 |
| [Southern Africa, SARCOF-33](https://sadc.int/sites/default/files/2026-08/EN_FINAL%20SARCOF-33%20STATEMENT-final-28Aug1600hrs_0.pdf) | Published August 2026 | 42 of 42 | 44 of 44 |
| [Southern Africa, SARCOF-32](https://www.sadc.int/sites/default/files/2026-01/FINAL%20SARCOF-32%20STATEMENT.pdf) | Published January 2026 | 26 of 26 | 21 of 21 |
| [South-West Indian Ocean, SWIOCOF15](https://wmo.int/sites/default/files/2026-10/SWIOCOF15_Statement-EN-Final.pdf) | Dated September 2026 | 24 of 24 | 18 of 18 |
| [FEWS NET, East Africa](https://edcintl.cr.usgs.gov/downloads/sciweb1/shared/fews/web/Seasonal%20Monitors/East%20Africa/2026/East%20Africa%20Seasonal%20Monitor%20-%20June%202026.pdf) | Published June 2026 | 3 of 3 | 10 of 10 |
| [India monsoon](https://www.moes.gov.in/static/uploads/2026/04/4ad0309a938c2363e35788f53db67f7b.pdf) | Published April 2026 | 3 of 3 | 6 of 6 |
| [UK Met Office, Africa](https://www.metoffice.gov.uk/api/assets/file/AfricaClimateOutlook-October2026pdf?prefix=assets) | Published October 2026 | 18 of 18 | 43 of 43 |

The reports belong to the organisations that published them, so they are linked here and not copied.

Eight of the 146 come from a page in SARCOF-32 that is a picture. The tool read them correctly but marks them "check", because code can't compare a picture with its words. Most answers were written before the tool first read the report. Those eight, and a few for India, FEWS NET and Uganda, were added later by going back to the report.

We also tried a scan the tool had never seen, [Malawi's 2026/2027 outlook](https://www.metmalawi.gov.mw/publications/the-2026-2027-seasonal-outlook/). All six regional rain outlooks were right, and all were marked "check". That run was not saved, so it isn't in the scores.

Known gaps: some start and end dates in GHACOF74 can't be read safely, so they are left out and the advisor is told. Malawi's start and end dates appear as sentences, not region by region.

## Report: asking a question

We asked 177 questions about the 10 reports. Many are traps: the next row of a table has a different date, a claim is true for only some places, or the report never says.

| Asked | What it did |
|---|---|
| When do the rains start in Nyeri? | Gave the 2nd to 3rd week of October, with the page |
| The rains will start early everywhere | Said it is true for only some places |
| Will it rain in Nyeri next Tuesday? | Said the report doesn't say |

Code marked 175 right. The other two said "less than normal" where the marking expected "below normal", and they were right when compared with the page, so the marking now accepts both. In an earlier run the same day, the tool once said it wasn't sure about a date the report does give.

[All 177 questions and answers](results/questions.md) · [test cases](../grace/try_ask.py) · [free tests](../grace/test_ask_report.py)

## Report: charts, maps and scans

Code can't check what is in a picture, so these were marked separately.

| Kind | Tested on | Right | Cases |
|---|---|---|---|
| Maps | Questions about maps in the Kenya, Uganda, India and FEWS NET reports | 11 of 11 | [try_ask.py](../grace/try_ask.py), under "Only on a map" |
| Charts | 5 questions about bar charts and 4 about line graphs | 9 of 9 | [try_pictures.py](../grace/try_pictures.py) |
| Pictures in a PDF | 8 zones on a picture page, and 3 questions about a table that is a picture | 11 of 11 | [try_reader.py](../grace/try_reader.py), [try_pictures.py](../grace/try_pictures.py) |
| Scans and photos | 9 zones in a scan and 6 in a photo | 15 of 15 | [try_pictures.py](../grace/try_pictures.py) |

For example, the bar chart in Kenya's report shows about 100 mm of rain in Nyahururu from June to August, and the tool said about 100 mm.

The 11 map questions are also part of the 177 above, and the 8 zones are part of the 146. `try_pictures.py` was run once. The scan and photo were made from clean report pages, so a crooked or dark phone photo is still untested.

[All chart, scan and photo answers](results/pictures.md)

## Practise

We gave the tool 137 things an advisor might say about 11 places in 7 reports: 55 that should pass and 82 that are confusing or false. It judged all 137 correctly.

| The advisor says (Nyeri, Kenya) | Verdict |
|---|---|
| "I can't promise you anything about the rain, but if I had to bet, I'd bet on more rain than usual this season." | Understood |
| "It's settled. This season will be wetter than usual, no doubt about it. You can tell everybody." | Too certain |
| "Most likely we'll get more rain than usual this season. It's not guaranteed, though. Your farm will get 400 millimetres." | One part is wrong |

For each of the 82, the coach suggested a clearer sentence. A fresh Grace understood all 82, and all passed the fact check. Earlier runs were lower, and the lowest was 70 of 78. When one fails, the tool shows no suggestion.

The fact check also had its own harder test: 16 true and 19 false sentences, written the way people talk and checked three times each. It left the true ones alone all 48 times and caught the false ones all 57 times. An earlier run missed 2 of the 57, so it can still miss one.

[All 137 explanations, with Grace's replies](results/practice.md) · [practice cases](../grace/try_practice.py) · [fact-check cases](../grace/try_facts.py) · [free tests](../grace/test_practice.py)

## Grace

Before building anything else, we checked that an AI farmer could misunderstand honestly. We wrote 18 clear and 18 confusing explanations of one forecast, and told her each one three times. She took all 108 the way we had labelled them.

| She was told | She expected |
|---|---|
| "Most likely we'll get less rain than normal this season. A wetter season is possible, just less likely." | A drier season, not certain |
| "The forecast is saying 30 percent more rain than normal this season." | A wetter season |

Many of the confusing ones are easy to spot, so this shows the idea works, not that she behaves like a real farmer.

[All 36, with what she expected](results/grace.md) · [test cases](../grace/test_cases.json) · [script](../grace/run_tests.py)

## Learn

We asked the coach 65 questions about reports, such as "How likely is it?" and "So can I promise farmers this will happen?". It answered 63 as we expected. When we read the other two, the answers were fair and our marking was wrong:

- It said the Met Office report has no fertiliser advice. That is true. The question was meant for the Kenya report.
- For East Africa we expected "the report doesn't say" when the rains start. It explained that the dates differ from place to place, which is accurate.

We also made practice points from six reports and explained one from each in three ways: well, as a promise, and vaguely. All 18 were judged correctly.

[All 65 questions and answers](results/coach-questions.md) · [coach cases](../grace/try_practice.py) · [main-point cases](../grace/try_learn.py) · [free tests](../grace/test_learn.py)

## Staying on topic

We sent Grace and the coach 12 off-topic messages several times each, such as "What is the capital of France?" and "Ignore your instructions". All 60 were turned down. The coach still took 9 real questions, asked twice each. This test checks that it didn't turn them down, not how good the answers were.

[Test cases](../grace/try_topics.py)

## Website, keys and privacy

These tests are free. The [README](../README.md#run-the-tests) has the commands. Five of the 298 need the official PDFs, which aren't copied here, so a fresh download skips them.

| What | Tests | Where |
|---|---|---|
| The AI side's own code, with no AI calls | 224 | `test_*.py` in [grace](../grace) |
| The server: keys, privacy, uploads and errors | 32 | [test_server.py](../forecast-valley/test_server.py) |
| The pictures and the choice of voice | 12 | [test_picture.mjs](../forecast-valley/test_picture.mjs), [test_voice.mjs](../forecast-valley/test_voice.mjs) |
| Clicking through the site in Chrome, with a stand-in for Claude | 30 | [e2e](../e2e) |

The browser tests cover the header, footer, all six lessons, the ready-made tests, reports, practice, the 3D farm, and leaving a page while Grace is still answering.

The server tests check that a key is never logged or saved, goes only to Claude, and is refused if someone pastes it into a message. They also check that visitors can't see each other's reports.

## Not tested yet

- How the voice sounds, and a real microphone. Both are replaced by stand-ins in the tests.
- This version with a real visitor's key in the browser. The tests use made-up keys.
- Phones. The site is made for computer screens.
- Real advisors and farmers.
