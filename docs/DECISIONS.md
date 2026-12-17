# Product decisions

Everything agreed so far. Newest decisions win over older notes and over the prototype.

## The game
- **Name:** Daily Heist.
- **Theme:** bank heist with pretend £ (no real money).
- **5 vaults a day**, 25 seconds each. Stakes: £75K, £125K, £175K, £250K, £375K, so the daily pot is £1M.
- **Payout tiers by answer rarity:** Rookie 10%, Specialist 35%, Elite 70%, Kingpin 100% of the vault's stake.
- **Wrong answers** don't end the vault: the player keeps guessing until the clock runs out. A repeated guess is pointed out, not counted again.
- **Spelling help** (Krillion-style): a close spelling fills the box with the correct answer and shows a quiet note: "x" → "Y", *lock in again to confirm · or edit*. Allowed slips grow with answer length (≤3 letters: none; ≤6: 1; ≤10: 2; longer: 3). If two answers are equally close, no suggestion. Can be switched off in Settings (then close spellings count straight away).
- **Everyday versions of answers count** (aliases), e.g. "Man Utd", "Spurs", "Holland", "UK". Roman numerals match as numbers: "Henry VIII" = "Henry 8" = "Henry the 8th".
- **Timer keeps running if the player leaves the app**; coming back after 25 seconds = vault locked.

## Screens
- **Lobby:** title, "5 vaults to break · 25 seconds each", the vault door, Start Heist, then a row with **Heist Pass** (left) and **Menu** (right). Footer: today's pot.
- **Question screen:** focused on the question, the timer and the value. Category chip, then the stake, labelled **"Maximum vault value"**. No "vaults left" counter.
- **After Lock in:** a rarity bar climbs through Rookie → Specialist → Elite → Kingpin and stops at the answer's tier. The counter climbs to the payout. Then the vault opens, the light flickers in the tier colour and the cash moment plays.
- **Rain:** 3D banknotes (the heist-note artwork) start falling behind the frosted question panel as the bar climbs, tinted in the tier colour reached, and build with it: about 5 notes for Rookie up to about 85 for Kingpin. They fall fast, as if thrown, with motion blur. They pour through the reveal, then thin out after about 2.6 seconds, and clear for the next vault. Built in code (`design/reference/rain-engine.js`), not video, so it can follow the bar note by note.
- **Reveal card:** the tier, the answer, the payout, Next vault (orange/gold accents, not blue). At the bottom: the **full-payout (Kingpin) answer only**. No "one tier rarer" line.
- **Locked card:** "Time's up, but your £X haul is safe." (or just "Time's up." when nothing is banked yet).
- **Vault pips** across the top show each vault's tier colour and amount once opened; failed vaults get alarms in red.
- **Heist report:** a hero payout plate with the total and **% of daily pot**, a meter bar (not a dial), then three stats: **Opened** (x/5), **Best tier**, **Fastest** (quickest lock-in, from this device). Then the five answers with tier chips and amounts, Copy daily result, and a countdown to the next heist.
- **Already played today:** shows the report and the countdown.
- **Share text:** "Daily Heist · DD/MM/YYYY", a row of coloured squares (one per vault), total and % of pot, "x/5 vaults · Best: Kingpin · Fastest 4.2s", and optionally the link.
- **Menu:** Daily Heist, My Heist History, Settings. (Friendly Mob is built but hidden until Supabase.)
- **Settings:** Reduced motion, colour-blind tier colours, answer corrections, clear wrong answers, vibration, include link when sharing.
- **Heist Pass:** a "Coming soon" card with hazard tape. Taps are counted once per device (that's the demand signal). No email sign-up.

## Copy
- Never "crack" in player-facing copy. Use "open", "break", "Lock in".
- Never show Wikipedia view counts.
- Dates DD/MM/YYYY.

## Brand
- The banknote: engraved, black and white, "THE HEIST" banners, a vault door in the centre, £ in the corners, an empty oval portrait frame. File: `design/brand/heist-note.png`.
- The feather / magpie idea was tried and dropped.

## Data and hosting
- No backend in v1. Progress saved on the device.
- GitHub Pages hosting from a **public** repo (free), GoatCounter analytics.
- Upcoming questions stay in a separate **private** bank repo; only each next day is copied into the public repo, the evening before (see `docs/QUESTIONS.md`).
- When the Heist Pass takes payments, move hosting off GitHub Pages (it isn't meant for commercial sites) to a host such as Netlify or Cloudflare Pages.
- **Supabase** comes later (see `docs/CHECKLIST.md` for the target). It brings back Standing ("Top X%") and Friendly Mob (daily and monthly views).
