import { rpc, escapeHtml as e } from './_lib.js';
import { page, html, sourceLink, SITE_NAME } from './_layout.js';

const longDate = (d, wd = true) => new Date(d + 'T12:00:00Z').toLocaleDateString('en-US', { ...(wd ? { weekday: 'long' } : {}), month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
const unavailable = () => html(page({ title: SITE_NAME, description: '', body: '<p class="note">This page is temporarily unavailable.</p>' }), { status: 503, maxAge: 0 });

// GET /briefs — every daily market brief.
export async function onRequestGet({ env, request }) {
  const origin = new URL(request.url).origin;
  let list;
  try { list = await rpc(env, 'tt_brief_dates'); } catch (err) { return unavailable(); }
  list = Array.isArray(list) ? list : [];
  const body = `<h1>Daily market brief archive</h1>
<p class="lede">Each US trading day we summarize what moved stocks, bonds, the dollar and oil, which economic data came out, and what Americans searched for. Here is every brief we have published.</p>
<ul class="article-list">${list.map((b) => `<li><a href="/brief/${b.d}"><strong>${e(longDate(b.market_date || b.d))}</strong></a><p>${e(b.summary || '')}${(b.summary || '').length >= 220 ? '…' : ''}</p></li>`).join('')}</ul>
<p class="note">Today’s brief is on the <a href="/">home page</a>. For deeper explanations of the numbers, see our <a href="/analysis">analysis</a>.</p>`;
  return html(page({
    title: `Daily Stock Market Recap Archive | ${SITE_NAME}`,
    description: 'Archive of EconGlance daily market briefs: what moved US stocks, Treasury yields, the dollar and oil each trading day, plus the economic data released.',
    canonical: `${origin}/briefs`, path: '/briefs', body,
  }), { maxAge: 1800 });
}

// GET /brief/:date — one day's brief.
export async function day({ env, params, request }) {
  const origin = new URL(request.url).origin;
  const d = String(params.date || '');
  const nf = () => html(page({ title: `Not found | ${SITE_NAME}`, description: '', noindex: true, body: '<h1>No brief for that day</h1><p><a href="/briefs">All daily briefs</a></p>' }), { status: 404, maxAge: 600 });
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) return nf();
  let x;
  try { x = await rpc(env, 'tt_brief', { p_date: d }); } catch (err) { return unavailable(); }
  if (!x || !x.brief) return nf();
  const b = x.brief;
  const md = b.market_date || d;
  const when = longDate(md);
  const body = `<p class="crumbs"><a href="/briefs">Daily briefs</a></p>
<article>
<h1>Stock market today: ${e(when)}</h1>
<p class="lede">${e(b.summary || '')}</p>
${(b.headlines || []).length ? `<h2>What moved markets</h2><ul class="list">${b.headlines.map((h) => `<li>${e(h.text)} <span class="src">${sourceLink(h.url, h.source)}</span></li>`).join('')}</ul>` : ''}
${(b.econ || []).length ? `<h2>Economic data released</h2><div class="table-wrap"><table><thead><tr><th>Indicator</th><th>Actual</th><th>Forecast</th><th>Prior</th><th>Source</th></tr></thead><tbody>${b.econ.map((r) => `<tr><td>${e(r.name)}</td><td class="num">${e(r.actual)}</td><td class="num">${e(r.forecast || '—')}</td><td class="num">${e(r.prior || '—')}</td><td>${sourceLink(r.url, r.source)}</td></tr>`).join('')}</tbody></table></div>` : ''}
${(b.trends || []).length ? `<h2>What America searched</h2><p class="note">Top Google Trends searches in the US${b.trend_time ? `, captured ${e(b.trend_time)}` : ''}.</p><ol class="trends">${b.trends.map((t) => `<li><span class="rk">${e(t.rank)}</span><span class="kw">${e(t.keyword)}${t.context ? `<small>${e(t.context)}</small>` : ''}</span>${t.traffic ? `<span class="tr">${e(t.traffic)} searches</span>` : ''}</li>`).join('')}</ol>` : ''}
</article>
<p class="pager">${x.prev ? `<a href="/brief/${x.prev}">← Previous brief</a>` : ''}${x.prev && x.next ? ' · ' : ''}${x.next ? `<a href="/brief/${x.next}">Next brief →</a>` : ''} · <a href="/briefs">All briefs</a> · <a href="/analysis">Analysis</a></p>
<p class="note">Summaries are written from the news sources linked above and official data. For information only, not investment advice.</p>`;
  return html(page({
    title: `Stock Market Today, ${longDate(md, false)}: What Moved Stocks, Yields and Oil | ${SITE_NAME}`,
    description: (b.summary || `US market recap for ${when}.`).slice(0, 300),
    canonical: `${origin}/brief/${x.superseded_by || d}`, path: '/briefs', body,
    noindex: !!x.superseded_by,  // an earlier draft of the same trading day's brief
    crumbs: [['Home', '/'], ['Daily briefs', '/briefs'], [when, `/brief/${d}`]],
  }), { maxAge: 3600 });
}
