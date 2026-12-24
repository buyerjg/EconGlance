// Social Security earnings test, RMD calculator, quarterly estimated tax, Trump Account $1,000 claim guide,
// capital gains tax calculator.
import { escapeHtml as e } from './_lib.js';
import { page, html, SITE_NAME } from './_layout.js';
import { TAX } from './_tax.js';

const usd = (v) => '$' + Math.round(v).toLocaleString('en-US');
const faqBlock = (faq) => `<h2 id="faq">Questions</h2><div class="faq">${faq.map(([q, a]) => `<h3>${e(q)}</h3><p>${e(a)}</p>`).join('')}</div>`;
const ld = (faq) => ({ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) });
const T = Object.fromEntries(Object.entries(TAX).map(([y, t]) => [y, { r: t.rates, b: { single: t.single, mfj: t.mfj, hoh: t.hoh }, s: t.std, cg: t.cg }]));
const TAXJS = `function tax(T, y, st, inc) { var t = T[y], tops = t.b[st], lo = 0, out = 0, m = t.r[0]; for (var i = 0; i < t.r.length; i++) { var hi = i < tops.length ? tops[i] : Infinity; if (inc > lo) { out += (Math.min(inc, hi) - lo) * t.r[i] / 100; m = t.r[i]; } lo = hi; } return [out, m]; }`;
const MO = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

// ---------- Social Security earnings test ----------
export const RET = { 2026: { low: 24480, high: 65160 }, 2027: { low: 25560, high: 67920 } };
export function earningsTest({ request }) {
  const url = new URL(request.url);
  const r = RET[2027];
  const ex = [30000, 40000, 50000, 60000].map((w) => `<tr><td>${usd(w)}</td><td class="num">${usd(Math.max(0, w - r.low) / 2)}</td></tr>`).join('');
  const faq = [
    ['What is the Social Security earnings limit for 2027?', `${usd(r.low)} a year (${usd(r.low / 12)} a month) if you are under full retirement age all year: Social Security withholds $1 of benefits for every $2 you earn above it. In the year you reach full retirement age the limit is ${usd(r.high)}, only earnings before the month you reach it count, and $1 is withheld for every $3 above it.`],
    ['Is the withheld money lost?', 'No. At full retirement age Social Security recalculates your benefit to credit the months in which benefits were withheld, so your monthly check rises from then on. You get the money back gradually over your lifetime.'],
    ['What counts as earnings?', 'Wages from a job and net earnings from self-employment. Pensions, annuities, investment income, interest, capital gains and other government benefits don’t count.'],
    ['What is the monthly earnings test?', `In your first year of benefits, you can get a full check for any month you earn ${usd(r.low / 12)} or less (${usd(r.high / 12)} in the year you reach full retirement age) and don’t do substantial self-employment work, even if your yearly earnings are over the limit.`],
    ['When does the earnings test stop?', 'Starting with the month you reach full retirement age: 67 for anyone born in 1960 or later. After that you can earn any amount with no reduction.'],
  ];
  const body = `<h1>Social Security earnings test calculator 2027: what working costs you</h1>
<p class="lede">If you claim Social Security before full retirement age and keep working, benefits are withheld once your 2027 earnings pass ${usd(r.low)} — $1 for every $2 over. In the year you turn 67 the limit jumps to ${usd(r.high)} and only $1 in $3 is withheld. Enter your benefit and pay to see how many checks you would lose, and when you get them back.</p>
<section class="chart-box" id="calc">
<h2>Estimate benefits withheld</h2>
<div class="controls">
<label>Year<select id="et-y"><option>2027</option><option>2026</option></select></label>
<label>Your monthly Social Security benefit ($)<input id="et-b" type="number" min="0" step="10" value="1600"></label>
<label>Expected earnings for the year ($)<input id="et-w" type="number" min="0" step="1000" value="45000"></label>
<label>Reach full retirement age this year?<select id="et-f"><option value="0">No, under FRA all year</option><option value="1">Yes</option></select></label>
<label>Month you reach full retirement age<select id="et-m">${MO.map((m, i) => `<option value="${i}"${i === 8 ? ' selected' : ''}>${m}</option>`).join('')}</select></label>
</div>
<div class="calc-result" id="et-r">—</div>
<div class="table-wrap"><table class="narrow-table wide"><tbody id="et-t"></tbody></table></div>
<p class="note" id="et-n"></p>
</section>
<script>
(function () {
  var R = ${JSON.stringify(RET)}, MO = ${JSON.stringify(MO)};
  var $ = function (x) { return document.getElementById('et-' + x); };
  var num = function (x) { return Math.max(0, +$(x).value || 0); };
  var usd = function (v) { return '$' + Math.round(v).toLocaleString('en-US'); };
  function run() {
    var y = $('y').value, b = num('b'), w = num('w'), fra = $('f').value === '1', m = +$('m').value;
    $('m').parentNode.style.display = fra ? '' : 'none';
    var lim = fra ? R[y].high : R[y].low, counted = fra ? w * m / 12 : w, over = Math.max(0, counted - lim), held = over / (fra ? 3 : 2);
    var months = b ? Math.min(fra ? m : 12, Math.ceil(held / b)) : 0, paid = b * (fra ? m : 12) - held;
    $('r').textContent = held > 0 ? 'About ' + usd(held) + ' withheld — roughly ' + months + ' monthly check' + (months === 1 ? '' : 's') : 'No benefits withheld';
    $('t').innerHTML = [['Earnings limit', usd(lim)], ['Earnings that count' + (fra ? ' (before ' + MO[m] + ', spread evenly)' : ''), usd(counted)], ['Over the limit by', usd(over)], ['Withheld', usd(held) + (fra ? ' ($1 per $3)' : ' ($1 per $2)')], ['Benefits still paid' + (fra ? ' before full retirement age' : ' this year'), usd(Math.max(0, paid))]]
      .map(function (r) { return '<tr><td>' + r[0] + '</td><td class="num"><strong>' + r[1] + '</strong></td></tr>'; }).join('');
    $('n').textContent = held > 0 ? 'Social Security usually withholds whole checks at the start of the year until the amount is covered. At full retirement age your benefit is recalculated to credit the ' + months + ' month' + (months === 1 ? '' : 's') + ' withheld, raising later checks.' : 'You can earn ' + usd(lim - counted) + ' more before any benefits are withheld.';
  }
  document.querySelectorAll('#calc input, #calc select').forEach(function (el) { el.addEventListener('input', run); }); run();
})();
</script>
<h2 id="limits">Earnings test limits</h2>
<div class="table-wrap"><table class="narrow-table wide"><thead><tr><th></th><th class="num">2026</th><th class="num">2027</th><th class="num">Withheld</th></tr></thead><tbody>
<tr><td>Under full retirement age all year</td><td class="num">${usd(RET[2026].low)}</td><td class="num"><strong>${usd(r.low)}</strong></td><td class="num">$1 per $2 over</td></tr>
<tr><td>Year you reach full retirement age</td><td class="num">${usd(RET[2026].high)}</td><td class="num"><strong>${usd(r.high)}</strong></td><td class="num">$1 per $3 over</td></tr>
<tr><td>From the month you reach full retirement age</td><td class="num">no limit</td><td class="num">no limit</td><td class="num">—</td></tr>
</tbody></table></div>
<h2 id="examples">2027 examples, under full retirement age all year</h2>
<div class="table-wrap"><table class="narrow-table"><thead><tr><th>Earnings</th><th class="num">Benefits withheld</th></tr></thead><tbody>${ex}</tbody></table></div>
${faqBlock(faq)}
<p><a href="/social-security-benefits">Social Security benefits by claiming age</a> · <a href="/social-security-cola">2027 COLA</a> · <a href="/medicare-part-d-costs">Medicare Part D 2027</a> · <a href="/senior-tax-deduction">$6,000 senior deduction</a></p>
<p class="note">Sources: Social Security Administration, 2027 cost-of-living adjustment fact sheet and “How Work Affects Your Benefits.” Simplified: assumes earnings are spread evenly through the year and ignores the monthly test and family benefits on your record.</p>`;
  return html(page({ title: `Social Security Earnings Limit 2027: ${usd(r.low)} Calculator | ${SITE_NAME}`, description: `Working while on Social Security before 67? The 2027 earnings limit is ${usd(r.low)} ($1 withheld per $2 over) and ${usd(r.high)} in the year you reach full retirement age. Calculate what you’d lose.`, canonical: `${url.origin}/social-security-earnings-limit`, path: '/social-security-benefits', body, jsonld: ld(faq) }), { maxAge: 86400 });
}

// ---------- RMD calculator (IRS Uniform Lifetime Table, Pub. 590-B, 2022+) ----------
export const ULT = { 72: 27.4, 73: 26.5, 74: 25.5, 75: 24.6, 76: 23.7, 77: 22.9, 78: 22.0, 79: 21.1, 80: 20.2, 81: 19.4, 82: 18.5, 83: 17.7, 84: 16.8, 85: 16.0, 86: 15.2, 87: 14.4, 88: 13.7, 89: 12.9, 90: 12.2, 91: 11.5, 92: 10.8, 93: 10.1, 94: 9.5, 95: 8.9, 96: 8.4, 97: 7.8, 98: 7.3, 99: 6.8, 100: 6.4, 101: 6.0, 102: 5.6, 103: 5.2, 104: 4.9, 105: 4.6, 106: 4.3, 107: 4.1, 108: 3.9, 109: 3.7, 110: 3.5, 111: 3.4, 112: 3.3, 113: 3.1, 114: 3.0, 115: 2.9, 116: 2.8, 117: 2.7, 118: 2.5, 119: 2.3, 120: 2.0 };
export const rmdAge = (birthYear) => (birthYear <= 1950 ? 72 : birthYear <= 1959 ? 73 : 75);
export function rmd({ request }) {
  const url = new URL(request.url);
  const rows = [73, 75, 80, 85, 90, 95].map((a) => `<tr><td>${a}</td><td class="num">${ULT[a]}</td><td class="num">${(100 / ULT[a]).toFixed(2)}%</td><td class="num"><strong>${usd(500000 / ULT[a])}</strong></td></tr>`).join('');
  const faq = [
    ['When do I have to start RMDs?', 'At 73 if you were born from 1951 through 1959, and at 75 if you were born in 1960 or later. Your first RMD can wait until April 1 of the following year, but then you must take two in that year.'],
    ['How is the RMD calculated?', 'Divide the account balance on December 31 of last year by the IRS life expectancy factor for your age this year (Uniform Lifetime Table). If your spouse is your only beneficiary and more than 10 years younger, a smaller RMD from the Joint Life table applies.'],
    ['What is the penalty for missing an RMD?', 'An excise tax of 25% of the amount not taken, reduced to 10% if you correct it within two years. You report it on Form 5329.'],
    ['Do Roth IRAs have RMDs?', 'Not for the original owner. Since 2024, Roth 401(k) and 403(b) accounts don’t require RMDs during the owner’s life either. Inherited accounts follow different rules.'],
    ['Can I give my RMD to charity?', 'Yes. A qualified charitable distribution (QCD) from an IRA, allowed from age 70½, counts toward your RMD and isn’t taxed — useful now that most retirees take the standard deduction.'],
  ];
  const body = `<h1>RMD calculator: required minimum distribution for 2026 and 2027</h1>
<p class="lede">Once you reach 73 (75 if born in 1960 or later), the IRS requires you to withdraw a minimum amount from traditional IRAs and 401(k)s each year: last December 31’s balance divided by your life expectancy factor. Miss it and you owe 25% of the shortfall. Enter your birth year and balance.</p>
<section class="chart-box" id="calc">
<h2>Calculate your RMD</h2>
<div class="controls">
<label>Year of the distribution<select id="rm-y"><option>2026</option><option selected>2027</option></select></label>
<label>Your birth year<input id="rm-b" type="number" min="1900" max="2000" value="1953"></label>
<label>Account balance on Dec. 31 of the prior year ($)<input id="rm-v" type="number" min="0" step="1000" value="500000"></label>
<label>Expected return (%/year, for projections)<input id="rm-g" type="number" min="-10" max="15" step="0.5" value="5"></label>
</div>
<div class="calc-result" id="rm-r">—</div>
<div class="table-wrap"><table class="narrow-table wide"><thead><tr><th>Year</th><th>Age</th><th class="num">Factor</th><th class="num">Start balance</th><th class="num">RMD</th></tr></thead><tbody id="rm-t"></tbody></table></div>
<p class="note" id="rm-n"></p>
</section>
<script>
(function () {
  var U = ${JSON.stringify(ULT)};
  var $ = function (x) { return document.getElementById('rm-' + x); };
  var usd = function (v) { return '$' + Math.round(v).toLocaleString('en-US'); };
  function start(by) { return by <= 1950 ? 72 : by <= 1959 ? 73 : 75; }
  function run() {
    var y = +$('y').value, by = +$('b').value || 1953, bal = Math.max(0, +$('v').value || 0), g = (+$('g').value || 0) / 100;
    var age = y - by, s = start(by), out = [];
    if (age < s) { $('r').textContent = 'No RMD yet: your first is for ' + (by + s) + ', the year you turn ' + s; $('n').textContent = 'You can take your first RMD as late as April 1, ' + (by + s + 1) + ', but then you take two that year.'; }
    else { var f = U[Math.min(120, age)]; $('r').textContent = 'Your ' + y + ' RMD: ' + usd(bal / f) + ' (' + (100 / f).toFixed(2) + '% of the balance)'; $('n').textContent = (age === s ? 'This is your first RMD year: you may delay it to April 1, ' + (y + 1) + '. ' : 'Take it by December 31, ' + y + '. ') + 'Withdrawals are taxed as ordinary income; a qualified charitable distribution avoids that.'; }
    var b = bal;
    for (var i = 0; i < 10; i++) { var yy = y + i, a = yy - by; if (a < s) { b *= 1 + g; continue; } var f2 = U[Math.min(120, a)], d = b / f2; out.push('<tr><td>' + yy + '</td><td>' + a + '</td><td class="num">' + f2 + '</td><td class="num">' + usd(b) + '</td><td class="num"><strong>' + usd(d) + '</strong></td></tr>'); b = (b - d) * (1 + g); }
    $('t').innerHTML = out.join('');
  }
  document.querySelectorAll('#calc input, #calc select').forEach(function (el) { el.addEventListener('input', run); }); run();
})();
</script>
<h2 id="table">Uniform Lifetime Table (selected ages)</h2>
<div class="table-wrap"><table class="narrow-table wide"><thead><tr><th>Age</th><th class="num">Factor</th><th class="num">Share of balance</th><th class="num">RMD on $500,000</th></tr></thead><tbody>${rows}</tbody></table></div>
<h2 id="before">The cheap years before RMDs start</h2>
<p>Between your last paycheck and your first required withdrawal, your taxable income may be the lowest it will ever be. Many people live on bank and brokerage money in those years, pay almost no tax and feel clever. But the IRA keeps growing, and at 73 or 75 the government sets the size of the withdrawals. Together with Social Security they can push you into a higher bracket than you were ever in before.</p>
<p>The alternative is to fill the low brackets on purpose: spend some IRA money each year, or move it to a Roth IRA and pay the tax now. A Roth has no required withdrawals and its money does not make Social Security taxable. In 2027 a single person under 65 can have about ${usd(TAX[2027].std.single + TAX[2027].single[1])} of income before the 22% bracket starts, and a couple about ${usd(TAX[2027].std.mfj + TAX[2027].mfj[1])}.</p>
<p>How much can it matter? The researcher Wade Pfau followed a single 60-year-old with $2 million, most of it in an IRA, who spends $95,000 a year. Same savings, same spending, different order:</p>
<div class="table-wrap"><table class="playbook"><thead><tr><th>Plan</th><th class="num">Money lasts</th></tr></thead><tbody>${[['Social Security at 62; spend the brokerage account, then the IRA, then the Roth', '29.0 years'], ['The same order, Social Security at 70', '30.9 years'], ['Also take just enough from the IRA each year to keep income at $60,000', '32.8 years'], ['Also move IRA money to the Roth up to that same $60,000', '33.5 years'], ['Move much more before 70, up to $111,000 of income, then keep income at $25,000', '34.6 years']].map(([a, b]) => `<tr><th scope="row">${a}</th><td class="num"><strong>${b}</strong></td></tr>`).join('')}</tbody></table></div>
<p>The best plan had less money left than the usual one for the first 17 years, because it paid tax early. It pulled ahead at 77. His numbers use the 2021 tax tables and assume rates would rise in 2026, which did not happen, so treat the years as a direction and not a forecast. With 2% returns and no inflation they are cautious in another way.</p>
<p>Watch these limits when you add income:</p>
<ul>
<li><strong>Before 65:</strong> a marketplace health plan. More income shrinks the subsidy and past a limit ends it: <a href="/aca-subsidy-calculator">ACA subsidy calculator</a>.</li>
<li><strong>From 63:</strong> <a href="/medicare-costs#cliff">Medicare surcharges</a>, which look back two years and jump at each step.</li>
<li><strong>Once you draw Social Security:</strong> extra income can <a href="/social-security-benefits#tax">make more of your benefit taxable</a>.</li>
<li><strong>Couples:</strong> after one of you dies, the other files as single, with brackets half as wide and nearly the same required withdrawals. That is a reason to do more of this while you are both alive.</li>
</ul>
${faqBlock(faq)}
<p><a href="/year-end-tax-checklist">Year-end tax checklist</a> · <a href="/charitable-deduction-calculator">Charitable deduction calculator</a> · <a href="/medicare-costs">Medicare IRMAA</a> · <a href="/retirement-calculator">Retirement calculator</a></p>
<p class="note">Sources: IRS Publication 590-B (Uniform Lifetime Table, effective 2022); SECURE 2.0 Act sections 107 (starting ages) and 302 (penalty). For IRAs you can total the RMDs and take them from any IRA; 401(k) RMDs must come from each plan. The example of the five plans is from Retirement Planning Guidebook by Wade D. Pfau (Retirement Researcher Media, 2021), pages 340 to 357. Not tax advice.</p>`;
  return html(page({ title: `RMD Calculator 2026 and 2027: Required Minimum Distributions by Age | ${SITE_NAME}`, description: 'Calculate your required minimum distribution from an IRA or 401(k) with the IRS Uniform Lifetime Table: start age 73 or 75, deadlines, the 25% penalty and a 10-year projection.', canonical: `${url.origin}/rmd-calculator`, path: '/retirement-calculator', body, jsonld: ld(faq) }), { maxAge: 86400 });
}

// ---------- Quarterly estimated tax ----------
export const EST = { wageBase: { 2026: 184500, 2027: 192300 }, rate: 8, due: { 2026: ['April 15, 2026', 'June 15, 2026', 'September 15, 2026', 'January 15, 2027'], 2027: ['April 15, 2027', 'June 15, 2027', 'September 15, 2027', 'January 18, 2028'] } };
export function estimatedTax({ request }) {
  const url = new URL(request.url);
  const faq = [
    ['Who has to pay estimated tax?', 'Anyone who expects to owe $1,000 or more when they file, after withholding and credits — typically freelancers, gig workers, landlords, investors and retirees without enough tax withheld.'],
    ['How do I avoid the underpayment penalty?', 'Pay at least the smaller of 90% of this year’s tax or 100% of last year’s tax (110% if last year’s AGI was over $150,000, or $75,000 married filing separately), in four equal installments by the due dates. Withholding counts as paid evenly through the year.'],
    ['When are the payments due?', `For 2027: ${EST.due[2027].join(', ')}. The last 2026 payment is due ${EST.due[2026][3]}.`],
    ['How big is the penalty?', `It works like interest: the IRS underpayment rate (${EST.rate}% a year for January–March 2027) on each late installment for the time it was late.`],
    ['How do I pay?', 'Through IRS Direct Pay, your IRS online account or EFTPS, or by mailing a Form 1040-ES voucher. Raising withholding at a job instead also works and counts as paid evenly.'],
  ];
  const body = `<h1>Quarterly estimated tax calculator 2026 and 2027</h1>
<p class="lede">Self-employed and investment income has no tax withheld, so the IRS expects four payments a year. The last 2026 payment is due ${EST.due[2026][3]}. Enter your expected income to see your income and self-employment tax, the minimum you must pay to avoid a penalty, and each quarterly payment.</p>
<section class="chart-box" id="calc">
<h2>Calculate your estimated payments</h2>
<div class="controls">
<label>Tax year<select id="es-y"><option>2026</option><option selected>2027</option></select></label>
<label>Filing status<select id="es-st"><option value="single">Single</option><option value="mfj">Married filing jointly</option><option value="hoh">Head of household</option></select></label>
<label>Self-employment net profit ($)<input id="es-p" type="number" min="0" step="1000" value="80000"></label>
<label>Wages and other income ($)<input id="es-o" type="number" min="0" step="1000" value="0"></label>
<label>Tax withheld from wages ($)<input id="es-w" type="number" min="0" step="100" value="0"></label>
<label>Last year’s total tax ($)<input id="es-l" type="number" min="0" step="100" value="15000"></label>
<label>Last year’s AGI over $150,000?<select id="es-h"><option value="0">No</option><option value="1">Yes</option></select></label>
<label>Take the 20% QBI deduction?<select id="es-q"><option value="1">Yes</option><option value="0">No</option></select></label>
</div>
<div class="calc-result" id="es-r">—</div>
<div class="table-wrap"><table class="narrow-table wide"><tbody id="es-t"></tbody></table></div>
<p class="note" id="es-n"></p>
</section>
<script>
(function () {
  var T = ${JSON.stringify(T)}, E = ${JSON.stringify(EST)};
  ${TAXJS}
  var $ = function (x) { return document.getElementById('es-' + x); };
  var num = function (x) { return Math.max(0, +$(x).value || 0); };
  var usd = function (v) { return '$' + Math.round(v).toLocaleString('en-US'); };
  function run() {
    var y = $('y').value, st = $('st').value, p = num('p'), o = num('o'), wh = num('w');
    var se = p * 0.9235, ss = Math.min(se, Math.max(0, E.wageBase[y] - o)) * 0.124, med = se * 0.029, seTax = ss + med;
    var agi = p + o - seTax / 2, std = T[y].s[st], pre = Math.max(0, agi - std);
    var qbi = $('q').value === '1' ? Math.min(0.2 * Math.max(0, p - seTax / 2), 0.2 * pre) : 0;
    var inc = tax(T, y, st, Math.max(0, pre - qbi))[0], total = inc + seTax;
    var safe = Math.min(0.9 * total, num('l') * ($('h').value === '1' ? 1.1 : 1)), need = Math.max(0, safe - wh), q = need / 4;
    $('r').textContent = need > 0 ? 'Pay about ' + usd(q) + ' each quarter (' + usd(need) + ' for the year)' : 'Your withholding covers the safe harbor — no estimated payments needed';
    $('t').innerHTML = [['Self-employment tax', usd(seTax)], ['Income tax', usd(inc)], ['Total expected tax', usd(total)], ['Safe-harbor minimum', usd(safe) + (safe < 0.9 * total ? ' (based on last year)' : ' (90% of this year)')], ['Withholding', usd(wh)]].concat(E.due[y].map(function (d, i) { return ['Payment ' + (i + 1) + ' due ' + d, usd(q)]; }))
      .map(function (r) { return '<tr><td>' + r[0] + '</td><td class="num"><strong>' + r[1] + '</strong></td></tr>'; }).join('');
    var bal = Math.max(0, total - wh - need);
    $('n').textContent = bal > 1 ? 'Paying the safe harbor avoids a penalty, but you will still owe about ' + usd(bal) + ' when you file.' : 'These payments should cover your full tax.';
  }
  document.querySelectorAll('#calc input, #calc select').forEach(function (el) { el.addEventListener('input', run); }); run();
})();
</script>
${faqBlock(faq)}
<p><a href="/1099-threshold">1099-K and 1099-NEC thresholds</a> · <a href="/w4-calculator">W-4 calculator</a> · <a href="/tax-brackets">Tax brackets</a> · <a href="/year-end-tax-checklist">Year-end checklist</a></p>
<p class="note">Sources: IRS Form 1040-ES and Publication 505; Social Security wage base (${usd(EST.wageBase[2026])} for 2026, ${usd(EST.wageBase[2027])} for 2027); IRS Rev. Rul. 2026-25 (interest rate). Simplified: the QBI deduction is limited at higher incomes and for some service businesses; the 0.9% Additional Medicare Tax and state taxes are not included. Not tax advice.</p>`;
  return html(page({ title: `Quarterly Estimated Tax Calculator 2026–2027: Payments and Safe Harbor | ${SITE_NAME}`, description: `Estimate quarterly tax payments for self-employment and other income, including self-employment tax and the safe harbor that avoids penalties. Next due date: ${EST.due[2026][3]}.`, canonical: `${url.origin}/estimated-tax-calculator`, path: '/tax-brackets', body, jsonld: ld(faq) }), { maxAge: 86400 });
}

// ---------- Trump Account $1,000: how to claim ----------
export function trumpClaim({ request }) {
  const url = new URL(request.url);
  const faq = [
    ['Is my child eligible for the $1,000?', 'Children born from January 1, 2025 through December 31, 2028 who are US citizens with a valid Social Security number. The parent or other person who claims the child must make the election.'],
    ['My child was automatically enrolled. Do I still need to do anything?', 'Yes. Treasury began opening accounts automatically on October 1, 2026, but you must claim and activate the account to manage it, and you must separately elect the $1,000 pilot contribution.'],
    ['How do I elect the $1,000?', 'Submit Form 4547 and check the pilot program contribution box. You can do it in the Trump Accounts app, on the Trump Accounts website, through your IRS Individual Online Account, or attached to your tax return. If you already elected it, you don’t need to do it again.'],
    ['Is there a deadline?', 'Under the proposed rules, the election to open a Trump Account must be made by December 31 of the year the child turns 17. Doing it now means the $1,000 starts growing sooner.'],
    ['How much more can we put in?', 'Family and friends can contribute up to $5,000 a year in total (indexed for inflation after 2027), and employers up to $2,500 of that tax-free. The money is invested in low-cost US stock index funds until age 18.'],
  ];
  const body = `<h1>How to claim the $1,000 Trump Account deposit for your child</h1>
<p class="lede">Every US-citizen child born from 2025 through 2028 can get $1,000 from the Treasury in a Trump Account — but it is not automatic. Even if your child’s account was opened for you, you still have to claim it and elect the $1,000 on Form 4547. Check eligibility below, then follow the steps.</p>
<section class="chart-box" id="calc">
<h2>Is your child eligible?</h2>
<div class="controls">
<label>Child’s birth date<input id="ta-d" type="date" min="2007-01-01" value="2026-03-01"></label>
<label>US citizen?<select id="ta-c"><option value="1">Yes</option><option value="0">No</option></select></label>
<label>Has a Social Security number?<select id="ta-s"><option value="1">Yes</option><option value="0">Not yet</option></select></label>
</div>
<div class="calc-result" id="ta-r">—</div>
<p class="note" id="ta-n"></p>
</section>
<script>
(function () {
  var $ = function (x) { return document.getElementById('ta-' + x); };
  function run() {
    var d = $('d').value, y = d ? +d.slice(0, 4) : 0, c = $('c').value === '1', s = $('s').value === '1';
    var inWindow = y >= 2025 && y <= 2028, ok = inWindow && c && s;
    $('r').textContent = ok ? 'Eligible for the $1,000 pilot contribution — elect it on Form 4547' : inWindow && c && !s ? 'Eligible once your child has a Social Security number' : (y && y < 2025 && c ? 'Not eligible for the $1,000, but a Trump Account can still be opened' : 'Not eligible for the $1,000');
    $('n').textContent = ok ? 'Follow the steps below. If you file a 2026 return in early 2027, you can attach Form 4547 to it.' : y && y < 2025 ? 'Children under 18 with a Social Security number can have a Trump Account and receive family and employer contributions; only 2025–2028 births get the federal $1,000.' : 'The $1,000 is for US-citizen children born from January 1, 2025 through December 31, 2028.';
  }
  document.querySelectorAll('#calc input, #calc select').forEach(function (el) { el.addEventListener('input', run); }); run();
})();
</script>
<h2 id="steps">Step by step</h2>
<div class="table-wrap"><table class="narrow-table wide"><tbody>
<tr><td><strong>1. Check for an account</strong></td><td>Use the Trump Accounts app or trumpaccounts.gov to see whether Treasury already opened an account for your child (automatic enrollment began October 1, 2026). Make sure names, Social Security numbers and birth dates match Social Security records.</td></tr>
<tr><td><strong>2. Claim and activate it</strong></td><td>Verify your identity and your authority as the parent or guardian in the app or on the website. Without this step you can’t manage the account or add money.</td></tr>
<tr><td><strong>3. Elect the $1,000</strong></td><td>Submit Form 4547 and check the pilot program contribution box — in the app, on the website, through your IRS Individual Online Account, or with your tax return. This is required even if the account was opened automatically.</td></tr>
<tr><td><strong>4. Check the status</strong></td><td>Your IRS Individual Online Account shows whether the election was received and what happens next. The IRS can’t correct an election by phone.</td></tr>
<tr><td><strong>5. Add money if you want</strong></td><td>Up to $5,000 a year from family and friends, including up to $2,500 from an employer tax-free. See how it could grow with the <a href="/trump-account-calculator">Trump Account calculator</a>.</td></tr>
</tbody></table></div>
<p class="note">Beware of look-alike sites and texts: Form 4547 is a real IRS form, but it is submitted only through the official app, trumpaccounts.gov, IRS.gov or your tax return. Help line: 866-USA-4547.</p>
${faqBlock(faq)}
<p><a href="/trump-account-calculator">Trump Account calculator</a> · <a href="/child-tax-credit-calculator">Child tax credit</a> · <a href="/free-tax-filing">File your taxes for free</a></p>
<p class="note">Sources: IRS, Trump Accounts — frequently asked questions and Form 4547 instructions; IR-2026-31 and IR-2026-33 (proposed regulations, March 6, 2026); IRC sections 530A and 6434.</p>`;
  return html(page({ title: `How to Claim the $1,000 Trump Account Deposit: Form 4547 Step by Step | ${SITE_NAME}`, description: 'Your child’s Trump Account may already exist, but the $1,000 isn’t automatic. Check eligibility (born 2025–2028) and follow the steps to claim the account and elect the $1,000 on Form 4547.', canonical: `${url.origin}/trump-account-how-to-claim`, path: '/trump-account-calculator', body, jsonld: ld(faq) }), { maxAge: 86400 });
}

// ---------- Capital gains tax ----------
export function capitalGains({ request }) {
  const url = new URL(request.url);
  const c = TAX[2027].cg, c6 = TAX[2026].cg;
  const faq = [
    ['What are the capital gains tax rates for 2027?', `Long-term gains are taxed at 0% up to ${usd(c.single[0])} of taxable income for single filers (${usd(c.mfj[0])} married), 15% up to ${usd(c.single[1])} (${usd(c.mfj[1])} married) and 20% above. Short-term gains (assets held a year or less) are taxed as ordinary income.`],
    ['What is the 3.8% net investment income tax?', 'An extra 3.8% on investment income — including capital gains — to the extent your modified AGI exceeds $200,000 (single or head of household) or $250,000 (married filing jointly). These thresholds aren’t adjusted for inflation.'],
    ['How do I use losses?', 'Capital losses offset gains first; up to $3,000 of net losses a year can offset ordinary income, and the rest carries forward. Selling and rebuying the same security within 30 days is a wash sale and the loss is disallowed.'],
    ['Is there an exclusion when I sell my home?', 'Up to $250,000 of gain ($500,000 for married couples) on a main home you owned and lived in for two of the last five years is tax-free.'],
  ];
  const body = `<h1>Capital gains tax calculator 2026 and 2027</h1>
<p class="lede">Long-term capital gains are taxed at 0%, 15% or 20% depending on your total taxable income, plus a 3.8% surtax for higher earners; short-term gains are taxed like wages. For 2027 the 0% rate covers taxable income up to ${usd(c.mfj[0])} for married couples (${usd(c6.mfj[0])} in 2026). Enter your income and gains to see the tax on a sale.</p>
<section class="chart-box" id="calc">
<h2>Calculate tax on your gains</h2>
<div class="controls">
<label>Tax year<select id="cg-y"><option>2026</option><option>2027</option></select></label>
<label>Filing status<select id="cg-st"><option value="single">Single</option><option value="mfj">Married filing jointly</option><option value="hoh">Head of household</option></select></label>
<label>Wages and other income ($)<input id="cg-o" type="number" min="0" step="1000" value="70000"></label>
<label>Long-term gains (held over 1 year) ($)<input id="cg-l" type="number" step="1000" value="30000"></label>
<label>Short-term gains ($)<input id="cg-s" type="number" step="500" value="0"></label>
<label>State tax rate on gains (%)<input id="cg-sr" type="number" min="0" max="15" step="0.1" value="0"></label>
</div>
<div class="calc-result" id="cg-r">—</div>
<div class="table-wrap"><table class="narrow-table wide"><tbody id="cg-t"></tbody></table></div>
<p class="note" id="cg-n"></p>
</section>
<script>
(function () {
  var T = ${JSON.stringify(T)};
  ${TAXJS}
  var $ = function (x) { return document.getElementById('cg-' + x); };
  var num = function (x) { return +$(x).value || 0; };
  var usd = function (v) { return '$' + Math.round(v).toLocaleString('en-US'); };
  function run() {
    var y = $('y').value, st = $('st').value, o = Math.max(0, num('o')), lt = num('l'), sht = num('s'), t = T[y];
    var net = lt + sht, lossUsed = net < 0 ? Math.max(net, -3000) : 0;
    var ltN = Math.max(0, sht < 0 ? lt + sht : lt), stN = Math.max(0, lt < 0 ? sht + lt : sht);
    var agi = o + (net < 0 ? lossUsed : ltN + stN), ordTI = Math.max(0, o + stN + lossUsed - t.s[st]), ti = Math.max(0, agi - t.s[st]), gTI = Math.max(0, ti - ordTI);
    var b0 = t.cg[st][0], b1 = t.cg[st][1], at0 = Math.max(0, Math.min(gTI, b0 - ordTI)), at15 = Math.max(0, Math.min(gTI - at0, b1 - Math.max(ordTI, b0))), at20 = Math.max(0, gTI - at0 - at15);
    var ltTax = at15 * 0.15 + at20 * 0.2, ordTax = tax(T, y, st, ordTI)[0], baseTax = tax(T, y, st, Math.max(0, o - t.s[st]))[0];
    var niitTh = st === 'mfj' ? 250000 : 200000, niit = Math.max(0, Math.min(ltN + stN, agi - niitTh)) * 0.038, state = Math.max(0, ltN + stN) * num('sr') / 100;
    var due = ordTax - baseTax + ltTax + niit + state;
    $('r').textContent = net > 0 ? 'Tax on your gains: about ' + usd(due) + ' (' + (100 * due / net).toFixed(1) + '% of the gain)' : 'Net loss: ' + usd(-lossUsed) + ' offsets other income this year' + (net < -3000 ? ', ' + usd(-net - 3000) + ' carries forward' : '');
    $('t').innerHTML = [['Long-term gains taxed at 0%', usd(at0)], ['Taxed at 15%', usd(at15)], ['Taxed at 20%', usd(at20)], ['Extra income tax from short-term gains', usd(Math.max(0, ordTax - baseTax))], ['3.8% net investment income tax', usd(niit)], ['State tax', usd(state)]]
      .map(function (r) { return '<tr><td>' + r[0] + '</td><td class="num"><strong>' + r[1] + '</strong></td></tr>'; }).join('');
    var room = Math.max(0, b0 - ordTI - gTI);
    $('n').textContent = room > 0 ? 'You could realize about ' + usd(room) + ' more in long-term gains this year at a 0% federal rate (“gain harvesting”).' : '';
  }
  document.querySelectorAll('#calc input, #calc select').forEach(function (el) { el.addEventListener('input', run); }); run();
})();
</script>
<h2 id="brackets">Long-term capital gains brackets (taxable income)</h2>
<div class="table-wrap"><table class="narrow-table wide"><thead><tr><th>Rate</th><th class="num">Single 2026</th><th class="num">Single 2027</th><th class="num">Married 2026</th><th class="num">Married 2027</th></tr></thead><tbody>
<tr><td>0%</td><td class="num">up to ${usd(c6.single[0])}</td><td class="num">up to ${usd(c.single[0])}</td><td class="num">up to ${usd(c6.mfj[0])}</td><td class="num">up to ${usd(c.mfj[0])}</td></tr>
<tr><td>15%</td><td class="num">up to ${usd(c6.single[1])}</td><td class="num">up to ${usd(c.single[1])}</td><td class="num">up to ${usd(c6.mfj[1])}</td><td class="num">up to ${usd(c.mfj[1])}</td></tr>
<tr><td>20%</td><td class="num">above</td><td class="num">above</td><td class="num">above</td><td class="num">above</td></tr>
</tbody></table></div>
${faqBlock(faq)}
<p><a href="/tax-brackets">Income tax brackets</a> · <a href="/year-end-tax-checklist">Year-end checklist (loss harvesting)</a> · <a href="/estimated-tax-calculator">Estimated tax</a></p>
<p class="note">Sources: IRS Rev. Proc. 2025-32 and 2026-35 (brackets); IRC sections 1(h), 1211 and 1411. Uses the standard deduction; ignores collectibles (28%), unrecaptured real estate depreciation (25%), qualified dividends and the AMT. Not tax advice.</p>`;
  return html(page({ title: `Capital Gains Tax Calculator 2026 and 2027: 0%, 15%, 20% Brackets | ${SITE_NAME}`, description: `Calculate federal capital gains tax for 2026 or 2027: long-term rates of 0%, 15% and 20% (0% up to ${usd(c.mfj[0])} married in 2027), short-term gains, the 3.8% NIIT and loss offsets.`, canonical: `${url.origin}/capital-gains-tax-calculator`, path: '/tax-brackets', body, jsonld: ld(faq) }), { maxAge: 86400 });
}
