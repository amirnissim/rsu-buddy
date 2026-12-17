# Alternative A, "התוכנית שלי": improvement rounds

Each round: use the page in Chromium (Playwright) at 1440×900 and iPhone 13 size (390×844), click through the main journey
(presets, drag a year, +/−, keyboard on a year, "why?" popovers, the data dialog with a salary, print), then critique as a
first-time user, a senior designer and a senior engineer. Fix the biggest weaknesses, re-run `node plan/test/engine.test.js`.

## Build (before round 1)
- One page at `/plan/`: band 1 "what you own after tax" (KPIs + every lot split into fruit/capital, with a 10-cell strip showing the years it is sold in), band 2 the 10-year plan (presets, one column per year with draggable bar, +/−, bracket meter, shares left and concentration; year detail below), band 3 outcomes (tax vs. same shares sold in 2027, concentration over time, simulated bad/median/good range at 5 and 10 years), closing band (print, mailto, share link), one-page print layout, data dialog (grants table, Excel/CSV import, salary, credit points, savings).
- `plan/engine.js` holds the only copy of the tax parameters. Checked against the brief: Lara selling 133 shares in 2027 → 2019 (83) + 2021 (50), tax 27,401 ₪ vs. 27,440 ₪ in the live calculator (it solves for exactly 100,000 net with fractional shares).

## Round 1
**First-time user**
- Dragging a year or pressing + did nothing: the default plan already sells all 950 shares, so every increase was clamped to zero. The core interaction looked broken. **Fixed:** raising a year now moves shares from the latest later years first (sell sooner), then from the nearest earlier years; lowering a year leaves shares unsold.
- The hero said "950 מניות ב-2031–2027" (bidi flipped the year range). **Fixed** with an LTR-isolated range.
- Nothing told me which plan the headline number belongs to. **Added** "תוכנית: פריסה ל-5 שנים · לשנות ↓" in the hero card, linking to the timeline.
- Phone: the lots list was ~830px tall before the plan started. **Fixed:** one line per lot on phone (fruit % is visible in the bar).
- Phone: every year slider looked "full" because its max was "what's left". **Fixed:** max is the whole holding.

**Senior designer**
- The share count in each desktop stepper was clipped ("ʟ90"). **Fixed** column widths.
- Bracket-meter scale labels in the year detail overlapped ("21K84K"); "560K" hung outside the card. **Fixed:** labels sit on band boundaries and skip any that would touch.
- Empty years said "אין מכירה" twice. **Fixed.**
- The drag hint showed on phone (CSS specificity). **Fixed.**
- Copy: "רכיב פירותי … מגיעים" (agreement), lots joined with repeated "ו-". **Fixed** wording and list joining.

**Senior engineer**
- A comment swallowed a closing `});` during the edit (caught by the browser check, `node --check` added to my loop).
- Range sliders only re-ran the simulation on pointer-up; keyboard changes never did. **Fixed:** listen to `change`.
- The phone "close detail" button was undone by the next render. **Fixed** with an explicit open/closed state.
- Drag was capped at a third of the holding. **Fixed:** holding the pointer at the top grows the scale.
