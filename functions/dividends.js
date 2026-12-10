import { rpc, escapeHtml as e } from './_lib.js';
import { page, html, SITE_NAME } from './_layout.js';
import { money, companyLink, companyName } from './_fin.js';

const pct = (v, d = 1) => (v == null ? '—' : `${(+v).toFixed(d)}%`);
const co = (r) => `<a href="/dividend/${encodeURIComponent(r.ticker)}"><strong>${e(r.ticker)}</strong></a> <span class="muted">${e(companyName(r.name || ''))}</span>`;
const NOTE = 'Source: company annual and quarterly reports filed with the SEC (XBRL data), calendar-year frames. Dividends per share are as reported for each year and are not adjusted for stock splits; total cash paid is not affected by splits. Not investment advice.';
const unavailable = () => html(page({ title: `Dividends | ${SITE_NAME}`, description: '', body: '<h1>Dividends</h1><p class="note">This page is temporarily unavailable.</p>' }), { status: 503, maxAge: 0 });

// GET /dividends — the largest dividend payers, fastest growers and dividends not covered by earnings.
export async function onRequestGet({ env, request }) {
  const url = new URL(request.url);
  let x;
  try { x = await rpc(env, 'tt_dividends'); } catch (err) { return unavailable(); }
  const big = x.biggest || [], growth = x.growth || [], risk = x.risk || [];
  const lede = `${Number(x.n || 0).toLocaleString('en-US')} US-listed companies reported paying a common dividend in their latest fiscal year. ${big[0] ? `${big[0].ticker} paid the most in cash, ${money(big[0].total_paid)}.` : ''} ${x.steady} have paid a dividend every year since ${x.since}.`;
  const body = `<h1>Dividend stocks: biggest payers, fastest growers, and dividends at risk</h1>
<p class="lede">${e(lede)}</p>
<h2 id="biggest">Largest dividend payers</h2>
<div class="table-wrap"><table><thead><tr><th>Company</th><th class="num">Cash dividends, last FY</th><th class="num">Per share</th><th class="num">Payout ratio</th><th class="num">5-yr growth (total paid)</th></tr></thead><tbody>${big.map((r) => `<tr><td>${co(r)}</td><td class="num">${e(money(r.total_paid))}</td><td class="num">$${(+r.dps).toFixed(2)}</td><td class="num">${pct(r.payout)}</td><td class="num">${r.cagr5 == null ? '—' : `${r.cagr5 > 0 ? '+' : ''}${pct(r.cagr5)}/yr`}</td></tr>`).join('')}</tbody></table></div>
<h2 id="growth">Fastest-growing dividends</h2>
<p class="note">Growth in total cash dividends paid over five years, per year, for companies paying at least $200 million. Buybacks lower the share count, so per-share growth can be higher.</p>
<div class="table-wrap"><table class="narrow-table wide"><thead><tr><th>Company</th><th class="num">5-yr growth</th><th class="num">Paid last FY</th><th class="num">Payout ratio</th></tr></thead><tbody>${growth.slice(0, 20).map((r) => `<tr><td>${co(r)}</td><td class="num up">+${pct(r.cagr5)}/yr</td><td class="num">${e(money(r.total_paid))}</td><td class="num">${pct(r.payout)}</td></tr>`).join('')}</tbody></table></div>
<h2 id="coverage">Dividends larger than earnings or free cash flow</h2>
<p class="note">Last fiscal year, these companies paid out more than they earned (payout ratio above 100%) or more than their free cash flow. That can be temporary, but it cannot last forever without debt or asset sales.</p>
<div class="table-wrap"><table class="narrow-table wide"><thead><tr><th>Company</th><th class="num">Payout ratio</th><th class="num">FCF ÷ dividends</th><th class="num">Paid</th></tr></thead><tbody>${risk.slice(0, 20).map((r) => `<tr><td>${co(r)}</td><td class="num${r.payout > 100 ? ' down' : ''}">${pct(r.payout)}</td><td class="num${r.fcf_cover != null && r.fcf_cover < 1 ? ' down' : ''}">${r.fcf_cover == null ? '—' : `${(+r.fcf_cover).toFixed(2)}×`}</td><td class="num">${e(money(r.total_paid))}</td></tr>`).join('')}</tbody></table></div>
<p class="note">We don’t show dividend yields: yield needs a live share price, which we don’t carry. ${NOTE}</p>`;
  return html(page({
    title: `Dividend Stocks: Largest Payers, Fastest Dividend Growth and Payout Ratios | ${SITE_NAME}`,
    description: `The largest US dividend payers, the fastest-growing dividends and dividends not covered by earnings, from SEC filings for ${x.n} companies.`,
    canonical: `${url.origin}/dividends`, path: '/dividends', body,
  }), { maxAge: 3600 });
}

// GET /dividend/:ticker
export async function company({ env, params, request }) {
  const url = new URL(request.url);
  const raw = String(params.ticker || ''), T = raw.toUpperCase();
  const nf = () => html(page({ title: `No dividend data | ${SITE_NAME}`, description: '', noindex: true, body: `<h1>No dividend data for ${e(T)}</h1><p>This company has not reported a common dividend recently, or we don’t cover it. <a href="/dividends">See dividend payers</a>.</p>` }), { status: 404, maxAge: 3600 });
  if (!/^[A-Z0-9.-]{1,8}$/.test(T)) return nf();
  if (raw !== T) return Response.redirect(`${url.origin}/dividend/${encodeURIComponent(T)}`, 301);
  let d;
  try { d = await rpc(env, 'tt_dividend_company', { p_ticker: T }); } catch (err) { return unavailable(); }
  if (!d) return nf();
  const s = d.stats || {}, name = companyName(d.name || T), yrs = d.years || [];
  const lede = `${name} declared $${(+s.dps).toFixed(2)} per share in dividends in ${s.last_year}${s.total_paid ? `, ${money(s.total_paid)} in cash over its latest fiscal year` : ''}.` +
    (s.payout != null ? ` That was ${pct(s.payout, 0)} of net income` : '') + (s.fcf_cover != null ? `${s.payout != null ? ', and' : ' Free cash flow was'} free cash flow covered it ${(+s.fcf_cover).toFixed(1)} times.` : '.') +
    (s.streak >= 5 ? ` It has paid a dividend every year since ${s.last_year - s.streak + 1}${s.last_year - s.streak + 1 <= d.since ? ' (as far back as our data goes)' : ''}.` : '');
  const rows = yrs.map((y, i) => {
    const prev = yrs[i + 1];
    const ch = prev && prev.paid && y.paid ? (y.paid / prev.paid - 1) * 100 : null;
    return `<tr><td>${y.year}</td><td class="num">$${(+y.dps).toFixed(y.dps < 1 ? 3 : 2)}</td><td class="num">${y.paid ? e(money(y.paid)) : '—'}</td><td class="num${ch == null ? '' : ch >= 0 ? ' up' : ' down'}">${ch == null ? '—' : `${ch >= 0 ? '+' : ''}${ch.toFixed(1)}%`}</td></tr>`;
  }).join('');
  const faq = [
    [`How much is the ${T} dividend?`, `${name} declared $${(+s.dps).toFixed(2)} per share for ${s.last_year}, according to its SEC filings. Quarterly amounts are announced by the company each quarter.`],
    [`Is the ${T} dividend safe?`, s.payout == null ? 'We could not compute a payout ratio for the latest year.' : `In its latest fiscal year it paid out ${pct(s.payout, 0)} of earnings${s.fcf_cover != null ? ` and free cash flow covered the dividend ${(+s.fcf_cover).toFixed(1)} times` : ''}. ${s.payout > 100 ? 'Paying out more than it earns cannot continue indefinitely without borrowing or selling assets.' : s.fcf_cover != null && s.fcf_cover < 1 ? 'The dividend was larger than free cash flow last year, which a company can sustain only for a while without borrowing.' : 'Both measures leave some room.'} This is not a forecast.`],
  ];
  const ld = { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) };
  const body = `<p class="crumbs"><a href="/dividends">Dividends</a></p>
<h1>${e(name)} (${e(T)}) dividend history</h1>
<p class="lede">${e(lede)}</p>
<div class="stat-row">
<div class="stat"><div class="stat-label">Per share, ${s.last_year}</div><div class="stat-value">$${(+s.dps).toFixed(2)}</div></div>
<div class="stat"><div class="stat-label">Payout ratio</div><div class="stat-value">${pct(s.payout, 0)}</div><div class="stat-sub">of net income</div></div>
<div class="stat"><div class="stat-label">5-yr growth</div><div class="stat-value">${s.cagr5 == null ? '—' : `${s.cagr5 > 0 ? '+' : ''}${pct(s.cagr5)}`}</div><div class="stat-sub">total cash paid, per year</div></div>
<div class="stat"><div class="stat-label">FCF ÷ dividends</div><div class="stat-value">${s.fcf_cover == null ? '—' : `${(+s.fcf_cover).toFixed(1)}×`}</div></div>
</div>
<h2 id="history">Dividends by year</h2>
<div class="table-wrap"><table class="narrow-table wide"><thead><tr><th>Year</th><th class="num">Per share (as reported)</th><th class="num">Total cash paid</th><th class="num">Change in total</th></tr></thead><tbody>${rows}</tbody></table></div>
<p><a href="${companyLink(T)}">${e(name)} financials</a> · <a href="/earnings-calendar">Earnings calendar</a></p>
<h2 id="faq">Questions</h2>
<div class="faq">${faq.map(([q, a]) => `<h3>${e(q)}</h3><p>${e(a)}</p>`).join('')}</div>
<p class="note">${NOTE}</p>`;
  return html(page({
    title: `${T} Dividend History: $${(+s.dps).toFixed(2)} per Share (${s.last_year}), Payout Ratio and Growth | ${SITE_NAME}`,
    description: `${name} (${T}) dividend history: $${(+s.dps).toFixed(2)} per share in ${s.last_year}, payout ratio ${pct(s.payout, 0)}, cash dividends by year since ${d.since}.`,
    canonical: `${url.origin}/dividend/${encodeURIComponent(T)}`, path: '/dividends', body, jsonld: ld,
    crumbs: [['Home', '/'], ['Dividends', '/dividends'], [T, `/dividend/${encodeURIComponent(T)}`]],
  }), { maxAge: 3600 });
}
