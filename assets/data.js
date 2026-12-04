/* ==========================================================================
   data.js — הנתונים של המשתמש, במקום אחד לכל האתר
   --------------------------------------------------------------------------
   טבלת ההענקות, מחיר המניה ושער הדולר נשמרים פעם אחת, בדפדפן בלבד
   (localStorage), וכל הכלים קוראים אותם מכאן:
     - עמוד "נתונים" (/data/) עורך אותם.
     - "היום" (המחשבון), "העתיד" (מדריך ההחלטה והסימולטור) קוראים אותם.
   שום נתון לא נשלח לשרת.

   ברירת המחדל: לארה ברין, דמות בדויה להמחשה בלבד. עבדה בגוגל ממרץ 2015
   עד סוף מרץ 2026, וקיבלה 100 מניות בכל מרץ 2015–2025. כל הענקה מבשילה
   חודשית על פני 4 שנים, ומה שלא הבשיל עד העזיבה פקע (950 הבשילו, 150 פקעו).
   מחיר ההענקה ושער הדולר = ממוצע מרץ של אותה שנה, אחרי הפיצול של 2022.

   מבנה הענקה: { label, date: 'YYYY-MM', shares (שנשארו), granted (שהוענקו), fruitTotal (₪, לכל המניות שהוענקו) }
   ========================================================================== */
(function () {
  const KEY = 'rsu-buddy-data-v1';

  const EXAMPLE = {
    v: 1, source: 'example', price: 290, fx: 3.30,
    grants: [
      [2015, 100, 11069], [2016, 100, 13929], [2017, 100, 15090], [2018, 100, 18733],
      [2019, 100, 21130], [2020, 100, 21128], [2021, 100, 33818], [2022, 100, 43457],
      [2023, 75, 35276], [2024, 50, 51510], [2025, 25, 60838],
    ].map(([y, shares, fruitTotal]) => ({ label: String(y), date: y + '-03', shares, granted: 100, fruitTotal })),
  };
  const PERSONA = { name: 'לארה ברין', href: '/lara/' };

  const clone = o => JSON.parse(JSON.stringify(o));
  const num = v => (Number.isFinite(Number(v)) ? Number(v) : 0);
  function addMonths(ym, n) {
    const [y, m] = String(ym).split('-').map(Number);
    const t = y * 12 + (m - 1) + n;
    return Math.floor(t / 12) + '-' + String((t % 12) + 1).padStart(2, '0');
  }
  function clean(d) {
    const grants = (d.grants || []).map(g => ({
      label: String(g.label ?? '').trim() || String(g.date || '').slice(0, 4),
      date: /^\d{4}-\d{2}$/.test(g.date) ? g.date : '2020-01',
      shares: num(g.shares), granted: num(g.granted) || num(g.shares), fruitTotal: num(g.fruitTotal),
    }));
    return { v: 1, source: d.source === 'example' ? 'example' : 'user', price: num(d.price) || EXAMPLE.price, fx: num(d.fx) || EXAMPLE.fx, grants, updated: d.updated || null };
  }
  function sameGrants(a, b) {
    const k = g => [g.date, g.shares, g.granted, g.fruitTotal].join('|');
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
        grants: guide.grants.map(g => ({ label: g.label, shares: g.shares, granted: g.grantedShares, fruitTotal: g.fruitTotal, date: g.capitalFrom ? addMonths(g.capitalFrom, -24) : null })),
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
    if (d && Array.isArray(d.grants) && d.grants.length) return clean(d);
    d = migrate();
    if (d) { save(d); return d; }
    return clone(EXAMPLE);
  }
  function save(d) {
    const c = clean(d);
    if (c.source !== 'example' && sameGrants(c.grants, EXAMPLE.grants) && c.price === EXAMPLE.price && c.fx === EXAMPLE.fx) c.source = 'example';
    c.updated = new Date().toISOString().slice(0, 10);
    try { localStorage.setItem(KEY, JSON.stringify(c)); } catch (e) { /* גלישה פרטית: הנתונים נשארים רק בדף הזה */ }
    return c;
  }
  // חזרה לדוגמה: שומרים את הדוגמה במפורש (ולא מוחקים), כדי שנתונים ישנים של כלי בודד לא יחזרו דרך המעבר החד-פעמי.
  function reset() { return save(clone(EXAMPLE)); }
  const isExample = d => d.source === 'example';
  const totalShares = d => d.grants.reduce((a, g) => a + g.shares, 0);

  /* המרות לפורמט של כל כלי */
  const toCalc = d => d.grants.map(g => ({ label: g.label, shares: g.shares, fruitTotal: g.fruitTotal, granted: g.granted, date: g.date }));
  const toGuide = d => d.grants.map(g => ({ label: g.label, shares: g.shares, fruitTotal: g.fruitTotal, grantedShares: g.granted, capitalFrom: addMonths(g.date, 24) }));
  function fromCalc(d, grants) { return Object.assign({}, d, { source: 'user', grants: grants.map(g => ({ label: g.label, date: g.date, shares: g.shares, granted: g.granted, fruitTotal: g.fruitTotal })) }); }

  window.RSUData = { KEY, EXAMPLE: clone(EXAMPLE), PERSONA, load, save, reset, isExample, totalShares, toCalc, toGuide, fromCalc, addMonths };
})();
