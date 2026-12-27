import { rpc, escapeHtml as e } from './_lib.js';
import { page, html, SITE_NAME } from './_layout.js';
import { DECISIONS, outcome } from './fomc.js';
import { teaser, eastern } from './_forecast.js';
import { SCHEDULE } from './_schedule.js';
import { shape, nyDay, nyTime, monthName, TOPICS } from './_cal.js';

// Release dates come from the agencies' own schedules: functions/_schedule.js, written by scripts/calendar_sync.py.
export const CPI_RELEASES = SCHEDULE.cpi, JOBS_RELEASES = SCHEDULE.jobs, GDP_RELEASES = SCHEDULE.gdp, PCE_RELEASES = SCHEDULE.pce,
  RETAIL_RELEASES = SCHEDULE.retail, HOUSING_RELEASES = SCHEDULE.housing, PPI_RELEASES = SCHEDULE.ppi, TRADE_RELEASES = SCHEDULE.trade,
  NEW_HOME_SALES = SCHEDULE.newhome;

const mon = (ym) => new Date(ym + '-01T00:00:00Z').toLocaleDateString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' });
const qLabel = (q) => `Q${q.slice(5)} ${q.slice(0, 4)}`;
const qDate = (q) => `${q.slice(0, 4)}-${String((+q.slice(5) - 1) * 3 + 1).padStart(2, '0')}-01`;
const f1 = (v) => (v == null || !isFinite(v) ? null : `${v < 0 ? '−' : ''}${Math.abs(v).toFixed(1)}%`);

export function results(S) {
  const get = (id, d) => { const p = (S[id] || []).find((x) => x[0] === d); return p ? +p[1] : null; };
  const back = (d, n) => { const t = new Date(d + 'T00:00:00Z'); t.setUTCMonth(t.getUTCMonth() - n); return t.toISOString().slice(0, 10); };
  return {
    cpi: (ym) => { const d = `${ym}-01`, v = get('CPIAUCSL', d), y = get('CPIAUCSL', back(d, 12)), c = get('CPILFESL', d), cy = get('CPILFESL', back(d, 12)), m1 = get('CPIAUCSL', back(d, 1)); if (v == null) return null; return y ? `CPI ${f1((v / y - 1) * 100)} y/y, core ${f1((c / cy - 1) * 100)}` : `CPI ${f1((v / m1 - 1) * 100)} m/m`; },
    jobs: (ym) => { const d = `${ym}-01`, p = get('PAYEMS', d), p1 = get('PAYEMS', back(d, 1)), u = get('UNRATE', d); if (p == null) return null; return `${p1 != null ? `${p - p1 >= 0 ? '+' : '−'}${Math.abs(Math.round(p - p1)).toLocaleString('en-US')}K jobs, ` : ''}unemployment ${u != null ? u.toFixed(1) + '%' : '—'}`; },
    gdp: (q) => { const v = get('A191RL1Q225SBEA', qDate(q)); return v == null ? null : `${f1(v)} annualized (latest estimate)`; },
    ppi: (ym) => { const d = `${ym}-01`, v = get('PPIFIS', d), y = get('PPIFIS', back(d, 12)), m1 = get('PPIFIS', back(d, 1)), c = get('PPIFES', d), cy = get('PPIFES', back(d, 12)); if (v == null) return null; return y ? `PPI ${f1((v / y - 1) * 100)} y/y, core ${f1((c / cy - 1) * 100)}` : `PPI ${f1((v / m1 - 1) * 100)} m/m`; },
    trade: (ym) => { const v = get('BOPGSTB', `${ym}-01`); return v == null ? null : `${v < 0 ? 'Deficit' : 'Surplus'} $${Math.abs(v / 1000).toFixed(1)} billion`; },
    retail: (ym) => { const d = `${ym}-01`, v = get('RSAFS', d), m1 = get('RSAFS', back(d, 1)); return v == null || m1 == null ? null : `Retail sales ${f1((v / m1 - 1) * 100)} m/m`; },
    starts: (ym) => { const d = `${ym}-01`, v = get('HOUST', d), p = get('PERMIT', d); return v == null ? null : `Starts ${Math.round(v).toLocaleString('en-US')}K, permits ${p != null ? Math.round(p).toLocaleString('en-US') + 'K' : '—'} (annual rate)`; },
    newhome: (ym) => { const d = `${ym}-01`, v = get('HSN1F', d), m1 = get('HSN1F', back(d, 1)); return v == null ? null : `${Math.round(v).toLocaleString('en-US')}K homes (annual rate)${m1 != null ? `, ${f1((v / m1 - 1) * 100)} m/m` : ''}`; },
    fed: (d) => { const x = S.FOMC && S.FOMC[d], o = outcome(x); return o ? `${o.ch > 0 ? 'Raised' : o.ch < 0 ? 'Cut' : 'Held'} ${o.ch ? 'to' : 'at'} ${(+x.lo_after).toFixed(2)}–${(+x.hi_after).toFixed(2)}%` : null; },
    pce: (ym) => { const d = `${ym}-01`, v = get('PCEPI', d), y = get('PCEPI', back(d, 12)), c = get('PCEPILFE', d), cy = get('PCEPILFE', back(d, 12)); if (v == null || !y) return null; return `PCE ${f1((v / y - 1) * 100)} y/y, core ${f1((c / cy - 1) * 100)}`; },
  };
}

// '10:00' -> '10 a.m.'
export const timeLabel = (tm) => { const h = +tm.slice(0, 2), m = tm.slice(3); return `${h % 12 || 12}${m === '00' ? '' : `:${m}`} ${h < 12 ? 'a.m.' : 'p.m.'}`; };

// Everything results() needs: recent data, new home sales and what the Fed decided.
export async function macro(env, months) {
  const start = new Date(Date.now() - (months + 2) * 31 * 864e5).toISOString().slice(0, 10), today = new Date().toISOString().slice(0, 10);
  const [S, H, F] = await Promise.all([
    rpc(env, 'tt_macro_recent', { p_months: months }).catch(() => ({})),
    rpc(env, 'tt_obs', { p_ids: ['HSN1F'], p_start: start, p_monthly: false }).catch(() => ({})),
    rpc(env, 'tt_fomc', { p_dates: DECISIONS.filter((d) => d <= today).slice(-3) }).catch(() => ({})),
  ]);
  return { ...(S || {}), ...(H || {}), FOMC: F || {} };
}

export function events() {
  return [
    ...CPI_RELEASES.map(([r, d]) => ({ d, kind: 'Inflation', name: `Consumer Price Index (CPI), ${mon(r)}`, link: `/cpi/${r}`, res: (R) => R.cpi(r) })),
    ...JOBS_RELEASES.map(([r, d]) => ({ d, kind: 'Jobs', name: `Jobs report (Employment Situation), ${mon(r)}`, link: `/jobs-report/${r}`, res: (R) => R.jobs(r) })),
    ...GDP_RELEASES.map(([q, d, est]) => ({ d, kind: 'Growth', name: `GDP, ${qLabel(q)} (${est.toLowerCase()} estimate)`, link: `/gdp/${q.slice(0, 4)}-q${q.slice(5)}`, res: (R) => R.gdp(q) })),
    ...PCE_RELEASES.map(([r, d]) => ({ d, kind: 'Inflation', name: `PCE prices and personal income, ${mon(r)}`, link: `/pce/${r}`, res: (R) => R.pce(r) })),
    ...RETAIL_RELEASES.map(([r, d]) => ({ d, kind: 'Spending', name: `Retail sales, ${mon(r)}`, link: `/retail-sales/${r}`, res: (R) => R.retail(r) })),
    ...PPI_RELEASES.map(([r, d]) => ({ d, kind: 'Inflation', name: `Producer Price Index (PPI), ${mon(r)}`, link: `/ppi/${r}`, res: (R) => R.ppi(r) })),
    ...TRADE_RELEASES.map(([r, d]) => ({ d, kind: 'Trade', name: `Trade balance (international trade in goods and services), ${mon(r)}`, link: `/trade-deficit/${r}`, res: (R) => R.trade(r) })),
    ...HOUSING_RELEASES.map(([r, d]) => ({ d, kind: 'Housing', name: `Housing starts and building permits, ${mon(r)}`, link: `/housing-market/${r}`, res: (R) => R.starts(r) })),
    ...NEW_HOME_SALES.map(([r, d]) => ({ d, tm: '10:00', kind: 'Housing', name: `New home sales, ${mon(r)}`, link: `/housing-market/${r}`, res: (R) => R.newhome(r) })),
    ...DECISIONS.filter((d) => d >= '2026-11-01').map((d) => ({ d, tm: '14:00', kind: 'Fed', name: 'FOMC interest rate decision', link: `/fomc/${d.slice(0, 7)}`, res: (R) => R.fed(d) })),
  ].map((x) => ({ tm: '08:30', ...x })).sort((a, b) => a.d.localeCompare(b.d) || a.tm.localeCompare(b.tm));
}

// ---------- the page ----------
const addDays = (iso, n) => { const t = new Date(`${iso}T00:00:00Z`); t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(0, 10); };
const long = (iso) => new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', timeZone: 'UTC' });
const brief = (iso) => new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' });
const LEVEL = { 3: 'High importance', 2: 'Medium importance', 1: 'Low importance' };
const bars = (n) => (n ? `<span class="ec-imp" data-n="${n}" role="img" aria-label="${LEVEL[n]}" title="${LEVEL[n]}"><i></i><i></i><i></i></span>` : '');
const isExt = (u) => /^https?:/.test(u);
const nameLink = (x) => (x.link ? `<a href="${e(x.link)}"${isExt(x.link) ? ' rel="noopener"' : ''}>${e(x.name)}</a>` : e(x.name));

function eventRows(x) {
  const extra = [x.moved ? `Moved from ${brief(x.moved)}` : '', e(x.note), x.more && !x.past ? `<a href="${x.more[1]}" rel="noopener">${x.more[0]}</a>` : ''].filter(Boolean).join('. ');
  const wait = x.past && !x.done;
  return `<tbody class="ec-ev" data-id="${e(x.id)}" data-d="${x.day}" data-i="${x.imp}" data-c="${e(x.c)}"${wait ? ' data-wait' : ''}>
<tr class="ec-h"><th scope="rowgroup" colspan="3"><span class="ec-t">${x.k === 'holiday' ? '' : `<time datetime="${new Date(x.ms).toISOString()}">${x.time}</time>`}</span>${bars(x.imp)}<span class="ec-n">${nameLink(x)}${extra ? `<span class="ec-x">${extra}</span>` : ''}</span></th></tr>
${x.rows.map(([l, a, p]) => `<tr class="ec-r"><td>${e(l)}</td><td class="num">${a != null ? `<strong>${e(a)}</strong>` : wait ? '<span class="muted">Updating</span>' : '<span class="muted">–</span>'}</td><td class="num">${p != null ? e(p) : '<span class="muted">–</span>'}</td></tr>`).join('')}</tbody>`;
}

function days(list, today) {
  const by = {};
  for (const x of list) (by[x.day] ||= []).push(x);
  return Object.entries(by).map(([d, xs]) => {
    const cols = xs.some((x) => x.rows.length);
    return `<section class="ec-day${d === today ? ' ec-today' : ''}"><h3>${long(d)}${d === today ? ' <span class="pill">Today</span>' : ''}</h3><table class="ec">${cols ? '<thead><tr><th><span class="sr-only">Release</span></th><th class="num">Actual</th><th class="num">Previous</th></tr></thead>' : ''}${xs.map(eventRows).join('')}</table></section>`;
  }).join('');
}

const TABS = [['/economic-calendar', 'Economic data'], ['/earnings-calendar', 'Earnings'], ['/dividends', 'Dividends'], ['/fomc', 'Fed meetings']];
const chips = (name, label, items) => `<fieldset class="ec-f"><legend>${label}</legend>${items.map(([v, t], i) => `<label><input type="radio" name="${name}" value="${e(v)}"${i ? '' : ' checked'}><span>${e(t)}</span></label>`).join('')}</fieldset>`;

// [release, page, what to read first, what a surprise usually does]. After Bernard Baumohl.
const GUIDE = [
  ['Jobs report', '/jobs-report', 'New jobs and hourly pay, then the changes to the two months before.', 'More jobs than expected push yields up. Stocks usually like it, unless inflation is already the worry.'],
  ['Consumer prices (CPI)', '/cpi', 'The core figure for the month, without food and energy.', 'Higher than expected: yields up, stocks down. Few releases get a clearer reaction.'],
  ['Producer prices (PPI)', '/ppi', 'The core figure again.', 'The same direction as CPI. It moves bonds more when it comes out first.'],
  ['Fed decision', '/fomc', 'What changed in the statement, then the press conference.', 'The words can move bonds more than the decision. A move that everyone expected does little.'],
  ['PCE and consumer spending', '/pce', 'Core PCE prices, the measure the Fed steers by.', 'Most of it can be worked out from CPI and PPI, so surprises are small. Core prices are what count.'],
  ['GDP', '/gdp', 'Sales to final buyers, without the goods that went into storage.', 'It is old news, but it can still surprise. Growth that comes from full warehouses often means a weaker quarter next.'],
  ['Retail sales', '/retail-sales', 'Sales without cars and gasoline. Prices are part of the number, so subtract inflation. The first figure is often revised.', 'Strong sales push yields up and help stocks, most of all retailers.'],
  ['Jobless claims', '/indicator/ICSA', 'The four-week average. One week counts only if it jumps by more than about 30,000.', 'Claims that keep rising push yields down and hurt stocks.'],
  ['Job openings (JOLTS)', '/indicator/JTSJOL', 'How many people quit. They stop quitting when they worry about finding the next job.', 'Usually small, because the figures are more than a month old.'],
  ['Employment Cost Index', '/indicator/ECIALLCIV', 'Pay and benefits over 12 months, next to the growth in output per hour. If pay grows faster for long, prices follow.', 'A figure above expectations pushes yields up. It is the most complete measure of labor costs.'],
  ['Durable goods', 'https://www.census.gov/manufacturing/m3/adv/index.html', 'Orders without aircraft and defense. Three or four rising months in a row usually bring more factory work within half a year.', 'It jumps around and often catches forecasters out, so one month means little.'],
  ['Housing starts and new home sales', '/housing-market', 'Building permits for single-family homes. They run one to three months ahead of starts.', 'Quiet most of the time. They matter when the economy may be turning, because housing turns early.'],
  ['Industrial production', '/indicator/INDPRO', 'How much of factory capacity is in use. From about 82%, shortages and price rises become more likely.', 'Usually small. The factory surveys that come out earlier have told most of the story.'],
  ['Consumer sentiment', 'http://www.sca.isr.umich.edu/', 'The average of the last six months. A single month says little about what people will spend.', 'Usually small. It tends to see downturns coming, but not recoveries.'],
  ['Trade balance', '/trade-deficit', 'Why it changed. More exports are good news. Fewer imports can mean that people at home buy less.', 'Mostly the dollar, and hard to predict.'],
];

// ---------- dates that are not data releases ----------
// Conferences, summits and elections come from the database: dates and what is at stake for markets, no opinions. They are kept there,
// and every date is checked weekly against the organizer's page (scripts/sql/2026-12-27-market-dates.sql).
// 13F reports are due 45 days after the quarter ends. A weekend or Presidents' Day (third Monday of February) moves the deadline to the next business day.
export function deadline13f(end) {
  const t = new Date(`${end}T00:00:00Z`);
  t.setUTCDate(t.getUTCDate() + 45);
  while ([0, 6].includes(t.getUTCDay()) || (t.getUTCMonth() === 1 && t.getUTCDay() === 1 && t.getUTCDate() >= 15 && t.getUTCDate() <= 21)) t.setUTCDate(t.getUTCDate() + 1);
  return t.toISOString().slice(0, 10);
}

function marketDates(list, today) {
  const y = +today.slice(0, 4), md = (iso, o = { month: 'short', day: 'numeric' }) => new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-US', { timeZone: 'UTC', ...o });
  const f13 = [y - 1, y, y + 1].flatMap((n) => ['03-31', '06-30', '09-30', '12-31'].map((q) => `${n}-${q}`)).map((q) => ({
    d: deadline13f(q), name: '13F deadline', url: '/13f', why: `The last day for large investors to report the US stocks they held on ${md(q, { month: 'long', day: 'numeric' })}. Many of the best-known names file that day.`,
  }));
  const all = [...(Array.isArray(list) ? list : []), ...f13.filter((x) => x.d >= today).slice(0, 4)].sort((a, b) => a.d.localeCompare(b.d));
  const when = (x) => x.label || (x.d2 ? `${md(x.d)}–${x.d2.slice(5, 7) === x.d.slice(5, 7) ? +x.d2.slice(8) : md(x.d2)}` : md(x.d));
  let year = '';
  return all.map((x) => {
    const yr = x.d.slice(0, 4), head = yr !== year && yr !== today.slice(0, 4) ? `, ${yr}` : ''; year = yr;
    return `<tr><th scope="row" style="width:9em">${e(when(x))}${head}</th><td><a href="${e(x.url)}"${isExt(x.url) ? ' rel="noopener"' : ''}><strong>${e(x.name)}</strong></a>${x.place ? `, ${e(x.place)}` : ''}${x.tba ? ' (date not announced yet)' : ''}. ${e(x.why)}</td></tr>`;
  });
}
const marketTable = (rows) => `<div class="table-wrap"><table class="playbook"><thead><tr><th>When</th><th>What and why it matters</th></tr></thead><tbody>${rows.join('')}</tbody></table></div>`;

// GET /economic-calendar
export async function onRequestGet({ env, request }) {
  const url = new URL(request.url), now = Date.now(), today = nyDay(now);
  let evs = [], live = true;
  const market = rpc(env, 'tt_market_dates', {}, { fresh: 21600, swr: 86400 }).catch(() => []);
  try { evs = shape(await rpc(env, 'tt_calendar', { p_back: 28 }, { fresh: 60, swr: 240 }), now); } catch (err) { /* dates below still work */ }
  // The database is unreachable: show the dates we keep in the code, without results.
  if (!evs.length) { live = false; evs = events().map((x) => { const ms = eastern(x.d, x.tm); return { id: `${x.d}|${x.name}`, k: '', ms, day: x.d, time: nyTime(ms), c: x.kind, imp: 3, link: x.link, name: x.name, note: '', rows: [], past: ms <= now, done: true }; }); }

  const other = marketDates(await market, today);
  const dow = new Date(`${today}T00:00:00Z`).getUTCDay();
  const start = addDays(today, dow === 0 ? 1 : dow === 6 ? 2 : 1 - dow), next = addDays(start, 7), after = addDays(start, 14), far = addDays(start, 42);
  const week = evs.filter((x) => x.day >= start && x.day < next), week2 = evs.filter((x) => x.day >= next && x.day < after), weeks = evs.filter((x) => x.day >= after && x.day < far);
  const past = evs.filter((x) => x.day < start && x.day >= addDays(start, -28) && x.k !== 'holiday').reverse();
  const big = evs.filter((x) => !x.past && x.imp === 3), up = big[0], same = up ? evs.filter((x) => x.ms === up.ms && x !== up && x.imp > 1) : [];
  const latest = evs.filter((x) => x.past && x.imp >= 2 && x.rows.length && x.rows[0][1] != null).slice(-1)[0];
  const later = {};
  for (const x of evs) if (x.day >= far && x.imp >= 2 && !['claims', 'auction', 'speech', 'holiday'].includes(x.k)) (later[x.day.slice(0, 7)] ||= []).push(x);

  const hero = up ? `<section class="ec-next" data-next="${up.ms}"><p class="ec-k">Next big release</p><h2>${nameLink(up)}</h2>
<p class="ec-when"><time datetime="${new Date(up.ms).toISOString()}" data-long>${long(up.day)}, ${up.time} ET</time><span class="ec-cd" data-cd hidden></span></p>
${up.rows.length ? `<p class="ec-prev">${up.rows.slice(0, 2).map(([l, , p]) => (p ? `${e(l)}: previous <strong>${e(p)}</strong>` : '')).filter(Boolean).join(' · ')}</p>` : ''}
${up.note ? `<p class="ec-prev">${e(up.note)}</p>` : ''}${same.length ? `<p class="ec-prev">At the same time: ${same.map(nameLink).join(', ')}</p>` : ''}</section>` : '';
  const lede = `${up ? `${up.name} comes out ${up.day === today ? 'today' : `on ${long(up.day)}`} at ${up.time} Eastern.` : ''} Every major US release with its date, result and previous figure, taken from the agencies’ own schedules.`;
  const body = `<nav class="tabs ec-tabs" aria-label="Calendars">${TABS.map(([h, t], i) => `<a href="${h}"${i ? '' : ' aria-current="page"'}>${t}</a>`).join('')}</nav>
<h1>US economic calendar</h1>
<p class="lede">${e(lede)}</p>
${hero}
<div class="ec-bar" data-bar><nav class="ec-jump" aria-label="Jump to">${week.some((x) => x.day === today) ? '<a href="#today">Today</a>' : ''}<a href="#this-week">${dow === 0 || dow === 6 ? 'Coming week' : 'This week'}</a><a href="#next-week">Next week</a><a href="#later">Later</a><a href="#past">Past results</a><a href="#market">Other dates</a></nav>
<div class="ec-filters" data-filters hidden>${chips('imp', 'Importance', [['1', 'All'], ['2', 'Medium and high'], ['3', 'High only']])}${chips('tz', 'Times', [['ny', 'New York'], ['me', 'My time']])}
<label class="ec-f ec-sel">Topic <select name="topic"><option value="">All topics</option>${TOPICS.map((t) => `<option>${t}</option>`).join('')}</select></label></div></div>
${live ? '' : '<p class="note">Results are temporarily unavailable. The dates below are correct.</p>'}
<div id="ec" data-at="${now}">
<h2 id="this-week">${dow === 0 || dow === 6 ? 'The coming week' : 'This week'}</h2>
${days(week, today).replace('class="ec-day ec-today"', 'id="today" class="ec-day ec-today"') || '<p>No major releases this week.</p>'}
<h2 id="next-week">Next week</h2>
${days(week2, today) || '<p>No major releases next week.</p>'}
<h2 id="later">The four weeks after that</h2>
${days(weeks, today)}
<p class="ec-none" data-none hidden>Nothing matches these filters. <button type="button" class="linkish" data-reset>Show everything</button></p>
</div>
<section class="chart-box ec-sub"><h2 id="alerts">Get reminders</h2><p>Add this calendar to yours. New dates and changes arrive on their own, and your calendar app can remind you before each release.</p>
<p class="ec-btns"><a class="btn" href="https://calendar.google.com/calendar/r?cid=${encodeURIComponent('webcal://econglance.com/economic-calendar.ics?level=high')}" rel="noopener">Google Calendar</a><a class="btn" href="webcal://econglance.com/economic-calendar.ics?level=high">Apple or Outlook</a></p>
<p class="small muted">These add the high-importance releases. For all releases, subscribe to econglance.com/economic-calendar.ics.</p>
<p>Prefer email? Every Monday we send the week’s calendar and last week’s results.</p><form class="foot-sub" method="post" action="/email/subscribe" data-subscribe><div class="sub-row"><input type="email" name="email" required autocomplete="email" placeholder="you@example.com" aria-label="Email address"><input type="hidden" name="weekly" value="1"><input type="hidden" name="source" value="calendar"><input class="hp" type="text" name="website" tabindex="-1" autocomplete="off" aria-hidden="true"><button class="btn" type="submit">Subscribe</button></div><p class="sub-msg" role="status" aria-live="polite"></p></form></section>
${teaser()}
<h2 id="past">Past results</h2>
${days(past, today)}
<h2 id="market">Conferences, summits and elections that move markets</h2>
<p>These are not data releases, but stocks, bonds and currencies can move on them. We list the date and what is at stake for investors, and take no side.</p>
${marketTable(other.slice(0, 8))}
${other.length > 8 ? `<details class="ec-mo"><summary>Later dates <span class="muted">${other.length - 8} more</span></summary>${marketTable(other.slice(8))}</details>` : ''}
<p class="note">Dates come from the organizers and governments, and we check them every week. The 13F dates follow from the SEC’s 45-day rule.</p>
<h2 id="schedule">Dates through ${monthName(evs[evs.length - 1].day.slice(0, 7)).replace(/^\w+ /, '')}</h2>
${Object.entries(later).map(([m, xs]) => `<details class="ec-mo"><summary>${monthName(m)} <span class="muted">${xs.length} releases</span></summary><ul>${xs.map((x) => `<li><span class="ec-ld">${brief(x.day)}, ${x.time}</span> ${nameLink(x)}</li>`).join('')}</ul></details>`).join('')}
<h2 id="move">What to look at when a number comes out</h2>
<p>Prices move on the surprise, not on the number. A strong report that everyone expected does nothing. And the same report can mean opposite things: when the economy is just recovering, strong growth is good for stocks. When it is already running hot, it means higher rates, and stocks fall.</p>
<div class="table-wrap"><table class="playbook"><thead><tr><th>Release</th><th>Look at this first</th><th>What a surprise usually does</th></tr></thead><tbody>${GUIDE.map(([n, l, a, b]) => `<tr><th scope="row"><a href="${l}">${n}</a></th><td>${a}</td><td>${b}</td></tr>`).join('')}</tbody></table></div>
<p class="note">Based on The Secrets of Economic Indicators, third edition, by Bernard Baumohl (FT Press, 2013), in our own words. These are habits of the market, not laws. For the numbers that turn before a downturn, see <a href="/recession-indicators#order">what turns first</a>.</p>
<h2 id="how">How to read this calendar</h2>
<ul><li><strong>Actual</strong> is the number as first published that day. Agencies revise their data later; our report pages show the latest figures.</li>
<li><strong>Previous</strong> is the period before, including any revision that came with the new report. For second and third GDP estimates it is the earlier estimate for the same quarter.</li>
<li><strong>Importance</strong> is our judgment of how closely markets and the Fed watch a release: ${bars(3)} high, ${bars(2)} medium, ${bars(1)} low.</li>
<li><strong>Dates</strong> are checked against the agencies’ schedules twice a day. If an agency moves a release, for example during a government shutdown, the new date shows here with a note.</li></ul>
<p>Related: <a href="/this-week">this week in the economy</a>, <a href="/cpi">latest CPI report</a>, <a href="/recession-indicators">recession indicators</a>, <a href="/indicators">all indicators</a>.</p>
<p class="note">Sources: release schedules of the <a href="https://www.bls.gov/schedule/news_release/cpi.htm" rel="noopener">Bureau of Labor Statistics</a>, <a href="https://www.bea.gov/news/schedule" rel="noopener">Bureau of Economic Analysis</a>, <a href="https://www.census.gov/economic-indicators/calendar-listview.html" rel="noopener">Census Bureau</a>, <a href="https://www.federalreserve.gov/newsevents/calendar.htm" rel="noopener">Federal Reserve</a>, <a href="https://oui.doleta.gov/unemploy/claims_arch.asp" rel="noopener">Department of Labor</a> and <a href="https://www.treasurydirect.gov/auctions/upcoming/" rel="noopener">US Treasury</a>. Figures via FRED, Federal Reserve Bank of St. Louis; auction results from TreasuryDirect; GDPNow from the Federal Reserve Bank of Atlanta via FRED. Consumer sentiment and Case-Shiller figures belong to their publishers, so we list only the dates.</p>`;
  return html(page({
    title: `US Economic Calendar: CPI, Jobs Report, GDP and Fed Meeting Dates | ${SITE_NAME}`,
    description: 'This week’s US economic releases with times, results and previous figures: CPI, jobs report, GDP, PCE, retail sales, jobless claims, Fed decisions and Treasury auctions, with dates through 2027.',
    canonical: `${url.origin}/economic-calendar`, path: '/economic-calendar', body, scripts: '<script src="/calendar.js?v=1" defer></script>',
  }), { maxAge: 60 });
}

// GET /economic-calendar.ics — a calendar people can subscribe to. ?level=high keeps only the high-importance releases.
export const ics = {
  async onRequestGet({ env, request }) {
    const url = new URL(request.url), min = url.searchParams.get('level') === 'high' ? 3 : 1;
    const evs = shape(await rpc(env, 'tt_calendar', { p_back: 28 }, { fresh: 3600 })).filter((x) => x.imp >= min && x.k !== 'holiday');
    const esc = (t) => String(t).replace(/\\/g, '\\\\').replace(/([,;])/g, '\\$1').replace(/\n/g, '\\n');
    const stamp = (ms) => new Date(ms).toISOString().replace(/[-:]|\.\d{3}/g, '');
    const fold = (l) => { const out = []; let cur = ''; for (const ch of l) { if (new TextEncoder().encode(cur + ch).length > 73) { out.push(cur); cur = ch; } else cur += ch; } out.push(cur); return out.join('\r\n '); };
    const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//EconGlance//Economic calendar//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', `X-WR-CALNAME:US economic calendar${min === 3 ? ' (high importance)' : ''}`, 'REFRESH-INTERVAL;VALUE=DURATION:PT12H', 'X-PUBLISHED-TTL:PT12H'];
    for (const x of evs) {
      const link = x.link && isExt(x.link) ? x.link : `${url.origin}${x.link || '/economic-calendar'}`;
      const nums = x.rows.map(([l, a, p]) => (a ? `${l}: ${a}${p ? ` (previous ${p})` : ''}` : p ? `${l}: previous ${p}` : '')).filter(Boolean);
      lines.push('BEGIN:VEVENT', `UID:${x.k === 'fomc' ? `fomc-${x.p.slice(0, 7)}` : x.id.replace(/[^\w-]+/g, '-')}${['speech', 'auction'].includes(x.k) ? `-${x.day}-${x.time.replace(/\W/g, '')}` : ''}@econglance.com`, `DTSTAMP:${stamp(Date.now())}`, `DTSTART:${stamp(x.ms)}`, `DTEND:${stamp(x.ms + 15 * 6e4)}`, `SUMMARY:${esc(x.name)}`,
        `DESCRIPTION:${esc([...nums, x.note, link].filter(Boolean).join('\n'))}`, `URL:${link}`, 'TRANSP:TRANSPARENT', 'BEGIN:VALARM', 'ACTION:DISPLAY', 'TRIGGER:-PT15M', `DESCRIPTION:${esc(x.name)}`, 'END:VALARM', 'END:VEVENT');
    }
    lines.push('END:VCALENDAR');
    return new Response(lines.map(fold).join('\r\n') + '\r\n', { headers: { 'Content-Type': 'text/calendar; charset=utf-8', 'Cache-Control': 'public, max-age=3600', 'X-Robots-Tag': 'noindex' } });
  },
};
