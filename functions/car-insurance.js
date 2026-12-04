import { escapeHtml as e } from './_lib.js';
import { page, html, SITE_NAME } from './_layout.js';
import { STATES } from './home-prices.js';
import { AUTO, AUTO_US } from './_data_auto.js';

const usd = (v) => (v == null ? '—' : '$' + Math.round(v).toLocaleString('en-US'));
const chg = (a, b) => (a == null || !b ? '—' : `${a >= b ? '+' : '−'}${Math.abs((a / b - 1) * 100).toFixed(1)}%`);
const YEAR = 2024;

// GET /car-insurance-cost
export async function onRequestGet({ request }) {
  const url = new URL(request.url);
  const rows = Object.entries(AUTO).filter(([s]) => STATES[s]).map(([s, d]) => ({ s, ...d })).sort((a, b) => b.comb[0] - a.comb[0]);
  const top = rows.slice(0, 3), low = rows.slice(-3).reverse();
  const lede = `The average full-coverage auto insurance premium in the US, combining liability, collision and comprehensive, was ${usd(AUTO_US.comb[0])} a year in ${YEAR}, up ${chg(AUTO_US.comb[0], AUTO_US.comb[1]).replace('+', '')} from ${YEAR - 1} and ${chg(AUTO_US.comb[0], AUTO_US.comb[4]).replace('+', '')} since ${YEAR - 4}, according to state insurance regulators’ NAIC data. Drivers paid the most in ${top.map((r) => `${STATES[r.s]} (${usd(r.comb[0])})`).join(', ')} and the least in ${low.map((r) => `${STATES[r.s]} (${usd(r.comb[0])})`).join(', ')}.`;
  const table = rows.map((r, i) => `<tr><td class="num">${i + 1}</td><td>${e(STATES[r.s])}</td><td class="num"><strong>${usd(r.comb[0])}</strong></td><td class="num">${usd(r.exp[0])}</td><td class="num">${chg(r.comb[0], r.comb[1])}</td><td class="num">${chg(r.comb[0], r.comb[4])}</td></tr>`).join('');
  const data = Object.fromEntries(rows.map((r) => [r.s, { n: STATES[r.s], liab: r.liab[0], coll: r.coll[0], comp: r.comp[0], comb: r.comb[0], exp: r.exp[0], hist: r.comb }]));
  const opts = rows.slice().sort((a, b) => STATES[a.s].localeCompare(STATES[b.s])).map((r) => `<option value="${r.s}"${r.s === 'TX' ? ' selected' : ''}>${e(STATES[r.s])}</option>`).join('');
  const faq = [
    ['How much is car insurance per month?', `About ${usd(AUTO_US.comb[0] / 12)} a month for full coverage on average in ${YEAR} (${usd(AUTO_US.comb[0])} a year), and about ${usd(AUTO_US.liab[0] / 12)} a month for liability coverage alone. Your price depends heavily on your driving record, age, car, ZIP code and credit history where allowed.`],
    ['Which state has the most expensive car insurance?', `${STATES[top[0].s]}, where the combined average premium was ${usd(top[0].comb[0])} in ${YEAR}. ${STATES[low[0].s]} was cheapest at ${usd(low[0].comb[0])}.`],
    ['Why did car insurance go up so much?', `Repair costs, parts prices, medical and legal costs, and more severe accidents pushed claim costs up after 2021, and insurers raised rates to catch up. The national combined average premium rose ${chg(AUTO_US.comb[0], AUTO_US.comb[4]).replace('+', '')} from ${YEAR - 4} to ${YEAR}.`],
    ['What is the difference between average expenditure and combined premium?', 'Average expenditure is what drivers actually spent per insured car, including those who buy only liability coverage. The combined average premium adds the average liability, collision and comprehensive premiums, so it approximates the cost of a full-coverage policy.'],
  ];
  const ld = { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) };
  const body = `<h1>Average car insurance cost by state (${YEAR} data)</h1>
<p class="lede">${e(lede)}</p>
<section class="chart-box" id="calculator">
<div class="controls"><label>State<select id="ci-s">${opts}</select></label></div>
<div class="calc-result" id="ci-result">—</div>
<p class="note" id="ci-detail"></p>
<div class="table-wrap"><table class="narrow-table wide"><tbody id="ci-rows"></tbody></table></div>
</section>
<script>
(function () {
  var D = ${JSON.stringify(data)}, US = ${JSON.stringify({ comb: AUTO_US.comb[0], liab: AUTO_US.liab[0], coll: AUTO_US.coll[0], comp: AUTO_US.comp[0] })};
  var $ = function (id) { return document.getElementById(id); };
  var usd = function (v) { return '$' + Math.round(v).toLocaleString('en-US'); };
  function run() {
    var d = D[$('ci-s').value];
    $('ci-result').textContent = usd(d.comb) + ' a year for full coverage (' + usd(d.comb / 12) + ' a month)';
    $('ci-detail').textContent = 'In ' + d.n + ' in ${YEAR}, ' + Math.abs((d.comb / US.comb - 1) * 100).toFixed(0) + '% ' + (d.comb >= US.comb ? 'above' : 'below') + ' the national average. Up ' + ((d.hist[0] / d.hist[4] - 1) * 100).toFixed(0) + '% since ${YEAR - 4}.';
    var rows = [['Liability (required)', d.liab, US.liab], ['Collision', d.coll, US.coll], ['Comprehensive', d.comp, US.comp], ['Full coverage total', d.comb, US.comb]];
    $('ci-rows').innerHTML = '<tr><th></th><th class="num">' + d.n + '</th><th class="num">US</th></tr>' + rows.map(function (r, i) { return '<tr' + (i === 3 ? ' class="changed"' : '') + '><td>' + r[0] + '</td><td class="num">' + usd(r[1]) + '</td><td class="num">' + usd(r[2]) + '</td></tr>'; }).join('');
  }
  $('ci-s').addEventListener('input', run);
  run();
})();
</script>
<h2 id="states">Car insurance cost by state, ${YEAR}</h2>
<div class="table-wrap"><table><thead><tr><th class="num">Rank</th><th>State</th><th class="num">Full coverage (combined premium)</th><th class="num">Average spent per car</th><th class="num">1 year</th><th class="num">Since ${YEAR - 4}</th></tr></thead><tbody>${table}</tbody></table></div>
<h2 id="faq">Questions</h2>
<div class="faq">${faq.map(([q, a]) => `<h3>${e(q)}</h3><p>${e(a)}</p>`).join('')}</div>
<p>Related: <a href="/car-sales-tax-calculator">car buying calculator</a> · <a href="/auto-loan-rates">auto loan rates</a> · <a href="/gas-prices">gas prices</a></p>
<p class="note">Source: National Association of Insurance Commissioners, 2024 Auto Insurance Database Average Premium Supplement (2026), Tables 1C, 2C, 3C, 4 and 5, private passenger auto insurance, voluntary and residual markets combined. Averages are written premiums divided by insured car-years and do not reflect individual rating factors, coverage limits or deductibles, so state-to-state comparisons should be made with caution. California’s 2023–2024 data are preliminary.</p>`;
  return html(page({
    title: `Average Car Insurance Cost by State (${YEAR}): ${usd(AUTO_US.comb[0])} a Year for Full Coverage | ${SITE_NAME}`,
    description: `Average auto insurance premiums in every state from NAIC data: full coverage, liability, collision and comprehensive, with changes since ${YEAR - 4}.`,
    canonical: `${url.origin}/car-insurance-cost`, path: '/car-insurance-cost', body, jsonld: ld,
  }), { maxAge: 86400 });
}
