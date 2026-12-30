# Problems we fixed

The mistakes that taught us the most, how we found them, and the test that now catches each one. [Test results](test-results.md) has the current scores.

## Wrong or missing forecasts

| What went wrong | How we found it | What we changed | Checked by |
|---|---|---|---|
| For most of Kenya, the tool said more rain than usual had a 76 to 90% chance. The map says 50%. The tool had used a general word list in the report | Opening the cited page. Our test answers had the same mistake, so the tests had passed | A percentage is used only when it is stated for the forecast itself | [test_reader.py](../grace/test_reader.py), `a_general_word_list` |
| A whole season was missing from one Southern Africa report. That page is a picture inside a normal PDF | Reading the pages by eye. Our test answers had missed it too, so the score still looked perfect | Pages like this are read as pictures, twice, and always marked "check" | [test_reader.py](../grace/test_reader.py), `printed_inside_a_picture`, and 8 answers in [try_reader.py](../grace/try_reader.py) |
| 88 of 157 rain links opened the wrong page, because some reports repeat one sentence for many places | AI reviewers compared each line with its page. The first test only checked that something was highlighted | Links point to the place's own row | [check_cites.py](../grace/check_cites.py) |
| Scans lost their page numbers | Uploading Malawi's outlook, which is a scan | Every line from a scan says which page to check | [test_reader.py](../grace/test_reader.py), `a_scan_says_which_page` |

The first two got past the tests because the answers were wrong too. That is why a person should still compare some results with the original reports.

## Unfair or missed verdicts

| What went wrong | How we found it | What we changed | Checked by |
|---|---|---|---|
| An advisor could say "it will rain every single day" and still pass, because Grace expected the right season | Reading her replies | A separate fact check compares the advisor's words with the forecast | [try_practice.py](../grace/try_practice.py), `false-every-day` |
| "The usual rain, or more" was sometimes marked as not understood. Grace said it back correctly, but her form allows one season, so she often ticked "unsure" | Asking why 2 of 127 tries failed, then repeating the sentence | She picks the first one named. It then passed 40 of 40 | [try_practice.py](../grace/try_practice.py), Turkana and Kabale, and Zone 6 for "or less" |
| Repeating a report's own words was marked wrong if the report also printed percentages | Malawi's outlook | The report's words count as right, as long as they fit its numbers | [test_reader.py](../grace/test_reader.py), `against_the_percentages` |

## Problems on the website

| What went wrong | How we found it | What we changed | Checked by |
|---|---|---|---|
| Choosing another region while Grace was thinking mixed up the two. The coach corrected you against the wrong forecast | An AI reviewer read the code, and we confirmed it in the browser | The answer stays with the region it was about | [report.spec.mjs](../e2e/report.spec.mjs), "choosing another region" |
| Leaving Practise and coming back early lost your own message | The same review | Your words stay above her answer | [report.spec.mjs](../e2e/report.spec.mjs), "and coming back" |
| Opening the same file twice at once made one request fail | Testing two at a time | It is read once, and both get the answer | [test_server.py](../forecast-valley/test_server.py), `opened_twice_at_once` |
| "30% more rain" crashed the server after a tidy-up, because two things had the same name. The unit tests still passed | The browser tests | Each has its own name | [practice.spec.mjs](../e2e/practice.spec.mjs) |

## Keys and staying on topic

| What went wrong | How we found it | What we changed | Checked by |
|---|---|---|---|
| The visitor's key was kept in the browser's storage | A security check of the key box | It stays in the open page's memory and is deleted on close, reload, 30 minutes without use, or Delete key | [key.spec.mjs](../e2e/key.spec.mjs) |
| A key pasted into a message by mistake would have been sent on | The same check | The message is refused first. A key inside a PDF or picture is not noticed | [test_server.py](../forecast-valley/test_server.py), `a_key_pasted_into_a_message` |
| Two privacy tests could never fail, because they refused the owner too | Reviewing the tests | They now check that the owner gets in and others don't | [test_server.py](../forecast-valley/test_server.py), `visitors_cannot_see` |
| Grace and the coach named the capital of France, and Grace gave headache advice | Asking them 12 off-topic questions | They only talk about the season's forecast. For the coach, code sends the fixed reply | [try_topics.py](../grace/try_topics.py) |
