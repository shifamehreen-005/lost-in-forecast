# How it works, and why

## Reading a report

```mermaid
flowchart TD
    R([PDF, picture or text]) --> A[Claude finds the rain outlook,<br/>dates, risks and advice]
    A --> Q{Code checks that each<br/>quote is in the report}
    Q --> B[Claude rereads each quote<br/>without seeing the first answer]
    B --> M{Do both agree?}
    M -->|yes| S([Shown, with its page])
    M -->|no| X([Marked for checking,<br/>or left out])

    classDef ai fill:#e2eaff,stroke:#0d4bd1,color:#111a44
    classDef code fill:#ffe9a8,stroke:#b98900,color:#111a44
    class A,B ai
    class Q,M code
```

Some reports print the chances inside a map, where there is no text to check. That page is read twice. A number is shown only if both reads agree, the three chances add up to about 100, and they fit what the report says in words.

## The main choices

| Choice | Why |
|---|---|
| Grace never sees the forecast | If she were told to act confused, her confusion would prove nothing. This way she only has the advisor's words |
| Code gives the verdict | It is the same every time and easy to explain |
| "Understood" means the right direction and the right certainty | "It will definitely be dry" is also a wrong message |
| A separate fact check | Grace can doubt "it will rain every single day" and still expect the right season. The advisor would pass while saying something false |
| The coach's suggestion is tested before it is shown | A fresh Grace has to understand it, and it has to pass the fact check |
| Clear, confusing and real-world cases are scored separately | Easy cases can't hide weak results on hard ones |
| Labels and pass marks were set before the first run | The goal couldn't move to fit the answers |
| Claude is called directly | A framework would hide how it works |

## Four ways an explanation can miss

| Verdict | Example |
|---|---|
| Wrong direction | She expects a wet season when dry is more likely |
| Too certain | She takes a likely result as a promise |
| Unsure | She can't tell what to expect |
| One part is wrong | The season is right, but the advisor added something false |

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
