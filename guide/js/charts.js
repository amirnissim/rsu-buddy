/* ==========================================================================
   charts.js — הגרפים, כ-SVG שנבנה כמחרוזת טקסט
   --------------------------------------------------------------------------
   כל פונקציה מקבלת מספרים ומחזירה מחרוזת <svg>...</svg>.
   בתוך SVG הציר תמיד משמאל לימין (מספרים קטנים משמאל), גם במסמך בעברית.
   טקסט עברי בתוך SVG מקבל direction="rtl".
   ========================================================================== */

/* כל הצבעים של הגרפים מוגדרים במקום אחד: משתני --c-* בראש css/style.css.
   כאן רק קוראים אותם (עם ברירת מחדל, אם הגיליון לא נטען). */
const cssVar = (name, fallback) => {
  const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return v || fallback;
};
const COLORS = {
  grey: cssVar('--c-5y', '#8b95a1'),          // 5 שנים
  blue: cssVar('--c-10y', '#2b3a67'),         // 10 שנים
  red: cssVar('--c-today', '#b3362d'),        // היום
  redBg: cssVar('--c-today-bg', '#fbecea'),
  grid: cssVar('--c-grid', '#e8ecf0'),
  grid2: cssVar('--c-grid-2', '#eef1f4'),
  band: cssVar('--c-band', '#f2f4f7'),
  axis: cssVar('--c-axis', '#9aa4ae'),
  muted: cssVar('--c-muted', '#7a8591'),
  text: cssVar('--c-text', '#4a5663'),
  ink: cssVar('--c-ink', '#16202b'),
  warm: cssVar('--c-warm', '#f6efe3'),
  warmText: cssVar('--c-warm-text', '#9a6a1f'),
  paper: cssVar('--c-paper', '#fff'),
  // צבע לכל תרחיש, מהטוב לרע
  scenarios: ['--c-s1', '--c-s2', '--c-s3', '--c-s4', '--c-s5'].map((n, i) => cssVar(n, ['#1f6f4a', '#62a882', '#7d8fb3', '#d39a4f', '#b3362d'][i])),
};

/* עיגול סכומים: מיליונים שלמים, או (אם MONEY_DECIMALS) ספרה אחת אחרי הנקודה מתחת ל-10 מיליון.
   report.js קובע את MONEY_DECIMALS לפי ההגדרה "report.decimals". */
let MONEY_DECIMALS = false;
function fmtM(v) {
  const m = v / 1e6;
  return MONEY_DECIMALS && Math.abs(m) < 10 ? m.toFixed(1) : String(Math.round(m));
}
const millions = fmtM;

/* ---------- טווחים לכל אפשרות (עמוד 1) ---------- */

// מידות ה-SVG והציר הלוגריתמי המשותף לכל השורות
const RANGE = { width: 262, height: 50, x0: 6, x1: 226 };

/**
 * בונה ציר לוגריתמי במיליוני ₪ שמכסה את כל הטווחים.
 * תחילת הציר = השנתה העגולה הגדולה ביותר שעדיין קטנה מהערך הנמוך.
 * סוף הציר = מעט מעל הערך הגבוה (ולפחות פי 8 מההתחלה, כדי שלא יהיה צפוף).
 */
function makeRangeAxis(minMillions, maxMillions) {
  const NICE = [0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50, 100, 200, 500];
  const bottom = NICE.filter(t => t <= minMillions * 0.95).pop() || NICE[0];
  const top = Math.max(maxMillions * 1.08, bottom * 8);
  const lo = Math.log(bottom), hi = Math.log(top);
  const x = v => RANGE.x0 + (RANGE.x1 - RANGE.x0) * (Math.log(Math.min(Math.max(v, bottom), top)) - lo) / (hi - lo);
  const ticks = NICE.filter(t => t >= bottom && t <= top);
  return { x, ticks };
}

/** קו אחד: [רע —— ● חציון —— טוב] עם מספרים מעליו ותווית בצד. */
function bracketLine(axis, y, stats, color, strokeWidth, label) {
  const a = axis.x(stats.p10 / 1e6), m = axis.x(stats.p50 / 1e6), b = axis.x(stats.p90 / 1e6);
  let s = '';
  s += `<line x1="${a}" x2="${b}" y1="${y}" y2="${y}" stroke="${color}" stroke-width="${strokeWidth}"/>`;
  // סוגר שמאלי [ וסוגר ימני ]
  s += `<path d="M${a + 2.5},${y - 4} H${a} V${y + 4} H${a + 2.5}" fill="none" stroke="${color}" stroke-width="1.3"/>`;
  s += `<path d="M${b - 2.5},${y - 4} H${b} V${y + 4} H${b - 2.5}" fill="none" stroke="${color}" stroke-width="1.3"/>`;
  s += `<circle cx="${m}" cy="${y}" r="3.3" fill="${color}" stroke="${COLORS.paper}" stroke-width="1"/>`;
  // המספרים
  s += `<text x="${a}" y="${y - 6}" font-size="7" fill="${COLORS.text}" text-anchor="middle">${millions(stats.p10)}</text>`;
  s += `<text x="${m}" y="${y - 6}" font-size="8" font-weight="700" fill="${color}" text-anchor="middle">${millions(stats.p50)}</text>`;
  s += `<text x="${b}" y="${y - 6}" font-size="7" fill="${COLORS.text}" text-anchor="middle">${millions(stats.p90)}</text>`;
  // התווית בצד ימין
  s += `<text x="${RANGE.width - 2}" y="${y + 3}" font-size="7" font-weight="600" fill="${color}" direction="rtl" text-anchor="start">${label}</text>`;
  return s;
}

/** הגרף של אפשרות אחת: אפור = 5 שנים, כחול = 10 שנים, קו אדום = היום. */
function rangeChart(axis, result, todayMillions) {
  const { width: W, height: H, x0 } = RANGE;
  const xt = axis.x(todayMillions);
  let s = `<svg viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" font-family="Plex">`;
  s += `<rect x="${x0}" y="2" width="${xt - x0}" height="${H - 4}" fill="${COLORS.redBg}"/>`;
  for (const t of axis.ticks) s += `<line x1="${axis.x(t)}" x2="${axis.x(t)}" y1="2" y2="${H - 2}" stroke="${COLORS.grid}"/>`;
  s += `<line x1="${xt}" x2="${xt}" y1="2" y2="${H - 2}" stroke="${COLORS.red}" stroke-width="1.2"/>`;
  s += bracketLine(axis, 18, result.y5, COLORS.grey, 1.6, '5 שנים');
  s += bracketLine(axis, 40, result.y10, COLORS.blue, 2.6, '10 שנים');
  return s + '</svg>';
}

/** שורת הציר בראש הטבלה: המספרים והתווית "היום". */
function rangeAxisHeader(axis, todayMillions) {
  const { width: W, x0 } = RANGE;
  const xt = axis.x(todayMillions);
  let s = `<svg viewBox="0 0 ${W} 30" xmlns="http://www.w3.org/2000/svg" font-family="Plex">`;
  s += `<rect x="${x0}" y="19" width="${xt - x0}" height="11" fill="${COLORS.redBg}"/>`;
  for (const t of axis.ticks) s += `<text x="${axis.x(t)}" y="28" font-size="7.5" fill="${COLORS.text}" text-anchor="middle">${t}</text>`;
  s += `<line x1="${xt}" x2="${xt}" y1="13" y2="30" stroke="${COLORS.red}" stroke-width="1.2"/>`;
  s += `<text x="${xt + 3}" y="10" font-size="9" font-weight="700" fill="${COLORS.red}" direction="rtl" text-anchor="end">היום: ${fmtM(todayMillions * 1e6)} מיליון ₪ נטו</text>`;
  s += `<text x="${W - 2}" y="28" font-size="6.8" fill="${COLORS.muted}" direction="rtl" text-anchor="start">מיליון ₪</text>`;
  return s + '</svg>';
}

/* ---------- התפלגות מחיר המניה ב-2036 (עמוד 2) ---------- */

/**
 * היסטוגרמה מוערמת: כל עמודה = טווח מחירים, הצבעים = מאיזה תרחיש הגיעו העתידים.
 * prices = [{scenario, price}], stats = אחוזונים, todayPrice = המחיר של היום.
 */
function histogramChart(prices, stats, todayPrice, nScenarios) {
  const W = 400, H = 168, x0 = 10, x1 = 390, y0 = 18, y1 = 140, BINS = 30;
  const lo = Math.log(40), hi = Math.log(6000);
  const x = v => x0 + (x1 - x0) * (Math.log(Math.min(Math.max(v, 40), 6000)) - lo) / (hi - lo);

  // ספירה: bins[bin][scenario]
  const bins = Array.from({ length: BINS }, () => new Array(nScenarios).fill(0));
  for (const p of prices) {
    const b = Math.floor((Math.log(Math.min(Math.max(p.price, 40), 5999)) - lo) / (hi - lo) * BINS);
    bins[b][p.scenario]++;
  }
  const maxCount = Math.max(...bins.map(b => b.reduce((a, c) => a + c, 0)));
  const y = c => y1 - (y1 - y0) * c / maxCount;
  const edge = j => Math.exp(lo + (hi - lo) * j / BINS);

  let s = `<svg viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" font-family="Plex">`;
  // רקע לטווח "1 מתוך 10" עד "9 מתוך 10"
  s += `<rect x="${x(stats.p10)}" y="${y0 - 6}" width="${x(stats.p90) - x(stats.p10)}" height="${y1 - y0 + 6}" fill="${COLORS.band}"/>`;
  // העמודות: התרחישים הרעים בתחתית
  bins.forEach((counts, j) => {
    let acc = 0;
    for (let si = nScenarios - 1; si >= 0; si--) {
      const c = counts[si];
      if (!c) continue;
      const left = x(edge(j)) + 0.6, right = x(edge(j + 1)) - 0.6;
      s += `<rect x="${left}" y="${y(acc + c)}" width="${right - left}" height="${y(acc) - y(acc + c)}" fill="${COLORS.scenarios[si % 5]}"/>`;
      acc += c;
    }
  });
  // ציר המחירים
  s += `<line x1="${x0}" x2="${x1}" y1="${y1}" y2="${y1}" stroke="${COLORS.axis}" stroke-width="0.8"/>`;
  for (const t of [50, 100, 200, 500, 1000, 2000, 5000]) {
    s += `<line x1="${x(t)}" x2="${x(t)}" y1="${y1}" y2="${y1 + 3}" stroke="${COLORS.axis}"/>`;
    s += `<text x="${x(t)}" y="${y1 + 12}" font-size="8" fill="${COLORS.text}" text-anchor="middle">${t.toLocaleString('en-US')}$</text>`;
  }
  // קווי היום והחציון
  s += `<line x1="${x(todayPrice)}" x2="${x(todayPrice)}" y1="${y0 - 6}" y2="${y1}" stroke="${COLORS.red}" stroke-width="1.3"/>`;
  s += `<text x="${x(todayPrice) - 3}" y="${y0 - 8}" font-size="8" font-weight="700" fill="${COLORS.red}" direction="rtl" text-anchor="start">היום ${Math.round(todayPrice)}$</text>`;
  s += `<line x1="${x(stats.median)}" x2="${x(stats.median)}" y1="${y0 - 6}" y2="${y1}" stroke="${COLORS.ink}" stroke-width="1.1" stroke-dasharray="3 2"/>`;
  s += `<text x="${x(stats.median) + 3}" y="${y0 - 8}" font-size="8" font-weight="700" fill="${COLORS.ink}" direction="rtl" text-anchor="end">חציון ${round10(stats.median)}$</text>`;
  s += `<text x="${x(stats.p10) + 3}" y="${y1 + 24}" font-size="7.4" fill="${COLORS.text}" direction="rtl" text-anchor="end">1 מתוך 10 מתחת ל-${round10(stats.p10)}$</text>`;
  s += `<text x="${x(stats.p90) - 3}" y="${y1 + 24}" font-size="7.4" fill="${COLORS.text}" direction="rtl" text-anchor="start">1 מתוך 10 מעל ${round10(stats.p90).toLocaleString('en-US')}$</text>`;
  return s + '</svg>';
}

const round10 = v => Math.round(v / 10) * 10;

/* ---------- מכפיל הרווח לפי רבעון (עמוד 2) ---------- */

/** החציון של הערכים, בלי התקופות המעוותות. */
function peMedian(history) {
  const clean = history.values.filter((v, i) => !history.distorted.some(d => i >= d.from && i <= d.to));
  clean.sort((a, b) => a - b);
  const mid = Math.floor(clean.length / 2);
  return clean.length % 2 ? clean[mid] : (clean[mid - 1] + clean[mid]) / 2;
}

/**
 * גרף קו של המכפיל לאורך זמן.
 * peToday = מחיר השוק / רווח 4 רבעונים, peForward = מחיר השוק / תחזית הרווח.
 */
function peChart(history, peToday, peForward) {
  const W = 760, H = 150, x0 = 40, x1 = 742, y0 = 12, y1 = 124;
  const lastYear = history.firstYear + Math.floor(history.values.length / 4);
  const slots = (lastYear - history.firstYear + 1) * 4;
  const top = Math.max(60, Math.ceil(Math.max(...history.values) / 10) * 10);
  const x = i => x0 + (x1 - x0) * (i + 0.5) / slots;
  const y = v => y1 - (y1 - y0) * v / top;
  const median = peMedian(history);
  let s = `<svg viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" font-family="Plex">`;

  // רקע לתקופות המעוותות
  history.distorted.forEach((d, k) => {
    s += `<rect x="${x(d.from) - 6}" y="${y0}" width="${x(d.to) - x(d.from) + 12}" height="${y1 - y0}" fill="${COLORS.warm}"/>`;
    const nearEnd = d.to >= history.values.length - 4; // התווית האחרונה נכתבת שמאלה
    s += `<text x="${nearEnd ? x(d.from) - 8 : x(d.to) + 6}" y="${y0 + 9}" font-size="8" fill="${COLORS.warmText}" direction="rtl" text-anchor="${nearEnd ? 'start' : 'end'}">${d.label}</text>`;
  });
  // רשת וציר
  for (let v = 0; v <= top; v += 10) {
    s += `<line x1="${x0}" x2="${x1}" y1="${y(v)}" y2="${y(v)}" stroke="${COLORS.grid2}"/>`;
    s += `<text x="${x0 - 6}" y="${y(v) + 3}" font-size="8" fill="${COLORS.muted}" text-anchor="end">${v}</text>`;
  }
  for (let yr = history.firstYear; yr <= lastYear; yr++) {
    const i = (yr - history.firstYear) * 4;
    s += `<line x1="${x(i) - 6}" x2="${x(i) - 6}" y1="${y1}" y2="${y1 + 4}" stroke="${COLORS.axis}"/>`;
    s += `<text x="${x(i + 1.5)}" y="${y1 + 14}" font-size="8" fill="${COLORS.text}" text-anchor="middle">${yr}</text>`;
  }
  // קו החציון
  s += `<line x1="${x0}" x2="${x1}" y1="${y(median)}" y2="${y(median)}" stroke="${COLORS.ink}" stroke-dasharray="4 3"/>`;
  s += `<text x="${x(5.5)}" y="${y(median) + 12}" font-size="8" font-weight="600" fill="${COLORS.ink}" direction="rtl" text-anchor="middle">חציון: ${median.toFixed(1)}</text>`;
  // הקו עצמו
  const pts = history.values.map((v, i) => `${x(i)},${y(v)}`).join(' ');
  s += `<polyline points="${pts}" fill="none" stroke="${COLORS.blue}" stroke-width="1.8" stroke-linejoin="round"/>`;
  history.values.forEach((v, i) => { s += `<circle cx="${x(i)}" cy="${y(v)}" r="1.6" fill="${COLORS.blue}"/>`; });
  // היום והצפוי
  const last = history.values.length - 1, ti = last + 0.9;
  s += `<line x1="${x(last)}" y1="${y(history.values[last])}" x2="${x(ti)}" y2="${y(peToday)}" stroke="${COLORS.red}" stroke-width="1.2" stroke-dasharray="2 2"/>`;
  s += `<circle cx="${x(ti)}" cy="${y(peToday)}" r="3.2" fill="${COLORS.red}"/>`;
  s += `<text x="${x(ti) - 5}" y="${y(peToday) + 11}" font-size="8" font-weight="700" fill="${COLORS.red}" direction="rtl" text-anchor="start">היום ${peToday.toFixed(1)}</text>`;
  s += `<circle cx="${x(ti)}" cy="${y(peForward)}" r="3.2" fill="${COLORS.paper}" stroke="${COLORS.red}" stroke-width="1.3"/>`;
  s += `<text x="${x(ti) - 5}" y="${y(peForward) - 4}" font-size="8" fill="${COLORS.red}" direction="rtl" text-anchor="start">צפוי ${Math.round(peForward)}</text>`;
  return s + '</svg>';
}
