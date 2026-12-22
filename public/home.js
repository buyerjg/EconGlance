// Home page: rolling figures, clocks, the interactive chart, live filings and "new since your last visit".
(function () {
  var still = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var paused = still;
  try { if (localStorage.getItem('eg-motion') === 'off') paused = true; } catch (e) { /* storage off */ }
  var $ = function (s, r) { return (r || document).querySelector(s); }, $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var P = window.EGPulse;
  document.documentElement.classList.toggle('no-motion', paused);

  // ---- pause button (chart rotation and release rotation) ----
  var btn = $('.motion');
  function label() { if (btn) btn.textContent = paused ? 'Play motion' : 'Pause motion'; }
  if (btn && !still) {
    btn.hidden = false; label();
    btn.addEventListener('click', function () {
      paused = !paused; label();
      document.documentElement.classList.toggle('no-motion', paused);
      if (tv) tv.toggleAttribute('disable-scroll', paused);
      try { localStorage.setItem('eg-motion', paused ? 'off' : 'on'); } catch (e) { /* storage off */ }
    });
  }

  // ---- figures roll from the previous close to the latest one ----
  function money(v, dec) { return v.toLocaleString('en-US', { minimumFractionDigits: dec, maximumFractionDigits: dec }); }
  if (!paused && window.requestAnimationFrame) $$('.tk-v[data-from]').forEach(function (el, i) {
    var a = +el.dataset.from, b = +el.dataset.to, dec = +el.dataset.dec, end = el.textContent, t0 = null;
    if (!isFinite(a) || !isFinite(b) || a === b) return;
    function step(t) {
      if (t0 === null) t0 = t + i * 45;
      var k = Math.min(Math.max((t - t0) / 1100, 0), 1), q = 1 - Math.pow(1 - k, 3);
      el.textContent = k < 1 ? el.dataset.pre + money(a + (b - a) * q, dec) + el.dataset.post : end;
      if (k < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
    setTimeout(function () { el.textContent = end; }, 3500); // background tabs never leave a half-rolled figure
  });

  // ---- clocks ----
  var mk = $('[data-clock=market]'), nx = $('[data-clock=next]'), db = $('[data-clock=debt]');
  var evs = []; try { evs = nx ? JSON.parse(nx.dataset.events) : []; } catch (e) { evs = []; }
  function clock() {
    var now = Date.now();
    if (mk && P) {
      var s = P.state(now);
      if (s.at) {
        mk.classList.toggle('open', s.open);
        $('.clk-v', mk).textContent = P.left(s.at - now, true);
        $('b', mk).textContent = 'US stock market ' + (s.open ? 'is open' : s.holiday ? 'is closed for a holiday' : 'is closed');
        $('.clk-t', mk).textContent = (s.open ? 'until the close, ' : 'until it opens, ') + new Date(s.at).toLocaleString('en-US', { weekday: 'short', hour: 'numeric', minute: '2-digit', timeZone: 'America/New_York' }) + ' ET';
      }
    }
    if (nx && P) {
      while (evs.length && evs[0].t <= now) evs.shift();
      if (evs.length) {
        nx.href = evs[0].u;
        $('.clk-v', nx).textContent = P.left(evs[0].t - now, true);
        $('.clk-t', nx).textContent = evs[0].n + ', ' + new Date(evs[0].t).toLocaleString('en-US', { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: 'America/New_York' }) + ' ET';
      }
    }
  }
  clock(); setInterval(clock, 1000);
  if (db) {
    var dv = $('.clk-v', db), debt = function () { dv.textContent = '$' + Math.round(+db.dataset.base + +db.dataset.rate * (Date.now() - +db.dataset.at) / 1000).toLocaleString('en-US'); };
    debt(); setInterval(debt, still ? 1000 : 100);
  }

  // ---- live prices (TradingView ticker tape), loaded only after our own page is ready ----
  var tape = $('.tape'), tv = null;
  if (tape && window.customElements && !(navigator.connection && navigator.connection.saveData)) {
    var PAGE = { SPXUSD: '/etf/SPY', NSXUSD: '/etf/QQQ', DJI: '/etf/DIA', GOLD: '/etf/GLD', USOIL: '/oil-prices', EURUSD: '/exchange-rates/usd-to-eur', USDJPY: '/exchange-rates/usd-to-jpy', BTCUSD: '/etf/IBIT', ETHUSD: '/etf/ETHA' };
    tape.hidden = false; // keeps its height from the start, so nothing jumps later
    var addTape = function () {
      tv = document.createElement('tv-ticker-tape');
      tv.setAttribute('symbols', tape.dataset.symbols); tv.setAttribute('item-size', 'compact');
      if (paused) tv.setAttribute('disable-scroll', '');
      $('.tape-w', tape).append(tv);
      var sc = document.createElement('script'); sc.type = 'module'; sc.src = 'https://widgets.tradingview-widget.com/w/en/tv-ticker-tape.js';
      sc.onerror = function () { tape.hidden = true; }; // blocked or offline
      document.head.append(sc);
      // A price opens our own page on it; TradingView's logo and name still open TradingView.
      tape.addEventListener('tv-link-open', function (ev) {
        var sym = ev.detail && ev.detail.context && ev.detail.context.symbol, to = sym && PAGE[String(sym).split(':').pop()];
        if (to) { ev.preventDefault(); location.href = to; }
      });
    };
    var soon = function () { (window.requestIdleCallback || function (f) { setTimeout(f, 300); })(addTape, { timeout: 2500 }); };
    if (document.readyState === 'complete') soon(); else window.addEventListener('load', soon);
  }

  // ---- relative times ----
  function ago(t, dayOnly) {
    var d = new Date(t).getTime(), mins = Math.round((Date.now() - d) / 60000);
    if (dayOnly) {
      var days = Math.floor((new Date().setHours(0, 0, 0, 0) - new Date(d).setHours(0, 0, 0, 0)) / 864e5);
      return days <= 0 ? 'Today' : days === 1 ? 'Yesterday' : days < 7 ? days + ' days ago' : new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    }
    return mins < 1 ? 'just now' : mins < 60 ? mins + ' min ago' : mins < 2880 ? Math.round(mins / 60) + ' hr ago' : Math.round(mins / 1440) + ' days ago';
  }
  function times() {
    $$('time[datetime]').forEach(function (t) {
      var v = t.getAttribute('datetime');
      if (!isFinite(new Date(v).getTime())) return;
      t.textContent = ago(v, t.hasAttribute('data-day'));
      t.title = new Date(v).toLocaleString('en-US');
    });
  }
  times(); setInterval(times, 30000);

  // ---- new since your last visit (remembered in this browser only) ----
  try {
    var last = +localStorage.getItem('eg-seen') || 0, now0 = Date.now(), feed = $('.feed');
    // A reload within half an hour counts as the same visit.
    if (last && now0 - last < 18e5) last = +localStorage.getItem('eg-prev') || 0; else localStorage.setItem('eg-prev', String(last));
    localStorage.setItem('eg-seen', String(now0));
    if (feed && last) {
      var fresh = $$('li', feed).filter(function (li) { return new Date($('time', li).getAttribute('datetime')).getTime() > last; });
      fresh.forEach(function (li) { li.classList.add('new'); });
      if (fresh.length) { var n = document.createElement('p'); n.className = 'lv-s'; n.textContent = fresh.length + ' new since your last visit'; $('h2', feed).after(n); }
    }
  } catch (e) { /* storage off */ }

  // ---- live company filings ----
  var redraw = null; // set by the chart, which matches the list's height
  var live = $('.live');
  if (live && window.fetch) {
    var ol = $('ol', live), msg = $('.lv-s', live), at = 0, polls = 0, timer = null, ids = {};
    $$('li', ol).forEach(function (li) { ids[li.dataset.id] = 1; });
    var row = function (f) {
      var li = document.createElement('li'); li.dataset.id = f.id;
      var t = document.createElement('time'); t.setAttribute('datetime', f.t); t.textContent = ago(f.t); t.title = new Date(f.t).toLocaleString('en-US');
      var k = document.createElement('a'); k.className = 'lv-k'; k.href = '/company/' + encodeURIComponent(f.k); k.textContent = f.k;
      var w = document.createElement('span'); w.className = 'lv-w';
      var a = document.createElement('a'); a.href = /^https:\/\/www\.sec\.gov\//.test(f.u) ? f.u : '#'; a.rel = 'nofollow noopener'; a.target = '_blank'; a.textContent = f.w;
      var n = document.createElement('span'); n.className = 'lv-n'; n.textContent = f.n;
      w.append(a, n); li.append(t, k, w); return li;
    };
    var say = function () { if (at) { var s = Math.round((Date.now() - at) / 1000); msg.textContent = s < 5 ? 'Checked just now' : s < 60 ? 'Checked ' + Math.floor(s / 5) * 5 + ' seconds ago' : 'Checked ' + Math.round(s / 60) + ' min ago'; } };
    var check = function () {
      fetch('/api/live', { headers: { 'X-TT-Client': 'web' } }).then(function (r) { return r.ok ? r.json() : null; }).then(function (d) {
        if (!d || !d.filings || !d.filings.length) return;
        at = Date.now(); live.classList.add('ok');
        var first = !ol.children.length;
        d.filings.slice(0, 9).reverse().forEach(function (f) {
          if (ids[f.id]) return; ids[f.id] = 1;
          var li = row(f); if (!first) li.className = 'in';
          ol.prepend(li);
        });
        while (ol.children.length > 9) ol.lastChild.remove();
        if (first && redraw) redraw(false);
        say();
      }).catch(function () { /* keep what is on screen */ });
    };
    // The SEC takes filings on weekdays, 6 a.m. to 10 p.m. ET: ask every minute then, rarely otherwise. Stop after two hours.
    var next = function () {
      clearTimeout(timer);
      if (document.hidden || polls > 120) return;
      var p = new Date().toLocaleString('en-US', { timeZone: 'America/New_York', weekday: 'short', hour: '2-digit', hourCycle: 'h23' }), h = parseInt(p.replace(/\D/g, ''), 10);
      var busy = !/Sat|Sun/.test(p) && h >= 6 && h < 22;
      timer = setTimeout(function () { polls++; check(); next(); }, busy ? 60000 : 600000);
    };
    check(); next(); setInterval(say, 5000);
    document.addEventListener('visibilitychange', function () { if (!document.hidden) { if (Date.now() - at > 60000) check(); polls = 0; next(); times(); } });
  }

  // ---- chart: hover to read any day, change the range, or let it move through the series ----
  (function () {
    var box = $('.hchart'), src = $('#hc-data');
    if (!box || !src) return;
    var D; try { D = JSON.parse(src.textContent); } catch (e) { return; }
    var FM = { DGS10: ['', '%', 2, 1], MORTGAGE30US: ['', '%', 2, 1], VIXCLS: ['', '', 2, 0], DCOILWTICO: ['$', '', 2, 0], DTWEXBGS: ['', '', 2, 0] };
    var NS = 'http://www.w3.org/2000/svg', range = 365, touched = false, over = false;
    var RANGES = [[30, '1M'], [91, '3M'], [182, '6M'], [365, '1Y']];
    var bar = document.createElement('div'); bar.className = 'hc-r'; bar.setAttribute('role', 'group'); bar.setAttribute('aria-label', 'Time range');
    RANGES.forEach(function (r) {
      var b = document.createElement('button'); b.type = 'button'; b.textContent = r[1]; b.setAttribute('aria-pressed', r[0] === range);
      b.addEventListener('click', function () { range = r[0]; touched = true; $$('button', bar).forEach(function (x) { x.setAttribute('aria-pressed', x === b); }); draw(true); });
      bar.append(b);
    });
    $('.hc-tabs', box).after(bar);
    var inputs = $$('.hc-tabs input', box);
    function cur() { var i = inputs.filter(function (x) { return x.checked; })[0] || inputs[0]; return i.id.slice(3); }
    function show(id, v) { var f = FM[id] || ['', '', 2]; return f[0] + v.toFixed(f[2]) + f[1]; }
    function day(o, long) { return new Date(D.t0 + o * 864e5).toLocaleDateString('en-US', long ? { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' } : { month: 'short', day: 'numeric', timeZone: 'UTC' }); }
    function el(n, a, t) { var x = document.createElementNS(NS, n); for (var k in a) x.setAttribute(k, a[k]); if (t != null) x.textContent = t; return x; }
    function ticks(lo, hi) {
      var raw = (hi - lo) / 4, m = Math.pow(10, Math.floor(Math.log10(raw))), s = [1, 2, 2.5, 5, 10].map(function (x) { return x * m; }).filter(function (x) { return x >= raw; })[0], out = [];
      for (var v = Math.ceil(lo / s) * s; v <= hi + 1e-9; v += s) out.push(v); return out;
    }
    function draw(anim) {
      var id = cur(), all = D.s[id]; if (!all) return;
      var end = all[all.length - 1][0], pts = all.filter(function (p) { return p[0] >= end - range; }); if (pts.length < 2) pts = all.slice(-2);
      var pane = $('.hc-pane[data-id="' + id + '"]', box), svg = $('svg', pane), W = Math.max(280, Math.round(pane.clientWidth)), H = innerWidth > 900 && live ? Math.min(Math.max($('ol', live).offsetHeight - 70, 270), 460) : 270, L = 4, R = 52, T = 10, B = 24;
      var ys = pts.map(function (p) { return p[1]; }), lo = Math.min.apply(0, ys), hi = Math.max.apply(0, ys), pad = (hi - lo || 1) * 0.08; lo -= pad; hi += pad;
      var x0 = pts[0][0], x1 = end, X = function (o) { return L + (o - x0) / (x1 - x0) * (W - L - R); }, Y = function (v) { return T + (1 - (v - lo) / (hi - lo)) * (H - T - B); };
      var up = pts[pts.length - 1][1] >= pts[0][1];
      svg.replaceChildren(); svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H); svg.style.height = H + 'px'; svg.classList.add('js');
      var tk = ticks(lo, hi), step = tk.length > 1 ? tk[1] - tk[0] : 1, dec = step >= 1 && Number.isInteger(+step.toFixed(6)) ? 0 : Number.isInteger(+(step * 10).toFixed(6)) ? 1 : 2, f = FM[id] || ['', ''];
      tk.forEach(function (v) { svg.append(el('line', { class: 'hc-g', x1: L, x2: W - R, y1: Y(v), y2: Y(v) }), el('text', { class: 'hc-t', x: W - R + 8, y: Y(v) + 4 }, f[0] + v.toFixed(dec) + f[1])); });
      var n = W < 460 ? 3 : 5;
      for (var i = 0; i < n; i++) { var o = Math.round(x0 + (x1 - x0) * i / (n - 1)); svg.append(el('text', { class: 'hc-t', x: X(o), y: H - 6, 'text-anchor': i === 0 ? 'start' : i === n - 1 ? 'end' : 'middle' }, day(o))); }
      var line = pts.map(function (p, i) { return (i ? 'L' : 'M') + X(p[0]).toFixed(1) + ',' + Y(p[1]).toFixed(1); }).join('');
      var g = el('g', { class: 'hc-plot' + (anim && !paused ? ' draw' : '') });
      g.append(el('path', { class: 'hc-area', d: line + 'L' + X(x1) + ',' + (H - B) + 'L' + X(x0) + ',' + (H - B) + 'Z' }), el('path', { class: 'hc-line', pathLength: 1, d: line }), el('circle', { class: 'hc-halo', cx: X(x1), cy: Y(pts[pts.length - 1][1]), r: 4 }), el('circle', { class: 'hc-dot', cx: X(x1), cy: Y(pts[pts.length - 1][1]), r: 4 }));
      svg.append(g);
      var cx = el('line', { class: 'hc-x', y1: T, y2: H - B, visibility: 'hidden' }), cd = el('circle', { class: 'hc-dot', r: 4.5, visibility: 'hidden' }); svg.append(cx, cd);
      var strong = $('strong', pane), chg = $('figcaption span', pane), as = $('figcaption .muted', pane), name = RANGES.filter(function (r) { return r[0] === range; })[0][1].replace('1Y', '12 months').replace(/^(\d)M$/, '$1 month') + (/^[36]M$/.test(RANGES.filter(function (r) { return r[0] === range; })[0][1]) ? 's' : '');
      function read(p, live) {
        var c = p[1] - pts[0][1], bp = f[3] || (FM[id] || [])[3];
        strong.textContent = show(id, p[1]);
        chg.className = c > 0 ? 'up' : c < 0 ? 'down' : 'flat';
        chg.textContent = (c > 0 ? '▲ +' : c < 0 ? '▼ −' : '') + (bp ? Math.abs(Math.round(c * 100)) + ' bp' : Math.abs(c / pts[0][1] * 100).toFixed(1) + '%') + (live ? ' in ' + name : ' since ' + day(x0));
        as.textContent = live ? 'as of ' + day(p[0], true) : day(p[0], true);
      }
      read(pts[pts.length - 1], true);
      svg.onpointermove = function (ev) {
        var r = svg.getBoundingClientRect(), px = (ev.clientX - r.left) * W / r.width, best = pts[0], bd = 1e9;
        pts.forEach(function (p) { var q = Math.abs(X(p[0]) - px); if (q < bd) { bd = q; best = p; } });
        cx.setAttribute('x1', X(best[0])); cx.setAttribute('x2', X(best[0])); cd.setAttribute('cx', X(best[0])); cd.setAttribute('cy', Y(best[1]));
        cx.setAttribute('visibility', 'visible'); cd.setAttribute('visibility', 'visible'); read(best, false);
      };
      svg.onpointerleave = function () { cx.setAttribute('visibility', 'hidden'); cd.setAttribute('visibility', 'hidden'); read(pts[pts.length - 1], true); };
    }
    inputs.forEach(function (i) { i.addEventListener('change', function () { touched = true; draw(true); }); });
    box.addEventListener('pointerenter', function () { over = true; }); box.addEventListener('pointerleave', function () { over = false; });
    box.classList.add('js'); draw(true); redraw = draw;
    var w0 = innerWidth; window.addEventListener('resize', function () { if (innerWidth !== w0) { w0 = innerWidth; draw(false); } });
    var seen = true; if (window.IntersectionObserver) { seen = false; new IntersectionObserver(function (en) { seen = en[0].isIntersecting; }).observe(box); }
    setInterval(function () {
      if (paused || touched || over || !seen || document.hidden || box.contains(document.activeElement)) return;
      var k = inputs.findIndex(function (x) { return x.checked; }); inputs[(k + 1) % inputs.length].checked = true; draw(true);
    }, 7000);
  })();

  // ---- newest official releases, one at a time ----
  var spot = $('.spot');
  if (!spot) return;
  var items = $$('li', spot);
  if (items.length < 2) return;
  spot.classList.add('rot');
  var i = 0, hold = false;
  function show(n) { i = (n + items.length) % items.length; items.forEach(function (li, k) { li.hidden = k !== i; }); }
  show(0);
  setInterval(function () { if (!paused && !hold && !document.hidden) show(i + 1); }, 5000);
  ['mouseenter', 'focusin'].forEach(function (n) { spot.addEventListener(n, function () { hold = true; }); });
  ['mouseleave', 'focusout'].forEach(function (n) { spot.addEventListener(n, function () { hold = false; }); });
  $$('[data-spot]', spot).forEach(function (b) { b.addEventListener('click', function () { show(i + +b.getAttribute('data-spot')); }); });
})();
