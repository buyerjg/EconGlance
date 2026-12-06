// GET /aca-subsidy-calculator — 2027 premium tax credit and the 400% FPL "subsidy cliff", nationwide.
import { rpc, escapeHtml as e } from './_lib.js';
import { page, html, SITE_NAME } from './_layout.js';
import { ACA } from './_aca.js';
import { STATES } from './home-prices.js';

const usd = (v) => (v == null ? '—' : '$' + Math.round(v).toLocaleString('en-US'));
// Federal default age rating curve (45 CFR 147.102), 2021 onward. Ages 0-14 = 0.765.
const CURVE = { 14: 0.765, 15: 0.833, 16: 0.859, 17: 0.885, 18: 0.913, 19: 0.941, 20: 0.97, 21: 1, 22: 1, 23: 1, 24: 1, 25: 1.004, 26: 1.024, 27: 1.048, 28: 1.087, 29: 1.119, 30: 1.135, 31: 1.159, 32: 1.183, 33: 1.198, 34: 1.214, 35: 1.222, 36: 1.23, 37: 1.238, 38: 1.246, 39: 1.262, 40: 1.278, 41: 1.302, 42: 1.325, 43: 1.357, 44: 1.397, 45: 1.444, 46: 1.5, 47: 1.563, 48: 1.635, 49: 1.706, 50: 1.786, 51: 1.865, 52: 1.952, 53: 2.04, 54: 2.135, 55: 2.23, 56: 2.333, 57: 2.437, 58: 2.548, 59: 2.603, 60: 2.714, 61: 2.81, 62: 2.873, 63: 2.952, 64: 3 };
const fpl = (st, n) => { const f = ACA.fpl[st] || ACA.fpl.base; return f[0] + f[1] * (n - 1); };
export function applicablePct(ratio) {
  if (ratio < 1 || ratio > 4) return null;
  for (const [lo, hi, a, b] of ACA.bands) if (ratio * 100 >= lo && ratio * 100 < hi || (hi === 400 && ratio === 4)) return lo === hi ? a : a + (b - a) * ((ratio * 100 - lo) / (hi - lo));
  return null;
}

export async function onRequestGet({ env, request }) {
  const url = new URL(request.url);
  let x = { states: [] };
  try { x = await rpc(env, 'tt_aca_states'); } catch (err) { /* manual benchmark still works */ }
  const states = (x.states || []).filter((s) => STATES[s.state] && s.bench40).sort((a, b) => STATES[a.state].localeCompare(STATES[b.state]));
  const sorted = states.map((s) => s.bench40).sort((a, b) => a - b), med = sorted[Math.floor(sorted.length / 2)] || 560;
  const y = ACA.year, cliff1 = fpl('base', 1) * 4, cliff2 = fpl('base', 2) * 4, cliff4 = fpl('base', 4) * 4;
  // Example: a 60-year-old couple at the median benchmark, just under vs. just over the cliff.
  const coupleBench = med / CURVE[40] * CURVE[60] * 2 * 12;
  const under = Math.max(0, coupleBench - cliff2 * applicablePct(4) / 100);
  const rows = [1.5, 2, 2.5, 3, 3.5, 3.99, 4.01, 5].map((r) => { const inc = fpl('base', 2) * r, p = applicablePct(r), pay = p == null ? coupleBench : Math.min(coupleBench, inc * p / 100); return `<tr${r === 4.01 ? ' class="changed"' : ''}><td>${Math.round(r * 100)}% FPL</td><td class="num">${usd(inc)}</td><td class="num">${p == null ? 'none' : p.toFixed(2) + '%'}</td><td class="num"><strong>${usd(pay / 12)}</strong></td><td class="num">${usd(Math.max(0, coupleBench - pay) / 12)}</td></tr>`; }).join('');
  const data = JSON.stringify({ curve: CURVE, bands: ACA.bands, fpl: ACA.fpl, states: Object.fromEntries(states.map((s) => [s.state, s.bench40])), med }).replace(/</g, '\\u003c');
  const faq = [
    [`What is the ACA subsidy cliff in ${y}?`, `Premium tax credits stop entirely when household income goes above 400% of the federal poverty line: ${usd(cliff1)} for one person, ${usd(cliff2)} for a couple and ${usd(cliff4)} for a family of four (48 contiguous states, using the 2026 guidelines that apply to ${y} coverage). One dollar over can cost thousands.`],
    ['How can I get back under the cliff?', 'The cliff uses modified adjusted gross income, so pre-tax contributions to a 401(k), traditional IRA or HSA, and business expenses for the self-employed, can bring income below the line. Roth contributions and Roth conversions do not help; conversions add to income.'],
    ['How much do I pay below the cliff?', `You are expected to pay a set share of income for the benchmark silver plan: 2.15% below 133% of the poverty line, rising to 10.22% between 300% and 400% in ${y}. The credit covers the rest.`],
    ['When is open enrollment?', `For ${y} coverage, November 1, 2026 through January 15, 2027 in most states; enroll by December 15 for coverage starting January 1.`],
  ];
  const ld = { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) };
  const body = `<h1>ACA subsidy calculator ${y}: your tax credit and the 400% subsidy cliff</h1>
<p class="lede">With the enhanced credits gone, Marketplace premium tax credits for ${y} end at 400% of the poverty line — ${usd(cliff1)} for a single person, ${usd(cliff2)} for a couple, ${usd(cliff4)} for a family of four. For a 60-year-old couple paying a typical benchmark premium, earning one dollar over the line raises the cost of coverage by about ${usd(under)} a year. Enter your household to see your credit, how close you are to the cliff, and how much income you would need to shelter to stay under it.</p>
<section class="chart-box" id="calc">
<h2>Estimate your ${y} premium tax credit</h2>
<script type="application/json" id="cl-data">${data}</script>
<div class="controls">
<label>State<select id="cl-s"><option value="">Other / enter premium</option>${states.map((s) => `<option value="${s.state}"${s.state === 'TX' ? ' selected' : ''}>${e(STATES[s.state])}</option>`).join('')}</select></label>
<label>Ages needing coverage<input id="cl-a" value="60, 58"></label>
<label>Household size<input id="cl-n" type="number" min="1" max="12" value="2"></label>
<label>Expected ${y} income (MAGI, $)<input id="cl-i" type="number" min="0" step="1000" value="85000"></label>
<label>Benchmark premium for age 40 ($/month)<input id="cl-b" type="number" min="0" step="10" value="${Math.round(med)}"></label>
</div>
<div class="calc-result" id="cl-r">—</div>
<div class="table-wrap"><table class="narrow-table wide"><tbody id="cl-t"></tbody></table></div>
<p class="note" id="cl-x"></p>
</section>
<script>
(function () {
  var D = JSON.parse(document.getElementById('cl-data').textContent);
  var $ = function (x) { return document.getElementById('cl-' + x); };
  var usd = function (v) { return '$' + Math.round(v).toLocaleString('en-US'); };
  function f(a) { a = Math.round(a); return a <= 14 ? 0.765 : a >= 64 ? 3 : D.curve[a]; }
  function pct(r) { if (r < 1 || r > 4) return null; for (var i = 0; i < D.bands.length; i++) { var b = D.bands[i]; if ((r * 100 >= b[0] && r * 100 < b[1]) || (b[1] === 400 && r === 4)) return b[0] === b[1] ? b[2] : b[2] + (b[3] - b[2]) * ((r * 100 - b[0]) / (b[1] - b[0])); } return null; }
  $('s').addEventListener('change', function () { var v = D.states[$('s').value]; if (v) $('b').value = Math.round(v); run(); });
  function run() {
    var st = $('s').value, ages = $('a').value.split(/[^0-9]+/).filter(Boolean).map(Number), n = Math.max(1, +$('n').value || 1), inc = Math.max(0, +$('i').value || 0), b40 = Math.max(0, +$('b').value || 0);
    var F = D.fpl[st] || D.fpl.base, pov = F[0] + F[1] * (n - 1), ratio = inc / pov, bench = ages.reduce(function (s, a) { return s + b40 / 1.278 * f(a); }, 0) * 12;
    var p = pct(ratio), pay = p == null ? bench : Math.min(bench, inc * p / 100), credit = Math.max(0, bench - pay), cliff = pov * 4;
    $('r').textContent = (credit > 0 ? 'Tax credit about ' + usd(credit / 12) + '/month' : 'No tax credit') + ' — you pay ' + usd(pay / 12) + '/month for the benchmark plan';
    var atCliff = Math.max(0, bench - cliff * pct(4) / 100);
    $('t').innerHTML = [['Income as % of poverty line', Math.round(ratio * 100) + '%'], ['Expected contribution', p == null ? (ratio < 1 ? 'below 100%: usually Medicaid' : 'no credit above 400%') : p.toFixed(2) + '% of income'], ['Benchmark silver premium (full price)', usd(bench / 12) + '/month'], ['Premium tax credit', usd(credit / 12) + '/month (' + usd(credit) + '/year)'], ['Subsidy cliff for your household', usd(cliff)]]
      .map(function (r) { return '<tr><td>' + r[0] + '</td><td class="num"><strong>' + r[1] + '</strong></td></tr>'; }).join('');
    $('x').textContent = ratio > 4 ? 'You are ' + usd(inc - cliff) + ' over the cliff. Lowering MAGI to ' + usd(cliff) + ' — for example with pre-tax 401(k), traditional IRA or HSA contributions — would bring back a credit of about ' + usd(atCliff) + ' a year.' : ratio >= 1 ? 'You are ' + usd(cliff - inc) + ' below the cliff. Earning more than that would cost about ' + usd(atCliff) + ' a year in lost credit.' : 'Below 100% of the poverty line, adults usually qualify for Medicaid in expansion states; in non-expansion states, no Marketplace credit is available.';
  }
  ['a', 'n', 'i', 'b'].forEach(function (k) { $(k).addEventListener('input', run); });
  var v0 = D.states[$('s').value]; if (v0) $('b').value = Math.round(v0); run();
})();
</script>
<h2 id="example">Example: a couple aged 60, typical benchmark premium</h2>
<div class="table-wrap"><table class="narrow-table wide"><thead><tr><th>Income</th><th class="num">Household income</th><th class="num">Expected share</th><th class="num">You pay / month</th><th class="num">Tax credit / month</th></tr></thead><tbody>${rows}</tbody></table></div>
<p class="note">Benchmark = median state benchmark silver premium for a 40-year-old (${usd(med)}/month in HealthCare.gov states), scaled by the federal age curve. Your county’s price differs; see <a href="/health-insurance">health insurance costs by state and county</a>.</p>
<h2 id="faq">Questions</h2>
<div class="faq">${faq.map(([q, a]) => `<h3>${e(q)}</h3><p>${e(a)}</p>`).join('')}</div>
<p><a href="/health-insurance">Marketplace premiums by state and county</a> · <a href="/contribution-limits">401(k), IRA and HSA limits</a> · <a href="/medicare-costs">Medicare costs</a> · <a href="/new-tax-deductions">New tax deductions</a></p>
<p class="note">Sources: IRS Rev. Proc. 2026-26 (${y} applicable percentages); HHS 2026 poverty guidelines; CMS Marketplace landscape files (benchmark premiums, HealthCare.gov states); federal default age curve. Estimates only; HealthCare.gov or your state exchange shows exact prices and eligibility.</p>`;
  return html(page({ title: `ACA Subsidy Calculator ${y}: Premium Tax Credit and the 400% Cliff | ${SITE_NAME}`, description: `Estimate your ${y} ACA premium tax credit and see how close you are to the 400% FPL subsidy cliff (${usd(cliff1)} single, ${usd(cliff2)} couple, ${usd(cliff4)} family of four).`, canonical: `${url.origin}/aca-subsidy-calculator`, path: '/health-insurance', body, jsonld: ld }), { maxAge: 86400 });
}
