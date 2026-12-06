import { escapeHtml as e } from './_lib.js';
import { page, html, SITE_NAME } from './_layout.js';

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
<h2 id="parts">Other Medicare costs in ${M.year}</h2>
<div class="table-wrap"><table class="narrow-table wide"><thead><tr><th></th><th class="num">${M.year}</th><th class="num">${M.year - 1}</th></tr></thead><tbody>
<tr><td>Part B standard premium (monthly)</td><td class="num">${usd(M.b)}</td><td class="num">${usd(M.bPrev)}</td></tr>
<tr><td>Part B deductible (yearly)</td><td class="num">${usd0(M.bDed)}</td><td class="num">${usd0(M.bDedPrev)}</td></tr>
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
<p class="note">Source: Centers for Medicare &amp; Medicaid Services, “${M.year} Medicare Parts A &amp; B Premiums and Deductibles” fact sheet and Federal Register notices, November 17, 2026. Most people with Social Security have the Part B premium deducted from their benefit; a hold-harmless rule can limit increases for some low-income beneficiaries.</p>`;
  return html(page({
    title: `Medicare Costs ${M.year}: Part B Premium ${usd(M.b)}, Deductible and IRMAA Brackets | ${SITE_NAME}`,
    description: `${M.year} Medicare Part B premium (${usd(M.b)}), deductible (${usd0(M.bDed)}), Part A costs and IRMAA brackets, with a calculator for your premium based on ${M.incomeYear} income.`,
    canonical: `${url.origin}/medicare-costs`, path: '/medicare-costs', body, jsonld: ld,
  }), { maxAge: 86400 });
}
