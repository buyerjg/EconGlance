import { escapeHtml as e } from './_lib.js';
import { page, html, SITE_NAME } from './_layout.js';
import { PD } from './y2027.js';

const usd = (v, d = 2) => '$' + (+v).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
const usd0 = (v) => '$' + Math.round(v).toLocaleString('en-US');
// 2027 Medicare amounts from the CMS fact sheet of Nov. 17, 2026 (CMS-8094-N and related notices). IRMAA uses 2025 MAGI.
export const M = {
  year: 2027, incomeYear: 2025,
  b: 209.40, bPrev: 202.90, bDed: 292, bDedPrev: 283,
  aDed: 1776, aDedPrev: 1736, aCoins61: 444, aLifetime: 888, snf: 222, aPrem30: 328, aPremFull: 597,
  // [single upper bound, joint upper bound, total Part B premium, Part D IRMAA]; last tier has no upper bound.
  tiers: [[112000, 224000, 209.40, 0], [141000, 282000, 293.10, 15.40], [177000, 354000, 418.80, 39.70], [212000, 424000, 544.40, 64.00], [499999, 749999, 670.00, 88.30], [Infinity, Infinity, 711.80, 96.40]],
  mfs: [[112000, 209.40, 0], [387999, 670.00, 88.30], [Infinity, 711.80, 96.40]],
};
const range = (lo, hi) => (lo === 0 ? `${usd0(hi)} or less` : hi === Infinity ? `${usd0(lo)} or more` : `${usd0(lo + 1)} – ${usd0(hi)}`);

// GET /medicare-costs
export async function onRequestGet({ request }) {
  const url = new URL(request.url);
  const rows = M.tiers.map(([s, j, b, d], i) => {
    const ps = i ? M.tiers[i - 1][0] : 0, pj = i ? M.tiers[i - 1][1] : 0;
    const top = i === M.tiers.length - 1;
    return `<tr><td>${top ? `${usd0(500000)} or more` : i === 4 ? `${usd0(ps + 1)} – under ${usd0(500000)}` : range(ps, s)}</td><td>${top ? `${usd0(750000)} or more` : i === 4 ? `${usd0(pj + 1)} – under ${usd0(750000)}` : range(pj, j)}</td><td class="num"><strong>${usd(b)}</strong></td><td class="num">${usd(b - M.b)}</td><td class="num">${usd(d)}</td></tr>`;
  }).join('');
  const faq = [
    [`How much is Medicare Part B in ${M.year}?`, `The standard premium is ${usd(M.b)} a month in ${M.year}, up ${usd(M.b - M.bPrev)} from ${usd(M.bPrev)} in ${M.year - 1}. The annual deductible is ${usd0(M.bDed)}. Higher-income enrollees pay more.`],
    ['What is IRMAA?', `The income-related monthly adjustment amount, a surcharge on Part B and Part D premiums for people whose modified adjusted gross income two years earlier was above ${usd0(M.tiers[0][0])} (single) or ${usd0(M.tiers[0][1])} (married filing jointly). ${M.year} premiums are based on ${M.incomeYear} tax returns.`],
    ['Can I appeal an IRMAA surcharge?', 'Yes, if your income dropped because of a life-changing event such as retirement, the death of a spouse, divorce, or loss of a pension. File Form SSA-44 with Social Security and give your more recent income.'],
    [`How much is the Medicare Part A deductible in ${M.year}?`, `${usd0(M.aDed)} for each benefit period, up from ${usd0(M.aDedPrev)}. Most people pay no Part A premium because they or a spouse worked at least 10 years.`],
  ];
  const ld = { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) };
  const body = `<h1>Medicare costs ${M.year}: Part B premium ${usd(M.b)} and IRMAA brackets</h1>
<p class="lede">The standard Medicare Part B premium rises to ${usd(M.b)} a month in ${M.year} from ${usd(M.bPrev)}, and the Part B deductible to ${usd0(M.bDed)}. People with ${M.incomeYear} income above ${usd0(M.tiers[0][0])}, or ${usd0(M.tiers[0][1])} for married couples filing jointly, pay income-related surcharges on Part B and Part D. Enter your income to see your premium.</p>
<section class="chart-box" id="calculator">
<div class="controls">
<label>${M.incomeYear} tax filing status<select id="mc-st"><option value="single">Single, head of household</option><option value="mfj">Married filing jointly</option><option value="mfs">Married filing separately</option></select></label>
<label>${M.incomeYear} modified AGI ($)<input id="mc-i" type="number" min="0" step="1000" value="120000"></label>
<label>People on Medicare in your household<select id="mc-n"><option value="1">One</option><option value="2">Two</option></select></label>
</div>
<div class="calc-result" id="mc-result">—</div>
<p class="note" id="mc-detail"></p>
</section>
<script>
(function () {
  var M = ${JSON.stringify({ ...M, tiers: M.tiers.map((t) => t.map((x) => (x === Infinity ? 1e15 : x))), mfs: M.mfs.map((t) => t.map((x) => (x === Infinity ? 1e15 : x))) })};
  var $ = function (id) { return document.getElementById(id); };
  var usd = function (v) { return '$' + v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); };
  function run() {
    var st = $('mc-st').value, inc = Math.max(0, +$('mc-i').value || 0), people = +$('mc-n').value, b, d, next = null;
    if (st === 'mfs') { var t = M.mfs.find(function (x) { return inc <= x[0]; }); b = t[1]; d = t[2]; }
    else { var k = st === 'mfj' ? 1 : 0, i = M.tiers.findIndex(function (x) { return inc <= x[k]; }); b = M.tiers[i][2]; d = M.tiers[i][3]; if (i < M.tiers.length - 1) next = M.tiers[i][k]; }
    var monthly = (b + d) * people;
    $('mc-result').textContent = usd(b) + ' a month for Part B' + (d ? ' + ' + usd(d) + ' Part D surcharge' : '');
    $('mc-detail').textContent = 'Household total: ' + usd(monthly) + ' a month, ' + usd(monthly * 12) + ' a year' + (b > M.b ? ', of which ' + usd((b - M.b + d) * people * 12) + ' a year is IRMAA' : '') + '. Part D surcharges are added to your drug plan’s own premium.' + (next ? ' The next bracket starts above $' + next.toLocaleString('en-US') + '.' : '');
  }
  document.querySelectorAll('#calculator input, #calculator select').forEach(function (el) { el.addEventListener('input', run); });
  run();
})();
</script>
<h2 id="irmaa">${M.year} IRMAA brackets (based on ${M.incomeYear} income)</h2>
<div class="table-wrap"><table><thead><tr><th>Single, head of household</th><th>Married filing jointly</th><th class="num">Part B premium / month</th><th class="num">Part B IRMAA</th><th class="num">Part D IRMAA</th></tr></thead><tbody>${rows}</tbody></table></div>
<p class="note">Married filing separately, if you lived with your spouse during the year: ${usd(M.mfs[0][1])} up to ${usd0(M.mfs[0][0])}; ${usd(M.mfs[1][1])} (Part D +${usd(M.mfs[1][2])}) above ${usd0(M.mfs[0][0])} and under ${usd0(388000)}; ${usd(M.mfs[2][1])} (Part D +${usd(M.mfs[2][2])}) at ${usd0(388000)} or more.</p>
<h2 id="cliff">One dollar over the line</h2>
<p>These brackets are steps, not slopes. A single person with ${usd0(M.tiers[0][0])} of income in ${M.incomeYear} pays no surcharge in ${M.year}. With one dollar more, it is ${usd((M.tiers[1][2] - M.b + M.tiers[1][3]) * 12)} for the year, and double that for a couple who are both on Medicare. Most people meet the line by accident:</p>
<ul>
<li><strong>It looks two years back.</strong> If you start Medicare at 65, your income at 63 sets the first premium.</li>
<li><strong>A one-time gain counts.</strong> So does a large IRA withdrawal, a move to a Roth IRA, the taxable part of a home sale and even tax-free bond interest. Money taken out of a Roth IRA does not.</li>
<li><strong>Retiring is a reason to appeal. A Roth conversion is not.</strong> The surcharge lasts one year, so a planned step over the line can still be worth it. Just do not cross by $1. Leave some room for income you did not expect in December.</li>
</ul>
<h2 id="signup">Signing up: five rules people learn too late</h2>
<ol>
<li><strong>Medicare may not start by itself.</strong> It does if you already draw Social Security at 65. If you are waiting to claim, you have to sign up yourself. The window is seven months: the month you turn 65, three before and three after. Do it before your birthday month and coverage starts that month.</li>
<li><strong>Only a current job lets you wait.</strong> The insurance has to come from work that you or your spouse still do, at an employer with 20 or more people. COBRA, a retiree plan and a marketplace plan do not count, even when they are good. After that job or its insurance ends, you have eight months for Part B and 63 days for drug coverage.</li>
<li><strong>Miss it and you pay more for as long as you have it.</strong> You can then sign up only from January through March. Part B costs 10% more for each full year you were late. Part D adds 1% of the base premium, ${usd(PD.bbp)} in ${PD.year}, for each month.</li>
<li><strong>You get one open door to Medigap.</strong> For six months after you are 65 and on Part B, no insurer can turn you down for a supplement policy or charge more because of your health. In most states they can after that.</li>
<li><strong>Stop paying into an HSA six months before you sign up.</strong> Part A can reach back up to six months, and money added in that time is taxed as an excess contribution.</li>
</ol>
<h2 id="choose">Original Medicare or Medicare Advantage?</h2>
<div class="table-wrap"><table class="playbook tw-4"><thead><tr><th></th><th>Original Medicare with Medigap</th><th>Medicare Advantage</th></tr></thead><tbody>${[['Doctors', 'Almost any in the country', 'Those in the plan’s network, mostly near home'], ['Monthly cost', 'Higher: Part B, a supplement and a drug plan', 'Lower: Part B and often nothing more'], ['When you are sick', 'Little left to pay with a full supplement. Without one, 20% of the bill and no limit', 'Copays up to a yearly limit, then nothing for covered care'], ['Extras', 'None', 'Often some dental, vision and hearing'], ['Changing your mind', 'You can move to Advantage any fall', 'You can go back, but a Medigap insurer may turn you down']].map(([a, b, c]) => `<tr><th scope="row">${a}</th><td data-l="Original with Medigap">${b}</td><td data-l="Advantage">${c}</td></tr>`).join('')}</tbody></table></div>
<p>The last line is the one to think about. Starting with a supplement keeps both doors open. Starting with Advantage is cheaper while you are healthy, but the way back may be closed by the time you want it.</p>
<p>For drug plans, compare the year’s total, premiums plus what you pay at the pharmacy, for the drugs you take. When the researcher Wade Pfau priced one list of prescriptions across 30 plans, the plan with the lowest premium cost about twice as much in all as the cheapest one. The yearly cap on drug costs, ${usd0(PD.cap)} in ${PD.year}, has made the gap smaller since then. Plans change every year, so check again each fall between October 15 and December 7. See <a href="/medicare-part-d-costs">Part D in ${PD.year}</a>.</p>
<p>Medicare does not pay for long-term care: help with bathing, dressing or eating, at home or in a nursing home. It covers at most 100 days of skilled nursing after a hospital stay.</p>
<h2 id="parts">Other Medicare costs in ${M.year}</h2>
<div class="table-wrap"><table class="narrow-table wide"><thead><tr><th></th><th class="num">${M.year}</th><th class="num">${M.year - 1}</th></tr></thead><tbody>
<tr><td>Part B standard premium (monthly)</td><td class="num">${usd(M.b)}</td><td class="num">${usd(M.bPrev)}</td></tr>
<tr><td>Part B deductible (yearly)</td><td class="num">${usd0(M.bDed)}</td><td class="num">${usd0(M.bDedPrev)}</td></tr>
<tr><td>Part D deductible, at most (yearly)</td><td class="num">${usd0(PD.ded)}</td><td class="num">${usd0(PD.dedPrev)}</td></tr>
<tr><td>Part D limit on what you pay for drugs (yearly)</td><td class="num">${usd0(PD.cap)}</td><td class="num">${usd0(PD.capPrev)}</td></tr>
<tr><td>Part A hospital deductible (per benefit period)</td><td class="num">${usd0(M.aDed)}</td><td class="num">${usd0(M.aDedPrev)}</td></tr>
<tr><td>Part A coinsurance, hospital days 61–90</td><td class="num">${usd0(M.aCoins61)}/day</td><td class="num"></td></tr>
<tr><td>Lifetime reserve days</td><td class="num">${usd0(M.aLifetime)}/day</td><td class="num"></td></tr>
<tr><td>Skilled nursing facility, days 21–100</td><td class="num">${usd0(M.snf)}/day</td><td class="num"></td></tr>
<tr><td>Part A premium, 30–39 work quarters</td><td class="num">${usd0(M.aPrem30)}/mo</td><td class="num"></td></tr>
<tr><td>Part A premium, under 30 quarters</td><td class="num">${usd0(M.aPremFull)}/mo</td><td class="num"></td></tr>
</tbody></table></div>
<h2 id="faq">Questions</h2>
<div class="faq">${faq.map(([q, a]) => `<h3>${e(q)}</h3><p>${e(a)}</p>`).join('')}</div>
<p>Related: <a href="/social-security-cola">Social Security COLA</a> · <a href="/retirement-calculator">retirement calculator</a> · <a href="/health-insurance">ACA health insurance costs</a></p>
<p class="note">Source: Centers for Medicare &amp; Medicaid Services, “${M.year} Medicare Parts A &amp; B Premiums and Deductibles” fact sheet and Federal Register notices, November 17, 2026. Most people with Social Security have the Part B premium deducted from their benefit; a hold-harmless rule can limit increases for some low-income beneficiaries. Sign-up rules: <a href="https://www.medicare.gov/basics/get-started-with-medicare/sign-up/when-does-medicare-coverage-start" rel="noopener">Medicare.gov</a>. The five rules and the comparison draw on Retirement Planning Guidebook by Wade D. Pfau (Retirement Researcher Media, 2021), chapter 7, updated to today’s rules.</p>`;
  return html(page({
    title: `Medicare Costs ${M.year}: Part B Premium ${usd(M.b)}, Deductible and IRMAA Brackets | ${SITE_NAME}`,
    description: `${M.year} Medicare Part B premium (${usd(M.b)}), deductible (${usd0(M.bDed)}), Part A costs and IRMAA brackets, with a calculator for your premium based on ${M.incomeYear} income.`,
    canonical: `${url.origin}/medicare-costs`, path: '/medicare-costs', body, jsonld: ld,
  }), { maxAge: 86400 });
}
