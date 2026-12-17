# Alternative A: "התוכנית שלי" (My plan)

**Promise:** all your RSU lots and a 10-year selling plan on one screen. Change any year and immediately see the net cash, the tax, the tax brackets that year, how much is still in one stock, and a simulated range of outcomes.

## How to open
```
git checkout alt-a
python3 -m http.server 8000      # from the repo root (the page uses /assets/...)
open http://localhost:8000/plan/
```
It opens with Lara Brin's data (the site's fictional sample person). "הנתונים שלי" opens the editor: grants (or Excel/CSV import), price, USD rate, salary and until when, credit points, other savings.

## Files
| File | What |
|---|---|
| `index.html` | The page. CSP allows no network calls (`connect-src 'none'`) and no analytics. |
| `engine.js` | All the maths, no DOM: tax 2026 (the only copy used by this page), lot selection, the plan, presets, the simulation. |
| `app.js` | The UI. State in `localStorage` only: grants in the site's shared key `rsu-buddy-data-v1`, the plan in `rsu-buddy-plan-v1`. |
| `plan.css` | Desktop, tablet, phone (no sideways scrolling) and a one-page print layout. |
| `test/engine.test.js` | `node plan/test/engine.test.js`: 10 checks, incl. the brief's 133-share example. |
| `ROUNDS.md` | What each improvement round found and changed. |
| `screenshots/` | Desktop (1440×900) and phone (iPhone 13) screenshots, and the printed page. |

## What is simulated or assumed (also labelled on the page)
- **Every year of the plan uses today's price** (290$ × 3.30 for Lara). Only the "range of outcomes" card moves the price.
- **Range of outcomes:** 2,000 simulated futures. Stock: 9.75% expected yearly return (the live site's "market-required" return) and the volatility of GOOGL monthly prices 2004–2026 from `assets/market.js` (≈30%). Proceeds go to a global index fund: 7% median, 16% volatility, 0.6 correlation (the live site's values). Not a forecast.
- Brackets frozen through 2027, +2.5%/year from 2028 (same as the live site). NI + health at the full 12.17% up to one annual ceiling (same as the live site: an upper estimate).
- Sales in July of each year; only lots past 24 months are sold.
