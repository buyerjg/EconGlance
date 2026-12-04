import { escapeHtml as e } from './_lib.js';
import { page, html, SITE_NAME } from './_layout.js';
import { STATES } from './home-prices.js';
import { OEWS, OEWS_YEAR } from './_data_oews.js';
import { RPP_STATES } from './_data_rpp.js';
import { SALARIES } from './paycheck.js';

const usd = (v) => (v == null ? '—' : '$' + Math.round(v).toLocaleString('en-US'));
const num = (v) => (v == null ? '—' : Math.round(v).toLocaleString('en-US'));
export const occSlug = (t) => t.toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const BY_SLUG = {};
for (const [code, o] of Object.entries(OEWS)) if (o.g === 'detailed') BY_SLUG[occSlug(o.t)] = code;
export const OCC_SLUGS = Object.keys(BY_SLUG);
const MAJOR = Object.entries(OEWS).filter(([, o]) => o.g === 'major').sort((a, b) => a[0].localeCompare(b[0]));
const SOURCE = `Source: US Bureau of Labor Statistics, Occupational Employment and Wage Statistics (OEWS), May ${OEWS_YEAR}, cross-industry estimates for wage and salary workers. Annual wages are straight-time pay, not including overtime, bonuses or benefits, and the self-employed are not counted. Cost-of-living adjustment uses BEA regional price parities.`;

// GET /salary-by-occupation
export async function onRequestGet({ request }) {
  const url = new URL(request.url);
  const all = OEWS['00-0000'];
  const detailed = Object.entries(OEWS).filter(([, o]) => o.g === 'detailed' && o.n[4]);
  const top = [...detailed].sort((a, b) => b[1].n[4] - a[1].n[4]).slice(0, 25);
  const big = [...detailed].sort((a, b) => (b[1].n[0] || 0) - (a[1].n[0] || 0)).slice(0, 25);
  const list = (arr, col) => `<div class="table-wrap"><table class="narrow-table wide"><thead><tr><th>Occupation</th><th class="num">${col}</th><th class="num">Median pay</th></tr></thead><tbody>${arr.map(([, o]) => `<tr><td><a href="/salary-by-occupation/${occSlug(o.t)}">${e(o.t)}</a></td><td class="num">${col === 'Workers' ? num(o.n[0]) : usd(o.n[1])}</td><td class="num"><strong>${usd(o.n[4])}</strong></td></tr>`).join('')}</tbody></table></div>`;
  const groups = MAJOR.map(([code, m]) => {
    const pre = code.slice(0, 2);
    const items = detailed.filter(([c]) => c.startsWith(pre)).sort((a, b) => a[1].t.localeCompare(b[1].t));
    return `<h3>${e(m.t)} <span class="note">(median ${usd(m.n[4])})</span></h3><p>${items.map(([, o]) => `<a href="/salary-by-occupation/${occSlug(o.t)}">${e(o.t)}</a>`).join(' · ')}</p>`;
  }).join('');
  const body = `<h1>Salary by occupation: what ${detailed.length} jobs pay in the US and every state</h1>
<p class="lede">The median US worker earned ${usd(all.n[4])} a year in May ${OEWS_YEAR}, and the average was ${usd(all.n[1])}, according to the Bureau of Labor Statistics. Choose an occupation to see its pay range nationally and in every state, adjusted for local prices.</p>
<section class="chart-box" id="calculator">
<div class="controls"><label>Find an occupation<input id="oc-q" type="search" placeholder="e.g. nurse, electrician, software" list="oc-list"></label></div>
<datalist id="oc-list">${detailed.map(([, o]) => `<option value="${e(o.t)}">`).join('')}</datalist>
<p class="note" id="oc-hint">Type a job title and press Enter.</p>
</section>
<script>
(function () { var M = ${JSON.stringify(Object.fromEntries(detailed.map(([, o]) => [o.t.toLowerCase(), occSlug(o.t)])))}; var q = document.getElementById('oc-q');
q.addEventListener('change', function () { var v = q.value.toLowerCase().trim(); var k = M[v] ? v : Object.keys(M).find(function (t) { return t.indexOf(v) >= 0; }); if (k) location.href = '/salary-by-occupation/' + M[k]; else document.getElementById('oc-hint').textContent = 'No match. Try a shorter word.'; }); })();
</script>
<h2 id="top">Highest-paying occupations</h2>
${list(top, 'Average pay')}
<h2 id="common">Most common occupations</h2>
${list(big, 'Workers')}
<h2 id="all">All occupations by group</h2>
${groups}
<p>Related: <a href="/paycheck-calculator">paycheck calculator</a> · <a href="/cost-of-living">cost of living by city</a> · <a href="/minimum-wage">minimum wage by state</a></p>
<p class="note">${e(SOURCE)}</p>`;
  return html(page({
    title: `Salary by Occupation (${OEWS_YEAR}): Median Pay for ${detailed.length} Jobs by State | ${SITE_NAME}`,
    description: `Median and average pay for ${detailed.length} occupations in the US and every state from BLS May ${OEWS_YEAR} data, with the highest-paying and most common jobs.`,
    canonical: `${url.origin}/salary-by-occupation`, path: '/salary-by-occupation', body,
  }), { maxAge: 86400 });
}

// GET /salary-by-occupation/:slug
export async function occupation({ params, request }) {
  const url = new URL(request.url);
  const code = BY_SLUG[String(params.slug || '').toLowerCase()];
  if (!code) return html(page({ title: `Not found | ${SITE_NAME}`, description: '', noindex: true, body: '<h1>Occupation not found</h1><p><a href="/salary-by-occupation">Salary by occupation</a></p>' }), { status: 404, maxAge: 3600 });
  const o = OEWS[code], [emp, mean, p10, p25, med, p75, p90] = o.n;
  const major = OEWS[code.slice(0, 2) + '-0000'];
  const all = OEWS['00-0000'];
  const st = Object.entries(o.s).filter(([s, v]) => STATES[s] && v[1]).map(([s, [n, m, a]]) => ({ s, n, m, a, adj: RPP_STATES[s] ? m / (RPP_STATES[s].v[0] / 100) : null })).sort((a, b) => b.m - a.m);
  const adj = st.filter((x) => x.adj).sort((a, b) => b.adj - a.adj);
  const most = [...st].sort((a, b) => (b.n || 0) - (a.n || 0))[0];
  const lede = `${o.t} earned a median of ${usd(med)} a year in the US in May ${OEWS_YEAR} (${usd(med / 2080)} an hour), ${med > all.n[4] ? `${((med / all.n[4] - 1) * 100).toFixed(0)}% more than` : `${((1 - med / all.n[4]) * 100).toFixed(0)}% less than`} the median for all workers. The middle half earned between ${usd(p25)} and ${usd(p75)}.` + (st.length > 2 ? ` Pay is highest in ${st.slice(0, 3).map((x) => `${STATES[x.s]} (${usd(x.m)})`).join(', ')}${adj.length ? `; after adjusting for living costs, ${STATES[adj[0].s]} comes out on top` : ''}.` : '');
  const rows = st.map((x) => `<tr><td>${e(STATES[x.s])}</td><td class="num"><strong>${usd(x.m)}</strong></td><td class="num">${usd(x.a)}</td><td class="num">${x.adj ? usd(x.adj) : '—'}</td><td class="num">${num(x.n)}</td></tr>`).join('');
  const sib = Object.entries(OEWS).filter(([c, s]) => s.g === 'detailed' && c !== code && c.slice(0, 4) === code.slice(0, 4)).slice(0, 10);
  const faq = [
    [`How much do ${o.t.toLowerCase()} make?`, `The median annual wage was ${usd(med)} in May ${OEWS_YEAR}, and the average was ${usd(mean)}. The lowest-paid 10% earned under ${usd(p10)} and the highest-paid 10% over ${usd(p90)}.`],
  ];
  if (st.length) faq.push([`Which state pays ${o.t.toLowerCase()} the most?`, `${STATES[st[0].s]}, with a median of ${usd(st[0].m)}.${adj.length ? ` Adjusted for the cost of living, ${STATES[adj[0].s]} pays the most (${usd(adj[0].adj)} in national-average dollars).` : ''}`]);
  if (most) faq.push([`Where do the most ${o.t.toLowerCase()} work?`, `${STATES[most.s]}, with about ${num(most.n)} jobs, out of ${num(emp)} nationwide.`]);
  const ld = { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) };
  const body = `<p class="crumbs"><a href="/salary-by-occupation">Salary by occupation</a>${major ? ` › ${e(major.t)}` : ''}</p>
<h1>${e(o.t)} salary: ${usd(med)} median (${OEWS_YEAR})</h1>
<p class="lede">${e(lede)}</p>
<div class="stat-row">
<div class="stat"><div class="stat-label">Median pay</div><div class="stat-value">${usd(med)}</div><div class="stat-sub">${usd(med / 2080)}/hour</div></div>
<div class="stat"><div class="stat-label">Average pay</div><div class="stat-value">${usd(mean)}</div></div>
<div class="stat"><div class="stat-label">Jobs in the US</div><div class="stat-value">${num(emp)}</div></div>
</div>
<h2 id="range">Pay range</h2>
<div class="table-wrap"><table class="narrow-table wide"><thead><tr><th>Percentile</th><th class="num">Annual</th><th class="num">Hourly</th></tr></thead><tbody>${[['10th (entry level)', p10], ['25th', p25], ['50th (median)', med], ['75th', p75], ['90th (top earners)', p90]].map(([l, v]) => `<tr><td>${l}</td><td class="num">${usd(v)}</td><td class="num">${v ? usd(v / 2080) : '—'}</td></tr>`).join('')}</tbody></table></div>
<p><a class="btn" href="/salary/${SALARIES.reduce((a, b) => (Math.abs(b - (med || 0)) < Math.abs(a - (med || 0)) ? b : a))}">Take-home pay on a similar salary</a></p>
${st.length ? `<h2 id="states">${e(o.t)} salary by state</h2>
<div class="table-wrap"><table><thead><tr><th>State</th><th class="num">Median</th><th class="num">Average</th><th class="num">Median, cost-of-living adjusted</th><th class="num">Jobs</th></tr></thead><tbody>${rows}</tbody></table></div>` : ''}
<h2 id="faq">Questions</h2>
<div class="faq">${faq.map(([q, a]) => `<h3>${e(q)}</h3><p>${e(a)}</p>`).join('')}</div>
${sib.length ? `<p>Related occupations: ${sib.map(([, s]) => `<a href="/salary-by-occupation/${occSlug(s.t)}">${e(s.t)}</a>`).join(' · ')}</p>` : ''}
<p class="note">${e(SOURCE)} SOC code ${e(code)}.</p>`;
  return html(page({
    title: `${o.t} Salary (${OEWS_YEAR}): ${usd(med)} Median, by State | ${SITE_NAME}`,
    description: `${o.t} earn a median ${usd(med)} a year (BLS, May ${OEWS_YEAR}). Pay range, salary in every state, and cost-of-living-adjusted pay.`,
    canonical: `${url.origin}/salary-by-occupation/${occSlug(o.t)}`, path: '/salary-by-occupation', body, jsonld: ld,
    crumbs: [['Home', '/'], ['Salary by occupation', '/salary-by-occupation'], [o.t, `/salary-by-occupation/${occSlug(o.t)}`]],
  }), { maxAge: 86400 });
}
