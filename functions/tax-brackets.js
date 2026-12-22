import { escapeHtml as e } from './_lib.js';
import { page, html, SITE_NAME } from './_layout.js';
import { TAX, STATUS, incomeTax } from './_tax.js';

const usd = (v) => '$' + Math.round(v).toLocaleString('en-US');

function bracketTable(year) {
  const t = TAX[year];
  const cell = (tops, i) => (i === 0 ? `$0 to ${usd(tops[0])}` : i < tops.length ? `${usd(tops[i - 1] + 1)} to ${usd(tops[i])}` : `${usd(tops[i - 1] + 1)} or more`);
  return `<div class="table-wrap"><table><thead><tr><th>Rate</th><th class="num">Single</th><th class="num">Married filing jointly</th><th class="num">Head of household</th></tr></thead><tbody>${t.rates.map((r, i) => `<tr><td><strong>${r}%</strong></td><td class="num">${cell(t.single, i)}</td><td class="num">${cell(t.mfj, i)}</td><td class="num">${cell(t.hoh, i)}</td></tr>`).join('')}</tbody></table></div>`;
}

const P = (y) => ({ rates: TAX[y].rates, single: TAX[y].single, mfj: TAX[y].mfj, hoh: TAX[y].hoh, std: TAX[y].std });
// "What does a raise cost me?": tax by bracket, room left in the bracket, and tax on extra income.
function bracketTool() {
  return `<section class="chart-box" id="calculator">
<div class="controls">
<label>Tax year<select id="tb-y"><option>2026</option><option>2027</option></select></label>
<label>Filing status<select id="tb-s">${Object.entries(STATUS).map(([k, n]) => `<option value="${k}">${e(n)}</option>`).join('')}</select></label>
<label>Income before deductions ($)<input id="tb-i" type="number" min="0" step="1000" value="85000"></label>
<label>Raise, bonus or IRA conversion ($)<input id="tb-x" type="number" min="0" step="500" value="5000"></label>
</div>
<div class="calc-result" id="tb-r" aria-live="polite">—</div>
<p class="note" id="tb-n"></p>
<div class="table-wrap"><table class="narrow-table wide"><thead><tr><th>Bracket</th><th class="num">Your income in it</th><th class="num">Tax</th></tr></thead><tbody id="tb-t"></tbody></table></div>
</section>
<script>
(function () {
  var T = ${JSON.stringify({ 2026: P(2026), 2027: P(2027) })}, $ = function (x) { return document.getElementById('tb-' + x); };
  var usd = function (v) { return '$' + Math.round(v).toLocaleString('en-US'); };
  function bands(t, tops, x) { var lo = 0, out = []; for (var i = 0; i < t.rates.length; i++) { var hi = i < tops.length ? tops[i] : Infinity; if (x > lo || i === 0) out.push([t.rates[i], Math.max(0, Math.min(x, hi) - lo), hi]); lo = hi; } return out; }
  var sum = function (b) { return b.reduce(function (a, r) { return a + r[1] * r[0] / 100; }, 0); };
  function run() {
    var t = T[$('y').value], s = $('s').value, inc = Math.max(0, +$('i').value || 0), ex = Math.max(0, +$('x').value || 0), tops = t[s];
    var x = Math.max(0, inc - t.std[s]), b = bands(t, tops, x), tax = sum(b), more = sum(bands(t, tops, Math.max(0, inc + ex - t.std[s]))) - tax, top = b[b.length - 1];
    $('r').textContent = 'Federal income tax: ' + usd(tax) + (inc ? ' (' + (100 * tax / inc).toFixed(1) + '% of income)' : '');
    $('n').textContent = 'Your top bracket is ' + top[0] + '%. ' + (top[2] === Infinity ? '' : 'You can add ' + usd(Math.max(0, tops[t.rates.indexOf(top[0])] + t.std[s] - inc)) + ' of income before the next bracket starts. ') + (ex ? 'Of an extra ' + usd(ex) + ', ' + usd(more) + ' goes to federal income tax and you keep ' + usd(ex - more) + ' before payroll and state tax.' : '');
    $('t').innerHTML = '<tr><td>0% (standard deduction)</td><td class="num">' + usd(Math.min(inc, t.std[s])) + '</td><td class="num">$0</td></tr>' + b.filter(function (r) { return r[1] > 0; }).map(function (r) { return '<tr><td>' + r[0] + '%</td><td class="num">' + usd(r[1]) + '</td><td class="num">' + usd(r[1] * r[0] / 100) + '</td></tr>'; }).join('');
  }
  document.querySelectorAll('#calculator input, #calculator select').forEach(function (el) { el.addEventListener('input', run); });
  run();
})();
</script>`;
}

// GET /tax-brackets — federal income tax brackets, standard deduction and capital gains rates.
export async function onRequestGet({ request }) {
  const url = new URL(request.url);
  const a = TAX[2026], b = TAX[2027];
  const ex = [50000, 75000, 100000, 150000, 250000].map((inc) => {
    const r6 = incomeTax(2026, 'single', Math.max(0, inc - a.std.single)), r7 = incomeTax(2027, 'single', Math.max(0, inc - b.std.single));
    return `<tr><td>${usd(inc)}</td><td class="num">${usd(r6.tax)}</td><td class="num">${(100 * r6.tax / inc).toFixed(1)}%</td><td class="num">${r6.marginal}%</td><td class="num">${usd(r7.tax)}</td></tr>`;
  }).join('');
  const cgRows = (t) => Object.keys(STATUS).map((s) => `<tr><td>${e(STATUS[s])}</td><td class="num">up to ${usd(t.cg[s][0])}</td><td class="num">${usd(t.cg[s][0] + 1)} to ${usd(t.cg[s][1])}</td><td class="num">over ${usd(t.cg[s][1])}</td></tr>`).join('');
  const faq = [
    ['What are the 2026 tax brackets?', `Seven rates: 10%, 12%, 22%, 24%, 32%, 35% and 37%. For a single filer, the 37% rate starts above ${usd(a.single[5])} of taxable income; for married couples filing jointly, above ${usd(a.mfj[5])}. They apply to income earned in 2026, reported on returns filed in 2027.`],
    ['What is the standard deduction for 2026?', `${usd(a.std.single)} for single filers, ${usd(a.std.mfj)} for married couples filing jointly and ${usd(a.std.hoh)} for heads of household. For 2027 it rises to ${usd(b.std.single)}, ${usd(b.std.mfj)} and ${usd(b.std.hoh)}.`],
    ['Does my whole income get taxed at my top rate?', 'No. Each rate applies only to the slice of taxable income inside its band. A single filer just into the 22% bracket pays 10% on the first slice, 12% on the next, and 22% only on the part above the 12% band.'],
    ['How are long-term capital gains taxed?', `At 0%, 15% or 20% depending on taxable income. In 2026 a single filer pays 0% on gains while taxable income is up to ${usd(a.cg.single[0])}. Higher earners may also owe the 3.8% net investment income tax.`],
  ];
  const ld = { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.map(([q, ans]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: ans } })) };
  const body = `<h1>2026 and 2027 federal income tax brackets</h1>
<p class="lede">The IRS sets seven tax rates, from 10% to 37%, and adjusts the income bands for inflation each year. The 2026 brackets apply to returns filed in early 2027; the 2027 brackets were published in November 2026. The standard deduction for a single filer is ${usd(a.std.single)} in 2026 and ${usd(b.std.single)} in 2027.</p>
<h2 id="yours">See your income split across the brackets</h2>
${bracketTool()}
<p><a class="btn" href="/calculators/income-tax">Estimate your federal income tax</a> <a href="/paycheck-calculator">Paycheck calculator</a></p>
<h2 id="y2026">2026 tax brackets (taxable income)</h2>
${bracketTable(2026)}
<h2 id="y2027">2027 tax brackets (taxable income)</h2>
${bracketTable(2027)}
<h2 id="standard">Standard deduction</h2>
<div class="table-wrap"><table class="narrow-table wide"><thead><tr><th>Filing status</th><th class="num">2026</th><th class="num">2027</th></tr></thead><tbody>${Object.keys(STATUS).map((s) => `<tr><td>${e(STATUS[s])}</td><td class="num">${usd(a.std[s])}</td><td class="num">${usd(b.std[s])}</td></tr>`).join('')}</tbody></table></div>
<h2 id="examples">What a single filer pays</h2>
<p class="note">Federal income tax on wages only, after the standard deduction, before credits.</p>
<div class="table-wrap"><table class="narrow-table wide"><thead><tr><th>Income</th><th class="num">2026 tax</th><th class="num">Effective rate</th><th class="num">Top bracket</th><th class="num">2027 tax</th></tr></thead><tbody>${ex}</tbody></table></div>
<h2 id="raise">Can a raise leave you with less money?</h2>
<p>Not through the brackets. In 2026 a single filer moves from the 12% to the 22% bracket at ${usd(a.single[1] + a.std.single)} of income (${usd(a.single[1])} plus the ${usd(a.std.single)} standard deduction). Earn $1,000 more than that and only the extra $1,000 is taxed at 22%: you pay $220, not a higher rate on everything.</p>
<p>What can cost you is a benefit that shrinks as income rises. The main ones for working families:</p>
<ul>
<li>The <a href="/eitc-calculator">Earned Income Tax Credit</a> falls by about 16 to 21 cents for each extra dollar once you have children and pass the threshold.</li>
<li>The <a href="/aca-subsidy-calculator">health insurance subsidy</a> can stop entirely above an income limit.</li>
<li>The <a href="/new-tax-deductions">tips, overtime and senior deductions</a> shrink at higher incomes.</li>
</ul>
<h2 id="change">How much the 2027 brackets save you</h2>
<p>The bands move up with inflation, so the same pay is taxed a little less. If your pay does not rise, this is what changes. If your pay rises as fast as the bands, you stay about where you were.</p>
<div class="table-wrap"><table class="narrow-table wide"><thead><tr><th>Income</th><th class="num">Single</th><th class="num">Married filing jointly</th><th class="num">Head of household</th></tr></thead><tbody>${[40000, 60000, 85000, 120000, 200000, 300000].map((inc) => `<tr><td>${usd(inc)}</td>${['single', 'mfj', 'hoh'].map((st) => `<td class="num">${usd(incomeTax(2026, st, Math.max(0, inc - a.std[st])).tax - incomeTax(2027, st, Math.max(0, inc - b.std[st])).tax)} less</td>`).join('')}</tr>`).join('')}</tbody></table></div>
<h2 id="lower">Legal ways to lower your 2026 taxable income</h2>
<ul>
<li><strong>By December 31:</strong> put more into a 401(k) at work. See the <a href="/contribution-limits">2026 limits</a> and the <a href="/year-end-tax-checklist">year-end checklist</a>.</li>
<li><strong>By April 15, 2027:</strong> contribute to a traditional IRA or an HSA for 2026, if you qualify.</li>
<li><strong>When you file:</strong> compare <a href="/itemize-or-standard-deduction">itemizing with the standard deduction</a>, and claim the new deductions if you had tips, overtime or a qualifying car loan.</li>
</ul>
<h2 id="capital-gains">Long-term capital gains rates (2026)</h2>
<div class="table-wrap"><table><thead><tr><th>Filing status</th><th class="num">0%</th><th class="num">15%</th><th class="num">20%</th></tr></thead><tbody>${cgRows(a)}</tbody></table></div>
<h2 id="capital-gains-2027">Long-term capital gains rates (2027)</h2>
<div class="table-wrap"><table><thead><tr><th>Filing status</th><th class="num">0%</th><th class="num">15%</th><th class="num">20%</th></tr></thead><tbody>${cgRows(b)}</tbody></table></div>
<p><a href="/calculators/capital-gains-tax">Capital gains tax calculator</a> · <a href="/calculators/rmd">RMD calculator</a></p>
<h2 id="faq">Questions</h2>
<div class="faq">${faq.map(([q, ans]) => `<h3>${e(q)}</h3><p>${e(ans)}</p>`).join('')}</div>
<p class="note">Source: IRS ${e(a.proc)} (tax year 2026) and ${e(b.proc)} (tax year 2027). Married filing separately uses half the joint bands for most rates. For information only, not tax advice.</p>`;
  return html(page({
    title: `2026 Tax Brackets and 2027 Tax Brackets: Federal Income Tax Rates, Standard Deduction | ${SITE_NAME}`,
    description: `Federal income tax brackets for 2026 and 2027 for single, married and head of household filers, standard deductions (${usd(a.std.single)} single in 2026) and capital gains rates, from the IRS.`,
    canonical: `${url.origin}/tax-brackets`, path: '/tax-brackets', body, jsonld: ld,
  }), { maxAge: 86400 });
}
