import { rpc, escapeHtml as e } from '../_lib.js';
import { page, html, SITE_NAME } from '../_layout.js';
import { PLAYBOOKS, makeData, buffettSeries, netLiquiditySeries, addMonths, isoDate, monthLabel, quarterLabel } from '../_playbooks.js';
import { lineChart } from '../_svg.js';
import { grahamScreen } from '../_graham.js';
import { lookThrough, indicatorStudy, indicatorSections, INDICATOR_SOURCES } from '../_buffett.js';
import { mungerScreen, mungerChecklist } from '../_munger.js';
import { lynchSorter } from '../_lynch.js';
import { fisherPoints } from '../_fisher.js';
import { pabraiBet } from '../_pabrai.js';
import { bogleCosts } from '../_bogle.js';
import { dorseyPage } from '../_dorsey.js';
import { marksTemperature } from '../_marks.js';
import { damodaranValue } from '../_damodaran.js';
import { doddPage } from '../_dodd.js';
import { outsidersPage } from '../_outsiders.js';
import { ltcmTest } from '../_ltcm.js';
import { bogleFund } from '../_bogle_fund.js';
import { schwedCheck } from '../_schwed.js';

const PAGES = {
  'graham-stock-screen': grahamScreen, 'buffett-look-through-earnings': lookThrough, 'munger-stock-screen': mungerScreen, 'munger-decision-checklist': mungerChecklist,
  'lynch-stock-sorter': lynchSorter, 'fisher-15-points': fisherPoints, 'pabrai-bet-calculator': pabraiBet, 'bogle-cost-calculator': bogleCosts,
  'dorsey-10-minute-test': dorseyPage, 'marks-market-temperature': marksTemperature, 'damodaran-value-calculator': damodaranValue,
  'graham-dodd-stock-test': doddPage, 'outsiders-ceo-scorecard': outsidersPage, 'ltcm-leverage-test': ltcmTest, 'bogle-fund-checkup': bogleFund, 'schwed-advice-check': schwedCheck,
};
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const TONE = { on: 'up', off: 'down', neutral: 'flat' };

// GET /playbooks/:name — one investor playbook computed from official data (?vs=YYYY-MM-DD to compare).
export async function onRequestGet(context) {
  const { env, params, request } = context;
  const name = String(params.name || '');
  const url = new URL(request.url);
  if (name === 'buffett-indicator') return buffett(env, url);
  if (name === 'fed-liquidity') return liquidity(env, url);
  if (Object.hasOwn(PAGES, name)) return PAGES[name](env, url);
  const pb = PLAYBOOKS[name];
  if (!pb) return html(page({ title: `Not found | ${SITE_NAME}`, description: '', body: '<h1>Playbook not found</h1><p><a href="/playbooks">All playbooks</a></p>' }), { maxAge: 300 });

  const today = isoDate(Date.now());
  const vsParam = url.searchParams.get('vs');
  const vs = vsParam && DATE.test(vsParam) && vsParam < today && vsParam >= '1991-01-01' ? vsParam : (pb.defaultVs || addMonths(today, -12));
  let obs = {};
  try { obs = await rpc(env, 'tt_obs', { p_ids: pb.series, p_start: addMonths(vs, -(pb.lookback || 12) - 3), p_monthly: true }); } catch (err) { obs = {}; }
  const D = makeData(obs);

  let on = 0, off = 0, n = 0;
  const rows = pb.items.map((it) => {
    let now = null, then = null;
    try { now = it.calc(D, today); then = it.calc(D, vs); } catch (err) { /* missing data */ }
    if (now) { n++; if (now.tone === 'on') on++; if (now.tone === 'off') off++; }
    const cell = (r) => r ? `<td><span class="pill ${TONE[r.tone] || 'flat'}">${e(r.label)}</span><div class="num-big">${e(r.value)}</div><div class="muted small">${e(r.text || '')}</div></td>` : '<td class="muted">—</td>';
    const changed = now && then && now.label !== then.label ? ' class="changed"' : '';
    return `<tr${changed}><th scope="row">${e(it.label)}<div class="muted small">${e(it.why)}</div></th>${cell(then)}${cell(now)}</tr>`;
  }).join('');
  const flips = pb.items.filter((it) => { try { const a = it.calc(D, today), b = it.calc(D, vs); return a && b && a.label !== b.label; } catch (err) { return false; } }).length;

  const vsLabel = vs === pb.defaultVs ? `${monthLabel(vs)}` : monthLabel(vs);
  const quick = [[pb.defaultVs, monthLabel(pb.defaultVs || '')], [addMonths(today, -3), '3 months ago'], [addMonths(today, -12), '1 year ago'], [addMonths(today, -60), '5 years ago']]
    .filter(([d]) => d).map(([d, l]) => `<a href="?vs=${d}"${d === vs ? ' class="active"' : ''}>${e(l)}</a>`).join('');

  const summary = name === 'druckenmiller-checklist'
    ? `Today ${on} of ${n} signals point to easy conditions for growth and risk-taking and ${off} point the other way. ${flips} of ${pb.items.length} have changed since ${vsLabel}.`
    : `${off} of ${n} measures are flashing warning signs today. ${flips} of ${pb.items.length} have changed category since ${vsLabel}.`;

  const body = `<p class="crumbs"><a href="/playbooks">Investor playbooks</a> · ${e(pb.investor)}</p>
<h1>${e(pb.title)}</h1>
${pb.intro.map((p) => `<p class="lede">${e(p)}</p>`).join('')}
${pb.related ? `<p class="note">Next: <a href="${pb.related[0]}">${e(pb.related[1])}</a>.</p>` : ''}
${pb.portfolio ? `<p class="note">What the fund owns now: <a href="/investor/${pb.portfolio}">latest 13F portfolio</a>.</p>` : ''}
${pb.article ? `<p class="note">The full method, explained: <a href="/analysis/${pb.article}">read the analysis</a>.</p>` : ''}
${pb.source ? `<p class="note">Source: <a href="${e(pb.source.url)}" rel="noopener" target="_blank">${e(pb.source.label)}</a></p>` : ''}
<div class="panel"><strong>${e(summary)}</strong></div>
<form class="controls" method="get"><label>Compare with <input type="date" name="vs" value="${e(vs)}" min="1991-01-01" max="${e(today)}"></label><button type="submit" class="btn">Compare</button></form>
<p class="quick-links">Quick compare: ${quick}</p>
<div class="table-wrap"><table class="playbook"><thead><tr><th>Signal</th><th>${e(vsLabel)}</th><th>Today</th></tr></thead><tbody>${rows}</tbody></table></div>
<p class="note">Rows highlighted have changed since ${e(vsLabel)}. Each reading uses the latest data for that period available in our database; past readings use revised data, so they can differ slightly from what was known at the time.</p>
${pb.notTracked && pb.notTracked.length ? `<h2>Not tracked here</h2><ul class="list">${pb.notTracked.map((x) => `<li>${e(x)}</li>`).join('')}</ul>` : ''}
<section><h2>About this page</h2><p class="note">${pb.book ? `This page applies ideas from The Intelligent Investor (Benjamin Graham, revised edition 1973) in our own words, with current official data from the Federal Reserve, BEA, BLS and the Treasury. Where he gave a number, we use it; the other cut-offs and all labels are ours. EconGlance is not affiliated with the book’s publisher or Graham’s estate.` : `This page summarizes publicly stated views of ${e(pb.investor)} and measures them with official data from the Federal Reserve, BEA, BLS and the Treasury. The labels (such as “Loose” or “Tightening”) are our own simple rules, not ${e(pb.investor)}’s. ${e(pb.investor)} is not affiliated with and does not endorse EconGlance.`} Not investment advice.</p></section>`;

  return html(page({
    title: `${pb.seoTitle} | ${SITE_NAME}`,
    description: pb.blurb,
    canonical: `${url.origin}/playbooks/${name}`,
    body,
  }), { maxAge: 3600 });
}

async function buffett(env, url) {
  const [obs, now] = await Promise.all([
    rpc(env, 'tt_obs', { p_ids: ['NCBEILQ027S', 'GDP'], p_start: '1950-01-01', p_monthly: false }).catch(() => ({})),
    rpc(env, 'tt_obs', { p_ids: ['BOGZ1FA106121075Q', 'DGS10'], p_start: addMonths(isoDate(Date.now()), -20), p_monthly: true }).catch(() => ({})),
  ]);
  const s = buffettSeries(obs);
  const last = s[s.length - 1];
  const body0 = '<h1>The Buffett Indicator</h1><p class="note">Data is temporarily unavailable.</p>';
  if (!last) return html(page({ title: `Buffett Indicator | ${SITE_NAME}`, description: '', body: body0 }), { status: 503, maxAge: 0 });
  const vals = s.map(([, v]) => v);
  const pctile = Math.round((vals.filter((v) => v < last[1]).length / vals.length) * 100);
  const avg = vals.reduce((a, b) => a + b, 0) / vals.length;
  const ago = s.find(([d]) => d === addMonths(last[0], -12));
  const peak = s.reduce((a, b) => (b[1] > a[1] ? b : a));
  const at = (d) => { const x = s.find(([dd]) => dd === d); return x ? x[1] : null; };
  const zone = pctile >= 90 ? 'far above its historical range' : pctile >= 70 ? 'above its historical average' : pctile >= 30 ? 'near its historical average' : 'below its historical average';
  const marks = [['2000-01-01', 'Dot-com peak (Q1 2000)'], ['2009-01-01', 'Financial-crisis low (Q1 2009)'], ['2021-10-01', 'Q4 2021']].map(([d, l]) => [l, at(d)]).filter(([, v]) => v != null);
  const more = indicatorSections(indicatorStudy(s, obs, now));
  const chart = s.filter(([d]) => d >= '1970-01-01').map(([d, v]) => [d.slice(0, 7), +v.toFixed(1)]);

  const body = `<p class="crumbs"><a href="/playbooks">Investor playbooks</a> · Warren Buffett</p>
<h1>The Buffett Indicator today: ${last[1].toFixed(0)}%</h1>
<p class="lede">The total market value of US companies’ stock was ${last[1].toFixed(0)}% of US GDP in ${e(quarterLabel(last[0]))}, the latest quarter reported by the Federal Reserve. That is ${zone} — higher than in ${pctile}% of quarters since 1950 — and compares with a long-run average of ${avg.toFixed(0)}%.</p>
<div class="stat-row">
  <div class="stat"><div class="stat-label">Market value / GDP</div><div class="stat-value">${last[1].toFixed(0)}%</div><div class="stat-sub">${e(quarterLabel(last[0]))}</div></div>
  <div class="stat"><div class="stat-label">A year earlier</div><div class="stat-value">${ago ? ago[1].toFixed(0) + '%' : '—'}</div></div>
  <div class="stat"><div class="stat-label">Historical rank</div><div class="stat-value">${pctile}th</div><div class="stat-sub">percentile since 1950</div></div>
  <div class="stat"><div class="stat-label">Record high</div><div class="stat-value">${peak[1].toFixed(0)}%</div><div class="stat-sub">${e(quarterLabel(peak[0]))}</div></div>
</div>
<section class="chart-box pb-chart" data-points='${e(JSON.stringify(chart))}' data-unit="%" aria-label="Buffett Indicator since 1970"><div class="legend"><span><i style="background:var(--accent)"></i>Stock market value as % of GDP</span><span><i style="background:var(--muted)"></i>Long-run average</span></div><div class="chart" data-avg="${avg.toFixed(1)}"></div></section>
${marks.length ? `<h2>Past turning points</h2><ul class="mini">${marks.map(([l, v]) => `<li><span>${e(l)}</span><span>${v.toFixed(0)}%</span></li>`).join('')}</ul>` : ''}
<h2>What it measures</h2>
<p>In a <a href="https://fortune.com/2001/12/10/warren-buffett-stock-market/" rel="noopener" target="_blank">2001 essay in Fortune</a>, Warren Buffett (1930–2026) said the ratio of the stock market’s total value to the size of the economy was probably the best single measure of where valuations stand. The idea is simple: over long periods, company values cannot grow much faster than the economy that produces their profits. A high reading means investors are paying a lot for each dollar of economic output.</p>
<p>He gave two marks. Buying at 70% to 80% was likely to work out well. Buying near 200%, he warned, was “playing with fire.” His own chart counted every listed US company and showed 133% when he wrote${more.was ? `; ours was ${more.was.toFixed(0)}% that quarter` : ''}, so read his marks as rough guides here.</p>
<p>It has limits. US companies now earn much of their profit abroad, interest rates change what investors will pay, and the ratio can stay high for years. It works better as a gauge of long-term expected returns than as a timing signal.</p>
${more.hist}
${more.sum10}
${more.did}
<h2>How we calculate it</h2>
<p class="note">Market value of US nonfinancial corporate equities (Federal Reserve Financial Accounts, Z.1, series NCBEILQ027S) divided by nominal GDP (BEA), both quarterly. Other sites use a total stock market index instead, which gives somewhat different levels; the trend is similar. Updated when the Fed publishes new quarterly data, about 10 weeks after each quarter. ${INDICATOR_SOURCES}</p>
<p><a href="/playbooks/buffett-look-through-earnings">What your own stocks earned for you</a> · <a href="/investor/berkshire-hathaway">Berkshire Hathaway’s portfolio</a> · <a href="/playbooks/marks-market-temperature">The market temperature</a></p>`;
  return html(page({
    title: `Buffett Indicator today: ${last[1].toFixed(0)}% (${quarterLabel(last[0])}) | ${SITE_NAME}`,
    description: `The Buffett Indicator (stock market value to GDP) is ${last[1].toFixed(0)}% as of ${quarterLabel(last[0])}, higher than ${pctile}% of quarters since 1950. Chart and history from Federal Reserve data.`,
    canonical: `${url.origin}/playbooks/buffett-indicator`,
    body,
    scripts: '<script src="/playbook.js" defer></script><script src="/books.js?v=4" defer></script>',
  }), { maxAge: 3600 });
}

// GET /playbooks/fed-liquidity
async function liquidity(env, url) {
  let obs = {};
  try { obs = await rpc(env, 'tt_obs', { p_ids: ['WALCL', 'WTREGEN', 'RRPONTSYD', 'WRESBAL'], p_start: '2015-01-01', p_monthly: false }); } catch (err) { obs = {}; }
  const S = netLiquiditySeries(obs);
  if (S.length < 60) return html(page({ title: `Fed net liquidity | ${SITE_NAME}`, description: '', body: '<h1>Fed net liquidity</h1><p class="note">Data is temporarily unavailable.</p>' }), { status: 503, maxAge: 0 });
  const last = S[S.length - 1];
  const back = (w) => S[Math.max(0, S.length - 1 - w)];
  const ch = (w) => last.net - back(w).net;
  const peak = S.reduce((a, b) => (b.net > a.net ? b : a));
  const res = (obs.WRESBAL || []).slice(-1)[0];
  const T = (v) => `$${v.toFixed(2)}T`, B = (v) => `${v >= 0 ? '+' : '−'}$${Math.round(Math.abs(v) * 1000).toLocaleString('en-US')}B`;
  const day = (d) => new Date(d + 'T00:00:00Z').toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
  const dir = ch(13) > 0.1 ? 'rising' : ch(13) < -0.1 ? 'draining' : 'roughly flat';
  const lede = `Net liquidity — the Federal Reserve’s balance sheet minus the cash the Treasury keeps at the Fed and money parked in the Fed’s overnight reverse-repo facility — was ${T(last.net)} in the week of ${day(last.d)}. It has been ${dir} over the past three months (${B(ch(13))}) and is ${B(ch(52))} from a year earlier. The peak was ${T(peak.net)} in ${monthLabel(peak.d)}.`;
  const rows = [['Fed balance sheet (total assets)', 'bs'], ['minus Treasury General Account', 'tga'], ['minus overnight reverse repos', 'rrp'], ['= Net liquidity', 'net']]
    .map(([n, k]) => `<tr${k === 'net' ? ' class="changed"' : ''}><td>${e(n)}</td><td class="num"><strong>${T(last[k])}</strong></td><td class="num">${B(last[k] - back(4)[k])}</td><td class="num">${B(last[k] - back(13)[k])}</td><td class="num">${B(last[k] - back(52)[k])}</td></tr>`).join('');
  const chart = lineChart([{ name: 'Net liquidity', points: S.map((x) => [x.d, +x.net.toFixed(3)]) }, { name: 'Fed balance sheet', points: S.map((x) => [x.d, +x.bs.toFixed(3)]) }], { unit: '', decimals: 1, label: 'Fed net liquidity and total assets, trillions of dollars, weekly since 2015' });
  const faq = [['What is net liquidity?', 'A rough gauge of how much central-bank money is circulating in financial markets. The Fed’s balance sheet adds money when it buys bonds; money the Treasury holds in its account at the Fed, and money funds park in the Fed’s reverse-repo facility, is taken out of circulation. Many macro investors subtract those two from the balance sheet.'],
    ['Why do investors watch it?', 'Stanley Druckenmiller has said that earnings don’t move the overall market; the Federal Reserve does, and that it is liquidity that moves markets. Changes in net liquidity have at times lined up with swings in stock prices, though the relationship is loose and not a timing tool.'],
    ['How often does it update?', 'Weekly. The Fed publishes its balance sheet and the Treasury account (H.4.1 release) on Thursday afternoons for the week through Wednesday; reverse-repo totals are published daily by the New York Fed.']];
  const ld = { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) };
  const body = `<p class="crumbs"><a href="/playbooks">Investor playbooks</a> · Stanley Druckenmiller</p>
<h1>Fed net liquidity today: ${T(last.net)} (${B(ch(13))} in 3 months)</h1>
<p class="lede">${e(lede)}</p>
<div class="stat-row">
<div class="stat"><div class="stat-label">Net liquidity</div><div class="stat-value">${T(last.net)}</div><div class="stat-sub">week of ${e(day(last.d))}</div></div>
<div class="stat"><div class="stat-label">3 months</div><div class="stat-value">${B(ch(13))}</div></div>
<div class="stat"><div class="stat-label">1 year</div><div class="stat-value">${B(ch(52))}</div></div>
<div class="stat"><div class="stat-label">Bank reserves</div><div class="stat-value">${res ? T(+res[1] / 1e6) : '—'}</div></div>
</div>
<h2 id="components">How it adds up</h2>
<div class="table-wrap"><table class="narrow-table wide"><thead><tr><th></th><th class="num">Latest</th><th class="num">4 weeks</th><th class="num">3 months</th><th class="num">1 year</th></tr></thead><tbody>${rows}</tbody></table></div>
<h2 id="trend">Net liquidity since 2015 ($ trillions)</h2>
${chart}
<p><a href="/playbooks/druckenmiller-checklist">The Druckenmiller checklist</a> · <a href="/fed-rate">Fed funds rate</a> · <a href="/fomc">FOMC meetings</a> · <a href="/treasury-yields">Treasury yields</a></p>
<h2 id="faq">Questions</h2>
<div class="faq">${faq.map(([q, a]) => `<h3>${e(q)}</h3><p>${e(a)}</p>`).join('')}</div>
<p class="note">Sources: Board of Governors of the Federal Reserve System, H.4.1 (total assets WALCL, Treasury General Account WTREGEN, reserve balances WRESBAL); Federal Reserve Bank of New York, overnight reverse repurchase agreements (RRPONTSYD); via FRED. Net liquidity is a market convention, not an official Fed measure. Stanley Druckenmiller is not affiliated with EconGlance. Not investment advice.</p>`;
  return html(page({
    title: `Fed Net Liquidity Today: ${T(last.net)} (${monthLabel(last.d)}) | ${SITE_NAME}`,
    description: `Federal Reserve net liquidity (balance sheet minus the Treasury General Account and reverse repos) is ${T(last.net)}, ${B(ch(13))} over three months. Weekly chart since 2015.`,
    canonical: `${url.origin}/playbooks/fed-liquidity`, body, jsonld: ld,
    crumbs: [['Home', '/'], ['Investor playbooks', '/playbooks'], ['Fed net liquidity', '/playbooks/fed-liquidity']],
  }), { maxAge: 3600 });
}
