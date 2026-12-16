/* ==========================================================================
   report.js — ממלא את שני עמודי הדוח מתוך תוצאות הסימולציה
   --------------------------------------------------------------------------
   renderReport(settings, results) היא הפונקציה הראשית.
   הטקסט של כל אפשרות כתוב כאן כתבנית (template) עם מספרים שמתמלאים לבד,
   כך שכל שינוי בקלט מעדכן גם את המילים.
   ========================================================================== */

/* ---------- עזרי עיצוב מספרים ---------- */
const M = v => fmtM(v);                                   // ש"ח -> מיליונים (ראו fmtM ב-charts.js)
const GOAL = v => +(v / 1e6).toFixed(1);                 // יעד: 8 או 7.5, בלי ".0"
const PCT = x => Math.round(x * 100);                     // 0.33 -> 33
const NUM = v => Math.round(v).toLocaleString('en-US');   // 5770 -> "5,770"
const MONTHS = ['ינואר', 'פברואר', 'מרץ', 'אפריל', 'מאי', 'יוני', 'יולי', 'אוגוסט', 'ספטמבר', 'אוקטובר', 'נובמבר', 'דצמבר'];
const monthLabel = ym => `${MONTHS[Number(ym.slice(5, 7)) - 1]} ${ym.slice(0, 4)}`;   // '2027-01' -> "ינואר 2027"
const $ = id => document.getElementById(id);

/* ---------- הטקסטים של שש האפשרויות ----------
   כל פונקציה מקבלת אובייקט n עם המספרים של אותה אפשרות (ראו optionNumbers).
   name/desc = כותרת ותיאור, pro/con = יתרון וחיסרון, later = מה קורה בהמשך. */
const OPTION_TEXTS = {
  1: {
    name: 'מחזיקים הכל',
    desc: n => 'לא מוכרים. חיים מהכרית ומההכנסות האחרות, ובשנה ה-5 מחליטים מחדש.',
    pro: n => `הכי הרבה אם התזה מתממשת: הטוב בעוד 10 שנים ${n.t10} מיליון. המס נדחה כולו.`,
    con: n => `טווח רחב: הרע ${n.b10} מיליון, וב-${n.below}% מהעתידים פחות מהיום. המדרגות הזולות לא מנוצלות.`,
    later: n => 'בין שנה 5 ל-10: ממשיכים להחזיק הכל.',
  },
  2: {
    name: 'מחזיקים הכל, עם גידור',
    desc: n => `כמו 1, וב-${n.hedgeYears} השנים הראשונות מבטיחים כל שנה רצפה של ${n.floor}% מהמחיר.`,
    pro: n => `הרע בעוד 5 שנים: ${n.b5} מיליון במקום ${n.o1b5}.`,
    con: n => `קולר: בלי עלות במזומן, אבל מוותרים על עלייה מעל כ-${n.cap}% בשנה. PUT לבד: כ-${n.put}% מהשווי בשנה (כ-${n.putILS} מיליון ₪).`,
    later: n => `אחרי ${n.hedgeYears} שנים הגידור נגמר, ומחזיקים בלי הגנה.`,
  },
  3: {
    name: n => n.half === 50 ? 'חצי-חצי' : `מוכרים ${n.half}%`,
    desc: n => `${n.half}% מהמניות נמכרות בחלקים שווים ב-${n.y1}–${n.y2} ועוברות לקרן עולמית. השאר נשאר במניה.`,
    pro: n => `הרע בעוד 10 שנים ${n.b10} במקום ${n.o1b10}, ורק ${n.below}% מתחת להיום.`,
    con: n => `פחות אם המניה מזנקת (הטוב ${n.t10} במקום ${n.o1t10}). משלמים חלק מהמס כבר עכשיו.`,
    later: n => `אחרי ${n.y2}: לא מוכרים יותר. שני החלקים ממשיכים לגדול.`,
  },
  4: {
    name: 'רק במדרגות הזולות',
    desc: n => `מוכרים כל שנה כ-${n.netK} אלף ₪ נטו (כ-${n.yearShares} מניות במחיר היום), ההענקות החדשות קודם.`,
    pro: n => `מס נמוך, ומכירה הדרגתית בלי לתזמן את השוק. ${n.below}% מתחת להיום.`,
    con: n => `הריכוז יורד לאט: אחרי 5 שנים עדיין כ-${n.left5}% מהמניות במניה.`,
    later: n => `ממשיכים למכור כל שנה. אחרי 10 שנים נשארים כ-${n.left10}% מהמניות.`,
  },
  5: {
    name: 'פיזור מלא',
    desc: n => `מוכרים הכל בחלקים שווים ב-${n.y1}–${n.y2} ועוברים לקרן מדד עולמית (אירית).`,
    pro: n => `טווח צר: הרע ${n.b10} מיליון, ורק ${n.below}% מתחת להיום. פותר את מס העיזבון בארה״ב.`,
    con: n => `מוותרים על רוב הרווח אם המניה מזנקת: הטוב ${n.t10} במקום ${n.o1t10}.`,
    later: n => `אחרי ${n.y2}: הכל בקרן, רק צומח.`,
  },
  6: {
    name: 'מוכרים הכל עכשיו',
    desc: n => `מכירה אחת ב${n.sellMonth}, והכל עובר לקרן עולמית.`,
    pro: n => `הכי פשוט ובטוח: רק ${n.below}% מתחת להיום, ונגמר הקשר עם הנאמן.`,
    con: n => `המס הגבוה ביותר בבת אחת (כ-${n.taxPct}%).`
      + (n.pre24 > 0 ? ` כ-${n.pre24} מניות לפני 24 חודשים, ולכן במס עבודה מלא.` : '')
      + ` הטוב רק ${n.t10}.`,
    later: n => `מ${n.sellMonth} הכל בקרן.`,
  },
};

/** כל המספרים שהטקסטים של אפשרות אחת צריכים. */
function optionNumbers(id, settings, R) {
  const res = R.views.market.results;
  const r = res[id], o1 = res[1], o = settings.options, start = settings.income.startYear;
  return {
    // תוצאות האפשרות עצמה
    t10: M(r.y10.p90), b10: M(r.y10.p10), b5: M(r.y5.p10), below: PCT(r.y10.below),
    // השוואה לאפשרות 1
    o1b5: M(o1.y5.p10), o1b10: M(o1.y10.p10), o1t10: M(o1.y10.p90),
    // גידור
    hedgeYears: o.hedgeYears, floor: PCT(o.hedgeFloor),
    cap: PCT(R.hedge.cap - 1), put: PCT(R.hedge.putCost), putILS: (R.hedge.putCost * R.grossToday / 1e6).toFixed(1),
    // פריסה
    half: PCT(o.halfShare), y1: start, y2: start + o.spreadYears - 1,
    // מדרגות
    netK: Math.round(o.bracketNet / 1000), yearShares: Math.round(R.bracketShares / 10) * 10,
    left5: PCT(R.bracketLeft5), left10: PCT(R.bracketLeft10),
    // מכירה עכשיו
    sellMonth: monthLabel(o.sellAllMonth), taxPct: PCT(R.taxToday / R.grossToday), pre24: R.pre24,
  };
}

/** שם האפשרות: מחרוזת קבועה, או פונקציה כשהשם תלוי בפרמטרים. */
function optionName(id, n) {
  const name = OPTION_TEXTS[id].name;
  return typeof name === 'function' ? name(n) : name;
}

/* ---------- עמוד 1 ---------- */

function renderPage1(settings, R) {
  const { market, sim, goals, income, options } = settings;
  const res = R.views.market.results;
  const todayM = R.today / 1e6;

  // כותרות כלליות (מופיעות בשני העמודים)
  document.querySelectorAll('[data-fill="company"]').forEach(e => e.textContent = settings.report.company);
  document.querySelectorAll('[data-fill="version"]').forEach(e => e.textContent = settings.report.version);
  document.querySelectorAll('[data-fill="date"]').forEach(e => e.textContent = settings.report.date);

  // ארבע העובדות
  $('f-shares').textContent = `כ-${NUM(Math.round(R.totalShares / 100) * 100)} מניות`;
  $('f-gross').textContent = `${M(R.grossToday)} מיליון ₪`;
  $('f-gross-note').textContent = `${market.price}$ למניה × ${market.fx.toFixed(2)} ₪ לדולר`;
  $('f-today').textContent = `${M(R.today)} מיליון ₪`;
  $('f-today-note').textContent = `אם מוכרים הכל ב${monthLabel(options.sellAllMonth)}. מס כ-${PCT(R.taxToday / R.grossToday)}%`;
  $('f-return').textContent = `כ-${PCT(R.priceStats.meanCagr)}% בשנה`;
  $('f-return-note').textContent = `בממוצע. בחציון רק כ-${PCT(R.priceStats.medianCagr)}% בשנה`;

  $('n-paths').textContent = `${NUM(sim.paths)} עתידים אפשריים`;
  $('lg-y5').textContent = `סוף ${income.startYear + 4}`;
  $('lg-y10').textContent = `סוף ${income.startYear + 9}`;

  // ציר משותף לכל הגרפים: מהתרחיש הרע ביותר ועד הטוב ביותר
  const all = Object.values(res);
  const minP10 = Math.min(todayM, ...all.map(r => Math.min(r.y5.p10, r.y10.p10) / 1e6));
  const maxP90 = Math.max(...all.map(r => Math.max(r.y5.p90, r.y10.p90) / 1e6));
  const axis = makeRangeAxis(minP10, maxP90);
  $('axis-head').innerHTML = rangeAxisHeader(axis, todayM);

  // שש השורות
  let rows = '';
  for (const id of [1, 2, 3, 4, 5, 6]) {
    const t = OPTION_TEXTS[id], n = optionNumbers(id, settings, R), r = res[id];
    rows += `
      <div class="opt">
        <div class="name"><span class="n">${id}</span><div><b>${optionName(id, n)}</b><p>${t.desc(n)}</p></div></div>
        <div class="pc">
          <div class="pro"><b>יתרון:</b> ${t.pro(n)}</div>
          <div class="con"><b>חיסרון:</b> ${t.con(n)}</div>
        </div>
        <div class="rng">
          ${rangeChart(axis, r, todayM)}
          <div class="below">בעוד 10 שנים: פחות מהיום <b class="red">${PCT(r.y10.below)}%</b> · ${GOAL(goals.target)}+ מיליון <b>${PCT(r.y10.aboveTarget)}%</b></div>
          <div class="later">${t.later(n)}</div>
        </div>
      </div>`;
  }
  $('opt-rows').innerHTML = rows;

  // שלוש המסקנות
  const v = R.views.view.results;
  const best = key => [1, 2, 3, 4, 5, 6].reduce((b, id) => res[id].y10[key] > res[b].y10[key] ? id : b, 1);
  const bT = best('aboveTarget'), bF = best('aboveFloor');
  $('takeaways').innerHTML = `
    <li><b>ריכוז מרחיב את הטווח.</b> לפי השוק, בעוד 10 שנים: חציון ${M(res[1].y10.p50)} למחזיקים הכל מול ${M(res[5].y10.p50)} לפיזור מלא, ותרחיש רע ${M(res[1].y10.p10)} מול ${M(res[5].y10.p10)}.</li>
    ${(settings.scenarios || []).every(s => s.pView === s.pMarket)
      ? '<li><b>השקפה אישית:</b> לא הוזנה. כדי לבדוק השקפה משלכם על המניה, משנים את העמודה "ההשקפה שלך" בפאנל.</li>'
      : `<li><b>לפי ההשקפה שלך:</b> חציון ${M(v[1].y10.p50)} למחזיקים הכל מול ${M(v[5].y10.p50)} לפיזור מלא (טבלה בעמוד 2).</li>`}
    <li><b>היעדים, לפי השוק:</b> הסיכוי הגבוה ביותר להגיע ל-${GOAL(goals.target)} מיליון הוא באפשרות ${bT} (${PCT(res[bT].y10.aboveTarget)}%). הסיכוי הגבוה ביותר לא לרדת מתחת ל-${GOAL(goals.floor)} מיליון הוא באפשרות ${bF} (${PCT(res[bF].y10.aboveFloor)}%).</li>`;

  $('foot1').textContent = `אין זה ייעוץ השקעות או מס. מחיר ${market.price}$ ושער ${market.fx.toFixed(2)} ₪ לחישוב (מחיר השוק ב-${market.marketDate}: ${market.marketPrice}$). כמויות המניות הן הערכה. הנחות מלאות בעמוד 2. RSU Buddy, גרסה 0.5.2.`;
}

/* ---------- עמוד 2 ---------- */

function renderPage2(settings, R) {
  const { market, sim, goals, options, income, scenarios } = settings;
  const ps = R.priceStats;

  // הסימולציה
  $('sim-lead').textContent = `לכל עתיד מגרילים קודם תרחיש עסקי לפי ההסתברות שלו, ואז תנודה אקראית בכל שנה (כ-${PCT(sim.resVol)}% בשנה סביב מסלול התרחיש). ההסתברויות "לפי השוק" כוילו כך שהתשואה הצפויה ממחיר ${market.price}$ היא כ-${PCT(R.views.market.expectedReturn)}% בשנה, מה שהשוק דורש היום ממניה כזו. כלומר: מניחים שהמחיר של היום הוגן.`;
  $('hist').innerHTML = histogramChart(R.views.market.prices2036, ps, market.price, scenarios.length);
  $('hist-note').innerHTML = `חציון <b>${round10(ps.median)}$</b> (כ-${PCT(ps.medianCagr)}% בשנה) · ממוצע <b>${round10(ps.mean)}$</b> (כ-${PCT(ps.meanCagr)}% בשנה) · <b>${PCT(ps.belowToday)}%</b> מהעתידים מתחת ל-${market.price}$. הממוצע גבוה מהחציון כי מעט עתידים מצליחים מאוד.`;

  $('scen-rows').innerHTML = R.scenarioTable.map((s, i) => `
    <tr>
      <td><span class="chip" style="background:${COLORS.scenarios[i % 5]}"></span>${s.name}</td>
      <td class="num"><b>${s.pMarket}%</b></td><td class="num">${s.pView}%</td>
      <td class="num">${PCT(s.rev)}%</td><td class="num">${PCT(s.margin)}%</td><td class="num">${s.pe}</td>
      <td class="num">${round10(s.price2036).toLocaleString('en-US')}$</td>
      <td class="num"><span dir="ltr">${PCT(s.cagr)}%</span></td>
    </tr>`).join('');

  // מכפיל הרווח
  const peToday = market.marketPrice / market.ttmEps;
  const peFwd = market.marketPrice / market.forwardEps;
  $('pe-lead').textContent = `מחיר המניה חלקי הרווח של 4 הרבעונים האחרונים. היום (${market.marketDate}, ${market.marketPrice}$) המכפיל ${peToday.toFixed(1)}, ולפי תחזית הרווח לשנה הבאה כ-${Math.round(peFwd)}. בתקופות המסומנות הרווח מעוות, ולכן הן לא נכללות בחציון.`;
  $('pe-chart').innerHTML = peChart(PE_HISTORY, peToday, peFwd);

  // אם ההשקפה שלך נכונה
  const res = R.views.market.results, v = R.views.view.results;
  const sameAsMarket = (settings.scenarios || []).every(s => s.pView === s.pMarket);
  $('view-lead').textContent = sameAsMarket
    ? 'כרגע זהה ל"לפי השוק": האתר לא מניח השקפה על המניה. כדי לראות תרחיש אחר, משנים את העמודה "ההשקפה שלך" בפאנל. בעוד 10 שנים, מיליוני ₪ נטו:'
    : `ההסתברויות בעמודה "לפי ההשקפה שלך" בטבלה למעלה. תשואה צפויה כ-${PCT(R.views.view.expectedReturn)}% בשנה. בעוד 10 שנים, מיליוני ₪ נטו:`;
  $('view-target-head').innerHTML = `${GOAL(goals.target)}+<br>מיליון`;
  $('view-rows').innerHTML = [1, 2, 3, 4, 5, 6].map(id => {
    const b = v[id].y10;
    return `<tr><td>${id}. ${optionName(id, optionNumbers(id, settings, R))}</td><td class="num">${M(res[id].y10.p50)}</td>
      <td class="num"><b>${M(b.p10)} · ${M(b.p50)} · ${M(b.p90)}</b></td>
      <td class="num">${PCT(b.below)}%</td><td class="num">${PCT(b.aboveTarget)}%</td></tr>`;
  }).join('');

  // הגידור
  const h = R.hedge;
  $('hedge-list').innerHTML = `
    <li><b>PUT בלבד, רצפה של ${PCT(options.hedgeFloor)}% לשנה:</b> כ-${PCT(h.putCost)}% מהשווי בכל שנה, כ-${(h.putCost * R.grossToday / 1e6).toFixed(1)} מיליון ₪ בשנה.</li>
    <li><b>קולר (קונים PUT ומוכרים CALL):</b> בלי עלות במזומן, אבל מוותרים על כל עלייה מעל כ-${PCT(h.cap - 1)}% באותה שנה.</li>
    <li><b>חישוב:</b> מודל Black-Scholes, תנודתיות של ${PCT(market.impliedVol)}%, ריבית ${PCT(market.riskFree)}%.</li>
    <li><b>הסתייגויות:</b> המניות אצל הנאמן ולא ניתן כנראה לשעבד אותן, אז מכירת CALL תדרוש בטחונות אחרים. ייתכן שרק PUT אפשרי. המס על רווחי אופציות והקיזוז מול המניות: לבדוק עם רואה חשבון.</li>
    <li>בסימולציה הגידור פועל רק ב-${options.hedgeYears} השנים הראשונות.</li>`;

  // הנחות
  $('assumptions').innerHTML = `
    <li><b>מניות:</b> כ-${NUM(Math.round(R.totalShares / 100) * 100)} מניות ב-${settings.grants.length} הענקות, רק מה שהבשיל, לפי טבלת ההענקות. כדאי לאמת מול הנאמן.</li>
    <li><b>מס:</b> סעיף 102 במסלול רווח הון. הרכיב הפירותי (כ-${(R.fruitTotal / 1e6).toFixed(1)} מיליון ₪ בסך הכל) במס שולי ובביטוח לאומי ומס בריאות (12.17% עד תקרה שנתית אחת לכל המכירות; הסבר ב-rsu.amirnissim.com/help/#national-insurance), היתר ${PCT(TAX.capitalRate)}%. מס יסף ${PCT(TAX.surtaxAll)}% על כלל ההכנסה ועוד ${PCT(TAX.surtaxCapital)}% על הכנסה הונית. מדרגות 2026, צמודות ב-${(TAX.indexRate * 100).toFixed(1)}% בשנה מ-${TAX.frozenThrough + 1}.</li>
    <li><b>"מוכרים הכל באותו יום"</b> מחמיר עם מי שמחזיק הרבה: כל הרכיב הפירותי נכנס למדרגה העליונה. בפועל, מכירה מדורגת של השארית חוסכת חלק מהמס.</li>
    <li><b>לפני 24 חודשים:</b> מניות שנמכרות לפני תום 24 חודשים מההענקה ממוסות כהכנסת עבודה על מלוא השווי.</li>
    <li><b>הכנסות אחרות:</b> הכנסה הונית של ${NUM(income.capitalIncome / 1000)} אלף ₪ בשנה. הכנסת עבודה ב-${income.startYear}: ${NUM(income.laborFirstYear / 1000)} אלף ₪, ובשנים הבאות ${NUM(income.laborLaterYears / 1000)} אלף ₪.</li>
    <li><b>קרן עולמית:</b> חציון ${PCT(sim.fundMedian)}% בשנה, תנודתיות ${PCT(sim.fundVol)}%, מתאם ${sim.rho} עם המניה. מס ${PCT(TAX.capitalRate)}% על הרווח כשמוכרים. קרן אירית כדי להימנע ממס עיזבון בארה״ב.</li>
    <li><b>המניה:</b> ${scenarios.length} תרחישים לעוד 10 שנים (טבלה למעלה) ותנודה של ${PCT(sim.resVol)}% בשנה. דיבידנד זניח ולא נכלל. מכירות שנתיות באמצע השנה.</li>
    <li><b>מקורות:</b> מכפילים היסטוריים מ-macrotrends, רווחים מדוחות החברה, תנודתיות משתמעת מ-alphaquery.</li>
    <li><b>לפני החלטה:</b> לאמת את נתוני ההענקות מול הנאמן, ולבדוק עם רואה חשבון את המס, ביטוח לאומי ומס בריאות, ומס עיזבון בארה״ב.</li>`;
}

/** הפונקציה הראשית: ממלאת את שני העמודים. */
function renderReport(settings, results) {
  // עיגול: מיליונים שלמים, או ספרה אחרי הנקודה מתחת ל-10 מיליון
  MONEY_DECIMALS = !!settings.report.decimals;
  renderPage1(settings, results);
  renderPage2(settings, results);
}
