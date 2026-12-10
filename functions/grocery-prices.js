import { rpc, escapeHtml as e } from './_lib.js';
import { page, html, SITE_NAME } from './_layout.js';
import { lineChart } from './_svg.js';

const usd = (v) => (v == null ? '—' : `$${(+v).toFixed(2)}`);
const pct = (a, b) => (a == null || b == null || !+b ? null : (a / b - 1) * 100);
const fmt = (v) => (v == null ? '—' : `${v >= 0 ? '+' : '−'}${Math.abs(v).toFixed(1)}%`);
const month = (iso) => new Date(iso + 'T00:00:00Z').toLocaleDateString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' });
const short = (n) => n.split(',')[0];
const unit = (n) => (n.match(/per (.+)$/) || [, ''])[1];
// A typical basket, in units of each item, for the "basket" total.
const BASKET = { 'Eggs, grade A large, per dozen': 1, 'Milk, whole, per gallon': 1, 'Bread, white, pan, per lb': 1, 'Ground beef, 100% beef, per lb': 1, 'Chicken breast, boneless, per lb': 2, 'Bananas, per lb': 2, 'Coffee, 100% ground roast, per lb': 1, 'Cheddar cheese, natural, per lb': 1, 'Potatoes, white, per lb': 3, 'Bacon, sliced, per lb': 1 };

// GET /grocery-prices
export async function onRequestGet({ env, request }) {
  const url = new URL(request.url);
  let d;
  try { d = await rpc(env, 'tt_groceries'); } catch (err) {
    return html(page({ title: `Grocery prices | ${SITE_NAME}`, description: '', path: '/grocery-prices', body: '<h1>Grocery prices</h1><p class="note">This page is temporarily unavailable.</p>' }), { status: 503, maxAge: 0 });
  }
  const items = (d.items || []).filter((x) => x.value != null);
  const date = items.reduce((a, x) => (x.date > a ? x.date : a), '');
  const ranked = items.map((x) => ({ ...x, y: pct(x.value, x.year_ago), p: pct(x.value, x.pre) })).sort((a, b) => (b.y ?? -999) - (a.y ?? -999));
  const up = ranked.filter((x) => x.y != null && x.y > 0);
  const down = ranked.filter((x) => x.y != null && x.y < 0).reverse();
  const basketItems = items.filter((x) => BASKET[x.name]);
  const bNow = basketItems.reduce((a, x) => a + x.value * BASKET[x.name], 0);
  const bYr = basketItems.every((x) => x.year_ago != null) ? basketItems.reduce((a, x) => a + x.year_ago * BASKET[x.name], 0) : null;
  const bPre = basketItems.every((x) => x.pre != null) ? basketItems.reduce((a, x) => a + x.pre * BASKET[x.name], 0) : null;
  const eggs = items.find((x) => x.name.startsWith('Eggs'));
  const lede = `${up.length ? `The biggest price increases over the past year were for ${up.slice(0, 3).map((x) => `${short(x.name).toLowerCase()} (${fmt(x.y)})`).join(', ')}` : 'No tracked item rose in price over the past year'}${down.length ? `, while ${down.slice(0, 2).map((x) => `${short(x.name).toLowerCase()} (${fmt(x.y)})`).join(' and ')} got cheaper` : ''}, according to Bureau of Labor Statistics average prices for ${date ? month(date) : ''}.${eggs ? ` A dozen eggs averaged ${usd(eggs.value)}.` : ''}`;
  const rows = ranked.map((x) => `<tr><td>${e(short(x.name))}</td><td>${e(unit(x.name))}</td><td class="num"><strong>${usd(x.value)}</strong></td><td class="num">${fmt(pct(x.value, x.month_ago))}</td><td class="num">${fmt(x.y)}</td><td class="num">${fmt(x.p)}</td><td class="num">${x.peak ? `${usd(x.peak[1])} (${month(x.peak[0])})` : '—'}</td></tr>`).join('');
  const charts = ['Eggs', 'Ground beef', 'Coffee', 'Milk'].map((k) => items.find((x) => x.name.startsWith(k))).filter(Boolean).map((x) => `<h3>${e(short(x.name))} (${e(unit(x.name))})</h3>${lineChart([{ name: short(x.name), points: x.hist || [] }], { unit: '$', decimals: 2, label: `Average price of ${short(x.name).toLowerCase()} since 2016` })}`).join('');
  const faq = [
    ['How much do eggs cost right now?', eggs ? `${usd(eggs.value)} a dozen for grade A large eggs in ${month(eggs.date)}, the BLS national average, ${fmt(pct(eggs.value, eggs.year_ago))} from a year earlier. The peak since 2019 was ${usd(eggs.peak && eggs.peak[1])} in ${eggs.peak ? month(eggs.peak[0]) : ''}.` : ''],
    ['Are grocery prices going down?', `Over the past year ${up.length} of ${ranked.length} tracked items rose in price and ${down.length} fell. Compared with January 2020, before the pandemic, this basket costs ${bPre ? fmt(pct(bNow, bPre)) : 'more'}.`],
    ['Where do these prices come from?', 'The Bureau of Labor Statistics collects prices for specific items in stores in about 75 urban areas each month for the Consumer Price Index and publishes national average prices. They are averages across stores and brands, so your local prices will differ.'],
  ].filter(([, a]) => a);
  const ld = { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) };
  const body = `<h1>Grocery prices: what eggs, milk, beef and coffee cost now (${date ? month(date) : ''})</h1>
<p class="lede">${e(lede)}</p>
${bNow ? `<div class="stat-row">
<div class="stat"><div class="stat-label">10-item basket</div><div class="stat-value">${usd(bNow)}</div><div class="stat-sub">${date ? month(date) : ''}</div></div>
<div class="stat"><div class="stat-label">vs. a year ago</div><div class="stat-value">${bYr ? fmt(pct(bNow, bYr)) : '—'}</div><div class="stat-sub">${bYr ? usd(bYr) : ''}</div></div>
<div class="stat"><div class="stat-label">vs. January 2020</div><div class="stat-value">${bPre ? fmt(pct(bNow, bPre)) : '—'}</div><div class="stat-sub">${bPre ? usd(bPre) : ''}</div></div>
</div>
<p class="note">The basket: a dozen eggs, a gallon of milk, a pound each of bread, ground beef, coffee, cheddar and bacon, two pounds each of chicken breast and bananas, and three pounds of potatoes.</p>` : ''}
<h2 id="prices">Average US grocery prices</h2>
<div class="table-wrap"><table><thead><tr><th>Item</th><th>Unit</th><th class="num">Price</th><th class="num">1 month</th><th class="num">1 year</th><th class="num">Since Jan. 2020</th><th class="num">High since 2019</th></tr></thead><tbody>${rows}</tbody></table></div>
<h2 id="charts">Price history since 2016</h2>
${charts}
<h2 id="faq">Questions</h2>
<div class="faq">${faq.map(([q, a]) => `<h3>${e(q)}</h3><p>${e(a)}</p>`).join('')}</div>
<p>Related: <a href="/inflation-rate">inflation rate</a> · <a href="/gas-prices">gas prices</a> · <a href="/cost-of-living">cost of living by city</a></p>
<p class="note">Source: US Bureau of Labor Statistics, Consumer Price Index average price data (US city average, not seasonally adjusted), via FRED. Prices are updated monthly with the CPI release. October 2025 prices were not collected because of the federal government shutdown, so year-earlier comparisons for late 2026 may use the nearest earlier month.</p>`;
  return html(page({
    title: `Grocery Prices Now (${date ? month(date) : ''}): Eggs, Milk, Beef and Coffee | ${SITE_NAME}`,
    description: `Average US prices for eggs, milk, bread, beef, chicken, coffee and more from the BLS, with one-year and since-2020 changes and price history.`,
    canonical: `${url.origin}/grocery-prices`, path: '/grocery-prices', body, jsonld: ld,
  }), { maxAge: 21600 });
}
