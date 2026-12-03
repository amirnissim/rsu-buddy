/* ==========================================================================
   app.js — הפאנל: קלט, חישוב מחדש, שמירה, טעינה והדפסה
   --------------------------------------------------------------------------
   settings = אובייקט אחד עם כל ההגדרות (באותו מבנה כמו DEFAULTS ב-data.js).
   כל שינוי בפאנל מעדכן את settings, ואחרי הפסקה קצרה מריץ מחדש
   את הסימולציה וממלא את הדוח.
   ========================================================================== */

// מפתח נפרד מהעותק האישי: בכרום כל הקבצים המקומיים חולקים את אותו זיכרון דפדפן
const STORAGE_KEY = 'rsu-buddy-guide-v1';
let settings = applyShared(loadFromBrowser() || clone(DEFAULTS));

/* טבלת ההענקות, המחיר והשער מגיעים מ"הנתונים שלי" (משותף לכל האתר), ונערכים שם. */
function applyShared(s) {
  if (!window.RSUData) return s;
  const d = RSUData.load();
  s.grants = RSUData.toGuide(d);
  s.market.price = d.price; s.market.fx = d.fx;
  s.report.version = RSUData.isExample(d) ? 'דוגמה: ' + RSUData.PERSONA.name + ', דמות בדויה' : 'הנתונים שלכם';
  return s;
}

/* ---------- עזרים כלליים ---------- */

function clone(x) { return JSON.parse(JSON.stringify(x)); }

/** קורא ערך לפי נתיב, למשל get(settings, 'market.price'). */
function getPath(obj, path) { return path.split('.').reduce((o, k) => o[k], obj); }
function setPath(obj, path, value) {
  const keys = path.split('.'), last = keys.pop();
  keys.reduce((o, k) => o[k], obj)[last] = value;
}

/**
 * מיזוג הגדרות שמורות עם ברירת המחדל: מה שחסר בקובץ השמור נלקח מ-DEFAULTS.
 * כך קובץ הגדרות ישן ממשיך לעבוד גם אחרי שמוסיפים שדות חדשים.
 */
function mergeDefaults(saved, defaults) {
  if (Array.isArray(defaults)) return Array.isArray(saved) ? saved : defaults;
  if (typeof defaults !== 'object' || defaults === null) return saved !== undefined ? saved : defaults;
  const out = {};
  for (const k of Object.keys(defaults)) out[k] = mergeDefaults(saved ? saved[k] : undefined, defaults[k]);
  return out;
}

/* ---------- סוגי שדות: איך מציגים ואיך שומרים ----------
   num  = מספר כמו שהוא
   pct  = נשמר כשבר (0.18) ומוצג כאחוז (18)
   mil  = נשמר בש"ח ומוצג במיליונים
   text = טקסט חופשי
   month = 'YYYY-MM'
   bool = כן/לא (תיבת סימון) */
const FIELD_TYPES = {
  num:   { toInput: v => v, fromInput: s => parseFloat(s), input: 'number' },
  pct:   { toInput: v => +(v * 100).toFixed(4), fromInput: s => parseFloat(s) / 100, input: 'number' },
  mil:   { toInput: v => v / 1e6, fromInput: s => parseFloat(s) * 1e6, input: 'number' },
  text:  { toInput: v => v, fromInput: s => s, input: 'text' },
  month: { toInput: v => v, fromInput: s => s, input: 'month' },
  bool:  { toInput: v => v, fromInput: s => s, input: 'checkbox' },
};

/* ---------- רשימת השדות בפאנל ----------
   כל שדה: [נתיב בתוך settings, תווית, סוג, הסבר קצר (לא חובה)] */
const PANEL_SECTIONS = [
  { title: 'שוק', fields: [
    ['market.marketPrice', 'מחיר השוק בפועל ($)', 'num', 'לנקודת "היום" בגרף המכפיל'],
    ['market.marketDate', 'תאריך מחיר השוק', 'text'],
    ['market.ttmEps', 'רווח למניה, 4 רבעונים ($)', 'num'],
    ['market.forwardEps', 'תחזית רווח לשנה הבאה ($)', 'num'],
    ['market.impliedVol', 'תנודתיות משתמעת (%)', 'pct', 'לתמחור הגידור'],
    ['market.riskFree', 'ריבית בדולר (%)', 'pct'],
  ]},
  { title: 'הכנסות', fields: [
    ['income.startYear', 'שנה ראשונה בסימולציה', 'num'],
    ['income.laborFirstYear', 'הכנסת עבודה בשנה הראשונה (₪)', 'num'],
    ['income.laborLaterYears', 'הכנסת עבודה בכל שנה אחרי (₪)', 'num', 'אם חוזרים לעבוד, המס על המכירות עולה'],
    ['income.capitalIncome', 'הכנסה הונית אחרת בשנה (₪)', 'num'],
  ]},
  { title: 'האפשרויות', fields: [
    ['options.hedgeFloor', '2: רצפת הגידור (%)', 'pct'],
    ['options.hedgeYears', '2: שנים עם גידור', 'num'],
    ['options.halfShare', '3: חלק למכירה (%)', 'pct'],
    ['options.spreadYears', '3 ו-5: על פני כמה שנים', 'num'],
    ['options.bracketNet', '4: נטו בשנה (₪)', 'num'],
    ['options.bracketAvgTax', '4: מס ממוצע משוער (%)', 'pct'],
    ['options.sellAllMonth', '6: חודש המכירה', 'month'],
  ]},
  { title: 'יעדים', fields: [
    ['goals.target', 'יעד בעוד 10 שנים (מיליון ₪)', 'mil'],
    ['goals.floor', 'רצפה בעוד 10 שנים (מיליון ₪)', 'mil'],
  ]},
  { title: 'סימולציה', fields: [
    ['sim.paths', 'מספר עתידים', 'num', 'יותר = מדויק יותר ואיטי יותר'],
    ['sim.seed', 'זרע אקראי', 'num', 'מספר אחר = הגרלה אחרת'],
    ['sim.resVol', 'תנודה שנתית של המניה (%)', 'pct'],
    ['sim.fundMedian', 'תשואה חציונית של הקרן (%)', 'pct'],
    ['sim.fundVol', 'תנודתיות הקרן (%)', 'pct'],
    ['sim.rho', 'מתאם מניה-קרן (0 עד 1)', 'num'],
    ['companyBase.revenue', 'הכנסות החברה היום (מיליארד $)', 'num'],
    ['companyBase.shares', 'מספר מניות היום (מיליארד)', 'num'],
  ]},
  { title: 'הדוח', fields: [
    ['report.company', 'שם החברה', 'text'],
    ['report.version', 'גרסה', 'text'],
    ['report.date', 'תאריך', 'text'],
    ['report.decimals', 'ספרה עשרונית מתחת ל-10 מיליון', 'bool'],
  ]},
];

/* ---------- בניית הפאנל ---------- */

/** האם ערך מהקלט שמיש: מספר תקין, או חודש לא ריק. */
function isValid(type, v) {
  if (type.input === 'number') return Number.isFinite(v);
  if (type.input === 'month') return /^\d{4}-\d{2}$/.test(v);
  return true;
}

/** שדה קלט בודד, מחובר ל-settings. */
function makeField([path, label, type, hint]) {
  const t = FIELD_TYPES[type];
  const wrap = document.createElement('label');
  wrap.className = 'field';
  wrap.innerHTML = `<span>${label}</span>${hint ? `<small>${hint}</small>` : ''}`;
  const input = document.createElement('input');
  input.type = t.input;
  if (t.input === 'checkbox') {
    // תיבת סימון: הערך הוא checked ולא value
    input.checked = !!getPath(settings, path);
    input.addEventListener('change', () => { setPath(settings, path, input.checked); scheduleRecompute(); });
    wrap.classList.add('check');
    wrap.appendChild(input);
    return wrap;
  }
  if (t.input === 'number') input.step = 'any';
  input.value = t.toInput(getPath(settings, path));
  input.addEventListener('input', () => {
    const v = t.fromInput(input.value);
    if (!isValid(t, v)) return; // מתעלמים מקלט חלקי ("", "-", חודש ריק)
    setPath(settings, path, v);
    scheduleRecompute();
  });
  wrap.appendChild(input);
  return wrap;
}

/** תא בטבלה שעורכת שדה של שורה (הענקה או תרחיש). */
function makeCell(row, key, type) {
  const t = FIELD_TYPES[type];
  const td = document.createElement('td');
  const input = document.createElement('input');
  input.type = t.input;
  if (t.input === 'number') input.step = 'any';
  input.value = t.toInput(row[key]);
  input.addEventListener('input', () => {
    const v = t.fromInput(input.value);
    if (!isValid(t, v)) return;
    row[key] = v;
    scheduleRecompute();
  });
  td.appendChild(input);
  return td;
}

/** טבלת ההענקות: אפשר לערוך, להוסיף ולמחוק שורות. */
/** במקום טבלת ההענקות: סיכום קצר וקישור ל"הנתונים שלי", שם עורכים אותה. */
function buildGrantsNote() {
  const box = document.createElement('section');
  const n = settings.grants.reduce((a, g) => a + g.shares, 0);
  box.innerHTML = `<h2>ההענקות</h2><p class="hint" style="font-size:13px">מ"הנתונים שלי": ${settings.grants.length} הענקות, ${Math.round(n).toLocaleString('en-US')} מניות, מחיר ${settings.market.price}$, שער ${settings.market.fx} ₪. <a href="/data/">עריכה</a></p>`;
  return box;
}

function buildGrantsTable() {
  const box = document.createElement('section');
  box.innerHTML = `<h2>ההענקות</h2>
    <p class="hint">רכיב פירותי ומניות שהוענקו: מהפורטל. "מסלול הוני מ-" = 24 חודשים אחרי ההענקה.</p>`;
  if (JSON.stringify(settings.grants) === JSON.stringify(DEFAULTS.grants)) {
    const demo = document.createElement('p');
    demo.className = 'demo';
    demo.innerHTML = 'המספרים בטבלה שייכים ל<b>עובד בדוי</b>, להמחשה בלבד, ואינם הנתונים שלי: עבד בגוגל מ-2015 עד 2026 וקיבל 100 מניות בכל שנה. החליפו אותם בנתונים שלכם מהפורטל או מהנאמן: כמה מניות נשארו, הרכיב הפירותי שמופיע לכל הענקה, כמה מניות הוענקו במקור, ותאריך ההענקה.';
    box.appendChild(demo);
  }
  const table = document.createElement('table');
  table.className = 'edit';
  table.innerHTML = `<thead><tr><th>הענקה</th><th>מניות שבידך</th><th>רכיב פירותי (₪)</th><th>מניות שהוענקו</th><th>מסלול הוני מ-</th><th></th></tr></thead>`;
  const tbody = document.createElement('tbody');
  settings.grants.forEach((g, k) => {
    const tr = document.createElement('tr');
    tr.append(makeCell(g, 'label', 'text'), makeCell(g, 'shares', 'num'), makeCell(g, 'fruitTotal', 'num'),
              makeCell(g, 'grantedShares', 'num'), makeCell(g, 'capitalFrom', 'month'));
    const del = document.createElement('td');
    del.innerHTML = '<button class="x" title="מחיקה">×</button>';
    del.firstChild.addEventListener('click', () => { settings.grants.splice(k, 1); buildPanel(); scheduleRecompute(); });
    tr.appendChild(del);
    tbody.appendChild(tr);
  });
  table.appendChild(tbody);
  box.appendChild(table);

  const total = settings.grants.reduce((a, g) => a + (g.shares || 0), 0);
  const foot = document.createElement('div');
  foot.className = 'table-foot';
  foot.innerHTML = `<span>סך הכל: <b>${total.toLocaleString('en-US')}</b> מניות</span><button>הוספת הענקה</button>`;
  foot.querySelector('button').addEventListener('click', () => {
    settings.grants.push({ label: 'חדשה', shares: 0, fruitTotal: 0, grantedShares: 1, capitalFrom: '2028-01' });
    buildPanel(); scheduleRecompute();
  });
  box.appendChild(foot);
  return box;
}

/** טבלת התרחישים, עם התשואה הצפויה וכפתור כיול. */
function buildScenariosTable() {
  const box = document.createElement('section');
  box.innerHTML = `<h2>התרחישים לעוד 10 שנים</h2>
    <p class="hint">צמיחה, רווחיות ושינוי מניות באחוזים. ההסתברויות באחוזים (לא חייבות להסתכם ב-100).
    שינית את מחיר המניה? לחץ על "כיול" כדי ש"לפי השוק" ימשיך להניח שהמחיר הוגן.</p>`;
  const table = document.createElement('table');
  table.className = 'edit';
  table.innerHTML = `<thead><tr><th>תרחיש</th><th>צמיחה</th><th>רווח נקי</th><th>מניות</th><th>מכפיל</th><th>לפי השוק</th><th>ההשקפה שלך</th></tr></thead>`;
  const tbody = document.createElement('tbody');
  for (const s of settings.scenarios) {
    const tr = document.createElement('tr');
    tr.append(makeCell(s, 'name', 'text'), makeCell(s, 'rev', 'pct'), makeCell(s, 'margin', 'pct'),
              makeCell(s, 'sh', 'pct'), makeCell(s, 'pe', 'num'), makeCell(s, 'pMarket', 'num'), makeCell(s, 'pView', 'num'));
    tbody.appendChild(tr);
  }
  table.appendChild(tbody);
  box.appendChild(table);

  // שורת סיכום: תשואה צפויה לכל סט הסתברויות (מתעדכנת בכל חישוב)
  const info = document.createElement('div');
  info.id = 'scen-info';
  info.className = 'table-foot';
  box.appendChild(info);

  // כיול: מזיז את הסתברויות "לפי השוק" עד שהתשואה הצפויה = היעד
  const cal = document.createElement('div');
  cal.className = 'calibrate';
  cal.innerHTML = `<span>כיול "לפי השוק" לתשואה צפויה של</span>`;
  const target = makeField(['sim.targetReturn', '', 'pct']);
  target.classList.add('inline');
  const btn = document.createElement('button');
  btn.textContent = '% · כיול';
  btn.addEventListener('click', () => {
    const { scenarios, companyBase, market, sim } = settings;
    const probs = calibrateProbs(scenarios, scenarios.map(s => s.pMarket), companyBase, market.price, sim.resVol, sim.targetReturn);
    scenarios.forEach((s, i) => { s.pMarket = probs[i]; });
    buildPanel(); scheduleRecompute();
  });
  cal.append(target, btn);
  box.appendChild(cal);
  return box;
}

/** מעדכן את שורת התשואה הצפויה מתחת לטבלת התרחישים. */
function updateScenarioInfo() {
  const el = document.getElementById('scen-info');
  if (!el) return;
  const { scenarios, companyBase, market, sim } = settings;
  const er = key => expectedReturn(scenarios, scenarios.map(s => s[key]), companyBase, market.price, sim.resVol);
  const sum = key => scenarios.reduce((a, s) => a + s[key], 0);
  el.innerHTML = `<span>תשואה צפויה: לפי השוק <b>${(er('pMarket') * 100).toFixed(1)}%</b>, לפי ההשקפה שלך <b>${(er('pView') * 100).toFixed(1)}%</b></span>
    <span class="muted">סכום: ${sum('pMarket')} / ${sum('pView')}</span>`;
}

/** בונה את כל הפאנל מחדש (אחרי טעינה, איפוס, הוספה או מחיקה של שורה). */
function buildPanel() {
  const body = document.getElementById('panel-body');
  body.innerHTML = '';
  body.appendChild(buildGrantsNote());
  for (const sec of PANEL_SECTIONS) {
    const box = document.createElement('section');
    box.innerHTML = `<h2>${sec.title}</h2>`;
    const grid = document.createElement('div');
    grid.className = 'fields';
    sec.fields.forEach(f => grid.appendChild(makeField(f)));
    box.appendChild(grid);
    body.appendChild(box);
    if (sec.title === 'שוק') body.appendChild(buildScenariosTable()); // התרחישים אחרי השוק
  }
  updateScenarioInfo();
}

/* ---------- חישוב מחדש ---------- */

let recomputeTimer = null;

/** מחכה רגע אחרי ההקלדה האחרונה, ואז מחשב (כדי לא לחשב על כל תו). */
function scheduleRecompute() {
  clearTimeout(recomputeTimer);
  setStatus('מחשב…');
  recomputeTimer = setTimeout(recompute, 350);
}

function recompute() {
  updateScenarioInfo();
  const t0 = performance.now();
  try {
    const results = simulateAll(settings);
    renderReport(settings, results);
    saveToBrowser();
    const ms = Math.round(performance.now() - t0);
    const overflow = checkOverflow();
    setStatus(overflow.length
      ? `⚠ עמוד ${overflow.join(' ו-')} ארוך מדי לדף A4. כדאי לקצר טקסט.`
      : `עודכן (${(ms / 1000).toFixed(1)} שניות)`, overflow.length > 0);
  } catch (err) {
    console.error(err);
    setStatus('שגיאה בחישוב: ' + err.message, true);
  }
}

/** בודק אם תוכן של עמוד חורג מגובה A4. מחזיר את מספרי העמודים שחורגים. */
function checkOverflow() {
  return [...document.querySelectorAll('.page')]
    .map((p, i) => (p.scrollHeight > p.clientHeight + 1 ? i + 1 : 0))
    .filter(Boolean);
}

function setStatus(text, warn = false) {
  const el = document.getElementById('status');
  el.textContent = text;
  el.classList.toggle('warn', warn);
}

/* ---------- שמירה וטעינה ---------- */

/** גיבוי אוטומטי בדפדפן (נוחות בלבד: הקובץ השמור הוא הגיבוי האמיתי). */
function saveToBrowser() {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(settings)); } catch (e) { /* לא קריטי */ }
}
function loadFromBrowser() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const s = mergeDefaults(JSON.parse(raw), DEFAULTS);
    // מי ששמר את הדוגמה הקודמת של האתר בלי לשנות אותה, מקבל את הדוגמה החדשה. נתונים אישיים לא נוגעים.
    if (Array.isArray(s.grants) && s.grants.map(g => g.shares).join(',') === '473,295,172,141,48') s.grants = JSON.parse(JSON.stringify(DEFAULTS.grants));
    return s;
  } catch (e) { return null; }
}

/** מוריד את ההגדרות כקובץ JSON. */
function downloadSettings() {
  const blob = new Blob([JSON.stringify(settings, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `rsu-buddy-guide-settings-${new Date().toISOString().slice(0, 10)}.json`; // שם באנגלית: שמות בעברית לא תמיד נשמרים בהורדה
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000); // משחררים רק אחרי שההורדה התחילה
}

/** טוען קובץ הגדרות שנשמר קודם. */
function uploadSettings(file) {
  const reader = new FileReader();
  reader.onload = () => {
    try {
      settings = applyShared(mergeDefaults(JSON.parse(reader.result), DEFAULTS));
      buildPanel(); recompute();
    } catch (e) {
      setStatus('הקובץ לא נקרא: ' + e.message, true);
    }
  };
  reader.readAsText(file);
}

/* ---------- חיבור הכפתורים והפעלה ראשונה ---------- */

document.getElementById('btn-print').addEventListener('click', () => window.print());
document.getElementById('btn-save').addEventListener('click', downloadSettings);
document.getElementById('file-load').addEventListener('change', e => {
  if (e.target.files[0]) uploadSettings(e.target.files[0]);
  e.target.value = ''; // מאפשר לטעון שוב את אותו קובץ
});
document.getElementById('btn-reset').addEventListener('click', () => {
  if (!confirm('לחזור לנתוני ברירת המחדל? שינויים שלא נשמרו לקובץ יאבדו.')) return;
  settings = applyShared(clone(DEFAULTS));
  buildPanel(); recompute();
});

buildPanel();
setStatus('מחשב…');
// מחכים שהגופנים ייטענו, כדי שבדיקת הגלישה תמדוד נכון
document.fonts.ready.then(() => setTimeout(recompute, 30));
