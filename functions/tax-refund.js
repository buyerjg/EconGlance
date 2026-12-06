import { escapeHtml as e } from './_lib.js';
import { page, html, SITE_NAME } from './_layout.js';
import { TAX } from './_tax.js';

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
  senior: 6000, seniorPhase: { single: 75000, hoh: 75000, mfj: 150000 }, // new $6,000 deduction, reduced 6% of MAGI above threshold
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
<script>
(function () {
  var R = ${JSON.stringify(R)};
  var $ = function (id) { return document.getElementById(id); };
  var n = function (id) { return Math.max(0, +$(id).value || 0); };
  var usd = function (v) { return '$' + Math.round(v).toLocaleString('en-US'); };
  function bracket(st, x) {
    var tops = R.br[st], t = 0, lo = 0, top = R.rates[0];
    for (var i = 0; i < R.rates.length; i++) { var hi = i < tops.length ? tops[i] : Infinity; if (x > lo) { t += (Math.min(x, hi) - lo) * R.rates[i] / 100; top = R.rates[i]; } lo = hi; }
    return [t, top];
  }
  function run() {
    var st = $('tr-st').value, w = n('tr-w'), o = n('tr-o'), kids = Math.floor(n('tr-k')), s65 = +$('tr-65').value;
    if (st !== 'mfj' && s65 > 1) s65 = 1;
    var agi = w + o;
    var std = R.std[st] + s65 * R.age65[st];
    var cut = Math.ceil(Math.max(0, agi - R.tipPhase[st]) / 1000) * 100;
    var tips = Math.max(0, Math.min(n('tr-tips'), R.tips) - cut);
    var ot = Math.max(0, Math.min(n('tr-ot'), R.ot[st]) - cut);
    var senior = Math.max(0, s65 * R.senior - Math.max(0, agi - R.seniorPhase[st]) * 0.06);
    var car = Math.max(0, Math.min(n('tr-car'), R.car) - Math.ceil(Math.max(0, agi - R.carPhase[st]) / 1000) * 200);
    var taxable = Math.max(0, agi - std - tips - ot - car - senior);
    var bt = bracket(st, taxable), tax = bt[0];
    var ctc = Math.max(0, kids * R.ctc - Math.ceil(Math.max(0, agi - R.ctcPhase[st]) / 1000) * 50);
    var nonref = Math.min(tax, ctc);
    var refundable = Math.min(ctc - nonref, kids * R.actc, Math.max(0, w - 2500) * 0.15);
    var owed = tax - nonref;
    var paid = n('tr-wh') + n('tr-est');
    var E = R.eitc, k = Math.min(3, kids), est = st === 'mfj' ? 'mfj' : 'single';
    var ei = $('tr-ei').value === '1' && w > 0 ? Math.max(0, Math.round(Math.min(w * E.rate[k] / 100, E.max[k]) - Math.max(0, Math.max(w, agi) - E.th[est][k]) * E.po[k] / 100)) : 0;
    refundable += ei;
    var bal = paid + refundable - owed;
    $('tr-result').textContent = bal >= 0 ? 'Estimated refund: ' + usd(bal) : 'You may owe: ' + usd(-bal);
    $('tr-detail').textContent = 'Taxable income ' + usd(taxable) + ', top bracket ' + bt[1] + '%. Your 2026 federal income tax after credits is about ' + usd(owed - refundable) + ', or ' + (agi ? (100 * (owed - refundable) / agi).toFixed(1) : '0.0') + '% of income.';
    var rows = [['Total income', agi], ['Standard deduction', -std], ['Tips deduction', -tips], ['Overtime deduction', -ot], ['Car loan interest deduction', -car], ['Senior deduction', -senior], ['Taxable income', taxable], ['Income tax', tax], ['Child tax credit', -(nonref + refundable - ei)], ['Earned income credit', -ei], ['Tax withheld and paid', -paid]];
    $('tr-rows').innerHTML = rows.filter(function (r, i) { return r[1] !== 0 || i === 0 || i === 6 || i === 7; }).map(function (r) { return '<tr><td>' + r[0] + '</td><td class="num">' + (r[1] < 0 ? '−' : '') + usd(Math.abs(r[1])) + '</td></tr>'; }).join('') + '<tr class="changed"><td>' + (bal >= 0 ? 'Refund' : 'Amount owed') + '</td><td class="num">' + usd(Math.abs(bal)) + '</td></tr>';
  }
  document.querySelectorAll('#calculator input, #calculator select').forEach(function (el) { el.addEventListener('input', run); });
  run();
})();
</script>`;
}

const dateTable = `<div class="table-wrap"><table class="narrow-table wide"><thead><tr><th>Date</th><th>What happens</th></tr></thead><tbody>${DATES.map(([d, t]) => `<tr><td>${d}</td><td>${e(t)}</td></tr>`).join('')}</tbody></table></div>`;

function faqBlock(faq) {
  return { ld: { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) }, html: `<div class="faq">${faq.map(([q, a]) => `<h3>${e(q)}</h3><p>${e(a)}</p>`).join('')}</div>` };
}

// GET /tax-refund-calculator
export async function onRequestGet({ request }) {
  const url = new URL(request.url);
  const f = faqBlock([
    ['Will my refund be bigger in 2027?', 'Many filers will see larger refunds or smaller balances due because 2026 brings a higher standard deduction, a $2,200 child tax credit, and new deductions for tips, overtime pay and people 65 and older. Paycheck withholding did not fully reflect these changes for everyone, so the difference often shows up at filing time.'],
    ['Who can deduct tips and overtime?', 'Tips count if you work in an occupation the IRS lists as customarily receiving tips; up to $25,000 is deductible. For overtime, only the premium part of pay required by the Fair Labor Standards Act counts (the extra half in time-and-a-half), up to $12,500, or $25,000 on a joint return. Both deductions shrink once modified AGI passes $150,000 ($300,000 joint), and married people must file jointly.'],
    ['How accurate is this estimate?', 'It follows the 2026 federal rules for common W-2 situations. It includes the Earned Income Tax Credit if you choose, but leaves out education credits, itemized deductions, self-employment tax and state taxes, so treat it as a starting point.'],
  ]);
  const body = `<h1>Tax refund calculator for 2026 taxes (filed in 2027)</h1>
<p class="lede">Estimate your federal tax refund, or what you will owe, from your W-2. The calculator uses the 2026 brackets and standard deduction and includes the new deductions for tips, overtime and people 65 and older, and the $2,200 child tax credit. Returns are due April 15, 2027.</p>
${estimator()}
<p><a class="btn" href="/tax-refund-schedule">When will I get my refund?</a> <a class="btn" href="/eitc-calculator">Do I qualify for the EITC?</a></p>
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
    ['Why is my refund delayed if I claim the EITC or child tax credit?', 'The PATH Act bars the IRS from releasing refunds that include the Earned Income Tax Credit or Additional Child Tax Credit before mid-February, so the agency can check for fraud. Early filers who claim these credits typically get their money in late February or early March.'],
    ['How can I check my refund status?', 'Use the IRS “Where’s My Refund?” tool or the IRS2Go app. Status is usually available about 24 hours after the IRS accepts an e-filed return, or about four weeks after mailing a paper return.'],
  ]);
  const body = `<h1>When will I get my tax refund? 2027 refund schedule</h1>
<p class="lede">If you e-file and choose direct deposit, the IRS says most refunds arrive within 21 days of the return being accepted. Enter the date you file to see when to expect yours.</p>
<section class="chart-box" id="calculator">
<div class="controls">
<label>Date you e-file<input id="rs-d" type="date" value="2027-02-01"></label>
<label>How you get paid<select id="rs-m"><option value="dd">Direct deposit</option><option value="check">Paper check</option></select></label>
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
    if ($('rs-m').value === 'check') hi = add(hi, 10);
    if ($('rs-p').value === '1') { var path = new Date('2027-03-02T00:00:00Z'); if (lo < path) lo = path; if (hi < path) hi = add(path, 5); note += 'Refunds with the EITC or additional child tax credit are held until mid-February by law and usually arrive in early March for early filers. '; }
    $('rs-result').textContent = 'Expect it between ' + fmt(lo) + ' and ' + fmt(hi);
    $('rs-detail').textContent = note + 'This is an estimate; errors, identity checks or a paper return can add weeks.';
  }
  document.querySelectorAll('#calculator input, #calculator select').forEach(function (el) { el.addEventListener('input', run); });
  run();
})();
</script>
<p><a class="btn" href="/tax-refund-calculator">Estimate how big your refund will be</a></p>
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
