/* ==========================================================================
   app.js: the seven chapters of "the story of your shares"
   --------------------------------------------------------------------------
   Every figure reads one holding: Lara Brin (fictional) or the reader's own
   numbers. The switch in the masthead re-renders the whole essay.
   The reader's numbers live in this browser only (localStorage), through the
   same RSUData store as the rest of RSU Buddy. Nothing is sent anywhere.
   ========================================================================== */
(function () {
  'use strict';
  const E = window.StoryEngine, D = window.RSUData, M = window.RSUMarket;
  const LS = 'rsu-buddy-story-v1';
  const $ = s => document.querySelector(s);
  const $$ = s => Array.from(document.querySelectorAll(s));
  const NS = 'http://www.w3.org/2000/svg';

  /* ---------------- formatting ---------------- */
  const ILS = v => Math.round(v).toLocaleString('en-US') + ' ₪';
  const N0 = v => Math.round(v).toLocaleString('en-US');
  const PCT = x => Math.round(x * 100) + '%';
  const KM = v => { const a = Math.abs(v); if (a >= 1e6) return (v / 1e6).toFixed(a >= 1e7 ? 0 : 2).replace(/\.?0+$/, '') + ' מיליון ₪'; if (a >= 1e3) return Math.round(v / 1e3) + ' אלף ₪'; return ILS(v); };
  const AX = v => v >= 1e6 ? (v / 1e6).toFixed(v >= 1e7 ? 0 : 1).replace(/\.0$/, '') + 'M' : v >= 1e3 ? Math.round(v / 1e3) + 'K' : String(Math.round(v));
  const MONTHS = ['ינואר', 'פברואר', 'מרץ', 'אפריל', 'מאי', 'יוני', 'יולי', 'אוגוסט', 'ספטמבר', 'אוקטובר', 'נובמבר', 'דצמבר'];
  const monthName = ym => { const [y, m] = ym.split('-').map(Number); return MONTHS[m - 1] + ' ' + y; };
  const ymToNum = ym => { const [y, m] = ym.split('-').map(Number); return y + (m - 1) / 12; };
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const NOW = '2026-12';

  /* ---------------- state ---------------- */
  const LARA_SET = { labor: 0, points: 2.25, need1: 100000, needLater: 0 };
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(LS) || '{}') || {}; } catch (e) { saved = {}; }
  const st = {
    mode: 'lara',
    mine: Object.assign({ labor: 0, points: 2.25, need1: 100000, needLater: 0 }, saved.mine || {}),
    lara: Object.assign({}, LARA_SET),
    ch: {},
  };
  function store() { try { localStorage.setItem(LS, JSON.stringify({ mode: st.mode, mine: st.mine })); } catch (e) { /* private mode */ } }
  function mineData() { const d = D.load(); return d && !D.isExample(d) && d.grants.length ? d : null; }
  if (saved.mode === 'mine' && mineData()) st.mode = 'mine';

  const set = () => st[st.mode];
  function holding() {
    const d = st.mode === 'mine' ? (mineData() || D.EXAMPLE) : D.EXAMPLE;
    const L = D.labels(d), s = set();
    const grants = d.grants.map((g, i) => ({ label: L[i], date: g.date, shares: g.shares, fps: g.fps })).filter(g => g.shares > 0)
      .sort((a, b) => a.date.localeCompare(b.date));
    return { grants, price: d.price, fx: d.fx, labor: +s.labor || 0, points: s.points === '' || s.points == null ? 2.25 : +s.points };
  }
  const isLara = () => st.mode === 'lara';
  /* Lara is one woman; the reader is addressed in the plural. */
  const W = () => isLara()
    ? { name: 'לארה', her: 'שלה', has: 'מחזיקה', sells: 'מוכרת', needs: 'צריכה', whose: 'של לארה', at: 'אצל לארה', for: 'ללארה' }
    : { name: 'אתם', her: 'שלכם', has: 'מחזיקים', sells: 'מוכרים', needs: 'צריכים', whose: 'שלכם', at: 'אצלכם', for: 'לכם' };

  let H, BEST, FUT;   // the current holding, its cheapest even spread, the simulated futures (shared by all holdings)
  function compute() {
    H = holding();
    BEST = E.bestSpread(H);
    if (!FUT) FUT = E.futures(10, 2000, 11);
  }
  function bind(k, html) { $$(`[data-k="${k}"]`).forEach(el => { el.innerHTML = html; }); }

  /* Numbers with a percent sign inside Hebrew text: isolate them so "10%" never shows as "%10". */
  const PCT_RE = /(\d[\d,.]*%)/;
  function bidiFix(root) {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, { acceptNode: n =>
      n.parentNode.closest('svg, script, style, .bd, textarea') || !PCT_RE.test(n.nodeValue) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT });
    const nodes = []; while (walker.nextNode()) nodes.push(walker.currentNode);
    nodes.forEach(n => {
      const frag = document.createDocumentFragment();
      n.nodeValue.split(PCT_RE).forEach((part, i) => {
        if (!part) return;
        if (i % 2) { const b = document.createElement('span'); b.className = 'bd'; b.dir = 'ltr'; b.textContent = part; frag.appendChild(b); }
        else frag.appendChild(document.createTextNode(part));
      });
      n.parentNode.replaceChild(frag, n);
    });
  }
  new MutationObserver(muts => { muts.forEach(m => m.addedNodes.forEach(n => { if (n.nodeType === 1 && !n.closest('svg')) bidiFix(n); else if (n.nodeType === 3 && n.parentNode && !n.parentNode.closest('svg, .bd')) bidiFix(n.parentNode); })); })
    .observe(document.querySelector('main'), { childList: true, subtree: true });
  bidiFix(document.querySelector('main'));

  /* ---------------- tiny SVG helpers ---------------- */
  function svgEl(w, h, label) { return `<svg viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" xmlns="${NS}" role="img" aria-label="${esc(label || 'גרף')}">`; }
  /* o.anchor is visual: 'start' = the text's left edge sits at x, 'end' = its right edge does (also for RTL text). */
  const T = (x, y, txt, o = {}) => `<text x="${x}" y="${y}" font-size="${o.size || 12}" fill="${o.fill || '#4d473d'}" text-anchor="${o.dir === 'rtl' && o.anchor !== 'middle' && o.anchor ? (o.anchor === 'start' ? 'end' : 'start') : (o.anchor || 'middle')}" font-weight="${o.weight || 400}" direction="${o.dir || 'ltr'}"${o.halo ? ' stroke="#fffdf8" stroke-width="3.5" paint-order="stroke"' : ''}>${txt}</text>`;
  const widthOf = el => Math.max(280, Math.round(el.clientWidth || 600));
  const HATCH = (id, a, b) => `<pattern id="${id}" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="6" height="6" fill="${b || 'none'}"/><line x1="0" y1="0" x2="0" y2="6" stroke="${a}" stroke-width="2.5"/></pattern>`;
  const C = { fruit: '#c99a22', capital: '#35649f', tax: '#9f3428', fund: '#00897b', ink: '#1f1c17', ink2: '#4d473d', ink3: '#7a7264', rule: '#d9d0bd', rule2: '#e8e1d2', salary: '#a59c8a', paper: '#f7f3ea', card: '#fffdf8', band: '#cfc6b4', band2: '#b3a990' };

  /* ======================================================================
     Masthead, headline and the opening guess
     ====================================================================== */
  function renderTop() {
    const w = W(), n = E.total(H), V = E.grossValue(H);
    bind('whoseShort', w.whose);
    bind('mastGross', ILS(V));
    bind('mastNet', ILS(BEST.best.total.net));
    bind('headline', isLara()
      ? `לארה מחזיקה ${N0(n)} מניות של גוגל, בשווי ${ILS(V)}. כמה מזה באמת שלה?`
      : `אתם מחזיקים ${N0(n)} מניות של גוגל, בשווי ${ILS(V)}. כמה מזה באמת שלכם?`);
    bind('byline', isLara()
      ? 'מתחילים עם <a href="/lara/">לארה ברין</a>, דמות בדויה שעבדה בגוגל 11 שנים ועזבה במרץ 2026. בכל רגע אפשר לעבור למספרים שלכם בכפתור שלמעלה. הם נשמרים רק בדפדפן הזה ולא נשלחים לשום מקום.'
      : 'אתם רואים עכשיו את המספרים שלכם. הם נשמרים רק בדפדפן הזה ולא נשלחים לשום מקום. <a href="#" data-open="drawer">לעריכה</a> · <a href="#" data-mode-link="lara">חזרה ללארה</a>');
    $$('.switch button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.mode === st.mode)));
    bind('yoursKicker', isLara() ? 'עד כאן המספרים של לארה' : 'אלה המספרים שלכם');
    bind('yoursText', isLara()
      ? 'כל גרף בסיפור הזה יכול להתחלף למניות שלכם: מספיקים תאריך, כמות ומחיר לכל הענקה. הכל נשאר בדפדפן הזה, ואין הרשמה.'
      : 'כל הגרפים, למעלה ולמטה, מחושבים עכשיו מההענקות שלכם. אפשר לתקן אותן בכל רגע.');
    $('#yours .btn').textContent = isLara() ? 'להזין את ההענקות שלי' : 'לערוך את ההענקות';
    renderGuess();
  }

  function renderGuess() {
    const g = +$('#guessIn').value / 100, V = E.grossValue(H);
    $('#guessOut').textContent = Math.round(g * 100) + '%';
    if ($('#guessReveal').hidden) return;
    const one = E.planEqual(H, 1).total, best = BEST.best;
    const el = $('#guessChart'), Wd = widthOf(el), Hh = 128, x0 = 8, x1 = Wd - 8;
    let s = svgEl(Wd, Hh, 'השוואת נטו מול הניחוש');
    const xr = v => x1 - (x1 - x0) * v / V;   // right to left, like the text
    const row = (y, net, label, col) => {
      s += `<rect x="${xr(net)}" y="${y}" width="${x1 - xr(net)}" height="18" fill="${col}" rx="2"/>`;
      s += `<rect x="${x0}" y="${y}" width="${Math.max(0, xr(net) - x0 - 2)}" height="18" fill="${C.tax}" opacity=".85" rx="2"/>`;
      s += T(x1, y - 5, label, { anchor: 'end', dir: 'rtl', size: 12.5, fill: C.ink, weight: 600 });
      s += T(x1 - 4, y + 13, PCT(net / V), { anchor: 'end', size: 12, fill: '#fff', weight: 700 });
      s += T(x0 + 4, y + 13, 'מס ' + PCT(1 - net / V), { anchor: 'start', dir: 'rtl', size: 11.5, fill: '#fff', weight: 600 });
    };
    row(22, one.net, `מוכרים הכל בבת אחת: ${ILS(one.net)} נטו`, C.ink);
    row(72, best.total.net, `מפזרים על ${best.N} שנים: ${ILS(best.total.net)} נטו`, C.ink);
    const gx = xr(g * V);
    s += `<line x1="${gx}" x2="${gx}" y1="12" y2="${Hh - 18}" stroke="${C.fruit}" stroke-width="2.5" stroke-dasharray="5 3"/>`;
    s += T(gx, Hh - 4, `הניחוש: ${Math.round(g * 100)}%`, { size: 12, fill: C.ink, weight: 700, dir: 'rtl', halo: true });
    s += '</svg>';
    el.innerHTML = s;
    const diff = best.total.net - one.net, w = W();
    const closest = Math.abs(g * V - best.total.net) < V * 0.03 ? 'קרוב מאוד. ' : g * V > best.total.net ? 'קצת אופטימי. ' : 'פסימי מדי. ';
    bind('guessText', `${closest}${isLara() ? 'אם לארה מוכרת' : 'אם מוכרים'} הכל בשנה אחת, נשארים ${ILS(one.net)}, כלומר ${PCT(one.net / V)} מהשווי. ` +
      `אם ${isLara() ? 'היא מפזרת' : 'מפזרים'} את המכירה על ${best.N} שנים, נשארים ${ILS(best.total.net)}. ` +
      (diff > 500 ? `<b>ההבדל, ${ILS(diff)}, הוא רק עניין של תזמון ושל בחירת ההענקות.</b> שבעת הפרקים הבאים מסבירים מאיפה הוא בא, ומה עוד חשוב יותר ממנו.` : 'כאן התזמון כמעט לא משנה, אבל שבעת הפרקים מסבירים למה, ומה כן חשוב.') +
      ` <span class="note">במחיר של ${H.price}$ ושער של ${H.fx} ₪, לפי חוקי המס של 2026.</span>`);
  }

  /* ======================================================================
     Chapter 1: one share, two parts
     ====================================================================== */
  function renderCh1() {
    const c = st.ch;
    if (c.price1 == null) c.price1 = Math.min(500, Math.max(100, Math.round(H.price / 5) * 5));
    if (c.sel1 == null || c.sel1 >= H.grants.length) c.sel1 = 0;
    $('#price1').value = c.price1; $('#price1Out').textContent = c.price1 + '$';
    const P = c.price1 * H.fx, gs = H.grants, el = $('#chart1');
    const Wd = widthOf(el), Hh = 230, x0 = 34, x1 = Wd - 4, y0 = 26, y1 = Hh - 28;
    const n = gs.length, bw = (x1 - x0) / n, w = Math.min(46, bw * 0.72);
    let s = svgEl(Wd, Hh, 'רכיב פירותי ורווח הון בכל הענקה');
    [0, .25, .5, .75, 1].forEach(v => { const y = y1 - (y1 - y0) * v; s += `<line x1="${x0}" x2="${x1}" y1="${y}" y2="${y}" stroke="${C.rule2}"/>` + T(x0 - 5, y + 4, v * 100 + '%', { anchor: 'end', size: 11, fill: C.ink3 }); });
    gs.forEach((g, i) => {
      const r = Math.min(g.fps, P) / P, cx = x0 + bw * i + bw / 2, yF = y1 - (y1 - y0) * r, sel = i === c.sel1;
      s += `<g class="bar1" data-i="${i}" style="cursor:pointer" tabindex="0" role="button" aria-label="הענקת ${g.label}" aria-pressed="${sel}"><rect x="${cx - bw / 2}" y="${y0 - 20}" width="${bw}" height="${y1 - y0 + 44}" fill="transparent"/>`;
      s += `<rect x="${cx - w / 2}" y="${y0}" width="${w}" height="${Math.max(0, yF - y0 - 1)}" fill="${C.capital}" opacity="${sel ? 1 : .55}" rx="3"/>`;
      s += `<rect x="${cx - w / 2}" y="${yF + 1}" width="${w}" height="${Math.max(0, y1 - yF - 1)}" fill="${C.fruit}" opacity="${sel ? 1 : .55}" rx="3"/>`;
      if (sel) s += `<rect x="${cx - w / 2 - 3}" y="${y0 - 3}" width="${w + 6}" height="${y1 - y0 + 6}" fill="none" stroke="${C.ink}" stroke-width="1.5" rx="4"/>`;
      s += T(cx, y1 + 16, n > 8 && Wd < 480 ? "'" + g.label.slice(-2) : g.label, { size: 11, fill: sel ? C.ink : C.ink3, weight: sel ? 700 : 400 });
      if (sel) s += T(cx, y0 - 8, PCT(r), { size: 12, weight: 700, fill: C.ink, halo: true });
      s += `<title>${g.label}: רכיב פירותי ${PCT(r)}, רווח הון ${PCT(1 - r)}</title></g>`;
    });
    s += '</svg>';
    el.innerHTML = s;
    el.querySelectorAll('.bar1').forEach(b => {
      b.addEventListener('click', () => { c.sel1 = +b.dataset.i; renderCh1(); });
      b.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); c.sel1 = +b.dataset.i; renderCh1(); el.querySelector(`.bar1[data-i="${c.sel1}"]`).focus(); } });
    });
    const g = gs[c.sel1], fr = Math.min(g.fps, P), cap = P - fr;
    const other = gs[c.sel1 === n - 1 ? 0 : n - 1];
    const ofr = Math.min(other.fps, P);
    $('#read1').innerHTML = `מניה מהענקת <b>${g.label}</b> שווה במחיר הזה <b>${ILS(P)}</b>: <span class="c-fruit">רכיב פירותי ${ILS(fr)}</span> (${PCT(fr / P)}) ו<span class="c-capital">רווח הון ${ILS(cap)}</span> (${PCT(cap / P)}).` +
      (n > 1 ? ` במניה מהענקת ${other.label} הרכיב הפירותי הוא ${ILS(ofr)}, כלומר ${PCT(ofr / P)}.` : '') +
      (fr >= P - 0.5 ? ' <b>במחיר הזה המניה שווה פחות מביום ההענקה, ולכן כולה נחשבת רכיב פירותי.</b>' : '');
  }

  /* ======================================================================
     Chapter 2: the 24-month clock
     ====================================================================== */
  function sliderMonth(v) { return E.addMonths(NOW, +v); }
  function renderCh2() {
    const c = st.ch, gs = H.grants, el = $('#chart2');
    if (c.date2 == null) c.date2 = 0;
    $('#date2').value = c.date2;
    const sale = sliderMonth(c.date2);
    $('#date2Out').textContent = monthName(sale);
    const first = ymToNum(gs[0].date) - 0.3, last = Math.max(ymToNum(E.addMonths(NOW, 24)), ymToNum(E.addMonths(gs[gs.length - 1].date, 24))) + 0.4;
    const Wd = widthOf(el), rowH = Math.max(13, Math.min(20, 220 / gs.length)), x0 = 40, x1 = Wd - 6, y0 = 26;
    const Hh = y0 + rowH * gs.length + 26;
    const x = t => x0 + (x1 - x0) * (t - first) / (last - first);
    let s = svgEl(Wd, Hh, 'ציר הזמן של 24 החודשים לכל הענקה') + `<defs>${HATCH('h2', '#b8ad97', C.card)}</defs>`;
    for (let yr = Math.ceil(first); yr <= last; yr++) {
      if ((yr % 2 && Wd < 520) || yr < first) continue;
      s += `<line x1="${x(yr)}" x2="${x(yr)}" y1="${y0 - 4}" y2="${Hh - 22}" stroke="${C.rule2}"/>` + T(x(yr), Hh - 8, yr, { size: 11, fill: C.ink3 });
    }
    const saleT = ymToNum(sale);
    let okShares = 0, waitShares = 0;
    gs.forEach((g, i) => {
      const y = y0 + i * rowH, gT = ymToNum(g.date), eT = ymToNum(E.addMonths(g.date, 24)), ok = eT <= saleT;
      if (ok) okShares += g.shares; else waitShares += g.shares;
      const hh = rowH - 5;
      s += `<rect x="${x(gT)}" y="${y}" width="${x(eT) - x(gT)}" height="${hh}" fill="url(#h2)" stroke="#b8ad97" stroke-width=".8" rx="2"/>`;
      s += `<rect x="${x(eT) + 1}" y="${y + hh / 2 - 1.5}" width="${Math.max(0, x1 - x(eT) - 1)}" height="3" fill="${ok ? C.ink : C.band}" rx="1.5"/>`;
      s += `<circle cx="${x(eT)}" cy="${y + hh / 2}" r="3.5" fill="${ok ? C.ink : C.card}" stroke="${C.ink}" stroke-width="1.2"/>`;
      s += T(x0 - 6, y + hh - 2, g.label, { anchor: 'end', size: 10.5, fill: ok ? C.ink : C.ink3, weight: ok ? 600 : 400 });
      s += `<title>הענקת ${g.label}: ${N0(g.shares)} מניות, במסלול ההוני מ${monthName(E.addMonths(g.date, 24))}</title>`;
    });
    const sx = x(saleT);
    s += `<line x1="${sx}" x2="${sx}" y1="${y0 - 14}" y2="${Hh - 22}" stroke="${C.tax}" stroke-width="2"/>`;
    s += T(Math.min(Math.max(sx, 60), x1 - 50), 12, 'מועד המכירה', { size: 11.5, fill: C.tax, weight: 700, dir: 'rtl', halo: true });
    s += '</svg>';
    el.innerHTML = s;
    const tot = okShares + waitShares;
    $('#read2').innerHTML = waitShares > 0
      ? `ב${monthName(sale)}: <b>${N0(okShares)} מניות</b> (${PCT(okShares / tot)}) כבר במסלול ההוני, ו-<b>${N0(waitShares)}</b> עוד מחכות. מכירה שלהן עכשיו תמוסה כולה כמו משכורת.`
      : `ב${monthName(sale)}: <b>כל ${N0(tot)} המניות</b> כבר עברו 24 חודשים ונמכרות במסלול ההוני.`;
    renderCompare2();
  }
  /** What waiting is worth for the youngest grant, at two salary levels. */
  function renderCompare2() {
    const g = H.grants[H.grants.length - 1], P = H.price * H.fx, val = g.shares * P;
    const fr = g.shares * Math.min(g.fps, P);
    const cases = isLara() ? [['בלי משכורת, כמו לארה', 0], ['עם משכורת של 360 אלף ₪', 360000]]
      : H.labor > 0 ? [[`עם המשכורת שלכם (${KM(H.labor)})`, H.labor], ['בשנה בלי משכורת', 0]] : [['בלי משכורת, כמו שהזנתם', 0], ['עם משכורת של 360 אלף ₪', 360000]];
    const rows = cases.map(([title, L]) => {
      const before = E.saleTax(val, 0, L, H.points).total, after = E.saleTax(fr, val - fr, L, H.points).total;
      return { title, L, before, after, save: before - after };
    });
    st.ch.cmp2 = { g, val, rows };
    $('#cmp2').innerHTML = `<p class="note" style="grid-column:1/-1;margin:0">מה ההמתנה שווה ל-${N0(g.shares)} המניות של הענקת ${g.label} (שוות ${ILS(val)}, במסלול ההוני מ${monthName(E.addMonths(g.date, 24))}):</p>` +
      rows.map(r => `<div><h4>${r.title}</h4><div class="row"><span>מכירה לפני 24 חודשים</span><b>${ILS(r.before)}</b></div><div class="row"><span>מכירה אחרי</span><b>${ILS(r.after)}</b></div>` +
        `<div class="row save"><span>${r.save >= 0 ? 'ההמתנה חוסכת' : 'ההמתנה עולה'}</span><b>${ILS(Math.abs(r.save))}</b></div></div>`).join('');
    const hi = rows.find(r => r.L > 0), lo = rows.find(r => r.L === 0);
    let t = '';
    if (hi) t += `עם משכורת של ${KM(hi.L)}, ההמתנה חוסכת ${ILS(hi.save)} על המניות האלה, שהם ${PCT(hi.save / val)} מהשווי שלהן: לפני 24 חודשים גם רווח ההון ממוסה במדרגה הגבוהה ובביטוח לאומי, במקום 25%. `;
    if (lo && lo.save < 0) t += `${isLara() ? 'ללארה, שאין לה משכורת' : 'בשנה בלי משכורת'}, התמונה הפוכה: המכירה כולה נכנסת למדרגות שזולות מ-25%, ולכן מכירה מוקדמת אפילו זולה ב-${ILS(-lo.save)}. זה מצב לא שכיח, וכדאי לבדוק אותו עם רואה חשבון לפני שמסתמכים עליו.`;
    else if (lo) t += `גם בשנה בלי משכורת ההמתנה חוסכת ${ILS(lo.save)}.`;
    bind('ch2After', t);
  }

  /* ======================================================================
     Chapter 3: the bracket staircase
     ====================================================================== */
  function renderCh3() {
    const c = st.ch, el = $('#chart3');
    const totalFruit = E.fruitTotal(H);
    const maxF = Math.max(100000, Math.ceil(totalFruit / 10000) * 10000);
    if (c.sal3 == null) c.sal3 = H.labor;
    if (c.fruit3 == null) c.fruit3 = Math.min(maxF, Math.round(totalFruit / Math.max(1, BEST.best.N) / 1000) * 1000);
    const salOpts = [];
    if (isLara()) salOpts.push(['בלי משכורת, כמו לארה', 0], ['משכורת של 360 אלף ₪', 360000]);
    else { salOpts.push([`המשכורת שלכם (${KM(H.labor)})`, H.labor]); if (H.labor !== 0) salOpts.push(['בלי משכורת', 0]); if (H.labor !== 360000) salOpts.push(['משכורת של 360 אלף ₪', 360000]); }
    $('#sal3').innerHTML = salOpts.map(([t, v]) => `<button type="button" data-v="${v}" aria-pressed="${v === c.sal3}">${t}</button>`).join('');
    $('#sal3').querySelectorAll('button').forEach(b => b.addEventListener('click', () => { c.sal3 = +b.dataset.v; renderCh3(); }));
    const fr = $('#fruit3'); fr.max = maxF; fr.step = 1000; fr.value = c.fruit3;
    $('#fruit3Out').textContent = ILS(c.fruit3);
    const L = c.sal3, F = c.fruit3, cc = E.creditCovered(H.points);
    const xMax = Math.max(330000, (L + F) * 1.12, 250000);
    const Wd = widthOf(el), Hh = 220, x0 = 6, x1 = Wd - 34, y0 = 22, y1 = Hh - 26;
    const x = v => x1 - (x1 - x0) * Math.min(v, xMax) / xMax, y = r => y1 - (y1 - y0) * r / 0.5;   // income grows right to left
    let s = svgEl(Wd, Hh, 'מדרגות המס והרכיב הפירותי') + `<defs>${HATCH('h3', '#7a7264', '')}</defs>`;
    [0.1, 0.2, 0.3, 0.4, 0.5].forEach(r => { s += `<line x1="${x0}" x2="${x1}" y1="${y(r)}" y2="${y(r)}" stroke="${C.rule2}"/>` + T(x1 + 5, y(r) + 4, r * 100 + '%', { anchor: 'start', size: 10.5, fill: C.ink3 }); });
    const box = (u, v, rate, fill, op = 1) => { if (v > u) s += `<rect x="${x(v) + 1}" y="${y(rate)}" width="${Math.max(0, x(u) - x(v) - 1)}" height="${y1 - y(rate)}" fill="${fill}" opacity="${op}"/>`; };
    let lo = 0;
    for (const [hi, rate] of E.TAX.brackets) {
      const a = lo, b = Math.min(hi, xMax);
      if (a >= xMax) break;
      box(a, b, rate, '#efe9dc');
      const seg = (p, q, fill, op) => box(Math.max(a, p), Math.min(b, q), rate, fill, op);
      seg(0, L, C.salary); seg(L, L + F, C.fruit); seg(0, cc, 'url(#h3)', 0.55);
      if (Math.abs(x(a) - x(b)) > 26) s += T((x(a) + x(b)) / 2, y(rate) - 5, Math.round(rate * 100) + '%', { size: 11.5, fill: C.ink, weight: 700 });
      lo = hi;
    }
    const step = xMax > 600000 ? 200000 : xMax > 300000 ? 100000 : 50000;
    for (let v = 0; v <= xMax; v += step) s += T(x(v), y1 + 15, AX(v), { size: 10.5, fill: C.ink3 });
    s += `<line x1="${x0}" x2="${x1}" y1="${y1}" y2="${y1}" stroke="${C.ink3}"/>`;
    if (L + F > xMax) s += T(x0 + 2, y0, '←', { size: 14, fill: C.ink });
    s += T(x1, 10, '← הכנסה מעבודה בשנה, ₪', { anchor: 'end', size: 10.5, fill: C.ink3, dir: 'rtl' });
    s += '</svg>';
    el.innerHTML = s;
    const it = E.incomeTax(L + F, H.points) - E.incomeTax(L, H.points), ni = E.TAX.niRate * Math.min(F, E.TAX.niYearCap);
    const marg = (E.incomeTax(L + F + 1000, H.points) - E.incomeTax(L + F, H.points)) + E.TAX.niRate * 1000;
    $('#read3').innerHTML = F <= 0 ? 'הזיזו את המחוון כדי למכור רכיב פירותי.' :
      `רכיב פירותי של <b>${ILS(F)}</b>${L ? ` על משכורת של ${ILS(L)}` : ''}: מס הכנסה <b>${ILS(it)}</b> (${PCT(it / F)} ממנו), ועוד ביטוח לאומי ומס בריאות של ${ILS(ni)}. ` +
      `כל 1,000 ₪ נוספים יעלו עכשיו <b>${ILS(marg)}</b>.`;
    bind('ch3Credits', `נקודות הזיכוי מכסות את המס על ההכנסה הראשונה של כל שנה: עם ${H.points} נקודות, בערך <b>${ILS(cc)}</b>. מה שלא נוצל השנה לא עובר לשנה הבאה.`);
  }

  /* ======================================================================
     Chapter 4: the surtax cliff
     ====================================================================== */
  function renderCh4() {
    const c = st.ch, el = $('#chart4'), V = E.grossValue(H), left = H.grants.map(g => g.shares), m = '2027-07';
    const Vel = E.eligibleValue(H, left, m, 'blend');
    // up to everything; beyond the shares already in the capital track, the young ones join (taxed as salary)
    if (c.sale4 == null) c.sale4 = V;
    c.sale4 = Math.min(c.sale4, V);
    const sl = $('#sale4'); sl.max = Math.ceil(V / 1000) * 1000; sl.step = 1000; sl.value = c.sale4;
    $('#sale4Out').textContent = ILS(c.sale4);
    const r = E.evaluate(H, left, Math.min(c.sale4, V), m, c.sale4 > Vel + 1 ? 'all' : 'blend'), L = H.labor, Th = E.TAX.surtaxThreshold;
    const total = L + r.F + r.G, xMax = Math.max(Th * 1.35, total * 1.06);
    const Wd = widthOf(el), Hh = 110, x0 = 6, x1 = Wd - 6, yb = 40, bh = 30;
    const x = v => x1 - (x1 - x0) * v / xMax;   // income grows from right to left, like the Hebrew text
    let s = svgEl(Wd, Hh, 'סך ההכנסה מול סף מס היסף') + `<defs>${HATCH('h4', C.tax, '#f0d6cf')}</defs>`;
    let at = 0;
    const seg = (v, fill, label) => { if (v <= 0) return; s += `<rect x="${x(at + v) + 1}" y="${yb}" width="${Math.max(0, x(at) - x(at + v) - 1)}" height="${bh}" fill="${fill}"><title>${label}: ${ILS(v)}</title></rect>`; at += v; };
    seg(L, C.salary, 'משכורת'); seg(r.F, C.fruit, 'רכיב פירותי'); seg(r.G, C.capital, 'רווח הון');
    if (total > Th) s += `<rect x="${x(total)}" y="${yb - 6}" width="${x(Th) - x(total)}" height="${bh + 12}" fill="url(#h4)" opacity=".9"/>`;
    s += `<line x1="${x(Th)}" x2="${x(Th)}" y1="${yb - 16}" y2="${yb + bh + 10}" stroke="${C.tax}" stroke-width="2"/>`;
    s += T(x(Th), yb - 22, 'סף מס יסף: ' + ILS(Th), { size: 11.5, weight: 700, fill: C.tax, dir: 'rtl', halo: true, anchor: x(Th) < 120 ? 'start' : 'middle' });
    s += T(x(total), yb + bh + 24, ILS(total), { size: 11.5, weight: 700, fill: C.ink, halo: true, anchor: x(total) < 50 ? 'start' : 'middle' });
    s += '</svg>';
    el.innerHTML = s;
    const room = Math.max(0, Th - L);
    $('#read4').innerHTML = `מכירה של <b>${ILS(r.S)}</b> ברוטו ב-2027${L ? `, על משכורת של ${ILS(L)}` : ''}: סך ההכנסה ${ILS(total)}. ` +
      (r.tax.surtax > 0 ? `מעל הסף ב-${ILS(total - Th)}, ולכן <b>מס יסף של ${ILS(r.tax.surtax)}</b>.` : `מתחת לסף, <b>בלי מס יסף</b>.`) +
      (c.sale4 > Vel + 1 ? ` המכירה כוללת מניות שעוד לא עברו 24 חודשים, והן ממוסות כמו משכורת.` : '') +
      ` כל המס על המכירה: ${ILS(r.tax.total)} (${PCT(r.S ? r.tax.total / r.S : 0)}).`;
    const one = E.planEqual(H, 1).total, two = E.planEqual(H, 2).total;
    bind('ch4After', one.surtax > 0
      ? `${isLara() ? 'אם לארה מוכרת' : 'אם מוכרים'} הכל בשנה אחת, מס היסף לבדו הוא ${ILS(one.surtax)}, ועוד ${ILS(one.fruitTax - BEST.best.total.fruitTax)} של מס הכנסה בגלל המדרגות הגבוהות (פרק 3). ${two.surtax > 0 ? `גם בשתי שנים עוד משלמים ${ILS(two.surtax)} מס יסף.` : 'בשתי שנים מס היסף כבר נעלם.'} מס היסף הוא חלק קטן מהסיפור, אבל הוא גם החלק שהכי קל להימנע ממנו.`
      : `${isLara() ? 'לארה לא מגיעה' : 'אתם לא מגיעים'} לסף גם אם ${isLara() ? 'היא מוכרת' : 'מוכרים'} הכל בשנה אחת, כך שמס יסף לא רלוונטי ${W().for} כרגע. זה משתנה כשהמחיר עולה או כשיש משכורת גבוהה.`);
    bind('ch4Take', L >= Th ? 'כשהמשכורת לבדה מעל הסף, כל מכירה משלמת מס יסף.' : `${isLara() ? 'ללארה' : 'לכם'}, עד כ-${KM(room)} של מכירה ברוטו בשנה, ${L ? 'יחד עם המשכורת, ' : ''}בלי מס יסף.`);
  }

  /* ======================================================================
     Chapter 5: the order of the lots
     ====================================================================== */
  const STRAT = { oldest: 'הישנות קודם', newest: 'החדשות קודם', blend: 'תערובת לפי הממוצע' };
  function renderCh5() {
    const c = st.ch, el = $('#chart5');
    if (c.need5 == null) c.need5 = isLara() ? 200000 : Math.min(400000, Math.max(50000, Math.round((set().need1 || 100000) / 10000) * 10000));
    if (!c.strat5) c.strat5 = 'blend';
    $('#need5').value = c.need5; $('#need5Out').textContent = ILS(c.need5);
    $$('#strat5 button').forEach(b => b.setAttribute('aria-checked', String(b.dataset.s === c.strat5)));
    const plans = {}; for (const k of Object.keys(STRAT)) plans[k] = E.planNeed(H, c.need5, k);
    const p = plans[c.strat5], rows = p.rows;
    const L = H.labor, cc = Math.max(0, E.creditCovered(H.points) - L), b14 = Math.max(0, 120720 - L), b20 = Math.max(0, 228000 - L);
    const maxF = Math.max(...Object.values(plans).flatMap(q => q.rows.map(r => r.F)), 1);
    const yMax = Math.max(maxF * 1.12, Math.min(b14, maxF * 1.6) || maxF * 1.12, cc * 1.15);
    const Wd = widthOf(el), Hh = 210, x0 = 40, x1 = Wd - 6, y0 = 14, y1 = Hh - 26;
    const n = Math.max(rows.length, 1), bw = (x1 - x0) / n, w = Math.min(40, bw * 0.66);
    const y = v => y1 - (y1 - y0) * Math.min(v, yMax) / yMax;
    let s = svgEl(Wd, Hh, 'רכיב פירותי בכל שנה');
    const tick = yMax > 300000 ? 100000 : yMax > 120000 ? 50000 : 20000;
    for (let v = 0; v <= yMax; v += tick) s += `<line x1="${x0}" x2="${x1}" y1="${y(v)}" y2="${y(v)}" stroke="${C.rule2}"/>` + T(x0 - 5, y(v) + 4, AX(v), { anchor: 'end', size: 10.5, fill: C.ink3 });
    rows.forEach((r, i) => {
      const cx = x0 + bw * i + bw / 2;
      s += `<rect x="${cx - w / 2}" y="${y(r.F)}" width="${w}" height="${Math.max(0, y1 - y(r.F))}" fill="${C.fruit}" rx="3"><title>${r.year}: רכיב פירותי ${ILS(r.F)}, מס הכנסה עליו ${ILS(r.tax.fruitTax)}</title></rect>`;
      if (r.tax.fruitTax > 50) s += T(cx, y(r.F) - 5, AX(r.tax.fruitTax), { size: 10.5, fill: C.tax, weight: 700 });
      s += T(cx, y1 + 15, n > 8 && Wd < 480 ? "'" + String(r.year).slice(-2) : r.year, { size: 10.5, fill: C.ink3 });
    });
    if (cc > 0 && cc < yMax) s += `<line x1="${x0}" x2="${x1}" y1="${y(cc)}" y2="${y(cc)}" stroke="${C.ink3}" stroke-width="1.6" stroke-dasharray="5 4"/>`;
    if (b14 > 0 && b14 < yMax) s += `<line x1="${x0}" x2="${x1}" y1="${y(b14)}" y2="${y(b14)}" stroke="${C.tax}" stroke-width="1.6" stroke-dasharray="2 3"/>`;
    s += '</svg>';
    el.innerHTML = s;
    const best = Object.keys(STRAT).reduce((a, k) => plans[k].total.tax < plans[a].total.tax ? k : a, 'blend');
    $('#tab5').innerHTML = `<tr><th>סדר</th><th class="n">שנים</th><th class="n">מס על הרכיב הפירותי</th><th class="n">כל המס</th></tr>` +
      Object.keys(STRAT).map(k => `<tr class="${k === c.strat5 ? 'on' : ''}"><td>${STRAT[k]}${k === best ? ' ✓' : ''}</td><td class="n">${plans[k].rows.length}</td><td class="n">${ILS(plans[k].total.fruitTax)}</td><td class="n">${ILS(plans[k].total.tax)}</td></tr>`).join('');
    bind('ch5Intro', `הנה הנקודה שרוב האנשים מפספסים. סך הרכיב הפירותי של כל המניות קבוע: ${W().at} <b>${ILS(E.fruitTotal(H))}</b>. בסוף ממסים את כולו. מה שבשליטתכם הוא באיזו שנה כל חלק ממנו נכנס, וזה נקבע לפי ההענקות שמהן מוכרים בכל פעם.`);
    const diffs = Object.keys(STRAT).map(k => plans[k].total.tax), spread = Math.max(...diffs) - Math.min(...diffs);
    let t = `כשמוכרים ${ILS(c.need5)} נטו בכל שנה, ההפרש בין הסדר הזול ליקר הוא <b>${ILS(spread)}</b>. `;
    if (spread < 300) t += L > 0 ? 'כאן הסדר כמעט לא משנה: עם משכורת, כל הרכיב הפירותי נכנס לאותה מדרגה בכל שנה. אז מה שמשנה הוא באילו שנים מוכרים, למשל בשנה בלי משכורת (פרק 3).' : 'בסכום הזה כל שנה ממילא נשארת במדרגות הזולות, אז הסדר לא משנה. נסו סכום גדול יותר.';
    const bf = plans.blend.rows.slice(0, -1).map(r => r.F).filter(f => f > 0);
    const even = bf.length < 2 || Math.max(...bf) / Math.min(...bf) < 1.15;
    if (spread < 300) { /* said above */ }
    else if (L >= E.TAX.fruitCeiling) t += 'עם משכורת מעל סוף מדרגת 20%, הרכיב הפירותי נכנס ממילא למדרגה של 31% ומעלה. לכן הכלל של המחשבון לא מחלק אותו שווה כאן: הוא מוכר קודם את ההענקות שהרכיב הפירותי בהן קטן, ודוחה את השאר לשנים שאולי יהיו בלי משכורת. ההפרש בין הסדרים קטן; שנה בלי משכורת תשנה הרבה יותר (פרק 3).';
    else if (best === 'blend' && even) t += 'התערובת לפי הממוצע היא הזולה כאן, כי היא שומרת את הרכיב הפירותי שווה בכל שנה ולא נותנת לו לטפס למדרגה הבאה.';
    else if (best === 'blend') t += 'התערובת לפי הממוצע היא הזולה כאן.';
    else t += `כאן דווקא "${STRAT[best]}" זולה מעט יותר, בגלל השנה האחרונה, הקטנה. התערובת לא תמיד הזולה ביותר, אבל היא תמיד קרובה, ולא דורשת לדעת מראש כמה שנים תמכרו.`;
    bind('ch5After', t);
  }

  /* ======================================================================
     Chapter 6: one stock versus the world
     ====================================================================== */
  let DRAW;
  function drawdown() {
    if (DRAW) return DRAW;
    let peak = -1, peakM = null, worst = { d: 0 };
    for (let ym = M.START; ym <= M.END; ym = E.addMonths(ym, 1)) {
      const p = M.priceAt(ym);
      if (p > peak) { peak = p; peakM = ym; }
      const d = 1 - p / peak;
      if (d > worst.d) worst = { d, from: peakM, to: ym, peak };
    }
    let back = null;
    for (let ym = worst.to; ym <= M.END; ym = E.addMonths(ym, 1)) if (M.priceAt(ym) >= worst.peak) { back = ym; break; }
    // realized volatility of monthly closes, for an honest cross-check of the 34% implied figure
    const r = []; let prev = M.priceAt(M.START);
    for (let ym = E.addMonths(M.START, 1); ym <= M.END; ym = E.addMonths(ym, 1)) { const p = M.priceAt(ym); r.push(Math.log(p / prev)); prev = p; }
    const mean = r.reduce((a, b) => a + b, 0) / r.length;
    const vol = Math.sqrt(r.reduce((a, b) => a + (b - mean) ** 2, 0) / (r.length - 1) * 12);
    DRAW = Object.assign(worst, { back, vol });
    return DRAW;
  }
  function fanStats(k) {
    const base = BEST.best.total.net, yrs = FUT.years, q = [];
    for (let t = 0; t <= yrs; t++) {
      const v = FUT.g.map((g, p) => base * (k * g[t] + (1 - k) * FUT.f[p][t])).sort((a, b) => a - b);
      q.push({ p10: E.quantile(v, .1), p25: E.quantile(v, .25), p50: E.quantile(v, .5), p75: E.quantile(v, .75), p90: E.quantile(v, .9), below: v.filter(x => x < base).length / v.length });
    }
    return q;
  }
  function renderCh6() {
    const c = st.ch, el = $('#chart6');
    if (c.keep6 == null) c.keep6 = 100;
    $('#keep6').value = c.keep6; $('#keep6Out').textContent = c.keep6 + '%';
    const k = c.keep6 / 100, q = fanStats(k), qa = fanStats(1), base = BEST.best.total.net;
    const yMax = Math.max(...qa.map(v => v.p90)) * 1.04;
    const Wd = widthOf(el), Hh = 250, x0 = 44, x1 = Wd - 8, y0 = 12, y1 = Hh - 26, yrs = FUT.years;
    const x = t => x0 + (x1 - x0) * t / yrs, y = v => y1 - (y1 - y0) * v / yMax;
    let s = svgEl(Wd, Hh, 'טווח השווי לאורך 10 שנים, מדומה');
    const tick = yMax > 6e6 ? 2e6 : yMax > 3e6 ? 1e6 : 5e5;
    for (let v = 0; v <= yMax; v += tick) s += `<line x1="${x0}" x2="${x1}" y1="${y(v)}" y2="${y(v)}" stroke="${C.rule2}"/>` + T(x0 - 5, y(v) + 4, AX(v), { anchor: 'end', size: 10.5, fill: C.ink3 });
    for (let t = 0; t <= yrs; t += (Wd < 480 ? 2 : 1)) s += T(x(t), y1 + 15, 2026 + t, { size: 10.5, fill: C.ink3 });
    const area = (a, b) => 'M' + q.map((v, t) => `${x(t)},${y(v[a])}`).join('L') + 'L' + q.slice().reverse().map((v, i) => `${x(yrs - i)},${y(v[b])}`).join('L') + 'Z';
    const line = (arr, key) => 'M' + arr.map((v, t) => `${x(t)},${y(v[key])}`).join('L');
    s += `<path d="${area('p90', 'p10')}" fill="${C.band}" opacity=".55"/>`;
    s += `<path d="${area('p75', 'p25')}" fill="${C.band2}" opacity=".55"/>`;
    s += `<line x1="${x0}" x2="${x1}" y1="${y(base)}" y2="${y(base)}" stroke="${C.ink3}" stroke-dasharray="2 3"/>`;
    s += T(x0 + 4, y(base) + 14, 'השווי נטו היום', { anchor: 'start', size: 10.5, fill: C.ink3, dir: 'rtl', halo: true });
    if (k < 1) { s += `<path d="${line(qa, 'p90')}" fill="none" stroke="${C.tax}" stroke-width="1.6" stroke-dasharray="5 4"/><path d="${line(qa, 'p10')}" fill="none" stroke="${C.tax}" stroke-width="1.6" stroke-dasharray="5 4"/>`; }
    s += `<path d="${line(q, 'p50')}" fill="none" stroke="${C.ink}" stroke-width="2.5"/>`;
    const e = q[yrs];
    s += T(x(yrs) - 4, y(e.p90) - 6, AX(e.p90), { anchor: 'end', size: 11, weight: 700, fill: C.ink, halo: true });
    s += T(x(yrs) - 4, y(e.p50) - 6, AX(e.p50), { anchor: 'end', size: 11, weight: 700, fill: C.ink, halo: true });
    s += T(x(yrs) - 4, y(e.p10) + 14, AX(e.p10), { anchor: 'end', size: 11, weight: 700, fill: C.ink, halo: true });
    s += `<text x="${x0 + 6}" y="${y0 + 12}" font-size="11" font-weight="700" fill="${C.ink}" direction="rtl" text-anchor="end"><tspan>מדומה</tspan></text>`;
    s += '</svg>';
    el.innerHTML = s;
    $('#stats6').innerHTML =
      `<div><b>${KM(e.p50)}</b>העתיד האמצעי בעוד 10 שנים</div>` +
      `<div><b>${KM(e.p10)}</b>הרע מבין 10</div>` +
      `<div><b>${KM(e.p90)}</b>הטוב מבין 10</div>` +
      `<div><b>${PCT(e.below)}</b>הסיכוי לסיים מתחת לשווי של היום</div>`;
    const dd = drawdown();
    bind('ch6History', `לפי מחירי סוף החודש, המניה ירדה ב-${PCT(dd.d)} מ${monthName(dd.from)} עד ${monthName(dd.to)}${dd.back ? `, ולקח לה עד ${monthName(dd.back)} לחזור לשיא` : ''}.`);
    bind('ch6Vol', `לשם השוואה, התנודתיות בפועל של מחירי סוף החודש מאז 2004 הייתה כ-${PCT(dd.vol)} בשנה.`);
    const a = fanStats(1)[yrs], z = fanStats(0)[yrs];
    bind('ch6After', `${isLara() ? 'אם לארה משאירה' : 'אם משאירים'} הכל במניה, העתיד האמצעי מגיע בעוד 10 שנים ל-${KM(a.p50)}, אבל בעתיד הרע מבין 10 רק ${KM(a.p10)}. אם הכל עובר לקרן עולמית: ${KM(z.p50)} באמצע ו-${KM(z.p10)} בעתיד הרע. ` +
      `כאן כל השווי מתחיל מאותו סכום נטו (${ILS(base)}, אחרי מס על מכירה מפוזרת), ובלי מס על רווחים עתידיים. זו הדמיה לפי הנחות השוק, לא תחזית.`);
  }

  /* ======================================================================
     Chapter 7: the decision
     ====================================================================== */
  let simTimer = null;
  function optionDefs() {
    const N = Math.max(1, BEST.best.N), tot = E.total(H), s = set();
    const spend = t => t === 1 ? (+s.need1 || 0) : (+s.needLater || 0);
    return [
      { id: 'hold', title: 'להשאיר במניה', what: `מוכרים רק את מה שצריך, בכל שנה לפי הצורך. כל השאר נשאר במניה.`, good: 'מתאים למי שמאמינים במניה ויכולים לשאת ירידה של חצי מהשווי בלי לשנות תוכניות.', plan: { spend, slice: () => 0 } },
      { id: 'half', title: 'חצי-חצי', what: `מוכרים חצי מהמניות על פני ${N} שנים, ומעבירים את מה שלא צריך לקרן עולמית. החצי השני נשאר.`, good: 'פשרה: חלק מהסיכון יורד, וחלק מהעלייה האפשרית נשאר.', plan: { spend, slice: t => t <= N ? tot / 2 / N : 0 } },
      { id: 'all', title: 'פיזור מלא', what: `מוכרים הכל על פני ${N} שנים, בקצב שמשאיר את המס נמוך, ומעבירים לקרן עולמית.`, good: 'מתאים כשהכסף צריך לממן משהו ודאי: דירה, פרישה, שקט.', plan: { spend, slice: t => t <= N ? tot / N : 0 } },
    ];
  }
  function renderCh7(withSim = true) {
    const s = set();
    $('#need1').value = s.need1; $('#needLater').value = s.needLater;
    const defs = optionDefs(), flat = E.flatFuture();
    defs.forEach(d => { d.flat = E.runPolicy(H, flat, d.plan); });
    st.ch.opts = defs;
    drawOptions(defs);
    clearTimeout(simTimer);
    // one option per task, so typing and scrolling stay responsive with many grants
    const step = i => { if (st.ch.opts !== defs) return; defs[i].sim = E.runPolicy(H, FUT, defs[i].plan);
      if (i + 1 < defs.length) simTimer = setTimeout(() => step(i + 1), 0); else { drawOptions(defs); renderSummary(); } };
    if (withSim) simTimer = setTimeout(() => step(0), 30);
    renderQuestions();
    renderSummary();
  }
  function drawOptions(defs) {
    const hasSim = defs.every(d => d.sim);
    const max = hasSim ? Math.max(1, ...defs.map(d => d.sim.p90)) * 1.05 : 1;
    const taxes = defs.map(d => d.flat.taxMedian + d.flat.deferredMedian), tSpread = Math.max(...taxes) - Math.min(...taxes);
    if (hasSim) {
      const h = defs[0].sim, a = defs[2].sim;
      bind('ch7After', (tSpread < 0.05 * Math.max(...taxes) ? `שימו לב לשורה הראשונה: <b>סך המס כמעט זהה בשלוש הדרכים</b> (הפרש של ${ILS(tSpread)}), כי בכולן מוכרים בסוף את כל המניות בקצב שנשאר במדרגות הזולות. מה שבאמת משתנה הוא הטווח: ` : `סך המס שונה בין הדרכים ב-${ILS(tSpread)}, בעיקר בגלל שנים שבהן נדחסת מכירה גדולה. אבל ההבדל הגדול באמת הוא בטווח: `) +
        `בהשארה במניה, הרע מבין 10 הוא ${KM(h.p10)} והטוב ${KM(h.p90)}; בפיזור מלא, ${KM(a.p10)} ו-${KM(a.p90)}. הבחירה היא בין שני הטווחים האלה, לא בין מסים.`);
    }
    $('#options').innerHTML = defs.map(d => {
      let range = '<p class="note">מחשבים 2,000 עתידים…</p>';
      if (hasSim) {
        const r = d.sim, w = 240, h = 34, x = v => 4 + (w - 8) * v / max;
        range = `<svg viewBox="0 0 ${w} ${h}" width="100%" height="${h}" role="img" aria-label="טווח בעוד 10 שנים"><line x1="4" x2="${w - 4}" y1="14" y2="14" stroke="${C.rule}" stroke-width="2"/>` +
          `<rect x="${x(r.p10)}" y="8" width="${Math.max(2, x(r.p90) - x(r.p10))}" height="12" fill="${C.band}" rx="3"/>` +
          `<rect x="${x(r.p25)}" y="8" width="${Math.max(2, x(r.p75) - x(r.p25))}" height="12" fill="${C.band2}" rx="2"/>` +
          `<line x1="${x(r.p50)}" x2="${x(r.p50)}" y1="4" y2="24" stroke="${C.ink}" stroke-width="2.5"/>` +
          `<text x="${x(r.p10)}" y="33" font-size="10" fill="${C.ink3}" text-anchor="middle">${AX(r.p10)}</text><text x="${x(r.p90)}" y="33" font-size="10" fill="${C.ink3}" text-anchor="middle">${AX(r.p90)}</text></svg>` ;
      }
      const tot = d.flat.taxMedian + d.flat.deferredMedian;
      const rows = hasSim ? `<dt>הרע מבין 10</dt><dd>${KM(d.sim.p10)}</dd><dt>האמצעי</dt><dd>${KM(d.sim.p50)}</dd><dt>הטוב מבין 10</dt><dd>${KM(d.sim.p90)}</dd>` +
        (d.sim.shortRate > 0.005 ? `<dt>הכסף לא מספיק להוצאות</dt><dd>${PCT(d.sim.shortRate)}</dd>` : '') : '';
      return `<div class="opt"><h4>${d.title}</h4><p class="what">${d.what}</p>` +
        `<dl><dt>סך המס, במחיר של היום</dt><dd>${ILS(tot)}</dd>` +
        (d.flat.deferredMedian > 1 ? `<dt>מתוכו נדחה עד שתמכרו</dt><dd>${ILS(d.flat.deferredMedian)}</dd>` : '') +
        `<dt>החלק במניה אחרי 5 שנים</dt><dd>${hasSim ? PCT(d.sim.googShare5) : '…'}</dd></dl>` +
        `<div class="range"><p class="note" style="margin:8px 0 0">בעוד 10 שנים, נטו <span class="sim">מדומה</span></p>${hasSim ? range : '<p class="note">מחשבים 2,000 עתידים…</p>'}<dl>${rows}</dl></div>` +
        `<p class="good">${d.good}</p></div>`;
    }).join('');
  }
  function renderQuestions() {
    const qs = [], g = H.grants, young = g.filter(x => E.addMonths(x.date, 24) > NOW), one = E.planEqual(H, 1).total;
    qs.push('האם הרכיב הפירותי של כל הענקה, כמו שהנאמן רואה אותו, תואם את מה שחישבנו כאן?');
    if (young.length) qs.push(`מתי בדיוק עוברים 24 חודשים מ${young.length > 1 ? 'ההענקות של ' + young.map(x => x.label).join(', ') : 'הענקת ' + young[0].label}, ומה עושים עד אז?`);
    if (H.labor > 0) qs.push('האם כדאי לחכות לשנה בלי משכורת, או עם משכורת נמוכה, כדי למכור בה את רוב הרכיב הפירותי?');
    qs.push('כמה ביטוח לאומי ומס בריאות נשלם באמת על הרכיב הפירותי, לפי המשכורות ב-12 החודשים האחרונים אצל המעסיק?');
    if (one.surtax > 0) qs.push('כמה למכור בכל שנה כדי להישאר מתחת לסף מס היסף, כולל כל ההכנסות האחרות שלנו?');
    qs.push('יש לנו הפסדי הון לקיזוז, הכנסות של בן או בת זוג, או תוכנית לעבור לחו"ל, שמשנים את התמונה?');
    qs.push('איזה חלק מכל הכסף שלנו נמצא במניה הזו, וכמה ירידה נוכל לספוג בלי לשנות תוכניות?');
    $('#questions').innerHTML = qs.map(q => `<li>${q}</li>`).join('');
  }
  function summaryLines() {
    const n = E.total(H), V = E.grossValue(H), one = E.planEqual(H, 1).total, b = BEST.best, s = set();
    const young = H.grants.filter(x => E.addMonths(x.date, 24) > NOW);
    const L = [];
    L.push(`${isLara() ? 'לארה ברין (דמות בדויה) מחזיקה' : 'המניות שלי:'} ${N0(n)} מניות GOOG, ב-${H.grants.length} הענקות. שווי ברוטו: ${ILS(V)} (מחיר ${H.price}$, שער ${H.fx} ₪).`);
    L.push(`מכירה של הכל בשנה אחת משאירה ${ILS(one.net)} נטו (${PCT(one.net / V)}). פיזור על ${b.N} שנים משאיר ${ILS(b.total.net)} (${PCT(b.total.net / V)}).`);
    L.push(`רכיב פירותי כולל: ${ILS(E.fruitTotal(H))}. ${young.length ? `עוד לא עברו 24 חודשים: ${young.map(x => x.label).join(', ')}.` : 'כל ההענקות כבר במסלול ההוני.'}`);
    L.push(`סף מס יסף: עד כ-${KM(Math.max(0, E.TAX.surtaxThreshold - H.labor))} מכירה ברוטו בשנה${H.labor ? ', עם המשכורת' : ''}.`);
    L.push(`צורך בכסף: ${ILS(+s.need1 || 0)} ב-2027, ו-${ILS(+s.needLater || 0)} בכל שנה אחרי כן.`);
    (st.ch.opts || []).forEach(d => { L.push(`${d.title}: מס ${ILS(d.flat.taxMedian + d.flat.deferredMedian)} במחיר של היום (כולל מה שנשאר)${d.sim ? `; בעוד 10 שנים נטו כ-${KM(d.sim.p50)} באמצע (${KM(d.sim.p10)} עד ${KM(d.sim.p90)}, מדומה)` : ''}.`); });
    L.push('חוקי המס של 2026. מידע וחישובים בלבד, לא ייעוץ. RSU Buddy, "הסיפור של המניות שלכם".');
    return L;
  }
  function renderSummary() { $('#sumBody').innerHTML = summaryLines().map(l => `<p>${esc(l)}</p>`).join(''); }

  /* ======================================================================
     Rendering, events
     ====================================================================== */
  function renderAll(resetLocal) {
    if (resetLocal) st.ch = {};
    compute();
    renderTop(); renderCh1(); renderCh2(); renderCh3(); renderCh4(); renderCh5(); renderCh6(); renderCh7();
  }
  function setMode(mode) {
    if (mode === 'mine' && !mineData()) { openDrawer(); return; }
    st.mode = mode; store(); renderAll(true);
  }

  $$('.switch button').forEach(b => b.addEventListener('click', () => setMode(b.dataset.mode)));
  document.addEventListener('click', e => {
    const o = e.target.closest('[data-open="drawer"]'); if (o) { e.preventDefault(); openDrawer(); }
    const m = e.target.closest('[data-mode-link]'); if (m) { e.preventDefault(); setMode(m.dataset.modeLink); }
  });
  $('#guessIn').addEventListener('input', renderGuess);
  $('#guessGo').addEventListener('click', () => { $('#guessReveal').hidden = false; $('#guessGo').hidden = true; renderGuess(); });
  $('#price1').addEventListener('input', e => { st.ch.price1 = +e.target.value; renderCh1(); });
  $('#date2').addEventListener('input', e => { st.ch.date2 = +e.target.value; renderCh2(); });
  $('#fruit3').addEventListener('input', e => { st.ch.fruit3 = +e.target.value; renderCh3(); });
  $('#sale4').addEventListener('input', e => { st.ch.sale4 = +e.target.value; renderCh4(); });
  $('#need5').addEventListener('input', e => { st.ch.need5 = +e.target.value; renderCh5(); });
  $$('#strat5 button').forEach(b => b.addEventListener('click', () => { st.ch.strat5 = b.dataset.s; renderCh5(); }));
  $('#keep6').addEventListener('input', e => { st.ch.keep6 = +e.target.value; renderCh6(); });
  let needTimer = null;
  ['need1', 'needLater'].forEach(id => $('#' + id).addEventListener('input', e => {
    const v = Math.max(0, +e.target.value || 0); set()[id] = v; if (st.mode === 'mine') store();
    clearTimeout(needTimer); needTimer = setTimeout(() => renderCh7(), 350);
  }));
  $('#printBtn').addEventListener('click', () => window.print());
  $('#copyBtn').addEventListener('click', async () => {
    const txt = summaryLines().join('\n');
    try { await navigator.clipboard.writeText(txt); $('#copyNote').textContent = 'הסיכום הועתק. הוא לא נשלח לשום מקום.'; }
    catch (e) { $('#copyNote').textContent = 'לא הצלחנו להעתיק אוטומטית. אפשר לסמן את הטקסט ולהעתיק ידנית.'; }
  });
  $('#mailBtn').href = 'mailto:rsu@amirnissim.com?subject=' + encodeURIComponent('שאלה על המניות (RSU Buddy)') + '&body=' + encodeURIComponent('שלום אמיר,\n\nקראתי את "הסיפור של המניות שלכם" ב-RSU Buddy, ורציתי לשאול:\n\n');
  $('#shareBtn').addEventListener('click', async () => {
    const url = location.origin + location.pathname;
    try {
      if (navigator.share) { await navigator.share({ title: 'הסיפור של המניות שלכם', text: 'הסבר אינטראקטיבי על מניות גוגל בסעיף 102', url }); return; }
      await navigator.clipboard.writeText(url); $('#shareNote').textContent = 'הקישור הועתק. הוא לא כולל אף נתון שלכם.';
    } catch (e) { $('#shareNote').textContent = 'הקישור: ' + url; }
  });
  let rz = null, lastW = window.innerWidth;
  window.addEventListener('resize', () => { if (window.innerWidth === lastW) return; lastW = window.innerWidth; clearTimeout(rz); rz = setTimeout(() => { renderGuess(); renderCh1(); renderCh2(); renderCh3(); renderCh4(); renderCh5(); renderCh6(); }, 150); });
  const bar = $('#progress');
  const chs = $$('.chapter'), mastCh = $('#mastCh');
  window.addEventListener('scroll', () => {
    const h = document.documentElement; bar.style.width = (100 * h.scrollTop / Math.max(1, h.scrollHeight - h.clientHeight)) + '%';
    let cur = 0; chs.forEach((c, i) => { if (c.getBoundingClientRect().top < 140) cur = i + 1; });
    mastCh.hidden = !cur; if (cur) mastCh.textContent = `פרק ${cur}/7`;
  }, { passive: true });

  /* ======================================================================
     The drawer: entering the reader's own grants
     ====================================================================== */
  const drawer = $('#drawer');
  let lastFocus = null;
  function grantRow(g = {}) {
    const div = document.createElement('div');
    div.className = 'grant';
    div.innerHTML = `<label>חודש ההענקה<input type="month" class="gDate" value="${esc(g.date || '')}" placeholder="2019-03" min="2004-08" max="2026-12"></label>` +
      `<label>מניות זמינות<input type="number" class="gShares" min="0" step="any" inputmode="decimal" value="${g.shares ?? ''}"></label>` +
      `<label>מחיר הענקה ($)<input type="number" class="gPrice" min="0" step="any" inputmode="decimal" value="${g.price || ''}"></label>` +
      `<button type="button" class="del" aria-label="מחיקת ההענקה">×</button>` +
      `<div class="fps"><span class="fpsCalc"></span><label style="flex-direction:row;align-items:center;gap:6px">או מהנאמן, ₪ למניה:<input type="number" class="gFps" min="0" step="any" inputmode="decimal" value="${g.manual ? g.fps : ''}"></label></div>`;
    const upd = () => {
      const d = div.querySelector('.gDate').value, p = +div.querySelector('.gPrice').value, fx = /^\d{4}-\d{2}$/.test(d) ? M.fxAt(d) : null;
      div.querySelector('.fpsCalc').textContent = fx && p ? `רכיב פירותי למניה: ${(p * fx).toFixed(0)} ₪ (${p}$ × ${fx})` : 'רכיב פירותי למניה: יחושב מהחודש והמחיר';
    };
    div.querySelectorAll('input').forEach(i => i.addEventListener('input', upd));
    div.querySelector('.del').addEventListener('click', () => { div.remove(); });
    upd();
    return div;
  }
  function openDrawer() {
    lastFocus = document.activeElement;
    const d = mineData(), m = st.mine;
    $('#fPrice').value = d ? d.price : 290; $('#fFx').value = d ? d.fx : 3.30;
    $('#fLabor').value = m.labor || 0; $('#fPoints').value = m.points ?? 2.25;
    const box = $('#fGrants'); box.innerHTML = '';
    (d ? d.grants : [{}]).forEach(g => box.appendChild(grantRow(g)));
    $('#fErr').textContent = '';
    $('#fWipe').hidden = !d;
    drawer.hidden = false; document.body.style.overflow = 'hidden';
    setTimeout(() => $('#fPrice').focus(), 30);
  }
  function closeDrawer() { drawer.hidden = true; document.body.style.overflow = ''; if (lastFocus) lastFocus.focus(); }
  drawer.addEventListener('click', e => { if (e.target.closest('[data-close]')) closeDrawer(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !drawer.hidden) closeDrawer(); });
  $('#fAdd').addEventListener('click', () => { const r = grantRow(); $('#fGrants').appendChild(r); r.querySelector('input').focus(); });
  $('#fPasteGo').addEventListener('click', () => {
    const lines = $('#fPaste').value.split(/\n/).map(l => l.trim()).filter(Boolean);
    let added = 0;
    lines.forEach(l => {
      const p = l.split(/[,\t;]+|\s+/).map(x => x.trim()).filter(Boolean);
      let date = p[0] || ''; const mdy = date.match(/^(\d{1,2})[\/.](\d{4})$/); if (mdy) date = mdy[2] + '-' + mdy[1].padStart(2, '0');
      if (!/^\d{4}-\d{2}$/.test(date)) return;
      $('#fGrants').appendChild(grantRow({ date, shares: +p[1] || '', price: +p[2] || '' })); added++;
    });
    // drop the first row if it is still empty
    const rows = $$('#fGrants .grant'); if (added && rows.length > added && !rows[0].querySelector('.gDate').value && !rows[0].querySelector('.gShares').value) rows[0].remove();
    $('#fErr').textContent = added ? '' : 'לא זיהינו שורות. הפורמט: 2019-03, 100, 58.41';
    if (added) $('#fPaste').value = '';
  });
  $('#fSave').addEventListener('click', () => {
    const price = +$('#fPrice').value, fx = +$('#fFx').value, grants = [], errs = [];
    if (!(price > 0)) errs.push('חסר מחיר מניה.');
    if (!(fx > 0)) errs.push('חסר שער דולר.');
    $$('#fGrants .grant').forEach((r, i) => {
      const date = r.querySelector('.gDate').value.trim(), shares = +r.querySelector('.gShares').value, gp = +r.querySelector('.gPrice').value, fps = +r.querySelector('.gFps').value;
      if (!date && !shares && !gp && !fps) return;
      if (!/^\d{4}-\d{2}$/.test(date)) { errs.push(`הענקה ${i + 1}: חודש בפורמט 2019-03.`); return; }
      if (!(shares > 0)) { errs.push(`הענקה ${i + 1}: כמה מניות זמינות?`); return; }
      if (!(gp > 0) && !(fps > 0)) { errs.push(`הענקה ${i + 1}: חסר מחיר הענקה או רכיב פירותי מהנאמן.`); return; }
      grants.push(fps > 0 ? { date, shares, price: gp || 0, manual: true, fps } : { date, shares, price: gp, manual: false });
    });
    if (!grants.length) errs.push('צריך לפחות הענקה אחת.');
    if (errs.length) { $('#fErr').textContent = errs.join(' '); return; }
    st.mine.labor = Math.max(0, +$('#fLabor').value || 0);
    st.mine.points = $('#fPoints').value === '' ? 2.25 : Math.max(0, +$('#fPoints').value);
    D.save({ source: 'user', price, fx, grants });
    if (!mineData()) { $('#fErr').textContent = 'אלה בדיוק הנתונים של לארה. שנו לפחות ערך אחד.'; return; }
    st.mode = 'mine'; store();
    closeDrawer(); renderAll(true);
    document.getElementById('top').scrollIntoView();
  });
  $('#fWipe').addEventListener('click', () => {
    D.reset(); st.mine = { labor: 0, points: 2.25, need1: 100000, needLater: 0 }; st.mode = 'lara';
    try { localStorage.removeItem(LS); } catch (e) { /* ignore */ }
    closeDrawer(); renderAll(true);
  });

  renderAll(true);
  // charts change the page height once drawn: land on the chapter a shared link points to
  if (location.hash.length > 1) { const t = document.getElementById(location.hash.slice(1)); if (t) setTimeout(() => t.scrollIntoView(), 60); }
})();
