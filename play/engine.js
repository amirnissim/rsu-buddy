/* ==========================================================================
   engine.js — המנוע של "עשר שנים בעשר דקות"
   --------------------------------------------------------------------------
   אין כאן חוקי מס משלנו: המס מחושב עם guide/js/tax.js (אותו קובץ שהמדריך
   משתמש בו), כדי שלא יהיה עוד עותק של הפרמטרים.

   מה יש כאן:
     1. מכירה בשנה אחת: מאילו הענקות, כמה רכיב פירותי, כמה מס.
     2. עשור של שוק: מדומה (מודל עם הנחות כתובות) או אמיתי (תשואות GOOG
        היסטוריות מ-market.js, על המחיר של היום).
     3. משחק שלם לפי כלל: כמה נשאר ביד אחרי מס בסוף העשור.
     4. 1,000 עשורים חלופיים לאותו כלל, וארבעה כללים פשוטים להשוואה.
   הכל רץ בדפדפן. שום ערך לא נשלח.
   ========================================================================== */
(function () {
  'use strict';

  /* ---------- הנחות השוק (מדומה). כתובות גם במסך "איך זה עובד" ---------- */
  const MODEL = {
    goog: { mean: 0.08, vol: 0.30 },   // תשואה שנתית צפויה וסטיית תקן של מניה בודדת
    fund: { mean: 0.07, vol: 0.15 },   // קרן מחקה מדד עולמי מפוזר
    rho: 0.6,                          // מתאם בין GOOG לקרן
    histFund: 0.06,                    // בעשור האמיתי: תשואה קבועה לקרן (אין לנו נתוני מדד)
    replays: 1000,
  };
  const START_YEAR = 2027;
  const YEARS = 10;
  const SALE_MONTH = '07';             // מניחים שכל מכירה שנתית קורית ביולי
  const CAP_RATE = 0.25;               // מס רווח הון על הקרן בסוף

  /* ---------- מספרים אקראיים עם זרע, כדי שאפשר לשחק שוב את אותו עשור ---------- */
  function rng(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function gauss(r) {
    let u = 0, v = 0;
    while (u === 0) u = r();
    while (v === 0) v = r();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  }

  /* ---------- עשור של שוק ----------
     path.g[t]  = מחיר GOOG בשקלים בשנה t, יחסית לשנה 0 (g[0] = 1), t = 0..10
     path.f[t]  = כמה הקרן גדלה בשנה t (t = 1..10), כמכפיל
     path.r[t]  = התשואה של GOOG בשנה t (t = 1..10) */
  function simulatedPath(r) {
    const g = [1], f = [1], ret = [0];
    const mg = Math.log(1 + MODEL.goog.mean) - MODEL.goog.vol ** 2 / 2;
    const mf = Math.log(1 + MODEL.fund.mean) - MODEL.fund.vol ** 2 / 2;
    for (let t = 1; t <= YEARS; t++) {
      const z1 = gauss(r), z2 = MODEL.rho * z1 + Math.sqrt(1 - MODEL.rho ** 2) * gauss(r);
      const lg = mg + MODEL.goog.vol * z1, lf = mf + MODEL.fund.vol * z2;
      g.push(g[t - 1] * Math.exp(lg));
      f.push(Math.exp(lf));
      ret.push(Math.exp(lg) - 1);
    }
    return { g, f, r: ret };
  }

  /** העשורים האמיתיים שאפשר לשחק: ינואר של שנת ההתחלה עד ינואר עשר שנים אחר כך. */
  function historicalStarts() {
    const M = window.RSUMarket, out = [];
    if (!M) return out;
    for (let y = 2005; y + YEARS <= Number(M.END.slice(0, 4)); y++) out.push(y);
    return out;
  }
  /** עשור אמיתי: התשואות של GOOG בשקלים (מחיר × שער), מינואר לינואר. */
  function historicalPath(startYear) {
    const M = window.RSUMarket;
    const ils = y => M.priceAt(y + '-01') * M.fxAt(y + '-01');
    const base = ils(startYear), g = [1], f = [1], ret = [0];
    for (let t = 1; t <= YEARS; t++) {
      g.push(ils(startYear + t) / base);
      f.push(1 + MODEL.histFund);
      ret.push(g[t] / g[t - 1] - 1);
    }
    return { g, f, r: ret, startYear };
  }

  /* ---------- ההחזקה ---------- */
  /** grants מ-RSUData: { date, shares, fps }. מוסיפים את התאריך שבו עוברים למסלול ההוני. */
  function prepGrants(d) {
    return d.grants.filter(g => g.shares > 0).map((g, i) => ({
      i, date: g.date, shares: Math.round(g.shares), fps: g.fps || 0,
      capitalFrom: window.RSUData.addMonths(g.date, 24),
    }));
  }

  /** חלוקה יחסית בשלמים (שיטת השארית הגדולה). */
  function proportional(avail, n) {
    const total = avail.reduce((a, b) => a + b, 0);
    if (n <= 0 || total <= 0) return avail.map(() => 0);
    if (n >= total) return avail.slice();
    const exact = avail.map(a => a * n / total);
    const take = exact.map(Math.floor);
    let left = n - take.reduce((a, b) => a + b, 0);
    const order = exact.map((e, k) => [e - take[k], k]).sort((a, b) => b[0] - a[0]);
    for (const [, k] of order) { if (left <= 0) break; if (take[k] < avail[k]) { take[k]++; left--; } }
    return take;
  }

  /** מאילו הענקות מוכרים n מניות: קודם יחסית מכל מה שעבר 24 חודשים (כך הרכיב
      הפירותי של המכירה שווה לממוצע), ורק אם צריך עוד, ממה שעוד לא עבר. */
  function pickLots(grants, held, n, saleDate) {
    const ok = grants.map(g => saleDate >= g.capitalFrom);
    const availOk = held.map((h, k) => ok[k] ? h : 0);
    const totalOk = availOk.reduce((a, b) => a + b, 0);
    const take = proportional(availOk, Math.min(n, totalOk));
    if (n > totalOk) {
      const early = proportional(held.map((h, k) => ok[k] ? 0 : h), n - totalOk);
      early.forEach((e, k) => { take[k] += e; });
    }
    return take;
  }

  /** המס על מכירה בשנה אחת. salary = הכנסת עבודה אחרת באותה שנה. */
  function sale(grants, take, priceILS, year, salary) {
    const saleDate = year + '-' + SALE_MONTH;
    let value = 0, fruit = 0, early = 0, shares = 0;
    take.forEach((n, k) => {
      if (!n) return;
      const g = grants[k], v = n * priceILS;
      shares += n; value += v;
      if (saleDate < g.capitalFrom) { fruit += v; early += n; }
      else fruit += Math.min(n * g.fps, v);
    });
    if (value <= 0) return { shares: 0, value: 0, fruit: 0, gain: 0, tax: 0, net: 0, early: 0, incomeTax: 0, ni: 0, capTax: 0, surtax: 0, f: indexFactor(year) };
    const f = indexFactor(year), gain = value - fruit;
    const tax = yearTax(salary, fruit, gain, 0, f) - yearTax(salary, 0, 0, 0, f) + nationalInsurance(fruit, 0);
    // פירוק (להסבר בלבד): מס הכנסה על הרכיב הפירותי, ביטוח לאומי, מס רווח הון, מס יסף
    const incomeTax = progressiveTax(salary + fruit, f) - progressiveTax(salary, f);
    const ni = nationalInsurance(fruit, 0);
    const capTax = TAX.capitalRate * gain;
    const surtax = Math.max(0, tax - incomeTax - ni - capTax);
    return { shares, value, fruit, gain, tax, net: value - tax, early, incomeTax, ni, capTax, surtax, f };
  }

  /** איפה עומדת הכנסת העבודה של השנה במדרגות, ואיפה סך ההכנסה מול סף מס היסף. */
  function bracketInfo(salary, fruit, gain, year) {
    const f = indexFactor(year), work = salary + fruit;
    let lower = 0, rate = TAX.brackets[0][1];
    const bands = TAX.brackets.map(([c, r]) => { const b = { from: lower, to: c * f, rate: r }; lower = c * f; return b; });
    for (const b of bands) { if (work > b.from) rate = b.rate; }
    const threshold = TAX.surtaxThreshold * f;
    return { bands, work, salary, fruit, rate, total: work + gain, threshold, surtax: work + gain > threshold };
  }

  /** עד איזו מדרגה מוכרים בכלל "עד סוף המדרגה": סוף מדרגת 20%, או סוף המדרגה שהמשכורת
      נמצאת בה, אבל רק אם נשאר בה מקום של לפחות 10% מהתקרה (אחרת המדרגה הבאה). */
  function bracketTarget(salary, year) {
    const f = indexFactor(year);
    const bands = TAX.brackets.slice(0, -1).map(([c, r]) => ({ top: c * f, rate: r }));
    return bands.find(b => b.top >= 228000 * f && b.top - salary >= 0.1 * b.top) || bands[bands.length - 1];
  }

  /** כמה מניות אפשר למכור לפני שהרכיב הפירותי עובר את המדרגה של bracketTarget. */
  function sharesToBracketTop(grants, held, priceILS, year, salary) {
    const room = Math.max(0, bracketTarget(salary, year).top - salary);
    const total = held.reduce((a, b) => a + b, 0);
    // חיפוש בינארי על מספר המניות
    let lo = 0, hi = total;
    while (lo < hi) {
      const mid = Math.ceil((lo + hi) / 2);
      const s = sale(grants, pickLots(grants, held, mid, year + '-' + SALE_MONTH), priceILS, year, salary);
      if (s.fruit <= room) lo = mid; else hi = mid - 1;
    }
    return lo;
  }

  /* ---------- משחק שלם לפי כלל ----------
     rule(t, ctx) מחזיר כמה מניות למכור בשנה t (0..9).
     ctx = { held, total, priceILS, year, start, salary, grants, path } */
  function play(setup, path, rule) {
    const grants = setup.grants, held = grants.map(g => g.shares);
    const start = grants.reduce((a, g) => a + g.shares, 0);
    let fund = 0, basis = 0, taxPaid = 0;
    const years = [];
    for (let t = 0; t < YEARS; t++) {
      const year = START_YEAR + t, priceILS = setup.priceILS * path.g[t];
      const total = held.reduce((a, b) => a + b, 0);
      let n = Math.max(0, Math.min(total, Math.round(rule(t, { held, total, priceILS, year, start, salary: setup.salary, grants, path }))));
      const take = pickLots(grants, held, n, year + '-' + SALE_MONTH);
      const s = sale(grants, take, priceILS, year, setup.salary);
      take.forEach((k, i) => { held[i] -= k; });
      fund += s.net; basis += s.net; taxPaid += s.tax;
      years.push({ t, year, priceILS, before: total, sold: n, fruit: s.fruit, tax: s.tax, net: s.net, fundAfterSale: fund, sharesValue: (total - n) * priceILS });
      fund *= path.f[t + 1];
    }
    return finish(setup, path, held, fund, basis, taxPaid, years);
  }

  /** סוף העשור: מה שנשאר במניות נמכר בשנה אחת (2037), והקרן משלמת 25% על הרווח. */
  function finish(setup, path, held, fund, basis, taxPaid, years) {
    const grants = setup.grants, endYear = START_YEAR + YEARS, priceILS = setup.priceILS * path.g[YEARS];
    const s = sale(grants, held.slice(), priceILS, endYear, setup.salaryAfter);
    const fundTax = CAP_RATE * Math.max(0, fund - basis);
    const sharesLeft = held.reduce((a, b) => a + b, 0);
    return {
      final: s.net + fund - fundTax,
      sharesLeft, sharesGross: sharesLeft * priceILS, sharesNet: s.net, endSaleTax: s.tax,
      fundGross: fund, fundNet: fund - fundTax, fundTax,
      taxPaid: taxPaid + s.tax + fundTax,
      googShare: (sharesLeft * priceILS) / Math.max(1, sharesLeft * priceILS + fund),
      endPriceILS: priceILS, years,
    };
  }

  /* ---------- ארבעה כללים פשוטים ---------- */
  const RULES = [
    { id: 'all', name: 'מוכרים הכל עכשיו', short: 'הכל עכשיו', fn: (t, c) => t === 0 ? c.total : 0 },
    { id: 'brackets', name: 'עד סוף המדרגה, כל שנה', short: 'לפי מדרגות',
      fn: (t, c) => sharesToBracketTop(c.grants, c.held, c.priceILS, c.year, c.salary) },
    { id: 'five', name: 'פורסים שווה על 5 שנים', short: '5 שנים', fn: (t, c) => t < 5 ? Math.ceil(c.total / (5 - t)) : 0 },
    { id: 'hold', name: 'מחזיקים הכל', short: 'מחזיקים', fn: () => 0 },
  ];

  /** הכלל של השחקן, כדי לשחק אותו בעשורים אחרים: איזה חלק ממה שנשאר נמכר בכל שנה. */
  function scheduleRule(fractions) {
    return (t, c) => c.total * (fractions[t] || 0);
  }

  /* ---------- 1,000 עשורים ---------- */
  function percentile(sorted, p) {
    if (!sorted.length) return 0;
    const i = (sorted.length - 1) * p, lo = Math.floor(i), hi = Math.ceil(i);
    return sorted[lo] + (sorted[hi] - sorted[lo]) * (i - lo);
  }
  function stats(values) {
    const s = values.slice().sort((a, b) => a - b);
    return { values, sorted: s, p10: percentile(s, 0.1), p50: percentile(s, 0.5), p90: percentile(s, 0.9), min: s[0], max: s[s.length - 1] };
  }

  /** משחק את הכלל של השחקן ואת ארבעת הכללים על אותם 1,000 עשורים מדומים. */
  function replays(setup, fractions, seed) {
    const r = rng(seed), you = [], rules = RULES.map(() => []);
    let beatHold = 0, beatAll = 0;
    for (let k = 0; k < MODEL.replays; k++) {
      const path = simulatedPath(r);
      const y = play(setup, path, scheduleRule(fractions)).final;
      you.push(y);
      RULES.forEach((rule, i) => {
        const v = play(setup, path, rule.fn).final;
        rules[i].push(v);
        if (rule.id === 'hold' && y >= v) beatHold++;
        if (rule.id === 'all' && y >= v) beatAll++;
      });
    }
    return { you: stats(you), rules: rules.map((v, i) => Object.assign(stats(v), { rule: RULES[i] })), beatHold: beatHold / MODEL.replays, beatAll: beatAll / MODEL.replays };
  }

  /** כמה שווה ההחזקה היום אחרי מס, אם מוכרים הכל במכה אחת (נקודת הפתיחה של המשחק). */
  function todayNet(setup) {
    const held = setup.grants.map(g => g.shares);
    return sale(setup.grants, pickLots(setup.grants, held, held.reduce((a, b) => a + b, 0), START_YEAR + '-' + SALE_MONTH), setup.priceILS, START_YEAR, setup.salary);
  }

  window.TenYears = {
    MODEL, START_YEAR, YEARS, SALE_MONTH, RULES,
    rng, simulatedPath, historicalPath, historicalStarts,
    prepGrants, pickLots, sale, bracketInfo, bracketTarget, sharesToBracketTop,
    play, finish, scheduleRule, replays, stats, percentile, todayNet,
  };
})();
