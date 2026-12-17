# Alternative C · improvement rounds

Each round: play the game in headless Chromium at desktop (1440×900) and phone (390×844) size, with scripted plays covering six styles (mixed, hold everything, sell everything in turn 1, sell 95 every year, a real mystery decade, and "my shares" with a 650k salary). Then critique as a first-time user, a senior designer and a senior engineer, and fix the biggest problems. The scripts live outside the repo; the screenshots of the final round are in `play/screenshots/`.

## Round 0: first playable version

Ten turns, a live tax receipt and bracket meter for every slider position, a "the market answers" card between turns, and an end screen with the same decade under four rules, 1,000 replays, three lessons and a rule card. Tax comes from `guide/js/tax.js` (no new copy of the parameters). Checked against the site: Lara selling everything in 2027 pays 235,351 ₪ (25.9%) on 909,150 ₪, which matches the brief's "909,150 ₪".

## Round 1

**First-time user**
- On the phone the decision (slider and button) was below the fold: the first screen was all price and tokens. *Fixed:* below 980px the order is now price, decision, then holdings; the market card is compact on phone; the main button is sticky at the bottom of the decision card.
- Nothing on turn 1 said where the money goes or how the game is scored. *Fixed:* the opening line now says sales go, after tax, into a diversified fund and that the end counts what is left in hand.

**Senior designer**
- Signed percentages flipped in RTL ("3%−"). *Fixed:* every signed number is wrapped in a left-to-right isolate, and the big return number is forced LTR.
- The bracket meter spent most of its width on the 35% and 47% bands, so the fill that matters was a sliver. *Fixed:* the scale now ends a little past the 20% bracket or past the current income, whichever is larger.

**Senior engineer**
- Rule card misclassified players: 95 shares every year was called "selling when it hurts" (the fraction sold rises mechanically as the pile shrinks, which correlates with returns by chance), and 5 sales with gaps was called "a steady drip ... every year". *Fixed:* constant-count selling is checked before price-reaction, and a drip needs 6+ sale years with low variation.
- Ties: "hold everything" played exactly was reported as "you beat all four rules". *Fixed:* the text now says you played exactly like that rule.
- Rule-card copy contradicted itself for "sell everything" (sell all now + keep fruit under 228,000 ₪). *Fixed:* that card now suggests splitting the sale across two tax years, with the computed saving (about 25,000 ₪ for Lara). Also: Hebrew agreement ("הרכיב הפירותי ... לא עובר"), "in one year" instead of "in 1 years", a no-sales stats line, and a lesson-2 variant when no GOOG is left.
- Guards: double-advance on Enter, committing twice while the answer card is open, and starting with a holding of zero shares. Focus moves to the result heading at the end.

## Round 2

**First-time user**
- No running score during play: you could not tell if you were doing well until the end. *Added:* under "everything, after tax" a line with the starting value and the change so far (for example "at the start: 673,799 ₪ · +43%").
- The rule names on the end screen ("up to the bracket top, every year") were opaque. *Added:* a "what each rule does" disclosure under the bar chart.
- A reload in the middle of a game threw it away. *Fixed:* the game in progress is kept in `sessionStorage` (this tab only, gone when the tab closes; nothing leaves the browser) and resumes on reload. A "new game" link in the header clears it.

**Senior designer**
- The price sparkline ran right to left (following the page direction), unlike any price chart people know, including Hebrew finance sites. *Fixed:* time now runs left to right in the sparkline. The end-screen bars keep the RTL convention (names on the right, bars growing from the right).
- The answer card's button repeated the year already in its title ("2028 ... next turn: 2028"). *Changed* to "the 2028 decision".

**Senior engineer**
- Slider had no spoken value beyond a bare number. *Added* `aria-valuetext` ("300 shares out of 950").
- Checked: end-screen computation (1,000 replays × 5 strategies) takes about 235 ms in headless Chromium on this machine; print view shows only the rule card; resume after reload restores year, holdings and fund, verified by script.
- Not a bug (checked): the receipt's fruit/capital bar appeared full at 0 shares in one screenshot; that was its 0.2 s width transition caught mid-way.

## Round 3

**First-time user**
- On a 390px phone the header links wrapped into two lines each and pushed the year down. *Fixed:* on phones the header shows "RSU Buddy", "new game" and "how it works" on one line; the tax-rules link stays in the footer of the "how it works" dialog and on desktop.
- The running score showed "−0%" for a change that rounds to zero. *Fixed:* zero has no sign.

**Senior designer**
- Nothing structural. The intro's start button sits just below the fold on a 390×844 phone; left as is because the holding summary above it is what makes the start meaningful.

**Senior engineer**
- With a 300,000 ₪ salary the "up to the bracket top" chip offered 6 shares (only 1,200 ₪ of room left in the 31% bracket), and the same rule drove the "brackets" comparison. *Fixed:* one shared function, `bracketTarget`, picks the 20% bracket top, or the salary's own bracket if at least 10% of it is still free, otherwise the next one. The chip and the end-screen rule both use it, and the definition text says so.
- Verified by script: the page makes requests only to its own origin (no analytics, no fonts or scripts from elsewhere), and the CSP has `connect-src 'none'`. "My shares" mode with a recent grant shows the under-24-months warning and taxes those shares in full as salary.

## Round 4 (check)

Re-ran all six scripted plays at both sizes after round 3: no page errors, texts read correctly for each play style, and the screenshots in `play/screenshots/` are from this run. Nothing important found, so the rounds stop here. Known limits are listed in `play/README.md`.
