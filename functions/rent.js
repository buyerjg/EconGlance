import { escapeHtml as e } from './_lib.js';
import { page, html, SITE_NAME } from './_layout.js';
import { STATES, stateSlug } from './home-prices.js';
import { PT_STATES, PT_COUNTIES, PT_YEARS } from './_data_property.js';
import { countySlug } from './property-tax.js';

const usd = (v) => '$' + Math.round(v).toLocaleString('en-US');
const fromSlug = Object.fromEntries(Object.keys(STATES).map((k) => [stateSlug(k), k]));
const burden = (rent, inc) => (rent && inc ? (rent * 12 / inc) * 100 : null);
const ord = (n) => n + (['th', 'st', 'nd', 'rd'][n % 10 > 3 || [11, 12, 13].includes(n % 100) ? 0 : n % 10]);
const SOURCE = `Source: US Census Bureau, American Community Survey ${PT_YEARS} 5-year estimates: median gross rent (table B25064, contract rent plus utilities and fuels paid by renters) and median household income of all households (B19013). Rent-to-income compares the median rent with the median income of all households, a rough measure of affordability; the usual guideline is to spend no more than 30% of income on housing. Five-year estimates trail current asking rents, which have risen faster in many areas.`;

function afford() {
  return `<section class="chart-box" id="calculator">
<div class="controls">
<label>Your monthly rent ($)<input id="rn-r" type="number" min="0" step="50" value="1500"></label>
<label>Your annual household income ($)<input id="rn-i" type="number" min="0" step="1000" value="65000"></label>
</div>
<div class="calc-result" id="rn-result">—</div>
<p class="note" id="rn-detail"></p>
</section>
<script>
(function () {
  var $ = function (id) { return document.getElementById(id); };
  var usd = function (v) { return '$' + Math.round(v).toLocaleString('en-US'); };
  function run() {
    var r = +$('rn-r').value || 0, i = +$('rn-i').value || 0, sh = i ? r * 1200 / i : 0;
    $('rn-result').textContent = sh.toFixed(0) + '% of your income goes to rent';
    $('rn-detail').textContent = (sh > 50 ? 'Severely cost-burdened by the federal definition (over 50%). ' : sh > 30 ? 'Cost-burdened by the federal definition (over 30%). ' : 'Within the common 30% guideline. ') + 'At 30% of income you could afford about ' + usd(i * 0.3 / 12) + ' a month; to afford ' + usd(r) + ' you would need about ' + usd(r * 40) + ' a year.';
  }
  document.querySelectorAll('#calculator input').forEach(function (el) { el.addEventListener('input', run); });
  run();
})();
</script>`;
}

// GET /rent-prices
export async function onRequestGet({ request }) {
  const url = new URL(request.url);
  const rows = Object.entries(PT_STATES).filter(([s, d]) => STATES[s] && d[3]).map(([s, d]) => ({ s, rent: d[3], inc: d[2], b: burden(d[3], d[2]) })).sort((a, b) => b.rent - a.rent);
  const top = rows.slice(0, 3), low = rows.slice(-3).reverse();
  const hard = [...rows].sort((a, b) => b.b - a.b)[0];
  const lede = `Typical rent including utilities is highest in ${top.map((r) => `${STATES[r.s]} (${usd(r.rent)} a month)`).join(', ')}, and lowest in ${low.map((r) => `${STATES[r.s]} (${usd(r.rent)})`).join(', ')}. Measured against local incomes, rent is least affordable in ${STATES[hard.s]}, where the median rent equals ${hard.b.toFixed(1)}% of the median household income.`;
  const body = `<h1>Average rent by state and county</h1>
<p class="lede">${e(lede)}</p>
${afford()}
<h2 id="states">Median rent by state</h2>
<div class="table-wrap"><table><thead><tr><th class="num">Rank</th><th>State</th><th class="num">Median rent</th><th class="num">Median household income</th><th class="num">Rent-to-income</th></tr></thead><tbody>${rows.map((r, i) => `<tr><td class="num">${i + 1}</td><td><a href="/rent-prices/${stateSlug(r.s)}">${e(STATES[r.s])}</a></td><td class="num">${usd(r.rent)}</td><td class="num">${usd(r.inc)}</td><td class="num">${r.b.toFixed(1)}%</td></tr>`).join('')}</tbody></table></div>
<h2 id="faq">Questions</h2>
<div class="faq"><h3>Which state has the highest rent?</h3><p>${e(`${STATES[top[0].s]}, where the median gross rent is ${usd(top[0].rent)} a month.`)}</p><h3>How much rent can I afford?</h3><p>The common rule is 30% of gross income, so a household earning $60,000 a year can afford about $1,500 a month. Put the other way, multiply the monthly rent by 40 to get the income needed.</p></div>
<p>Related: <a href="/cost-of-living">cost of living by city</a> · <a href="/home-prices">home prices by state</a> · <a href="/property-tax">property taxes</a></p>
<p class="note">${e(SOURCE)}</p>`;
  return html(page({
    title: `Average Rent by State and County: Median Rent and Affordability | ${SITE_NAME}`,
    description: 'Median rent in every state and county from the Census Bureau, compared with local incomes, plus a rent affordability calculator.',
    canonical: `${url.origin}/rent-prices`, path: '/rent-prices', body,
  }), { maxAge: 86400 });
}

// GET /rent-prices/:state
export async function state({ params, request }) {
  const url = new URL(request.url);
  const st = fromSlug[String(params.state || '').toLowerCase()];
  if (!st || !PT_STATES[st]) return html(page({ title: `Not found | ${SITE_NAME}`, description: '', noindex: true, body: '<h1>State not found</h1><p><a href="/rent-prices">Rent by state</a></p>' }), { status: 404, maxAge: 3600 });
  if (params.state !== stateSlug(st)) return Response.redirect(`${url.origin}/rent-prices/${stateSlug(st)}`, 301);
  const name = STATES[st], [, , sinc, srent] = PT_STATES[st];
  const rank = Object.entries(PT_STATES).filter(([s, d]) => STATES[s] && d[3]).sort((a, b) => b[1][3] - a[1][3]).findIndex(([s]) => s === st) + 1;
  const cs = (PT_COUNTIES[st] || []).filter((c) => c[5]).map((c) => ({ n: c[1], rent: c[5], inc: c[4], pop: c[6], b: burden(c[5], c[4]) })).sort((a, b) => b.rent - a.rent);
  const many = cs.length > 1;
  const lede = `The median rent in ${name}, including utilities, is ${usd(srent)} a month, the ${ord(rank)} highest of 50 states and DC, or ${burden(srent, sinc).toFixed(1)}% of the state’s median household income of ${usd(sinc)}.` + (many ? ` Rents are highest in ${cs[0].n} (${usd(cs[0].rent)}) and lowest in ${cs[cs.length - 1].n} (${usd(cs[cs.length - 1].rent)}).` : '');
  const body = `<p class="crumbs"><a href="/rent-prices">Rent by state</a></p>
<h1>Average rent in ${e(name)}: ${usd(srent)} a month</h1>
<p class="lede">${e(lede)}</p>
${afford()}
${many ? `<h2 id="counties">Median rent by county in ${e(name)}</h2>
<div class="table-wrap"><table><thead><tr><th>County</th><th class="num">Median rent</th><th class="num">Median household income</th><th class="num">Rent-to-income</th><th class="num">Income needed (30% rule)</th></tr></thead><tbody>${cs.map((c) => `<tr><td><a href="/property-tax/${stateSlug(st)}/${countySlug(c.n)}">${e(c.n)}</a></td><td class="num">${usd(c.rent)}</td><td class="num">${c.inc ? usd(c.inc) : '—'}</td><td class="num">${c.b ? c.b.toFixed(1) + '%' : '—'}</td><td class="num">${usd(c.rent * 40)}</td></tr>`).join('')}</tbody></table></div>` : ''}
<p>Related: <a href="/property-tax/${stateSlug(st)}">${e(name)} property taxes</a> · <a href="/home-prices/${stateSlug(st)}">${e(name)} home prices</a> · <a href="/paycheck-calculator/${stateSlug(st)}">${e(name)} paycheck calculator</a></p>
<p class="note">${e(SOURCE)}</p>`;
  return html(page({
    title: `Average Rent in ${name} by County (${usd(srent)}/Month) | ${SITE_NAME}`,
    description: `Median rent in ${name} is ${usd(srent)} a month. Rent and income for every county, and how much you need to earn to afford it.`,
    canonical: `${url.origin}/rent-prices/${stateSlug(st)}`, path: '/rent-prices', body,
    crumbs: [['Home', '/'], ['Rent prices', '/rent-prices'], [name, `/rent-prices/${stateSlug(st)}`]],
  }), { maxAge: 86400 });
}
