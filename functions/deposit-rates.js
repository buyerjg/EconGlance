import { rpc, escapeHtml as e } from './_lib.js';
import { page, html, SITE_NAME } from './_layout.js';
import { lineChart } from './_svg.js';
import { usd, pctTxt } from './_rates.js';
import { STATES } from './home-prices.js';
import { takeHome } from '../public/paycheck.js';

// Top state income tax rate for a single filer earning $75,000 (2026 law). States without a wage tax: 0.
const STATE_RATE = Object.fromEntries(Object.keys(STATES).map((st) => { const t = takeHome({ state: st, salary: 75000, status: 'single' }); return [st, t.noTax ? 0 : t.stateTop]; }));
const FED_RATE = 22;  // federal bracket of the same filer
// APY a bank account needs to match a Treasury yield after tax: Treasury interest skips state income tax.
const breakEven = (treasury, state, fed = FED_RATE) => treasury * (100 - fed) / (100 - fed - state);
const dir = (a, b) => (a > b ? 'up from' : a < b ? 'down from' : 'the same as');
const money = (v) => usd(Math.round(v));

// "Is my rate any good?": the visitor's rate against the average and a Treasury of the same length, after tax.
function checker(terms, { amount, rate, label }) {
  const st = Object.entries(STATES).sort((a, b) => a[1].localeCompare(b[1]));
  return `<section class="chart-box" id="check">
<div class="controls">
<label>Deposit ($)<input id="dc-a" type="number" min="0" step="500" value="${amount}"></label>
<label>${label}<input id="dc-r" type="number" min="0" step="0.01" value="${rate}"></label>
${terms.length > 1 ? `<label>Term<select id="dc-t">${terms.map((t, i) => `<option value="${i}"${t[3] === 1 ? ' selected' : ''}>${t[0]}</option>`).join('')}</select></label>` : ''}
<label>Your state<select id="dc-s"><option value="0">Choose a state</option>${st.map(([k, n]) => `<option value="${STATE_RATE[k]}">${e(n)}</option>`).join('')}</select></label>
<label>Federal bracket<select id="dc-f">${[10, 12, 22, 24, 32, 35, 37].map((b) => `<option${b === FED_RATE ? ' selected' : ''} value="${b}">${b}%</option>`).join('')}</select></label>
</div>
<div class="calc-result" id="dc-result" aria-live="polite">—</div>
<div class="table-wrap"><table class="narrow-table wide"><thead><tr><th></th><th class="num">Rate</th><th class="num">Interest</th><th class="num">After tax</th></tr></thead><tbody id="dc-rows"></tbody></table></div>
<p class="note" id="dc-note"></p>
</section>
<script>
(function () {
  var T = ${JSON.stringify(terms)}, $ = function (id) { return document.getElementById(id); };
  var usd = function (v) { return (v < 0 ? '\u2212' : '') + '$' + Math.abs(Math.round(v)).toLocaleString('en-US'); };
  function run() {
    var t = T[$('dc-t') ? +$('dc-t').value : 0], a = Math.max(0, +$('dc-a').value || 0), r = Math.max(0, +$('dc-r').value || 0), s = +$('dc-s').value, f = +$('dc-f').value, y = t[3];
    var g = function (x) { return a * Math.pow(1 + x / 100, y) - a; };
    var bank = 1 - (f + s) / 100, tre = 1 - f / 100;
    var mine = g(r) * bank, avg = g(t[1]) * bank, tr = g(t[2]) * tre, gap = tr - mine;
    $('dc-result').textContent = Math.abs(gap) < 1 ? 'Your rate matches a Treasury after tax' : gap > 0 ? 'You give up about ' + usd(gap) + ' after tax' : 'Your rate beats a Treasury by about ' + usd(-gap) + ' after tax';
    $('dc-rows').innerHTML = [['Your rate', r, g(r), mine], ['National average', t[1], g(t[1]), avg], [t[4], t[2], g(t[2]), tr]].map(function (x, i) { return '<tr' + (i ? '' : ' class="changed"') + '><td>' + x[0] + '</td><td class="num">' + x[1].toFixed(2) + '%</td><td class="num">' + usd(x[2]) + '</td><td class="num"><strong>' + usd(x[3]) + '</strong></td></tr>'; }).join('');
    $('dc-note').textContent = 'A bank rate needs to be at least ' + (t[2] * tre / bank).toFixed(2) + '% to match the Treasury' + (s ? ', because your state taxes bank interest (' + s.toFixed(2) + '% at a $75,000 salary) but not Treasury interest.' : '. Choose your state to include its income tax.');
  }
  document.querySelectorAll('#check input, #check select').forEach(function (el) { el.addEventListener('input', run); });
  run();
})();
</script>`;
}

// How much of the Fed's move over the past year reached savers.
function passThrough(fed, r, name) {
  const df = fed.value - fed.year_ago, dr = r.value - r.year_ago;
  if (!isFinite(df) || !isFinite(dr)) return '';
  if (Math.abs(df) < 0.1) return `<p>The Fed’s policy rate is where it was a year ago (upper limit ${pctTxt(fed.value)}). The average ${name} rate moved ${Math.abs(dr).toFixed(2)} points in that time.</p>`;
  const share = Math.round(dr / df * 100), up = df > 0;
  return `<p>Over the past year the Fed ${up ? 'raised' : 'cut'} its policy rate by ${Math.abs(df).toFixed(2)} points, to an upper limit of ${pctTxt(fed.value)}. The average ${name} rate went ${dr > 0 ? 'up' : dr < 0 ? 'down' : 'nowhere'}${dr ? ` ${Math.abs(dr).toFixed(2)} points` : ''}, to ${pctTxt(r.value)}. ${share > 0 ? `That is about ${share}% of the Fed’s move. ${up && share < 60 ? 'Most of the increase never reached the average saver, so waiting for your bank to raise your rate has not worked well.' : !up && share < 60 ? 'Average rates were already so low that they had little room to fall.' : 'Banks passed on most of it.'}` : 'The two moved in different directions.'}</p>`;
}
function realReturn(cpi, r, name) {
  const inf = (cpi.value / cpi.year_ago - 1) * 100;
  if (!isFinite(inf)) return '';
  const real = r.value - inf;
  return `<p>Prices rose ${inf.toFixed(1)}% in the year to ${month(cpi.date)}. At ${pctTxt(r.value)}, the average ${name} ${real < 0 ? `loses about ${Math.abs(real).toFixed(1)}% of its buying power a year, before tax` : `gains about ${real.toFixed(1)}% a year in buying power, before tax`}. See the <a href="/inflation-rate">inflation rate</a>.</p>`;
}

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
  const lede = `The average 12-month CD paid ${pctTxt(cd12.value)} APY in ${e(month(cd12.date))}, according to the FDIC, ${dir(cd12.value, cd12.year_ago)} ${pctTxt(cd12.year_ago)} a year earlier. A 1-year Treasury bill yielded ${pctTxt(t1.value)}, ${gap > 0 ? `${gap.toFixed(2)} points more than the average bank CD` : 'about the same'}. Banks that compete for deposits often pay close to Treasury yields; the national average is pulled down by banks that pay little.`;
  const chart = lineChart([{ name: '12-month CD, national average', points: obs.NDR12MCD || [] }, { name: '1-year Treasury', points: obs.DGS1 || [] }], { label: 'Average 12-month CD rate and 1-year Treasury yield' });
  const t5 = g('DGS5'), T = t1.value;
  const terms = CDS.filter((c) => c[2] && g(c[1]).value && g(c[2]).value).map(([n, id, tid, y]) => [n, g(id).value, g(tid).value, y, `${n.replace('12-month', '1-year').replace('24-month', '2-year').replace('36-month', '3-year').replace('60-month', '5-year')} Treasury`]);
  const beRows = Object.entries(STATE_RATE).sort((a, b) => b[1] - a[1]).filter(([, r]) => r > 0).slice(0, 12).map(([st, r]) => `<tr><td>${e(STATES[st])}</td><td class="num">${pctTxt(r)}</td><td class="num"><strong>${pctTxt(breakEven(T, r))}</strong></td><td class="num">${pctTxt(breakEven(t5.value, r))}</td></tr>`).join('');
  const noTax = Object.entries(STATE_RATE).filter(([, r]) => r === 0).map(([st]) => STATES[st]);
  // Leaving a 12-month CD early: simple interest earned so far minus a penalty of 3 or 6 months' interest, on $10,000.
  const mi = 10000 * T / 100 / 12;
  const exitRows = [3, 6, 9, 11].map((m) => { const n3 = mi * (m - 3), n6 = mi * (m - 6), sg = (v) => (v < 0 ? `−${money(-v)}` : money(v)); return `<tr><td>After ${m} months</td><td class="num">${money(mi * m)}</td><td class="num">${sg(n3)}</td><td class="num">${sg(n6)}</td></tr>`; }).join('');
  const ladder = [g('DGS1').value, g('DGS2').value, g('DGS3').value, t5.value];
  const spread = t5.value - T;
  const faq = [
    ['What is the average CD rate today?', `In ${month(cd12.date)} the FDIC’s national average was ${pctTxt(g('NDR3MCD').value)} for a 3-month CD, ${pctTxt(cd12.value)} for 12 months and ${pctTxt(g('NDR60MCD').value)} for 5 years.`],
    ['Why are online banks’ CD rates so much higher than the average?', 'The national rate averages every insured bank, weighted by deposits, and many large banks pay very little. Banks that want new deposits usually price CDs near Treasury yields of the same term.'],
    ['CD or Treasury bill?', `Both are very safe up to the limits: CDs are FDIC-insured to $250,000 per depositor per bank, Treasuries are backed by the US government. Treasury interest is exempt from state and local income tax. Right now a 1-year Treasury yields ${pctTxt(t1.value)} and a 5-year ${pctTxt(g('DGS5').value)}.`],
    ['What happens if I withdraw a CD early?', 'Most banks charge an early-withdrawal penalty, often a few months of interest. It can cut into your deposit if you leave soon after opening, and it is deductible on your federal tax return. Brokered CDs and Treasuries can be sold instead, at the market price.'],
  ];
  const body = `<h1>CD rates today: 12-month average ${e(pctTxt(cd12.value))}</h1>
<p class="lede">${lede}</p>
<div class="stat-row">${stat('12-month CD average', pctTxt(cd12.value), month(cd12.date))}${stat('5-year CD average', pctTxt(g('NDR60MCD').value), '')}${stat('1-year Treasury', pctTxt(t1.value), 'daily')}${stat('Fed funds (upper)', pctTxt(g('DFEDTARU').value), '')}</div>
<h2 id="is-my-rate-good">Is your CD rate any good?</h2>
<p>Enter the rate your bank offers. The Treasury line is a fair test: it is about what you can earn with no bank at all.</p>
${checker(terms, { amount: 10000, rate: 3.5, label: 'Your CD’s APY (%)' })}
<h2 id="by-term">Average CD rates by term</h2>
<div class="table-wrap"><table><thead><tr><th>Term</th><th class="num">National average</th><th class="num">A year ago</th><th class="num">Treasury, same term</th><th class="num">Interest on $10,000 (avg)</th><th class="num">Interest on $10,000 (Treasury)</th></tr></thead><tbody>${rows}</tbody></table></div>
<p><a class="btn" href="/calculators/cd">CD calculator</a> <a href="/savings-rates">Savings and money market rates</a></p>
<h2 id="history">12-month CD rate vs. 1-year Treasury</h2>
${chart}
${passThrough(g('DFEDTARU'), cd12, '12-month CD')}
${realReturn(g('CPIAUCSL'), cd12, '12-month CD')}
<h2 id="state-tax">CD or Treasury: the rate that breaks even in your state</h2>
<p>States tax CD interest but not Treasury interest. So in a high-tax state a CD has to pay more than a Treasury just to tie. These are the CD rates that match today’s Treasury yields for a single filer earning $75,000.</p>
<div class="table-wrap"><table><thead><tr><th>State</th><th class="num">State tax rate</th><th class="num">12-month CD must pay</th><th class="num">5-year CD must pay</th></tr></thead><tbody>${beRows}</tbody></table></div>
<p class="note">The 12 states with the highest rate at that income. In ${noTax.length} places with no tax on wages (${e(noTax.join(', '))}) the break-even is simply the Treasury yield: ${pctTxt(T)} for one year, ${pctTxt(t5.value)} for five. Assumes the 22% federal bracket and the standard deduction; local taxes are not included.</p>
<h2 id="early">What leaving a CD early really costs</h2>
<p>Here is a $10,000, 12-month CD at ${pctTxt(T)}, close to what competitive banks pay. The penalty is usually a set number of months of interest, and it is charged even if you have not earned that much yet, so an early exit can eat into your deposit.</p>
<div class="table-wrap"><table><thead><tr><th>You withdraw</th><th class="num">Interest earned</th><th class="num">You keep, 3-month penalty</th><th class="num">You keep, 6-month penalty</th></tr></thead><tbody>${exitRows}</tbody></table></div>
<p class="note">Simple interest, for illustration. Check your bank’s penalty before you open the account. The penalty is deductible on your federal return even if you do not itemize.</p>
<h2 id="long-or-short">Long CD, short CD or a ladder?</h2>
<p>Right now a 5-year Treasury pays ${pctTxt(t5.value)} and a 1-year pays ${pctTxt(T)}. ${Math.abs(spread) < 0.25 ? 'The two are nearly the same, so you are paid almost nothing extra for locking money up longer. What a long CD buys you is certainty: the rate stays put if rates fall.' : spread > 0 ? `You are paid ${spread.toFixed(2)} points more for committing for five years.` : `Longer terms pay ${Math.abs(spread).toFixed(2)} points less, which usually means investors expect rates to fall.`}</p>
<p>A ladder splits the difference. Put a quarter of the money in 1-, 2-, 3- and 5-year terms: at today’s Treasury yields that averages ${pctTxt(ladder.reduce((a, b) => a + b, 0) / 4)}, and a part of it comes free after one year to spend or reinvest.</p>
${faqHtml(faq)}
<p class="note">${SOURCE} State tax rates: 2026 law, from our <a href="/paycheck-calculator">paycheck calculator</a>. Inflation: Bureau of Labor Statistics. See also <a href="/treasury-yields">Treasury yields today</a>.</p>`;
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
  const lede = `The average savings account paid ${pctTxt(sav.value)} APY in ${e(month(sav.date))}, according to the FDIC. Money market accounts averaged ${pctTxt(mm.value)} and interest checking ${pctTxt(chk.value)}. A 3-month Treasury bill yielded ${pctTxt(tb.value)}, about ${tb.value && sav.value ? Math.round(tb.value / sav.value) : '—'} times as much. High-yield accounts tend to track it.`;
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
<h2 id="is-my-rate-good">What your savings account is costing you</h2>
<p>Find the rate on your last statement and enter it here with your balance. The result is for one year.</p>
${checker([['1 year', sav.value, tb.value, 1, '3-month Treasury']], { amount: 25000, rate: sav.value, label: 'Your account’s APY (%)' })}
<h2 id="interest">Interest earned in one year</h2>
<div class="table-wrap"><table class="narrow-table wide"><thead><tr><th>Balance</th><th class="num">Savings avg (${pctTxt(sav.value)})</th><th class="num">Money market avg (${pctTxt(mm.value)})</th><th class="num">3-month Treasury (${pctTxt(tb.value)})</th></tr></thead><tbody>${rows}</tbody></table></div>
<p><a class="btn" href="/calculators/savings-goal">Savings goal calculator</a> <a href="/cd-rates">CD rates by term</a></p>
<h2 id="history">Savings rates vs. Treasury bills since 2021</h2>
${chart}
${passThrough(fed, sav, 'savings')}
${realReturn(g('CPIAUCSL'), sav, 'savings account')}
<h2 id="where">Where to keep cash</h2>
<div class="table-wrap"><table><thead><tr><th>Option</th><th>Typical rate now</th><th>Protection</th><th>State income tax</th><th>Getting your money</th></tr></thead><tbody>
<tr><td>Savings at a large branch bank</td><td>Often near the ${pctTxt(sav.value)} average or below</td><td>FDIC, $250,000 per depositor, per bank</td><td>Taxed</td><td>Same day</td></tr>
<tr><td>High-yield savings account</td><td>Tends to follow the Fed’s rate; compare with ${pctTxt(tb.value)}</td><td>FDIC, same limit</td><td>Taxed</td><td>Transfer, usually 1 to 3 business days</td></tr>
<tr><td>Money market fund</td><td>Close to Treasury bills, minus the fund’s fee</td><td>Not FDIC-insured</td><td>Partly exempt if the fund holds Treasuries</td><td>Usually next business day</td></tr>
<tr><td>Treasury bill</td><td>${pctTxt(tb.value)} for 3 months</td><td>US government</td><td>Exempt</td><td>At maturity, or sell early at the market price</td></tr>
<tr><td><a href="/cd-rates">CD</a></td><td>${pctTxt(g('NDR12MCD').value)} average for 12 months; competitive banks pay far more</td><td>FDIC, same limit</td><td>Taxed</td><td>At maturity, or pay a penalty</td></tr>
</tbody></table></div>
<h2 id="switch">Before you switch banks</h2>
<ul>
<li><strong>Check whether the rate is a teaser.</strong> Some accounts pay a high rate for a few months or only up to a set balance.</li>
<li><strong>Check the conditions.</strong> Direct deposit, a minimum balance or a monthly fee can wipe out the gain.</li>
<li><strong>Confirm the insurance.</strong> Look the bank up in the FDIC’s BankFind tool. With a fintech app, ask which bank holds the money.</li>
<li><strong>Expect the rate to move.</strong> A savings rate can change any day. If you want it fixed, compare <a href="/cd-rates">CD rates</a> or <a href="/treasury-yields">Treasury yields</a>.</li>
</ul>
${faqHtml(faq)}
<p class="note">${SOURCE}</p>`;
  return html(page({
    title: `Savings Account Interest Rates Today: National Average ${pctTxt(sav.value)} (${month(sav.date)}) | ${SITE_NAME}`,
    description: `Average savings rate ${pctTxt(sav.value)}, money market ${pctTxt(mm.value)} and checking ${pctTxt(chk.value)} from the FDIC, compared with Treasury bills at ${pctTxt(tb.value)}, and what your balance earns.`,
    canonical: `${origin}/savings-rates`, path: '/savings-rates', body, jsonld: faqLd(faq),
  }), { maxAge: 3600 });
}
