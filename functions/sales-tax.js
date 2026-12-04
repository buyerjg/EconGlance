import { rpc, escapeHtml as e } from './_lib.js';
import { page, html, SITE_NAME } from './_layout.js';
import { STATES, stateSlug } from './home-prices.js';

const usd = (v, d = 0) => '$' + (+v).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
// State rate and population-weighted average local rate, July 1, 2026 (Tax Foundation compilation of state revenue department rates).
// California, Utah and Virginia include their mandatory statewide local add-ons (1.25%, 1.25%, 1%).
export const SALES = {
  AL: [4, 5.46], AK: [0, 1.82], AZ: [5.6, 2.94], AR: [6.5, 2.98], CA: [7.25, 1.78], CO: [2.9, 4.99], CT: [6.35, 0], DE: [0, 0], DC: [6, 0], FL: [6, 0.98],
  GA: [4, 3.56], HI: [4, 0.5], ID: [6, 0.03], IL: [6.25, 2.73], IN: [7, 0], IA: [6, 0.94], KS: [6.5, 2.21], KY: [6, 0], LA: [5, 5.13], ME: [5.5, 0],
  MD: [6, 0], MA: [6.25, 0], MI: [6, 0], MN: [6.875, 1.26], MS: [7, 0.06], MO: [4.225, 4.22], MT: [0, 0], NE: [5.5, 1.48], NV: [6.85, 1.39], NH: [0, 0],
  NJ: [6.625, -0.02], NM: [4.875, 2.8], NY: [4, 4.54], NC: [4.75, 2.35], ND: [5, 2.09], OH: [5.75, 1.54], OK: [4.5, 4.56], OR: [0, 0], PA: [6, 0.34], RI: [7, 0],
  SC: [6, 1.49], SD: [4.2, 1.91], TN: [7, 2.61], TX: [6.25, 1.95], UT: [6.1, 1.32], VT: [6, 0.43], VA: [5.3, 0.47], WA: [6.5, 3.07], WV: [6, 0.6], WI: [5, 0.72], WY: [4, 1.39],
};
const combined = (st) => Math.max(0, SALES[st][0] + SALES[st][1]);
const p = (v) => (+v === 0 ? '0%' : `${(+v).toFixed(v * 1000 % 10 ? 3 : 2).replace(/0$/, '')}%`);
const SOURCE = 'State and average local sales tax rates as of July 1, 2026, compiled by the Tax Foundation from state revenue departments. Average local rates are weighted by population; your exact rate depends on your address, so check your state revenue department’s rate lookup. California, Utah and Virginia rates include mandatory statewide local add-ons. Delaware, Montana, New Hampshire and Oregon have no general sales tax; Alaska has none statewide but allows local taxes.';
const options = (sel) => Object.entries(STATES).map(([k, v]) => `<option value="${k}"${k === sel ? ' selected' : ''}>${e(v)}</option>`).join('');
const RATES = JSON.stringify(Object.fromEntries(Object.keys(SALES).map((s) => [s, +combined(s).toFixed(3)])));

// GET /sales-tax-calculator
export async function onRequestGet({ request }) {
  const url = new URL(request.url);
  const rows = Object.keys(STATES).map((s) => ({ s, st: SALES[s][0], loc: SALES[s][1], c: combined(s) })).sort((a, b) => b.c - a.c);
  const top = rows.slice(0, 3);
  const none = rows.filter((r) => r.c === 0).map((r) => STATES[r.s]);
  const lede = `Shoppers pay the highest combined state and local sales tax in ${top.map((r) => `${STATES[r.s]} (${p(r.c)})`).join(', ')}. ${none.join(', ')} have no sales tax at all. Enter a price to see the tax and total anywhere in the US.`;
  const body = `<h1>Sales tax calculator and rates by state (2026)</h1>
<p class="lede">${e(lede)}</p>
<section class="chart-box" id="calculator">
<div class="controls">
<label>State<select id="st-s">${options('CA')}</select></label>
<label>Price before tax ($)<input id="st-p" type="number" min="0" step="0.01" value="100"></label>
<label>Sales tax rate (%)<input id="st-r" type="number" min="0" max="20" step="0.001"></label>
</div>
<div class="calc-result" id="st-result">—</div>
<p class="note" id="st-detail"></p>
</section>
<script>
(function () {
  var R = ${RATES};
  var $ = function (id) { return document.getElementById(id); };
  var usd = function (v) { return '$' + v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); };
  function setRate() { $('st-r').value = R[$('st-s').value]; run(); }
  function run() {
    var price = Math.max(0, +$('st-p').value || 0), r = Math.max(0, +$('st-r').value || 0), tax = Math.round(price * r) / 100;
    $('st-result').textContent = usd(price + tax) + ' total (' + usd(tax) + ' tax)';
    $('st-detail').textContent = 'At ' + r + '%, the average combined state and local rate in ' + $('st-s').options[$('st-s').selectedIndex].text + '. Change the rate to match your city. Working backward, a ' + usd(price) + ' receipt total includes ' + usd(price - price / (1 + r / 100)) + ' of tax.';
  }
  $('st-s').addEventListener('input', setRate);
  ['st-p', 'st-r'].forEach(function (id) { $(id).addEventListener('input', run); });
  setRate();
})();
</script>
<p><a class="btn" href="/car-sales-tax-calculator">Car sales tax and out-the-door price</a></p>
<h2 id="states">Sales tax rates by state</h2>
<div class="table-wrap"><table><thead><tr><th class="num">Rank</th><th>State</th><th class="num">State rate</th><th class="num">Avg. local rate</th><th class="num">Combined</th><th class="num">Tax on $1,000</th></tr></thead><tbody>${rows.map((r, i) => `<tr><td class="num">${i + 1}</td><td>${e(STATES[r.s])}</td><td class="num">${p(r.st)}</td><td class="num">${p(Math.max(0, r.loc))}</td><td class="num"><strong>${p(r.c)}</strong></td><td class="num">${usd(r.c * 10)}</td></tr>`).join('')}</tbody></table></div>
<h2 id="faq">Questions</h2>
<div class="faq"><h3>Which states have no sales tax?</h3><p>${e(none.join(', '))}. Alaska has no statewide tax, but many towns charge one.</p><h3>Which state has the highest sales tax?</h3><p>${e(`${STATES[top[0].s]}, with a combined state and average local rate of ${p(top[0].c)}. California has the highest state-level rate, 7.25%.`)}</p></div>
<p>Related: <a href="/paycheck-calculator">paycheck calculator</a> · <a href="/property-tax">property taxes by state</a> · <a href="/cost-of-living">cost of living</a></p>
<p class="note">${e(SOURCE)}</p>`;
  return html(page({
    title: `Sales Tax Calculator 2026: State and Local Sales Tax Rates | ${SITE_NAME}`,
    description: 'Calculate sales tax and the total price in any state, with 2026 state and average local sales tax rates for all 50 states and DC.',
    canonical: `${url.origin}/sales-tax-calculator`, path: '/sales-tax-calculator', body,
  }), { maxAge: 86400 });
}

// GET /car-sales-tax-calculator — out-the-door price and loan payment.
export async function car({ env, request }) {
  const url = new URL(request.url);
  let apr = 7.5;
  try { const R = await rpc(env, 'tt_rates'); if (R.RIFLPBCIANM60NM) apr = +(+R.RIFLPBCIANM60NM.value).toFixed(2); } catch (err) { /* keep default */ }
  const body = `<h1>Car sales tax calculator: out-the-door price and payment</h1>
<p class="lede">Add sales tax and fees to a car’s price, subtract your trade-in and down payment, and see the monthly payment. The loan rate starts at the current average for a 60-month new-car loan at commercial banks, ${apr.toFixed(2)}%, from the Federal Reserve.</p>
<section class="chart-box" id="calculator">
<div class="controls">
<label>State<select id="ct-s">${options('TX')}</select></label>
<label>Vehicle price ($)<input id="ct-p" type="number" min="0" step="500" value="35000"></label>
<label>Sales tax rate (%)<input id="ct-r" type="number" min="0" max="20" step="0.001"></label>
<label>Trade-in value ($)<input id="ct-t" type="number" min="0" step="500" value="0"></label>
<label>Tax is charged on price minus trade-in<select id="ct-tc"><option value="1">Yes (most states)</option><option value="0">No, on the full price</option></select></label>
<label>Rebates and incentives ($)<input id="ct-rb" type="number" min="0" step="250" value="0"></label>
<label>Title, registration and dealer fees ($)<input id="ct-f" type="number" min="0" step="50" value="800"></label>
<label>Down payment ($)<input id="ct-d" type="number" min="0" step="500" value="5000"></label>
<label>Loan rate (APR %)<input id="ct-a" type="number" min="0" max="40" step="0.01" value="${apr.toFixed(2)}"></label>
<label>Loan term<select id="ct-n"><option value="36">36 months</option><option value="48">48 months</option><option value="60" selected>60 months</option><option value="72">72 months</option><option value="84">84 months</option></select></label>
</div>
<div class="calc-result" id="ct-result">—</div>
<p class="note" id="ct-detail"></p>
<div class="table-wrap"><table class="narrow-table wide"><tbody id="ct-rows"></tbody></table></div>
</section>
<script>
(function () {
  var R = ${RATES};
  var $ = function (id) { return document.getElementById(id); };
  var n = function (id) { return Math.max(0, +$(id).value || 0); };
  var usd = function (v) { return '$' + Math.round(v).toLocaleString('en-US'); };
  function setRate() { $('ct-r').value = R[$('ct-s').value]; run(); }
  function run() {
    var price = n('ct-p'), trade = n('ct-t'), base = $('ct-tc').value === '1' ? Math.max(0, price - trade) : price;
    var tax = base * n('ct-r') / 100, otd = price + tax + n('ct-f') - n('ct-rb');
    var loan = Math.max(0, otd - trade - n('ct-d')), r = n('ct-a') / 1200, m = +$('ct-n').value;
    var pay = loan ? (r ? loan * r / (1 - Math.pow(1 + r, -m)) : loan / m) : 0;
    $('ct-result').textContent = usd(otd) + ' out the door, ' + usd(pay) + '/month';
    $('ct-detail').textContent = 'Sales tax ' + usd(tax) + '. Financing ' + usd(loan) + ' for ' + m + ' months costs ' + usd(pay * m - loan) + ' in interest.';
    var rows = [['Vehicle price', price], ['Sales tax', tax], ['Fees', n('ct-f')], ['Rebates', -n('ct-rb')], ['Out-the-door price', otd], ['Trade-in', -trade], ['Down payment', -n('ct-d')], ['Amount financed', loan], ['Total of payments', pay * m]];
    $('ct-rows').innerHTML = rows.map(function (x, i) { return '<tr' + (i === 4 || i === 7 ? ' class="changed"' : '') + '><td>' + x[0] + '</td><td class="num">' + (x[1] < 0 ? '−' : '') + usd(Math.abs(x[1])) + '</td></tr>'; }).join('');
  }
  $('ct-s').addEventListener('input', setRate);
  document.querySelectorAll('#calculator input, #ct-tc, #ct-n').forEach(function (el) { el.addEventListener('input', run); });
  setRate();
})();
</script>
<h2 id="faq">Questions</h2>
<div class="faq">
<h3>Do you pay sales tax on a car before or after a trade-in?</h3><p>Most states tax only the difference between the price and your trade-in, which can save hundreds of dollars. A handful tax the full price or limit the credit, so check your state’s motor vehicle or revenue department.</p>
<h3>Is car sales tax the same as regular sales tax?</h3><p>Not always. Many states use the general sales tax rate, but some charge a separate motor vehicle tax or title fee at a different rate, and local add-ons may or may not apply. The calculator starts with the average combined rate; change it to the rate on your buyer’s order.</p>
<h3>What fees are in an out-the-door price?</h3><p>Sales tax, title and registration, license plates, and the dealer’s documentation fee. Some states cap documentation fees; others do not.</p>
</div>
<p>Related: <a href="/auto-loan-rates">auto loan rates</a> · <a href="/calculators/auto-loan">auto loan calculator</a> · <a href="/sales-tax-calculator">sales tax by state</a></p>
<p class="note">${e(SOURCE)} Default loan rate: Federal Reserve G.19, average rate on 60-month new car loans at commercial banks.</p>`;
  return html(page({
    title: `Car Sales Tax Calculator by State: Out-the-Door Price and Payment | ${SITE_NAME}`,
    description: 'Estimate car sales tax, fees and the out-the-door price in any state, with trade-in credit and a monthly payment at today’s average auto loan rate.',
    canonical: `${url.origin}/car-sales-tax-calculator`, path: '/sales-tax-calculator', body,
  }), { maxAge: 3600 });
}
