import { rpc, escapeHtml as e } from '../_lib.js';
import { page, html, SITE_NAME } from '../_layout.js';
import { money, moneyWords, dateText, companyName, investorLink, quarterName, renderInvestorHoldings } from '../_fin.js';
import { moveLists, subscribeForm, quarterSlug, FLOW_NOTE } from '../_moves.js';
import { berkshireStudy } from '../_buffett.js';

const SLUG = /^[a-z0-9-]{2,60}$/;
// GET /investor/:slug — a famous investor's latest 13F portfolio and what changed.
export async function onRequestGet(context) {
  const { env, params, request } = context;
  const slug = String(params.slug || '').toLowerCase();
  if (!SLUG.test(slug)) return notFound();
  let d;
  try { d = await rpc(env, 'tt_investor', { p_slug: slug, p_full: false }); } catch (err) {
    return html(page({ title: SITE_NAME, description: '', body: '<p class="note">This page is temporarily unavailable.</p>' }), { status: 503, maxAge: 0 });
  }
  if (!d) return notFound();
  const origin = new URL(request.url).origin;
  const q = quarterName(d.period), pq = quarterName(d.prev_period);
  const c = d.counts || {};
  const stocks = (d.holdings || []).filter((h) => !h.put_call);
  const top = stocks.slice(0, 3).map((h) => companyName(h.issuer)).join(', ');
  const top10 = stocks.slice(0, 10).reduce((a, h) => a + (+h.pct || 0), 0);
  const chg = d.prev_total ? ((d.total_value / d.prev_total - 1) * 100) : null;
  const brk = slug === 'berkshire-hathaway'; // known as Warren Buffett's portfolio; Greg Abel has run it since 2026
  const who = d.person && !brk ? `${d.person}’s ` : '';
  const lede = `${e(d.name)} reported ${moneyWords(d.total_value)} in US-listed stock holdings at the end of ${e(q)}, across ${d.n_positions} positions, in a 13F filing on ${e(dateText(d.filed))}.` +
    (top ? ` The largest were ${e(top)}; the top 10 made up ${top10.toFixed(0)}% of the portfolio.` : '') +
    (d.prev_period ? ` Since ${e(pq)} it opened ${c.new || 0} new position${c.new === 1 ? '' : 's'}, added to ${c.added || 0}, cut ${c.reduced || 0} and sold out of ${c.sold || 0}.` : '');
  const stats = [
    ['Portfolio value', money(d.total_value), q],
    ['Positions', String(d.n_positions), ''],
    ['Change in value', chg != null ? `${chg > 0 ? '+' : ''}${chg.toFixed(1)}%` : '—', d.prev_period ? `vs. ${pq}` : ''],
    ['New / sold out', `${c.new || 0} / ${c.sold || 0}`, d.prev_period ? `since ${pq}` : ''],
  ].map(([l, v, s]) => `<div class="stat"><div class="stat-label">${e(l)}</div><div class="stat-value">${e(v)}</div>${s ? `<div class="stat-sub">${e(s)}</div>` : ''}</div>`).join('');
  const secUrl = `https://www.sec.gov/cgi-bin/browse-edgar?action=getcompany&CIK=${d.src_cik || d.cik}&type=13F-HR&dateb=&owner=include&count=40`;
  const short = String((!brk && d.person) || d.name).replace(/\s*\(.*\)$/, '');
  const notice = d.note ? `<p class="notice">${e(d.note)}${d.status !== 'ok' ? ` The figures below are from the last report we have, for ${e(q)}.` : ''}</p>` : (d.status === 'stopped filing' ? `<p class="notice">No 13F has been filed since ${e(dateText(d.filed))}. The figures below are from that last report.</p>` : '');
  const moves = d.prev_period ? `<h2 id="moves">Every buy and sale in ${e(q)}</h2>${moveLists(d.buys, d.sells, { buyTitle: 'Bought (new or added)', sellTitle: 'Sold (cut or sold out)', show: 12 })}<p class="note small">${e(FLOW_NOTE)} <a href="/13f/${quarterSlug(d.period)}">What other famous investors bought in ${e(q)}</a>.</p>` : '';
  const follow = d.status === 'ok' ? subscribeForm({ follow: slug, title: `Email me when ${short} files a new 13F`, text: 'We send the biggest buys and sales the day the report comes out, plus a weekly market brief you can turn off. Free, unsubscribe any time.', source: 'investor', button: 'Follow' }) : '';
  const playbook = slug === 'duquesne-family-office' ? '<p class="note">See also: <a href="/playbooks/druckenmiller-checklist">the Druckenmiller macro checklist</a>.</p>'
    : slug === 'berkshire-hathaway' ? '<p class="note">See also: <a href="/playbooks/buffett-look-through-earnings">what these companies earned for Berkshire</a> and <a href="/playbooks/buffett-indicator">the Buffett Indicator today</a>.</p>'
    : slug === 'bridgewater-associates' ? '<p class="note">See also: <a href="/playbooks/dalio-debt-cycle">Ray Dalio’s debt-cycle dashboard</a>.</p>' : '';

  // What a copy of the largest holdings would look like at the quarter-end price (value divided by shares).
  const seen = {}; // two share classes under one ticker count as one holding
  for (const h of stocks.slice(0, 30)) if (h.ticker && +h.shares > 0 && +h.value > 0) { const x = (seen[h.ticker] ||= { n: companyName(h.issuer), v: 0, s: 0, p: 0 }); x.v += +h.value; x.s += +h.shares; x.p += +h.pct || 0; }
  const own = Object.entries(seen).sort((a, b) => b[1].p - a[1].p).slice(0, 20).map(([t, x]) => [t, x.n, +(x.v / x.s).toFixed(2), +x.p.toFixed(2)]);
  const copy = d.status === 'ok' && own.length >= 3 ? `<h2 id="copy">What would a copy look like?</h2>
<p>Split your own money over ${e(brk ? 'Berkshire’s' : `${short}’s`)} largest holdings and see how many shares that is. The holdings and prices are from the end of ${e(q)}, so they are months old by now.</p>
<form class="controls" data-tool="copyport" data-rows='${e(JSON.stringify(own))}'><label>Your money, $ <input type="number" name="money" value="10000" min="0" step="1000" inputmode="decimal"></label><label>Holdings <input type="number" name="n" value="${Math.min(10, own.length)}" min="1" max="${own.length}" step="1" inputmode="numeric"></label><label>Split <select name="how"><option value="same">In equal parts</option><option value="size">Like the fund</option></select></label><label>Largest holding <select name="skip"><option value="0">Include it</option><option value="1">Leave it out</option></select></label></form>
<div class="panel" data-copyport-out aria-live="polite"></div>
<p class="note">In tests by the fund manager Meb Faber, three to ten holdings in equal parts did better than copying the largest one. Even a good copy trailed the index for years at a time: <a href="/13f#copy">what he found</a>. Not investment advice.</p>` : '';

  const body = `<p class="crumbs"><a href="/investors">Famous investors</a>${d.person ? ` · ${e(brk ? d.name : d.person)}` : ''}</p>
<h1>${e(who)}${e(d.name)} portfolio: ${e(q)} 13F holdings</h1>
<p class="lede">${lede}</p>
${notice}${playbook}
<div class="stat-row">${stats}</div>
${moves}
${follow}
<h2 id="holdings">Holdings</h2>
<div id="inv-holdings" data-slug="${e(slug)}">${renderInvestorHoldings(d)}</div>
<p class="login-hint" id="inv-more"><button type="button" class="link-btn" id="inv-all">Show all ${d.n_positions} positions</button> — free with an account. <a href="/login">Sign in</a></p>
${copy}
${brk ? berkshireStudy(d) : ''}
<section><h2>About this data</h2><p class="note">From ${e(d.filer || d.name)}’s Form 13F filings with the SEC. 13F reports show US-listed stocks, ETFs and options held at the end of each quarter, filed up to 45 days later; they leave out short positions, cash, bonds and non-US holdings, so they are only part of the picture. Option rows show the value of the shares underlying the options and are not counted in the portfolio total. ${d.person ? `${e(brk ? d.name : d.person)} is not affiliated with and does not endorse EconGlance. ` : ''}<a href="${e(secUrl)}" rel="nofollow noopener" target="_blank">View the filings on SEC EDGAR</a>. Not investment advice.</p></section>`;
  return html(page({
    title: brk ? `Berkshire Hathaway Portfolio (${q}): Warren Buffett’s Company, 13F Holdings | ${SITE_NAME}` : `${who}${d.name} Portfolio (${q}): Latest 13F Holdings | ${SITE_NAME}`,
    description: `${d.name}${brk ? ', the company Warren Buffett built,' : d.person ? ` (${d.person})` : ''} held ${moneyWords(d.total_value)} in ${d.n_positions} US stocks at the end of ${q}${top ? `, led by ${top}` : ''}. New buys, sales and full holdings from SEC filings.`,
    canonical: `${origin}${investorLink(slug)}`, body,
    scripts: `<script src="/investor.js" defer></script>${brk || copy ? '<script src="/books.js?v=15" defer></script>' : ''}`,
  }), { maxAge: 3600 });
}
function notFound() {
  return new Response(page({ title: `Investor not found | ${SITE_NAME}`, description: '', body: '<h1>Investor not found</h1><p><a href="/investors">See all investors</a></p>' }), { status: 404, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'public, max-age=300' } });
}
