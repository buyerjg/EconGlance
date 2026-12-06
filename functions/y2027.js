// New-for-2027 pages: Saver's Match, Roth catch-up rule, Medicare Part D costs, 2027 tax changes, federal scholarship tax credit.
import { escapeHtml as e } from './_lib.js';
import { page, html, SITE_NAME } from './_layout.js';
import { TAX } from './_tax.js';
import { L } from './contribution-limits.js';
import { M } from './medicare.js';
import { STATES, stateSlug } from './home-prices.js';
import { SALT, CTC } from './tax-extras.js';
import { EITC } from './tax-refund.js';
import { COLA } from './social-security.js';

const usd = (v) => '$' + Math.round(v).toLocaleString('en-US');
const usd2 = (v) => '$' + (+v).toFixed(2);
const faqBlock = (faq) => `<h2 id="faq">Questions</h2><div class="faq">${faq.map(([q, a]) => `<h3>${e(q)}</h3><p>${e(a)}</p>`).join('')}</div>`;
const ld = (faq) => ({ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) });
const T = Object.fromEntries(Object.entries(TAX).map(([y, t]) => [y, { r: t.rates, b: { single: t.single, mfj: t.mfj, hoh: t.hoh }, s: t.std }]));
const TAXJS = `function tax(T, y, st, inc) { var t = T[y], tops = t.b[st], lo = 0, out = 0, m = t.r[0]; for (var i = 0; i < t.r.length; i++) { var hi = i < tops.length ? tops[i] : Infinity; if (inc > lo) { out += (Math.min(inc, hi) - lo) * t.r[i] / 100; m = t.r[i]; } lo = hi; } return [out, m]; }`;
const rows2 = (r) => r.map(([a, b]) => `<tr><td>${a}</td><td class="num"><strong>${b}</strong></td></tr>`).join('');

// ---------- Saver's Match (IRC 6433; Notice 2026-48) ----------
// [full-match MAGI ceiling, phase-out range]; reduction = 50 x (MAGI - ceiling) / range, rounded down to a whole point.
export const SM = { mfj: [41000, 30000], hoh: [30750, 22500], single: [20500, 15000], cap: 2000 };
export function matchPct(status, magi) {
  const [th, range] = SM[status === 'mfs' ? 'single' : status];
  if (magi <= th) return 50;
  if (magi >= th + range) return 0;
  return 50 - Math.floor(50 * (magi - th) / range);
}

export function saversMatch({ request }) {
  const url = new URL(request.url);
  const ex = [[20000, 'single'], [25000, 'single'], [30000, 'single'], [41000, 'mfj'], [55000, 'mfj'], [65000, 'mfj']].map(([m, s]) => { const p = matchPct(s, m), n = s === 'mfj' ? 2 : 1; return `<tr><td>${s === 'mfj' ? 'Married, joint' : 'Single'}</td><td class="num">${usd(m)}</td><td class="num">${p}%</td><td class="num"><strong>${usd(SM.cap * p / 100 * n)}</strong></td></tr>`; }).join('');
  const faq = [
    ['What is the Saver’s Match?', 'A federal matching contribution that starts with retirement savings made in 2027. The government adds up to 50% of the first $2,000 you contribute to a 401(k), 403(b), governmental 457(b) or IRA — up to $1,000 per person, $2,000 for a married couple who both contribute. It replaces the Saver’s Credit for most people.'],
    ['Who qualifies for the full 50% match?', 'People with 2027 modified AGI of $20,500 or less (single or married filing separately), $30,750 or less (head of household) or $41,000 or less (married filing jointly). The match shrinks above those amounts and ends at $35,500, $53,250 and $71,000.'],
    ['Do I have to owe tax to get it?', 'No. Unlike the old Saver’s Credit, the match is paid into your retirement account even if you owe no income tax. You must be 18 or older by year-end, not a full-time student, not claimed as someone else’s dependent, and a US resident for tax purposes.'],
    ['How and when do I get the money?', 'You claim it on Form 8880-A with your 2027 tax return in 2028, naming the retirement account to receive it. The match is deposited there after the return is processed; it is not paid as cash or added to your refund.'],
    ['Is the match taxable?', 'It is treated like a pre-tax contribution: not taxed when deposited, but taxed when you withdraw it in retirement, even if it goes into a Roth IRA. Taking money out early can trigger repayment of the match.'],
  ];
  const body = `<h1>Saver’s Match calculator: get up to $1,000 a year for retirement savings</h1>
<p class="lede">Starting with contributions made in 2027, the federal government will add up to 50% of the first $2,000 that low- and moderate-income workers put into a 401(k) or IRA — up to $1,000 per person, deposited straight into the account. You don’t have to owe tax to get it. Enter your income and contributions to see your match.</p>
<section class="chart-box" id="calc">
<h2>Estimate your 2027 Saver’s Match</h2>
<div class="controls">
<label>Filing status<select id="sm-st"><option value="single">Single</option><option value="mfj">Married filing jointly</option><option value="hoh">Head of household</option><option value="mfs">Married filing separately</option></select></label>
<label>2027 income (MAGI, $)<input id="sm-i" type="number" min="0" step="500" value="28000"></label>
<label>Your 2027 contributions ($)<input id="sm-c" type="number" min="0" step="100" value="2000"></label>
<label>Spouse’s contributions ($, joint filers)<input id="sm-c2" type="number" min="0" step="100" value="0"></label>
</div>
<div class="calc-result" id="sm-r">—</div>
<div class="table-wrap"><table class="narrow-table wide"><tbody id="sm-t"></tbody></table></div>
<p class="note" id="sm-n"></p>
</section>
<script>
(function () {
  var S = ${JSON.stringify(SM)};
  var $ = function (x) { return document.getElementById('sm-' + x); };
  var num = function (x) { return Math.max(0, +$(x).value || 0); };
  var usd = function (v) { return '$' + Math.round(v).toLocaleString('en-US'); };
  function pct(st, m) { var p = S[st === 'mfs' ? 'single' : st], th = p[0], r = p[1]; if (m <= th) return 50; if (m >= th + r) return 0; return 50 - Math.floor(50 * (m - th) / r); }
  function run() {
    var st = $('st').value, m = num('i'), joint = st === 'mfj', p = pct(st, m);
    var c1 = Math.min(num('c'), S.cap), c2 = joint ? Math.min(num('c2'), S.cap) : 0, match = (c1 + c2) * p / 100;
    $('r').textContent = match > 0 ? 'Saver’s Match about ' + usd(match) + ' (' + p + '% of your contributions)' : (p ? 'Contribute to get a match of ' + p + '%' : 'No Saver’s Match at this income');
    var th = S[st === 'mfs' ? 'single' : st];
    $('t').innerHTML = [['Your match rate', p + '%'], ['Contributions that count', usd(c1 + c2) + (joint ? ' (up to $2,000 each)' : ' (up to $2,000)')], ['Federal match deposited', usd(match)], ['Full match up to', usd(th[0])], ['Match ends at', usd(th[0] + th[1])]]
      .map(function (r) { return '<tr><td>' + r[0] + '</td><td class="num"><strong>' + r[1] + '</strong></td></tr>'; }).join('');
    $('n').textContent = p === 50 && num('c') < S.cap ? 'Saving ' + usd(S.cap - num('c')) + ' more would add ' + usd((S.cap - num('c')) / 2) + ' to your match.' : p > 0 && p < 50 ? 'Pre-tax 401(k) or traditional IRA contributions lower your MAGI too: each ' + usd(th[1] / 50) + ' of income less raises your match rate by about one point.' : p === 0 ? 'Above ' + usd(th[0] + th[1]) + ' no match is paid. The Roth and traditional IRA rules still apply as usual.' : 'You get the full 50% match.';
  }
  document.querySelectorAll('#calc input, #calc select').forEach(function (el) { el.addEventListener('input', run); }); run();
})();
</script>
<h2 id="examples">Examples (each person contributes $2,000)</h2>
<div class="table-wrap"><table class="narrow-table wide"><thead><tr><th>Filing status</th><th class="num">MAGI</th><th class="num">Match rate</th><th class="num">Match</th></tr></thead><tbody>${ex}</tbody></table></div>
<h2 id="limits">2027 income limits</h2>
<div class="table-wrap"><table class="narrow-table wide"><thead><tr><th>Filing status</th><th class="num">Full 50% match</th><th class="num">Partial match</th><th class="num">No match</th></tr></thead><tbody>
<tr><td>Married filing jointly</td><td class="num">up to $41,000</td><td class="num">$41,001–$70,999</td><td class="num">$71,000+</td></tr>
<tr><td>Head of household</td><td class="num">up to $30,750</td><td class="num">$30,751–$53,249</td><td class="num">$53,250+</td></tr>
<tr><td>Single, married filing separately</td><td class="num">up to $20,500</td><td class="num">$20,501–$35,499</td><td class="num">$35,500+</td></tr>
</tbody></table></div>
${faqBlock(faq)}
<p><a href="/contribution-limits">2027 401(k) and IRA limits</a> · <a href="/retirement-calculator">Retirement calculator</a> · <a href="/eitc-calculator">EITC calculator</a> · <a href="/tax-changes-2027">All 2027 tax changes</a></p>
<p class="note">Sources: IRC section 6433 (SECURE 2.0 Act, section 103); IRS Notice 2026-48 (formula: the 50% rate is reduced by 50 × the excess of MAGI over the threshold ÷ the phase-out range, rounded down to a whole percentage point); IRS Saver’s Match page. Special rules apply to matches under $100. Estimates only.</p>`;
  return html(page({ title: `Saver’s Match Calculator 2027: Get Up to $1,000 for Retirement | ${SITE_NAME}`, description: 'Estimate your 2027 Saver’s Match: the federal government adds up to 50% of the first $2,000 you save in a 401(k) or IRA. Income limits $20,500 to $71,000.', canonical: `${url.origin}/savers-match-calculator`, path: '/contribution-limits', body, jsonld: ld(faq) }), { maxAge: 86400 });
}

// ---------- Roth catch-up rule (SECURE 2.0 section 603) ----------
export function rothCatchup({ request }) {
  const url = new URL(request.url);
  const th = L.rothCatchupWage[0], cu = L.k401cu[0], su = L.k401cu6063[0];
  const faq = [
    ['Who must make catch-up contributions as Roth in 2027?', `Workers 50 or older whose FICA (Social Security) wages from the employer sponsoring the plan were more than ${usd(th)} in 2026. Their catch-up contributions to a 401(k), 403(b) or governmental 457(b) must go in as Roth, after tax.`],
    ['What if my plan has no Roth option?', 'Then high earners covered by the rule cannot make catch-up contributions at all. They can still contribute up to the regular limit pre-tax.'],
    ['Does the rule apply to self-employed people?', 'The wage test uses FICA wages from the employer sponsoring the plan, shown in box 3 of the W-2. Self-employment income is not FICA wages, so sole proprietors and partners in their own plans are generally not covered by the rule.'],
    ['Is a Roth catch-up a bad deal?', 'Not necessarily. You pay tax now instead of later, and qualified withdrawals are tax-free. If your tax rate in retirement will be as high as today, the result is about the same; if it will be lower, pre-tax would have been better.'],
    ['How much can I contribute in 2027?', `${usd(L.k401[0])} regular, plus ${usd(cu)} catch-up at 50 or older (${usd(L.k401[0] + cu)} total). Workers who turn 60, 61, 62 or 63 in 2027 get a ${usd(su)} catch-up instead (${usd(L.k401[0] + su)} total).`],
  ];
  const body = `<h1>Roth catch-up rule calculator 2027: what it costs high earners</h1>
<p class="lede">If you are 50 or older and earned more than ${usd(th)} in FICA wages from your employer in 2026, your 2027 401(k) catch-up contributions — ${usd(cu)}, or ${usd(su)} at ages 60 to 63 — must go in as Roth. That means paying income tax on them now. Enter your situation to see whether the rule applies and how much tax it adds this year.</p>
<section class="chart-box" id="calc">
<h2>Does the Roth catch-up rule apply to you?</h2>
<div class="controls">
<label>Your age at the end of 2027<input id="rc-a" type="number" min="18" max="100" value="61"></label>
<label>2026 FICA wages from this employer (W-2 box 3, $)<input id="rc-w" type="number" min="0" step="1000" value="190000"></label>
<label>Filing status<select id="rc-st"><option value="mfj">Married filing jointly</option><option value="single">Single</option><option value="hoh">Head of household</option></select></label>
<label>2027 taxable income before catch-up ($)<input id="rc-ti" type="number" min="0" step="1000" value="190000"></label>
<label>State income tax rate (%)<input id="rc-s" type="number" min="0" max="15" step="0.1" value="5"></label>
<label>Plan offers Roth contributions?<select id="rc-r"><option value="1">Yes</option><option value="0">No</option></select></label>
</div>
<div class="calc-result" id="rc-out">—</div>
<div class="table-wrap"><table class="narrow-table wide"><tbody id="rc-t"></tbody></table></div>
<p class="note" id="rc-n"></p>
</section>
<script>
(function () {
  var T = ${JSON.stringify(T)}, P = { th: ${th}, cu: ${cu}, su: ${su}, k: ${L.k401[0]} };
  ${TAXJS}
  var $ = function (x) { return document.getElementById('rc-' + x); };
  var num = function (x) { return Math.max(0, +$(x).value || 0); };
  var usd = function (v) { return '$' + Math.round(v).toLocaleString('en-US'); };
  function run() {
    var a = num('a'), w = num('w'), st = $('st').value, ti = num('ti'), sr = num('s') / 100, roth = $('r').value === '1';
    if (a < 50) { $('out').textContent = 'Catch-up contributions start at age 50'; $('t').innerHTML = ''; $('n').textContent = 'Your 2027 limit is ' + usd(P.k) + '.'; return; }
    var amt = a >= 60 && a <= 63 ? P.su : P.cu, covered = w > P.th;
    var fed = tax(T, '2027', st, ti)[0] - tax(T, '2027', st, Math.max(0, ti - amt))[0], cost = fed + amt * sr;
    $('out').textContent = !covered ? 'The rule does not apply: you can make the ' + usd(amt) + ' catch-up pre-tax or Roth' : roth ? 'Your ' + usd(amt) + ' catch-up must be Roth — about ' + usd(cost) + ' more tax in 2027' : 'You cannot make catch-up contributions: your plan has no Roth option';
    $('t').innerHTML = [['Catch-up limit for your age', usd(amt)], ['2026 wages vs. ' + usd(P.th) + ' threshold', covered ? 'over by ' + usd(w - P.th) : 'under by ' + usd(P.th - w)], ['Federal tax on the catch-up', usd(fed) + ' (' + Math.round(100 * fed / amt) + '%)'], ['State tax on the catch-up', usd(amt * sr)], ['Total maximum 401(k) contribution', usd(P.k + amt)]]
      .map(function (r) { return '<tr><td>' + r[0] + '</td><td class="num"><strong>' + r[1] + '</strong></td></tr>'; }).join('');
    $('n').textContent = covered ? 'In exchange, the catch-up and its growth come out tax-free in retirement if you are 59½ and the Roth account is five years old. If you expect a combined tax rate below ' + Math.round(100 * cost / amt) + '% in retirement, pre-tax would have been cheaper; above it, Roth comes out ahead.' : 'Pre-tax contributions would save about ' + usd(cost) + ' in 2027 taxes.';
  }
  document.querySelectorAll('#calc input, #calc select').forEach(function (el) { el.addEventListener('input', run); }); run();
})();
</script>
<h2 id="limits">2027 401(k) limits</h2>
<div class="table-wrap"><table class="narrow-table wide"><thead><tr><th>Age at end of 2027</th><th class="num">Regular</th><th class="num">Catch-up</th><th class="num">Total</th></tr></thead><tbody>
<tr><td>Under 50</td><td class="num">${usd(L.k401[0])}</td><td class="num">—</td><td class="num"><strong>${usd(L.k401[0])}</strong></td></tr>
<tr><td>50–59 and 64+</td><td class="num">${usd(L.k401[0])}</td><td class="num">${usd(cu)}</td><td class="num"><strong>${usd(L.k401[0] + cu)}</strong></td></tr>
<tr><td>60–63</td><td class="num">${usd(L.k401[0])}</td><td class="num">${usd(su)}</td><td class="num"><strong>${usd(L.k401[0] + su)}</strong></td></tr>
</tbody></table></div>
${faqBlock(faq)}
<p><a href="/contribution-limits">All 2027 contribution limits</a> · <a href="/tax-brackets">2027 tax brackets</a> · <a href="/retirement-calculator">Retirement calculator</a> · <a href="/tax-changes-2027">All 2027 tax changes</a></p>
<p class="note">Sources: IRC section 414(v)(7) (SECURE 2.0 Act, section 603) and final regulations; IRS Notice 2026-66 (2027 limits, wage threshold ${usd(th)}); 2027 tax brackets from Rev. Proc. 2026-35. The tax estimate treats the catch-up as the top slice of your income. Not tax advice.</p>`;
  return html(page({ title: `Roth Catch-Up Rule 2027 Calculator: ${usd(th)} Wage Threshold | ${SITE_NAME}`, description: `Check if your 2027 401(k) catch-up (${usd(cu)}, or ${usd(su)} at 60–63) must be Roth because you earned over ${usd(th)} in 2026, and how much extra tax it means.`, canonical: `${url.origin}/roth-catch-up-calculator`, path: '/contribution-limits', body, jsonld: ld(faq) }), { maxAge: 86400 });
}

// ---------- Medicare Part D 2027 ----------
export const PD = { year: 2027, ded: 700, dedPrev: 615, cap: 2400, capPrev: 2100, coins: 25, insulin: 35, bbp: 41.33, bbpPrev: 38.99, avgPdp: 36, avgPdpPrev: 35.09 };
export function partD({ request }) {
  const url = new URL(request.url);
  const capCost = PD.ded + (PD.cap - PD.ded) / (PD.coins / 100);
  const tiers = M.tiers.map((t, i) => [i === 0 ? `${usd(t[0])} or less` : t[0] === Infinity ? `above ${usd(M.tiers[i - 1][0])}` : `${usd(M.tiers[i - 1][0] + 1)}–${usd(t[0])}`, t[3]]);
  const faq = [
    [`What is the Part D out-of-pocket cap for ${PD.year}?`, `${usd(PD.cap)}, up from ${usd(PD.capPrev)} in 2026. After your covered drug costs reach that amount, you pay nothing more for covered Part D drugs for the rest of the year. Premiums and drugs your plan doesn’t cover don’t count toward it.`],
    [`What is the Part D deductible for ${PD.year}?`, `Plans can charge a deductible of up to ${usd(PD.ded)} (up from ${usd(PD.dedPrev)}). The deductible counts toward the ${usd(PD.cap)} cap; it is not added on top. Many plans charge less or no deductible for some drug tiers.`],
    ['How much will I pay after the deductible?', `In the standard benefit, 25% of the drug’s cost until you reach the cap. Plans may use flat copays instead. With the maximum deductible, you hit the cap once your drugs’ total cost reaches about ${usd(capCost)} for the year.`],
    ['Can I spread my drug costs over the year?', `Yes. The Medicare Prescription Payment Plan lets you pay out-of-pocket drug costs in monthly installments instead of at the pharmacy. If you hit the cap in January, that works out to about ${usd(PD.cap / 12)} a month. Ask your plan to enroll.`],
    ['What happened to Part D premiums?', `The temporary premium stabilization program ended for ${PD.year}. CMS projected the average stand-alone drug plan premium at about $${PD.avgPdp} a month, but premiums vary widely by plan, and high-income enrollees also pay an IRMAA surcharge.`],
  ];
  const body = `<h1>Medicare Part D costs ${PD.year}: ${usd(PD.cap)} out-of-pocket cap calculator</h1>
<p class="lede">Medicare drug plans cap what you pay for covered prescriptions at ${usd(PD.cap)} in ${PD.year}, up from ${usd(PD.capPrev)}, and the maximum deductible rises to ${usd(PD.ded)}. The temporary subsidy that held down stand-alone plan premiums has ended. Enter your monthly drug costs and premium to see your yearly total, the month you would reach the cap, and what monthly installments would look like.</p>
<section class="chart-box" id="calc">
<h2>Estimate your ${PD.year} Part D costs</h2>
<div class="controls">
<label>Full monthly cost of your drugs ($, plan price)<input id="pd-c" type="number" min="0" step="10" value="900"></label>
<label>Plan deductible ($)<input id="pd-d" type="number" min="0" max="${PD.ded}" step="5" value="${PD.ded}"></label>
<label>Monthly plan premium ($)<input id="pd-p" type="number" min="0" step="1" value="${PD.avgPdp}"></label>
<label>${M.incomeYear} income (for IRMAA)<select id="pd-i">${tiers.map((t, i) => `<option value="${t[1]}">${t[0]} single${t[1] ? ` (+${usd2(t[1])}/mo)` : ''}</option>`).join('')}</select></label>
</div>
<div class="calc-result" id="pd-r">—</div>
<div class="table-wrap"><table class="narrow-table wide"><tbody id="pd-t"></tbody></table></div>
<p class="note" id="pd-n"></p>
</section>
<script>
(function () {
  var P = ${JSON.stringify(PD)};
  var $ = function (x) { return document.getElementById('pd-' + x); };
  var num = function (x) { return Math.max(0, +$(x).value || 0); };
  var usd = function (v) { return '$' + Math.round(v).toLocaleString('en-US'); };
  var MO = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  function run() {
    var c = num('c'), d = Math.min(num('d'), P.ded), prem = num('p') + (+$('i').value || 0), spent = 0, hit = -1;
    for (var m = 0; m < 12; m++) { var cum = c * (m + 1); spent = Math.min(P.cap, Math.min(cum, d) + Math.max(0, cum - d) * P.coins / 100); if (hit < 0 && spent >= P.cap - 0.5) hit = m; }
    var total = spent + prem * 12;
    $('r').textContent = 'About ' + usd(total) + ' a year for Part D (' + usd(spent) + ' for drugs + ' + usd(prem * 12) + ' in premiums)';
    $('t').innerHTML = [['Yearly drug cost at full price', usd(c * 12)], ['You pay for drugs', usd(spent)], ['Reach the ' + usd(P.cap) + ' cap', hit >= 0 ? 'in ' + MO[hit] : 'not this year'], ['Premiums (incl. IRMAA)', usd(prem * 12)], ['Payment plan installment (if enrolled in January)', usd(spent / 12) + '/month']]
      .map(function (r) { return '<tr><td>' + r[0] + '</td><td class="num"><strong>' + r[1] + '</strong></td></tr>'; }).join('');
    $('n').textContent = hit >= 0 ? 'After ' + MO[hit] + ' you pay $0 for covered drugs for the rest of the year.' + (hit < 3 ? ' Because you reach the cap early, the Prescription Payment Plan would spread that ' + usd(spent) + ' over 12 months instead of paying it at the pharmacy in the first months.' : '') : 'You stay under the cap. Insulin covered by your plan costs no more than $' + P.insulin + ' a month regardless.';
  }
  document.querySelectorAll('#calc input, #calc select').forEach(function (el) { el.addEventListener('input', run); }); run();
})();
</script>
<h2 id="changes">Part D: 2026 vs. ${PD.year}</h2>
<div class="table-wrap"><table class="narrow-table wide"><thead><tr><th></th><th class="num">2026</th><th class="num">${PD.year}</th></tr></thead><tbody>
<tr><td>Out-of-pocket cap</td><td class="num">${usd(PD.capPrev)}</td><td class="num"><strong>${usd(PD.cap)}</strong></td></tr>
<tr><td>Maximum deductible</td><td class="num">${usd(PD.dedPrev)}</td><td class="num"><strong>${usd(PD.ded)}</strong></td></tr>
<tr><td>Base beneficiary premium</td><td class="num">${usd2(PD.bbpPrev)}</td><td class="num"><strong>${usd2(PD.bbp)}</strong></td></tr>
<tr><td>Average stand-alone plan premium (CMS projection)</td><td class="num">${usd2(PD.avgPdpPrev)}</td><td class="num"><strong>${usd2(PD.avgPdp)}</strong></td></tr>
<tr><td>Insulin cost-sharing cap</td><td class="num">$35/month</td><td class="num"><strong>$35/month</strong></td></tr>
</tbody></table></div>
${faqBlock(faq)}
<p><a href="/medicare-costs">Medicare Part B premium and IRMAA</a> · <a href="/social-security-cola">Social Security COLA</a> · <a href="/senior-tax-deduction">$6,000 senior deduction</a> · <a href="/tax-changes-2027">All 2027 changes</a></p>
<p class="note">Sources: CMS ${PD.year} Part D redesign program instructions and announcement of July 28, 2026 (base beneficiary premium ${usd2(PD.bbp)}); CMS press release of Sept. 28, 2026 (average premium); IRMAA from the CMS fact sheet for ${PD.year}. Uses the standard benefit design (25% coinsurance after the deductible); your plan’s copays and coverage rules differ. Medicare Plan Finder shows exact costs.</p>`;
  return html(page({ title: `Medicare Part D ${PD.year}: ${usd(PD.cap)} Out-of-Pocket Cap and Cost Calculator | ${SITE_NAME}`, description: `Medicare Part D ${PD.year}: out-of-pocket cap ${usd(PD.cap)}, deductible up to ${usd(PD.ded)}, premiums and IRMAA. Calculate your yearly drug costs and when you hit the cap.`, canonical: `${url.origin}/medicare-part-d-costs`, path: '/medicare-costs', body, jsonld: ld(faq) }), { maxAge: 86400 });
}

// ---------- Federal scholarship tax credit (IRC 25F) ----------
// IRS list of states electing to participate for 2027, as of Nov. 13, 2026.
export const FSTC_ASOF = 'November 13, 2026';
export const FSTC = new Set(['AL', 'AK', 'AR', 'CO', 'FL', 'GA', 'ID', 'IN', 'IA', 'KS', 'KY', 'LA', 'MS', 'MO', 'MT', 'NE', 'NV', 'NH', 'NM', 'NC', 'ND', 'OH', 'OK', 'SC', 'SD', 'TN', 'TX', 'UT', 'VA', 'WV', 'WY']);
const SLUG2ST = Object.fromEntries(Object.keys(STATES).map((s) => [stateSlug(s), s]));
const fstcFaq = (name, inList) => [
  ['How does the federal scholarship tax credit work?', 'Starting January 1, 2027, you can donate cash to an approved scholarship granting organization (SGO) and take a dollar-for-dollar federal tax credit of up to $1,700 — $3,400 for a married couple filing jointly. The SGO uses the money for K-12 scholarships, including private school tuition, tutoring and other education expenses.'],
  [`Can I claim the credit if I live in ${name}?`, inList ? `Yes. ${name} has elected to participate, so SGOs on its approved list can give scholarships to students there. You can also give to an approved SGO in any other participating state.` : `Yes — the credit doesn’t depend on where you live. You can give to an approved SGO in any participating state. But ${name} is not on the IRS list of participating states as of ${FSTC_ASOF}, so SGOs could not award these scholarships to students in ${name} unless the state opts in.`],
  ['Is the credit refundable?', 'No. It can reduce your federal income tax to zero but not below; unused credit can be carried forward for up to five years. You cannot also deduct the same gift as a charitable contribution, and the credit is reduced by any state tax credit you get for the gift.'],
  ['Which students can get the scholarships?', 'K-12 students in households with income no more than 300% of the area median gross income, who are eligible to attend a public elementary or secondary school.'],
  ['What is the deadline for states?', 'States had to file an advance election (Form 15714) by January 1, 2027 and submit their list of approved SGOs by February 15, 2027. Only gifts to an SGO on a state’s list at the time of the gift qualify.'],
];
function fstcCalc() {
  return `<section class="chart-box" id="calc">
<h2>What a donation costs you</h2>
<div class="controls">
<label>Filing status<select id="fs-st"><option value="mfj">Married filing jointly</option><option value="single">Single</option><option value="hoh">Head of household</option></select></label>
<label>Donation ($)<input id="fs-d" type="number" min="0" step="100" value="1700"></label>
<label>2027 federal income tax you expect to owe ($)<input id="fs-t" type="number" min="0" step="500" value="8000"></label>
</div>
<div class="calc-result" id="fs-r">—</div>
<p class="note" id="fs-n"></p>
</section>
<script>
(function () {
  var $ = function (x) { return document.getElementById('fs-' + x); };
  var usd = function (v) { return '$' + Math.round(v).toLocaleString('en-US'); };
  function run() {
    var cap = $('st').value === 'mfj' ? 3400 : 1700, d = Math.max(0, +$('d').value || 0), t = Math.max(0, +$('t').value || 0);
    var cr = Math.min(d, cap), now = Math.min(cr, t);
    $('r').textContent = 'Tax credit ' + usd(cr) + ' — your donation costs you ' + usd(d - now) + ' after the credit this year';
    $('n').textContent = (d > cap ? 'Only ' + usd(cap) + ' of the gift earns the credit; the rest may be deductible if you itemize. ' : '') + (cr > now ? usd(cr - now) + ' of the credit exceeds your tax and carries forward up to five years.' : 'The full credit is used against your 2027 tax.');
  }
  document.querySelectorAll('#calc input, #calc select').forEach(function (el) { el.addEventListener('input', run); }); run();
})();
</script>`;
}
export function scholarship({ request }) {
  const url = new URL(request.url);
  const all = Object.keys(STATES).filter((s) => s !== 'DC').sort((a, b) => STATES[a].localeCompare(STATES[b]));
  const yes = all.filter((s) => FSTC.has(s)), no = [...all.filter((s) => !FSTC.has(s)), 'DC'];
  const li = (arr) => arr.map((s) => `<a href="/scholarship-tax-credit/${stateSlug(s)}">${e(STATES[s])}</a>`).join('');
  const faq = fstcFaq('your state', true).filter((_, i) => i !== 1);
  const body = `<h1>Federal scholarship tax credit 2027: which states are in</h1>
<p class="lede">From January 1, 2027, taxpayers can give up to $1,700 ($3,400 for married couples) to approved K-12 scholarship granting organizations and get every dollar back as a federal tax credit. Scholarships can only go to students in states that opt in: ${yes.length} states were on the IRS participation list as of ${FSTC_ASOF}.</p>
${fstcCalc()}
<h2 id="in">Participating states (${yes.length})</h2>
<div class="link-list">${li(yes)}</div>
<h2 id="out">Not on the IRS list yet (${no.length})</h2>
<div class="link-list">${li(no.filter((s) => s !== 'DC'))}<span>District of Columbia</span></div>
<p class="note">States not on the list as of ${FSTC_ASOF} still had until January 1, 2027 to file an advance election. Residents of any state can donate to SGOs in participating states and claim the credit.</p>
${faqBlock(faq)}
<p><a href="/tax-changes-2027">All 2027 tax changes</a> · <a href="/child-tax-credit-calculator">Child tax credit</a> · <a href="/salt-deduction-calculator">SALT deduction</a></p>
<p class="note">Sources: IRC section 25F (One Big Beautiful Bill Act, section 70411); IRS, Federal Scholarship Tax Credit — participating states (list as of ${FSTC_ASOF}). Not tax advice.</p>`;
  return html(page({ title: `Federal Scholarship Tax Credit 2027: $1,700 Credit and the ${yes.length} Participating States | ${SITE_NAME}`, description: `The $1,700 federal scholarship tax credit starts in 2027. See the ${yes.length} states opted in, how the credit works and what a donation costs you.`, canonical: `${url.origin}/scholarship-tax-credit`, path: '/tax-brackets', body, jsonld: ld(faq) }), { maxAge: 86400 });
}
export function scholarshipState({ request, params }) {
  const url = new URL(request.url);
  const st = SLUG2ST[params.state];
  if (!st || st === 'DC') return html(page({ title: `Not found | ${SITE_NAME}`, description: '', noindex: true, body: '<h1>Not found</h1><p><a href="/scholarship-tax-credit">See all states</a></p>' }), { status: 404 });
  const name = STATES[st], inList = FSTC.has(st), faq = fstcFaq(name, inList);
  const body = `<h1>${e(name)} and the federal scholarship tax credit: ${inList ? 'participating' : 'not on the list'}</h1>
<p class="lede">${inList ? `${e(name)} has opted in to the federal scholarship tax credit for 2027, so approved scholarship granting organizations can give K-12 scholarships to ${e(name)} students. Taxpayers anywhere can give up to $1,700 ($3,400 for married couples) and get it back as a federal tax credit.` : `${e(name)} was not on the IRS list of participating states as of ${FSTC_ASOF}, so scholarship granting organizations could not award federally credited scholarships to its students unless the state opted in by January 1, 2027. ${e(name)} residents can still claim the $1,700 credit by giving to an SGO in a participating state.`}</p>
${fstcCalc()}
${faqBlock(faq)}
<p><a href="/scholarship-tax-credit">All states</a> · <a href="/tax-burden-by-state">Tax burden in ${e(name)}</a> · <a href="/child-care-costs/${stateSlug(st)}">Child care costs in ${e(name)}</a></p>
<p class="note">Source: IRS, Federal Scholarship Tax Credit — participating states (as of ${FSTC_ASOF}); IRC section 25F. Check the IRS page and your state’s education department for the current list of approved SGOs.</p>`;
  return html(page({ title: `${name} Federal Scholarship Tax Credit 2027: ${inList ? 'Participating' : 'Not on the IRS List'} | ${SITE_NAME}`, description: `Is ${name} in the 2027 federal scholarship tax credit program? ${inList ? 'Yes' : 'Not as of ' + FSTC_ASOF}. How the $1,700 credit works for ${name} taxpayers and students.`, canonical: `${url.origin}/scholarship-tax-credit/${params.state}`, path: '/tax-brackets', body, jsonld: ld(faq) }), { maxAge: 86400 });
}

// ---------- 2027 tax changes overview ----------
export function changes2027({ request }) {
  const url = new URL(request.url);
  const a = TAX[2026], b = TAX[2027];
  const r = (label, x, y, link) => `<tr><td>${link ? `<a href="${link}">${label}</a>` : label}</td><td class="num">${x}</td><td class="num"><strong>${y}</strong></td></tr>`;
  const sec = (title, id, rows) => `<h2 id="${id}">${title}</h2><div class="table-wrap"><table class="narrow-table wide"><thead><tr><th></th><th class="num">2026</th><th class="num">2027</th></tr></thead><tbody>${rows.join('')}</tbody></table></div>`;
  const faq = [
    ['What is the standard deduction for 2027?', `${usd(b.std.single)} for single filers, ${usd(b.std.mfj)} for married couples filing jointly and ${usd(b.std.hoh)} for heads of household, up from ${usd(a.std.single)}, ${usd(a.std.mfj)} and ${usd(a.std.hoh)}.`],
    ['What is new in 2027 rather than just inflation-adjusted?', 'The Saver’s Match (a federal deposit of up to $1,000 into retirement accounts of low- and moderate-income savers) and the federal scholarship tax credit (up to $1,700 for gifts to K-12 scholarship organizations) both start in 2027.'],
    ['When do 2027 rules apply to my return?', 'To income earned in 2027, reported on the return you file in early 2028. The return you file in 2027 uses 2026 rules.'],
  ];
  const body = `<h1>2027 tax changes: every number that moves on January 1</h1>
<p class="lede">The standard deduction rises to ${usd(b.std.mfj)} for married couples and ${usd(b.std.single)} for singles in 2027, tax brackets widen about 3%, the child tax credit goes to ${usd(CTC[2027].ctc)}, and the 401(k) limit to ${usd(L.k401[0])}. Two programs start from scratch: the Saver’s Match and the federal scholarship tax credit. Here is everything in one place, 2026 vs. 2027, with links to calculators.</p>
${sec('Income tax', 'income', [
    r('Standard deduction, single', usd(a.std.single), usd(b.std.single), '/tax-brackets'),
    r('Standard deduction, married jointly', usd(a.std.mfj), usd(b.std.mfj)),
    r('Standard deduction, head of household', usd(a.std.hoh), usd(b.std.hoh)),
    r('37% bracket starts (single)', usd(a.single[5]), usd(b.single[5])),
    r('37% bracket starts (married jointly)', usd(a.mfj[5]), usd(b.mfj[5])),
    r('0% capital gains up to (married jointly)', usd(a.cg.mfj[0]), usd(b.cg.mfj[0])),
    r('Child tax credit per child', usd(CTC[2026].ctc), usd(CTC[2027].ctc), '/child-tax-credit-calculator'),
    r('Refundable part per child', usd(CTC[2026].actc), usd(CTC[2027].actc)),
    r('Maximum EITC (3+ children)', usd(EITC.max[3]), '$8,496', '/eitc-calculator'),
    r('SALT deduction cap', usd(SALT[2026].cap), usd(SALT[2027].cap), '/salt-deduction-calculator'),
    r('SALT phase-down starts', usd(SALT[2026].th), usd(SALT[2027].th)),
    r('Tips / overtime / senior deductions', '$25,000 / $12,500 / $6,000', 'unchanged', '/new-tax-deductions'),
    r('Estate and lifetime gift exemption', '$15,000,000', '$15,480,000'),
    r('Annual gift exclusion', '$19,000', '$20,000'),
  ])}
${sec('Retirement and health accounts', 'retirement', [
    r('401(k) employee limit', usd(L.k401[1]), usd(L.k401[0]), '/contribution-limits'),
    r('Catch-up, age 50+', usd(L.k401cu[1]), usd(L.k401cu[0]), '/roth-catch-up-calculator'),
    r('Catch-up, ages 60–63', usd(L.k401cu6063[1]), usd(L.k401cu6063[0])),
    r('Roth catch-up required if prior-year wages over', usd(L.rothCatchupWage[1]), usd(L.rothCatchupWage[0])),
    r('IRA limit', usd(L.ira[1]), usd(L.ira[0])),
    r('HSA, self-only / family', `${usd(L.hsaSelf[1])} / ${usd(L.hsaFam[1])}`, `${usd(L.hsaSelf[0])} / ${usd(L.hsaFam[0])}`),
    r('Saver’s Match (new)', '—', 'up to $1,000', '/savers-match-calculator'),
  ])}
${sec('Medicare, Social Security and health insurance', 'medicare', [
    r('Part B premium', usd2(M.bPrev), usd2(M.b), '/medicare-costs'),
    r('Part B deductible', usd(M.bDedPrev), usd(M.bDed)),
    r('Part D out-of-pocket cap', usd(PD.capPrev), usd(PD.cap), '/medicare-part-d-costs'),
    r('Part D maximum deductible', usd(PD.dedPrev), usd(PD.ded)),
    r('Social Security COLA', COLA[2025] + '%', COLA[2026] + '%', '/social-security-cola'),
    r('ACA subsidy cliff (400% FPL, single)', '—', '$63,840', '/aca-subsidy-calculator'),
  ])}
${sec('New programs', 'new', [
    r('Federal scholarship tax credit', '—', 'up to $1,700 per person', '/scholarship-tax-credit'),
    r('Trump Accounts for children', 'contributions began July 4, 2026', '$1,000 seed for 2025–2028 births', '/trump-account-calculator'),
  ])}
${faqBlock(faq)}
<p class="note">Sources: IRS Rev. Proc. 2026-35 (2027 inflation adjustments) and 2025-32 (2026); IRS Notice 2026-66 (retirement limits); Rev. Proc. 2026-24 (HSA); CMS 2027 Medicare and Part D notices; SSA 2027 COLA; IRC sections 25F and 6433. Not tax advice.</p>`;
  return html(page({ title: `2027 Tax Changes: Brackets, Standard Deduction ${usd(b.std.mfj)}, 401(k) ${usd(L.k401[0])} and More | ${SITE_NAME}`, description: `Every 2027 tax and benefit change in one table: standard deduction ${usd(b.std.single)}/${usd(b.std.mfj)}, child tax credit ${usd(CTC[2027].ctc)}, 401(k) ${usd(L.k401[0])}, Medicare, Saver’s Match and more.`, canonical: `${url.origin}/tax-changes-2027`, path: '/tax-brackets', body, jsonld: ld(faq) }), { maxAge: 86400 });
}
