import { escapeHtml as e } from './_lib.js';
import { page, html, SITE_NAME } from './_layout.js';
import { lineChart } from './_svg.js';
import { RETAIL_RELEASES } from './econ-calendar.js';
import { mon, monShort, day, shift, pct, spct, chg, moved, reportMonths, notFound, load, pendingPage, faqLd, faqHtml, navLinks, series } from './_monthly.js';

const FIRST = '2022-01';
const CATS = [['RSMVPD', 'Motor vehicles and parts'], ['RSNSR', 'Online and other nonstore retailers'], ['RSFSDP', 'Restaurants and bars'], ['RSDBS', 'Grocery and beverage stores'], ['RSGMS', 'General merchandise stores'], ['RSGASS', 'Gas stations'], ['RSHPCS', 'Health and personal care stores'], ['RSBMGESD', 'Building materials and garden stores'], ['RSCCAS', 'Clothing stores'], ['RSMSR', 'Miscellaneous stores'], ['RSFHFS', 'Furniture stores'], ['RSEAS', 'Electronics and appliance stores'], ['RSSGHBMS', 'Sporting goods, hobby and book stores']];
const IDS = ['RSAFS', 'RSFSXMV', 'RRSFS', ...CATS.map((c) => c[0])];
export const retailMonths = () => reportMonths(FIRST, RETAIL_RELEASES, '2026-10');
const bn = (v) => (v == null ? '—' : `$${(v / 1000).toFixed(1)} billion`);

export async function onRequestGet(ctx) { return report(ctx, null); }
export async function month(ctx) { return report(ctx, String(ctx.params.month || '')); }

async function report({ env, request }, want) {
  const url = new URL(request.url);
  let L;
  try { L = await load(env, IDS, want, 26); } catch (err) { return notFound('retail sales report', '/retail-sales'); }
  const { ym, base, g } = L;
  if (!ym || ym < FIRST) return notFound('retail sales report', '/retail-sales');
  if (g('RSAFS', base) == null) {
    const rel = (RETAIL_RELEASES.find((r) => r[0] === ym) || [])[1];
    if (!rel) return notFound('retail sales report', '/retail-sales');
    return pendingPage({ url, slug: 'retail-sales', what: 'Retail sales reports', agency: 'Census Bureau', report: 'Retail Sales', rel, ym, path: '/indicators' });
  }
  const m1 = shift(base, -1), y1 = shift(base, -12);
  // "Control group": total minus autos, gas stations, building materials and restaurants — the part that feeds into GDP.
  const ctl = (dt) => { const t = g('RSAFS', dt), a = g('RSMVPD', dt), b = g('RSGASS', dt), c = g('RSBMGESD', dt), d = g('RSFSDP', dt); return [t, a, b, c, d].some((x) => x == null) ? null : t - a - b - c - d; };
  const mm = chg(g('RSAFS', base), g('RSAFS', m1)), yy = chg(g('RSAFS', base), g('RSAFS', y1));
  const exAuto = chg(g('RSFSXMV', base), g('RSFSXMV', m1)), control = chg(ctl(base), ctl(m1));
  const realYy = chg(g('RRSFS', base), g('RRSFS', y1));
  const prevMm = chg(g('RSAFS', m1), g('RSAFS', shift(base, -2)));
  const cats = CATS.map(([id, n]) => ({ n, v: g(id, base), m: chg(g(id, base), g(id, m1)), y: chg(g(id, base), g(id, y1)) })).filter((x) => x.v != null);
  const byM = [...cats].sort((a, b) => b.m - a.m);
  const lede = `US retail and restaurant sales ${moved(mm)} in ${mon(ym)} to ${bn(g('RSAFS', base))}${prevMm != null ? `, after a ${spct(prevMm)} change the month before` : ''}, according to the Census Bureau. Sales were ${pct(Math.abs(yy))} ${yy >= 0 ? 'higher' : 'lower'} than a year earlier${realYy != null ? ` (${spct(realYy)} after adjusting for inflation)` : ''}. Excluding autos, sales ${moved(exAuto)}. ${byM.length ? `${byM[0].n} posted the biggest gain (${spct(byM[0].m)})${byM[byM.length - 1].m < 0 ? ` and ${byM[byM.length - 1].n.toLowerCase()} the biggest drop (${spct(byM[byM.length - 1].m)})` : ''}.` : ''}`;
  const trend = series(g, null, base, 24, (dt) => chg(g('RSAFS', dt), g('RSAFS', shift(dt, -1))));
  const nextRel = RETAIL_RELEASES.find((r) => r[0] > ym && r[1] >= new Date().toISOString().slice(0, 10));
  const title = `Retail Sales ${mon(ym)}: ${spct(mm)} for the Month, ${spct(yy)} From a Year Ago`;
  const faq = [[`How much did retail sales change in ${mon(ym)}?`, `Retail and food services sales ${moved(mm)} from the month before to ${bn(g('RSAFS', base))} (seasonally adjusted). Excluding autos they ${moved(exAuto)}, and the control group used to estimate GDP ${moved(control)}.`],
    ['What is the retail sales control group?', 'It is total retail sales minus auto dealers, gas stations, building-material stores and restaurants. Economists watch it because it strips out volatile categories and feeds directly into the government’s estimate of consumer spending in GDP.'],
    ['Are retail sales adjusted for inflation?', 'No. The headline figures are in current dollars, so part of any increase reflects higher prices. The inflation-adjusted series on this page deflates sales by consumer prices.']];
  if (nextRel) faq.push(['When is the next retail sales report?', `${mon(nextRel[0])} retail sales come out ${day(nextRel[1])} at 8:30 a.m. Eastern.`]);
  const body = `<p class="crumbs"><a href="/retail-sales">Retail sales reports</a></p>
<h1>${e(title)}</h1>
<p class="lede">${e(lede)}</p>
<div class="stat-row">
<div class="stat"><div class="stat-label">Retail sales, monthly change</div><div class="stat-value">${spct(mm)}</div><div class="stat-sub">${bn(g('RSAFS', base))}</div></div>
<div class="stat"><div class="stat-label">Excluding autos</div><div class="stat-value">${spct(exAuto)}</div></div>
<div class="stat"><div class="stat-label">Control group</div><div class="stat-value">${spct(control)}</div><div class="stat-sub">feeds into GDP</div></div>
</div>
<h2 id="categories">Sales by type of store</h2>
<div class="table-wrap"><table class="narrow-table wide"><thead><tr><th>Category</th><th class="num">Sales in ${e(monShort(ym))}</th><th class="num">Monthly change</th><th class="num">12 months</th></tr></thead><tbody>
${cats.map((x) => `<tr><td>${e(x.n)}</td><td class="num">${bn(x.v)}</td><td class="num"><strong>${spct(x.m)}</strong></td><td class="num">${spct(x.y)}</td></tr>`).join('')}
<tr class="changed"><td>Total retail and food services</td><td class="num">${bn(g('RSAFS', base))}</td><td class="num">${spct(mm)}</td><td class="num">${spct(yy)}</td></tr>
</tbody></table></div>
<h2 id="trend">Monthly change in retail sales, last two years</h2>
${lineChart([{ name: 'Retail sales, monthly change', points: trend }], { unit: '%', decimals: 1, label: 'Retail and food services sales, percent change from prior month' })}
${navLinks('retail-sales', retailMonths(), ym, '<a href="/pce">PCE and consumer spending</a> · <a href="/grocery-prices">Grocery prices</a> · <a href="/gas-prices">Gas prices</a>')}
${faqHtml(faq)}
<p class="note">Source: US Census Bureau, Advance Monthly Sales for Retail and Food Services and Monthly Retail Trade, seasonally adjusted, via FRED${RETAIL_RELEASES.find((r) => r[0] === ym) ? `; released ${day(RETAIL_RELEASES.find((r) => r[0] === ym)[1])}` : ''}. Monthly sales are in current dollars at monthly (not annual) rates. Inflation-adjusted sales are deflated by the consumer price index. Figures are the latest revised values.</p>`;
  return html(page({
    title: `${title} | ${SITE_NAME}`,
    description: `US retail sales ${moved(mm)} in ${mon(ym)} (${spct(yy)} over 12 months). Sales by store type: autos, online, restaurants, groceries, gas and more.`,
    canonical: `${url.origin}/retail-sales/${ym}`, path: '/indicators', body, jsonld: faqLd(faq),
    crumbs: [['Home', '/'], ['Retail sales', '/retail-sales'], [mon(ym), `/retail-sales/${ym}`]],
  }), { maxAge: 3600 });
}
