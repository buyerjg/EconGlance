// Pages for the turn of the year: state income tax changes for 2027, free tax filing options, a W-4 withholding
// checkup and a roundup of everything that changes on January 1, 2027.
import { escapeHtml as e } from './_lib.js';
import { page, html, SITE_NAME } from './_layout.js';
import { TAX } from './_tax.js';
import { STATES, stateSlug } from './home-prices.js';
import { MW } from './minimum-wage.js';
import { L } from './contribution-limits.js';
import { M } from './medicare.js';
import { PD } from './y2027.js';
import { CTC, SALT } from './tax-extras.js';
import { COLA } from './social-security.js';

const usd = (v) => '$' + Math.round(v).toLocaleString('en-US');
const usd2 = (v) => '$' + (+v).toFixed(2);
const faqBlock = (faq) => `<h2 id="faq">Questions</h2><div class="faq">${faq.map(([q, a]) => `<h3>${e(q)}</h3><p>${e(a)}</p>`).join('')}</div>`;
const ld = (faq) => ({ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) });
const T = Object.fromEntries(Object.entries(TAX).map(([y, t]) => [y, { r: t.rates, b: { single: t.single, mfj: t.mfj, hoh: t.hoh }, s: t.std }]));
const TAXJS = `function tax(T, y, st, inc) { var t = T[y], tops = t.b[st], lo = 0, out = 0, m = t.r[0]; for (var i = 0; i < t.r.length; i++) { var hi = i < tops.length ? tops[i] : Infinity; if (inc > lo) { out += (Math.min(inc, hi) - lo) * t.r[i] / 100; m = t.r[i]; } lo = hi; } return [out, m]; }`;

// ---------- State income tax changes for 2027 ----------
// [state, 2026, 2027, what changes, authority, flat rates for the example: [2026 %, 2027 %, untaxed amount] or null]
export const ST27 = [
  ['CO', '4.4% flat', '3.7%–8.4% graduated', 'Amendment 87, approved by voters on Nov. 3, 2026, replaces the flat tax with graduated rates. Rates stay the same or fall on income below $500,000 and rise above it, reaching 8.4% above $1 million.', 'Colorado Amendment 87 (2026)', null],
  ['HI', '11% top rate', '13% top rate; lower brackets cut', 'Cuts the second and third bracket rates to 2.5% and 5% and adds a 13% bracket above $500,000 (single), $750,000 (head of household) or $1 million (joint).', 'Act 24 (S.B. 3125), 2026; Hawaii Department of Taxation Announcement 2026-06', null],
  ['IN', '2.95% flat', '2.9% flat', 'Final scheduled step of the 2023 law. County income taxes are separate.', 'HB 1001 (2023)', [2.95, 2.9, 0]],
  ['MS', '4% over $10,000', '3.75% over $10,000', 'The first $10,000 of taxable income stays untaxed. The rate keeps falling to 3% by 2030.', 'HB 1 (2025)', [4, 3.75, 10000]],
  ['MT', '5.65% top rate', '5.4% top rate', 'The 4.7% lower rate is unchanged but applies to a wider band of income.', 'HB 337 (2025)', null],
  ['NE', '4.55% top rate', '3.99% top rate', 'Final step of the phase-down that began in 2023.', 'LB 754 (2023)', null],
  ['NY', '3.9%–5.9% (lower five brackets)', '3.8%–5.8%', 'Rates on the bottom five brackets fall again; higher brackets are unchanged.', 'NY Tax Law §601', null],
  ['NC', '3.99% flat', '3.49% flat', 'A 2026 law replaced revenue triggers with a fixed schedule: 3.49% for 2027–2029, then 3.24% and 2.99%.', 'S.L. 2026-41 (S.B. 257)', [3.99, 3.49, 0]],
  ['RI', '3.75%–5.99%', 'same, plus 1% surtax over $1 million', 'New surtax on taxable income above $1 million, rising to 2% in 2028 and 3% from 2029, when the top rate reaches 8.99%.', 'H 7127 (FY2027 budget), signed June 12, 2026', null],
];
const PENDING = [
  ['GA', 'Georgia’s 4.99% flat rate is scheduled to fall to 4.865% in 2027 and 0.125 point a year after that toward 3.99%, but each step happens only if revenue tests are met. The Office of Planning and Budget was due to report on the tests by December 1, 2026; as of December 7 neither it nor the Department of Revenue had published the 2027 rate, so withholding stays at 4.99% until the department says otherwise.'],
];
export function stateTax({ request }) {
  const url = new URL(request.url);
  const ex = (f, inc) => f ? `${usd(Math.max(0, inc - f[2]) * (f[0] - f[1]) / 100)} less` : '—';
  const rows = ST27.map(([s, a, b, what, law, f]) => `<tr><td><a href="/paycheck-calculator/${stateSlug(s)}">${e(STATES[s])}</a></td><td class="num">${e(a)}</td><td class="num"><strong>${e(b)}</strong></td><td class="num">${ex(f, 75000)}</td></tr>`).join('');
  const detail = ST27.map(([s, , , what, law]) => `<h3>${e(STATES[s])}</h3><p>${e(what)} <span class="note">(${e(law)})</span></p>`).join('');
  const cuts = ST27.filter((r) => !['CO', 'RI'].includes(r[0])).map((r) => STATES[r[0]]);
  const faq = [
    ['Which states cut income taxes on January 1, 2027?', `${cuts.slice(0, -1).join(', ')} and ${cuts[cuts.length - 1]} lower some or all income tax rates in 2027. Hawaii also adds a higher top bracket while cutting lower ones.`],
    ['Which states raise income taxes in 2027?', 'Colorado replaces its 4.4% flat tax with graduated rates that rise to 8.4% on income above $1 million, and Rhode Island adds a 1% surtax on taxable income over $1 million. Hawaii adds a 13% top bracket for high earners.'],
    ['When will my paycheck change?', 'Employers switch to 2027 withholding tables with the first paycheck paid in January. The rate cuts apply to income earned from January 1, 2027, and show up in full on the return you file in 2028.'],
    ['Which states have no income tax?', 'Alaska, Florida, Nevada, New Hampshire, South Dakota, Tennessee, Texas, Washington and Wyoming do not tax wages. Washington taxes some capital gains.'],
  ];
  const body = `<h1>State income tax changes for 2027: who cuts, who raises</h1>
<p class="lede">Nine states change their income tax rates on January 1, 2027. Indiana, Mississippi, Montana, Nebraska, New York and North Carolina cut rates; Colorado switches from a flat tax to graduated rates that rise on high earners; Hawaii cuts lower brackets but adds a 13% top rate; and Rhode Island adds a surtax on income over $1 million.</p>
<div class="table-wrap"><table class="narrow-table wide"><thead><tr><th>State</th><th class="num">2026</th><th class="num">2027</th><th class="num">Tax on $75,000 taxable income</th></tr></thead><tbody>${rows}</tbody></table></div>
<p class="note">The last column is shown for flat-rate changes only. Click a state for its paycheck calculator.</p>
<h2 id="details">What changes in each state</h2>
${detail}
<h2 id="pending">Not yet settled</h2>
${PENDING.map(([s, t]) => `<p><strong>${e(STATES[s])}:</strong> ${e(t)}</p>`).join('')}
${faqBlock(faq)}
<p><a href="/tax-burden-by-state">Tax burden by state</a> · <a href="/paycheck-calculator">Paycheck calculator</a> · <a href="/january-1-2027-changes">Everything that changes January 1</a> · <a href="/year-end-tax-checklist">Year-end checklist</a> · <a href="/tax-changes-2027">Federal 2027 tax changes</a></p>
<p class="note">Sources: state statutes and revenue department notices listed with each state; Tax Foundation, State Tax Changes Taking Effect January 1; Colorado Legislative Council (Amendment 87). Rates apply to taxable income as each state defines it; local income taxes are not included.</p>`;
  return html(page({ title: `State Income Tax Changes 2027: 9 States Change Rates January 1 | ${SITE_NAME}`, description: 'Which states cut or raise income taxes in 2027: North Carolina 3.49%, Nebraska 3.99%, Indiana 2.9%, Mississippi 3.75%, Colorado’s new graduated tax and more.', canonical: `${url.origin}/state-income-tax-changes-2027`, path: '/tax-burden-by-state', body, jsonld: ld(faq) }), { maxAge: 86400 });
}

// ---------- Free tax filing ----------
export const FREE = { freeFileAgi: 89000, vita: 69000, season: 'the 2026 season' };
export function freeFiling({ request }) {
  const url = new URL(request.url);
  const faq = [
    ['Can I still use IRS Direct File?', 'No. The IRS ended Direct File, its own free filing tool, before the 2026 filing season and has not set a date to bring it back.'],
    ['What is the IRS Free File income limit?', `${usd(FREE.freeFileAgi)} of adjusted gross income in ${FREE.season}. The IRS usually announces the new limit in January. Each partner company sets its own extra rules (age, state, type of return), so check before you start.`],
    ['Is there a free option with no income limit?', 'Yes. Free File Fillable Forms are electronic versions of the paper forms, open to everyone, but they do no math checking or guidance and don’t file state returns. Military members and their families can also use MilTax regardless of income.'],
    ['Who can get free help from a person?', `The IRS’s Volunteer Income Tax Assistance (VITA) program helps people who generally earn about ${usd(FREE.vita)} or less, people with disabilities and limited-English speakers. Tax Counseling for the Elderly (TCE) and AARP Foundation Tax-Aide focus on people 60 and older.`],
    ['When does the 2027 filing season start?', 'The IRS usually opens in the last week of January (the 2026 season opened January 26) and Free File partners start accepting returns a few weeks earlier. Employers must send W-2s by February 1, 2027. Returns for 2026 are due April 15, 2027.'],
  ];
  const body = `<h1>How to file taxes for free in 2027</h1>
<p class="lede">IRS Direct File is gone, but most Americans can still file a federal return for free. IRS Free File guided software covered anyone with adjusted gross income of ${usd(FREE.freeFileAgi)} or less last season; Free File Fillable Forms have no income limit; and volunteers prepare returns for free for lower-income filers and people 60 and older. Answer a few questions to see which options fit you.</p>
<section class="chart-box" id="calc">
<h2>Find your free filing options</h2>
<div class="controls">
<label>2026 adjusted gross income ($)<input id="ff-i" type="number" min="0" step="1000" value="62000"></label>
<label>Your age<input id="ff-a" type="number" min="16" max="110" value="40"></label>
<label>Military member or family?<select id="ff-m"><option value="0">No</option><option value="1">Yes</option></select></label>
<label>Want software to guide you?<select id="ff-g"><option value="1">Yes</option><option value="0">No, I can fill in forms myself</option></select></label>
<label>Prefer a person to prepare it?<select id="ff-p"><option value="0">No</option><option value="1">Yes</option></select></label>
</div>
<div class="calc-result" id="ff-r">—</div>
<div class="table-wrap"><table class="narrow-table wide"><thead><tr><th>Option</th><th>Fits you?</th></tr></thead><tbody id="ff-t"></tbody></table></div>
</section>
<script>
(function () {
  var F = ${JSON.stringify(FREE)};
  var $ = function (x) { return document.getElementById('ff-' + x); };
  var usd = function (v) { return '$' + Math.round(v).toLocaleString('en-US'); };
  function run() {
    var i = Math.max(0, +$('i').value || 0), a = +$('a').value || 0, mil = $('m').value === '1', guide = $('g').value === '1', person = $('p').value === '1';
    var opts = [
      ['IRS Free File guided software', i <= F.freeFileAgi, i <= F.freeFileAgi ? 'Yes, under the ' + usd(F.freeFileAgi) + ' limit (partners add their own rules)' : 'No, over the ' + usd(F.freeFileAgi) + ' limit'],
      ['Free File Fillable Forms', true, guide ? 'Yes, but no guidance or state return' : 'Yes, no income limit'],
      ['VITA volunteer preparers', i <= F.vita, i <= F.vita ? 'Likely, income about ' + usd(F.vita) + ' or less' : 'Probably not, unless you have a disability or limited English'],
      ['TCE / AARP Tax-Aide', a >= 60, a >= 60 ? 'Yes, focused on people 60 and older' : 'Mainly for people 60 and older'],
      ['MilTax', mil, mil ? 'Yes, free software and help, no income limit' : 'Military members and families only'],
    ];
    var best = opts.filter(function (o) { return o[1]; }).map(function (o) { return o[0]; });
    if (person) best.sort(function (x, y) { return (/VITA|TCE/.test(y) ? 1 : 0) - (/VITA|TCE/.test(x) ? 1 : 0); });
    else if (guide) best.sort(function (x, y) { return (/guided|MilTax/.test(y) ? 1 : 0) - (/guided|MilTax/.test(x) ? 1 : 0); });
    $('r').textContent = 'Best fit: ' + best[0];
    $('t').innerHTML = opts.map(function (o) { return '<tr><td>' + o[0] + '</td><td>' + (o[1] ? '✓ ' : '✗ ') + o[2] + '</td></tr>'; }).join('');
  }
  document.querySelectorAll('#calc input, #calc select').forEach(function (el) { el.addEventListener('input', run); }); run();
})();
</script>
<h2 id="options">Free filing options compared</h2>
<div class="table-wrap"><table class="narrow-table wide"><thead><tr><th>Option</th><th>Who can use it</th><th>State return</th></tr></thead><tbody>
<tr><td>IRS Free File guided software</td><td>AGI ${usd(FREE.freeFileAgi)} or less (${FREE.season}); each partner sets extra rules</td><td>Some partners</td></tr>
<tr><td>Free File Fillable Forms</td><td>Anyone; you do the work</td><td>No</td></tr>
<tr><td>VITA</td><td>Generally ${usd(FREE.vita)} or less, disabilities, limited English</td><td>Usually</td></tr>
<tr><td>TCE and AARP Foundation Tax-Aide</td><td>Focus on people 60+</td><td>Usually</td></tr>
<tr><td>MilTax</td><td>Military members and families</td><td>Yes</td></tr>
<tr><td>IRS Direct File</td><td>Discontinued</td><td>—</td></tr>
</tbody></table></div>
${faqBlock(faq)}
<p><a href="/tax-refund-calculator">Estimate your refund</a> · <a href="/tax-refund-schedule">When you’ll get your refund</a> · <a href="/eitc-calculator">EITC calculator</a> · <a href="/new-tax-deductions">New deductions on Schedule 1-A</a></p>
<p class="note">Sources: IRS Free File, VITA/TCE and filing-season announcements; IRS notice of the end of Direct File. Limits shown are from the 2026 filing season; we update them when the IRS announces the 2027 numbers.</p>`;
  return html(page({ title: `How to File Taxes for Free in 2027: Free File, VITA and More | ${SITE_NAME}`, description: `Direct File is gone. Free ways to file your 2026 taxes in 2027: IRS Free File (AGI ${usd(FREE.freeFileAgi)} or less), Fillable Forms, VITA, TCE and MilTax, with a quick eligibility check.`, canonical: `${url.origin}/free-tax-filing`, path: '/tax-brackets', body, jsonld: ld(faq) }), { maxAge: 86400 });
}

// ---------- W-4 withholding checkup (2027) ----------
const W = {
  age65: { single: 2100, hoh: 2100, mfj: 1700 }, senior: 6000, seniorPhase: { single: 75000, hoh: 75000, mfj: 150000 },
  tips: 25000, ot: { single: 12500, hoh: 12500, mfj: 25000 }, tipPhase: { single: 150000, hoh: 150000, mfj: 300000 },
  car: 10000, carPhase: { single: 100000, hoh: 100000, mfj: 200000 }, ctc: CTC[2027].ctc, ctcPhase: { single: 200000, hoh: 200000, mfj: 400000 },
};
export function w4({ request }) {
  const url = new URL(request.url);
  const faq = [
    ['Should I update my W-4 for 2027?', 'Yes if you get tips or overtime, bought a new US-assembled car with a loan, are 65 or older, had a child, or got a big refund or bill last year. The 2026 and 2027 W-4s let you list the new deductions in Step 4(b), which lowers the tax taken from each paycheck.'],
    ['Where do the new deductions go on the W-4?', 'On the Deductions Worksheet (page 4), which now has lines for qualified tips, overtime, car loan interest and the senior deduction. Its total goes in Step 4(b). Child tax credits go in Step 3.'],
    ['Is it better to get a big refund?', 'A refund is money you lent the government at no interest. If you would rather have it through the year, lowering withholding to match your tax gets it into your paychecks instead.'],
    ['What if I claim too much?', 'You could owe tax when you file. If you owe $1,000 or more and paid less than 90% of this year’s tax (or 100% of last year’s), you may also owe an underpayment penalty.'],
  ];
  const body = `<h1>W-4 withholding calculator 2027: stop overpaying with every paycheck</h1>
<p class="lede">Most workers who qualify for the new deductions for tips, overtime, car loan interest or seniors are still having tax withheld as if those deductions did not exist. Enter your paycheck to see whether you are on track for a refund or a bill in 2027, and what to put in Step 3 and Step 4(b) of a new Form W-4.</p>
<section class="chart-box" id="calc">
<h2>Check your 2027 withholding</h2>
<div class="controls">
<label>Filing status<select id="w4-st"><option value="single">Single</option><option value="mfj">Married filing jointly</option><option value="hoh">Head of household</option></select></label>
<label>How often you are paid<select id="w4-f"><option value="52">Weekly</option><option value="26" selected>Every two weeks</option><option value="24">Twice a month</option><option value="12">Monthly</option></select></label>
<label>Gross pay per paycheck ($)<input id="w4-g" type="number" min="0" step="50" value="2500"></label>
<label>Federal income tax withheld per paycheck ($)<input id="w4-w" type="number" min="0" step="10" value="260"></label>
<label>Pre-tax 401(k)/health per paycheck ($)<input id="w4-p" type="number" min="0" step="10" value="0"></label>
<label>Other income for the year ($)<input id="w4-o" type="number" min="0" step="500" value="0"></label>
<label>Qualified tips for the year ($)<input id="w4-tp" type="number" min="0" step="500" value="8000"></label>
<label>Overtime premium for the year ($)<input id="w4-ot" type="number" min="0" step="500" value="0"></label>
<label>New-car loan interest for the year ($)<input id="w4-c" type="number" min="0" step="100" value="0"></label>
<label>People 65 or older<select id="w4-65"><option value="0">None</option><option value="1">One</option><option value="2">Two</option></select></label>
<label>Children under 17<input id="w4-k" type="number" min="0" max="10" value="0"></label>
</div>
<div class="calc-result" id="w4-r">—</div>
<div class="table-wrap"><table class="narrow-table wide"><tbody id="w4-t"></tbody></table></div>
<p class="note" id="w4-n"></p>
</section>
<script>
(function () {
  var T = ${JSON.stringify(T)}, R = ${JSON.stringify(W)};
  ${TAXJS}
  var $ = function (x) { return document.getElementById('w4-' + x); };
  var num = function (x) { return Math.max(0, +$(x).value || 0); };
  var usd = function (v) { return '$' + Math.round(v).toLocaleString('en-US'); };
  function run() {
    var st = $('st').value, f = +$('f').value, s65 = +$('65').value, kids = Math.floor(num('k'));
    if (st !== 'mfj' && s65 > 1) s65 = 1;
    var wages = (num('g') - num('p')) * f, agi = wages + num('o'), withheld = num('w') * f;
    var std = T['2027'].s[st] + s65 * R.age65[st];
    var cut = Math.ceil(Math.max(0, agi - R.tipPhase[st]) / 1000) * 100;
    var tips = Math.max(0, Math.min(num('tp'), R.tips) - cut), ot = Math.max(0, Math.min(num('ot'), R.ot[st]) - cut);
    var car = Math.max(0, Math.min(num('c'), R.car) - Math.ceil(Math.max(0, agi - R.carPhase[st]) / 1000) * 200);
    var senior = s65 * Math.max(0, R.senior - Math.max(0, agi - R.seniorPhase[st]) * 0.06);  // reduced per person
    var newDed = tips + ot + car + senior, taxable = Math.max(0, agi - std - newDed), bt = tax(T, '2027', st, taxable);
    var ctc = Math.max(0, kids * R.ctc - Math.ceil(Math.max(0, agi - R.ctcPhase[st]) / 1000) * 50);
    var owe = Math.max(0, bt[0] - ctc), gap = withheld - owe;
    $('r').textContent = gap >= 0 ? 'On track for a refund of about ' + usd(gap) + ' — ' + usd(gap / f) + ' a paycheck you could keep' : 'You may owe about ' + usd(-gap) + ' — withhold ' + usd(-gap / f) + ' more per paycheck';
    $('t').innerHTML = [['Tax withheld for the year', usd(withheld)], ['Estimated 2027 income tax', usd(owe)], ['New deductions (tips, overtime, car, senior)', usd(newDed)], ['W-4 Step 3 (credits)', usd(ctc)], ['W-4 Step 4(b) (deductions worksheet)', usd(newDed)], ['Top tax bracket', bt[1] + '%']]
      .map(function (r) { return '<tr><td>' + r[0] + '</td><td class="num"><strong>' + r[1] + '</strong></td></tr>'; }).join('');
    $('n').textContent = gap > 200 ? 'Entering these amounts on a new W-4 should cut withholding by roughly ' + usd(gap / f) + ' a paycheck. Give the form to your employer; it applies from the next payroll.' : gap < -200 ? 'Add ' + usd(-gap / f) + ' in Step 4(c) (extra withholding per paycheck) to avoid a bill and a possible underpayment penalty.' : 'Your withholding is close to your expected tax; no change needed.';
  }
  document.querySelectorAll('#calc input, #calc select').forEach(function (el) { el.addEventListener('input', run); }); run();
})();
</script>
${faqBlock(faq)}
<p><a href="/new-tax-deductions">The new deductions explained</a> · <a href="/no-tax-on-tips">No tax on tips</a> · <a href="/no-tax-on-overtime">No tax on overtime</a> · <a href="/paycheck-calculator">Paycheck calculator</a> · <a href="/tax-refund-calculator">Refund calculator</a></p>
<p class="note">Uses 2027 brackets and standard deductions (Rev. Proc. 2026-35, including the $${W.age65.single.toLocaleString('en-US')} / $${W.age65.mfj.toLocaleString('en-US')} additional amounts for age 65), the ${usd(W.ctc)} child tax credit and the Schedule 1-A deduction limits. Assumes one job; for two jobs or a working spouse, use the IRS Tax Withholding Estimator. Estimates only.</p>`;
  return html(page({ title: `W-4 Withholding Calculator 2027: Tips, Overtime and Senior Deductions | ${SITE_NAME}`, description: 'Check your 2027 federal withholding and see what to put in W-4 Step 3 and Step 4(b) for the new tips, overtime, car loan and senior deductions.', canonical: `${url.origin}/w4-calculator`, path: '/paycheck-calculator', body, jsonld: ld(faq) }), { maxAge: 86400 });
}

// ---------- Everything that changes January 1, 2027 ----------
export function jan1({ request }) {
  const url = new URL(request.url);
  const mw = Object.keys(MW).filter((s) => MW[s][1] != null).sort((a, b) => MW[b][1] - MW[a][1]);
  const mwRows = mw.map((s) => `<tr><td><a href="/minimum-wage">${e(STATES[s])}</a></td><td class="num">${usd2(MW[s][0])}</td><td class="num"><strong>${usd2(MW[s][1])}</strong></td></tr>`).join('');
  const t26 = TAX[2026], t27 = TAX[2027];
  const li = (h, t) => `<li><a href="${h}">${t}</a></li>`;
  const faq = [
    ['What changes on January 1, 2027?', `Federal tax brackets and the standard deduction rise (${usd(t27.std.mfj)} for married couples), the 401(k) limit goes to ${usd(L.k401[0])}, Social Security benefits rise ${COLA[2026]}%, the Medicare Part B premium becomes ${usd2(M.b)}, minimum wages rise in ${mw.length} states, and nine states change income tax rates. The Saver’s Match and the federal scholarship tax credit begin.`],
    ['Which states raise the minimum wage on January 1, 2027?', `${mw.map((s) => STATES[s]).join(', ')}.`],
  ];
  const body = `<h1>What changes on January 1, 2027</h1>
<p class="lede">New tax brackets, higher retirement limits, a ${COLA[2026]}% Social Security raise, bigger Medicare costs, minimum-wage increases in ${mw.length} states and income tax changes in nine more — here is everything that takes effect on New Year’s Day, with links to the details and calculators.</p>
<h2 id="taxes">Federal taxes</h2>
<ul>
${li('/tax-changes-2027', `Standard deduction ${usd(t26.std.single)} → ${usd(t27.std.single)} single, ${usd(t26.std.mfj)} → ${usd(t27.std.mfj)} married`)}
${li('/child-tax-credit-calculator', `Child tax credit ${usd(CTC[2026].ctc)} → ${usd(CTC[2027].ctc)} per child`)}
${li('/salt-deduction-calculator', `SALT cap ${usd(SALT[2026].cap)} → ${usd(SALT[2027].cap)}`)}
${li('/w4-calculator', 'New withholding tables — a good time to update your W-4')}
${li('/1099-threshold', `1099-NEC threshold rises to $2,100 for 2027 payments`)}
${li('/scholarship-tax-credit', 'Federal scholarship tax credit of up to $1,700 begins')}
</ul>
<h2 id="retirement">Retirement and Social Security</h2>
<ul>
${li('/contribution-limits', `401(k) limit ${usd(L.k401[1])} → ${usd(L.k401[0])}; HSA ${usd(L.hsaSelf[1])} → ${usd(L.hsaSelf[0])}`)}
${li('/roth-catch-up-calculator', `Catch-ups must be Roth if 2026 wages topped ${usd(L.rothCatchupWage[0])}`)}
${li('/savers-match-calculator', 'Saver’s Match: up to $1,000 a year deposited for lower-income savers')}
${li('/social-security-cola', `Social Security benefits up ${COLA[2026]}% (paid from January)`)}
</ul>
<h2 id="health">Health care</h2>
<ul>
${li('/medicare-costs', `Medicare Part B premium ${usd2(M.bPrev)} → ${usd2(M.b)}; deductible ${usd(M.bDedPrev)} → ${usd(M.bDed)}`)}
${li('/medicare-part-d-costs', `Part D out-of-pocket cap ${usd(PD.capPrev)} → ${usd(PD.cap)}`)}
${li('/aca-subsidy-calculator', 'ACA coverage year begins; open enrollment runs to January 15')}
</ul>
<h2 id="states">State income taxes</h2>
<ul>${ST27.map(([s, a, b]) => li('/state-income-tax-changes-2027', `${e(STATES[s])}: ${e(a)} → ${e(b)}`)).join('')}</ul>
<h2 id="minimum-wage">Minimum wage increases (${mw.length} states)</h2>
<div class="table-wrap"><table class="narrow-table wide"><thead><tr><th>State</th><th class="num">Now</th><th class="num">From Jan. 1, 2027</th></tr></thead><tbody>${mwRows}</tbody></table></div>
${faqBlock(faq)}
<p class="note">Sources: IRS Rev. Proc. 2026-35 and Notice 2026-66; SSA; CMS; US Department of Labor and state labor departments; state tax statutes. See each linked page for details.</p>`;
  return html(page({ title: `What Changes January 1, 2027: Taxes, Social Security, Medicare, Minimum Wage | ${SITE_NAME}`, description: `Everything that takes effect January 1, 2027: new tax brackets, 401(k) ${usd(L.k401[0])}, ${COLA[2026]}% Social Security COLA, Medicare ${usd2(M.b)}, minimum wage increases in ${mw.length} states and state tax changes.`, canonical: `${url.origin}/january-1-2027-changes`, path: '/tax-brackets', body, jsonld: ld(faq) }), { maxAge: 86400 });
}
