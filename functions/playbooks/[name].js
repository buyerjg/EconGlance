import { rpc, escapeHtml as e } from '../_lib.js';
import { page, html, SITE_NAME } from '../_layout.js';
import { PLAYBOOKS, makeData, buffettSeries, netLiquiditySeries, addMonths, isoDate, monthLabel, quarterLabel } from '../_playbooks.js';
import { lineChart } from '../_svg.js';
import { SRC, twins } from '../_modern.js';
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
import { dalioPage } from '../_dalio.js';
import { bengenRule } from '../_bengen.js';
import { buffettTest } from '../_buffett_test.js';
import { greenwaldValue } from '../_greenwald.js';
import { schilitFlags } from '../_schilit.js';
import { klarmanSafety } from '../_klarman.js';
import { oneilShort } from '../_oneil.js';
import { sorosBoom } from '../_soros.js';
import { magicFormula, specialSituations } from '../_greenblatt.js';
import { expectations } from '../_expect.js';
import { strategyScore } from '../_score.js';
import { dividendTest } from '../_dividend_test.js';
import { insiderTest } from '../_seyhun.js';
import { spendingCycle } from '../_ellis.js';
import { holdingPeriod } from '../_siegel.js';
import { turnaroundTest } from '../_turnaround.js';
import { capitalCycle } from '../_capcycle.js';

const PAGES = {
  'graham-stock-screen': grahamScreen, 'buffett-look-through-earnings': lookThrough, 'munger-stock-screen': mungerScreen, 'munger-decision-checklist': mungerChecklist,
  'lynch-stock-sorter': lynchSorter, 'fisher-15-points': fisherPoints, 'pabrai-bet-calculator': pabraiBet, 'bogle-cost-calculator': bogleCosts,
  'dorsey-10-minute-test': dorseyPage, 'marks-market-temperature': marksTemperature, 'damodaran-value-calculator': damodaranValue,
  'graham-dodd-stock-test': doddPage, 'outsiders-ceo-scorecard': outsidersPage, 'ltcm-leverage-test': ltcmTest, 'bogle-fund-checkup': bogleFund, 'schwed-advice-check': schwedCheck, 'dalio-debt-cycle': dalioPage, 'bengen-4-percent-rule': bengenRule, 'buffett-stock-test': buffettTest, 'greenwald-earnings-power-value': greenwaldValue, 'schilit-red-flags': schilitFlags, 'klarman-margin-of-safety': klarmanSafety, 'oneil-short-selling-check': oneilShort, 'soros-boom-bust-test': sorosBoom, 'greenblatt-magic-formula': magicFormula, 'greenblatt-special-situations': specialSituations,
  'mauboussin-expectations-calculator': expectations, 'oshaughnessy-strategy-score': strategyScore, 'peters-dividend-test': dividendTest, 'seyhun-insider-buying-test': insiderTest, 'ellis-spending-cycle': spendingCycle, 'siegel-holding-period': holdingPeriod, 'ta-chan-turnaround-test': turnaroundTest, 'capital-cycle-check': capitalCycle,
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
    if (now && !it.alt) { n++; if (now.tone === 'on') on++; if (now.tone === 'off') off++; }
    const cell = (r, l) => r ? `<td data-l="${e(l)}"><span class="pill ${TONE[r.tone] || 'flat'}">${e(r.label)}</span><div class="num-big">${e(r.value)}</div><div class="muted small">${e(r.text || '')}</div></td>` : `<td class="muted" data-l="${e(l)}">—</td>`;
    const changed = now && then && now.label !== then.label ? ' class="changed"' : '';
    return `<tr${changed}><th scope="row">${e(it.label)}<div class="muted small">${e(it.why)}${it.src ? ` <a href="${e(it.src[0])}" rel="noopener">${e(it.src[1])}</a>` : ''}</div></th>${cell(then, monthLabel(vs))}${cell(now, 'Today')}</tr>`;
  }).join('');
  const main = pb.items.filter((it) => !it.alt), flips = main.filter((it) => { try { const a = it.calc(D, today), b = it.calc(D, vs); return a && b && a.label !== b.label; } catch (err) { return false; } }).length;

  const vsLabel = vs === pb.defaultVs ? `${monthLabel(vs)}` : monthLabel(vs);
  const quick = [[pb.defaultVs, monthLabel(pb.defaultVs || '')], [addMonths(today, -3), '3 months ago'], [addMonths(today, -12), '1 year ago'], [addMonths(today, -60), '5 years ago']]
    .filter(([d]) => d).map(([d, l]) => `<a href="?vs=${d}"${d === vs ? ' class="active"' : ''}>${e(l)}</a>`).join('');

  const summary = name === 'druckenmiller-checklist'
    ? `Today ${on} of ${n} signals point to easy conditions for growth and risk-taking and ${off} point the other way. ${flips} of ${main.length} have changed since ${vsLabel}.`
    : `${off} of ${n} measures are flashing warning signs today. ${flips} of ${main.length} have changed category since ${vsLabel}.`;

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
<div class="table-wrap"><table class="playbook tw-4"><thead><tr><th>Signal</th><th>${e(vsLabel)}</th><th>Today</th></tr></thead><tbody>${rows}</tbody></table></div>
<p class="note">Rows highlighted have changed since ${e(vsLabel)}. Each reading uses the latest data for that period available in our database; past readings use revised data, so they can differ slightly from what was known at the time.</p>
${pb.after || ''}
${pb.notTracked && pb.notTracked.length ? `<h2>Not tracked here</h2><ul class="list">${pb.notTracked.map((x) => `<li>${e(x)}</li>`).join('')}</ul>` : ''}
<section><h2>About this page</h2><p class="note">${pb.book ? `This page applies ideas from The Intelligent Investor (Benjamin Graham’s 1973 text, with Jason Zweig’s commentary in the third edition, 2024) in our own words, with current official data from the Federal Reserve, BEA, BLS and the Treasury. Where he gave a number, we use it; the other cut-offs and all labels are ours. EconGlance is not affiliated with the book’s publisher or Graham’s estate.` : `This page summarizes publicly stated views of ${e(pb.investor)} and measures them with official data from the Federal Reserve, BEA, BLS and the Treasury. The labels (such as “Loose” or “Tightening”) are our own simple rules, not ${e(pb.investor)}’s. ${e(pb.investor)} is not affiliated with and does not endorse EconGlance.`} Not investment advice.</p></section>`;

  return html(page({
    title: `${pb.seoTitle} | ${SITE_NAME}`,
    description: pb.blurb,
    canonical: `${url.origin}/playbooks/${name}`,
    body,
  }), { maxAge: 3600 });
}

async function buffett(env, url) {
  const [obs, now, pf] = await Promise.all([
    rpc(env, 'tt_obs', { p_ids: ['NCBEILQ027S', 'GDP'], p_start: '1950-01-01', p_monthly: false }).catch(() => ({})),
    rpc(env, 'tt_obs', { p_ids: ['BOGZ1FA106121075Q', 'DGS10', 'DFII10'], p_start: addMonths(isoDate(Date.now()), -20), p_monthly: true }).catch(() => ({})),
    rpc(env, 'tt_obs', { p_ids: ['NFCPATAX', 'B933RC1Q027SBEA'], p_start: '1950-01-01', p_monthly: false }).catch(() => ({})),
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
  // Then and now: (1) without profits earned abroad, (2) split into the share of the economy that is profit and the price of a dollar of profit.
  const prof = new Map((pf.NFCPATAX || []).map(([d, v]) => [d, +v])), gdp = new Map((obs.GDP || []).map(([d, v]) => [d, +v]));
  const abroad = new Map((pf.B933RC1Q027SBEA || []).map(([d, v]) => [d, +v / (+v + prof.get(d)) * 100]));
  const cut = s.filter(([d]) => prof.get(d) > 0).map(([d, v]) => ({ d, v, away: abroad.get(d), home: abroad.has(d) ? v * (1 - abroad.get(d) / 100) : null, part: prof.get(d) / gdp.get(d) * 100, price: v * gdp.get(d) / 100 / prof.get(d) }));
  const A0 = cut.find((x) => x.home), Z = cut[cut.length - 1], of = (f) => cut.reduce((a, x) => a + f(x), 0) / cut.length, up = (f) => f(Z) / f(A0);
  const q1 = (x) => e(quarterLabel(x.d)), pc0 = (v) => (v === null || v === undefined ? '—' : `${v.toFixed(0)}%`);
  const two = A0 && Z.home && cut.length > 200 ? `<h2 id="now">The indicator, then and now</h2>
<p>People raise two objections to this ratio today: American companies earn a lot abroad, and they are more profitable than they used to be. We tested both.</p>
${twins([
    { q: 'Do profits from abroad explain it?', was: 'The market value of US companies, divided by everything the US economy produces.', wasN: `<strong>${pc0(Z.v)}</strong> in ${q1(Z)}`,
      now: 'The same, but counting only the share of company value that matches profits earned in the United States.', nowN: `<strong>${pc0(Z.home)}</strong> in ${q1(Z)}`,
      why: `The objection is fair. S&amp;P 500 companies made 43% of their sales abroad in 2018, the latest figure we could find (${SRC.abroad}). US output leaves those sales out, while share prices count them. So we take that part of the value out. The level drops, but ${up((x) => x.home) >= up((x) => x.v) ? `the rise does not go away. Profits from abroad were ${pc0(A0.away)} of the total in early ${A0.d.slice(0, 4)}, the year Buffett wrote his essay, and are ${pc0(Z.away)} now. The original ratio is ${up((x) => x.v).toFixed(1)} times what it was then, and today’s version is ${up((x) => x.home).toFixed(1)} times` : `part of the rise stays. The original ratio is ${up((x) => x.v).toFixed(1)} times what it was in early ${A0.d.slice(0, 4)}, and today’s version is ${up((x) => x.home).toFixed(1)} times`}.` },
    { q: 'Are prices high, or are profits high?', was: 'One number. It rises when investors pay more for profits, and also when profits take a bigger share of the economy.', wasN: `Average since ${cut[0].d.slice(0, 4)}: <strong>${pc0(of((x) => x.v))}</strong>`,
      now: 'Two numbers: profits after tax as a share of the economy, and what investors pay for each dollar of them.', nowN: `<strong>${Z.part.toFixed(1)}%</strong> of GDP and <strong>$${Z.price.toFixed(0)}</strong> a dollar`,
      why: `It tells you what has to stay true for today’s prices to hold. Profits now take ${Z.part.toFixed(1)}% of GDP, against an average of ${of((x) => x.part).toFixed(1)}%. Investors pay $${Z.price.toFixed(0)} for each dollar of them, against $${of((x) => x.price).toFixed(0)}. So ${Z.part / of((x) => x.part) > Z.price / of((x) => x.price) ? 'more of the high reading comes from high profits than from high prices. If you think companies can keep that share of the economy, the market looks less extreme. If taxes, wages or competition bring it down, prices have further to fall than a price-to-earnings ratio suggests' : 'more of the high reading comes from high prices than from high profits'}.` },
  ], 'Buffett, 2001')}
<div class="table-wrap"><table class="tw-sum fit"><thead><tr><th>Quarter</th><th class="num">Ratio</th><th class="num">Without profits from abroad</th><th class="num">Profits, % of GDP</th><th class="num">Price of $1 of profit</th></tr></thead><tbody>${['1968-10-01', '2000-01-01', A0.d, '2007-07-01', '2009-01-01', '2021-10-01', Z.d].map((d) => cut.find((x) => x.d === d)).filter(Boolean).map((x) => `<tr><th scope="row">${q1(x)}</th><td class="num">${pc0(x.v)}</td><td class="num">${pc0(x.home)}</td><td class="num">${x.part.toFixed(1)}%</td><td class="num">$${x.price.toFixed(0)}</td></tr>`).join('')}</tbody></table></div>
<p class="note">Do not hold the adjusted ratio against Buffett’s marks of 70% and 200%, which belong to the original. Profits are after tax, for US nonfinancial companies, and profits from abroad are what all US companies received from the rest of the world, quarterly since 2001 (both from the Bureau of Economic Analysis). Some of the foreign profits belong to banks, so the true adjustment is a little smaller. We assume investors pay the same for a dollar earned abroad as for one earned at home.</p>` : '';
  // The case against: how often the ratio has been above its own average up to that quarter since 1995, and what a dollar of profit pays against TIPS.
  let run = 0; const above = s.map(([, v], i) => { run += v; return v > run / (i + 1); }), since = s.map((x, i) => [x[0], above[i]]).filter(([d]) => d >= '1995-01-01'), hot = since.filter((x) => x[1]).length;
  const real = (now.DFII10 || []).slice(-1)[0], pays = Z && Z.price > 0 ? 100 / Z.price : null;
  const against = `<h2 id="against">The case against this indicator</h2>
<p>Jeremy Siegel, who wrote Stocks for the Long Run, says plainly that this ratio is not a good one. He has two reasons. Many partnerships, above all in finance, have turned into listed companies, which adds market value without adding anything to the economy. And American companies now earn almost half of their profits abroad. ${two ? 'We <a href="#now">tested the second one</a>: it explains part of the high reading, not all of it.' : ''}</p>
<p>The record is on his side too. ${hot === since.length ? `Since 1995 the ratio has been above its own average up to that point in <strong>every one of the ${since.length} quarters</strong>, even at the bottom of the financial crisis.` : `Since 1995 the ratio has been above its own average up to that point in <strong>${hot} of ${since.length} quarters</strong>.`} Anyone who had waited for it to look cheap would have missed most of the rise. A cousin of this ratio, the price divided by ten years of earnings (CAPE), did no better: Siegel finds that stocks beat its ten-year forecast in all but four months between 1981 and 2021, and that it called the market overvalued again in May 2009, two months after the low.</p>
${pays && real ? `<p>He prefers to compare what stocks earn with what a bond pays after inflation. At the top in 2000, stocks earned just over 3% and inflation-protected Treasuries paid over 4%, which was a clear warning. By our measure companies now earn about <strong>${pays.toFixed(1)}%</strong> of their market value, and 10-year TIPS pay <strong>${(+real[1]).toFixed(1)}%</strong>. ${pays - real[1] < 0 ? 'That is the same warning as in 2000.' : pays - real[1] < 2 ? 'Stocks still earn more, but the gap is thin.' : 'Stocks still earn clearly more.'}</p>` : ''}
<p>Yardsticks also stop working when the world around them changes. For nearly a century stocks had paid more in dividends than bonds paid in interest. When that flipped in 1958, BusinessWeek called it an evil omen. Stocks returned more than 30% over the next twelve months, and the old order did not come back until the financial crisis, fifty years later. What had changed was inflation.</p>
<p>So use the ratio for what it is: a sign that the next ten years will probably pay less than the last ten. It does not tell you when. How long you can wait matters more, and you can <a href="/playbooks/siegel-holding-period">test that on every period since 1928</a>.</p>`;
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
${two}
${against}
<h2>What it measures</h2>
<p>In a <a href="https://fortune.com/2001/12/10/warren-buffett-stock-market/" rel="noopener" target="_blank">2001 essay in Fortune</a>, Warren Buffett (1930–2026) said the ratio of the stock market’s total value to the size of the economy was probably the best single measure of where valuations stand. The idea is simple: over long periods, company values cannot grow much faster than the economy that produces their profits. A high reading means investors are paying a lot for each dollar of economic output.</p>
<p>He gave two marks. Buying at 70% to 80% was likely to work out well. Buying near 200%, he warned, was “playing with fire.” His own chart counted every listed US company and showed 133% when he wrote${more.was ? `; ours was ${more.was.toFixed(0)}% that quarter` : ''}, so read his marks as rough guides here.</p>
<p>It has limits. US companies earn much of their profit abroad and profits take a bigger share of the economy than they used to (<a href="#now">we tested both</a>), interest rates change what investors will pay, and the ratio can stay high for years. It works better as a gauge of long-term expected returns than as a timing signal.</p>
${more.hist}
${more.sum10}
${more.fore}
${more.did}
<h2>How we calculate it</h2>
<p class="note">Market value of US nonfinancial corporate equities (Federal Reserve Financial Accounts, Z.1, series NCBEILQ027S) divided by nominal GDP (BEA), both quarterly. Other sites use a total stock market index instead, which gives somewhat different levels; the trend is similar. Updated when the Fed publishes new quarterly data, about 10 weeks after each quarter. The case against it is based on Stocks for the Long Run, sixth edition, by Jeremy Siegel (McGraw-Hill, 2023), chapter 10. ${INDICATOR_SOURCES}</p>
<p><a href="/playbooks/buffett-look-through-earnings">What your own stocks earned for you</a> · <a href="/investor/berkshire-hathaway">Berkshire Hathaway’s portfolio</a> · <a href="/playbooks/marks-market-temperature">The market temperature</a></p>`;
  return html(page({
    title: `Buffett Indicator today: ${last[1].toFixed(0)}% (${quarterLabel(last[0])}) | ${SITE_NAME}`,
    description: `The Buffett Indicator (stock market value to GDP) is ${last[1].toFixed(0)}% as of ${quarterLabel(last[0])}, higher than ${pctile}% of quarters since 1950. Chart and history from Federal Reserve data.`,
    canonical: `${url.origin}/playbooks/buffett-indicator`,
    body,
    scripts: '<script src="/playbook.js" defer></script><script src="/books.js?v=15" defer></script>',
  }), { maxAge: 3600 });
}

// GET /playbooks/fed-liquidity
async function liquidity(env, url) {
  let obs = {};
  try { obs = await rpc(env, 'tt_obs', { p_ids: ['WALCL', 'WTREGEN', 'RRPONTSYD', 'WRESBAL', 'SOFR', 'IORB'], p_start: '2015-01-01', p_monthly: false }); } catch (err) { obs = {}; }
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
  // Which part did it: each one's push on net liquidity over 13 weeks (Treasury cash and reverse repos work the other way round).
  const was = back(13), push = [['bs', last.bs - was.bs, 'the Fed’s own balance sheet', last.bs > was.bs ? 'The Fed bought more than it let run off, which adds bank reserves.' : 'The Fed let bonds run off, which takes bank reserves away.'], ['tga', was.tga - last.tga, 'the Treasury’s account', last.tga > was.tga ? 'The Treasury collected more than it spent. Taxes and bond sales move money from banks into its account at the Fed.' : 'The Treasury spent its cash down, which moves money back into banks.'], ['rrp', was.rrp - last.rrp, 'reverse repos', last.rrp > was.rrp ? 'Money market funds parked more at the Fed, usually because they found nothing better to buy.' : 'Money market funds took cash back out to buy Treasury bills and lend.']].sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]));
  const main = `<p><strong>Over the past three months ${push[0][2]} did most of the work (${B(push[0][1])}).</strong> ${push[0][3]}</p>`;
  // Overnight borrowing rate (SOFR) minus what the Fed pays banks on reserves (IORB), in hundredths of a point, 20-day average.
  const iorb = Object.fromEntries((obs.IORB || []).map(([d, v]) => [d, +v])), gap = (obs.SOFR || []).filter(([d]) => iorb[d] !== undefined).map(([d, v]) => [d, 100 * (+v - iorb[d])]);
  const avg20 = gap.map(([d], i) => (i < 19 ? null : [d, gap.slice(i - 19, i + 1).reduce((a, x) => a + x[1], 0) / 20])).filter(Boolean);
  let tight = '';
  if (avg20.length > 300) {
    const [gd, g] = avg20[avg20.length - 1], hi = avg20.reduce((a, b) => (b[1] > a[1] ? b : a)), bp = (v) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v / 100).toFixed(2)}`, weekly = avg20.filter((x, i) => i % 5 === 0 || i === avg20.length - 1);
    const say = g >= 5 ? ['Cash is getting scarce.', 'Readings like this came in the last months of 2025, just before the Fed stopped shrinking its balance sheet and began to buy bills.'] : g >= 0 ? ['Cash is no longer plentiful.', 'Borrowers pay as much as the Fed pays banks, or a little more. The Fed stepped in at the end of 2025, when the average was between 0.06 and 0.10.'] : g >= -5 ? ['There is enough cash, with little to spare.', 'Borrowers pay slightly less than the Fed pays banks.'] : ['There is plenty of cash.', 'Lenders have so much of it that they accept clearly less than the Fed pays banks.'];
    tight = `<h2 id="tight">Are banks running short of cash?</h2>
<p>There is a simple test, and the Fed uses it too. Compare what it costs to borrow overnight against Treasuries (the SOFR rate) with what the Fed pays banks to leave their money with it. When cash is everywhere, SOFR is lower. When cash gets scarce, borrowers have to offer more and SOFR climbs above it.</p>
<p>Over the last 20 trading days SOFR was on average <strong>${Math.abs(g / 100).toFixed(2)} points ${g >= 0 ? 'above' : 'below'}</strong> the Fed’s rate. <strong>${say[0]}</strong> ${say[1]}</p>
${lineChart([{ name: 'SOFR minus the rate the Fed pays banks', points: weekly.map(([d, v]) => [d, +(v / 100).toFixed(3)]) }, { name: 'The rate the Fed pays banks', points: [[weekly[0][0], 0], [gd, 0]] }], { unit: '', decimals: 2, label: 'Overnight borrowing rate minus interest on reserves, percentage points, 20-day average' })}
<p class="muted small">Percentage points, 20-day average, through ${e(day(gd))}. The highest since 2021 was ${bp(hi[1])} in ${monthLabel(hi[0])}. The Fed has no number at which it must act. When it misjudged this in September 2019, overnight rates shot from about 2% to more than 5% within two days, and it had to lend hundreds of billions.</p>`;
  }
  const WATCH = [
    ['The statement, on decision day at 2:00 pm ET', 'Put it next to the last one. Every word is weighed, so a word that has gone is the news.'],
    ['The press conference, 2:30 pm', 'The least edited thing the Fed does. Watch what the chair will not rule out.'],
    ['The dot plot: March, June, September, December', 'Where each official sees rates at year-end. It is a mood, not a promise: in December 2021 the middle dot for the end of 2022 was below 1%. Rates ended that year above 4%.'],
    ['The minutes, three weeks later', 'Look for the counting words: a couple, several, most, a majority. Small technical changes often show up here first.'],
    ['The balance sheet, Thursdays at 4:30 pm', 'What this page is built on.'],
    ['The Treasury’s borrowing plan, early February, May, August and November', 'More long bonds push long-term rates up. More bills hardly do, because money funds take them. Look for a change in the sentence that says how long auction sizes will stay the same.'],
    ['Speeches', 'The chair, the vice chair and the president of the New York Fed count most. When someone known for wanting low rates turns against them, or the other way round, pay attention.'],
    ['An interview nobody had planned', 'Usually a correction: the Fed thinks markets have misunderstood it.'],
  ];
  const chart = lineChart([{ name: 'Net liquidity', points: S.map((x) => [x.d, +x.net.toFixed(3)]) }, { name: 'Fed balance sheet', points: S.map((x) => [x.d, +x.bs.toFixed(3)]) }], { unit: '', decimals: 1, label: 'Fed net liquidity and total assets, trillions of dollars, weekly since 2015' });
  const faq = [['What is net liquidity?', 'A rough gauge of how much central-bank money is circulating in financial markets. The Fed’s balance sheet adds money when it buys bonds; money the Treasury holds in its account at the Fed, and money funds park in the Fed’s reverse-repo facility, is taken out of circulation. Many macro investors subtract those two from the balance sheet.'],
    ['Why do investors watch it?', 'Stanley Druckenmiller has said that earnings don’t move the overall market; the Federal Reserve does, and that it is liquidity that moves markets. Changes in net liquidity have at times lined up with swings in stock prices, though the relationship is loose and not a timing tool.'],
    ['How often does it update?', 'Weekly. The Fed publishes its balance sheet and the Treasury account (H.4.1 release) on Thursday afternoons for the week through Wednesday; reverse-repo totals are published daily by the New York Fed.'],
    ['Will stocks rise when the cash on the sidelines comes in?', 'That cash cannot come in. When you buy a stock, your money moves to the account of the person who sold it. The total in bank accounts stays the same. It grows when banks make loans or when the Fed buys bonds, not when people decide to invest.'],
    ['Why don’t banks lend out their reserves?', 'They can’t. Reserves are money in accounts at the Fed, and hardly anyone but banks has such an account. A bank creates a new deposit when it makes a loan. What limits it is its own capital, the rules, and how many good borrowers it can find.'],
    ['What is the difference between QE, QT and reserve management?', 'In quantitative easing the Fed buys long-term bonds to push long-term rates down. In quantitative tightening it lets bonds run off, so private investors have to hold more of them. Reserve management means buying short bills only to keep enough cash in the banks. All three change the size of the balance sheet, but only the first is meant as support for the economy.']];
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
${main}
<h2 id="trend">Net liquidity since 2015 ($ trillions)</h2>
${chart}
<h2 id="read">How to read it</h2>
<ul>
<li><strong>Buying bonds is not always stimulus.</strong> In December 2025 the Fed started to buy short Treasury bills, at first $40 billion a month, to keep enough reserves in the banking system. That lifts its balance sheet, but it is not meant to push long-term rates down the way the purchases of 2020 were. Look at what it buys, not only at how much.</li>
<li><strong>Tax days show up here.</strong> In the middle of April, June, September and January the Treasury’s account fills up and net liquidity drops for a while. That is the calendar, not a policy.</li>
<li><strong>Reverse repos were a cushion.</strong> While money funds had trillions parked at the Fed, the Treasury could borrow without draining banks. ${last.rrp < 0.1 ? 'That pile is almost gone. New borrowing' : 'When that pile is gone, new borrowing'} and any run-off by the Fed come straight out of bank reserves.</li>
<li><strong>It moves markets more than the economy.</strong> Joseph Wang, who used to trade for the New York Fed, points out that rates seem to matter less for a service economy than for stocks and bonds. The government is the biggest borrower and does not spend less when rates go up. It pays more interest instead, and that money goes to savers and investors.</li>
</ul>
${tight}
<h2 id="watch">How to follow the Fed</h2>
<p>In the order in which it comes out:</p>
<div class="table-wrap"><table class="playbook"><tbody>${WATCH.map(([a, b]) => `<tr><th scope="row">${a}</th><td>${b}</td></tr>`).join('')}</tbody></table></div>
<p>All dates are in the <a href="/economic-calendar">economic calendar</a> and on the <a href="/fomc">FOMC page</a>.</p>
<p><a href="/playbooks/druckenmiller-checklist">The Druckenmiller checklist</a> · <a href="/fed-rate">Fed funds rate</a> · <a href="/fomc">FOMC meetings</a> · <a href="/treasury-yields">Treasury yields</a></p>
<h2 id="faq">Questions</h2>
<div class="faq">${faq.map(([q, a]) => `<h3>${e(q)}</h3><p>${e(a)}</p>`).join('')}</div>
<p class="note">Sources: Board of Governors of the Federal Reserve System, H.4.1 (total assets WALCL, Treasury General Account WTREGEN, reserve balances WRESBAL); Federal Reserve Bank of New York, overnight reverse repurchase agreements (RRPONTSYD) and SOFR; Board of Governors, interest on reserve balances (IORB); via FRED. Net liquidity is a market convention, not an official Fed measure. The reading guide is based on Central Banking 101, second edition, by Joseph Wang (2026), in our own words. Neither he nor Druckenmiller is affiliated with EconGlance. Not investment advice.</p>`;
  return html(page({
    title: `Fed Net Liquidity Today: ${T(last.net)} (${monthLabel(last.d)}) | ${SITE_NAME}`,
    description: `Federal Reserve net liquidity (balance sheet minus the Treasury General Account and reverse repos) is ${T(last.net)}, ${B(ch(13))} over three months. Weekly chart since 2015.`,
    canonical: `${url.origin}/playbooks/fed-liquidity`, body, jsonld: ld,
    crumbs: [['Home', '/'], ['Investor playbooks', '/playbooks'], ['Fed net liquidity', '/playbooks/fed-liquidity']],
  }), { maxAge: 3600 });
}
