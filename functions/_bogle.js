// /playbooks/bogle-cost-calculator — John Bogle: what costs take, a ten-year return estimate with today's market, and a simple mix.
import { rpc } from './_lib.js';
import { makeData, quarterLabel, isoDate } from './_playbooks.js';
import { has, p1, bookPage, faqHtml, source } from './_books.js';
import { SRC, twins } from './_modern.js';

const BOOK = '<a href="https://www.wiley.com/en-us/The+Little+Book+of+Common+Sense+Investing%3A+The+Only+Way+to+Guarantee+Your+Fair+Share+of+Stock+Market+Returns%2C+Updated+and+Revised-p-9781119404507" rel="noopener">The Little Book of Common Sense Investing</a>, by John C. Bogle (first edition, Wiley, 2007)';
// S&P 500 by decade: dividend yield at the start plus yearly profit growth, the part that came from a change in price to earnings, and the
// actual return. Shiller's monthly data (December values) and yearly total returns; the 1970s, 1980s and 1990s match the book within 0.3 points.
const DECADES = [['1950s', 10.8, 9.3, 19.5], ['1960s', 8.6, -1.0, 7.7], ['1970s', 13.4, -7.5, 5.9], ['1980s', 9.6, 7.7, 17.3], ['1990s', 10.9, 6.9, 18.0], ['2000s', 1.7, -3.0, -1.0], ['2010s', 12.6, 0.4, 13.4], ['2020 to 2025', 11.0, 4.1, 14.9]];
const pt = (v) => (v < 0 ? '−' : '') + Math.abs(v).toFixed(1) + '%';
const IDS = ['NCBEILQ027S', 'NFCPATAX', 'BOGZ1FA106121075Q'];

// Dividend yield and price-to-earnings of all US nonfinancial corporations, now and on average (Fed Z.1).
export function marketNow(obs) {
  const D = makeData(obs), eq = D.S.NCBEILQ027S || [], pe = [];
  let last = null;
  for (const [t, v, d] of eq) {
    const at = isoDate(t), p = D.at('NFCPATAX', at);
    if (!p || p.v <= 0) continue;
    const q = v / 1000 / p.v; pe.push(q);
    let s = 0, n = 0;
    for (let i = 0; i < 4; i++) { const x = new Date(t); x.setUTCMonth(x.getUTCMonth() - 3 * i); const y = D.at('BOGZ1FA106121075Q', isoDate(+x)); if (y) { s += y.v; n++; } }
    last = { d, pe: q, dy: n === 4 ? (s / 4 / v) * 100 : null };
  }
  return last && { ...last, avg: pe.reduce((a, b) => a + b, 0) / pe.length, n: pe.length, since: eq[0][2].slice(0, 4) };
}

export async function bogleCosts(env, url) {
  let M = null;
  try { M = marketNow(await rpc(env, 'tt_obs', { p_ids: IDS, p_start: '1960-01-01', p_monthly: true })); } catch (err) { M = null; }
  const dy = M && has(M.dy) ? M.dy : 1.3, pe = M ? M.pe : 25, avg = M ? M.avg : 17;
  const faq = [
    ['What is John Bogle’s main idea?', 'Investors as a group earn the market’s return minus what they pay to get it. So own the whole market through a very low-cost index fund, hold it for good, and keep nearly all of the return.'],
    ['How much difference does 1% a year make?', 'A lot over a lifetime. With 7% a year before costs, $10,000 grows to about $76,000 in 30 years. Pay 1% a year and you end up with about $56,000. A quarter of the final amount is gone.'],
    ['Are fund costs still as high as in his book?', 'No, and he is part of the reason. The average cost of US stock mutual funds, weighted by the money in them, fell from 1.04% in 1996 to 0.40% in 2025, according to the Investment Company Institute. Advice fees, sales charges and trading still add up, so use your own numbers.'],
    ['How did he estimate future stock returns?', 'He added the dividend yield to expected earnings growth and called it the investment return. Then he added or subtracted the effect of a change in the price-to-earnings ratio, which he called the speculative return. Over long periods the second part roughly cancels out.'],
    ['How much did he say to keep in bonds?', 'His rough guide was a bond share equal to your age, or your age minus ten if you want more stocks. It is a starting point, and Social Security, a pension or a steady job can justify less.'],
  ];
  const f = (label, name, val, step = 0.05, extra = '') => `<label>${label} <input type="number" name="${name}" step="${step}" min="0" inputmode="decimal" value="${val}" ${extra}></label>`;
  const body = `<h1>The Bogle cost calculator: how much of your return do you keep?</h1>
<p class="lede">John Bogle founded Vanguard and started the first index fund for ordinary investors. His argument is arithmetic. The market’s return is shared by everyone who invests, and whatever you pay on the way comes out of your share.</p>
<h2 id="cost">1. What do costs take from you?</h2>
<p>Look up the numbers for your own fund or account. The expense ratio is on the fund’s page. Your adviser’s fee is in your contract.</p>
<form data-tool="cost"><div class="controls">
${f('Invested now $', 'amt', 10000, 500)}${f('Added every month $', 'add', 0, 50)}${f('Years', 'yrs', 30, 1, 'max="70"')}${f('Market return, % a year', 'ret', 7, 0.5)}${f('Inflation, % a year', 'inf', 2.5, 0.5)}
</div><div class="controls">
${f('Fund expense ratio, %', 'er', 0.6)}${f('Adviser or platform fee, %', 'adv', 1)}${f('Sales charge when you buy, %', 'load', 0, 0.25)}${f('Fund’s yearly turnover, %', 'turn', 40, 5)}${f('Cost of that trading, % of what is replaced', 'tc', 0.2, 0.1)}${f('Index fund to compare, %', 'idx', 0.05, 0.01)}
</div><div data-out aria-live="polite"></div></form>
<p class="note">Turnover is how much of its holdings the fund replaces each year. With 40% turnover and a trading cost of 0.2%, the hidden cost is 0.08% a year. Taxes come on top.</p>
${twins([{ q: 'What does a fund’s trading cost you?', was: '1% of everything the fund replaces in a year. A fund that turns over 40% of its holdings loses 0.4% a year.', now: '0.2% for a fund of large US companies. Type 1% or more for a fund that trades small companies or foreign markets.',
    why: `Prices moved in eighths of a dollar until the late 1990s, and brokers charged more. A study of $1.7 trillion of real orders from one large money manager found that a trade completed within a day moved the price by a little under 0.09% on average (${SRC.trading}). Replacing a holding takes two trades, a sale and a purchase, so we start from 0.2%. That manager was unusually careful. An older study of about 1,800 stock funds from 1995 to 2006 put trading costs at 1.44% of assets a year, more than the average fund charged in fees (${SRC.fundcost}). So treat 0.2% as the low end, and raise it if your fund is small, busy or exotic.` }], 'Bogle, 2007')}
<h3 id="quarters">Did cheap funds really do better?</h3>
<div class="table-wrap"><table class="playbook fit"><thead><tr><th>US stock funds over 20 years, in his 2012 book</th><th class="num">All costs</th><th class="num">Return a year</th><th class="num">$10,000 gained</th></tr></thead><tbody>
<tr><th scope="row">Cheapest quarter</th><td class="num">0.96%</td><td class="num">9.02%</td><td class="num">$46,300</td></tr>
<tr><th scope="row">Most expensive quarter</th><td class="num">2.86%</td><td class="num">7.55%</td><td class="num">$32,900</td></tr>
</tbody></table></div>
<p>The expensive funds also swung more. It still works this way. Morningstar found that over the ten years to June 2026, 22% of the cheapest fifth of large-company stock pickers beat the average index fund. Of the most expensive fifth, 9% did.</p>
<p>Cost explains even a success. Wellington, the fund he was proudest of, beat similar funds by half a point a year over 83 years. Four fifths of that lead was lower cost. It turned $1,000 into about $650,000, against $440,000 for the average rival.</p>
<h3 id="hedge">What if the manager also takes a share of the gains?</h3>
<p>Hedge funds and many private funds charge twice: a yearly fee, and a part of the profit. See what is left for you, and how good the manager has to be to match an index fund.</p>
<p class="quick-links">Try: <button type="button" class="link-btn" data-twenty="100000|10|8|2|20|0">The usual 2% and 20%</button> <button type="button" class="link-btn" data-twenty="100000|10|8|2.5|24|0">A fund that buys hedge funds</button> <button type="button" class="link-btn" data-twenty="100000|10|8|0|25|6">Buffett’s own partnership, 1957</button></p>
<form data-tool="twenty"><div class="controls">${f('Invested $', 'amt', 100000, 1000)}${f('Years', 'yrs', 10, 1, 'max="50"')}${f('Market return, % a year', 'ret', 8, 0.5)}${f('Yearly fee, %', 'fee', 2, 0.25)}${f('Share of the gain, %', 'cut', 20, 1, 'max="100"')}${f('Only on gains above, % a year', 'hur', 0, 0.5)}</div><div class="panel" data-out aria-live="polite"></div></form>
<p>Warren Buffett bet on this arithmetic. From 2008 to 2017 a cheap S&amp;P 500 index fund ran against five funds that held more than 200 hedge funds between them. The index fund gained 125.8%. The best of the five gained 87.7% and the other four between 2.8% and 42.3%. He put the fixed fees alone at about 2.5% a year. When he ran other people’s money himself, he took nothing until they had made 6%, and a quarter of what came on top.</p>
<h2 id="forecast">2. What might stocks return over the next ten years?</h2>
<p>${M ? `At the end of ${quarterLabel(M.d)}, US companies outside finance paid dividends worth ${p1(M.dy)} of their market value and were priced at ${pe.toFixed(1)} times their after-tax profits. The average since ${M.since} is ${avg.toFixed(1)}. ` : ''}Bogle’s method needs only four numbers.</p>
<form data-tool="decade" class="controls">
${f('Dividend yield now, %', 'dy', dy.toFixed(1), 0.1)}${f('Earnings growth, % a year', 'g', 5, 0.5)}${f('Price to earnings now', 'pe', pe.toFixed(1), 0.5)}${f('Price to earnings in ten years', 'pe2', pe.toFixed(1), 0.5)}
</form>
<div data-decade-out aria-live="polite" data-avg="${avg.toFixed(1)}"></div>
<p class="note">Earnings growth of 5% is his figure for 1900 to 2005. In the book he guessed that the next decade would bring about 7% a year: 2% from dividends, 6% from growth and 1% lost to a lower price-to-earnings ratio. The S&amp;P 500 went on to return 7.3% a year from 2006 to 2015. That was a good guess, not proof of a formula. From 2016 to 2025 it returned 14.8% a year, helped by investors paying more for each dollar of earnings. Our figures are for all US nonfinancial companies from the Federal Reserve’s Financial Accounts, so they differ from S&amp;P 500 numbers.</p>
<h3 id="decades">Where did the returns of each decade come from?</h3>
<p>He split every stretch of market history into two parts. Companies earn the first part: dividends plus growing profits. Investors’ mood sets the second, when they pay more or less for the same dollar of profit. His table stopped in 2010. We redid it and carried it on.</p>
<div class="table-wrap"><table class="playbook fit"><thead><tr><th>S&amp;P 500, a year</th><th class="num">Dividends and profit growth</th><th class="num">Change in the price paid</th><th class="num">Return</th></tr></thead><tbody>
${DECADES.map(([n, a, b, c]) => `<tr><th scope="row">${n}</th><td class="num">${pt(a)}</td><td class="num">${pt(b)}</td><td class="num"><strong>${pt(c)}</strong></td></tr>`).join('')}
</tbody></table></div>
<p>In the 1970s companies did well and investors earned little. In the 1980s and 1990s mood added about seven points a year. The 2010s look like honest growth, but they started from profits crushed by the financial crisis. Since 2020 about four points a year have come from higher prices. That part cannot go on forever, and it can turn around.</p>
<p class="note">Profit growth depends on the first and last year, so a recession at either end distorts it. The parts do not add up exactly, because prices and returns are measured on slightly different days.</p>
<h2 id="mix">3. A simple mix</h2>
<p>He called it serious money and funny money. At least 95% goes into index funds you never touch. If you enjoy picking stocks, do it with 5% at most, and compare the two after one, five and ten years.</p>
<form data-tool="mix" class="controls">${f('Your age', 'age', 40, 1, 'max="110"')}${f('Total savings $', 'tot', 100000, 1000)}${f('Foreign stocks, % of stocks', 'for', 10, 5, 'max="100"')}${f('Funny money, %', 'fun', 5, 1, 'max="100"')}<label>Bonds equal to <select name="rule"><option value="0">my age</option><option value="10">my age minus 10</option></select></label></form>
<div data-mix-out aria-live="polite"></div>
<p class="note">He suggested no more than 20% of stock money abroad. Others disagree and hold much more. Money you will need within a few years belongs in savings, not in this mix.</p>
<h2 id="evidence">Does it hold up today?</h2>
<div class="table-wrap"><table class="playbook"><thead><tr><th>Question</th><th>In the book</th><th>More recently</th></tr></thead><tbody>
<tr><th scope="row">Do most stock pickers trail the index?</th><td>Of 355 stock funds in 1970, 223 were gone by 2005 and only 24 beat the market by more than a point a year.</td><td>Over the 20 years to June 2026, 92.6% of large-company US stock funds trailed the S&amp;P 500; over 10 years, 83.3%.</td></tr>
<tr><th scope="row">What do funds cost?</th><td>About 1.5% a year in fees, and up to 3–3.5% with everything included.</td><td>0.40% on average for stock mutual funds in 2025, and 0.14% for index stock ETFs.</td></tr>
<tr><th scope="row">What do investors actually earn?</th><td>From 1980 to 2005 the market returned 12.5% a year, the average stock fund 10.0% and its average investor 7.3%, mostly from buying high and selling low.</td><td>The gap depends on behavior, so no index fund can close it for you. Automatic monthly investing helps.</td></tr>
</tbody></table></div>
<p class="note">Sources: the book; <a href="https://www.spglobal.com/spdji/en/documents/spiva/spiva-us-mid-year-2026.pdf" rel="noopener">SPIVA US scorecard, mid-year 2026</a>; <a href="https://www.ici.org/system/files/2026-03/per32-01.pdf" rel="noopener">Investment Company Institute, March 2026</a>; <a href="https://www.morningstar.com/lp/Active-Passive-barometer" rel="noopener">Morningstar Active/Passive Barometer, mid-year 2026</a>; <a href="https://www.slickcharts.com/sp500/returns/details" rel="noopener">S&amp;P 500 yearly returns</a>; <a href="https://www.berkshirehathaway.com/letters/2017ltr.pdf" rel="noopener">Berkshire’s letter for 2017</a> for the bet; <a href="https://shillerdata.com/" rel="noopener">Robert Shiller’s S&amp;P 500 dividends and earnings</a>; Bogle’s <a href="/playbooks/bogle-fund-checkup">The Clash of the Cultures</a> (2012) for the cost groups, Wellington and the split by decade.</p>
<h2 id="limits">Keep in mind</h2>
<ul>
<li><strong>He had a side.</strong> Bogle built the company that sells these funds, and he says so. The arithmetic does not depend on that, but his examples were chosen to make a point.</li>
<li><strong>An index fund falls as much as the market.</strong> Low cost does not mean low risk. Stocks have lost half their value more than once.</li>
<li><strong>Not every index fund is cheap.</strong> Some charge ten times as much as others for the same holdings. Narrow funds that follow one industry are bets, not the market.</li>
</ul>
<p>Next: <a href="/playbooks/bogle-fund-checkup">score your fund and see what your own dollars earned</a>, <a href="/etfs">compare ETF costs</a> or <a href="/retirement-calculator">see how long your savings would last</a>.</p>
${faqHtml(faq)}
${source(BOOK, 'The arithmetic, the forecast method and the serious-money idea are his. The defaults, the lower trading cost and the comparison with recent data are ours. ')}`;
  return bookPage(url, { slug: 'bogle-cost-calculator', who: 'John Bogle', name: 'Bogle cost calculator',
    title: 'John Bogle Cost Calculator: How Much of Your Return Do You Keep?',
    description: 'See what fund fees, an adviser and trading take from your savings over time, estimate the next ten years of stock returns with John Bogle’s method and today’s market data, and split your money his way.',
    body, faq });
}
