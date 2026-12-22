# Product decisions

Everything agreed so far. Newest decisions win over older notes and over the prototype.

## The game
- **Name:** Daily Heist.
- **Theme:** bank heist with pretend £ (no real money).
- **5 vaults a day**, 25 seconds each. Stakes: £75K, £125K, £175K, £250K, £375K, so the daily pot is £1M.
- **Payout tiers by answer rarity:** Rookie 10%, Specialist 35%, Elite 70%, Kingpin 100% of the vault's stake.
- **Wrong answers** don't end the vault: the player keeps guessing until the clock runs out. A repeated guess is pointed out, not counted again.
- **Spelling help** (Krillion-style): a close spelling fills the box with the correct answer and shows a quiet note: "x" → "Y", *lock in again to confirm · or edit*. Allowed slips grow with answer length (≤3 letters: none; ≤6: 1; ≤10: 2; longer: 3). If two answers are equally close, no suggestion. Can be switched off in Settings (then close spellings count straight away).
- **Everyday versions of answers count** (aliases), e.g. "Man Utd", "Spurs", "Holland", "UK". Roman numerals match as numbers: "Henry VIII" = "Henry 8" = "Henry the 8th" = "Henry the eighth". "King"/"Queen" and the country are optional on numbered names ("Charles I" = "Charles I of England"), and spelling help never swaps one number for another. In every category, number words, figures and numerals match ("Toy Story three"), and so do "&"/"and", St/Saint, Mt/Mount and similar. A bare name that several answers share ("Henry") doesn't count, except a film series name ("Dune").
- **Timer keeps running if the player leaves the app**; coming back after 25 seconds = vault locked.

## Screens
- **Lobby:** title, "5 vaults to break · 25 seconds each", the vault door, Start Heist, then a row with **Heist Pass** (left) and **Menu** (right). Footer: today's pot.
- **Door opening:** no text over the door while it opens ("Disengaging lock… get ready" was removed); just the vault number and its maximum value above it.
- **Question screen:** focused on the question, the timer and the value: the stake, labelled **"Maximum vault value"**. **No category tag** (it was removed: it appeared before the door finished opening and added nothing). No "vaults left" counter. **With the phone keyboard open** (Dec 2026), the screen goes compact so the timer, the question, the answer box and Lock in all stay visible above the keyboard with no scrolling: the top bar, vault pips, rarity bar and footer step out of the way while typing and come back when the keyboard closes (the keyboard closes on a right answer, so the bar's climb is seen in full). From vault 2 on, Next vault opens the keyboard straight away; vault 1 waits for the player to tap the box, so the keyboard doesn't cover the first door opening. The panel is solid tinted glass, not a live blur (a live blur over the falling notes was too slow on phones).
- **Wrong guesses:** the box shakes every time, a clear message says the answer isn't a match (or was already tried), and the answers tried so far are listed under the box, crossed out. The message stays while the player types. The message is one line and the tried answers sit in one fixed row (scrolling sideways if there are many), so a wrong guess never moves the answer box. Lock in keeps the keyboard up after a wrong guess.
- **After Lock in:** a rarity bar climbs through Rookie → Specialist → Elite → Kingpin and stops at the answer's tier. The counter climbs to the payout. Then the room lights in the tier colour and the cash moment plays. No centre beam or "Bypass accepted" tag (removed: the cash and the reveal card do the celebrating).
- **Rain:** 3D banknotes (the heist-note artwork) start falling behind the frosted question panel as the bar climbs, tinted in the tier colour reached, and build with it: about 5 notes for Rookie up to about 85 for Kingpin. They fall fast, as if thrown, with motion blur. They pour through the reveal, then thin out after about 2.6 seconds, and clear for the next vault. Built in code (`js/rain.js`), not video, so it can follow the bar note by note. About 5 notes for Rookie up to about 60 for Kingpin, drawn from pre-shaded images so it stays smooth on phones.
- **No foreground cash:** the coins, bars and notes that used to burst in front of the screen are gone. Only the background rain remains.
- **Vault room colour:** the room is never frozen (a slow camera drift and a gentle light pulse). While the bar climbs, the room warms to the tier reached; the reveal lights it fully; when the door swings shut it keeps the earned tier's colour (red for a locked vault).
- **Reveal card:** the tier, the answer, the payout, Next vault (orange/gold accents, not blue). At the bottom: the **full-payout (Kingpin) answer only**. No "one tier rarer" line.
- **Locked card:** "Time's up, but your £X haul is safe." (or just "Time's up." when nothing is banked yet).
- **Vault pips** across the top show each vault's tier colour and amount once opened; failed vaults get alarms in red.
- **Heist report:** a hero payout plate with the total and **% of daily pot**, a meter bar (not a dial), then **Copy daily result straight underneath, always on screen**, then three stats: **Opened** (x/5), **Best tier**, **Fastest** (quickest lock-in, from this device). Then the five answers with tier chips and amounts, and a countdown to the next heist. The report scrolls on short phones. The **Play other games** button stays pinned to the bottom while the report scrolls (phones with at least 600px of screen; on shorter ones it would cover the share button). Tapping it scrolls down to the game cards, and it settles just above them as their heading. It gives a small hop when the report opens and every 5 seconds after (Bez, 21/12/2026), stopping while the game cards are on screen and never with Reduced motion.
- **Already played today:** shows the report and the countdown.
- **Share text** (inspired by Wordle, Globle, Flagle, Krillion and friends): "Daily Heist · DD/MM/YYYY", one icon per vault (💵 Rookie, 💰 Specialist, 💎 Elite, 👑 Kingpin, 🚨 locked), "💰 £X (Y% of the pot)", "🔥 Streak: N days", then "The vault’s open. Get in 👇" and the link. No answers, so nothing is spoiled. The link is on by default (it was switched on once for everyone); players can turn it off in Settings, which also drops the invitation line.
- **Link preview card:** `assets/share-card.jpg` (1200×630, vault door and "Daily Heist: the vault’s open") via Open Graph tags, so the link shows a picture card in WhatsApp, iMessage and others.
- **Menu:** Daily Heist, My Heist History, Settings. (Friendly Mob is built but hidden until Supabase.)
- **Settings:** Reduced motion, colour-blind tier colours, answer corrections, clear wrong answers, vibration, include link when sharing.
- **Heist Pass:** a "Coming soon" card with hazard tape. Taps are counted once per phone per day (decided 19/12/2026; that's the demand signal). No email sign-up.

## Copy
- Never "crack" in player-facing copy. Use "open", "break", "Lock in".
- Never show Wikipedia view counts.
- Dates DD/MM/YYYY.

## Brand
- The banknote: engraved, black and white, "THE HEIST" banners, a vault door in the centre, £ in the corners, an empty oval portrait frame. File: `design/brand/heist-note.png`.
- The feather / magpie idea was tried and dropped.

## Data and hosting
- No backend in v1. Progress saved on the device.
- GitHub Pages hosting from a **public** repo (free), GoatCounter analytics (site code `milkshakebez`). Counted: visits; `heist-start`, `returning-player`, `heist-resume`, `heist-complete`, `share-copy`, `heist-pass-tap` (once per phone per day); per vault `vault-N-start`, `vault-N-miss` (first wrong guess), `vault-N-opened`, `vault-N-locked`; `tier-rookie/specialist/elite/kingpin`; `left-mid-vault`; `spelling-fix-used`; `menu-history`, `menu-settings`. Never anything the player types.
- Upcoming questions stay in a separate **private** bank repo; only each next day is copied into the public repo, the evening before (see `docs/QUESTIONS.md`).
- When the Heist Pass takes payments, move hosting off GitHub Pages (it isn't meant for commercial sites) to a host such as Netlify or Cloudflare Pages.
- **Supabase** (free plan, London) went in on 18/12/2026, for the Criminal Average only. When a heist finishes, the device sends its score once (date, a random device id, haul, pot, tiers, fastest time: no name, nothing typed). Nobody can read rows; the game can only ask `day_stats` for the day's player count, average % and the % a score beat. The URL and publishable key in `js/scores.js` are public by design; the secret key never goes in the repo.
- **Criminal Average Score:** a burglar's mask pinned on the report's payout meter, with "Criminal Average Score X%" under it. Until 5 players have finished that day's heist, or if Supabase can't be reached, the comparison isn't shown at all.
- **The Line-Up** (an illustrated police line-up, the player's outline placed by the % of players they beat) will go at the bottom of the report, below the per-vault list, in a later build. Never in the shared text.
- **Share button:** "Share your heist report" opens the phone's share sheet; where there isn't one, it copies the text. Events: `share-sheet`, `share-copy`.
- Standing ("Top X%") and Friendly Mob stay hidden (`MOB_ON = false`) until there are enough players (see `docs/CHECKLIST.md`).


## Pin Lock Rivals (our other game, formerly Daily Lock Pin)
- Renamed from Daily Lock Pin to **Pin Lock Rivals** (20/12/2026), now a live 1 vs 1 race. The repo was renamed too, so the game now lives at milkshakebez.github.io/pinlockrivals/ (saved progress keeps its dailypin: keys).
- (21/12/2026) The single "Next job: Pin Lock Rivals" card was replaced. The heist report now has a pinned **Play other games** button (Daily Heist gold on black, down arrow) that scrolls to two game cards at the bottom: **Pin Lock Rivals** (its blueprint branding, "Race a rival") and **Big Link** (parchment, serif, gold tile arrow, "Link three words with one"). The cards keep the old card's shape (104px, rounded) but have no NEXT / JOB panel. Text shrinks to fit any phone.
- The menu's "More games" lists both games. Their icons use each game's colours (blueprint pins for Pin Lock Rivals, a chain link on parchment for Big Link), not a padlock, so they don't look locked.
- All links open in a new tab with ?from=dailyheist. Events: `dailypin-report`, `dailypin-menu`, `biglink-report`, `biglink-menu`, `other-games-tap`.
- Pin Lock Rivals' race report links back to Daily Heist (?from=dailypin).
- Once today's Pin Lock Rivals race (or Big Link puzzle, `biglink-today`) is finished on the same phone, its card says **"Played today ✓"** instead of its usual line (both games are on milkshakebez.github.io, so each can read the other's saved progress: `dailypin:race:YYYY-MM-DD`). Pin Lock Rivals' card does the same for Daily Heist. The card still opens the other game.
