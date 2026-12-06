// SALT deduction calculator and child tax credit calculator.
// GET /salt-deduction-calculator, /child-tax-credit-calculator
import { escapeHtml as e } from './_lib.js';
import { page, html, SITE_NAME } from './_layout.js';
import { TAX } from './_tax.js';

const usd = (v) => '$' + Math.round(v).toLocaleString('en-US');
const faqBlock = (faq) => `<h2 id="faq">Questions</h2><div class="faq">${faq.map(([q, a]) => `<h3>${e(q)}</h3><p>${e(a)}</p>`).join('')}</div>`;
const ld = (faq) => ({ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) });
const T = Object.fromEntries(Object.entries(TAX).map(([y, t]) => [y, { r: t.rates, b: { single: t.single, mfj: t.mfj, hoh: t.hoh }, s: t.std }]));
const TAXJS = `function tax(T, y, st, inc) { var t = T[y], tops = t.b[st === 'mfs' ? 'mfj' : st], lo = 0, out = 0; for (var i = 0; i < t.r.length; i++) { var hi = i < tops.length ? (st === 'mfs' ? tops[i] / 2 : tops[i]) : Infinity; if (inc > lo) out += (Math.min(inc, hi) - lo) * t.r[i] / 100; lo = hi; } return out; }`;

// SALT cap (One Big Beautiful Bill Act, IRC 164(b)(7)): $40,000 in 2025, +1% a year through 2029, reduced by 30% of MAGI
// above $500,000 (+1% a year) but never below $10,000; half for married filing separately. Back to $10,000 in 2030.
export const SALT = { 2026: { cap: 40400, th: 505000 }, 2027: { cap: 40804, th: 510050 } };
export function saltCap(year, status, magi) {
  const s = SALT[year], half = status === 'mfs' ? 0.5 : 1;
  return Math.max(10000 * half, s.cap * half - Math.max(0, magi - s.th * half) * 0.3);
}

export function salt({ request }) {
  const url = new URL(request.url);
  const ex = [300000, 450000, 505000, 550000, 600000, 650000].map((m) => `<tr><td>${usd(m)}</td><td class="num"><strong>${usd(saltCap(2026, 'mfj', m))}</strong></td></tr>`).join('');
  const faq = [
    ['What is the SALT deduction cap for 2026?', '$40,400 for single and joint filers ($20,200 married filing separately), up from $40,000 in 2025. It rises 1% a year through 2029 and falls back to $10,000 in 2030 unless Congress acts.'],
    ['Who loses the higher cap?', 'The cap shrinks by 30 cents for every dollar of modified AGI above $505,000 in 2026 ($510,050 in 2027) and stops shrinking at $10,000, which it reaches at roughly $606,000 of income.'],
    ['Do I benefit if I take the standard deduction?', 'Only if your total itemized deductions — state and local taxes up to the cap, mortgage interest, charitable gifts and large medical bills — exceed the standard deduction ($32,200 for married couples, $16,100 for singles in 2026).'],
    ['Which taxes count?', 'State and local income taxes (or sales taxes instead, if you choose), plus property taxes on your home and car. Taxes paid through a pass-through entity election don’t count against the individual cap.'],
  ];
  const body = `<h1>SALT deduction calculator: the $40,400 cap and the high-income phase-down</h1>
<p class="lede">The 2025 tax law quadrupled the cap on deducting state and local taxes from $10,000 to $40,000. For 2026 the cap is $40,400, but it shrinks by 30% of income above $505,000 and bottoms out at $10,000 — creating an effective marginal tax rate well above the top bracket for households between about $505,000 and $606,000. Enter your taxes to see your capped deduction, whether itemizing beats the standard deduction, and what you save versus the old $10,000 cap.</p>
<section class="chart-box" id="calc">
<h2>Calculate your SALT deduction</h2>
<div class="controls">
<label>Tax year<select id="sa-y">${Object.keys(SALT).map((y) => `<option${y === '2026' ? ' selected' : ''}>${y}</option>`).join('')}</select></label>
<label>Filing status<select id="sa-st"><option value="mfj">Married filing jointly</option><option value="single">Single</option><option value="hoh">Head of household</option><option value="mfs">Married filing separately</option></select></label>
<label>Income (MAGI, $)<input id="sa-i" type="number" min="0" step="1000" value="350000"></label>
<label>State and local income tax ($)<input id="sa-s" type="number" min="0" step="100" value="18000"></label>
<label>Property tax ($)<input id="sa-p" type="number" min="0" step="100" value="14000"></label>
<label>Mortgage interest ($)<input id="sa-m" type="number" min="0" step="100" value="12000"></label>
<label>Charitable gifts and other itemized ($)<input id="sa-c" type="number" min="0" step="100" value="3000"></label>
</div>
<div class="calc-result" id="sa-r">—</div>
<div class="table-wrap"><table class="narrow-table wide"><tbody id="sa-t"></tbody></table></div>
<p class="note" id="sa-n"></p>
</section>
<script>
(function () {
  var T = ${JSON.stringify(T)}, S = ${JSON.stringify(SALT)};
  ${TAXJS}
  var $ = function (x) { return document.getElementById('sa-' + x); };
  var num = function (x) { return Math.max(0, +$(x).value || 0); };
  var usd = function (v) { return '$' + Math.round(v).toLocaleString('en-US'); };
  function cap(y, st, m) { var h = st === 'mfs' ? 0.5 : 1; return Math.max(10000 * h, S[y].cap * h - Math.max(0, m - S[y].th * h) * 0.3); }
  function run() {
    var y = $('y').value, st = $('st').value, m = num('i'), paid = num('s') + num('p'), other = num('m') + num('c');
    var c = cap(y, st, m), ded = Math.min(paid, c), oldDed = Math.min(paid, st === 'mfs' ? 5000 : 10000);
    var std = T[y].s[st === 'mfs' ? 'single' : st], item = ded + other, oldItem = oldDed + other;
    var best = Math.max(std, item), oldBest = Math.max(std, oldItem);
    var save = tax(T, y, st, Math.max(0, m - oldBest)) - tax(T, y, st, Math.max(0, m - best));
    $('r').textContent = 'SALT deduction ' + usd(ded) + (save > 0 ? ' — about ' + usd(save) + ' less tax than under the $10,000 cap' : '');
    $('t').innerHTML = [['State and local taxes paid', usd(paid)], ['Your SALT cap', usd(c)], ['Deductible SALT', usd(ded)], ['Total itemized deductions', usd(item)], ['Standard deduction', usd(std)], ['Better choice', item > std ? 'Itemize' : 'Standard deduction']]
      .map(function (r) { return '<tr><td>' + r[0] + '</td><td class="num"><strong>' + r[1] + '</strong></td></tr>'; }).join('');
    var th = S[y].th * (st === 'mfs' ? 0.5 : 1);
    $('n').textContent = m > th ? 'Your income is ' + usd(m - th) + ' over the ' + usd(th) + ' threshold, which cuts your cap by ' + usd(Math.min(S[y].cap * (st === 'mfs' ? 0.5 : 1) - c, (m - th) * 0.3)) + '. Each extra $1,000 of income in this range also removes $300 of deduction.' : 'Your income is below the ' + usd(th) + ' phase-down threshold, so you get the full cap.';
  }
  document.querySelectorAll('#calc input, #calc select').forEach(function (el) { el.addEventListener('input', run); }); run();
})();
</script>
<h2 id="phase">2026 SALT cap by income (married filing jointly)</h2>
<div class="table-wrap"><table class="narrow-table"><thead><tr><th>Modified AGI</th><th class="num">SALT cap</th></tr></thead><tbody>${ex}</tbody></table></div>
<div class="table-wrap"><table class="narrow-table"><thead><tr><th>Tax year</th><th class="num">Cap</th><th class="num">Phase-down starts</th></tr></thead><tbody><tr><td>2025</td><td class="num">$40,000</td><td class="num">$500,000</td></tr><tr><td>2026</td><td class="num">$40,400</td><td class="num">$505,000</td></tr><tr><td>2027</td><td class="num">$40,804</td><td class="num">$510,050</td></tr><tr><td>2028</td><td class="num">$41,212</td><td class="num">$515,151</td></tr><tr><td>2029</td><td class="num">$41,624</td><td class="num">$520,303</td></tr><tr><td>2030 on</td><td class="num">$10,000</td><td class="num">none</td></tr></tbody></table></div>
${faqBlock(faq)}
<p><a href="/property-tax">Property tax by county</a> · <a href="/tax-burden-by-state">Tax burden by state</a> · <a href="/tax-brackets">Tax brackets</a> · <a href="/new-tax-deductions">New deductions for tips, overtime and seniors</a></p>
<p class="note">Sources: IRC section 164(b)(7) as amended by the One Big Beautiful Bill Act (P.L. 119-21); 2026–2027 brackets and standard deductions from Rev. Proc. 2025-32 and 2026-35. Estimates only, not tax advice; the calculation ignores the alternative minimum tax and the 2026 limit on itemized deductions for the 37% bracket.</p>`;
  return html(page({ title: `SALT Deduction Calculator 2026: $40,400 Cap and the $505,000 Phase-Down | ${SITE_NAME}`, description: 'Calculate your 2026 or 2027 state and local tax (SALT) deduction under the new $40,400 cap, the 30% phase-down above $505,000, and your savings versus the old $10,000 cap.', canonical: `${url.origin}/salt-deduction-calculator`, path: '/tax-brackets', body, jsonld: ld(faq) }), { maxAge: 86400 });
}

// Child tax credit: $2,200 per child under 17 for 2026 ($1,700 refundable); $2,300 / $1,800 for 2027.
// Reduced $50 per $1,000 (or part) of MAGI above $200,000 ($400,000 joint). $500 for other dependents.
export const CTC = { 2026: { ctc: 2200, actc: 1700 }, 2027: { ctc: 2300, actc: 1800 } };

export function ctc({ request }) {
  const url = new URL(request.url);
  const faq = [
    ['How much is the child tax credit for 2026?', 'Up to $2,200 per child under 17 on your 2026 return (filed in 2027); up to $1,700 of it is refundable as the Additional Child Tax Credit. For 2027 it rises to $2,300, with $1,800 refundable.'],
    ['Who gets less than the full credit?', 'Families with low earnings: the refundable part is limited to 15% of earned income above $2,500, so the credit is only partly available until earnings reach the mid-teens of thousands. And at the top, it shrinks by $50 for each $1,000 of income above $200,000 ($400,000 for married couples).'],
    ['What are the eligibility rules?', 'The child must be under 17 at the end of the year, live with you more than half the year, and have a Social Security number. Under the 2025 law, at least one parent (both, if filing jointly with exceptions) must also have a Social Security number.'],
    ['What about older children and other relatives?', 'Dependents who don’t qualify — such as 17- and 18-year-olds, college students and dependent parents — can bring a $500 nonrefundable credit for other dependents.'],
  ];
  const body = `<h1>Child tax credit calculator 2026 and 2027</h1>
<p class="lede">The child tax credit is $2,200 per child under 17 for tax year 2026, the return most families file in early 2027, and $2,300 for 2027. Up to $1,700 per child ($1,800 in 2027) is refundable even if you owe no tax, but low earners get less: the refundable part is capped at 15% of earnings above $2,500. The credit phases out above $200,000 of income ($400,000 for married couples).</p>
<section class="chart-box" id="calc">
<h2>Calculate your child tax credit</h2>
<div class="controls">
<label>Tax year<select id="ct-y"><option>2026</option><option>2027</option></select></label>
<label>Filing status<select id="ct-st"><option value="mfj">Married filing jointly</option><option value="hoh">Head of household</option><option value="single">Single</option></select></label>
<label>Earned income ($)<input id="ct-e" type="number" min="0" step="1000" value="45000"></label>
<label>Other income ($)<input id="ct-o" type="number" min="0" step="1000" value="0"></label>
<label>Children under 17<input id="ct-k" type="number" min="0" max="12" value="2"></label>
<label>Other dependents<input id="ct-d" type="number" min="0" max="12" value="0"></label>
</div>
<div class="calc-result" id="ct-r">—</div>
<div class="table-wrap"><table class="narrow-table wide"><tbody id="ct-t"></tbody></table></div>
<p class="note" id="ct-n"></p>
</section>
<script>
(function () {
  var T = ${JSON.stringify(T)}, C = ${JSON.stringify(CTC)};
  ${TAXJS}
  var $ = function (x) { return document.getElementById('ct-' + x); };
  var num = function (x) { return Math.max(0, +$(x).value || 0); };
  var usd = function (v) { return '$' + Math.round(v).toLocaleString('en-US'); };
  function run() {
    var y = $('y').value, st = $('st').value, earned = num('e'), agi = earned + num('o'), k = Math.floor(num('k')), d = Math.floor(num('d'));
    var full = k * C[y].ctc + d * 500, cut = Math.ceil(Math.max(0, agi - (st === 'mfj' ? 400000 : 200000)) / 1000) * 50, cred = Math.max(0, full - cut);
    var t = tax(T, y, st, Math.max(0, agi - T[y].s[st]));
    var nonref = Math.min(t, cred), childPart = Math.max(0, Math.min(cred, k * C[y].ctc) - nonref);
    var refundable = Math.min(childPart, k * C[y].actc, Math.max(0, earned - 2500) * 0.15);
    var total = nonref + refundable;
    $('r').textContent = 'Child tax credit about ' + usd(total) + (k ? ' (' + usd(total / Math.max(1, k + d)) + ' per dependent)' : '');
    $('t').innerHTML = [['Maximum credit', usd(full)], ['Phase-out reduction', cut ? '−' + usd(Math.min(cut, full)) : 'none'], ['Income tax before credits', usd(t)], ['Used against your tax', usd(nonref)], ['Refundable (Additional Child Tax Credit)', usd(refundable)], ['Credit left unused', usd(Math.max(0, cred - total))]]
      .map(function (r) { return '<tr><td>' + r[0] + '</td><td class="num"><strong>' + r[1] + '</strong></td></tr>'; }).join('');
    $('n').textContent = cred - total > 1 ? 'You can’t use ' + usd(cred - total) + ' of the credit because your tax is low and the refundable part is limited to ' + usd(C[y].actc) + ' per child and 15% of earnings above $2,500.' : 'You receive the full credit you qualify for.';
  }
  document.querySelectorAll('#calc input, #calc select').forEach(function (el) { el.addEventListener('input', run); }); run();
})();
</script>
<h2 id="amounts">Credit amounts by year</h2>
<div class="table-wrap"><table class="narrow-table wide"><thead><tr><th>Tax year</th><th class="num">Per child</th><th class="num">Refundable up to</th><th class="num">Other dependents</th><th class="num">Phase-out starts</th></tr></thead><tbody>
<tr><td>2025</td><td class="num">$2,200</td><td class="num">$1,700</td><td class="num">$500</td><td class="num">$200,000 / $400,000</td></tr>
<tr><td>2026</td><td class="num">$2,200</td><td class="num">$1,700</td><td class="num">$500</td><td class="num">$200,000 / $400,000</td></tr>
<tr><td>2027</td><td class="num">$2,300</td><td class="num">$1,800</td><td class="num">$500</td><td class="num">$200,000 / $400,000</td></tr>
</tbody></table></div>
${faqBlock(faq)}
<p><a href="/tax-refund-calculator">Tax refund calculator</a> · <a href="/eitc-calculator">EITC calculator</a> · <a href="/trump-account-calculator">Trump Account calculator</a> · <a href="/child-care-costs">Child care costs</a></p>
<p class="note">Sources: IRC section 24 as amended by the One Big Beautiful Bill Act; IRS inflation adjustments for 2026 (Rev. Proc. 2025-32) and 2027 (Rev. Proc. 2026-35). Simplified: uses the standard deduction, ignores other credits and the alternative refundable formula for families with three or more children. Not tax advice.</p>`;
  return html(page({ title: `Child Tax Credit Calculator 2026 and 2027: $2,200 and $2,300 per Child | ${SITE_NAME}`, description: 'Calculate your child tax credit: $2,200 per child for 2026 ($1,700 refundable) and $2,300 for 2027 ($1,800 refundable), with the phase-in for low earners and phase-out above $200,000.', canonical: `${url.origin}/child-tax-credit-calculator`, path: '/tax-brackets', body, jsonld: ld(faq) }), { maxAge: 86400 });
}
