// Compare up to six indicators on one SVG chart, in several views, with recession shading.
(function () {
  const box = document.getElementById('compare');
  if (!box) return;
  const selects = Array.from(box.querySelectorAll('select[data-slot]'));
  const modeSel = document.getElementById('cmp-mode');
  const recBox = document.getElementById('cmp-rec');
  const copyBtn = document.getElementById('cmp-copy');
  const legend = document.getElementById('cmp-legend');
  const area = box.querySelector('.chart');
  const hint = box.querySelector('.login-hint');
  const buttons = Array.from(box.querySelectorAll('[data-range]'));
  const COLORS = ['var(--accent)', 'var(--c2)', 'var(--c3)', '#c0398f', '#2f8fd8', '#7a9a2a'];
  // NBER business-cycle peaks and troughs (monthly).
  const RECESSIONS = [['1969-12', '1970-11'], ['1973-11', '1975-03'], ['1980-01', '1980-07'], ['1981-07', '1982-11'], ['1990-07', '1991-03'], ['2001-03', '2001-11'], ['2007-12', '2009-06'], ['2020-02', '2020-04']]
    .map(([a, b]) => [Date.parse(a + '-01T00:00:00Z'), Date.parse(b + '-28T00:00:00Z')]);
  const YEAR = 365.25 * 864e5;
  const qs0 = new URLSearchParams(location.search);
  let range = ['1y', '5y', '10y', 'max'].includes(qs0.get('r')) ? qs0.get('r') : '1y';
  if (qs0.get('rec') === '0') recBox.checked = false;
  let loaded = [];

  const isRateUnit = (u) => /^%/.test(u || '') || u === 'index' || u === 'pts' || u === 'ratio';
  const isYoyUnit = (u) => /y\/y/.test(u || '');
  const fmtVal = (v, unit) => {
    if (unit === 'claims' || /^thousands/.test(unit || '')) return Math.round(v).toLocaleString('en-US');
    return v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + (/^%/.test(unit || '') ? '%' : '');
  };

  async function fetchSeries(id, r) {
    const headers = { 'X-TT-Client': 'web' };
    if (r !== '1y' && r !== '2y') {
      const token = window.ttToken ? await window.ttToken() : null;
      if (!token) return { loginRequired: true };
      headers.Authorization = 'Bearer ' + token;
    }
    const res = await fetch(`/api/series/${encodeURIComponent(id)}?range=${r}`, { headers, credentials: 'same-origin' });
    if (res.status === 401) return { loginRequired: true };
    if (!res.ok) throw new Error('HTTP ' + res.status);
    return res.json();
  }

  function syncUrl() {
    const ids = selects.map((s) => s.value).filter(Boolean);
    const qs = new URLSearchParams();
    qs.set('s', ids.join(','));
    if (modeSel.value !== 'actual') qs.set('m', modeSel.value);
    if (range !== '1y') qs.set('r', range);
    if (!recBox.checked) qs.set('rec', '0');
    history.replaceState(null, '', '?' + qs.toString());
  }

  async function load() {
    const ids = selects.map((s) => s.value).filter(Boolean);
    syncUrl();
    buttons.forEach((b) => b.classList.toggle('active', b.dataset.range === range));
    if (!ids.length) { area.innerHTML = '<p class="note">Pick at least one indicator.</p>'; legend.innerHTML = ''; return; }
    area.innerHTML = '<p class="note">Loading chart…</p>';
    // The year-over-year view needs one extra year of history before the visible range.
    const fetchRange = modeSel.value === 'yoy' && range === '1y' ? '2y' : range;
    try {
      const results = await Promise.all(ids.map((id) => fetchSeries(id, fetchRange)));
      if (results.some((r) => r.loginRequired)) { hint.hidden = false; range = '1y'; return load(); }
      hint.hidden = true;
      loaded = results.map((r, i) => ({
        id: ids[i], name: r.series.name, unit: r.series.unit, color: COLORS[i],
        points: (r.points || []).map(([d, v]) => [Date.parse(d + 'T00:00:00Z'), +v]),
      }));
      loaded.fetchedFor = modeSel.value;
      draw();
    } catch (e) {
      area.innerHTML = '<p class="note">The chart could not be loaded. Please try again later.</p>';
    }
  }

  // Value at or just before t (within a tolerance), by binary search.
  const before = (pts, t, tol) => { let lo = 0, hi = pts.length - 1, a = -1; while (lo <= hi) { const m = (lo + hi) >> 1; if (pts[m][0] <= t) { a = m; lo = m + 1; } else hi = m - 1; } return a >= 0 && t - pts[a][0] <= tol ? pts[a] : null; };

  function transformed() {
    const mode = modeSel.value;
    const cutoff = range === '1y' ? Date.now() - YEAR - 7 * 864e5 : -Infinity;
    const trim = (pts) => pts.filter((p) => p[0] >= cutoff);
    if (mode === 'ratio') {
      if (loaded.length < 2) return [];
      const [a, b] = loaded;
      const pts = trim(a.points.map(([t, v]) => { const q = before(b.points, t, 120 * 864e5); return q && q[1] ? [t, (v / q[1]) * 100] : null; }).filter(Boolean));
      return [{ ...a, name: `${a.name} ÷ ${b.name}`, pts, label: '× 100', unit: 'ratio' }];
    }
    return loaded.map((s) => {
      let pts = s.points, label = s.unit;
      if (mode === 'yoy') {
        if (isYoyUnit(s.unit)) { label = s.unit; } else {
          const rate = isRateUnit(s.unit);
          pts = pts.map(([t, v]) => { const q = before(s.points, t - YEAR, 45 * 864e5); return q ? [t, rate ? v - q[1] : (q[1] ? (v / q[1] - 1) * 100 : null)] : null; }).filter((p) => p && p[1] != null);
          label = rate ? 'change vs a year earlier, pts' : 'change vs a year earlier, %';
        }
      }
      pts = trim(pts);
      if ((mode === 'change' || mode === 'index') && pts.length) {
        const base = pts[0][1], rate = isRateUnit(s.unit) && mode === 'change';
        if (mode === 'index') { pts = base ? pts.map(([t, v]) => [t, (v / base) * 100]) : []; label = 'index, start = 100'; } else { pts = pts.map(([t, v]) => [t, rate ? v - base : (base ? (v / base - 1) * 100 : 0)]); label = rate ? 'change, pts' : 'change, %'; }
      }
      return { ...s, pts, label };
    });
  }

  function draw() {
    if (modeSel.value === 'yoy' && loaded.fetchedFor !== 'yoy' && range === '1y') return load();
    const mode = modeSel.value;
    const series = transformed().filter((s) => s.pts.length);
    legend.replaceChildren(...series.map((s) => { const span = document.createElement('span'); const i = document.createElement('i'); i.style.background = s.color; span.append(i, `${s.name} (${s.label})`); return span; }));
    area.innerHTML = '';
    if (mode === 'ratio' && loaded.length < 2) { area.innerHTML = '<p class="note">Pick two indicators for a ratio.</p>'; return; }
    if (!series.length) { area.innerHTML = '<p class="note">No data in this range.</p>'; return; }
    const shared = mode !== 'actual';
    const W = Math.max(300, area.clientWidth || 600), H = 340;
    const m = { t: 12, r: series.length > 1 && !shared ? 58 : 14, b: 28, l: 58 };
    const allT = series.flatMap((s) => s.pts.map((p) => p[0]));
    const x0 = Math.min(...allT), x1 = Math.max(...allT);
    const X = (t) => m.l + ((t - x0) / (x1 - x0 || 1)) * (W - m.l - m.r);
    const scales = series.map((s) => {
      const vals = shared ? series.flatMap((q) => q.pts.map((p) => p[1])) : s.pts.map((p) => p[1]);
      let lo = Math.min(...vals), hi = Math.max(...vals);
      if (lo === hi) { lo -= 1; hi += 1; }
      const pad = (hi - lo) * 0.08; lo -= pad; hi += pad;
      return { lo, hi, Y: (v) => m.t + (1 - (v - lo) / (hi - lo)) * (H - m.t - m.b) };
    });
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.setAttribute('width', '100%'); svg.setAttribute('height', H);
    svg.setAttribute('role', 'img'); svg.setAttribute('aria-label', 'Comparison chart: ' + series.map((s) => s.name).join(', '));
    const el = (tag, attrs, text) => { const n = document.createElementNS(ns, tag); Object.entries(attrs).forEach(([k, v]) => n.setAttribute(k, v)); if (text !== undefined) n.textContent = text; svg.append(n); return n; };
    if (recBox.checked) RECESSIONS.forEach(([a, b]) => { if (b < x0 || a > x1) return; const xa = X(Math.max(a, x0)), xb = X(Math.min(b, x1)); el('rect', { x: xa, y: m.t, width: Math.max(1, xb - xa), height: H - m.t - m.b, class: 'recession' }); });
    for (let i = 0; i <= 4; i++) {
      const y = m.t + ((H - m.t - m.b) * i) / 4;
      el('line', { x1: m.l, x2: W - m.r, y1: y, y2: y, class: 'grid' });
      const s0 = scales[0], v0 = s0.hi - ((s0.hi - s0.lo) * i) / 4;
      el('text', { x: m.l - 6, y: y + 4, 'text-anchor': 'end', class: 'axis', style: shared ? '' : 'fill:' + series[0].color }, shared ? v0.toLocaleString('en-US', { maximumFractionDigits: Math.abs(v0) >= 100 ? 0 : 2 }) : fmtVal(v0, series[0].unit));
      if (!shared && series[1]) { const s1 = scales[1], v1 = s1.hi - ((s1.hi - s1.lo) * i) / 4; el('text', { x: W - m.r + 6, y: y + 4, 'text-anchor': 'start', class: 'axis', style: 'fill:' + series[1].color }, fmtVal(v1, series[1].unit)); }
    }
    const years = (x1 - x0) / YEAR;
    for (let i = 0; i <= 5; i++) {
      const t = x0 + ((x1 - x0) * i) / 5, d = new Date(t);
      el('text', { x: X(t), y: H - 8, 'text-anchor': i === 0 ? 'start' : i === 5 ? 'end' : 'middle', class: 'axis' }, years > 2 ? String(d.getUTCFullYear()) : d.toLocaleDateString('en-US', { month: 'short', year: '2-digit', timeZone: 'UTC' }));
    }
    series.forEach((s, i) => { el('path', { d: s.pts.map((p, j) => `${j ? 'L' : 'M'}${X(p[0]).toFixed(1)},${scales[i].Y(p[1]).toFixed(1)}`).join(''), class: 'line', style: `stroke:${s.color}` }); });
    const guide = el('line', { y1: m.t, y2: H - m.b, class: 'grid', style: 'display:none' });
    const tip = document.createElement('div'); tip.className = 'tip'; tip.hidden = true;
    area.style.position = 'relative';
    area.append(svg, tip);
    const nearest = (pts, t) => { let lo = 0, hi = pts.length - 1; while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (pts[mid][0] < t) lo = mid; else hi = mid; } return Math.abs(pts[lo][0] - t) < Math.abs(pts[hi][0] - t) ? pts[lo] : pts[hi]; };
    const show = (s, v) => (mode === 'actual' || mode === 'shared' ? fmtVal(v, s.unit) : (/change/.test(s.label) && v > 0 ? '+' : '') + v.toFixed(2) + (/%/.test(s.label) && !/^%/.test(s.unit) ? '%' : /pts/.test(s.label) ? ' pts' : ''));
    svg.addEventListener('pointermove', (ev) => {
      const r = svg.getBoundingClientRect();
      const px = ((ev.clientX - r.left) / r.width) * W;
      const t = x0 + ((px - m.l) / (W - m.l - m.r)) * (x1 - x0);
      const gx = Math.min(Math.max(px, m.l), W - m.r);
      guide.setAttribute('x1', gx); guide.setAttribute('x2', gx); guide.style.display = '';
      tip.textContent = new Date(t).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' }) + ' — ' + series.map((s) => `${s.name}: ${show(s, nearest(s.pts, t)[1])}`).join(' · ');
      tip.hidden = false; tip.style.whiteSpace = 'normal'; tip.style.maxWidth = '340px';
      tip.style.left = Math.min(Math.max((gx / W) * r.width + 8, 0), r.width - 350) + 'px'; tip.style.top = '8px';
    });
    svg.addEventListener('pointerleave', () => { guide.style.display = 'none'; tip.hidden = true; });
  }

  selects.forEach((s) => s.addEventListener('change', load));
  modeSel.addEventListener('change', () => { syncUrl(); if (loaded.length) draw(); });
  recBox.addEventListener('change', () => { syncUrl(); if (loaded.length) draw(); });
  buttons.forEach((b) => b.addEventListener('click', () => { range = b.dataset.range; load(); }));
  copyBtn.addEventListener('click', async () => { syncUrl(); try { await navigator.clipboard.writeText(location.href); copyBtn.textContent = 'Link copied'; } catch (e) { copyBtn.textContent = 'Copy the address bar'; } setTimeout(() => { copyBtn.textContent = 'Copy link'; }, 2000); });
  window.addEventListener('resize', () => loaded.length && draw());
  load();
})();
