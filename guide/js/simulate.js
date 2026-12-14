/* ==========================================================================
   simulate.js — הסימולציה: מגרילים אלפי עתידים ומריצים עליהם כל אפשרות
   --------------------------------------------------------------------------
   שלבים:
     1. לכל תרחיש מחשבים מחיר יעד ל-2036 (הכנסות × רווחיות ÷ מניות × מכפיל).
     2. לכל עתיד מגרילים תרחיש לפי ההסתברות שלו, ואז 10 שנים של תנודות:
        המניה נעה סביב המסלול לתרחיש, והקרן העולמית נעה בנפרד (עם מתאם).
     3. על כל עתיד מריצים כל אחת משש האפשרויות: מה מוכרים בכל שנה,
        כמה מס משלמים, ומה שווה הכל נטו אחרי 5 ואחרי 10 שנים.
   כל העתידים זהים לכל האפשרויות, כך שההבדלים נובעים רק מהאפשרות עצמה.
   ========================================================================== */

const HORIZON = 10;          // שנים בסימולציה
const CHECKPOINTS = [5, 10]; // אחרי כמה שנים מודדים
const ANNUAL_SALE_MONTH = '07'; // מכירות שנתיות מתבצעות באמצע השנה

/* ---------- מחולל מספרים אקראיים עם זרע (כדי שהתוצאות יחזרו על עצמן) ---------- */

/** mulberry32: מחזיר פונקציה שכל קריאה אליה נותנת מספר בין 0 ל-1. */
function mulberry32(seed) {
  let a = seed | 0;
  return function () {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** מספר מהתפלגות נורמלית סטנדרטית (שיטת Box-Muller). */
function gauss(rand) {
  let u = 0;
  while (u === 0) u = rand();
  const v = rand();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

/* ---------- תרחישים ---------- */

/** מחיר המניה ב-2036 לפי תרחיש, והמכפלה ביחס למחיר של היום. */
function scenarioOutcome(s, base, priceUSD) {
  const revenue2036 = base.revenue * Math.pow(1 + s.rev, HORIZON);
  const shares2036 = base.shares * Math.pow(1 + s.sh, HORIZON);
  const eps2036 = revenue2036 * s.margin / shares2036;
  const price2036 = eps2036 * s.pe;
  const mult = price2036 / priceUSD;
  return { price2036, mult, cagr: Math.pow(Math.max(mult, 1e-9), 1 / HORIZON) - 1 };
}

/**
 * התשואה השנתית הצפויה (ממוצע, לא חציון) לפי סט הסתברויות.
 * התנודה האקראית מוסיפה לממוצע פקטור של exp(½σ²T).
 */
function expectedReturn(scenarios, probs, base, priceUSD, resVol) {
  const total = probs.reduce((a, b) => a + b, 0);
  if (total <= 0) return NaN;
  const meanMult = scenarios.reduce((acc, s, i) =>
    acc + probs[i] / total * scenarioOutcome(s, base, priceUSD).mult, 0);
  const growth = meanMult * Math.exp(0.5 * resVol * resVol * HORIZON);
  return Math.pow(growth, 1 / HORIZON) - 1;
}

/**
 * כיול "השוק צודק": מטה את ההסתברויות הנוכחיות עד שהתשואה הצפויה = היעד.
 * כל הסתברות מוכפלת ב- mult^θ (θ חיובי מעדיף תרחישים טובים, שלילי – רעים),
 * ומחפשים את θ בחיפוש בינארי. מחזיר אחוזים שלמים שסכומם 100.
 */
function calibrateProbs(scenarios, startProbs, base, priceUSD, resVol, target) {
  const mults = scenarios.map(s => scenarioOutcome(s, base, priceUSD).mult);
  const tilt = theta => startProbs.map((p, i) => Math.max(p, 0.5) * Math.pow(mults[i], theta));
  let lo = -6, hi = 6;
  for (let k = 0; k < 60; k++) {
    const mid = (lo + hi) / 2;
    if (expectedReturn(scenarios, tilt(mid), base, priceUSD, resVol) < target) lo = mid; else hi = mid;
  }
  const raw = tilt((lo + hi) / 2);
  const sum = raw.reduce((a, b) => a + b, 0);
  const pct = raw.map(p => Math.round(p / sum * 100));
  // תיקון עיגול: מוסיפים/מורידים את ההפרש מהתרחיש הגדול ביותר
  const diff = 100 - pct.reduce((a, b) => a + b, 0);
  pct[pct.indexOf(Math.max(...pct))] += diff;
  return pct;
}

/* ---------- הגרלת העתידים ---------- */

/**
 * מגריל n עתידים. כל עתיד = { scenario, stock[10], fund[10] }
 * stock/fund = תשואה לוגריתמית שנתית של המניה ושל הקרן.
 */
function makePaths(settings, probs) {
  const { sim, scenarios, companyBase, market } = settings;
  const rand = mulberry32(sim.seed);
  const drifts = scenarios.map(s =>
    Math.log(Math.max(scenarioOutcome(s, companyBase, market.price).mult, 1e-9)) / HORIZON);
  const total = probs.reduce((a, b) => a + b, 0);
  const fundDrift = Math.log(1 + sim.fundMedian);
  const independent = Math.sqrt(1 - sim.rho * sim.rho);

  const paths = [];
  for (let k = 0; k < sim.paths; k++) {
    // 1. בוחרים תרחיש לפי ההסתברויות
    let u = rand() * total, si = 0;
    while (si < scenarios.length - 1 && u > probs[si]) { u -= probs[si]; si++; }

    // 2. עשר שנים של תנודות. z1 משותף למניה ולקרן (זה המתאם), z2 רק לקרן.
    const stock = [], fund = [];
    for (let t = 0; t < HORIZON; t++) {
      const z1 = gauss(rand), z2 = gauss(rand);
      stock.push(drifts[si] + sim.resVol * z1);
      fund.push(fundDrift + sim.fundVol * (sim.rho * z1 + independent * z2));
    }
    paths.push({ scenario: si, stock, fund });
  }
  return paths;
}

/* ---------- גידור: תמחור אופציות (Black-Scholes) ---------- */

/** התפלגות נורמלית מצטברת (קירוב מספרי). */
function normCdf(x) {
  const t = 1 / (1 + 0.2316419 * Math.abs(x));
  const d = 0.3989423 * Math.exp(-x * x / 2);
  const p = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274))));
  return x > 0 ? 1 - p : p;
}

/** מחיר אופציה לשנה, כאחוז ממחיר המניה. strike = 0.85 פירושו 85% מהמחיר. */
function optionPrice(strike, isCall, m) {
  const s = m.impliedVol, r = m.riskFree, q = m.dividendYield, T = 1;
  const d1 = (Math.log(1 / strike) + (r - q + s * s / 2) * T) / (s * Math.sqrt(T));
  const d2 = d1 - s * Math.sqrt(T);
  return isCall
    ? Math.exp(-q * T) * normCdf(d1) - strike * Math.exp(-r * T) * normCdf(d2)
    : strike * Math.exp(-r * T) * normCdf(-d2) - Math.exp(-q * T) * normCdf(-d1);
}

/**
 * עלות הגידור:
 *  putCost = כמה עולה PUT ברצפה (אחוז מהשווי לשנה)
 *  cap     = תקרת ה-CALL שמכירתו מממנת בדיוק את ה-PUT (קולר בלי עלות)
 */
function hedgeTerms(market, floor) {
  const putCost = optionPrice(floor, false, market);
  let lo = 1, hi = 4;
  for (let k = 0; k < 60; k++) {
    const mid = (lo + hi) / 2;
    if (optionPrice(mid, true, market) > putCost) lo = mid; else hi = mid;
  }
  return { putCost, cap: (lo + hi) / 2 };
}

/* ---------- שש האפשרויות ---------- */

/**
 * כל אפשרות מוגדרת על ידי:
 *  sharesToSell(i, ctx) = כמה מניות למכור בשנה i (0 = השנה הראשונה)
 *  order    = 'newest' מוכרים קודם את ההענקות החדשות; אחרת באופן יחסי
 *  anyGrant = מותר למכור גם הענקות לפני 24 חודשים
 *  saleDate(year) = מתי בשנה מוכרים
 *  hedged   = האם מגדרים
 */
function buildStrategies(settings) {
  const o = settings.options;
  const annual = year => `${year}-${ANNUAL_SALE_MONTH}`;
  return [
    { id: 1, saleDate: annual, sharesToSell: () => 0 },
    { id: 2, saleDate: annual, sharesToSell: () => 0, hedged: true },
    { id: 3, saleDate: annual,
      sharesToSell: (i, c) => i < o.spreadYears ? c.totalShares * o.halfShare / o.spreadYears : 0 },
    { id: 4, saleDate: annual, order: 'newest',
      // נטו רצוי (צמוד) ÷ (1 - מס ממוצע) = ברוטו; ברוטו ÷ מחיר = מניות
      sharesToSell: (i, c) => o.bracketNet * Math.pow(1.025, i) / (1 - o.bracketAvgTax) / c.priceILS },
    { id: 5, saleDate: annual,
      sharesToSell: (i, c) => i < o.spreadYears ? c.totalShares / o.spreadYears : 0 },
    { id: 6, saleDate: year => year === settings.income.startYear ? o.sellAllMonth : annual(year),
      anyGrant: true, sharesToSell: (i, c) => i === 0 ? c.totalShares : 0 },
  ];
}

/** הכנסת העבודה בשנה נתונה. */
function laborFor(settings, year) {
  return year === settings.income.startYear ? settings.income.laborFirstYear : settings.income.laborLaterYears;
}

/** סדר ההענקות מהחדשה לישנה. נשמר בזיכרון כדי לא למיין מחדש בכל קריאה. */
const newestOrderCache = new WeakMap();
function newestFirst(grants) {
  if (!newestOrderCache.has(grants)) {
    newestOrderCache.set(grants, grants.map((g, k) => k)
      .sort((a, b) => grants[b].capitalFrom.localeCompare(grants[a].capitalFrom)));
  }
  return newestOrderCache.get(grants);
}

/**
 * מחלק את מספר המניות שרוצים למכור בין ההענקות.
 * מחזיר מערך: כמה מניות מכל הענקה.
 */
function pickShares(want, held, grants, saleDate, strategy) {
  const available = held.map((h, k) => (strategy.anyGrant || grants[k].capitalFrom <= saleDate) ? h : 0);
  const totalAvailable = available.reduce((a, b) => a + b, 0);
  want = Math.min(want, totalAvailable);
  const take = held.map(() => 0);
  if (want <= 0) return take;

  if (strategy.order === 'newest') {
    // מהחדשה לישנה: אצלן הרכיב הפירותי גבוה והרווח נמוך, אז המס נמוך יותר
    let need = want;
    for (const k of newestFirst(grants)) {
      const n = Math.min(available[k], need);
      take[k] = n; need -= n;
      if (need <= 0) break;
    }
  } else {
    available.forEach((a, k) => { take[k] = a * want / totalAvailable; });
  }
  return take;
}

/**
 * השווי נטו אם מוכרים הכל באותו יום:
 * המניות שנשארו (עם מס מלא, בינואר של השנה הבאה) + הקרן (פחות 25% על הרווח).
 */
function netIfSoldAll(settings, held, priceILS, year, fund, fundCost, niUsed = 0) {
  const sale = taxOnSale(settings.grants, held, priceILS, `${year}-01`, laborFor(settings, year), settings.income.capitalIncome, niUsed);
  const fundTax = TAX.capitalRate * Math.max(0, fund - fundCost);
  return sale.value - sale.tax + fund - fundTax;
}

/**
 * מריץ אפשרות אחת על כל העתידים.
 * מחזיר את השווי נטו בכל עתיד, אחרי 5 ואחרי 10 שנים.
 */
function runStrategy(strategy, paths, settings, hedge) {
  const grants = settings.grants;
  const priceILS0 = settings.market.price * settings.market.fx;
  const totalShares = grants.reduce((a, g) => a + g.shares, 0);
  const out = { 5: [], 10: [] };

  for (const path of paths) {
    let held = grants.map(g => g.shares);
    let priceILS = priceILS0;
    let fund = 0;      // שווי הקרן העולמית
    let fundCost = 0;  // כמה כסף הוכנס לקרן (לחישוב רווח ההון בה)
    let niUsed = 0;    // רכיב פירותי שכבר נספר מול תקרת ביטוח לאומי (תקרה אחת לכל המכירות)

    for (let i = 0; i < HORIZON; i++) {
      const year = settings.income.startYear + i;
      const saleDate = strategy.saleDate(year);

      // 1. מכירה (אם יש) והעברת התמורה נטו לקרן
      const want = strategy.sharesToSell(i, { totalShares, priceILS });
      if (want > 0) {
        const take = pickShares(want, held, grants, saleDate, strategy);
        const sale = taxOnSale(grants, take, priceILS, saleDate, laborFor(settings, year), settings.income.capitalIncome, niUsed);
        niUsed += sale.fruit;
        fund += sale.value - sale.tax;
        fundCost += sale.value - sale.tax;
        held = held.map((h, k) => h - take[k]);
      }

      // 2. השנה עוברת: המניה והקרן משתנות
      let growth = Math.exp(path.stock[i]);
      if (strategy.hedged && i < settings.options.hedgeYears) {
        growth = Math.min(Math.max(growth, settings.options.hedgeFloor), hedge.cap);
      }
      priceILS *= growth;
      fund *= Math.exp(path.fund[i]);

      // 3. מדידה בנקודות הבדיקה
      const yearsPassed = i + 1;
      if (CHECKPOINTS.includes(yearsPassed)) {
        out[yearsPassed].push(netIfSoldAll(settings, held, priceILS, year + 1, fund, fundCost, niUsed));
      }
    }
  }
  return out;
}

/** סטטיסטיקות על רשימת תוצאות: אחוזונים והסיכוי לעבור ספים. */
function summarize(values, today, goals) {
  const a = values.slice().sort((x, y) => x - y);
  const q = z => a[Math.min(a.length - 1, Math.floor(a.length * z))];
  const share = test => a.filter(test).length / a.length;
  return {
    p10: q(0.10), p50: q(0.50), p90: q(0.90),          // רע / חציון / טוב
    below: share(x => x < today),                       // פחות מהיום
    aboveTarget: share(x => x >= goals.target),         // הגיע ליעד
    aboveFloor: share(x => x >= goals.floor),           // לא ירד מתחת לרצפה
  };
}

/* ---------- הפונקציה הראשית ---------- */

/**
 * מריץ הכל ומחזיר את כל המספרים שהדוח צריך.
 * views: 'market' = הסתברויות "השוק צודק", 'view' = ההשקפה שלך.
 */
function simulateAll(settings) {
  const { market, grants, scenarios, companyBase, sim, goals, options, income } = settings;
  const priceILS = market.price * market.fx;
  const totalShares = grants.reduce((a, g) => a + g.shares, 0);

  // "היום" = מוכרים הכל בבת אחת במועד של אפשרות 6
  const allShares = grants.map(g => g.shares);
  const todaySale = taxOnSale(grants, allShares, priceILS, options.sellAllMonth,
    laborFor(settings, income.startYear), income.capitalIncome);
  const today = todaySale.value - todaySale.tax;
  const pre24 = grants.filter(g => options.sellAllMonth < g.capitalFrom).reduce((a, g) => a + g.shares, 0);

  const hedge = hedgeTerms(market, options.hedgeFloor);
  const strategies = buildStrategies(settings);

  const views = {};
  for (const [key, probKey] of [['market', 'pMarket'], ['view', 'pView']]) {
    const probs = scenarios.map(s => s[probKey]);
    const paths = makePaths(settings, probs);
    const results = {};
    for (const st of strategies) {
      const raw = runStrategy(st, paths, settings, hedge);
      results[st.id] = { y5: summarize(raw[5], today, goals), y10: summarize(raw[10], today, goals) };
    }
    // מחיר המניה ב-2036 בכל עתיד (לגרף ההתפלגות)
    const prices2036 = paths.map(p => ({
      scenario: p.scenario,
      price: market.price * Math.exp(p.stock.reduce((a, b) => a + b, 0)),
    }));
    views[key] = {
      results, prices2036,
      expectedReturn: expectedReturn(scenarios, probs, companyBase, market.price, sim.resVol),
    };
  }

  // סטטיסטיקות מחיר 2036 לפי השוק
  const sorted = views.market.prices2036.map(x => x.price).sort((a, b) => a - b);
  const mean = sorted.reduce((a, b) => a + b, 0) / sorted.length;
  const median = sorted[Math.floor(sorted.length / 2)];
  const priceStats = {
    p10: sorted[Math.floor(sorted.length * 0.1)],
    median, mean,
    p90: sorted[Math.floor(sorted.length * 0.9)],
    belowToday: sorted.filter(v => v < market.price).length / sorted.length,
    medianCagr: Math.pow(median / market.price, 1 / HORIZON) - 1,
    meanCagr: Math.pow(mean / market.price, 1 / HORIZON) - 1,
  };

  // שאר המספרים שהדוח מציג
  const priceNow = priceILS;
  const bracketShares = options.bracketNet / (1 - options.bracketAvgTax) / priceNow;
  let left5 = totalShares, left10 = totalShares;
  for (let i = 0; i < HORIZON; i++) {
    const n = options.bracketNet * Math.pow(1.025, i) / (1 - options.bracketAvgTax) / priceNow;
    if (i < 5) left5 -= n;
    left10 -= n;
  }

  return {
    totalShares, grossToday: todaySale.value, taxToday: todaySale.tax, today, pre24,
    hedge, views, priceStats,
    scenarioTable: scenarios.map(s => ({ ...s, ...scenarioOutcome(s, companyBase, market.price) })),
    bracketShares,
    bracketLeft5: Math.max(0, left5) / totalShares,
    bracketLeft10: Math.max(0, left10) / totalShares,
    fruitTotal: grants.reduce((a, g) => a + g.shares * fruitPerShare(g), 0),
  };
}

// מאפשר להריץ את הקובץ גם ב-Node לבדיקות (בדפדפן השורה הזו לא עושה כלום)
if (typeof module !== 'undefined') module.exports = { simulateAll, calibrateProbs, expectedReturn, scenarioOutcome };
