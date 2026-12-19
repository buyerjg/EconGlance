import { stateMap } from './_map.js';
import { rpc, escapeHtml as e } from './_lib.js';
import { page, html, SITE_NAME } from './_layout.js';
import { STATES, stateSlug } from './home-prices.js';
import { PT_STATES, PT_COUNTIES, PT_YEARS } from './_data_property.js';
import { countySlug } from './property-tax.js';

const usd = (v) => '$' + Math.round(v).toLocaleString('en-US');
const fromSlug = Object.fromEntries(Object.keys(STATES).map((k) => [stateSlug(k), k]));
const INS = 0.5; // homeowners insurance, % of value a year (assumption)
const DOWN = 10;
// Price a household can afford if housing costs (principal, interest, property tax, insurance) take 28% of gross income.
function affordable(income, rate, taxPct) {
  const r = rate / 1200, n = 360, f = r ? r / (1 - Math.pow(1 + r, -n)) : 1 / n;
  return (0.28 * income / 12) / ((1 - DOWN / 100) * f + (taxPct + INS) / 1200);
}
const monthlyCost = (price, rate, taxPct) => { const r = rate / 1200, loan = price * (1 - DOWN / 100); return loan * r / (1 - Math.pow(1 + r, -360)) + price * (taxPct + INS) / 1200; };
async function mortgageRate(env) {
  try { const R = await rpc(env, 'tt_rates'); return R.MORTGAGE30US ? { rate: +R.MORTGAGE30US.value, date: R.MORTGAGE30US.date } : { rate: 6.5, date: null }; } catch (err) { return { rate: 6.5, date: null }; }
}
const row = (n, d, rate, link) => {
  const [t, v, inc] = d; if (!inc || !v) return null;
  const tp = (t / v) * 100, a = affordable(inc, rate, tp), pay = monthlyCost(v, rate, tp), share = pay * 12 / inc * 100;
  return { n, link, v, inc, a, pay, share, pti: v / inc };
};
const SOURCE = (rate, date) => `Home values, property taxes and household incomes: US Census Bureau, American Community Survey ${PT_YEARS} 5-year estimates. Mortgage rate: Freddie Mac 30-year fixed average, ${rate.toFixed(2)}%${date ? ` (week of ${date})` : ''}. Assumes ${DOWN}% down, a 30-year fixed loan, homeowners insurance of ${INS}% of value a year, the local effective property tax rate, and housing costs of no more than 28% of gross household income. Mortgage insurance, HOA dues and other debts are not included.`;

function table(rows, nameHead) {
  return `<div class="table-wrap"><table><thead><tr><th>${nameHead}</th><th class="num">Median home value</th><th class="num">Median household income</th><th class="num">Affordable price</th><th class="num">Monthly cost of median home</th><th class="num">Share of income</th><th class="num">Price-to-income</th></tr></thead><tbody>${rows.map((r) => `<tr><td>${r.link ? `<a href="${r.link}">${e(r.n)}</a>` : e(r.n)}</td><td class="num">${usd(r.v)}</td><td class="num">${usd(r.inc)}</td><td class="num">${usd(r.a)}</td><td class="num">${usd(r.pay)}</td><td class="num"><strong>${r.share.toFixed(0)}%</strong></td><td class="num">${r.pti.toFixed(1)}×</td></tr>`).join('')}</tbody></table></div>`;
}

// GET /home-affordability-by-state
export async function onRequestGet({ env, request }) {
  const url = new URL(request.url);
  const { rate, date } = await mortgageRate(env);
  const rows = Object.entries(PT_STATES).filter(([s]) => STATES[s]).map(([s, d]) => row(STATES[s], d, rate, `/home-affordability/${stateSlug(s)}`)).filter(Boolean).sort((a, b) => b.share - a.share);
  const ok = rows.filter((r) => r.share <= 28).length;
  const lede = `At a ${rate.toFixed(2)}% mortgage rate, buying the median-priced home would take ${rows[0].share.toFixed(0)}% of the median household’s income in ${rows[0].n}, the least affordable state, and ${rows[rows.length - 1].share.toFixed(0)}% in ${rows[rows.length - 1].n}, the most affordable. The typical household can afford the typical home under the 28% guideline in ${ok} of 51 states and DC.`;
  const body = `<h1>Home affordability by state: can the typical family buy the typical home?</h1>
<p class="lede">${e(lede)}</p>
<p><a class="btn" href="/calculators/home-affordability">How much house can I afford?</a></p>
<h2 id="states">Housing affordability by state</h2>
${stateMap(Object.fromEntries(Object.entries(PT_STATES).filter(([st]) => STATES[st]).map(([st, d]) => { const r = row(STATES[st], d, rate, ''); return [st, r ? r.share : null]; })), { title: 'Share of median household income needed to own the median home', fmt: (v) => `${v.toFixed(0)}%`, link: (st, slug) => `/home-affordability/${slug(st)}` })}
${table(rows, 'State')}
<div class="faq"><h3>What is the least affordable state to buy a home?</h3><p>${e(`${rows[0].n}: the median home costs ${usd(rows[0].v)}, ${rows[0].pti.toFixed(1)} times the median household income, and owning it would take about ${rows[0].share.toFixed(0)}% of that income at today’s mortgage rates.`)}</p>
<h3>What is a good price-to-income ratio?</h3><p>A common benchmark is about three times annual household income. Ratios above five are often described as severely unaffordable, because a typical household would struggle to save a down payment and carry the mortgage.</p></div>
<p>Related: <a href="/mortgage-rates">mortgage rates</a> · <a href="/home-prices">home prices by state</a> · <a href="/property-tax">property taxes</a> · <a href="/rent-prices">rent by state</a></p>
<p class="note">${e(SOURCE(rate, date))}</p>`;
  return html(page({
    title: `Home Affordability by State: Median Home vs. Median Income at ${rate.toFixed(2)}% | ${SITE_NAME}`,
    description: 'How affordable homes are in every state and county: median home value vs. median income, monthly cost at today’s mortgage rate, and the price a typical household can afford.',
    canonical: `${url.origin}/home-affordability-by-state`, path: '/home-affordability-by-state', body,
  }), { maxAge: 3600 });
}

// GET /home-affordability/:state
export async function state({ env, params, request }) {
  const url = new URL(request.url);
  const st = fromSlug[String(params.state || '').toLowerCase()];
  if (!st || !PT_STATES[st]) return html(page({ title: `Not found | ${SITE_NAME}`, description: '', noindex: true, body: '<h1>State not found</h1><p><a href="/home-affordability-by-state">Home affordability by state</a></p>' }), { status: 404, maxAge: 3600 });
  if (params.state !== stateSlug(st)) return Response.redirect(`${url.origin}/home-affordability/${stateSlug(st)}`, 301);
  const { rate, date } = await mortgageRate(env);
  const name = STATES[st];
  const s = row(name, PT_STATES[st], rate);
  const cs = (PT_COUNTIES[st] || []).map((c) => row(c[1], [c[2], c[3], c[4]], rate, `/property-tax/${stateSlug(st)}/${countySlug(c[1])}`)).filter(Boolean).sort((a, b) => b.share - a.share);
  const lede = `In ${name}, the median home is worth ${usd(s.v)} and the median household earns ${usd(s.inc)} a year. At a ${rate.toFixed(2)}% mortgage rate with ${DOWN}% down, owning that home would cost about ${usd(s.pay)} a month including taxes and insurance, ${s.share.toFixed(0)}% of income. Under the 28% guideline, the typical household could afford about ${usd(s.a)}.` + (cs.length > 1 ? ` Homes are least affordable in ${cs[0].n} (${cs[0].share.toFixed(0)}% of income) and most affordable in ${cs[cs.length - 1].n} (${cs[cs.length - 1].share.toFixed(0)}%).` : '');
  const body = `<p class="crumbs"><a href="/home-affordability-by-state">Home affordability by state</a></p>
<h1>Home affordability in ${e(name)}${cs.length > 1 ? ' by county' : ''}</h1>
<p class="lede">${e(lede)}</p>
<div class="stat-row">
<div class="stat"><div class="stat-label">Affordable price</div><div class="stat-value">${usd(s.a)}</div><div class="stat-sub">median income</div></div>
<div class="stat"><div class="stat-label">Median home value</div><div class="stat-value">${usd(s.v)}</div></div>
<div class="stat"><div class="stat-label">Cost as share of income</div><div class="stat-value">${s.share.toFixed(0)}%</div></div>
</div>
<p><a class="btn" href="/calculators/home-affordability?state=${st}">How much house can I afford?</a></p>
${cs.length > 1 ? `<h2 id="counties">Affordability by county</h2>${table(cs, 'County')}` : ''}
<p>Related: <a href="/home-prices/${stateSlug(st)}">${e(name)} home prices</a> · <a href="/property-tax/${stateSlug(st)}">${e(name)} property taxes</a> · <a href="/rent-prices/${stateSlug(st)}">${e(name)} rent</a> · <a href="/mortgage-rates">mortgage rates</a></p>
<p class="note">${e(SOURCE(rate, date))}</p>`;
  return html(page({
    title: `${name} Home Affordability by County: Median Home vs. Income | ${SITE_NAME}`,
    description: `Can the typical ${name} household afford the typical home? Median home value, income, monthly cost at ${rate.toFixed(2)}% and affordable price for every county.`,
    canonical: `${url.origin}/home-affordability/${stateSlug(st)}`, path: '/home-affordability-by-state', body,
    crumbs: [['Home', '/'], ['Home affordability', '/home-affordability-by-state'], [name, `/home-affordability/${stateSlug(st)}`]],
  }), { maxAge: 3600 });
}
