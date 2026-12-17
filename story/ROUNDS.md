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
