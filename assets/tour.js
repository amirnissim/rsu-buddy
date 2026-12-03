/* ==========================================================================
   tour.js — הדרכה קצרה בכניסה הראשונה לכל כלי
   --------------------------------------------------------------------------
   4–5 חלונות קטנים שמצביעים על חלקים אמיתיים בכלי. נפתחת לבד בפעם הראשונה
   (אחרי חלון האישור), ואפשר לפתוח שוב בכפתור "?" בפינה.
   הדפדפן זוכר שההדרכה נצפתה, בנפרד לכל כלי (localStorage). שום דבר לא נשלח.

   כל שלב: { target, title, text, before?, after? }
     target = פונקציה שמחזירה אלמנט, או null לחלון באמצע המסך.
     before/after = פעולה לפני/אחרי השלב (למשל מעבר ללשונית).
   ========================================================================== */
(function () {
  const VERSION = 1;
  const $ = (s) => document.querySelector(s);
  const up = (el, sel) => (el ? el.closest(sel) || el : null);
  const headed = (root, text) => {
    const h = Array.from(document.querySelectorAll(root + ' h2')).find((x) => x.textContent.trim().indexOf(text) === 0);
    return h ? h.parentElement : null;
  };

  const TOURS = {
    calculator: [
      { target: null, title: 'ברוכים הבאים למחשבון המכירה',
        text: 'המחשבון עונה על שאלה אחת: צריכים סכום נטו השנה? מאילו הענקות למכור כדי לשלם הכי פחות מס.' },
      { target: () => up($('#grant-rows'), '.card'), title: 'ההענקות שלכם',
        text: 'כאן ההענקות מהפורטל או מהנאמן. כרגע יש בה נתונים של עובד בדוי, להמחשה בלבד: מחליפים בנתונים שלכם, או מייבאים מאקסל.' },
      { target: () => up($('#net'), '.card'), title: 'הסכום וההכנסות',
        text: 'כמה נטו אתם צריכים, ומה עוד הרווחתם השנה. ההכנסות האחרות קובעות באיזו מדרגת מס המכירה מתחילה.' },
      { target: () => up($('#k-gross'), '.card'), title: 'התוצאה',
        text: 'כמה מניות למכור מכל הענקה, כמה מס תשלמו, ומה נשאר נטו. הגרפים מתחת מסבירים למה דווקא ההענקות האלה.' },
      { target: () => $('#execute'), title: 'אחרי שמכרתם',
        text: '"בצע את המכירה המוצעת" מתעד את המכירה, כך שהשנה הבאה מתחילה מהמצב האמיתי. "ייצוא לאקסל" שומר הכל במחשב שלכם.' },
    ],
    guide: [
      { target: null, title: 'ברוכים הבאים למדריך ההחלטה',
        text: 'שש דרכים למכור את המניות, ומה כל אחת משאירה ביד בעוד 5 ו-10 שנים: בתרחיש רע, רגיל וטוב.' },
      { target: () => $('#panel'), title: 'פאנל ההגדרות',
        text: 'כאן ההענקות, מחיר המניה ושער הדולר. כל שינוי מעדכן את הדוח תוך שנייה. כרגע יש כאן נתונים של עובד בדוי, להמחשה בלבד.' },
      { target: () => headed('#panel-body', 'התרחישים'), title: 'התרחישים',
        text: 'חמישה תרחישים עסקיים לגוגל. "לפי השוק" מניח שהמחיר היום הוגן. ב"ההשקפה שלך" שמים את ההסתברויות שאתם מאמינים בהן.' },
      { target: () => $('#opt-rows'), title: 'איך קוראים את הגרף',
        text: 'לכל אפשרות: סוגר שמאלי = תרחיש רע, נקודה = חציון, סוגר ימני = תרחיש טוב. הקו האדום הוא כמה יש לכם היום, נטו.' },
      { target: () => up($('#btn-print'), '.panel-actions'), title: 'הדפסה ושמירה',
        text: '"הדפסה / PDF" מפיק את הדוח בשני עמודים. "שמירת הגדרות" שומר קובץ במחשב, כדי לחזור לזה אחר כך.' },
    ],
    simulator: [
      { target: null, title: 'ברוכים הבאים לסימולטור',
        text: 'במקום החלטה חד-פעמית, כלל קבוע: מוכרים יותר כשהמניה יקרה, ופחות כשהיא זולה.' },
      { target: () => $('.tabs'), title: 'שתי לשוניות',
        text: '"מבחן עבר" מריץ את הכלל על המחירים האמיתיים של גוגל. "תרחיש עתידי" מריץ אותו על עתידים מדומים.' },
      { target: () => up($('#f-rules'), '.card'), title: 'הכללים',
        text: 'קצב בסיס, תקרה, ובלם שמוכר כשהכרית יורדת מתחת לרצפה. משנים ערך ורואים מה קורה.' },
      { target: () => up($('#ch-price'), '.card'), title: 'מה הכלל עשה',
        text: 'הגרף מראה מתי הכלל מכר ובאיזה מחיר. בהמשך הדף, טבלה משווה אותו לחלופות פשוטות.' },
      { target: () => up($('#grants'), '.card'), title: 'הנתונים שלכם',
        before: () => { const t = $('#tab-fut'); if (t) t.click(); },
        after: () => { const t = $('#tab-back'); if (t) t.click(); },
        text: 'בלשונית "תרחיש עתידי" אפשר לייבא את ההענקות מקובץ האקסל של מחשבון המכירה.' },
    ],
  };

  const tool = document.body && document.body.dataset.tool;
  const steps = TOURS[tool];
  if (!steps) return;
  const KEY = 'rsu-buddy-tour-' + tool;

  const seen = () => { try { return Number(localStorage.getItem(KEY)) >= VERSION; } catch (e) { return false; } };
  const markSeen = () => { try { localStorage.setItem(KEY, String(VERSION)); } catch (e) { /* גלישה פרטית */ } };

  let i = 0, layer, spot, pop, target, lastFocus;

  function build() {
    layer = document.createElement('div');
    layer.className = 'rsu-tour';
    layer.innerHTML =
      '<div class="rsu-tour-block"></div><div class="rsu-tour-spot"></div>' +
      '<div class="rsu-tour-pop" role="dialog" aria-modal="true" aria-labelledby="rsu-t-title" aria-describedby="rsu-t-text" tabindex="-1">' +
        '<p class="rsu-tour-count" id="rsu-t-count"></p>' +
        '<h3 id="rsu-t-title"></h3><p id="rsu-t-text"></p>' +
        '<div class="rsu-tour-nav">' +
          '<button type="button" class="rsu-t-next"></button>' +
          '<button type="button" class="rsu-t-prev">הקודם</button>' +
          '<button type="button" class="rsu-t-skip">דלג</button>' +
        '</div>' +
      '</div>';
    document.body.appendChild(layer);
    spot = layer.querySelector('.rsu-tour-spot');
    pop = layer.querySelector('.rsu-tour-pop');
    layer.querySelector('.rsu-t-next').onclick = () => go(i + 1);
    layer.querySelector('.rsu-t-prev').onclick = () => go(i - 1);
    layer.querySelector('.rsu-t-skip').onclick = end;
    layer.addEventListener('keydown', onKey);
    window.addEventListener('resize', place);
    window.addEventListener('scroll', place, true);
  }

  function onKey(e) {
    if (e.key === 'Escape') { end(); e.preventDefault(); }
    else if (e.key === 'ArrowLeft') { go(i + 1); e.preventDefault(); }   /* בעברית: שמאלה = קדימה */
    else if (e.key === 'ArrowRight') { if (i > 0) go(i - 1); e.preventDefault(); }
    else if (e.key === 'Tab') {
      const f = Array.from(pop.querySelectorAll('button')).filter((b) => b.offsetParent);
      const first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { last.focus(); e.preventDefault(); }
      else if (!e.shiftKey && document.activeElement === last) { first.focus(); e.preventDefault(); }
    }
  }

  function start() {
    if (layer) return;
    lastFocus = document.activeElement;
    build();
    go(0);
  }

  function go(n) {
    if (n >= steps.length) return end();
    if (n < 0) return;
    const prev = steps[i];
    if (layer.dataset.ran && prev && prev.after && n !== i) prev.after();
    layer.dataset.ran = '1';
    i = n;
    const s = steps[i];
    if (s.before) s.before();
    /* דף שרחב מהמסך (מדריך ההחלטה בטלפון): בלי הצבעה וגלילה, רק החלון באמצע */
    const tooWide = document.documentElement.scrollWidth > window.innerWidth + 20;
    target = s.target && !tooWide ? s.target() : null;
    if (target && !target.offsetParent && target !== document.body) target = null;   /* מוסתר: חלון באמצע */
    pop.querySelector('#rsu-t-count').textContent = (i + 1) + ' מתוך ' + steps.length;
    pop.querySelector('#rsu-t-title').textContent = s.title;
    pop.querySelector('#rsu-t-text').textContent = s.text;
    pop.querySelector('.rsu-t-next').textContent = i === steps.length - 1 ? 'התחלה' : 'הבא';
    pop.querySelector('.rsu-t-prev').hidden = i === 0;
    pop.querySelector('.rsu-t-skip').hidden = i === steps.length - 1;
    if (target) {
      const r = target.getBoundingClientRect();
      if (r.top < 70 || r.bottom > window.innerHeight - 20) target.scrollIntoView({ block: r.height > window.innerHeight * 0.7 ? 'start' : 'center' });
    }
    place();
    pop.querySelector('.rsu-t-next').focus();
  }

  /* מיקום: הזרקור סביב האלמנט, והחלון מתחתיו, מעליו, או לצידו. בטלפון: בתחתית המסך. */
  function place() {
    if (!layer) return;
    const vw = window.innerWidth, vh = window.innerHeight, pad = 8, gap = 14;
    const phone = vw <= 820;
    layer.classList.toggle('center', !target);
    layer.classList.toggle('phone', phone && !!target);
    if (!target) { spot.style.cssText = 'display:none'; pop.style.cssText = ''; return; }
    const r = target.getBoundingClientRect();
    const top = Math.max(r.top - pad, 4), bottom = Math.min(r.bottom + pad, vh - 4);
    const left = Math.max(r.left - pad, 4), right = Math.min(r.right + pad, vw - 4);
    spot.style.cssText = `display:block;top:${top}px;left:${left}px;width:${right - left}px;height:${Math.max(bottom - top, 0)}px`;
    if (phone) { pop.style.cssText = ''; return; }
    const pw = pop.offsetWidth, ph = pop.offsetHeight;
    let x, y;
    if (vh - bottom >= ph + gap) { y = bottom + gap; x = right - pw; }                 /* מתחת, מיושר לימין */
    else if (top >= ph + gap) { y = top - gap - ph; x = right - pw; }                  /* מעל */
    else if (left >= pw + gap) { x = left - gap - pw; y = Math.min(Math.max(top, 16), vh - ph - 16); }   /* משמאל */
    else if (vw - right >= pw + gap) { x = right + gap; y = Math.min(Math.max(top, 16), vh - ph - 16); } /* מימין */
    else { x = (vw - pw) / 2; y = vh - ph - 24; }                                      /* בתחתית */
    x = Math.min(Math.max(x, 16), vw - pw - 16);
    pop.style.cssText = `left:${x}px;top:${y}px`;
  }

  function end() {
    const s = steps[i];
    if (s && s.after) s.after();
    markSeen();
    window.removeEventListener('resize', place);
    window.removeEventListener('scroll', place, true);
    layer.remove(); layer = null;
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }

  /* כפתור "?" לפתיחה מחדש */
  function addHelpButton() {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'rsu-tour-help no-print';
    b.textContent = '?';
    b.title = 'הצג שוב את ההדרכה';
    b.setAttribute('aria-label', 'הצג שוב את ההדרכה');
    b.onclick = () => { i = 0; start(); };
    document.body.appendChild(b);
  }

  function boot() {
    addHelpButton();
    if (seen()) return;
    const go1 = () => setTimeout(start, 700);   /* זמן לכלי לצייר את עצמו */
    if (document.querySelector('.rsu-modal')) document.addEventListener('rsu-consent-accepted', go1, { once: true });
    else go1();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => setTimeout(boot, 50));
  else setTimeout(boot, 50);
})();
