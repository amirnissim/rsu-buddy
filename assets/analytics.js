/* ==========================================================================
   analytics.js — Google Analytics למדור RSU Buddy
   --------------------------------------------------------------------------
   אותו מזהה מדידה כמו amirnissim.com. כל כניסה וכל אירוע מתויגים:
     content_group = 'rsu'   (קבוצת תוכן מובנית ב-GA4)
     site_section  = 'rsu'   (פרמטר מותאם; צריך להגדיר אותו כ-Custom dimension)
   כך אפשר להפריד את המדור משאר האתר. גם שם המארח (rsu.amirnissim.com) שונה.

   כלל ברזל: אף אירוע לא שולח ערך שהמשתמש הזין. רק שם הפעולה ושם הכלי.
   ========================================================================== */
window.dataLayer = window.dataLayer || [];
function gtag() { dataLayer.push(arguments); }
gtag('js', new Date());
gtag('config', 'G-QW1LPEEZMQ', { content_group: 'rsu', site_section: 'rsu' });

/** שליחת אירוע. params מותרים: רק מחרוזות קבועות מהקוד, לעולם לא ערכי קלט. */
window.rsuTrack = function (name, params) {
  try {
    const tool = (document.body && document.body.dataset.tool) || 'site';
    gtag('event', name, Object.assign({ site_section: 'rsu', tool: tool }, params || {}));
  } catch (e) { /* לא קריטי */ }
};

/* לחיצות על קישורים מסומנים: <a data-track="cta_calculator"> */
document.addEventListener('click', function (e) {
  if (!e.target.closest) return;
  const a = e.target.closest('[data-track]');
  if (a) { window.rsuTrack(a.getAttribute('data-track')); return; }
  /* בכלים: לחיצה על כפתור עם id. נשלח רק ה-id (שם קבוע מהקוד), לא תוכן. */
  const b = e.target.closest('button[id]');
  if (b) window.rsuTrack('ui_click', { control: b.id });
});

/* בכלים: פעם אחת בכל ביקור, כשהמשתמש מתחיל לשנות נתונים. בלי הערך עצמו. */
let rsuEdited = false;
document.addEventListener('input', function () {
  if (rsuEdited) return;
  rsuEdited = true;
  window.rsuTrack('first_edit');
}, true);

/* טעינת קובץ (הגדרות או אקסל): רק שהייתה טעינה, לא מה שבקובץ. */
document.addEventListener('change', function (e) {
  if (e.target && e.target.type === 'file') window.rsuTrack('file_load', { control: e.target.id || 'file' });
}, true);

window.addEventListener('beforeprint', function () { window.rsuTrack('print'); });
