# Next steps, and what to do when something fails

## Next steps

In this order, because each step decides whether the next one is worth doing.

| Step | Why | Move on when |
|---|---|---|
| 1. A person checks the answers | AI wrote and marked them, and twice the same mistake was in both | Someone has compared a sample from every report with its pages, starting with chances and dates |
| 2. A few co-op advisors try it | We don't know if it helps them, or if the words are clear | They can finish a practice without help, and say what confused them |
| 3. Compare Grace with real farmers | She answers almost the same way every time. Real people vary | Farmers hear the same explanations, and we know where she matches them and where she doesn't |
| 4. Test whether practice helps | This is the point of the tool | Farmers understand advisors better after practice than before |
| 5. Add local languages, phones and weak internet | It is in English and made for computers today | Native speakers have checked the forecast words, and it works on a cheap phone |

Smaller fixes for later:

- Correct the one coach question that is marked against the wrong report.
- Save the results of the fact-check, off-topic and main-point tests.
- Show risks for named districts that are still left out.
- Test the voice and microphone with real people.

## If something fails today

| What fails | What the visitor sees | What to do |
|---|---|---|
| The live site is down or asleep | It can take up to a minute to wake | Wait, then [run it on your own computer](../README.md#run-it-on-your-own-computer) |
| Claude is down or busy | A message to try again. Their words stay in the box | Try later. The first six lessons work without Claude |
| The key is wrong or has no credit | A message saying which | Add a new key, or add credit in the Claude Console |
| A report can't be read | A message, and nothing is guessed | Try a clearer copy, or paste the text |
| Part of a report can't be proven | It is left out or marked "check" | Open the page it links to and read it there |
| 3D doesn't work in the browser | The simple view opens | Nothing. It has the same content |
| A new version breaks the site | The old version stays if the new one can't start. A mistake that still starts would go live | In Render, press **Rollback** on the last good version |

There is no backup AI model, on purpose. A different model would be a different Grace, and every test result here would stop applying.

## Before real farmers depend on it

These are not built yet.

| Risk | Precaution |
|---|---|
| The tool reads a forecast wrongly | A person at the weather service or co-op approves each report before advisors use it |
| An advisor treats practice as the forecast | They always work from the official report, and the tool keeps linking to its page |
| Someone acts on an old forecast | Name a person who replaces the report when a new one comes out |
| The internet or the site is down on the day | Give advisors a printed page with the approved message and its source |
| A Claude update changes how Grace behaves | Keep the model fixed, and rerun every test before changing it |
| Costs grow with more users | Set a monthly spending limit in the Claude Console, and read each report once and share it |
| Someone gets hurt by a wrong message | Give advisors a way to report mistakes, and pause the tool until each one is understood |

We should stop and rethink if advisors don't explain forecasts better after practising, or if Grace doesn't react like the farmers they talk to.
