/* ==========================================================================
   site.js — פס הנתונים בראש כל כלי
   --------------------------------------------------------------------------
   מראה על אילו נתונים הדף מחשב: הדמות הבדויה (פס צהוב) או הנתונים שלכם
   (פס ניטרלי), עם קישור לעריכה. צריך את data.js לפניו.
   ========================================================================== */
(function () {
  const el = document.getElementById('rsu-data');
  if (!el || !window.RSUData) return;
  const D = window.RSUData, d = D.load();
  const n = D.totalShares(d).toLocaleString('en-US');
  const avatar = '<svg aria-hidden="true" width="26" height="26" viewBox="0 0 200 200"><circle cx="100" cy="100" r="100" fill="#fbfaf7"/><path d="M28 200a72 72 0 0 1 144 0z" fill="#4f74b3"/><path d="M52 98a48 48 0 0 1 96 0v46a10 10 0 0 1-10 10H62a10 10 0 0 1-10-10z" fill="#3b3f4a"/><circle cx="100" cy="94" r="42" fill="#e3bf9a"/><path d="M58 92a42 42 0 0 1 84 0c-20-2-44-14-56-26-6 12-16 22-28 26z" fill="#3b3f4a"/></svg>';
  const dot = '<svg aria-hidden="true" width="12" height="12" viewBox="0 0 20 20"><circle cx="10" cy="10" r="10" fill="#5a9470"/></svg>';
  if (D.isExample(d)) {
    el.className += ' is-example';
    el.innerHTML = '<span class="rsu-data-text">' + avatar + '<span>מוצגים הנתונים של <a href="' + D.PERSONA.href + '"><b>' + D.PERSONA.name + '</b></a>, דמות בדויה להמחשה · ' + n + ' מניות · מחיר ' + d.price + '$ · שער ' + d.fx.toFixed(2) + ' ₪</span></span>' +
      '<a class="rsu-data-go" href="/data/" data-track="strip_replace">להחלפה בנתונים שלכם</a>';
  } else {
    el.innerHTML = '<span class="rsu-data-text">' + dot + '<span>הנתונים שלכם · ' + d.grants.length + ' הענקות · ' + n + ' מניות · מחיר ' + d.price + '$ · שער ' + d.fx.toFixed(2) + ' ₪ · נשמר בדפדפן בלבד</span></span>' +
      '<a class="rsu-data-go" href="/data/" data-track="strip_edit">עריכה</a>';
  }
})();
