import { rpc, escapeHtml as e } from './_lib.js';
import { page, html, SITE_NAME } from './_layout.js';
import { TICKER, money, dateText, etfName, etfLink, etfReturns, companyLink } from './_fin.js';

export const pairSlug = (a, b) => { const [x, y] = [a, b].map((t) => t.toLowerCase()).sort(); return `${x}-vs-${y}`; };
const pct = (v, d = 1) => (v == null ? '—' : `${(+v).toFixed(d)}%`);

function verdict(o) {
  if (o >= 75) return 'nearly the same portfolio';
  if (o >= 50) return 'heavily overlapping';
  if (o >= 25) return 'partly overlapping';
  return 'mostly different';
}

// GET /compare-etfs — index of comparisons and a picker.
export async function index({ env, request }) {
  const url = new URL(request.url);
  const qa = (url.searchParams.get('a') || '').trim().toUpperCase(), qb = (url.searchParams.get('b') || '').trim().toUpperCase();
  if (TICKER.test(qa) && TICKER.test(qb) && qa !== qb) return Response.redirect(`${url.origin}/compare-etfs/${pairSlug(qa, qb)}`, 302);
  let pairs = [];
  try { pairs = await rpc(env, 'tt_etf_pairs'); } catch (err) { /* empty list */ }
  const popular = ['QQQ-SPY', 'SPY-VOO', 'IVV-VOO', 'VOO-VTI', 'QQQ-QQQM', 'SCHD-VYM', 'SCHD-VIG', 'SCHG-VUG', 'QQQ-VGT', 'JEPI-JEPQ', 'DGRO-SCHD', 'SMH-SOXX', 'VTI-VXUS', 'RSP-SPY'];
  const has = new Set(pairs.map((p) => `${p.a}-${p.b}`));
  const pop = popular.filter((k) => has.has(k)).map((k) => k.split('-'));
  const link = ([a, b]) => `<a href="/compare-etfs/${pairSlug(a, b)}">${e(a)} vs ${e(b)}</a>`;
  const byFund = {};
  for (const p of pairs) { (byFund[p.a] ||= []).push(p.b); (byFund[p.b] ||= []).push(p.a); }
  const funds = Object.keys(byFund).sort();
  const body = `<h1>Compare ETFs</h1>
<p class="lede">See how much two ETFs actually hold in common, side by side: shared stocks, overlap by weight, size and recent returns, from the funds’ own SEC filings.</p>
<form class="controls" method="get" action="/compare-etfs">
<label>First ETF<input name="a" required maxlength="6" placeholder="VOO" autocapitalize="characters"></label>
<label>Second ETF<input name="b" required maxlength="6" placeholder="QQQ" autocapitalize="characters"></label>
<button class="btn" type="submit">Compare</button>
</form>
<h2>Popular comparisons</h2>
<p>${pop.map(link).join(' · ')}</p>
<h2>All comparisons</h2>
<div class="table-wrap"><table><thead><tr><th>ETF</th><th>Compared with</th></tr></thead><tbody>${funds.map((f) => `<tr><td><a href="${etfLink(f)}"><strong>${e(f)}</strong></a></td><td>${byFund[f].sort().map((g) => link([f, g])).join(' · ')}</td></tr>`).join('')}</tbody></table></div>`;
  return html(page({
    title: `Compare ETFs: Overlap, Holdings and Returns Side by Side | ${SITE_NAME}`,
    description: 'Compare two ETFs: how much they overlap, which stocks they share, fund size and recent returns, from SEC N-PORT filings.',
    canonical: `${url.origin}/compare-etfs`, path: '/compare-etfs', body,
  }), { maxAge: 3600 });
}

// GET /compare-etfs/voo-vs-spy
export async function onRequestGet(context) {
  const { env, params, request } = context;
  if (!params.pair) return index(context);
  const url = new URL(request.url);
  const m = String(params.pair).match(/^([A-Za-z0-9.-]{1,6})-vs-([A-Za-z0-9.-]{1,6})$/);
  const notFound = () => html(page({ title: `Comparison not found | ${SITE_NAME}`, description: '', noindex: true, body: '<h1>We don’t have that comparison</h1><p>One of these funds isn’t in our ETF list yet. <a href="/compare-etfs">Pick two ETFs to compare</a>.</p>' }), { status: 404, maxAge: 300 });
  if (!m) return notFound();
  const A = m[1].toUpperCase(), B = m[2].toUpperCase();
  if (A === B) return Response.redirect(`${url.origin}${etfLink(A)}`, 301);
  const canon = pairSlug(A, B);
  if (params.pair !== canon) return Response.redirect(`${url.origin}/compare-etfs/${canon}`, 301);
  let d;
  try { d = await rpc(env, 'tt_etf_compare', { p_a: A, p_b: B }); } catch (err) {
    return html(page({ title: SITE_NAME, description: '', body: '<p class="note">This page is temporarily unavailable.</p>' }), { status: 503, maxAge: 0 });
  }
  if (!d) return notFound();
  const a = d.a, b = d.b, o = +d.overlap;
  // The stored top-50 lists give a floor; the rest of each fund could overlap by at most the smaller untracked share.
  const hi = Math.min(100, o + Math.max(0, Math.min(100 - (+a.top_cov || 100), 100 - (+b.top_cov || 100))));
  const range = Math.round(hi) - Math.round(o) >= 2 ? `${Math.round(o)}–${Math.round(hi)}%` : `${Math.round(o)}%`;
  const mid = (o + hi) / 2;
  const nm = (f) => etfName(f.name);
  const big = +a.net_assets >= +b.net_assets ? a : b, small = big === a ? b : a;
  const rA = etfReturns(a.ret ? { ...a, returns: [a.ret] } : a), rB = etfReturns(b.ret ? { ...b, returns: [b.ret] } : b);
  const q = (r) => (r.length && r.every(([, v]) => v != null) ? (r.reduce((x, [, v]) => x * (1 + v / 100), 1) - 1) * 100 : null);
  const both = (d.holdings || []).filter((h) => h.pa != null && h.pb != null);
  const onlyA = (d.holdings || []).filter((h) => h.pb == null).slice(0, 10);
  const onlyB = (d.holdings || []).filter((h) => h.pa == null).slice(0, 10);
  const hName = (h) => (h.ticker ? `<a href="${companyLink(h.ticker)}">${e(etfName(h.name || ''))}</a> <span class="muted">${e(h.ticker)}</span>` : e(etfName(h.name || '')));
  const lede = `${A} and ${B} are ${verdict(mid)}: between ${range.replace('–', '% and ')} of their assets are in the same stocks. Among each fund’s 50 largest positions, ${d.shared} stocks appear in both, overlapping by ${pct(o)} of assets. Those top 50 cover ${pct(a.top_cov)} of ${A} and ${pct(b.top_cov)} of ${B}; the rest could add up to ${pct(hi - o)} more.`;
  const row = (label, va, vb) => `<tr><th scope="row">${e(label)}</th><td class="num">${va}</td><td class="num">${vb}</td></tr>`;
  const side = `<div class="table-wrap"><table class="narrow-table wide"><thead><tr><th></th><th class="num"><a href="${etfLink(A)}">${e(A)}</a></th><th class="num"><a href="${etfLink(B)}">${e(B)}</a></th></tr></thead><tbody>
${row('Fund', e(nm(a)), e(nm(b)))}
${row(a.multi_class || b.multi_class ? 'Net assets*' : 'Net assets', e(money(a.net_assets)), e(money(b.net_assets)))}
${row('Holdings', Number(a.n_holdings || 0).toLocaleString('en-US'), Number(b.n_holdings || 0).toLocaleString('en-US'))}
${row('Top 10 weight', pct(a.top10_pct), pct(b.top10_pct))}
${row('3-month return', `${pct(q(rA), 2)}<div class="muted">to ${e(rA.length ? rA[2][0] : '—')}</div>`, `${pct(q(rB), 2)}<div class="muted">to ${e(rB.length ? rB[2][0] : '—')}</div>`)}
${row('Report date', e(dateText(a.rep_date)), e(dateText(b.rep_date)))}
</tbody></table></div>${a.multi_class || b.multi_class ? '<p class="note">* Whole fund, including mutual fund share classes.</p>' : ''}`;
  const sharedRows = both.slice(0, 25).map((h) => `<tr><td>${hName(h)}</td><td class="num">${pct(h.pa, 2)}</td><td class="num">${pct(h.pb, 2)}</td></tr>`).join('');
  const only = (list, t) => (list.length ? `<ul class="plain">${list.map((h) => `<li>${hName(h)} <span class="muted">${pct(t === 'a' ? h.pa : h.pb, 2)}</span></li>`).join('')}</ul>` : '<p class="note">None among the top 50.</p>');
  const peers = (list, self) => (list || []).filter((p) => p.t !== (self === A ? B : A)).slice(0, 5).map((p) => `<a href="/compare-etfs/${pairSlug(self, p.t)}">${e(self)} vs ${e(p.t)}</a> <span class="muted">up to ${pct(p.o, 0)}</span>`).join(' · ');
  const faq = [
    [`Is ${A} the same as ${B}?`, mid >= 75 ? `Close to it. An estimated ${range} of their assets are in the same stocks, so owning both adds little diversification.` : `No. An estimated ${range} of their assets are in the same stocks, and ${onlyA.length + onlyB.length > 0 ? `each holds big positions the other doesn’t` : 'their weights differ'}.`],
    [`Should I own both ${A} and ${B}?`, `Overlap is a guide to diversification, not a recommendation. With ${range} overlap, ${mid >= 50 ? 'much of your money would be in the same stocks twice' : 'the two funds add different exposure'}. Costs, taxes and your own goals matter too. This is not investment advice.`],
    [`Which is bigger, ${A} or ${B}?`, `${big.ticker} reported ${money(big.net_assets)} in net assets, against ${money(small.net_assets)} for ${small.ticker}${big.multi_class ? ` (${big.ticker}’s figure counts all of its fund’s share classes)` : ''}.`],
  ];
  const ld = { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.map(([qq, aa]) => ({ '@type': 'Question', name: qq, acceptedAnswer: { '@type': 'Answer', text: aa } })) };
  const body = `<p class="crumbs"><a href="/compare-etfs">Compare ETFs</a></p>
<h1>${e(A)} vs ${e(B)}: ${e(range)} overlap</h1>
<p class="lede">${e(lede)}</p>
<div class="stat-row">
<div class="stat"><div class="stat-label">Overlap by weight</div><div class="stat-value">${e(range)}</div><div class="stat-sub">${pct(o)} counted in the top 50</div></div>
<div class="stat"><div class="stat-label">Shared stocks</div><div class="stat-value">${d.shared}</div><div class="stat-sub">of each fund’s top 50</div></div>
<div class="stat"><div class="stat-label">${e(A)} 3-month return</div><div class="stat-value">${pct(q(rA), 1)}</div></div>
<div class="stat"><div class="stat-label">${e(B)} 3-month return</div><div class="stat-value">${pct(q(rB), 1)}</div></div>
</div>
<h2 id="side-by-side">Side by side</h2>
${side}
<h2 id="shared">Biggest shared holdings</h2>
${both.length ? `<div class="table-wrap"><table class="narrow-table wide"><thead><tr><th>Stock</th><th class="num">${e(A)} weight</th><th class="num">${e(B)} weight</th></tr></thead><tbody>${sharedRows}</tbody></table></div>` : '<p class="note">No stocks in common among the top 50 holdings.</p>'}
<div class="two-col">
<section><h2 id="only-a">Only in ${e(A)}</h2>${only(onlyA, 'a')}</section>
<section><h2 id="only-b">Only in ${e(B)}</h2>${only(onlyB, 'b')}</section>
</div>
<h2 id="faq">Questions</h2>
<div class="faq">${faq.map(([qq, aa]) => `<h3>${e(qq)}</h3><p>${e(aa)}</p>`).join('')}</div>
<h2>Similar comparisons</h2>
<p>${peers(d.peers_a, A)}</p><p>${peers(d.peers_b, B)}</p>
<p class="note">Source: each fund’s latest Form N-PORT filed with the SEC. Overlap is the sum, over stocks held by both, of the smaller of the two weights. We store each fund’s 50 largest positions, so the low end counts only those and the high end assumes the remaining positions overlap as much as they possibly could. Returns are the fund’s reported monthly total returns for the three months ending on its report date, so the periods can differ. Not investment advice.</p>`;
  return html(page({
    title: `${A} vs ${B}: ${range} Overlap, Holdings and Returns Compared | ${SITE_NAME}`,
    description: `${A} vs ${B}: ${d.shared} shared stocks among each fund's top 50 holdings and an estimated ${range} overlap by weight. Size, holdings and recent returns side by side.`,
    canonical: `${url.origin}/compare-etfs/${canon}`, path: '/compare-etfs', body, jsonld: ld,
    crumbs: [['Home', '/'], ['ETFs', '/etfs'], ['Compare ETFs', '/compare-etfs'], [`${A} vs ${B}`, `/compare-etfs/${canon}`]],
  }), { maxAge: 3600 });
}
