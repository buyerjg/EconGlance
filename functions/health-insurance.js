import { rpc, escapeHtml as e } from './_lib.js';
import { page, html, SITE_NAME } from './_layout.js';
import { STATES, stateSlug } from './home-prices.js';
import { ACA } from './_aca.js';

const usd = (v) => (v == null ? '—' : '$' + Math.round(v).toLocaleString('en-US'));
const fromSlug = Object.fromEntries(Object.keys(STATES).map((k) => [stateSlug(k), k]));
const SOURCE = (y) => `Source: CMS Qualified Health Plan Landscape file, plan year ${y} (HealthCare.gov states; monthly premiums before tax credits). Benchmark = second-lowest-cost silver plan in the county, our estimate from the file. Tax credit rules: IRS Rev. Proc. 2026-26 and the 2026 HHS poverty guidelines. Estimates only; HealthCare.gov shows your exact prices and eligibility.`;
const faqs = (y, cliff) => [
  [`How much is health insurance on the Marketplace in ${y}?`, 'It depends on where you live, your age and your income. Before tax credits, a 40-year-old’s benchmark silver plan ranges widely by county; the table shows each area. Most enrollees pay much less after the premium tax credit.'],
  [`Is there a subsidy cliff in ${y}?`, `Yes. The temporary enhanced credits expired after 2025, so in ${y} no premium tax credit is available above 400% of the poverty line (${usd(cliff)} for one person, ${usd(ACA.fpl.base[0] * 4 + ACA.fpl.base[1] * 12)} for a family of four in the 48 contiguous states).`],
  ['How is the premium tax credit calculated?', 'You are expected to pay a set share of income, from 2.15% to 10.22% in 2027 depending on income, toward the second-lowest-cost silver plan. The credit covers the rest of that plan’s price, and you can apply it to any metal level.'],
];

// GET /health-insurance — Marketplace premiums by state.
export async function onRequestGet({ env, request }) {
  const url = new URL(request.url);
  let x;
  try { x = await rpc(env, 'tt_aca_states'); } catch (err) {
    return html(page({ title: `Health insurance costs | ${SITE_NAME}`, description: '', path: '/health-insurance', body: '<h1>Marketplace health insurance costs</h1><p class="note">This page is temporarily unavailable.</p>' }), { status: 503, maxAge: 0 });
  }
  const y = x.year, st = (x.states || []).filter((s) => STATES[s.state]).sort((a, b) => b.bench40 - a.bench40);
  const cliff = ACA.fpl.base[0] * 4;
  const rows = st.map((s) => `<tr><td><a href="/health-insurance/${stateSlug(s.state)}">${e(STATES[s.state])}</a></td><td class="num">${usd(s.bench40)}</td><td class="num">${usd(s.bronze40)}</td><td class="num">${usd(s.min40)}–${usd(s.max40)}</td><td class="num">${s.issuers}</td></tr>`).join('');
  const faq = faqs(y, cliff);
  const ld = { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) };
  const body = `<h1>${y} Marketplace health insurance costs by state</h1>
<p class="lede">Before tax credits, the benchmark silver plan for a 40-year-old averages ${usd(st[st.length - 1] && st[st.length - 1].bench40)} a month in ${e(STATES[st[st.length - 1].state])} and ${usd(st[0] && st[0].bench40)} in ${e(STATES[st[0].state])}, the cheapest and most expensive of the ${st.length} states that use HealthCare.gov. Pick your state to see every county and estimate your tax credit.</p>
<div class="table-wrap"><table><thead><tr><th>State</th><th class="num">Benchmark silver, age 40</th><th class="num">Cheapest bronze, age 40</th><th class="num">County range (benchmark)</th><th class="num">Insurers per county</th></tr></thead><tbody>${rows}</tbody></table></div>
<p class="note">States that run their own exchange (California, New York and others) publish prices separately and are not listed.</p>
<h2 id="faq">Questions</h2>
<div class="faq">${faq.map(([q, a]) => `<h3>${e(q)}</h3><p>${e(a)}</p>`).join('')}</div>
<p class="note">${e(SOURCE(y))}</p>`;
  return html(page({
    title: `${y} Health Insurance Marketplace Costs by State: Premiums and Tax Credits | ${SITE_NAME}`,
    description: `How much ${y} ACA Marketplace health insurance costs in each HealthCare.gov state: benchmark silver and cheapest bronze premiums by age and county, and your tax credit.`,
    canonical: `${url.origin}/health-insurance`, path: '/health-insurance', body, jsonld: ld,
  }), { maxAge: 86400 });
}

// GET /health-insurance/:state — county premiums and a tax credit estimate.
export async function state({ env, params, request }) {
  const url = new URL(request.url);
  const st = fromSlug[String(params.state || '').toLowerCase()];
  const nf = () => html(page({ title: `Not found | ${SITE_NAME}`, description: '', noindex: true, body: '<h1>No Marketplace data for this state</h1><p>This state runs its own exchange, so its prices are not in the federal file. <a href="/health-insurance">See states with data</a>.</p>' }), { status: 404, maxAge: 3600 });
  if (!st) return nf();
  if (params.state !== stateSlug(st)) return Response.redirect(`${url.origin}/health-insurance/${stateSlug(st)}`, 301);
  let d;
  try { d = await rpc(env, 'tt_aca_state', { p_state: st }); } catch (err) {
    return html(page({ title: SITE_NAME, description: '', body: '<p class="note">This page is temporarily unavailable.</p>' }), { status: 503, maxAge: 0 });
  }
  if (!d) return nf();
  const y = d.year, name = STATES[st], cs = d.counties || [];
  const b40 = cs.map((c) => c.benchmark && c.benchmark['40']).filter(Boolean).sort((a, b) => a - b);
  const mid = b40[Math.floor(b40.length / 2)];
  const cheap = [...cs].filter((c) => c.bronze).sort((a, b) => a.bronze['40'] - b.bronze['40'])[0];
  const big = [...cs].sort((a, b) => b.n_plans - a.n_plans)[0];
  const cliff = (ACA.fpl[st] || ACA.fpl.base)[0] * 4;
  const lede = `In ${y}, the benchmark silver plan for a 40-year-old in ${name} costs ${b40.length > 1 && b40[0] !== b40[b40.length - 1] ? `from ${usd(b40[0])} to ${usd(b40[b40.length - 1])} a month depending on the county (median ${usd(mid)})` : `${usd(mid)} a month`} before tax credits. The cheapest bronze plan for that age is ${usd(cheap && cheap.bronze['40'])} in ${e(cheap ? cheap.county : '')} County. Tax credits bring the price down for most people with incomes up to ${usd(cliff)} for a single person.`;
  const rows = cs.map((c) => `<tr><td>${e(c.county)}</td><td class="num">${usd(c.benchmark && c.benchmark['40'])}</td><td class="num">${usd(c.bronze && c.bronze['40'])}</td><td class="num">${usd(c.benchmark && c.benchmark['60'])}</td><td class="num">${usd(c.ded_bronze)}</td><td class="num">${c.n_issuers}</td><td class="num">${c.n_plans}</td></tr>`).join('');
  const data = JSON.stringify({ state: st, rules: ACA, counties: cs.map((c) => ({ fips: c.fips, county: c.county, bronze: c.bronze, silver_low: c.silver_low, benchmark: c.benchmark, gold: c.gold })) }).replace(/</g, '\\u003c');
  const opts = cs.map((c) => `<option value="${e(c.fips)}"${big && c.fips === big.fips ? ' selected' : ''}>${e(c.county)}</option>`).join('');
  const faq = faqs(y, cliff);
  const ld = { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) };
  const body = `<p class="crumbs"><a href="/health-insurance">Health insurance by state</a></p>
<h1>${e(name)} health insurance costs ${y}: Marketplace premiums by county</h1>
<p class="lede">${lede}</p>
<section class="chart-box" id="estimate">
<h2>Estimate your premium and tax credit</h2>
<script type="application/json" id="aca-data">${data}</script>
<div class="controls">
<label>County<select id="aca-county">${opts}</select></label>
<label>Ages of people needing coverage<input id="aca-ages" value="40"></label>
<label>Household size (for taxes)<input id="aca-size" type="number" min="1" max="12" value="1"></label>
<label>Expected ${y} household income ($)<input id="aca-inc" type="number" min="0" step="1000" value="45000"></label>
</div>
<div class="calc-result" id="aca-result">—</div>
<p class="note" id="aca-detail"></p>
<div class="table-wrap"><table class="narrow-table wide"><thead><tr><th>Plan</th><th class="num">Full price / month</th><th class="num">After tax credit</th></tr></thead><tbody id="aca-rows"></tbody></table></div>
<p class="note">Separate ages with commas, e.g. 42, 40, 12. Ages between those CMS lists are interpolated. Estimates only; HealthCare.gov gives exact prices.</p>
</section>
<h2 id="counties">Premiums by county, ${y}</h2>
<p class="note">Monthly premiums before tax credits. Deductible is the median for bronze plans in the county.</p>
<div class="table-wrap"><table><thead><tr><th>County</th><th class="num">Benchmark silver, 40</th><th class="num">Cheapest bronze, 40</th><th class="num">Benchmark silver, 60</th><th class="num">Bronze deductible</th><th class="num">Insurers</th><th class="num">Plans</th></tr></thead><tbody>${rows}</tbody></table></div>
<h2 id="faq">Questions</h2>
<div class="faq">${faq.map(([q, a]) => `<h3>${e(q)}</h3><p>${e(a)}</p>`).join('')}</div>
<p class="note">${e(SOURCE(y))}</p>`;
  return html(page({
    title: `${name} Health Insurance Cost ${y}: Marketplace Premiums by County and Tax Credits | ${SITE_NAME}`,
    description: `${y} ACA Marketplace premiums in ${name}: benchmark silver from ${usd(b40[0])} a month for a 40-year-old, cheapest bronze plans, deductibles and insurers in every county, with a tax credit estimate.`,
    canonical: `${url.origin}/health-insurance/${stateSlug(st)}`, path: '/health-insurance', body, jsonld: ld, scripts: '<script src="/aca.js" defer></script>',
    crumbs: [['Home', '/'], ['Health insurance', '/health-insurance'], [name, `/health-insurance/${stateSlug(st)}`]],
  }), { maxAge: 86400 });
}
