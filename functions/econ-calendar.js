import { rpc, escapeHtml as e } from './_lib.js';
import { page, html, SITE_NAME } from './_layout.js';
import { DECISIONS, outcome } from './fomc.js';
import { teaser, eastern } from './_forecast.js';

// Official release schedules (8:30 a.m. ET unless noted). Checked in full against the agencies' own lists on 2026-12-23. BLS schedules: bls.gov/schedule/news_release (CPI, Employment Situation);
// BEA 2027 schedule: bea.gov/news/schedule/next-year.  [reference period, release date]
export const CPI_RELEASES = [['2026-10', '2026-11-10'], ['2026-11', '2026-12-10'], ['2026-12', '2027-01-13'], ['2027-01', '2027-02-11'], ['2027-02', '2027-03-10'], ['2027-03', '2027-04-13'], ['2027-04', '2027-05-12'], ['2027-05', '2027-06-10'], ['2027-06', '2027-07-14'], ['2027-07', '2027-08-11'], ['2027-08', '2027-09-14'], ['2027-09', '2027-10-14'], ['2027-10', '2027-11-10'], ['2027-11', '2027-12-10']];
export const JOBS_RELEASES = [['2026-10', '2026-11-06'], ['2026-11', '2026-12-04'], ['2026-12', '2027-01-08'], ['2027-01', '2027-02-05'], ['2027-02', '2027-03-05'], ['2027-03', '2027-04-02'], ['2027-04', '2027-05-07'], ['2027-05', '2027-06-04'], ['2027-06', '2027-07-02'], ['2027-07', '2027-08-06'], ['2027-08', '2027-09-03'], ['2027-09', '2027-10-08'], ['2027-10', '2027-11-05'], ['2027-11', '2027-12-03']];
export const GDP_RELEASES = [['2026Q3', '2026-10-29', 'Advance'], ['2026Q3', '2026-11-25', 'Second'], ['2026Q3', '2026-12-23', 'Third'], ['2026Q4', '2027-01-28', 'Advance'], ['2026Q4', '2027-02-25', 'Second'], ['2026Q4', '2027-03-31', 'Third'], ['2027Q1', '2027-04-29', 'Advance'], ['2027Q1', '2027-05-27', 'Second'], ['2027Q1', '2027-06-25', 'Third'], ['2027Q2', '2027-07-29', 'Advance'], ['2027Q2', '2027-08-25', 'Second'], ['2027Q2', '2027-09-30', 'Third'], ['2027Q3', '2027-10-28', 'Advance'], ['2027Q3', '2027-11-24', 'Second'], ['2027Q3', '2027-12-22', 'Third']];
export const PCE_RELEASES = [['2026-10', '2026-11-25'], ['2026-11', '2026-12-23'], ['2026-12', '2027-01-28'], ['2027-01', '2027-02-25'], ['2027-02', '2027-03-31'], ['2027-03', '2027-04-29'], ['2027-04', '2027-05-27'], ['2027-05', '2027-06-25'], ['2027-06', '2027-07-29'], ['2027-07', '2027-08-25'], ['2027-08', '2027-09-30'], ['2027-09', '2027-10-28'], ['2027-10', '2027-11-24'], ['2027-11', '2027-12-22']];

// Census: census.gov/retail/release_schedule.html and census.gov/construction/soc/schedule.html (8:30 a.m. ET)
export const RETAIL_RELEASES = [['2026-10', '2026-11-17'], ['2026-11', '2026-12-16'], ['2026-12', '2027-01-15'], ['2027-01', '2027-02-17'], ['2027-02', '2027-03-16'], ['2027-03', '2027-04-16'], ['2027-04', '2027-05-14'], ['2027-05', '2027-06-16'], ['2027-06', '2027-07-16'], ['2027-07', '2027-08-16'], ['2027-08', '2027-09-16'], ['2027-09', '2027-10-15'], ['2027-10', '2027-11-16'], ['2027-11', '2027-12-15']];
export const HOUSING_RELEASES = [['2026-10', '2026-11-18'], ['2026-11', '2026-12-17'], ['2026-12', '2027-01-20'], ['2027-01', '2027-02-18'], ['2027-02', '2027-03-17'], ['2027-03', '2027-04-20'], ['2027-04', '2027-05-18'], ['2027-05', '2027-06-17'], ['2027-06', '2027-07-20'], ['2027-07', '2027-08-17'], ['2027-08', '2027-09-21'], ['2027-09', '2027-10-19'], ['2027-10', '2027-11-17'], ['2027-11', '2027-12-16']];
// BLS: bls.gov/schedule/news_release/ppi.htm (8:30 a.m. ET)
export const PPI_RELEASES = [['2026-10', '2026-11-13'], ['2026-11', '2026-12-15'], ['2026-12', '2027-01-14'], ['2027-01', '2027-02-12'], ['2027-02', '2027-03-12'], ['2027-03', '2027-04-14'], ['2027-04', '2027-05-13'], ['2027-05', '2027-06-11'], ['2027-06', '2027-07-15'], ['2027-07', '2027-08-10'], ['2027-08', '2027-09-10'], ['2027-09', '2027-10-15'], ['2027-10', '2027-11-12'], ['2027-11', '2027-12-15']];
// BEA: bea.gov/news/schedule (U.S. International Trade in Goods and Services, 8:30 a.m. ET)
export const TRADE_RELEASES = [['2026-09', '2026-11-04'], ['2026-10', '2026-12-08'], ['2026-11', '2027-01-07'], ['2026-12', '2027-02-04'], ['2027-01', '2027-03-09'], ['2027-02', '2027-04-06'], ['2027-03', '2027-05-05'], ['2027-04', '2027-06-09'], ['2027-05', '2027-07-07'], ['2027-06', '2027-08-05'], ['2027-07', '2027-09-08'], ['2027-08', '2027-10-06'], ['2027-09', '2027-11-04'], ['2027-10', '2027-12-07']];
// Census: census.gov/economic-indicators/calendar-listview.html (New Residential Sales, 10 a.m. ET)
export const NEW_HOME_SALES = [['2026-10', '2026-11-25'], ['2026-11', '2026-12-23'], ['2026-12', '2027-01-27'], ['2027-01', '2027-02-24'], ['2027-02', '2027-03-23'], ['2027-03', '2027-04-23'], ['2027-04', '2027-05-25'], ['2027-05', '2027-06-24'], ['2027-06', '2027-07-26'], ['2027-07', '2027-08-24'], ['2027-08', '2027-09-24'], ['2027-09', '2027-10-26'], ['2027-10', '2027-11-24'], ['2027-11', '2027-12-22']];

const mon = (ym) => new Date(ym + '-01T00:00:00Z').toLocaleDateString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' });
const dayLong = (iso) => new Date(iso + 'T00:00:00Z').toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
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

// GET /economic-calendar
export async function onRequestGet({ env, request }) {
  const url = new URL(request.url);
  const R = results(await macro(env, 30));
  // Released or not goes by the exact time in New York, not by the date.
  const now = Date.now(), at = (x) => eastern(x.d, x.tm);
  const all = events();
  const past = all.filter((x) => at(x) <= now).slice(-12).reverse();
  const upcoming = all.filter((x) => at(x) > now);
  const next = upcoming.slice(0, 5);
  const row = (x, showRes) => { const r = showRes ? x.res(R) : null; return `<tr><td>${dayLong(x.d)}</td><td>${timeLabel(x.tm)}</td><td>${x.kind}</td><td><a href="${x.link}">${e(x.name)}</a></td><td>${r ? e(r) : showRes ? 'Data pending' : ''}</td></tr>`; };
  const byMonth = {};
  for (const x of upcoming) (byMonth[x.d.slice(0, 7)] ||= []).push(x);
  const lede = next.length ? `Next up: ${next.slice(0, 3).map((x) => `${x.name.split(',')[0].replace(/ \(.*\)/, '')} on ${dayLong(x.d)}`).join('; ')}.` : '';
  const body = `<h1>US economic calendar: CPI, jobs report, GDP and Fed dates</h1>
<p class="lede">${e(lede)} Results appear here automatically after each release.</p>
${teaser()}
<h2 id="recent">Recent releases</h2>
<div class="table-wrap"><table><thead><tr><th>Date</th><th>Time (ET)</th><th>Type</th><th>Release</th><th>Result</th></tr></thead><tbody>${past.map((x) => row(x, true)).join('')}</tbody></table></div>
<h2 id="upcoming">Upcoming releases</h2>
${Object.entries(byMonth).map(([m, xs]) => `<h3>${mon(m)}</h3><div class="table-wrap"><table><thead><tr><th>Date</th><th>Time (ET)</th><th>Type</th><th>Release</th><th></th></tr></thead><tbody>${xs.map((x) => row(x, false)).join('')}</tbody></table></div>`).join('')}
<p>Related: <a href="/cpi">latest CPI report</a> · <a href="/fomc">FOMC meetings</a> · <a href="/recession-indicators">recession indicators</a> · <a href="/indicators">all indicators</a></p>
<p class="note">Sources: release schedules published by the Bureau of Labor Statistics (CPI, producer prices and Employment Situation), the Bureau of Economic Analysis (GDP, personal income and outlays, and trade), the Census Bureau (retail sales, housing starts and new home sales) and the Federal Reserve (FOMC). Results come from the released data via FRED; GDP shows the latest estimate for the quarter, which may differ from the estimate first published that day. Agencies can change dates, for example during a government shutdown.</p>`;
  return html(page({
    title: `US Economic Calendar: CPI, Jobs Report, GDP and Fed Meeting Dates | ${SITE_NAME}`,
    description: 'When the CPI, jobs report, GDP, PCE inflation and Fed decisions come out in 2026 and 2027, with results filled in after each release.',
    canonical: `${url.origin}/economic-calendar`, path: '/economic-calendar', body,
  }), { maxAge: 300 });
}
