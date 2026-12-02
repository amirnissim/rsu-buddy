/* ==========================================================================
   consent.js — חלון אישור בכניסה לאתר
   --------------------------------------------------------------------------
   בכניסה הראשונה (בכל דף) המשתמש מאשר שהאתר מספק מידע וסימולציה בלבד,
   ושהאחריות המלאה נשארת אצלו. האישור נשמר בדפדפן שלו בלבד (localStorage),
   לפי גרסה: כשמשנים את הנוסח, מעלים את VERSION וכולם מאשרים שוב.
   ========================================================================== */
(function () {
  const KEY = 'rsu-buddy-disclaimer', VERSION = 1;

  function accepted() {
    try { const v = JSON.parse(localStorage.getItem(KEY) || 'null'); return v && v.v === VERSION; }
    catch (e) { return false; }
  }
  function remember() {
    try { localStorage.setItem(KEY, JSON.stringify({ v: VERSION, at: new Date().toISOString().slice(0, 10) })); }
    catch (e) { /* גלישה פרטית: נשאל שוב בדף הבא */ }
  }

  function show() {
    const others = Array.from(document.body.children);
    const wrap = document.createElement('div');
    wrap.className = 'rsu-modal';
    wrap.innerHTML =
      '<div class="rsu-modal-box" role="dialog" aria-modal="true" aria-labelledby="rsu-m-title" aria-describedby="rsu-m-body">' +
        '<p class="rsu-modal-tag">גרסת אלפא · לחברים בלבד</p>' +
        '<h2 id="rsu-m-title">לפני שמתחילים</h2>' +
        '<div id="rsu-m-body">' +
          '<p>הכלים באתר מספקים <b>מידע וסימולציה בלבד</b>. הם לא ייעוץ השקעות, ייעוץ מס או ייעוץ משפטי, ' +
          'הם מפשטים את המציאות, ובגרסת אלפא ייתכנו בהם טעויות.</p>' +
          '<p>כל החלטה על מכירת מניות, והאחריות המלאה עליה, נשארות אצלכם. לפני מכירה כדאי לבדוק את המספרים עם רואה חשבון.</p>' +
        '</div>' +
        '<label class="rsu-modal-check"><input type="checkbox" id="rsu-m-ok"> ' +
          '<span>קראתי, ואני מאשר/ת שהאתר מספק מידע וסימולציה בלבד, ושהאחריות המלאה על החלטות שלי נשארת אצלי.</span></label>' +
        '<div class="rsu-modal-actions">' +
          '<button type="button" id="rsu-m-go" disabled>אישור והמשך</button>' +
          '<a href="/about/#terms" target="_blank" rel="noopener">לתנאי השימוש המלאים</a>' +
        '</div>' +
      '</div>';
    others.forEach(function (el) { el.setAttribute('inert', ''); el.setAttribute('aria-hidden', 'true'); });
    document.body.appendChild(wrap);
    document.documentElement.classList.add('rsu-modal-open');

    const box = wrap.querySelector('#rsu-m-ok'), go = wrap.querySelector('#rsu-m-go');
    box.addEventListener('change', function () { go.disabled = !box.checked; });
    go.addEventListener('click', function () {
      if (!box.checked) return;
      remember();
      if (window.rsuTrack) window.rsuTrack('disclaimer_accept');
      others.forEach(function (el) { el.removeAttribute('inert'); el.removeAttribute('aria-hidden'); });
      document.documentElement.classList.remove('rsu-modal-open');
      wrap.remove();
      document.dispatchEvent(new Event('rsu-consent-accepted'));
    });
    /* הפוקוס נשאר בתוך החלון */
    wrap.addEventListener('keydown', function (e) {
      if (e.key !== 'Tab') return;
      const f = Array.from(wrap.querySelectorAll('input, button:not([disabled]), a[href]'));
      const first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { last.focus(); e.preventDefault(); }
      else if (!e.shiftKey && document.activeElement === last) { first.focus(); e.preventDefault(); }
    });
    box.focus();
  }

  /* דף תנאי השימוש שנפתח מתוך החלון: מציגים אותו בלי לחסום */
  const readingTerms = location.pathname.indexOf('/about') === 0 && location.hash === '#terms';
  if (accepted() || readingTerms) return;
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', show);
  else show();
})();
