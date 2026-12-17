# Morning review: three alternatives for RSU Buddy

_18 Dec 2026. Read-only review of branches `alt-a` (0074740), `alt-b` (bcc3a1a) and `alt-c` (cb97202). I re-ran each one in headless Chromium at 1440×900 and iPhone 13 size, ran its main journey and checked for page errors and network calls. Screenshots are in `review/img/`, taken by me tonight unless marked "from the branch"._

## Recommendation

Build **A, "My plan"**, as the product. It is the only one that answers "what do I sell, when, from which grants, and what does it cost" for your own lots on one screen. It also has the only test suite: 10 engine checks pass, and its tax is within 39 ₪ of the live calculator. Put **B's guess-then-reveal opening and its seven chapters** in front of it as the learning layer, because that is what delivers your ambition: people leave understanding, not just holding a number. Keep **C** as an optional side door for sharing: its rule card and "challenge a colleague" link are the best referral mechanics of the three. Do that only after its assumptions match A's.

## The three alternatives

### A. Bold: "התוכנית שלי" (My plan)
- **Promise:** all your lots and a 10-year selling plan on one screen. Change any year and see net cash, tax, that year's brackets, how much stays in one stock, and a simulated range.
- **Open:** `git checkout alt-a && python3 -m http.server 8000`, then go to http://localhost:8000/plan/. It is also linked from the home page on that branch.
- **Screens:** `review/img/a-desk.jpg`, `a-desk-plan.jpg` (from the branch), `a-phone.jpg`.
- **What I verified:**
  - It opens on Lara: 713,395 ₪ net under "spread over 5 years", versus 673,799 ₪ if everything is sold in 2027.
  - Presets change the headline: all at once 673,799 ₪, no-surtax 691,575 ₪, half-and-half 356,680 ₪ for 475 shares.
  - A 480k salary until 2030 drops the net to 657,015 ₪ and shows a computed tip: "salary years tax the fruit up to 35%; after 2030 it costs much less".
  - The + button and the data dialog work.
  - `node plan/test/engine.test.js` gives 10 passed.
  - No page errors, no sideways scroll at 390px, no requests to other hosts.
- **Strongest point:** it is a real decision instrument. Every year has a bracket meter, the lots used are named, and the "worth knowing" tips are computed from your own plan.
- **Biggest weakness:** it is still a tool. You learn *why* only through "?" popovers. The presets don't plan around salary years; the tip tells you to move shares yourself. Every year is priced at today's price; only the range card moves the price.
- **To become real:**
  - One shared engine for the whole site (A's tested `engine.js` is the best candidate).
  - A preset that schedules around salary years.
  - An accountant's check of the national-insurance upper-bound assumption.
  - Testing on a real phone and in Safari.

### B. Radical: "הסיפור של המניות שלכם" (The story of your shares)
- **Promise:** seven short chapters, one live figure each. Leave understanding why your shares are worth what they are after tax, then see three sensible options in your own numbers.
- **Open:** `git checkout alt-b && python3 -m http.server 8000`, then go to http://localhost:8000/story/.
- **Screens:** `review/img/b-desk.jpg`, `b-desk-decision.jpg`, `b-phone.jpg` (chapter 3, the bracket staircase).
- **What I verified:**
  - The guess slider reveals "sell all at once: 673,799 ₪ (74%), spread over 4 years: 713,395 ₪ (78%)". That matches A's figures.
  - Chapter 7 shows three options with total tax, the deferred part and a simulated 10-year range. It then concludes that total tax is almost the same in all three (1,524 ₪ apart for Lara) and the real choice is between ranges.
  - It ends with six questions to bring to an accountant and a summary.
  - No page errors and no requests to other hosts.
- **Strongest point:** it is the only one that teaches. The text checks itself against the reader's numbers; round 3 rewrote chapter 5 for people with a salary above the 20% bracket.
- **Biggest weakness:**
  - It's long: 8 A4 pages printed, according to the branch's ROUNDS.
  - The decision is three coarse options, not a year-by-year plan.
  - It has no engine tests.
- **To become real:**
  - Your editorial pass for voice and facts.
  - An accountant's read of each chapter.
  - A short path for returning visitors.
  - Handing off from chapter 7 into A's plan.

### C. Wild card: "עשר שנים בעשר דקות" (Ten years in ten minutes)
- **Promise:** live ten years with your GOOG shares in about five minutes, one decision a year. Leave knowing whether your instinct was skill or luck, and which rule you actually follow.
- **Open:** `git checkout alt-c && python3 -m http.server 8000`, then go to http://localhost:8000/play/.
- **Screens:** `review/img/c-desk.jpg`, `c-phone.jpg` (one turn), `c-desk-end.jpg` (end screen).
- **What I verified:**
  - A scripted 10-turn game reaches the end screen at both sizes. It shows the result against four rules on the same decade, 1,000 replays, lessons and a rule card. In my run the card read "steady drip, about 40 shares a year".
  - No page errors, and only same-origin requests.
- **Strongest point:** the most memorable and shareable of the three. The replay makes skill versus luck concrete. The rule card works as a commitment device. The challenge link carries only a decade number.
- **Biggest weakness:** it is furthest from a real tax plan:
  - No cash needs, no new vesting, and a constant salary.
  - Its market assumptions differ from A and B: an 8% expected return versus 9.75%.
  - The rule card says "every January: sell about 40 shares" while the model sells in July (`play/engine.js:28`).
- **To become real:**
  - The same assumptions as A.
  - Cash needs and vesting for present employees.
  - Fixing the January/July mismatch.
  - Playtesting with a few real people to see whether a game lands with this audience.

## Side by side

| | Current site (0.5.2) | A · My plan | B · The story | C · Ten years |
|---|---|---|---|---|
| Core idea | Three tools in three steps | One living plan | Learn first, decide last | Live the decision |
| Opens on | Consent checkbox, then a 5-step tour, then a tool | Lara's plan, net figure in the first view | A question and a guess slider | Start screen, Lara or my shares |
| Inputs before a useful number | 0 (Lara), after 2 dismissals | 0 | 1 click | 0 per turn; ~10 decisions for the result |
| Main output | Sale breakdown; A4 report of 6 ways | Year-by-year plan, 1-page print | 3 options + accountant questions + summary | Rule card + yearly checklist |
| Teaches why | Help page (~1,700 words, 4th tab) | "?" popovers + computed tips | Every chapter | By experience + 3 computed lessons |
| Phone | Report is a shrunken A4; data table hides shares | Year cards, no sideways scroll | Native vertical read | Portrait-first, sticky action |
| Network | Google Analytics (GA) loads | Own origin only, no GA | Own origin only, no GA | Own origin only, no GA |
| Tests | None | 10 engine checks (pass) | None | None (scripted plays in ROUNDS) |
| Improvement rounds | – | 4 | 5 | 4 |

## Ideas worth combining
- **B's opening as the front door.** The "how much of 909,150 ₪ is really yours?" guess is the best first ten seconds of any version.
- **C's rule card as A's export.** A one-sentence selling policy and a yearly checklist is a better takeaway than a table.
- **C's "challenge a colleague" link plus a quiet "talk it through with Amir"** (mailto, nothing filled in) in all of them. These are the referral and thank-you paths your ambition asks for.
- **A's computed tips plus B's self-checking text:** copy that is always true for this reader.
- **One engine.** A's tested `engine.js` should replace the three copies of tax parameters (the current site's issue) and B's and C's engines.
- **C's "mystery real decade"** (real GOOG returns from `market.js`) as a figure in B's chapter 6.
- **Time axes:** C and B run time left to right; A's concentration chart runs right to left. Pick one convention.

## Assumptions, what doesn't work, what I couldn't verify
- **Assumptions:**
  - Lara (a leaver) is the default everywhere.
  - Tax rules are 2026's, with national insurance at its full possible rate (an upper estimate, as on the live site).
  - All futures are simulated and labelled.
  - The previews drop Google Analytics. That is stricter than the live site, but you'd lose usage stats.
- **What doesn't work or isn't there:**
  - The seven live bugs in the current site (see BRIEF.md) are not fixed. That was out of scope, and the live site was untouched.
  - A doesn't plan around salary years by itself.
  - B has no tests.
  - C's January/July mismatch, and C's assumptions differ from A and B.
- **Not verified:**
  - Real phones, Safari and Firefox. Everything was checked in headless Chromium only, as each branch also says.
  - Print layouts (I relied on the branches' own notes).
  - Real trustee export formats for Excel/CSV import.
  - Any real-user reaction. No feedback was gathered.
- **Process:**
  - Nothing was merged or deployed.
  - The research files live on `claude/project-thread-wqibhv`, not a branch called `research`.

## Decisions for you (five)
1. **Direction:** A as the core with B's learning layer in front (recommended), or one of the three on its own?
2. **Analytics:** keep GA on the new pages like the live site, or go analytics-free like the previews?
3. **The game:** keep C as a shareable side door (after aligning its assumptions), or drop it?
4. **Contact path:** how visible should "talk it through with me" be? Your email in the footer, or a short consultation page? This also affects the "not advice" wording.
5. **The live site now:** fix its seven bugs in a small separate PR while the new direction is built?
