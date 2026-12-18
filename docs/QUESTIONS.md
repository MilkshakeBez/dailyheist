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

## How it runs (built 18/12/2026)

**Private question bank: `MilkshakeBez/privatequestionbank`.** Its README explains it in full.
- `build.py` runs every morning (01:17 UTC, with a retry at 03:17) via `.github/workflows/build.yml` and writes **tomorrow's** file to `days/YYYY-MM-DD.json`.
- Vaults 1-4 use the least recently used template per category from `templates.json`. Answers come from Wikidata and are ranked by Wikipedia page views (top 15% Rookie, next 25% Specialist, next 30% Elite, rest Kingpin). A template with fewer than 20 answers is skipped.
- **Trending** uses Wikipedia's most-read articles from the day before (no key or application needed), turned into an open question: songs by a trending musician, films and shows starring a trending actor, actors in a trending film or TV series, players for a trending club. Deaths, crime, conflict and politics are skipped; if nothing fits, an evergreen question is used. Google Trends can be added later.
- Only one day ahead is built, because Trending has to be fresh. The morning build plus its retry, the evening publish plus its retry, and the sample-day fallback in the game are the safety net.
- To review or redo a day: open `days/` in the bank; rebuild with Actions > "Build tomorrow's questions" > Run workflow (date + Rebuild).

**This repo: `.github/workflows/publish.yml`.** Runs at 21:07 UTC (21:07 in winter, 22:07 in summer, UK) with a retry at 22:37 UTC.
- Copies today's (if missed) and tomorrow's file from the bank into `days/`, never further ahead, using the `BANK_TOKEN` secret (a read-only key for the bank).
- Checks each file is a proper day (five vaults, every tier filled) before saving it, then asks GitHub Pages to rebuild.
- Fails, and so emails the owner, if the key is missing, refused or expired, or if tomorrow isn't in the bank.

**The game** loads `days/YYYY-MM-DD.json` for today's UK date and falls back to `data/sample-day.json` if there isn't one.

## Keeping upcoming questions secret
The game repo (`MilkshakeBez/dailyheist`) is **public**, so anything in it can be read by anyone. Today's answers have to reach the player's phone anyway, so they can't be fully hidden; that's normal for daily games. What must stay hidden is **the days ahead**.

- **Question bank:** the **private** repo `MilkshakeBez/privatequestionbank` holds the upcoming days and the builder.
- **Publishing:** a scheduled GitHub Action copies the next day's file into this repo's `days/` folder **in the evening before** (around 22:00 UK). Scheduled GitHub Actions can start late, so leave plenty of margin before midnight; the cost is that tomorrow's file is readable for an hour or two by anyone who goes digging, which is acceptable.
- **Access:** the publishing job needs a read-only token for the private bank repo, stored as a GitHub Actions secret. Never put the token in a file.
- **Safety net:** if publishing fails, the game falls back to the sample questions, and the owner gets an email (a failed Action emails the repo owner by default).
- Only sample or past questions may ever appear in this public repo, including in tests.

## The nightly job (in the private bank repo)
- Runs every night and builds the next day's file.
- **Geography, History, Wildcard, Sports:** picked from a bank of question templates with answer lists from Wikidata. Keep **about 7 days ready** as a safety net (if Wikipedia or the job fails, or the owner wants to review first). There's no need to bank 30 days.
- **Trending:** can't be banked. Built the night before from Google Trends (the Trends API alpha needs an application; until then, a manual pick or another source). If nothing suitable is trending, use an evergreen backup question.
- If building fails, the publishing job uses the next banked day so there's always a heist.
- Avoid divisive or upsetting topics for Trending (politics, tragedies, crime).
