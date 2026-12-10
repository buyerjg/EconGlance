import { rpc, escapeHtml as e } from './_lib.js';
import { page, html, SITE_NAME } from './_layout.js';
import { lineChart } from './_svg.js';

const f2 = (v) => (v == null ? '—' : (+v).toFixed(2));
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

// GET /recession-indicators
export async function onRequestGet({ env, request }) {
  const url = new URL(request.url);
  let d;
  try { d = await rpc(env, 'tt_market_risk'); } catch (err) { return unavailable('Recession indicators', '/recession-indicators'); }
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
  const table = items.map(([n, v, dt, s, note]) => `<tr><td>${e(n)}</td><td class="num"><strong>${e(v)}</strong></td><td>${e(dt)}</td><td>${e(s)}</td><td>${e(note)}</td></tr>`).join('');
  const chart = lineChart([{ name: '10-year minus 2-year', points: M.T10Y2Y || [] }, { name: '10-year minus 3-month', points: M.T10Y3M || [] }], { label: 'Treasury yield curve spreads since 1990' });
  const sahmChart = lineChart([{ name: 'Sahm rule (real time)', points: (M.SAHMREALTIME || []).filter((p) => p[0] >= '1990-01-01') }], { unit: '', decimals: 1, label: 'Sahm rule recession indicator since 1990' });
  const faq = [
    ['Are we in a recession?', `Recessions are dated after the fact by the National Bureau of Economic Research. Right now ${warn} of the ${items.length} indicators on this page signal one. The Sahm rule reading is ${f2(sahm.value)}, ${+sahm.value >= 0.5 ? 'at or above' : 'below'} the 0.50 trigger.`],
    ['What is an inverted yield curve?', 'When short-term Treasury yields are higher than long-term yields. It suggests investors expect the Fed to cut rates because growth will slow, and it has preceded every recession since the 1970s, though with long and variable lags and at least one false signal.'],
    ['What is the Sahm rule?', 'A rule devised by economist Claudia Sahm: a recession has likely begun when the three-month average unemployment rate rises at least 0.5 percentage points above its lowest three-month average of the prior year.'],
  ];
  const ld = { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) };
  const body = `<h1>Recession indicators: are the warning signs flashing?</h1>
<p class="lede">${e(lede)}</p>
<div class="table-wrap"><table><thead><tr><th>Indicator</th><th class="num">Latest</th><th>As of</th><th>Signal</th><th>What it means</th></tr></thead><tbody>${table}</tbody></table></div>
<h2 id="curve">Yield curve since 1990</h2>
${chart}
<h2 id="sahm">Sahm rule since 1990</h2>
${sahmChart}
<h2 id="faq">Questions</h2>
<div class="faq">${faq.map(([q, a]) => `<h3>${e(q)}</h3><p>${e(a)}</p>`).join('')}</div>
<p>Related: <a href="/vix">VIX today</a> · <a href="/unemployment-rate-by-state">unemployment by state</a> · <a href="/treasury-yields">Treasury yields</a> · <a href="/indicators">all economic indicators</a></p>
<p class="note">Sources: Federal Reserve Board (Treasury yield spreads), Bureau of Labor Statistics (unemployment), FRED real-time Sahm rule indicator, Federal Reserve Bank of St. Louis Financial Stress Index, Federal Reserve Bank of Chicago National Financial Conditions Index, and Cboe (VIX, reprinted with permission), via FRED. Signal thresholds are simple rules of thumb, not forecasts. Not investment advice.</p>`;
  return html(page({
    title: `Recession Indicators Today: Yield Curve, Sahm Rule and Financial Stress | ${SITE_NAME}`,
    description: 'Live recession warning signs: the inverted yield curve, Sahm rule, unemployment, financial stress indexes and the VIX, updated daily from official data.',
    canonical: `${url.origin}/recession-indicators`, path: '/recession-indicators', body, jsonld: ld,
  }), { maxAge: 3600 });
}
