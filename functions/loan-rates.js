import { rpc, escapeHtml as e } from './_lib.js';
import { page, html, SITE_NAME } from './_layout.js';
import { lineChart } from './_svg.js';
import { payment, usd, pctTxt } from './_rates.js';

const MON = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const month = (iso) => (iso ? `${MON[+iso.slice(5, 7) - 1]} ${iso.slice(0, 4)}` : '');
const stat = (l, v, s) => `<div class="stat"><div class="stat-label">${e(l)}</div><div class="stat-value">${e(v)}</div>${s ? `<div class="stat-sub">${e(s)}</div>` : ''}</div>`;
const faqBlock = (faq) => `<h2 id="faq">Questions</h2><div class="faq">${faq.map(([q, a]) => `<h3>${e(q)}</h3><p>${e(a)}</p>`).join('')}</div>`;
const faqLd = (faq) => ({ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) });
const G19 = 'Source: Federal Reserve statistical release G.19, Consumer Credit (average interest rates at commercial banks), via FRED. Published monthly; rate data are for the second month of each quarter. Averages, not offers: your rate depends on credit score, income and lender.';
const unavailable = (t, p) => html(page({ title: `${t} | ${SITE_NAME}`, description: '', path: p, body: `<h1>${e(t)}</h1><p class="note">This page is temporarily unavailable.</p>` }), { status: 503, maxAge: 0 });

// Months and interest to pay off a card balance at a fixed payment.
function payoff(bal, apr, pay) {
  const r = apr / 100 / 12;
  if (pay <= bal * r) return null;
  let m = 0, int = 0;
  while (bal > 0.005 && m < 1200) { const i = bal * r; int += i; bal = bal + i - pay; m++; }
  return { m, int };
}

// Paying only the minimum each month: interest plus 1% of the balance, at least $25.
function payoffMin(bal, apr) {
  const r = apr / 100 / 12;
  let m = 0, int = 0;
  while (bal > 0.005 && m < 1200) { const i = bal * r; const pay = Math.min(bal + i, Math.max(25, i + bal * 0.01)); int += i; bal = bal + i - pay; m++; }
  return { m, int };
}

async function load(env, ids) {
  return Promise.all([rpc(env, 'tt_rates'), rpc(env, 'tt_obs', { p_ids: ids, p_start: '2000-01-01', p_monthly: true })]);
}

// GET /credit-card-interest-rates
export async function onRequestGet({ env, request }) {
  const origin = new URL(request.url).origin;
  let R, obs;
  try { [R, obs] = await load(env, ['TERMCBCCINTNS', 'TERMCBCCALLNS', 'DFEDTARU']); } catch (err) { return unavailable('Credit card interest rates', '/credit-card-interest-rates'); }
  const cc = R.TERMCBCCINTNS || {}, all = R.TERMCBCCALLNS || {}, fed = R.DFEDTARU || {};
  const apr = +cc.value;
  const balances = [1000, 3000, 5000, 10000, 20000];
  const rows = balances.map((b) => {
    const min = Math.max(25, b * (apr / 100 / 12) + b * 0.01);
    const p1 = payoffMin(b, apr), p2 = payoff(b, apr, Math.ceil(b / 24 + b * apr / 100 / 24));
    return `<tr><td>${usd(b)}</td><td class="num">${usd(min)}</td><td class="num">${p1 ? `${Math.floor(p1.m / 12)} yr ${p1.m % 12} mo` : '—'}</td><td class="num">${p1 ? usd(p1.int) : '—'}</td><td class="num">${p2 ? usd(p2.int) : '—'}</td></tr>`;
  }).join('');
  const lede = `Credit card accounts that were charged interest paid an average APR of ${pctTxt(apr)} in ${e(month(cc.date))}, according to the Federal Reserve, ${apr > cc.year_ago ? 'up' : 'down'} from ${pctTxt(cc.year_ago)} a year earlier. Counting all accounts, including those paid in full each month, the average was ${pctTxt(all.value)}. Card rates sit about ${(apr - fed.value).toFixed(0)} points above the Fed’s policy rate.`;
  const chart = lineChart([{ name: 'Credit card APR (accounts charged interest)', points: obs.TERMCBCCINTNS || [] }, { name: 'Fed funds target (upper)', points: obs.DFEDTARU || [] }], { label: 'Average credit card interest rate and the Fed funds rate' });
  const faq = [
    ['What is the average credit card interest rate?', `${pctTxt(apr)} for accounts that paid interest in ${month(cc.date)}, the Federal Reserve’s latest figure. Store cards and cards for fair credit often charge more.`],
    ['Why are credit card rates so high?', 'Card debt is unsecured and many balances are never repaid, so lenders charge a wide margin. Most cards are variable: their APR is the prime rate plus a fixed margin, so it moves when the Fed changes rates.'],
    ['How can I lower my credit card interest?', `Ask your issuer for a lower APR, move the balance to a 0% balance-transfer card (usually with a 3–5% fee), or pay it off with a personal loan, which averaged ${pctTxt(R.TERMCBPER24NS && R.TERMCBPER24NS.value)} for 24 months at banks.`],
  ];
  const body = `<h1>Credit card interest rates today: average APR ${e(pctTxt(apr))}</h1>
<p class="lede">${lede}</p>
<div class="stat-row">${stat('Average APR, paying interest', pctTxt(apr), month(cc.date))}${stat('Average APR, all accounts', pctTxt(all.value), '')}${stat('24-month personal loan', pctTxt(R.TERMCBPER24NS && R.TERMCBPER24NS.value), 'bank average')}${stat('Prime rate', pctTxt(R.DPRIME && R.DPRIME.value), '')}</div>
<h2 id="cost">What a balance costs at ${e(pctTxt(apr))}</h2>
<p class="note">The minimum payment is assumed to be the month’s interest plus 1% of the balance (at least $25), a common formula, so it shrinks as the balance falls. The last column pays a fixed amount that clears the balance in about two years.</p>
<div class="table-wrap"><table><thead><tr><th>Balance</th><th class="num">First minimum payment</th><th class="num">Time to pay off</th><th class="num">Interest paying the minimum</th><th class="num">Interest paying off in 2 years</th></tr></thead><tbody>${rows}</tbody></table></div>
<p><a class="btn" href="/calculators/credit-card-payoff">Credit card payoff calculator</a> <a href="/calculators/debt-consolidation">Would a consolidation loan save money?</a></p>
<h2 id="history">Credit card rates since 2000</h2>
${chart}
${faqBlock(faq)}
<p class="note">${G19} See also <a href="/personal-loan-rates">personal loan rates</a> and <a href="/auto-loan-rates">auto loan rates</a>.</p>`;
  return html(page({
    title: `Credit Card Interest Rates Today: Average APR ${pctTxt(apr)} (${month(cc.date)}) | ${SITE_NAME}`,
    description: `The average credit card APR is ${pctTxt(apr)} for accounts charged interest (Federal Reserve, ${month(cc.date)}). What balances cost at that rate, history since 2000, and how to pay less.`,
    canonical: `${origin}/credit-card-interest-rates`, path: '/credit-card-interest-rates', body, jsonld: faqLd(faq),
  }), { maxAge: 3600 });
}

// GET /personal-loan-rates
export async function personal({ env, request }) {
  const origin = new URL(request.url).origin;
  let R, obs;
  try { [R, obs] = await load(env, ['TERMCBPER24NS', 'TERMCBCCINTNS']); } catch (err) { return unavailable('Personal loan rates', '/personal-loan-rates'); }
  const pl = R.TERMCBPER24NS || {}, cc = R.TERMCBCCINTNS || {};
  const rate = +pl.value;
  const amounts = [5000, 10000, 15000, 20000, 30000, 50000];
  const rows = amounts.map((a) => `<tr><td>${usd(a)}</td><td class="num">${usd(payment(a, rate, 2))}</td><td class="num">${usd(payment(a, rate, 3))}</td><td class="num">${usd(payment(a, rate, 5))}</td><td class="num">${usd(payment(a, rate, 3) * 36 - a)}</td></tr>`).join('');
  const lede = `Banks charged an average of ${pctTxt(rate)} on 24-month personal loans in ${e(month(pl.date))}, according to the Federal Reserve, compared with ${pctTxt(pl.year_ago)} a year earlier. That is ${(cc.value - rate).toFixed(1)} points below the average credit card rate of ${pctTxt(cc.value)}, which is why personal loans are often used to pay off card balances.`;
  const chart = lineChart([{ name: '24-month personal loan', points: obs.TERMCBPER24NS || [] }, { name: 'Credit card (paying interest)', points: obs.TERMCBCCINTNS || [] }], { label: 'Average personal loan and credit card rates' });
  const faq = [
    ['What is a good personal loan rate?', `Anything below the bank average of ${pctTxt(rate)} is better than typical. Borrowers with excellent credit can get less; online lenders and borrowers with weaker credit often see 15% to 36%.`],
    ['Is a personal loan cheaper than a credit card?', `Usually. The average card rate is ${pctTxt(cc.value)} against ${pctTxt(rate)} for a bank personal loan. Watch for origination fees of 1% to 10%, which raise the true cost.`],
    ['How much is the payment on a $10,000 personal loan?', `About ${usd(payment(10000, rate, 3))} a month over three years at ${pctTxt(rate)}, or ${usd(payment(10000, rate, 5))} over five years.`],
  ];
  const body = `<h1>Personal loan rates today: bank average ${e(pctTxt(rate))}</h1>
<p class="lede">${lede}</p>
<div class="stat-row">${stat('24-month personal loan', pctTxt(rate), month(pl.date))}${stat('A year ago', pctTxt(pl.year_ago), '')}${stat('Credit card APR', pctTxt(cc.value), 'accounts paying interest')}${stat('Prime rate', pctTxt(R.DPRIME && R.DPRIME.value), '')}</div>
<h2 id="payments">Monthly payment at ${e(pctTxt(rate))}</h2>
<div class="table-wrap"><table><thead><tr><th>Loan</th><th class="num">2 years</th><th class="num">3 years</th><th class="num">5 years</th><th class="num">Interest, 3 years</th></tr></thead><tbody>${rows}</tbody></table></div>
<p><a class="btn" href="/calculators/personal-loan">Personal loan calculator</a> <a href="/calculators/debt-consolidation">Debt consolidation calculator</a></p>
<h2 id="history">Personal loan rates vs. credit cards since 2000</h2>
${chart}
${faqBlock(faq)}
<p class="note">${G19}</p>`;
  return html(page({
    title: `Personal Loan Rates Today: Average ${pctTxt(rate)} (${month(pl.date)}) and Monthly Payments | ${SITE_NAME}`,
    description: `Average 24-month personal loan rate at banks: ${pctTxt(rate)} (Federal Reserve, ${month(pl.date)}). Monthly payments for $5,000 to $50,000 and how it compares with credit cards.`,
    canonical: `${origin}/personal-loan-rates`, path: '/personal-loan-rates', body, jsonld: faqLd(faq),
  }), { maxAge: 3600 });
}

// GET /auto-loan-rates
export async function auto({ env, request }) {
  const origin = new URL(request.url).origin;
  let R, obs;
  try { [R, obs] = await load(env, ['RIFLPBCIANM60NM', 'TERMCBAUTO48NS']); } catch (err) { return unavailable('Auto loan rates', '/auto-loan-rates'); }
  const r60 = R.RIFLPBCIANM60NM || {}, r72 = R.RIFLPBCIANM72NM || {}, r48 = R.TERMCBAUTO48NS || {};
  const prices = [20000, 30000, 40000, 50000, 60000];
  const rows = prices.map((p) => `<tr><td>${usd(p)}</td><td class="num">${usd(payment(p, r48.value, 4))}</td><td class="num">${usd(payment(p, r60.value, 5))}</td><td class="num">${usd(payment(p, r72.value, 6))}</td><td class="num">${usd(payment(p, r60.value, 5) * 60 - p)}</td></tr>`).join('');
  const lede = `Banks charged an average of ${pctTxt(r60.value)} on 60-month new-car loans in ${e(month(r60.date))}, ${pctTxt(r72.value)} on 72-month loans and ${pctTxt(r48.value)} on 48-month loans, according to the Federal Reserve. A year earlier the 60-month average was ${pctTxt(r60.year_ago)}.`;
  const chart = lineChart([{ name: '60-month new car', points: obs.RIFLPBCIANM60NM || [] }, { name: '48-month new car', points: obs.TERMCBAUTO48NS || [] }], { label: 'Average new car loan rates at banks' });
  const faq = [
    ['What is the average car loan interest rate?', `${pctTxt(r60.value)} for a 60-month new-car loan at banks in ${month(r60.date)}. Used-car loans and borrowers with lower credit scores pay more; automaker financing promotions can be much lower.`],
    ['Is a longer car loan a bad idea?', `It lowers the payment but costs more interest and can leave you owing more than the car is worth. On $40,000, a 72-month loan at ${pctTxt(r72.value)} costs ${usd(payment(40000, r72.value, 6) * 72 - 40000)} in interest versus ${usd(payment(40000, r48.value, 4) * 48 - 40000)} over 48 months.`],
  ];
  const body = `<h1>Auto loan rates today: 60-month average ${e(pctTxt(r60.value))}</h1>
<p class="lede">${lede}</p>
<div class="stat-row">${stat('60-month new car', pctTxt(r60.value), month(r60.date))}${stat('72-month new car', pctTxt(r72.value), '')}${stat('48-month new car', pctTxt(r48.value), '')}${stat('Prime rate', pctTxt(R.DPRIME && R.DPRIME.value), '')}</div>
<h2 id="payments">Monthly payment by loan amount</h2>
<div class="table-wrap"><table><thead><tr><th>Amount financed</th><th class="num">48 mo at ${e(pctTxt(r48.value))}</th><th class="num">60 mo at ${e(pctTxt(r60.value))}</th><th class="num">72 mo at ${e(pctTxt(r72.value))}</th><th class="num">Interest, 60 mo</th></tr></thead><tbody>${rows}</tbody></table></div>
<p><a class="btn" href="/calculators/auto-loan">Auto loan calculator</a></p>
<h2 id="history">New car loan rates since 2000</h2>
${chart}
${faqBlock(faq)}
<p class="note">${G19}</p>`;
  return html(page({
    title: `Auto Loan Rates Today: ${pctTxt(r60.value)} Average for 60 Months (${month(r60.date)}) | ${SITE_NAME}`,
    description: `Average new car loan rates at banks: 48-month ${pctTxt(r48.value)}, 60-month ${pctTxt(r60.value)}, 72-month ${pctTxt(r72.value)} (Federal Reserve). Monthly payments by loan amount and rate history.`,
    canonical: `${origin}/auto-loan-rates`, path: '/auto-loan-rates', body, jsonld: faqLd(faq),
  }), { maxAge: 3600 });
}
