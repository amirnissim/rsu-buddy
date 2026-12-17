# Alternative B: improvement rounds

Each round: use the page in Chromium (Playwright) at 1440×900 and 390×844 (phone), read it as a
first-time user, a senior designer and a senior engineer, fix the biggest weaknesses, log here.
Screenshots of the latest state are in `story/screenshots/`.

## Round 0: first working build

All seven chapters, the opening guess, the "my numbers" drawer and the decision chapter work end to end
on Lara's numbers and on a typed-in employee holding. The engine reproduces the current calculator's
answer for Lara (100,000 ₪ net in July 2027 → 127,440 ₪ gross, 27,440 ₪ tax, 83 + 50 shares).

## Round 1

**What I saw**

| As | Finding | Severity |
|---|---|---|
| First-time user | Percentages inside Hebrew sentences rendered backwards in some places ("%10", "%3") | High: looks broken, in the very sentences that teach the rates |
| First-time user | Chapter 7 showed 27,440 ₪ tax for "keep in the stock" vs 195,755 ₪ for "sell it all": reads as if holding saves 168K of tax. It only postpones it | High: misleading at the decision point |
| First-time user | Chapter 2's one-line takeaway said waiting "saves a lot", while its own figure showed 8% saved (with salary) and a small *loss* for Lara | High: text contradicted the number |
| Designer | Every right-to-left SVG label with an "end" anchor overflowed the chart (opening guess labels cut off, "today's value" in ch. 6, the caption in ch. 5) | Medium |
| Designer | Opening bars and the ch. 3 staircase ran left to right while the ch. 4 bar ran right to left | Medium |
| Designer | Ch. 3: the "covered by credit points" hatch painted over the amber fruit, hiding the thing the reader moves | Medium |
| Engineer | `.btn` `display:inline-flex` beat the `hidden` attribute: the "check" button stayed after the reveal, and "delete my data" showed with no data | Medium |
| Engineer | Ch. 6 rests on a 34% implied volatility with no cross-check | Low |

**What changed**

- Numbers with a percent sign are isolated (`<span dir=ltr>`) everywhere, including text written later by JS (MutationObserver).
- Ch. 7 now shows the tax paid during the plan *and* the tax still waiting on the shares that remain, so the three options compare like with like. The note says that holding defers tax rather than saving it.
- Ch. 2 takeaway rewritten to match the figure: waiting saves when the bracket is above 25%, and more the more the share has risen.
- SVG text helper takes visual anchors for RTL text; the opening bars and the bracket staircase now grow right to left, like the text and like ch. 4. Time axes stay left to right.
- Credit-point hatch is now transparent lines over the fruit.
- Global `[hidden] { display: none !important }`.
- Ch. 6 states the realized volatility of monthly closes since 2004 (computed live from `assets/market.js`: about 30%) next to the 34% implied figure.

Checked after the round: no console errors on desktop or phone; no horizontal scroll at 390 px;
the drawer flow (paste five grants with a 480K salary, save, reload) keeps the reader's numbers in
`localStorage` only (`rsu-buddy-data-v1`, `rsu-buddy-story-v1`).

## Round 2

**What I saw**

| As | Finding | Severity |
|---|---|---|
| First-time user | Ch. 7 made the reader add two tax rows to compare options. The single most useful lesson of the page (total tax is about the same in all three; the difference is risk) was left for the reader to discover | High |
| First-time user | The 10-year ranges were squeezed into one line ("middle: … · bad 1 in 10: … · good 1 in 10: …") that broke badly in RTL on a phone | Medium |
| First-time user | A long phone scroll with no sense of where I am, besides a thin bar | Medium |
| Designer | Ch. 5's "the red number is income tax" caption floated over the plot in tiny type | Low |
| Engineer | Charts had `role=img` with no label; ch. 1's bars were mouse/touch only | Medium |
| Engineer | A link to `#ch3` landed in the wrong place: charts render after load and push content down; on a phone the taller masthead also covered the heading | Low |
| Engineer | Print: checked, 8 A4 pages, controls and drawer hidden, summary included. No change needed | – |

**What changed**

- Ch. 7 cards show one "total tax at today's price" row, with "of which deferred until you sell" underneath, then the 10-year range as three labelled rows (bad 1 in 10, middle, good 1 in 10).
- A sentence under the cards, computed: when total tax differs by less than 5% it says so and puts the two ranges side by side ("the choice is between these ranges, not between taxes"); otherwise it names the tax gap.
- Masthead shows "פרק 3/7" while reading.
- Ch. 5 legend carries the red-number key; the in-chart caption is gone.
- Every chart SVG has an `aria-label`; ch. 1 bars are focusable buttons (Enter/Space).
- Hash links re-scroll after the charts draw; larger scroll padding on phones.

Checked after the round: no console errors at either size; drawer flow passes again.

## Round 3 (focus: the switch to "my numbers")

The essay's promise is that every figure becomes the reader's own. This round read the whole page as a
current employee: five grants from 2018 to 2025-09, a 480,000 ₪ salary, entered through the drawer.

**What I saw**

| As | Finding | Severity |
|---|---|---|
| First-time user | Ch. 5 told the employee that the blend rule "keeps the fruit equal every year", right under a chart where it plainly didn't (11K, 11K, 20K, 28K, 14K of tax). With a salary above the 20% bracket, the calculator's rule (which this page reuses) caps the fruit and sells the low-fruit grants first. The text was written for Lara only | High: the text contradicted the reader's own chart |
| First-time user | Ch. 7 said "in 1% of futures the money doesn't cover spending" for all three options, with only one 100,000 ₪ need in 2027. Cause: a 3-step approximation of "gross for this net" left a few shekels short, which was counted as a shortfall | High: a false warning at the decision point |
| Designer | Ch. 6's "today's value" label collided with the median line's end label on the phone | Low |
| Designer | Ch. 3 with a high salary: the 14% label crowded the 100K tick on a narrow band | Low |
| Engineer | With 40 quarterly grants the three 2,000-path simulations take about 1.8 s (measured in Node) in one block, freezing typing in the "need" fields | Medium |

**What changed**

- Ch. 5's closing paragraph now checks the reader's own result: if the salary is above the 20% bracket it explains what the rule does instead (low-fruit grants first, the rest deferred to years that may have no salary); it only claims "equal every year" when the bars are within 15% of each other.
- Shortfall counted only when the year is short by more than 1% of the spending (or 50 ₪), and the net target gets a 0.2% margin. Re-run: 0% shortfall in all three options for that employee.
- Ch. 6 label moved to the left edge as "today's net value"; ch. 3 skips rate labels on bands narrower than 26 px.
- The three option simulations run as three separate tasks, so the page stays responsive between them.

Checked after the round: no console errors in Lara or "my numbers" mode, at both sizes.

## Round 4 (focus: unusual holdings)

Four holdings typed in through the same storage the drawer uses, read on a phone: a single grant from
March 2026 (nothing in the capital track until 2028), shares worth less than at grant with a 200K salary,
a large old holding (5,500 shares) with a 1.2M salary, and one grant entered with the trustee's fruit value only.
Each page was scanned for errors and for NaN / Infinity / undefined in text and SVG.

**What I saw**

| As | Finding | Severity |
|---|---|---|
| Engineer | The 10-year range bars in ch. 7 drew `NaN` when every future ends at 0 (holdings smaller than the 2027 need) | Medium: blank bars exactly when the reader most needs the message |
| First-time user | Ch. 4's slider was stuck at 0 ₪ for someone whose grants are all younger than 24 months in July 2027, with the text "a sale of 0 ₪" | Medium |
| – | No script errors, no NaN in any text, in all four cases | – |

**What changed**

- Range scale has a floor, so those cards show the bars at zero and "money does not cover spending: 100%".
- Ch. 4's slider now runs to the whole holding. Past the shares already in the capital track, the young ones join the sale (taxed as salary) and the readout says so.

## Round 5 (stop check)

Re-read all seven chapters at 1440 and 390 on Lara and on the employee holding, plus the four unusual holdings.
No console errors, no horizontal scroll, no text that contradicts its figure that I could find. Remaining
weaknesses are about scope, not polish, and are listed in the report (no live price, no spouse or
losses, NI shown at its maximum, simulated futures). Nothing important found, so the rounds stop here.
