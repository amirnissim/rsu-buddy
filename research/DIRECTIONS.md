# RSU Buddy: ideas and three directions

_Companion to [BRIEF.md](BRIEF.md). Written 17 Dec 2026._

## Ten ideas

| # | Idea | Verdict |
|---|---|---|
| 1 | **Polish today's three tools:** fix the bugs, restyle, add a mobile layout | Dropped: obvious, and polish, not a leap |
| 2 | **One living plan:** merge data, today and future into one workspace, a year-by-year sell plan over your actual lots | **Picked: A (Bold)** |
| 3 | **The story of your shares:** an explorable essay that teaches 102 through live figures, then turns every figure into your numbers | **Picked: B (Radical)** |
| 4 | **Ten years in ten minutes:** a decision game, one turn per year; you sell or hold and the market answers; ends with the rule you actually played by | **Picked: C (Wild card)** |
| 5 | **Chat-style interview:** six questions, then a personal PDF plan | Dropped: obvious (a wizard), and it hides the reasoning the user needs to learn |
| 6 | **Trustee statement X-ray:** drop the trustee or portal Excel, parse it in the browser, get an instant decoded view | Folded in as a feature (A can import Excel already); export formats can't be verified without real files |
| 7 | **"What's it really worth" live widget/PWA:** one after-tax number that updates with the price | Dropped: needs a price feed (a new network endpoint, which conflicts with "privacy must not change") and teaches nothing |
| 8 | **Investment-policy-statement generator:** write your sell rule as a sentence, get a calendar and yearly checklist | Folded into C as its ending (the "rule card") |
| 9 | **Anonymous peer benchmark:** how others like you sold | Dropped: needs a server and shared data, so it breaks the privacy model |
| 10 | **Consultation funnel:** a brief to bring to an accountant or to Amir, plus booking | Folded into all three as the closing step; on its own it's a form, not a product |

## Shared ground rules for all three builds

- Hebrew, RTL, static files only (GitHub Pages compatible, no build step, no backend).
- **Privacy unchanged:** no new network endpoints, inputs stay in the browser (localStorage at most), and the same CSP style. The previews may omit Google Analytics entirely. They must never send an entered value.
- Reuse the verified 2026 tax parameters and `assets/market.js` price and FX history. Lara Brin is the default sample person; anything simulated is labelled.
- Each build ends with a soft, non-pushy path to Amir ("talk this through with me", mailto only, nothing sent automatically) and a "send to a colleague" link to the page itself, carrying no data.
- Speak in the plural throughout (no masculine singular).

---

## A. Bold: "התוכנית שלי" (My plan)

**Core idea:** the best version of today's site is one living plan, not three tools. Your actual lots and the tax brackets are laid out on one screen. You shape a year-by-year selling schedule and see the consequences instantly: net cash, tax paid, how concentrated you remain, and a range of outcomes.

**Main screen:** a single workspace in three bands.
- **Top: "what you own after tax".** Every lot (grant) appears as a bar split into fruit and capital, with its 24-month date. The headline shows gross, net if sold today, and the effective tax rate.
- **Middle: the plan timeline.** One column per year (2027–2036). Each column has a bracket meter showing how full the 20% bracket and the surtax threshold are, plus the amount sold. You can drag or nudge each year's amount, or pick a preset: "cheap brackets only", "spread over 5 years", "keep half". Lot selection follows the fruit-averaging rule automatically, and the lots used are shown.
- **Bottom: outcomes.** Total tax against the "sell all now" baseline, GOOG share of net worth over time, and a simple bad/median/good band at 5 and 10 years. Every number has a "why?" popover drawn from the help text.

**Main journey:** open the page and see Lara's plan already working. Swap in your own grants (inline table or Excel import). Choose your cash need for next year. Adjust two or three years on the timeline. Read the saving against the naive plan. Export a one-page plan (print/PDF), then "talk it through with Amir".

**Design language:** a calm instrument panel. Plex Sans Hebrew, tabular numerals, a light neutral background and one accent per concept (fruit = amber, capital = blue, tax = red-brown, cash = green). Dense but not crowded. On the phone, the timeline becomes a vertical list of year cards, and there is no horizontal scrolling.

## B. Radical: "הסיפור של המניות שלכם" (The story of your shares)

**Core idea:** solve the same problem by teaching first. It is a single long-form explorable explanation. Each chapter answers one question with one live figure. Every figure starts on Lara's numbers, and a single "now with mine" switch re-renders the whole essay with yours. The decision comes at the end, once the reader understands it.

**Main screen:** an editorial scroll of about seven chapters.
1. What one share is really worth: a share splits into fruit and capital.
2. The 24-month clock.
3. The bracket staircase, which fills as you sell more in a year.
4. The surtax cliff.
5. Why the order of lots matters: the blending insight.
6. One stock vs. the world: a fan of futures, calibrated by the market.
7. Your three sensible options, then questions to bring to an accountant or Amir.

Each figure has one or two controls, never a form, and a sticky mini-summary shows the reader's net worth after tax.

**Main journey:** land on a provocative opening ("Of your 909,150 ₪, about how much is actually yours?"). Guess on a slider, and the answer is revealed. Scroll through the chapters, playing with each figure. At chapter 5, enter your grants (or keep Lara). Every earlier figure updates. Finish with a personal three-option summary, plus copy-and-print or "write to me".

**Design language:** editorial, like a quality newspaper feature. Frank Ruhl Libre serif for headlines and body, Plex Sans for figures and numbers, a wide reading column and full-bleed figures. Muted paper tones with one strong ink colour per concept. It is phone-first, because vertical scroll is the native phone gesture.

## C. Wild card: "עשר שנים בעשר דקות" (Ten years in ten minutes)

**Core idea:** if this app had never existed, you might teach the decision by letting people *live* it. It is a turn-based game. You start with Lara's (or your) shares in January 2027, and each turn is one year. You choose how many shares to sell (taxes shown live), and the market answers. After ten turns you see where you ended. Then the same ten years are replayed 1,000 times, so you see whether you were skilful or lucky, and how your play compares with three standard rules. The game ends by writing **your rule card**: the selling policy you actually played, in one sentence, with a yearly checklist.

**Main screen:** a single "turn" card.
- The year and your price-path sparkline.
- Your shares as a pile of tokens.
- A big slider: "sell N shares this year". As you slide, the net cash, tax and bracket meter update.
- One event headline per year (simulated, labelled, for example "search share drops").
- A "sell" or "hold" button.

A results screen shows a distribution plot with your dot on it.

**Main journey:** press start with Lara's holding, or load your own. Play ten turns in two to three minutes. See your final net worth against the replay distribution and against "sell all now", "cheap brackets", and "hold everything". Read what the game taught (concentration, tax smoothing). Get your rule card, print or save it, then "send to a colleague" or "talk it through with Amir". A historical mode replays the real GOOG 2014–2024 price path as an alternative.

**Design language:** playful but serious, like a board game. A dark felt-green or night-navy board, chunky tactile controls, token piles, short motion on each turn, and big type. Portrait phone first, centred on desktop. Every simulated price and event is clearly labelled "simulated".

## Assumptions made (no user input overnight)

- "Google Israel employees, past or present": all three use Lara (a leaver) as the default and let present employees enter a salary.
- "Data privacy must not change" means no new endpoints and no entered values leaving the browser. Dropping GA from the previews counts as not weakening privacy.
- The research write-up lives on the designated working branch (`claude/project-thread-wqibhv`), not a branch named `research`, because the environment only allows pushing to that branch without the owner's say-so. Nothing is merged.
- The tax rules are those of 2026, as in the current site. No 2027 indexation is assumed beyond what the current code does.
