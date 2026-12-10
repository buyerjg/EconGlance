// GET /this-week — the week ahead in US economic data plus last week's results and how rates,
// the dollar and energy moved. The Monday email (weeklyContent in _email.js) uses the same data.
import { rpc, escapeHtml as e } from './_lib.js';
import { page, html, SITE_NAME } from './_layout.js';
import { events, results } from './econ-calendar.js';
import { weeklyMovers } from './fx.js';

const iso = (d) => d.toISOString().slice(0, 10);
const addDays = (s, n) => { const t = new Date(s + 'T00:00:00Z'); t.setUTCDate(t.getUTCDate() + n); return iso(t); };
export const dayName = (s) => new Date(s + 'T00:00:00Z').toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric', timeZone: 'UTC' });
export const shortDate = (s) => new Date(s + 'T00:00:00Z').toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' });

// The week ahead starts this Monday on weekdays, next Monday on weekends (US Eastern date).
export function weekWindow(now = new Date()) {
  const today = iso(new Date(now.getTime() - 5 * 3600e3));
  const dow = new Date(today + 'T00:00:00Z').getUTCDay();
  const start = dow === 0 ? addDays(today, 1) : dow === 6 ? addDays(today, 2) : addDays(today, 1 - dow);
  return { today, start, end: addDays(start, 6), prevStart: addDays(start, -7) };
}

const fmt = (m, v) => (v == null ? '—' : m.unit === '%' ? `${(+v).toFixed(2)}%` : m.unit === '$' && Math.abs(v) < 10 ? `$${(+v).toFixed(m.id === 'DEXUSEU' ? 4 : 2)}` : m.unit === '$' ? `$${(+v).toFixed(2)}` : (+v).toFixed(2));
export function moveText(m) {
  if (m.value == null || m.week == null) return '';
  const d = m.value - m.week;
  if (m.unit === '%') { const bp = Math.round(d * 100); return bp === 0 ? 'unchanged' : `${bp > 0 ? '+' : '−'}${Math.abs(bp)} bp`; }
  const p = (m.value / m.week - 1) * 100;
  return Math.abs(p) < 0.05 ? 'unchanged' : `${p > 0 ? '+' : '−'}${Math.abs(p).toFixed(1)}%`;
}
export const valueText = fmt;

export async function weekData(env, now = new Date()) {
  const w = weekWindow(now);
  const [S, mk, fxd] = await Promise.all([rpc(env, 'tt_macro_recent', { p_months: 6 }).catch(() => ({})), rpc(env, 'tt_week_markets').catch(() => []), rpc(env, 'tt_fx').catch(() => ({}))]);
  const R = results(S);
  const all = events();
  const ahead = all.filter((x) => x.d >= w.today && x.d <= w.end);
  const recent = all.filter((x) => x.d >= w.prevStart && x.d < w.today).map((x) => ({ ...x, result: x.res(R) })).reverse();
  return { ...w, ahead, recent, markets: mk || [], fx: fxPicks(weeklyMovers(fxd && fxd.rates)) };
}

// Biggest dollar gain, biggest loss, plus the euro, yen and won.
export function fxPicks(M) {
  if (!M.length) return [];
  const pick = [M[0], M[M.length - 1], ...M.filter((r) => ['EUR', 'JPY', 'KRW', 'GBP', 'MXN'].includes(r.code))];
  return pick.filter((r, i) => pick.findIndex((z) => z.code === r.code) === i);
}
export const fxVal = (v) => (+v).toLocaleString('en-US', { maximumFractionDigits: v >= 100 ? 2 : 4, minimumFractionDigits: v >= 100 ? 2 : 4 });
export const fxPct = (v) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v).toFixed(1)}%`;

// "CPI, retail sales and the Fed decision" from the week's releases.
export function headline(ahead) {
  const names = [];
  for (const x of ahead) {
    const n = x.kind === 'Fed' ? 'the Fed decision' : x.name.split(',')[0].replace(/ \(.*\)/, '').replace('Consumer Price Index', 'CPI').replace('Producer Price Index', 'PPI').replace('Jobs report', 'the jobs report').replace('Housing starts and building permits', 'housing starts').replace('Retail sales', 'retail sales').replace('Trade balance', 'the trade deficit').replace('PCE prices and personal income', 'PCE inflation');
    if (!names.includes(n)) names.push(n);
  }
  if (!names.length) return 'a quiet week for US data';
  return names.length === 1 ? names[0] : `${names.slice(0, -1).slice(0, 3).join(', ')} and ${names[names.length - 1]}`;
}

export async function onRequestGet({ env, request }) {
  const url = new URL(request.url);
  let d;
  try { d = await weekData(env); } catch (err) {
    return html(page({ title: `This week in the economy | ${SITE_NAME}`, description: '', body: '<h1>This week in the economy</h1><p class="note">Temporarily unavailable.</p>' }), { status: 503, maxAge: 0 });
  }
  const h = headline(d.ahead);
  const lede = `${d.ahead.length ? `Coming up for the week of ${shortDate(d.start)}: ${h}.` : `No major US data releases are scheduled for the week of ${shortDate(d.start)}.`} Below are the dates and times, what last week’s numbers showed, and how interest rates, the dollar and energy prices moved over the past week.`;
  const byDay = {};
  for (const x of d.ahead) (byDay[x.d] ||= []).push(x);
  const aheadHtml = Object.keys(byDay).length ? Object.entries(byDay).map(([dd, xs]) => `<h3>${e(dayName(dd))}</h3><ul>${xs.map((x) => `<li><a href="${x.link}">${e(x.name)}</a> <span class="muted small">${x.kind === 'Fed' ? '2 p.m. ET' : '8:30 a.m. ET'}</span></li>`).join('')}</ul>`).join('') : '<p>No scheduled releases from the calendar we track.</p>';
  const recentHtml = d.recent.length ? `<div class="table-wrap"><table><thead><tr><th>Date</th><th>Release</th><th>Result</th></tr></thead><tbody>${d.recent.map((x) => `<tr><td>${e(shortDate(x.d).replace(/, \d{4}$/, ''))}</td><td><a href="${x.link}">${e(x.name)}</a></td><td>${x.result ? e(x.result) : x.kind === 'Fed' ? '<a href="' + x.link + '">See decision</a>' : 'Data pending'}</td></tr>`).join('')}</tbody></table></div>` : '<p>No releases in the past week.</p>';
  const mkHtml = d.markets.length ? `<div class="table-wrap"><table class="narrow-table wide"><thead><tr><th></th><th class="num">Latest</th><th class="num">A week earlier</th><th class="num">Change</th></tr></thead><tbody>${d.markets.map((m) => `<tr><td>${e(m.name)}</td><td class="num"><strong>${fmt(m, m.value)}</strong></td><td class="num">${fmt(m, m.week)}</td><td class="num">${e(moveText(m))}</td></tr>`).join('')}</tbody></table></div>` : '';
  const body = `<h1>This week in the economy: ${e(h.charAt(0).toUpperCase() + h.slice(1))}</h1>
<p class="lede">${e(lede)}</p>
<h2 id="ahead">The week ahead</h2>
${aheadHtml}
<h2 id="recent">What the latest data showed</h2>
${recentHtml}
<h2 id="markets">Rates, dollar and energy over the past week</h2>
${mkHtml}
${d.fx.length ? `<h2 id="dollar">The dollar this week</h2><div class="table-wrap"><table class="narrow-table wide"><thead><tr><th>Per US dollar</th><th class="num">Latest</th><th class="num">1 week</th></tr></thead><tbody>${d.fx.map((r) => `<tr><td><a href="/exchange-rates/usd-to-${r.code.toLowerCase()}">${e(r.name)} (${r.code})</a></td><td class="num">${fxVal(r.v)}</td><td class="num">${fxPct(r.wk)}</td></tr>`).join('')}</tbody></table></div><p><a href="/exchange-rates/weekly">All 20 currencies this week</a></p>` : ''}
<p class="note">bp = basis points (0.01 percentage point). Sources: Federal Reserve, Freddie Mac, EIA, Cboe (VIX, reprinted with permission), via FRED; release dates from BLS, BEA and the Census Bureau.</p>
<section class="chart-box"><h2>Get this every Monday</h2><p>A short email with the week’s data calendar and last week’s results. Free; unsubscribe anytime.</p><form class="foot-sub" method="post" action="/email/subscribe" data-subscribe><div class="sub-row"><input type="email" name="email" required autocomplete="email" placeholder="you@example.com" aria-label="Email address"><input type="hidden" name="weekly" value="1"><input type="hidden" name="source" value="this-week"><input class="hp" type="text" name="website" tabindex="-1" autocomplete="off" aria-hidden="true"><button class="btn" type="submit">Subscribe</button></div><p class="sub-msg" role="status" aria-live="polite"></p></form></section>
<p><a href="/economic-calendar">Full economic calendar</a> · <a href="/fomc">FOMC meetings</a> · <a href="/indicators">All indicators</a></p>`;
  return html(page({
    title: `This Week in the Economy (Week of ${shortDate(d.start)}): ${h.charAt(0).toUpperCase() + h.slice(1)} | ${SITE_NAME}`,
    description: `US economic data for the week of ${shortDate(d.start)}: ${h}. Release times, last week’s results and weekly moves in Treasury yields, mortgage rates, the dollar and oil.`,
    canonical: `${url.origin}/this-week`, path: '/indicators', body,
  }), { maxAge: 1800 });
}
