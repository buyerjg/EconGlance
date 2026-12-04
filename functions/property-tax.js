import { escapeHtml as e } from './_lib.js';
import { page, html, SITE_NAME } from './_layout.js';
import { STATES, stateSlug } from './home-prices.js';
import { PT_STATES, PT_COUNTIES, PT_YEARS } from './_data_property.js';

const fromSlug = Object.fromEntries(Object.keys(STATES).map((k) => [stateSlug(k), k]));
const usd = (v) => '$' + Math.round(v).toLocaleString('en-US');
const rate = (t, v) => (t / v) * 100;
const pct = (r) => `${r.toFixed(2)}%`;
const ord = (n) => n + (['th', 'st', 'nd', 'rd'][n % 10 > 3 || [11, 12, 13].includes(n % 100) ? 0 : n % 10]);
const SOURCE = `Source: US Census Bureau, American Community Survey ${PT_YEARS} 5-year estimates, tables B25103 (median real estate taxes paid) and B25077 (median value) for owner-occupied homes. The effective rate here is the median tax bill divided by the median home value, which approximates what a typical owner pays. Your bill depends on your assessed value, local levies and any exemptions (homestead, senior, veteran), so check with your county assessor.`;

// States ranked by effective rate, highest first.
function ranked() {
  return Object.entries(PT_STATES).filter(([s]) => STATES[s]).map(([s, [t, v]]) => ({ st: s, tax: t, value: v, r: rate(t, v) })).sort((a, b) => b.r - a.r);
}

function calculator(st, counties) {
  const states = Object.entries(STATES).map(([k, v]) => `<option value="${k}"${k === st ? ' selected' : ''}>${e(v)}</option>`).join('');
  const data = counties
    ? { c: counties.map(([f, n, t, v]) => [f, n, +rate(t, v).toFixed(3)]), s: +rate(...PT_STATES[st]).toFixed(3) }
    : { st: Object.fromEntries(Object.entries(PT_STATES).map(([k, [t, v]]) => [k, +rate(t, v).toFixed(3)])) };
  const where = counties
    ? `<label>County<select id="pt-county"><option value="">Statewide average</option>${counties.map(([f, n]) => `<option value="${f}">${e(n)}</option>`).join('')}</select></label>`
    : `<label>State<select id="pt-state">${states}</select></label>`;
  return `<section class="chart-box" id="calculator">
<div class="controls">
${where}
<label>Home value ($)<input id="pt-val" type="number" min="0" step="5000" value="350000"></label>
<label>Exemption off assessed value ($)<input id="pt-ex" type="number" min="0" step="1000" value="0"></label>
</div>
<div class="calc-result" id="pt-result">—</div>
<p class="note" id="pt-detail"></p>
</section>
<script>
(function () {
  var D = ${JSON.stringify(data)};
  var $ = function (id) { return document.getElementById(id); };
  var usd = function (v) { return '$' + Math.round(v).toLocaleString('en-US'); };
  function run() {
    var r, where;
    if (D.c) {
      var f = $('pt-county').value, c = D.c.find(function (x) { return x[0] === f; });
      r = c ? c[2] : D.s; where = c ? c[1] : 'the state as a whole';
    } else {
      var s = $('pt-state'); r = D.st[s.value]; where = s.options[s.selectedIndex].text;
    }
    var base = Math.max(0, (+$('pt-val').value || 0) - (+$('pt-ex').value || 0)), tax = base * r / 100;
    $('pt-result').textContent = usd(tax) + ' a year (' + usd(tax / 12) + ' a month)';
    $('pt-detail').textContent = 'At the typical effective rate in ' + where + ' of ' + r.toFixed(2) + '% of home value. Escrowed with a mortgage, this is the amount added to each monthly payment.';
  }
  document.querySelectorAll('#calculator input, #calculator select').forEach(function (el) { el.addEventListener('input', run); });
  run();
})();
</script>`;
}

// GET /property-tax
export async function onRequestGet({ request }) {
  const url = new URL(request.url);
  const rows = ranked();
  const top = rows.slice(0, 3), low = rows.slice(-3).reverse();
  const byBill = [...rows].sort((a, b) => b.tax - a.tax);
  const lede = `Homeowners pay the highest property tax rates in ${top.map((x) => `${STATES[x.st]} (${pct(x.r)})`).join(', ')}, and the lowest in ${low.map((x) => `${STATES[x.st]} (${pct(x.r)})`).join(', ')}, measured as the typical tax bill against the typical home value. The biggest bills in dollars are in ${STATES[byBill[0].st]} (${usd(byBill[0].tax)} a year) and ${STATES[byBill[1].st]} (${usd(byBill[1].tax)}).`;
  const table = rows.map((x, i) => `<tr><td class="num">${i + 1}</td><td><a href="/property-tax/${stateSlug(x.st)}">${e(STATES[x.st])}</a></td><td class="num">${pct(x.r)}</td><td class="num">${usd(x.tax)}</td><td class="num">${usd(x.value)}</td><td class="num">${usd(x.r * 3000)}</td></tr>`).join('');
  const faq = [
    ['Which state has the highest property taxes?', `${STATES[top[0].st]} has the highest effective rate, ${pct(top[0].r)} of home value a year. ${STATES[byBill[0].st]} has the largest typical bill, ${usd(byBill[0].tax)}.`],
    ['Which state has the lowest property taxes?', `${STATES[low[0].st]}, where the typical owner pays ${pct(low[0].r)} of home value, or ${usd(low[0].tax)} a year.`],
    ['How is the effective property tax rate calculated?', 'It is the median annual real estate tax paid by homeowners divided by the median home value, both from the Census Bureau’s American Community Survey. Statutory mill rates apply to assessed value, which is often below market value, so the effective rate is the better way to compare places.'],
  ];
  const ld = { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) };
  const body = `<h1>Property taxes by state: rates, typical bills and a calculator</h1>
<p class="lede">${e(lede)}</p>
${calculator('TX', null)}
<p class="note">For a more precise estimate, pick your state below to see rates for every county.</p>
<h2 id="states">Property tax rates by state</h2>
<div class="table-wrap"><table><thead><tr><th class="num">Rank</th><th>State</th><th class="num">Effective rate</th><th class="num">Median tax bill</th><th class="num">Median home value</th><th class="num">Tax on a $300K home</th></tr></thead><tbody>${table}</tbody></table></div>
<h2 id="faq">Questions</h2>
<div class="faq">${faq.map(([q, a]) => `<h3>${e(q)}</h3><p>${e(a)}</p>`).join('')}</div>
<p>Related: <a href="/home-prices">home prices by state</a> · <a href="/mortgage-rates">mortgage rates</a> · <a href="/cost-of-living">cost of living by city</a></p>
<p class="note">${e(SOURCE)}</p>`;
  return html(page({
    title: `Property Taxes by State: Effective Rates and Calculator (${PT_YEARS.split('-')[1]} Census Data) | ${SITE_NAME}`,
    description: `Property tax rates in all 50 states and DC: typical tax bill, median home value and effective rate, plus a property tax calculator by state and county.`,
    canonical: `${url.origin}/property-tax`, path: '/property-tax', body, jsonld: ld,
  }), { maxAge: 86400 });
}

// GET /property-tax/:state — county-level rates.
export async function state({ params, request }) {
  const url = new URL(request.url);
  const st = fromSlug[String(params.state || '').toLowerCase()];
  if (!st || !PT_STATES[st]) return html(page({ title: `Not found | ${SITE_NAME}`, description: '', noindex: true, body: '<h1>State not found</h1><p><a href="/property-tax">Property taxes by state</a></p>' }), { status: 404, maxAge: 3600 });
  if (params.state !== stateSlug(st)) return Response.redirect(`${url.origin}/property-tax/${stateSlug(st)}`, 301);
  const name = STATES[st];
  const [stax, sval] = PT_STATES[st];
  const sr = rate(stax, sval);
  const rank = ranked().findIndex((x) => x.st === st) + 1;
  const counties = PT_COUNTIES[st] || [];
  const cs = counties.map(([f, n, t, v]) => ({ f, n, t, v, r: rate(t, v) })).sort((a, b) => b.r - a.r);
  const many = cs.length > 1;
  const lede = `The typical ${name} homeowner pays ${usd(stax)} a year in property tax on a home worth ${usd(sval)}, an effective rate of ${pct(sr)}, the ${ord(rank)} highest of 50 states and DC.` + (many ? ` Rates run from ${pct(cs[cs.length - 1].r)} in ${cs[cs.length - 1].n} to ${pct(cs[0].r)} in ${cs[0].n}.` : '');
  const rows = cs.map((c) => `<tr><td>${e(c.n)}</td><td class="num">${pct(c.r)}</td><td class="num">${usd(c.t)}</td><td class="num">${usd(c.v)}</td><td class="num">${usd(c.r * 3000)}</td></tr>`).join('');
  const biggest = [...cs].sort((a, b) => b.t - a.t)[0];
  const faq = [
    [`What is the property tax rate in ${name}?`, `About ${pct(sr)} of a home’s value a year statewide, based on the median tax bill (${usd(stax)}) and median home value (${usd(sval)}).`],
    [`How much is property tax on a $300,000 house in ${name}?`, `About ${usd(sr * 3000)} a year at the statewide effective rate${many ? `, ranging from ${usd(cs[cs.length - 1].r * 3000)} in ${cs[cs.length - 1].n} to ${usd(cs[0].r * 3000)} in ${cs[0].n}` : ''}.`],
  ];
  if (many) faq.push([`Which ${name} county has the highest property taxes?`, `${cs[0].n} has the highest effective rate (${pct(cs[0].r)}). ${biggest.n} has the largest typical bill, ${usd(biggest.t)} a year.`]);
  const ld = { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) };
  const body = `<p class="crumbs"><a href="/property-tax">Property taxes by state</a></p>
<h1>${e(name)} property taxes: ${pct(sr)} effective rate${many ? ' and rates by county' : ''}</h1>
<p class="lede">${e(lede)}</p>
<div class="stat-row">
<div class="stat"><div class="stat-label">Effective rate</div><div class="stat-value">${pct(sr)}</div><div class="stat-sub">${ord(rank)} highest</div></div>
<div class="stat"><div class="stat-label">Median tax bill</div><div class="stat-value">${usd(stax)}</div></div>
<div class="stat"><div class="stat-label">Median home value</div><div class="stat-value">${usd(sval)}</div></div>
</div>
${calculator(st, counties)}
${many ? `<h2 id="counties">${e(name)} property tax rates by ${st === 'CT' ? 'planning region' : st === 'LA' ? 'parish' : st === 'AK' ? 'borough' : 'county'}</h2>
<div class="table-wrap"><table><thead><tr><th>County</th><th class="num">Effective rate</th><th class="num">Median tax bill</th><th class="num">Median home value</th><th class="num">Tax on a $300K home</th></tr></thead><tbody>${rows}</tbody></table></div>` : ''}
<h2 id="faq">Questions</h2>
<div class="faq">${faq.map(([q, a]) => `<h3>${e(q)}</h3><p>${e(a)}</p>`).join('')}</div>
<p>Related: <a href="/home-prices/${stateSlug(st)}">${e(name)} home prices</a> · <a href="/paycheck-calculator/${stateSlug(st)}">${e(name)} paycheck calculator</a> · <a href="/mortgage-rates">mortgage rates</a></p>
<p class="note">${e(SOURCE)}</p>`;
  return html(page({
    title: `${name} Property Tax Rate${many ? 's by County' : ''} (${pct(sr)}${many ? ' Average' : ''}) and Calculator | ${SITE_NAME}`,
    description: `${name} homeowners pay a typical ${usd(stax)} a year, an effective rate of ${pct(sr)}. Property tax rates for every county, with a calculator.`,
    canonical: `${url.origin}/property-tax/${stateSlug(st)}`, path: '/property-tax', body, jsonld: ld,
    crumbs: [['Home', '/'], ['Property taxes', '/property-tax'], [name, `/property-tax/${stateSlug(st)}`]],
  }), { maxAge: 86400 });
}
