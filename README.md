# Daily Heist

A once-a-day quiz game with a bank-heist theme. Five vaults, 25 seconds each. Name something, and the rarer your answer, the bigger your haul.

**Status:** design finished in Claude Design; the real game is being built here with Claude Code.

- `CLAUDE.md`: the briefing for Claude Code (start here)
- `docs/`: decisions, how questions work, launch checklist
- `design/`: the prototype, styles, reference code and screenshots
- `assets/`: game images and video

Will be hosted at `milkshakebez.github.io/dailyheist`.

## The game files

- `index.html`: the page
- `css/site.css`: small additions to the design system (which is used straight from `design/styles`)
- `js/logic.js`: the rules (tiers, payouts, answer matching, spelling help)
- `js/game.js`: the screens, the timer and today’s saved progress
- `js/menu.js`: the menu, My Heist History, Settings and the Heist Pass card
- `js/rain.js`: the falling notes (from `design/reference/rain-engine.js`)
- `data/sample-day.json`: the sample questions the game loads for now
- `tests/`: automatic checks for the rules. Run them with `node --test`.

To try it on a computer, start a small web server in this folder (`python3 -m http.server`) and open `http://localhost:8000`. Opening `index.html` directly won't work, because browsers block loading the questions file from disk.
