# Daily Heist — briefing for Claude Code

Daily Heist is a once-a-day quiz game with a bank-heist theme, inspired by Krillion. Every day there are 5 vaults (questions). Each question is open ("Name a country in Europe"), and the **rarer your answer, the bigger the payout**. Rarity comes from Wikipedia page views. Players win pretend £, never real money.

The owner is a product manager who is new to coding and is learning as we build. Explain what you're doing in plain words, keep changes small and reviewable, and say why when you pick one approach over another.

## Where things are

| Path | What it is |
|---|---|
| `design/prototype/Play.dc.html` | **The source of truth for behaviour.** The full playable prototype from Claude Design (lobby → 5 vaults → report, menu, settings). It runs inside Claude Design's template runtime, so it won't open on its own in a browser. Read it for the rules, markup and copy; don't try to reuse the runtime. |
| `design/prototype/*.dc.html` | Static screens of single states (lobby, ready, vault, each tier, locked, report, played). |
| `design/prototype/explorations/` | Early experiments. Ignore unless asked; some image links in them are broken. |
| `design/reference/game-logic.js` | The prototype's script on its own, easier to read: tiers, payouts, timer, spelling matcher, share text. |
| `design/reference/rain-engine.js` | The 3D falling-note effect (canvas). Ready to reuse almost as is. |
| `design/reference/sample-questions.json` | The sample day, in the shape the game expects. |
| `design/styles/tokens.css`, `bundle.css`, `tokens.json` | The design system: colours (including tier colours and a colour-blind set), type, components. Reuse these classes. |
| `design/screenshots/` | What the finished screens should look like. |
| `design/brand/heist-note.png` | The banknote artwork used by the rain. |
| `assets/` | Game images and the door video, in the folders the prototype expects. |
| `docs/DECISIONS.md` | Every product decision made so far. **Read before changing behaviour or copy.** |
| `docs/QUESTIONS.md` | How daily questions are made and how rarity is worked out. |
| `docs/CHECKLIST.md` | Things to do before launch and before Supabase / Heist Pass. |

## Version 1 shape

- **Static site on GitHub Pages** at `milkshakebez.github.io/dailyheist`. Plain HTML, CSS and JavaScript, no framework unless there's a clear reason. No backend.
- **Progress is saved on the device** (localStorage): today's results, history, settings. One play per day, reset at midnight UK time (Europe/London).
- **Daily questions are files** (for example `days/2026-12-17.json`) that the game loads for today's UK date. **This repo is public**, so only past days and the coming day may ever be in it. Upcoming questions live in a separate **private** question-bank repo, and a GitHub Action copies each day's file in shortly before it's needed (see `docs/QUESTIONS.md`).
- **Analytics: GoatCounter.** Count plays, completions, shares and Heist Pass taps (once per phone per day).

## Rules that must not be broken

- Never show Wikipedia view counts to players.
- Never use the word "crack" in player-facing copy. The answer button says **Lock in**.
- Dates show as DD/MM/YYYY. Money is £, with short forms like £52.5K where space is tight.
- The timer keeps running if the player leaves the app (timestamp-based, saved on the device). Coming back after 25 seconds means the vault is locked.
- Rankings (Standing, Friendly Mob) stay hidden until Supabase is live. Keep the code behind a flag (`MOB_ON = false` in the prototype).
- Respect Reduced motion (the in-game setting and the system setting): no rain, bursts, flicker or spinning alarms.
- Notes and artwork must never imitate real currency (no Bank of England, no monarch portraits).
- Don't commit secrets or API keys. Anything sensitive goes in GitHub Actions secrets. This repo is public: everything in it, history included, can be read by anyone.
- Never commit upcoming questions or answers to this repo (no bank files, no test fixtures copied from real future days). Sample or past questions only.

## How to work here

- Branch for each piece of work and open a pull request; the owner reviews and merges.
- Test on a phone-sized screen (390×844 and 375×667) and on a real phone before calling something done, especially the rain on an older phone.
- When something in the prototype and `docs/DECISIONS.md` disagree, the decisions file wins; mention the clash.
