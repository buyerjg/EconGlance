import { escapeHtml as e } from './_lib.js';
import { page, html, SITE_NAME } from './_layout.js';
import { lineChart } from './_svg.js';
import { STATES, stateSlug } from './home-prices.js';
import { RPP_YEAR, RPP_STATES, RPP_METROS } from './_data_rpp.js';
import { takeHome } from '../public/paycheck.js';

const usd = (v) => '$' + Math.round(v).toLocaleString('en-US');
const pctVs = (v) => `${v >= 100 ? '+' : '−'}${Math.abs(v - 100).toFixed(1)}%`;
const ord = (n) => n + (['th', 'st', 'nd', 'rd'][n % 10 > 3 || [11, 12, 13].includes(n % 100) ? 0 : n % 10]);
export const metroSlug = (name) => name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const bySlug = Object.fromEntries(Object.entries(RPP_METROS).map(([f, m]) => [metroSlug(m.n), f]));
export const METRO_SLUGS = Object.keys(bySlug);
// Principal state = first state code after the comma ("Washington-Arlington-Alexandria, DC-VA-MD-WV" -> DC).
const metroState = (name) => { const m = name.match(/,\s*([A-Z]{2})/); return m && STATES[m[1]] ? m[1] : null; };
const shortName = (name) => `${name.split(',')[0].split('-')[0]}, ${metroState(name) || ''}`.replace(/, $/, '');
// Largest metro areas, used for comparison tables.
const BIG = ['35620', '31080', '16980', '19100', '26420', '47900', '37980', '33100', '12060', '14460', '38060', '41860', '40140', '19820', '42660', '33460', '41740', '45300', '19740', '12580', '41180', '36740', '16740', '41700', '38900', '40900', '38300', '12420', '29820', '17140', '28140', '18140', '26900', '41940', '34980', '39580'].filter((f) => RPP_METROS[f]);
const PARTS = ['All items', 'Goods', 'Housing (rent)', 'Utilities', 'Other services'];
const SOURCE = `Source: US Bureau of Economic Analysis, Regional Price Parities (RPPs) for ${RPP_YEAR}, the latest available. RPPs measure the price level of a place relative to the US average (100), covering goods, rents, utilities and other services. Equivalent salaries scale pay by the ratio of price levels; the after-tax version also accounts for federal, state, Social Security and Medicare taxes for a single filer in 2026, using each metro’s principal state. City and county income taxes, such as New York City’s, are not included.`;

// Gross salary in `st2` that leaves the same buying power as `salary` in `st1` after taxes.
function afterTaxEquivalent(salary, st1, r1, st2, r2) {
  const target = takeHome({ state: st1, salary, status: 'single' }).net * (r2 / r1);
  let lo = 0, hi = salary * 4 + 50000;
  for (let i = 0; i < 50; i++) { const mid = (lo + hi) / 2; if (takeHome({ state: st2, salary: mid, status: 'single' }).net < target) lo = mid; else hi = mid; }
  return hi;
}

function calculator(fromF, toF) {
  const places = [
    ...Object.entries(RPP_METROS).sort((a, b) => a[1].n.localeCompare(b[1].n)).map(([f, m]) => [`m${f}`, m.n, m.v[0], metroState(m.n)]),
    ...Object.entries(RPP_STATES).filter(([s]) => STATES[s]).map(([s, m]) => [`s${s}`, `${STATES[s]} (statewide)`, m.v[0], s]),
  ];
  const opts = (sel) => places.map(([k, n]) => `<option value="${k}"${k === sel ? ' selected' : ''}>${e(n)}</option>`).join('');
  return `<section class="chart-box" id="calculator">
<div class="controls">
<label>Current salary ($)<input id="col-sal" type="number" min="0" step="1000" value="75000"></label>
<label>Moving from<select id="col-from">${opts(`m${fromF}`)}</select></label>
<label>Moving to<select id="col-to">${opts(`m${toF}`)}</select></label>
</div>
<div class="calc-result" id="col-result">—</div>
<p class="note" id="col-detail"></p>
</section>
<script type="module">
import { takeHome } from '/paycheck.js';
const P = Object.fromEntries(${JSON.stringify(places.map(([k, , r, s]) => [k, [r, s]]))});
const $ = (id) => document.getElementById(id);
const usd = (v) => '$' + Math.round(v).toLocaleString('en-US');
const net = (s, x) => takeHome({ state: s, salary: x, status: 'single' }).net;
function run() {
  const sal = +$('col-sal').value || 0, a = P[$('col-from').value], b = P[$('col-to').value];
  const pre = sal * b[0] / a[0];
  const target = net(a[1], sal) * b[0] / a[0];
  let lo = 0, hi = sal * 4 + 50000;
  for (let i = 0; i < 50; i++) { const m = (lo + hi) / 2; if (net(b[1], m) < target) lo = m; else hi = m; }
  const toName = $('col-to').options[$('col-to').selectedIndex].text.split(',')[0];
  $('col-result').textContent = usd(hi) + ' in ' + toName;
  $('col-detail').textContent = 'You would need about ' + usd(hi) + ' to keep the same after-tax buying power (' + usd(pre) + ' before taxes are considered). Prices there are ' + Math.abs((b[0] / a[0] - 1) * 100).toFixed(1) + '% ' + (b[0] >= a[0] ? 'higher' : 'lower') + '.';
}
document.querySelectorAll('#calculator input, #calculator select').forEach((el) => el.addEventListener('input', run));
run();
</script>`;
}

// GET /cost-of-living
export async function onRequestGet({ request }) {
  const url = new URL(request.url);
  const metros = Object.entries(RPP_METROS).map(([f, m]) => ({ f, ...m })).sort((a, b) => b.v[0] - a.v[0]);
  const states = Object.entries(RPP_STATES).filter(([s]) => STATES[s]).map(([s, m]) => ({ s, ...m })).sort((a, b) => b.v[0] - a.v[0]);
  const hi = metros.slice(0, 3), lo = metros.slice(-3).reverse();
  const lede = `The most expensive US metro areas in ${RPP_YEAR} were ${hi.map((m) => `${shortName(m.n)} (${pctVs(m.v[0])} vs. the national average)`).join(', ')}. The least expensive were ${lo.map((m) => `${shortName(m.n)} (${pctVs(m.v[0])})`).join(', ')}. Use the calculator to see what salary keeps the same lifestyle after a move.`;
  const mrows = metros.map((m, i) => `<tr><td class="num">${i + 1}</td><td><a href="/cost-of-living/${metroSlug(m.n)}">${e(m.n)}</a></td><td class="num">${m.v[0].toFixed(1)}</td><td class="num">${m.v[2] ? m.v[2].toFixed(1) : '—'}</td><td class="num">${usd(75000 * m.v[0] / 100)}</td></tr>`).join('');
  const srows = states.map((m, i) => `<tr><td class="num">${i + 1}</td><td>${e(STATES[m.s])}</td><td class="num">${m.v[0].toFixed(1)}</td><td class="num">${m.v[2] ? m.v[2].toFixed(1) : '—'}</td></tr>`).join('');
  const faq = [
    ['What is the most expensive city in the US?', `${hi[0].n}, where prices were ${(hi[0].v[0] - 100).toFixed(1)}% above the national average in ${RPP_YEAR}, according to the Bureau of Economic Analysis.`],
    ['What is the cheapest place to live in the US?', `${lo[0].n}, with prices ${(100 - lo[0].v[0]).toFixed(1)}% below the national average. Among states, ${STATES[states[states.length - 1].s]} is least expensive.`],
    ['How do I compare salaries between cities?', 'Multiply your salary by the destination’s price level divided by your current one. The calculator above also adjusts for state income taxes, which can move the answer by thousands of dollars.'],
  ];
  const ld = { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) };
  const body = `<h1>Cost of living by city: compare salaries and prices across the US</h1>
<p class="lede">${e(lede)}</p>
${calculator('35620', '19100')}
<h2 id="metros">Cost of living in ${metros.length} metro areas (US = 100)</h2>
<p class="note">“All items” is the overall price level. “Housing” covers rents, the biggest source of differences between places. The last column is the salary with the same buying power as $75,000 at the national average, before taxes.</p>
<div class="table-wrap"><table><thead><tr><th class="num">Rank</th><th>Metro area</th><th class="num">All items</th><th class="num">Housing</th><th class="num">Equal to $75K</th></tr></thead><tbody>${mrows}</tbody></table></div>
<h2 id="states">Cost of living by state</h2>
<div class="table-wrap"><table class="narrow-table wide"><thead><tr><th class="num">Rank</th><th>State</th><th class="num">All items</th><th class="num">Housing</th></tr></thead><tbody>${srows}</tbody></table></div>
<h2 id="faq">Questions</h2>
<div class="faq">${faq.map(([q, a]) => `<h3>${e(q)}</h3><p>${e(a)}</p>`).join('')}</div>
<p>Related: <a href="/paycheck-calculator">paycheck calculator</a> · <a href="/property-tax">property taxes by state</a> · <a href="/home-prices">home prices by state</a></p>
<p class="note">${e(SOURCE)}</p>`;
  return html(page({
    title: `Cost of Living by City ${RPP_YEAR}: Salary Comparison Calculator | ${SITE_NAME}`,
    description: `Compare the cost of living in ${metros.length} US metro areas and every state, and find the salary you need after a move, adjusted for state taxes.`,
    canonical: `${url.origin}/cost-of-living`, path: '/cost-of-living', body, jsonld: ld,
  }), { maxAge: 86400 });
}

// GET /cost-of-living/:metro
export async function metro({ params, request }) {
  const url = new URL(request.url);
  const f = bySlug[String(params.metro || '').toLowerCase()];
  if (!f) return html(page({ title: `Not found | ${SITE_NAME}`, description: '', noindex: true, body: '<h1>Metro area not found</h1><p><a href="/cost-of-living">Cost of living by city</a></p>' }), { status: 404, maxAge: 3600 });
  const m = RPP_METROS[f], st = metroState(m.n), short = shortName(m.n);
  const all = Object.values(RPP_METROS).sort((a, b) => b.v[0] - a.v[0]);
  const rank = all.findIndex((x) => x.n === m.n) + 1;
  const cheaper = m.v[0] < 100;
  const lede = `Prices in the ${m.n} metro area were ${Math.abs(m.v[0] - 100).toFixed(1)}% ${cheaper ? 'below' : 'above'} the national average in ${RPP_YEAR}, the ${ord(rank)} most expensive of ${all.length} metro areas. Rents were ${m.v[2] ? `${Math.abs(m.v[2] - 100).toFixed(0)}% ${m.v[2] < 100 ? 'below' : 'above'}` : 'close to'} average. A $75,000 salary at national-average prices is worth about ${usd(75000 * m.v[0] / 100)} here.`;
  const parts = PARTS.map((p, i) => `<tr><td>${p}</td><td class="num">${m.v[i] ? m.v[i].toFixed(1) : '—'}</td><td class="num">${m.v[i] ? pctVs(m.v[i]) : '—'}</td></tr>`).join('');
  const cmp = BIG.filter((g) => g !== f).map((g) => {
    const o = RPP_METROS[g], ost = metroState(o.n);
    const pre = 75000 * o.v[0] / m.v[0];
    const post = st && ost ? afterTaxEquivalent(75000, st, m.v[0], ost, o.v[0]) : pre;
    return `<tr><td><a href="/cost-of-living/${metroSlug(o.n)}">${e(shortName(o.n))}</a></td><td class="num">${o.v[0].toFixed(1)}</td><td class="num">${usd(pre)}</td><td class="num">${usd(post)}</td></tr>`;
  }).join('');
  const h = Object.entries(m.h).map(([y, v]) => [`${y}-07-01`, v]);
  const chart = h.length > 2 ? lineChart([{ name: short, points: h }], { unit: '', decimals: 1, label: `${short} price level relative to US average` }) : '';
  const faq = [
    [`Is ${short} expensive to live in?`, `${cheaper ? 'No.' : 'Yes.'} Prices were ${Math.abs(m.v[0] - 100).toFixed(1)}% ${cheaper ? 'below' : 'above'} the US average in ${RPP_YEAR}, ranking ${ord(rank)} of ${all.length} metro areas.`],
    [`What salary do you need to live in ${short}?`, `To match the buying power of $75,000 at national-average prices you need about ${usd(75000 * m.v[0] / 100)} before taxes. Use the calculator to compare with where you live now.`],
  ];
  const ld = { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) };
  const body = `<p class="crumbs"><a href="/cost-of-living">Cost of living by city</a></p>
<h1>Cost of living in ${e(short)}: ${pctVs(m.v[0])} vs. the US average</h1>
<p class="lede">${e(lede)}</p>
<div class="table-wrap"><table class="narrow-table"><thead><tr><th>Category</th><th class="num">Price level (US = 100)</th><th class="num">Vs. US</th></tr></thead><tbody>${parts}</tbody></table></div>
${calculator(f === '35620' ? '19100' : '35620', f)}
<h2 id="compare">What $75,000 in ${e(short)} equals in other big cities</h2>
<p class="note">Salary needed elsewhere to match $75,000 here. The after-tax column also accounts for differences in state income tax (single filer, 2026).</p>
<div class="table-wrap"><table class="narrow-table wide"><thead><tr><th>Metro area</th><th class="num">Price level</th><th class="num">Equivalent salary</th><th class="num">After-tax equivalent</th></tr></thead><tbody>${cmp}</tbody></table></div>
${chart ? `<h2 id="trend">Price level since 2015</h2>${chart}` : ''}
<h2 id="faq">Questions</h2>
<div class="faq">${faq.map(([q, a]) => `<h3>${e(q)}</h3><p>${e(a)}</p>`).join('')}</div>
${st ? `<p>Related: <a href="/paycheck-calculator/${stateSlug(st)}">${e(STATES[st])} paycheck calculator</a> · <a href="/property-tax/${stateSlug(st)}">${e(STATES[st])} property taxes</a> · <a href="/home-prices/${stateSlug(st)}">${e(STATES[st])} home prices</a></p>` : ''}
<p class="note">${e(SOURCE)}</p>`;
  return html(page({
    title: `Cost of Living in ${short} (${RPP_YEAR}): ${pctVs(m.v[0])} vs. US Average | ${SITE_NAME}`,
    description: `${m.n} prices are ${Math.abs(m.v[0] - 100).toFixed(1)}% ${cheaper ? 'below' : 'above'} the US average. Compare salaries with other cities, after taxes.`,
    canonical: `${url.origin}/cost-of-living/${metroSlug(m.n)}`, path: '/cost-of-living', body, jsonld: ld,
    crumbs: [['Home', '/'], ['Cost of living', '/cost-of-living'], [short, `/cost-of-living/${metroSlug(m.n)}`]],
  }), { maxAge: 86400 });
}
