// Building blocks for the home page: market board, clocks, gauge, chart, live filings, "just updated" feed, release spotlight.
import { escapeHtml as e } from './_lib.js';
import { num, signed, dir, officialValue, slug, asOf } from './_layout.js';
import { money, companyName } from './_fin.js';

const arrow = (d) => (d === 'up' ? '▲' : d === 'down' ? '▼' : '');

// Closing prices from today's brief as a tile board (each figure keeps its reported source).
const TILE = { 'S&P 500': '/etf/SPY', Nasdaq: '/etf/QQQ', Dow: '/etf/DIA', 'Russell 2000': '/etf/IWM', '10-year Treasury': '/treasury-yields', '2-year Treasury': '/treasury-yields', 'Dollar index': '/exchange-rates', VIX: '/vix', 'WTI crude': '/oil-prices', 'Brent crude': '/oil-prices', Gold: '/etf/GLD', Bitcoin: '/etf/IBIT', KOSPI: '/etf/EWY', 'Nikkei 225': '/etf/EWJ' };
// A move of this size gets the full tint.
const FULL = { VIX: 10, Bitcoin: 5, Gold: 3, 'WTI crude': 4, 'Brent crude': 4, 'Dollar index': 1, rate: 0.12, other: 2 };

function spark(pts) {
  if (!pts || pts.length < 4) return '';
  const g = pathFor(pts, 64, 24, 2);
  return `<svg class="tk-s" viewBox="0 0 64 24" preserveAspectRatio="none" aria-hidden="true"><path pathLength="1" d="${g.d}"/></svg>`;
}

export function marketBoard(markets, marketDate, hist = {}) {
  const rows = (markets || []).filter((m) => m && m.value != null);
  if (!rows.length) return '';
  const day = marketDate ? new Date(marketDate + 'T12:00:00Z').toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric', timeZone: 'UTC' }) : '';
  // Always two full rows on wide screens: with an odd count the first tile takes two columns.
  const cols = Math.ceil(rows.length / 2), odd = rows.length % 2 === 1;
  const tile = (m, i) => {
    const v = +m.value, rate = m.unit === '%';
    const dec = m.unit === '$' && v >= 1000 ? 0 : 2;
    const pre = m.unit === '$' ? '$' : '', post = rate ? '%' : '';
    // Previous close, so the figure can roll from there to today's level.
    const chg = m.chg != null ? +m.chg : null, pct = m.chg_pct != null ? +m.chg_pct : null;
    const prev = chg != null ? v - chg : pct != null ? v / (1 + pct / 100) : null;
    const d = rate ? dir(chg) : dir(pct != null ? pct : chg);
    const text = rate ? (chg == null ? '' : `${signed(chg * 100, 0)} bp`) : pct != null ? `${signed(pct, 2)}%` : chg != null ? signed(chg, 2) : '';
    const size = rate ? Math.abs(chg || 0) / FULL.rate : Math.abs(pct || 0) / (FULL[m.name] || FULL.other);
    const tint = d === 'flat' ? 0 : Math.round(5 + Math.min(size, 1) * 23);
    return `<a class="tk ${d}${!i && odd ? ' wide' : ''}" style="--k:${tint}%" href="${TILE[m.name] || '/briefs'}" title="Source: ${e(m.source || '')}"><span class="tk-n">${e(m.name)}</span><span class="tk-v"${prev != null ? ` data-from="${prev.toFixed(4)}" data-to="${v}" data-dec="${dec}" data-pre="${pre}" data-post="${post}"` : ''}>${pre}${e(num(v, dec))}${post}</span><span class="tk-r">${text ? `<span class="mv ${d}">${arrow(d)} ${e(text)}</span>` : ''}${spark(hist[m.name])}</span></a>`;
  };
  return `<section class="board" aria-label="Market closing prices"><div class="board-h"><span>${day ? `Closing prices, ${e(day)}` : 'Latest closing prices'}</span><button type="button" class="motion" hidden>Pause motion</button></div><div class="board-g" style="--n:${cols}">${rows.map(tile).join('')}</div></section>`;
}

// Moving live prices: TradingView's free ticker tape, added by home.js after the page has loaded.
// Its attribution (logo and "by TradingView" line) must stay as designed: tradingview.com/policies.
// The sentence under it was agreed in writing with TradingView Korea on 2026-12-22 (not in the footer). Tell them before
// adding another widget. Whether the free widget may stay once AdSense ads run is still unanswered.
const TAPE = ['FOREXCOM:SPXUSD', 'FOREXCOM:NSXUSD', 'FOREXCOM:DJI', 'TVC:GOLD', 'TVC:USOIL', 'FX:EURUSD', 'FX:USDJPY', 'BITSTAMP:BTCUSD', 'BITSTAMP:ETHUSD'];
export function liveTape() {
  return `<section class="tape" aria-label="Live prices from TradingView" data-symbols="${TAPE.join(',')}" hidden><div class="tape-w"></div><p class="tape-n">Live prices by TradingView, the platform where you can follow the <a href="https://www.tradingview.com/symbols/SPX/" target="_blank" rel="noopener">S&amp;P 500</a> and even more indices in real-time to sync with global markets.</p><p class="tape-n">The index figures are contracts that follow the S&amp;P 500, Nasdaq-100 and Dow; they trade nearly around the clock on weekdays and can differ from the official index.</p></section>`;
}

// Three clocks: the stock market's open or close, the next big data release, and the national debt.
export function clocks({ events, debt }) {
  const cells = [`<a class="clk" href="/economic-calendar" data-clock="market"><span class="clk-k"><i class="dot"></i><b>US stock market</b></span><span class="clk-v">9:30 to 4:00</span><span class="clk-t">Eastern time, weekdays except holidays</span></a>`];
  if (events.length) {
    const n = events[0];
    cells.push(`<a class="clk" href="${e(n.u)}" data-clock="next" data-events="${e(JSON.stringify(events))}"><span class="clk-k"><b>Next release</b></span><span class="clk-v">${e(new Date(n.t).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'America/New_York' }))}</span><span class="clk-t">${e(n.n)}</span></a>`);
  }
  if (debt) cells.push(`<a class="clk" href="/national-debt" data-clock="debt" data-base="${Math.round(debt.v)}" data-at="${debt.at}" data-rate="${debt.rate.toFixed(2)}"><span class="clk-k"><b>US national debt</b> (estimate)</span><span class="clk-v">$${Math.round(debt.v + debt.rate * (Date.now() - debt.at) / 1000).toLocaleString('en-US')}</span><span class="clk-t">$${Math.round(debt.rate).toLocaleString('en-US')} a second, the past year’s pace, from Treasury’s ${e(asOf(debt.d, 'daily'))} figure</span></a>`);
  return `<section class="clocks" aria-label="Live clocks">${cells.join('')}</section>`;
}

// Latest official total and the average pace over the past year, from Debt to the Penny.
export function debtPace(pts) {
  if (!pts || pts.length < 200) return null;
  const last = pts[pts.length - 1], cut = Date.parse(last[0]) - 365 * 864e5;
  const first = pts.filter((p) => Date.parse(p[0]) <= cut).pop() || pts[0];
  const secs = (Date.parse(last[0]) - Date.parse(first[0])) / 1000;
  const rate = (+last[1] - +first[1]) / secs;
  return rate > 0 ? { v: +last[1], d: last[0], at: Date.parse(last[0] + 'T22:00:00Z'), rate } : null;
}

// Fear and greed: our own index (briefing.fg_refresh), 0 fear to 100 greed, and it says so on the page. Checked against 47 published CNN
// readings from April to December 2026: 5.4 points apart on average, correlation 0.91, at worst 21 points apart.
// Hidden since January 2, 2027: two of its four inputs are Cboe data, and Cboe's website terms ask for written consent first. Turn on only with that consent.
export const SHOW_FEAR = false;
export const fearLabel = (v) => (v < 25 ? 'Extreme fear' : v < 45 ? 'Fear' : v <= 55 ? 'Neutral' : v <= 75 ? 'Greed' : 'Extreme greed');
const FG_PARTS = [['vix', 'VIX against its 50-day average'], ['pc', 'Put and call options'], ['eq', 'Stock valuations'], ['cr', 'Credit spreads']];
export function fearGauge(f, mood) {
  if (!f || f.score == null) return '';
  const v = +f.score, c = (x) => Math.min(Math.max(+x, 0), 100), deg = (x) => (c(x) * 1.8 - 90).toFixed(1);
  const arc = (a, b) => { const p = (x) => { const r = (180 - x * 1.8) * Math.PI / 180; return `${(100 + 80 * Math.cos(r)).toFixed(1)},${(96 - 80 * Math.sin(r)).toFixed(1)}`; }; return `M${p(a)}A80,80 0 0 1 ${p(b)}`; };
  const zones = [[0, 24, 'z1'], [26, 44, 'z2'], [46, 54.5, 'z3'], [56.5, 74.5, 'z4'], [76.5, 100, 'z5']];
  const was = (x) => (x == null ? '—' : `${+x} (${fearLabel(+x).toLowerCase()})`);
  return `<section class="panel mood" id="mood" aria-label="Fear and greed gauge">
    <h2>Fear and greed gauge</h2>
    <svg class="dial" viewBox="0 0 200 112" role="img" aria-label="${v} of 100: ${fearLabel(v)}">${zones.map(([a, b, z]) => `<path class="${z}" d="${arc(a, b)}"/>`).join('')}<g class="needle" style="--a:${deg(f.week ?? v)}deg;--b:${deg(v)}deg"><path d="M97.5,96L100,30L102.5,96Z"/><circle cx="100" cy="96" r="6"/></g></svg>
    <div class="dial-s"><span>Fear</span><span>Greed</span></div>
    <div class="dial-v"><span class="mood-score">${v}</span><span class="mood-label">${fearLabel(v)}</span></div>
    <p class="note"><strong>Market close, ${e(asOf(f.d, 'daily'))}.</strong> A week earlier ${was(f.week)}, a month earlier ${was(f.month)}, a year earlier ${was(f.year)}. EconGlance’s own index, not CNN’s.</p>
    <details class="note"><summary>How it is calculated</summary><p>Four measures count equally. Each is compared with its own past year: 50 is average, lower is fear, higher is greed.</p><ul class="mini">${FG_PARTS.filter(([k]) => f.parts && f.parts[k]).map(([k, n]) => `<li><span>${n}</span><span><strong>${+f.parts[k][0]}</strong></span></li>`).join('')}</ul><p>Data: Cboe and the US Treasury’s Office of Financial Research, whose figures arrive a day or two later.</p></details>
    ${mood && mood.value != null ? `<p class="note">Stress in the financial system is a separate matter: <a href="/indicator/STLFSI4">St. Louis Fed index</a> ${signedIndex(mood.value)}, ${stressLabel(+mood.value).toLowerCase()} (week ending ${e(asOf(mood.as_of, 'daily'))}).</p>` : ''}
  </section>`;
}

// Shown when the fear and greed index is missing. Half-circle stress gauge: the St. Louis Fed index as published, zero (normal) in the middle, more stress to the right.
// Until January 2, 2027 it showed a 0-100 rank of our own with labels such as "Very calm": no agency said that, a small move in the
// index swung it from 35 to 85, and a high number on a "stress gauge" meant little stress.
const signedIndex = (v) => (v == null ? '—' : (+v).toFixed(2).replace(/^-0\.00$/, '0.00').replace('-', '−'));
export const stressLabel = (v) => (v <= -0.1 ? 'Below-average stress' : v < 0.1 ? 'About average stress' : 'Above-average stress');
export function stressGauge(mood, vix) {
  if (!mood || mood.value == null) return '';
  const LIM = 2, c = (v) => Math.min(Math.max((+v + LIM) / (2 * LIM) * 100, 0), 100), deg = (v) => (c(v) * 1.8 - 90).toFixed(1);
  const arc = (a, b) => { const p = (x) => { const r = (180 - x * 1.8) * Math.PI / 180; return `${(100 + 80 * Math.cos(r)).toFixed(1)},${(96 - 80 * Math.sin(r)).toFixed(1)}`; }; return `M${p(a)}A80,80 0 0 1 ${p(b)}`; };
  const zones = [[0, 46.5, 'z4'], [48.5, 51.5, 'z3'], [53.5, 74, 'z2'], [76, 100, 'z1']], v = +mood.value;
  return `<section class="panel mood" id="mood" aria-label="Financial stress gauge">
    <h2>Financial stress gauge</h2>
    <svg class="dial" viewBox="0 0 200 112" role="img" aria-label="${signedIndex(v)}: ${stressLabel(v)}. Zero is normal.">${zones.map(([a, b, z]) => `<path class="${z}" d="${arc(a, b)}"/>`).join('')}<g class="needle" style="--a:${deg(mood.week ?? v)}deg;--b:${deg(v)}deg"><path d="M97.5,96L100,30L102.5,96Z"/><circle cx="100" cy="96" r="6"/></g></svg>
    <div class="dial-s"><span>Less stress</span><span>More stress</span></div>
    <div class="dial-v"><span class="mood-score">${signedIndex(v)}</span><span class="mood-label">${stressLabel(v)}</span></div>
    <p class="note"><strong>Week ending ${e(asOf(mood.as_of, 'daily'))}.</strong> Zero is normal. A week earlier ${signedIndex(mood.week)}, a month earlier ${signedIndex(mood.month)}, a year earlier ${signedIndex(mood.year)}.</p>
    <p class="note">This is the <a href="/indicator/STLFSI4">St. Louis Fed Financial Stress Index</a>. It is built mostly from interest rates and credit spreads, not from how investors feel.${vix ? ` For that, see the <a href="/vix">VIX</a>: ${vix.value.toFixed(2)} at the close on ${e(asOf(vix.date, 'daily'))}.` : ''}</p>
  </section>`;
}

// Company news filings as they reach the SEC. home.js asks /api/live for newer ones while the page is open.
export function liveFeed(live) {
  const rows = ((live && live.filings) || []).slice(0, 9);
  const row = (f) => `<li data-id="${e(f.id)}"><time datetime="${e(f.t)}">${e(f.t.slice(11, 16))} UTC</time><a class="lv-k" href="/company/${encodeURIComponent(f.k)}">${e(f.k)}</a><span class="lv-w"><a href="${e(f.u)}" rel="nofollow noopener" target="_blank">${e(f.w)}</a><span class="lv-n">${e(f.n)}</span></span></li>`;
  return `<section class="panel live" aria-label="Company news filings"${live && live.at ? ` data-at="${e(live.at)}"` : ''}><h2><i class="dot on"></i> Company news, as it’s filed</h2><p class="lv-s" role="status">Straight from the SEC</p><ol>${rows.map(row).join('')}</ol><p class="note">Form 8-K filings from companies we cover. Tickers open our company pages; descriptions open the filing on sec.gov.</p></section>`;
}

// Inline SVG line for one series; drawn on the server so it shows without JavaScript.
function pathFor(pts, w, h, pad) {
  const ys = pts.map((p) => +p[1]);
  let lo = Math.min(...ys), hi = Math.max(...ys);
  if (hi === lo) { hi += 1; lo -= 1; }
  const x = (i) => pad + (i / (pts.length - 1)) * (w - pad * 2);
  const y = (v) => pad + (1 - (v - lo) / (hi - lo)) * (h - pad * 2);
  const d = pts.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(+p[1]).toFixed(1)}`).join('');
  return { d, area: `${d}L${x(pts.length - 1).toFixed(1)},${h - pad}L${x(0).toFixed(1)},${h - pad}Z`, lo, hi, lastY: y(ys[ys.length - 1]), lastX: x(pts.length - 1) };
}

export const CHART_SERIES = [
  ['DGS10', '10-year yield', (v) => `${(+v).toFixed(2)}%`, '/treasury-yields'],
  ['MORTGAGE30US', '30-yr mortgage', (v) => `${(+v).toFixed(2)}%`, '/mortgage-rates'],
  ['VIXCLS', 'VIX', (v) => (+v).toFixed(2), '/vix'],
  ['DCOILWTICO', 'WTI oil', (v) => `$${(+v).toFixed(2)}`, '/oil-prices'],
  ['DTWEXBGS', 'Dollar', (v) => (+v).toFixed(2), '/exchange-rates'],
];

export function homeChart(obs) {
  const W = 640, H = 220, P = 8;
  const ready = CHART_SERIES.filter(([id]) => (obs[id] || []).length > 10);
  if (!ready.length) return '';
  const tabs = ready.map(([id, name], i) => `<input type="radio" name="hc" id="hc-${id}" ${i ? '' : 'checked'}><label for="hc-${id}">${e(name)}</label>`).join('');
  const panes = ready.map(([id, name, f, href]) => {
    const pts = obs[id];
    const g = pathFor(pts, W, H, P);
    const last = pts[pts.length - 1], first = pts[0];
    const ch = +last[1] - +first[1];
    const d = dir(ch);
    const chText = id === 'DGS10' || id === 'MORTGAGE30US' ? `${signed(ch * 100, 0)} bp` : `${signed(ch / +first[1] * 100, 1)}%`;
    return `<figure class="hc-pane" data-id="${id}">
  <figcaption><a href="${href}">${e(name)}</a> <strong>${e(f(last[1]))}</strong> <span class="${d}">${arrow(d)} ${e(chText)} in 12 months</span> <span class="muted small">as of ${e(asOf(last[0], 'daily'))}</span></figcaption>
  <svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="${e(name)} over the past 12 months, from ${e(f(first[1]))} to ${e(f(last[1]))}">
    <path class="hc-area" d="${g.area}"/><path class="hc-line" d="${g.d}"/><circle class="hc-dot" cx="${g.lastX.toFixed(1)}" cy="${g.lastY.toFixed(1)}" r="4"/>
  </svg>
  <div class="hc-axis"><span>${e(asOf(first[0], 'monthly'))}</span><span>12-month range ${e(f(g.lo))} to ${e(f(g.hi))}</span><span>${e(asOf(last[0], 'monthly'))}</span></div>
</figure>`;
  }).join('');
  const t0 = Math.min(...ready.map(([id]) => Date.parse(obs[id][0][0])));
  const data = { t0, s: Object.fromEntries(ready.map(([id]) => [id, obs[id].map((p) => [Math.round((Date.parse(p[0]) - t0) / 864e5), +p[1]])])) };
  return `<section class="panel hchart" aria-label="Key markets over 12 months"><script type="application/json" id="hc-data">${JSON.stringify(data)}</script><div class="hc-tabs" role="group" aria-label="Choose a chart">${tabs}</div>${panes}<p class="note">Daily data from the Federal Reserve, Freddie Mac, Cboe and EIA via FRED.</p></section>`;
}

// What changed most recently across the site, newest first.
export function updateFeed({ updatedAt, releases, f13, insider, articles }) {
  const items = [];
  if (updatedAt) items.push([updatedAt, 'Brief', 'Daily market brief updated', '/#markets']);
  for (const r of (releases || []).slice(0, 4)) if (r.released_at) items.push([r.released_at, 'Data', `${r.name}: ${officialValue(r.value, r.unit)} (${asOf(r.period, r.frequency)})`, slug(r.series_id)]);
  for (const f of (f13 || []).slice(0, 3)) {
    const b = (f.buys || [])[0];
    items.push([f.filed + 'T21:00:00Z', '13F', `${f.person || f.display_name} filed Q${Math.ceil(+String(f.period).slice(5, 7) / 3)} holdings${b ? `; top buy ${b.ticker || companyName(b.name)}` : ''}`, '/investor/' + encodeURIComponent(f.slug), true]);
  }
  for (const i of (insider || []).slice(0, 3)) items.push([i.filed + 'T21:00:00Z', 'Insider', `${companyName(i.owner)} bought ${money(i.value)} of ${i.ticker || companyName(i.issuer)}`, i.has_page ? `/insider-trading/${encodeURIComponent(i.ticker)}` : '/insider-trading', true]);
  for (const a of (articles || []).slice(0, 2)) if (a.date) items.push([a.date + 'T12:00:00Z', 'Analysis', a.title, `/analysis/${a.slug}`, true]);
  items.sort((a, b) => (a[0] < b[0] ? 1 : -1));
  const seen = new Set();
  const top = items.filter((x) => (seen.has(x[2]) ? false : seen.add(x[2]))).slice(0, 7);
  if (!top.length) return '';
  return `<section class="panel feed" aria-label="Just updated"><h2>Just updated</h2><ol>${top.map(([t, k, text, href, dayOnly]) => `<li><time datetime="${e(t)}"${dayOnly ? ' data-day' : ''}>${e(String(t).slice(0, 10))}</time><span class="feed-k">${e(k)}</span><a href="${href}">${e(text)}</a></li>`).join('')}</ol></section>`;
}

// The newest official releases, shown one at a time (rotates slowly; all are listed without JavaScript).
export function releaseSpotlight(releases) {
  const rs = (releases || []).slice(0, 6);
  if (!rs.length) return '';
  return `<section class="spot" aria-label="New official data" aria-roledescription="carousel"><div class="spot-k">New official data <span class="spot-nav"><button type="button" data-spot="-1" aria-label="Previous">‹</button><button type="button" data-spot="1" aria-label="Next">›</button></span></div><ul>${rs.map((r) => `<li><a href="${slug(r.series_id)}"><span class="spot-n">${e(r.name)}</span><span class="spot-v">${e(officialValue(r.value, r.unit))}</span><span class="spot-c ${dir(r.chg)}">${arrow(dir(r.chg))} ${e(officialValue(r.chg, r.unit, true))} vs prior</span><span class="muted small">${e(asOf(r.period, r.frequency))} · ${e(r.agency || '')}</span></a></li>`).join('')}</ul></section>`;
}
