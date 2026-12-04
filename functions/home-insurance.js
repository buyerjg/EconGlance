import { escapeHtml as e } from './_lib.js';
import { page, html, SITE_NAME } from './_layout.js';
import { STATES } from './home-prices.js';
import { HOMEINS, HOMEINS_YEAR } from './_data_homeins.js';
import { PT_STATES } from './_data_property.js';

const usd = (v) => (v == null ? '—' : '$' + Math.round(v).toLocaleString('en-US'));
const Y = HOMEINS_YEAR;

// GET /homeowners-insurance-cost
export async function onRequestGet({ request }) {
  const url = new URL(request.url);
  const US = HOMEINS.US || {};
  const rows = Object.entries(HOMEINS).filter(([s]) => STATES[s]).map(([s, d]) => ({ s, ...d, val: PT_STATES[s] ? PT_STATES[s][1] : null })).sort((a, b) => b.ho3 - a.ho3);
  const top = rows.slice(0, 3), low = rows.slice(-3).reverse();
  const lede = `The average premium for a standard HO-3 homeowners policy was ${usd(US.ho3)} a year nationwide in ${Y}, according to state insurance regulators’ NAIC data. Homeowners paid the most in ${top.map((r) => `${STATES[r.s]} (${usd(r.ho3)})`).join(', ')} and the least in ${low.map((r) => `${STATES[r.s]} (${usd(r.ho3)})`).join(', ')}. Renters insurance averaged ${usd(US.ho4)} and condo insurance ${usd(US.ho6)}.`;
  const table = rows.map((r, i) => `<tr><td class="num">${i + 1}</td><td>${e(STATES[r.s])}</td><td class="num"><strong>${usd(r.ho3)}</strong></td><td class="num">${usd(r.ho3 / 12)}</td><td class="num">${usd(r.ho4)}</td><td class="num">${usd(r.ho6)}</td><td class="num">${r.val ? (r.ho3 / r.val * 100).toFixed(2) + '%' : '—'}</td></tr>`).join('');
  const faq = [
    ['How much is homeowners insurance per month?', `About ${usd(US.ho3 / 12)} a month for a standard HO-3 policy on average in ${Y} (${usd(US.ho3)} a year). Costs depend on the home’s rebuilding cost, location, deductible, claims history and, in most states, credit-based insurance scores.`],
    ['Which state has the most expensive homeowners insurance?', `${STATES[top[0].s]}, where the average HO-3 premium was ${usd(top[0].ho3)} in ${Y}. Hurricane, hail, wildfire and severe storm risk drive the highest premiums.`],
    ['How much is renters insurance?', `${usd(US.ho4)} a year on average (${usd(US.ho4 / 12)} a month) for an HO-4 renters policy in ${Y}.`],
    ['What is an HO-3 policy?', 'The most common homeowners policy. It covers the house against all risks except those it specifically excludes (usually flood and earthquake) and your belongings against a list of named perils, plus liability.'],
  ];
  const ld = { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) };
  const body = `<h1>Average homeowners insurance cost by state (${Y} data)</h1>
<p class="lede">${e(lede)}</p>
<h2 id="states">Homeowners, renters and condo insurance by state</h2>
<p class="note">The last column compares the average HO-3 premium with the state’s median home value from the Census Bureau, a rough measure of how expensive coverage is relative to home prices.</p>
<div class="table-wrap"><table><thead><tr><th class="num">Rank</th><th>State</th><th class="num">Homeowners (HO-3)</th><th class="num">Per month</th><th class="num">Renters (HO-4)</th><th class="num">Condo (HO-6)</th><th class="num">Premium / median home value</th></tr></thead><tbody>${table}</tbody></table></div>
<h2 id="faq">Questions</h2>
<div class="faq">${faq.map(([q, a]) => `<h3>${e(q)}</h3><p>${e(a)}</p>`).join('')}</div>
<p>Related: <a href="/car-insurance-cost">car insurance by state</a> · <a href="/property-tax">property taxes</a> · <a href="/home-affordability-by-state">home affordability</a> · <a href="/mortgage-rates">mortgage rates</a></p>
<p class="note">Source: National Association of Insurance Commissioners, Dwelling Fire, Homeowners Owner-Occupied, and Homeowners Tenant and Condominium/Cooperative Unit Owner’s Insurance Report: Data for ${Y} (2026), Tables 4 and 5; averages are written premium divided by house-years. Texas and California data are supplied by their insurance departments. Premiums vary with coverage amount and deductibles, so state comparisons should be made with caution, and rates have risen in many states since ${Y}.</p>`;
  return html(page({
    title: `Average Homeowners Insurance Cost by State (${Y}): ${usd(US.ho3)} a Year | ${SITE_NAME}`,
    description: `Average homeowners, renters and condo insurance premiums in every state from NAIC ${Y} data, with monthly cost and comparison to home values.`,
    canonical: `${url.origin}/homeowners-insurance-cost`, path: '/homeowners-insurance-cost', body, jsonld: ld,
  }), { maxAge: 86400 });
}
