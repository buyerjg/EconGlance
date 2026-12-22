import { escapeHtml as e } from './_lib.js';
import { page, html, SITE_NAME } from './_layout.js';
import { TAX } from './_tax.js';
import { refund } from '../public/refund.js';

const usd = (v) => '$' + Math.round(v).toLocaleString('en-US');
// Tax year 2026 rules (returns filed in 2027): IRS Rev. Proc. 2025-32 and the One, Big, Beautiful Bill Act (P.L. 119-21).
const T = TAX[2026];
// Earned income tax credit for 2026 (Rev. Proc. 2025-32 §4.06), by number of qualifying children 0..3+.
export const EITC = {
  rate: [7.65, 34, 40, 45], earn: [8680, 13020, 18290, 18290], max: [664, 4427, 7316, 8231], po: [7.65, 15.98, 21.06, 21.06],
  th: { single: [10860, 23890, 23890, 23890], hoh: [10860, 23890, 23890, 23890], mfj: [18140, 31160, 31160, 31160] },
};
export function eitc(status, kids, earned, agi) {
  const k = Math.min(3, Math.max(0, kids | 0)), st = status === 'mfj' ? 'mfj' : 'single';
  const up = Math.min(earned * EITC.rate[k] / 100, EITC.max[k]);
  const cut = Math.max(0, Math.max(earned, agi) - EITC.th[st][k]) * EITC.po[k] / 100;
  return earned > 0 ? Math.max(0, Math.round(up - cut)) : 0;
}
const R = {
  rates: T.rates, br: { single: T.single, mfj: T.mfj, hoh: T.hoh }, std: T.std,
  age65: { single: 2050, hoh: 2050, mfj: 1650 }, // additional standard deduction per person 65+ or blind
  senior: 6000, seniorPhase: { single: 75000, hoh: 75000, mfj: 150000 }, // new $6,000 deduction, reduced 6% of MAGI above threshold, for each person
  tips: 25000, ot: { single: 12500, hoh: 12500, mfj: 25000 }, tipPhase: { single: 150000, hoh: 150000, mfj: 300000 }, // reduced $100 per $1,000 above
  car: 10000, carPhase: { single: 100000, hoh: 100000, mfj: 200000 }, // reduced $200 per $1,000 above
  ctc: 2200, actc: 1700, ctcPhase: { single: 200000, hoh: 200000, mfj: 400000 },
  eitc: EITC,
};
const DATES = [
  ['Jan. 15, 2027', 'Fourth-quarter 2026 estimated tax payment due.'],
  ['Late January 2027', 'IRS starts accepting 2026 returns. The exact date is usually announced in early January; the 2026 season opened Jan. 26.'],
  ['Feb. 1, 2027', 'Employers must send W-2s, and most 1099-NEC and 1099-MISC forms are due (Jan. 31 falls on a Sunday).'],
  ['Mid-February 2027', 'By law, refunds that include the Earned Income Tax Credit or Additional Child Tax Credit cannot be released before mid-February.'],
  ['Apr. 15, 2027', 'Deadline to file 2026 returns and pay tax owed, request an extension (Form 4868), and make 2026 IRA and HSA contributions. First-quarter 2027 estimated tax is also due.'],
  ['June 15, 2027', 'Filing deadline for US citizens and residents living abroad (interest on unpaid tax still runs from April 15).'],
  ['Oct. 15, 2027', 'Deadline to file if you requested an extension.'],
];
const SOURCE = 'Tax year 2026 rules from IRS Revenue Procedure 2025-32 and the One, Big, Beautiful Bill Act: brackets, standard deduction ($16,100 single, $32,200 married filing jointly, $24,150 head of household), the $2,200 child tax credit ($1,700 refundable), the additional deduction for people 65 and older ($6,000 each), and deductions for qualified tips (up to $25,000) and the overtime premium (up to $12,500, or $25,000 joint). The earned income tax credit uses the 2026 IRS parameters and assumes you meet its other rules (valid Social Security numbers, investment income under the limit, and age 25 to 64 if you have no qualifying child). The estimate assumes the standard deduction and does not include education credits, self-employment tax or state taxes.';

function estimator() {
  return `<section class="chart-box" id="calculator">
<div class="controls">
<label>Filing status<select id="tr-st"><option value="single">Single</option><option value="mfj">Married filing jointly</option><option value="hoh">Head of household</option></select></label>
<label>Wages, W-2 box 1 ($)<input id="tr-w" type="number" min="0" step="1000" value="65000"></label>
<label>Federal tax withheld, W-2 box 2 ($)<input id="tr-wh" type="number" min="0" step="100" value="6500"></label>
<label>Other income: interest, dividends, side gigs ($)<input id="tr-o" type="number" min="0" step="100" value="0"></label>
<label>Estimated tax already paid ($)<input id="tr-est" type="number" min="0" step="100" value="0"></label>
<label>Children under 17<input id="tr-k" type="number" min="0" max="10" value="0"></label>
<label>Qualified tips ($)<input id="tr-tips" type="number" min="0" step="100" value="0"></label>
<label>Overtime premium, the “half” in time-and-a-half ($)<input id="tr-ot" type="number" min="0" step="100" value="0"></label>
<label>Interest on a new US-assembled car loan ($)<input id="tr-car" type="number" min="0" step="100" value="0"></label>
<label>People 65 or older on the return<select id="tr-65"><option value="0">None</option><option value="1">One</option><option value="2">Two</option></select></label>
<label>Earned income tax credit<select id="tr-ei"><option value="1">Include if eligible</option><option value="0">Leave out</option></select></label>
</div>
<div class="calc-result" id="tr-result">—</div>
<p class="note" id="tr-detail"></p>
<div class="table-wrap"><table class="narrow-table wide"><tbody id="tr-rows"></tbody></table></div>
</section>
<script type="module">
import { refund } from '/refund.js?v=1';
const R = ${JSON.stringify(R)};
const $ = (id) => document.getElementById(id), n = (id) => Math.max(0, +$(id).value || 0);
const usd = (v) => '$' + Math.round(v).toLocaleString('en-US');
function run() {
  const r = refund(R, { st: $('tr-st').value, wages: n('tr-w'), withheld: n('tr-wh'), other: n('tr-o'), paid: n('tr-est'), kids: n('tr-k'), tips: n('tr-tips'), ot: n('tr-ot'), car: n('tr-car'), s65: +$('tr-65').value, eitc: $('tr-ei').value === '1' });
  const bal = r.balance;
  $('tr-result').textContent = bal >= 0 ? 'Estimated refund: ' + usd(bal) : 'You may owe: ' + usd(-bal);
  $('tr-detail').textContent = 'Taxable income ' + usd(r.taxable) + ', top bracket ' + r.top + '%. Your 2026 federal income tax after credits is about ' + (r.net < 0 ? '−' : '') + usd(Math.abs(r.net)) + ', or ' + (r.agi ? (100 * r.net / r.agi).toFixed(1) : '0.0') + '% of income.' + (bal >= 600 && !r.child && !r.ei ? ' You had about ' + usd(bal / 12) + ' a month more withheld than you needed.' : '');
  const rows = [['Total income', r.agi], ['Standard deduction', -r.std], ['Tips deduction', -r.tips], ['Overtime deduction', -r.ot], ['Car loan interest deduction', -r.car], ['Senior deduction', -r.senior], ['Taxable income', r.taxable], ['Income tax', r.tax], ['Child tax credit', -r.child], ['Earned income credit', -r.ei], ['Tax withheld and paid', -r.paid]];
  $('tr-rows').innerHTML = rows.filter((x, i) => x[1] !== 0 || i === 0 || i === 6 || i === 7).map((x) => '<tr><td>' + x[0] + '</td><td class="num">' + (x[1] < 0 ? '−' : '') + usd(Math.abs(x[1])) + '</td></tr>').join('') + '<tr class="changed"><td>' + (bal >= 0 ? 'Refund' : 'Amount owed') + '</td><td class="num">' + usd(Math.abs(bal)) + '</td></tr>';
}
document.querySelectorAll('#calculator input, #calculator select').forEach((el) => el.addEventListener('input', run));
run();
</script>`;
}

// IRS filing season statistics, cumulative average refund (current-year returns): [2026 week ending, 2025 season, 2026 season].
const SEASON = [['Feb. 6', 2065, 2290], ['Feb. 13', 2169, 2476], ['Feb. 20', 3453, 3804], ['Feb. 27', 3382, 3742], ['Mar. 6', 3324, 3676], ['Mar. 27', 3170, 3521], ['Apr. 10', 3055, 3397], ['Apr. 24', 2945, 3268], ['May 8', 2939, 3276]];
const SEASON_SRC = '<a href="https://www.irs.gov/newsroom/filing-season-statistics-for-week-ending-may-8-2026" rel="noopener">IRS filing season statistics</a>';
const seasonTable = `<div class="table-wrap"><table class="narrow-table wide"><thead><tr><th>Season to date, week ending</th><th class="num">2025 season</th><th class="num">2026 season</th><th class="num">Change</th></tr></thead><tbody>${SEASON.map(([d, x, y]) => `<tr><td>${d}</td><td class="num">${usd(x)}</td><td class="num"><strong>${usd(y)}</strong></td><td class="num">+${((y / x - 1) * 100).toFixed(1)}%</td></tr>`).join('')}</tbody></table></div>
<p class="note">Average refund on current-year returns, from ${SEASON_SRC}. The 2025 column is the same week a year earlier.</p>`;

// Worked examples, computed with the same function as the calculator.
const CASES = [
  ['Single, no children', { st: 'single', wages: 45000 }],
  ['Single server, $12,000 of it in tips', { st: 'single', wages: 45000, tips: 12000 }],
  ['Head of household, one child', { st: 'hoh', wages: 38000, kids: 1 }],
  ['Married, two children', { st: 'mfj', wages: 95000, kids: 2 }],
  ['Married, two children, $6,000 overtime premium', { st: 'mfj', wages: 95000, kids: 2, ot: 6000 }],
  ['Married, both 65 or older', { st: 'mfj', wages: 40000, other: 45000, s65: 2 }],
];
const caseRows = () => CASES.map(([n, x]) => {
  const r = refund(R, { ...x, eitc: true });
  return `<tr><td>${n}</td><td class="num">${usd(r.agi)}</td><td class="num">${usd(r.taxable)}</td><td class="num">${usd(r.tax)}</td><td class="num">${r.child + r.ei ? usd(r.child + r.ei) : '—'}</td><td class="num"><strong>${r.net < 0 ? '−' : ''}${usd(Math.abs(r.net))}</strong></td></tr>`;
}).join('');
const worth = () => [['$10,000 of tips', 10000], ['$5,000 of overtime premium', 5000], ['$2,000 of car loan interest', 2000], ['The $6,000 senior deduction', 6000]].map(([n, v]) => `<tr><td>${n}</td>${[10, 12, 22, 24].map((b) => `<td class="num">${usd(v * b / 100)}</td>`).join('')}</tr>`).join('');

const dateTable = `<div class="table-wrap"><table class="narrow-table wide"><thead><tr><th>Date</th><th>What happens</th></tr></thead><tbody>${DATES.map(([d, t]) => `<tr><td>${d}</td><td>${e(t)}</td></tr>`).join('')}</tbody></table></div>`;

const D = (t) => new Date(t).toLocaleDateString('en-US', { month: 'long', day: 'numeric', timeZone: 'UTC' });
function scheduleRows() {
  const start = Date.UTC(2027, 0, 25), path = Date.UTC(2027, 2, 2);
  return Array.from({ length: 12 }, (_, i) => start + i * 7 * 864e5).concat(Date.UTC(2027, 3, 15)).map((t) => { const by = t + 21 * 864e5; return `<tr><td>${D(t)}</td><td>${D(by)}</td><td>${by < path ? 'Early March' : D(by)}</td></tr>`; }).join('');
}

function faqBlock(faq) {
  return { ld: { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) }, html: `<div class="faq">${faq.map(([q, a]) => `<h3>${e(q)}</h3><p>${e(a)}</p>`).join('')}</div>` };
}

// GET /tax-refund-calculator
export async function onRequestGet({ request }) {
  const url = new URL(request.url);
  const f = faqBlock([
    ['Will my refund be bigger in 2027?', 'Not automatically. The larger child tax credit and the deductions for tips, overtime, car loans and people 65 and older already applied to 2025 returns, and helped lift the average refund by about 11% in the 2026 season. For 2026 the standard deduction and brackets rise with inflation. What decides your refund is how much was withheld: compare box 2 of your W-2 with the tax shown above.'],
    ['Who can deduct tips and overtime?', 'Tips count if you work in an occupation the IRS lists as customarily receiving tips; up to $25,000 is deductible. For overtime, only the premium part of pay required by the Fair Labor Standards Act counts (the extra half in time-and-a-half), up to $12,500, or $25,000 on a joint return. Both deductions shrink once modified AGI passes $150,000 ($300,000 joint), and married people must file jointly.'],
    ['How accurate is this estimate?', 'It follows the 2026 federal rules for common W-2 situations. It includes the Earned Income Tax Credit if you choose, but leaves out education credits, itemized deductions, self-employment tax and state taxes, so treat it as a starting point.'],
  ]);
  const body = `<h1>Tax refund calculator for 2026 taxes (filed in 2027)</h1>
<p class="lede">Estimate your federal tax refund, or what you will owe, from your W-2. The calculator uses the 2026 brackets and standard deduction and includes the new deductions for tips, overtime and people 65 and older, and the $2,200 child tax credit. Returns are due April 15, 2027.</p>
${estimator()}
<p><a class="btn" href="/tax-refund-schedule">When will I get my refund?</a> <a class="btn" href="/eitc-calculator">Do I qualify for the EITC?</a></p>
<h2 id="examples">What six households owe for 2026</h2>
<p>Compare the last column with box 2 on your W-2. If more was withheld than the tax shown, the difference comes back as a refund. A negative number means the credits are bigger than the tax, so money comes back even with nothing withheld.</p>
<div class="table-wrap"><table><thead><tr><th>Household</th><th class="num">Income</th><th class="num">Taxable income</th><th class="num">Income tax</th><th class="num">Child and earned income credits</th><th class="num">Tax after credits</th></tr></thead><tbody>${caseRows()}</tbody></table></div>
<p class="note">Computed with the calculator above: standard deduction, wages unless noted (the last couple has $40,000 of wages and $45,000 of other taxable income), and the EITC where the income qualifies.</p>
<h2 id="average">How big is the average refund?</h2>
<p>The average refund was <strong>${usd(3276)}</strong> by early May 2026, up 11.5% from ${usd(2939)} a year earlier. The average is highest in late February, when the IRS releases refunds with the Earned Income Tax Credit, and drifts lower as other filers send their returns.</p>
${seasonTable}
<h2 id="new-deductions">What the new deductions are really worth</h2>
<p>“No tax on tips” is a deduction, not a credit. It lowers the income you are taxed on, so its value depends on your bracket. It does not lower Social Security or Medicare tax.</p>
<div class="table-wrap"><table class="narrow-table wide"><thead><tr><th>Deduction</th><th class="num">10% bracket</th><th class="num">12%</th><th class="num">22%</th><th class="num">24%</th></tr></thead><tbody>${worth()}</tbody></table></div>
<p class="note">Federal income tax saved, if the whole deduction falls inside one bracket and is not reduced for high income. See the <a href="/new-tax-deductions">limits and phase-outs</a>.</p>
<h2 id="fix">Big refund or a surprise bill? Fix it now</h2>
<ul>
<li><strong>A large refund</strong> means too much came out of each paycheck. A ${usd(3000)} refund is ${usd(250)} a month you could have had earlier. Lower your withholding with a new W-4: use our <a href="/w4-calculator">W-4 calculator</a>.</li>
<li><strong>Two jobs or a working spouse</strong> is a common reason for owing. Each employer withholds as if its paycheck were your only income.</li>
<li><strong>Side income</strong> has no tax withheld. You may need <a href="/estimated-tax-calculator">quarterly estimated payments</a>.</li>
</ul>
<h2 id="owe">If you owe and cannot pay</h2>
<p>File on time anyway. The penalty for filing late is 5% of the unpaid tax for each month, up to 25%. The penalty for paying late is much smaller: 0.5% a month, and 0.25% while you are on an approved payment plan if you filed on time. On a ${usd(2000)} bill, one month late costs up to ${usd(100)} if you did not file and ${usd(10)} if you filed but did not pay, plus interest. An extension gives you more time to file, not to pay. Source: IRS, <a href="https://www.irs.gov/payments/failure-to-file-penalty" rel="noopener">failure to file</a> and failure to pay penalties.</p>
<h2 id="dates">Key dates for the 2027 tax season</h2>
${dateTable}
<h2 id="faq">Questions</h2>
${f.html}
<p>Related: <a href="/tax-brackets">2026 and 2027 tax brackets</a> · <a href="/paycheck-calculator">paycheck calculator</a> · <a href="/child-tax-credit-calculator">child tax credit calculator</a> · <a href="/salt-deduction-calculator">SALT deduction calculator</a> · <a href="/new-tax-deductions">new deductions for tips, overtime, car loans and seniors</a> · <a href="/aca-subsidy-calculator">ACA premium tax credit</a></p>
<p class="note">${e(SOURCE)}</p>`;
  return html(page({
    title: `Tax Refund Calculator 2027 (2026 Tax Year): Estimate Your Federal Refund | ${SITE_NAME}`,
    description: 'Free federal tax refund estimator for 2026 returns filed in 2027, with the new tips, overtime and senior deductions, the deduction for up to $10,000 of interest on a loan for a new US-assembled vehicle, and the $2,200 child tax credit.',
    canonical: `${url.origin}/tax-refund-calculator`, path: '/tax-refund-calculator', body, jsonld: f.ld,
  }), { maxAge: 86400 });
}

// GET /tax-refund-schedule
export async function schedule({ request }) {
  const url = new URL(request.url);
  const f = faqBlock([
    ['How long does it take to get a tax refund?', 'The IRS says it issues most refunds in less than 21 days after it accepts an electronically filed return. Paper returns take much longer, often six weeks or more, and amended returns can take 16 weeks.'],
    ['Can I still get a paper refund check?', 'Expect a delay. The IRS began phasing out paper refund checks on September 30, 2025. In the 2026 season, a return without bank details had its refund put on hold: the IRS mailed notice CP53E, gave 30 days to add an account online, and sent a check after six weeks if nothing was done. People without a bank account could ask for a waiver.'],
    ['Why is my refund delayed if I claim the EITC or child tax credit?', 'The PATH Act bars the IRS from releasing refunds that include the Earned Income Tax Credit or Additional Child Tax Credit before mid-February, so the agency can check for fraud. Early filers who claim these credits typically get their money in late February or early March.'],
    ['How can I check my refund status?', 'Use the IRS “Where’s My Refund?” tool or the IRS2Go app. Status is usually available about 24 hours after the IRS accepts an e-filed return, or about four weeks after mailing a paper return.'],
  ]);
  const body = `<h1>When will I get my tax refund? 2027 refund schedule</h1>
<p class="lede">If you e-file and choose direct deposit, the IRS says most refunds arrive within 21 days of the return being accepted. Enter the date you file to see when to expect yours.</p>
<section class="chart-box" id="calculator">
<div class="controls">
<label>Date you e-file<input id="rs-d" type="date" value="2027-02-01"></label>
<label>How you get paid<select id="rs-m"><option value="dd">Direct deposit</option><option value="check">No bank account on the return</option></select></label>
<label>Claiming the EITC or additional child tax credit?<select id="rs-p"><option value="0">No</option><option value="1">Yes</option></select></label>
</div>
<div class="calc-result" id="rs-result">—</div>
<p class="note" id="rs-detail"></p>
</section>
<script>
(function () {
  var $ = function (id) { return document.getElementById(id); };
  var fmt = function (d) { return d.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' }); };
  var add = function (d, n) { return new Date(d.getTime() + n * 864e5); };
  function run() {
    var d = new Date(($('rs-d').value || '2027-02-01') + 'T00:00:00Z');
    var open = new Date('2027-01-25T00:00:00Z'), note = '';
    if (d < open) { d = open; note = 'The IRS has not yet announced when it will start accepting 2026 returns (late January is typical); returns filed earlier wait until then. '; }
    var lo = add(d, 7), hi = add(d, 21);
    if ($('rs-m').value === 'check') { lo = add(lo, 42); hi = add(hi, 72); note += 'Without bank details the IRS holds the refund, mails notice CP53E and gives you 30 days to add an account; if you do nothing it sends a check after about six weeks (2026 season rules). Adding an account sooner shortens the wait. '; }
    if ($('rs-p').value === '1') { var path = new Date('2027-03-02T00:00:00Z'); if (lo < path) lo = path; if (hi < add(path, 5)) hi = add(path, 5); note += 'Refunds with the EITC or additional child tax credit are held until mid-February by law and usually arrive in early March for early filers. '; }
    $('rs-result').textContent = 'Expect it between ' + fmt(lo) + ' and ' + fmt(hi);
    $('rs-detail').textContent = note + 'This is an estimate; errors, identity checks or a paper return can add weeks.';
  }
  document.querySelectorAll('#calculator input, #calculator select').forEach(function (el) { el.addEventListener('input', run); });
  run();
})();
</script>
<p><a class="btn" href="/tax-refund-calculator">Estimate how big your refund will be</a></p>
<h2 id="table">Refund dates by filing date</h2>
<div class="table-wrap"><table class="narrow-table wide"><thead><tr><th>IRS accepts your e-filed return</th><th>Direct deposit likely by</th><th>With the EITC or additional child tax credit</th></tr></thead><tbody>${scheduleRows()}</tbody></table></div>
<p class="note">21 days after acceptance, which the IRS meets for most refunds; many arrive sooner. The first date assumes the season opens January 25, which the IRS has not announced. The credit column assumes early-March payment for early filers, as in 2026.</p>
<h2 id="slow">What slows a refund down</h2>
<ul>
<li><strong>No bank account on the return.</strong> This is the big change. The IRS is phasing out paper checks. In 2026 it froze refunds with missing or rejected bank details and mailed notice CP53E; about 4.2 million people got one. You had 30 days to add an account in your IRS Online Account, or wait about six weeks more for a check.</li>
<li><strong>The EITC or additional child tax credit.</strong> The law holds the whole refund until mid-February, not just the credit.</li>
<li><strong>A paper return.</strong> Processing starts only when someone opens the envelope and enters it.</li>
<li><strong>Numbers that do not match.</strong> Wait for every W-2 and 1099. A form you left out can stop the return.</li>
<li><strong>An identity check.</strong> If the IRS sends a letter asking you to verify who you are, the clock stops until you answer.</li>
</ul>
<p class="note">Sources: <a href="https://www.taxpayeradvocate.irs.gov/news/tax-tips/direct-deposit-changes-for-2026-could-affect-how-and-when-you-get-your-refund/2026/01/" rel="noopener">Taxpayer Advocate Service</a>; Treasury Inspector General for Tax Administration figures <a href="https://www.journalofaccountancy.com/news/2026/sep/unclear-instructions-limited-awareness-plagued-cp53e-rollout-tigta-says/" rel="noopener">reported by the Journal of Accountancy</a>. The IRS may change the process for 2027.</p>
<h2 id="average">How refunds arrived last season</h2>
<p>The average jumped from ${usd(2476)} to ${usd(3804)} in one week in February 2026. That was the week refunds with the Earned Income Tax Credit started going out.</p>
${seasonTable}
<h2 id="dates">2027 tax season calendar</h2>
${dateTable}
<h2 id="faq">Questions</h2>
${f.html}
<p class="note">Timing guidance from the IRS: most e-filed refunds are issued within 21 days; refunds claiming the Earned Income Tax Credit or Additional Child Tax Credit cannot be issued before mid-February under the Protecting Americans from Tax Hikes (PATH) Act. Estimated windows are approximate.</p>`;
  return html(page({
    title: `When Will I Get My Tax Refund? 2027 IRS Refund Schedule | ${SITE_NAME}`,
    description: 'Estimate when your 2026 federal tax refund will arrive in 2027, with the IRS 21-day rule, the EITC and child tax credit hold, and key filing deadlines.',
    canonical: `${url.origin}/tax-refund-schedule`, path: '/tax-refund-calculator', body, jsonld: f.ld,
  }), { maxAge: 86400 });
}
