// Year-end tax pages: charitable deduction calculator, itemize-or-standard calculator, 1099 thresholds, year-end checklist.
import { escapeHtml as e } from './_lib.js';
import { page, html, SITE_NAME } from './_layout.js';
import { TAX } from './_tax.js';
import { SALT } from './tax-extras.js';
import { L } from './contribution-limits.js';

const usd = (v) => '$' + Math.round(v).toLocaleString('en-US');
const faqBlock = (faq) => `<h2 id="faq">Questions</h2><div class="faq">${faq.map(([q, a]) => `<h3>${e(q)}</h3><p>${e(a)}</p>`).join('')}</div>`;
const ld = (faq) => ({ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) });
const T = Object.fromEntries(Object.entries(TAX).map(([y, t]) => [y, { r: t.rates, b: { single: t.single, mfj: t.mfj, hoh: t.hoh }, s: t.std }]));
export const AGE65 = { 2026: { single: 2050, hoh: 2050, mfj: 1650 }, 2027: { single: 2100, hoh: 2100, mfj: 1700 } };
// Shared client-side tax engine (2026+ rules): brackets, SALT cap, 0.5% charity floor, $1,000/$2,000 non-itemizer
// charity deduction, 7.5% medical floor, and the 2/37 limit on itemized deductions for the 37% bracket.
const ENGINE = `var T = ${JSON.stringify(T)}, S = ${JSON.stringify(SALT)}, A65 = ${JSON.stringify(AGE65)};
function tax(y, st, inc) { var t = T[y], tops = t.b[st], lo = 0, out = 0, m = t.r[0]; for (var i = 0; i < t.r.length; i++) { var hi = i < tops.length ? tops[i] : Infinity; if (inc > lo) { out += (Math.min(inc, hi) - lo) * t.r[i] / 100; m = t.r[i]; } lo = hi; } return [out, m]; }
function saltCap(y, m) { return Math.max(10000, S[y].cap - Math.max(0, m - S[y].th) * 0.3); }
function calc(y, st, x) {
  var agi = x.agi, std = T[y].s[st] + (x.n65 || 0) * A65[y][st];
  var salt = Math.min(x.salt || 0, saltCap(y, agi)), char = Math.max(0, (x.gift || 0) - agi * 0.005);
  var med = Math.max(0, (x.med || 0) - agi * 0.075), item = salt + (x.mort || 0) + char + med + (x.other || 0);
  var top = T[y].b[st][T[y].b[st].length - 1], pre = Math.max(0, agi - item);
  var cut = item > 0 && pre > top ? 2 / 37 * Math.min(item, pre - top) : 0, itemNet = item - cut;
  var nonItem = Math.min(x.cash != null ? x.cash : (x.gift || 0), st === 'mfj' ? 2000 : 1000);
  var tStd = tax(y, st, Math.max(0, agi - std - nonItem)), tItem = tax(y, st, Math.max(0, agi - itemNet));
  var useItem = tItem[0] < tStd[0];
  return { std: std, nonItem: nonItem, salt: salt, char: char, med: med, item: item, cut: cut, itemNet: itemNet, tStd: tStd[0], tItem: tItem[0], best: useItem ? 'itemize' : 'standard', tax: Math.min(tStd[0], tItem[0]), rate: (useItem ? tItem : tStd)[1] };
}`;

// ---------- Charitable deduction ----------
export function charity({ request }) {
  const url = new URL(request.url);
  const faq = [
    ['Can I deduct donations if I take the standard deduction?', 'Yes, starting with 2026. Non-itemizers can deduct up to $1,000 of cash gifts to qualifying charities ($2,000 for married couples filing jointly) on top of the standard deduction. Gifts to donor-advised funds and private foundations, and gifts of goods, don’t count.'],
    ['What is the 0.5% floor?', 'If you itemize, only the part of your charitable gifts above 0.5% of your adjusted gross income is deductible from 2026 on. At $200,000 of AGI, the first $1,000 of gifts gives no deduction.'],
    ['What is the 35% cap?', 'For people in the 37% bracket, itemized deductions are trimmed so that each dollar deducted saves at most about 35 cents in federal tax.'],
    ['Does “bunching” still work?', 'Often better than before. Giving two years’ worth of donations in one year can push you over the standard deduction and above the 0.5% floor once instead of twice, while you take the standard deduction (plus up to $1,000/$2,000 of cash gifts) in the other year.'],
    ['What is the deadline?', 'Gifts count in the year they are made: a check mailed or a card charge made by December 31 counts for that year. Keep a receipt; gifts of $250 or more need a written acknowledgment from the charity.'],
  ];
  const body = `<h1>Charitable deduction calculator 2026: the new $1,000/$2,000 break and the 0.5% floor</h1>
<p class="lede">Starting with 2026 gifts, people who take the standard deduction can still deduct up to $1,000 of cash donations ($2,000 for married couples), while itemizers lose the first 0.5% of their income in gifts and top earners get at most 35 cents per dollar. Enter your plans to see how much a gift saves you this year, and whether bunching two years of giving into one would save more.</p>
<section class="chart-box" id="calc">
<h2>What does your donation save?</h2>
<div class="controls">
<label>Tax year<select id="ch-y"><option>2026</option><option>2027</option></select></label>
<label>Filing status<select id="ch-st"><option value="mfj">Married filing jointly</option><option value="single">Single</option><option value="hoh">Head of household</option></select></label>
<label>Adjusted gross income ($)<input id="ch-i" type="number" min="0" step="1000" value="150000"></label>
<label>State and local taxes paid ($)<input id="ch-s" type="number" min="0" step="100" value="12000"></label>
<label>Mortgage interest ($)<input id="ch-m" type="number" min="0" step="100" value="9000"></label>
<label>Cash gifts to charity this year ($)<input id="ch-g" type="number" min="0" step="100" value="3000"></label>
</div>
<div class="calc-result" id="ch-r">—</div>
<div class="table-wrap"><table class="narrow-table wide"><tbody id="ch-t"></tbody></table></div>
<p class="note" id="ch-n"></p>
</section>
<script>
(function () {
  ${ENGINE}
  var $ = function (x) { return document.getElementById('ch-' + x); };
  var num = function (x) { return Math.max(0, +$(x).value || 0); };
  var usd = function (v) { return '$' + Math.round(v).toLocaleString('en-US'); };
  function run() {
    var y = $('y').value, st = $('st').value, base = { agi: num('i'), salt: num('s'), mort: num('m') }, g = num('g');
    var none = calc(y, st, base), withG = calc(y, st, Object.assign({}, base, { gift: g })), saved = none.tax - withG.tax;
    var twoYrSplit = 2 * saved, bunched = none.tax - calc(y, st, Object.assign({}, base, { gift: 2 * g })).tax;
    $('r').textContent = 'Your ' + usd(g) + ' gift saves about ' + usd(saved) + ' in federal tax (' + (g ? Math.round(100 * saved / g) : 0) + ' cents per dollar)';
    $('t').innerHTML = [['Best choice with the gift', withG.best === 'itemize' ? 'Itemize (' + usd(withG.itemNet) + ')' : 'Standard deduction (' + usd(withG.std) + ') + ' + usd(withG.nonItem) + ' charity deduction'], ['Deductible if itemizing (after 0.5% floor)', usd(withG.char)], ['0.5% floor on your income', usd(base.agi * 0.005)], ['Tax saved giving ' + usd(g) + ' each year for 2 years', usd(twoYrSplit)], ['Tax saved giving ' + usd(2 * g) + ' in one year, nothing the next', usd(bunched)]]
      .map(function (r) { return '<tr><td>' + r[0] + '</td><td class="num"><strong>' + r[1] + '</strong></td></tr>'; }).join('');
    $('n').textContent = bunched > twoYrSplit + 50 ? 'Bunching saves about ' + usd(bunched - twoYrSplit) + ' more over two years. A donor-advised fund lets you take the deduction now and grant the money to charities over time (but DAF gifts don’t count for the non-itemizer deduction).' : twoYrSplit > bunched + 50 ? 'Giving every year saves about ' + usd(twoYrSplit - bunched) + ' more than bunching, because the non-itemizer deduction (up to ' + usd(st === 'mfj' ? 2000 : 1000) + ') can be used each year.' : 'Spreading gifts evenly works about as well as bunching for you.';
  }
  document.querySelectorAll('#calc input, #calc select').forEach(function (el) { el.addEventListener('input', run); }); run();
})();
</script>
${faqBlock(faq)}
<p><a href="/itemize-or-standard-deduction">Itemize or take the standard deduction?</a> · <a href="/salt-deduction-calculator">SALT deduction</a> · <a href="/year-end-tax-checklist">Year-end tax checklist</a> · <a href="/scholarship-tax-credit">$1,700 scholarship tax credit (2027)</a></p>
<p class="note">Sources: IRC sections 170(p) and 170(b)(1)(I) and section 68 as amended by the One Big Beautiful Bill Act; IRS IR-2026-135. Federal income tax only; the calculation uses the standard deduction for your status and treats the gift as cash to a public charity. Not tax advice.</p>`;
  return html(page({ title: `Charitable Deduction Calculator 2026: $1,000/$2,000 for Non-Itemizers, 0.5% Floor | ${SITE_NAME}`, description: 'How much does a donation save under the 2026 rules? The new $1,000/$2,000 deduction for non-itemizers, the 0.5% AGI floor, the 35% cap and whether bunching gifts saves more.', canonical: `${url.origin}/charitable-deduction-calculator`, path: '/tax-brackets', body, jsonld: ld(faq) }), { maxAge: 86400 });
}

// ---------- Itemize or standard ----------
export function itemize({ request }) {
  const url = new URL(request.url);
  const faq = [
    ['Should I itemize in 2026?', `Itemize if your deductible state and local taxes (up to the ${usd(SALT[2026].cap)} cap), mortgage interest and mortgage insurance, charitable gifts above 0.5% of income and medical costs above 7.5% of income add up to more than the standard deduction (${usd(TAX[2026].std.single)} single, ${usd(TAX[2026].std.mfj)} married). Remember that non-itemizers now get up to $1,000/$2,000 for cash gifts.`],
    ['Is mortgage insurance deductible again?', 'Yes. From 2026, private mortgage insurance (PMI) and FHA/VA/USDA mortgage insurance premiums on a loan to buy, build or improve your home count as mortgage interest again — permanently.'],
    ['How much mortgage interest can I deduct?', 'Interest on up to $750,000 of mortgage debt used to buy, build or improve your main and second home ($1 million for loans taken out before December 16, 2017). Home equity loans used for other purposes don’t qualify.'],
    ['Why did the SALT cap change my answer?', 'With the cap at $40,000-plus instead of $10,000, many homeowners in high-tax states itemize again. The cap shrinks for income above about $500,000.'],
  ];
  const body = `<h1>Itemize or take the standard deduction? 2026 and 2027 calculator</h1>
<p class="lede">The 2025 tax law changed the math: the SALT cap jumped to ${usd(SALT[2026].cap)}, mortgage insurance is deductible again, charitable gifts face a 0.5% floor for itemizers but a new $1,000/$2,000 deduction for everyone else, and top earners’ itemized deductions are trimmed. Enter your numbers to see which choice gives the lower tax.</p>
<section class="chart-box" id="calc">
<h2>Compare your deductions</h2>
<div class="controls">
<label>Tax year<select id="it-y"><option>2026</option><option>2027</option></select></label>
<label>Filing status<select id="it-st"><option value="mfj">Married filing jointly</option><option value="single">Single</option><option value="hoh">Head of household</option></select></label>
<label>Adjusted gross income ($)<input id="it-i" type="number" min="0" step="1000" value="180000"></label>
<label>People 65 or older<select id="it-65"><option value="0">None</option><option value="1">One</option><option value="2">Two</option></select></label>
<label>State and local income (or sales) tax ($)<input id="it-s" type="number" min="0" step="100" value="9000"></label>
<label>Property taxes ($)<input id="it-p" type="number" min="0" step="100" value="8000"></label>
<label>Mortgage interest ($)<input id="it-m" type="number" min="0" step="100" value="14000"></label>
<label>Mortgage insurance (PMI/MIP) ($)<input id="it-pmi" type="number" min="0" step="50" value="1200"></label>
<label>Charitable gifts ($)<input id="it-g" type="number" min="0" step="100" value="2500"></label>
<label>Medical and dental costs ($)<input id="it-med" type="number" min="0" step="100" value="0"></label>
</div>
<div class="calc-result" id="it-r">—</div>
<div class="table-wrap"><table class="narrow-table wide"><tbody id="it-t"></tbody></table></div>
<p class="note" id="it-n"></p>
</section>
<script>
(function () {
  ${ENGINE}
  var $ = function (x) { return document.getElementById('it-' + x); };
  var num = function (x) { return Math.max(0, +$(x).value || 0); };
  var usd = function (v) { return '$' + Math.round(v).toLocaleString('en-US'); };
  function run() {
    var y = $('y').value, st = $('st').value, n65 = +$('65').value; if (st !== 'mfj' && n65 > 1) n65 = 1;
    var r = calc(y, st, { agi: num('i'), n65: n65, salt: num('s') + num('p'), mort: num('m') + num('pmi'), gift: num('g'), med: num('med') });
    var diff = Math.abs(r.tStd - r.tItem);
    $('r').textContent = (r.best === 'itemize' ? 'Itemize' : 'Take the standard deduction') + ' — about ' + usd(diff) + ' less tax than the other choice';
    $('t').innerHTML = [['State and local taxes (after cap)', usd(r.salt)], ['Mortgage interest and insurance', usd(num('m') + num('pmi'))], ['Charity (after 0.5% floor)', usd(r.char)], ['Medical (above 7.5% of income)', usd(r.med)], ['Total itemized' + (r.cut ? ' (after 35% cap)' : ''), usd(r.itemNet)], ['Standard deduction', usd(r.std)], ['Plus non-itemizer charity deduction', usd(r.nonItem)], ['Federal tax if itemizing', usd(r.tItem)], ['Federal tax with standard deduction', usd(r.tStd)]]
      .map(function (x) { return '<tr><td>' + x[0] + '</td><td class="num"><strong>' + x[1] + '</strong></td></tr>'; }).join('');
    var gap = r.std + r.nonItem - r.itemNet;
    $('n').textContent = r.best === 'standard' && gap > 0 ? 'You would need about ' + usd(gap) + ' more in itemized deductions for itemizing to pay off — bunching charitable gifts or paying a January property tax bill in December could get you there.' : r.best === 'itemize' ? 'Itemizing beats the standard deduction by ' + usd(r.itemNet - r.std) + ' in deductions.' : '';
  }
  document.querySelectorAll('#calc input, #calc select').forEach(function (el) { el.addEventListener('input', run); }); run();
})();
</script>
${faqBlock(faq)}
<p><a href="/salt-deduction-calculator">SALT deduction calculator</a> · <a href="/charitable-deduction-calculator">Charitable deduction calculator</a> · <a href="/property-tax">Property tax by county</a> · <a href="/mortgage-rates">Mortgage rates</a></p>
<p class="note">Sources: IRC sections 63, 68, 163(h), 164(b)(7), 170 and 213 as amended by the One Big Beautiful Bill Act; 2026 and 2027 standard deductions from Rev. Proc. 2025-32 and 2026-35. Federal income tax only, excluding credits and the alternative minimum tax. Not tax advice.</p>`;
  return html(page({ title: `Itemize or Standard Deduction 2026? Calculator With SALT, PMI and Charity Rules | ${SITE_NAME}`, description: 'Should you itemize in 2026 or 2027? Compare the standard deduction with SALT up to $40,400, mortgage interest and PMI, charity after the 0.5% floor and medical costs.', canonical: `${url.origin}/itemize-or-standard-deduction`, path: '/tax-brackets', body, jsonld: ld(faq) }), { maxAge: 86400 });
}

// ---------- 1099 thresholds ----------
export const F1099 = { k: [20000, 200], nec: { 2025: 600, 2026: 2000, 2027: 2100 } };
export function forms1099({ request }) {
  const url = new URL(request.url);
  const faq = [
    ['When will I get a 1099-K from PayPal, Venmo or eBay?', `Only if you received more than ${usd(F1099.k[0])} in payments for goods or services AND had more than ${F1099.k[1]} transactions on that platform in the year. The 2025 tax law restored this threshold for all years, replacing the planned $600 rule. Some states require forms at lower amounts.`],
    ['What is the new 1099-NEC threshold?', `Businesses must send a 1099-NEC or 1099-MISC when they pay you ${usd(F1099.nec[2026])} or more in 2026, up from $600 — the first change since the 1950s. For payments in 2027 the threshold is ${usd(F1099.nec[2027])}, adjusted for inflation.`],
    ['Is income under the threshold tax-free?', 'No. The thresholds only decide whether a form is sent. All income from freelancing, gig work or selling things for a profit is taxable and must be reported, form or not.'],
    ['Do I owe tax when I sell used personal items?', 'Not if you sell them for less than you paid — a loss on personal items isn’t taxable (or deductible). If a 1099-K includes such sales, report them and show the cost so no tax is due.'],
    ['When do 1099s arrive?', 'Forms 1099-NEC and 1099-K for 2026 are due to recipients by February 1, 2027 (1099-K and 1099-MISC by mid-February in some cases). Self-employed people should also check whether they owe quarterly estimated tax; the fourth 2026 payment is due January 15, 2027.'],
  ];
  const body = `<h1>1099-K and 1099-NEC thresholds for 2026: $20,000 and $2,000</h1>
<p class="lede">Payment apps and online marketplaces send a 1099-K only when you receive more than ${usd(F1099.k[0])} across more than ${F1099.k[1]} transactions in a year, and businesses now send a 1099-NEC only when they pay a freelancer ${usd(F1099.nec[2026])} or more, up from $600. Fewer people will get forms in early 2027 — but the income is still taxable. Check whether you should expect a form.</p>
<section class="chart-box" id="calc">
<h2>Will you get a 1099 for 2026?</h2>
<div class="controls">
<label>Type of income<select id="f9-t"><option value="k">Sales or payments through an app or marketplace (PayPal, Venmo, Etsy, eBay…)</option><option value="nec">Freelance or contract pay from a business</option></select></label>
<label>Amount received in 2026 ($)<input id="f9-a" type="number" min="0" step="100" value="4500"></label>
<label>Number of transactions (apps only)<input id="f9-n" type="number" min="0" step="1" value="60"></label>
</div>
<div class="calc-result" id="f9-r">—</div>
<p class="note" id="f9-x"></p>
</section>
<script>
(function () {
  var F = ${JSON.stringify(F1099)};
  var $ = function (x) { return document.getElementById('f9-' + x); };
  var usd = function (v) { return '$' + Math.round(v).toLocaleString('en-US'); };
  function run() {
    var t = $('t').value, a = Math.max(0, +$('a').value || 0), n = Math.max(0, +$('n').value || 0);
    var yes = t === 'k' ? a > F.k[0] && n > F.k[1] : a >= F.nec[2026];
    $('n').parentNode.style.display = t === 'k' ? '' : 'none';
    $('r').textContent = yes ? 'Yes — expect a ' + (t === 'k' ? '1099-K' : '1099-NEC') + ' by early February 2027' : 'Probably no federal 1099' + (t === 'k' ? '-K' : '-NEC') + ' — but report the income anyway';
    $('x').textContent = t === 'k' ? (yes ? 'Both tests are met: over ' + usd(F.k[0]) + ' and over ' + F.k[1] + ' transactions.' : 'The platform sends a form only when both tests are met (over ' + usd(F.k[0]) + ' and over ' + F.k[1] + ' transactions). Some states set lower thresholds for state reporting.') : (yes ? 'The business paid you at least ' + usd(F.nec[2026]) + '.' : 'Payments under ' + usd(F.nec[2026]) + ' from one business in 2026 don’t require a 1099-NEC (it was $600 before).');
  }
  document.querySelectorAll('#calc input, #calc select').forEach(function (el) { el.addEventListener('input', run); }); run();
})();
</script>
<h2 id="thresholds">Thresholds by year</h2>
<div class="table-wrap"><table class="narrow-table wide"><thead><tr><th>Payments made in</th><th class="num">1099-NEC / 1099-MISC</th><th class="num">1099-K</th></tr></thead><tbody>
<tr><td>2025</td><td class="num">$600</td><td class="num">over $20,000 and 200 transactions</td></tr>
<tr><td>2026</td><td class="num"><strong>$2,000</strong></td><td class="num">over $20,000 and 200 transactions</td></tr>
<tr><td>2027</td><td class="num"><strong>${usd(F1099.nec[2027])}</strong></td><td class="num">over $20,000 and 200 transactions</td></tr>
</tbody></table></div>
${faqBlock(faq)}
<p><a href="/estimated-tax-calculator">Quarterly estimated tax</a> · <a href="/free-tax-filing">File for free</a> · <a href="/tax-refund-calculator">Refund calculator</a> · <a href="/year-end-tax-checklist">Year-end checklist</a></p>
<p class="note">Sources: One Big Beautiful Bill Act (P.L. 119-21) sections 70432 and 70433; IRS Instructions for Forms 1099-MISC and 1099-NEC (Rev. December 2026); Rev. Proc. 2026-35 (2027 threshold). Not tax advice.</p>`;
  return html(page({ title: `1099-K Threshold 2026 ($20,000) and 1099-NEC Threshold ($2,000): Will You Get a Form? | ${SITE_NAME}`, description: 'The 1099-K threshold is $20,000 and 200 transactions; the 1099-NEC threshold rises from $600 to $2,000 for 2026 and $2,100 for 2027. Check whether you will get a form.', canonical: `${url.origin}/1099-threshold`, path: '/tax-brackets', body, jsonld: ld(faq) }), { maxAge: 86400 });
}

// ---------- Year-end checklist ----------
export function checklist({ request }) {
  const url = new URL(request.url);
  const items = [
    ['Dec. 31', 'Max out your 401(k)', `Deferrals must come out of a 2026 paycheck: up to ${usd(L.k401[1])}, plus ${usd(L.k401cu[1])} at 50+. Ask payroll to raise your rate for the last check.`, '/contribution-limits'],
    ['Dec. 31', 'Give to charity', 'Cash gifts count in the year made. Non-itemizers can deduct up to $1,000/$2,000 for the first time; itemizers should consider bunching.', '/charitable-deduction-calculator'],
    ['Dec. 31', 'Harvest investment losses', 'Selling losers offsets gains and up to $3,000 of ordinary income. Don’t buy the same security back within 30 days (wash-sale rule).', '/capital-gains-tax-calculator'],
    ['Dec. 31', 'Decide on a Roth conversion', 'Conversions count in the year done. Check how much fits in your current bracket — and watch the ACA subsidy cliff and Medicare IRMAA tiers.', '/tax-brackets'],
    ['Dec. 31', 'Take required minimum distributions', 'Required at 73 and older. The penalty for missing one is 25% of the shortfall (10% if fixed quickly).', '/rmd-calculator'],
    ['Dec. 31', 'Prepay deductible expenses if you itemize', 'A January property tax bill or medical costs paid in December count this year — useful under the higher SALT cap.', '/itemize-or-standard-deduction'],
    ['Dec. 31', 'Fund a 529 plan for a state deduction', 'Most states with an income tax give a deduction or credit for 529 contributions made by December 31.', null],
    ['Dec. 31', 'Spend flexible spending account money', 'Unused health FSA money can be lost unless your plan offers a grace period or carryover.', null],
    ['Jan. 15', 'Pay fourth-quarter estimated tax', 'Due January 15, 2027 for freelancers, landlords and investors without enough withholding.', '/estimated-tax-calculator'],
    ['Jan. 15', 'Pick your 2027 health plan', 'Last day of ACA open enrollment in most states; check the 400% subsidy cliff.', '/aca-subsidy-calculator'],
    ['January', 'Update your W-4', 'Reflect tips, overtime, car loan interest and the senior deduction to stop overwithholding.', '/w4-calculator'],
    ['Apr. 15', 'IRA and HSA contributions for 2026', `You have until the filing deadline: IRA up to ${usd(L.ira[1])}, HSA up to ${usd(L.hsaSelf[1])} self-only / ${usd(L.hsaFam[1])} family.`, '/contribution-limits'],
  ];
  const faq = [
    ['What tax moves must be done by December 31?', '401(k) deferrals, charitable gifts, tax-loss harvesting, Roth conversions, required minimum distributions, prepaying deductible expenses and most state 529 deductions must be done by December 31 to count for the year.'],
    ['What can wait until April?', 'IRA and HSA contributions for 2026 can be made until April 15, 2027, as can a solo 401(k) employer contribution for the self-employed (until the return’s due date, including extensions).'],
  ];
  const body = `<h1>Year-end tax checklist 2026: what to do before December 31</h1>
<p class="lede">Most tax moves for 2026 have to be finished by December 31 — retirement plan deferrals, charitable gifts, loss harvesting, Roth conversions and required minimum distributions. A few can wait until January 15 or April 15. Tick off what applies to you; each item links to a calculator.</p>
<section class="chart-box" id="calc">
<div class="calc-result" id="ck-r">0 of ${items.length} done</div>
<div class="table-wrap"><table class="narrow-table wide"><thead><tr><th>Done</th><th>Deadline</th><th>Task</th></tr></thead><tbody>
${items.map(([d, t, x, h], i) => `<tr><td><input type="checkbox" id="ck-${i}" aria-label="${e(t)}"></td><td>${e(d)}</td><td><strong>${h ? `<a href="${h}">${e(t)}</a>` : e(t)}</strong><br><span class="note">${e(x)}</span></td></tr>`).join('')}
</tbody></table></div>
</section>
<script>
(function () {
  var n = ${items.length}, key = 'eg-ye-2026', saved = {};
  try { saved = JSON.parse(localStorage.getItem(key) || '{}'); } catch (err) {}
  function upd() { var c = 0, s = {}; for (var i = 0; i < n; i++) { var b = document.getElementById('ck-' + i); if (b.checked) { c++; s[i] = 1; } } document.getElementById('ck-r').textContent = c + ' of ' + n + ' done'; try { localStorage.setItem(key, JSON.stringify(s)); } catch (err) {} }
  for (var i = 0; i < n; i++) { var b = document.getElementById('ck-' + i); b.checked = !!saved[i]; b.addEventListener('change', upd); }
  upd();
})();
</script>
${faqBlock(faq)}
<p><a href="/january-1-2027-changes">What changes January 1, 2027</a> · <a href="/tax-changes-2027">2027 tax changes</a> · <a href="/free-tax-filing">File for free</a></p>
<p class="note">General information, not tax advice. Rules for RMDs, Roth conversions and state 529 deductions vary; check your plan and state.</p>`;
  return html(page({ title: `Year-End Tax Checklist 2026: 12 Moves Before December 31 | ${SITE_NAME}`, description: 'Year-end tax moves for 2026: max your 401(k), give to charity under the new rules, harvest losses, Roth conversions, RMDs, and what can wait until January 15 or April 15.', canonical: `${url.origin}/year-end-tax-checklist`, path: '/tax-brackets', body, jsonld: ld(faq) }), { maxAge: 86400 });
}
