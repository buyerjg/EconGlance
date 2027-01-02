import { rpc, escapeHtml as e } from './_lib.js';
import { page, html, num, signed, dir, asOf, officialValue, slug, sourceLink, SITE_NAME } from './_layout.js';
import { money, companyName, quarterName } from './_fin.js';
import { hubHtml } from './_hub.js';
import { allArticles } from './_articles.js';
import { playbookSnapshot } from './_playbooks.js';
import { gaugeTiles } from './playbooks/index.js';
import { teaser } from './_forecast.js';
import { loadCalendar, isMain } from './_cal.js';
import { liveFilings } from './_live.js';
import { liveTape, marketBoard, clocks, debtPace, stressGauge, fearGauge, liveFeed, homeChart, updateFeed, releaseSpotlight, CHART_SERIES } from './_home.js';

// GET / — today's brief, rendered on the server so search engines can read it.
export async function onRequestGet(context) {
  const { env, request } = context;
  let data;
  const [raw, f13, ins, earn, mk, snap, hist, live, cal, fear] = await Promise.all([
    rpc(env, 'tt_obs', { p_ids: [...CHART_SERIES.map((x) => x[0]), 'TSY_DEBT'], p_start: new Date(Date.now() - 380 * 864e5).toISOString().slice(0, 10), p_monthly: false }).catch(() => ({})),
    rpc(env, 'tt_13f_feed', { p_limit: 12 }).catch(() => []),
    rpc(env, 'tt_insider_feed', { p_days: 7, p_code: 'P', p_limit: 3, p_min: 0 }).catch(() => []),
    rpc(env, 'tt_earnings_calendar', { p_back: 0, p_ahead: 30 }).catch(() => ({})),
    rpc(env, 'tt_home_markets').catch(() => []),
    playbookSnapshot(env).catch(() => ({})),
    rpc(env, 'tt_brief_history', { p_days: 45 }).catch(() => ({})),
    liveFilings(env, { wait: false }).catch(() => null),
    loadCalendar(env).catch(() => []),
    rpc(env, 'tt_fear_greed').catch(() => null),
  ]);
  const { TSY_DEBT: debtPts, ...series } = raw || {};
  const yearAgo = new Date(Date.now() - 366 * 864e5).toISOString().slice(0, 10);
  const obs = Object.fromEntries(Object.entries(series).map(([k, v]) => [k, (v || []).filter((x) => x[0] >= yearAgo)]));
  // The next few scheduled releases, with exact times, for the countdown.
  const upcoming = cal.filter((x) => !x.past && isMain(x)).slice(0, 6).map((x) => ({ t: x.ms, n: x.name, u: /^\//.test(x.link || '') ? x.link : '/economic-calendar' }));
  const reads = (await allArticles(env, rpc)).slice(0, 4);
  try {
    data = await rpc(env, 'tt_today');
  } catch (err) {
    return html(page({ title: SITE_NAME, description: 'Daily market brief', canonical: `${new URL(request.url).origin}/`, body: '<h1>Today’s brief is updating</h1><p class="note">Try again in a few minutes, or explore <a href="/indicators">economic indicators</a>, <a href="/companies">companies</a> and <a href="/investors">investor portfolios</a>.</p>' + hubHtml(e) }), { status: 503, maxAge: 0 });
  }
  const b = (data && data.brief) || {};
  const mood = data && data.mood && data.mood.value != null ? data.mood : null;
  // One VIX on the whole page. FRED carries the close a day late, so the brief's newer close replaces it in the card and the chart.
  const late = (mk || []).find((m) => m.id === 'VIXCLS'), close = (b.markets || []).find((m) => m.name === 'VIX' && m.value != null);
  if (late && close && b.market_date > late.date) {
    Object.assign(late, { value: +close.value, prev: close.chg != null ? +(close.value - close.chg).toFixed(2) : +late.value, date: b.market_date, source: 'Cboe' });
    if ((obs.VIXCLS || []).length) obs.VIXCLS = [...obs.VIXCLS, [b.market_date, +close.value]];
  }
  const vix = late ? { value: +late.value, date: late.date } : null;
  const releases = (data && data.releases) || [];
  const origin = new URL(request.url).origin;

  // Market cards use only official or licensed-for-reuse data (Federal Reserve, Freddie Mac, EIA, Cboe VIX with citation).
  const LINK = { DGS2: '/treasury-yields', DGS10: '/treasury-yields', MORTGAGE30US: '/mortgage-rates', DFF: '/fed-rate', VIXCLS: '/vix', DTWEXBGS: '/exchange-rates', DEXUSEU: '/exchange-rates/usd-to-eur', DEXJPUS: '/exchange-rates/usd-to-jpy', DCOILWTICO: '/oil-prices', DCOILBRENTEU: '/oil-prices', DHHNGSP: '/oil-prices', GASREGW: '/gas-prices' };
  const marketGroups = [];
  (mk || []).forEach((m) => {
    let g = marketGroups.find((x) => x.name === m.grp);
    if (!g) marketGroups.push((g = { name: m.grp, rows: [] }));
    g.rows.push(m);
  });
  const card = (m) => {
    const v = +m.value, p = m.prev != null ? +m.prev : null;
    const isPct = m.unit === '%';
    const chg = p == null ? null : v - p;
    const d = dir(chg);
    const value = `${m.unit === '$' ? '$' : ''}${num(v, m.id === 'DEXJPUS' || m.id === 'DTWEXBGS' || m.id === 'VIXCLS' ? 2 : m.id === 'DEXUSEU' ? 4 : 2)}${isPct ? '%' : ''}`;
    const parts = chg == null ? '' : isPct ? `${signed(chg, 2)} pts` : `${signed(chg / p * 100, 2)}%`;
    return `<a class="card" href="${LINK[m.id] || '/indicators'}"><div class="card-name">${e(m.name)}</div><div class="card-value">${e(value)}</div><div class="card-chg ${d}">${d === 'up' ? '▲' : d === 'down' ? '▼' : ''} ${e(parts)}</div><div class="card-src">${e(m.source)} · ${e(asOf(m.date, 'daily'))}</div></a>`;
  };

  const official = data.official || [];
  // Official data grouped into one card per category.
  const cats = [];
  for (const o of official) { let c = cats.find((x) => x.name === o.category); if (!c) cats.push((c = { name: o.category, rows: [] })); c.rows.push(o); }
  const officialCards = cats.map((c) => `<div class="panel cat-card"><h3>${e(c.name)}</h3><ul class="mini">${c.rows.map((o) => `<li><span><a href="${slug(o.series_id)}">${e(o.name)}</a> <span class="muted small">${e(asOf(o.as_of, o.frequency))}</span></span><span><strong>${e(officialValue(o.value, o.unit))}</strong> <span class="small ${dir(o.chg)}">${e(officialValue(o.chg, o.unit, true))}</span></span></li>`).join('')}</ul></div>`).join('');

  // Four doors into the rest of the site, each showing a live figure.
  const tiles = [];
  // These change every week, so returning visitors see something new: a fresh 13F buy,
  // the week's largest insider purchase, and the next big earnings report.
  const day = (d) => new Date(d + 'T12:00:00Z').toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' });
  // Largest single buy among the most recent 13F filings.
  let fund = null, buy = null;
  // A fund "buying" its own affiliate (e.g. Pershing Square receiving Pershing Square Inc. shares) is not a real buy.
  const own = (f, b) => { const k = String(f.display_name || '').toLowerCase().split(/[\s,]+/).slice(0, 2).join(' '); return k.length > 4 && String(b.name || '').toLowerCase().includes(k); };
  for (const f of f13 || []) for (const b of f.buys || []) if (!own(f, b) && (!buy || Math.abs(b.flow) > Math.abs(buy.flow))) { fund = f; buy = b; }
  if (buy) tiles.push(['/investor/' + encodeURIComponent(fund.slug), 'Latest big-investor buy', buy.ticker || companyName(buy.name), `${fund.person || fund.display_name} ${buy.change === 'new' ? 'opened a new' : 'added to a'} ${money(Math.abs(buy.flow))} position, ${quarterName(fund.period)}`]);
  const ib = (ins || [])[0];
  if (ib) tiles.push([ib.has_page ? `/insider-trading/${encodeURIComponent(ib.ticker)}` : '/insider-trading', 'Biggest insider buy this week', ib.ticker || companyName(ib.issuer), `${companyName(ib.owner)} bought ${money(ib.value)}, ${day(ib.d1 || ib.filed)}`]);
  // Dates are estimates from last year's filings: large companies only, and never on New Year's Day or a weekend.
  const next = ((earn && earn.expected) || []).find((x) => x.revenue_rank <= 100 && !/-01-01$/.test(x.expected) && new Date(x.expected + 'T12:00:00Z').getUTCDay() % 6 !== 0);
  if (next) tiles.push([`/company/${encodeURIComponent(next.ticker)}`, 'Next big earnings report', next.ticker, `${companyName(next.name)}, expected ${day(next.expected)}${next.when ? ` ${next.when}` : ''}`]);
  const explore = tiles.length ? `<nav class="explore${tiles.length === 3 ? ' n3' : ''}" aria-label="Explore">${tiles.map(([u, k, v, t]) => `<a href="${u}"><div class="x-k">${e(k)}</div><div class="x-v">${e(v)}</div><div class="x-t">${e(t)}</div></a>`).join('')}</nav>` : '';

  const body = `
${liveTape()}
${marketBoard(b.markets, b.market_date, hist || {})}
${clocks({ events: upcoming, debt: debtPace(debtPts) })}
<div class="home-top">
  <section class="hero">
    ${b.market_date ? `<p class="eyebrow">Market close, ${e(new Date(b.market_date + 'T12:00:00Z').toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' }))}${data.updated_at ? ` · updated <time datetime="${e(data.updated_at)}">${e(String(data.updated_at).slice(0, 10))}</time>` : ''}</p>` : ''}
    <h1>What happened in markets today</h1>
    <p class="lede">${e(b.summary || '')}</p>
    ${releaseSpotlight(releases)}
  </section>
  ${fearGauge(fear, mood) || stressGauge(mood, vix)}
</div>
<div class="home-grid">
  ${homeChart(obs)}
  ${liveFeed(live)}
</div>
${explore}
${teaser()}
<div class="home-two">
${updateFeed({ updatedAt: data.updated_at, releases, f13, insider: ins, articles: reads })}
<section class="home-reads panel" id="analysis"><h2>Latest analysis</h2><ul class="list">${reads.map((a) => `<li><a href="/analysis/${a.slug}">${e(a.title)}</a></li>`).join('')}</ul><p class="note"><a href="/analysis">All analysis</a> · <a href="/briefs">Past daily briefs</a></p></section>
</div>
${(() => { const g = gaugeTiles(snap || {}); return g.length ? `<section id="investor-gauges"><h2>What top investors watch</h2><nav class="explore" aria-label="Investor gauges">${g.map(([u, who, k, v, t]) => `<a href="${u}"><div class="x-k">${e(k)} <span class="muted small">· ${e(who)}</span></div><div class="x-v">${e(v)}</div><div class="x-t">${e(t)}</div></a>`).join('')}</nav><p class="note"><a href="/playbooks">All investor playbooks</a></p></section>` : ''; })()}


<div class="top-row one">

  <section class="panel" id="releases">
    <h2>Latest releases</h2>
    ${releases.length ? `<div class="rel-strip" role="list" aria-label="Latest official releases">${releases.slice(0, 14).map((r) => `<a role="listitem" class="rel-card" href="${slug(r.series_id)}"><span class="muted small">${e(asOf(r.period, r.frequency))}</span><span class="rel-name">${e(r.name)}</span><strong>${e(officialValue(r.value, r.unit))}</strong><span class="small ${dir(r.chg)}">${e(officialValue(r.chg, r.unit, true))}</span></a>`).join('')}</div>` : '<p class="note">No new official releases in the last two weeks.</p>'}
    <p class="note"><a href="/indicators">All indicators</a> · <a href="/compare">Compare</a> · <a href="/calculators">Calculators</a></p>
  </section>
</div>

<section id="markets">
  <h2>Rates, dollar and energy</h2>
  <p class="note">Latest official readings; each card shows the change from the previous reading.</p>
  ${marketGroups.map((g) => `<h3>${e(g.name)}</h3><div class="grid">${g.rows.map(card).join('')}</div>`).join('')}
</section>

<section id="headlines">
  <h2>What moved markets</h2>
  <ul class="list">${(b.headlines || []).map((h) => `<li>${e(h.text)} <span class="src">${sourceLink(h.url, h.source)}</span></li>`).join('')}</ul>
</section>

${(b.econ || []).length ? `<section id="econ">
  <h2>Economic data released</h2>
  <div class="table-wrap"><table><thead><tr><th>Indicator</th><th>Actual</th><th>Forecast</th><th>Prior</th><th>Source</th></tr></thead>
  <tbody>${b.econ.map((r) => `<tr><td>${e(r.name)}</td><td class="num">${e(r.actual)}</td><td class="num">${e(r.forecast)}</td><td class="num">${e(r.prior)}</td><td>${sourceLink(r.url, r.source)}</td></tr>`).join('')}</tbody></table></div>
</section>` : ''}

<section id="official">
  <h2>Official economic data</h2>
  <p class="note">Latest readings from U.S. government sources via FRED. Click any indicator for its chart.</p>
  <div class="cat-grid">${officialCards}</div>
</section>

${(b.trends || []).length ? `<section id="trends">
  <h2>What America searched</h2>
  <p class="note">Top Google Trends searches in the US${b.trend_time ? `, captured ${e(b.trend_time)}` : ''}.</p>
  <ol class="trends">${b.trends.map((t) => `<li><span class="rk">${e(t.rank)}</span><span class="kw">${e(t.keyword)}${t.context ? `<small>${e(t.context)}</small>` : t.url ? `<small>In the news: ${sourceLink(t.url, t.src)}</small>` : ''}</span>${t.traffic ? `<span class="tr">${e(t.traffic)} searches</span>` : ''}</li>`).join('')}</ol>
</section>` : ''}
<details class="hub-wrap"><summary>All tools and data by topic</summary>${hubHtml(e)}</details>`;

  return html(page({
    title: `${SITE_NAME}: today’s markets, economic data and company financials`,
    description: (b.summary || 'Daily market brief: stocks, rates, oil, official economic data and what America searched.').slice(0, 300),
    canonical: `${origin}/`,
    body,
    scripts: '<script src="/home.js?v=1222h" defer></script>',
  }), { maxAge: 600 });
}
