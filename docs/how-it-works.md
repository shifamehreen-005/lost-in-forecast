# How it works, and why

An advisor adds a report, checks what it says, and practises explaining it. This page follows that order.

## Opening a report

The tool first reads the opening pages and says what the report is, in a few lines with page links. This takes about 10 seconds. The advisor can see at once whether it is the right file, before waiting for anything longer.

After that, the advisor chooses. They can ask a question, practise the main points, or have the rain forecast read for their own region. Nothing long starts unless they ask for it, apart from the main points, which are read quietly while they look around.

## Reading the rain forecast

```mermaid
flowchart TD
    R([PDF, picture or text]) --> A[Claude finds the rain outlook,<br/>dates, risks and advice]
    A --> Q{Code checks that each<br/>quote is in the report}
    Q --> B[Claude reads the quotes again]
    B --> M{Do both agree?}
    M -->|yes| S([Shown, with its page])
    M -->|no| X([Marked for checking,<br/>or left out])

    classDef ai fill:#fff0bd,stroke:#e0a800,color:#111a44
    classDef code fill:#dfeaff,stroke:#0d4bd1,color:#111a44
    class A,B ai
    class Q,M code
```

For the rain outlook, the second read never sees the first answer, so it can't just agree with it. For risks and advice, it checks whether the quote really supports the sentence. Dates are checked by code: a date that isn't in its own quote is never shown.

Some reports print the chances inside a map, where there is no text to check. That page is read twice. A number is shown only if both reads agree, the three chances add up to about 100, and they fit what the report says in words.

A scan has no text at all, so code can't check its words. The tool still says which page each line came from, marks every line "check", and never calls one checked.

## Asking a question

Claude answers from the whole report and must quote it. Code checks that the quotes are really there and that the answer uses no number the quotes don't have. Then a second read, which sees the answer and its quotes, tries to find something wrong with them. If it does, the tool tries once more, and after that it says it isn't sure and shows the report's own words.

## The files

| File | Job |
|---|---|
| `pages.py` | Gets the words out of a file, and draws any page whose words are locked in a picture |
| `reader.py` | Asks Claude for the rain forecast, twice, and compares the two |
| `quotes.py` | Proves a quote is in the report, and finds its page |
| `forecast.py` | Works out the right answer for one place |
| `brief.py` | Picks the few lines an advisor sees first |
| `ask_report.py` | Answers questions about a report |
| `learn.py` | Finds the main points, and practises them with Grace |
| `grace.py`, `compare.py`, `coach.py` | The listener, the judge and the coach |
| `practice.py` | Puts those three together with the fact check |

## The main choices

| Choice | Why |
|---|---|
| Practice comes first, lessons second | Lessons alone would be a chatbot. Hearing what a listener took away is what this adds |
| Grace never sees the forecast | If she were told to act confused, her confusion would prove nothing. This way she only has the advisor's words |
| Code gives the verdict | It is the same every time and easy to explain |
| "Understood" means the right direction and the right certainty | "It will definitely be dry" is also a wrong message |
| A separate fact check | Grace can doubt "it will rain every single day" and still expect the right season. The advisor would pass while saying something false |
| The coach's suggestion for a rain forecast is tested before it is shown | A fresh Grace has to understand it, and it has to pass the fact check |
| Clear, confusing and real-world cases are scored separately | Easy cases can't hide weak results on hard ones |
| Labels and pass marks were set before the first run | The goal couldn't move to fit the answers |
| The report's own words count as right | If a report says "normal to below normal" and also prints 40% and 35%, an advisor who repeats either one is telling the truth |
| Little is shown at first | Advisors are busy. The main message, when the rains start and what to do come first, and the rest is behind "More" |
| No backup AI model | A different model would be a different Grace |
| Claude is called directly | A framework would hide how it works |
| Plain JavaScript, no website framework | There is nothing to build, so anyone can open a file and read what runs |
| Both views draw from one rulebook | The simple picture and the 3D farm can't disagree about how many seasons are dry |

## Four ways an explanation can miss

| Verdict | Example |
|---|---|
| Wrong direction | She expects a wet season when dry is more likely |
| Too certain | She takes a likely result as a promise |
| Unsure | She can't tell what to expect |
| One part is wrong | The season is right, but the advisor added something false |

For a report's main points there is no fixed list of right answers, so a second read of Claude decides whether Grace understood. It has to quote the advisor's wrong words, and code ignores a quote the advisor never said. The coach's suggestion for a main point is checked for new numbers and for the place it is about, but it isn't tried on a fresh Grace.

## What they will talk about

Grace and the coach only talk about the season's forecast and how to explain it. For anything else, the coach gives a fixed reply set by code, whatever the AI wrote, and Grace says she came to hear about the season. Farming questions the report can't answer go to a local expert.

## Keys and privacy on the live site

```mermaid
sequenceDiagram
    participant B as Visitor's browser
    participant S as Website server
    participant C as Claude
    B->>S: words + the visitor's own key
    S->>C: the same key, for this request only
    C-->>S: answer
    S-->>B: what Grace heard
    Note over S: The key is never saved or logged
```

The key is kept only in the open page's memory, so the browser never writes it to disk. It is deleted when the visitor presses **Delete key**, closes or reloads the tab, or leaves it unused for 30 minutes. The server uses it for one request, sends it only to Claude's own address, and then lets it go. If someone pastes a key into a message by mistake, the message is refused before it is sent on or saved.

This protects the key on this site. Only its owner can switch it off everywhere, by deleting it in their Claude account.

Each visitor sees only the reports they added. Reports are deleted when the server sleeps or restarts. Otherwise they are cleared after about six hours, the next time someone adds a report.
