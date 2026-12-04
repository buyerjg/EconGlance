import { rpc, escapeHtml as e } from '../_lib.js';
import { page, html, SITE_NAME } from '../_layout.js';
import { payment, usd, pctTxt, AMOUNTS, amountWords, shortAmount, rateGrid, weekText } from '../_rates.js';

// GET /mortgage/400000 — the monthly payment on a $400,000 mortgage at today's and nearby rates.
export async function onRequestGet({ env, params, request }) {
  const origin = new URL(request.url).origin;
  const a = Number(String(params.amount || '').replace(/[^0-9]/g, ''));
  if (!a || a < 10000 || a > 10000000) return Response.redirect(`${origin}/mortgage-rates`, 302);
  if (!AMOUNTS.includes(a)) {
    const near = AMOUNTS.reduce((b, x) => (Math.abs(x - a) < Math.abs(b - a) ? x : b), AMOUNTS[0]);
    return Response.redirect(`${origin}/mortgage/${near}`, 301);
  }
  let R;
  try { R = await rpc(env, 'tt_rates'); } catch (err) { R = {}; }
  const m30 = (R.MORTGAGE30US || {}).value || 6.5, m15 = (R.MORTGAGE15US || {}).value || 5.75;
  const asOf = (R.MORTGAGE30US || {}).date;
  const p30 = payment(a, m30, 30), p15 = payment(a, m15, 15);
  const words = amountWords(a);
  const income = (p30 * 1.25) / 0.28 * 12; // payment plus ~25% for taxes/insurance, at 28% of gross income

  const grid = rateGrid(m30).map((r) => {
    const cur = Math.abs(r - Math.round(m30 * 4) / 4) < 1e-9;
    return `<tr${cur ? ' class="changed"' : ''}><td class="num">${r.toFixed(2)}%</td><td class="num">${usd(payment(a, r, 30))}</td><td class="num">${usd(payment(a, r, 20))}</td><td class="num">${usd(payment(a, r, 15))}</td><td class="num">${usd(payment(a, r, 30) * 360 - a)}</td></tr>`;
  }).join('');

  // first-year split and balance after 5 and 10 years at today's 30-year rate
  const r = m30 / 100 / 12;
  let bal = a, int1 = 0;
  const balAt = {};
  for (let i = 1; i <= 120; i++) { const it = bal * r; if (i <= 12) int1 += it; bal -= p30 - it; if (i === 60 || i === 120) balAt[i] = bal; }

  const i = AMOUNTS.indexOf(a);
  const nearby = AMOUNTS.slice(Math.max(0, i - 4), i + 5).filter((x) => x !== a).map((x) => `<a href="/mortgage/${x}">${shortAmount(x)}</a>`).join(' · ');
  const faq = [
    [`What is the monthly payment on a ${words} mortgage?`, `At this week’s average 30-year fixed rate of ${pctTxt(m30)}, principal and interest come to about ${usd(p30)} a month. On a 15-year loan at ${pctTxt(m15)} it is about ${usd(p15)}. Property taxes, insurance and any PMI are extra.`],
    [`How much income do I need for a ${words} mortgage?`, `A common guideline keeps housing costs under 28% of gross income. With taxes and insurance adding roughly a quarter to the payment, that points to about ${usd(Math.round(income / 1000) * 1000)} a year. Lenders also look at your other debts.`],
    [`How much interest will I pay on a ${words} mortgage?`, `About ${usd(p30 * 360 - a)} over 30 years at ${pctTxt(m30)}, or ${usd(p15 * 180 - a)} over 15 years at ${pctTxt(m15)}, if you keep the loan to the end.`],
  ];
  const ld = { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.map(([q, ans]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: ans } })) };

  const body = `<p class="crumbs"><a href="/mortgage-rates">Mortgage rates</a> · ${e(shortAmount(a))} mortgage</p>
<h1>${e(words)} mortgage: ${e(usd(p30))} a month at today’s rates</h1>
<p class="lede">At the average 30-year fixed rate of ${pctTxt(m30)}${asOf ? ` (week ending ${e(weekText(asOf))})` : ''}, a ${e(words)} loan costs about <strong>${usd(p30)}</strong> a month in principal and interest. A 15-year loan at ${pctTxt(m15)} costs about ${usd(p15)} a month but saves ${usd(p30 * 360 - p15 * 180)} in interest.</p>
<div class="stat-row">
<div class="stat"><div class="stat-label">30-year payment</div><div class="stat-value">${usd(p30)}</div><div class="stat-sub">at ${pctTxt(m30)}</div></div>
<div class="stat"><div class="stat-label">15-year payment</div><div class="stat-value">${usd(p15)}</div><div class="stat-sub">at ${pctTxt(m15)}</div></div>
<div class="stat"><div class="stat-label">Interest in year one</div><div class="stat-value">${usd(int1)}</div><div class="stat-sub">of ${usd(p30 * 12)} paid</div></div>
<div class="stat"><div class="stat-label">Balance after 10 years</div><div class="stat-value">${usd(balAt[120])}</div><div class="stat-sub">30-year loan</div></div>
</div>
<h2 id="by-rate">Monthly payment by interest rate</h2>
<p class="note">Principal and interest only. The highlighted row is closest to this week’s average 30-year rate.</p>
<div class="table-wrap"><table><thead><tr><th class="num">Rate</th><th class="num">30-year</th><th class="num">20-year</th><th class="num">15-year</th><th class="num">Total interest (30-yr)</th></tr></thead><tbody>${grid}</tbody></table></div>
<p><a class="btn" href="/calculators/mortgage?amount=${a}&rate=${m30}">Change the numbers in the calculator</a></p>
<h2 id="faq">Questions</h2>
<div class="faq">${faq.map(([q, ans]) => `<h3>${e(q)}</h3><p>${e(ans)}</p>`).join('')}</div>
<p class="note">Other loan amounts: ${nearby}. Rates: Freddie Mac Primary Mortgage Market Survey® national averages, via FRED. Your rate depends on credit, down payment and points. Not a loan offer or financial advice.</p>`;

  return html(page({
    title: `${shortAmount(a)} Mortgage Payment: ${usd(p30)}/Month at ${pctTxt(m30)} (30-Year) | ${SITE_NAME}`,
    description: `Monthly payment on a ${words} mortgage at today's average rates: ${usd(p30)} on a 30-year at ${pctTxt(m30)}, ${usd(p15)} on a 15-year. Payments at every rate from ${rateGrid(m30)[0]}% up, plus total interest and income needed.`,
    canonical: `${origin}/mortgage/${a}`, path: `/mortgage/${a}`, body, jsonld: ld,
    crumbs: [['Home', '/'], ['Mortgage rates', '/mortgage-rates'], [`${shortAmount(a)} mortgage`, `/mortgage/${a}`]],
  }), { maxAge: 3600 });
}
