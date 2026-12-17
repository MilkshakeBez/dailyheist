# Daily questions

## What makes a good question
- **Open and easy to answer.** Almost anyone can name *something*. What decides the payout is how rare the answer is, not how much the player knows about the topic.
- **Lots of valid answers**, ranging from very common to obscure.
- **A complete answer list.** Every valid answer must be on the list. A valid answer that's missing gets marked wrong, which feels unfair.

## The five vaults, in order
1. **Geography** (£75K), e.g. "Name a country in Europe."
2. **History** (£125K), e.g. "Name a king or queen of England or Britain."
3. **Wildcard**: very open, fun topics (£175K), e.g. "Name a Pokémon."
4. **Sports** (£250K), e.g. "Name a club that has played in the Premier League."
5. **Trending**: something people are talking about right now (£375K), e.g. "It's Christmas week: name a Christmas film."

## How rarity is worked out
1. Each accepted answer is linked to its Wikipedia page (via Wikidata where possible).
2. Get each page's views over a recent window (for example the last 60 days) from the Wikimedia pageviews API.
3. Rank answers by views. The most-viewed answers are Rookie, the least-viewed Kingpin. Starting split to tune: top 15% of views → Rookie, next 25% → Specialist, next 30% → Elite, the rest → Kingpin.
4. Answers with no Wikipedia page count as Kingpin.
5. The view counts stay in the pipeline. The day file only holds answers and tiers. Players never see views.

## The day file
One file per day, e.g. `days/2026-12-17.json`, in the same shape as `design/reference/sample-questions.json`:

```json
[{ "cat": "Geography", "stake": 75000, "prompt": "Name a country in Europe.",
   "pool": { "rookie": ["France", "..."], "specialist": ["..."], "elite": ["..."], "kingpin": ["..."] },
   "aliases": { "united kingdom": ["uk", "britain"] } }]
```

The first answer in each tier is the example used in testing. The full-payout answer shown on the reveal card is a well-known Kingpin answer.

## Keeping upcoming questions secret
The game repo (`MilkshakeBez/dailyheist`) is **public**, so anything in it can be read by anyone. Today's answers have to reach the player's phone anyway, so they can't be fully hidden; that's normal for daily games. What must stay hidden is **the days ahead**.

- **Question bank:** a separate **private** repo (for example `MilkshakeBez/dailyheist-bank`) holds the upcoming days and the pipeline that builds them.
- **Publishing:** a scheduled GitHub Action copies the next day's file into this repo's `days/` folder **in the evening before** (around 22:00 UK). Scheduled GitHub Actions can start late, so leave plenty of margin before midnight; the cost is that tomorrow's file is readable for an hour or two by anyone who goes digging, which is acceptable.
- **Access:** the publishing job needs a read-only token for the private bank repo, stored as a GitHub Actions secret. Never put the token in a file.
- **Safety net:** if publishing fails, the game shows a friendly "Today's heist is being prepared" screen rather than an old day, and the owner gets a notification (a failed Action emails the repo owner by default).
- Only sample or past questions may ever appear in this public repo, including in tests.

## The nightly job (in the private bank repo)
- Runs every night and builds the next day's file.
- **Geography, History, Wildcard, Sports:** picked from a bank of question templates with answer lists from Wikidata. Keep **about 7 days ready** as a safety net (if Wikipedia or the job fails, or the owner wants to review first). There's no need to bank 30 days.
- **Trending:** can't be banked. Built the night before from Google Trends (the Trends API alpha needs an application; until then, a manual pick or another source). If nothing suitable is trending, use an evergreen backup question.
- If building fails, the publishing job uses the next banked day so there's always a heist.
- Avoid divisive or upsetting topics for Trending (politics, tragedies, crime).
