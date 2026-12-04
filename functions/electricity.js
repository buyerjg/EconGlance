import { escapeHtml as e } from './_lib.js';
import { page, html, SITE_NAME } from './_layout.js';
import { STATES } from './home-prices.js';
import { ELEC } from './_data_electricity.js';

const NAME_TO_ST = Object.fromEntries(Object.entries(STATES).map(([k, v]) => [v, k]));
const m = (ELEC.head || []).join(' ').match(/([A-Z][a-z]+) (\d{4}) and (\d{4})/);
const MONTH = m ? `${m[1]} ${m[2]}` : 'the latest month';
const PREV = m ? `${m[1]} ${m[3]}` : 'a year earlier';
const c = (v) => (v == null ? '—' : `${(+v).toFixed(2)}¢`);
const pctChg = (a, b) => (a == null || !b ? null : (a / b - 1) * 100);
const fmtChg = (v) => (v == null ? '—' : `${v >= 0 ? '+' : '−'}${Math.abs(v).toFixed(1)}%`);
const usd = (v) => '$' + Math.round(v).toLocaleString('en-US');
// Columns: name, residential now, residential year ago, commercial now/ago, industrial now/ago, transportation now/ago, all sectors now/ago.
const rows = ELEC.rows.filter((r) => NAME_TO_ST[r[0]] && r[1] != null).map((r) => ({ st: NAME_TO_ST[r[0]], n: r[0], res: r[1], resAgo: r[2], com: r[3], ind: r[5], all: r[9] }));
const us = ELEC.rows.find((r) => r[0] === 'U.S. Total') || [];

// GET /electricity-rates
export async function onRequestGet({ request }) {
  const url = new URL(request.url);
  const sorted = [...rows].sort((a, b) => b.res - a.res);
  const top = sorted.slice(0, 3), low = sorted.slice(-3).reverse();
  const usRes = us[1], usAgo = us[2];
  const lede = `Households paid an average of ${c(usRes)} per kilowatt-hour for electricity in ${MONTH}, ${fmtChg(pctChg(usRes, usAgo))} from ${PREV}, according to the US Energy Information Administration. Rates are highest in ${top.map((r) => `${r.n} (${c(r.res)})`).join(', ')} and lowest in ${low.map((r) => `${r.n} (${c(r.res)})`).join(', ')}.`;
  const table = sorted.map((r, i) => `<tr><td class="num">${i + 1}</td><td>${e(r.n)}</td><td class="num"><strong>${c(r.res)}</strong></td><td class="num">${fmtChg(pctChg(r.res, r.resAgo))}</td><td class="num">${usd(r.res * 9)}</td><td class="num">${c(r.com)}</td><td class="num">${c(r.ind)}</td></tr>`).join('');
  const opts = sorted.slice().sort((a, b) => a.n.localeCompare(b.n)).map((r) => `<option value="${r.res}"${r.st === 'TX' ? ' selected' : ''}>${e(r.n)}</option>`).join('');
  const faq = [
    ['What is the average electricity rate in the US?', `${c(usRes)} per kilowatt-hour for homes in ${MONTH}, the latest monthly figure from the EIA. Businesses paid ${c(us[3])} and industrial customers ${c(us[5])}.`],
    ['Which state has the most expensive electricity?', `${top[0].n}, at ${c(top[0].res)} per kWh for homes. ${low[0].n} is cheapest at ${c(low[0].res)}.`],
    ['How do I calculate my electric bill?', 'Multiply the kilowatt-hours on your bill by your rate. The EIA average price already includes fixed monthly charges spread across usage, so it approximates your all-in cost per kWh; your own bill may add or itemize charges differently.'],
  ];
  const ld = { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) };
  const body = `<h1>Electricity rates by state: ${c(usRes)} per kWh US average (${e(MONTH)})</h1>
<p class="lede">${e(lede)}</p>
<section class="chart-box" id="calculator">
<div class="controls">
<label>State<select id="el-s">${opts}</select></label>
<label>Monthly use (kWh, from your bill)<input id="el-k" type="number" min="0" step="50" value="900"></label>
<label>Rate (¢ per kWh)<input id="el-r" type="number" min="0" step="0.01"></label>
</div>
<div class="calc-result" id="el-result">—</div>
<p class="note" id="el-detail"></p>
</section>
<script>
(function () {
  var $ = function (id) { return document.getElementById(id); };
  var usd = function (v) { return '$' + v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); };
  function setRate() { $('el-r').value = $('el-s').value; run(); }
  function run() {
    var k = Math.max(0, +$('el-k').value || 0), r = Math.max(0, +$('el-r').value || 0), bill = k * r / 100;
    $('el-result').textContent = usd(bill) + ' a month';
    $('el-detail').textContent = usd(bill * 12) + ' a year at ' + r.toFixed(2) + '¢ per kWh. Cutting use by 100 kWh a month saves ' + usd(r) + ' a month.';
  }
  $('el-s').addEventListener('input', setRate);
  ['el-k', 'el-r'].forEach(function (id) { $(id).addEventListener('input', run); });
  setRate();
})();
</script>
<h2 id="states">Residential electricity rates by state, ${e(MONTH)}</h2>
<p class="note">“Bill for 900 kWh” shows what a home using 900 kilowatt-hours a month would pay at the state average rate.</p>
<div class="table-wrap"><table><thead><tr><th class="num">Rank</th><th>State</th><th class="num">Residential</th><th class="num">vs. ${e(PREV)}</th><th class="num">Bill for 900 kWh</th><th class="num">Commercial</th><th class="num">Industrial</th></tr></thead><tbody>${table}</tbody></table></div>
<h2 id="faq">Questions</h2>
<div class="faq">${faq.map(([q, a]) => `<h3>${e(q)}</h3><p>${e(a)}</p>`).join('')}</div>
<p>Related: <a href="/gas-prices">gas prices</a> · <a href="/cost-of-living">cost of living by city</a> · <a href="/inflation-rate">inflation rate</a></p>
<p class="note">Source: US Energy Information Administration, Electric Power Monthly, Table 5.6.A, average price of electricity to ultimate customers by end-use sector and state, ${e(MONTH)} and ${e(PREV)}. Prices are revenue divided by sales, so they include fixed charges and taxes collected by utilities; monthly figures are preliminary and vary with the season.</p>`;
  return html(page({
    title: `Electricity Rates by State (${MONTH}): Average Price per kWh | ${SITE_NAME}`,
    description: `Average residential electricity rates in every state for ${MONTH} from the EIA, change from a year earlier, and an electric bill calculator.`,
    canonical: `${url.origin}/electricity-rates`, path: '/electricity-rates', body, jsonld: ld,
  }), { maxAge: 86400 });
}
