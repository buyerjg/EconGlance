import { escapeHtml as e } from './_lib.js';
import { page, html, SITE_NAME } from './_layout.js';
import { curveChart } from './_svg.js';
import { EITC, eitc } from './tax-refund.js';

const usd = (v) => '$' + Math.round(v).toLocaleString('en-US');
const KIDS = ['No children', '1 child', '2 children', '3 or more children'];
const limit = (st, k) => Math.round(EITC.th[st][k] + EITC.max[k] / (EITC.po[k] / 100));

// GET /eitc-calculator
export async function onRequestGet({ request }) {
  const url = new URL(request.url);
  const rows = KIDS.map((l, k) => `<tr><td>${l}</td><td class="num"><strong>${usd(EITC.max[k])}</strong></td><td class="num">${usd(EITC.earn[k])} – ${usd(EITC.th.single[k])}</td><td class="num">${usd(limit('single', k))}</td><td class="num">${usd(limit('mfj', k))}</td></tr>`).join('');
  const incomes = Array.from({ length: 15 }, (_, i) => i * 5000);
  const chart = curveChart(incomes.map((x) => `$${x / 1000}K`), KIDS.slice(1).map((l, i) => ({ name: `${l}, single`, values: incomes.map((x) => eitc('single', i + 1, x, x) / 1000) })))
    .replace(/(\d+(\.\d)?)%<\/text>/g, '$$$1K</text>').replace('Treasury yield curve', 'EITC by income');
  const faq = [
    ['How much is the EITC for 2026?', `Up to ${usd(EITC.max[0])} with no qualifying children, ${usd(EITC.max[1])} with one, ${usd(EITC.max[2])} with two and ${usd(EITC.max[3])} with three or more, for returns filed in 2027.`],
    ['What is the income limit for the EITC?', `For a single or head-of-household filer, income must be below ${usd(limit('single', 0))} with no children, ${usd(limit('single', 1))} with one, ${usd(limit('single', 2))} with two and ${usd(limit('single', 3))} with three or more. Married couples filing jointly can earn up to ${usd(limit('mfj', 3))} with three or more children.`],
    ['Who qualifies for the EITC?', 'You need earned income from a job or self-employment, a valid Social Security number, and investment income under the IRS limit. Without a qualifying child you must be 25 to 64. Married people generally must file jointly, and you cannot claim it if you exclude foreign earned income.'],
    ['When will I get my refund if I claim the EITC?', 'By law the IRS cannot release refunds that include the EITC before mid-February. Early filers usually receive them in late February or early March.'],
  ];
  const ld = { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) };
  const body = `<h1>EITC calculator 2026: how much earned income credit will you get?</h1>
<p class="lede">The earned income tax credit pays working families up to ${usd(EITC.max[3])} for tax year 2026, and you get it even if you owe no tax. Enter your income to estimate your credit for the return you file in 2027.</p>
<section class="chart-box" id="calculator">
<div class="controls">
<label>Filing status<select id="ei-st"><option value="single">Single</option><option value="hoh">Head of household</option><option value="mfj">Married filing jointly</option></select></label>
<label>Qualifying children<select id="ei-k"><option value="0">None</option><option value="1" selected>1</option><option value="2">2</option><option value="3">3 or more</option></select></label>
<label>Earned income: wages, tips, self-employment ($)<input id="ei-w" type="number" min="0" step="500" value="25000"></label>
<label>Other income: interest, unemployment, etc. ($)<input id="ei-o" type="number" min="0" step="100" value="0"></label>
</div>
<div class="calc-result" id="ei-result">—</div>
<p class="note" id="ei-detail"></p>
</section>
<script>
(function () {
  var E = ${JSON.stringify(EITC)};
  var $ = function (id) { return document.getElementById(id); };
  var usd = function (v) { return '$' + Math.round(v).toLocaleString('en-US'); };
  function run() {
    var st = $('ei-st').value === 'mfj' ? 'mfj' : 'single', k = +$('ei-k').value, w = Math.max(0, +$('ei-w').value || 0), agi = w + Math.max(0, +$('ei-o').value || 0);
    var up = Math.min(w * E.rate[k] / 100, E.max[k]), c = w > 0 ? Math.max(0, Math.round(up - Math.max(0, Math.max(w, agi) - E.th[st][k]) * E.po[k] / 100)) : 0;
    var lim = Math.round(E.th[st][k] + E.max[k] / (E.po[k] / 100));
    $('ei-result').textContent = c > 0 ? 'Estimated EITC: ' + usd(c) : 'No EITC at this income';
    $('ei-detail').textContent = (w < E.earn[k] ? 'The credit is still growing: it rises ' + E.rate[k] + ' cents per dollar earned up to ' + usd(E.earn[k]) + '. ' : Math.max(w, agi) > E.th[st][k] ? 'The credit is phasing out: it falls ' + E.po[k] + ' cents for each dollar of income above ' + usd(E.th[st][k]) + '. ' : 'You get the maximum credit for your family size. ') + 'Income limit for you: ' + usd(lim) + '.' + (k === 0 ? ' Without a qualifying child you must be 25 to 64.' : '');
  }
  document.querySelectorAll('#calculator input, #calculator select').forEach(function (el) { el.addEventListener('input', run); });
  run();
})();
</script>
<p><a class="btn" href="/tax-refund-calculator">Estimate your whole refund</a></p>
<h2 id="limits">2026 EITC amounts and income limits</h2>
<div class="table-wrap"><table><thead><tr><th>Qualifying children</th><th class="num">Maximum credit</th><th class="num">Full credit at earnings of</th><th class="num">Income limit, single or HOH</th><th class="num">Income limit, married joint</th></tr></thead><tbody>${rows}</tbody></table></div>
<h2 id="curve">EITC by income, single filer</h2>
${chart}
<h2 id="faq">Questions</h2>
<div class="faq">${faq.map(([q, a]) => `<h3>${e(q)}</h3><p>${e(a)}</p>`).join('')}</div>
<p>Related: <a href="/tax-refund-schedule">when you’ll get your refund</a> · <a href="/tax-brackets">tax brackets</a> · <a href="/paycheck-calculator">paycheck calculator</a></p>
<p class="note">Source: IRS Revenue Procedure 2025-32 (tax year 2026 earned income credit parameters) and Internal Revenue Code §32. The calculator applies the phase-in and phase-out rates to earned income and adjusted gross income; it does not check every eligibility rule. Many states add their own EITC on top of the federal credit.</p>`;
  return html(page({
    title: `EITC Calculator 2026: Earned Income Credit Amounts and Income Limits | ${SITE_NAME}`,
    description: `Estimate your 2026 earned income tax credit (up to ${usd(EITC.max[3])}) for returns filed in 2027, with income limits for single and married filers.`,
    canonical: `${url.origin}/eitc-calculator`, path: '/tax-refund-calculator', body, jsonld: ld,
  }), { maxAge: 86400 });
}
