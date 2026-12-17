# RSU Buddy: one-page brief

_Written 17 Dec 2026 from version 0.5.2 (commit f50bf04). I read the code, ran the site locally at 1440×900 and iPhone 13 size, and looked at alternatives._

## The real problem

A Google Israel employee, past or present, typically holds hundreds to thousands of GOOG shares under Section 102. That is often their largest asset, and it is concentrated in one stock. The trustee portal shows the gross value, but people need the net. Every sale splits into two parts. The **fruit component** (grant-date value) is taxed like salary, at the marginal rate plus national insurance. The rest is capital gain at 25%. On top of that there is a 24-month clock per grant, and a 3% + 2% surtax above 721,560 ₪. So the user is really asking three things: *what is this worth to me, how do I sell without overpaying tax, and how much should I keep in one stock?* Under those sits a fourth: *am I about to do something stupid?* The job is **confidence**. A number alone doesn't give it. The user needs to understand why the number is what it is.

## What exists elsewhere

- **rsu-calculator.com** (Israeli, Hebrew and English): fast per-grant net-after-tax, a saved portfolio, price alerts and paid tiers. It computes; it doesn't plan which lots to sell or how to spread sales over years.
- **Bizportal e-book "האופציות שלי שוות כסף"**: education first, with four calculators placed next to the text (sale tax, early vs. after-24-months, surtax, concentration). It is behind a sign-up. It is the closest model to "learn then decide".
- **Bizportal "Golden handcuffs"**: a five-page guided flow with prefilled defaults, showing results instantly. Good onboarding pattern.
- **Global equity-comp planners** (Schwab EquityNav, Titan, BrightPlan, Equity Copilot): advisor-led or US-tax only. None handles Section 102.
- **The gap RSU Buddy uniquely fills:** lot selection that spreads the fruit component evenly, multi-year bracket and surtax planning, and concentration ranges with no point forecast. All of it runs privately in the browser. Nobody else does this for 102.

## What to keep

1. **The privacy architecture.** Everything is computed client-side and stored in localStorage only. The CSP allows only Google Analytics hosts, and analytics send action names, never values. This is a real trust asset. Every alternative must keep it.
2. **The tax engine and parameters.** The 2026 brackets (84,120 / 120,720 / 228,000 / 301,200 / 560,280) and the 721,560 surtax threshold match Kol Zchut. The national insurance ceiling of 51,910 ₪ a month matches too. NI is modelled as the full possible 12.17% up to one annual ceiling.
3. **The lot-selection insight.** Blend grants so each sale's fruit share equals the holding average (`calculator/`). It is the site's most original idea.
4. **Lara Brin.** A fictional sample person means a visitor sees real results without typing anything private.
5. **Ranges, not forecasts.** The six-ways comparison shows bad, median and good outcomes and calibrates "by the market". It is honest, and that honesty is what earns referrals.
6. **The shared data model** (`assets/data.js`) and the monthly price and FX history (`assets/market.js`, 2004-08 to 2026-11).

## What holds it back

1. **Tools first, understanding second.** The site opens with "Step 1: data". The explanation of how 102 works sits in a ~1,700-word help page, the fourth tab. Visitors can get a number without learning why. That works against the stated ambition.
2. **Built for experts.** "The future" shows 66 input fields, including implied volatility, USD rate, a five-row scenario table with P/E and a random seed. The sell-rule simulator shows 23. The main output is an A4 print report.
3. **The phone is second-class.** The guide report renders as a shrunken A4 page, and both future tools show "works best on a computer". On the data page, the shares column (the key input) sits off-screen in a horizontal scroller with no hint.
4. **Three engines, not one product.** Tax parameters are duplicated in three files (the README admits it). There are separate data shapes (`toCalc`/`toGuide`), and the sell-rule backtest ignores the user's holding.
5. **Three interruptions before any value:** an alpha banner, a modal checkbox and a five-step tour on each tool.
6. **No path to the ambition.** There is no "talk to me" or "send this to a friend" moment, just a mailto in the footer. The voice also switches between plural ("מזינים") and masculine singular ("כמה כסף **אתה** צריך", "אחרי ש**מכרת**").

## Live bugs (reproduced locally on 0.5.2)

1. **Lara's page shows stale results.** `lara/index.html:55` hardcodes "132 shares, tax 26,664 ₪ (21.1%)". The calculator with the same inputs gives **133 shares (83 + 50), tax 27,440 ₪ (21.5%)**. The page was probably not updated after the v0.5 NI change.
2. **The help "?" button is invisible** (white on white, `rgb(255,255,255)` on both) on `/calculator/` and `/simulator/` at both sizes. It renders correctly on `/guide/`.
3. **Hedge cost shows "כ-0.0 מיליון ₪".** `guide/js/report.js:79,205` uses `toFixed(1)` in millions, so a ~45k ₪ yearly put cost rounds to 0.0. It appears in the option 2 card and on page 2.
4. **Option 4's text contradicts its own number.** It reads "הריכוז יורד לאט: אחרי 5 שנים עדיין כ-0%" (`report.js:47`). That is fixed copy around a computed value: with Lara, the yearly 150k net sells everything within about 5 years.
5. **Share count rounds to hundreds.** `report.js:109,213` turns 950 shares into "כ-1,000 מניות", and any holding under 50 shares would read "כ-0 מניות".
6. **The sell-rule backtest isn't the user's data.** The banner says "Lara's data · 950 shares". The backtest runs on a synthetic 5,250-share, 900k ₪ holding with 40 quarterly grants from 2007.
7. **Phone data table:** shares, fruit and delete are reachable only by an unhinted sideways scroll (scrollWidth 694 vs 296 visible). On the simulator, the "מבחן עבר" segmented control overflows its container.

_Not verified: GitHub Pages' 404 page (the local server doesn't serve it), real trustee export formats, and any behaviour on the live site (not touched)._
