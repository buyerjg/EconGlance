import { escapeHtml as e } from './_lib.js';
import { page, html, SITE_NAME } from './_layout.js';

const usd = (v) => '$' + Math.round(v).toLocaleString('en-US');
const TIERS = [[25000, 10], [50000, 15], [100000, 20], [Infinity, 25]];
const rapPct = (agi) => (agi <= 10000 ? 0 : Math.min(10, Math.ceil((agi - 10000) / 10000)));
const rapMonthly = (agi, deps) => Math.max(10, (agi <= 10000 ? 120 : agi * rapPct(agi) / 100) / 12 - 50 * deps);

// GET /student-loan-calculator
export async function onRequestGet({ request }) {
  const url = new URL(request.url);
  const rapRows = [10000, 20000, 30000, 40000, 50000, 60000, 75000, 90000, 100000, 125000].map((a) => `<tr><td>${usd(a)}</td><td class="num">${a <= 10000 ? '$10 minimum' : rapPct(a) + '%'}</td><td class="num">${usd(rapMonthly(a, 0))}</td><td class="num">${usd(rapMonthly(a, 1))}</td><td class="num">${usd(rapMonthly(a, 2))}</td></tr>`).join('');
  const faq = [
    ['How is the RAP payment calculated?', 'Take a percentage of your adjusted gross income, from 1% for AGI between $10,000 and $20,000 rising one point per $10,000 to 10% above $100,000, divide by 12, and subtract $50 for each dependent. The minimum payment is $10 a month; with AGI of $10,000 or less you pay $10.'],
    ['What happens to unpaid interest under RAP?', 'If your payment does not cover the month’s interest, the unpaid interest is waived. If your payment reduces principal by less than $50, the government adds a matching principal reduction of up to $50, so the balance goes down every month you pay on time.'],
    ['When is the balance forgiven under RAP?', 'Any remaining balance is forgiven after 360 qualifying monthly payments (30 years). Public Service Loan Forgiveness still applies after 10 years of qualifying public-service employment.'],
    ['Who has to use the new plans?', 'Anyone with a federal Direct Loan disbursed on or after July 1, 2026 can choose only the Tiered Standard plan or RAP, and that applies to all their Direct Loans. Borrowers with only older loans keep access to the existing plans, though most older income-driven plans close to new enrollment.'],
  ];
  const ld = { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) };
  const body = `<h1>Student loan repayment calculator: RAP vs. standard plans</h1>
<p class="lede">Federal student loan borrowers with new loans since July 1, 2026 choose between the income-based Repayment Assistance Plan (RAP) and the Tiered Standard plan, which sets a fixed term of 10 to 25 years by balance. Compare your monthly payment, total cost and time to payoff under each.</p>
<section class="chart-box" id="calculator">
<div class="controls">
<label>Federal loan balance ($)<input id="sl-b" type="number" min="0" step="1000" value="35000"></label>
<label>Average interest rate (%)<input id="sl-r" type="number" min="0" max="15" step="0.05" value="6.5"></label>
<label>Adjusted gross income ($)<input id="sl-i" type="number" min="0" step="1000" value="55000"></label>
<label>Dependents on your tax return<input id="sl-d" type="number" min="0" max="10" value="0"></label>
<label>Expected yearly raise (%)<input id="sl-g" type="number" min="0" max="10" step="0.5" value="3"></label>
</div>
<div class="calc-result" id="sl-result">—</div>
<p class="note" id="sl-detail"></p>
<div class="table-wrap"><table class="narrow-table wide"><thead><tr><th>Plan</th><th class="num">First payment</th><th class="num">Time</th><th class="num">Total paid</th><th class="num">Forgiven</th></tr></thead><tbody id="sl-rows"></tbody></table></div>
</section>
<script>
(function () {
  var T = ${JSON.stringify(TIERS.map(([h, y]) => [h === Infinity ? 1e15 : h, y]))};
  var $ = function (id) { return document.getElementById(id); };
  var n = function (id) { return Math.max(0, +$(id).value || 0); };
  var usd = function (v) { return '$' + Math.round(v).toLocaleString('en-US'); };
  function pct(agi) { return agi <= 10000 ? 0 : Math.min(10, Math.ceil((agi - 10000) / 10000)); }
  function rapPay(agi, d) { return Math.max(10, (agi <= 10000 ? 120 : agi * pct(agi) / 100) / 12 - 50 * d); }
  function fixed(b, r, yrs) { var m = yrs * 12, i = r / 1200; return i ? b * i / (1 - Math.pow(1 + i, -m)) : b / m; }
  function yrs(m) { var y = Math.floor(m / 12), mo = m % 12; return y + ' yr' + (mo ? ' ' + mo + ' mo' : ''); }
  function rap(b, r, agi, d, g) {
    var bal = b, paid = 0, m = 0, first = rapPay(agi, d), pay = first;
    while (bal > 0.5 && m < 360) {
      if (m && m % 12 === 0) { agi *= 1 + g / 100; pay = rapPay(agi, d); }
      var interest = bal * r / 1200, p = Math.min(pay, bal + interest);
      var toPrin = Math.max(0, p - interest);
      var match = Math.max(0, Math.min(50, p) - toPrin);
      bal = Math.max(0, bal - toPrin - match);
      paid += p; m++;
    }
    return { first: first, m: m, paid: paid, forgiven: bal };
  }
  function run() {
    var b = n('sl-b'), r = n('sl-r'), agi = n('sl-i'), d = Math.floor(n('sl-d')), g = n('sl-g');
    var tier = T.find(function (t) { return b < t[0]; })[1];
    var ts = fixed(b, r, tier), s10 = fixed(b, r, 10), R = rap(b, r, agi, d, g);
    var rows = [
      ['RAP (income-based)', R.first, R.m, R.paid, R.forgiven],
      ['Tiered Standard (' + tier + ' years)', ts, tier * 12, ts * tier * 12, 0],
      ['10-year payoff', s10, 120, s10 * 120, 0],
    ];
    $('sl-result').textContent = 'RAP ' + usd(R.first) + '/mo vs. Tiered Standard ' + usd(ts) + '/mo';
    var cheaper = R.paid + 1 < ts * tier * 12 ? 'RAP costs less in total' : 'The Tiered Standard plan costs less in total';
    $('sl-detail').textContent = cheaper + ' with these numbers. Under RAP your payment is ' + pct(agi) + '% of AGI' + (d ? ' minus $' + 50 * d + ' for dependents' : '') + ', recalculated each year as income changes' + (R.forgiven > 0 ? '; ' + usd(R.forgiven) + ' would be forgiven after 30 years.' : '; you would pay off the loan in ' + yrs(R.m) + '.');
    $('sl-rows').innerHTML = rows.map(function (x) { return '<tr><td>' + x[0] + '</td><td class="num">' + usd(x[1]) + '</td><td class="num">' + yrs(x[2]) + '</td><td class="num">' + usd(x[3]) + '</td><td class="num">' + (x[4] > 0 ? usd(x[4]) : '—') + '</td></tr>'; }).join('');
  }
  document.querySelectorAll('#calculator input').forEach(function (el) { el.addEventListener('input', run); });
  run();
})();
</script>
<h2 id="rap">RAP monthly payment by income</h2>
<div class="table-wrap"><table class="narrow-table wide"><thead><tr><th>Adjusted gross income</th><th class="num">Share of AGI</th><th class="num">No dependents</th><th class="num">1 dependent</th><th class="num">2 dependents</th></tr></thead><tbody>${rapRows}</tbody></table></div>
<h2 id="tiers">Tiered Standard plan terms</h2>
<div class="table-wrap"><table class="narrow-table"><thead><tr><th>Total Direct Loan balance</th><th class="num">Repayment term</th></tr></thead><tbody>${TIERS.map(([hi, y], i) => `<tr><td>${i ? `${usd(TIERS[i - 1][0])}${hi === Infinity ? ' or more' : ` – ${usd(hi - 1)}`}` : `Less than ${usd(hi)}`}</td><td class="num">${y} years</td></tr>`).join('')}</tbody></table></div>
<h2 id="faq">Questions</h2>
<div class="faq">${faq.map(([q, a]) => `<h3>${e(q)}</h3><p>${e(a)}</p>`).join('')}</div>
<p>Related: <a href="/paycheck-calculator">paycheck calculator</a> · <a href="/calculators/debt-consolidation">debt consolidation calculator</a> · <a href="/personal-loan-rates">personal loan rates</a></p>
<p class="note">Rules from the One, Big, Beautiful Bill Act (P.L. 119-21) as implemented by the US Department of Education from July 1, 2026. The RAP estimate assumes on-time payments, the same interest rate throughout, and AGI rising at the rate you enter; married borrowers filing jointly use combined AGI. Forgiven balances may count as taxable income. Check your exact payment with the Loan Simulator at StudentAid.gov.</p>`;
  return html(page({
    title: `Student Loan Calculator 2026: RAP vs. Tiered Standard Repayment | ${SITE_NAME}`,
    description: 'Compare federal student loan payments under the new Repayment Assistance Plan (RAP) and the Tiered Standard plan: monthly payment, total cost and forgiveness.',
    canonical: `${url.origin}/student-loan-calculator`, path: '/student-loan-calculator', body, jsonld: ld,
  }), { maxAge: 86400 });
}
