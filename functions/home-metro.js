// Home prices by metro area (FHFA All-Transactions HPI) and a "what is my home worth now" estimator
// shared with the state pages.
import { escapeHtml as e } from './_lib.js';
import { page, html, SITE_NAME } from './_layout.js';
import { lineChart } from './_svg.js';
import { HPI_METROS } from './_data_fhfa.js';

const clean = (n) => n.replace(/\s*\(MSAD\)$/, '').replace(/ Metropolitan Statistical Area$/, '');
export const hpiSlug = (n) => clean(n).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const qLabel = (q) => `Q${q.slice(5)} ${q.slice(0, 4)}`;
const addQ = (q, n) => { let y = +q.slice(0, 4), k = +q.slice(5) - 1 + n; y += Math.floor(k / 4); k = ((k % 4) + 4) % 4; return `${y}Q${k + 1}`; };
const pct = (v) => (v == null || !isFinite(v) ? '—' : `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v) >= 100 ? Math.round(Math.abs(v)) : Math.abs(v).toFixed(1)}%`);
const ud = (v) => (v == null ? 'unchanged' : `${v >= 0 ? 'up' : 'down'} ${pct(Math.abs(v)).replace('+', '')}`);
const ord = (n) => `${n}${['th', 'st', 'nd', 'rd'][n % 10 > 3 || [11, 12, 13].includes(n % 100) ? 0 : n % 10]}`;
const SOURCE = 'Source: Federal Housing Finance Agency (FHFA) All-Transactions House Price Index for metropolitan areas and metropolitan divisions, quarterly, not seasonally adjusted. The index tracks repeat sales and refinance appraisals of the same single-family homes with conforming mortgages, so it measures price changes, not price levels.';

function stats(code) {
  const m = HPI_METROS[code];
  const q = m.q, last = q[q.length - 1], lastQ = addQ(m.q0, q.length - 1);
  const ann = m.a, yrs = Object.keys(ann).map(Number).sort((a, b) => a - b);
  const ch = (n) => (q[q.length - 1 - n] ? (last / q[q.length - 1 - n] - 1) * 100 : null);
  const y5 = yrs.length ? (last / (ann[+lastQ.slice(0, 4) - 5] || ann[yrs[yrs.length - 5]]) - 1) * 100 : null;
  return { code, name: clean(m.n), slug: hpiSlug(m.n), last, lastQ, chg1: ch(4), chgQ: ch(1), chg5: ch(20) ?? y5, since2000: ann[2000] ? (last / ann[2000] - 1) * 100 : null, m };
}
let ALL = null;
const all = () => (ALL ||= Object.keys(HPI_METROS).map(stats).sort((a, b) => b.chg1 - a.chg1).map((s, i) => ({ ...s, rank: i + 1 })));
const bySlug = () => Object.fromEntries(all().map((s) => [s.slug, s]));
export const METRO_HPI_SLUGS = () => all().map((s) => s.slug);
// Metros whose name lists the state's postal code (e.g. "Kansas City, MO-KS").
export const metrosInState = (st) => all().filter((s) => new RegExp(`,\\s[A-Z-]*\\b${st}\\b`).test(s.name));

// Interactive estimator: purchase year + price → value today if the home tracked the index.
export function estimator({ id, name, annual, latest, latestLabel }) {
  const yrs = Object.keys(annual).map(Number).sort((a, b) => b - a);
  if (!yrs.length) return '';
  const def = yrs.find((y) => y <= yrs[0] - 5) || yrs[yrs.length - 1];
  return `<section class="chart-box" id="estimate">
<h2>What is my home worth now?</h2>
<div class="controls">
<label>Year you bought<select id="${id}-y">${yrs.map((y) => `<option value="${y}"${y === def ? ' selected' : ''}>${y}</option>`).join('')}</select></label>
<label>Purchase price ($)<input id="${id}-p" type="number" min="0" step="1000" value="300000"></label>
</div>
<div class="calc-result" id="${id}-r">—</div>
<p class="note" id="${id}-d"></p>
</section>
<script>
(function () {
  var A = ${JSON.stringify(annual)}, L = ${latest};
  var $ = function (x) { return document.getElementById('${id}-' + x); };
  var usd = function (v) { return '$' + Math.round(v).toLocaleString('en-US'); };
  function run() {
    var y = $('y').value, p = Math.max(0, +$('p').value || 0), m = L / A[y], v = p * m;
    $('r').textContent = 'About ' + usd(v);
    $('d').textContent = 'A home bought in ' + y + ' for ' + usd(p) + ' would be worth about ' + usd(v) + ' as of ${latestLabel} if it tracked ${String(name).replace(/'/g, '\\u2019')} home prices (' + (m >= 1 ? '+' : '') + ((m - 1) * 100).toFixed(0) + '%, a gain of ' + usd(v - p) + '). Your home’s actual value depends on its condition, location and updates.';
  }
  $('y').addEventListener('change', run); $('p').addEventListener('input', run); run();
})();
</script>`;
}

// GET /home-prices/metro
export async function onRequestGet({ request }) {
  const url = new URL(request.url);
  const A = all(), lastQ = A[0].lastQ, falling = A.filter((s) => s.chg1 < 0);
  const lede = `Home prices rose fastest over the past year in ${A.slice(0, 3).map((s) => `${s.name} (${pct(s.chg1)})`).join(', ')}, according to FHFA data for ${qLabel(lastQ)}. ${falling.length ? `Prices fell in ${falling.length} of ${A.length} metro areas, most in ${falling[falling.length - 1].name} (${pct(falling[falling.length - 1].chg1)}).` : `Prices rose in all ${A.length} metro areas.`}`;
  const rows = A.map((s) => `<tr><td class="num">${s.rank}</td><td><a href="/home-prices/metro/${s.slug}">${e(s.name)}</a></td><td class="num${s.chg1 < 0 ? ' down' : ''}">${pct(s.chg1)}</td><td class="num">${pct(s.chg5)}</td><td class="num">${pct(s.since2000)}</td></tr>`).join('');
  const body = `<p class="crumbs"><a href="/home-prices">Home prices by state</a></p>
<h1>Home prices by metro area: ${A.length} cities ranked</h1>
<p class="lede">${e(lede)}</p>
<div class="table-wrap"><table><thead><tr><th class="num">Rank</th><th>Metro area</th><th class="num">1 year</th><th class="num">5 years</th><th class="num">Since 2000</th></tr></thead><tbody>${rows}</tbody></table></div>
<p class="note">${SOURCE} Large metros such as New York, Los Angeles and Chicago are split into metropolitan divisions. Latest data: ${qLabel(lastQ)}.</p>`;
  return html(page({
    title: `Home Prices by Metro Area: ${A.length} Cities Ranked (${qLabel(lastQ)}) | ${SITE_NAME}`,
    description: `Where home prices are rising and falling fastest: 1-year, 5-year and since-2000 change for ${A.length} US metro areas from the FHFA house price index.`,
    canonical: `${url.origin}/home-prices/metro`, path: '/home-prices', body,
    crumbs: [['Home', '/'], ['Home prices', '/home-prices'], ['Metro areas', '/home-prices/metro']],
  }), { maxAge: 86400 });
}

// GET /home-prices/metro/:slug
export async function metro({ params, request }) {
  const url = new URL(request.url);
  const s = bySlug()[String(params.slug || '').toLowerCase()];
  if (!s) return html(page({ title: `Not found | ${SITE_NAME}`, description: '', noindex: true, body: '<h1>Metro area not found</h1><p><a href="/home-prices/metro">Home prices by metro area</a></p>' }), { status: 404, maxAge: 3600 });
  const { m, name, lastQ } = s, n = all().length;
  const qs = m.q.map((v, i) => [addQ(m.q0, i), v]);
  const peak = qs.reduce((a, p) => (p[1] > a[1] ? p : a), qs[0]);
  const fromPeak = (s.last / peak[1] - 1) * 100;
  const lede = `Home prices in the ${name} area ${s.chg1 >= 0 ? 'rose' : 'fell'} ${Math.abs(s.chg1).toFixed(1)}% over the year to ${qLabel(lastQ)}, ranking ${ord(s.rank)} of ${n} metro areas, according to the FHFA. Over five years they are ${ud(s.chg5)}${s.since2000 != null ? `, and since 2000 ${ud(s.since2000)}` : ''}.${fromPeak < -1 ? ` Prices are ${Math.abs(fromPeak).toFixed(1)}% below their recent peak in ${qLabel(peak[0])}.` : ''}`;
  const yrs = Object.keys(m.a).map(Number).sort((a, b) => a - b);
  const base = m.a[yrs[0]];
  const chart = lineChart([{ name, points: [...yrs.map((y) => [`${y}-07-01`, m.a[y] / base * 100]), [`${lastQ.slice(0, 4)}-${String((+lastQ.slice(5) - 1) * 3 + 1).padStart(2, '0')}-01`, s.last / base * 100]] }], { unit: '', decimals: 0, label: `${name} home prices, ${yrs[0]} = 100` });
  const qRows = qs.slice(-9).reverse().map(([q, v], i, arr) => { const yr = qs[qs.length - 1 - i - 4]; return `<tr><td>${qLabel(q)}</td><td class="num">${arr[i + 1] ? pct((v / arr[i + 1][1] - 1) * 100) : '—'}</td><td class="num">${yr ? pct((v / yr[1] - 1) * 100) : '—'}</td></tr>`; }).join('');
  const stAbbr = (/,\s([A-Z]{2})/.exec(name) || [])[1];
  const near = all().filter((z) => z.code !== s.code && stAbbr && new RegExp(`,\\s[A-Z-]*\\b${stAbbr}\\b`).test(z.name)).slice(0, 8);
  const faq = [[`Are home prices going up in ${name}?`, `${s.chg1 >= 0 ? 'Yes' : 'No'}. FHFA’s index for the area ${s.chg1 >= 0 ? 'rose' : 'fell'} ${Math.abs(s.chg1).toFixed(1)}% over the 12 months to ${qLabel(lastQ)} and ${pct(s.chgQ)} in the latest quarter.`]];
  const ld = { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) };
  const body = `<p class="crumbs"><a href="/home-prices/metro">Home prices by metro area</a></p>
<h1>${e(name)} home prices: ${e(pct(s.chg1))} in the past year</h1>
<p class="lede">${e(lede)}</p>
<div class="stat-row">
<div class="stat"><div class="stat-label">1 year</div><div class="stat-value">${pct(s.chg1)}</div><div class="stat-sub">rank ${s.rank} of ${n}</div></div>
<div class="stat"><div class="stat-label">Latest quarter</div><div class="stat-value">${pct(s.chgQ)}</div></div>
<div class="stat"><div class="stat-label">5 years</div><div class="stat-value">${pct(s.chg5)}</div></div>
<div class="stat"><div class="stat-label">Since 2000</div><div class="stat-value">${pct(s.since2000)}</div></div>
</div>
${estimator({ id: 'hv', name, annual: m.a, latest: s.last, latestLabel: qLabel(lastQ) })}
<h2 id="trend">Home prices since ${yrs[0]}</h2>
${chart}
<h2 id="quarters">Recent quarters</h2>
<div class="table-wrap"><table class="narrow-table"><thead><tr><th>Quarter</th><th class="num">vs. prior quarter</th><th class="num">vs. a year earlier</th></tr></thead><tbody>${qRows}</tbody></table></div>
<p class="note">Quarterly changes are not seasonally adjusted, so spring and summer quarters tend to look stronger.</p>
${near.length ? `<h2 id="nearby">Other metro areas in ${e(stAbbr)}</h2><ul class="link-list">${near.map((z) => `<li><a href="/home-prices/metro/${z.slug}">${e(z.name)}</a> ${pct(z.chg1)}</li>`).join('')}</ul>` : ''}
<p><a href="/home-prices/metro">All metro areas</a> · <a href="/home-prices">Home prices by state</a> · <a href="/housing-market">Housing starts</a> · <a href="/mortgage-rates">Mortgage rates</a></p>
<h2 id="faq">Questions</h2>
<div class="faq">${faq.map(([q, a]) => `<h3>${e(q)}</h3><p>${e(a)}</p>`).join('')}</div>
<p class="note">${SOURCE}</p>`;
  return html(page({
    title: `${name} Home Prices: ${pct(s.chg1)} in a Year (${qLabel(lastQ)}) | ${SITE_NAME}`,
    description: `${name} home prices changed ${pct(s.chg1)} over the past year and ${pct(s.chg5)} over five years (FHFA). Estimate what your home is worth now.`,
    canonical: `${url.origin}/home-prices/metro/${s.slug}`, path: '/home-prices', body, jsonld: ld,
    crumbs: [['Home', '/'], ['Home prices', '/home-prices'], ['Metro areas', '/home-prices/metro'], [name, `/home-prices/metro/${s.slug}`]],
  }), { maxAge: 86400 });
}
