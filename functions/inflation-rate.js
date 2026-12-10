import { rpc, escapeHtml as e } from './_lib.js';
import { page, html, SITE_NAME } from './_layout.js';
import { lineChart } from './_svg.js';

const MON = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const monthName = (iso) => `${MON[+iso.slice(5, 7) - 1]} ${iso.slice(0, 4)}`;
const f1 = (v) => (v == null || !isFinite(v) ? '—' : `${v.toFixed(1)}%`);

// Year-over-year % change of a monthly level series: [[date, pct], ...]
function yoy(pts) {
  const byDate = new Map(pts.map(([d, v]) => [d, +v]));
  const out = [];
  for (const [d, v] of pts) {
    const prev = byDate.get(`${+d.slice(0, 4) - 1}${d.slice(4)}`);
    if (prev) out.push([d, (v / prev - 1) * 100]);
  }
  return out;
}

// GET /inflation-rate — current US inflation (CPI) with history by year.
export async function onRequestGet({ env, request }) {
  const origin = new URL(request.url).origin;
  let obs;
  try {
    obs = await rpc(env, 'tt_obs', { p_ids: ['CPIAUCSL', 'CPILFESL'], p_start: '1947-01-01', p_monthly: true });
  } catch (err) {
    return html(page({ title: `Inflation rate | ${SITE_NAME}`, description: '', path: '/inflation-rate', body: '<h1>US inflation rate</h1><p class="note">This page is temporarily unavailable.</p>' }), { status: 503, maxAge: 0 });
  }
  const cpi = (obs.CPIAUCSL || []).map(([d, v]) => [d, +v]);
  const head = yoy(cpi), core = yoy((obs.CPILFESL || []).map(([d, v]) => [d, +v]));
  if (!head.length) return html(page({ title: `Inflation rate | ${SITE_NAME}`, description: '', path: '/inflation-rate', body: '<h1>US inflation rate</h1><p class="note">No data yet.</p>' }), { status: 503, maxAge: 0 });
  const [lastD, lastV] = head[head.length - 1];
  const prevV = head[head.length - 2][1];
  const coreLast = core[core.length - 1] || [lastD, null];
  const mom = cpi.length > 1 ? (cpi[cpi.length - 1][1] / cpi[cpi.length - 2][1] - 1) * 100 : null;
  const yrAgo = head.find(([d]) => d === `${+lastD.slice(0, 4) - 1}${lastD.slice(4)}`);
  const peak = head.filter(([d]) => d >= '2020-01-01').reduce((a, p) => (p[1] > a[1] ? p : a), ['', -99]);

  // Calendar-year inflation: December to December (current year: latest month vs prior December).
  const dec = new Map(cpi.filter(([d]) => d.slice(5, 7) === '12').map(([d, v]) => [+d.slice(0, 4), v]));
  const avg = new Map();
  for (const [d, v] of cpi) { const y = +d.slice(0, 4); const a = avg.get(y) || [0, 0]; avg.set(y, [a[0] + v, a[1] + 1]); }
  const years = [];
  for (let y = +lastD.slice(0, 4); y >= 1948; y--) {
    const endV = dec.get(y), startV = dec.get(y - 1);
    const a = avg.get(y), b = avg.get(y - 1);
    const full = a && a[1] === 12 && b && b[1] === 12;
    years.push([y, endV && startV ? (endV / startV - 1) * 100 : null, full ? (a[0] / a[1] / (b[0] / b[1]) - 1) * 100 : null]);
  }
  const ytd = dec.get(+lastD.slice(0, 4) - 1) ? (cpi[cpi.length - 1][1] / dec.get(+lastD.slice(0, 4) - 1) - 1) * 100 : null;
  const rows = years.map(([y, dd, av], i) => `<tr><td>${y}</td><td class="num">${i === 0 && dd == null && ytd != null ? `${f1(ytd)} <span class="muted">so far</span>` : f1(dd)}</td><td class="num">${f1(av)}</td></tr>`).join('');

  const since = (pts, y) => pts.filter(([d]) => d >= `${y}-01-01`);
  const lede = `Consumer prices rose ${f1(lastV)} in the 12 months to ${e(monthName(lastD))}, ${lastV > prevV + 0.05 ? 'up' : lastV < prevV - 0.05 ? 'down' : 'about the same'} from ${f1(prevV)} the month before. Core inflation, which leaves out food and energy, was ${f1(coreLast[1])}. Prices rose ${mom == null ? '—' : `${mom.toFixed(1)}%`} from the previous month.`;
  const faq = [
    ['What is the current inflation rate?', `The US inflation rate was ${f1(lastV)} for the 12 months ending ${monthName(lastD)}, measured by the Consumer Price Index for All Urban Consumers (CPI-U), seasonally adjusted. A year earlier it was ${f1(yrAgo && yrAgo[1])}.`],
    ['What is core inflation?', `Core CPI excludes food and energy, whose prices swing with weather and oil markets. It was ${f1(coreLast[1])} over the same 12 months. The Fed watches core measures to judge the underlying trend.`],
    ['What is the Fed’s inflation target?', 'The Federal Reserve targets 2% inflation over time, measured by the PCE price index rather than CPI. CPI usually runs a few tenths of a point above PCE.'],
    ['When is the next CPI report?', 'The Bureau of Labor Statistics releases CPI around the middle of each month for the previous month, at 8:30 a.m. Eastern. This page updates the same day.'],
    ['What was the peak of the recent inflation surge?', `Since 2020, the 12-month rate peaked at ${f1(peak[1])} in ${peak[0] ? monthName(peak[0]) : '—'}.`],
  ];
  const ld = { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) };
  const body = `<h1>US inflation rate: ${e(f1(lastV))} in ${e(monthName(lastD))}</h1>
<p class="lede">${lede}</p>
<div class="stat-row">
<div class="stat"><div class="stat-label">CPI, 12 months</div><div class="stat-value">${f1(lastV)}</div><div class="stat-sub">${f1(prevV)} the month before</div></div>
<div class="stat"><div class="stat-label">Core CPI, 12 months</div><div class="stat-value">${f1(coreLast[1])}</div><div class="stat-sub">excl. food and energy</div></div>
<div class="stat"><div class="stat-label">Month over month</div><div class="stat-value">${mom == null ? '—' : `${mom.toFixed(1)}%`}</div><div class="stat-sub">seasonally adjusted</div></div>
<div class="stat"><div class="stat-label">A year earlier</div><div class="stat-value">${f1(yrAgo && yrAgo[1])}</div><div class="stat-sub">12-month rate</div></div>
</div>
<p><a class="btn" href="/calculators/inflation">What is a dollar from any year worth today?</a></p>
<h2 id="recent">Inflation over the last 10 years</h2>
${lineChart([{ name: 'CPI', points: since(head, +lastD.slice(0, 4) - 10) }, { name: 'Core CPI', points: since(core, +lastD.slice(0, 4) - 10) }], { label: 'US inflation, last 10 years' })}
<h2 id="history">Inflation since 1948</h2>
${lineChart([{ name: 'CPI', points: head }], { label: 'US inflation since 1948' })}
<h2 id="by-year">Inflation rate by year</h2>
<p class="note">December-to-December change, and the change in the year’s average price level. Both are common ways to state a year’s inflation.</p>
<div class="table-wrap"><table class="narrow-table"><thead><tr><th>Year</th><th class="num">Dec to Dec</th><th class="num">Annual average</th></tr></thead><tbody>${rows}</tbody></table></div>
<h2 id="faq">Questions</h2>
<div class="faq">${faq.map(([q, a]) => `<h3>${e(q)}</h3><p>${e(a)}</p>`).join('')}</div>
<p class="note">Source: U.S. Bureau of Labor Statistics, CPI-U and core CPI, seasonally adjusted, via FRED. Annual figures computed from the seasonally adjusted index, so they can differ from BLS’s unadjusted figures by a tenth of a point. See also <a href="/indicator/CPIAUCSL">the CPI series</a> and <a href="/treasury-yields">Treasury yields</a>.</p>`;
  return html(page({
    title: `US Inflation Rate: ${f1(lastV)} (${monthName(lastD)}) — Current CPI and History by Year | ${SITE_NAME}`,
    description: `The US inflation rate was ${f1(lastV)} in the 12 months to ${monthName(lastD)}; core inflation ${f1(coreLast[1])}. Monthly CPI history since 1948 and inflation by year.`,
    canonical: `${origin}/inflation-rate`, path: '/inflation-rate', body, jsonld: ld,
  }), { maxAge: 3600 });
}
