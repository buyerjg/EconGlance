import { stateMap } from './_map.js';
import { rpc, escapeHtml as e } from './_lib.js';
import { page, html, SITE_NAME } from './_layout.js';
import { lineChart } from './_svg.js';
import { STATES, stateSlug } from './home-prices.js';

const fromSlug = Object.fromEntries(Object.keys(STATES).map((k) => [stateSlug(k), k]));
const p1 = (v) => (v == null ? '—' : `${(+v).toFixed(1)}%`);
const pts = (a, b) => (a == null || b == null ? '—' : `${a - b > 0 ? '+' : a - b < 0 ? '−' : ''}${Math.abs(a - b).toFixed(1)} pts`);
const month = (iso) => new Date(iso + 'T00:00:00Z').toLocaleDateString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' });
const ord = (n) => n + (['th', 'st', 'nd', 'rd'][n % 10 > 3 || [11, 12, 13].includes(n % 100) ? 0 : n % 10]);
const SOURCE = 'Source: US Bureau of Labor Statistics, Local Area Unemployment Statistics (states, seasonally adjusted) and Current Population Survey (national rate), via FRED. State figures for a month are released about two weeks after the national jobs report and are revised each year.';
const unavailable = (t, path) => html(page({ title: `${t} | ${SITE_NAME}`, description: '', path, body: `<h1>${e(t)}</h1><p class="note">This page is temporarily unavailable.</p>` }), { status: 503, maxAge: 0 });

function parse(d) {
  const all = d.states || [];
  const us = all.find((x) => x.id === 'UNRATE') || {};
  const states = all.filter((x) => x.id !== 'UNRATE').map((x) => ({ ...x, st: x.id.slice(0, 2) })).filter((x) => STATES[x.st]).sort((a, b) => b.value - a.value);
  return { us, states };
}

// GET /unemployment-rate-by-state
export async function onRequestGet({ env, request }) {
  const url = new URL(request.url);
  let d;
  try { d = await rpc(env, 'tt_unemployment'); } catch (err) { return unavailable('Unemployment rate by state', '/unemployment-rate-by-state'); }
  const { us, states } = parse(d);
  const date = states[0] && states[0].date;
  const hi = states.slice(0, 3), lo = states.slice(-3).reverse();
  const rising = states.filter((x) => x.year_ago != null && x.value > x.year_ago).length;
  const lede = `The US unemployment rate was ${p1(us.value)} in ${us.date ? month(us.date) : ''}. Among states in ${date ? month(date) : ''}, unemployment was highest in ${hi.map((x) => `${STATES[x.st]} (${p1(x.value)})`).join(', ')} and lowest in ${lo.map((x) => `${STATES[x.st]} (${p1(x.value)})`).join(', ')}. It was higher than a year earlier in ${rising} of 51 states and DC.`;
  const rows = states.map((x, i) => `<tr><td class="num">${i + 1}</td><td><a href="/unemployment-rate/${stateSlug(x.st)}">${e(STATES[x.st])}</a></td><td class="num"><strong>${p1(x.value)}</strong></td><td class="num">${pts(x.value, x.month_ago)}</td><td class="num">${pts(x.value, x.year_ago)}</td><td class="num">${p1(x.peak2020)}</td><td class="num">${x.low ? `${p1(x.low[1])} (${new Date(x.low[0] + 'T00:00:00Z').getUTCFullYear()})` : '—'}</td></tr>`).join('');
  const faq = [
    ['Which state has the highest unemployment rate?', `${STATES[hi[0].st]}, at ${p1(hi[0].value)} in ${month(hi[0].date)}.`],
    ['Which state has the lowest unemployment rate?', `${STATES[lo[0].st]}, at ${p1(lo[0].value)}.`],
    ['What is the current US unemployment rate?', `${p1(us.value)} in ${us.date ? month(us.date) : ''}, ${pts(us.value, us.year_ago)} from a year earlier. The record low since 2000 was ${us.low ? p1(us.low[1]) : '—'}.`],
  ];
  const ld = { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) };
  const body = `<h1>Unemployment rate by state (${date ? month(date) : ''})</h1>
<p class="lede">${e(lede)}</p>
<div class="stat-row">
<div class="stat"><div class="stat-label">US unemployment rate</div><div class="stat-value">${p1(us.value)}</div><div class="stat-sub">${us.date ? month(us.date) : ''}</div></div>
<div class="stat"><div class="stat-label">1 year ago</div><div class="stat-value">${p1(us.year_ago)}</div></div>
<div class="stat"><div class="stat-label">2020 peak</div><div class="stat-value">${p1(us.peak2020)}</div></div>
</div>
${stateMap(Object.fromEntries(states.map((x) => [x.st, +x.value])), { title: `Unemployment rate by state, ${date ? month(date) : ''}`, fmt: (v) => `${v.toFixed(1)}%`, link: (st, slug) => `/unemployment-rate/${slug(st)}` })}
<h2 id="states">State unemployment rates</h2>
<div class="table-wrap"><table><thead><tr><th class="num">Rank</th><th>State</th><th class="num">Rate</th><th class="num">1 month</th><th class="num">1 year</th><th class="num">2020 peak</th><th class="num">Low since 2000</th></tr></thead><tbody>${rows}</tbody></table></div>
<h2 id="faq">Questions</h2>
<div class="faq">${faq.map(([q, a]) => `<h3>${e(q)}</h3><p>${e(a)}</p>`).join('')}</div>
<p>Related: <a href="/indicator/UNRATE">US unemployment rate history</a> · <a href="/minimum-wage">minimum wage by state</a> · <a href="/paycheck-calculator">paycheck calculator</a></p>
<p class="note">${e(SOURCE)}</p>`;
  return html(page({
    title: `Unemployment Rate by State (${date ? month(date) : ''}): Highest and Lowest | ${SITE_NAME}`,
    description: `Unemployment rates for all 50 states and DC from the BLS, ranked, with monthly and yearly changes, the 2020 peak and lows since 2000.`,
    canonical: `${url.origin}/unemployment-rate-by-state`, path: '/unemployment-rate-by-state', body, jsonld: ld,
  }), { maxAge: 21600 });
}

// GET /unemployment-rate/:state
export async function state({ env, params, request }) {
  const url = new URL(request.url);
  const st = fromSlug[String(params.state || '').toLowerCase()];
  if (!st) return html(page({ title: `Not found | ${SITE_NAME}`, description: '', noindex: true, body: '<h1>State not found</h1><p><a href="/unemployment-rate-by-state">Unemployment by state</a></p>' }), { status: 404, maxAge: 3600 });
  if (params.state !== stateSlug(st)) return Response.redirect(`${url.origin}/unemployment-rate/${stateSlug(st)}`, 301);
  let d;
  try { d = await rpc(env, 'tt_unemployment', { p_st: st }); } catch (err) { return unavailable('Unemployment rate', '/unemployment-rate-by-state'); }
  const { us, states } = parse(d);
  const x = states.find((s) => s.st === st);
  if (!x) return unavailable('Unemployment rate', '/unemployment-rate-by-state');
  const name = STATES[st], rank = states.findIndex((s) => s.st === st) + 1;
  const cmp = x.value > us.value + 0.2 ? 'above' : x.value < us.value - 0.2 ? 'below' : 'close to';
  const lede = `${name}’s unemployment rate was ${p1(x.value)} in ${month(x.date)}, ${cmp} the national rate of ${p1(us.value)} and the ${ord(rank)} highest of 51 states and DC. ${x.year_ago == null ? '' : x.value === x.year_ago ? 'It is unchanged from a year earlier.' : `It is ${x.value > x.year_ago ? 'up' : 'down'} ${Math.abs(x.value - x.year_ago).toFixed(1)} percentage points from a year earlier.`} The rate peaked at ${p1(x.peak2020)} in 2020 and hit a low of ${x.low ? p1(x.low[1]) : '—'} ${x.low ? `in ${month(x.low[0])}` : ''}.`;
  const h = d.hist || {};
  const chart = lineChart([{ name, points: h.st || [] }, { name: 'United States', points: h.us || [] }], { label: `${name} and US unemployment rate since 2000` });
  const faq = [[`What is the unemployment rate in ${name}?`, `${p1(x.value)} in ${month(x.date)} (seasonally adjusted), according to the Bureau of Labor Statistics.`], [`Is unemployment rising in ${name}?`, x.year_ago == null ? 'Year-earlier data are not available.' : x.value > x.year_ago ? `Yes. It is up ${(x.value - x.year_ago).toFixed(1)} percentage points from a year earlier.` : x.value < x.year_ago ? `No. It is down ${(x.year_ago - x.value).toFixed(1)} percentage points from a year earlier.` : 'It is unchanged from a year earlier.']];
  const ld = { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) };
  const body = `<p class="crumbs"><a href="/unemployment-rate-by-state">Unemployment by state</a></p>
<h1>${e(name)} unemployment rate: ${p1(x.value)} (${month(x.date)})</h1>
<p class="lede">${e(lede)}</p>
<div class="stat-row">
<div class="stat"><div class="stat-label">${e(name)}</div><div class="stat-value">${p1(x.value)}</div><div class="stat-sub">${ord(rank)} highest</div></div>
<div class="stat"><div class="stat-label">United States</div><div class="stat-value">${p1(us.value)}</div></div>
<div class="stat"><div class="stat-label">Average since 2000</div><div class="stat-value">${p1(x.avg)}</div></div>
</div>
<h2 id="history">${e(name)} vs. US since 2000</h2>
${chart}
<h2 id="faq">Questions</h2>
<div class="faq">${faq.map(([q, a]) => `<h3>${e(q)}</h3><p>${e(a)}</p>`).join('')}</div>
<p>Related: <a href="/paycheck-calculator/${stateSlug(st)}">${e(name)} paycheck calculator</a> · <a href="/rent-prices/${stateSlug(st)}">${e(name)} rent</a> · <a href="/minimum-wage">minimum wage by state</a></p>
<p class="note">${e(SOURCE)}</p>`;
  return html(page({
    title: `${name} Unemployment Rate: ${p1(x.value)} (${month(x.date)}) | ${SITE_NAME}`,
    description: `${name}’s unemployment rate is ${p1(x.value)} (${month(x.date)}) vs. ${p1(us.value)} nationally. History since 2000, the 2020 peak and record lows.`,
    canonical: `${url.origin}/unemployment-rate/${stateSlug(st)}`, path: '/unemployment-rate-by-state', body, jsonld: ld,
    crumbs: [['Home', '/'], ['Unemployment by state', '/unemployment-rate-by-state'], [name, `/unemployment-rate/${stateSlug(st)}`]],
  }), { maxAge: 21600 });
}
