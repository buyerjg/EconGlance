import { rpc, escapeHtml as e } from './_lib.js';
import { page, html, SITE_NAME } from './_layout.js';
import { lineChart } from './_svg.js';

const usd = (v) => '$' + (v >= 100 ? Math.round(v).toLocaleString('en-US') : v.toFixed(2));
const month = (iso) => new Date(iso + 'T00:00:00Z').toLocaleDateString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' });
export const FIRST = 1913;
const SOURCE = 'Source: US Bureau of Labor Statistics, Consumer Price Index for All Urban Consumers (CPI-U), US city average, not seasonally adjusted, via FRED. Earlier years use annual averages; “today” uses the latest monthly index. The 2025 average excludes October 2025, when no data were collected during the government shutdown.';

async function load(env) { return rpc(env, 'tt_cpi_annual'); }

// GET /inflation-calculator/:year — what money from that year is worth now.
export async function year({ env, params, request }) {
  const url = new URL(request.url);
  const y = +params.year;
  let d;
  try { d = await load(env); } catch (err) { return html(page({ title: SITE_NAME, description: '', body: '<p class="note">This page is temporarily unavailable.</p>' }), { status: 503, maxAge: 0 }); }
  const A = d.annual || {}, [ld, lv] = d.latest || [];
  if (!A[y] || String(y) !== params.year) return html(page({ title: `Not found | ${SITE_NAME}`, description: '', noindex: true, body: `<h1>No CPI data for that year</h1><p>Choose a year from ${FIRST} to ${Math.max(...Object.keys(A).map(Number))}. <a href="/inflation-calculator">Inflation calculator by year</a></p>` }), { status: 404, maxAge: 3600 });
  const now = +lv, m = now / A[y], yrs = new Date(ld).getUTCFullYear() - y;
  const avgInfl = yrs > 0 ? (Math.pow(m, 1 / yrs) - 1) * 100 : 0;
  const amounts = [1, 5, 10, 20, 50, 100, 500, 1000, 5000, 10000, 50000, 100000];
  const rows = amounts.map((a) => `<tr><td>${usd(a)} in ${y}</td><td class="num"><strong>${usd(a * m)}</strong></td><td class="num">${usd(a / m)}</td></tr>`).join('');
  const years = Object.keys(A).map(Number).sort((a, b) => a - b);
  const chart = lineChart([{ name: `Value of $100 from ${y}`, points: years.filter((x) => x >= y).map((x) => [`${x}-07-01`, 100 / (A[x] / A[y])]) }], { unit: '$', decimals: 0, label: `Purchasing power of $100 from ${y}` });
  const nearby = years.filter((x) => Math.abs(x - y) <= 5 && x !== y).map((x) => `<a href="/inflation-calculator/${x}">${x}</a>`).join(' · ');
  const decades = years.filter((x) => x % 10 === 0).map((x) => `<a href="/inflation-calculator/${x}">${x}</a>`).join(' · ');
  const lede = `$100 in ${y} has the same buying power as about ${usd(100 * m)} in ${month(ld)}. Prices have risen ${((m - 1) * 100).toLocaleString('en-US', { maximumFractionDigits: 0 })}% since ${y}, an average inflation rate of ${avgInfl.toFixed(2)}% a year, according to the Consumer Price Index. Put the other way, $100 today would have bought what ${usd(100 / m)} bought in ${y}.`;
  const faq = [
    [`How much is $1 in ${y} worth today?`, `About ${usd(m)} in ${month(ld)} dollars, based on the CPI-U.`],
    [`What was the inflation rate since ${y}?`, `Cumulative inflation was about ${((m - 1) * 100).toFixed(0)}%, or ${avgInfl.toFixed(2)}% a year on average.`],
    [`How much would a $50,000 salary in ${y} be today?`, `About ${usd(50000 * m)} to keep the same buying power.`],
  ];
  const ld2 = { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) };
  const body = `<p class="crumbs"><a href="/inflation-calculator">Inflation calculator by year</a></p>
<h1>$100 in ${y} is worth ${usd(100 * m)} today</h1>
<p class="lede">${e(lede)}</p>
<section class="chart-box" id="calculator">
<div class="controls"><label>Amount in ${y} ($)<input id="dv-a" type="number" min="0" step="1" value="100"></label></div>
<div class="calc-result" id="dv-result">—</div>
</section>
<script>
(function () { var m = ${m}; var el = document.getElementById('dv-a'); function run() { var a = +el.value || 0, v = a * m; document.getElementById('dv-result').textContent = '$' + (v >= 100 ? Math.round(v).toLocaleString('en-US') : v.toFixed(2)) + ' in ${month(ld)} dollars'; } el.addEventListener('input', run); run(); })();
</script>
<h2 id="table">${y} dollars in today’s money</h2>
<div class="table-wrap"><table class="narrow-table wide"><thead><tr><th>Amount</th><th class="num">Worth today</th><th class="num">Today’s amount in ${y} dollars</th></tr></thead><tbody>${rows}</tbody></table></div>
<h2 id="chart">How the value of $100 from ${y} has shrunk</h2>
${chart}
<h2 id="faq">Questions</h2>
<div class="faq">${faq.map(([q, a]) => `<h3>${e(q)}</h3><p>${e(a)}</p>`).join('')}</div>
<p>Nearby years: ${nearby}</p>
<p>Decades: ${decades}</p>
<p class="note">${e(SOURCE)}</p>`;
  return html(page({
    title: `$100 in ${y} Is Worth ${usd(100 * m)} Today: ${y} Inflation Calculator | ${SITE_NAME}`,
    description: `$100 from ${y} equals about ${usd(100 * m)} today. Value of ${y} dollars in today’s money, cumulative inflation since ${y} and a calculator, from BLS CPI data.`,
    canonical: `${url.origin}/inflation-calculator/${y}`, path: '/inflation-rate', body, jsonld: ld2,
    crumbs: [['Home', '/'], ['Inflation calculator', '/inflation-calculator'], [String(y), `/inflation-calculator/${y}`]],
  }), { maxAge: 86400 });
}

// GET /inflation-calculator — index of years.
export async function onRequestGet({ env, request }) {
  const url = new URL(request.url);
  let d;
  try { d = await load(env); } catch (err) { return html(page({ title: SITE_NAME, description: '', body: '<p class="note">This page is temporarily unavailable.</p>' }), { status: 503, maxAge: 0 }); }
  const A = d.annual || {}, [ld, lv] = d.latest || [];
  const years = Object.keys(A).map(Number).sort((a, b) => b - a);
  const rows = years.map((y) => `<tr><td><a href="/inflation-calculator/${y}">${y}</a></td><td class="num">${usd(100 * lv / A[y])}</td><td class="num">${A[y - 1] ? ((A[y] / A[y - 1] - 1) * 100).toFixed(1) + '%' : '—'}</td></tr>`).join('');
  const options = years.map((y) => `<option value="${y}"${y === 2000 ? ' selected' : ''}>${y}</option>`).join('');
  const body = `<h1>Inflation calculator: what a dollar from any year is worth today</h1>
<p class="lede">Convert dollars from any year since ${FIRST} into ${month(ld)} dollars using the Consumer Price Index, or pick a year below for a full breakdown.</p>
<section class="chart-box" id="calculator">
<div class="controls"><label>Year<select id="ic-y">${options}</select></label><label>Amount ($)<input id="ic-a" type="number" min="0" value="100"></label></div>
<div class="calc-result" id="ic-result">—</div>
</section>
<script>
(function () { var A = ${JSON.stringify(A)}, now = ${lv}; var $ = function (id) { return document.getElementById(id); }; function run() { var v = (+$('ic-a').value || 0) * now / A[$('ic-y').value]; $('ic-result').textContent = '$' + (v >= 100 ? Math.round(v).toLocaleString('en-US') : v.toFixed(2)) + ' today'; } ['ic-y', 'ic-a'].forEach(function (id) { $(id).addEventListener('input', run); }); run(); })();
</script>
<h2 id="years">Value of $100 by year</h2>
<div class="table-wrap"><table class="narrow-table wide"><thead><tr><th>Year</th><th class="num">$100 then is worth today</th><th class="num">Inflation that year</th></tr></thead><tbody>${rows}</tbody></table></div>
<p>Related: <a href="/inflation-rate">current inflation rate</a> · <a href="/grocery-prices">grocery prices</a> · <a href="/i-bond-rate">I bond rate</a></p>
<p class="note">${e(SOURCE)}</p>`;
  return html(page({
    title: `Inflation Calculator by Year (${FIRST}–${years[0]}): Value of a Dollar Today | ${SITE_NAME}`,
    description: `What money from any year since ${FIRST} is worth today, based on the Consumer Price Index, with yearly inflation rates.`,
    canonical: `${url.origin}/inflation-calculator`, path: '/inflation-rate', body,
  }), { maxAge: 86400 });
}
