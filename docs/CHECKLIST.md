# Checklist

## Before launch
- [ ] **Replace the door video with a watermark-free download from Kling.** The current `assets/rig/door-vault.mp4` / `.webm` still has the Kling watermark. Don't crop or remove watermarks in code.
- [ ] Create the private question-bank repo and the evening publishing Action, with a read-only token stored as an Actions secret (see `docs/QUESTIONS.md`).
- [ ] Real questions from the nightly job (see `docs/QUESTIONS.md`), with complete answer lists.
- [ ] Test the rain on an older phone (Kingpin draws about 85 notes at once). Lower the counts if it stutters.
- [x] GoatCounter set up (dashboard: milkshakebez.goatcounter.com): visits, plus events heist-start, heist-complete, share-copy and heist-pass-tap (once per device).
- [ ] Check Reduced motion and colour-blind colours on every screen.

## Before Supabase or the Heist Pass
- [ ] **Remind the owner about the Kling watermark** if it hasn't been replaced yet.
- [ ] **Supabase target:** about **100 regular daily players**. It brings back Standing ("Top X%") and Friendly Mob (daily and monthly).
- [ ] **Move hosting** off GitHub Pages before the Heist Pass takes payments (Netlify or Cloudflare Pages), and consider making the game repo private again then.
- [ ] **Heist Pass target:** not fixed yet. Agreed: only after the core game is proven, judged by taps on the "Coming soon" card. Suggested: once Supabase is live and at least 1 in 4 regular players has tapped it.
