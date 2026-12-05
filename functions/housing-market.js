import { escapeHtml as e } from './_lib.js';
import { page, html, SITE_NAME } from './_layout.js';
import { lineChart } from './_svg.js';
import { HOUSING_RELEASES, NEW_HOME_SALES } from './econ-calendar.js';
import { mon, monShort, day, shift, pct, spct, chg, reportMonths, notFound, load, pendingPage, faqLd, faqHtml, navLinks, series } from './_monthly.js';

const FIRST = '2022-01';
const REG = [['HOUSTNE', 'Northeast'], ['HOUSTMW', 'Midwest'], ['HOUSTS', 'South'], ['HOUSTW', 'West']];
const IDS = ['HOUST', 'HOUST1F', 'PERMIT', 'COMPUTSA', ...REG.map((r) => r[0]), 'HSN1F', 'MSPNHSUS', 'MSACSR', 'HPIPONM226S'];
export const housingMonths = () => reportMonths(FIRST, HOUSING_RELEASES, '2026-10');
const k = (v) => (v == null ? '—' : `${Math.round(v).toLocaleString('en-US')}K`);
const usd = (v) => (v == null ? '—' : `$${Math.round(v).toLocaleString('en-US')}`);

export async function onRequestGet(ctx) { return report(ctx, null); }
export async function month(ctx) { return report(ctx, String(ctx.params.month || '')); }

async function report({ env, request }, want) {
  const url = new URL(request.url);
  let L;
  try { L = await load(env, IDS, want, 38); } catch (err) { return notFound('housing market report', '/housing-market'); }
  const { ym, base, g } = L;
  if (!ym || ym < FIRST) return notFound('housing market report', '/housing-market');
  if (g('HOUST', base) == null) {
    const rel = (HOUSING_RELEASES.find((r) => r[0] === ym) || [])[1];
    if (!rel) return notFound('housing market report', '/housing-market');
    const ns = (NEW_HOME_SALES.find((r) => r[0] === ym) || [])[1];
    return pendingPage({ url, slug: 'housing-market', what: 'Housing market reports', agency: 'Census Bureau', report: 'Housing Starts', rel, ym, extra: ns ? `New home sales for the month follow on ${day(ns)} at 10 a.m. ` : '', path: '/home-prices' });
  }
  const m1 = shift(base, -1), y1 = shift(base, -12);
  const row3 = (id) => [g(id, base), chg(g(id, base), g(id, m1)), chg(g(id, base), g(id, y1))];
  const [st, stM, stY] = row3('HOUST'), [pm, pmM, pmY] = row3('PERMIT'), [sales, salesM, salesY] = row3('HSN1F');
  const price = g('MSPNHSUS', base), priceY = chg(price, g('MSPNHSUS', y1));
  // FHFA's index comes out about a month after Census data, so fall back to the prior month.
  const hpiDate = g('HPIPONM226S', base) != null ? base : m1;
  const hpiY = chg(g('HPIPONM226S', hpiDate), g('HPIPONM226S', shift(hpiDate, -12)));
  const lede = `US builders started homes at a seasonally adjusted annual rate of ${k(st)} in ${mon(ym)}, ${stM == null ? '' : `${Math.abs(stM) < 0.05 ? 'unchanged' : stM > 0 ? `up ${pct(stM)}` : `down ${pct(-stM)}`} from the month before and `}${stY == null ? '' : `${stY >= 0 ? 'up' : 'down'} ${pct(Math.abs(stY))} from a year earlier`}, according to the Census Bureau. Building permits, a sign of future construction, came in at ${k(pm)}.${sales != null ? ` New single-family homes sold at a ${k(sales)} pace with a median price of ${usd(price)}.` : ' New home sales for the month have not been released yet.'}${hpiY != null ? ` Prices of existing homes bought with conventional mortgages were ${pct(Math.abs(hpiY))} ${hpiY >= 0 ? 'higher' : 'lower'} than a year earlier as of ${mon(hpiDate.slice(0, 7))}, according to FHFA.` : ''}`;
  const sTrend = series(g, 'HOUST', base, 36), pTrend = series(g, 'PERMIT', base, 36);
  const nextRel = HOUSING_RELEASES.find((r) => r[0] > ym && r[1] >= new Date().toISOString().slice(0, 10));
  const title = `Housing Starts ${mon(ym)}: ${k(st)} Annual Rate, Permits ${k(pm)}`;
  const faq = [[`How many homes were started in ${mon(ym)}?`, `Housing starts ran at a seasonally adjusted annual rate of ${k(st)} (${spct(stM)} from the prior month), including ${k(g('HOUST1F', base))} single-family homes. Building permits were ${k(pm)}.`],
    ['What does "seasonally adjusted annual rate" mean?', 'It is the number of homes that would be started over a full year if the month’s pace, after removing normal seasonal swings, continued for 12 months. Roughly divide by 12 for the actual number started that month.']];
  if (sales != null) faq.push([`What was the median price of a new home in ${mon(ym)}?`, `${usd(price)}, ${priceY == null ? '' : `${priceY >= 0 ? 'up' : 'down'} ${pct(Math.abs(priceY))} from a year earlier`}. Inventory was ${g('MSACSR', base) != null ? g('MSACSR', base).toFixed(1) : '—'} months of supply at the current sales pace.`]);
  if (nextRel) faq.push(['When is the next housing starts report?', `${mon(nextRel[0])} housing starts and permits come out ${day(nextRel[1])} at 8:30 a.m. Eastern.`]);
  const tr = (n, id, fmt = k) => { const [v, m, y] = row3(id); return `<tr><td>${e(n)}</td><td class="num"><strong>${fmt(v)}</strong></td><td class="num">${spct(m)}</td><td class="num">${spct(y)}</td></tr>`; };
  const body = `<p class="crumbs"><a href="/housing-market">Housing market reports</a></p>
<h1>${e(title)}</h1>
<p class="lede">${e(lede)}</p>
<div class="stat-row">
<div class="stat"><div class="stat-label">Housing starts</div><div class="stat-value">${k(st)}</div><div class="stat-sub">${spct(stM)} for the month</div></div>
<div class="stat"><div class="stat-label">Building permits</div><div class="stat-value">${k(pm)}</div><div class="stat-sub">${spct(pmM)} for the month</div></div>
<div class="stat"><div class="stat-label">New home sales</div><div class="stat-value">${k(sales)}</div><div class="stat-sub">${sales != null ? `${spct(salesM)} for the month` : 'not yet released'}</div></div>
</div>
<h2 id="construction">Construction and sales</h2>
<div class="table-wrap"><table class="narrow-table wide"><thead><tr><th>Annual rate, seasonally adjusted</th><th class="num">${e(monShort(ym))}</th><th class="num">Monthly change</th><th class="num">12 months</th></tr></thead><tbody>
${tr('Housing starts, all', 'HOUST')}${tr('Single-family starts', 'HOUST1F')}${tr('Building permits', 'PERMIT')}${tr('Homes completed', 'COMPUTSA')}${tr('New single-family homes sold', 'HSN1F')}${tr('Median new-home price', 'MSPNHSUS', usd)}
<tr><td>Months of supply (new homes)</td><td class="num"><strong>${g('MSACSR', base) != null ? g('MSACSR', base).toFixed(1) : '—'}</strong></td><td class="num"></td><td class="num">a year earlier: ${g('MSACSR', y1) != null ? g('MSACSR', y1).toFixed(1) : '—'}</td></tr>
</tbody></table></div>
<h2 id="regions">Housing starts by region</h2>
<div class="table-wrap"><table class="narrow-table wide"><thead><tr><th>Region</th><th class="num">${e(monShort(ym))}</th><th class="num">Monthly change</th><th class="num">12 months</th></tr></thead><tbody>${REG.map(([id, n]) => tr(n, id)).join('')}</tbody></table></div>
<p class="note">Regional figures are volatile from month to month; the 12-month change is a better guide.</p>
<h2 id="trend">Starts and permits, last three years (thousands, annual rate)</h2>
${lineChart([{ name: 'Housing starts', points: sTrend }, { name: 'Building permits', points: pTrend }], { unit: '', decimals: 0, label: 'Housing starts and building permits, thousands at a seasonally adjusted annual rate' })}
${navLinks('housing-market', housingMonths(), ym, '<a href="/home-prices">Home prices by state</a> · <a href="/mortgage-rates">Mortgage rates</a> · <a href="/home-affordability-by-state">Home affordability</a>')}
${faqHtml(faq)}
<p class="note">Sources: US Census Bureau, New Residential Construction and New Residential Sales; Federal Housing Finance Agency, House Price Index (purchase-only, seasonally adjusted); via FRED. Figures are the latest revised values.</p>`;
  return html(page({
    title: `${title} | ${SITE_NAME}`,
    description: `${mon(ym)} housing starts ${k(st)} (annual rate), permits ${k(pm)}${sales != null ? `, new home sales ${k(sales)}, median new-home price ${usd(price)}` : ''}. By region with a three-year trend.`,
    canonical: `${url.origin}/housing-market/${ym}`, path: '/home-prices', body, jsonld: faqLd(faq),
    crumbs: [['Home', '/'], ['Housing market', '/housing-market'], [mon(ym), `/housing-market/${ym}`]],
  }), { maxAge: 3600 });
}
