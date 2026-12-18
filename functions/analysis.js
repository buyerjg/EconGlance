import { rpc, escapeHtml as e } from './_lib.js';
import { page, html, SITE_NAME } from './_layout.js';
import { allArticles, getArticle } from './_articles.js';

const longDate = (d) => new Date(d + 'T12:00:00Z').toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' });

// GET /analysis — every written article, newest first.
export async function onRequestGet({ env, request }) {
  const origin = new URL(request.url).origin;
  const list = await allArticles(env, rpc);
  const body = `<h1>Analysis</h1>
<p class="lede">Plain-English explanations of the economic data behind the headlines: what was released, why it matters and what it means for your money. Every figure links to the official series it comes from.</p>
<ul class="article-list">${list.map((a) => `<li><a href="/analysis/${a.slug}"><strong>${e(a.title)}</strong></a><p>${e(a.dek)}</p><p class="note">${e(longDate(a.date))} · ${e((a.tags || []).join(', '))}</p></li>`).join('')}</ul>
<p class="note">Looking for the day-by-day market recap? See the <a href="/briefs">daily brief archive</a>.</p>`;
  return html(page({
    title: `Economic Analysis: Inflation, Rates, Jobs and the Fed Explained | ${SITE_NAME}`,
    description: 'Plain-English analysis of US economic data: the Fed, inflation, jobs, Treasury yields, mortgage rates and savings, with links to the official numbers.',
    canonical: `${origin}/analysis`, path: '/analysis', body,
  }), { maxAge: 3600 });
}

const fmtV = (v, unit) => (v == null ? '—' : `${Number(v).toLocaleString('en-US', { maximumFractionDigits: 2 })}${unit && /%/.test(unit) ? '%' : ''}`);
const unitLabel = (u) => (u && !/^%$/.test(u) ? u.replace(/^%\s*/, '') : '');

// A table of the latest official readings for the series an article tracks, so the article stays useful after it is published.
async function liveTable(env, ids) {
  let rows = [];
  try { rows = await rpc(env, 'tt_catalog'); } catch (err) { return ''; }
  const by = Object.fromEntries((Array.isArray(rows) ? rows : []).map((r) => [r.series_id, r]));
  const list = ids.map(([id, why]) => [by[id], why, id]).filter(([r]) => r);
  if (!list.length) return '';
  return `<h2 id="live">The signals today</h2>
<p class="note">Latest official readings, updated automatically. Click a name for the full history.</p>
<div class="table-wrap"><table><thead><tr><th>Signal</th><th>Latest</th><th>A year ago</th><th>As of</th><th>What it tells you</th></tr></thead><tbody>
${list.map(([r, why, id]) => `<tr><td><a href="/indicator/${id}">${e(r.name)}</a>${unitLabel(r.unit) ? ` <small>(${e(unitLabel(r.unit))})</small>` : ''}</td><td class="num">${e(fmtV(r.value, r.unit))}</td><td class="num">${e(fmtV(r.year_ago, r.unit))}</td><td>${e(r.as_of || '')}</td><td>${e(why)}</td></tr>`).join('')}
</tbody></table></div>`;
}

// GET /analysis/:slug — one article.
export async function article({ env, params, request }) {
  const origin = new URL(request.url).origin;
  const a = await getArticle(env, rpc, String(params.slug || ''));
  if (!a) return html(page({ title: `Not found | ${SITE_NAME}`, description: '', noindex: true, body: '<h1>Article not found</h1><p><a href="/analysis">All analysis</a></p>' }), { status: 404, maxAge: 3600 });
  const live = a.live ? await liveTable(env, a.live) : '';
  const more = (await allArticles(env, rpc)).filter((x) => x.slug !== a.slug).slice(0, 4);
  const url = `${origin}/analysis/${a.slug}`;
  const ld = {
    '@context': 'https://schema.org', '@type': 'Article', headline: a.title, description: a.dek,
    datePublished: a.date, dateModified: a.updated || a.date, mainEntityOfPage: url,
    author: { '@type': 'Organization', name: SITE_NAME, url: origin },
    publisher: { '@type': 'Organization', name: SITE_NAME, logo: { '@type': 'ImageObject', url: `${origin}/og.png` } },
  };
  const body = `<p class="crumbs"><a href="/analysis">Analysis</a></p>
<article class="prose">
<h1>${e(a.title)}</h1>
<p class="lede">${e(a.dek)}</p>
<p class="note">By the ${SITE_NAME} team · ${e(longDate(a.date))}${a.updated ? ` · Updated ${e(longDate(a.updated))}` : ''}</p>
${a.html}
${live}
<h2>The data behind this article</h2>
<ul>${(a.links || []).map(([u, t]) => `<li><a href="${u}">${e(t)}</a></li>`).join('')}</ul>
<p class="note">Figures are the latest official readings available when the article was written; follow the links for current numbers. For information only, not investment advice.</p>
</article>
<section><h2>More analysis</h2><ul class="list">${more.map((x) => `<li><a href="/analysis/${x.slug}">${e(x.title)}</a></li>`).join('')}</ul></section>`;
  return html(page({
    title: `${a.title} | ${SITE_NAME}`, description: a.dek, canonical: url, path: '/analysis', body, jsonld: ld,
    crumbs: [['Home', '/'], ['Analysis', '/analysis'], [a.title, `/analysis/${a.slug}`]],
  }), { maxAge: 3600 });
}
