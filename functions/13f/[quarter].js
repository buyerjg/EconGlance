import { rpc, escapeHtml as e } from '../_lib.js';
import { page, html, SITE_NAME } from '../_layout.js';
import { money, quarterName } from '../_fin.js';
import { quarterSlug, quarterFromSlug, subscribeForm, stockCell, whoList, FLOW_NOTE } from '../_moves.js';

// GET /13f/2026-q3 — what famous investors bought and sold most in one quarter.
export async function onRequestGet(context) {
  const { env, params, request } = context;
  const origin = new URL(request.url).origin;
  const period = quarterFromSlug(params.quarter);
  if (!period) return notFound(origin);
  let d;
  try { d = await rpc(env, 'tt_13f_quarter', { p_period: period }); } catch (err) {
    return html(page({ title: SITE_NAME, description: '', body: '<p class="note">This page is temporarily unavailable.</p>' }), { status: 503, maxAge: 0 });
  }
  if (!d || !d.n_managers) return notFound(origin, d && d.periods);
  const qn = quarterName(d.period);

  const table = (rows, cols) => `<div class="table-wrap"><table><thead><tr><th>#</th><th>Stock</th>${cols.map((c) => `<th class="num">${e(c[0])}</th>`).join('')}<th>Who</th></tr></thead><tbody>${
    rows.map((s, i) => `<tr><td class="num muted">${i + 1}</td><td>${stockCell(s.name, s.ticker, s.has_page !== false)}</td>${cols.map((c) => `<td class="num">${c[1](s)}</td>`).join('')}<td>${whoList(s.who, 4)}</td></tr>`).join('')
  }</tbody></table></div>`;

  const bought = table((d.bought || []).slice(0, 25), [['Buying', (s) => s.n_buyers], ['New', (s) => s.n_new], ['Est. net $', (s) => money(s.flow, { sign: true })]]);
  const sold = table((d.sold || []).slice(0, 25), [['Selling', (s) => s.n_sellers], ['Sold out', (s) => s.n_soldout], ['Est. net $', (s) => money(s.flow, { sign: true })]]);
  const fresh = table((d.new || []).slice(0, 15), [['New positions', (s) => s.n_new], ['Est. $', (s) => money(s.flow)]]);
  const b0 = (d.bought || [])[0], s0 = (d.sold || [])[0];
  const lede = `We compared the ${e(qn)} 13F reports of ${d.n_managers} well-known investors with their previous quarter.` +
    (b0 ? ` The most widely bought stock was ${e(b0.name)}${b0.ticker ? ` (${e(b0.ticker)})` : ''}, which ${b0.n_buyers} of them opened or added to.` : '') +
    (s0 ? ` The most widely sold was ${e(s0.name)}${s0.ticker ? ` (${e(s0.ticker)})` : ''}, cut or sold by ${s0.n_sellers}.` : '');
  const others = (d.periods || []).filter((p) => p !== d.period).slice(0, 6)
    .map((p) => `<a href="/13f/${quarterSlug(p)}">${e(quarterName(p))}</a>`).join(' · ');
  const who = (d.managers || []).map((m) => `<a href="/investor/${e(m.slug)}">${e(String(m.person || m.name).replace(/\s*\(.*\)$/, ''))}</a>`).join(', ');

  const body = `<p class="crumbs"><a href="/13f">Latest 13F filings</a> · ${e(qn)}</p>
<h1>What famous investors bought and sold in ${e(qn)}</h1>
<p class="lede">${lede}</p>
<h2 id="bought">Most bought</h2>
<p class="note">Ranked by how many of these investors opened or added to the position.</p>
${bought}
<h2 id="sold">Most sold</h2>
<p class="note">Ranked by how many cut the position or sold out of it.</p>
${sold}
<h2 id="new">Most popular new positions</h2>
${fresh}
${subscribeForm({ title: 'Get the next quarter’s list by email', text: 'We email you when famous investors file their next 13F reports. Free, unsubscribe any time.', source: 'quarter', button: 'Email me', all13f: true })}
<h2 id="method">How this list works</h2>
<p class="note">Investors included: ${who}. ${e(FLOW_NOTE)} Only stock and ETF positions are counted, not options. 13F reports show holdings at quarter-end and are filed up to 45 days later. Not investment advice.</p>
${others ? `<p class="note">Other quarters: ${others}</p>` : ''}`;

  return html(page({
    title: `What Hedge Funds and Famous Investors Bought in ${qn} (13F) | ${SITE_NAME}`,
    description: `The stocks famous investors bought and sold most in ${qn}, from ${d.n_managers} 13F reports${b0 ? `: most bought ${b0.name}` : ''}${s0 ? `, most sold ${s0.name}` : ''}.`,
    canonical: `${origin}/13f/${quarterSlug(d.period)}`, path: `/13f/${quarterSlug(d.period)}`, body,
  }), { maxAge: 3600 });
}

function notFound(origin, periods) {
  const links = (periods || []).map((p) => `<a href="/13f/${quarterSlug(p)}">${e(quarterName(p))}</a>`).join(' · ');
  return html(page({
    title: `Quarter not found | ${SITE_NAME}`, description: '', canonical: `${origin}/13f`, noindex: true, path: '/13f/x',
    body: `<h1>No 13F data for that quarter</h1><p>${links ? `Quarters we have: ${links}` : '<a href="/13f">See the latest 13F filings</a>'}</p>`,
  }), { status: 404, maxAge: 300 });
}
