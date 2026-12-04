import { escapeHtml as e } from './_lib.js';
import { page, html, SITE_NAME } from './_layout.js';
import { STATES } from './home-prices.js';
import { takeHome } from '../public/paycheck.js';
import { SALES } from './sales-tax.js';
import { PT_STATES } from './_data_property.js';

const usd = (v) => '$' + Math.round(v).toLocaleString('en-US');
const TAXABLE_SHARE = 0.35; // share of take-home pay spent on goods subject to sales tax (assumption)
const HOME_MULT = 3; // home value as a multiple of income (assumption)
const ptRate = (st) => (PT_STATES[st] ? PT_STATES[st][0] / PT_STATES[st][1] : 0);
const salesRate = (st) => Math.max(0, SALES[st][0] + SALES[st][1]) / 100;
export function burden(st, income, status = 'single', home = income * HOME_MULT, owner = true) {
  const r = takeHome({ state: st, salary: income, status });
  const income_tax = r.state;
  const sales = (r.net) * TAXABLE_SHARE * salesRate(st);
  const property = owner ? home * ptRate(st) : 0;
  const total = income_tax + sales + property;
  return { income_tax, sales, property, total, share: income ? total / income * 100 : 0 };
}

// GET /tax-burden-by-state
export async function onRequestGet({ request }) {
  const url = new URL(request.url);
  const at = (inc) => Object.keys(STATES).map((st) => ({ st, ...burden(st, inc) })).sort((a, b) => a.total - b.total);
  const r100 = at(100000);
  const r50 = Object.fromEntries(at(50000).map((x) => [x.st, x]));
  const r200 = Object.fromEntries(at(200000).map((x) => [x.st, x]));
  const low = r100.slice(0, 3), high = r100.slice(-3).reverse();
  const lede = `For a single homeowner earning $100,000, estimated state and local taxes (income, sales and property tax combined) are lowest in ${low.map((x) => `${STATES[x.st]} (${usd(x.total)})`).join(', ')} and highest in ${high.map((x) => `${STATES[x.st]} (${usd(x.total)})`).join(', ')}. States with no income tax often make up some of the difference with higher sales or property taxes.`;
  const rows = r100.map((x, i) => `<tr><td class="num">${i + 1}</td><td>${e(STATES[x.st])}</td><td class="num">${usd(x.income_tax)}</td><td class="num">${usd(x.sales)}</td><td class="num">${usd(x.property)}</td><td class="num"><strong>${usd(x.total)}</strong></td><td class="num">${x.share.toFixed(1)}%</td><td class="num">${usd(r50[x.st].total)}</td><td class="num">${usd(r200[x.st].total)}</td></tr>`).join('');
  const opts = Object.entries(STATES).map(([k, v]) => `<option value="${k}"${k === 'TX' ? ' selected' : ''}>${e(v)}</option>`).join('');
  const D = Object.fromEntries(Object.keys(STATES).map((st) => [st, [+salesRate(st).toFixed(5), +ptRate(st).toFixed(5)]]));
  const faq = [
    ['Which state has the lowest overall taxes?', `In this estimate for a $100,000 earner who owns a home, ${STATES[low[0].st]} (${usd(low[0].total)} a year). The answer changes with income, home value and spending, so try the calculator with your own numbers.`],
    ['Are no-income-tax states really cheaper?', 'Usually for higher earners, but not always. Texas and New Hampshire, for example, have some of the highest property tax rates, and Washington and Tennessee have high sales taxes, so a homeowner with a modest income can pay as much as in a state with an income tax.'],
  ];
  const ld = { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) };
  const body = `<h1>Total tax burden by state: income, sales and property tax combined</h1>
<p class="lede">${e(lede)}</p>
<section class="chart-box" id="calculator">
<div class="controls">
<label>State<select id="tb-s">${opts}</select></label>
<label>Household income ($)<input id="tb-i" type="number" min="0" step="1000" value="100000"></label>
<label>Filing status<select id="tb-st"><option value="single">Single</option><option value="mfj">Married filing jointly</option></select></label>
<label>Home value ($, 0 if renting)<input id="tb-h" type="number" min="0" step="10000" value="300000"></label>
<label>Spending on taxable goods (% of take-home)<input id="tb-sp" type="number" min="0" max="100" value="35"></label>
</div>
<div class="calc-result" id="tb-result">—</div>
<p class="note" id="tb-detail"></p>
</section>
<script type="module">
import { takeHome } from '/paycheck.js';
const D = ${JSON.stringify(D)};
const $ = (id) => document.getElementById(id);
const usd = (v) => '$' + Math.round(v).toLocaleString('en-US');
function run() {
  const st = $('tb-s').value, inc = +$('tb-i').value || 0, r = takeHome({ state: st, salary: inc, status: $('tb-st').value });
  const sales = r.net * (+$('tb-sp').value || 0) / 100 * D[st][0], prop = (+$('tb-h').value || 0) * D[st][1];
  const total = r.state + sales + prop;
  $('tb-result').textContent = usd(total) + ' a year in state and local taxes';
  $('tb-detail').textContent = 'Income tax ' + usd(r.state) + ', sales tax ' + usd(sales) + ', property tax ' + usd(prop) + ': ' + (inc ? (total / inc * 100).toFixed(1) : '0') + '% of income. Federal taxes are the same in every state and are not included.';
}
document.querySelectorAll('#calculator input, #calculator select').forEach((el) => el.addEventListener('input', run));
run();
</script>
<h2 id="states">Estimated state and local taxes on $100,000 of income</h2>
<div class="table-wrap"><table><thead><tr><th class="num">Rank</th><th>State</th><th class="num">Income tax</th><th class="num">Sales tax</th><th class="num">Property tax</th><th class="num">Total</th><th class="num">Share of income</th><th class="num">Total at $50K</th><th class="num">Total at $200K</th></tr></thead><tbody>${rows}</tbody></table></div>
<h2 id="faq">Questions</h2>
<div class="faq">${faq.map(([q, a]) => `<h3>${e(q)}</h3><p>${e(a)}</p>`).join('')}</div>
<p>Related: <a href="/paycheck-calculator">paycheck calculator</a> · <a href="/sales-tax-calculator">sales tax by state</a> · <a href="/property-tax">property tax by state</a> · <a href="/cost-of-living">cost of living</a></p>
<p class="note">Method: a single filer with wage income, no dependents and the standard deduction. State income tax uses our 2026 paycheck calculator (city and county income taxes are not included). Sales tax applies the state plus average local rate (July 2026) to ${TAXABLE_SHARE * 100}% of take-home pay. Property tax applies the state’s effective rate from Census ACS ${PT_STATES ? '2020–2024' : ''} data to a home worth ${HOME_MULT} times income. Gas, excise and other taxes are not included. These are illustrations, not a full tax incidence study.</p>`;
  return html(page({
    title: `Total Tax Burden by State: Income, Sales and Property Taxes Compared | ${SITE_NAME}`,
    description: 'Which states have the lowest total taxes? Estimated state income, sales and property tax at $50,000, $100,000 and $200,000 of income, with a calculator.',
    canonical: `${url.origin}/tax-burden-by-state`, path: '/tax-burden-by-state', body, jsonld: ld,
  }), { maxAge: 86400 });
}
