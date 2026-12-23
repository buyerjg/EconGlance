import { escapeHtml as e } from './_lib.js';
import { page, html, SITE_NAME } from './_layout.js';
import { lineChart } from './_svg.js';
import { PPI_RELEASES, CPI_RELEASES } from './econ-calendar.js';
import { mon, monShort, day, shift, pct, spct, chg, reportMonths, notFound, load, pendingPage, faqLd, faqHtml, navLinks, series } from './_monthly.js';

const FIRST = '2022-01';
const ud = (v) => (v == null ? 'unchanged' : Math.abs(v) < 0.05 ? 'unchanged' : `${v > 0 ? 'up' : 'down'} ${pct(Math.abs(v))}`);
const COMP = [['PPIFDG', 'Goods'], ['PPIFDF', '  Foods'], ['PPIFDE', '  Energy'], ['PPIFDS', 'Services'], ['PPIIDC', 'Processed goods for intermediate demand (pipeline)']];
const IDS = ['PPIFIS', 'PPIFES', 'PPICOR', ...COMP.map((c) => c[0]), 'CPIAUCSL'];
export const ppiMonths = () => reportMonths(FIRST, PPI_RELEASES, '2026-10');

export async function onRequestGet(ctx) { return report(ctx, null); }
export async function month(ctx) { return report(ctx, String(ctx.params.month || '')); }

async function report({ env, request }, want) {
  const url = new URL(request.url);
  let L;
  try { L = await load(env, IDS, want, 48); } catch (err) { return notFound('PPI report', '/ppi'); }
  const { ym, base, g } = L;
  if (!ym || ym < FIRST) return notFound('PPI report', '/ppi');
  if (g('PPIFIS', base) == null) {
    const rel = (PPI_RELEASES.find((r) => r[0] === ym) || [])[1];
    if (!rel) return notFound('PPI report', '/ppi');
    return pendingPage({ url, slug: 'ppi', what: 'PPI reports', agency: 'Bureau of Labor Statistics', report: 'Producer Price Index', rel, ym, extra: 'PPI measures what US producers receive for goods and services, and it often hints at where consumer prices are headed. ', path: '/inflation-rate' });
  }
  const m1 = shift(base, -1), y1 = shift(base, -12);
  const yy = (id, d = base) => chg(g(id, d), g(id, shift(d, -12)));
  const mm = (id) => chg(g(id, base), g(id, m1));
  const head = yy('PPIFIS'), core = yy('PPIFES'), core2 = yy('PPICOR'), hm = mm('PPIFIS'), cm = mm('PPIFES');
  const prevY = yy('PPIFIS', m1), cpi = yy('CPIAUCSL');
  const lede = `Wholesale prices, measured by the Producer Price Index for final demand, ${hm == null ? 'changed' : Math.abs(hm) < 0.05 ? 'were unchanged' : hm > 0 ? `rose ${pct(hm)}` : `fell ${pct(-hm)}`} in ${mon(ym)} and were up ${pct(head)} from a year earlier${prevY != null ? ` (${Math.abs(head - prevY) < 0.05 ? 'the same as' : head > prevY ? 'up from' : 'down from'} ${pct(prevY)} the month before)` : ''}, according to the Bureau of Labor Statistics. Core PPI, excluding food and energy, rose ${pct(core)} over 12 months. Over the year, goods prices were ${ud(yy('PPIFDG'))} and services prices ${ud(yy('PPIFDS'))}.${cpi != null ? ` For comparison, consumer prices (CPI) were up ${pct(cpi)}.` : ''}`;
  const trend = series(g, null, base, 36, (dt) => yy('PPIFIS', dt)), ctrend = series(g, null, base, 36, (dt) => yy('PPIFES', dt)), cpiT = series(g, null, base, 36, (dt) => yy('CPIAUCSL', dt));
  const today = new Date().toISOString().slice(0, 10);
  const nextRel = PPI_RELEASES.find((r) => r[0] > ym && r[1] >= today), cpiRel = CPI_RELEASES.find((r) => r[0] === ym);
  const title = `PPI ${mon(ym)}: Producer Prices ${spct(hm)} for the Month, ${pct(head)} Over 12 Months`;
  const faq = [[`What was PPI inflation in ${mon(ym)}?`, `The PPI for final demand was ${spct(hm)} for the month and ${pct(head)} over 12 months (seasonally adjusted). Core PPI, excluding food and energy, was ${spct(cm)} for the month and ${pct(core)} over 12 months (${pct(core2)} before seasonal adjustment, the version BLS uses for 12-month changes).`],
    ['What is the difference between PPI and CPI?', 'CPI measures what consumers pay; PPI measures what domestic producers receive for their goods and services, including those sold to businesses and government. Rising producer costs can pass through to consumer prices later, so investors watch PPI as an early signal. PPI also includes trade services, which track retailer and wholesaler margins.']];
  if (cpiRel) faq.push([`When does CPI for ${mon(ym)} come out?`, `${day(cpiRel[1])} at 8:30 a.m. Eastern.`]);
  if (nextRel) faq.push(['When is the next PPI report?', `PPI for ${mon(nextRel[0])} comes out ${day(nextRel[1])} at 8:30 a.m. Eastern.`]);
  const row = (n, id, strong) => `<tr><td>${n.startsWith(' ') ? '&nbsp;&nbsp;&nbsp;' + e(n.trim()) : e(n)}</td><td class="num">${spct(mm(id))}</td><td class="num">${strong ? `<strong>${spct(yy(id))}</strong>` : spct(yy(id))}</td></tr>`;
  const body = `<p class="crumbs"><a href="/ppi">PPI reports</a></p>
<h1>${e(title)}</h1>
<p class="lede">${e(lede)}</p>
<div class="stat-row">
<div class="stat"><div class="stat-label">PPI final demand, 12 months</div><div class="stat-value">${pct(head)}</div><div class="stat-sub">${spct(hm)} for the month</div></div>
<div class="stat"><div class="stat-label">Core PPI, 12 months</div><div class="stat-value">${pct(core)}</div><div class="stat-sub">${spct(cm)} for the month</div></div>
<div class="stat"><div class="stat-label">CPI, 12 months</div><div class="stat-value">${pct(cpi)}</div><div class="stat-sub"><a href="/cpi">CPI report</a></div></div>
</div>
<h2 id="components">Producer prices by category</h2>
<div class="table-wrap"><table class="narrow-table wide"><thead><tr><th>Price index</th><th class="num">${e(monShort(ym))}</th><th class="num">12 months</th></tr></thead><tbody>
${row('Final demand (headline PPI)', 'PPIFIS', true)}${row('Less foods and energy (core)', 'PPIFES', true)}${row('Less foods and energy, not seasonally adjusted', 'PPICOR')}${COMP.map(([id, n]) => row(n, id)).join('')}
</tbody></table></div>
<h2 id="trend">PPI vs. CPI, last three years</h2>
${lineChart([{ name: 'PPI final demand', points: trend }, { name: 'Core PPI', points: ctrend }, { name: 'CPI', points: cpiT }], { unit: '%', decimals: 1, label: 'Producer and consumer price inflation, change from a year earlier' })}
${navLinks('ppi', ppiMonths(), ym, '<a href="/cpi">CPI report</a> · <a href="/pce">PCE inflation</a> · <a href="/trade-deficit">Import prices</a>')}
${faqHtml(faq)}
<p class="note">Source: US Bureau of Labor Statistics, Producer Price Indexes for final demand and intermediate demand, seasonally adjusted, via FRED${PPI_RELEASES.find((r) => r[0] === ym) ? `; released ${day(PPI_RELEASES.find((r) => r[0] === ym)[1])}` : ''}. BLS revises PPI for four months after first release; figures shown are the latest values.</p>`;
  return html(page({
    title: `${title} | ${SITE_NAME}`,
    description: `${mon(ym)} Producer Price Index: final demand ${spct(hm)} for the month, ${pct(head)} over 12 months; core ${pct(core)}. Goods, services, food and energy, compared with CPI.`,
    canonical: `${url.origin}/ppi/${ym}`, path: '/inflation-rate', body, jsonld: faqLd(faq),
    crumbs: [['Home', '/'], ['PPI', '/ppi'], [mon(ym), `/ppi/${ym}`]],
  }), { maxAge: 3600 });
}
