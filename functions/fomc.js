import { rpc, escapeHtml as e } from './_lib.js';
import { page, html, SITE_NAME } from './_layout.js';
import { teaser } from './_forecast.js';
import { SCHEDULE } from './_schedule.js';

// Decision days of scheduled FOMC meetings (second day). Past ones are kept here; new ones come from functions/_schedule.js,
// which leaves out the Oct. 26-27, 2027 strategy meeting because it has no policy decision.
const EARLIER = ['2025-01-29', '2025-03-19', '2025-05-07', '2025-06-18', '2025-07-30', '2025-09-17', '2025-10-29', '2025-12-10',
  '2026-01-28', '2026-03-18', '2026-04-29', '2026-06-17', '2026-07-29', '2026-09-16'];
export const DECISIONS = [...EARLIER, ...SCHEDULE.fomc.map((x) => x[1]).filter((d) => d > EARLIER[EARLIER.length - 1])];
// Meetings with a Summary of Economic Projections (and the "dot plot").
const SEP = new Set(['2025-03-19', '2025-06-18', '2025-09-17', '2025-12-10', '2026-03-18', '2026-06-17', '2026-09-16', ...SCHEDULE.fomc.filter((x) => x[2] === 'SEP').map((x) => x[1])]);
export const FOMC_SLUGS = DECISIONS.map((d) => d.slice(0, 7));
const day = (iso) => new Date(iso + 'T00:00:00Z').toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
const mon = (iso) => new Date(iso + 'T00:00:00Z').toLocaleDateString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' });
const p2 = (v) => (v == null ? '—' : `${(+v).toFixed(2)}%`);
const rng = (lo, hi) => (lo == null || hi == null ? '—' : `${(+lo).toFixed(2)}–${p2(hi)}`);
const bp = (a, b) => (a == null || b == null ? '—' : `${b - a > 0 ? '+' : b - a < 0 ? '−' : ''}${Math.round(Math.abs(b - a) * 100)} bp`);
const mv = (a, b) => (a == null || b == null ? 'was unavailable' : b === a ? 'was unchanged' : `${b > a ? 'rose' : 'fell'} ${Math.round(Math.abs(b - a) * 100)} basis point${Math.round(Math.abs(b - a) * 100) === 1 ? "" : "s"}`);
const statementUrl = (d) => `https://www.federalreserve.gov/newsevents/pressreleases/monetary${d.replace(/-/g, '')}a.htm`;
const today = () => new Date().toISOString().slice(0, 10);
export function outcome(x) {
  if (!x || x.hi_after == null) return null;
  const ch = Math.round((x.hi_after - x.hi_before) * 100);
  return { ch, word: ch > 0 ? `raised rates by ${ch} basis points` : ch < 0 ? `cut rates by ${-ch} basis points` : 'held rates steady', short: ch > 0 ? `Hike +${ch} bp` : ch < 0 ? `Cut −${-ch} bp` : 'Hold' };
}
const MKT = [['DPRIME', 'Prime rate'], ['DGS3MO', '3-month Treasury bill'], ['DGS2', '2-year Treasury yield'], ['DGS10', '10-year Treasury yield'], ['MORTGAGE30US', '30-year mortgage rate (weekly)']];

// GET /fomc
export async function onRequestGet({ env, request }) {
  const url = new URL(request.url);
  let d = {};
  try { d = await rpc(env, 'tt_fomc', { p_dates: DECISIONS }); } catch (err) { /* show schedule without outcomes */ }
  const t = today();
  const next = DECISIONS.find((x) => x >= t);
  const rows = [...DECISIONS].reverse().map((x) => { const o = outcome(d[x]); return `<tr${x === next ? ' class="changed"' : ''}><td><a href="/fomc/${x.slice(0, 7)}">${day(x)}</a></td><td>${o ? o.short : x >= t ? 'Upcoming' : 'Pending data'}</td><td class="num">${o ? rng(d[x].lo_after, d[x].hi_after) : '—'}</td><td>${SEP.has(x) ? 'Yes' : ''}</td></tr>`; }).join('');
  const body = `<h1>FOMC meetings and Fed rate decisions, 2025–2027</h1>
<p class="lede">The Federal Open Market Committee sets the federal funds rate. ${next ? `Its next decision is due on ${day(next)} at 2 p.m. Eastern.` : ''} Each meeting page shows what the Fed decided and how Treasury yields, the prime rate and mortgage rates moved afterward.</p>
${teaser('fed')}
<div class="table-wrap"><table class="narrow-table wide"><thead><tr><th>Decision date</th><th>Decision</th><th class="num">Target range after</th><th>Projections</th></tr></thead><tbody>${rows}</tbody></table></div>
<p>Related: <a href="/fed-rate">Fed rate history since 1982</a> · <a href="/treasury-yields">Treasury yields</a> · <a href="/mortgage-rates">mortgage rates</a></p>
<p class="note">Sources: Federal Reserve meeting calendars and press releases; target range and market rates from the Federal Reserve and Freddie Mac via FRED. The October 26–27, 2027 meeting is devoted to a review of policy strategy and has no rate decision.</p>`;
  return html(page({
    title: `FOMC Meeting Schedule and Fed Rate Decisions 2025–2027 | ${SITE_NAME}`,
    description: 'Every FOMC rate decision since 2025 and the 2027 meeting schedule, with the target range after each meeting and how markets reacted.',
    canonical: `${url.origin}/fomc`, path: '/fed-rate', body,
  }), { maxAge: 3600 });
}

// GET /fomc/:month  (e.g. /fomc/2026-12)
export async function meeting({ env, params, request }) {
  const url = new URL(request.url);
  const date = DECISIONS.find((x) => x.slice(0, 7) === String(params.month || ''));
  if (!date) return html(page({ title: `Not found | ${SITE_NAME}`, description: '', noindex: true, body: '<h1>No FOMC decision that month</h1><p><a href="/fomc">FOMC meetings</a></p>' }), { status: 404, maxAge: 3600 });
  let all = {};
  try { all = await rpc(env, 'tt_fomc', { p_dates: [date] }); } catch (err) { /* render without data */ }
  const x = all[date] || {};
  const o = outcome(x);
  const i = DECISIONS.indexOf(date), prev = DECISIONS[i - 1], next = DECISIONS[i + 1];
  const future = date >= today() && !o;
  const m = x.mkt || {};
  let lede;
  if (o) lede = `At its meeting ending ${day(date)}, the Federal Reserve ${o.word}, ${o.ch ? `moving the federal funds target range to ${rng(x.lo_after, x.hi_after)} from ${rng(x.lo_before, x.hi_before)}` : `keeping the federal funds target range at ${rng(x.lo_after, x.hi_after)}`}. ${m.DGS2 && m.DGS2[1] != null ? `On the day, the 2-year Treasury yield ${mv(m.DGS2[0], m.DGS2[1])} and the 10-year ${mv(m.DGS10[0], m.DGS10[1])}.` : ''}${o.ch && m.DPRIME && m.DPRIME[1] != null ? ` Banks’ prime rate moved to ${p2(m.DPRIME[1])}, which changes credit card and home equity line rates within a billing cycle or two.` : ''}`;
  else if (future) lede = `The Federal Open Market Committee announces its next decision on ${day(date)} at 2 p.m. Eastern. Going in, the federal funds target range is ${rng(x.lo_before, x.hi_before)}${m.DGS2 && m.DGS2[0] != null ? `, the 2-year Treasury yield is ${p2(m.DGS2[0])} and the average 30-year mortgage rate is ${p2(m.MORTGAGE30US && m.MORTGAGE30US[0])}` : ''}. This page updates with the result after the decision.${SEP.has(date) ? ' Officials will also publish new economic projections, including the “dot plot” of rate forecasts.' : ''}`;
  else lede = `The Federal Reserve announced its decision on ${day(date)}. Results will appear here once the new target range is published.`;
  const rows = MKT.map(([id, n]) => { const v = m[id] || []; return `<tr><td>${n}</td><td class="num">${p2(v[0])}</td><td class="num">${p2(v[1])}</td><td class="num">${bp(v[0], v[1])}</td><td class="num">${p2(v[2])}</td></tr>`; }).join('');
  const title = o ? `Fed ${o.ch > 0 ? 'Raises' : o.ch < 0 ? 'Cuts' : 'Holds'} Rates: ${mon(date)} FOMC Decision (${rng(x.lo_after, x.hi_after)})` : `${mon(date)} Fed Meeting: Date, Time and What to Expect`;
  const faq = [[`When is the ${mon(date)} Fed meeting?`, `The decision is announced on ${day(date)} at 2 p.m. Eastern, followed by the Fed chair’s press conference at 2:30 p.m.`]];
  if (o) faq.push([`What did the Fed decide in ${mon(date)}?`, `It ${o.word}; the target range is ${rng(x.lo_after, x.hi_after)}.`]);
  const ld = { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) };
  const body = `<p class="crumbs"><a href="/fomc">FOMC meetings</a></p>
<h1>${e(title)}</h1>
<p class="lede">${e(lede)}</p>
<div class="stat-row">
<div class="stat"><div class="stat-label">Decision</div><div class="stat-value">${o ? o.short : future ? 'Upcoming' : 'Pending'}</div><div class="stat-sub">${day(date)}</div></div>
<div class="stat"><div class="stat-label">Range before</div><div class="stat-value">${rng(x.lo_before, x.hi_before)}</div></div>
<div class="stat"><div class="stat-label">Range after</div><div class="stat-value">${o ? rng(x.lo_after, x.hi_after) : '—'}</div></div>
</div>
${future ? teaser('fed') : ''}
<h2 id="markets">${o ? 'How rates reacted' : 'Rates going into the meeting'}</h2>
<div class="table-wrap"><table><thead><tr><th>Rate</th><th class="num">Before</th><th class="num">After</th><th class="num">Change</th><th class="num">4 weeks later</th></tr></thead><tbody>${rows}</tbody></table></div>
<p class="note">“Before” is the last reading before the decision day; “after” is the decision-day close for Treasury yields and the next published value for the prime rate and the weekly mortgage survey.</p>
<p>${date < today() || o ? `<a href="${statementUrl(date)}" rel="nofollow">Read the FOMC statement on federalreserve.gov</a> · ` : ''}${prev ? `<a href="/fomc/${prev.slice(0, 7)}">Previous meeting (${mon(prev)})</a>` : ''}${next ? ` · <a href="/fomc/${next.slice(0, 7)}">Next meeting (${mon(next)})</a>` : ''}</p>
<h2 id="faq">Questions</h2>
<div class="faq">${faq.map(([q, a]) => `<h3>${e(q)}</h3><p>${e(a)}</p>`).join('')}</div>
<p>Related: <a href="/fed-rate">Fed rate history</a> · <a href="/mortgage-rates">mortgage rates</a> · <a href="/savings-rates">savings rates</a></p>
<p class="note">Sources: Federal Reserve (target range, Treasury yields, prime rate) and Freddie Mac (mortgage rates) via FRED; meeting dates from the Federal Reserve. Updated automatically when new data are published.</p>`;
  return html(page({
    title: `${title} | ${SITE_NAME}`,
    description: o ? `The Fed ${o.word} on ${day(date)}; the target range is ${rng(x.lo_after, x.hi_after)}. How Treasury yields, the prime rate and mortgage rates reacted.` : `The ${mon(date)} FOMC decision is due ${day(date)} at 2 p.m. ET. Current target range ${rng(x.lo_before, x.hi_before)} and rates going into the meeting.`,
    canonical: `${url.origin}/fomc/${date.slice(0, 7)}`, path: '/fed-rate', body, jsonld: ld,
    crumbs: [['Home', '/'], ['FOMC meetings', '/fomc'], [mon(date), `/fomc/${date.slice(0, 7)}`]],
  }), { maxAge: future ? 1800 : 86400 });
}
