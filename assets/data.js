/* ==========================================================================
   data.js — הנתונים של המשתמש, במקום אחד לכל האתר
   --------------------------------------------------------------------------
   טבלת ההענקות, מחיר המניה ושער הדולר נשמרים פעם אחת, בדפדפן בלבד
   (localStorage), וכל הכלים קוראים אותם מכאן:
     - עמוד "נתונים" (/data/) עורך אותם.
     - "היום" (המחשבון), "העתיד" (מדריך ההחלטה והסימולטור) קוראים אותם.
   שום נתון לא נשלח לשרת.

   הענקה (גרסה 2):
     { date: 'YYYY-MM', price ($ ביום ההענקה), shares (זמינות למימוש: הבשילו ולא נמכרו),
       fps (רכיב פירותי למניה, ₪), manual (true = הוזן ידנית, למשל מהנאמן),
       fx (רשות: השער ששימש לחישוב; בלעדיו — שער סוף החודש מ-market.js) }
   כש-manual=false, הרכיב הפירותי מחושב: מחיר ההענקה × שער הדולר.

   ברירת המחדל: לארה ברין, דמות בדויה להמחשה בלבד. עבדה בגוגל ממרץ 2015
   עד סוף מרץ 2026, וקיבלה 100 מניות בכל מרץ 2015–2025. כל הענקה מבשילה
   חודשית על פני 4 שנים, ומה שלא הבשיל עד העזיבה פקע (950 הבשילו, 150 פקעו).
   מחיר ההענקה ושער הדולר = ממוצע מרץ של אותה שנה, אחרי הפיצול של 2022.
   ========================================================================== */
(function () {
  const KEY = 'rsu-buddy-data-v1';
  function round2(x) { return Math.round(x * 100) / 100; }

  const EXAMPLE = {
    v: 2, source: 'example', price: 290, fx: 3.30,
    grants: [
      [2015, 100, 27.65, 4.0034], [2016, 100, 36.01, 3.8681], [2017, 100, 41.31, 3.6529], [2018, 100, 54.06, 3.4653],
      [2019, 100, 58.41, 3.6176], [2020, 100, 58.86, 3.5895], [2021, 100, 102.03, 3.3145], [2022, 100, 134.09, 3.2409],
      [2023, 75, 97.63, 3.6132], [2024, 50, 142.14, 3.6239], [2025, 25, 166.52, 3.6535],
    ].map(([y, shares, price, fx]) => ({ date: y + '-03', price, shares, fx, manual: false, fps: round2(price * fx) })),
  };
  const PERSONA = { name: 'לארה ברין', href: '/lara/' };

  const clone = o => JSON.parse(JSON.stringify(o));
  const num = v => (Number.isFinite(Number(v)) ? Number(v) : 0);
  const okDate = d => /^\d{4}-\d{2}$/.test(d);
  function addMonths(ym, n) {
    const [y, m] = String(ym).split('-').map(Number);
    const t = y * 12 + (m - 1) + n;
    return Math.floor(t / 12) + '-' + String((t % 12) + 1).padStart(2, '0');
  }
  /** שער הדולר ששימש (או ישמש) לחישוב הרכיב הפירותי של הענקה. */
  const fxFor = g => g.fx || (window.RSUMarket && window.RSUMarket.fxAt(g.date)) || null;
  /** רכיב פירותי מחושב למניה: מחיר ההענקה × שער הדולר. */
  const computedFps = g => { const fx = fxFor(g); return fx && g.price ? round2(g.price * fx) : 0; };

  /** מנרמל הענקה, כולל המרה מהמבנה הישן (מניות שהוענקו + רכיב פירותי כולל). */
  function cleanGrant(g) {
    if (g.fps === undefined && g.fruitTotal !== undefined) {           // מבנה גרסה 1
      const fps = num(g.granted) > 0 ? num(g.fruitTotal) / num(g.granted) : 0;
      const date = okDate(g.date) ? g.date : '2020-01';
      const fx = window.RSUMarket ? window.RSUMarket.fxAt(date) : null;
      return { date, price: fx ? round2(fps / fx) : 0, shares: num(g.shares), fps: round2(fps), manual: true };
    }
    const c = { date: okDate(g.date) ? g.date : '2020-01', price: num(g.price), shares: num(g.shares), manual: !!g.manual };
    if (g.fx) c.fx = num(g.fx);
    c.fps = c.manual ? num(g.fps) : computedFps(c);
    return c;
  }
  function clean(d) {
    return { v: 2, source: d.source === 'example' ? 'example' : 'user', price: num(d.price) || EXAMPLE.price, fx: num(d.fx) || EXAMPLE.fx,
             grants: (d.grants || []).map(cleanGrant), updated: d.updated || null };
  }
  function sameGrants(a, b) {
    const k = g => [g.date, g.price, g.shares, g.fps].join('|');
    return a.length === b.length && a.every((g, i) => k(g) === k(b[i]));
  }

  /* מי שהזין נתונים באחד הכלים לפני שהיה עמוד "נתונים" — מעבירים אותם לכאן פעם אחת. */
  const OLD_EXAMPLES = ['473,295,172,141,48', '100,100,100,100,100,100,100,100,75,50,25'];
  function migrate() {
    const read = k => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } };
    const isOld = gs => OLD_EXAMPLES.includes(gs.map(g => g.shares).join(','));
    const calc = read('rsu-buddy-calculator-v1');
    if (calc && Array.isArray(calc.grants) && calc.grants.length && !isOld(calc.grants)) {
      return clean({ source: 'user', price: calc.price, fx: calc.fx, grants: calc.grants });
    }
    const guide = read('rsu-buddy-guide-v1');
    if (guide && Array.isArray(guide.grants) && guide.grants.length && !isOld(guide.grants)) {
      return clean({
        source: 'user', price: guide.market && guide.market.price, fx: guide.market && guide.market.fx,
        grants: guide.grants.map(g => ({ shares: g.shares, granted: g.grantedShares, fruitTotal: g.fruitTotal, date: g.capitalFrom ? addMonths(g.capitalFrom, -24) : null })),
      });
    }
    const sim = read('rsu-buddy-simulator-v1');
    if (sim && Array.isArray(sim.grants) && sim.grants.length && !isOld(sim.grants)) {
      return clean({ source: 'user', grants: sim.grants });
    }
    return null;
  }

  function load() {
    let d = null;
    try { d = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { d = null; }
    if (d && d.source === 'example') return clone(EXAMPLE);           // הדוגמה תמיד בגרסה העדכנית
    if (d && Array.isArray(d.grants) && d.grants.length) return clean(d);
    d = migrate();
    if (d) return save(d);
    return clone(EXAMPLE);
  }
  function save(d) {
    const c = clean(d);
    if (sameGrants(c.grants, EXAMPLE.grants) && c.price === EXAMPLE.price && c.fx === EXAMPLE.fx) c.source = 'example';
    c.updated = new Date().toISOString().slice(0, 10);
    try { localStorage.setItem(KEY, JSON.stringify(c)); } catch (e) { /* גלישה פרטית: הנתונים נשארים רק בדף הזה */ }
    return c;
  }
  // חזרה לדוגמה: שומרים את הדוגמה במפורש (ולא מוחקים), כדי שנתונים ישנים של כלי בודד לא יחזרו דרך המעבר החד-פעמי.
  function reset() { return save(clone(EXAMPLE)); }
  const isExample = d => d.source === 'example';
  const totalShares = d => d.grants.reduce((a, g) => a + g.shares, 0);

  /* שם קצר להענקה: השנה, או חודש/שנה כשיש כמה הענקות באותה שנה. */
  function labels(d) {
    const years = {}; d.grants.forEach(g => { const y = g.date.slice(0, 4); years[y] = (years[y] || 0) + 1; });
    return d.grants.map(g => { const [y, m] = g.date.split('-'); return years[y] > 1 ? `${m}/${y}` : y; });
  }

  /* המרות לפורמט של כל כלי. הכלים מחשבים רכיב פירותי למניה = fruitTotal / granted, ולכן granted = 1. */
  const toCalc = d => { const L = labels(d); return d.grants.map((g, i) => ({ label: L[i], shares: g.shares, fruitTotal: g.fps, granted: 1, date: g.date })); };
  const toGuide = d => { const L = labels(d); return d.grants.map((g, i) => ({ label: L[i], shares: g.shares, fruitTotal: g.fps, grantedShares: 1, capitalFrom: addMonths(g.date, 24) })); };
  /** המחשבון משנה רק את מספר המניות (מכירה שנרשמת, או ביטול שלה). */
  function fromCalc(d, grants) {
    if (grants.length !== d.grants.length) return Object.assign({}, d, { source: 'user', grants: grants.map(g => ({ date: g.date, shares: g.shares, granted: g.granted, fruitTotal: g.fruitTotal })) });
    return Object.assign({}, d, { source: 'user', grants: d.grants.map((g, i) => Object.assign({}, g, { shares: grants[i].shares })) });
  }

  window.RSUData = { KEY, EXAMPLE: clone(EXAMPLE), PERSONA, load, save, reset, isExample, totalShares, toCalc, toGuide, fromCalc, addMonths, computedFps, fxFor, labels, round2 };
})();
