import { rpc, escapeHtml as e } from './_lib.js';
import { page, html, SITE_NAME } from './_layout.js';
import { CCY } from './fx.js';

// World Bank Remittance Prices Worldwide, Issue 54 (Q3 2025): total cost (fee + exchange-rate margin) of sending $200.
const WB = { global: 6.36, banks: 14.99, digital: 4.59, quarter: 'Q3 2025' };
const BY_SLUG = Object.fromEntries(Object.entries(CCY).map(([id, [c]]) => [`usd-to-${c.toLowerCase()}`, id]));
export const SEND_SLUGS = Object.keys(BY_SLUG);
const dp = (v) => (v >= 100 ? 2 : v >= 10 ? 3 : v >= 0.01 ? 4 : 6);
const fmt = (v) => (v == null ? '—' : (+v).toLocaleString('en-US', { minimumFractionDigits: dp(v), maximumFractionDigits: dp(v) }));
const day = (iso) => (iso ? new Date(iso + 'T00:00:00Z').toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' }) : '');
const unavailable = () => html(page({ title: `Send money abroad | ${SITE_NAME}`, description: '', path: '/send-money-abroad', body: '<h1>Send money abroad</h1><p class="note">This page is temporarily unavailable.</p>' }), { status: 503, maxAge: 0 });

function calc(rates, code) {
  const R = Object.fromEntries(rates.map((r) => [r.code, [r.v, r.name]]));
  const opts = rates.map((r) => `<option value="${r.code}"${r.code === code ? ' selected' : ''}>${r.code} — ${e(r.name)}</option>`).join('');
  return `<section class="chart-box" id="calculator">
<div class="controls">
<label>You send (US dollars)<input id="sm-a" type="number" min="1" step="1" value="500"></label>
<label>Currency they receive<select id="sm-c">${opts}</select></label>
<label>Provider’s transfer fee ($)<input id="sm-f" type="number" min="0" step="0.5" value="5"></label>
<label>Provider’s exchange rate (per $1)<input id="sm-r" type="number" min="0" step="any"></label>
</div>
<div class="calc-result" id="sm-result">—</div>
<p class="note" id="sm-detail"></p>
<div class="table-wrap"><table class="narrow-table wide"><thead><tr><th>If the total cost is…</th><th class="num">They receive</th><th class="num">Cost in dollars</th></tr></thead><tbody id="sm-rows"></tbody></table></div>
</section>
<script>
(function () {
  var R = ${JSON.stringify(R)}, WB = ${JSON.stringify(WB)};
  var $ = function (id) { return document.getElementById(id); };
  function f(v) { var d = v >= 100 ? 2 : v >= 10 ? 3 : v >= 0.01 ? 4 : 6; return v.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d }); }
  var usd = function (v) { return '$' + v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); };
  var lastC = null;
  function run() {
    var c = $('sm-c').value, mid = R[c][0];
    if (c !== lastC) { $('sm-r').value = (mid * 0.98).toFixed(mid >= 100 ? 2 : 4); lastC = c; }
    var a = Math.max(0, +$('sm-a').value || 0), fee = Math.max(0, +$('sm-f').value || 0), rate = Math.max(0, +$('sm-r').value || 0);
    var got = Math.max(0, a - fee) * rate, fair = a * mid, cost = a - got / mid, pct = a ? cost / a * 100 : 0, margin = (1 - rate / mid) * 100;
    $('sm-result').textContent = 'They receive ' + f(got) + ' ' + c + ' · true cost ' + usd(cost) + ' (' + pct.toFixed(1) + '%)';
    $('sm-detail').textContent = 'At the Federal Reserve reference rate of ' + f(mid) + ' ' + c + ' per dollar, ' + usd(a) + ' is worth ' + f(fair) + ' ' + c + '. Your provider’s rate is ' + Math.abs(margin).toFixed(2) + '% ' + (margin >= 0 ? 'below' : 'above') + ' that, which costs ' + usd(Math.max(0, a - fee) * margin / 100) + ' on top of the ' + usd(fee) + ' fee.';
    var rows = [['World Bank average for digital services (' + WB.digital + '%)', WB.digital], ['World Bank global average (' + WB.global + '%)', WB.global], ['World Bank average for banks (' + WB.banks + '%)', WB.banks], ['Your provider (' + pct.toFixed(1) + '%)', pct]];
    $('sm-rows').innerHTML = rows.map(function (r, i) { return '<tr' + (i === 3 ? ' class="changed"' : '') + '><td>' + r[0] + '</td><td class="num">' + f(fair * (1 - r[1] / 100)) + ' ' + c + '</td><td class="num">' + usd(a * r[1] / 100) + '</td></tr>'; }).join('');
  }
  document.querySelectorAll('#calculator input, #calculator select').forEach(function (el) { el.addEventListener('input', run); });
  run();
})();
</script>`;
}

async function load(env) {
  const d = await rpc(env, 'tt_fx');
  return (d.rates || []).filter((r) => CCY[r.id]).map((r) => ({ id: r.id, code: CCY[r.id][0], name: CCY[r.id][1], date: r.date, v: CCY[r.id][2] ? 1 / r.value : +r.value })).sort((a, b) => a.code.localeCompare(b.code));
}
const FAQ = [
  ['What is the cheapest way to send money abroad?', `Compare the total cost: the fee plus the gap between the provider’s exchange rate and the mid-market rate. The World Bank found that digital money transfer services averaged ${WB.digital}% of a $200 transfer in ${WB.quarter}, while banks averaged ${WB.banks}%.`],
  ['What is an exchange-rate markup?', 'Most providers give you a worse rate than the mid-market (reference) rate and keep the difference. A “no fee” transfer can still cost more than one with a fee if its rate is worse, so always compare how much the recipient gets.'],
  ['Are there US protections for international transfers?', 'Yes. Under the CFPB’s remittance rule, providers must tell you the exchange rate, fees and the amount the recipient will receive before you pay, give you a receipt, and let you cancel within 30 minutes in most cases.'],
];
const SOURCE = `Exchange rates: Federal Reserve H.10 noon buying rates via FRED (reference rates, not rates available to consumers). Average costs: World Bank, Remittance Prices Worldwide, Issue 54 (${WB.quarter}), total average cost of sending $200 including fees and exchange-rate margins. The default provider rate is set 2% below the reference rate for illustration; enter the rate and fee your provider quotes.`;

// GET /send-money-abroad
export async function onRequestGet({ env, request }) {
  const url = new URL(request.url);
  let rates; try { rates = await load(env); } catch (err) { return unavailable(); }
  const ld = { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: FAQ.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) };
  const body = `<h1>International money transfer calculator: how much will they receive?</h1>
<p class="lede">Sending money abroad costs a fee plus a markup hidden in the exchange rate. Enter what your bank or transfer service quotes to see the true cost against the Federal Reserve’s reference rate. The World Bank puts the global average cost of sending $200 at ${WB.global}%, and ${WB.banks}% through banks.</p>
${calc(rates, 'MXN')}
<h2 id="currencies">Send money by currency</h2>
<p>${rates.map((r) => `<a href="/send-money-abroad/usd-to-${r.code.toLowerCase()}">US to ${e(r.name)} (${r.code})</a>`).join(' · ')}</p>
<h2 id="faq">Questions</h2>
<div class="faq">${FAQ.map(([q, a]) => `<h3>${e(q)}</h3><p>${e(a)}</p>`).join('')}</div>
<p>Related: <a href="/exchange-rates">exchange rates</a> · <a href="/fed-rate">Fed interest rate</a></p>
<p class="note">${e(SOURCE)}</p>`;
  return html(page({
    title: `International Money Transfer Calculator: Fees, Exchange Rates and True Cost | ${SITE_NAME}`,
    description: 'See how much your recipient really gets when you send money abroad: compare a provider’s fee and exchange rate with the Fed reference rate and World Bank averages.',
    canonical: `${url.origin}/send-money-abroad`, path: '/exchange-rates', body, jsonld: ld,
  }), { maxAge: 3600 });
}

// GET /send-money-abroad/:pair
export async function pair({ env, params, request }) {
  const url = new URL(request.url);
  const id = BY_SLUG[String(params.pair || '').toLowerCase()];
  if (!id) return html(page({ title: `Not found | ${SITE_NAME}`, description: '', noindex: true, body: '<h1>Currency not found</h1><p><a href="/send-money-abroad">Send money abroad</a></p>' }), { status: 404, maxAge: 3600 });
  let rates; try { rates = await load(env); } catch (err) { return unavailable(); }
  const r = rates.find((x) => x.id === id);
  if (!r) return unavailable();
  const amounts = [100, 200, 500, 1000, 2000, 5000];
  const rows = amounts.map((a) => `<tr><td>$${a.toLocaleString('en-US')}</td><td class="num">${fmt(a * r.v)}</td><td class="num">${fmt(a * r.v * (1 - WB.digital / 100))}</td><td class="num">${fmt(a * r.v * (1 - WB.banks / 100))}</td></tr>`).join('');
  const ld = { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: FAQ.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) };
  const body = `<p class="crumbs"><a href="/send-money-abroad">Send money abroad</a></p>
<h1>Sending US dollars as ${e(r.name)} (${r.code}): true cost calculator</h1>
<p class="lede">The Federal Reserve’s reference rate on ${day(r.date)} was ${fmt(r.v)} ${r.code} per US dollar, so $1,000 is worth ${fmt(1000 * r.v)} ${r.code} before costs. Transfer services pay out less, through a fee, a weaker exchange rate, or both. Enter your quote below to see how much it really costs.</p>
${calc(rates, r.code)}
<h2 id="table">What the recipient gets</h2>
<div class="table-wrap"><table class="narrow-table wide"><thead><tr><th>You send</th><th class="num">At reference rate</th><th class="num">At digital average cost (${WB.digital}%)</th><th class="num">At bank average cost (${WB.banks}%)</th></tr></thead><tbody>${rows}</tbody></table></div>
<p class="note">Amounts in ${r.code}. Average costs are World Bank figures for $200 transfers worldwide; percentage costs are usually lower on larger transfers.</p>
<h2 id="faq">Questions</h2>
<div class="faq">${FAQ.map(([q, a]) => `<h3>${e(q)}</h3><p>${e(a)}</p>`).join('')}</div>
<p>Related: <a href="/exchange-rates/usd-to-${r.code.toLowerCase()}">USD/${r.code} exchange rate and history</a> · <a href="/exchange-rates">all exchange rates</a></p>
<p class="note">${e(SOURCE)}</p>`;
  return html(page({
    title: `Send Money to ${r.code}: Transfer Fee and Exchange Rate Calculator (${fmt(r.v)} per $1) | ${SITE_NAME}`,
    description: `Calculate how many ${r.code} your recipient gets after fees and exchange-rate markups, compared with the Fed reference rate of ${fmt(r.v)} per dollar.`,
    canonical: `${url.origin}/send-money-abroad/usd-to-${r.code.toLowerCase()}`, path: '/exchange-rates', body, jsonld: ld,
    crumbs: [['Home', '/'], ['Send money abroad', '/send-money-abroad'], [r.code, `/send-money-abroad/usd-to-${r.code.toLowerCase()}`]],
  }), { maxAge: 3600 });
}
