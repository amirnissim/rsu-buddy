# Alternative C: "עשר שנים בעשר דקות" (Ten years in ten minutes)

**Promise:** live ten years with your GOOG shares in five minutes, one decision per year, and leave knowing whether your instinct was skill or luck and what rule you actually follow.

## How to open

```
git checkout alt-c
python3 -m http.server 8000      # from the repo root
open http://localhost:8000/play/
```

Static files only, like the rest of the site. The existing pages are untouched; the game lives in `play/`.

## What it does

1. **Start:** play with Lara Brin (the site's fictional sample person) or with the grants saved on the site's "נתונים" page in this browser. Present employees can enter a salary. Choose a simulated decade or a "mystery" real GOOG decade.
2. **Ten turns, 2027–2036:** a slider for how many shares to sell this year, with a live receipt (gross, fruit component, capital gain, tax, net) and a bracket meter. Net proceeds go into a diversified fund.
3. **The market answers** after every turn: the year's return, a labelled fictional headline (simulated mode) or "real return" (mystery mode).
4. **End:** what is left in hand after tax, the same decade under four simple rules, your year-by-year choices replayed in 1,000 simulated decades, three lessons computed from your play, and a printable **rule card** with a yearly checklist. Then: another decade, a "challenge a colleague" link (it carries only the decade number), or "talk it through with Amir" (a plain mailto with a subject line, nothing filled in).

## Files

| File | What |
|---|---|
| `play/index.html` | The three screens and two dialogs |
| `play/engine.js` | Lot picking, tax per sale, market paths, full-game simulation, rules, 1,000 replays. Tax comes from `guide/js/tax.js` (no new copy of the parameters) |
| `play/play.js` | Screens, rule-card logic, resume after reload |
| `play/play.css` | Night-navy board design, phone-first |
| `play/ROUNDS.md` | What each improvement round found and changed |
| `play/screenshots/` | Desktop (1440×900) and phone (390×844) screenshots |

## Privacy

No request leaves the page's own origin (checked by script). CSP: `default-src 'self'; script-src 'self'; connect-src 'none'`. No Google Analytics on this page. Your grants are read from `localStorage` (the site's existing key) and never written by the game; the game in progress is kept in `sessionStorage` for this tab only.

## Assumptions (all labelled in the "how it works" dialog)

- Simulated GOOG: 8% expected yearly return, 30% volatility. Fund: 7%, 15%, correlation 0.6. Constant USD/ILS. These are our assumptions, not a forecast.
- Mystery decade: real yearly GOOG returns in shekels (adjusted price × FX from `assets/market.js`), January to January, starting 2005–2016. The fund grows a fixed 6% a year there, because there is no index data in the repo.
- Every sale happens in July, proportionally from all grants past 24 months (the site's fruit-averaging idea), then from younger grants if needed.
- Tax: 2026 rules from `guide/js/tax.js`, brackets frozen through 2027 and indexed 2.5% a year after, national insurance at the full possible rate (as in the rest of the site).
- End of decade: remaining shares are sold in one go in 2037 and the fund pays 25% on its gain, so every strategy is compared by cash in hand.
- "Replays" apply the fraction of remaining shares you sold each year, not your reactions; a player who would have reacted differently in another decade is not modelled.

## What it does not do (yet)

- No new vesting for present employees, no cash needs during the decade, no fees, no FX moves in the simulated decade, no dividends on the fund beyond its return.
- The salary is assumed constant for all ten years and for the final sale.
- The fictional headlines are written by us and are not news.
- Rule-card archetypes are simple heuristics (seven types) and can misread unusual play.
- Not tested on a real phone or in Safari or Firefox; only in headless Chromium at phone and desktop sizes.
