// /playbooks/siegel-holding-period — Jeremy Siegel, Stocks for the Long Run: how long do you have to hold before stocks are the safer choice?
// Every holding period since 1928 is replayed with the yearly returns in _bengen.js. The same arithmetic runs in public/books.js ("hold").
import { rpc } from './_lib.js';
import { has, p0, p1, day, field, bookPage, faqHtml, source } from './_books.js';
import { HIST } from './_bengen.js';
import { marketNow } from './_bogle.js';

// After inflation: what $1 became in n years from January of year y. mix: s% stocks and the rest in 10-year Treasuries, reset every January.
export const periods = (n, s = 100) => Array.from({ length: Math.max(0, HIST.length - n + 1) }, (_, i) => {
  let v = 1, b = 1, t = 1, p = 1;
  for (let k = 0; k < n; k++) { const h = HIST[i + k]; v *= 1 + (s * h[1] + (100 - s) * h[2]) / 1e4; b *= 1 + h[2] / 100; t *= 1 + h[3] / 100; p *= 1 + h[4] / 100; }
  return { y: HIST[i][0], v: v / p, b: b / p, t: t / p };
});
const yearly = (x, n) => 100 * (x ** (1 / n) - 1), low = (R, k) => R.reduce((a, r) => (r[k] < a[k] ? r : a)), mid = (R, k) => { const q = R.map((r) => r[k]).sort((a, b) => a - b), m = q.length >> 1; return q.length % 2 ? q[m] : (q[m - 1] + q[m]) / 2; };
// Years until a purchase in January of each year was worth its starting buying power again, income reinvested.
const waits = (col) => HIST.map((h, i) => { let v = 1, p = 1; for (let k = i; k < HIST.length; k++) { v *= 1 + HIST[k][col] / 100; p *= 1 + HIST[k][4] / 100; if (v >= p) return [h[0], k - i + 1]; } return [h[0], null]; });

// Bars: yearly result after inflation for every start year. Same drawing as holdChart in public/books.js.
export function holdChart(R, n) {
  const V = R.map((r) => yearly(r.v, n)), top = Math.max(10, Math.ceil(Math.max(...V) / 5) * 5), bot = Math.min(-5, Math.floor(Math.min(...V) / 5) * 5), y = (v) => 10 + 140 * (top - v) / (top - bot), bw = 326 / R.length, step = top - bot > 60 ? 20 : top - bot > 30 ? 10 : 5, ticks = [];
  for (let v = Math.ceil(bot / step) * step; v <= top; v += step) ticks.push(v);
  return `<svg class="rt-bars" viewBox="0 0 360 170" role="img" aria-label="Yearly return after inflation, by starting year">${ticks.map((v) => `<line class="ax" x1="26" x2="352" y1="${y(v).toFixed(1)}" y2="${y(v).toFixed(1)}"/><text x="22" y="${(y(v) + 3).toFixed(1)}" text-anchor="end">${v < 0 ? '−' : ''}${Math.abs(v)}%</text>`).join('')}${R.map((r, i) => `<rect${V[i] < 0 ? ' class="neg"' : ''} x="${(26 + i * bw).toFixed(2)}" y="${Math.min(y(V[i]), y(0)).toFixed(2)}" width="${(bw * 0.78).toFixed(2)}" height="${Math.max(0.6, Math.abs(y(V[i]) - y(0))).toFixed(2)}"><title>${r.y}: ${V[i].toFixed(1)}%</title></rect>${r.y % 10 === 0 ? `<text x="${(26 + (i + 0.4) * bw).toFixed(1)}" y="166" text-anchor="middle">${r.y}</text>` : ''}`).join('')}</svg>`;
}

export async function holdingPeriod(env, url) {
  let M = null, tips = null;
  try {
    const o = await rpc(env, 'tt_obs', { p_ids: ['NCBEILQ027S', 'NFCPATAX', 'BOGZ1FA106121075Q', 'DFII10'], p_start: '1960-01-01', p_monthly: true });
    M = marketNow(o); const q = (o.DFII10 || []).slice(-1)[0]; if (q) tips = { d: q[0], v: +q[1] };
  } catch (err) { M = null; }
  const first = HIST[0][0], last = HIST[HIST.length - 1][0], cnt = (R, f) => `${p0((100 * R.filter(f).length) / R.length)}`;
  const spans = [1, 2, 5, 10, 15, 20, 30], T = spans.map((n) => ({ n, R: periods(n) }));
  const wins = T.map(({ n, R }) => `<tr><th scope="row">${n === 1 ? '1 year' : `${n} years`}</th><td class="num">${cnt(R, (r) => r.v > r.b)}</td><td class="num">${cnt(R, (r) => r.v > r.t)}</td><td class="num">${cnt(R, (r) => r.v > 1)}</td><td class="num">${cnt(R, (r) => r.b > 1)}</td></tr>`).join('');
  const worst = T.map(({ n, R }) => { const a = low(R, 'v'), b = low(R, 'b'), c = low(R, 't'); return `<tr><th scope="row">${n === 1 ? '1 year' : `${n} years`}</th><td class="num">${p1(yearly(a.v, n))} <span class="muted small">${a.y}</span></td><td class="num">${p1(yearly(b.b, n))} <span class="muted small">${b.y}</span></td><td class="num">${p1(yearly(c.t, n))} <span class="muted small">${c.y}</span></td></tr>`; }).join('');
  let safe = 1; for (let n = 40; n >= 1; n--) if (periods(n).some((r) => r.v < 1)) { safe = n + 1; break; }
  const W = waits(1).sort((a, b) => (b[1] || 999) - (a[1] || 999)), B = waits(2), bLong = B.filter((x) => x[1]).sort((a, b) => b[1] - a[1])[0], b21 = B.find((x) => x[0] === 2021), ten = periods(10), R10 = ten, bad = ten.filter((r) => r.v < 1).map((r) => r.y);
  const ey = M && M.pe > 0 ? 100 / M.pe : null;
  const faq = [
    ['How long should I hold stocks to be safe?', `There is no length that makes them safe. Since ${first}, no period of ${safe} years or longer in the S&P 500 ended below its starting buying power. That is a fact about one country in one century. For money you need within five years, his own numbers argue for mostly bonds and cash.`],
    ['Does this work for single stocks?', 'No, and this is where most people go wrong. Hendrik Bessembinder looked at 90 years of US stocks for a study Siegel quotes. Picking one stock at random and holding it beat Treasury bills only 27.5% of the time, and beat the market 4% of the time. The long run rewards the whole market. Most single companies fall behind or disappear.'],
    ['Are fees and taxes counted?', 'No. Index funds cost very little today, but taxes, advice fees and bad timing come out of these returns. Our Bogle cost calculator shows how much they take over the years.'],
    ['What about Japan?', 'It is the best argument against easy answers. Japanese stocks sold for more than 100 times earnings at the end of 1989. They lost about 80% by 2008, and the Nikkei index did not pass its old peak until 2024. Siegel’s answer is that the price was the warning. Owning many countries is the protection.'],
    ['Do overlapping periods count?', `They count less than they seem to. There are ${ten.length} ten-year periods here, but only ${Math.floor(HIST.length / 10)} that do not overlap, and just ${Math.floor(HIST.length / 30)} of 30 years. Read the shares as a record of what happened, not as odds.`],
  ];
  const n0 = 10, a10 = low(R10, 'v');
  const body = `<h1>How long do you have to hold stocks? Test every period since ${first}</h1>
<p class="lede">Jeremy Siegel’s Stocks for the Long Run made one argument famous: over a year or two stocks are the risky choice, and over twenty or thirty years they have been the safer one. Pick your own number of years and see what happened every time.</p>
<h2 id="calc">Try your own time and mix</h2>
<form class="controls" data-tool="hold" novalidate>${field('Money you put in, $', 'put', 10000, 1000, 'min="0"')}${field('Years you can leave it', 'n', n0, 1, 'min="1" max="40"')}${field('In stocks, %', 's', 100, 10, 'min="0" max="100"')}</form>
<p class="quick-links">Try: <button type="button" class="link-btn" data-hold="1">1 year</button> <button type="button" class="link-btn" data-hold="5">5 years</button> <button type="button" class="link-btn" data-hold="20">20 years</button> <button type="button" class="link-btn" data-hold="30">30 years</button></p>
<div class="panel" data-hold-out aria-live="polite"><p><strong>In ${R10.filter((r) => r.v > 1).length} of ${R10.length} ten-year periods, stocks bought more at the end than at the start.</strong> The worst began in ${a10.y} and lost ${p1(-yearly(a10.v, n0))} a year after inflation. The middle one gained ${p1(yearly(mid(R10, 'v'), n0))} a year.</p>${holdChart(R10, n0)}<p class="small muted">Each bar is a starting year and shows the gain per year after inflation. Red bars lost buying power.</p></div>
<script type="application/json" id="hold-data">${JSON.stringify(HIST)}</script>
<p class="note">Yearly returns of the S&amp;P 500 with dividends, 10-year Treasuries and three-month Treasury bills, minus inflation. You buy on January 1 and what is not in stocks is in 10-year Treasuries. The mix is reset every January. No fees or taxes.</p>
<h2 id="win">How often stocks won</h2>
<div class="table-wrap"><table><thead><tr><th>Held for</th><th class="num">Beat Treasuries</th><th class="num">Beat T-bills</th><th class="num">Beat inflation</th><th class="num">Treasuries beat inflation</th></tr></thead><tbody>${wins}</tbody></table></div>
<p>Over one year stocks lose to plain Treasury bills about one time in three. That is why holding them feels like a mistake so often. The last column is the one people forget. A government bond pays every dollar it promised, and those dollars bought less at the end in more than a third of all periods.</p>
<h2 id="worst">The worst that happened</h2>
<p>Gain or loss per year after inflation, with the year it started.</p>
<div class="table-wrap"><table><thead><tr><th>Held for</th><th class="num">Stocks</th><th class="num">Treasuries</th><th class="num">T-bills</th></tr></thead><tbody>${worst}</tbody></table></div>
<p>Up to five years, stocks had the worst case of the three. From ten years on it was bonds. The reason is inflation: companies raise their prices along with everyone else, and a bond’s interest never changes. His own record goes back to 1802 and shows the same turn. There the worst 20 years in stocks still kept up with prices, while bonds and bills lost about 3% a year.</p>
<h2 id="wait">How long people had to wait</h2>
<p>If you bought at the worst moment, how long until your money bought as much as on the first day, with dividends or interest put back in?</p>
<ul><li><strong>Stocks:</strong> ${W.slice(0, 4).map(([y, k]) => `${k ? `${k} years` : 'still waiting'} from ${y}`).join(', ')}. Those are the longest waits since ${first}.</li>
<li><strong>10-year Treasuries:</strong> ${bLong[1]} years from January ${bLong[0]}. ${b21 && !b21[1] ? `Someone who bought in January 2021 is still waiting, after ${last - 2020} years.` : ''}</li></ul>
<p>${bad.length} of the ${ten.length} ten-year periods in stocks lost buying power. They began in ${bad.join(', ')}. They come in three groups: 1937, the years around 1970 and the turn of the century. Stocks were expensive at the start, or inflation was about to take off. Price matters even in the long run.</p>
<h2 id="mix">How much in stocks for how long?</h2>
<p>He looked for the mix with the smallest swings at each distance, using returns since 1802. The longer you wait, the more stocks it takes to be careful.</p>
<div class="table-wrap"><table><thead><tr><th>Years you can wait</th><th class="num">1 to 2</th><th class="num">5</th><th class="num">10</th><th class="num">20</th><th class="num">30</th></tr></thead><tbody><tr><th scope="row">Stocks in the calmest mix</th><td class="num">about 0%</td><td class="num">25%</td><td class="num">39%</td><td class="num">58%</td><td class="num">68%</td></tr></tbody></table></div>
<p>These are floors. He thinks most people should hold more than this, because the extra return is worth the extra swing. Your nerves are the limit. If a fall of half would make you sell, the long run will not help you.</p>
<h2 id="price">Pay for the company, not for the growth</h2>
<p>His second lesson is about which stocks. In 1950 you could have bought IBM or Standard Oil of New Jersey, now ExxonMobil. Over the next 60 years IBM grew faster on every measure. Its earnings per share rose about 11% a year, against under 8% for the oil company. Standard Oil still paid better: 14.5% a year against 13%. Investors paid 22 times earnings for IBM on average and 13 for Standard Oil, and the oil company’s big dividends bought more and more cheap shares.</p>
<p>Countries work the same way. China’s economy grew 9.3% a year from 1992 to 2020, and its stock market returned 2.7%. Across 21 countries since 1900, faster growth did not bring better returns. Growth that everybody expects is already in the price. Our <a href="/playbooks/mauboussin-expectations-calculator">expectations calculator</a> shows what a stock’s price already assumes.</p>
<h2 id="timing">Can you step aside before the bad years?</h2>
<ul><li><strong>With a chart rule.</strong> He tested the best-known one: hold the Dow while it is more than 1% above its average of the last 200 days, and move to Treasury bills when it falls 1% below. From 1886 to 2020 it made 9.66% a year, and doing nothing made 9.62%, before trading costs and taxes. It did soften the falls. The average drop in a bear market was 13% instead of 33%. But without the crash of 1929 to 1932 it trailed by almost a point a year, and from 2001 to 2020 by more than three.</li>
<li><strong>By waiting for the all-clear.</strong> Of 48 US recessions since 1802, 44 came with a fall of 8% or more in stocks first. Stocks turned up again about four months before the economy did. By the time a recession was over, they had already risen 25% on average. And the official date comes later still. The end of the 2001 recession was announced 20 months after it happened.</li>
<li><strong>By reading the news.</strong> The Dow moved 5% or more on 157 days between 1885 and 2021. Only 42 of those had a clear reason in the news.</li></ul>
<h2 id="now">What to expect from here</h2>
<p>He thinks the next decades will pay less than the past: about 5% a year after inflation, not 6% to 7%. His rule of thumb is short. Divide a year of earnings by the price, and you have a fair guess of the long-run return after inflation.</p>
${ey ? `<p>By our measure, US companies now earn <strong>${p1(ey)}</strong> of their market value.${tips ? ` Ten-year inflation-protected Treasuries paid ${p1(tips.v)} above inflation on ${day(tips.d)}. ${ey - tips.v < 0 ? 'Bonds pay more than stocks earn. In 2000 that turned out to be a good warning.' : ey - tips.v < 2 ? 'The gap is thin. In 2000 it was below zero, and that turned out to be a good warning.' : 'In 2000 bonds paid more than stocks earned, and that turned out to be a good warning.'}` : ''} The <a href="/playbooks/buffett-indicator">Buffett Indicator</a> page has more on how to read this.</p>` : ''}
<p>Two of his forecasts are worth checking, because the book was finished in early 2022. He expected bond yields after inflation to stay far below zero. ${tips && tips.v > 0.5 ? `They are at ${p1(tips.v)} now, so bonds are a real alternative again.` : ''} He also told American readers to keep at least a third of their stocks in foreign companies. That was out of fashion at the time. In 2025 developed markets outside North America <a href="https://www.zacks.com/commentary/2882330/us-and-international-equities-a-narrowing-gap" rel="noopener">returned about 32%, against 18% for US stocks</a>. One year proves nothing, but it shows why he wanted both.</p>
<h2 id="doubt">The case against him</h2>
<ul><li><strong>One history.</strong> Paul Samuelson, who won the Nobel Prize in economics, liked to say that we have only one sample of the past. Two centuries hold just seven separate periods of 30 years.</li>
<li><strong>The losing case is not small.</strong> The chance of losing shrinks with time, but the possible size of the loss in dollars grows. Lubos Pastor and Robert Stambaugh argue that once you admit how little we know about future returns, stocks may be riskier over long periods, not safer.</li>
<li><strong>The winner writes the book.</strong> The United States did unusually well. Since 1900 the world’s stocks returned 5.3% a year after inflation, against 6.6% in America. In Austria it was 0.9%. They beat bonds in all 21 countries, though.</li>
<li><strong>The early numbers are shaky.</strong> Edward McQuarrie found that adding two very large early banks to the record before 1835 lowers the 220-year return from 6.9% to 6.4%. In his figures bonds beat stocks in about a third of all 20-year periods since 1793. Siegel had put it below a tenth.</li></ul>
${faqHtml(faq)}
${source('<a href="https://www.mheducation.com/highered/product/9781264269808.html" rel="noopener">Stocks for the Long Run</a>, sixth edition, by Jeremy J. Siegel with Jeremy Schwartz (McGraw-Hill, 2023)', 'His figures come from chapters 1 to 4, 9 to 11, 16, 19, 20 and 28, and run through 2021. The calculator and the tables since 1928 use returns collected by Aswath Damodaran (NYU Stern) and inflation from the Bureau of Labor Statistics. ')}`;
  return bookPage(url, {
    slug: 'siegel-holding-period', who: 'Jeremy Siegel', name: 'Stocks for the long run', title: 'How Long Should You Hold Stocks? Every Period Since 1928, Tested',
    description: `Choose how many years you can wait and see how the S&P 500, Treasuries and cash did in every such period since ${first}, after inflation. With the longest waits and the case against.`,
    body, faq,
  });
}
