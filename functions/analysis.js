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

// Rule-of-thumb checks some articles describe, computed from the latest official readings.
const CHECKS = {
  // Druckenmiller, 2000: a rising dollar, rising interest rates and rising oil together have preceded bad markets.
  'three-warning-lights': (by) => {
    const d = by.DTWEXBGS, r = by.DGS10, o = by.DCOILWTICO;
    if (!d || !r || !o || d.year_ago == null || r.year_ago == null || o.year_ago == null) return null;
    const rows = [
      ['Broad dollar index', `${((d.value / d.year_ago - 1) * 100).toFixed(1)}% vs a year ago`, d.value > d.year_ago, '/indicator/DTWEXBGS'],
      ['10-year Treasury yield', `${(r.value - r.year_ago >= 0 ? '+' : '')}${(r.value - r.year_ago).toFixed(2)} pts vs a year ago`, r.value > r.year_ago, '/indicator/DGS10'],
      ['WTI crude oil', `${((o.value / o.year_ago - 1) * 100).toFixed(1)}% vs a year ago`, o.value > o.year_ago, '/indicator/DCOILWTICO'],
    ];
    const on = rows.filter((x) => x[2]).length;
    return { title: 'The three warning lights today', verdict: `${on} of 3 are rising from a year ago.`, rows };
  },
  // Druckenmiller: the 10-year yield can drift toward nominal GDP growth if inflation returns.
  'yield-vs-nominal-gdp': (by) => {
    const r = by.DGS10, g = by.GDP;
    if (!r || !g) return null;
    const gap = g.value - r.value;
    return { title: '10-year yield vs nominal GDP growth', verdict: `Nominal GDP growth is ${gap >= 0 ? `${gap.toFixed(1)} points above` : `${(-gap).toFixed(1)} points below`} the 10-year yield.`,
      rows: [['10-year Treasury yield', `${r.value}% (${r.as_of})`, null, '/indicator/DGS10'], ['Nominal GDP growth, year over year', `${Number(g.value).toFixed(1)}% (${g.as_of})`, null, '/gdp']] };
  },
};
CHECKS['dimon-borrowing-stress'] = (by) => {
  const r = by.DGS10, c = by.HQMCB10YR;
  if (!r || !c) return null;
  const spread = c.value - r.value;
  const lo = 7 + spread + 4, hi = 7 + spread + 5;
  return { title: 'Dimon’s borrowing-cost scenario', verdict: `A strong company that borrows at about ${Number(c.value).toFixed(1)}% today would pay roughly ${lo.toFixed(1)}–${hi.toFixed(1)}% if the 10-year hit 7% and spreads widened 4–5 points.`,
    rows: [['10-year Treasury yield today', `${r.value}% (${r.as_of})`, null, '/indicator/DGS10'], ['High-quality corporate 10-year yield today', `${c.value}% (${c.as_of})`, null, '/indicator/HQMCB10YR'], ['Spread over Treasuries today', `${spread.toFixed(2)} pts`, null, '/indicator/GZSPREAD'], ['Scenario borrowing cost', `${lo.toFixed(1)}–${hi.toFixed(1)}%`, null, '/treasury-yields']] };
};
async function signalBox(env, names) {
  let rows = [];
  try { rows = await rpc(env, 'tt_catalog'); } catch (err) { return ''; }
  const by = Object.fromEntries((Array.isArray(rows) ? rows : []).map((r) => [r.series_id, r]));
  return names.map((n) => (CHECKS[n] ? CHECKS[n](by) : null)).filter(Boolean).map((c) => `<h2>${e(c.title)}</h2>
<p><strong>${e(c.verdict)}</strong> <span class="note">Calculated automatically from the latest official data.</span></p>
<div class="table-wrap"><table><tbody>${c.rows.map(([n, v, up, href]) => `<tr><td><a href="${href}">${e(n)}</a></td><td class="num">${e(v)}</td>${up == null ? '' : `<td>${up ? 'Rising' : 'Not rising'}</td>`}</tr>`).join('')}</tbody></table></div>`).join('\n');
}

// GET /analysis/:slug — one article.
export async function article({ env, params, request }) {
  const origin = new URL(request.url).origin;
  const a = await getArticle(env, rpc, String(params.slug || ''));
  if (!a) return html(page({ title: `Not found | ${SITE_NAME}`, description: '', noindex: true, body: '<h1>Article not found</h1><p><a href="/analysis">All analysis</a></p>' }), { status: 404, maxAge: 3600 });
  const live = (a.signals ? await signalBox(env, a.signals) : '') + (a.live ? await liveTable(env, a.live) : '');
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
