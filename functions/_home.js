// Building blocks for the home page: market strip, switchable chart, "just updated" feed, release spotlight.
import { escapeHtml as e } from './_lib.js';
import { num, signed, dir, officialValue, slug, asOf } from './_layout.js';
import { money, companyName } from './_fin.js';

const arrow = (d) => (d === 'up' ? '▲' : d === 'down' ? '▼' : '');

// One line of closing prices from today's brief (each figure keeps its reported source).
export function marketStrip(markets, marketDate) {
  const rows = (markets || []).filter((m) => m && m.value != null);
  if (!rows.length) return '';
  const fmt = (m) => {
    const v = +m.value;
    if (m.unit === '%') return `${v.toFixed(2)}%`;
    if (m.unit === '$') return `$${num(v, v >= 1000 ? 0 : 2)}`;
    return num(v, 2);
  };
  const chg = (m) => {
    if (m.chg_pct != null) return [dir(m.chg_pct), `${signed(m.chg_pct, 2)}%`];
    if (m.chg != null && m.unit === '%') return [dir(m.chg), `${signed(m.chg * 100, 0)} bp`];
    if (m.chg != null) return [dir(m.chg), signed(m.chg, 2)];
    return ['flat', ''];
  };
  const label = marketDate ? `Close ${new Date(marketDate + 'T12:00:00Z').toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' })}` : 'Latest close';
  return `<section class="mstrip" aria-label="Market closing prices"><span class="mstrip-k">${e(label)}</span><ul>${rows.map((m) => {
    const [d, t] = chg(m);
    return `<li title="Source: ${e(m.source || '')}"><span class="ms-n">${e(m.name)}</span> <span class="ms-v">${e(fmt(m))}</span> <span class="ms-c ${d}">${arrow(d)} ${e(t)}</span></li>`;
  }).join('')}</ul></section>`;
}

// Inline SVG line for one series; drawn on the server so it shows without JavaScript.
function pathFor(pts, w, h, pad) {
  const ys = pts.map((p) => +p[1]);
  let lo = Math.min(...ys), hi = Math.max(...ys);
  if (hi === lo) { hi += 1; lo -= 1; }
  const x = (i) => pad + (i / (pts.length - 1)) * (w - pad * 2);
  const y = (v) => pad + (1 - (v - lo) / (hi - lo)) * (h - pad * 2);
  const d = pts.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(+p[1]).toFixed(1)}`).join('');
  return { d, area: `${d}L${x(pts.length - 1).toFixed(1)},${h - pad}L${x(0).toFixed(1)},${h - pad}Z`, lo, hi, lastY: y(ys[ys.length - 1]), lastX: x(pts.length - 1) };
}

export const CHART_SERIES = [
  ['DGS10', '10-year yield', (v) => `${(+v).toFixed(2)}%`, '/treasury-yields'],
  ['MORTGAGE30US', '30-yr mortgage', (v) => `${(+v).toFixed(2)}%`, '/mortgage-rates'],
  ['VIXCLS', 'VIX', (v) => (+v).toFixed(2), '/vix'],
  ['DCOILWTICO', 'WTI oil', (v) => `$${(+v).toFixed(2)}`, '/oil-prices'],
  ['DTWEXBGS', 'Dollar', (v) => (+v).toFixed(2), '/exchange-rates'],
];

export function homeChart(obs) {
  const W = 640, H = 220, P = 8;
  const ready = CHART_SERIES.filter(([id]) => (obs[id] || []).length > 10);
  if (!ready.length) return '';
  const tabs = ready.map(([id, name], i) => `<input type="radio" name="hc" id="hc-${id}" ${i ? '' : 'checked'}><label for="hc-${id}">${e(name)}</label>`).join('');
  const panes = ready.map(([id, name, f, href]) => {
    const pts = obs[id];
    const g = pathFor(pts, W, H, P);
    const last = pts[pts.length - 1], first = pts[0];
    const ch = +last[1] - +first[1];
    const d = dir(ch);
    const chText = id === 'DGS10' || id === 'MORTGAGE30US' ? `${signed(ch * 100, 0)} bp` : `${signed(ch / +first[1] * 100, 1)}%`;
    return `<figure class="hc-pane" data-id="${id}">
  <figcaption><a href="${href}">${e(name)}</a> <strong>${e(f(last[1]))}</strong> <span class="${d}">${arrow(d)} ${e(chText)} in 12 months</span> <span class="muted small">as of ${e(asOf(last[0], 'daily'))}</span></figcaption>
  <svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="${e(name)} over the past 12 months, from ${e(f(first[1]))} to ${e(f(last[1]))}">
    <path class="hc-area" d="${g.area}"/><path class="hc-line" d="${g.d}"/><circle class="hc-dot" cx="${g.lastX.toFixed(1)}" cy="${g.lastY.toFixed(1)}" r="4"/>
  </svg>
  <div class="hc-axis"><span>${e(asOf(first[0], 'monthly'))}</span><span>12-month range ${e(f(g.lo))} to ${e(f(g.hi))}</span><span>${e(asOf(last[0], 'monthly'))}</span></div>
</figure>`;
  }).join('');
  return `<section class="panel hchart" aria-label="Key markets over 12 months"><div class="hc-tabs" role="group" aria-label="Choose a chart">${tabs}</div>${panes}<p class="note">Daily data from the Federal Reserve, Freddie Mac, Cboe and EIA via FRED.</p></section>`;
}

// What changed most recently across the site, newest first.
export function updateFeed({ updatedAt, releases, f13, insider, articles }) {
  const items = [];
  if (updatedAt) items.push([updatedAt, 'Brief', 'Daily market brief updated', '/#markets']);
  for (const r of (releases || []).slice(0, 4)) if (r.released_at) items.push([r.released_at, 'Data', `${r.name}: ${officialValue(r.value, r.unit)} (${asOf(r.period, r.frequency)})`, slug(r.series_id)]);
  for (const f of (f13 || []).slice(0, 3)) {
    const b = (f.buys || [])[0];
    items.push([f.filed + 'T21:00:00Z', '13F', `${f.person || f.display_name} filed Q${Math.ceil(+String(f.period).slice(5, 7) / 3)} holdings${b ? `; top buy ${b.ticker || companyName(b.name)}` : ''}`, '/investor/' + encodeURIComponent(f.slug), true]);
  }
  for (const i of (insider || []).slice(0, 3)) items.push([i.filed + 'T21:00:00Z', 'Insider', `${companyName(i.owner)} bought ${money(i.value)} of ${i.ticker || companyName(i.issuer)}`, i.has_page ? `/insider-trading/${encodeURIComponent(i.ticker)}` : '/insider-trading', true]);
  for (const a of (articles || []).slice(0, 2)) if (a.date) items.push([a.date + 'T12:00:00Z', 'Analysis', a.title, `/analysis/${a.slug}`, true]);
  items.sort((a, b) => (a[0] < b[0] ? 1 : -1));
  const seen = new Set();
  const top = items.filter((x) => (seen.has(x[2]) ? false : seen.add(x[2]))).slice(0, 8);
  if (!top.length) return '';
  return `<section class="panel feed" aria-label="Just updated"><h2>Just updated</h2><ol>${top.map(([t, k, text, href, dayOnly]) => `<li><time datetime="${e(t)}"${dayOnly ? ' data-day' : ''}>${e(String(t).slice(0, 10))}</time><span class="feed-k">${e(k)}</span><a href="${href}">${e(text)}</a></li>`).join('')}</ol></section>`;
}

// The newest official releases, shown one at a time (rotates slowly; all are listed without JavaScript).
export function releaseSpotlight(releases) {
  const rs = (releases || []).slice(0, 6);
  if (!rs.length) return '';
  return `<section class="spot" aria-label="New official data" aria-roledescription="carousel"><div class="spot-k">New official data <span class="spot-nav"><button type="button" data-spot="-1" aria-label="Previous">‹</button><button type="button" data-spot="1" aria-label="Next">›</button></span></div><ul>${rs.map((r) => `<li><a href="${slug(r.series_id)}"><span class="spot-n">${e(r.name)}</span><span class="spot-v">${e(officialValue(r.value, r.unit))}</span><span class="spot-c ${dir(r.chg)}">${arrow(dir(r.chg))} ${e(officialValue(r.chg, r.unit, true))} vs prior</span><span class="muted small">${e(asOf(r.period, r.frequency))} · ${e(r.agency || '')}</span></a></li>`).join('')}</ul></section>`;
}
