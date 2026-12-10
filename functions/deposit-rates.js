import { rpc, escapeHtml as e } from './_lib.js';
import { page, html, SITE_NAME } from './_layout.js';
import { lineChart } from './_svg.js';
import { usd, pctTxt } from './_rates.js';

const MON = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const month = (iso) => (iso ? `${MON[+iso.slice(5, 7) - 1]} ${iso.slice(0, 4)}` : '');
const CDS = [['3-month', 'NDR3MCD', 'DGS3MO', 0.25], ['6-month', 'NDR6MCD', 'DGS6MO', 0.5], ['12-month', 'NDR12MCD', 'DGS1', 1], ['24-month', 'NDR24MCD', 'DGS2', 2], ['36-month', 'NDR36MCD', 'DGS3', 3], ['48-month', 'NDR48MCD', null, 4], ['60-month', 'NDR60MCD', 'DGS5', 5]];
const grow = (p, apy, years) => p * Math.pow(1 + apy / 100, years) - p;
const faqHtml = (faq) => `<h2 id="faq">Questions</h2><div class="faq">${faq.map(([q, a]) => `<h3>${e(q)}</h3><p>${e(a)}</p>`).join('')}</div>`;
const faqLd = (faq) => ({ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) });
const stat = (l, v, s) => `<div class="stat"><div class="stat-label">${e(l)}</div><div class="stat-value">${e(v)}</div>${s ? `<div class="stat-sub">${e(s)}</div>` : ''}</div>`;
const SOURCE = 'Source: FDIC national rates (deposit-weighted averages of rates paid by insured banks and credit unions, non-jumbo deposits under $100,000), published monthly, via FRED. Treasury yields from the U.S. Treasury. Rates are averages, not offers.';

async function load(env, ids) {
  return Promise.all([rpc(env, 'tt_rates'), rpc(env, 'tt_obs', { p_ids: ids, p_start: '2021-04-01', p_monthly: true })]);
}
const unavailable = (t, path) => html(page({ title: `${t} | ${SITE_NAME}`, description: '', path, body: `<h1>${e(t)}</h1><p class="note">This page is temporarily unavailable.</p>` }), { status: 503, maxAge: 0 });

// GET /cd-rates — national average CD rates by term, next to Treasury yields of the same length.
export async function onRequestGet({ env, request }) {
  const origin = new URL(request.url).origin;
  let R, obs;
  try { [R, obs] = await load(env, ['NDR12MCD', 'DGS1']); } catch (err) { return unavailable('CD rates', '/cd-rates'); }
  const g = (id) => R[id] || {};
  const cd12 = g('NDR12MCD'), t1 = g('DGS1');
  const rows = CDS.map(([n, id, tid, yrs]) => {
    const c = g(id), t = tid ? g(tid) : {};
    return `<tr><td>${e(n)} CD</td><td class="num"><strong>${pctTxt(c.value)}</strong></td><td class="num">${pctTxt(c.year_ago)}</td><td class="num">${tid ? pctTxt(t.value) : '—'}</td><td class="num">${usd(grow(10000, c.value || 0, yrs))}</td><td class="num">${tid ? usd(grow(10000, t.value || 0, yrs)) : '—'}</td></tr>`;
  }).join('');
  const gap = t1.value - cd12.value;
  const lede = `The average 12-month CD paid ${pctTxt(cd12.value)} APY in ${e(month(cd12.date))}, according to the FDIC, up from ${pctTxt(cd12.year_ago)} a year earlier. A 1-year Treasury bill yielded ${pctTxt(t1.value)}, ${gap > 0 ? `${gap.toFixed(2)} points more than the average bank CD` : 'about the same'}. Banks that compete for deposits often pay close to Treasury yields; the national average is pulled down by banks that pay little.`;
  const chart = lineChart([{ name: '12-month CD, national average', points: obs.NDR12MCD || [] }, { name: '1-year Treasury', points: obs.DGS1 || [] }], { label: 'Average 12-month CD rate and 1-year Treasury yield' });
  const faq = [
    ['What is the average CD rate today?', `In ${month(cd12.date)} the FDIC’s national average was ${pctTxt(g('NDR3MCD').value)} for a 3-month CD, ${pctTxt(cd12.value)} for 12 months and ${pctTxt(g('NDR60MCD').value)} for 5 years.`],
    ['Why are online banks’ CD rates so much higher than the average?', 'The national rate averages every insured bank, weighted by deposits, and many large banks pay very little. Banks that want new deposits usually price CDs near Treasury yields of the same term.'],
    ['CD or Treasury bill?', `Both are very safe up to the limits: CDs are FDIC-insured to $250,000 per depositor per bank, Treasuries are backed by the US government. Treasury interest is exempt from state and local income tax. Right now a 1-year Treasury yields ${pctTxt(t1.value)} and a 5-year ${pctTxt(g('DGS5').value)}.`],
    ['What happens if I withdraw a CD early?', 'Most banks charge an early-withdrawal penalty, often a few months of interest. Brokered CDs and Treasuries can be sold instead, at the market price.'],
  ];
  const body = `<h1>CD rates today: 12-month average ${e(pctTxt(cd12.value))}</h1>
<p class="lede">${lede}</p>
<div class="stat-row">${stat('12-month CD average', pctTxt(cd12.value), month(cd12.date))}${stat('5-year CD average', pctTxt(g('NDR60MCD').value), '')}${stat('1-year Treasury', pctTxt(t1.value), 'daily')}${stat('Fed funds (upper)', pctTxt(g('DFEDTARU').value), '')}</div>
<h2 id="by-term">Average CD rates by term</h2>
<div class="table-wrap"><table><thead><tr><th>Term</th><th class="num">National average</th><th class="num">A year ago</th><th class="num">Treasury, same term</th><th class="num">Interest on $10,000 (avg)</th><th class="num">Interest on $10,000 (Treasury)</th></tr></thead><tbody>${rows}</tbody></table></div>
<p><a class="btn" href="/calculators/cd">CD calculator</a> <a href="/savings-rates">Savings and money market rates</a></p>
<h2 id="history">12-month CD rate vs. 1-year Treasury</h2>
${chart}
${faqHtml(faq)}
<p class="note">${SOURCE} See also <a href="/treasury-yields">Treasury yields today</a>.</p>`;
  return html(page({
    title: `CD Rates Today: National Average ${pctTxt(cd12.value)} for 12 Months (${month(cd12.date)}) | ${SITE_NAME}`,
    description: `Average CD rates by term from the FDIC: 3-month ${pctTxt(g('NDR3MCD').value)}, 12-month ${pctTxt(cd12.value)}, 5-year ${pctTxt(g('NDR60MCD').value)}, compared with Treasury yields and what $10,000 earns.`,
    canonical: `${origin}/cd-rates`, path: '/cd-rates', body, jsonld: faqLd(faq),
  }), { maxAge: 3600 });
}

// GET /savings-rates — national average savings, money market and checking rates.
export async function savings({ env, request }) {
  const origin = new URL(request.url).origin;
  let R, obs;
  try { [R, obs] = await load(env, ['SNDR', 'MMNDR', 'DGS3MO']); } catch (err) { return unavailable('Savings rates', '/savings-rates'); }
  const g = (id) => R[id] || {};
  const sav = g('SNDR'), mm = g('MMNDR'), chk = g('ICNDR'), tb = g('DGS3MO'), fed = g('DFEDTARU');
  const amounts = [1000, 10000, 25000, 50000, 100000];
  const rows = amounts.map((a) => `<tr><td>${usd(a)}</td><td class="num">${usd(a * sav.value / 100)}</td><td class="num">${usd(a * mm.value / 100)}</td><td class="num">${usd(a * tb.value / 100)}</td></tr>`).join('');
  const lede = `The average savings account paid ${pctTxt(sav.value)} APY in ${e(month(sav.date))}, according to the FDIC. Money market accounts averaged ${pctTxt(mm.value)} and interest checking ${pctTxt(chk.value)}. A 3-month Treasury bill yielded ${pctTxt(tb.value)}, so cash in an average savings account earns about ${tb.value && sav.value ? Math.round(tb.value / sav.value) : '—'} times less than it could in short-term Treasuries or a high-yield account that tracks them.`;
  const chart = lineChart([{ name: 'Savings, national average', points: obs.SNDR || [] }, { name: 'Money market, national average', points: obs.MMNDR || [] }, { name: '3-month Treasury', points: obs.DGS3MO || [] }], { label: 'Average savings and money market rates vs 3-month Treasury' });
  const faq = [
    ['What is the average savings account interest rate?', `${pctTxt(sav.value)} APY in ${month(sav.date)}, the FDIC’s deposit-weighted national average. A year earlier it was ${pctTxt(sav.year_ago)}.`],
    ['What counts as a high-yield savings account?', `Accounts that pay close to short-term Treasury yields, currently around ${pctTxt(tb.value)} for a 3-month bill. These are mostly online banks. Their rates follow the Fed’s policy rate (upper bound ${pctTxt(fed.value)}) up and down.`],
    ['Is a money market account the same as a money market fund?', 'No. A money market account is a bank deposit insured by the FDIC. A money market fund is an investment fund that holds short-term debt; it is not FDIC-insured but usually pays close to Treasury bill yields.'],
    ['How much interest will $10,000 earn in a year?', `About ${usd(10000 * sav.value / 100)} at the national average savings rate, versus about ${usd(10000 * tb.value / 100)} at the current 3-month Treasury yield.`],
  ];
  const body = `<h1>Savings rates today: national average ${e(pctTxt(sav.value))}</h1>
<p class="lede">${lede}</p>
<div class="stat-row">${stat('Savings average', pctTxt(sav.value), month(sav.date))}${stat('Money market average', pctTxt(mm.value), '')}${stat('Interest checking', pctTxt(chk.value), '')}${stat('3-month Treasury', pctTxt(tb.value), 'daily')}</div>
<h2 id="interest">Interest earned in one year</h2>
<div class="table-wrap"><table class="narrow-table wide"><thead><tr><th>Balance</th><th class="num">Savings avg (${pctTxt(sav.value)})</th><th class="num">Money market avg (${pctTxt(mm.value)})</th><th class="num">3-month Treasury (${pctTxt(tb.value)})</th></tr></thead><tbody>${rows}</tbody></table></div>
<p><a class="btn" href="/calculators/savings-goal">Savings goal calculator</a> <a href="/cd-rates">CD rates by term</a></p>
<h2 id="history">Savings rates vs. Treasury bills since 2021</h2>
${chart}
${faqHtml(faq)}
<p class="note">${SOURCE}</p>`;
  return html(page({
    title: `Savings Account Interest Rates Today: National Average ${pctTxt(sav.value)} (${month(sav.date)}) | ${SITE_NAME}`,
    description: `Average savings rate ${pctTxt(sav.value)}, money market ${pctTxt(mm.value)} and checking ${pctTxt(chk.value)} from the FDIC, compared with Treasury bills at ${pctTxt(tb.value)}, and what your balance earns.`,
    canonical: `${origin}/savings-rates`, path: '/savings-rates', body, jsonld: faqLd(faq),
  }), { maxAge: 3600 });
}
