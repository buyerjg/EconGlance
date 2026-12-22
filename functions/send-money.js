import { rpc, escapeHtml as e } from './_lib.js';
import { page, html, SITE_NAME } from './_layout.js';
import { CCY } from './fx.js';
import { REMIT, REMIT_PERIOD, HOW, VIA } from './_data_remit.js';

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
<label>How you pay<select id="sm-p"><option value="0">Bank account or card</option><option value="1">Cash, money order or cashier’s check</option></select></label>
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
    var got = Math.max(0, a - fee) * rate, fair = a * mid, tax = +$('sm-p').value ? a * 0.01 : 0, cost = a - got / mid + tax, pct = a ? cost / a * 100 : 0, margin = (1 - rate / mid) * 100;
    $('sm-result').textContent = 'They receive ' + f(got) + ' ' + c + ' · true cost ' + usd(cost) + ' (' + pct.toFixed(1) + '%)';
    $('sm-detail').textContent = 'At the Federal Reserve reference rate of ' + f(mid) + ' ' + c + ' per dollar, ' + usd(a) + ' is worth ' + f(fair) + ' ' + c + '. Your provider’s rate is ' + Math.abs(margin).toFixed(2) + '% ' + (margin >= 0 ? 'below' : 'above') + ' that, which costs ' + usd(Math.max(0, a - fee) * margin / 100) + ' on top of the ' + usd(fee) + ' fee.' + (tax ? ' Paying with cash adds the 1% federal remittance tax, about ' + usd(tax) + ', on top of what you send.' : '');
    var rows = [['World Bank average for digital services (' + WB.digital + '%)', WB.digital], ['World Bank global average (' + WB.global + '%)', WB.global], ['World Bank average for banks (' + WB.banks + '%)', WB.banks], ['Your provider (' + pct.toFixed(1) + '%)', pct]];
    $('sm-rows').innerHTML = rows.map(function (r, i) { return '<tr' + (i === 3 ? ' class="changed"' : '') + '><td>' + r[0] + '</td><td class="num">' + f(fair * (1 - r[1] / 100)) + ' ' + c + '</td><td class="num">' + usd(a * r[1] / 100) + '</td></tr>'; }).join('');
  }
  document.querySelectorAll('#calculator input, #calculator select').forEach(function (el) { el.addEventListener('input', run); });
  run();
})();
</script>`;
}

// Units of foreign currency per dollar, whichever way the Fed quotes the pair.
function conv(r) {
  const inv = CCY[r.id][2], f = (x) => (x == null ? null : inv ? 1 / x : +x);
  return { v: f(r.value), m: f(r.month_ago), y: f(r.year_ago), hi: f(inv ? r.lo1y : r.hi1y), lo: f(inv ? r.hi1y : r.lo1y), avg5: f(r.avg5) };
}

async function load(env) {
  const d = await rpc(env, 'tt_fx');
  return (d.rates || []).filter((r) => CCY[r.id]).map((r) => ({ id: r.id, code: CCY[r.id][0], name: CCY[r.id][1], date: r.date, ...conv(r) })).sort((a, b) => a.code.localeCompare(b.code));
}
const FAQ = [
  ['What is the cheapest way to send money abroad?', `Compare the total cost: the fee plus the gap between the provider’s exchange rate and the mid-market rate. The World Bank found that digital money transfer services averaged ${WB.digital}% of a $200 transfer in ${WB.quarter}, while banks averaged ${WB.banks}%.`],
  ['What is an exchange-rate markup?', 'Most providers give you a worse rate than the mid-market (reference) rate and keep the difference. A “no fee” transfer can still cost more than one with a fee if its rate is worse, so always compare how much the recipient gets.'],
  ['Are there US protections for international transfers?', 'Yes. Under the CFPB’s remittance rule, providers must tell you the exchange rate, fees and the amount the recipient will receive before you pay, give you a receipt, and let you cancel within 30 minutes in most cases.'],
];
const SOURCE = `Exchange rates: Federal Reserve H.10 noon buying rates via FRED (reference rates, not rates available to consumers). Average costs: World Bank, Remittance Prices Worldwide, Issue 54 (${WB.quarter}), total average cost of sending $200 including fees and exchange-rate margins. The default provider rate is set 2% below the reference rate for illustration; enter the rate and fee your provider quotes.`;

// GET /send-money-abroad
const pc = (v) => `${v < 0 ? '−' : ''}${Math.abs(v).toFixed(2)}%`;
const usd2 = (v) => `${v < 0 ? '−' : ''}$${Math.abs(v).toFixed(2)}`;
const faqHtml = (faq) => `<h2 id="faq">Questions</h2>\n<div class="faq">${faq.map(([q, a]) => `<h3>${e(q)}</h3><p>${e(a)}</p>`).join('')}</div>`;
const faqLd = (faq) => ({ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) });
const TAX_HTML = `<h2 id="tax">The 1% federal tax on cash transfers</h2>
<p>Since January 1, 2026, the US charges a 1% tax on money sent abroad when the sender pays with <strong>cash, a money order, a cashier’s check</strong> or something similar. The provider collects it from you. Send $500 in cash and the tax is $5.</p>
<p>You avoid it by paying from a US bank account or with a US debit or credit card. The IRS published proposed rules in April 2026; details may still change. Source: <a href="https://www.irs.gov/newsroom/treasury-irs-issue-proposed-regulations-on-the-new-remittance-transfer-tax-established-under-the-one-big-beautiful-bill" rel="noopener">IRS</a>.</p>`;
const RIGHTS_HTML = `<h2 id="rights">Your rights when a transfer goes wrong</h2>
<ul>
<li><strong>Before you pay</strong>, the company must show the total cost, the exchange rate and the amount that should arrive.</li>
<li><strong>Within 30 minutes</strong> you can usually cancel for free, unless the money was already picked up or deposited.</li>
<li><strong>Within 180 days</strong> of the date the money was due, you can report an error. The company has 90 days to investigate and must tell you the result.</li>
</ul>
<p>The recipient’s own bank or government can still take a fee or tax. Source: <a href="https://www.consumerfinance.gov/consumer-tools/sending-money/es/" rel="noopener">Consumer Financial Protection Bureau</a>.</p>`;

export async function onRequestGet({ env, request }) {
  const url = new URL(request.url);
  let rates; try { rates = await load(env); } catch (err) { return unavailable(); }
  const C = Object.entries(REMIT).sort((a, b) => a[1].avg[0] - b[1].avg[0]);
  const low = C[0][1], high = C[C.length - 1][1];
  const rows = C.map(([code, x]) => {
    const how = Object.entries(x.how).sort((a, b) => a[1][0] - b[1][0]);
    return `<tr><td><a href="/send-money-abroad/usd-to-${code.toLowerCase()}">${e(x.c)}</a></td><td class="num">${pc(x.avg[0])}</td><td class="num">${usd2(2 * x.avg[0])}</td><td class="num">${pc(x.avg[1])}</td><td>${HOW[how[0][0]]} (${pc(how[0][1][0])})</td><td>${HOW[how[how.length - 1][0]]} (${pc(how[how.length - 1][1][0])})</td></tr>`;
  }).join('');
  const faq = [
    FAQ[0], FAQ[1],
    ['Is there a tax on sending money abroad?', 'Yes, since January 1, 2026, but only if you pay with cash, a money order, a cashier’s check or a similar physical instrument. The tax is 1% of the transfer. Paying from a US bank account or with a US debit or credit card avoids it.'],
    ['Is it cheaper to send one large transfer or several small ones?', `Usually one large one, because a flat fee is spread over more money. For Mexico, the average cost was ${pc(REMIT.MXN.avg[0])} on $200 but ${pc(REMIT.MXN.avg[1])} on $500 in the World Bank’s ${REMIT_PERIOD} survey.`],
  ];
  const body = `<h1>International money transfer calculator: how much will they receive?</h1>
<p class="lede">Sending money abroad costs a fee plus a markup hidden in the exchange rate. Enter what your bank or transfer service quotes to see the true cost. In the World Bank’s latest survey of US senders, $200 cost ${usd2(2 * low.avg[0])} to send to ${low.c} and ${usd2(2 * high.avg[0])} to send to ${high.c}, on average.</p>
${calc(rates, 'MXN')}
<h2 id="countries">What it costs from the US, by country</h2>
<div class="table-wrap"><table><thead><tr><th>To</th><th class="num">Average cost, $200</th><th class="num">In dollars</th><th class="num">Average cost, $500</th><th>Cheapest way to pay</th><th>Most expensive way to pay</th></tr></thead><tbody>${rows}</tbody></table></div>
<p class="note">Total cost means fee plus exchange-rate margin. Ways to pay are averages for $200. World Bank, ${REMIT_PERIOD}, the latest survey published. Open a country to see each provider.</p>
<h2 id="how">Three things that decide the cost</h2>
<ol>
<li><strong>How you pay.</strong> A debit card or bank account is cheapest in every country above. Credit cards cost more, and some card issuers treat the transfer as a cash advance and charge their own fee.</li>
<li><strong>How much you send at once.</strong> A flat fee hurts small transfers. A $35 bank wire fee is 17.5% of $200 but 1.75% of $2,000.</li>
<li><strong>The exchange rate.</strong> A “zero fee” offer can hide a 3% markup in the rate. Compare the amount received, not the fee.</li>
</ol>
${TAX_HTML}
${RIGHTS_HTML}
<h2 id="currencies">Calculator by currency</h2>
<p>${rates.map((r) => `<a href="/send-money-abroad/usd-to-${r.code.toLowerCase()}">US to ${e(r.name)} (${r.code})</a>`).join(' · ')}</p>
${faqHtml(faq)}
<p>Related: <a href="/exchange-rates">exchange rates</a> · <a href="/exchange-rates/weekly">the dollar this week</a></p>
<p class="note">${e(SOURCE)}</p>`;
  return html(page({
    title: `Send Money Abroad From the US: True Cost Calculator and Fees by Country | ${SITE_NAME}`,
    description: `What it really costs to send money from the US to Mexico, India, China and more, the 1% tax on cash transfers, and a calculator for the fee and exchange-rate markup.`,
    canonical: `${url.origin}/send-money-abroad`, path: '/exchange-rates', body, jsonld: faqLd(faq),
  }), { maxAge: 3600 });
}

// Provider prices, timing and questions for the countries the World Bank surveys from the US.
function country(r, x) {
  const how = Object.entries(x.how).sort((a, b) => a[1][0] - b[1][0]);
  const best = x.p[0], top3 = x.p.slice(0, 3), worst = x.p[x.p.length - 1];
  const rows = x.p.map(([n, p, a, fee, m, t2, t5]) => `<tr><td>${e(n)}</td><td>${HOW[p]}, ${VIA[a]}</td><td class="num">${usd2(fee)}</td><td class="num">${pc(m)}</td><td class="num"><strong>${pc(t2)}</strong></td><td class="num">${pc(t5)}</td></tr>`).join('');
  const promo = x.p.filter((q) => q[5] < 0).map((q) => q[0]);
  const diff = r.y ? (r.v / r.y - 1) * 100 : null;
  const pos = r.hi > r.lo ? Math.round((r.v - r.lo) / (r.hi - r.lo) * 100) : null;
  const faq = [
    [`What is the cheapest way to send money to ${x.c} from the US?`, `In the World Bank’s ${REMIT_PERIOD} survey, the lowest total costs for $200 were ${top3.map((q) => `${q[0]} (${pc(q[5])}, paying by ${HOW[q[1]]})`).join(', ')}. Prices change often, so compare the amount received on the day you send.`],
    [`How much does it cost to send $500 to ${x.c}?`, `The average was ${pc(x.avg[1])}, or about ${usd2(5 * x.avg[1])}, against ${pc(x.avg[0])} on $200.`],
    [`How many ${r.code} is $100?`, `${fmt(100 * r.v)} ${r.code} at the Federal Reserve’s reference rate on ${day(r.date)}. A transfer service will pay out a little less.`],
  ];
  return { faq, html: `<h2 id="providers">Who charges what to send $200 to ${e(x.c)}</h2>
<p>Averaged over ${x.n} services, sending $200 cost ${pc(x.avg[0])} (${usd2(2 * x.avg[0])}) and $500 cost ${pc(x.avg[1])} (${usd2(5 * x.avg[1])}). The gap between providers is wide: ${usd2(2 * best[5])} at ${e(best[0])} and ${usd2(2 * worst[5])} at ${e(worst[0])} for the same $200.</p>
<div class="table-wrap"><table><thead><tr><th>Provider</th><th>Its cheapest option</th><th class="num">Fee</th><th class="num">Rate markup</th><th class="num">Total cost, $200</th><th class="num">Total cost, $500</th></tr></thead><tbody>${rows}</tbody></table></div>
<p class="note">World Bank, <a href="https://remittanceprices.worldbank.org/corridor/United-States/${x.url}" rel="noopener">Remittance Prices Worldwide</a>, collected ${x.when}, the latest survey published. These are not live prices.${promo.length ? ` A negative cost (${e(promo.join(', '))}) means the rate offered was better than the market rate, as can happen in a promotion.` : ''} A 0.00% markup is as recorded in the survey; ask the provider what rate it uses.</p>
<h2 id="pay">How you pay changes the price</h2>
<p>On average, paying by ${HOW[how[0][0]]} was cheapest at ${pc(how[0][1][0])}, and paying by ${HOW[how[how.length - 1][0]]} was the most expensive at ${pc(how[how.length - 1][1][0])}.${how[how.length - 1][0] === 'B' ? ' The bank-account average is high because it includes bank wires with large flat fees; online services that draw from your account were among the cheapest.' : ''} Paying with cash also adds the <a href="/send-money-abroad#tax">1% federal tax</a>.</p>
<div class="table-wrap"><table class="narrow-table"><thead><tr><th>Pay with</th><th class="num">Average cost, $200</th><th class="num">Services surveyed</th></tr></thead><tbody>${how.map(([k, [v, n]]) => `<tr><td>${HOW[k][0].toUpperCase() + HOW[k].slice(1)}</td><td class="num">${pc(v)}</td><td class="num">${n}</td></tr>`).join('')}</tbody></table></div>
${diff == null || pos == null ? '' : `<h2 id="timing">Is the exchange rate good right now?</h2>
<p>A dollar buys ${fmt(r.v)} ${r.code}, ${Math.abs(diff) < 0.5 ? 'about the same as' : `${Math.abs(diff).toFixed(1)}% ${diff > 0 ? 'more than' : 'less than'}`} a year ago. $500 is worth ${fmt(500 * r.v)} ${r.code} today and was worth ${fmt(500 * r.y)} then. Over the past year the rate ranged from ${fmt(r.lo)} to ${fmt(r.hi)}; today it is ${pos >= 67 ? 'near the top of that range, which favors the sender' : pos <= 33 ? 'near the bottom of that range, so recipients get less than they did for much of the year' : 'around the middle of that range'}. Nobody can reliably say where it goes next.</p>`}` };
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
  const x = REMIT[r.code], info = x ? country(r, x) : null, faq = info ? info.faq : FAQ;
  const body = `<p class="crumbs"><a href="/send-money-abroad">Send money abroad</a></p>
<h1>${x ? `Send money to ${e(x.c)} from the US: fees and rates compared` : `Sending US dollars as ${e(r.name)} (${r.code}): true cost calculator`}</h1>
<p class="lede">The Federal Reserve’s reference rate on ${day(r.date)} was ${fmt(r.v)} ${r.code} per US dollar, so $1,000 is worth ${fmt(1000 * r.v)} ${r.code} before costs. Transfer services pay out less, through a fee, a weaker exchange rate, or both. Enter your quote below to see how much it really costs.</p>
${calc(rates, r.code)}
${info ? info.html : ''}
<h2 id="table">What the recipient gets</h2>
<div class="table-wrap"><table class="narrow-table wide"><thead><tr><th>You send</th><th class="num">At reference rate</th><th class="num">At digital average cost (${WB.digital}%)</th><th class="num">At bank average cost (${WB.banks}%)</th></tr></thead><tbody>${rows}</tbody></table></div>
<p class="note">Amounts in ${r.code}. Average costs are World Bank figures for $200 transfers worldwide; percentage costs are usually lower on larger transfers.</p>
${faqHtml(faq)}
<p>Related: <a href="/send-money-abroad#rights">your rights if a transfer goes wrong</a> · <a href="/exchange-rates/usd-to-${r.code.toLowerCase()}">USD/${r.code} exchange rate and history</a> · <a href="/exchange-rates">all exchange rates</a></p>
<p class="note">${e(SOURCE)}</p>`;
  return html(page({
    title: x ? `Send Money to ${x.c} From the US: Fees Compared (${fmt(r.v)} ${r.code} per $1) | ${SITE_NAME}` : `Send Money to ${r.code}: Transfer Fee and Exchange Rate Calculator (${fmt(r.v)} per $1) | ${SITE_NAME}`,
    description: x ? `What ${x.p.length} providers charge to send $200 and $500 to ${x.c}, the cheapest way to pay, and how many ${r.code} arrive at today’s rate.` : `Calculate how many ${r.code} your recipient gets after fees and exchange-rate markups, compared with the Fed reference rate of ${fmt(r.v)} per dollar.`,
    canonical: `${url.origin}/send-money-abroad/usd-to-${r.code.toLowerCase()}`, path: '/exchange-rates', body, jsonld: faqLd(faq),
    crumbs: [['Home', '/'], ['Send money abroad', '/send-money-abroad'], [r.code, `/send-money-abroad/usd-to-${r.code.toLowerCase()}`]],
  }), { maxAge: 3600 });
}
