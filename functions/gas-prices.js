import { rpc, escapeHtml as e } from './_lib.js';
import { page, html, SITE_NAME } from './_layout.js';
import { lineChart } from './_svg.js';

const gal = (v) => (v == null ? '—' : `$${(+v).toFixed(2)}`);
const chg = (a, b) => (a == null || b == null ? '—' : `${a >= b ? '+' : '−'}${Math.abs(a - b).toFixed(2)}`);
const day = (iso) => new Date(iso + 'T00:00:00Z').toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
const REGIONS = [['GASREGCOVW', 'East Coast'], ['GASREGMWW', 'Midwest'], ['GASREGGCW', 'Gulf Coast'], ['GASREGRMW', 'Rocky Mountain'], ['GASREGWCW', 'West Coast']];
const GRADES = [['GASREGW', 'Regular'], ['GASMIDW', 'Midgrade'], ['GASPRMW', 'Premium'], ['GASDESW', 'Diesel']];
const STATES_BY_REGION = 'East Coast: New England, the Mid-Atlantic states, and the Southeast down to Florida. Midwest: from Ohio and Michigan west to the Dakotas, Kansas and Oklahoma, plus Kentucky and Tennessee. Gulf Coast: Texas, Louisiana, Mississippi, Alabama, Arkansas and New Mexico. Rocky Mountain: Colorado, Utah, Wyoming, Montana and Idaho. West Coast: California, Oregon, Washington, Nevada, Arizona, Alaska and Hawaii.';

// GET /gas-prices
export async function onRequestGet({ env, request }) {
  const url = new URL(request.url);
  let R, obs;
  try {
    [R, obs] = await Promise.all([rpc(env, 'tt_rates'), rpc(env, 'tt_obs', { p_ids: ['GASREGW', 'GASDESW', 'GASREGWCW', 'GASREGGCW'], p_start: '2019-01-01', p_monthly: false })]);
  } catch (err) {
    return html(page({ title: `Gas prices | ${SITE_NAME}`, description: '', path: '/gas-prices', body: '<h1>Gas prices today</h1><p class="note">This page is temporarily unavailable.</p>' }), { status: 503, maxAge: 0 });
  }
  const g = R.GASREGW || {};
  const date = g.date;
  const regs = REGIONS.map(([id, n]) => ({ id, n, ...(R[id] || {}) })).filter((r) => r.value != null).sort((a, b) => b.value - a.value);
  const dir = g.value > g.week_ago ? 'up' : g.value < g.week_ago ? 'down' : 'unchanged';
  const lede = `The national average price of regular gasoline was ${gal(g.value)} a gallon in the week of ${date ? day(date) : '—'}, ${dir === 'unchanged' ? 'unchanged' : `${dir} ${Math.abs(g.value - g.week_ago).toFixed(2)}`} from a week earlier and ${chg(g.value, g.year_ago)} from a year ago, according to the US Energy Information Administration. Gas is most expensive on the ${regs[0] ? regs[0].n : ''} (${gal(regs[0] && regs[0].value)}) and cheapest on the ${regs.length ? regs[regs.length - 1].n : ''} (${gal(regs.length && regs[regs.length - 1].value)}). Diesel averages ${gal(R.GASDESW && R.GASDESW.value)}.`;
  const gradeRows = GRADES.map(([id, n]) => { const x = R[id] || {}; return `<tr><td>${n}</td><td class="num"><strong>${gal(x.value)}</strong></td><td class="num">${chg(x.value, x.week_ago)}</td><td class="num">${chg(x.value, x.month_ago)}</td><td class="num">${chg(x.value, x.year_ago)}</td><td class="num">${gal(x.lo52)} – ${gal(x.hi52)}</td></tr>`; }).join('');
  const regRows = regs.map((x) => `<tr><td>${x.n}</td><td class="num"><strong>${gal(x.value)}</strong></td><td class="num">${chg(x.value, x.week_ago)}</td><td class="num">${chg(x.value, x.year_ago)}</td></tr>`).join('');
  const chart = lineChart([{ name: 'Regular, US', points: obs.GASREGW || [] }, { name: 'Diesel, US', points: obs.GASDESW || [] }, { name: 'Regular, West Coast', points: obs.GASREGWCW || [] }], { unit: '$', decimals: 2, label: 'Weekly US gasoline and diesel prices since 2019' });
  const faq = [
    ['What is the average price of gas right now?', `${gal(g.value)} a gallon for regular in the week of ${date ? day(date) : '—'}, the EIA’s latest weekly national average. Midgrade is ${gal(R.GASMIDW && R.GASMIDW.value)}, premium ${gal(R.GASPRMW && R.GASPRMW.value)} and diesel ${gal(R.GASDESW && R.GASDESW.value)}.`],
    ['Are gas prices going up or down?', `${dir === 'up' ? 'Up' : dir === 'down' ? 'Down' : 'Flat'} this week: regular ${dir === 'unchanged' ? 'held steady' : `moved ${chg(g.value, g.week_ago)}`} from the prior week and ${chg(g.value, g.month_ago)} over the past month. Over the past year it ranged from ${gal(g.lo52)} to ${gal(g.hi52)}.`],
    ['Why is gas more expensive on the West Coast?', 'California and its neighbors use special cleaner-burning blends, have fewer refineries connected to the rest of the country, and charge higher state fuel taxes and environmental fees.'],
  ];
  const ld = { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) };
  const body = `<h1>Gas prices today: ${gal(g.value)} national average</h1>
<p class="lede">${e(lede)}</p>
<section class="chart-box" id="calculator">
<div class="controls">
<label>Miles you drive a month<input id="gp-mi" type="number" min="0" step="50" value="1000"></label>
<label>Your car’s miles per gallon<input id="gp-mpg" type="number" min="1" step="1" value="28"></label>
<label>Price per gallon ($)<input id="gp-p" type="number" min="0" step="0.01" value="${(+g.value || 3.5).toFixed(2)}"></label>
<label>Tank size (gallons)<input id="gp-t" type="number" min="1" step="1" value="14"></label>
</div>
<div class="calc-result" id="gp-result">—</div>
<p class="note" id="gp-detail"></p>
</section>
<script>
(function () {
  var $ = function (id) { return document.getElementById(id); };
  var n = function (id) { return Math.max(0, +$(id).value || 0); };
  var usd = function (v) { return '$' + v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); };
  function run() {
    var m = n('gp-mi') / Math.max(1, n('gp-mpg')) * n('gp-p');
    $('gp-result').textContent = usd(m) + ' a month on gas';
    $('gp-detail').textContent = usd(m * 12) + ' a year. A full tank costs ' + usd(n('gp-t') * n('gp-p')) + '. Every 10 cents a gallon changes your yearly cost by ' + usd(n('gp-mi') * 12 / Math.max(1, n('gp-mpg')) * 0.1) + '.';
  }
  document.querySelectorAll('#calculator input').forEach(function (el) { el.addEventListener('input', run); });
  run();
})();
</script>
<h2 id="grades">National average by fuel type</h2>
<div class="table-wrap"><table><thead><tr><th>Fuel</th><th class="num">Price per gallon</th><th class="num">1 week</th><th class="num">1 month</th><th class="num">1 year</th><th class="num">52-week range</th></tr></thead><tbody>${gradeRows}</tbody></table></div>
<h2 id="regions">Regular gas prices by region</h2>
<div class="table-wrap"><table class="narrow-table wide"><thead><tr><th>Region</th><th class="num">Price</th><th class="num">1 week</th><th class="num">1 year</th></tr></thead><tbody>${regRows}</tbody></table></div>
<p class="note">${e(STATES_BY_REGION)}</p>
<h2 id="history">Gas and diesel prices since 2019 ($ per gallon)</h2>
${chart}
<h2 id="faq">Questions</h2>
<div class="faq">${faq.map(([q, a]) => `<h3>${e(q)}</h3><p>${e(a)}</p>`).join('')}</div>
<p>Related: <a href="/electricity-rates">electricity rates by state</a> · <a href="/inflation-rate">inflation rate</a> · <a href="/car-sales-tax-calculator">car buying calculator</a></p>
<p class="note">Source: US Energy Information Administration, weekly retail gasoline and diesel prices (all formulations, including taxes), collected every Monday and published that day, via FRED. Regions are EIA Petroleum Administration for Defense Districts. Prices at individual stations vary.</p>`;
  return html(page({
    title: `Gas Prices Today: ${gal(g.value)} National Average (${date ? day(date) : ''}) | ${SITE_NAME}`,
    description: `The US average price of regular gas is ${gal(g.value)} a gallon (EIA, week of ${date ? day(date) : ''}). Diesel, premium and regional prices, history since 2019 and a fuel cost calculator.`,
    canonical: `${url.origin}/gas-prices`, path: '/gas-prices', body, jsonld: ld,
  }), { maxAge: 3600 });
}
