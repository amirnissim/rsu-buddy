/* ==========================================================================
   flow.js — "לאן הולך הכסף כשמוכרים": דיאגרמת סנקי אינטראקטיבית בעמוד העזרה.
   חינוכי בלבד. לא קשור לבחירת ההענקות של המחשבון: כאן חלק הרכיב הפירותי קבוע.
   כללי 2026, אותם כללים כמו בכלים (guide/js/tax.js).
   ========================================================================== */
(function () {
  const root = document.getElementById('money-flow');
  if (!root) return;

  const T = {
    bounds: [0, 84120, 120720, 228000, 301200, 560280, Infinity],
    rates: [0.10, 0.14, 0.20, 0.31, 0.35, 0.47],
    credits: 6534, capital: 0.25, surT: 721560, surAll: 0.03, surCap: 0.02,
    ni: 0.1217, niCap: 12 * 51910,
  };
  const FREE = T.credits / 0.10;                    // 65,340: מכוסה בנקודות זיכוי
  const BAND_COL = ['#84b9f3', '#519ced', '#2370cd', '#1757ac', '#0e3d7e', '#0a2b5a', '#051a38'];
  const C = { sale: '#4a5663', fruit: '#4f74b3', gain: '#d1a64a', tax: '#c0665a', net: '#5a9470' };
  const nf = v => Math.round(v).toLocaleString('en-US');
  const ils = v => nf(v) + ' ₪';

  /* ---------- החישוב ---------- */
  function compute(S, share, L) {
    const F = S * share, G = S - F;
    const bands = [];
    // פסי הרכיב הפירותי: הקטע [L, L+F] חתוך לפי המדרגות. החלק עד 65,340 מכוסה בנקודות זיכוי.
    const add = (lo, hi, rate, idx, label) => {
      const a = Math.max(lo, L), b = Math.min(hi, L + F);
      if (b > a + 0.5) bands.push({ key: 'b' + idx, label, rate, lo: a, hi: b, amt: b - a, color: BAND_COL[idx] });
    };
    add(0, FREE, 0, 0, '0%');
    add(FREE, T.bounds[1], 0.10, 1, '10%');
    for (let j = 1; j < T.rates.length; j++) add(T.bounds[j], T.bounds[j + 1], T.rates[j], j + 1, Math.round(T.rates[j] * 100) + '%');
    const niTot = T.ni * Math.min(F, T.niCap);
    const above = (lo, hi) => Math.max(0, hi - Math.max(lo, T.surT));
    let it = 0, ni = 0, sur = 0, net = 0;
    for (const b of bands) {
      b.it = b.amt * b.rate;
      b.ni = F > 0 ? niTot * b.amt / F : 0;
      b.sur = T.surAll * above(b.lo, b.hi);
      b.net = b.amt - b.it - b.ni - b.sur;
      it += b.it; ni += b.ni; sur += b.sur; net += b.net;
    }
    const g = { amt: G, cap: T.capital * G, sur: T.surAll * above(L + F, L + F + G) + T.surCap * Math.max(0, G - T.surT) };
    g.net = G - g.cap - g.sur;
    sur += g.sur; net += g.net;
    return { S, F, G, L, bands, g, it, ni, cap: g.cap, sur, net, tax: S - net };
  }

  /* ---------- הפקדים ---------- */
  const $ = s => root.querySelector(s);
  const inS = $('#mf-sale'), inP = $('#mf-share'), inL = $('#mf-salary');
  const outS = $('#mf-sale-out'), outP = $('#mf-share-out'), outL = $('#mf-salary-out');

  // ברירת המחדל לחלק הרכיב הפירותי: מהנתונים (של לארה או שלכם)
  try {
    const d = window.RSUData && window.RSUData.load();
    if (d && d.grants && d.grants.length) {
      const fruit = d.grants.reduce((a, g) => a + g.shares * (g.fps || 0), 0);
      const value = d.grants.reduce((a, g) => a + g.shares, 0) * d.price * d.fx;
      if (value > 0 && fruit > 0) {
        const p = Math.max(1, Math.min(100, Math.round(100 * fruit / value)));
        inP.value = p;
        $('#mf-share-src').textContent = (window.RSUData.isExample && window.RSUData.isExample(d) ? 'אצל לארה: ' : 'בנתונים שלכם: ') + p + '%';
      }
    }
  } catch (e) { /* נשארים עם ברירת המחדל */ }

  /* ---------- הציור ---------- */
  const svg = $('#mf-svg'), tip = $('#mf-tip'), NS = 'http://www.w3.org/2000/svg';
  const el = (n, a) => { const e = document.createElementNS(NS, n); for (const k in a) e.setAttribute(k, a[k]); return e; };

  function graph(r) {
    const nodes = [], links = [];
    const N = (id, col, label, value, color, info) => { if (value > 0.5) nodes.push({ id, col, label, value, color, info }); };
    N('sale', 0, 'מכירה', r.S, C.sale, 'סכום המכירה ברוטו');
    N('fruit', 1, 'רכיב פירותי', r.F, C.fruit, 'ממוסה כמו משכורת, לפי המדרגות');
    N('gain', 1, 'רווח הון', r.G, C.gain, 'ממוסה ב-25%');
    r.bands.forEach(b => N(b.key, 2, b.rate === 0 ? '0% · נקודות זיכוי' : 'מדרגת ' + b.label, b.amt, b.color,
      b.rate === 0 ? 'רכיב פירותי שנקודות הזיכוי מכסות את המס עליו' : 'רכיב פירותי שממוסה במדרגת ' + b.label));
    N('g25', 2, 'רווח הון · 25%', r.G, C.gain, 'כל רווח ההון ממוסה ב-25%');
    N('it', 3, 'מס הכנסה', r.it, C.tax, 'מס הכנסה על הרכיב הפירותי');
    N('ni', 3, 'ביטוח לאומי ומס בריאות', r.ni, C.tax, '12.17% על הרכיב הפירותי');
    N('net', 3, 'נטו', r.net, C.net, 'מה שנשאר לכם');
    N('cap', 3, 'מס רווח הון', r.cap, C.tax, '25% על רווח ההון');
    N('sur', 3, 'מס יסף', r.sur, C.tax, 'על ההכנסה שמעל 721,560 ₪ בשנה');
    const has = id => nodes.some(n => n.id === id);
    const Lk = (s, t, v, color, info) => { if (v > 0.5 && has(s) && has(t)) links.push({ s, t, v, color, info }); };
    Lk('sale', 'fruit', r.F, C.fruit, 'רכיב פירותי');
    Lk('sale', 'gain', r.G, C.gain, 'רווח הון');
    for (const b of r.bands) {
      const nm = b.rate === 0 ? 'רכיב פירותי במדרגת 0%' : 'רכיב פירותי במדרגת ' + b.label;
      Lk('fruit', b.key, b.amt, b.color, nm);
      Lk(b.key, 'it', b.it, b.color, nm + ' → מס הכנסה');
      Lk(b.key, 'ni', b.ni, b.color, nm + ' → ביטוח לאומי ומס בריאות');
      Lk(b.key, 'net', b.net, b.color, nm + ' → נטו');
      Lk(b.key, 'sur', b.sur, b.color, nm + ' → מס יסף');
    }
    Lk('gain', 'g25', r.G, C.gain, 'רווח הון');
    Lk('g25', 'net', r.g.net, C.gain, 'רווח הון → נטו');
    Lk('g25', 'cap', r.g.cap, C.gain, 'רווח הון → מס רווח הון');
    Lk('g25', 'sur', r.g.sur, C.gain, 'רווח הון → מס יסף');
    return { nodes, links };
  }

  function draw(r) {
    const W = Math.max(300, root.querySelector('.mf-chart').clientWidth);
    const compact = W < 600;
    const H = compact ? 380 : 440;
    const { nodes, links } = graph(r);
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.setAttribute('width', W); svg.setAttribute('height', H);
    svg.textContent = '';
    if (r.S <= 0) return;

    const nw = compact ? 10 : 14, gap = compact ? 8 : 12, top = 10, bottom = 10;
    const mR = compact ? 82 : 96, mL = compact ? 94 : 182;          // שוליים לתוויות: ימין (מכירה), שמאל (יעדים)
    const cols = [0, 1, 2, 3].map(c => nodes.filter(n => n.col === c));
    const maxN = Math.max(...cols.map(c => c.length));
    const k = (H - top - bottom - gap * (maxN - 1)) / r.S;
    const xR = W - mR - nw, xL = mL;                                 // עמודה 0 מימין, עמודה 3 משמאל
    cols.forEach((col, c) => {
      const x = xR - (xR - xL) * c / 3;
      const total = col.reduce((a, n) => a + n.value * k, 0) + gap * (col.length - 1);
      let y = top + (H - top - bottom - total) / 2;
      col.forEach(n => { n.x = x; n.y = y; n.h = Math.max(1, n.value * k); n.so = 0; n.to = 0; y += n.value * k + gap; });
    });
    const byId = Object.fromEntries(nodes.map(n => [n.id, n]));
    // סדר החיבורים בכל צומת לפי מיקום הצומת שבצד השני, כדי לצמצם הצטלבויות
    links.sort((a, b) => byId[a.t].y - byId[b.t].y || byId[a.s].y - byId[b.s].y);
    links.forEach(l => { const s = byId[l.s]; l.y0 = s.y + s.so; s.so += l.v * k; });
    links.slice().sort((a, b) => byId[a.s].y - byId[b.s].y).forEach(l => { const t = byId[l.t]; l.y1 = t.y + t.to; t.to += l.v * k; });

    const gL = el('g', {}), gN = el('g', {}), gT = el('g', {});
    links.forEach(l => {
      const s = byId[l.s], t = byId[l.t], w = Math.max(0.8, l.v * k);
      const x0 = s.x, x1 = t.x + nw, xm = (x0 + x1) / 2;
      const p = el('path', {
        d: `M${x0},${l.y0} C${xm},${l.y0} ${xm},${l.y1} ${x1},${l.y1} L${x1},${l.y1 + w} C${xm},${l.y1 + w} ${xm},${l.y0 + w} ${x0},${l.y0 + w} Z`,
        fill: l.color, 'fill-opacity': 0.42, class: 'mf-link',
      });
      p.dataset.tip = `${l.info}: ${ils(l.v)}`;
      gL.appendChild(p);
    });
    nodes.forEach(n => {
      const rc = el('rect', { x: n.x, y: n.y, width: nw, height: n.h, rx: 2, fill: n.color, class: 'mf-node' });
      rc.dataset.tip = `${n.label}: ${ils(n.value)} (${Math.round(100 * n.value / r.S)}% מהמכירה). ${n.info}`;
      gN.appendChild(rc);
    });
    // תוויות: עמודה 0 מימין לצומת, עמודה 3 משמאל לצומת, עמודות האמצע משמאל לצומת רק כשיש מקום
    const placed = [];
    nodes.forEach(n => {
      const mid = n.col === 1 || n.col === 2;
      if (mid && (compact || n.h < 26)) return;
      let x, anchor;
      if (n.col === 0) { x = n.x + nw + 8; anchor = 'start'; }
      else { x = n.x - 6; anchor = 'start'; }
      // בעברית "start" הוא ימין: הטקסט נמשך שמאלה מנקודת העוגן
      let y = n.y + n.h / 2 - 7;
      if (n.col === 3) { for (const p of placed) if (Math.abs(p - y) < 30) y = p + 30; placed.push(y); }
      const t = el('text', { x, y, 'text-anchor': n.col === 0 ? 'end' : 'start', direction: 'rtl', class: 'mf-label' + (mid ? ' mid' : '') });
      const short = { 'ביטוח לאומי ומס בריאות': 'ביטוח לאומי', 'רווח הון · 25%': 'רווח הון 25%', '0% · נקודות זיכוי': '0% זיכוי' };
      const t1 = el('tspan', { x, dy: 0, 'font-weight': 600 }); t1.textContent = compact && short[n.label] ? short[n.label] : n.label;
      const t2 = el('tspan', { x, dy: 15 }); t2.textContent = ils(n.value);
      t.append(t1, t2); gT.appendChild(t);
    });
    svg.append(gL, gN, gT);
  }

  /* ---------- טבלה ושורת סיכום ---------- */
  function table(r) {
    const rows = r.bands.map(b => [b.rate === 0 ? 'רכיב פירותי, 0% (נקודות זיכוי)' : 'רכיב פירותי, מדרגת ' + b.label, b.amt, b.it, b.ni, 0, b.sur, b.net]);
    if (r.G > 0.5) rows.push(['רווח הון, 25%', r.G, 0, 0, r.g.cap, r.g.sur, r.g.net]);
    rows.push(['סך הכול', r.S, r.it, r.ni, r.cap, r.sur, r.net]);
    $('#mf-table tbody').innerHTML = rows.map((x, i) =>
      `<tr${i === rows.length - 1 ? ' class="tot"' : ''}><td>${x[0]}</td>${x.slice(1).map(v => `<td>${nf(v)}</td>`).join('')}</tr>`).join('');
  }

  function update() {
    const S = +inS.value, p = +inP.value / 100, L = +inL.value;
    outS.textContent = ils(S); outP.textContent = Math.round(p * 100) + '%'; outL.textContent = L ? ils(L) : 'בלי משכורת';
    const r = compute(S, p, L);
    $('#mf-net').textContent = ils(r.net);
    $('#mf-tax').textContent = ils(r.tax);
    $('#mf-rate').textContent = S ? (100 * r.tax / S).toFixed(1) + '%' : '0%';
    const first = r.bands[0];
    let note = '';
    if (L > 0 && r.F > 0 && first) note = L < FREE
      ? `המשכורת (${ils(L)}) כבר משתמשת בחלק מנקודות הזיכוי, ולכן פחות מהרכיב הפירותי מכוסה בהן.`
      : `המשכורת (${ils(L)}) כבר תופסת את נקודות הזיכוי ואת המדרגות הנמוכות, ולכן הרכיב הפירותי מתחיל במדרגת ${first.label}.`;
    $('#mf-note').textContent = note; $('#mf-note').hidden = !note;
    draw(r); table(r);
  }

  /* ---------- טולטיפ ---------- */
  function showTip(e) {
    const t = e.target.closest('[data-tip]');
    if (!t) { tip.hidden = true; svg.classList.remove('hovering'); svg.querySelectorAll('.on').forEach(x => x.classList.remove('on')); return; }
    svg.querySelectorAll('.on').forEach(x => x.classList.remove('on'));
    t.classList.add('on'); svg.classList.add('hovering');
    tip.textContent = t.dataset.tip; tip.hidden = false;
    const box = root.querySelector('.mf-chart').getBoundingClientRect();
    let x = e.clientX - box.left, y = e.clientY - box.top + 18;
    tip.style.left = Math.max(4, Math.min(box.width - tip.offsetWidth - 4, x - tip.offsetWidth / 2)) + 'px';
    tip.style.top = y + 'px';
  }
  svg.addEventListener('pointermove', showTip);
  svg.addEventListener('pointerdown', showTip);
  svg.addEventListener('pointerleave', () => { tip.hidden = true; svg.classList.remove('hovering'); svg.querySelectorAll('.on').forEach(x => x.classList.remove('on')); });

  [inS, inP, inL].forEach(i => i.addEventListener('input', update));
  let rt; window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(update, 120); });
  update();
})();
