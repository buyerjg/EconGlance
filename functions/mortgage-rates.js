import { rpc, escapeHtml as e } from './_lib.js';
import { page, html, SITE_NAME } from './_layout.js';
import { lineChart } from './_svg.js';
import { payment, usd, pctTxt, ptsTxt, AMOUNTS, shortAmount, weekText } from './_rates.js';

// GET /mortgage-rates — this week's average mortgage rates, history and what they mean for payments.
export async function onRequestGet({ env, request }) {
  const origin = new URL(request.url).origin;
  let R, obs;
  try {
    [R, obs] = await Promise.all([
      rpc(env, 'tt_rates'),
      rpc(env, 'tt_obs', { p_ids: ['MORTGAGE30US', 'MORTGAGE15US', 'DGS10'], p_start: '1971-01-01', p_monthly: true }),
    ]);
  } catch (err) {
    return html(page({ title: `Mortgage rates | ${SITE_NAME}`, description: '', path: '/mortgage-rates', body: '<h1>Mortgage rates</h1><p class="note">This page is temporarily unavailable. Try again in a few minutes.</p>' }), { status: 503, maxAge: 0 });
  }
  const m30 = R.MORTGAGE30US || {}, m15 = R.MORTGAGE15US || {}, t10 = R.DGS10 || {}, fed = R.DFEDTARU || {};
  const wk = m30.value - m30.week_ago, yr = m30.value - m30.year_ago;
  const spread = m30.value - t10.value;
  const dir = wk > 0.005 ? `up ${wk.toFixed(2)} points` : wk < -0.005 ? `down ${Math.abs(wk).toFixed(2)} points` : 'unchanged';
  const lede = `The average 30-year fixed mortgage rate was ${pctTxt(m30.value)} in the week ending ${e(weekText(m30.date))}, ${dir} from the week before and ${yr >= 0 ? 'up' : 'down'} ${Math.abs(yr).toFixed(2)} points from a year ago. The 15-year fixed averaged ${pctTxt(m15.value)}.`;

  const stats = [
    ['30-year fixed', pctTxt(m30.value), `${ptsTxt(wk)} on the week`],
    ['15-year fixed', pctTxt(m15.value), `${ptsTxt(m15.value - m15.week_ago)} on the week`],
    ['52-week range (30-yr)', `${pctTxt(m30.lo52)}–${pctTxt(m30.hi52)}`, ''],
    ['10-year Treasury', pctTxt(t10.value), `30-yr mortgage is ${spread.toFixed(2)} pts above`],
  ].map(([l, v, s]) => `<div class="stat"><div class="stat-label">${e(l)}</div><div class="stat-value">${e(v)}</div>${s ? `<div class="stat-sub">${e(s)}</div>` : ''}</div>`).join('');

  const since = (d) => (obs.MORTGAGE30US || []).filter((p) => p[0] >= d);
  const chart = lineChart([
    { name: '30-year fixed', points: obs.MORTGAGE30US || [] },
    { name: '15-year fixed', points: obs.MORTGAGE15US || [] },
  ], { label: 'Average US mortgage rates since 1971' });
  const recent = lineChart([
    { name: '30-year fixed', points: since(new Date(Date.now() - 5 * 365 * 864e5).toISOString().slice(0, 10)) },
    { name: '10-year Treasury', points: (obs.DGS10 || []).filter((p) => p[0] >= new Date(Date.now() - 5 * 365 * 864e5).toISOString().slice(0, 10)) },
  ], { label: '30-year mortgage rate and 10-year Treasury yield, last 5 years' });

  const pick = [200000, 300000, 400000, 500000, 750000, 1000000];
  const payRows = pick.map((a) => `<tr><td><a href="/mortgage/${a}">${e(shortAmount(a))}</a></td><td class="num">${usd(payment(a, m30.value, 30))}</td><td class="num">${usd(payment(a, m15.value, 15))}</td><td class="num">${usd(payment(a, m30.value, 30) * 360 - a)}</td></tr>`).join('');

  const hist = obs.MORTGAGE30US || [];
  const peak = hist.reduce((a, p) => (p[1] > a[1] ? p : a), ['', -1]);
  const low = hist.reduce((a, p) => (p[1] < a[1] ? p : a), ['', 99]);
  const yr0 = (d) => String(d).slice(0, 4);

  const faq = [
    ['What is the average mortgage rate today?', `For the week ending ${weekText(m30.date)}, Freddie Mac’s survey put the average 30-year fixed rate at ${pctTxt(m30.value)} and the 15-year fixed at ${pctTxt(m15.value)}. Your own rate depends on your credit score, down payment, loan size and points.`],
    ['How often do mortgage rates update?', 'Freddie Mac publishes its Primary Mortgage Market Survey every Thursday at noon Eastern time, averaging applications from the prior Thursday to Wednesday. This page updates the same day.'],
    ['Why do mortgage rates follow the 10-year Treasury?', `Lenders price 30-year mortgages off long-term bond yields because most mortgages are refinanced or sold within about ten years. Today the 30-year rate is ${spread.toFixed(2)} points above the 10-year Treasury yield.`],
    ['Does the Fed set mortgage rates?', `No. The Fed sets a short-term rate (upper bound ${pctTxt(fed.value)}). Mortgage rates move with long-term bond yields, which reflect expected inflation and growth, so they can rise even when the Fed cuts.`],
    ['What was the highest mortgage rate ever?', `In the data since 1971, the monthly average peaked at ${pctTxt(peak[1])} in ${yr0(peak[0])}. The low was ${pctTxt(low[1])} in ${yr0(low[0])}.`],
  ];
  const ld = { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) };

  const body = `<h1>Mortgage rates today: 30-year at ${e(pctTxt(m30.value))}, 15-year at ${e(pctTxt(m15.value))}</h1>
<p class="lede">${lede}</p>
<div class="stat-row">${stats}</div>
<h2 id="payments">What today’s rates mean for your payment</h2>
<p class="note">Principal and interest at this week’s average rates. Taxes, insurance and PMI are extra. <a href="/calculators/mortgage?rate=${m30.value}">Try your own numbers</a>.</p>
<div class="table-wrap"><table class="narrow-table wide"><thead><tr><th>Loan</th><th class="num">30-year at ${e(pctTxt(m30.value))}</th><th class="num">15-year at ${e(pctTxt(m15.value))}</th><th class="num">Total interest, 30-yr</th></tr></thead><tbody>${payRows}</tbody></table></div>
<p class="note">Other loan sizes: ${AMOUNTS.filter((a) => a % 100000 === 0 && a <= 1500000).map((a) => `<a href="/mortgage/${a}">${shortAmount(a)}</a>`).join(' · ')}</p>
<h2 id="trend">Mortgage rates vs. the 10-year Treasury</h2>
${recent}
<h2 id="history">Mortgage rates since 1971</h2>
${chart}
<p class="note">Monthly averages of Freddie Mac’s weekly survey. The 15-year series starts in 1991.</p>
<h2 id="faq">Questions</h2>
<div class="faq">${faq.map(([q, a]) => `<h3>${e(q)}</h3><p>${e(a)}</p>`).join('')}</div>
<p class="note">Source: Freddie Mac Primary Mortgage Market Survey®, via FRED; Treasury yields from the U.S. Treasury. Rates are national averages for well-qualified borrowers, not offers. See also <a href="/treasury-yields">Treasury yields today</a>, <a href="/cd-rates">CD rates</a>, <a href="/home-prices">home prices by state</a>, <a href="/calculators/home-equity">home equity calculator</a> and <a href="/indicator/MORTGAGE30US">the full 30-year series</a>.</p>`;

  return html(page({
    title: `Mortgage Rates Today: 30-Year ${pctTxt(m30.value)}, 15-Year ${pctTxt(m15.value)} (${weekText(m30.date)}) | ${SITE_NAME}`,
    description: `Average US mortgage rates this week: 30-year fixed ${pctTxt(m30.value)}, 15-year fixed ${pctTxt(m15.value)}. Weekly change, history since 1971 and monthly payments at today's rates.`,
    canonical: `${origin}/mortgage-rates`, path: '/mortgage-rates', body, jsonld: ld,
  }), { maxAge: 3600 });
}
