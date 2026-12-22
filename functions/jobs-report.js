import { rpc, escapeHtml as e } from './_lib.js';
import { page, html, SITE_NAME } from './_layout.js';
import { lineChart } from './_svg.js';
import { JOBS_RELEASES } from './econ-calendar.js';
import { teaser } from './_forecast.js';

const FIRST = '2022-01';
const SECTORS = [['USMINE', 'Mining and logging'], ['USCONS', 'Construction'], ['MANEMP', 'Manufacturing'], ['USTPU', 'Trade, transportation and utilities'], ['USINFO', 'Information'], ['USFIRE', 'Financial activities'], ['USPBS', 'Professional and business services'], ['USEHS', 'Education and health services'], ['USLAH', 'Leisure and hospitality'], ['USSERV', 'Other services'], ['USGOVT', 'Government']];
const IDS = ['PAYEMS', 'UNRATE', 'U6RATE', 'CIVPART', 'EMRATIO', 'CES0500000003', ...SECTORS.map((s) => s[0])];
const mon = (ym) => new Date(ym + '-01T00:00:00Z').toLocaleDateString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' });
const day = (iso) => new Date(iso + 'T00:00:00Z').toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
const shift = (d, n) => { const t = new Date(d + 'T00:00:00Z'); t.setUTCMonth(t.getUTCMonth() + n); return t.toISOString().slice(0, 10); };
const k = (v) => (v == null ? '—' : `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(Math.round(v)).toLocaleString('en-US')}K`);
const p1 = (v) => (v == null ? '—' : `${(+v).toFixed(1)}%`);
const releaseFor = (ym) => (JOBS_RELEASES.find((r) => r[0] === ym) || [])[1];
export function jobsMonths() { const out = []; const last = JOBS_RELEASES.filter((r) => r[1] <= new Date().toISOString().slice(0, 10)).map((r) => r[0]).pop() || '2026-10'; for (let d = `${FIRST}-01`; d.slice(0, 7) <= last; d = shift(d, 1)) out.push(d.slice(0, 7)); return out; }

export async function onRequestGet(ctx) { return report(ctx, null); }
export async function month(ctx) { return report(ctx, String(ctx.params.month || '')); }

async function report({ env, request }, ym) {
  const url = new URL(request.url);
  const notFound = () => html(page({ title: `Not found | ${SITE_NAME}`, description: '', noindex: true, body: '<h1>No jobs report for that month</h1><p><a href="/jobs-report">Latest jobs report</a></p>' }), { status: 404, maxAge: 600 });
  let d, latest;
  try {
    if (!ym) { const probe = await rpc(env, 'tt_series_at', { p_ids: ['PAYEMS'], p_dates: [] }); latest = (probe.dates || []).slice(-1)[0]; ym = latest.slice(0, 7); }
    if (!/^\d{4}-\d{2}$/.test(ym) || ym < FIRST) return notFound();
    const base = `${ym}-01`;
    const dates = [...Array.from({ length: 26 }, (_, i) => shift(base, -i)), shift(base, -12), shift(base, -13)];
    d = await rpc(env, 'tt_series_at', { p_ids: IDS, p_dates: dates });
  } catch (err) { return notFound(); }
  const V = d.v || {}, base = `${ym}-01`, m1 = shift(base, -1), y1 = shift(base, -12);
  const g = (id, dt) => (V[id] && V[id][dt] != null ? +V[id][dt] : null);
  const ch = (id, a, b) => (g(id, a) == null || g(id, b) == null ? null : g(id, a) - g(id, b));
  if (g('PAYEMS', base) == null) {
    const rel = releaseFor(ym);
    if (!rel) return notFound();
    const body = `<p class="crumbs"><a href="/jobs-report">Jobs reports</a></p><h1>Jobs report for ${mon(ym)}: due ${day(rel)}</h1><p class="lede">The Bureau of Labor Statistics releases the Employment Situation report for ${mon(ym)} on ${day(rel)} at 8:30 a.m. Eastern. This page fills in automatically with job gains, the unemployment rate, wages and a breakdown by industry once the data are published.</p><p><a href="/economic-calendar">Economic calendar</a> · <a href="/jobs-report">Latest jobs report</a></p>${teaser('jobs')}`;
    return html(page({ title: `Jobs Report ${mon(ym)}: Release Date ${day(rel)} | ${SITE_NAME}`, description: `The ${mon(ym)} jobs report is released ${day(rel)} at 8:30 a.m. ET.`, canonical: `${url.origin}/jobs-report/${ym}`, path: '/unemployment-rate-by-state', body }), { maxAge: 1800 });
  }
  const jobs = ch('PAYEMS', base, m1), prevJobs = ch('PAYEMS', m1, shift(base, -2));
  const avg3 = [0, 1, 2].map((i) => ch('PAYEMS', shift(base, -i), shift(base, -i - 1))).reduce((a, b) => (a == null || b == null ? null : a + b), 0);
  const ur = g('UNRATE', base), ur1 = g('UNRATE', m1), wage = g('CES0500000003', base);
  const wy = wage && g('CES0500000003', y1) ? (wage / g('CES0500000003', y1) - 1) * 100 : null;
  const wm = wage && g('CES0500000003', m1) ? (wage / g('CES0500000003', m1) - 1) * 100 : null;
  const sec = SECTORS.map(([id, n]) => ({ n, c: ch(id, base, m1), y: ch(id, base, y1) })).filter((x) => x.c != null).sort((a, b) => b.c - a.c);
  const verb = jobs > 0 ? `added ${k(jobs).slice(1)}` : jobs < 0 ? `lost ${k(jobs).slice(1)}` : 'added no';
  const lede = `US employers ${verb} jobs in ${mon(ym)}, ${prevJobs != null ? `after ${k(prevJobs)} the month before` : ''}, and the unemployment rate ${ur1 == null ? 'was' : ur > ur1 ? `rose to` : ur < ur1 ? `fell to` : 'held at'} ${p1(ur)}, according to the Bureau of Labor Statistics.${wy != null ? ` Average hourly pay rose ${p1(wy)} from a year earlier to $${wage.toFixed(2)}.` : ''}${sec.length ? ` ${sec[0].n} gained the most jobs (${k(sec[0].c)})${sec[sec.length - 1].c < 0 ? `; ${sec[sec.length - 1].n.toLowerCase()} lost the most (${k(sec[sec.length - 1].c)})` : ''}.` : ''}`;
  const trend = Array.from({ length: 24 }, (_, i) => shift(base, -23 + i)).map((dt) => [dt, ch('PAYEMS', dt, shift(dt, -1))]).filter((p) => p[1] != null);
  const urTrend = Array.from({ length: 25 }, (_, i) => shift(base, -24 + i)).map((dt) => [dt, g('UNRATE', dt)]).filter((p) => p[1] != null);
  const months = jobsMonths(), i = months.indexOf(ym), prev = months[i - 1], next = months[i + 1];
  const nextRel = JOBS_RELEASES.find((r) => r[0] > ym);
  const title = `Jobs Report ${mon(ym)}: ${k(jobs)} Jobs, Unemployment ${p1(ur)}`;
  const faq = [[`How many jobs were added in ${mon(ym)}?`, `${k(jobs)} nonfarm payroll jobs (seasonally adjusted, as currently revised), with unemployment at ${p1(ur)}. Over the last three months job growth averaged ${k(avg3 == null ? null : avg3 / 3)} a month.`]];
  if (nextRel) faq.push(['When is the next jobs report?', `The ${mon(nextRel[0])} report comes out ${day(nextRel[1])} at 8:30 a.m. Eastern.`]);
  const ld = { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) };
  const body = `<p class="crumbs"><a href="/jobs-report">Jobs reports</a></p>
<h1>${e(title)}</h1>
<p class="lede">${e(lede)}</p>
<div class="stat-row">
<div class="stat"><div class="stat-label">Payroll jobs</div><div class="stat-value">${k(jobs)}</div><div class="stat-sub">3-month avg ${k(avg3 == null ? null : avg3 / 3)}</div></div>
<div class="stat"><div class="stat-label">Unemployment rate</div><div class="stat-value">${p1(ur)}</div><div class="stat-sub">prior ${p1(ur1)}</div></div>
<div class="stat"><div class="stat-label">Wage growth, 12 months</div><div class="stat-value">${p1(wy)}</div><div class="stat-sub">${wm != null ? `${p1(wm)} for the month` : ''}</div></div>
</div>
${next ? '' : teaser('jobs')}
<h2 id="details">Key numbers</h2>
<div class="table-wrap"><table class="narrow-table wide"><thead><tr><th></th><th class="num">${e(mon(ym).split(' ')[0])}</th><th class="num">Prior month</th><th class="num">A year earlier</th></tr></thead><tbody>
<tr><td>Unemployment rate</td><td class="num">${p1(ur)}</td><td class="num">${p1(ur1)}</td><td class="num">${p1(g('UNRATE', y1))}</td></tr>
<tr><td>U-6 (includes part-time for economic reasons)</td><td class="num">${p1(g('U6RATE', base))}</td><td class="num">${p1(g('U6RATE', m1))}</td><td class="num">${p1(g('U6RATE', y1))}</td></tr>
<tr><td>Labor force participation</td><td class="num">${p1(g('CIVPART', base))}</td><td class="num">${p1(g('CIVPART', m1))}</td><td class="num">${p1(g('CIVPART', y1))}</td></tr>
<tr><td>Employment-population ratio</td><td class="num">${p1(g('EMRATIO', base))}</td><td class="num">${p1(g('EMRATIO', m1))}</td><td class="num">${p1(g('EMRATIO', y1))}</td></tr>
<tr><td>Average hourly earnings</td><td class="num">${wage ? '$' + wage.toFixed(2) : '—'}</td><td class="num">${g('CES0500000003', m1) ? '$' + g('CES0500000003', m1).toFixed(2) : '—'}</td><td class="num">${g('CES0500000003', y1) ? '$' + g('CES0500000003', y1).toFixed(2) : '—'}</td></tr>
</tbody></table></div>
<h2 id="industries">Jobs by industry</h2>
<div class="table-wrap"><table class="narrow-table wide"><thead><tr><th>Industry</th><th class="num">Change in ${e(mon(ym).split(' ')[0])}</th><th class="num">Change over 12 months</th></tr></thead><tbody>${sec.map((x) => `<tr><td>${e(x.n)}</td><td class="num"><strong>${k(x.c)}</strong></td><td class="num">${k(x.y)}</td></tr>`).join('')}</tbody></table></div>
<h2 id="trend">Monthly job gains, last two years (thousands)</h2>
${lineChart([{ name: 'Monthly change in payrolls (thousands)', points: trend }], { unit: '', decimals: 0, label: 'Monthly change in nonfarm payrolls, thousands' })}
${lineChart([{ name: 'Unemployment rate', points: urTrend }], { label: 'Unemployment rate, last two years' })}
<p>${prev ? `<a href="/jobs-report/${prev}">← ${mon(prev)}</a>` : ''}${next ? ` · <a href="/jobs-report/${next}">${mon(next)} →</a>` : ''} · <a href="/economic-calendar">Economic calendar</a> · <a href="/unemployment-rate-by-state">Unemployment by state</a> · <a href="/salary-by-occupation">Salary by occupation</a></p>
<h2 id="faq">Questions</h2>
<div class="faq">${faq.map(([q, a]) => `<h3>${e(q)}</h3><p>${e(a)}</p>`).join('')}</div>
<p class="note">Source: US Bureau of Labor Statistics, Employment Situation (Current Employment Statistics and Current Population Survey), seasonally adjusted, via FRED${releaseFor(ym) ? `; first released ${day(releaseFor(ym))}` : ''}. Figures shown are the latest revised values, which can differ from those first reported.</p>`;
  return html(page({
    title: `${title} | ${SITE_NAME}`,
    description: `${mon(ym)} jobs report: ${k(jobs)} payroll jobs, unemployment ${p1(ur)}, wages ${p1(wy)} over 12 months. Breakdown by industry and two-year trend.`,
    canonical: `${url.origin}/jobs-report/${ym}`, path: '/unemployment-rate-by-state', body, jsonld: ld,
    crumbs: [['Home', '/'], ['Jobs reports', '/jobs-report'], [mon(ym), `/jobs-report/${ym}`]],
  }), { maxAge: 3600 });
}
