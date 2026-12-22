import { rpc, escapeHtml as e } from './_lib.js';
import { page, html, SITE_NAME } from './_layout.js';
import { lineChart } from './_svg.js';
import { GDP_RELEASES } from './econ-calendar.js';
import { teaser } from './_forecast.js';

const FIRST = '2022-q1';
const PARTS = [['DPCERY2Q224SBEA', 'Consumer spending'], ['A006RY2Q224SBEA', 'Business and housing investment'], ['A014RY2Q224SBEA', '  of which: change in inventories'], ['A822RY2Q224SBEA', 'Government spending'], ['A019RY2Q224SBEA', 'Net exports']];
const IDS = ['A191RL1Q225SBEA', 'A191RO1Q156NBEA', 'A191RP1Q027SBEA', ...PARTS.map((p) => p[0])];
const qd = (slug) => { const m = /^(\d{4})-q([1-4])$/.exec(slug); return m ? `${m[1]}-${String((+m[2] - 1) * 3 + 1).padStart(2, '0')}-01` : null; };
const slugOf = (d) => `${d.slice(0, 4)}-q${(+d.slice(5, 7) - 1) / 3 + 1}`;
const label = (d) => `Q${(+d.slice(5, 7) - 1) / 3 + 1} ${d.slice(0, 4)}`;
const longLabel = (d) => `${['first', 'second', 'third', 'fourth'][(+d.slice(5, 7) - 1) / 3]} quarter of ${d.slice(0, 4)}`;
const shiftQ = (d, n) => { const t = new Date(d + 'T00:00:00Z'); t.setUTCMonth(t.getUTCMonth() + 3 * n); return t.toISOString().slice(0, 10); };
const day = (iso) => new Date(iso + 'T00:00:00Z').toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
const p1 = (v) => (v == null ? '—' : `${v < 0 ? '−' : ''}${Math.abs(+v).toFixed(1)}%`);
const pts = (v) => (v == null ? '—' : `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(+v).toFixed(2)} pts`);
export function gdpSlugs() { const out = []; const last = new Date(); last.setUTCMonth(last.getUTCMonth() - 4); for (let d = qd(FIRST); d <= last.toISOString().slice(0, 10); d = shiftQ(d, 1)) out.push(slugOf(d)); return out; }

export async function onRequestGet(ctx) { return report(ctx, null); }
export async function quarter(ctx) { return report(ctx, String(ctx.params.q || '').toLowerCase()); }

async function report({ env, request }, slug) {
  const url = new URL(request.url);
  const notFound = () => html(page({ title: `Not found | ${SITE_NAME}`, description: '', noindex: true, body: '<h1>No GDP report for that quarter</h1><p><a href="/gdp">Latest GDP report</a></p>' }), { status: 404, maxAge: 600 });
  let d, base;
  try {
    if (!slug) { const probe = await rpc(env, 'tt_series_at', { p_ids: ['A191RL1Q225SBEA'], p_dates: [] }); base = (probe.dates || []).slice(-1)[0]; slug = slugOf(base); }
    base = qd(slug);
    if (!base || slug < FIRST) return notFound();
    d = await rpc(env, 'tt_series_at', { p_ids: IDS, p_dates: Array.from({ length: 21 }, (_, i) => shiftQ(base, -i)) });
  } catch (err) { return notFound(); }
  const V = d.v || {};
  const g = (id, dt) => (V[id] && V[id][dt] != null ? +V[id][dt] : null);
  const growth = g('A191RL1Q225SBEA', base);
  const q = `${slug.slice(0, 4)}Q${slug.slice(6)}`;
  if (growth == null) {
    const rel = GDP_RELEASES.find((r) => r[0] === q);
    if (!rel) return notFound();
    const body = `<p class="crumbs"><a href="/gdp">GDP reports</a></p><h1>GDP for ${label(base)}: first estimate due ${day(rel[1])}</h1><p class="lede">The Bureau of Economic Analysis publishes its advance estimate of US economic growth in the ${longLabel(base)} on ${day(rel[1])} at 8:30 a.m. Eastern, followed by second and third estimates. This page fills in automatically once data are published.</p><p><a href="/economic-calendar">Economic calendar</a> · <a href="/gdp">Latest GDP report</a></p>${teaser('gdp')}`;
    return html(page({ title: `GDP ${label(base)}: Release Date ${day(rel[1])} | ${SITE_NAME}`, description: `The ${label(base)} GDP report is released ${day(rel[1])} at 8:30 a.m. ET.`, canonical: `${url.origin}/gdp/${slug}`, path: '/indicators', body }), { maxAge: 1800 });
  }
  const prev = g('A191RL1Q225SBEA', shiftQ(base, -1));
  const yoy = g('A191RO1Q156NBEA', base), nom = g('A191RP1Q027SBEA', base);
  const parts = PARTS.map(([id, n]) => [n, g(id, base)]).filter((x) => x[1] != null);
  const main = parts.filter(([n]) => !n.startsWith(' ')).sort((a, b) => b[1] - a[1]);
  const lede = `The US economy grew at a ${p1(growth)} annual rate in the ${longLabel(base)}${prev != null ? `, ${Math.abs(growth - prev) < 0.05 ? 'the same pace as' : growth > prev ? 'faster than' : 'slower than'} ${p1(prev)} in the previous quarter` : ''}, according to the Bureau of Economic Analysis. Real GDP was ${p1(yoy)} higher than a year earlier.${main.length ? ` ${main[0][0]} added the most to growth (${pts(main[0][1])})${main[main.length - 1][1] < 0 ? `, while ${main[main.length - 1][0].toLowerCase()} subtracted ${pts(-main[main.length - 1][1]).replace('+', '')}` : ''}.` : ''}`;
  const hist = Array.from({ length: 20 }, (_, i) => shiftQ(base, -19 + i)).map((dt) => [dt, g('A191RL1Q225SBEA', dt)]).filter((x) => x[1] != null);
  const slugs = gdpSlugs(), i = slugs.indexOf(slug), pv = slugs[i - 1], nx = slugs[i + 1];
  const title = `GDP ${label(base)}: US Economy Grew ${p1(growth)}`.replace('Grew −', 'Shrank ');
  const faq = [[`How fast did the economy grow in ${label(base)}?`, `${p1(growth)} at a seasonally adjusted annual rate, after inflation (latest estimate). Without adjusting for inflation, GDP grew ${p1(nom)}.`], ['What does an annualized growth rate mean?', 'It is the quarter’s growth compounded over four quarters, so a 0.5% rise in one quarter is reported as about 2% annualized. The year-over-year figure compares with the same quarter a year earlier.']];
  const ld = { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.map(([qq, a]) => ({ '@type': 'Question', name: qq, acceptedAnswer: { '@type': 'Answer', text: a } })) };
  const body = `<p class="crumbs"><a href="/gdp">GDP reports</a></p>
<h1>${e(title)}</h1>
<p class="lede">${e(lede)}</p>
<div class="stat-row">
<div class="stat"><div class="stat-label">Real GDP, annualized</div><div class="stat-value">${p1(growth)}</div><div class="stat-sub">prior quarter ${p1(prev)}</div></div>
<div class="stat"><div class="stat-label">Vs. a year earlier</div><div class="stat-value">${p1(yoy)}</div></div>
<div class="stat"><div class="stat-label">Nominal GDP, annualized</div><div class="stat-value">${p1(nom)}</div></div>
</div>
${nx ? '' : teaser('gdp')}
<h2 id="contributions">What drove growth</h2>
<div class="table-wrap"><table class="narrow-table wide"><thead><tr><th>Component</th><th class="num">Contribution to growth</th></tr></thead><tbody>${parts.map(([n, v]) => `<tr><td>${n.startsWith(' ') ? '&nbsp;&nbsp;&nbsp;' + e(n.trim()) : e(n)}</td><td class="num">${n.startsWith(' ') ? pts(v) : `<strong>${pts(v)}</strong>`}</td></tr>`).join('')}<tr class="changed"><td>Real GDP growth</td><td class="num">${p1(growth)}</td></tr></tbody></table></div>
<p class="note">Contributions are percentage points of the annualized growth rate and add up to the total, apart from rounding.</p>
<h2 id="trend">GDP growth, last five years</h2>
${lineChart([{ name: 'Real GDP growth, annualized', points: hist }], { label: 'Quarterly real GDP growth, annualized' })}
<p>${pv ? `<a href="/gdp/${pv}">← ${label(qd(pv))}</a>` : ''}${nx ? ` · <a href="/gdp/${nx}">${label(qd(nx))} →</a>` : ''} · <a href="/economic-calendar">Economic calendar</a> · <a href="/recession-indicators">Recession indicators</a></p>
<h2 id="faq">Questions</h2>
<div class="faq">${faq.map(([qq, a]) => `<h3>${e(qq)}</h3><p>${e(a)}</p>`).join('')}</div>
<p class="note">Source: US Bureau of Economic Analysis, National Income and Product Accounts (real GDP percent change, contributions to percent change), via FRED. Each quarter is estimated three times and revised in later annual updates; this page always shows the latest estimate.</p>`;
  return html(page({
    title: `${title} | ${SITE_NAME}`,
    description: `US real GDP grew ${p1(growth)} annualized in ${label(base)} (${p1(yoy)} from a year earlier). Contributions from consumer spending, investment, government and trade.`,
    canonical: `${url.origin}/gdp/${slug}`, path: '/indicators', body, jsonld: ld,
    crumbs: [['Home', '/'], ['GDP reports', '/gdp'], [label(base), `/gdp/${slug}`]],
  }), { maxAge: 3600 });
}
