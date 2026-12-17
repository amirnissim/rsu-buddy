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
