// Forecast challenge: move the dot, save a forecast, and compare saved forecasts with results.
// Forecasts live in this browser (localStorage) under a random ID; the server stores ID, question and number.
(function () {
  const KEY = 'eg-forecast';
  let mem = null;
  function load() {
    if (mem) return mem;
    try { mem = JSON.parse(localStorage.getItem(KEY)); } catch (e) { /* storage blocked */ }
    if (!mem || !mem.id || !mem.calls) mem = { id: uuid(), calls: {} };
    return mem;
  }
  function store() { try { localStorage.setItem(KEY, JSON.stringify(mem)); } catch (e) { /* kept for this visit only */ } }
  function uuid() {
    if (crypto.randomUUID) return crypto.randomUUID();
    const b = crypto.getRandomValues(new Uint8Array(16));
    b[6] = (b[6] & 15) | 64; b[8] = (b[8] & 63) | 128;
    return [...b].map((x, i) => ([4, 6, 8, 10].includes(i) ? '-' : '') + x.toString(16).padStart(2, '0')).join('');
  }
  const near = (v) => Math.round(v * 10) / 10 + 0;
  function fmt(f, v) {
    const a = Math.abs(v), neg = v < 0 ? '−' : '';
    if (f === 'fed') return +v === 0 ? 'Hold' : (v > 0 ? 'Hike ' : 'Cut ') + a + ' bp';
    if (f === 'jobs') return (v > 0 ? '+' : neg) + Math.round(a).toLocaleString('en-US') + 'K';
    return neg + a.toFixed(1) + '%';
  }
  const miss = (f, d) => (f === 'jobs' ? Math.round(d) + 'K' : f === 'fed' ? d + ' bp' : d.toFixed(1) + ' pt');
  const read = (el) => { try { return JSON.parse(el.dataset.s); } catch (e) { return { n: 0, b: {} }; } };

  // Everyone's forecasts as small bars; the visitor's own bar is marked.
  function crowd(box, f, s, mine) {
    box.hidden = false;
    if (s.n < 5) {
      box.innerHTML = '<p>' + (s.n <= 1 ? 'You are the first to forecast this one.' : s.n + ' forecasts so far.') + ' The median shows up once five people have made one.</p>';
      return;
    }
    const vals = Object.entries(s.b).map(([v, c]) => [+v, c]);
    const w = f === 'fed' ? 25 : f === 'jobs' ? 25 : 0.1;
    const bin = (v) => Math.round(v / w);
    const mid = f === 'fed' ? 0 : bin(+s.m), half = f === 'fed' ? 2 : 4;
    const bars = Array(half * 2 + 1).fill(0);
    const slot = (v) => Math.max(0, Math.min(half * 2, bin(v) - mid + half));
    vals.forEach(([v, c]) => { bars[slot(v)] += c; });
    const top = Math.max(...bars);
    const name = (i) => (i === 0 && f !== 'fed' ? '≤' : i === half * 2 && f !== 'fed' ? '≥' : '') + fmt(f, near((mid - half + i) * w));
    box.innerHTML = '<p><strong>' + s.n.toLocaleString('en-US') + ' forecasts</strong>' + (f === 'fed' ? '' : ', median ' + fmt(f, near(+s.m))) + '</p><ol class="fc-bars">'
      + bars.map((c, i) => '<li' + (i === slot(mine) ? ' class="me"' : '') + ' title="' + name(i) + ': ' + c + '"><i style="height:' + Math.round((c / top) * 44 + (c ? 3 : 0)) + 'px"></i><span>' + name(i) + '</span></li>').join('') + '</ol>';
  }

  document.querySelectorAll('.fc-card').forEach((form) => {
    const f = form.dataset.fmt, step = +form.dataset.step, qid = form.dataset.q;
    const input = form.querySelector('input[type=number]');
    const msg = form.querySelector('.fc-msg'), box = form.querySelector('.fc-crowd'), btn = form.querySelector('button[type=submit]');
    const svg = form.querySelector('.fc-chart');
    const get = () => (input ? (input.value === '' ? NaN : +input.value) : +(form.querySelector('input[name=v]:checked') || {}).value);

    function draw() {
      if (!svg) return;
      const v = get(), d = svg.dataset, hand = svg.querySelector('.fc-hand');
      if (!isFinite(v)) return;
      const p = Math.max(0, Math.min(1, (v - d.lo) / (d.hi - d.lo)));
      const y = +d.t + (1 - p) * d.h, x = +/translate\(([\d.]+)/.exec(hand.getAttribute('transform'))[1];
      hand.setAttribute('transform', 'translate(' + x + ' ' + y.toFixed(1) + ')');
      svg.querySelector('.fc-ext').setAttribute('d', 'M' + d.xl + ',' + d.yl + 'L' + x + ',' + y.toFixed(1));
    }
    const put = (v) => { const x = Math.max(+input.min, Math.min(+input.max, v)); input.value = f === 'pct' ? x.toFixed(1) : x; };
    if (input) {
      input.addEventListener('input', draw);
      form.querySelectorAll('.fc-num button').forEach((b) => b.addEventListener('click', () => { put(near((isFinite(get()) ? get() : 0) + b.dataset.d * step)); draw(); }));
    }
    if (svg && input) {
      const hand = svg.querySelector('.fc-hand');
      const move = (ev) => {
        const r = svg.getBoundingClientRect(), d = svg.dataset;
        const y = ((ev.clientY - r.top) / r.height) * svg.viewBox.baseVal.height;
        const v = +d.lo + (1 - (y - d.t) / d.h) * (d.hi - d.lo);
        put(near(Math.round(Math.max(+d.lo, Math.min(+d.hi, v)) / step) * step));
        draw();
      };
      hand.addEventListener('pointerdown', (ev) => { ev.preventDefault(); hand.setPointerCapture(ev.pointerId); hand.addEventListener('pointermove', move); });
      const stop = () => hand.removeEventListener('pointermove', move);
      hand.addEventListener('pointerup', stop); hand.addEventListener('pointercancel', stop);
    }

    function closed() {
      form.classList.add('closed');
      form.querySelectorAll('input, .fc-row button').forEach((x) => { x.disabled = true; });
      const c = load().calls[qid];
      msg.textContent = c ? 'Closed. Your forecast is ' + fmt(f, c.v) + '.' : 'Forecasts for this release are closed.';
    }
    const c = load().calls[qid];
    if (c) {
      if (input) put(c.v); else { const r = form.querySelector('input[value="' + c.v + '"]'); if (r) r.checked = true; }
      msg.textContent = 'Your forecast: ' + fmt(f, c.v) + '. You can change it until it closes.';
      btn.textContent = 'Update';
      const s = read(form);
      crowd(box, f, c.s && c.s.n > s.n ? c.s : s, c.v);
    }
    draw();
    if (Date.now() >= +form.dataset.closes) closed();

    form.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      if (Date.now() >= +form.dataset.closes) { closed(); return; }
      const v = near(get());
      if (!isFinite(v) || (input && (v < +input.min || v > +input.max))) { msg.textContent = 'Enter a number from ' + fmt(f, +input.min) + ' to ' + fmt(f, +input.max) + '.'; input.focus(); return; }
      btn.disabled = true;
      msg.textContent = 'Saving…';
      try {
        const token = window.ttTurnstile ? await window.ttTurnstile(form) : '';
        const res = await fetch('/api/forecast', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-TT-Client': 'web' }, body: JSON.stringify({ q: qid, v, id: load().id, cf_token: token }) });
        const r = await res.json();
        if (r.ok) {
          mem.calls[qid] = { v, s: r.s };
          store();
          msg.textContent = 'Saved: ' + fmt(f, v) + '. Come back after the release to see how you did.';
          btn.textContent = 'Update';
          crowd(box, f, r.s, v);
        } else msg.textContent = r.message || 'We couldn’t save that. Try again.';
      } catch (e) {
        msg.textContent = 'We couldn’t reach the server. Check your connection and try again.';
      }
      btn.disabled = false;
    });
  });

  // Results: fill in "Yours" and the visitor's record.
  let done = 0, beat = 0, tied = 0;
  document.querySelectorAll('.fc-results tr[data-q]').forEach((tr) => {
    const c = load().calls[tr.dataset.q];
    if (!c) return;
    const f = tr.dataset.fmt, cell = tr.querySelector('.fc-you');
    if (tr.dataset.a === undefined) { cell.textContent = fmt(f, c.v); return; }
    const a = +tr.dataset.a, off = near(Math.abs(c.v - a));
    let note = off === 0 ? 'exactly right' : 'off by ' + miss(f, off);
    done++;
    if (tr.dataset.p !== undefined || f === 'fed') {
      const base = near(Math.abs((f === 'fed' ? 0 : +tr.dataset.p) - a));
      if (off < base) { beat++; note += ', beat no change'; } else if (off === base) tied++;
    }
    const s = read(tr);
    if (s.n >= 5) {
      const worse = Object.entries(s.b).reduce((n, [v, k]) => n + (near(Math.abs(v - a)) > off ? k : 0), 0);
      note += ', closer than ' + worse + ' of ' + (s.n - 1) + ' others';
    }
    cell.innerHTML = '<strong>' + fmt(f, c.v) + '</strong><br><span class="small muted">' + note + '</span>';
  });
  const board = document.querySelector('.fc-record'), made = Object.keys(load().calls).length;
  if (board && done) {
    const stat = (k, v, t) => '<div class="stat"><div class="stat-label">' + k + '</div><div class="stat-value">' + v + '</div><div class="stat-sub">' + t + '</div></div>';
    board.innerHTML = stat('Your forecasts', made, done + ' with results') + stat('Beat “no change”', beat + ' of ' + done, tied ? tied + ' tied' : '');
    board.hidden = false;
  }
})();
