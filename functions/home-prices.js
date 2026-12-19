import { stateMap } from './_map.js';
import { rpc, escapeHtml as e } from './_lib.js';
import { page, html, SITE_NAME } from './_layout.js';
import { lineChart } from './_svg.js';
import { estimator, metrosInState } from './home-metro.js';

export const STATES = { AL: 'Alabama', AK: 'Alaska', AZ: 'Arizona', AR: 'Arkansas', CA: 'California', CO: 'Colorado', CT: 'Connecticut', DE: 'Delaware', DC: 'District of Columbia', FL: 'Florida', GA: 'Georgia', HI: 'Hawaii', ID: 'Idaho', IL: 'Illinois', IN: 'Indiana', IA: 'Iowa', KS: 'Kansas', KY: 'Kentucky', LA: 'Louisiana', ME: 'Maine', MD: 'Maryland', MA: 'Massachusetts', MI: 'Michigan', MN: 'Minnesota', MS: 'Mississippi', MO: 'Missouri', MT: 'Montana', NE: 'Nebraska', NV: 'Nevada', NH: 'New Hampshire', NJ: 'New Jersey', NM: 'New Mexico', NY: 'New York', NC: 'North Carolina', ND: 'North Dakota', OH: 'Ohio', OK: 'Oklahoma', OR: 'Oregon', PA: 'Pennsylvania', RI: 'Rhode Island', SC: 'South Carolina', SD: 'South Dakota', TN: 'Tennessee', TX: 'Texas', UT: 'Utah', VT: 'Vermont', VA: 'Virginia', WA: 'Washington', WV: 'West Virginia', WI: 'Wisconsin', WY: 'Wyoming' };
export const stateSlug = (st) => STATES[st].toLowerCase().replace(/ /g, '-');
const fromSlug = Object.fromEntries(Object.keys(STATES).map((k) => [stateSlug(k), k]));
const pct = (v) => (v == null ? '—' : `${v > 0 ? '+' : ''}${Math.abs(v) >= 100 ? Math.round(v) : (+v).toFixed(1)}%`);
const qtr = (iso) => `Q${Math.floor((+iso.slice(5, 7) - 1) / 3) + 1} ${iso.slice(0, 4)}`;
const SOURCE = 'Source: Federal Housing Finance Agency (FHFA) All-Transactions House Price Index, quarterly, via FRED. The index follows repeat sales and refinance appraisals of the same single-family homes, so it measures price changes, not price levels. Figures are not seasonally adjusted.';

// GET /home-prices — how home prices have changed in every state.
export async function onRequestGet({ env, request }) {
  const url = new URL(request.url);
  let x;
  try { x = await rpc(env, 'tt_home_prices'); } catch (err) {
    return html(page({ title: `Home prices by state | ${SITE_NAME}`, description: '', path: '/home-prices', body: '<h1>Home prices by state</h1><p class="note">This page is temporarily unavailable.</p>' }), { status: 503, maxAge: 0 });
  }
  const states = (x.states || []).filter((s) => STATES[s.st]).sort((a, b) => b.chg1 - a.chg1);
  const date = states[0] && states[0].date;
  const falling = states.filter((s) => s.chg1 < 0).length;
  const lede = `Home prices rose fastest over the past year in ${states.slice(0, 3).map((s) => `${STATES[s.st]} (${pct(s.chg1)})`).join(', ')}, according to the FHFA’s ${date ? qtr(date) : ''} index. ${falling ? `They fell in ${falling} state${falling === 1 ? '' : 's'}, led by ${STATES[states[states.length - 1].st]} (${pct(states[states.length - 1].chg1)}).` : 'No state saw prices fall.'}`;
  const rows = states.map((s) => `<tr><td><a href="/home-prices/${stateSlug(s.st)}">${e(STATES[s.st])}</a></td><td class="num${s.chg1 < 0 ? ' down' : ''}">${pct(s.chg1)}</td><td class="num">${pct(s.chg5)}</td><td class="num">${pct(s.chg10)}</td><td class="num">${pct(s.since2000)}</td></tr>`).join('');
  const body = `<h1>Home prices by state: how much values have changed</h1>
<p class="lede">${e(lede)}</p>
<p><a class="btn" href="/calculators/home-equity">How much equity do I have?</a> <a href="/home-prices/metro">Home prices by metro area</a> · <a href="/housing-market">Housing starts and new home sales</a></p>
${stateMap(Object.fromEntries(states.map((s) => [s.st, +s.chg1])), { title: 'Home price change over the past year, by state (FHFA)', fmt: (v) => `${v >= 0 ? '+' : ''}${v.toFixed(1)}%`, link: (st, slug) => `/home-prices/${slug(st)}` })}
<div class="table-wrap"><table><thead><tr><th>State</th><th class="num">1 year</th><th class="num">5 years</th><th class="num">10 years</th><th class="num">Since 2000</th></tr></thead><tbody>${rows}</tbody></table></div>
<p class="note">${SOURCE} Latest data: ${date ? qtr(date) : '—'}. See also <a href="/mortgage-rates">mortgage rates</a>.</p>`;
  return html(page({
    title: `Home Prices by State: 1-Year, 5-Year and 10-Year Change (${date ? qtr(date) : ''}) | ${SITE_NAME}`,
    description: 'How much home prices have risen or fallen in every US state over 1, 5 and 10 years and since 2000, from the FHFA house price index.',
    canonical: `${url.origin}/home-prices`, path: '/home-prices', body,
  }), { maxAge: 86400 });
}

// GET /home-prices/:state
export async function state({ env, params, request }) {
  const url = new URL(request.url);
  const st = fromSlug[String(params.state || '').toLowerCase()];
  if (!st) return html(page({ title: `Not found | ${SITE_NAME}`, description: '', noindex: true, body: '<h1>State not found</h1><p><a href="/home-prices">Home prices by state</a></p>' }), { status: 404, maxAge: 3600 });
  if (params.state !== stateSlug(st)) return Response.redirect(`${url.origin}/home-prices/${stateSlug(st)}`, 301);
  let d, all;
  try { [d, all] = await Promise.all([rpc(env, 'tt_home_price_state', { p_st: st }), rpc(env, 'tt_home_prices')]); } catch (err) {
    return html(page({ title: SITE_NAME, description: '', body: '<p class="note">This page is temporarily unavailable.</p>' }), { status: 503, maxAge: 0 });
  }
  const pts = d.points || [];
  const last = pts[pts.length - 1];
  const s = (all.states || []).find((z) => z.st === st) || {};
  const rank = [...(all.states || [])].filter((z) => STATES[z.st]).sort((a, b) => b.chg1 - a.chg1).findIndex((z) => z.st === st) + 1;
  const name = STATES[st];
  const metros = metrosInState(st);
  const annual = (all.annual || {})[st] || {};
  const yrs = Object.keys(annual).map(Number).sort((a, b) => b - a);
  const nowV = +last[1];
  const peak = pts.reduce((a, p) => (+p[1] > +a[1] ? p : a), pts[0]);
  const fromPeak = (nowV / +peak[1] - 1) * 100;
  const buyRows = [1, 2, 3, 5, 10, 15, 20, 25, 30].map((n) => yrs[0] - n).filter((y) => annual[y]).map((y) => {
    const m = nowV / annual[y];
    const v = 300000 * m;
    return `<tr><td>${y}</td><td class="num">${pct((m - 1) * 100)}</td><td class="num">${v >= 1e6 ? `$${(v / 1e6).toFixed(2)}M` : `$${Math.round(v / 1000)}K`}</td></tr>`;
  }).join('');
  const lede = `Home prices in ${name} ${s.chg1 >= 0 ? 'rose' : 'fell'} ${Math.abs(s.chg1).toFixed(1)}% over the year to ${qtr(last[0])}, the ${rank}${['th', 'st', 'nd', 'rd'][rank % 10 > 3 || [11, 12, 13].includes(rank % 100) ? 0 : rank % 10]} fastest of 51 states and DC, according to the FHFA. Over five years they are ${pct(s.chg5)}, and since 2000 ${pct(s.since2000)}.` + (fromPeak < -1 ? ` Prices are ${Math.abs(fromPeak).toFixed(1)}% below their peak in ${qtr(peak[0])}.` : ' Prices are at or near a record high.');
  const chart = lineChart([{ name, points: pts.map(([dd, v]) => [dd, +v / +pts.find((p) => p[0] >= '2000-01-01')[1] * 100]).filter((p) => p[0] >= '2000-01-01') }, { name: 'United States', points: (d.us || []).filter((p) => p[0] >= '2000-01-01').map(([dd, v]) => [dd, +v / +(d.us.find((p) => p[0] >= '2000-01-01') || [0, v])[1] * 100]) }], { unit: '', decimals: 0, label: `${name} and US home prices, 2000 = 100` });
  const faq = [
    [`Are home prices going up in ${name}?`, s.chg1 >= 0 ? `Yes. They rose ${Math.abs(s.chg1).toFixed(1)}% over the latest 12 months of FHFA data (${qtr(last[0])}).` : `No. They fell ${Math.abs(s.chg1).toFixed(1)}% over the latest 12 months of FHFA data (${qtr(last[0])}).`],
    [`How much has my ${name} home gone up in value?`, `A home bought in ${yrs[5]} for $300,000 would be worth about $${Math.round(300000 * nowV / annual[yrs[5]] / 1000)}K today if it tracked the state index. Individual homes vary; use the home equity calculator with your own numbers.`],
  ];
  const ld = { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) };
  const body = `<p class="crumbs"><a href="/home-prices">Home prices by state</a></p>
<h1>${e(name)} home prices: ${e(pct(s.chg1))} in the past year</h1>
<p class="lede">${e(lede)}</p>
<div class="stat-row">
<div class="stat"><div class="stat-label">1 year</div><div class="stat-value">${pct(s.chg1)}</div><div class="stat-sub">rank ${rank} of 51</div></div>
<div class="stat"><div class="stat-label">5 years</div><div class="stat-value">${pct(s.chg5)}</div></div>
<div class="stat"><div class="stat-label">10 years</div><div class="stat-value">${pct(s.chg10)}</div></div>
<div class="stat"><div class="stat-label">Since 2000</div><div class="stat-value">${pct(s.since2000)}</div></div>
</div>
${estimator({ id: 'hv', name, annual: Object.fromEntries(yrs.filter((y) => y >= 1991).map((y) => [y, annual[y]])), latest: nowV, latestLabel: qtr(last[0]) })}
<h2 id="trend">${e(name)} vs. US home prices since 2000</h2>
${chart}
<h2 id="by-year">What a home bought in each year is worth now</h2>
<p class="note">Change in the ${e(name)} index from the year’s average to ${qtr(last[0])}, and what a $300,000 purchase would be worth if it followed the index.</p>
<div class="table-wrap"><table class="narrow-table"><thead><tr><th>Bought in</th><th class="num">Change</th><th class="num">$300K home today</th></tr></thead><tbody>${buyRows}</tbody></table></div>
<h2 id="quarters">Recent quarters</h2>
<div class="table-wrap"><table class="narrow-table"><thead><tr><th>Quarter</th><th class="num">vs. prior quarter</th><th class="num">vs. a year earlier</th></tr></thead><tbody>${pts.slice(-9).reverse().map(([dd, v], i, arr) => { const ya = pts[pts.length - 1 - i - 4]; return `<tr><td>${qtr(dd)}</td><td class="num">${arr[i + 1] ? pct((+v / +arr[i + 1][1] - 1) * 100) : '—'}</td><td class="num">${ya ? pct((+v / +ya[1] - 1) * 100) : '—'}</td></tr>`; }).join('')}</tbody></table></div>
${metros.length ? `<h2 id="metros">Home prices in ${e(name)} metro areas</h2><div class="table-wrap"><table class="narrow-table"><thead><tr><th>Metro area</th><th class="num">1 year</th><th class="num">5 years</th></tr></thead><tbody>${metros.map((z) => `<tr><td><a href="/home-prices/metro/${z.slug}">${e(z.name)}</a></td><td class="num">${pct(z.chg1)}</td><td class="num">${pct(z.chg5)}</td></tr>`).join('')}</tbody></table></div>` : ''}
<p><a class="btn" href="/calculators/home-equity?state=${st}">Estimate your home equity in ${e(name)}</a></p>
<h2 id="faq">Questions</h2>
<div class="faq">${faq.map(([q, a]) => `<h3>${e(q)}</h3><p>${e(a)}</p>`).join('')}</div>
<p class="note">${SOURCE}</p>`;
  return html(page({
    title: `${name} Home Prices: ${pct(s.chg1)} in a Year, ${pct(s.chg5)} in 5 Years (${qtr(last[0])}) | ${SITE_NAME}`,
    description: `${name} home prices changed ${pct(s.chg1)} over the past year and ${pct(s.chg5)} over five years (FHFA). What a home bought in any year is worth now.`,
    canonical: `${url.origin}/home-prices/${stateSlug(st)}`, path: '/home-prices', body, jsonld: ld,
    crumbs: [['Home', '/'], ['Home prices', '/home-prices'], [name, `/home-prices/${stateSlug(st)}`]],
  }), { maxAge: 86400 });
}
