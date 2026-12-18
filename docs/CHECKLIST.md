# Checklist

## Before launch
- [ ] **Replace the door video with a watermark-free download from Kling.** The current `assets/rig/door-vault.mp4` / `.webm` still has the Kling watermark. Don't crop or remove watermarks in code.
- [x] Private question bank (`privatequestionbank`), nightly builder, evening publisher and the `BANK_TOKEN` secret (17-18/12/2026).
- [ ] **Renew `BANK_TOKEN` before it expires** (fine-grained keys last up to a year: around December 2027). Make a new read-only key for privatequestionbank and update the secret. The publisher emails you with "refused the key" if it lapses.
- [ ] Real questions from the nightly job (see `docs/QUESTIONS.md`), with complete answer lists.
- [ ] Test the rain on an older phone (Kingpin draws about 85 notes at once). Lower the counts if it stutters.
- [x] GoatCounter set up (dashboard: milkshakebez.goatcounter.com): visits plus the events listed in `docs/DECISIONS.md` (Data and hosting).
- [ ] Check Reduced motion and colour-blind colours on every screen.

## Supabase and the Heist Pass
- [x] Supabase project (free, London) with the `results` table and `day_stats`, for the Criminal Average (18/12/2026).
- [ ] Build The Line-Up at the bottom of the report once its design is ready.
- [ ] **Remind the owner about the Kling watermark** if it hasn't been replaced yet.
- [ ] **Supabase target:** about **100 regular daily players**. It brings back Standing ("Top X%") and Friendly Mob (daily and monthly).
- [ ] **Move hosting** off GitHub Pages before the Heist Pass takes payments (Netlify or Cloudflare Pages), and consider making the game repo private again then.
- [ ] **Heist Pass target:** not fixed yet. Agreed: only after the core game is proven, judged by taps on the "Coming soon" card. Suggested: once Supabase is live and at least 1 in 4 regular players has tapped it.
