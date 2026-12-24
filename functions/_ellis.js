// /playbooks/ellis-spending-cycle — Joseph Ellis: follow real consumer spending, because factories, investment and jobs come after it.
// All changes compare three months with the same three months a year earlier. The correlations in TEST were worked out once, in December 2026.
import { rpc, escapeHtml as e } from './_lib.js';
import { lineChart } from './_svg.js';
import { has, p1, num, pill, bookPage, faqHtml, unavailable } from './_books.js';

const IDS = ['PCE', 'PCEPI', 'AHETPI', 'INDPRO', 'PAYEMS', 'A008RL1Q225SBEA', 'UNRATE', 'FEDFUNDS', 'TOTALSL'];
const add = (m, k) => { const t = +m.slice(0, 4) * 12 + +m.slice(5, 7) - 1 + k; return `${Math.floor(t / 12)}-${String((t % 12) + 1).padStart(2, '0')}`; };
const name = (m) => new Date(`${m}-15T12:00:00Z`).toLocaleDateString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' });
const short = (m) => new Date(`${m}-15T12:00:00Z`).toLocaleDateString('en-US', { month: 'short', year: 'numeric', timeZone: 'UTC' });
const sg = (v) => (has(v) ? `${v > 0.049 ? '+' : v < -0.049 ? '−' : ''}${Math.abs(v).toFixed(1)}%` : '—');
// Falls of the S&P 500 of about 19% or more, by the month of the high and of the low (closing prices).
const BEARS = [['1968-11', '1970-05', 36], ['1973-01', '1974-10', 48], ['1976-09', '1978-03', 19], ['1980-11', '1982-08', 27], ['1987-08', '1987-12', 34], ['1990-07', '1990-10', 20], ['1998-07', '1998-08', 19], ['2000-03', '2002-10', 49], ['2007-10', '2009-03', 57], ['2011-04', '2011-10', 19], ['2018-09', '2018-12', 20], ['2020-02', '2020-03', 34], ['2022-01', '2022-10', 25], ['2025-02', '2025-04', 19]];
const TEST = [
  ['Real pay, then spending', '0.60, up to 3 months later', '−0.34, same month', 'Stopped working'],
  ['Lower interest rates, then spending', '0.52, 12 months later', '−0.41, 12 months later', 'Stopped working'],
  ['Pay plus jobs, with spending', '0.73, same month', '0.66, same month', 'Still works'],
  ['Spending, then factories', '0.76, 3 months later', '0.70, same month', 'Still works'],
  ['Spending, then jobs', '0.76, 6 months later', '0.86, 3 months later', 'Still works'],
];

const yoy3 = (s) => { const r = {}; for (const m of Object.keys(s)) { let a = 0, b = 0, ok = true; for (let k = 0; k < 3; k++) { const x = s[add(m, -k)], y = s[add(m, -12 - k)]; if (x === undefined || y === undefined) { ok = false; break; } a += x; b += y; } if (ok) r[m] = 100 * (a / b - 1); } return r; };
export function chain(obs) {
  const S = Object.fromEntries(IDS.map((k) => [k, Object.fromEntries((obs[k] || []).map(([d, v]) => [d.slice(0, 7), +v]))]));
  const over = (a) => { const r = {}; for (const m of Object.keys(S[a])) if (S.PCEPI[m]) r[m] = S[a][m] / S.PCEPI[m]; return r; };
  const q = S.A008RL1Q225SBEA, inv = {};
  for (const m of Object.keys(q)) { const v = [0, -3, -6, -9].map((k) => q[add(m, k)]); if (v.every((x) => x !== undefined)) inv[add(m, 2)] = 100 * (v.reduce((a, x) => a * (1 + x / 100) ** 0.25, 1) - 1); }
  const pay = yoy3(over('AHETPI')), jobs = yoy3(S.PAYEMS), work = {}, fed = {}, credit = {}, F = S.FEDFUNDS, T = S.TOTALSL;
  for (const m of Object.keys(pay)) if (jobs[m] !== undefined) work[m] = pay[m] + jobs[m];
  for (const m of Object.keys(F)) if (F[add(m, -12)] !== undefined) fed[m] = F[m] - F[add(m, -12)];
  // New consumer debt of the last 12 months minus that of the 12 months before, as a share of spending a year ago (appendix A of the book).
  for (const m of Object.keys(T)) { const a = T[add(m, -12)], b = T[add(m, -24)]; let y = 0; for (let k = 12; k < 24; k++) y += S.PCE[add(m, -k)] / 12; if (b !== undefined && y > 0) credit[m] = (T[m] - 2 * a + b) / 10 / y; }
  return { pay, spend: yoy3(over('PCE')), ind: yoy3(S.INDPRO), jobs, inv, u: S.UNRATE, work, fed, credit, rate: F };
}
const end = (s) => Object.keys(s).sort().pop();
const top = (s, m, n = 24) => { let b = null; for (let k = 0; k <= n; k++) { const v = s[add(m, -k)]; if (v !== undefined && (b === null || v > b[1])) b = [add(m, -k), v]; } return b; };

export async function spendingCycle(env, url) {
  let C = null;
  try { C = chain(await rpc(env, 'tt_obs', { p_ids: IDS, p_start: '1964-01-01', p_monthly: true })); } catch (err) { C = null; }
  if (!C || Object.keys(C.spend).length < 300) return unavailable('The spending cycle');
  const now = end(C.spend), c = C.spend[now], hi = top(C.spend, now), low = hi[1] - c;
  const LINKS = [
    ['pay', 'Pay after inflation', 'Hourly pay of workers who are not managers. He used it as an early sign for spending', 6],
    ['spend', 'Consumer spending after inflation', 'Two thirds of the economy, and the one to watch', 6],
    ['ind', 'Industrial production', 'Turns with spending or a few months later, with bigger swings', 6],
    ['inv', 'Business investment', 'Turns two to four quarters after spending', 6],
    ['jobs', 'Jobs', 'Turn last, six to twelve months after spending has peaked', 6],
  ];
  const rows = LINKS.map(([k, n, how, back]) => {
    const s = C[k], m = end(s); if (!m) return ''; const v = s[m], w = s[add(m, -back)], t = top(s, m), d = has(v) && has(w) ? v - w : null;
    return `<tr><th scope="row">${n}<div class="muted small">${how}</div></th>${num(`<strong>${sg(v)}</strong><div class="muted small">${short(m)}</div>${d === null ? '' : pill(d >= 0.5 ? true : d <= -0.5 ? false : null, 'Faster', 'Slower', 'Steady')}`)}${num(sg(w))}${num(`${sg(t[1])}<div class="muted small">${short(t[0])}</div>`)}</tr>`;
  }).join('');
  const ago = C.spend[add(now, -6)], state = low >= 2 ? ['It has slowed clearly.', `Growth is ${low.toFixed(1)} points below its high of ${p1(hi[1])} in ${name(hi[0])}. In his history a slowdown of two to three points was enough to hurt profits and stocks, and most of the damage came before anyone called it a recession.`]
    : low >= 0.5 ? ['It is below its best, but not by much.', `The high of the past two years was ${p1(hi[1])} in ${name(hi[0])}. In his history a slowdown of two to three points was enough to hurt profits and stocks.`]
      : ['It is at or near its high of the past two years.', 'That feels good, and it is the moment he warns about. Most bear markets since 1968 began while spending growth was close to its best.'];
  const B = BEARS.map(([a, b, f]) => { const v = C.spend[a], h = top(C.spend, a), y = C.spend[add(a, 12)]; return { a, b, f, v, h, y }; }), near = B.filter((x) => x.h[1] - x.v <= 1).length, slower = B.filter((x) => has(x.y) && x.y < x.v).length;
  const from = '1995-01', clip = (v) => Math.max(-6, Math.min(10, v)), line = (k, n) => ({ name: n, points: Object.keys(C[k]).filter((m) => m >= from).sort().map((m) => [`${m}-01`, clip(C[k][m])]) });
  const chart = (a, b, l) => lineChart([a, b], { height: 240, label: l });
  const spend = line('spend', 'Consumer spending');
  const pay = C.pay[end(C.pay)];
  // Spending against pay plus jobs, in the last month that has both.
  const wm = Object.keys(C.work).filter((m) => has(C.spend[m])).sort().pop(), W = C.work[wm], gap = C.spend[wm] - W;
  const gaps = Object.keys(C.work).filter((m) => m >= '1965-01' && has(C.spend[m])).map((m) => C.spend[m] - C.work[m]), rank = Math.round((100 * gaps.filter((v) => v < gap).length) / gaps.length);
  const cm = end(C.credit), cr = C.credit[cm], fm = end(C.fed), fd = C.fed[fm];
  const pts = (v) => `${Math.abs(v).toFixed(1)} point${Math.abs(v).toFixed(1) === '1.0' ? '' : 's'}`;
  const faq = [
    ['Why consumer spending and not GDP?', 'Because it comes first and it is the biggest part. Households buy, factories fill the shelves, companies build new plants when the old ones are full, and only then do they hire. GDP mixes all of these together, so it turns later and less clearly.'],
    ['Why compare with a year ago?', 'One month or one quarter jumps around too much. Three months against the same three months a year earlier shows the direction. Ellis draws nearly every chart this way.'],
    ['Why not wait for a recession to be called?', 'Because it is too late by then. He found that the economy was in recession about 14% of the time from 1950 to 2004 but was slowing about half the time. Profits and stocks suffer in the slowing part. Unemployment is lowest two to four quarters after spending has peaked, which is why everything looks best just before it gets worse.'],
    ['Is this a signal to sell?', 'No. The table lists the bear markets, not the many times spending slowed and stocks went on rising. It helps you ask the right question when everyone is cheerful, and when everyone is gloomy: bear markets usually ended before spending growth reached its low.'],
    ['Who is Joseph Ellis?', 'He analyzed retail companies at Goldman Sachs for many years and needed to know early when shoppers would slow down. Ahead of the Curve came out in 2005.'],
  ];
  const body = `<h1>The spending cycle: what comes first and what comes last</h1>
<p class="lede">Most economic news arrives in the wrong order. Jobs look best just before trouble and worst just before things improve. Joseph Ellis put the numbers in a line: households spend first, factories follow, then investment, then jobs. This is where each of them stands today.</p>
<div class="panel"><p>Consumer spending after inflation ${c < 0 ? 'fell' : 'grew'} <strong>${p1(Math.abs(c))}</strong> in the three months to ${name(now)}, against the same months a year earlier. Six months before, growth was ${p1(ago)}. <strong>${state[0]}</strong> ${state[1]}</p>
${pay < 0 ? `<p>Pay after inflation is shrinking (${sg(pay)}). By his rule that is an early warning for spending. The rule worked until about 2005 and has not worked since, as the <a href="#test">test below</a> shows. So take it as a question: where is the money for the spending coming from?</p>` : ''}</div>
<div class="table-wrap"><table class="playbook"><thead><tr><th>In the order they turn</th><th class="num">Now</th><th class="num">6 months before</th><th class="num">2-year high</th></tr></thead><tbody>${rows}</tbody></table></div>
<p class="muted small">Growth over a year earlier, three-month average. Business investment is the last four quarters. Half a point either way in six months counts as faster or slower.</p>
<h2 id="money">Where is the money coming from?</h2>
<p>He had a simple check. Take the growth of hourly pay after inflation, add the growth in the number of jobs, and you are close to the growth in spending that work can pay for. Whatever is left comes from somewhere else: new debt, savings, rising house and stock prices, or lower taxes.</p>
<div class="table-wrap"><table class="playbook"><tbody>
<tr><th scope="row">Pay after inflation</th>${num(sg(C.pay[wm]))}</tr>
<tr><th scope="row">Plus growth in jobs</th>${num(sg(C.jobs[wm]))}</tr>
<tr><th scope="row"><strong>What work pays for</strong></th>${num(`<strong>${sg(W)}</strong>`)}</tr>
<tr><th scope="row">What people spend</th>${num(sg(C.spend[wm]))}</tr>
<tr><th scope="row"><strong>From somewhere else</strong><div class="muted small">Wider than in ${rank}% of all months since 1965. Figures are rounded</div></th>${num(`<strong>${gap < 0 ? '−' : ''}${pts(gap)}</strong><div class="muted small">${short(wm)}</div>`)}</tr>
</tbody></table></div>
<p>${gap >= 2 ? 'Nearly all of the growth in spending now comes from somewhere else. Most of the earlier gaps this wide came in the first two years after a recession, when taxes had been cut or loans had become cheaper. In his charts the gap closed at the end of every cycle, and spending fell back to what pay could carry.' : gap >= 1 ? 'Part of the growth in spending comes from somewhere else. In his charts the gap widened in good years and closed at the end of every cycle, when spending fell back to what pay could carry.' : 'Work pays for almost all of the growth in spending. In his charts this is how cycles begin and how they end.'}</p>
${has(cr) ? `<p><strong>New consumer debt ${cr >= 0.05 ? `added about ${pts(cr)} to` : cr <= -0.05 ? `took about ${pts(cr)} from` : 'made no difference to'} the growth of spending</strong> in the year to ${name(cm)}, before inflation. This counts car loans, student loans and credit cards, not mortgages. What matters is not how much people owe but whether they borrow more than they did last year. Someone who borrows $5,000 one year and $3,000 the next still goes deeper into debt, but has $2,000 less to spend. In his history the effect ran from about −2 to +2 points.</p>` : ''}
<h2>Spending and factories</h2>
${chart(spend, line('ind', 'Industrial production'), 'Consumer spending and industrial production, growth over a year')}
<h2>Spending and jobs</h2>
${chart(spend, line('jobs', 'Jobs'), 'Consumer spending and jobs, growth over a year')}
<p class="muted small">Growth over a year earlier, three-month average, since 1995. Values beyond −6% and +10% in 2020 and 2021 are cut off. Sources: Bureau of Economic Analysis, Federal Reserve and Bureau of Labor Statistics through FRED.</p>
<h2 id="bears">Where spending stood when bear markets began</h2>
<p>The S&amp;P 500 has fallen about 19% or more ${B.length} times since 1968. In <strong>${near} of ${B.length}</strong> cases spending growth was within a point of its two-year high when stocks peaked, and in ${slower} of ${B.length} it was slower a year later.</p>
<div class="table-wrap"><table><thead><tr><th>Stocks peaked</th><th class="num">They fell</th><th class="num">Spending then</th><th class="num">2-year high</th><th class="num">A year later</th></tr></thead><tbody>${B.map((x) => `<tr><th scope="row">${short(x.a)}</th>${num(`−${x.f}%`)}${num(sg(x.v))}${num(sg(x.h[1]))}${num(sg(x.y))}</tr>`).join('')}</tbody></table></div>
<p class="muted small">A list of bear markets cannot tell you how often spending slowed and nothing happened. It did, many times. The drop of 11.6% between October 6 and November 20, 2026 was too small for this list. The figure for 2021 is swollen by the reopening after the pandemic.</p>
<h2 id="test">Does his order still hold?</h2>
<p>He wrote in 2005, so we ran his main links on the data before and after. 1 means that two lines move together, 0 that they have nothing to do with each other, and below 0 that they move in opposite directions.</p>
<div class="table-wrap"><table class="playbook"><thead><tr><th>Link</th><th>1965 to 2004</th><th>2005 to 2019</th><th></th></tr></thead><tbody>${TEST.map(([a, b, d, r]) => `<tr><th scope="row">${a}</th><td>${b}</td><td>${d}</td><td>${pill(r === 'Still works', r, r)}</td></tr>`).join('')}</tbody></table></div>
<p>The middle of his chain has held up well, and so has the sum of pay and jobs. The two early signs have not. Interest rates once led spending by about a year: when the Federal Reserve raised them, spending slowed. After 2005 the Fed mostly raised rates because people were spending freely and cut them because they were not, so rates followed instead of leading.${has(fd) ? ` Today its rate is ${Math.abs(fd) < 0.05 ? 'the same as' : `${pts(fd)} ${fd > 0 ? 'higher' : 'lower'} than`} a year ago.` : ''} Pay alone has failed too. Cheap gasoline or low inflation can lift real pay at the very time people lose their jobs, as in 2009, and savings, house prices and government checks have mattered more than hourly pay. We leave out the pandemic years, when lockdowns moved everything at once.</p>
<h2 id="stages">The four stages of a slowdown</h2>
<ol><li><strong>The best of times.</strong> Spending, profits and jobs are all strong. Stocks reach their high.</li><li><strong>A small slowdown.</strong> Shops sell a little less than hoped and interest rates creep up. Investment and jobs still grow, so few people worry. Stocks are 5% to 10% lower.</li><li><strong>Worry.</strong> Spending growth has dropped from 5% or 6% to 2% or 3%. People argue about whether a recession will come. Stocks lose another 10% or more, while unemployment is still low.</li><li><strong>Recession.</strong> Profits fall and unemployment jumps. Somewhere in here, with the news at its worst, stocks begin to rise.</li></ol>
<p>Half to two thirds of the damage is done in stages two and three. In several slowdowns, such as 1966 and 1984, stage four never came and stocks fell all the same.</p>
<h2 id="company">Use it for one company</h2>
<p>The same idea works for a single business. Ask who has to buy first before this company gets an order, and draw both lines, each against a year ago. Some of his examples:</p>
<ul><li><strong>Homes changing hands, then carpets.</strong> Almost everyone who moves needs new flooring. Carpet stores followed home sales by 6 to 18 months, and sales at Lowe’s and Home Depot followed them too.</li><li><strong>Spending on cars and appliances, then the machines that stamp metal.</strong></li><li><strong>Spending on goods, then plastics and chemicals.</strong> The swings get bigger with each step away from the shopper, because every step also fills or empties its own shelves.</li></ul>
<p>It does not work for everything. Defense and oil companies depend on politics, medicine on need, fashion and films on hits, and very young technology companies on their own growth.</p>
<h2>How to use it</h2>
<ol><li><strong>Look at spending first,</strong> after inflation and against a year ago. Ignore single months.</li><li><strong>Be careful when it has been fast for a while</strong> and has stopped getting faster. That is when jobs and profits look best.</li><li><strong>Do not wait for unemployment.</strong> It confirms, it does not warn. In the long bear markets that ended in 1970, 1974, 1982, 2002 and 2009 it had risen more than a point before stocks hit their low.</li><li><strong>Look again when the news is worst.</strong> When spending stops getting worse, the rest of the chain is still falling and stocks have often turned already.</li></ol>
<p class="note">More: <a href="/pce">spending and PCE inflation</a>, <a href="/recession-indicators">recession indicators</a>, <a href="/jobs-report">the jobs report</a>, <a href="/economic-calendar">economic calendar</a>.</p>
${faqHtml(faq)}
<h2>Source and limits of this page</h2>
<p class="note">Based on Ahead of the Curve by Joseph H. Ellis (Harvard Business School Press, 2005), in our own words. The order of events, the yearly comparison and the role of real pay are his. He counted falls of 12% as bear markets, and we list the larger ones. The test on data after 2004, the half-point limit and the pandemic cut are ours. The money check, the interest rate link, the four stages and the examples of single companies are his (chapters 3 and 10 to 15 and appendix A). Past data have been revised many times, so nobody saw these exact numbers at the time. He warned about this himself: after big revisions some of the time gaps he had seen grew smaller or were gone. We are not affiliated with or endorsed by the author or the publisher. Not investment advice.</p>`;
  return bookPage(url, {
    slug: 'ellis-spending-cycle', who: 'Joseph Ellis', name: 'The spending cycle', title: 'Consumer Spending as a Leading Indicator: Where Are We in the Cycle?',
    description: `Consumer spending after inflation is ${c < 0 ? 'falling' : 'growing'} ${p1(Math.abs(c))} a year. See it in line with pay, factories, investment and jobs, where it stood at the start of every bear market since 1968, and whether Joseph Ellis’s order still works.`,
    body, faq, js: false,
  });
}
