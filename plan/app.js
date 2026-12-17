/* ==========================================================================
   app.js: the "התוכנית שלי" page. Reads the shared data (assets/data.js),
   runs the engine (engine.js) and draws the three bands.
   Nothing leaves the browser: state lives in localStorage only.
   ========================================================================== */
(function () {
  'use strict';
  const E = window.PlanEngine, D = window.RSUData, M = window.RSUMarket, X = window.RSUXlsx;
  const $ = id => document.getElementById(id);
  const STORE = 'rsu-buddy-plan-v1';
  const YEARS = 10, START = 2027;
  const DEFAULT_PERSON = { salary: 0, salaryUntil: 2026, points: 2.25, savings: 0, otherCapital: 0 };   // Lara Brin: left Google in March 2026
  const DEFAULTS = { person: DEFAULT_PERSON, cashNeed: 100000, preset: 'spread5', sells: null };

  /* ---------- formatting ---------- */
  const ILS = v => Math.round(v).toLocaleString('en-US') + ' ₪';
  const NUM = v => Math.round(v).toLocaleString('en-US');
  const PCT = (x, d = 0) => (x * 100).toFixed(d) + '%';
  const SHORT = v => Math.abs(v) >= 1e6 ? (v / 1e6).toFixed(v >= 1e7 ? 1 : 2).replace(/\.?0+$/, '') + ' מיליון ₪' : Math.round(v / 1000) + ' אלף ₪';
  const parseNum = s => { const n = Number(String(s ?? '').replace(/[,₪$\s]/g, '')); return Number.isFinite(n) ? n : NaN; };
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const yearsTxt = (a, b) => b > a ? `<bdi dir="ltr">${a}–${b}</bdi>` : String(a);
  const listHe = a => a.length < 2 ? (a[0] || '') : a.slice(0, -1).join(', ') + ' ו-' + a[a.length - 1];
  const whenTxt = r => r.name === 'הכל בהקדם האפשרי' ? 'בהקדם האפשרי' : `ב-${START}`;
  const mmYYYY = ym => { const [y, m] = String(ym).split('-'); return `${m}/${y}`; };

  /* ---------- state ---------- */
  let data = D.load();
  let st = loadState();
  let sel = 0;                 // selected year index
  let detailOpen = true;       // the year detail (phone: can be closed)
  let rangeK = 10;             // 5 or 10 years in the range card
  let simTimer = null, saveTimer = null, simCache = null;

  function loadState() {
    let s = null;
    try { s = JSON.parse(localStorage.getItem(STORE) || 'null'); } catch (e) { s = null; }
    s = Object.assign({}, DEFAULTS, s || {});
    s.person = Object.assign({}, DEFAULT_PERSON, s.person || {});
    return s;
  }
  function persist() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => { try { localStorage.setItem(STORE, JSON.stringify(st)); } catch (e) { /* private mode: keep in memory */ } }, 200);
  }

  const P = () => data.price * data.fx;
  let lots = [];
  const total = () => lots.reduce((a, l) => a + l.shares, 0);
  function rebuildLots() { lots = E.lotsOf(data.grants, P(), D.labels(data)); }

  function applyPreset(id) {
    st.preset = id;
    st.sells = E.preset(id, lots, st.person, P(), START, YEARS, st.cashNeed);
  }
  function ensureSells() {
    if (!Array.isArray(st.sells) || st.sells.length !== YEARS || (st.preset !== 'custom' && st.preset)) { applyPreset(st.preset && st.preset !== 'custom' ? st.preset : 'spread5'); return; }
    // custom plan: never more than the holding
    let over = st.sells.reduce((a, b) => a + b, 0) - total();
    for (let i = YEARS - 1; i >= 0 && over > 0; i--) { const cut = Math.min(over, st.sells[i]); st.sells[i] -= cut; over -= cut; }
  }

  /* ---------- the "why?" texts ---------- */
  const histVol = (() => { const pr = []; let ym = M.START; while (ym <= M.END) { pr.push(M.priceAt(ym)); ym = E.addMonths(ym, 1); } return E.historicalVol(pr); })();
  const WHY = {
    gross: () => `<p>מספר המניות × מחיר המניה (${data.price}$) × שער הדולר (${data.fx} ₪). זה מה שהנאמן מראה, לפני מס.</p>`,
    fruit: () => `<p>בסעיף 102 (מסלול רווח הון) כל מניה מתחלקת לשני חלקים.</p><p><b style="color:var(--fruit)">רכיב פירותי</b>: שווי המניה ביום ההענקה. ממוסה כמו משכורת: מדרגות מס הכנסה, וגם ביטוח לאומי ומס בריאות.</p><p><b style="color:var(--cap)">רווח הון</b>: כל מה שהמניה עלתה מאז. ממוסה ב-25%.</p><p>הענקות ישנות, שניתנו כשהמניה הייתה זולה, הן כמעט כולן רווח הון. הענקות חדשות הן בעיקר רכיב פירותי.</p>`,
    blend: () => `<p>בכל שנה התוכנית מוכרת שילוב של שתי הענקות, כך שחלק הרכיב הפירותי במכירה שווה לממוצע של כל מה שנשאר. כך הרכיב הפירותי נפרס שווה בשווה על כל השנים ונשאר במדרגות הנמוכות.</p><p>אם בשנה מסוימת הרכיב הפירותי היה עובר את סוף מדרגת ה-20%, התוכנית בוחרת באותה שנה הענקות עם רכיב פירותי נמוך יותר.</p><p>מוכרים רק מהענקות שעברו 24 חודשים עד יולי של אותה שנה. לפני כן כל המכירה ממוסה כמשכורת.</p>`,
    todayPrice: () => `<p>כדי שיהיה אפשר להשוות בין תוכניות, כל השנים מחושבות במחיר של היום: ${data.price}$ × ${data.fx} ₪ = ${NUM(P())} ₪ למניה.</p><p>המחיר יזוז, ולכן הסכומים בפועל יהיו אחרים. את אי-הוודאות מראה כרטיס "טווח התוצאות" למטה, שבו המחיר כן זז.</p>`,
    brackets: () => `<p>המד מראה איך המשכורת והרכיב הפירותי של אותה שנה ממלאים את מדרגות מס הכנסה: <b>10%</b> עד 84,120 ₪, <b>14%</b> עד 120,720, <b>20%</b> עד 228,000, <b>31%</b> עד 301,200, 35% עד 560,280 ו-47% מעל.</p><p>המדרגות קפואות עד 2027. מ-2028 הנחנו הצמדה של 2.5% בשנה.</p><p>רווח ההון לא נכנס למדרגות: הוא ממוסה ב-25% תמיד. הוא כן נספר לסף מס היסף.</p>`,
    ni: () => `<p>ביטוח לאומי ומס בריאות חלים על הרכיב הפירותי. בפועל הסכום תלוי במשכורות של 12 החודשים האחרונים אצל המעסיק, שאינן ידועות כאן.</p><p>לכן החישוב לוקח את התשלום המלא האפשרי: 12.17% עד התקרה השנתית (12 × 51,910 ₪). זו הערכה מלמעלה. כדאי לבדוק עם רואה חשבון.</p>`,
    surtax: () => `<p>מס יסף: 3% על הכנסה שנתית מעל 721,560 ₪, ועוד 2% על הכנסה הונית מעל הסף. מכירה גדולה בשנה אחת עלולה לעבור אותו.</p><p>זה אחד הדברים היחידים שהתזמון באמת משנה.</p>`,
    saving: () => `<p>ההשוואה היא לאותו מספר מניות, כולן נמכרות בהקדם האפשרי (ב-${START}, או ברגע שעוברים 24 חודשים), באותו מחיר. כך ההפרש בא רק מהתזמון ומבחירת ההענקות.</p><p>רוב המס הוא 25% על רווח ההון, וזה כמעט אותו סכום בכל תוכנית. התזמון משנה בעיקר את מס ההכנסה על הרכיב הפירותי ואת מס היסף.</p>`,
    conc: () => `<p>איזה חלק מהכסף שלכם נמצא במניה אחת: המניות שנשארו, חלקי (המניות שנשארו + הנטו מהמכירות + החסכונות האחרים שהזנתם).</p><p>במחיר של היום, והכסף מהמכירות לא גדל בגרף הזה. מניה אחת יכולה לרדת בחדות. קרן מפוזרת יורדת פחות.</p>`,
    range: () => `<p><b>זו סימולציה, לא תחזית.</b> מוגרלים 2,000 עתידים לעשר השנים הבאות, וכל אחת משלוש הדרכים רצה על אותם עתידים.</p><p>המניה: תשואה צפויה של 9.75% בשנה (התשואה ש"השוק דורש" באתר הנוכחי) ותנודתיות של ${PCT(histVol)} בשנה, מחושבת מהמחירים החודשיים 2004–2026. הנטו מהמכירות עובר לקרן מחקה עולמית: תשואה חציונית 7%, תנודתיות 16%, מתאם 0.6 עם המניה.</p><p>"רע" = העתיד ה-10 הגרוע מתוך 100. "טוב" = ה-10 הטוב. השווי נטו, אחרי מס על המניות שנשארו ו-25% על הרווח בקרן. בלי אינפלציה ובלי דמי ניהול.</p>`,
    rule: () => `<p>הכלל של האתר: בכל מכירה, חלק הרכיב הפירותי שווה לממוצע של מה שנשאר. כך הוא נפרס שווה על כל השנים.</p>`,
  };

  /* ---------- compute ---------- */
  let plan, baseAll, baseSame;
  function compute() {
    plan = E.runPlan(lots, st.person, { start: START, sells: st.sells }, P());
    const sold = st.sells.reduce((a, b) => a + b, 0);
    baseAll = E.runPlan(lots, st.person, { start: START, sells: E.asap(lots, st.person, P(), START, YEARS, total()) }, P());
    baseSame = E.runPlan(lots, st.person, { start: START, sells: E.asap(lots, st.person, P(), START, YEARS, sold) }, P());
    // How to name the baseline: "in 2027" when it all fits in the first year, otherwise "as early as possible".
    const asapName = r => r.years.slice(1).some(y => y.shares) ? 'הכל בהקדם האפשרי' : `הכל ב-${START}`;
    baseAll.name = asapName(baseAll); baseSame.name = asapName(baseSame);
  }

  /* ---------- band 0: sample note ---------- */
  function renderSample() {
    const s = $('sample');
    if (D.isExample(data)) {
      s.hidden = false;
      const own = JSON.stringify(st.person) !== JSON.stringify(DEFAULT_PERSON);
      s.innerHTML = own ? `<span>ההענקות הן נתוני הדוגמה של <b>לארה ברין</b>, דמות בדויה. המשכורת והחסכונות הם מה שהזנתם.</span><button type="button" id="sample-go">להזין את ההענקות שלי</button>`
        : `<span>אלה נתוני דוגמה של <b>לארה ברין</b>, דמות בדויה: ${NUM(total())} מניות מ-${lots.length} הענקות, עזבה את גוגל במרץ 2026.</span><button type="button" id="sample-go">להזין את הנתונים שלי</button>`;
      $('sample-go').onclick = openData;
      $('h1').textContent = 'כל המניות של לארה על מסך אחד';
    } else {
      s.hidden = true;
      $('h1').textContent = 'כל המניות שלכם על מסך אחד';
    }
  }

  /* ---------- band 1: what you own ---------- */
  function renderOwn() {
    const gross = lots.reduce((a, l) => a + l.gross, 0), fruit = lots.reduce((a, l) => a + l.fruit, 0), cap = gross - fruit;
    const sold = st.sells.reduce((a, b) => a + b, 0);
    const lastYear = plan.years.reduce((a, y) => y.shares ? y.year : a, START);
    const saving = baseSame.totalTax - plan.totalTax;
    const y5 = plan.years[4];
    $('price-note').innerHTML = `${data.price}$ × ${data.fx} ₪ = ${NUM(P())} ₪ למניה`;
    const savingTxt = !sold ? 'התוכנית לא מוכרת כלום' : Math.abs(saving) < 500 ? `בערך כמו למכור אותן ${whenTxt(baseSame)}` : saving > 0 ? `<span class="up">${ILS(saving)} פחות מס</span> מאשר למכור אותן ${whenTxt(baseSame)}` : `${ILS(-saving)} יותר מס מאשר למכור אותן ${whenTxt(baseSame)}`;
    $('kpis').innerHTML = `
      <div class="kpi hero"><span class="k">נטו ביד לפי התוכנית <button type="button" class="why" data-why="saving" aria-label="איך מחושב החיסכון?">?</button></span>
        <b>${ILS(plan.totalNet)}</b>
        <span class="s">${sold ? `${NUM(sold)} מניות ב-${yearsTxt(START, lastYear)} · מס ${PCT(plan.rate, 1)}` : 'עוד לא נבחרו מכירות'}</span>
        <span class="s">${savingTxt}</span>
        <a class="kpi-go" href="#timeline">${st.preset === 'custom' ? 'התוכנית ששיניתם' : 'תוכנית: ' + E.PRESETS[st.preset].name} · לשנות ↓</a></div>
      <div class="kpi"><span class="k">שווי היום, לפני מס <button type="button" class="why" data-why="gross" aria-label="איך מחושב השווי?">?</button></span><b>${ILS(gross)}</b>
        <span class="split" aria-hidden="true"><i style="width:${PCT(fruit / gross || 0)};background:var(--fruit)"></i><i style="flex:1;background:var(--cap)"></i></span>
        <span class="s"><span style="color:var(--fruit)">■</span> פירותי ${PCT(fruit / gross || 0)} · <span style="color:var(--cap)">■</span> רווח הון ${PCT(cap / gross || 0)}</span></div>
      <div class="kpi"><span class="k">אם מוכרים הכל ${whenTxt(baseAll)}</span><b>${ILS(baseAll.totalNet)}</b><span class="s">נטו, מס ${PCT(baseAll.rate, 1)}</span></div>
      <div class="kpi"><span class="k">במניה אחת ב-${START + 4} <button type="button" class="why" data-why="conc" aria-label="מה זה ריכוז?">?</button></span><b>${PCT(y5.concentration)}</b><span class="s">${y5.sharesLeft ? `${NUM(y5.sharesLeft)} מניות נשארות` : 'כל המניות נמכרו'}</span></div>`;

    $('lots-sum').innerHTML = `${lots.length} הענקות · ${NUM(total())} מניות`;
    const maxG = Math.max(...lots.map(l => l.gross), 1);
    $('lots').innerHTML = lots.map(l => {
      const wait = l.capitalFrom > START + '-07';
      const cells = plan.years.map((y, i) => {
        const n = y.take[l.k] || 0;
        return `<i class="${n ? 'on' : ''}${i === sel ? ' sel' : ''}" title="${y.year}: ${n ? NUM(n) + ' מניות' : 'לא נמכרות'}"></i>`;
      }).join('');
      const used = plan.years[sel] && plan.years[sel].take[l.k];
      return `<li class="lot${wait ? ' wait' : ''}${used ? ' hl' : ''}">
        <span class="lot-l"><b>${esc(l.label)}</b><small>${wait ? 'הוני מ-' + mmYYYY(l.capitalFrom) : 'פירותי ' + PCT(l.r)}</small></span>
        <span class="lot-bar" title="${esc(l.label)}: ${NUM(l.shares)} מניות, ${ILS(l.gross)} ברוטו, מתוכם ${ILS(l.fruit)} רכיב פירותי"><span class="track" style="width:${(l.gross / maxG * 100).toFixed(1)}%"><i class="fr" style="width:${PCT(l.r, 1)}"></i><i class="cp" style="flex:1"></i></span></span>
        <span class="lot-n">${NUM(l.shares)}</span>
        <span class="lot-plan" aria-label="${esc(l.label)}: ${plan.years.filter(y => y.take[l.k]).map(y => y.year + ' ' + y.take[l.k]).join(', ') || 'לא נמכרת בתוכנית'}">${cells}</span>
      </li>`;
    }).join('');
  }

  /* ---------- band 2: presets + years ---------- */
  function renderPresets() {
    const ids = Object.keys(E.PRESETS);
    $('presets').innerHTML = ids.map(id => `<button type="button" class="chip" data-preset="${id}" aria-pressed="${st.preset === id}">${E.PRESETS[id].name}</button>`).join('') +
      (st.preset === 'custom' ? `<button type="button" class="chip" aria-pressed="true" disabled>התוכנית שלכם (שיניתם)</button>` : '');
    $('need').value = NUM(st.cashNeed);
  }

  let built = false;
  const yearItems = () => $('years').querySelectorAll(':scope > .yr');
  function buildYears() {
    $('years').innerHTML = plan.years.map((y, i) => `
      <div class="yr" role="listitem" data-i="${i}">
        <div class="y-top"><button type="button" class="y-year" data-sel="${i}" aria-label="פירוט ${y.year}">${y.year}</button><span class="y-rate"></span></div>
        <div class="y-bar" data-i="${i}" role="slider" tabindex="0" aria-label="כמה מוכרים ב-${y.year}, במניות" aria-valuemin="0"><div class="stack"><div class="t"></div><div class="n"></div></div><div class="handle"></div></div>
        <div class="y-net"></div>
        <div class="y-range"><input type="range" min="0" step="1" data-i="${i}" aria-label="מניות למכירה ב-${y.year}"><input type="text" inputmode="numeric" data-i="${i}" aria-label="מניות ב-${y.year}"></div>
        <div class="meter" aria-hidden="true"></div>
        <div class="meter-lbl"></div>
        <div class="stepper"><button type="button" data-step="10" data-i="${i}" aria-label="עוד 10 מניות ב-${y.year}">+</button><input type="text" inputmode="numeric" data-i="${i}" aria-label="מניות ב-${y.year}"><button type="button" data-step="-10" data-i="${i}" aria-label="10 מניות פחות ב-${y.year}">−</button></div>
        <div class="y-unit">מניות</div>
        <div class="y-warn" hidden></div>
        <div class="y-left"></div>
      </div>`).join('');
    built = true;
  }

  let dragScale = null;
  function barScale() {
    if (dragScale) return dragScale;
    const maxG = Math.max(...plan.years.map(y => y.gross), 0);
    return Math.max(maxG * 1.12, total() * P() / 3, 1);
  }
  function meterHTML(y) {
    const f = E.indexFactor(y.year), top = 301200 * f, cols = ['#a9d0b8', '#a9d0b8', '#ebcb86', '#df9a87'];
    return y.fill.bands.slice(0, 4).map((b, j) => `<i style="width:${((b.hi - b.lo) / top * 100).toFixed(2)}%;background:linear-gradient(270deg, ${cols[j]} 0 ${(b.filled / (b.hi - b.lo) * 100).toFixed(1)}%, transparent 0);box-shadow:inset -1px 0 #fff"></i>`).join('');
  }
  function meterLabel(y) {
    if (!y.F && !y.labor) return { cls: '', html: y.G ? 'רק רווח הון' : '' };
    const over = y.fill.overSurtax;
    const top = Math.round(y.fill.topRate * 100);
    return { cls: over || top > 20 ? 'warn' : '', html: `מדרגה עליונה <b>${top}%</b>${over ? '<br><b>מעל סף מס יסף</b>' : ''}` };
  }
  function updateYears() {
    if (!built) buildYears();
    const scale = barScale(), items = yearItems();
    plan.years.forEach((y, i) => {
      const li = items[i];
      li.classList.toggle('sel', i === sel);
      li.classList.toggle('empty', !y.shares);
      const others = st.sells.reduce((a, b, j) => j === i ? a : a + b, 0);
      const maxN = Math.max(0, Math.min(total() - others, y.availShares));
      li.querySelector('.y-rate').textContent = y.shares ? 'מס ' + PCT(y.rate) : '';
      const stack = li.querySelector('.stack'), h = Math.min(100, y.gross / scale * 100);
      stack.style.height = h + '%';
      stack.querySelector('.t').style.flexBasis = (y.gross ? y.tax.total / y.gross * 100 : 0) + '%';
      li.querySelector('.handle').style.bottom = h + '%';
      const bar = li.querySelector('.y-bar');
      bar.setAttribute('aria-valuenow', y.shares); bar.setAttribute('aria-valuemax', maxN);
      bar.setAttribute('aria-valuetext', `${NUM(y.shares)} מניות, ${ILS(y.net)} נטו`);
      li.querySelector('.y-net').innerHTML = y.shares ? `${ILS(y.net)}<small>נטו · ${NUM(y.shares)} מניות</small>` : `—<small>אין מכירה</small>`;
      const rng = li.querySelector('.y-range input[type=range]');
      rng.max = total(); rng.value = y.shares;
      li.querySelectorAll('input[type=text]').forEach(inp => { if (document.activeElement !== inp) inp.value = NUM(y.shares); });
      li.querySelector('.meter').innerHTML = meterHTML(y);
      const ml = meterLabel(y), lbl = li.querySelector('.meter-lbl');
      lbl.className = 'meter-lbl ' + ml.cls; lbl.innerHTML = ml.html;
      const warn = li.querySelector('.y-warn');
      warn.hidden = !y.short; warn.textContent = y.short ? `רק ${NUM(y.shares)} זמינות (24 חודשים)` : '';
      li.querySelector('.y-left').innerHTML = `נשאר <b>${NUM(y.sharesLeft)}</b> · <b>${PCT(y.concentration)}</b> במניה`;
    });
  }

  /* the one or two things worth knowing about this plan */
  function renderTips() {
    const tips = [], ys = plan.years.filter(y => y.shares);
    const salaried = ys.filter(y => y.labor && y.fill.topRate >= 0.35);
    const freeYears = plan.years.filter(y => !y.labor).map(y => y.year);
    if (salaried.length && freeYears.length) tips.push(`ב-${listHe(salaried.map(y => y.year))} יש גם משכורת, ולכן הרכיב הפירותי ממוסה שם עד ${Math.round(Math.max(...salaried.map(y => y.fill.topRate)) * 100)}%. אותה מכירה אחרי ${freeYears[0] - 1}, כשהמשכורת נעצרת, עולה הרבה פחות.`);
    else if (salaried.length) tips.push(`כל עוד יש משכורת גבוהה, הרכיב הפירותי ממוסה במדרגה של ${Math.round(Math.max(...salaried.map(y => y.fill.topRate)) * 100)}% בכל שנה, ולכן התזמון כמעט לא משנה את המס. הוא כן משנה כמה נשאר במניה אחת.`);
    const over = ys.filter(y => y.fill.overSurtax);
    if (over.length && !(salaried.length && over.every(y => y.labor > y.fill.threshold))) tips.push(`ב-${listHe(over.map(y => y.year))} סך ההכנסה עובר את סף מס היסף (${ILS(over[0].fill.threshold)}). העברת חלק מהמניות לשנה אחרת חוסכת 3%–5% על מה שמעל הסף.`);
    const y5 = plan.years[4];
    if (y5 && y5.concentration > 0.5) tips.push(`בעוד 5 שנים יותר מחצי מהכסף (${PCT(y5.concentration)}) עדיין במניה אחת. כרטיס "טווח התוצאות" למטה מראה מה זה אומר בעתיד רע.`);
    if (!tips.length && ys.length > 1) tips.push(`הפריסה שומרת את הרכיב הפירותי במדרגות הנמוכות בכל שנה, וכל המניות נמכרות בלי לעבור את סף מס היסף.`);
    $('tips').innerHTML = tips.slice(0, 2).map(t => `<p>${t}</p>`).join('');
  }

  /* year detail */
  function renderDetail() {
    const y = plan.years[sel], el = $('detail');
    const items = yearItems();
    // On a phone the detail sits right under the selected year card.
    if (matchMedia('(max-width: 700px)').matches) { if (items[sel] && items[sel].nextSibling !== el) items[sel].after(el); }
    else if ($('years').nextElementSibling !== el) $('years').after(el);
    if (!y || !detailOpen) { el.innerHTML = ''; return; }
    const usedLots = lots.filter(l => y.take[l.k]);
    const f = E.indexFactor(y.year);
    const bandsTop = 560280 * f;
    const cols = ['#a9d0b8', '#a9d0b8', '#ebcb86', '#df9a87', '#d47a6a'];
    const big = y.fill.bands.slice(0, 5).map((b, j) => `<i style="width:${((b.hi - b.lo) / bandsTop * 100).toFixed(2)}%;background:linear-gradient(270deg, ${cols[j]} 0 ${(b.filled / (b.hi - b.lo) * 100).toFixed(1)}%, #f1eee7 0)">${Math.round(b.rate * 100)}%</i>`).join('');
    let lastPos = -100;   // boundary labels, skipping any that would touch the previous one
    const scale = y.fill.bands.slice(0, 4).map(b => { const x = b.hi / bandsTop * 100; if (x - lastPos < 10) return ''; lastPos = x; return `<span style="right:${x.toFixed(2)}%">${Math.round(b.hi / 1000)}K</span>`; }).join('') + `<span style="left:0;transform:none">${Math.round(bandsTop / 1000)}K</span>`;
    const room = y.fill.roomIn20, under = y.fill.threshold - y.fill.total;
    const t = y.tax;
    const head = y.shares
      ? `<h3>${y.year}: מוכרים ${NUM(y.shares)} מניות</h3><p>${usedLots.length > 1 ? 'מההענקות' : 'מההענקה'} ${listHe(usedLots.map(l => `<b>${esc(l.label)}</b> (${NUM(y.take[l.k])})`))}. <button type="button" class="why" data-why="blend" aria-label="למה ההענקות האלה?">?</button></p>
         <p>הרכיב הפירותי הוא ${PCT(y.gross ? y.F / y.gross : 0)} מהמכירה${y.capped ? ', פחות מהממוצע של מה שנשאר, כדי לא לעבור את מדרגת ה-20%' : Math.abs(y.rho - y.rStar) < 0.005 ? ', כמו הממוצע של כל מה שנשאר' : ''}. ${y.sharesLeft ? `אחרי המכירה נשארות ${NUM(y.sharesLeft)} מניות.` : 'אחרי המכירה לא נשארות מניות.'}</p>`
      : `<h3>${y.year}: אין מכירה</h3><p>${y.sharesLeft ? `${NUM(y.sharesLeft)} מניות ממשיכות להיות במניה אחת.` : 'כל המניות כבר נמכרו.'}${y.labor ? ` משכורת: ${ILS(y.labor)}.` : ''}</p>`;
    el.innerHTML = `<div class="d-grid">
      <div>${head}<button type="button" class="btn small d-close" data-close>סגירת הפירוט</button></div>
      <div><table aria-label="המס ב-${y.year}">
        <tr><td>תמורה ברוטו</td><td class="n">${ILS(y.gross)}</td></tr>
        <tr><td><span class="dot" style="background:var(--fruit)"></span>מס הכנסה על הרכיב הפירותי${y.F > 0 && t.fruitTax < 1 ? '<br><small class="muted">נקודות הזיכוי מכסות אותו</small>' : ''}</td><td class="n">${ILS(t.fruitTax)}</td></tr>
        <tr><td><span class="dot" style="background:var(--fruit-l)"></span>ביטוח לאומי ומס בריאות <button type="button" class="why" data-why="ni" aria-label="איך מחושב הביטוח הלאומי?">?</button></td><td class="n">${ILS(t.ni)}</td></tr>
        <tr><td><span class="dot" style="background:var(--cap)"></span>מס רווח הון (25%)</td><td class="n">${ILS(t.capTax)}</td></tr>
        <tr><td><span class="dot" style="background:var(--tax)"></span>מס יסף <button type="button" class="why" data-why="surtax" aria-label="מה זה מס יסף?">?</button></td><td class="n">${ILS(t.surtax)}</td></tr>
        <tr class="tot"><td>נטו ביד</td><td class="n" style="color:var(--cash)">${ILS(y.net)}</td></tr>
      </table></div>
      <div><h3>המדרגות ב-${y.year} <button type="button" class="why" data-why="brackets" aria-label="איך קוראים את המדרגות?">?</button></h3>
        <div class="bigmeter"><div class="bars">${big}</div><div class="scale">${scale}</div></div>
        <p>${y.fill.work > 0 ? (y.labor && y.F ? `משכורת של ${ILS(y.labor)} ורכיב פירותי של ${ILS(y.F)} מגיעים יחד עד מדרגת ${Math.round(y.fill.topRate * 100)}%.` : y.labor ? `משכורת של ${ILS(y.labor)} מגיעה עד מדרגת ${Math.round(y.fill.topRate * 100)}%.` : `רכיב פירותי של ${ILS(y.F)} מגיע עד מדרגת ${Math.round(y.fill.topRate * 100)}%.`) : 'אין השנה הכנסת עבודה.'} ${room > 0 ? `נשאר מקום של ${ILS(room)} עד סוף מדרגת ה-20%.` : 'מדרגת ה-20% מלאה.'}</p>
        <p>${y.fill.overSurtax ? `סך ההכנסה השנה, ${ILS(y.fill.total)}, עובר את סף מס היסף (${ILS(y.fill.threshold)}).` : `סך ההכנסה השנה, ${ILS(y.fill.total)}, ${ILS(under)} מתחת לסף מס היסף.`}</p>
      </div></div>`;
  }

  /* ---------- band 3: outcomes ---------- */
  function renderTaxCard() {
    const sold = st.sells.reduce((a, b) => a + b, 0);
    const comp = r => {
      const s = { fruitTax: 0, ni: 0, capTax: 0, surtax: 0 };
      r.years.forEach(y => { for (const k in s) s[k] += y.tax[k]; });
      return s;
    };
    const a = comp(plan), b = comp(baseSame), max = Math.max(plan.totalTax, baseSame.totalTax, 1);
    const parts = [['fruitTax', 'var(--fruit)', 'מס הכנסה על הפירותי'], ['ni', 'var(--fruit-l)', 'ביטוח לאומי'], ['capTax', 'var(--cap)', 'רווח הון 25%'], ['surtax', 'var(--tax)', 'מס יסף']];
    const bar = s => parts.map(([k, c]) => `<i style="width:${(s[k] / max * 100).toFixed(2)}%;background:${c}" title="${ILS(s[k])}"></i>`).join('');
    const saving = baseSame.totalTax - plan.totalTax;
    $('card-tax').innerHTML = `<h3>כמה מס <button type="button" class="why" data-why="saving" aria-label="איך מחושב החיסכון?">?</button></h3>
      ${sold ? `<p class="sub">${saving > 500 ? `התוכנית חוסכת <b class="big" style="color:var(--cash)">${ILS(saving)}</b><br>לעומת מכירה של אותן ${NUM(sold)} מניות ${whenTxt(baseSame)}.` : saving < -500 ? `התוכנית עולה <b class="big" style="color:var(--tax)">${ILS(-saving)}</b> יותר במס<br>מאשר למכור את אותן ${NUM(sold)} מניות ${whenTxt(baseSame)}.` : `בערך אותו מס כמו למכור את אותן ${NUM(sold)} מניות ${whenTxt(baseSame)}.`}</p>
      <div class="cmp">
        <span class="who">התוכנית שלכם</span><span class="bar">${bar(a)}</span><span class="n">${ILS(plan.totalTax)}</span>
        <span class="who">${baseSame.name}</span><span class="bar">${bar(b)}</span><span class="n">${ILS(baseSame.totalTax)}</span>
      </div>
      <div class="cmp-legend">${parts.map(([, c, n]) => `<span><i style="background:${c}"></i>${n}</span>`).join('')}</div>
      <p class="fine">רוב המס הוא 25% על רווח ההון, וזה כמעט אותו סכום בכל תוכנית. התזמון משנה בעיקר את המס על הרכיב הפירותי ואת מס היסף.</p>`
      : `<p class="sub">התוכנית לא מוכרת כלום, אז אין מס עכשיו. המס יגיע כשתמכרו.</p>`}`;
  }

  function renderConcCard() {
    const W = Math.round(Math.max(300, Math.min(560, ($('card-conc').clientWidth || 520) - 36))), H = W < 420 ? 190 : 200, x0 = 36, x1 = W - 14, y0 = 14, y1 = H - 30;   // drawn at the card's real width, so the text stays readable on a phone
    const now = total() * P(), sav = st.person.savings || 0;
    const pts = [now / (now + sav || 1)].concat(plan.years.map(y => y.concentration));
    const hold = Array(YEARS + 1).fill(now / (now + sav || 1));
    const all = [hold[0]].concat(baseAll.years.map(y => y.concentration));
    const X = i => x1 - (x1 - x0) * i / YEARS;              // RTL: now at the right, like the timeline
    const Y = v => y1 - (y1 - y0) * v;
    const path = arr => arr.map((v, i) => `${i ? 'L' : 'M'}${X(i).toFixed(1)},${Y(v).toFixed(1)}`).join('');
    let g = '';
    for (const v of [0, .25, .5, .75, 1]) g += `<line x1="${x0}" x2="${x1}" y1="${Y(v)}" y2="${Y(v)}" stroke="#eeebe3"/><text x="${x0 - 6}" y="${Y(v) + 4}" font-size="11" fill="#6b7280" text-anchor="end">${v * 100}%</text>`;
    for (let i = 0; i <= YEARS; i += 2) g += `<text x="${X(i)}" y="${y1 + 18}" font-size="11" fill="#6b7280" text-anchor="middle">${START - 1 + i}</text>`;
    const last = pts[5];
    $('card-conc').innerHTML = `<h3>כמה מהכסף במניה אחת <button type="button" class="why" data-why="conc" aria-label="איך מחושב?">?</button></h3>
      <p class="sub">${last < 0.005 ? `בסוף ${START + 4} שום דבר כבר לא תלוי במניה אחת.` : `בסוף ${START + 4} עדיין <b>${PCT(last)}</b> מהכסף במניה אחת.`}</p>
      <svg class="conc-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="חלק המניה מהכסף לפי שנה">${g}
        <path d="${path(hold)}" fill="none" stroke="#9aa3ad" stroke-width="2" stroke-dasharray="5 4"/>
        <path d="${path(all)}" fill="none" stroke="#c9c3b6" stroke-width="2"/>
        <path d="${path(pts)}" fill="none" stroke="var(--ink)" stroke-width="3" stroke-linejoin="round"/>
        ${pts.map((v, i) => `<circle cx="${X(i)}" cy="${Y(v)}" r="3" fill="var(--ink)"/>`).join('')}
      </svg>
      <div class="cmp-legend"><span><i style="background:var(--ink)"></i>התוכנית שלכם</span><span><i style="background:#9aa3ad"></i>להחזיק הכל</span><span><i style="background:#c9c3b6"></i>${baseAll.name}</span></div>
      ${sav ? '' : `<p class="fine">לא הוזנו חסכונות אחרים, ולכן היום הכל במניה. אפשר להוסיף אותם ב"הנתונים שלי".</p>`}`;
  }

  function renderRangeCard(res) {
    const el = $('card-range');
    const head = `<div class="range-head"><h3 style="margin:0">טווח התוצאות <span class="tag">סימולציה · לא תחזית</span> <button type="button" class="why" data-why="range" aria-label="איך מחושב הטווח?">?</button></h3><span class="spacer"></span>
      <span class="seg" role="group" aria-label="אופק"><button type="button" data-k="5" aria-pressed="${rangeK === 5}">בעוד 5 שנים</button><button type="button" data-k="10" aria-pressed="${rangeK === 10}">בעוד 10 שנים</button></span></div>`;
    if (!res) { el.innerHTML = head + `<p class="sub">מחשב 2,000 עתידים…</p>`; return; }
    const rows = [['plan', 'התוכנית שלכם', 'var(--ink)'], ['all', baseAll.name, '#8ea6cf'], ['hold', 'להחזיק הכל', '#c9a25a']];
    const k = rangeK, max = Math.max(...rows.map(([id]) => res[id][k].p90)) * 1.04;
    const L = v => (v / max * 100).toFixed(2) + '%';
    const edge = v => v / max > 0.8 ? 'transform:translateX(-100%)' : v / max < 0.12 ? 'transform:none' : '';   // keep labels inside the card
    const step = max > 4e6 ? 1e6 : max > 2e6 ? 5e5 : 2.5e5;
    let ticks = ''; for (let v = 0; v <= max; v += step) ticks += `<span style="left:${L(v)}">${v ? (v / 1e6).toLocaleString('en-US') + 'M' : '0'}</span>`;
    const r = res.plan[k], h = res.hold[k];
    el.innerHTML = head + `<p class="sub">בעוד ${k} שנים, בעתיד רע (1 מתוך 10) התוכנית שלכם משאירה <b>${SHORT(r.p10)}</b> נטו, ולהחזיק הכל משאיר <b>${SHORT(h.p10)}</b>. בעתיד טוב: ${SHORT(r.p90)} מול ${SHORT(h.p90)}. ${h.p10 < r.p10 * 0.85 ? 'להחזיק במניה אחת מגדיל גם את הסיכוי לסכום גבוה וגם את הנזק בעתיד רע.' : ''}</p>
      <div class="range">${rows.map(([id, name, c]) => { const q = res[id][k]; return `
        <span class="who"><b>${name}</b><small>חציון ${SHORT(q.p50)}</small></span>
        <span class="range-track" dir="ltr" aria-label="${name}: רע ${SHORT(q.p10)}, חציון ${SHORT(q.p50)}, טוב ${SHORT(q.p90)}">
          <span class="line"></span><span class="band5" style="left:${L(q.p10)};width:calc(${L(q.p90)} - ${L(q.p10)});background:${c};opacity:.35"></span>
          <span class="med" style="left:${L(q.p50)};background:${c}"></span>
          <span class="lbl lo" dir="rtl" style="left:${L(q.p10)};${edge(q.p10)}">רע ${SHORT(q.p10)}</span><span class="lbl hi" dir="rtl" style="left:${L(q.p90)};${edge(q.p90)}">טוב ${SHORT(q.p90)}</span>
        </span>`; }).join('')}
        <span></span><span class="range-axis" dir="ltr">${ticks}</span>
      </div>
      <p class="fine">הקו הכהה = החציון. הפס = 80% מהעתידים, מהעשירון הרע לטוב. התוכנית נשמרת במספר מניות, אז כשהמחיר זז, גם הנטו מכל מכירה זז.</p>`;
  }
  function scheduleSim() {
    const key = JSON.stringify([st.sells, st.person, data.grants, data.price, data.fx]);
    if (simCache && simCache.key === key) { renderRangeCard(simCache.res); return; }
    renderRangeCard(null);
    clearTimeout(simTimer);
    simTimer = setTimeout(() => {
      const strategies = { plan: st.sells, all: E.asap(lots, st.person, P(), START, YEARS, total()), hold: Array(YEARS).fill(0) };
      const res = E.simulate(lots, st.person, START, strategies, P(), Object.assign({}, E.SIM, { stockVol: histVol }));
      simCache = { key, res };
      renderRangeCard(res);
      renderPrint();
    }, 250);
  }

  /* ---------- printable plan ---------- */
  function renderPrint() {
    const gross = lots.reduce((a, l) => a + l.gross, 0);
    const who = D.isExample(data) ? 'נתוני דוגמה: לארה ברין, דמות בדויה' : 'הנתונים שלכם';
    const rows = plan.years.filter(y => y.shares).map(y => `<tr><td>${y.year}</td><td>${NUM(y.shares)}</td><td>${lots.filter(l => y.take[l.k]).map(l => `${esc(l.label)} (${y.take[l.k]})`).join(', ')}</td><td>${ILS(y.gross)}</td><td>${ILS(y.tax.total)}</td><td>${PCT(y.rate, 1)}</td><td>${ILS(y.net)}</td><td>${Math.round(y.fill.topRate * 100)}%${y.fill.overSurtax ? ' + יסף' : ''}</td><td>${NUM(y.sharesLeft)}</td></tr>`).join('');
    const sim = simCache && simCache.res;
    $('printout').innerHTML = `<h1>התוכנית שלי: מכירת מניות RSU, ${yearsTxt(START, START + YEARS - 1)}</h1>
      <p class="p-sub">${who} · הודפס ב-${new Date().toLocaleDateString('he-IL')} · מחיר ${data.price}$ × ${data.fx} ₪ = ${NUM(P())} ₪ למניה, לכל השנים</p>
      <div class="p-kpis"><div>שווי היום, לפני מס<b>${ILS(gross)}</b></div><div>נטו לפי התוכנית<b>${ILS(plan.totalNet)}</b></div><div>מס כולל<b>${ILS(plan.totalTax)} (${PCT(plan.rate, 1)})</b></div><div>אותן מניות, ${whenTxt(baseSame)}<b>מס ${ILS(baseSame.totalTax)}</b></div></div>
      <h2>מה מוכרים בכל שנה (ביולי)</h2>
      <table><thead><tr><th>שנה</th><th>מניות</th><th>מאילו הענקות</th><th>ברוטו</th><th>מס</th><th>שיעור</th><th>נטו</th><th>מדרגה עליונה</th><th>נשאר</th></tr></thead><tbody>${rows || '<tr><td colspan="9">אין מכירות בתוכנית</td></tr>'}</tbody>
      <tfoot><tr><th>סה"כ</th><th>${NUM(st.sells.reduce((a, b) => a + b, 0))}</th><th></th><th>${ILS(plan.totalGross)}</th><th>${ILS(plan.totalTax)}</th><th>${PCT(plan.rate, 1)}</th><th>${ILS(plan.totalNet)}</th><th></th><th>${NUM(plan.sharesLeft)}</th></tr></tfoot></table>
      ${sim ? `<h2>טווח תוצאות בעוד 10 שנים (סימולציה, לא תחזית)</h2><p>התוכנית: ${SHORT(sim.plan[10].p10)} עד ${SHORT(sim.plan[10].p90)} (חציון ${SHORT(sim.plan[10].p50)}) · ${baseAll.name}: ${SHORT(sim.all[10].p10)} עד ${SHORT(sim.all[10].p90)} · להחזיק הכל: ${SHORT(sim.hold[10].p10)} עד ${SHORT(sim.hold[10].p90)}</p>` : ''}
      <h2>הנחות</h2><ul>
        <li>סעיף 102, מסלול רווח הון. רכיב פירותי לפי מחיר ההענקה × שער הדולר בחודש ההענקה${data.grants.some(g => g.manual) ? ' (או כפי שהוזן ידנית)' : ''}.</li>
        <li>מדרגות 2026, קפואות עד 2027, ומ-2028 הצמדה משוערת של 2.5% בשנה. ${st.person.points} נקודות זיכוי. משכורת: ${st.person.salary ? ILS(st.person.salary) + ' בשנה עד ' + st.person.salaryUntil : 'אין'}.</li>
        <li>ביטוח לאומי ומס בריאות: 12.17% מלאים על הרכיב הפירותי עד התקרה השנתית (הערכה מלמעלה).</li>
        <li>בכל שנה מוכרים שילוב של הענקות כך שחלק הרכיב הפירותי שווה לממוצע של מה שנשאר, ולא מעבר לסוף מדרגת ה-20%. רק הענקות שעברו 24 חודשים.</li>
        <li>לא כלול: מניות שיבשילו בעתיד, מס על הכנסות אחרות, זיכויים מיוחדים, עמלות.</li></ul>
      <h2>לבדוק עם רואה חשבון</h2><ul><li>הרכיב הפירותי המדויק של כל הענקה (מהנאמן).</li><li>ביטוח לאומי בפועל לפי המשכורות של 12 החודשים האחרונים.</li><li>מס יסף וחלוקת הכנסות בין בני זוג.</li></ul>
      <p class="p-foot">RSU Buddy · "התוכנית שלי" (גרסת תצוגה) · מידע וחישובים בלבד, לא ייעוץ השקעות או מס · נוצר בדפדפן, בלי לשלוח נתונים · שאלות: rsu@amirnissim.com</p>`;
  }

  /* ---------- render all ---------- */
  function render() {
    compute();
    renderSample(); renderOwn(); renderPresets(); renderTips(); updateYears(); renderDetail();
    renderTaxCard(); renderConcCard(); scheduleSim(); renderPrint();
    persist();
  }
  function renderLight() {      // while dragging: skip the heavy parts
    compute(); renderOwn(); updateYears(); renderDetail(); renderTaxCard(); renderConcCard(); renderPresets(); renderTips();
  }

  /**
   * Set year i to n shares. If the holding is already fully planned, the extra shares are moved
   * from the latest later years first (selling sooner), then from the nearest earlier years.
   * Lowering a year leaves those shares unsold (held).
   */
  function setYear(i, n, light) {
    n = Math.max(0, Math.min(Math.round(n), total()));
    if (n === st.sells[i]) return;
    const sells = st.sells.slice();
    let need = n - (total() - sells.reduce((a, b, j) => j === i ? a : a + b, 0));   // shares missing from the free pool
    const donors = [];
    for (let j = YEARS - 1; j > i; j--) donors.push(j);
    for (let j = i - 1; j >= 0; j--) donors.push(j);
    for (const j of donors) { if (need <= 0) break; const x = Math.min(need, sells[j]); sells[j] -= x; need -= x; }
    sells[i] = n - Math.max(0, need);
    st.sells = sells; st.preset = 'custom'; sel = i; detailOpen = true;
    if (light) renderLight(); else render();
  }

  /* ---------- events ---------- */
  $('presets').addEventListener('click', e => { const b = e.target.closest('[data-preset]'); if (!b) return; applyPreset(b.dataset.preset); sel = Math.max(0, st.sells.findIndex(n => n > 0)); render(); });
  $('need').addEventListener('change', e => { const v = parseNum(e.target.value); if (v >= 0) { st.cashNeed = v; applyPreset('need'); render(); } });   // typing a need means: plan for it

  const yearsEl = $('years');
  yearsEl.addEventListener('click', e => {
    const step = e.target.closest('[data-step]');
    if (step) { const i = +step.dataset.i; setYear(i, st.sells[i] + Number(step.dataset.step)); return; }
    const s = e.target.closest('[data-sel]');
    if (s) { const i = +s.dataset.sel; detailOpen = !(sel === i && detailOpen); sel = i; renderLight(); return; }
    const li = e.target.closest('.yr');
    if (li && !e.target.closest('input,button,.y-bar')) { sel = +li.dataset.i; detailOpen = true; renderLight(); }
  });
  yearsEl.addEventListener('change', e => {
    const t = e.target; if (!t.matches('input[type=text]')) return;
    const v = parseNum(t.value); if (Number.isFinite(v)) setYear(+t.dataset.i, v); else render();
  });
  yearsEl.addEventListener('input', e => { const t = e.target; if (t.matches('input[type=range]')) setYear(+t.dataset.i, +t.value, true); });
  yearsEl.addEventListener('change', e => { if (e.target.matches('input[type=range]')) render(); });
  yearsEl.addEventListener('keydown', e => {
    const bar = e.target.closest('.y-bar'); if (!bar) return;
    const i = +bar.dataset.i, d = { ArrowUp: 10, ArrowRight: 10, ArrowDown: -10, ArrowLeft: -10, PageUp: 50, PageDown: -50 }[e.key];
    if (d) { e.preventDefault(); setYear(i, st.sells[i] + d); bar.focus(); }
    if (e.key === 'Home') { e.preventDefault(); setYear(i, 0); }
  });
  // drag a column's bar
  let drag = null;
  yearsEl.addEventListener('pointerdown', e => {
    const bar = e.target.closest('.y-bar'); if (!bar) return;
    e.preventDefault();
    dragScale = barScale();
    drag = { i: +bar.dataset.i, bar, rect: bar.getBoundingClientRect() };
    bar.setPointerCapture(e.pointerId); bar.classList.add('drag');
    moveDrag(e);
  });
  function moveDrag(e) {
    if (!drag) return;
    const frac = Math.max(0, Math.min(1, (drag.rect.bottom - e.clientY) / drag.rect.height));
    if (frac > 0.97) dragScale = Math.min(dragScale * 1.04, total() * P() * 1.05);   // holding at the top keeps growing the scale
    setYear(drag.i, frac * dragScale / P(), true);
  }
  yearsEl.addEventListener('pointermove', moveDrag);
  const endDrag = () => { if (!drag) return; drag.bar.classList.remove('drag'); drag = null; dragScale = null; render(); };
  yearsEl.addEventListener('pointerup', endDrag);
  yearsEl.addEventListener('pointercancel', endDrag);

  $('detail').addEventListener('click', e => { if (e.target.closest('[data-close]')) { detailOpen = false; renderDetail(); const li = yearItems()[sel]; if (li) li.scrollIntoView({ block: 'nearest' }); } });
  $('card-range').addEventListener('click', e => { const b = e.target.closest('[data-k]'); if (b) { rangeK = +b.dataset.k; renderRangeCard(simCache && simCache.res); } });

  /* why? popover */
  const pop = $('pop');
  let popFor = null;
  function closePop() { pop.hidden = true; if (popFor) popFor.setAttribute('aria-expanded', 'false'); popFor = null; }
  document.addEventListener('click', e => {
    const w = e.target.closest('.why');
    if (w) {
      e.preventDefault(); e.stopPropagation();
      if (popFor === w) { closePop(); return; }
      closePop();
      $('pop-body').innerHTML = (WHY[w.dataset.why] || (() => ''))();
      pop.hidden = false; popFor = w; popAt = Date.now(); w.setAttribute('aria-expanded', 'true');
      const r = w.getBoundingClientRect(), pw = pop.offsetWidth, ph = pop.offsetHeight;
      let left = Math.min(innerWidth - pw - 12, Math.max(12, r.left + r.width / 2 - pw / 2));
      let top = r.bottom + 8; if (top + ph > innerHeight - 8) top = Math.max(8, r.top - ph - 8);
      pop.style.left = left + 'px'; pop.style.top = top + 'px';
      return;
    }
    if (!e.target.closest('#pop')) closePop();
  }, true);
  document.addEventListener('keydown', e => { if (e.key === 'Escape') closePop(); });
  let popAt = 0;   // a scroll right after opening (e.g. the tap itself scrolling the page) shouldn't close it
  addEventListener('scroll', () => { if (!pop.hidden && Date.now() - popAt > 400) closePop(); }, { passive: true });
  addEventListener('resize', () => { closePop(); renderDetail(); });

  /* print, share */
  const doPrint = () => { renderPrint(); window.print(); };
  $('print').onclick = doPrint; $('print-top').onclick = doPrint;
  $('share').onclick = async () => {
    const url = location.origin + location.pathname;
    const msg = $('share-msg');
    try {
      if (navigator.share) { await navigator.share({ title: 'RSU Buddy · התוכנית שלי', text: 'כלי חינמי לתכנון מכירת מניות RSU בסעיף 102. הכל רץ בדפדפן.', url }); msg.textContent = 'נשלח. הקישור הוא לעמוד בלבד, בלי הנתונים שלכם.'; return; }
      await navigator.clipboard.writeText(url); msg.textContent = 'הקישור הועתק: ' + url + ' (בלי הנתונים שלכם).';
    } catch (err) { msg.textContent = 'אפשר להעתיק את הקישור מכאן: ' + url; }
  };

  /* ---------- data dialog ---------- */
  const dlg = $('data');
  function openData() { fillData(); dlg.showModal(); }
  $('open-data').onclick = openData;
  function grantRow(g, i) {
    const auto = !g.manual;
    return `<li class="g-row" data-i="${i}">
      <label><span>חודש הענקה</span><input type="text" data-f="date" value="${esc(g.date)}" placeholder="YYYY-MM" inputmode="numeric" aria-label="חודש הענקה, שורה ${i + 1}"></label>
      <label><span>מחיר הענקה ($)</span><input type="text" data-f="price" value="${g.price || ''}" inputmode="decimal" aria-label="מחיר הענקה, שורה ${i + 1}"></label>
      <label><span>מניות</span><input type="text" data-f="shares" value="${g.shares}" inputmode="numeric" aria-label="מניות, שורה ${i + 1}"></label>
      <label><span>רכיב פירותי למניה (₪)</span><input type="text" data-f="fps" value="${g.fps || ''}" class="${auto ? 'auto' : ''}" inputmode="decimal" title="${auto ? 'מחושב: מחיר ההענקה × שער הדולר באותו חודש' : 'הוזן ידנית'}" aria-label="רכיב פירותי למניה, שורה ${i + 1}"></label>
      <button type="button" class="g-del" data-del="${i}" aria-label="מחיקת שורה ${i + 1}">×</button></li>`;
  }
  function fillData() {
    $('f-price').value = data.price; $('f-fx').value = data.fx;
    const p = st.person;
    $('f-salary').value = NUM(p.salary); $('f-until').value = p.salaryUntil; $('f-points').value = p.points; $('f-savings').value = NUM(p.savings); $('f-capital').value = NUM(p.otherCapital);
    $('g-rows').innerHTML = data.grants.map(grantRow).join('');
  }
  function saveData(msg) {
    data.source = 'user';           // D.save() flags it back as the example if it still matches Lara exactly
    data = D.save(data); rebuildLots(); simCache = null;
    if (st.preset === 'custom') ensureSells(); else applyPreset(st.preset);
    sel = Math.min(sel, YEARS - 1);
    render();
    if (msg !== undefined) { $('g-msg').textContent = msg; $('g-msg').className = 'msg'; }
  }
  $('g-rows').addEventListener('change', e => {
    const t = e.target, row = t.closest('.g-row'); if (!row) return;
    const g = data.grants[+row.dataset.i], f = t.dataset.f;
    if (f === 'date') { const v = X.toYM(t.value) || (/^\d{4}-\d{2}$/.test(t.value) ? t.value : null); if (v) g.date = v; else { $('g-msg').textContent = 'חודש בפורמט YYYY-MM, למשל 2021-03'; $('g-msg').className = 'msg err'; return; } }
    else if (f === 'fps') { const v = parseNum(t.value); if (t.value.trim() === '' || !(v >= 0)) { g.manual = false; } else { g.manual = true; g.fps = v; } }
    else { const v = parseNum(t.value); if (v >= 0) g[f] = v; }
    saveData(''); $('g-rows').innerHTML = data.grants.map(grantRow).join('');
  });
  $('g-rows').addEventListener('click', e => { const b = e.target.closest('[data-del]'); if (!b) return; data.grants.splice(+b.dataset.del, 1); if (!data.grants.length) data.grants.push({ date: '2024-03', price: 140, shares: 0, manual: false }); saveData('השורה נמחקה.'); fillData(); });
  $('g-add').onclick = () => { const last = data.grants[data.grants.length - 1]; data.grants.push({ date: last ? E.addMonths(last.date, 12) : '2024-03', price: last ? last.price : 140, shares: 0, manual: false }); saveData(''); fillData(); const rows = $('g-rows').querySelectorAll('.g-row'); rows[rows.length - 1].querySelector('input').focus(); };
  $('g-reset').onclick = () => { data = D.reset(); st.person = Object.assign({}, DEFAULT_PERSON); st.cashNeed = DEFAULTS.cashNeed; st.preset = DEFAULTS.preset; saveData('חזרתם לנתונים של לארה ברין.'); fillData(); };
  $('g-file').onchange = async e => {
    const file = e.target.files[0]; e.target.value = ''; if (!file) return;
    try {
      const rows = (await X.readRows(file)).filter(r => r && r.some(v => String(v ?? '').trim()));
      const isNum = v => v !== '' && v != null && Number.isFinite(Number(v));
      const hasHeader = rows.length && !isNum(rows[0][1]);
      const body = hasHeader ? rows.slice(1) : rows, grants = [], bad = [];
      body.forEach((r, i) => {
        const d0 = X.toYM(r[0]);
        if (d0 && isNum(r[1]) && isNum(r[2])) { const manual = isNum(r[3]) && String(r[4] ?? '').trim() !== 'מחושב'; grants.push({ date: d0, price: Number(r[1]), shares: Number(r[2]), manual, fps: manual ? Number(r[3]) : 0 }); }
        else bad.push(i + (hasHeader ? 2 : 1));
      });
      if (!grants.length) throw new Error('לא נמצאו שורות תקינות');
      data.grants = grants; saveData(`יובאו ${grants.length} הענקות.` + (bad.length ? ` שורות שלא נקראו: ${bad.join(', ')}.` : '')); fillData();
    } catch (err) { $('g-msg').textContent = 'הייבוא נכשל: ' + err.message + '. סדר העמודות: חודש הענקה, מחיר הענקה, מניות, ורשות: רכיב פירותי למניה.'; $('g-msg').className = 'msg err'; }
  };
  const personField = (id, key, min, max) => $(id).addEventListener('change', e => {
    const v = parseNum(e.target.value);
    if (Number.isFinite(v) && v >= min && v <= max) { st.person[key] = v; simCache = null; if (st.preset !== 'custom') applyPreset(st.preset); render(); }
    else e.target.value = key === 'points' || key === 'salaryUntil' ? st.person[key] : NUM(st.person[key]);
  });
  personField('f-salary', 'salary', 0, 1e8); personField('f-until', 'salaryUntil', 2000, 2100); personField('f-points', 'points', 0, 20);
  personField('f-savings', 'savings', 0, 1e10); personField('f-capital', 'otherCapital', 0, 1e9);
  const marketField = (id, key) => $(id).addEventListener('change', e => { const v = parseNum(e.target.value); if (v > 0) { data[key] = v; saveData(); } else e.target.value = data[key]; });
  marketField('f-price', 'price'); marketField('f-fx', 'fx');

  /* On a phone the lots list starts folded, so the plan is reachable; on a wide screen it is always open. */
  const phoneMQ = matchMedia('(max-width: 700px)');
  const syncLots = () => { $('lots-box').open = !phoneMQ.matches; };
  phoneMQ.addEventListener('change', syncLots); syncLots();

  /* ---------- go ---------- */
  rebuildLots(); ensureSells();
  sel = Math.max(0, st.sells.findIndex(n => n > 0));
  render();
  window.__plan = { get state() { return st; }, get plan() { return plan; } };   // for the browser checks in test/
})();
