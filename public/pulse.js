// US stock market hours, shared by the header status and the home page clocks.
// Holidays and 1 p.m. closes: nyse.com/trade/hours-calendars (2026-2028).
(function () {
  var HOL = '2026-12-25 2027-01-01 2027-01-18 2027-02-15 2027-03-26 2027-05-31 2027-06-18 2027-07-05 2027-09-06 2027-11-25 2027-12-24 2028-01-17 2028-02-21 2028-04-14 2028-05-29 2028-06-19 2028-07-04 2028-09-04 2028-11-23 2028-12-25'.split(' ');
  var EARLY = '2026-12-24 2027-11-26 2028-07-03 2028-11-24'.split(' ');
  var fmt = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' });
  function wall(ms) { // New York wall-clock time, expressed as if it were UTC
    var p = {}; fmt.formatToParts(new Date(ms)).forEach(function (x) { p[x.type] = +x.value; });
    return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  }
  function real(w) { // back to a true timestamp
    var g = w + 5 * 36e5; return g - (wall(g) - w);
  }
  function hours(day) { // [open, close] in wall time, or null
    var iso = new Date(day).toISOString().slice(0, 10), wd = new Date(day).getUTCDay();
    if (wd === 0 || wd === 6 || HOL.indexOf(iso) >= 0) return null;
    return [day + 9.5 * 36e5, day + (EARLY.indexOf(iso) >= 0 ? 13 : 16) * 36e5];
  }
  function state(now) {
    var w = wall(now), day = Math.floor(w / 864e5) * 864e5, h = hours(day);
    if (h && w >= h[0] && w < h[1]) return { open: true, at: real(h[1]) };
    var today = h && w < h[0];
    for (var d = today ? day : day + 864e5, i = 0; i < 12; i++, d += 864e5) { var n = hours(d); if (n) return { open: false, at: real(n[0]), holiday: HOL.indexOf(new Date(day).toISOString().slice(0, 10)) >= 0 }; }
    return { open: false, at: null };
  }
  function left(ms, long) {
    var s = Math.max(0, Math.floor(ms / 1000)), d = Math.floor(s / 86400), h = Math.floor(s % 86400 / 3600), m = Math.floor(s % 3600 / 60), p = function (x) { return (x < 10 ? '0' : '') + x; };
    if (long) return (d ? d + 'd ' : '') + p(h) + ':' + p(m) + ':' + p(s % 60);
    return d ? d + 'd ' + h + 'h' : h ? h + 'h ' + m + 'm' : m + 'm';
  }
  window.EGPulse = { state: state, left: left };

  var el = document.getElementById('mkt-state');
  if (!el) return;
  function tick() {
    var now = Date.now(), s = state(now);
    if (!s.at) return;
    el.className = 'mkt' + (s.open ? ' open' : '');
    el.lastChild.textContent = s.open ? 'Market open, closes in ' + left(s.at - now) : 'Market opens in ' + left(s.at - now);
    el.hidden = false;
  }
  tick();
  setInterval(tick, 20000);
})();

// Main menu: one panel open at a time, closes on outside click or Escape; a Menu button on phones.
(function () {
  var nav = document.getElementById('site-nav'), btn = document.getElementById('menu-btn');
  if (!nav) return;
  var items = [].slice.call(nav.querySelectorAll('details.menu')), wide = window.matchMedia('(min-width: 861px)');
  var close = function (but) { items.forEach(function (d) { if (d !== but) d.open = false; }); };
  items.forEach(function (d) { d.addEventListener('toggle', function () { if (d.open && wide.matches) close(d); }); });
  document.addEventListener('click', function (ev) { if (wide.matches && !nav.contains(ev.target)) close(); });
  document.addEventListener('keydown', function (ev) {
    if (ev.key !== 'Escape') return;
    var o = items.filter(function (d) { return d.open; })[0];
    if (o) { close(); o.querySelector('summary').focus(); }
  });
  if (btn) {
    btn.hidden = false;
    btn.addEventListener('click', function () { var on = nav.classList.toggle('open'); btn.setAttribute('aria-expanded', on); btn.textContent = on ? 'Close' : 'Menu'; });
  }
})();
