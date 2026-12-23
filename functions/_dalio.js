// /playbooks/dalio-debt-cycle — Ray Dalio on government debt: how exposed the US is, whether trouble has started, what would
// steady the debt, and what past debt crises did to people's money. The live measures are the items of PLAYBOOKS['dalio-debt-cycle'].
import { rpc, escapeHtml as e } from './_lib.js';
import { PLAYBOOKS, makeData, addMonths, isoDate, monthLabel } from './_playbooks.js';
import { field, ask, saveBar, bookPage, faqHtml, unavailable } from './_books.js';

const PB = PLAYBOOKS['dalio-debt-cycle'];
const neg = (s) => s.replace(/(^|\s)-(?=\d)/g, '$1−'); // a real minus sign
const DATE = /^\d{4}-\d{2}-\d{2}$/, TONE = { on: 'up', off: 'down', neutral: 'flat' };
const BOOKS = '<a href="https://www.simonandschuster.com/books/How-Countries-Go-Broke/Ray-Dalio/Principles/9781501124068" rel="noopener">How Countries Go Broke</a> (2025), Principles for Navigating Big Debt Crises (2018), Principles for Dealing with the Changing World Order (2021) and Principles (2017), all by Ray Dalio';
const REAL = 1.9, INFL = 2; // growth and inflation he takes from the Congressional Budget Office

// Debt as % of a year's revenue, year by year. d: debt, p: deficit before interest (both % of revenue), i: interest rate, g: growth in
// dollars, s and t: one-time change in spending and taxes, all in %. Same arithmetic as debtPath in public/books.js.
export function debtPath({ d, p, i, g, s = 0, t = 0, n = 10 }) {
  const T = 1 + t / 100, q = ((100 + p) * (1 + s / 100) - 100 * T) / T, out = [d / T];
  for (let k = 0; k < n; k++) out.push((out[k] * (1 + i / 100) + q) / (1 + g / 100));
  return out;
}
// The one change that brings debt back to today's share of revenue after ten years.
export function oneLever(b) {
  const g = REAL + INFL, end = (x) => debtPath({ ...b, g, ...x })[10];
  const find = (f, lo, hi) => { const up = f(lo) > b.d; for (let k = 0; k < 60; k++) { const m = (lo + hi) / 2; if ((f(m) > b.d) === up) lo = m; else hi = m; } return lo; };
  return { i: find((x) => end({ i: x }), -5, 10), infl: find((x) => end({ g: REAL + x }), 0, 15), s: -find((x) => end({ s: -x }), 0, 60), t: find((x) => end({ t: x }), 0, 60) };
}

// [question, how to tell, seen in how many of the ten bubbles he tested (where he had data)]
const BUBBLE = [
  ['b1', 'Are prices high by the usual measures?', 'Price against earnings, rents or replacement cost. Yes in 10 of the 10 bubbles he checked.'],
  ['b2', 'Do today’s prices only make sense if they keep rising fast?', 'Yes in 10 of 10.'],
  ['b3', 'Are people buying with a lot of borrowed money?', 'Yes in all 9 where he had data.'],
  ['b4', 'Are buyers or companies stocking up far ahead?', 'Building, hoarding or ordering in the belief that prices will be higher later. Yes in 6 of 9.'],
  ['b5', 'Have new kinds of buyers come in?', 'People who never owned it before. Yes in 7 of 8.'],
  ['b6', 'Is almost everyone optimistic?', 'Yes in 4 of 7. It is less common than you might think.'],
  ['b7', 'Would higher interest rates risk popping it?', 'Yes in 8 of 10.'],
];

export async function dalioPage(env, url) {
  const today = isoDate(Date.now()), q = url.searchParams.get('vs');
  const vs = q && DATE.test(q) && q < today && q >= '2017-01-01' ? q : PB.defaultVs;
  let obs = {};
  try { obs = await rpc(env, 'tt_obs', { p_ids: PB.series, p_start: addMonths(vs < addMonths(today, -12) ? vs : addMonths(today, -12), -PB.lookback), p_monthly: true }); } catch (err) { obs = {}; }
  const D = makeData(obs), calc = (it, date) => { try { return it.calc(D, date); } catch (err) { return null; } };
  const R = PB.items.map((it) => ({ it, now: calc(it, today), then: calc(it, vs) })), r = Object.fromEntries(R.map((x) => [x.it.key, x.now]));
  if (!r.debt || !r.need || !r.revenue) return unavailable(PB.title);

  const count = (g) => { const x = R.filter((y) => y.it.group === g && y.now); return [x.filter((y) => y.now.tone === 'off').length, x.length]; };
  const [a, na] = count('long'), [b, nb] = count('now');
  const vsL = monthLabel(vs), cell = (x, l) => (x ? `<td data-l="${e(l)}"><span class="pill ${TONE[x.tone]}">${e(x.label)}</span><div class="num-big">${e(neg(x.value))}</div><div class="muted small">${e(neg(x.text || ''))}</div></td>` : `<td class="muted" data-l="${e(l)}">No data</td>`);
  const gauge = (g) => `<div class="table-wrap"><table class="playbook tw-4"><thead><tr><th>Measure</th><th>${e(vsL)}</th><th>Today</th></tr></thead><tbody>${R.filter((x) => x.it.group === g).map((x) => `<tr${x.now && x.then && x.now.label !== x.then.label ? ' class="changed"' : ''}><th scope="row">${e(x.it.label)}<div class="muted small">${e(x.it.why)}</div></th>${cell(x.then, vsL)}${cell(x.now, 'Today')}</tr>`).join('')}</tbody></table></div>`;
  const quick = [[PB.defaultVs, 'March 2025, when he wrote'], [addMonths(today, -3), '3 months ago'], [addMonths(today, -12), '1 year ago'], [addMonths(today, -60), '5 years ago']].map(([d, l]) => `<a href="?vs=${d}"${d === vs ? ' class="active"' : ''}>${l}</a>`).join('');

  // Tariff refunds beyond a normal year (2025) sit in the past year's revenue.
  const rf = (obs.TSY_CUSTOMS_REFUND || []).slice(-12).reduce((x, y) => x + +y[1], 0) / 1e9 - 12;
  const debt = D.at('TSY_DEBT_PUBLIC', today), rev = D.sum12('MTSR133FMS', today), out = D.sum12('MTSO133FMS', today), gdp = D.at('GDP', today), rate = Math.round(D.at('TSY_AVG_RATE', today).v * 10) / 10, y10 = D.at('DGS10', today).v, y3 = D.at('DGS3MO', today).v;
  const base = { d: r.debt.v, i: rate }; base.p = (out.v - rev.v) / rev.v * 100 - rate * base.d / 100;
  const L = oneLever(base), stay = debtPath({ ...base, g: REAL + INFL })[10], roll = (y10 + y3) / 2, share = rev.v / 1e3 / gdp.v, x1 = (v) => (v / 100).toFixed(1);

  const st = (k) => (r[k] ? r[k].label : ''), S = { y: ['down', 'Yes'], p: ['flat', 'Partly'], n: ['up', 'Not seen'] };
  const squeeze = st('foreign') === 'Selling' ? 'y' : st('tp') === 'High' || st('tp') === 'Rising' || st('foreign') === 'Buying, but slowly' ? 'p' : 'n';
  const steps = [
    ['Government and private borrowers are deep in debt', 'y', `Federal debt is ${x1(r.debt.v)} times a year’s revenue.`],
    ['Private borrowers get into trouble and the government borrows to help them', 'y', 'This happened in 2008 and again in 2020.'],
    ['Too few buyers for all the new government debt', squeeze, `${st('foreign') === 'Selling' ? 'Foreign holders are cutting back.' : st('foreign') === 'Buying' ? 'Foreign holders are still adding.' : 'Foreign holders are still buying, but more slowly than the debt grows.'}${r.tp ? ` The extra yield for lending long is ${r.tp.value}.` : ''}`],
    ['Owners sell: long rates jump and the currency falls together', st('stress') === 'Warning' ? 'y' : 'n', r.stress ? `Past six months: ${neg(r.stress.text)}.` : ''],
    ['The central bank creates money to buy the debt', st('fedbuy') === 'Buying' ? 'p' : 'n', `It did so on a large scale from 2008 to 2022. ${st('fedbuy') === 'Buying' ? 'Since December 2025 it has been adding short-term Treasury bills again. The Fed says this only keeps enough cash in the banking system.' : ''}`],
    ['The central bank loses money and prints to cover it', r.fedloss && r.fedloss.v >= 2.5 ? 'y' : r.fedloss && r.fedloss.v > 0.05 ? 'p' : 'n', r.fedloss && r.fedloss.v > 0.05 ? `The Fed has ${r.fedloss.value} of losses to earn back, which is ${r.fedloss.text.replace(', ', ' and ')}.` : 'The Fed has no losses to earn back.'],
    ['Debts are restructured, or the currency loses value fast', 'n', ''],
    ['Emergency taxes, and limits on moving money abroad', 'n', ''],
    ['Balance returns, with high real interest rates that reward savers again', 'n', 'He says this is one of the best times to own a country’s bonds.'],
  ];

  const faq = [
    ['What is Ray Dalio’s big debt cycle?', 'His idea that debt builds up over a lifetime, about 80 years, give or take 25. It grows through many ordinary booms and recessions of about six years each, until the interest and repayments can no longer be met from income. Then the debt is cut, or paid back in money that buys less.'],
    ['Where is the US in the cycle?', `Near the end, in his view, but before the crisis itself. On this page ${a} of ${na} measures say the government is badly exposed, and ${b} of ${nb} say trouble may have started. The nine-step table shows the detail.`],
    ['What does he think will happen?', 'In March 2025 he put the chance of a major restructuring of US debt, or of paying it with new money, at about 65% within five years and 80% within ten. He also says he is wrong at least a third of the time.'],
    ['Can a country that prints its own money go broke?', 'It can always make the payments. What it cannot promise is what the money will buy. In his cases the usual ending was not a missed payment but a fall in the value of the currency.'],
    ['Why compare debt with revenue instead of GDP?', 'The government does not own the economy. It can only pay with what it collects. Two countries with the same debt-to-GDP ratio can be in very different trouble if one collects twice as much tax.'],
  ];
  const body = `<h1>${PB.title}</h1>
<p class="lede">The US government owes ${x1(r.debt.v)} times what it collects in a year. Ray Dalio, who founded the hedge fund Bridgewater, has spent decades studying how countries get out of debts like that. This page runs his own checks on today’s numbers.</p>
<div class="panel"><strong>${a >= 4 ? 'Badly exposed' : a >= 2 ? 'Exposed' : 'Not very exposed'}, ${b >= 4 ? 'and several signs of trouble' : b >= 2 ? 'with some early signs of trouble' : 'but no sign of a crisis yet'}.</strong> ${a} of ${na} measures say a squeeze would hurt badly, and ${b} of ${nb} say one may be starting.</div>
<p>He keeps these two questions apart, the way a doctor does. Clogged arteries tell you a heart attack would be bad. They do not tell you when it comes. His first gauge can stay high for years, and the second can change overnight.</p>
<form class="controls" method="get"><label>Compare with <input type="date" name="vs" value="${e(vs)}" min="2017-01-01" max="${e(today)}"></label><button type="submit" class="btn">Compare</button></form>
<p class="quick-links">Quick compare: ${quick}</p>
<h2 id="exposed">How exposed is the government?</h2>
${gauge('long')}
<h2 id="now">Has trouble started?</h2>
${gauge('now')}
<p class="note">Shaded rows changed category since ${e(vsL)}. The cut-offs and labels are ours, set close to the levels he describes.${rf > 20 ? ` Refunds of tariffs that the Supreme Court struck down lowered the past year’s revenue by about $${Math.round(rf / 10) * 10} billion. That is a one-time cost, and it makes the measures against revenue look a little worse than they are (<a href="/tariff-refunds">details</a>).` : ''} He names two more red flags that no number shows: the government taking control of the central bank, and large new bond purchases meant to push real interest rates down.</p>
<h2 id="steps">The nine steps of a debt crisis</h2>
<p>Dalio looked at 35 crises over 100 years and found nearly the same order each time.</p>
<div class="table-wrap"><table class="fit"><thead><tr><th>Step</th><th>In the US</th></tr></thead><tbody>${steps.map(([t, k, x], i) => `<tr><th scope="row">${i + 1}. ${t}</th><td><span class="pill ${S[k][0]}">${S[k][1]}</span>${x ? `<div class="muted small">${e(x)}</div>` : ''}</td></tr>`).join('')}</tbody></table></div>
<h2 id="fix">What would steady the debt?</h2>
<p>If nothing changes, debt goes from ${base.d.toFixed(0)}% of revenue to about ${stay.toFixed(0)}% in ten years. Try to stop it. Dalio’s own answer is to use all three levers a little, so that none of them does much harm: 4% less spending, 4% more in taxes and interest rates 1 point lower.</p>
<form data-tool="debt" data-d="${base.d.toFixed(2)}" data-p="${base.p.toFixed(3)}" data-share="${share.toFixed(5)}"><div class="controls">
${field('Spending, % change', 's', 0, 1, 'min="-60" max="60"')}${field('Taxes, % change', 't', 0, 1, 'min="-60" max="100"')}${field('Average interest rate, %', 'i', rate.toFixed(1), 0.1, 'min="-5" max="25"')}${field('Inflation, %', 'infl', INFL, 0.5, 'min="-5" max="30"')}${field('Real growth, %', 'real', REAL, 0.1, 'min="-10" max="15"')}
</div><p class="quick-links"><button type="button" class="link-btn" data-debt="0|0|${rate.toFixed(1)}">Change nothing</button> <button type="button" class="link-btn" data-debt="-4|4|${(rate - 1).toFixed(1)}">Dalio’s three-part plan</button> <button type="button" class="link-btn" data-debt="0|0|${roll.toFixed(1)}">Refinance it all at today’s yields</button></p><div data-out aria-live="polite"></div></form>
<p>To hold the debt where it is for ten years with one lever alone, it would take:</p>
<div class="table-wrap"><table class="fit"><thead><tr><th>Lever</th><th class="num">His book, March 2025</th><th class="num">Our estimate now</th></tr></thead><tbody>
<tr><th scope="row">Cut spending (not counting interest) by</th><td class="num">12%</td><td class="num"><strong>${Math.abs(L.s).toFixed(0)}%</strong></td></tr>
<tr><th scope="row">Or raise taxes by</th><td class="num">11%</td><td class="num"><strong>${L.t.toFixed(0)}%</strong></td></tr>
<tr><th scope="row">Or bring the average interest rate down to</th><td class="num">1.0%</td><td class="num"><strong>${L.i.toFixed(1)}%</strong></td></tr>
<tr><th scope="row">Or let inflation run at</th><td class="num">4.5%</td><td class="num"><strong>${L.infl.toFixed(1)}%</strong></td></tr>
</tbody></table></div>
<p class="note">We start from the past 12 months: revenue of $${(rev.v / 1e6).toFixed(2)} trillion, a deficit of $${((out.v - rev.v) / 1e6).toFixed(2)} trillion and debt held by the public of $${(debt.v / 1e12).toFixed(1)} trillion at an average rate of ${rate.toFixed(1)}%. Growth is 1.9% and inflation 2.0%, as in his book. Changes happen at once and do not slow the economy, which in real life they would. He used the Congressional Budget Office’s yearly forecasts, so the answers differ a little. With his inputs our sums give 12.5%, 9%, 1.0% and 4.5%.</p>
<p>Can it be done without a recession? He found 40 cases since 1960 where a country cut its deficit sharply. In 21 of them it hardly hurt. All 21 owed money in their own currency, and 17 did it while the economy was strong. Of the 19 painful cases, none did.</p>
<h2 id="past">What debt crises did to people</h2>
<p>His 2018 book describes 48 debt crises one by one. These are the middle results of each group, which we worked out from the case pages.</p>
<div class="table-wrap"><table class="fit"><thead><tr><th></th><th class="num">Debts mostly in its own money (21 cases)</th><th class="num">Debts mostly in foreign money (27 cases)</th></tr></thead><tbody>
<tr><th scope="row">Stocks fell</th><td class="num">61%</td><td class="num">75%</td></tr>
<tr><th scope="row">Homes fell</th><td class="num">26%</td><td class="num">Too few cases</td></tr>
<tr><th scope="row">The economy shrank</th><td class="num">9%</td><td class="num">10%</td></tr>
<tr><th scope="row">Unemployment rose</th><td class="num">7 points</td><td class="num">3 points</td></tr>
<tr><th scope="row">Inflation peaked at</th><td class="num">Rarely a problem</td><td class="num">59%</td></tr>
<tr><th scope="row">Years until the economy was back</th><td class="num">6</td><td class="num">4</td></tr>
</tbody></table></div>
<p>The United States is in the first group. In his figures stocks fell 84% after 1929 and 50% after 2007.</p>
<h3>What held its value when the currency did not</h3>
<div class="table-wrap"><table class="tw-sum fit"><thead><tr><th>Return above cash</th><th class="num">Gold</th><th class="num">Raw materials</th><th class="num">Stocks</th><th class="num">Bonds</th></tr></thead><tbody>
${[['Average of 32', 81, 55, 34, -5], ['US 1930s', 149, 70, 33, 19], ['US 1971', 185, 162, -44, -6], ['US late 1970s', 109, 56, 3, -33], ['US 2008', 63, 2, 16, 55]].map(([t, ...v]) => `<tr><th scope="row">${t}</th>${v.map((x) => `<td class="num">${x < 0 ? '−' : ''}${Math.abs(x)}%</td>`).join('')}</tr>`).join('')}
</tbody></table></div>
<p class="note">From How Countries Go Broke, for 32 times a currency was devalued. Bonds are government bonds. He adjusts every asset to the same amount of ups and downs, so these are not the returns you would have seen in your account. They cover only the crisis itself. Over the whole period since 1912, gold earned about 1% a year more than inflation, and US Treasury bills 0.4%.</p>
<h3>The quiet way: Japan</h3>
<p>A government that owes its own money rarely misses a payment. From 2013 Japan’s central bank bought huge amounts of government debt and kept interest rates about 1 point below inflation. Nobody defaulted. But by early 2025 the owners of Japanese government bonds had lost 45% compared with US bonds and 60% compared with gold. This, not default, is the risk he sees for people who own US Treasuries.</p>
<h2 id="you">Your own debt check</h2>
<p>Dalio asks families the same questions he asks governments. How heavy are your payments, and how long would you last if the income stopped?</p>
<form data-tool="mydebt" data-us="${r.debt.v.toFixed(0)}"><div class="controls">
${field('Take-home pay a month $', 'pay', 5000, 100, 'min="0"')}${field('Spending a month, without debt payments $', 'spend', 3600, 100, 'min="0"')}${field('Debt payments a month $', 'debt', 900, 50, 'min="0"')}${field('All your debts $', 'owe', 180000, 1000, 'min="0"')}${field('Cash savings $', 'cash', 12000, 500, 'min="0"')}${field('Investments you could sell $', 'inv', 40000, 1000, 'min="0"')}
</div><div data-out aria-live="polite"></div></form>
<h3>Spread your bets, not just your stocks</h3>
<p>Since nobody can time a crisis, his main defense is to own things that do not move together. Adding more of the same helps very little.</p>
<div class="table-wrap"><table class="fit"><thead><tr><th>What you own</th><th class="num">Ups and downs left</th></tr></thead><tbody>
<tr><th scope="row">One stock</th><td class="num">100%</td></tr><tr><th scope="row">5 stocks that move together (correlation 0.6)</th><td class="num">82%</td></tr><tr><th scope="row">1,000 stocks like that</th><td class="num">78%</td></tr><tr><th scope="row">5 equally good investments that are unrelated</th><td class="num">45%</td></tr><tr><th scope="row">15 of those</th><td class="num">26%</td></tr></tbody></table></div>
<p>One more sum before you lend to any government: divide 100 by the yield. At ${y10.toFixed(1)}%, a 10-year Treasury’s interest takes ${(100 / y10).toFixed(0)} years to give you back what you put in${r.real ? `, and ${(100 / r.real.v).toFixed(0)} years after expected inflation` : ''}.</p>
<h2 id="bubble">Is it a bubble? His seven questions</h2>
<p>Most of his crises began with a bubble. Think of one market, such as homes in your city or the stocks everyone talks about.</p>
<form data-save="eg-dalio-bubble" data-title="Dalio’s seven bubble questions" data-score="bubble" autocomplete="off">
<div class="controls"><label>The market you have in mind <input type="text" name="Market" maxlength="60" placeholder="For example, homes in Austin"></label></div>
${BUBBLE.map((x) => ask(x)).join('\n')}
<section class="panel" id="verdict" aria-live="polite"><h3>The answer so far</h3><p data-verdict>Answer the questions above and the result appears here.</p><ul data-reasons hidden></ul></section>
${saveBar}</form>
<h2 id="wrong">Where he has been wrong</h2>
<p>In late 1982 Dalio told Congress and a national television audience that a depression was coming. One of the great bull markets had started that August. He lost so much that he had to let everyone at his firm go, and he borrowed $4,000 from his father. He had been right about the debts of Mexico and others. He had missed how much a central bank can do.</p>
<p>The cycle lengths are rough too. The 2021 book gives the long cycle 50 to 75 years, and the 2025 book about 80. Use this page to see how much a crisis would hurt. It cannot tell you when to sell.</p>
${faqHtml(faq)}
<h2>Sources and limits of this page</h2>
<p class="note">Based on ${BOOKS}, in our own words. Live figures: US Treasury (Debt to the Penny, Monthly Treasury Statement, Monthly Statement of the Public Debt, average interest rates), Federal Reserve, Bureau of Economic Analysis, Bank for International Settlements and Moody’s, mostly through FRED. Past readings use revised data. Revenue here is the Treasury’s; the interest measure uses the BEA’s accounts, which count interest a little differently. We left out his views on politics and wars. We are not affiliated with or endorsed by Ray Dalio, Bridgewater or his publisher. Not investment advice.</p>
<p><a href="/national-debt">National debt today</a> · <a href="/treasury-yields">Treasury yields</a> · <a href="/investor/${PB.portfolio}">What Bridgewater owns</a> · <a href="/playbooks/marks-market-temperature">Market temperature</a></p>`;
  return bookPage(url, { slug: 'dalio-debt-cycle', who: PB.investor, name: PB.title, title: PB.seoTitle, description: `The US owes ${x1(r.debt.v)} times its yearly revenue and must raise ${r.need.value} of it every year. Ray Dalio’s debt-crisis checks with live data, plus a calculator for what would steady the debt.`, body, faq });
}
