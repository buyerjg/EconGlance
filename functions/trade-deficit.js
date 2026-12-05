import { escapeHtml as e } from './_lib.js';
import { page, html, SITE_NAME } from './_layout.js';
import { lineChart } from './_svg.js';
import { TRADE_RELEASES } from './econ-calendar.js';
import { mon, monShort, day, shift, pct, spct, chg, reportMonths, notFound, load, pendingPage, faqLd, faqHtml, navLinks, series } from './_monthly.js';

const FIRST = '2022-01';
const PARTNERS = [['CH', 'China'], ['MX', 'Mexico'], ['CA', 'Canada'], ['JP', 'Japan'], ['GE', 'Germany'], ['KR', 'South Korea'], ['5520', 'Vietnam'], ['5830', 'Taiwan'], ['5330', 'India']];
const IDS = ['BOPGSTB', 'BOPTEXP', 'BOPTIMP', 'BOPGTB', 'BOPSTB', 'IR', 'IREXFUELS', 'IQ', 'B235RC1Q027SBEA', ...PARTNERS.flatMap(([c]) => [`IMP${c}`, `EXP${c}`])];
export const tradeMonths = () => reportMonths(FIRST, TRADE_RELEASES, '2026-09');
const bn = (v, signed) => (v == null ? '—' : `${signed && v < 0 ? '−' : signed && v > 0 ? '+' : ''}$${Math.abs(v / 1000).toFixed(1)}B`);
const bnWords = (v) => `$${Math.abs(v / 1000).toFixed(1)} billion`;

export async function onRequestGet(ctx) { return report(ctx, null); }
export async function month(ctx) { return report(ctx, String(ctx.params.month || '')); }

async function report({ env, request }, want) {
  const url = new URL(request.url);
  let L;
  try { L = await load(env, IDS, want, 40); } catch (err) { return notFound('trade report', '/trade-deficit'); }
  const { ym, base, g } = L;
  if (!ym || ym < FIRST) return notFound('trade report', '/trade-deficit');
  if (g('BOPGSTB', base) == null) {
    const rel = (TRADE_RELEASES.find((r) => r[0] === ym) || [])[1];
    if (!rel) return notFound('trade report', '/trade-deficit');
    return pendingPage({ url, slug: 'trade-deficit', what: 'Trade reports', agency: 'Census Bureau and Bureau of Economic Analysis', report: 'Trade Deficit', rel, ym, extra: 'The report covers exports, imports and trade with major partners such as China, Mexico and Canada. ', path: '/indicators' });
  }
  const m1 = shift(base, -1), y1 = shift(base, -12), yr = +ym.slice(0, 4), mo = +ym.slice(5);
  const bal = g('BOPGSTB', base), bal1 = g('BOPGSTB', m1), ex = g('BOPTEXP', base), im = g('BOPTIMP', base);
  // Year to date, current year vs. the same months of last year (seasonally adjusted totals).
  const ytd = (id, y) => { let t = 0; for (let k = 1; k <= mo; k++) { const v = g(id, `${y}-${String(k).padStart(2, '0')}-01`); if (v == null) return null; t += v; } return t; };
  const ytdBal = ytd('BOPGSTB', yr), ytdBal0 = ytd('BOPGSTB', yr - 1);
  // Import prices: latest month at or before ym (BLS publishes ahead of the trade report).
  const ipD = [base, m1].find((d) => g('IR', d) != null);
  const ipY = ipD ? chg(g('IR', ipD), g('IR', shift(ipD, -12))) : null, ipNF = ipD ? chg(g('IREXFUELS', ipD), g('IREXFUELS', shift(ipD, -12))) : null;
  const xpY = ipD ? chg(g('IQ', ipD), g('IQ', shift(ipD, -12))) : null;
  const dutyD = Array.from({ length: 6 }, (_, i) => shift(base, -i)).find((d) => g('B235RC1Q027SBEA', d) != null);
  const duty = dutyD ? g('B235RC1Q027SBEA', dutyD) : null, duty0 = dutyD ? g('B235RC1Q027SBEA', shift(dutyD, -12)) : null;
  const partners = PARTNERS.map(([c, n]) => { const i = ytd(`IMP${c}`, yr), x = ytd(`EXP${c}`, yr), i0 = ytd(`IMP${c}`, yr - 1); return { c, n, im: g(`IMP${c}`, base), ex: g(`EXP${c}`, base), yi: i, yx: x, yb: i != null && x != null ? x - i : null, ic: chg(i, i0) }; }).filter((p) => p.im != null).sort((a, b) => (a.yb ?? 0) - (b.yb ?? 0));
  const wider = bal1 != null && bal < bal1;
  const lede = `The US trade ${bal < 0 ? 'deficit' : 'surplus'} ${bal1 == null ? 'was' : wider === (bal < 0) ? 'widened to' : 'narrowed to'} ${bnWords(bal)} in ${mon(ym)}${bal1 != null ? ` from ${bnWords(bal1)} in ${monShort(m1.slice(0, 7))}` : ''}, according to the Census Bureau and the Bureau of Economic Analysis. Exports ${chg(ex, g('BOPTEXP', m1)) >= 0 ? 'rose' : 'fell'} ${pct(Math.abs(chg(ex, g('BOPTEXP', m1))))} to ${bnWords(ex)} and imports ${chg(im, g('BOPTIMP', m1)) >= 0 ? 'rose' : 'fell'} ${pct(Math.abs(chg(im, g('BOPTIMP', m1))))} to ${bnWords(im)}.${ytdBal != null && ytdBal0 != null ? ` So far this year the deficit totals ${bnWords(ytdBal)}, ${Math.abs(ytdBal) > Math.abs(ytdBal0) ? 'up' : 'down'} ${pct(Math.abs(chg(ytdBal, ytdBal0)))} from the same period of ${yr - 1}.` : ''}${partners.length ? ` The largest bilateral deficit this year is with ${partners[0].n} (${bnWords(partners[0].yb)}).` : ''}`;
  const trend = series(g, 'BOPGSTB', base, 36, (dt) => (g('BOPGSTB', dt) == null ? null : g('BOPGSTB', dt) / 1000));
  const ipTrend = series(g, null, base, 36, (dt) => chg(g('IR', dt), g('IR', shift(dt, -12))));
  const nextRel = TRADE_RELEASES.find((r) => r[0] > ym && r[1] >= new Date().toISOString().slice(0, 10));
  const title = `US Trade Deficit ${mon(ym)}: ${bnWords(bal)}, ${wider === (bal < 0) ? 'Wider' : 'Narrower'} Than ${monShort(m1.slice(0, 7))}`;
  const faq = [[`What was the US trade deficit in ${mon(ym)}?`, `${bnWords(bal)} for goods and services combined (seasonally adjusted): a goods deficit of ${bnWords(g('BOPGTB', base))} partly offset by a services ${g('BOPSTB', base) >= 0 ? 'surplus' : 'deficit'} of ${bnWords(g('BOPSTB', base))}.`],
    ['Which country does the US have the biggest trade deficit with?', partners.length ? `So far in ${yr}, among the major partners shown here, the biggest goods deficit is with ${partners[0].n} (${bnWords(partners[0].yb)}), followed by ${partners[1] ? partners[1].n : '—'} (${partners[1] ? bnWords(partners[1].yb) : '—'}). Country figures cover goods only and are not seasonally adjusted.` : '—'],
    ['Do tariffs show up in import prices?', `BLS import prices are measured before tariffs are paid, so they show what foreign sellers charge. Import prices were ${spct(ipY)} over 12 months as of ${ipD ? mon(ipD.slice(0, 7)) : '—'}. Tariff revenue appears in customs duties collected by the government${duty != null ? `, which ran at an annual rate of $${duty.toFixed(0)} billion in Q${(+dutyD.slice(5, 7) + 2) / 3} ${dutyD.slice(0, 4)}` : ''}.`]];
  if (nextRel) faq.push(['When is the next trade report?', `${mon(nextRel[0])} trade data come out ${day(nextRel[1])} at 8:30 a.m. Eastern.`]);
  const body = `<p class="crumbs"><a href="/trade-deficit">Trade reports</a></p>
<h1>${e(title)}</h1>
<p class="lede">${e(lede)}</p>
<div class="stat-row">
<div class="stat"><div class="stat-label">Trade balance</div><div class="stat-value">${bn(bal, true)}</div><div class="stat-sub">prior month ${bn(bal1, true)}</div></div>
<div class="stat"><div class="stat-label">Exports</div><div class="stat-value">${bn(ex)}</div><div class="stat-sub">${spct(chg(ex, g('BOPTEXP', m1)))} for the month</div></div>
<div class="stat"><div class="stat-label">Imports</div><div class="stat-value">${bn(im)}</div><div class="stat-sub">${spct(chg(im, g('BOPTIMP', m1)))} for the month</div></div>
</div>
<h2 id="balance">Goods and services</h2>
<div class="table-wrap"><table class="narrow-table wide"><thead><tr><th>Seasonally adjusted</th><th class="num">${e(monShort(ym))}</th><th class="num">Prior month</th><th class="num">A year earlier</th></tr></thead><tbody>
${[['Total trade balance', 'BOPGSTB'], ['Goods balance', 'BOPGTB'], ['Services balance', 'BOPSTB'], ['Exports', 'BOPTEXP'], ['Imports', 'BOPTIMP']].map(([n, id]) => `<tr><td>${n}</td><td class="num"><strong>${bn(g(id, base), /balance/i.test(n))}</strong></td><td class="num">${bn(g(id, m1), /balance/i.test(n))}</td><td class="num">${bn(g(id, y1), /balance/i.test(n))}</td></tr>`).join('')}
<tr><td>Balance, year to date</td><td class="num"><strong>${bn(ytdBal, true)}</strong></td><td class="num"></td><td class="num">${bn(ytdBal0, true)}</td></tr>
</tbody></table></div>
<h2 id="countries">Trade with major partners, ${yr} so far (goods)</h2>
<div class="table-wrap"><table class="narrow-table wide"><thead><tr><th>Country</th><th class="num">US imports</th><th class="num">US exports</th><th class="num">Balance</th><th class="num">Imports vs. ${yr - 1}</th></tr></thead><tbody>
${partners.map((p) => `<tr><td>${e(p.n)}</td><td class="num">${bn(p.yi)}</td><td class="num">${bn(p.yx)}</td><td class="num"><strong>${bn(p.yb, true)}</strong></td><td class="num">${spct(p.ic)}</td></tr>`).join('')}
</tbody></table></div>
<p class="note">January through ${monShort(ym)}, not seasonally adjusted, census basis. Germany is shown on its own rather than the whole European Union.</p>
<h2 id="prices">Import prices and tariffs</h2>
<div class="table-wrap"><table class="narrow-table wide"><tbody>
<tr><td>Import prices, 12-month change${ipD ? ` (${e(mon(ipD.slice(0, 7)))})` : ''}</td><td class="num"><strong>${spct(ipY)}</strong></td></tr>
<tr><td>Import prices excluding fuel</td><td class="num">${spct(ipNF)}</td></tr>
<tr><td>Export prices, 12-month change</td><td class="num">${spct(xpY)}</td></tr>
<tr><td>Customs duties collected, annual rate${dutyD ? ` (Q${(+dutyD.slice(5, 7) + 2) / 3} ${dutyD.slice(0, 4)})` : ''}</td><td class="num"><strong>${duty != null ? `$${duty.toFixed(0)} billion` : '—'}</strong></td></tr>
<tr><td>Customs duties a year earlier</td><td class="num">${duty0 != null ? `$${duty0.toFixed(0)} billion` : '—'}</td></tr>
</tbody></table></div>
<h2 id="trend">Monthly trade balance, last three years ($ billions)</h2>
${lineChart([{ name: 'Trade balance ($ billions)', points: trend }], { unit: '', decimals: 1, label: 'US trade balance in goods and services, billions of dollars, seasonally adjusted' })}
${lineChart([{ name: 'Import prices, 12-month change', points: ipTrend }], { unit: '%', decimals: 1, label: 'US import price index, change from a year earlier' })}
${navLinks('trade-deficit', tradeMonths(), ym, '<a href="/exchange-rates">Exchange rates</a> · <a href="/gdp">GDP report</a> · <a href="/cpi">CPI report</a>')}
${faqHtml(faq)}
<p class="note">Sources: US Census Bureau and Bureau of Economic Analysis, U.S. International Trade in Goods and Services (balance of payments basis, seasonally adjusted; country detail census basis, not seasonally adjusted); Bureau of Labor Statistics, Import/Export Price Indexes; BEA, customs duties in the national accounts; via FRED. Figures are the latest revised values.</p>`;
  return html(page({
    title: `${title} | ${SITE_NAME}`,
    description: `The US trade deficit was ${bnWords(bal)} in ${mon(ym)}. Exports, imports, trade with China, Mexico, Canada and other partners, import prices and tariff revenue.`,
    canonical: `${url.origin}/trade-deficit/${ym}`, path: '/indicators', body, jsonld: faqLd(faq),
    crumbs: [['Home', '/'], ['Trade deficit', '/trade-deficit'], [mon(ym), `/trade-deficit/${ym}`]],
  }), { maxAge: 3600 });
}
