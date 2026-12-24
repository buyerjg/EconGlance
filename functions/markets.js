import { rpc, escapeHtml as e } from './_lib.js';
import { page, html, SITE_NAME } from './_layout.js';
import { lineChart } from './_svg.js';

const f2 = (v) => (v == null ? '—' : (+v).toFixed(2).replace(/^-(0\.00)$/, '$1').replace('-', '−'));
const day = (iso) => (iso ? new Date(iso + 'T00:00:00Z').toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' }) : '');
const month = (iso) => (iso ? new Date(iso + 'T00:00:00Z').toLocaleDateString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' }) : '');
const chg = (a, b) => (a == null || b == null ? '—' : `${a - b >= 0 ? '+' : '−'}${Math.abs(a - b).toFixed(2)}`);
const unavailable = (t, path) => html(page({ title: `${t} | ${SITE_NAME}`, description: '', path, body: `<h1>${e(t)}</h1><p class="note">This page is temporarily unavailable.</p>` }), { status: 503, maxAge: 0 });
const vixMood = (v) => (v < 15 ? 'calm' : v < 20 ? 'normal' : v < 30 ? 'elevated' : v < 40 ? 'high fear' : 'extreme fear');

// GET /vix
export async function vix({ env, request }) {
  const url = new URL(request.url);
  let d;
  try { d = await rpc(env, 'tt_market_risk'); } catch (err) { return unavailable('VIX today', '/vix'); }
  const x = (d.latest || {}).VIXCLS;
  if (!x) return unavailable('VIX today', '/vix');
  const mood = vixMood(+x.value);
  const lede = `The Cboe Volatility Index (VIX), Wall Street’s “fear gauge,” closed at ${f2(x.value)} on ${day(x.date)}, a ${mood} reading. It was ${f2(x.week_ago)} a week earlier and ${f2(x.year_ago)} a year ago. Since 1990 the VIX has averaged ${f2(x.avg)} and has been at or below today’s level ${x.pctile}% of the time; its record close was ${f2(x.hi[1])} on ${day(x.hi[0])}.`;
  const recent = lineChart([{ name: 'VIX, daily close', points: d.vix_daily || [] }], { unit: '', decimals: 0, label: 'VIX over the past year' });
  const long = lineChart([{ name: 'VIX, monthly average', points: (d.monthly || {}).VIXCLS || [] }], { unit: '', decimals: 0, label: 'VIX monthly average since 1990' });
  const bands = [['Below 15', 'Calm: investors expect small daily moves in the S&P 500'], ['15 to 20', 'Normal'], ['20 to 30', 'Elevated: markets are nervous'], ['30 to 40', 'High fear, typical of sharp sell-offs'], ['Above 40', 'Extreme fear, seen in crises such as 2008 and March 2020']];
  const faq = [
    ['What is the VIX right now?', `${f2(x.value)} at the close on ${day(x.date)}, which is ${mood}. Over the past year it ranged from ${f2(x.lo1y)} to ${f2(x.hi1y)}.`],
    ['What does the VIX measure?', 'The market’s expectation of S&P 500 volatility over the next 30 days, calculated by Cboe from S&P 500 option prices and expressed as an annualized percentage. A VIX of 20 implies expected moves of roughly 20% a year, or about 1.3% a day.'],
    ['Is a high VIX a good time to buy stocks?', 'Spikes in the VIX have often come near market lows, because they reflect panic selling and expensive portfolio insurance, but high readings can last for weeks and stocks can keep falling. The VIX describes expected volatility, not direction.'],
  ];
  const ld = { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) };
  const body = `<h1>VIX today: ${f2(x.value)} (${e(mood)})</h1>
<p class="lede">${e(lede)}</p>
<div class="stat-row">
<div class="stat"><div class="stat-label">VIX close</div><div class="stat-value">${f2(x.value)}</div><div class="stat-sub">${day(x.date)}</div></div>
<div class="stat"><div class="stat-label">1 week</div><div class="stat-value">${chg(x.value, x.week_ago)}</div></div>
<div class="stat"><div class="stat-label">1 month</div><div class="stat-value">${chg(x.value, x.month_ago)}</div></div>
<div class="stat"><div class="stat-label">52-week range</div><div class="stat-value">${f2(x.lo1y)}–${f2(x.hi1y)}</div></div>
</div>
<h2 id="year">VIX over the past year</h2>
${recent}
<h2 id="levels">What VIX levels mean</h2>
<div class="table-wrap"><table class="narrow-table wide"><thead><tr><th>VIX</th><th>Typical market mood</th></tr></thead><tbody>${bands.map(([a, b]) => `<tr><td>${a}</td><td>${e(b)}</td></tr>`).join('')}</tbody></table></div>
<h2 id="history">VIX since 1990</h2>
${long}
<h2 id="faq">Questions</h2>
<div class="faq">${faq.map(([q, a]) => `<h3>${e(q)}</h3><p>${e(a)}</p>`).join('')}</div>
<p>Related: <a href="/recession-indicators">recession indicators</a> · <a href="/treasury-yields">Treasury yields</a> · <a href="/insider-trading">insider trading</a></p>
<p class="note">Source: Chicago Board Options Exchange, CBOE Volatility Index: VIX [VIXCLS], retrieved from FRED, Federal Reserve Bank of St. Louis. Copyright Chicago Board Options Exchange, Inc.; reprinted with permission. Daily closing values; updated each business day. Not investment advice.</p>`;
  return html(page({
    title: `VIX Today: ${f2(x.value)} (${day(x.date)}) — Stock Market Fear Index | ${SITE_NAME}`,
    description: `The VIX closed at ${f2(x.value)} on ${day(x.date)} (${mood}). What the fear gauge means, past-year chart and history since 1990.`,
    canonical: `${url.origin}/vix`, path: '/vix', body, jsonld: ld,
  }), { maxAge: 3600 });
}


// ---------- track record of the warnings ----------
// Counted from FRED data, January 1967 to November 2026, against NBER recession months (series USREC). Months are to or from the first recession month.
// [signal, test, times it switched on, recession within 24 months or already under way, timing, what it missed]
const RECORD = [
  ['Yield curve', '10-year Treasury yield below the 3-month bill rate, monthly averages', 8, 7, '6 to 17 months before', 'It did not turn negative before the 1990 recession. The false alarm came in November 2022.'],
  ['Home building permits', 'Single-family permits 20% below their high, 3-month average', 7, 5, '3 to 18 months before', 'It gave no new warning before 1970, 2001 and 2020.'],
  ['Jobless claims', '4-week average 20% above its low', 14, 8, '10 months before to 2 months after', 'It never missed a recession, but it gave six false alarms, one of them after Hurricane Katrina in 2005.'],
  ['Sahm rule', '0.50 or more, as first published', 10, 8, '1 to 3 months after the start', 'False alarms in 1976 and in July 2024.'],
  ['Chicago Fed activity index', '3-month average below −0.70', 8, 8, '0 to 10 months after the start', 'No false alarms, using today’s revised data.'],
];
// [series, name, months from its best level to the first recession month for 1970, 1973, 1980, 1981, 1990, 2001, 2008; best level is a high or a low]
const TURNS = [
  ['PERMIT1', 'Single-family building permits', 'high', [75, 14, 20, 10, 42, 26, 26]],
  ['AWHMAN', 'Factory workweek', 'high', [45, 8, 18, 3, 17, 39, 5]],
  ['TEMPHELPS', 'Temporary help jobs', 'high', [null, null, null, null, null, 10, 18]],
  ['IC4WSA', 'New jobless claims', 'low', [8, 10, 22, 5, 19, 12, 23]],
  ['UEMP15OV', 'People out of work 15 weeks or longer', 'low', [12, 4, 6, 12, 12, 10, 13]],
  ['UNRATE', 'Unemployment rate', 'low', [14, 2, 7, 4, 16, 5, 13]],
  ['DDURRA3M086SBEA', 'Spending on cars, appliances and other durable goods, after inflation', 'high', [3, 7, 20, 5, 5, 1, 2]],
  ['PAYEMS', 'Number of jobs', 'high', [1, 0, 0, 1, 2, 2, 1]],
];
const STARTS = [1970, 1973, 1980, 1981, 1990, 2001, 2008];
const RAW = new Set(['IC4WSA', 'PAYEMS']); // already smooth or counted month by month; the rest are 3-month averages
const mid = (a) => { const b = a.filter((x) => x != null).sort((x, y) => x - y), n = b.length; return n % 2 ? b[(n - 1) / 2] : (b[n / 2 - 1] + b[n / 2]) / 2; };
const span = (a) => { const b = a.filter((x) => x != null); return [Math.min(...b), Math.max(...b)]; };

// Best level since the last recession ended, and how far away the latest reading is.
export function sinceBest(points, from, kind, smooth) {
  const p = (points || []).map(([d, v]) => [d, +v]), m = smooth ? p.map(([d], i) => (i < 2 ? null : [d, (p[i][1] + p[i - 1][1] + p[i - 2][1]) / 3])).filter(Boolean) : p, w = m.filter(([d]) => d >= from);
  if (!w.length) return null;
  const best = w.reduce((a, b) => ((kind === 'high' ? b[1] > a[1] : b[1] < a[1]) ? b : a)), last = w[w.length - 1];
  const months = (+last[0].slice(0, 4) - +best[0].slice(0, 4)) * 12 + (+last[0].slice(5, 7) - +best[0].slice(5, 7));
  return { best, last, months, pct: (last[1] / best[1] - 1) * 100 };
}
const now1 = (x, kind, id) => {
  if (!x) return '—';
  if (x.months === 0) return 'At its best level since 2020';
  if (Math.abs(x.pct) < 0.5) return 'Close to its best level since 2020';
  const gap = id === 'AWHMAN' ? `${Math.abs(x.last[1] - x.best[1]).toFixed(1)} hours` : id === 'UNRATE' ? `${Math.abs(x.last[1] - x.best[1]).toFixed(1)} points` : `${Math.abs(x.pct).toFixed(Math.abs(x.pct) < 10 ? 1 : 0)}%`;
  return `${gap} ${kind === 'high' ? 'below' : 'above'} its ${kind} of ${month(x.best[0])}`;
};

function track(T, y3, sahm) {
  const rec = T.USREC || [], ended = rec.filter((p) => +p[1] === 1).slice(-1)[0], inRec = rec.length && +rec[rec.length - 1][1] === 1;
  if (!ended || inRec) return null; // the NBER has dated a new recession: the counts above need a fresh look first
  const t = new Date(`${ended[0]}T00:00:00Z`); t.setUTCMonth(t.getUTCMonth() + 1);
  const from = t.toISOString().slice(0, 10), S = Object.fromEntries(TURNS.map(([id, , kind]) => [id, sinceBest(T[id], from, kind, !RAW.has(id))]));
  const per = S.PERMIT1, cl = S.IC4WSA, cf = (T.CFNAIMA3 || []).slice(-1)[0];
  if (!per || !cl || !cf || y3.value == null || sahm.value == null) return null;
  const on = [+y3.value < 0, per.pct <= -20, cl.pct >= 20, +sahm.value >= 0.5, +cf[1] < -0.7];
  const say = [`${f2(y3.value)} points`, now1(per, 'high', 'PERMIT1'), now1(cl, 'low', 'IC4WSA').replace('its best', 'their lowest'), `${f2(sahm.value)}`, `${f2(cf[1])} in ${month(cf[0])}`];
  return { S, on, say, asOf: rec[rec.length - 1][0], n: on.filter(Boolean).length };
}

const trackHtml = (k) => `<h2 id="record">Which warnings have worked?</h2>
<p>Almost any signal looks good after a recession. The better question is how often it gave a false alarm. We counted each time these five switched on since 1967, a period with eight recessions.</p>
<div class="table-wrap"><table class="playbook tw-4"><thead><tr><th>Signal</th><th>Recession followed*</th><th>Now</th><th>How early or late</th></tr></thead><tbody>${RECORD.map(([n, test, a, b, when, miss], i) => `<tr><th scope="row">${n}<div class="muted small">${test}</div></th><td data-l="Recession followed*"><strong>${b} of ${a} times</strong></td><td data-l="Now"><strong>${k.on[i] ? 'On' : 'Off'}</strong><div class="muted small">${k.say[i]}</div></td><td class="tw-full">${when}<div class="muted small">${miss}</div></td></tr>`).join('')}</tbody></table></div>
<p class="note">*A recession began within 24 months, or had already begun. Our count from FRED data and the recession months of the National Bureau of Economic Research (NBER), through November 2026.</p>
<p>The pattern is a trade-off. The early signals sometimes warn of a recession that never comes. The sure ones arrive when it has already begun. So use them together: treat an early signal as a reason to check your plans, and the late ones as the confirmation.</p>
<h3 id="false-alarm">The false alarm of 2022 to 2024</h3>
<p>By monthly averages, the yield curve was inverted for 25 months in a row, from November 2022 to November 2024, and by as much as 1.6 points. It dipped just below zero again for part of 2025. Building permits fell more than 20%. Temporary help jobs dropped. In July 2024 even the Sahm rule was triggered. As of ${month(k.asOf)} the NBER has not dated a recession since 2020. Until then the curve had been right seven times out of seven since 1967. A perfect record is not a law.</p>
<h2 id="order">What turns first</h2>
<p>Before a downturn, things weaken in a rough order. Rates and housing go first. Then companies cut hours and temporary workers. Regular jobs go last, so a good jobs report says little about next year. The table shows how long before each recession a series was at its best level.</p>
<div class="table-wrap"><table class="playbook tw-4"><thead><tr><th>Series</th><th>Typical head start</th><th>Now</th></tr></thead><tbody>${TURNS.map(([id, n, kind, a]) => { const [lo, hi] = span(a); return `<tr><th scope="row">${n}</th><td data-l="Typical head start"><strong>${mid(a)} month${mid(a) === 1 ? '' : 's'}</strong><div class="muted small">Range: ${lo} to ${hi}</div></td><td data-l="Now">${now1(k.S[id], kind, id)}</td></tr>`; }).join('')}</tbody></table></div>
<details><summary>Months of head start, recession by recession</summary><div class="table-wrap"><table><thead><tr><th>Series</th>${STARTS.map((y) => `<th class="num">${y}</th>`).join('')}</tr></thead><tbody>${TURNS.map(([, n, , a]) => `<tr><th scope="row">${n}</th>${a.map((x) => `<td class="num">${x == null ? '–' : x}</td>`).join('')}</tr>`).join('')}</tbody></table></div></details>
<p class="note">Typical is the middle value of seven recessions, 1970 to 2008. We left out 2020, when a pandemic and not the business cycle ended the expansion. Most series are three-month averages. Temporary help data start in 1990.</p>
<p>Three habits help when you read these numbers. Look at three or four months, not one. Ask why a series moved: a drop from a boom, such as the housing rush of 2021, means less than a drop from a normal level. And ask how many are turning at once.</p>
`;

// GET /recession-indicators
export async function onRequestGet({ env, request }) {
  const url = new URL(request.url);
  let d, T;
  try {
    [d, T] = await Promise.all([rpc(env, 'tt_market_risk'), rpc(env, 'tt_obs', { p_ids: ['USREC', 'CFNAIMA3', ...TURNS.map((t) => t[0])], p_start: '2020-01-01', p_monthly: true }).catch(() => ({}))]);
  } catch (err) { return unavailable('Recession indicators', '/recession-indicators'); }
  const L = d.latest || {}, M = d.monthly || {};
  const yc = L.T10Y2Y || {}, y3 = L.T10Y3M || {}, sahm = L.SAHMREALTIME || {}, st = L.STLFSI4 || {}, nf = L.NFCI || {}, vx = L.VIXCLS || {}, ur = L.UNRATE || {};
  const items = [
    ['Yield curve: 10-year minus 2-year Treasury', `${f2(yc.value)} pts`, day(yc.date), +yc.value < 0 ? 'Warning: inverted' : +yc.value < 0.25 ? 'Watch: nearly flat' : 'Normal', `An inverted curve (below zero) has preceded every US recession since the 1970s, usually by 6 to 24 months.${yc.last_neg ? ` It was last inverted on ${day(yc.last_neg)}.` : ''}`],
    ['Yield curve: 10-year minus 3-month Treasury', `${f2(y3.value)} pts`, day(y3.date), +y3.value < 0 ? 'Warning: inverted' : 'Normal', `The New York Fed’s preferred curve measure for recession forecasting.${y3.last_neg ? ` It was last inverted on ${day(y3.last_neg)}.` : ''}`],
    ['Sahm rule', `${f2(sahm.value)} pts`, month(sahm.date), +sahm.value >= 0.5 ? 'Warning: triggered' : +sahm.value >= 0.3 ? 'Watch: rising' : 'Normal', 'Signals a recession when the three-month average unemployment rate rises 0.5 points above its low of the previous 12 months.'],
    ['Unemployment rate', `${f2(ur.value)}%`, month(ur.date), ur.year_ago != null && ur.value - ur.year_ago >= 0.5 ? 'Warning: rising fast' : 'Normal', `Compared with ${f2(ur.year_ago)}% a year earlier.`],
    ['St. Louis Fed Financial Stress Index', f2(st.value), day(st.date), +st.value > 1 ? 'Warning: high stress' : +st.value > 0 ? 'Watch: above average' : 'Normal', 'Zero is normal stress; positive readings mean more stress than average in interest rates, credit spreads and volatility.'],
    ['Chicago Fed Financial Conditions Index', f2(nf.value), day(nf.date), +nf.value > 0 ? 'Watch: tighter than average' : 'Normal', 'Negative readings mean looser-than-average financial conditions.'],
    ['VIX (stock market volatility)', f2(vx.value), day(vx.date), +vx.value >= 30 ? 'Warning: high fear' : +vx.value >= 20 ? 'Watch: elevated' : 'Normal', 'Expected 30-day volatility of the S&P 500.'],
  ];
  const warn = items.filter((i) => i[3].startsWith('Warning')).length, watch = items.filter((i) => i[3].startsWith('Watch')).length;
  const lede = `${warn ? `${warn} of ${items.length} widely watched recession signals are flashing a warning` : `None of ${items.length} widely watched recession signals is flashing a warning`}${watch ? `, and ${watch} ${watch === 1 ? 'is' : 'are'} worth watching` : ''}. The 10-year/2-year Treasury spread is ${f2(yc.value)} points, the Sahm rule reading is ${f2(sahm.value)} (a recession signal starts at 0.50) and the unemployment rate is ${f2(ur.value)}%. No indicator is perfect, and they can give false alarms.`;
  const k = track(T || {}, y3, sahm);
  const table = items.map(([n, v, dt, s, note]) => `<tr><th scope="row">${e(n)}</th><td data-l="Latest"><strong>${e(v)}</strong><div class="muted small">${e(dt)}</div></td><td data-l="Signal">${e(s)}</td><td class="tw-full">${e(note)}</td></tr>`).join('');
  const chart = lineChart([{ name: '10-year minus 2-year', points: M.T10Y2Y || [] }, { name: '10-year minus 3-month', points: M.T10Y3M || [] }], { label: 'Treasury yield curve spreads since 1990' });
  const sahmChart = lineChart([{ name: 'Sahm rule (real time)', points: (M.SAHMREALTIME || []).filter((p) => p[0] >= '1990-01-01') }], { unit: '', decimals: 1, label: 'Sahm rule recession indicator since 1990' });
  const faq = [
    ['Are we in a recession?', `Recessions are dated after the fact by the National Bureau of Economic Research. Right now ${warn} of the ${items.length} indicators on this page signal one. The Sahm rule reading is ${f2(sahm.value)}, ${+sahm.value >= 0.5 ? 'at or above' : 'below'} the 0.50 trigger.`],
    ['What is an inverted yield curve?', 'When short-term Treasury yields are higher than long-term yields. It suggests investors expect the Fed to cut rates because growth will slow, and it has preceded every recession since the 1970s, though with long and variable lags and at least one false signal.'],
    ...(k ? [['Which recession indicator is the most reliable?', `It depends on whether you want an early warning or a sure one. Since 1967 the yield curve (10-year minus 3-month) has switched on eight times, and a recession followed within two years seven times. It gave 6 to 17 months of notice. The Chicago Fed’s activity index has been right eight times out of eight, but only once the recession had begun. Right now ${k.n ? `${k.n} of the five signals in our track record ${k.n === 1 ? 'is' : 'are'} on` : 'none of the five signals in our track record is on'}.`]] : []),
    ['What is the Sahm rule?', 'A rule devised by economist Claudia Sahm: a recession has likely begun when the three-month average unemployment rate rises at least 0.5 percentage points above its lowest three-month average of the prior year.'],
  ];
  const ld = { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) };
  const body = `<h1>Recession indicators: are the warning signs flashing?</h1>
<p class="lede">${e(lede)}</p>
<div class="table-wrap"><table class="playbook tw-4"><thead><tr><th>Indicator</th><th>Latest</th><th>Signal</th><th>What it means</th></tr></thead><tbody>${table}</tbody></table></div>
${k ? trackHtml(k) : ''}<h2 id="curve">Yield curve since 1990</h2>
<p>Read the size of the gap, not only its sign. A study by the St. Louis Fed, quoted by Bernard Baumohl, put the chance of a recession below 5% when the 10-year yield is more than 1.2 points above the 3-month rate, at about 25% when the two are equal, and near 90% when it is 2.4 points below. The gap is ${f2(y3.value)} points now.</p>
${chart}
<h2 id="sahm">Sahm rule since 1990</h2>
${sahmChart}
<h2 id="faq">Questions</h2>
<div class="faq">${faq.map(([q, a]) => `<h3>${e(q)}</h3><p>${e(a)}</p>`).join('')}</div>
<p>Related: <a href="/vix">VIX today</a> · <a href="/unemployment-rate-by-state">unemployment by state</a> · <a href="/treasury-yields">Treasury yields</a> · <a href="/indicators">all economic indicators</a></p>
<p class="note">Sources: Federal Reserve Board (Treasury yield spreads), Bureau of Labor Statistics (unemployment), FRED real-time Sahm rule indicator, Federal Reserve Bank of St. Louis Financial Stress Index, Federal Reserve Bank of Chicago National Financial Conditions Index, and Cboe (VIX, reprinted with permission), via FRED. Building permits from the Census Bureau, jobless claims from the Department of Labor, hours and jobs from the Bureau of Labor Statistics, spending from the Bureau of Economic Analysis, activity index from the Federal Reserve Bank of Chicago. The choice of early warnings follows Bernard Baumohl, The Secrets of Economic Indicators, third edition (FT Press, 2013); the counts are ours. Signal thresholds are simple rules of thumb, not forecasts. Not investment advice.</p>`;
  return html(page({
    title: `Recession Indicators Today: Yield Curve, Sahm Rule and Financial Stress | ${SITE_NAME}`,
    description: 'Live recession warning signs: the inverted yield curve, Sahm rule, unemployment, financial stress indexes and the VIX, updated daily from official data.',
    canonical: `${url.origin}/recession-indicators`, path: '/recession-indicators', body, jsonld: ld,
  }), { maxAge: 3600 });
}
