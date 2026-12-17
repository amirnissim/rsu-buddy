# Alternative B: "הסיפור של המניות שלכם" (the story of your shares)

**Promise:** read seven short chapters, play with one live figure in each, and leave understanding why your
GOOG shares are worth what they are after tax, then see three sensible options with your own numbers.

## How to open it

No build step. From the repository root (the page uses `/assets/...`, so serve the root, not this folder):

```
git checkout alt-b
python3 -m http.server 8000
# open http://localhost:8000/story/
```

Phone: the same URL at phone width (Chrome devtools, or your phone on the same network with `--bind 0.0.0.0`).
The rest of the site (`/calculator/`, `/guide/` …) is untouched on this branch.

## What is in it

| File | What |
|---|---|
| `index.html` | The essay: opening guess, seven chapters, decision, questions, summary, contact, assumptions |
| `story.css` | Editorial design: Frank Ruhl Libre text, IBM Plex Sans figures, paper tones, one ink per concept |
| `engine.js` | One tax and selling engine for every figure (2026 rules, the calculator's lot-selection rule, seeded futures) |
| `app.js` | The chapters' figures and text, the Lara / "my numbers" switch, the drawer |
| `ROUNDS.md` | What each improvement round found and changed |
| `screenshots/` | Desktop (1440×900) and phone (390×844) screenshots |

## Privacy

Unchanged in spirit and stricter in practice: no analytics on this page, CSP `connect-src 'none'`, and
the reader's numbers are kept only in this browser's `localStorage`, in the same `rsu-buddy-data-v1`
store the rest of the site uses (plus `rsu-buddy-story-v1` for salary, credit points and the cash need).
"Delete my data" resets both. The share link and the mailto carry no numbers.

## Simulated or assumed (also stated on the page)

- Futures in chapters 6 and 7 are simulated (2,000 seeded paths; 9.75% expected return and 34% implied
  volatility for GOOG; world fund 7% median, 16% volatility, correlation 0.6), the same assumptions as the
  current "future" tool. The page labels them "מדומה".
- All years are taxed with 2026 rules, no indexation; NI and health tax at the full possible 12.17%.
- Lara Brin is fictional.
