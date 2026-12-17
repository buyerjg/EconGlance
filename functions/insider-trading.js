import { rpc, escapeHtml as e } from './_lib.js';
import { page, html, SITE_NAME } from './_layout.js';
import { money, companyLink, companyName } from './_fin.js';

const shortDate = (iso) => (iso ? new Date(iso + 'T12:00:00Z').toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' }) : '');
const longDate = (iso) => (iso ? new Date(iso + 'T12:00:00Z').toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' }) : '');
// SEC names are "Last First Middle"; show "First Middle Last".
export function personName(n) {
  const s = String(n || '').trim();
  if (!s || /\b(LLC|L\.?P\.?|INC|CORP|TRUST|FUND|CAPITAL|PARTNERS|HOLDINGS|LTD|GROUP|MANAGEMENT|ADVISORS|FOUNDATION)\b/i.test(s)) return companyName(s);
  const parts = s.split(/\s+/);
  const nice = (w) => (w.length > 2 && w === w.toUpperCase() ? w[0] + w.slice(1).toLowerCase() : w);
  return parts.length > 1 ? [...parts.slice(1), parts[0]].map(nice).join(' ') : nice(s);
}
const tickerCell = (r) => `<a href="/insider-trading/${encodeURIComponent(r.ticker)}"><strong>${e(r.ticker)}</strong></a>`;
const change = (r) => (r.code === 'P' ? (r.new_position ? 'new' : r.pct_change != null ? `+${r.pct_change >= 1000 ? '999+' : Math.round(r.pct_change)}%` : '—') : r.pct_change != null ? `−${Math.round(r.pct_change)}%` : '—');

export function tradeTable(rows, { showCompany = true, showChange = true } = {}) {
  if (!rows.length) return '<p class="note">None in this period yet.</p>';
  return `<div class="table-wrap"><table class="insider"><thead><tr><th>Filed</th>${showCompany ? '<th>Company</th>' : ''}<th>Insider</th><th class="num">Shares</th><th class="num">Price</th><th class="num">Value</th>${showChange ? '<th class="num" title="Change in the insider’s holdings">Stake</th>' : ''}</tr></thead><tbody>${rows.map((r) => `<tr>
<td class="muted">${e(shortDate(r.filed))}</td>
${showCompany ? `<td>${tickerCell(r)} <span class="muted">${e(companyName(r.issuer || ''))}</span></td>` : ''}
<td>${e(personName(r.owner))}<div class="muted small">${e(r.role || '')}${r.plan ? ' · 10b5-1 plan' : ''}</div></td>
<td class="num">${Number(r.shares).toLocaleString('en-US', { maximumFractionDigits: 0 })}</td>
<td class="num">$${(+r.price).toFixed(2)}</td>
<td class="num"><strong>${e(money(r.value))}</strong></td>
${showChange ? `<td class="num">${e(change(r))}</td>` : ''}
</tr>`).join('')}</tbody></table></div>`;
}

const VIEWS = {
  buys: { code: 'P', days: 7, h: 'Biggest insider buys this week', t: 'Insider Buying' },
  sells: { code: 'S', days: 7, h: 'Biggest insider sales this week', t: 'Insider Selling' },
};

// GET /insider-trading — latest open-market insider purchases and sales (SEC Form 4).
export async function onRequestGet({ env, request }) {
  const url = new URL(request.url);
  const view = url.searchParams.get('view') === 'sells' ? 'sells' : 'buys';
  const v = VIEWS[view];
  let rows, clusters, month;
  try {
    [rows, clusters, month] = await Promise.all([
      rpc(env, 'tt_insider_feed', { p_days: v.days, p_code: v.code, p_limit: 60, p_min: 0 }),
      rpc(env, 'tt_insider_clusters', { p_days: 30 }),
      rpc(env, 'tt_insider_feed', { p_days: 30, p_code: v.code, p_limit: 25, p_min: 0 }),
    ]);
  } catch (err) {
    return html(page({ title: `Insider trading | ${SITE_NAME}`, description: '', path: '/insider-trading', body: '<h1>Insider trading</h1><p class="note">This page is temporarily unavailable.</p>' }), { status: 503, maxAge: 0 });
  }
  const total = rows.reduce((a, r) => a + (+r.value || 0), 0);
  const top = rows[0];
  const lede = rows.length
    ? `Company insiders reported ${rows.length} open-market ${view === 'buys' ? 'purchases' : 'sales'} worth ${money(total)} in the past week. The largest: ${personName(top.owner)} (${top.role}) ${view === 'buys' ? 'bought' : 'sold'} ${money(top.value)} of ${top.ticker}.`
    : `No open-market insider ${view === 'buys' ? 'purchases' : 'sales'} have been reported in the past week yet.`;
  const tabs = `<p class="tabs"><a href="/insider-trading"${view === 'buys' ? ' aria-current="page"' : ''}>Buys</a> <a href="/insider-trading?view=sells"${view === 'sells' ? ' aria-current="page"' : ''}>Sales</a></p>`;
  const cl = clusters.length ? `<h2 id="clusters">Several insiders buying</h2>
<p class="note">Companies where two or more insiders bought shares on the open market in the past 30 days.</p>
<div class="table-wrap"><table><thead><tr><th>Company</th><th class="num">Insiders</th><th class="num">Total bought</th><th>Who</th></tr></thead><tbody>${clusters.slice(0, 15).map((c) => `<tr><td><a href="/insider-trading/${encodeURIComponent(c.ticker)}"><strong>${e(c.ticker)}</strong></a> <span class="muted">${e(companyName(c.issuer || ''))}</span></td><td class="num">${c.n}</td><td class="num">${e(money(c.value))}</td><td class="muted small">${e((c.owners || []).slice(0, 4).map(personName).join(', '))}${(c.owners || []).length > 4 ? '…' : ''}</td></tr>`).join('')}</tbody></table></div>` : '';
  const faq = [
    ['What is insider trading?', 'Here it means legal trading by a company’s officers, directors and owners of more than 10% of its stock. They must report each trade to the SEC on Form 4 within two business days.'],
    ['Why do insider buys matter more than sales?', 'Insiders sell for many reasons: taxes, diversification, a house. They usually buy with their own cash for one reason, which is that they expect the stock to rise. Research has found insider purchases, especially by several insiders at once, have tended to beat the market on average, though not reliably in any one case.'],
    ['What is a 10b5-1 plan?', 'A trading plan an insider sets up in advance, with a waiting period before trades begin. Trades under a plan are scheduled, so they say less about the insider’s current view.'],
    ['What is left out?', 'This page lists open-market purchases (code P) and sales (code S) only. Stock grants, option exercises, gifts and shares withheld for taxes are left out.'],
  ];
  const ld = { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) };
  const body = `<h1>${e(v.h)}</h1>
<p class="lede">${e(lede)}</p>
${tabs}
${tradeTable(rows.slice(0, 40))}
${view === 'buys' ? cl : ''}
<h2 id="month">Largest ${view === 'buys' ? 'buys' : 'sales'} in the past 30 days</h2>
${tradeTable(month)}
<h2 id="faq">Questions</h2>
<div class="faq">${faq.map(([q, a]) => `<h3>${e(q)}</h3><p>${e(a)}</p>`).join('')}</div>
<p class="note">Source: SEC Form 4 filings, updated every few minutes during the filing day. Value is shares times the reported average price. “Stake” is how much the trade changed the holding reported on that line of the form. Not investment advice.</p>`;
  return html(page({
    title: `${v.t} This Week: Largest Open-Market ${view === 'buys' ? 'Purchases' : 'Sales'} by Insiders (SEC Form 4) | ${SITE_NAME}`,
    description: `Latest insider ${view === 'buys' ? 'buying' : 'selling'} from SEC Form 4 filings: CEOs, directors and 10% owners trading their own company's stock on the open market, updated through the day.`,
    canonical: `${url.origin}/insider-trading${view === 'sells' ? '?view=sells' : ''}`, path: '/insider-trading', body, jsonld: ld,
  }), { maxAge: 600 });
}

// GET /insider-trading/:ticker
export async function company({ env, params, request }) {
  const url = new URL(request.url);
  const raw = String(params.ticker || '');
  const T = raw.toUpperCase();
  if (!/^[A-Z0-9.-]{1,8}$/.test(T)) return notFound();
  if (raw !== T) return Response.redirect(`${url.origin}/insider-trading/${encodeURIComponent(T)}`, 301);
  let d;
  try { d = await rpc(env, 'tt_insider_company', { p_ticker: T }); } catch (err) {
    return html(page({ title: SITE_NAME, description: '', body: '<p class="note">This page is temporarily unavailable.</p>' }), { status: 503, maxAge: 0 });
  }
  if (!d) return notFound(T);
  const name = companyName(d.issuer || T);
  const s = d.summary || {};
  const y = s['365'] || {}, q = s['90'] || {};
  const net = (+y.buy_value || 0) - (+y.sell_value || 0);
  const lede = `Over the past 12 months, ${name} insiders ${y.buys ? `bought ${money(y.buy_value)} of stock in ${y.buys} open-market purchase${y.buys === 1 ? '' : 's'}` : 'made no open-market purchases'} and ${y.sells ? `sold ${money(y.sell_value)} in ${y.sells} sale${y.sells === 1 ? '' : 's'}` : 'made no open-market sales'}.` +
    (q.buys || q.sells ? ` In the last 90 days: ${q.buys || 0} buy${q.buys === 1 ? '' : 's'} by ${q.buyers || 0} insider${q.buyers === 1 ? '' : 's'}, ${q.sells || 0} sale${q.sells === 1 ? '' : 's'} by ${q.sellers || 0}.` : '');
  const stat = (l, val, sub) => `<div class="stat"><div class="stat-label">${e(l)}</div><div class="stat-value">${e(val)}</div>${sub ? `<div class="stat-sub">${e(sub)}</div>` : ''}</div>`;
  const rows = (d.trades || []).map((r) => ({ ...r, ticker: T, issuer: d.issuer }));
  const buys = rows.filter((r) => r.code === 'P'), sells = rows.filter((r) => r.code === 'S');
  const body = `<p class="crumbs"><a href="/insider-trading">Insider trading</a></p>
<h1>${e(name)} (${e(T)}) insider trading</h1>
<p class="lede">${e(lede)}</p>
<div class="stat-row">
${stat('Bought, 12 months', money(y.buy_value || 0), `${y.buys || 0} trades`)}
${stat('Sold, 12 months', money(y.sell_value || 0), `${y.sells || 0} trades`)}
${stat('Net', `${net >= 0 ? '+' : '−'}${money(Math.abs(net))}`, net >= 0 ? 'net buying' : 'net selling')}
${stat('Bought, 90 days', money(q.buy_value || 0), `${q.buyers || 0} insiders`)}
</div>
${d.has_page ? `<p><a href="${companyLink(T)}">${e(name)} financials and filings</a></p>` : ''}
<h2 id="buys">Insider purchases</h2>
${tradeTable(buys, { showCompany: false, showChange: false })}
<h2 id="sales">Insider sales</h2>
${tradeTable(sells.slice(0, 60), { showCompany: false, showChange: false })}
<p class="note">Open-market purchases and sales reported on SEC Form 4 since ${e(longDate(d.since))}. Grants, option exercises and tax withholding are left out. Not investment advice. <a href="/insider-trading">Latest insider trades across all companies</a>.</p>`;
  return html(page({
    title: `${T} Insider Trading: ${name} Insider Buys and Sales (Form 4) | ${SITE_NAME}`,
    description: `${name} (${T}) insider trading: open-market purchases and sales by officers, directors and 10% owners from SEC Form 4. 12 months: ${money(y.buy_value || 0)} bought, ${money(y.sell_value || 0)} sold.`,
    canonical: `${url.origin}/insider-trading/${encodeURIComponent(T)}`, path: '/insider-trading', body,
    noindex: ((y.buys || 0) + (y.sells || 0)) < 5,  // too few trades in 12 months to be worth a search result
    crumbs: [['Home', '/'], ['Insider trading', '/insider-trading'], [T, `/insider-trading/${encodeURIComponent(T)}`]],
  }), { maxAge: 1800 });
}

function notFound(t) {
  return html(page({ title: `No insider trades found | ${SITE_NAME}`, description: '', noindex: true, body: `<h1>No insider trades found${t ? ` for ${e(t)}` : ''}</h1><p>We haven’t seen open-market insider purchases or sales for this ticker in the past two years. <a href="/insider-trading">See the latest insider trades</a>.</p>` }), { status: 404, maxAge: 600 });
}
