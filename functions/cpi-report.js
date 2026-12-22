import { rpc, escapeHtml as e } from './_lib.js';
import { page, html, SITE_NAME } from './_layout.js';
import { lineChart } from './_svg.js';
import { CPI_RELEASES } from './econ-calendar.js';
import { teaser } from './_forecast.js';

const FIRST = '2022-01';
const mon = (ym) => new Date(ym + '-01T00:00:00Z').toLocaleDateString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' });
const day = (iso) => new Date(iso + 'T00:00:00Z').toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
const pc = (a, b) => (a == null || b == null || !+b ? null : (a / b - 1) * 100);
const f1 = (v) => (v == null ? '—' : `${v >= 0 ? '' : '−'}${Math.abs(v).toFixed(1)}%`);
// Display order and grouping of CPI components.
const ROWS = [
  ['CPIAUCSL', 'All items', 0], ['CPILFESL', 'Core (excluding food and energy)', 0],
  ['CPIUFDSL', 'Food', 0], ['CUSR0000SAF11', 'Food at home (groceries)', 1], ['CUSR0000SEFV', 'Food away from home (restaurants)', 1],
  ['CPIENGSL', 'Energy', 0], ['CUSR0000SETB01', 'Gasoline', 1], ['CUSR0000SEHF01', 'Electricity', 1], ['CUSR0000SEHF02', 'Utility (piped) gas', 1],
  ['CUSR0000SACL1E', 'Core goods', 0], ['CUSR0000SETA01', 'New vehicles', 1], ['CUSR0000SETA02', 'Used cars and trucks', 1], ['CPIAPPSL', 'Apparel', 1],
  ['CUSR0000SASLE', 'Core services', 0], ['CUSR0000SAH1', 'Shelter', 1], ['CUSR0000SEHA', 'Rent of primary residence', 1], ['CUSR0000SEHC', 'Owners’ equivalent rent', 1],
  ['CPIMEDSL', 'Medical care', 1], ['CUSR0000SAS4', 'Transportation services', 1], ['CUSR0000SETG01', 'Airline fares', 1],
];
const releaseFor = (ym) => (CPI_RELEASES.find((r) => r[0] === ym) || [])[1];
export function cpiMonths(available) { return available.map((d) => d.slice(0, 7)).filter((m) => m >= FIRST); }

// GET /cpi — latest report; /cpi/:month — a given month.
export async function onRequestGet(ctx) { return report(ctx, null); }
export async function month(ctx) { return report(ctx, String(ctx.params.month || '')); }

async function report({ env, request }, ym) {
  const url = new URL(request.url);
  let d;
  // The latest month is looked up first when none is given.
  try {
    if (!ym) { const probe = await rpc(env, 'tt_cpi_detail', { p_month: '2016-01-01' }); ym = (probe.months || []).slice(-1)[0].slice(0, 7); }
    if (!/^\d{4}-\d{2}$/.test(ym) || ym < FIRST) throw new Error('bad');
    d = await rpc(env, 'tt_cpi_detail', { p_month: `${ym}-01` });
  } catch (err) {
    return html(page({ title: `Not found | ${SITE_NAME}`, description: '', noindex: true, body: '<h1>No CPI report for that month</h1><p><a href="/cpi">Latest CPI report</a></p>' }), { status: 404, maxAge: 600 });
  }
  const months = cpiMonths(d.months || []);
  const I = d.items || {};
  if (!I.CPIAUCSL || I.CPIAUCSL.v == null) {
    const rel = releaseFor(ym);
    if (rel) {
      const body = `<p class="crumbs"><a href="/cpi">CPI reports</a></p><h1>CPI report for ${mon(ym)}: due ${day(rel)}</h1><p class="lede">The Bureau of Labor Statistics releases the Consumer Price Index for ${mon(ym)} on ${day(rel)} at 8:30 a.m. Eastern. This page fills in automatically with the inflation rate and a breakdown by category once the data are published.</p>${teaser('cpi')}<p><a href="/economic-calendar">Economic calendar</a> · <a href="/cpi">Latest CPI report</a></p>`;
      return html(page({ title: `CPI Report ${mon(ym)}: Release Date ${day(rel)} | ${SITE_NAME}`, description: `The ${mon(ym)} CPI inflation report is released ${day(rel)} at 8:30 a.m. ET.`, canonical: `${url.origin}/cpi/${ym}`, path: '/inflation-rate', body }), { maxAge: 1800 });
    }
    return html(page({ title: `Not found | ${SITE_NAME}`, description: '', noindex: true, body: '<h1>No CPI data for that month</h1><p><a href="/cpi">Latest CPI report</a></p>' }), { status: 404, maxAge: 600 });
  }
  const a = I.CPIAUCSL, c = I.CPILFESL;
  const yoy = pc(a.v, a.y1), mom = pc(a.v, a.m1), cyoy = pc(c.v, c.y1), cmom = pc(c.v, c.m1);
  const prevYoy = pc(a.m1, a.y1m1);
  const gap = a.y1 == null;
  const rows = ROWS.filter(([id]) => I[id] && I[id].v != null).map(([id, n, indent]) => { const x = I[id]; return `<tr${indent ? '' : ' class="changed"'}><td>${indent ? '&nbsp;&nbsp;&nbsp;' : ''}${e(n)}</td><td class="num">${f1(pc(x.v, x.m1))}</td><td class="num">${f1(pc(x.m1, x.m2))}</td><td class="num"><strong>${f1(pc(x.v, x.y1))}</strong></td></tr>`; }).join('');
  const movers = ROWS.slice(2).filter(([id]) => I[id] && I[id].v != null && I[id].y1 != null).map(([id, n]) => [n, pc(I[id].v, I[id].y1)]).sort((x, y) => y[1] - x[1]);
  const lede = gap
    ? `Consumer prices ${mom >= 0 ? 'rose' : 'fell'} ${f1(Math.abs(mom))} in ${mon(ym)} from the previous month, seasonally adjusted, and core prices excluding food and energy ${cmom >= 0 ? 'rose' : 'fell'} ${f1(Math.abs(cmom))}, according to the Bureau of Labor Statistics. The published index has no October 2025 value because prices were not collected during the government shutdown, so a 12-month change is not shown here.`
    : `Consumer prices ${yoy >= 0 ? 'rose' : 'fell'} ${f1(Math.abs(yoy))} in the 12 months through ${mon(ym)}${prevYoy != null ? `, ${Math.abs(yoy - prevYoy) < 0.05 ? 'the same pace as' : yoy > prevYoy ? 'up from' : 'down from'} ${f1(prevYoy)} the month before` : ''}, according to the Bureau of Labor Statistics. Core inflation, which excludes food and energy, was ${f1(cyoy)}. From the previous month, prices changed ${f1(mom)} overall and ${f1(cmom)} for core, seasonally adjusted.${movers.length ? ` The biggest annual increase was in ${movers[0][0].toLowerCase()} (${f1(movers[0][1])})${movers[movers.length - 1][1] < 0 ? `, while ${movers[movers.length - 1][0].toLowerCase()} fell ${f1(-movers[movers.length - 1][1])}` : ''}.` : ''}`;
  const i = months.indexOf(ym), prev = months[i - 1], next = months[i + 1];
  const rel = releaseFor(ym);
  const chart = lineChart([{ name: 'CPI, 12-month change', points: d.hist || [] }, { name: 'Core CPI, 12-month change', points: d.core_hist || [] }], { label: 'CPI inflation since 2016' });
  const faq = [[`What was the inflation rate in ${mon(ym)}?`, gap ? `Monthly inflation was ${f1(mom)} (core ${f1(cmom)}); the 12-month rate is not available because October 2025 data were not collected.` : `${f1(yoy)} over 12 months (core ${f1(cyoy)}), and ${f1(mom)} from the prior month.`]];
  if (next) faq.push(['When is the next CPI report?', `The ${mon(next)} report is ${releaseFor(next) ? `due ${day(releaseFor(next))}` : 'out'}.`]);
  else { const up = CPI_RELEASES.find((r) => r[0] > ym); if (up) faq.push(['When is the next CPI report?', `The ${mon(up[0])} CPI is released on ${day(up[1])} at 8:30 a.m. Eastern.`]); }
  const ld = { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.map(([q, x]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: x } })) };
  const title = gap ? `CPI Report ${mon(ym)}: Prices ${mom >= 0 ? 'Up' : 'Down'} ${f1(Math.abs(mom))} for the Month` : `CPI Report ${mon(ym)}: Inflation ${f1(yoy)}, Core ${f1(cyoy)}`;
  const body = `<p class="crumbs"><a href="/cpi">CPI reports</a></p>
<h1>${e(title)}</h1>
<p class="lede">${e(lede)}</p>
<div class="stat-row">
<div class="stat"><div class="stat-label">CPI, 12 months</div><div class="stat-value">${f1(yoy)}</div><div class="stat-sub">${prevYoy != null ? `prior month ${f1(prevYoy)}` : ''}</div></div>
<div class="stat"><div class="stat-label">Core CPI, 12 months</div><div class="stat-value">${f1(cyoy)}</div></div>
<div class="stat"><div class="stat-label">CPI, 1 month</div><div class="stat-value">${f1(mom)}</div><div class="stat-sub">seasonally adjusted</div></div>
</div>
${next ? '' : teaser('cpi')}
<h2 id="categories">Inflation by category</h2>
<div class="table-wrap"><table><thead><tr><th>Category</th><th class="num">${e(mon(ym).split(' ')[0])}</th><th class="num">Prior month</th><th class="num">12 months</th></tr></thead><tbody>${rows}</tbody></table></div>
<p class="note">Monthly changes are seasonally adjusted; 12-month changes compare seasonally adjusted index levels and may differ slightly from the unadjusted figures in the BLS release.</p>
<h2 id="trend">CPI and core inflation since 2016</h2>
${chart}
<p>${prev ? `<a href="/cpi/${prev}">← ${mon(prev)}</a>` : ''}${next ? ` · <a href="/cpi/${next}">${mon(next)} →</a>` : ''} · <a href="/economic-calendar">Economic calendar</a> · <a href="/inflation-calculator">Inflation calculator</a> · <a href="/grocery-prices">Grocery prices</a></p>
<h2 id="faq">Questions</h2>
<div class="faq">${faq.map(([q, x]) => `<h3>${e(q)}</h3><p>${e(x)}</p>`).join('')}</div>
<p class="note">Source: US Bureau of Labor Statistics, Consumer Price Index for All Urban Consumers (CPI-U), seasonally adjusted, via FRED${rel ? `; released ${day(rel)}` : ''}. Figures can be revised when seasonal factors are updated each February.</p>`;
  return html(page({
    title: `${title} | ${SITE_NAME}`,
    description: gap ? `${mon(ym)} CPI: prices ${f1(mom)} for the month, core ${f1(cmom)}. Breakdown for food, energy, shelter, cars and more.` : `${mon(ym)} CPI: inflation ${f1(yoy)} over 12 months, core ${f1(cyoy)}, ${f1(mom)} for the month. Breakdown for food, gas, shelter, cars, airline fares and more.`,
    canonical: `${url.origin}/cpi/${ym}`, path: '/inflation-rate', body, jsonld: ld,
    crumbs: [['Home', '/'], ['CPI reports', '/cpi'], [mon(ym), `/cpi/${ym}`]],
  }), { maxAge: 3600 });
}
