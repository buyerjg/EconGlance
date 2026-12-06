// Renters insurance (HO-4) cost by state and by amount of coverage, from the NAIC homeowners report.
// GET /renters-insurance-cost, /renters-insurance-cost/:state
import { escapeHtml as e } from './_lib.js';
import { page, html, SITE_NAME } from './_layout.js';
import { HOMEINS, HOMEINS_YEAR as Y } from './_data_homeins.js';
import { PT_STATES } from './_data_property.js';
import { STATES, stateSlug } from './home-prices.js';

const usd = (v) => (v == null ? '—' : `$${Math.round(v).toLocaleString('en-US')}`);
const BY = Object.fromEntries(Object.keys(HOMEINS).filter((s) => STATES[s]).map((s) => [stateSlug(s), s]));
export const RENTERS_SLUGS = Object.keys(BY);
const rows = () => Object.entries(HOMEINS).filter(([s, d]) => STATES[s] && d.ho4).map(([s, d]) => ({ s, ho4: d.ho4, rent: PT_STATES[s] ? PT_STATES[s][3] : null })).sort((a, b) => b.ho4 - a.ho4);
const SOURCE = `Source: National Association of Insurance Commissioners, Dwelling Fire, Homeowners Owner-Occupied, and Homeowners Tenant and Condominium/Cooperative Unit Owner’s Insurance Report: Data for ${Y} (published 2026). Average premium = written premium ÷ policy-years for HO-4 renters policies. Median rent: Census Bureau American Community Survey 2020–2024. Your own price depends on your insurer, coverage, deductible, location and claims history.`;
const faqBlock = (faq) => `<h2 id="faq">Questions</h2><div class="faq">${faq.map(([q, a]) => `<h3>${e(q)}</h3><p>${e(a)}</p>`).join('')}</div>`;
const ld = (faq) => ({ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) });
const bandTable = (b) => `<div class="table-wrap"><table class="narrow-table wide"><thead><tr><th>Personal property coverage</th><th class="num">Average premium a year</th><th class="num">Per month</th></tr></thead><tbody>${b.map(([l, p]) => `<tr><td>${e(l)}</td><td class="num"><strong>${usd(p)}</strong></td><td class="num">${usd(p / 12)}</td></tr>`).join('')}</tbody></table></div>`;

export function onRequestGet({ request }) {
  const url = new URL(request.url);
  const R = rows(), US = HOMEINS.US;
  const top = R.slice(0, 3), low = R.slice(-3).reverse();
  const lede = `Renters insurance cost ${usd(US.ho4)} a year on average in the United States — about ${usd(US.ho4 / 12)} a month — according to the latest state regulator data (NAIC, ${Y}). It was most expensive in ${top.map((r) => `${STATES[r.s]} (${usd(r.ho4)})`).join(', ')} and cheapest in ${low.map((r) => `${STATES[r.s]} (${usd(r.ho4)})`).join(', ')}. A typical policy costs less than 1% of a year’s rent.`;
  const tr = R.map((r, i) => `<tr><td class="num">${i + 1}</td><td><a href="/renters-insurance-cost/${stateSlug(r.s)}">${e(STATES[r.s])}</a></td><td class="num"><strong>${usd(r.ho4)}</strong></td><td class="num">${usd(r.ho4 / 12)}</td><td class="num">${r.rent ? (r.ho4 / (r.rent * 12) * 100).toFixed(1) + '%' : '—'}</td></tr>`).join('');
  const faq = [['How much is renters insurance a month?', `About ${usd(US.ho4 / 12)} on average nationwide (${usd(US.ho4)} a year) in ${Y}, ranging from ${usd(low[0].ho4 / 12)} a month in ${STATES[low[0].s]} to ${usd(top[0].ho4 / 12)} in ${STATES[top[0].s]}.`],
    ['How much coverage do I need?', 'Enough to replace your belongings. The most common policies cover $15,000 to $25,000 of personal property; doubling coverage usually adds only a few dollars a month. Policies also include liability coverage, often $100,000.'],
    ['Is renters insurance required?', 'No state law requires it, but many landlords make it a condition of the lease.']];
  const body = `<h1>Renters insurance cost by state (${Y} data)</h1>
<p class="lede">${e(lede)}</p>
<div class="stat-row">
<div class="stat"><div class="stat-label">US average</div><div class="stat-value">${usd(US.ho4)}</div><div class="stat-sub">${usd(US.ho4 / 12)} a month</div></div>
<div class="stat"><div class="stat-label">Most expensive</div><div class="stat-value">${usd(top[0].ho4)}</div><div class="stat-sub">${e(STATES[top[0].s])}</div></div>
<div class="stat"><div class="stat-label">Cheapest</div><div class="stat-value">${usd(low[0].ho4)}</div><div class="stat-sub">${e(STATES[low[0].s])}</div></div>
</div>
<h2 id="states">Average renters insurance premium by state</h2>
<div class="table-wrap"><table><thead><tr><th class="num">Rank</th><th>State</th><th class="num">Per year</th><th class="num">Per month</th><th class="num">Share of median rent</th></tr></thead><tbody>${tr}</tbody></table></div>
<h2 id="coverage">US average by amount of coverage</h2>
${bandTable(US.ho4b || [])}
${faqBlock(faq)}
<p><a href="/homeowners-insurance-cost">Homeowners insurance by state</a> · <a href="/car-insurance-cost">Car insurance by state</a> · <a href="/rent-prices">Rent prices</a></p>
<p class="note">${e(SOURCE)}</p>`;
  return html(page({ title: `Renters Insurance Cost by State: ${usd(US.ho4)} a Year Average (${Y}) | ${SITE_NAME}`, description: `Average renters insurance costs ${usd(US.ho4)} a year (${usd(US.ho4 / 12)}/month). See every state ranked and prices by coverage amount, from NAIC regulator data.`, canonical: `${url.origin}/renters-insurance-cost`, path: '/homeowners-insurance-cost', body, jsonld: ld(faq) }), { maxAge: 86400 });
}

export function state({ params, request }) {
  const url = new URL(request.url);
  const s = BY[String(params.state || '').toLowerCase()];
  if (!s || !HOMEINS[s].ho4) return html(page({ title: `Not found | ${SITE_NAME}`, description: '', noindex: true, body: '<h1>State not found</h1><p><a href="/renters-insurance-cost">Renters insurance by state</a></p>' }), { status: 404, maxAge: 3600 });
  const d = HOMEINS[s], US = HOMEINS.US, R = rows(), rank = R.findIndex((r) => r.s === s) + 1, name = STATES[s];
  const rent = PT_STATES[s] ? PT_STATES[s][3] : null;
  const diff = (d.ho4 / US.ho4 - 1) * 100;
  const lede = `Renters insurance in ${name} averaged ${usd(d.ho4)} a year (${usd(d.ho4 / 12)} a month) in ${Y}, ${Math.abs(diff) < 1 ? 'about the same as' : `${Math.abs(diff).toFixed(0)}% ${diff > 0 ? 'above' : 'below'}`} the national average of ${usd(US.ho4)}, ranking ${rank === 1 ? 'as the most expensive state' : `${rank}${['th', 'st', 'nd', 'rd'][rank % 10 > 3 || [11, 12, 13].includes(rank % 100) ? 0 : rank % 10]} most expensive of ${R.length}`}.${rent ? ` With a median rent of ${usd(rent)} a month, a typical policy costs about ${(d.ho4 / (rent * 12) * 100).toFixed(1)}% of a year’s rent.` : ''} Condo (HO-6) insurance averaged ${usd(d.ho6)}.`;
  const near = R.slice(Math.max(0, rank - 4), rank + 3).filter((r) => r.s !== s);
  const faq = [[`How much is renters insurance in ${name}?`, `${usd(d.ho4)} a year on average (${usd(d.ho4 / 12)} a month) for an HO-4 renters policy, based on NAIC data for ${Y}.`],
    [`How much more does extra coverage cost in ${name}?`, (d.ho4b || []).length > 4 ? `Policies covering ${d.ho4b[1][0].toLowerCase()} of belongings averaged ${usd(d.ho4b[1][1])}; ${d.ho4b[4][0].toLowerCase()} averaged ${usd(d.ho4b[4][1])}.` : 'Higher coverage limits cost somewhat more; see the table above.']];
  const body = `<p class="crumbs"><a href="/renters-insurance-cost">Renters insurance by state</a></p>
<h1>Renters insurance in ${e(name)}: ${usd(d.ho4)} a year on average</h1>
<p class="lede">${e(lede)}</p>
<div class="stat-row">
<div class="stat"><div class="stat-label">Average per year</div><div class="stat-value">${usd(d.ho4)}</div><div class="stat-sub">${usd(d.ho4 / 12)} a month</div></div>
<div class="stat"><div class="stat-label">Rank (most expensive)</div><div class="stat-value">${rank} of ${R.length}</div></div>
<div class="stat"><div class="stat-label">US average</div><div class="stat-value">${usd(US.ho4)}</div></div>
</div>
<h2 id="coverage">${e(name)} renters insurance by amount of coverage</h2>
${bandTable(d.ho4b || [])}
<h2 id="nearby">Nearby in the ranking</h2>
<ul class="link-list">${near.map((r) => `<li><a href="/renters-insurance-cost/${stateSlug(r.s)}">${e(STATES[r.s])}</a> ${usd(r.ho4)}</li>`).join('')}</ul>
${faqBlock(faq)}
<p><a href="/homeowners-insurance-cost">Homeowners insurance by state</a> · <a href="/car-insurance-cost">Car insurance by state</a> · <a href="/cost-of-living">Cost of living</a></p>
<p class="note">${e(SOURCE)}</p>`;
  return html(page({ title: `Renters Insurance in ${name}: ${usd(d.ho4)} a Year Average (${Y}) | ${SITE_NAME}`, description: `Average renters insurance in ${name} is ${usd(d.ho4)} a year (${usd(d.ho4 / 12)}/month), rank ${rank} of ${R.length}. Prices by coverage amount from NAIC data.`, canonical: `${url.origin}/renters-insurance-cost/${stateSlug(s)}`, path: '/homeowners-insurance-cost', body, jsonld: ld(faq), crumbs: [['Home', '/'], ['Renters insurance', '/renters-insurance-cost'], [name, `/renters-insurance-cost/${stateSlug(s)}`]] }), { maxAge: 86400 });
}
