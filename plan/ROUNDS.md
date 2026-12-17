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

## Round 2
Journey this round: a present employee on the phone. Opened "הנתונים שלי", set a 700,000 ₪ salary until 2036, 1.5 M ₪ other savings, added a 2026 grant of 120 shares, back to the plan; then the same page on desktop.

**First-time user**
- After entering my own salary and a new grant, the banner still said "these are Lara's sample data … left Google in March 2026". **Fixed:** edited grants are marked as the user's; if only the salary/savings changed, the banner says the grants are Lara's and the rest is mine.
- With a salary, the hero claimed the plan costs **45,623 ₪ more** tax than "everything in 2027". That was wrong: the 2027 baseline silently dropped the 120 shares that aren't 24 months old yet, so it compared different share counts. **Fixed:** the baseline (and the "all" preset) now sells as early as each lot allows, and is labelled "הכל בהקדם האפשרי" when it can't all happen in 2027. The same case now shows a 6,948 ₪ saving.
- Nothing explained *why* the numbers look the way they do for my situation. **Added** a "worth knowing" strip above the years, computed from the plan: salary years taxed at 47% vs. selling after the salary stops, years over the surtax line, more than half still in one stock after 5 years.
- The "net needed per year" box sat far from the "רק מה שצריך" chip. **Moved** next to it with a label that names the preset.

**Senior designer**
- At 1440×900 the first screen showed only band 1; the plan, which is the point of this alternative, started below the fold. **Fixed:** one-line lot rows, a 2-column KPI block, tighter intro. The plan header and presets are now in the first view.
- Range labels rendered as "₪ 615 אלף רע" (RTL text inside the LTR axis), and edge labels were cut off. **Fixed:** labels isolated as RTL and kept inside the card.
- The concentration chart's text was ~7px on a phone (SVG scaled down). **Fixed:** it is drawn at the card's real width.
- Range card copy now leads with the bad case, which is what holding one stock changes most.
- Phone grant editor: the delete button took a whole row per grant. **Moved** to the card corner.

**Senior engineer**
- On the phone the year detail is moved inside the year list, which shifted `children[i]` and threw "Cannot set properties of null" on every render after an edit. **Fixed:** years are looked up by class, and the list is a `div role=list` (a `div` inside an `ol` was invalid HTML anyway).
- The sample banner's button handler threw when the banner had no button. **Fixed.**

## Round 3
Journey this round: edge cases on desktop (no shares, a single grant that is under 24 months, a grant priced above today's price, a 10,800-share holding) and the phone journey again (fold/unfold lots, keyboard on a year slider, open/close a year, type a net need, "why?" on a phone).

**First-time user**
- Phone: the plan started about 1.5 screens down, below eleven lot rows. **Fixed:** on a phone the lots list starts folded into one line ("11 הענקות · 950 מניות"), and opens on tap. On a wide screen it is always open.
- "Income tax on the fruit: 0 ₪" with no reason looked like a bug. **Added** "נקודות הזיכוי מכסות אותו" when that is why.

**Senior designer**
- On a phone, tapping a "?" could open and instantly close the popover (the tap scrolls the page a little, and scrolling closes it). **Fixed:** scrolling only closes it after 400ms.

**Senior engineer**
- The "spread over 5 years" and "sell half" presets silently dropped shares from lots that weren't 24 months old yet (one 2026 grant of 40 shares: the plan sold 32 and forgot 8). **Fixed:** a year that can't sell its share carries it to the next year. Covered by the edge-case run: no NaN/Infinity on the page, no console errors, in all four cases and all five presets.
- Checked: no horizontal scrolling at 390px (scrollWidth 390), print is one A4 page, no network requests (CSP `connect-src 'none'`, no analytics).

## Round 4
Journey this round: keyboard-only on desktop (Tab order: skip link → header → sample banner → KPI "why?" → lots → presets → need → year controls), a custom plan printed, network log, final screenshots at both sizes.

- **Designer:** the bracket meters filled each band from its left edge, but in RTL the 10% band is on the right, so a half-full 10% band looked like a gap between brackets. **Fixed:** bands fill from the right, in the year cards and in the year detail.
- **First-time user:** the "לשנות ↓" link and the section jumps landed under the sticky header. **Fixed** with a scroll margin.
- **Engineer:** the page requests only same-origin files (HTML, CSS, 4 scripts, fonts); no other network traffic. Print of a custom plan: one A4 page. No console errors.
- Nothing else important found. Stopping here; the remaining weaknesses are listed in the report, not polish items.
