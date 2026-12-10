import { rpc, escapeHtml as e } from './_lib.js';
import { page, html, SITE_NAME } from './_layout.js';
import { lineChart } from './_svg.js';

// series id -> [currency code, currency name, inverted (series quotes USD per unit)]
export const CCY = {
  DEXKOUS: ['KRW', 'South Korean won', false], DEXJPUS: ['JPY', 'Japanese yen', false], DEXUSEU: ['EUR', 'euro', true], DEXUSUK: ['GBP', 'British pound', true],
  DEXCAUS: ['CAD', 'Canadian dollar', false], DEXMXUS: ['MXN', 'Mexican peso', false], DEXCHUS: ['CNY', 'Chinese yuan', false], DEXINUS: ['INR', 'Indian rupee', false],
  DEXSZUS: ['CHF', 'Swiss franc', false], DEXUSAL: ['AUD', 'Australian dollar', true], DEXBZUS: ['BRL', 'Brazilian real', false], DEXTAUS: ['TWD', 'Taiwan dollar', false],
  DEXSIUS: ['SGD', 'Singapore dollar', false], DEXHKUS: ['HKD', 'Hong Kong dollar', false], DEXTHUS: ['THB', 'Thai baht', false], DEXUSNZ: ['NZD', 'New Zealand dollar', true],
  DEXSFUS: ['ZAR', 'South African rand', false], DEXSDUS: ['SEK', 'Swedish krona', false], DEXNOUS: ['NOK', 'Norwegian krone', false], DEXDNUS: ['DKK', 'Danish krone', false],
};
export const FX_SLUGS = Object.values(CCY).map(([c]) => `usd-to-${c.toLowerCase()}`);
const BY_SLUG = Object.fromEntries(Object.entries(CCY).map(([id, [c]]) => [`usd-to-${c.toLowerCase()}`, id]));
const perUsd = (id, v) => (v == null ? null : CCY[id][2] ? 1 / v : +v);
const dp = (v) => (v >= 100 ? 2 : v >= 10 ? 3 : v >= 0.01 ? 4 : 6);
const fmt = (v) => (v == null ? '—' : (+v).toLocaleString('en-US', { minimumFractionDigits: dp(v), maximumFractionDigits: dp(v) }));
const pct = (a, b) => (a == null || b == null ? '—' : `${a >= b ? '+' : '−'}${Math.abs((a / b - 1) * 100).toFixed(1)}%`);
const day = (iso) => (iso ? new Date(iso + 'T00:00:00Z').toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' }) : '');
const SOURCE = 'Source: Board of Governors of the Federal Reserve System, H.10 Foreign Exchange Rates (noon buying rates in New York for cable transfers), via FRED. Published weekly on Mondays with daily values for the prior week, so the latest rate may be several days old. Banks and money transfer services add a markup; these are reference rates, not rates you can trade at.';
const unavailable = (t) => html(page({ title: `${t} | ${SITE_NAME}`, description: '', path: '/exchange-rates', body: `<h1>${e(t)}</h1><p class="note">This page is temporarily unavailable.</p>` }), { status: 503, maxAge: 0 });

function normalize(r) {
  const id = r.id, f = (v) => perUsd(id, v);
  return { id, code: CCY[id][0], name: CCY[id][1], date: r.date, v: f(r.value), w: f(r.week_ago), m: f(r.month_ago), y: f(r.year_ago), hi: CCY[id][2] ? f(r.lo1y) : f(r.hi1y), lo: CCY[id][2] ? f(r.hi1y) : f(r.lo1y), avg5: f(r.avg5) };
}
function converter(rates, from = 'USD', to = 'KRW') {
  const R = Object.fromEntries([['USD', 1], ...rates.map((r) => [r.code, r.v])]);
  const opts = (sel) => ['USD', ...rates.map((r) => r.code)].map((c) => `<option value="${c}"${c === sel ? ' selected' : ''}>${c}</option>`).join('');
  return `<section class="chart-box" id="calculator">
<div class="controls">
<label>Amount<input id="fx-a" type="number" min="0" step="any" value="100"></label>
<label>From<select id="fx-f">${opts(from)}</select></label>
<label>To<select id="fx-t">${opts(to)}</select></label>
</div>
<div class="calc-result" id="fx-result">—</div>
<p class="note" id="fx-detail"></p>
</section>
<script>
(function () { var R = ${JSON.stringify(R)}; var $ = function (id) { return document.getElementById(id); };
function f(v) { var d = v >= 100 ? 2 : v >= 10 ? 3 : v >= 0.01 ? 4 : 6; return v.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d }); }
function run() { var a = +$('fx-a').value || 0, fr = $('fx-f').value, to = $('fx-t').value, x = R[to] / R[fr]; $('fx-result').textContent = f(a) + ' ' + fr + ' = ' + f(a * x) + ' ' + to; $('fx-detail').textContent = '1 ' + fr + ' = ' + f(x) + ' ' + to + ' · 1 ' + to + ' = ' + f(1 / x) + ' ' + fr + '. Cross rates are calculated through the US dollar.'; }
['fx-a', 'fx-f', 'fx-t'].forEach(function (id) { $(id).addEventListener('input', run); }); run(); })();
</script>`;
}

// Weekly movers, shared with /exchange-rates/weekly and the Monday email.
export function weeklyMovers(raw) {
  return (raw || []).filter((r) => CCY[r.id]).map(normalize).filter((r) => r.v && r.w).map((r) => ({ ...r, wk: (r.v / r.w - 1) * 100, yr: r.y ? (r.v / r.y - 1) * 100 : null })).sort((a, b) => b.wk - a.wk);
}
const sp = (v) => (v == null ? '—' : `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v).toFixed(1)}%`);

// GET /exchange-rates/weekly
export async function weekly({ env, request }) {
  const url = new URL(request.url);
  let d;
  try { d = await rpc(env, 'tt_fx'); } catch (err) { return unavailable('The dollar this week'); }
  const M = weeklyMovers(d.rates);
  if (!M.length) return unavailable('The dollar this week');
  const date = M.reduce((a, r) => (r.date > a ? r.date : a), '');
  const up = M.filter((r) => r.wk > 0.05).length, down = M.filter((r) => r.wk < -0.05).length;
  const krw = M.find((r) => r.code === 'KRW'), eur = M.find((r) => r.code === 'EUR'), jpy = M.find((r) => r.code === 'JPY');
  const lede = `In the week to ${day(date)}, the US dollar ${up > down ? 'strengthened' : up < down ? 'weakened' : 'was mixed'} against most major currencies, rising against ${up} and falling against ${down} of the ${M.length} tracked by the Federal Reserve. It gained the most against the ${M[0].name} (${sp(M[0].wk)}) and lost the most against the ${M[M.length - 1].name} (${sp(M[M.length - 1].wk)}).${[eur, jpy, krw].filter(Boolean).map((r) => ` One dollar bought ${fmt(r.v)} ${r.code} (${sp(r.wk)} on the week).`).join('')}`;
  const rows = M.map((r) => `<tr><td><a href="/exchange-rates/usd-to-${r.code.toLowerCase()}">USD/${r.code}</a></td><td>${e(r.name)}</td><td class="num"><strong>${fmt(r.v)}</strong></td><td class="num">${fmt(r.w)}</td><td class="num${r.wk < 0 ? ' down' : ''}">${sp(r.wk)}</td><td class="num">${sp(r.yr)}</td><td><a href="/send-money-abroad/usd-to-${r.code.toLowerCase()}">Send money</a></td></tr>`).join('');
  const body = `<p class="crumbs"><a href="/exchange-rates">Exchange rates</a></p>
<h1>The dollar this week: ${e(M[0].code)} ${e(sp(M[0].wk))}, ${e(M[M.length - 1].code)} ${e(sp(M[M.length - 1].wk))}</h1>
<p class="lede">${e(lede)}</p>
<p class="note">A plus sign means one dollar buys more of the other currency than a week earlier (the dollar gained).</p>
<div class="table-wrap"><table><thead><tr><th>Pair</th><th>Currency</th><th class="num">Latest</th><th class="num">A week earlier</th><th class="num">1 week</th><th class="num">1 year</th><th></th></tr></thead><tbody>${rows}</tbody></table></div>
<p><a href="/this-week">This week in the economy</a> · <a href="/send-money-abroad">Cost of sending money abroad</a> · <a href="/indicator/DTWEXBGS">Trade-weighted dollar index</a></p>
<p class="note">${e(SOURCE)}</p>`;
  return html(page({
    title: `The Dollar This Week (${day(date)}): Weekly Exchange Rate Changes | ${SITE_NAME}`,
    description: 'How the US dollar moved against 20 currencies over the past week and year, from Federal Reserve data: euro, yen, won, pound, peso and more.',
    canonical: `${url.origin}/exchange-rates/weekly`, path: '/exchange-rates', body,
  }), { maxAge: 3600 });
}

// GET /exchange-rates
export async function onRequestGet({ env, request }) {
  const url = new URL(request.url);
  let d;
  try { d = await rpc(env, 'tt_fx'); } catch (err) { return unavailable('Exchange rates'); }
  const rates = (d.rates || []).filter((r) => CCY[r.id]).map(normalize);
  const date = rates.reduce((a, r) => (r.date > a ? r.date : a), '');
  const strong = rates.filter((r) => r.y).map((r) => ({ ...r, ch: (r.v / r.y - 1) * 100 })).sort((a, b) => b.ch - a.ch);
  const lede = `Exchange rates for the US dollar as of ${day(date)}, from the Federal Reserve. Over the past year the dollar gained the most against the ${strong[0] ? `${strong[0].name} (${strong[0].ch.toFixed(1)}%)` : ''} and lost the most against the ${strong.length ? `${strong[strong.length - 1].name} (${strong[strong.length - 1].ch.toFixed(1)}%)` : ''}.`;
  const rows = rates.sort((a, b) => a.code.localeCompare(b.code)).map((r) => `<tr><td><a href="/exchange-rates/usd-to-${r.code.toLowerCase()}">${r.code}</a></td><td>${e(r.name)}</td><td class="num"><strong>${fmt(r.v)}</strong></td><td class="num">${fmt(1 / r.v)}</td><td class="num">${pct(r.v, r.w)}</td><td class="num">${pct(r.v, r.y)}</td></tr>`).join('');
  const body = `<h1>Dollar exchange rates today</h1>
<p class="lede">${e(lede)}</p>
${converter(rates)}
<h2 id="rates">US dollar exchange rates</h2>
<p class="note">Change columns show the change in the dollar’s value: a plus sign means one dollar buys more of the other currency than before.</p>
<div class="table-wrap"><table><thead><tr><th>Code</th><th>Currency</th><th class="num">Per US dollar</th><th class="num">In US dollars</th><th class="num">1 week</th><th class="num">1 year</th></tr></thead><tbody>${rows}</tbody></table></div>
<p>Related: <a href="/indicator/DTWEXBGS">trade-weighted dollar index</a> · <a href="/inflation-rate">inflation</a> · <a href="/fed-rate">Fed interest rate</a></p>
<p class="note">${e(SOURCE)}</p>`;
  return html(page({
    title: `Dollar Exchange Rates Today (${day(date)}): Currency Converter | ${SITE_NAME}`,
    description: 'US dollar exchange rates against 20 currencies from the Federal Reserve, with a currency converter and weekly and yearly changes.',
    canonical: `${url.origin}/exchange-rates`, path: '/exchange-rates', body,
  }), { maxAge: 3600 });
}

// GET /exchange-rates/:pair
export async function pair({ env, params, request }) {
  const url = new URL(request.url);
  const id = BY_SLUG[String(params.pair || '').toLowerCase()];
  if (!id) return html(page({ title: `Not found | ${SITE_NAME}`, description: '', noindex: true, body: '<h1>Currency not found</h1><p><a href="/exchange-rates">Exchange rates</a></p>' }), { status: 404, maxAge: 3600 });
  let d;
  try { d = await rpc(env, 'tt_fx', { p_id: id }); } catch (err) { return unavailable('Exchange rate'); }
  const rates = (d.rates || []).filter((r) => CCY[r.id]).map(normalize);
  const r = rates.find((x) => x.id === id);
  if (!r) return unavailable('Exchange rate');
  const flip = (pts) => (pts || []).map(([dt, v]) => [dt, perUsd(id, v)]);
  const daily = flip(d.daily), monthly = flip(d.monthly);
  const lede = `One US dollar bought ${fmt(r.v)} ${r.name === 'euro' ? 'euros' : r.code} on ${day(r.date)}, according to the Federal Reserve${r.y ? `, ${r.v >= r.y ? 'up' : 'down'} ${Math.abs((r.v / r.y - 1) * 100).toFixed(1)}% from a year earlier` : ''}. Over the past 12 months the rate ranged from ${fmt(r.lo)} to ${fmt(r.hi)}; the five-year average is ${fmt(r.avg5)}. One ${r.name} is worth $${fmt(1 / r.v)}.`;
  const amounts = [1, 5, 10, 20, 50, 100, 500, 1000, 5000, 10000];
  const t1 = amounts.map((a) => `<tr><td>$${a.toLocaleString('en-US')}</td><td class="num">${fmt(a * r.v)} ${r.code}</td></tr>`).join('');
  const back = (r.v >= 100 ? [1000, 5000, 10000, 50000, 100000, 1000000] : r.v >= 5 ? [10, 50, 100, 500, 1000, 10000] : [1, 5, 10, 50, 100, 1000]);
  const t2 = back.map((a) => `<tr><td>${a.toLocaleString('en-US')} ${r.code}</td><td class="num">$${fmt(a / r.v)}</td></tr>`).join('');
  const c1 = lineChart([{ name: `${r.code} per USD`, points: daily }], { unit: '', decimals: dp(r.v) > 2 ? 3 : 0, label: `${r.code} per US dollar, past year` });
  const c2 = lineChart([{ name: `${r.code} per USD, monthly average`, points: monthly }], { unit: '', decimals: dp(r.v) > 2 ? 2 : 0, label: `${r.code} per US dollar, long-term history` });
  const faq = [
    [`What is the dollar to ${r.name} exchange rate today?`, `$1 = ${fmt(r.v)} ${r.code} on ${day(r.date)} (Federal Reserve noon buying rate in New York).`],
    [`Is the dollar strong against the ${r.name}?`, `The dollar buys ${pct(r.v, r.avg5).replace('+', '')} ${r.v >= r.avg5 ? 'more' : 'less'} ${r.code} than its five-year average of ${fmt(r.avg5)}.`],
    ['Why is the rate I get different?', 'Banks, card networks and transfer services quote their own rates with a markup or fee added to the market rate. Comparing the rate you are offered with this reference rate shows how much you are paying.'],
  ];
  const ld = { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) };
  const body = `<p class="crumbs"><a href="/exchange-rates">Exchange rates</a></p>
<h1>US dollar to ${e(r.name)} (USD/${r.code}): ${fmt(r.v)}</h1>
<p class="lede">${e(lede)}</p>
${converter(rates, 'USD', r.code)}
<div class="table-wrap"><table class="narrow-table wide"><thead><tr><th>US dollars</th><th class="num">${r.code}</th></tr></thead><tbody>${t1}</tbody></table></div>
<div class="table-wrap"><table class="narrow-table wide"><thead><tr><th>${r.code}</th><th class="num">US dollars</th></tr></thead><tbody>${t2}</tbody></table></div>
<h2 id="week">USD/${r.code} this week</h2>
<div class="table-wrap"><table class="narrow-table wide"><thead><tr><th>Date</th><th class="num">${r.code} per USD</th><th class="num">Daily change</th></tr></thead><tbody>${daily.slice(-6).map((p, i, a) => (i === 0 ? '' : `<tr><td>${new Date(p[0] + 'T00:00:00Z').toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' })}</td><td class="num">${fmt(p[1])}</td><td class="num">${pct(p[1], a[i - 1][1])}</td></tr>`)).reverse().join('')}</tbody></table></div>
<p>Week change: <strong>${pct(r.v, r.w)}</strong> · Month: ${pct(r.v, r.m)} · Year: ${pct(r.v, r.y)} · <a href="/exchange-rates/weekly">All currencies this week</a> · <a href="/send-money-abroad/usd-to-${r.code.toLowerCase()}">Cost of sending dollars to ${e(r.code)}</a></p>
<h2 id="year">USD/${r.code} over the past year</h2>
${c1}
<h2 id="history">Long-term history</h2>
${c2}
<h2 id="faq">Questions</h2>
<div class="faq">${faq.map(([q, a]) => `<h3>${e(q)}</h3><p>${e(a)}</p>`).join('')}</div>
<p>Other currencies: ${rates.filter((x) => x.id !== id).map((x) => `<a href="/exchange-rates/usd-to-${x.code.toLowerCase()}">USD/${x.code}</a>`).join(' · ')}</p>
<p class="note">${e(SOURCE)}</p>`;
  return html(page({
    title: `USD to ${r.code} Exchange Rate Today: $1 = ${fmt(r.v)} ${r.code} (${day(r.date)}) | ${SITE_NAME}`,
    description: `US dollar to ${r.name} rate from the Federal Reserve: $1 = ${fmt(r.v)} ${r.code}. Converter, conversion tables, one-year chart and history.`,
    canonical: `${url.origin}/exchange-rates/usd-to-${r.code.toLowerCase()}`, path: '/exchange-rates', body, jsonld: ld,
    crumbs: [['Home', '/'], ['Exchange rates', '/exchange-rates'], [`USD/${r.code}`, `/exchange-rates/usd-to-${r.code.toLowerCase()}`]],
  }), { maxAge: 3600 });
}
