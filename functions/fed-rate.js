import { rpc, escapeHtml as e } from './_lib.js';
import { page, html, SITE_NAME } from './_layout.js';
import { lineChart } from './_svg.js';

const p2 = (v) => (v == null ? '—' : `${(+v).toFixed(2)}%`);
const day = (iso) => (iso ? new Date(iso + 'T00:00:00Z').toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' }) : '');
const range = (lo, hi) => (lo === hi ? p2(hi) : `${(+lo).toFixed(2)}–${p2(hi)}`);
// FOMC meeting schedule (second day = decision day). Source: Federal Reserve press releases of Sept. 5, 2025 and Nov. 12, 2026.
const MEETINGS = [
  ['2026-12-09', 'December 8–9, 2026', true],
  ['2027-01-27', 'January 26–27, 2027', true], ['2027-03-17', 'March 16–17, 2027', true], ['2027-04-28', 'April 27–28, 2027', true],
  ['2027-06-09', 'June 8–9, 2027', true], ['2027-07-28', 'July 27–28, 2027', true], ['2027-09-15', 'September 14–15, 2027', true],
  ['2027-10-27', 'October 26–27, 2027 (strategy discussion, no policy decision)', false], ['2027-11-17', 'November 16–17, 2027', true],
  ['2028-01-26', 'January 25–26, 2028', true],
];

// GET /fed-rate
export async function onRequestGet({ env, request }) {
  const url = new URL(request.url);
  let d, R = {};
  try { [d, R] = await Promise.all([rpc(env, 'tt_fed_history'), rpc(env, 'tt_rates').catch(() => ({}))]); } catch (err) {
    return html(page({ title: `Fed rate | ${SITE_NAME}`, description: '', path: '/fed-rate', body: '<h1>Federal funds rate</h1><p class="note">This page is temporarily unavailable.</p>' }), { status: 503, maxAge: 0 });
  }
  const [, lo, hi] = d.current || [];
  const changes = d.changes || [];
  const last = changes[0];
  const today = new Date().toISOString().slice(0, 10);
  const upcoming = MEETINGS.filter(([dd]) => dd >= today);
  const next = upcoming.find((m) => m[2]);
  const since2008 = changes.filter((c) => c[0] >= '2008-12-16');
  const cycle = (() => { // consecutive moves in the same direction ending with the latest
    if (!last) return [];
    const dir = Math.sign(last[3]); const out = [];
    for (const c of changes) { if (Math.sign(c[3]) !== dir) break; out.push(c); }
    return out;
  })();
  const lede = `The Federal Reserve’s target range for the federal funds rate is ${range(lo, hi)}. ${last ? `The Fed last changed it on ${day(last[0])}, ${last[3] > 0 ? 'raising' : 'cutting'} it by ${Math.abs(last[3])} basis points${cycle.length > 1 ? `, its ${cycle.length}th ${last[3] > 0 ? 'increase' : 'cut'} in a row (${Math.abs(cycle.reduce((a, c) => a + c[3], 0))} points in total)` : ''}.` : ''} ${next ? `The next scheduled policy decision is on ${day(next[0])}.` : ''} The effective rate banks actually charge each other was ${p2(d.effr && d.effr[1])}.`;
  const rows = since2008.map((c) => `<tr><td>${day(c[0])}</td><td class="num">${c[3] > 0 ? '+' : '−'}${Math.abs(c[3])} bp</td><td class="num"><strong>${range(c[1], c[2])}</strong></td></tr>`).join('');
  const older = changes.filter((c) => c[0] < '2008-12-16').map((c) => `<tr><td>${day(c[0])}</td><td class="num">${c[3] > 0 ? '+' : '−'}${Math.abs(c[3])} bp</td><td class="num">${p2(c[2])}</td></tr>`).join('');
  const sched = upcoming.map(([dd, label, decision]) => `<tr><td>${e(label)}</td><td>${decision ? `Decision ${day(dd)}, 2 p.m. ET` : 'No policy decision'}</td></tr>`).join('');
  const chart = lineChart([{ name: 'Fed funds target (upper limit)', points: d.monthly || [] }], { label: 'Federal funds target rate since 1982' });
  const affected = [['Prime rate', R.DPRIME], ['30-year mortgage', R.MORTGAGE30US], ['Credit card interest (all accounts)', R.TERMCBCCALLNS], ['3-month Treasury bill', R.DGS3MO], ['Savings account, national average', R.SNDR]].filter(([, v]) => v);
  const faq = [
    ['What is the Fed rate right now?', `The target range is ${range(lo, hi)}. Banks’ prime rate, which sets many credit card and home equity line rates, is usually 3 points above the top of the range: ${p2(R.DPRIME && R.DPRIME.value)}.`],
    ['When is the next Fed meeting?', next ? `${next[1]}. The decision is announced at 2 p.m. Eastern on ${day(next[0])}.` : 'The Fed has not yet published the next meeting date.'],
    ['How many Fed meetings are there in 2027?', 'Eight are scheduled, but the October 26–27 meeting is set aside for a review of monetary policy strategy and will not include a rate decision, so there are seven decision dates.'],
    ['How does the Fed rate affect mortgage rates?', 'Indirectly. The fed funds rate is an overnight rate; 30-year mortgage rates track the 10-year Treasury yield, which reflects expectations for the Fed’s path, inflation and growth. Credit cards, home equity lines and adjustable-rate loans tied to the prime rate move almost immediately.'],
  ];
  const ld = { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) };
  const body = `<h1>Fed interest rate today: ${range(lo, hi)}</h1>
<p class="lede">${e(lede)}</p>
<div class="stat-row">
<div class="stat"><div class="stat-label">Target range</div><div class="stat-value">${range(lo, hi)}</div></div>
<div class="stat"><div class="stat-label">Last change</div><div class="stat-value">${last ? `${last[3] > 0 ? '+' : '−'}${Math.abs(last[3])} bp` : '—'}</div><div class="stat-sub">${last ? day(last[0]) : ''}</div></div>
<div class="stat"><div class="stat-label">Next decision</div><div class="stat-value">${next ? new Date(next[0] + 'T00:00:00Z').toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' }) : '—'}</div><div class="stat-sub">${next ? next[0].slice(0, 4) : ''}</div></div>
</div>
<h2 id="schedule">Upcoming FOMC meetings</h2>
<p><a href="/fomc">Every decision and how markets reacted</a></p>
<div class="table-wrap"><table class="narrow-table wide"><thead><tr><th>Meeting</th><th>Announcement</th></tr></thead><tbody>${sched}</tbody></table></div>
${affected.length ? `<h2 id="effects">Rates that move with the Fed</h2><div class="table-wrap"><table class="narrow-table wide"><thead><tr><th>Rate</th><th class="num">Now</th><th class="num">A year ago</th></tr></thead><tbody>${affected.map(([n, v]) => `<tr><td>${n}</td><td class="num">${p2(v.value)}</td><td class="num">${p2(v.year_ago)}</td></tr>`).join('')}</tbody></table></div>` : ''}
<h2 id="history">Fed rate history</h2>
${chart}
<h3>Every change since December 2008</h3>
<div class="table-wrap"><table class="narrow-table wide"><thead><tr><th>Effective date</th><th class="num">Change</th><th class="num">New target range</th></tr></thead><tbody>${rows}</tbody></table></div>
<details><summary>Changes from 1982 to 2008 (single target rate)</summary><div class="table-wrap"><table class="narrow-table wide"><thead><tr><th>Effective date</th><th class="num">Change</th><th class="num">New target</th></tr></thead><tbody>${older}</tbody></table></div></details>
<h2 id="faq">Questions</h2>
<div class="faq">${faq.map(([q, a]) => `<h3>${e(q)}</h3><p>${e(a)}</p>`).join('')}</div>
<p>Related: <a href="/mortgage-rates">mortgage rates</a> · <a href="/treasury-yields">Treasury yields</a> · <a href="/savings-rates">savings rates</a> · <a href="/recession-indicators">recession indicators</a></p>
<p class="note">Sources: Board of Governors of the Federal Reserve System, federal funds target rate and target range [DFEDTAR, DFEDTARL, DFEDTARU] and effective federal funds rate [DFF] via FRED; FOMC meeting schedule from Federal Reserve press releases. Dates are when the new target took effect, usually the day after a meeting ends. Rates shown are not offers.</p>`;
  return html(page({
    title: `Fed Interest Rate Today: ${range(lo, hi)} — Next FOMC Meeting${next ? ` ${new Date(next[0] + 'T00:00:00Z').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' })}` : ''} | ${SITE_NAME}`,
    description: `The federal funds target range is ${range(lo, hi)}. Every Fed rate change since 1982, the 2027 FOMC meeting schedule, and how Fed moves affect mortgages and savings.`,
    canonical: `${url.origin}/fed-rate`, path: '/fed-rate', body, jsonld: ld,
  }), { maxAge: 3600 });
}
