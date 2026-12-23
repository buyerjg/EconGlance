// Economic calendar: countdown, filters, time zone switch, and new results without a reload.
(function () {
  var $ = function (s, r) { return (r || document).querySelector(s); }, all = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var KEY = 'ec-view', view = { imp: '1', tz: 'ny', topic: '' };
  try { Object.assign(view, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { /* first visit or storage off */ }

  function times() {
    var tz = view.tz === 'me' ? undefined : 'America/New_York';
    all('time[datetime]').forEach(function (t) {
      var d = new Date(t.dateTime);
      if (!t.dataset.ny) t.dataset.ny = t.textContent;
      if (view.tz !== 'me') { t.textContent = t.dataset.ny; return; }
      var clock = d.toLocaleTimeString('en-US', { timeZone: tz, hour: 'numeric', minute: '2-digit' }).replace(':00', '').replace(/\s?AM/, ' a.m.').replace(/\s?PM/, ' p.m.');
      var day = function (z) { return d.toLocaleDateString('en-US', { timeZone: z, month: 'short', day: 'numeric' }); };
      if (t.hasAttribute('data-long')) t.textContent = d.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' }) + ', ' + clock + ' your time';
      else t.textContent = clock + (day(undefined) !== day('America/New_York') ? ' (' + day(undefined) + ')' : '');
    });
  }
  function filter() {
    var shown = 0;
    all('#ec .ec-ev, #past ~ .ec-day .ec-ev').forEach(function (r) {
      var on = +r.dataset.i === 0 ? view.imp === '1' && !view.topic : +r.dataset.i >= +view.imp && (!view.topic || r.dataset.c === view.topic);
      r.hidden = !on; if (on) shown++;
    });
    all('.ec-day').forEach(function (d) { d.hidden = !all('.ec-ev', d).some(function (r) { return !r.hidden; }); });
    var none = $('[data-none]'); if (none) none.hidden = shown > 0;
  }
  function apply() { times(); filter(); }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(view)); } catch (e) { /* storage off */ } }

  var box = $('[data-filters]');
  if (box) {
    box.hidden = false;
    all('input[type=radio]', box).forEach(function (i) { i.checked = view[i.name] === i.value; });
    $('select', box).value = view.topic;
    box.addEventListener('change', function (e) { view[e.target.name] = e.target.value; save(); apply(); });
  }
  document.addEventListener('click', function (e) {
    if (!e.target.closest('[data-reset]')) return;
    view.imp = '1'; view.topic = ''; save();
    all('input[name=imp]', box).forEach(function (i) { i.checked = i.value === '1'; }); $('select', box).value = ''; apply();
  });

  // Countdown to the next big release.
  function tick() {
    var n = $('[data-next]'), cd = n && $('[data-cd]', n);
    if (!cd) return;
    var left = +n.dataset.next - Date.now(), s = Math.floor(left / 1000), p = function (x) { return (x < 10 ? '0' : '') + x; };
    cd.hidden = false;
    var d = Math.floor(s / 86400);
    cd.textContent = left <= 0 ? 'Out now. Results appear here within minutes.' : (d ? d + (d === 1 ? ' day ' : ' days ') : '') + p(Math.floor(s % 86400 / 3600)) + ':' + p(Math.floor(s % 3600 / 60)) + ':' + p(s % 60);
  }

  // While a result is due, ask for a fresh page every minute and swap in what changed.
  var busy = false;
  function due() {
    if ($('#ec [data-wait]')) return true;
    var n = $('[data-next]');
    return n && Date.now() > +n.dataset.next + 3e4;
  }
  function refresh() {
    if (busy || document.hidden || !due()) return;
    busy = true;
    fetch(location.pathname + '?r=' + Math.floor(Date.now() / 6e4)).then(function (r) { return r.ok ? r.text() : ''; }).then(function (t) {
      busy = false;
      if (!t) return;
      var doc = new DOMParser().parseFromString(t, 'text/html'), was = {};
      all('#ec .ec-ev').forEach(function (r) { was[r.dataset.id] = r.textContent; });
      ['#ec', '.ec-next'].forEach(function (s) { var a = $(s), b = $(s, doc); if (a && b) a.replaceWith(document.adoptNode(b)); });
      all('#ec .ec-ev').forEach(function (r) { if (was[r.dataset.id] && was[r.dataset.id] !== r.textContent) r.classList.add('ec-new'); });
      apply(); tick();
    }).catch(function () { busy = false; });
  }
  apply(); tick();
  setInterval(tick, 1000); setInterval(refresh, 6e4);
})();
