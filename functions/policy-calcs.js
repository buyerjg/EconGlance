// Calculators for 2026 policy changes: Trump Accounts, the Social Security trust fund shortfall, and the
// Repayment Assistance Plan (RAP) for federal student loans.
// GET /trump-account-calculator, /social-security-trust-fund, /rap-calculator
import { escapeHtml as e } from './_lib.js';
import { page, html, SITE_NAME } from './_layout.js';

const usd = (v) => `$${Math.round(v).toLocaleString('en-US')}`;
const faqBlock = (faq) => `<h2 id="faq">Questions</h2><div class="faq">${faq.map(([q, a]) => `<h3>${e(q)}</h3><p>${e(a)}</p>`).join('')}</div>`;
const ld = (faq) => ({ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) });

// ---------- Trump Accounts ----------
// Future value at 18 of the $1,000 seed (if eligible) plus monthly contributions, compounding monthly.
export function trumpFV({ seed, monthly, employer, years, rate }) {
  const r = rate / 100 / 12, n = Math.round(years * 12);
  const m = Math.min(monthly + employer / 12, 5000 / 12);
  const grow = (pv) => pv * Math.pow(1 + r, n);
  const ann = r === 0 ? m * n : m * ((Math.pow(1 + r, n) - 1) / r);
  return { total: grow(seed) + ann, put: seed + m * n };
}

export function trumpAccount({ request }) {
  const url = new URL(request.url);
  const rows = [0, 25, 50, 100, 250, 416.67].map((m) => { const x = trumpFV({ seed: 1000, monthly: m, employer: 0, years: 18, rate: 7 }); return `<tr><td>${m ? usd(m) + ' a month' : 'Just the $1,000 seed'}</td><td class="num">${usd(x.put)}</td><td class="num"><strong>${usd(x.total)}</strong></td></tr>`; }).join('');
  const faq = [
    ['Who gets the $1,000?', 'US citizen children with a Social Security number born from January 1, 2025 through December 31, 2028. The Treasury deposits the one-time $1,000 when the account is opened. Older children can have an account but do not get the seed money.'],
    ['How much can be added each year?', 'Up to $5,000 a year from all sources combined — parents, relatives, friends and employers. The government’s $1,000 does not count toward that limit. Employers can contribute up to $2,500 a year per employee.'],
    ['How do I open one?', 'Parents or guardians make the election on IRS Form 4547 (it can be filed with a tax return) or sign up at trumpaccounts.gov. Contributions began July 4, 2026.'],
    ['What happens at 18?', 'The account becomes an IRA-style account in the child’s name. Money generally cannot be withdrawn before then, and IRA withdrawal rules apply after that.'],
    ['Trump Account or 529 plan?', 'A 529 has no hard annual limit and withdrawals for qualified education costs are tax-free. A Trump Account adds the $1,000 seed for eligible newborns and can be used for anything once IRA rules allow, but growth is taxed on withdrawal. Many families open a Trump Account at least to collect the $1,000.'],
  ];
  const body = `<h1>Trump Account calculator: what $1,000 and monthly savings grow to by 18</h1>
<p class="lede">Trump Accounts, created by the 2025 tax law, opened for contributions on July 4, 2026. Children born from 2025 through 2028 get a one-time $1,000 from the Treasury, and family, friends and employers can add up to $5,000 a year. Invested in a low-cost US stock index fund at 7% a year, the $1,000 alone would grow to about ${usd(trumpFV({ seed: 1000, monthly: 0, employer: 0, years: 18, rate: 7 }).total)} by age 18; adding $100 a month brings it to about ${usd(trumpFV({ seed: 1000, monthly: 100, employer: 0, years: 18, rate: 7 }).total)}.</p>
<section class="chart-box" id="calc">
<h2>Project your child’s account</h2>
<div class="controls">
<label>Child’s birth year<select id="ta-b">${Array.from({ length: 18 }, (_, i) => 2028 - i).map((y) => `<option${y === 2026 ? ' selected' : ''}>${y}</option>`).join('')}</select></label>
<label>Monthly contribution ($)<input id="ta-m" type="number" min="0" step="10" value="100"></label>
<label>Employer contribution per year ($)<input id="ta-e" type="number" min="0" max="2500" step="100" value="0"></label>
<label>Annual return (%)<input id="ta-r" type="number" min="0" max="15" step="0.5" value="7"></label>
</div>
<div class="calc-result" id="ta-out">—</div>
<p class="note" id="ta-note"></p>
</section>
<script>
(function () {
  var $ = function (x) { return document.getElementById('ta-' + x); };
  var usd = function (v) { return '$' + Math.round(v).toLocaleString('en-US'); };
  function run() {
    var b = +$('b').value, now = new Date(), start = Math.max(2026.5, now.getFullYear() + now.getMonth() / 12);
    var years = Math.max(0, b + 18 - start), seed = b >= 2025 && b <= 2028 ? 1000 : 0;
    var m = Math.max(0, +$('m').value || 0), emp = Math.min(2500, Math.max(0, +$('e').value || 0)), rate = Math.max(0, +$('r').value || 0);
    var cap = 5000 / 12, mm = Math.min(m + emp / 12, cap), r = rate / 100 / 12, n = Math.round(years * 12);
    var total = seed * Math.pow(1 + r, n) + (r === 0 ? mm * n : mm * ((Math.pow(1 + r, n) - 1) / r)), put = seed + mm * n;
    $('out').textContent = 'About ' + usd(total) + ' at age 18';
    $('note').textContent = (seed ? 'Includes the $1,000 Treasury seed. ' : 'No $1,000 seed: only children born 2025–2028 qualify. ') + 'Contributions of ' + usd(mm * n) + ' over ' + years.toFixed(1) + ' years' + (m + emp / 12 > cap ? ', capped at the $5,000 annual limit' : '') + '; growth of ' + usd(total - put) + ' at ' + rate + '% a year. Not adjusted for inflation or fees.';
  }
  ['b', 'm', 'e', 'r'].forEach(function (k) { $(k).addEventListener('input', run); $(k).addEventListener('change', run); }); run();
})();
</script>
<h2 id="table">What a newborn’s account could be worth at 18</h2>
<div class="table-wrap"><table class="narrow-table wide"><thead><tr><th>Contributions</th><th class="num">Total put in (with $1,000 seed)</th><th class="num">Value at 18 (7% a year)</th></tr></thead><tbody>${rows}</tbody></table></div>
<p class="note">$416.67 a month is the $5,000 annual maximum. Returns are illustrative, not a forecast; stock index funds can fall in value.</p>
${faqBlock(faq)}
<p><a href="/trump-account-how-to-claim">How to claim the $1,000</a> · <a href="/contribution-limits">2027 contribution limits</a> · <a href="/retirement-calculator">Retirement calculator</a> · <a href="/new-tax-deductions">New tax deductions</a> · <a href="/child-care-costs">Child care costs by state</a></p>
<p class="note">Sources: US Treasury and IRS (Form 4547, trumpaccounts.gov); program rules as reported at launch in July 2026. Not investment or tax advice.</p>`;
  return html(page({ title: `Trump Account Calculator: $1,000 Seed + $5,000 a Year Grows To… | ${SITE_NAME}`, description: 'Project a Trump Account to age 18: the $1,000 Treasury seed for babies born 2025–2028 plus up to $5,000 a year from family and employers.', canonical: `${url.origin}/trump-account-calculator`, path: '/calculators', body, jsonld: ld(faq) }), { maxAge: 86400 });
}

// ---------- Social Security trust fund ----------
const SS = { report: 2026, oasiYear: 2032, oasiQuarter: 4, oasiPct: 78, combinedYear: 2034, combinedPct: 83, reserves: 2.56, decline: 160, deficit: 4.42 };

export function ssTrustFund({ request }) {
  const url = new URL(request.url);
  const depl = new Date(Date.UTC(SS.oasiYear, 9, 1)); // fourth quarter of 2032
  const days = Math.max(0, Math.round((depl - Date.now()) / 864e5));
  const yrs = (days / 365.25).toFixed(1);
  const ex = [1500, 2000, 2500, 3000, 4000].map((b) => `<tr><td>${usd(b)}</td><td class="num"><strong>${usd(b * SS.oasiPct / 100)}</strong></td><td class="num">−${usd(b * (100 - SS.oasiPct) / 100)}</td><td class="num">${usd(b * SS.combinedPct / 100)}</td></tr>`).join('');
  const faq = [
    ['When does Social Security run out of money?', `The 2026 Trustees Report projects the retirement (OASI) trust fund will be depleted in late ${SS.oasiYear}. If the retirement and disability funds were combined, reserves would last until ${SS.combinedYear}.`],
    ['Will benefits stop?', `No. Payroll taxes keep coming in. After depletion, incoming revenue would cover about ${SS.oasiPct}% of scheduled retirement benefits (${SS.combinedPct}% on a combined basis), so checks would be cut across the board unless Congress acts.`],
    ['How big would the cut be?', `About ${100 - SS.oasiPct}% for retirees and survivors in ${SS.oasiYear} under current law, or ${100 - SS.combinedPct}% if the two trust funds were merged.`],
    ['What could fix it?', 'Options include raising the payroll tax rate, lifting or removing the cap on wages subject to the tax, raising the full retirement age, trimming benefits for higher earners, or changing the inflation measure used for cost-of-living increases. Most plans combine several.'],
  ];
  const body = `<h1>Social Security trust fund: ${yrs} years until a ${100 - SS.oasiPct}% benefit cut</h1>
<p class="lede">The ${SS.report} Social Security Trustees Report projects the retirement trust fund will run out in the fourth quarter of ${SS.oasiYear}, about ${days.toLocaleString('en-US')} days from now. At that point incoming payroll taxes would pay only ${SS.oasiPct}% of scheduled benefits — an automatic cut of about ${100 - SS.oasiPct}% for every retiree and survivor unless Congress acts. Combined with the disability fund, reserves would last until ${SS.combinedYear}, when ${SS.combinedPct}% of benefits would be payable.</p>
<div class="stat-row">
<div class="stat"><div class="stat-label">Retirement fund depleted</div><div class="stat-value">Q4 ${SS.oasiYear}</div><div class="stat-sub">${SS.oasiPct}% of benefits payable after</div></div>
<div class="stat"><div class="stat-label">Combined funds depleted</div><div class="stat-value">${SS.combinedYear}</div><div class="stat-sub">${SS.combinedPct}% payable after</div></div>
<div class="stat"><div class="stat-label">Reserves, end of 2025</div><div class="stat-value">$${SS.reserves}T</div><div class="stat-sub">down $${SS.decline}B in 2025</div></div>
</div>
<section class="chart-box" id="calc">
<h2>What would your check be after the cut?</h2>
<div class="controls">
<label>Monthly benefit today ($)<input id="ss-b" type="number" min="0" step="50" value="2000"></label>
<label>Your age now<input id="ss-a" type="number" min="18" max="100" value="62"></label>
</div>
<div class="calc-result" id="ss-r">—</div>
<p class="note" id="ss-n"></p>
</section>
<script>
(function () {
  var $ = function (x) { return document.getElementById('ss-' + x); };
  var usd = function (v) { return '$' + Math.round(v).toLocaleString('en-US'); };
  function run() {
    var b = Math.max(0, +$('b').value || 0), a = +$('a').value || 0, at = a + (${SS.oasiYear} + 0.75 - (new Date().getFullYear() + new Date().getMonth() / 12));
    $('r').textContent = usd(b * ${SS.oasiPct / 100}) + ' a month (−' + usd(b * ${(100 - SS.oasiPct) / 100}) + ')';
    $('n').textContent = 'You would be about ' + Math.round(at) + ' when the retirement fund runs out. In today’s dollars, a ' + usd(b) + ' benefit would drop to ' + usd(b * ${SS.oasiPct / 100}) + ' (' + usd(b * ${SS.combinedPct / 100}) + ' if the trust funds were combined). Cost-of-living increases would still apply to the reduced amount.';
  }
  ['b', 'a'].forEach(function (k) { $(k).addEventListener('input', run); }); run();
})();
</script>
<h2 id="examples">Benefit after depletion, by monthly check</h2>
<div class="table-wrap"><table class="narrow-table wide"><thead><tr><th>Scheduled benefit</th><th class="num">Payable (${SS.oasiPct}%)</th><th class="num">Monthly cut</th><th class="num">If funds combined (${SS.combinedPct}%)</th></tr></thead><tbody>${ex}</tbody></table></div>
<p>The 75-year shortfall equals ${SS.deficit}% of taxable payroll. <a href="/social-security-benefits">Estimate your Social Security benefit</a> · <a href="/social-security-cola">2027 COLA</a> · <a href="/medicare-costs">Medicare costs</a> · <a href="/retirement-calculator">Retirement calculator</a></p>
${faqBlock(faq)}
<p class="note">Source: ${SS.report} Annual Report of the Board of Trustees of the Federal Old-Age and Survivors Insurance and Federal Disability Insurance Trust Funds (June 2026), intermediate assumptions. Projections change every year.</p>`;
  return html(page({ title: `When Will Social Security Run Out? Q4 ${SS.oasiYear}, a ${100 - SS.oasiPct}% Cut (Calculator) | ${SITE_NAME}`, description: `Social Security’s retirement trust fund is projected to run out in late ${SS.oasiYear}, cutting benefits about ${100 - SS.oasiPct}%. See what your monthly check would be.`, canonical: `${url.origin}/social-security-trust-fund`, path: '/social-security-benefits', body, jsonld: ld(faq) }), { maxAge: 86400 });
}

// ---------- RAP student loan calculator ----------
// RAP: % of AGI by bracket (minimum $10/month), minus $50/month per dependent. IBR: 10% (or 15% for older loans)
// of income above 150% of the HHS poverty guideline. 2026 guideline (48 states): $15,960 + $5,680 per extra person.
export function rapMonthly(agi, deps) {
  let annual;
  if (agi <= 10000) annual = 120;
  else annual = agi * Math.min(10, Math.ceil((agi - 10000) / 10000)) / 100;
  return Math.max(10, annual / 12 - 50 * deps);
}
export function ibrMonthly(agi, household, pct) {
  const pov = 15960 + 5680 * (household - 1);
  return Math.max(0, (agi - 1.5 * pov) * pct / 100 / 12);
}

export function rap({ request }) {
  const url = new URL(request.url);
  const rows = [25000, 40000, 55000, 70000, 85000, 100000, 130000].map((a) => `<tr><td>${usd(a)}</td><td class="num"><strong>${usd(rapMonthly(a, 0))}</strong></td><td class="num">${usd(rapMonthly(a, 2))}</td><td class="num">${usd(ibrMonthly(a, 1, 10))}</td></tr>`).join('');
  const faq = [
    ['How is the RAP payment calculated?', 'Your adjusted gross income determines a percentage from 1% (just over $10,000) to 10% (over $100,000). That share of AGI, divided by 12, is your base payment, reduced by $50 a month for each dependent. The minimum is $10 a month.'],
    ['What happens to interest I can’t cover?', 'Unpaid monthly interest is waived as long as you make your payment, so the balance does not grow. If your payment would cut principal by less than $50, the Education Department adds a match so principal falls by at least $50.'],
    ['When is the rest forgiven?', 'After 30 years (360 qualifying payments) on RAP, for undergraduate and graduate loans alike.'],
    ['Who has to use RAP?', 'Anyone who takes out a new federal Direct Loan on or after July 1, 2026 can choose only RAP or the Tiered Standard Plan. Existing borrowers can keep their current plan or switch to RAP. Parent PLUS loans are not eligible.'],
  ];
  const body = `<h1>RAP calculator: your payment under the Repayment Assistance Plan</h1>
<p class="lede">The Repayment Assistance Plan launched July 1, 2026 and is the only income-driven plan for new federal student loans. Payments are 1% to 10% of adjusted gross income, minus $50 a month per dependent, with a $10 minimum; unpaid interest is waived and the rest is forgiven after 30 years. A single borrower earning $55,000 would pay about ${usd(rapMonthly(55000, 0))} a month, compared with ${usd(ibrMonthly(55000, 1, 10))} under the newer Income-Based Repayment formula.</p>
<section class="chart-box" id="calc">
<h2>Estimate your monthly payment</h2>
<div class="controls">
<label>Adjusted gross income ($)<input id="rp-a" type="number" min="0" step="1000" value="55000"></label>
<label>Dependents<input id="rp-d" type="number" min="0" max="10" value="0"></label>
<label>Loan balance ($)<input id="rp-l" type="number" min="0" step="1000" value="35000"></label>
<label>Interest rate (%)<input id="rp-i" type="number" min="0" max="15" step="0.05" value="6.39"></label>
</div>
<div class="calc-result" id="rp-r">—</div>
<div class="table-wrap"><table class="narrow-table wide"><tbody id="rp-t"></tbody></table></div>
<p class="note" id="rp-n"></p>
</section>
<script>
(function () {
  var $ = function (x) { return document.getElementById('rp-' + x); };
  var usd = function (v) { return '$' + Math.round(v).toLocaleString('en-US'); };
  function rap(a, d) { var ann = a <= 10000 ? 120 : a * Math.min(10, Math.ceil((a - 10000) / 10000)) / 100; return Math.max(10, ann / 12 - 50 * d); }
  function ibr(a, h, p) { return Math.max(0, (a - 1.5 * (15960 + 5680 * (h - 1))) * p / 100 / 12); }
  function std(bal, rate, yrs) { var r = rate / 100 / 12, n = yrs * 12; return r ? bal * r / (1 - Math.pow(1 + r, -n)) : bal / n; }
  function run() {
    var a = Math.max(0, +$('a').value || 0), d = Math.max(0, Math.round(+$('d').value || 0)), bal = Math.max(0, +$('l').value || 0), rate = Math.max(0, +$('i').value || 0);
    var p = rap(a, d), interest = bal * rate / 100 / 12, toPrin = p - Math.min(p, interest), match = toPrin < 50 && bal > 0 ? Math.min(50 - toPrin, p) : 0;
    $('r').textContent = usd(p) + ' a month on RAP';
    $('t').innerHTML = [['RAP (new plan)', p], ['Income-Based Repayment, 10% (loans after July 2014)', Math.min(ibr(a, 1 + d, 10), std(bal, rate, 10))], ['Income-Based Repayment, 15% (older loans)', Math.min(ibr(a, 1 + d, 15), std(bal, rate, 10))], ['10-year standard plan', std(bal, rate, 10)]]
      .map(function (x) { return '<tr><td>' + x[0] + '</td><td class="num"><strong>' + usd(x[1]) + '</strong></td></tr>'; }).join('');
    $('n').textContent = 'Monthly interest on ' + usd(bal) + ' at ' + rate + '% is about ' + usd(interest) + '. ' + (p < interest ? 'RAP waives the ' + usd(interest - p) + ' of interest your payment doesn’t cover. ' : '') + (match > 0 ? 'The Education Department would add about ' + usd(match) + ' so your principal falls by at least $50 a month. ' : '') + 'IBR household size assumes you plus your dependents; RAP brackets use the whole AGI with no income exemption.';
  }
  ['a', 'd', 'l', 'i'].forEach(function (k) { $(k).addEventListener('input', run); }); run();
})();
</script>
<h2 id="table">RAP payments by income</h2>
<div class="table-wrap"><table class="narrow-table wide"><thead><tr><th>AGI</th><th class="num">RAP, no dependents</th><th class="num">RAP, 2 dependents</th><th class="num">IBR 10%, single</th></tr></thead><tbody>${rows}</tbody></table></div>
<p class="note">RAP brackets: $10,000 or less pays $120 a year; each additional $10,000 of AGI adds one percentage point, up to 10% above $100,000. IBR uses the 2026 HHS poverty guideline ($15,960 for one person) and is capped at the 10-year standard payment.</p>
${faqBlock(faq)}
<p><a href="/student-loan-calculator">Student loan payoff calculator</a> · <a href="/salary-by-occupation">Salary by occupation</a> · <a href="/paycheck-calculator">Paycheck calculator</a></p>
<p class="note">Sources: One Big Beautiful Bill Act (P.L. 119-21) as implemented by the US Department of Education; HHS 2026 poverty guidelines (Federal Register, Jan. 15, 2026). Estimates only; your servicer calculates the actual amount, and married borrowers’ income is counted according to how they file.</p>`;
  return html(page({ title: `RAP Calculator 2026: Repayment Assistance Plan Payment vs. IBR | ${SITE_NAME}`, description: 'Estimate your monthly federal student loan payment under the new Repayment Assistance Plan (RAP): 1%–10% of AGI, $50 off per dependent, $10 minimum. Compare with IBR.', canonical: `${url.origin}/rap-calculator`, path: '/student-loan-calculator', body, jsonld: ld(faq) }), { maxAge: 86400 });
}
