/* ==========================================================================
   play.js — המסכים של "עשר שנים בעשר דקות"
   פתיחה → 10 תורות (שנה בכל תור) → השוק עונה → סוף: אותו עשור, 1,000 עשורים,
   מה המשחק לימד, וכרטיס הכלל.
   שום ערך לא נשלח לשום מקום. הקישור "לאתגר עמית" מכיל רק את מספר העשור.
   ========================================================================== */
(function () {
  'use strict';
  const T = window.TenYears, D = window.RSUData;
  const $ = id => document.getElementById(id);
  const REPLAY_SEED = 20270101;

  /* ---------- עיצוב מספרים ---------- */
  const nf = new Intl.NumberFormat('he-IL', { maximumFractionDigits: 0 });
  const ils = v => nf.format(Math.round(v)) + ' ₪';
  const ilsK = v => nf.format(Math.round(v / 1000) * 1000) + ' ₪';
  const pct = (v, d = 0) => (v * 100).toFixed(d) + '%';
  // עטיפה בכיוון שמאל-לימין, כדי שהסימן יופיע לפני המספר גם בתוך טקסט עברי
  const signed = v => '\u2066' + (v >= 0 ? '+' : '−') + Math.abs(Math.round(v * 100)) + '%\u2069';
  function short(v) {
    if (Math.abs(v) >= 1e6) return (v / 1e6).toFixed(v >= 1e7 ? 0 : 1).replace(/\.0$/, '') + ' מיליון';
    return nf.format(Math.round(v / 1000)) + ' אלף';
  }
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  /* ---------- מצב ---------- */
  const S = {
    who: 'lara', mode: 'sim', seed: null, histStart: null, challenged: false,
    setup: null, path: null, t: 0, held: null, fund: 0, basis: 0, fractions: [], sold: [], sales: [],
  };

  /* ---------- כותרות בדויות לעשור המדומה (לפי התשואה של השנה) ---------- */
  const HEADS = [
    [-Infinity, ['משבר בטכנולוגיה: מניות הענן והפרסום נופלות יחד', 'רגולטורים דורשים להפריד את עסקי הפרסום', 'מתחרה חדש בחיפוש נוגס בנתח השוק']],
    [-0.10, ['האטה בשוק הפרסום הדיגיטלי', 'ההוצאות על מרכזי נתונים מכבידות על הרווח', 'קנס גדול באירופה ועוד תביעות בדרך']],
    [0.10, ['שנה שקטה: הכנסות בצמיחה מתונה', 'השוק מחכה לראות אם ההשקעה ב-AI תחזיר את עצמה', 'המניה כמעט לא זזה']],
    [0.35, ['הענן צומח מהר מהצפוי', 'דוחות חזקים ותוכנית רכישה עצמית', 'מוצר AI חדש מתקבל יפה']],
    [Infinity, ['גל אופוריה במניות AI', 'הכנסות הענן מכפילות את עצמן', 'המשקיעים מתמחרים מחדש את כל התחום']],
  ];
  function headline(r, t) {
    const bucket = r < -0.30 ? 0 : r < -0.10 ? 1 : r < 0.10 ? 2 : r < 0.35 ? 3 : 4;
    const list = HEADS[bucket][1];
    return list[((S.seed || 7) + t * 31) % list.length];
  }

  /* ---------- פתיחה ---------- */
  function dataFor(who) {
    const d = D.load();
    if (who === 'mine' && !D.isExample(d)) return d;
    return D.EXAMPLE;
  }
  function hasMine() { return !D.isExample(D.load()); }
  function readSalary() { return Number(String($('salary').value).replace(/[^\d]/g, '')) || 0; }

  function buildSetup() {
    const d = dataFor(S.who);
    const salary = S.who === 'lara' ? 0 : readSalary();
    return { grants: T.prepGrants(d), priceILS: d.price * d.fx, priceUSD: d.price, fx: d.fx, salary, salaryAfter: salary, who: S.who };
  }

  function renderIntro() {
    document.querySelectorAll('#who .seg-b').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.who === S.who)));
    document.querySelectorAll('#mode .seg-b').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.mode === S.mode)));
    const mineOk = hasMine();
    $('mine-sub').textContent = mineOk ? 'מהעמוד "נתונים", נשאר בדפדפן' : 'עוד לא הוזנו. אפשר בעמוד "נתונים"';
    $('salary-row').hidden = S.who === 'lara';
    const h = $('holding');
    if (S.who === 'mine' && !mineOk) {
      h.innerHTML = '<p>עוד לא הזנתם נתונים בדפדפן הזה. <a href="/data/">לעמוד "נתונים"</a>: מזינים את טבלת ההענקות פעם אחת, היא נשמרת רק אצלכם, וחוזרים לכאן.</p>';
      $('start').disabled = true;
      return;
    }
    const setup = buildSetup();
    const shares = setup.grants.reduce((a, g) => a + g.shares, 0);
    $('start').disabled = !shares;
    if (!shares) { h.innerHTML = '<p>בטבלת ההענקות שלכם אין מניות זמינות. <a href="/data/">לעמוד "נתונים"</a></p>'; return; }
    const now = T.todayNet(setup);
    const years = setup.grants.map(g => g.date.slice(0, 4));
    const who = S.who === 'lara'
      ? '<b>לארה ברין</b>, דמות בדויה: עבדה בגוגל 2015–2026, קיבלה הענקה כל מרץ, לא מכרה כלום. <a href="/lara/">עוד עליה</a>'
      : '<b>המניות שלכם</b>, מהעמוד "נתונים" (נשארות בדפדפן). <a href="/data/">עריכה</a>';
    h.innerHTML = `<p class="h-who">${who}</p>
      <dl class="h-stats">
        <div><dt>מניות</dt><dd>${nf.format(shares)}</dd></div>
        <div><dt>שוות היום</dt><dd>${ilsK(now.value)}</dd></div>
        <div><dt>ביד אחרי מס, אם מוכרים הכל ב-2027</dt><dd>${ilsK(now.net)} <small>(${pct(now.tax / now.value, 1)} מס)</small></dd></div>
      </dl>
      <p class="h-note">${setup.grants.length} הענקות, ${years[0]}–${years[years.length - 1]} · מחיר פתיחה ${nf.format(setup.priceUSD)} $ × ${setup.fx} ₪ לדולר</p>`;
  }

  function startGame() {
    S.setup = buildSetup();
    if (S.mode === 'sim') {
      if (!S.seed || !S.challenged) S.seed = 1 + Math.floor(Math.random() * 999999);
      S.path = T.simulatedPath(T.rng(S.seed));
      S.histStart = null;
    } else {
      const starts = T.historicalStarts();
      if (!S.histStart || !S.challenged) S.histStart = starts[Math.floor(Math.random() * starts.length)];
      S.path = T.historicalPath(S.histStart);
      S.seed = S.seed || 1 + Math.floor(Math.random() * 999999);
    }
    S.challenged = false;
    S.t = 0; S.held = S.setup.grants.map(g => g.shares); S.fund = 0; S.basis = 0;
    S.fractions = []; S.sold = []; S.sales = [];
    saveGame();
    show('turn');
    renderTurn();
    window.scrollTo(0, 0);
  }

  /* ---------- תור ---------- */
  const totalHeld = () => S.held.reduce((a, b) => a + b, 0);
  const year = () => T.START_YEAR + S.t;
  const priceNow = () => S.setup.priceILS * S.path.g[S.t];

  function previewSale(n) {
    const take = T.pickLots(S.setup.grants, S.held, n, year() + '-' + T.SALE_MONTH);
    return { take, s: T.sale(S.setup.grants, take, priceNow(), year(), S.setup.salary) };
  }

  function renderTurn() {
    const y = year(), held = totalHeld(), p = priceNow();
    $('t-year').textContent = y;
    $('t-of').textContent = `שנה ${S.t + 1} מתוך 10`;
    // נקודות התקדמות
    $('pips').innerHTML = Array.from({ length: 10 }, (_, k) => {
      const cls = k < S.t ? (S.path.r[k + 1] >= 0 ? 'up' : 'down') : k === S.t ? 'now' : '';
      return `<li class="${cls}"><span class="sr">${T.START_YEAR + k}</span></li>`;
    }).join('');

    // שוק
    $('m-tag').textContent = S.mode === 'sim' ? 'מדומה' : 'אמיתי, מעשור מסתורי';
    $('m-tag').className = 'tag ' + (S.mode === 'sim' ? 'sim' : 'real');
    $('m-price').textContent = nf.format(Math.round(p));
    const chg = $('m-chg');
    if (S.t === 0) { chg.textContent = 'נקודת הפתיחה'; chg.className = 'chg flat'; }
    else { const r = S.path.r[S.t]; chg.textContent = signed(r) + ' בשנה'; chg.className = 'chg ' + (r >= 0 ? 'up' : 'down'); }
    renderSpark();
    $('m-head').innerHTML = S.t === 0
      ? 'ינואר 2027. כל המניות כבר שלכם. מה שמוכרים עובר, אחרי מס, לקרן מפוזרת. בסוף העשור סופרים כמה נשאר ביד.'
      : S.mode === 'sim'
        ? `<span class="tag sim">כותרת בדויה</span> ${esc(headline(S.path.r[S.t], S.t))}`
        : `<span class="tag real">אמיתי</span> כך זזה GOOG בשנה הזאת של העשור המסתורי. איזה עשור? בסוף.`;

    // ערימה ושווי
    const fundNet = S.fund - 0.25 * Math.max(0, S.fund - S.basis);
    const all = previewSale(held).s;
    $('w-shares').textContent = ils(held * p);
    $('w-fund').textContent = ils(S.fund);
    const netNow = all.net + fundNet, start = T.todayNet(S.setup).net;
    $('w-net').textContent = ils(netNow);
    $('w-start').innerHTML = S.t === 0 ? 'זו נקודת הפתיחה שלכם' : `בהתחלה: ${ils(start)} · <span class="${netNow >= start ? 'up' : 'down'}">${signed(netNow / start - 1)}</span>`;

    // החלטה
    const sl = $('d-slider');
    sl.max = held; sl.value = 0; sl.disabled = held === 0;
    $('d-of').textContent = held ? `מתוך ${nf.format(held)}` : 'כבר מכרתם הכל';
    renderChips();
    update();
  }

  function renderChips() {
    const held = totalHeld();
    const chips = [];
    chips.push(['כלום', 0]);
    if (held) {
      const b = T.sharesToBracketTop(S.setup.grants, S.held, priceNow(), year(), S.setup.salary);
      const info = T.bracketInfo(S.setup.salary, 0, 0, year());
      const band = info.bands.find(x => x.to > S.setup.salary && x.to >= 228000 * info.bands[0].to / TAX.brackets[0][0]) || info.bands[4];
      if (b > 0 && b < held) chips.push([`עד סוף מדרגת ${Math.round(band.rate * 100)}%`, b, 'bracket']);
      const q = Math.round(held / 4), h = Math.round(held / 2);
      if (q > 0 && q !== b) chips.push(['רבע', q]);
      if (h > 0 && h !== b) chips.push(['חצי', h]);
      if (S.t > 0 && S.t < 9) { const even = Math.ceil(held / (10 - S.t)); if (even > 0 && ![q, h, b].includes(even)) chips.push([`שווה עד הסוף (${10 - S.t} שנים)`, even]); }
      chips.push(['הכל', held]);
    }
    $('chips').innerHTML = chips.map(([label, n, k]) =>
      `<button type="button" class="chip${k ? ' ' + k : ''}" data-n="${n}"><b>${esc(label)}</b><span>${nf.format(n)}</span></button>`).join('');
  }

  function renderSpark() {
    const svg = $('spark'), W = 300, H = 70, pad = 6;
    const pts = S.path.g.slice(0, S.t + 1).map(g => g * S.setup.priceILS);
    const lo = Math.min(...pts, S.setup.priceILS) * 0.92, hi = Math.max(...pts, S.setup.priceILS) * 1.06;
    // ציר הזמן משמאל לימין, כמו בכל גרף מחירים (גם באתרים בעברית)
    const x = k => pad + (W - 2 * pad) * k / 10;
    const yy = v => H - pad - (H - 2 * pad) * (v - lo) / Math.max(1, hi - lo);
    const d = pts.map((v, k) => (k ? 'L' : 'M') + x(k).toFixed(1) + ' ' + yy(v).toFixed(1)).join(' ');
    const base = yy(S.setup.priceILS).toFixed(1);
    const last = pts[pts.length - 1];
    svg.innerHTML = `<line x1="${pad}" x2="${W - pad}" y1="${base}" y2="${base}" class="sp-base"/>
      <line x1="${x(S.t)}" x2="${x(10)}" y1="${yy(last).toFixed(1)}" y2="${yy(last).toFixed(1)}" class="sp-future"/>
      ${pts.length > 1 ? `<path d="${d}" class="sp-line"/>` : ''}
      <circle cx="${x(S.t)}" cy="${yy(last).toFixed(1)}" r="4.5" class="sp-dot"/>`;
  }

  function renderPile(n) {
    const held = totalHeld(), start = S.setup.grants.reduce((a, g) => a + g.shares, 0);
    const units = [1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000, 2000, 5000];
    const unit = units.find(u => start / u <= 40) || 10000;
    const tokens = Math.ceil(held / unit), selling = n > 0 ? Math.max(1, Math.round(n / unit)) : 0;
    const gone = Math.ceil(start / unit) - tokens;
    let html = '';
    for (let k = 0; k < tokens; k++) html += `<i class="tok${k >= tokens - selling ? ' sell' : ''}"></i>`;
    for (let k = 0; k < gone; k++) html += '<i class="tok gone"></i>';
    $('pile').innerHTML = html;
    $('pile-legend').textContent = `כל אסימון = ${nf.format(unit)} מניות` + (gone ? ' · שקופים: כבר נמכרו' : '');
  }

  function update() {
    const n = Number($('d-slider').value), held = totalHeld();
    const { s } = previewSale(n);
    $('d-n').textContent = nf.format(n);
    $('d-slider').setAttribute('aria-valuetext', `${nf.format(n)} מניות מתוך ${nf.format(held)}`);
    $('d-unit').textContent = n === 1 ? 'מניה' : 'מניות';
    renderPile(n);
    $('r-value').textContent = ils(s.value);
    $('r-fruit').textContent = ils(s.fruit);
    $('r-gain').textContent = ils(s.gain);
    $('r-tax').textContent = ils(s.tax);
    $('r-rate').textContent = s.value ? `(${pct(s.tax / s.value, 1)} מהתמורה)` : '';
    $('r-net').textContent = ils(s.net);
    const fw = s.value ? s.fruit / s.value : 0;
    $('r-split').firstElementChild.style.width = pct(fw, 2);
    $('r-split').lastElementChild.style.width = pct(s.value ? 1 - fw : 0, 2);
    renderMeter(s);
    document.querySelectorAll('#chips .chip').forEach(c => c.setAttribute('aria-pressed', String(Number(c.dataset.n) === n)));
    const next = year() + 1;
    const last = S.t === 9;
    $('go').textContent = n === 0
      ? (last ? 'מחזיקים ומסיימים את העשור' : `מחזיקים ועוברים ל-${next}`)
      : (last ? `מוכרים ${nf.format(n)} ומסיימים את העשור` : `מוכרים ${nf.format(n)} ועוברים ל-${next}`);
    if (!held) $('go').textContent = last ? 'מסיימים את העשור' : `עוברים ל-${next}`;
  }

  function renderMeter(s) {
    const info = T.bracketInfo(S.setup.salary, s.fruit, s.gain, year());
    // מציגים עד קצת אחרי המדרגה הרלוונטית, כדי שהתנועה תהיה גלויה (לא כל הסרגל מדרגות של 35% ו-47%)
    const scale = Math.max(info.bands[2].to * 1.2, info.work * 1.3);
    const w = v => Math.max(0, Math.min(100, v / scale * 100));
    let html = info.bands.map(b => {
      const from = w(b.from), to = w(Math.min(b.to, scale));
      if (to <= from) return '';
      return `<span class="band r${Math.round(b.rate * 100)}" style="inset-inline-start:${from}%;width:${to - from}%"><em>${Math.round(b.rate * 100)}%</em></span>`;
    }).join('');
    if (info.salary > 0) html += `<span class="fill sal" style="inset-inline-start:0;width:${w(info.salary)}%"></span>`;
    if (info.fruit > 0) html += `<span class="fill fr" style="inset-inline-start:${w(info.salary)}%;width:${w(info.work) - w(info.salary)}%"></span>`;
    $('meter-bar').innerHTML = html;
    const notes = [];
    if (!s.value) notes.push(info.salary ? `המשכורת (${ils(info.salary)}) כבר ממלאת עד מדרגת ${Math.round(info.rate * 100)}%. כל רכיב פירותי יתחיל משם.` : 'בלי משכורת, הרכיב הפירותי מתחיל מהמדרגה הנמוכה. רווח ההון תמיד 25%, בכל כמות.');
    else notes.push(`הרכיב הפירותי${info.salary ? ', מעל המשכורת,' : ''} מגיע עד מדרגת <b>${Math.round(info.rate * 100)}%</b>.`);
    if (info.surtax) notes.push(`<span class="warn">סך ההכנסה השנה (${ils(info.total)}) עובר את סף מס היסף (${ils(info.threshold)}): עוד 3% על מה שמעליו.</span>`);
    if (s.early) notes.push(`<span class="warn">${nf.format(s.early)} מניות עוד לא עברו 24 חודשים מההענקה: כל השווי שלהן ממוסה כמו משכורת.</span>`);
    $('meter-note').innerHTML = notes.join(' ');
  }

  function commit() {
    if (!$('answer').hidden) return;
    const n = Number($('d-slider').value), held = totalHeld();
    const { take, s } = previewSale(n);
    take.forEach((k, i) => { S.held[i] -= k; });
    S.fund += s.net; S.basis += s.net;
    S.fractions.push(held ? n / held : 0);
    S.sold.push(n); S.sales.push(s);
    // השוק עונה
    const before = S.fund;
    S.fund *= S.path.f[S.t + 1];
    showAnswer(before);
  }

  function showAnswer(fundBefore) {
    const k = S.t + 1, r = S.path.r[k], last = k === 10;
    $('a-k').textContent = last ? 'השוק עונה בפעם האחרונה' : 'השוק עונה';
    $('a-h').textContent = last ? 'ינואר 2037' : String(T.START_YEAR + k);
    const ret = $('a-ret');
    ret.textContent = signed(r);
    ret.className = 'a-ret ' + (r >= 0 ? 'up' : 'down');
    $('a-price').textContent = `מחיר מניה: ${ils(S.setup.priceILS * S.path.g[k])}` + (totalHeld() ? ` · ${nf.format(totalHeld())} מניות שוות עכשיו ${ils(totalHeld() * S.setup.priceILS * S.path.g[k])}` : '');
    $('a-head').innerHTML = S.mode === 'sim'
      ? `<span class="tag sim">כותרת בדויה</span> ${esc(headline(r, k))}`
      : '<span class="tag real">תשואה אמיתית</span> מהעשור המסתורי';
    const fr = S.path.f[k] - 1;
    $('a-fund').textContent = fundBefore > 0 ? `הקרן המפוזרת: ${signed(fr)}${S.mode === 'real' ? ' (קבוע, הנחה)' : ' (מדומה)'} · עכשיו ${ils(S.fund)}` : 'אין עדיין כסף בקרן המפוזרת.';
    $('a-go').textContent = last ? 'לתוצאות' : `להחלטה של ${T.START_YEAR + k}`;
    const a = $('answer');
    a.hidden = false;
    a.classList.remove('in'); void a.offsetWidth; a.classList.add('in');
    $('a-go').focus();
  }

  function nextTurn() {
    if ($('answer').hidden) return;
    $('answer').hidden = true;
    S.t++;
    saveGame();
    if (S.t >= 10) { endGame(); return; }
    renderTurn();
    $('t-year').focus({ preventScroll: true });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  /* ---------- סוף ---------- */
  function endGame() {
    show('end');
    window.scrollTo(0, 0);
    $('end-h').textContent = 'סופרים…';
    $('e-lead').textContent = 'משחקים את ההחלטות שלכם ב-1,000 עשורים נוספים. זה לוקח שנייה.';
    ['e-bars', 'e-range', 'e-luck', 'e-lessons', 'rule-card'].forEach(id => { $(id).innerHTML = ''; });
    setTimeout(computeEnd, 30);
  }

  function computeEnd() {
    const setup = S.setup, path = S.path;
    const you = T.play(setup, path, T.scheduleRule(S.fractions));
    const here = T.RULES.map(r => ({ rule: r, res: T.play(setup, path, r.fn) }));
    const rep = T.replays(setup, S.fractions, REPLAY_SEED);
    const now = T.todayNet(setup);
    const R = { you, here, rep, now };
    S.result = R;

    $('end-h').innerHTML = `נשארו לכם <span class="big">${ilsK(you.final)}</span> אחרי מס`;
    $('e-lead').textContent = `בינואר 2027 יכולתם לקחת ${ilsK(now.net)} ביד (למכור הכל ולשלם את המס). ` +
      (you.final >= now.net ? `אחרי עשר שנים יש לכם פי ${(you.final / now.net).toFixed(1)}.` : `אחרי עשר שנים יש לכם פחות מזה.`);
    const rv = $('e-reveal');
    if (S.mode === 'real') {
      const mult = path.g[10];
      rv.hidden = false;
      rv.innerHTML = `<b>העשור המסתורי: ${S.histStart}–${S.histStart + 10}.</b> המחיר של GOOG בשקלים השתנה בו פי ${mult.toFixed(1)}. זכרו: GOOG היא מניה שאנחנו כבר יודעים שהצליחה. העשור הבא לא חייב להיראות ככה, ולכן ההשוואה של 1,000 עשורים למטה חשובה יותר.`;
    } else rv.hidden = true;

    renderBars(R);
    renderRange(R);
    renderLuck(R);
    renderLessons(R);
    renderRuleCard(R);
    $('end-h').setAttribute('tabindex', '-1');
    $('end-h').focus({ preventScroll: true });
  }

  function renderBars(R) {
    const rows = [{ name: 'אתם', v: R.you.final, you: true }].concat(R.here.map(h => ({ name: h.rule.name, v: h.res.final })));
    rows.sort((a, b) => b.v - a.v);
    const max = Math.max(...rows.map(r => r.v), R.now.net);
    $('e-bars').innerHTML = rows.map(r => `<div class="bar-row${r.you ? ' you' : ''}">
        <span class="bar-name">${esc(r.name)}</span>
        <span class="bar-track"><span class="bar" style="width:${(r.v / max * 100).toFixed(1)}%"></span><span class="bar-now" style="inset-inline-start:${(R.now.net / max * 100).toFixed(1)}%" title="היום"></span></span>
        <b class="bar-v">${short(r.v)}</b>
      </div>`).join('') + `<p class="bar-legend"><i></i>הקו: מה שיכולתם לקחת כבר בינואר 2027 (${short(R.now.net)})</p>`;
    const best = rows[0], rank = rows.findIndex(r => r.you) + 1;
    const twin = R.here.find(h => Math.abs(h.res.final - R.you.final) < 0.002 * R.you.final);
    $('e-bars-say').textContent = twin
      ? `שיחקתם בדיוק כמו "${twin.rule.name}". ${best.you || best.name === twin.rule.name ? 'בעשור הזה זה השאיר הכי הרבה.' : `בעשור הזה "${best.name}" השאיר יותר.`} אבל עשור אחד הוא לא מבחן: בואו נראה 1,000.`
      : best.you
      ? 'בעשור הזה עשיתם יותר מכל ארבעת הכללים. עכשיו השאלה: זה בגלל ההחלטות או בגלל העשור?'
      : `בעשור הזה "${best.name}" השאיר הכי הרבה. אתם במקום ה-${rank} מתוך 5. אבל עשור אחד הוא לא מבחן: בואו נראה 1,000.`;
  }

  function renderRange(R) {
    const rows = [{ name: 'אתם', st: R.rep.you, here: R.you.final, you: true }]
      .concat(R.rep.rules.map((st, i) => ({ name: st.rule.name, st, here: R.here[i].res.final })));
    const lo = Math.min(...rows.map(r => Math.min(r.st.p10, r.here)), R.now.net) * 0.9;
    const hi = Math.max(...rows.map(r => Math.max(r.st.p90, r.here))) * 1.04;
    const x = v => ((v - lo) / (hi - lo) * 100).toFixed(2);
    const ticks = niceTicks(lo, hi, 4);
    $('e-range').setAttribute('aria-label', rows.map(r => `${r.name}: ב-8 מתוך 10 עשורים בין ${short(r.st.p10)} ל-${short(r.st.p90)}, באמצע ${short(r.st.p50)}`).join('. '));
    $('e-range').innerHTML = `<div class="rg-axis">${ticks.map(t => `<span style="inset-inline-start:${x(t)}%">${short(t)}</span>`).join('')}</div>` +
      rows.map(r => `<div class="rg-row${r.you ? ' you' : ''}">
        <span class="rg-name">${esc(r.name)}</span>
        <span class="rg-track">
          <span class="rg-now" style="inset-inline-start:${x(R.now.net)}%"></span>
          <span class="rg-bar" style="inset-inline-start:${x(r.st.p10)}%;width:${(x(r.st.p90) - x(r.st.p10)).toFixed(2)}%"></span>
          <span class="rg-mid" style="inset-inline-start:${x(r.st.p50)}%"></span>
          <span class="rg-here" style="inset-inline-start:${x(r.here)}%"></span>
        </span>
      </div>`).join('') + `<p class="rg-foot"><i></i>הקו המקווקו: ${short(R.now.net)}, מה שאפשר לקחת כבר היום</p>`;
  }
  function niceTicks(lo, hi, n) {
    const step0 = (hi - lo) / n, mag = Math.pow(10, Math.floor(Math.log10(step0)));
    const step = [1, 2, 2.5, 5, 10].map(m => m * mag).find(s => s >= step0) || 10 * mag;
    const out = []; for (let v = Math.ceil(lo / step) * step; v <= hi; v += step) out.push(v);
    return out;
  }

  function renderLuck(R) {
    const st = R.rep.you, v = R.you.final;
    const below = st.sorted.filter(x => x < v).length / st.sorted.length;
    const hold = R.rep.rules.find(r => r.rule.id === 'hold'), all = R.rep.rules.find(r => r.rule.id === 'all');
    const items = [];
    items.push(`<b>העשור שקיבלתם היה טוב מ-${Math.round(below * 100)}% מהעשורים.</b> ` +
      (below >= 0.7 ? 'כלומר, חלק גדול מהתוצאה הוא מזל.' : below <= 0.3 ? 'כלומר, לא היה לכם מזל. עם אותן החלטות, ברוב העשורים היה נשאר יותר.' : 'עשור די רגיל: התוצאה משקפת את ההחלטות, לא מזל חריג.'));
    items.push(`אותן החלטות ב-1,000 עשורים: באמצע <b>${short(st.p50)}</b>. ב-1 מתוך 10 העשורים הרעים פחות מ-<b>${short(st.p10)}</b>, וב-1 מתוך 10 הטובים יותר מ-<b>${short(st.p90)}</b>.`);
    const soldAny = S.sold.some(n => n > 0);
    if (soldAny && S.fractions[0] < 0.99) items.push(`לעומת "מחזיקים הכל": הכלל שלכם השאיר יותר ב-${Math.round(R.rep.beatHold * 100)}% מהעשורים. בעשורים הרעים (1 מתוך 10): ${short(st.p10)} אצלכם, ${short(hold.p10)} אצל מי שהחזיקו.`);
    if (soldAny && S.fractions[0] < 0.99) items.push(`לעומת "מוכרים הכל עכשיו": הכלל שלכם השאיר יותר ב-${Math.round(R.rep.beatAll * 100)}% מהעשורים.`);
    if (!soldAny) items.push(`לא מכרתם כלום. ב-${Math.round(hold.sorted.filter(x => x < R.now.net).length / hold.sorted.length * 100)}% מהעשורים, מי שהחזיקו הכל סיימו עם פחות ממה שיכלו לקחת ביד כבר ב-2027.`);
    if (S.fractions[0] >= 0.99) items.push(`מכרתם הכל בתור הראשון. בעשורים הטובים (1 מתוך 10) "מחזיקים הכל" הגיעו ליותר מ-${short(hold.p90)}, אבל בעשורים הרעים לפחות מ-${short(hold.p10)}. אתם ויתרתם על שני הקצוות.`);
    $('e-luck').innerHTML = items.map(i => `<li>${i}</li>`).join('');
  }

  function renderLessons(R) {
    const setup = S.setup, L = [];
    // 1. המס מול השוק
    const shares = setup.grants.reduce((a, g) => a + g.shares, 0);
    const half = Math.floor(shares / 2), held = setup.grants.map(g => g.shares);
    const take1 = T.pickLots(setup.grants, held, half, T.START_YEAR + '-' + T.SALE_MONTH);
    const s1 = T.sale(setup.grants, take1, setup.priceILS, T.START_YEAR, setup.salary);
    const rest = held.map((h, i) => h - take1[i]);
    const s2 = T.sale(setup.grants, rest, setup.priceILS, T.START_YEAR + 1, setup.salary);
    const saving = R.now.tax - (s1.tax + s2.tax);
    R.splitSaving = saving;
    const spread = R.rep.you.p90 - R.rep.you.p10;
    L.push(['המס זז באלפים. השוק זז במאות אלפים.',
      `אם מוכרים הכל, פריסה על שנתיים במקום שנה אחת חוסכת כאן כ-${ilsK(Math.max(0, saving))} במס (באותו מחיר). הפער בין עשור רע לעשור טוב, עם אותן החלטות שלכם: ${short(spread)} ₪. ` +
      (saving > 0.04 * R.now.value ? 'אצלכם גם המס חשוב, כי המשכורת דוחפת את הרכיב הפירותי למדרגות גבוהות.' : 'ההחלטה הגדולה היא כמה להשאיר במניה אחת. החיסכון במס הוא הדובדבן.')]);
    // 2. ריכוז
    const end = R.you.googShare;
    const hold = R.rep.rules.find(r => r.rule.id === 'hold');
    const under = hold.sorted.filter(x => x < R.now.net).length / hold.sorted.length;
    L.push(['מניה אחת היא הימור, גם כשהיא טובה.',
      (end < 0.005 ? 'מכרתם את כל המניות, אז הסיכון של מניה אחת ירד לאפס. מנגד, ויתרתם על העשורים הגדולים שלה, לפחות בחלקם. במודל,' : `בסוף העשור ${Math.round(end * 100)}% מהכסף שלכם (לפני מס) עדיין היה ב-GOOG. במודל,`) + ` מי שהחזיקו הכל סיימו ב-${Math.round(under * 100)}% מהעשורים עם פחות ממה שיכלו לקחת ביד כבר היום, אבל בעשורים הטובים הגיעו הכי רחוק. זה המחיר של ריכוז: טווח רחב מאוד.`]);
    // 3. הרכיב הפירותי
    const fruitShare = R.now.fruit / R.now.value;
    const maxFruit = Math.max(0, ...S.sales.map(s => s.fruit));
    const maxYear = S.sales.findIndex(s => s.fruit === maxFruit);
    let fruitLine = '';
    if (maxFruit > 0) {
      const info = T.bracketInfo(setup.salary, maxFruit, 0, T.START_YEAR + maxYear);
      fruitLine = ` בשנה הכבדה שלכם (${T.START_YEAR + maxYear}) הרכיב הפירותי הגיע ל-${ilsK(maxFruit)}, עד מדרגת ${Math.round(info.rate * 100)}%.`;
    }
    L.push(['רק חלק קטן מכל מניה רגיש למדרגות.',
      `מכל מניה ששווה היום ${ils(setup.priceILS)}, רק ${ils(R.now.fruit / shares)} בממוצע (${pct(fruitShare)}) הם רכיב פירותי, שממוסה כמו משכורת. כל השאר תמיד 25%.${fruitLine} לכן פריסה עוזרת בעיקר כשיש משכורת או הרבה מניות.`]);
    $('e-lessons').innerHTML = L.map(([h, p], i) => `<article class="lesson"><span class="l-n">${i + 1}</span><h3>${esc(h)}</h3><p>${esc(p)}</p></article>`).join('');
  }

  /* ---------- כרטיס הכלל ---------- */
  function archetype() {
    const start = S.setup.grants.reduce((a, g) => a + g.shares, 0);
    const sold = S.sold, total = sold.reduce((a, b) => a + b, 0);
    const y1 = sold[0] / start, years = sold.filter(n => n > 0).length;
    const first3 = (sold[0] + sold[1] + sold[2]) / start;
    // תגובה למחיר: מתאם בין התשואה של השנה שעברה לחלק שנמכר השנה (רק בשנים שעוד היו מניות)
    const alive = [];
    let left = start;
    for (let t = 0; t < 10; t++) {
      if (t > 0 && left > 0) alive.push([S.path.r[t], S.fractions[t]]);
      left -= sold[t];
    }
    const corr = correlation(alive);
    const saleYears = sold.filter(n => n > 0);
    const mean = saleYears.reduce((a, b) => a + b, 0) / Math.max(1, saleYears.length);
    const cv = saleYears.length > 1 ? Math.sqrt(saleYears.reduce((a, b) => a + (b - mean) ** 2, 0) / saleYears.length) / mean : 1;
    const share = total / start;
    if (y1 >= 0.9) return { id: 'rip', title: 'קורעים את הפלסטר', rule: 'מוכרים הכל בבת אחת, משלמים את המס, ומפזרים את הכסף.', share, years, mean, y1 };
    if (share < 0.1) return { id: 'hold', title: 'נאמנים למניה', rule: 'לא מוכרים. כמעט כל ההון נשאר ב-GOOG.', share, years, mean, y1 };
    if (years >= 6 && cv < 0.5) return { id: 'drip', title: 'טפטוף קבוע', rule: `מוכרים כ-${nf.format(Math.round(mean / 5) * 5 || Math.round(mean))} מניות כמעט בכל שנה, בלי להסתכל על המחיר.`, share, years, mean, y1 };
    if (corr !== null && corr <= -0.4 && years >= 2) return { id: 'flee', title: 'מוכרים כשכואב', rule: 'מוכרים יותר אחרי שנה רעה, ומחזיקים אחרי שנה טובה.', share, years, mean, y1 };
    if (corr !== null && corr >= 0.4 && years >= 2) return { id: 'profit', title: 'מממשים בעליות', rule: 'מוכרים יותר אחרי שנה טובה, ומחכים אחרי שנה רעה.', share, years, mean, y1 };
    if (first3 >= 0.8) return { id: 'fast', title: 'פורסים מהר', rule: 'מוכרים את רוב המניות בשלוש השנים הראשונות, בכמה מנות.', share, years, mean, y1 };
    return { id: 'mixed', title: 'חצי-חצי', rule: `מוכרים בהדרגה כ-${Math.round(share * 100)}% מהמניות לאורך העשור, ושומרים את השאר.`, share, years, mean, y1 };
  }
  function correlation(pts) {
    if (pts.length < 3) return null;
    const mx = pts.reduce((a, p) => a + p[0], 0) / pts.length, my = pts.reduce((a, p) => a + p[1], 0) / pts.length;
    let sxy = 0, sx = 0, sy = 0;
    pts.forEach(([x, y]) => { sxy += (x - mx) * (y - my); sx += (x - mx) ** 2; sy += (y - my) ** 2; });
    if (sx === 0 || sy === 0) return null;
    return sxy / Math.sqrt(sx * sy);
  }

  function ruleChecklist(A, R) {
    const f = TAX.brackets, setup = S.setup, items = [];
    const avgFrac = S.fractions.filter(x => x > 0);
    const meanFrac = avgFrac.reduce((a, b) => a + b, 0) / Math.max(1, avgFrac.length);
    if (A.id === 'drip') items.push(`בכל ינואר: למכור כ-${nf.format(Math.round(A.mean / 5) * 5 || Math.round(A.mean))} מניות.`);
    else if (A.id === 'rip') items.push('השנה: למכור את כל המניות שעברו 24 חודשים.');
    else if (A.id === 'hold') items.push('בכל ינואר: להחליט מראש מה יגרום לכם למכור (מחיר, צורך בכסף, אחוז מההון), ולכתוב את זה.');
    else items.push(`בכל ינואר: למכור כ-${Math.round(meanFrac * 100)}% ממה שנשאר, עד שנשאר כמה שהחלטתם להשאיר.`);
    if (A.id !== 'hold') items.push('למכור מכל ההענקות שעברו 24 חודשים באופן יחסי, כדי שהרכיב הפירותי של כל מכירה יהיה ממוצע.');
    const top20 = 228000;
    if (A.id === 'rip') {
      const sv = S.result && S.result.splitSaving;
      if (sv > 1000) items.push(`אם אפשר לחכות כמה חודשים: לחלק את המכירה לשתי שנות מס (למשל דצמבר וינואר). אצלכם זה חוסך כ-${ilsK(sv)}.`);
    } else if (A.id === 'hold') { /* אין מכירות: המדרגות לא רלוונטיות עדיין */ }
    else if (setup.salary < top20) items.push(setup.salary
      ? `לבדוק שהרכיב הפירותי ועוד המשכורת לא עוברים ${ils(top20)} בשנה (סוף מדרגת 20%, ערכי 2026).`
      : `לבדוק שהרכיב הפירותי של השנה לא עובר ${ils(top20)} (סוף מדרגת 20%, ערכי 2026).`);
    else items.push(`לזכור שהמשכורת כבר במדרגה גבוהה: כל רכיב פירותי ימוסה לפחות ב-${Math.round(T.bracketInfo(setup.salary, 0, 0, 2027).rate * 100)}%, ועוד ביטוח לאומי עד התקרה.`);
    if (S.sales.some((s, t) => T.bracketInfo(setup.salary, s.fruit, s.gain, T.START_YEAR + t).surtax) || A.id === 'rip')
      items.push(`לשים לב לסף מס היסף: ${ils(TAX.surtaxThreshold)} הכנסה בשנה, כולל רווח ההון. מעליו עוד 3%.`);
    if (A.id !== 'hold') items.push('להעביר את הכסף נטו לקרן מפוזרת, לא להשאיר בעו"ש.');
    items.push('פעם בשנה: כמה אחוז מכל ההון שלכם ב-GOOG? אם יותר ממה שהחלטתם, למכור עוד.');
    return items;
  }

  function statsLine(A, R) {
    if (A.share === 0) return 'לא מכרתם אף מניה. בסוף העשור כל ההון היה ב-GOOG.';
    const yrs = A.years === 1 ? 'בשנה אחת' : `ב-${A.years} שנים מתוך 10`;
    const g = Math.round(R.you.googShare * 100);
    return `מכרתם ${Math.round(A.share * 100)}% מהמניות, ${yrs}. ` + (g ? `בסוף העשור ${g}% מההון ב-GOOG.` : 'בסוף העשור לא נשארו מניות GOOG.');
  }

  function renderRuleCard(R) {
    const A = archetype(), items = ruleChecklist(A, R);
    const date = new Date().toLocaleDateString('he-IL', { day: 'numeric', month: 'long', year: 'numeric' });
    const best10 = R.rep.rules.concat([Object.assign({}, R.rep.you, { rule: { name: 'הכלל שלכם' } })]).sort((a, b) => b.p10 - a.p10)[0];
    const whoLine = S.setup.who === 'lara' ? 'שוחק עם המניות של לארה ברין (דמות בדויה)' : 'שוחק עם המניות שלכם';
    S.ruleText = [
      'כרטיס הכלל שלי · עשר שנים בעשר דקות',
      A.title, A.rule, '',
      statsLine(A, R),
      '', A.id === 'rip' ? 'הצ\'קליסט:' : 'בכל שנה:', ...items.map(i => '☐ ' + i), '',
      'RSU Buddy · משחק ללימוד, לא ייעוץ',
    ].join('\n');
    $('rule-card').innerHTML = `
      <header class="rc-head"><span class="rc-k">כרטיס הכלל שלי</span><span class="rc-date">${esc(date)}</span></header>
      <h3 class="rc-title">${esc(A.title)}</h3>
      <p class="rc-rule">${esc(A.rule)}</p>
      <p class="rc-stats">${statsLine(A, R)}</p>
      <h4>${A.id === 'rip' ? 'הצ\'קליסט' : 'בכל שנה'}</h4>
      <ul class="rc-list">${items.map(i => `<li>${esc(i)}</li>`).join('')}</ul>
      <p class="rc-hint">במודל, בעשורים הרעים (1 מתוך 10) הכי הרבה נשאר עם "${esc(best10.rule.name)}": ${short(best10.p10)} ₪. זה ממצא של המשחק, לא המלצה.</p>
      <footer class="rc-foot">${esc(whoLine)} · RSU Buddy · משחק ללימוד, לא ייעוץ השקעות או מס</footer>`;
  }

  /* ---------- שמירת משחק באמצע (בדפדפן בלבד, נמחק כשסוגרים את הלשונית) ---------- */
  const SAVE_KEY = 'rsu-buddy-play-v1';
  function saveGame() {
    try {
      sessionStorage.setItem(SAVE_KEY, JSON.stringify({ who: S.who, mode: S.mode, seed: S.seed, histStart: S.histStart, salary: S.setup.salary,
        t: S.t, held: S.held, fund: S.fund, basis: S.basis, fractions: S.fractions, sold: S.sold, sales: S.sales }));
    } catch (e) { /* גלישה פרטית: בלי שמירה */ }
  }
  function clearGame() { try { sessionStorage.removeItem(SAVE_KEY); } catch (e) { /* */ } }
  function resumeGame() {
    let g = null;
    try { g = JSON.parse(sessionStorage.getItem(SAVE_KEY) || 'null'); } catch (e) { g = null; }
    if (!g || !Array.isArray(g.held)) return false;
    S.who = g.who === 'mine' && hasMine() ? 'mine' : 'lara';
    if (g.who !== S.who) return false;
    $('salary').value = g.salary ? nf.format(g.salary) : '0';
    S.mode = g.mode === 'real' ? 'real' : 'sim'; S.seed = g.seed; S.histStart = g.histStart;
    S.setup = buildSetup();
    if (S.setup.grants.length !== g.held.length) return false;
    S.path = S.mode === 'sim' ? T.simulatedPath(T.rng(S.seed)) : T.historicalPath(S.histStart);
    Object.assign(S, { t: g.t, held: g.held, fund: g.fund, basis: g.basis, fractions: g.fractions, sold: g.sold, sales: g.sales });
    if (S.t >= 10) endGame(); else { show('turn'); renderTurn(); }
    return true;
  }

  /* ---------- מעברים ---------- */
  function show(id) {
    ['intro', 'turn', 'end'].forEach(s => { $(s).hidden = s !== id; });
    document.body.dataset.screen = id;
  }

  function challengeUrl() {
    const u = new URL('/play/', location.href);
    if (S.mode === 'sim') u.searchParams.set('d', S.seed);
    else u.searchParams.set('m', String((S.histStart - 2000) * 37 + 11));
    return u.toString();
  }
  function readChallenge() {
    const q = new URLSearchParams(location.search);
    const d = Number(q.get('d')), m = Number(q.get('m'));
    if (d > 0 && d < 1e7) { S.mode = 'sim'; S.seed = Math.round(d); S.challenged = true; }
    else if (m > 0) {
      const y = (m - 11) / 37 + 2000;
      if (T.historicalStarts().includes(y)) { S.mode = 'real'; S.histStart = y; S.challenged = true; }
    }
    if (S.challenged) {
      const c = $('challenge');
      c.hidden = false;
      c.textContent = 'קיבלתם אתגר: תשחקו בדיוק את אותו עשור כמו מי ששלח לכם את הקישור. הקישור לא מכיל שום נתון אישי.';
    }
  }

  async function copy(text, msg) {
    const out = $('copied');
    try { await navigator.clipboard.writeText(text); out.textContent = msg; }
    catch (e) { out.textContent = 'לא הצלחנו להעתיק. הנה הקישור: ' + text; }
    out.hidden = false;
  }

  /* ---------- אירועים ---------- */
  function wire() {
    $('who').addEventListener('click', e => { const b = e.target.closest('[data-who]'); if (!b) return; S.who = b.dataset.who; renderIntro(); });
    $('mode').addEventListener('click', e => { const b = e.target.closest('[data-mode]'); if (!b) return; if (S.mode !== b.dataset.mode) { S.challenged = false; $('challenge').hidden = true; } S.mode = b.dataset.mode; renderIntro(); });
    $('salary').addEventListener('input', () => {
      const v = readSalary(); $('salary').value = v ? nf.format(v) : ''; renderIntro();
    });
    $('start').addEventListener('click', startGame);
    document.querySelectorAll('[data-act="home"], [data-act="new"]').forEach(a => a.addEventListener('click', e => {
      e.preventDefault(); clearGame(); S.challenged = false; S.seed = null; S.histStart = null; renderIntro(); show('intro'); window.scrollTo(0, 0);
    }));
    $('d-slider').addEventListener('input', update);
    $('chips').addEventListener('click', e => { const c = e.target.closest('.chip'); if (!c) return; $('d-slider').value = c.dataset.n; update(); });
    $('go').addEventListener('click', commit);
    $('a-go').addEventListener('click', nextTurn);
    $('again').addEventListener('click', () => { S.challenged = false; S.seed = null; S.histStart = null; startGame(); });
    $('challenge-btn').addEventListener('click', () => copy(challengeUrl(), 'הקישור הועתק. מי שיפתח אותו ישחק בדיוק את אותו עשור, עם המניות של לארה או שלו.'));
    $('print').addEventListener('click', () => window.print());
    $('copy-rule').addEventListener('click', () => copy(S.ruleText || '', 'הכלל הועתק.'));
    document.querySelectorAll('[data-act="how"]').forEach(b => b.addEventListener('click', () => $('how').showModal()));
    document.addEventListener('click', e => { if (e.target.closest('[data-why="net"]')) $('why-net').showModal(); });
    document.querySelectorAll('dialog').forEach(d => d.addEventListener('click', e => { if (e.target === d) d.close(); }));
    document.addEventListener('keydown', e => {
      if (e.key === 'Enter' && !$('answer').hidden) { e.preventDefault(); nextTurn(); }
    });
  }

  function init() {
    readChallenge();
    wire();
    renderIntro();
    if (S.challenged || !resumeGame()) show('intro');
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
