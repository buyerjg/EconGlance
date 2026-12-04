import { escapeHtml as e } from './_lib.js';
import { page, html, SITE_NAME } from './_layout.js';
import { STATES, stateSlug } from './home-prices.js';
import { CC } from './_data_childcare.js';

const usd = (v) => (v == null ? '—' : '$' + Math.round(v).toLocaleString('en-US'));
const fromSlug = Object.fromEntries(Object.keys(STATES).map((k) => [stateSlug(k), k]));
const AGE = ['Infant', 'Toddler', 'Preschool', 'School-age'];
const yr = (w) => (w == null ? null : w * 52);
// County rows: [fips, name, year, c0..c3 (center), h0..h3 (home-based), family income, population]; keep 2022 only.
const COUNTIES = Object.fromEntries(Object.entries(CC).map(([st, l]) => [st, l.filter((c) => c[2] === 2022)]));
// Population-weighted state average of county median prices for column i.
function stateAvg(st, i) {
  let w = 0, s = 0;
  for (const c of COUNTIES[st] || []) if (c[i] != null && c[12]) { s += c[i] * c[12]; w += c[12]; }
  return w ? s / w : null;
}
function stateInc(st) { let w = 0, s = 0; for (const c of COUNTIES[st] || []) if (c[11] && c[12]) { s += c[11] * c[12]; w += c[12]; } return w ? s / w : null; }
const SOURCE = 'Source: US Department of Labor, Women’s Bureau, National Database of Childcare Prices, 2022 county-level median prices for full-time care, drawn from state child care market rate surveys and converted here from weekly to yearly (52 weeks). State figures are population-weighted averages of county medians. Data are not available for Arkansas, Indiana, Missouri, New Mexico, Pennsylvania and Vermont. Prices are in 2022 dollars and have generally risen since.';
const STATES_CC = Object.keys(COUNTIES).filter((s) => STATES[s] && COUNTIES[s].length);

// GET /child-care-costs
export async function onRequestGet({ request }) {
  const url = new URL(request.url);
  const rows = STATES_CC.map((st) => ({ st, inf: yr(stateAvg(st, 3)), pre: yr(stateAvg(st, 5)), home: yr(stateAvg(st, 7)), sa: yr(stateAvg(st, 6)), inc: stateInc(st) })).filter((r) => r.inf).sort((a, b) => b.inf - a.inf);
  const top = rows.slice(0, 3), low = rows.slice(-3).reverse();
  const lede = `Full-time center-based care for an infant cost the most in ${top.map((r) => `${STATES[r.st]} (${usd(r.inf)} a year)`).join(', ')} and the least in ${low.map((r) => `${STATES[r.st]} (${usd(r.inf)})`).join(', ')}, according to the Labor Department’s National Database of Childcare Prices.`;
  const table = rows.map((r, i) => `<tr><td class="num">${i + 1}</td><td><a href="/child-care-costs/${stateSlug(r.st)}">${e(STATES[r.st])}</a></td><td class="num"><strong>${usd(r.inf)}</strong></td><td class="num">${usd(r.pre)}</td><td class="num">${usd(r.home)}</td><td class="num">${usd(r.sa)}</td><td class="num">${r.inc ? (r.inf / r.inc * 100).toFixed(0) + '%' : '—'}</td></tr>`).join('');
  const faq = [
    ['How much does daycare cost per month?', `Center-based infant care ranges from about ${usd(low[0].inf / 12)} a month in ${STATES[low[0].st]} to ${usd(top[0].inf / 12)} in ${STATES[top[0].st]} (2022 prices). Care for preschoolers and in home-based family child care is usually cheaper.`],
    ['What is affordable child care?', 'The federal benchmark used by the Department of Health and Human Services is no more than 7% of family income. By that measure, infant care in a center is unaffordable for the typical family in nearly every county.'],
    ['Are there tax breaks for child care?', 'Yes. The child and dependent care credit and employer dependent care FSAs both reduce the cost. The One, Big, Beautiful Bill Act raised the dependent care FSA limit to $7,500 a year starting in 2026 and made the credit more generous for many families.'],
  ];
  const ld = { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) };
  const body = `<h1>Child care costs by state and county</h1>
<p class="lede">${e(lede)}</p>
<h2 id="states">Yearly child care prices by state (full-time, one child)</h2>
<div class="table-wrap"><table><thead><tr><th class="num">Rank</th><th>State</th><th class="num">Infant, center</th><th class="num">Preschool, center</th><th class="num">Infant, home-based</th><th class="num">School-age, center</th><th class="num">Infant care / family income</th></tr></thead><tbody>${table}</tbody></table></div>
<h2 id="faq">Questions</h2>
<div class="faq">${faq.map(([q, a]) => `<h3>${e(q)}</h3><p>${e(a)}</p>`).join('')}</div>
<p>Related: <a href="/paycheck-calculator">paycheck calculator</a> · <a href="/cost-of-living">cost of living</a> · <a href="/tax-refund-calculator">tax refund calculator</a></p>
<p class="note">${e(SOURCE)}</p>`;
  return html(page({
    title: `Child Care Costs by State and County: Daycare Prices for Infants to School-Age | ${SITE_NAME}`,
    description: 'What full-time daycare and family child care cost in every county and state for infants, toddlers, preschoolers and school-age children, from Labor Department data.',
    canonical: `${url.origin}/child-care-costs`, path: '/child-care-costs', body, jsonld: ld,
  }), { maxAge: 86400 });
}

// GET /child-care-costs/:state
export async function state({ params, request }) {
  const url = new URL(request.url);
  const st = fromSlug[String(params.state || '').toLowerCase()];
  if (!st || !STATES_CC.includes(st)) return html(page({ title: `Not found | ${SITE_NAME}`, description: '', noindex: true, body: '<h1>No child care data for this state</h1><p><a href="/child-care-costs">Child care costs by state</a></p>' }), { status: 404, maxAge: 3600 });
  if (params.state !== stateSlug(st)) return Response.redirect(`${url.origin}/child-care-costs/${stateSlug(st)}`, 301);
  const name = STATES[st];
  const cs = COUNTIES[st].filter((c) => c[3] != null).sort((a, b) => b[3] - a[3]);
  const inf = yr(stateAvg(st, 3)), inc = stateInc(st);
  const lede = `Full-time infant care at a child care center in ${name} cost about ${usd(inf)} a year (${usd(inf / 12)} a month) in 2022, a population-weighted average of county prices, or ${inc ? (inf / inc * 100).toFixed(0) : '—'}% of the typical family’s income.` + (cs.length > 1 ? ` Prices ranged from ${usd(yr(cs[cs.length - 1][3]))} in ${cs[cs.length - 1][1]} to ${usd(yr(cs[0][3]))} in ${cs[0][1]}.` : '');
  const sums = AGE.map((a, i) => `<tr><td>${a}</td><td class="num">${usd(yr(stateAvg(st, 3 + i)))}</td><td class="num">${usd(yr(stateAvg(st, 7 + i)))}</td></tr>`).join('');
  const rows = cs.map((c) => `<tr><td>${e(c[1])}</td><td class="num"><strong>${usd(yr(c[3]))}</strong></td><td class="num">${usd(yr(c[4]))}</td><td class="num">${usd(yr(c[5]))}</td><td class="num">${usd(yr(c[7]))}</td><td class="num">${c[11] ? (yr(c[3]) / c[11] * 100).toFixed(0) + '%' : '—'}</td></tr>`).join('');
  const body = `<p class="crumbs"><a href="/child-care-costs">Child care costs by state</a></p>
<h1>Child care costs in ${e(name)}: ${usd(inf)} a year for an infant</h1>
<p class="lede">${e(lede)}</p>
<div class="table-wrap"><table class="narrow-table wide"><thead><tr><th>Age</th><th class="num">Center-based</th><th class="num">Home-based</th></tr></thead><tbody>${sums}</tbody></table></div>
${cs.length > 1 ? `<h2 id="counties">${e(name)} child care prices by county</h2>
<div class="table-wrap"><table><thead><tr><th>County</th><th class="num">Infant, center</th><th class="num">Toddler, center</th><th class="num">Preschool, center</th><th class="num">Infant, home-based</th><th class="num">Infant care / family income</th></tr></thead><tbody>${rows}</tbody></table></div>` : ''}
<p>Related: <a href="/paycheck-calculator/${stateSlug(st)}">${e(name)} paycheck calculator</a> · <a href="/rent-prices/${stateSlug(st)}">${e(name)} rent</a> · <a href="/home-affordability/${stateSlug(st)}">${e(name)} home affordability</a></p>
<p class="note">${e(SOURCE)}</p>`;
  return html(page({
    title: `Child Care Costs in ${name} by County (Infant ${usd(inf)}/Year) | ${SITE_NAME}`,
    description: `Daycare and family child care prices in every ${name} county for infants, toddlers, preschoolers and school-age children, and their share of family income.`,
    canonical: `${url.origin}/child-care-costs/${stateSlug(st)}`, path: '/child-care-costs', body,
    crumbs: [['Home', '/'], ['Child care costs', '/child-care-costs'], [name, `/child-care-costs/${stateSlug(st)}`]],
  }), { maxAge: 86400 });
}
export const CC_STATES = STATES_CC;
