import { rpc, escapeHtml as e } from './_lib.js';
import { page, html, SITE_NAME } from './_layout.js';
import { lineChart } from './_svg.js';

const usd = (v) => (v == null ? '—' : `$${(+v).toFixed(2)}`);
const pct = (a, b) => (a == null || b == null ? '—' : `${a >= b ? '+' : '−'}${Math.abs((a / b - 1) * 100).toFixed(1)}%`);
const day = (iso) => (iso ? new Date(iso + 'T00:00:00Z').toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' }) : '');
const ITEMS = [['DCOILWTICO', 'WTI crude oil (Cushing, Oklahoma)', 'barrel'], ['DCOILBRENTEU', 'Brent crude oil (Europe)', 'barrel'], ['DHHNGSP', 'Henry Hub natural gas', 'million Btu'], ['GASREGW', 'US regular gasoline, retail', 'gallon'], ['GASDESW', 'US diesel, retail', 'gallon']];

// GET /oil-prices
export async function onRequestGet({ env, request }) {
  const url = new URL(request.url);
  let d;
  try { d = await rpc(env, 'tt_energy'); } catch (err) {
    return html(page({ title: `Oil prices | ${SITE_NAME}`, description: '', path: '/oil-prices', body: '<h1>Oil prices</h1><p class="note">This page is temporarily unavailable.</p>' }), { status: 503, maxAge: 0 });
  }
  const L = d.latest || {}, w = L.DCOILWTICO || {}, b = L.DCOILBRENTEU || {}, g = L.DHHNGSP || {};
  const lede = `West Texas Intermediate crude oil closed at ${usd(w.value)} a barrel on ${day(w.date)}, ${pct(w.value, w.month_ago)} from a month earlier and ${pct(w.value, w.year_ago)} from a year ago, according to the Energy Information Administration. Brent, the international benchmark, was ${usd(b.value)}, and Henry Hub natural gas was ${usd(g.value)} per million Btu. WTI’s record close was ${usd(w.ath && w.ath[1])} on ${day(w.ath && w.ath[0])}.`;
  const rows = ITEMS.map(([id, n, u]) => { const x = L[id] || {}; return `<tr><td>${e(n)}</td><td class="num"><strong>${usd(x.value)}</strong></td><td>per ${u}</td><td class="num">${pct(x.value, x.week_ago)}</td><td class="num">${pct(x.value, x.month_ago)}</td><td class="num">${pct(x.value, x.year_ago)}</td><td class="num">${usd(x.lo1y)} – ${usd(x.hi1y)}</td><td>${day(x.date)}</td></tr>`; }).join('');
  const D = d.daily || {}, M = d.monthly || {};
  const c1 = lineChart([{ name: 'WTI', points: D.DCOILWTICO || [] }, { name: 'Brent', points: D.DCOILBRENTEU || [] }], { unit: '', decimals: 0, label: 'Crude oil prices over the past year, dollars per barrel' });
  const c2 = lineChart([{ name: 'WTI, monthly average', points: M.DCOILWTICO || [] }, { name: 'Brent, monthly average', points: M.DCOILBRENTEU || [] }], { unit: '', decimals: 0, label: 'Crude oil prices since 2000, dollars per barrel' });
  const c3 = lineChart([{ name: 'Henry Hub, daily', points: D.DHHNGSP || [] }], { unit: '', decimals: 2, label: 'Natural gas spot price over the past year, dollars per million Btu' });
  const spread = w.value != null && b.value != null ? b.value - w.value : null;
  const faq = [
    ['What is the price of oil today?', `WTI crude was ${usd(w.value)} a barrel and Brent ${usd(b.value)} at the latest close (${day(w.date)}). Oil trades around the clock, so live futures prices can differ from these daily spot closes.`],
    ['What is the difference between WTI and Brent?', `WTI is light, sweet US crude priced at Cushing, Oklahoma; Brent is North Sea crude that sets prices for most of the world’s oil. Brent ${spread != null ? `is ${usd(Math.abs(spread))} ${spread >= 0 ? 'above' : 'below'} WTI` : 'usually trades above WTI'} because of transport costs and global demand.`],
    ['How do oil prices affect gas prices?', 'Crude oil is the biggest part of what you pay at the pump, typically around half, along with refining costs, distribution and marketing, and federal and state taxes. Pump prices usually follow crude with a lag of a few weeks.'],
  ];
  const ld = { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) };
  const body = `<h1>Oil price today: WTI ${usd(w.value)}, Brent ${usd(b.value)}</h1>
<p class="lede">${e(lede)}</p>
<div class="table-wrap"><table><thead><tr><th>Commodity</th><th class="num">Price</th><th>Unit</th><th class="num">1 week</th><th class="num">1 month</th><th class="num">1 year</th><th class="num">52-week range</th><th>As of</th></tr></thead><tbody>${rows}</tbody></table></div>
<h2 id="year">Crude oil over the past year</h2>
${c1}
<h2 id="history">Crude oil since 2000</h2>
${c2}
<h2 id="gas">Natural gas</h2>
${c3}
<h2 id="faq">Questions</h2>
<div class="faq">${faq.map(([q, a]) => `<h3>${e(q)}</h3><p>${e(a)}</p>`).join('')}</div>
<p>Related: <a href="/gas-prices">gas prices at the pump</a> · <a href="/electricity-rates">electricity rates</a> · <a href="/inflation-rate">inflation</a></p>
<p class="note">Source: US Energy Information Administration spot prices (WTI Cushing, Brent Europe, Henry Hub natural gas) and weekly retail gasoline and diesel prices, via FRED. Spot prices are daily closes published with a lag of a few business days.</p>`;
  return html(page({
    title: `Oil Price Today: WTI ${usd(w.value)}, Brent ${usd(b.value)} (${day(w.date)}) | ${SITE_NAME}`,
    description: `Crude oil prices from the EIA: WTI ${usd(w.value)} and Brent ${usd(b.value)} a barrel, natural gas, gasoline and diesel, with one-year and long-term charts.`,
    canonical: `${url.origin}/oil-prices`, path: '/oil-prices', body, jsonld: ld,
  }), { maxAge: 3600 });
}
