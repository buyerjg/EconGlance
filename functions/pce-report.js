import { escapeHtml as e } from './_lib.js';
import { page, html, SITE_NAME } from './_layout.js';
import { lineChart } from './_svg.js';
import { PCE_RELEASES } from './econ-calendar.js';
import { teaser } from './_forecast.js';
import { mon, monShort, day, shift, pct, spct, chg, moved, reportMonths, notFound, load, pendingPage, faqLd, faqHtml, navLinks, series } from './_monthly.js';

const FIRST = '2022-01';
const COMP = [['DGDSRG3M086SBEA', 'Goods'], ['DSERRG3M086SBEA', 'Services'], ['DFXARG3M086SBEA', 'Food'], ['DNRGRG3M086SBEA', 'Energy']];
const IDS = ['PCEPI', 'PCEPILFE', ...COMP.map((c) => c[0]), 'PCE', 'PCEC96', 'PI', 'DSPIC96', 'PSAVERT'];
export const pceMonths = () => reportMonths(FIRST, PCE_RELEASES, '2026-09');

export async function onRequestGet(ctx) { return report(ctx, null); }
export async function month(ctx) { return report(ctx, String(ctx.params.month || '')); }

async function report({ env, request }, want) {
  const url = new URL(request.url);
  let L;
  try { L = await load(env, IDS, want, 48); } catch (err) { return notFound('PCE inflation report', '/pce'); }
  const { ym, base, g } = L;
  if (!ym || ym < FIRST) return notFound('PCE inflation report', '/pce');
  if (g('PCEPI', base) == null) {
    const rel = (PCE_RELEASES.find((r) => r[0] === ym) || [])[1];
    if (!rel) return notFound('PCE inflation report', '/pce');
    return pendingPage({ url, slug: 'pce', what: 'PCE inflation reports', agency: 'Bureau of Economic Analysis', report: 'PCE Inflation', rel, ym, extra: 'The release also covers personal income, consumer spending and the saving rate. ', path: '/inflation-rate' });
  }
  const m1 = shift(base, -1), y1 = shift(base, -12), m3 = shift(base, -3);
  const yoy = chg(g('PCEPI', base), g('PCEPI', y1)), core = chg(g('PCEPILFE', base), g('PCEPILFE', y1));
  const mm = chg(g('PCEPI', base), g('PCEPI', m1)), cmm = chg(g('PCEPILFE', base), g('PCEPILFE', m1));
  const coreYoyPrev = chg(g('PCEPILFE', m1), g('PCEPILFE', shift(base, -13)));
  const core3 = g('PCEPILFE', m3) ? (Math.pow(g('PCEPILFE', base) / g('PCEPILFE', m3), 4) - 1) * 100 : null;
  const spend = chg(g('PCE', base), g('PCE', m1)), real = chg(g('PCEC96', base), g('PCEC96', m1));
  const inc = chg(g('PI', base), g('PI', m1)), rdpi = chg(g('DSPIC96', base), g('DSPIC96', m1)), save = g('PSAVERT', base);
  const gap = core == null ? null : core - 2;
  const lede = `The personal consumption expenditures (PCE) price index, the inflation gauge the Federal Reserve targets, rose ${pct(yoy)} in the 12 months through ${mon(ym)}, according to the Bureau of Economic Analysis. Core PCE, which leaves out food and energy, ${core == null ? 'was not available' : `was ${pct(core)}${coreYoyPrev != null ? ` (${Math.abs(core - coreYoyPrev) < 0.05 ? 'unchanged from' : core > coreYoyPrev ? 'up from' : 'down from'} ${pct(coreYoyPrev)} the month before)` : ''}`}, ${gap == null ? '' : Math.abs(gap) < 0.05 ? 'right at the Fed’s 2% goal' : `${Math.abs(gap).toFixed(1)} percentage points ${gap > 0 ? 'above' : 'below'} the Fed’s 2% goal`}. Consumer spending ${moved(spend)} for the month and the personal saving rate was ${pct(save)}.`;
  const trend = series(g, null, base, 36, (dt) => chg(g('PCEPI', dt), g('PCEPI', shift(dt, -12))));
  const ctrend = series(g, null, base, 36, (dt) => chg(g('PCEPILFE', dt), g('PCEPILFE', shift(dt, -12))));
  const nextRel = PCE_RELEASES.find((r) => r[0] > ym && r[1] >= new Date().toISOString().slice(0, 10));
  const title = `PCE Inflation ${mon(ym)}: ${pct(yoy)}, Core ${pct(core)}`;
  const faq = [[`What was PCE inflation in ${mon(ym)}?`, `The PCE price index was up ${pct(yoy)} from a year earlier (${spct(mm)} for the month). Core PCE was up ${pct(core)} (${spct(cmm)} for the month). Over the last three months core prices rose at a ${pct(core3)} annual rate.`],
    ['How is PCE inflation different from CPI?', 'Both measure consumer prices, but PCE covers a wider range of spending, including what employers and government pay for health care on people’s behalf, and it updates its weights as people switch between products. Shelter carries a much smaller weight in PCE than in CPI, so PCE inflation usually runs a bit lower. The Fed’s 2% inflation goal is defined in terms of PCE.']];
  if (nextRel) faq.push(['When is the next PCE report?', `The ${mon(nextRel[0])} figures come out ${day(nextRel[1])} at 8:30 a.m. Eastern.`]);
  const row = (n, id) => `<tr><td>${e(n)}</td><td class="num">${spct(chg(g(id, base), g(id, m1)))}</td><td class="num"><strong>${pct(chg(g(id, base), g(id, y1)))}</strong></td></tr>`;
  const body = `<p class="crumbs"><a href="/pce">PCE inflation reports</a></p>
<h1>${e(title)}</h1>
<p class="lede">${e(lede)}</p>
<div class="stat-row">
<div class="stat"><div class="stat-label">PCE inflation, 12 months</div><div class="stat-value">${pct(yoy)}</div><div class="stat-sub">${spct(mm)} for the month</div></div>
<div class="stat"><div class="stat-label">Core PCE, 12 months</div><div class="stat-value">${pct(core)}</div><div class="stat-sub">${spct(cmm)} for the month</div></div>
<div class="stat"><div class="stat-label">Core, 3-month annualized</div><div class="stat-value">${pct(core3)}</div><div class="stat-sub">Fed goal: 2%</div></div>
</div>
${ym === pceMonths().slice(-1)[0] ? teaser('pce') : ''}
<h2 id="prices">Prices by category</h2>
<div class="table-wrap"><table class="narrow-table wide"><thead><tr><th>Price index</th><th class="num">${e(monShort(ym))}</th><th class="num">12 months</th></tr></thead><tbody>
${row('All items (headline PCE)', 'PCEPI')}${row('Excluding food and energy (core PCE)', 'PCEPILFE')}${COMP.map(([id, n]) => row(n, id)).join('')}
</tbody></table></div>
<h2 id="income">Income, spending and saving</h2>
<div class="table-wrap"><table class="narrow-table wide"><thead><tr><th></th><th class="num">Change in ${e(monShort(ym))}</th><th class="num">12 months</th></tr></thead><tbody>
<tr><td>Consumer spending (current dollars)</td><td class="num">${spct(spend)}</td><td class="num">${spct(chg(g('PCE', base), g('PCE', y1)))}</td></tr>
<tr><td>Consumer spending, adjusted for inflation</td><td class="num">${spct(real)}</td><td class="num">${spct(chg(g('PCEC96', base), g('PCEC96', y1)))}</td></tr>
<tr><td>Personal income</td><td class="num">${spct(inc)}</td><td class="num">${spct(chg(g('PI', base), g('PI', y1)))}</td></tr>
<tr><td>Disposable income, adjusted for inflation</td><td class="num">${spct(rdpi)}</td><td class="num">${spct(chg(g('DSPIC96', base), g('DSPIC96', y1)))}</td></tr>
<tr><td>Personal saving rate</td><td class="num">${pct(save)}</td><td class="num">a year earlier: ${pct(g('PSAVERT', y1))}</td></tr>
</tbody></table></div>
<h2 id="trend">PCE inflation, last three years</h2>
${lineChart([{ name: 'PCE', points: trend }, { name: 'Core PCE', points: ctrend }], { unit: '%', decimals: 1, label: 'PCE and core PCE inflation, change from a year earlier' })}
${navLinks('pce', pceMonths(), ym, '<a href="/cpi">CPI report</a> · <a href="/fed-rate">Fed funds rate</a> · <a href="/inflation-calculator">Inflation calculator</a>')}
${faqHtml(faq)}
<p class="note">Source: US Bureau of Economic Analysis, Personal Income and Outlays (PCE price index, personal income, consumer spending, saving rate), seasonally adjusted, via FRED${PCE_RELEASES.find((r) => r[0] === ym) ? `; released ${day(PCE_RELEASES.find((r) => r[0] === ym)[1])}` : ''}. Figures are the latest revised values.</p>`;
  return html(page({
    title: `${title} | ${SITE_NAME}`,
    description: `${mon(ym)} PCE inflation: ${pct(yoy)} over 12 months, core PCE ${pct(core)}. Prices for goods, services, food and energy, plus income, spending and the saving rate.`,
    canonical: `${url.origin}/pce/${ym}`, path: '/inflation-rate', body, jsonld: faqLd(faq),
    crumbs: [['Home', '/'], ['PCE inflation', '/pce'], [mon(ym), `/pce/${ym}`]],
  }), { maxAge: 3600 });
}
