import { rpc, escapeHtml as e } from './_lib.js';
import { page, html, SITE_NAME } from './_layout.js';
import { companyLink, companyName } from './_fin.js';

const PARTY = { D: 'Democrat', R: 'Republican', I: 'Independent' };
const k = (v) => (v >= 1e6 ? `$${+(v / 1e6).toFixed(v % 1e6 ? 1 : 0)}M` : `$${Math.round(v / 1000)}K`);
export const range = (lo, hi) => (lo == null ? '—' : hi == null ? `Over ${k(lo - 1)}` : `${k(lo - 1)}–${k(hi)}`);
const d = (iso) => (iso ? new Date(iso + 'T12:00:00Z').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' }) : '—');
const who = (r) => `${r.chamber === 'S' ? 'Sen.' : 'Rep.'} ${r.member}`;
const tag = (r) => `${r.party || '?'}-${r.state || ''}${r.chamber === 'H' && r.district && r.district !== '0' ? `-${+r.district || r.district}` : ''}`;
const typeCls = (t) => (t === 'Purchase' ? 'up' : /^Sale/.test(t || '') ? 'down' : '');
const assetName = (a) => companyName(String(a || '').replace(/\s*-?\s*(Class [A-C] )?(Common Stock|Ordinary Shares|Common Shares|American Depositary Shares)\s*$/i, ''));
const assetCell = (r) => (r.ticker
  ? `<a href="/congress-trades/stock/${encodeURIComponent(r.ticker)}"><strong>${e(r.ticker)}</strong></a> <span class="muted">${e(companyName(r.asset || ''))}</span>`
  : `<span>${e(r.asset || '')}</span>${r.asset_type ? ` <span class="muted small">${e(r.asset_type)}</span>` : ''}`);

function table(rows, { member = true, asset = true } = {}) {
  if (!rows.length) return '<p class="note">No trades reported in this period.</p>';
  return `<div class="table-wrap"><table class="insider"><thead><tr>${member ? '<th>Member</th>' : ''}${asset ? '<th>Asset</th>' : ''}<th>Type</th><th class="num">Amount</th><th>Traded</th><th>Disclosed</th><th>Owner</th></tr></thead><tbody>${rows.map((r) => `<tr>
${member ? `<td><a href="/congress-trades/${e(r.slug)}">${e(who(r))}</a> <span class="muted small">${e(tag(r))}</span></td>` : ''}
${asset ? `<td>${assetCell(r)}</td>` : ''}
<td class="${typeCls(r.type)}">${e(r.type || '')}</td>
<td class="num">${e(range(r.amt_lo, r.amt_hi))}</td>
<td class="muted">${e(d(r.tdate))}</td>
<td class="muted"><a href="${e(r.url)}" rel="nofollow noopener" class="muted">${e(d(r.filed))}</a></td>
<td class="muted small">${e(r.owner || '')}</td>
</tr>`).join('')}</tbody></table></div>`;
}

const NOTE = '<p class="note">Source: Periodic Transaction Reports filed under the STOCK Act with the House Clerk and the Senate Office of Public Records. Members report amounts in ranges, up to 45 days after the trade. Hand-written paper reports are not parsed; follow the date link to see any original report. Not investment advice.</p>';

// GET /congress-trades
export async function onRequestGet({ env, request }) {
  const url = new URL(request.url);
  let x;
  try { x = await rpc(env, 'tt_congress_feed', { p_days: 30, p_limit: 150 }); } catch (err) {
    return html(page({ title: `Congress stock trades | ${SITE_NAME}`, description: '', path: '/congress-trades', body: '<h1>Congress stock trades</h1><p class="note">This page is temporarily unavailable.</p>' }), { maxAge: 60 });
  }
  const top = (x.top || []).slice(0, 12);
  const lede = x.n_trades
    ? `Members of Congress disclosed ${Number(x.n_trades).toLocaleString('en-US')} trades in ${x.n_filings} reports over the past 30 days.${top[0] ? ` The most widely traded stock was ${top[0].ticker}, traded by ${top[0].n} member${top[0].n === 1 ? '' : 's'}.` : ''}`
    : 'No trades have been disclosed in the past 30 days yet.';
  const faq = [
    ['Can members of Congress trade stocks?', 'Yes. The STOCK Act of 2012 lets them trade but requires a public report of any trade over $1,000 by them, their spouse or dependent children, within 45 days.'],
    ['Why are amounts shown as ranges?', 'The disclosure form asks only for a range, such as $1,001 to $15,000, not the exact amount or price.'],
    ['Why can a trade show up weeks later?', 'Members have up to 30 days after learning of a trade, and no more than 45 days after it, to report it. The table shows both the trade date and the date it was disclosed.'],
  ];
  const ld = { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) };
  const body = `<h1>Congress stock trades</h1>
<p class="lede">${e(lede)}</p>
${top.length ? `<h2 id="popular">Most traded stocks, past 30 days</h2>
<div class="table-wrap"><table class="narrow-table wide"><thead><tr><th>Stock</th><th class="num">Members</th><th class="num">Buys</th><th class="num">Sales</th></tr></thead><tbody>${top.map((t) => `<tr><td><a href="/congress-trades/stock/${encodeURIComponent(t.ticker)}"><strong>${e(t.ticker)}</strong></a> <span class="muted">${e(assetName(t.asset))}</span></td><td class="num">${t.n}</td><td class="num">${t.buys}</td><td class="num">${t.sells}</td></tr>`).join('')}</tbody></table></div>` : ''}
<h2 id="latest">Latest disclosed trades</h2>
${table(x.trades || [])}
${(x.active || []).length ? `<h2 id="active">Most active traders, past 30 days</h2><p>${x.active.map((m) => `<a href="/congress-trades/${e(m.slug)}">${e(who(m))}</a> <span class="muted small">${e(tag(m))} · ${m.n}</span>`).join(' · ')}</p>` : ''}
<p><a href="/congress-trades/members">All members with disclosed trades</a></p>
<h2 id="faq">Questions</h2>
<div class="faq">${faq.map(([q, a]) => `<h3>${e(q)}</h3><p>${e(a)}</p>`).join('')}</div>
${NOTE}`;
  return html(page({
    title: `Congress Stock Trades: What Members of Congress Are Buying and Selling | ${SITE_NAME}`,
    description: 'Stock trades disclosed by US senators and representatives under the STOCK Act: latest trades, most-traded stocks and the most active members, from official filings.',
    canonical: `${url.origin}/congress-trades`, path: '/congress-trades', body, jsonld: ld,
  }), { maxAge: 1800 });
}

// GET /congress-trades/:slug  (also /congress-trades/members)
export async function member({ env, params, request }) {
  const url = new URL(request.url);
  const slug = String(params.slug || '');
  if (slug === 'members') return members({ env, request });
  if (!/^[a-z0-9-]{2,80}$/.test(slug)) return notFound();
  let m;
  try { m = await rpc(env, 'tt_congress_member', { p_slug: slug }); } catch (err) {
    return html(page({ title: SITE_NAME, description: '', body: '<p class="note">This page is temporarily unavailable.</p>' }), { maxAge: 60 });
  }
  if (!m) return notFound();
  const t = m.trades || [];
  const buys = t.filter((r) => r.type === 'Purchase').length, sells = t.filter((r) => /^Sale/.test(r.type || '')).length;
  const title = `${m.chamber === 'S' ? 'Sen.' : 'Rep.'} ${m.member}`;
  const role = `${PARTY[m.party] || 'Member'}${m.state ? `, ${m.state}` : ''}${m.chamber === 'H' && m.district && m.district !== '0' ? ` district ${+m.district || m.district}` : ''}`;
  const lede = `${title} (${role}) has disclosed ${t.length} trade${t.length === 1 ? '' : 's'} in ${m.n_filings} report${m.n_filings === 1 ? '' : 's'} since we began tracking: ${buys} purchase${buys === 1 ? '' : 's'} and ${sells} sale${sells === 1 ? '' : 's'}.` +
    ((m.top || [])[0] ? ` Most traded: ${m.top.slice(0, 3).map((x) => x.ticker).join(', ')}.` : '') + (m.paper ? ` ${m.paper} hand-written report${m.paper === 1 ? ' is' : 's are'} not included.` : '');
  const body = `<p class="crumbs"><a href="/congress-trades">Congress trades</a></p>
<h1>${e(title)} stock trades</h1>
<p class="lede">${e(lede)}</p>
${table(t, { member: false })}
${NOTE}`;
  return html(page({
    title: `${m.member} Stock Trades (${m.party || ''}-${m.state || ''}) — Disclosed Buys and Sales | ${SITE_NAME}`,
    description: `Stock trades disclosed by ${title}, ${role}: ${buys} purchases and ${sells} sales from official STOCK Act reports.`,
    canonical: `${url.origin}/congress-trades/${slug}`, path: '/congress-trades', body,
    crumbs: [['Home', '/'], ['Congress trades', '/congress-trades'], [m.member, `/congress-trades/${slug}`]],
  }), { maxAge: 3600 });
}

async function members({ env, request }) {
  const url = new URL(request.url);
  let list = [];
  try { list = await rpc(env, 'tt_congress_members'); } catch (err) { list = []; }
  const rows = list.map((m) => `<tr><td><a href="/congress-trades/${e(m.slug)}">${e(who(m))}</a></td><td>${e(tag(m))}</td><td class="num">${m.trades}</td><td class="num">${m.filings}</td><td class="muted">${e(d(m.last_filed))}</td></tr>`).join('');
  const body = `<p class="crumbs"><a href="/congress-trades">Congress trades</a></p>
<h1>Members of Congress who trade stocks</h1>
<p class="lede">${list.length} senators and representatives have filed periodic transaction reports since we began tracking, newest first.</p>
<div class="table-wrap"><table><thead><tr><th>Member</th><th>Party–state</th><th class="num">Trades</th><th class="num">Reports</th><th>Last report</th></tr></thead><tbody>${rows}</tbody></table></div>
${NOTE}`;
  return html(page({
    title: `Members of Congress Who Trade Stocks | ${SITE_NAME}`,
    description: 'Every senator and representative with disclosed stock trades, with trade counts and latest report dates.',
    canonical: `${url.origin}/congress-trades/members`, path: '/congress-trades', body,
  }), { maxAge: 3600 });
}

// GET /congress-trades/stock/:ticker
export async function stock({ env, params, request }) {
  const url = new URL(request.url);
  const raw = String(params.ticker || ''), T = raw.toUpperCase();
  if (!/^[A-Z0-9.-]{1,8}$/.test(T)) return notFound();
  if (raw !== T) return Response.redirect(`${url.origin}/congress-trades/stock/${encodeURIComponent(T)}`, 301);
  let x;
  try { x = await rpc(env, 'tt_congress_ticker', { p_ticker: T }); } catch (err) {
    return html(page({ title: SITE_NAME, description: '', body: '<p class="note">This page is temporarily unavailable.</p>' }), { maxAge: 60 });
  }
  if (!x) return notFound();
  const t = x.trades || [];
  const name = assetName(x.asset) || T;
  const nm = new Set(t.map((r) => r.slug)).size;
  const buys = t.filter((r) => r.type === 'Purchase').length, sells = t.filter((r) => /^Sale/.test(r.type || '')).length;
  const body = `<p class="crumbs"><a href="/congress-trades">Congress trades</a></p>
<h1>Congress trades in ${e(T)}</h1>
<p class="lede">${e(`${nm} member${nm === 1 ? '' : 's'} of Congress disclosed ${t.length} trade${t.length === 1 ? '' : 's'} in ${name} (${T}): ${buys} purchase${buys === 1 ? '' : 's'} and ${sells} sale${sells === 1 ? '' : 's'}.`)}</p>
${x.has_page ? `<p><a href="${companyLink(T)}">${e(T)} financials</a> · <a href="/insider-trading/${encodeURIComponent(T)}">${e(T)} insider trading</a></p>` : ''}
${table(t, { asset: false })}
${NOTE}`;
  return html(page({
    title: `${T} Congress Trading: Which Members of Congress Bought or Sold ${T} | ${SITE_NAME}`,
    description: `${nm} members of Congress disclosed trades in ${name} (${T}): ${buys} purchases and ${sells} sales, from official STOCK Act reports.`,
    canonical: `${url.origin}/congress-trades/stock/${encodeURIComponent(T)}`, path: '/congress-trades', body,
  }), { maxAge: 3600 });
}

function notFound() {
  return html(page({ title: `Not found | ${SITE_NAME}`, description: '', noindex: true, body: '<h1>No disclosed trades found</h1><p><a href="/congress-trades">See the latest Congress stock trades</a>.</p>' }), { status: 404, maxAge: 600 });
}
