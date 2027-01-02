import { rpc, escapeHtml as e, SERIES_ID } from '../_lib.js';
import { page, html, asOf, officialValue, dir, SITE_NAME } from '../_layout.js';
import { NOTES } from '../_notes.js';

const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

// Year-by-month table of monthly values (as displayed: level, y/y % or change), shaded low→high.
function heatmap(obs, s) {
  const pts = (obs && obs[s.series_id]) || [];
  if (pts.length < 13) return '';
  const raw = new Map(pts.map(([d, v]) => [String(d).slice(0, 7), +v]));
  const prevKey = (k, m) => { const [y, mo] = k.split('-').map(Number); const t = (y * 12 + mo - 1) - m; return `${Math.floor(t / 12)}-${String((t % 12) + 1).padStart(2, '0')}`; };
  const val = (k) => { const v = raw.get(k); if (v == null) return null; if (s.display === 'yoy') { const p = raw.get(prevKey(k, 12)); return p ? (v / p - 1) * 100 : null; } if (s.display === 'diff') { const p = raw.get(prevKey(k, 1)); return p == null ? null : v - p; } return v; };
  const keys = [...raw.keys()].sort();
  const lastY = +keys[keys.length - 1].slice(0, 4);
  const years = []; for (let y = lastY; y > lastY - 10; y--) years.push(y);
  const cells = years.map((y) => MON.map((_, i) => val(`${y}-${String(i + 1).padStart(2, '0')}`)));
  const all = cells.flat().filter((v) => v != null);
  if (all.length < 12) return '';
  const lo = Math.min(...all), hi = Math.max(...all), span = hi - lo || 1;
  const cols = MON.map((_, i) => i).filter((i) => cells.some((r) => r[i] != null));
  const dec = Math.max(...all.map(Math.abs)) >= 100 ? 0 : 2;
  const fmt = (v) => v.toLocaleString('en-US', { minimumFractionDigits: dec, maximumFractionDigits: dec });
  const what = s.display === 'yoy' ? 'change from a year earlier, %' : s.display === 'diff' ? 'change from the previous month' : `monthly average, ${s.unit}`;
  return `<section id="heatmap"><h2>Year-by-month history</h2>
<p class="note">Each cell is the ${e(what)} for that month; darker means higher within the last ten years (low ${e(fmt(lo))}, high ${e(fmt(hi))}).</p>
<div class="table-wrap"><table class="heat"><thead><tr><th>Year</th>${cols.map((i) => `<th>${MON[i]}</th>`).join('')}</tr></thead><tbody>${years.map((y, r) => `<tr><th scope="row">${y}</th>${cols.map((i) => { const v = cells[r][i]; if (v == null) return '<td></td>'; const pct = Math.round(((v - lo) / span) * 45) + 4; return `<td style="--h:${pct}%">${fmt(v)}</td>`; }).join('')}</tr>`).join('')}</tbody></table></div></section>`;
}


// GET /indicator/:id — one indicator with its latest value (server-rendered) and a chart.
export async function onRequestGet(context) {
  const { env, params, request } = context;
  const id = String(params.id || '').toUpperCase();
  if (!SERIES_ID.test(id)) return notFound();

  const start = new Date();
  start.setUTCDate(start.getUTCDate() - 7);
  let data;
  try {
    data = await rpc(env, 'tt_series', { p_id: id, p_start: start.toISOString().slice(0, 10) });
  } catch (err) {
    return html(page({ title: SITE_NAME, description: '', body: '<p class="note">This page is temporarily unavailable.</p>' }), { status: 503, maxAge: 0 });
  }
  if (!data || !data.series) return notFound();
  // No latest value: an error the site watch can see, not a page full of dashes.
  if (!data.latest || data.latest.value == null) return html(page({ title: SITE_NAME, description: '', body: '<p class="note">This page is temporarily unavailable.</p>' }), { status: 503, maxAge: 0 });
  const hist = new Date(); hist.setUTCFullYear(hist.getUTCFullYear() - 11, 0, 1);
  const [obs, catalog] = await Promise.all([
    rpc(env, 'tt_obs', { p_ids: [id], p_start: hist.toISOString().slice(0, 10), p_monthly: true }).catch(() => ({})),
    rpc(env, 'tt_catalog').catch(() => []),
  ]);
  const names = Object.fromEntries((Array.isArray(catalog) ? catalog : []).map((o) => [o.series_id, o.name]));
  const note = NOTES[id];

  const s = data.series;
  const l = data.latest || {};
  const origin = new URL(request.url).origin;
  const latestText = officialValue(l.value, s.unit);
  const when = asOf(l.as_of, s.frequency);

  const body = `
<p class="crumbs"><a href="/indicators">Indicators</a> · ${e(s.category)}</p>
<h1>${e(s.name)}</h1>
<div class="stat-row">
  <div class="stat"><div class="stat-label">Latest (${e(when)})</div><div class="stat-value">${e(latestText)}</div></div>
  <div class="stat"><div class="stat-label">Change</div><div class="stat-value ${dir(l.chg)}">${e(officialValue(l.chg, s.unit, true))}</div></div>
  <div class="stat"><div class="stat-label">A year earlier</div><div class="stat-value">${e(officialValue(l.year_ago, s.unit))}</div></div>
</div>

<section class="chart-box" id="chart" data-series="${e(s.series_id)}" data-unit="${e(s.unit)}" data-name="${e(s.name)}">
  <div class="range-buttons" role="group" aria-label="Chart range">
    <button data-range="1y" class="active">1Y</button>
    <button data-range="5y">5Y</button>
    <button data-range="10y">10Y</button>
    <button data-range="max">Max</button>
  </div>
  <div class="chart" aria-live="polite"><p class="note">Loading chart…</p></div>
  <p class="login-hint" hidden>Full history (5Y, 10Y, Max) is free with an account. <a href="/login">Sign in</a></p>
</section>

<details class="embed-box">
  <summary>Embed this chart on your site</summary>
  <p class="note">Free to use with the credit link included. Copy this code:</p>
  <textarea readonly rows="3" onclick="this.select()">&lt;iframe src="${origin}/embed/indicator/${e(s.series_id)}" width="100%" height="390" style="border:0" title="${e(s.name)} chart" loading="lazy"&gt;&lt;/iframe&gt;&lt;p style="font-size:12px"&gt;Chart: &lt;a href="${origin}/indicator/${e(s.series_id)}"&gt;${e(s.name)} — EconGlance&lt;/a&gt;&lt;/p&gt;</textarea>
</details>

${note ? `<section id="how-to-read"><h2>How to read it</h2><p>${e(note[0])}</p><p>${e(note[1])}</p>${note[2].filter((x) => names[x]).length ? `<p class="note">Read it alongside: ${note[2].filter((x) => names[x]).map((x) => `<a href="/indicator/${x}">${e(names[x])}</a>`).join(' · ')} · <a href="/compare?s=${[id, ...note[2].filter((x) => names[x])].slice(0, 3).join(',')}">Compare them on one chart</a></p>` : ''}</section>` : ''}
${heatmap(obs, s)}
<section>
  <h2>About this indicator</h2>
  <p>${e(s.name)} is a ${e(s.frequency)} series${s.display === 'yoy' ? ', shown here as the percent change from a year earlier' : s.display === 'diff' ? ', shown here as the change from the previous month' : ''}. Unit: ${e(s.unit)}.</p>
  <p class="note">Source: ${e(s.agency)} (FRED series ${e(s.series_id)}). Updated automatically twice a day.</p>
</section>`;

  return html(page({
    title: `${s.name} today: ${latestText} (${when}) | ${SITE_NAME}`,
    description: `${s.name} was ${latestText} as of ${when}, versus ${officialValue(l.year_ago, s.unit)} a year earlier. Chart and history from official data.`,
    canonical: `${origin}/indicator/${s.series_id}`,
    body,
    scripts: '<script src="/chart.js" defer></script>',
  }), { maxAge: 1800 });
}

function notFound() {
  return html(page({ title: `Not found | ${SITE_NAME}`, description: '', body: '<h1>Indicator not found</h1><p><a href="/indicators">See all indicators</a></p>' }), { maxAge: 300 });
}
