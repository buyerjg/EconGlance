// /playbooks/ltcm-leverage-test — Roger Lowenstein's When Genius Failed: how much borrowing a portfolio can survive.
// The surprise table was worked out from our own daily series (FRED) through December 2026: each day's move against the
// standard deviation of the 250 trading days before it.
import { rpc } from './_lib.js';
import { quarterLabel } from './_playbooks.js';
import { n0, field, ask, saveBar, bookPage, faqHtml, source } from './_books.js';

const BOOK = '<a href="https://www.penguinrandomhouse.com/books/103996/when-genius-failed-by-roger-lowenstein/9780375758256/" rel="noopener">When Genius Failed: The Rise and Fall of Long-Term Capital Management</a>, by Roger Lowenstein (Random House, 2000)';
// [market, since, days checked, days beyond 3 deviations, beyond 5, biggest surprise]
const TAILS = [
  ['Oil price', 2001, 5878, 93, 20, 'March 9, 2020: down 25%'],
  ['Stock market fear gauge (VIX)', 1990, 9092, 130, 22, 'February 5, 2018: up 116%'],
  ['Mexican peso', 2000, 6509, 95, 16, 'October 8, 2008: the dollar up 8%'],
  ['Japanese yen', 2000, 6509, 96, 16, 'March 9, 2020: the dollar down 3%'],
  ['10-year minus 2-year Treasury yield', 1991, 8997, 114, 10, 'October 8, 1998: up 0.24 points'],
  ['Swiss franc', 2000, 6509, 61, 8, 'January 15, 2015: the dollar down 12%'],
];
const P3 = 0.0027;
// Trades that were "right in the end": [bet, gap when they had it on, worst gap]
const LATE = [
  ['Shell cheaper than its twin, Royal Dutch', '8%', '22%'],
  ['Volkswagen’s two kinds of share', '40%', 'Over 60%'],
  ['Banks’ borrowing rate over the Treasury’s (US swaps)', '0.48 points', '0.97 points'],
  ['Older Treasury bonds against the newest one', '0.06 points', '0.19 points'],
  ['Swings in stocks that option prices expect, a year', '19%', '41%'],
];
const CHECK = [
  ['l1', 'Could you pay a margin call in cash, without selling anything?', 'Your broker can raise its requirement or sell your shares without asking you first.'],
  ['l2', 'Would you still have money left after the worst fall this investment has ever had?', 'Put that fall into the first calculator.'],
  ['l3', 'Could you sell all of it in a day without moving the price?', 'Use the third calculator. Think of the worst day, not a normal one.'],
  ['l4', 'Have you counted everything that would fall at the same time?', 'Your job, your employer’s shares and your house may belong on the list.'],
  ['l5', 'Is this your only debt that depends on the markets?', 'Several partners had also borrowed personally to own more of the fund. They owed money at three levels.'],
  ['l6', 'Has the strategy been through a whole cycle, good years and bad?', 'Four great years proved nothing about the fifth.'],
  ['l7', 'Are you borrowing because the bargain is good, and not because returns have shrunk?', 'As its trades paid less, the fund borrowed more to keep returns up.'],
  ['l8', 'Is there someone who can say no, and does not profit from the bet?', 'The fund had no independent check on its traders.'],
];

export async function ltcmTest(env, url) {
  let margin = '';
  try {
    const o = await rpc(env, 'tt_obs', { p_ids: ['BOGZ1FL663067003Q', 'BOGZ1FL893064105Q'], p_start: '1980-01-01', p_monthly: false });
    const eq = new Map((o.BOGZ1FL893064105Q || []).map(([d, v]) => [d, +v]));
    const r = (o.BOGZ1FL663067003Q || []).filter(([d]) => eq.get(d) > 0).map(([d, v]) => [d, +v, (100 * +v) / eq.get(d)]);
    const last = r[r.length - 1], peak = r.reduce((a, b) => (b[2] > a[2] ? b : a)), low = Math.round((100 * r.filter((x) => x[2] < last[2]).length) / r.length), top = Math.max(...r.map((x) => x[1]));
    if (last) margin = `<h2 id="now">How much are investors borrowing now?</h2>
<p>Customers owed their brokers $${n0(Math.round(last[1] / 1e3))} billion at the end of ${quarterLabel(last[0])}${last[1] >= top ? ', the most ever' : ''}. Set against the value of all US stocks, that is ${last[2].toFixed(2)}%${low <= 40 ? ', which is on the low side' : low >= 60 ? ', which is on the high side' : ''}: it was lower in ${low}% of quarters since 1980. The peak was ${peak[2].toFixed(2)}% in ${quarterLabel(peak[0])}.</p>
<p class="note">Federal Reserve Financial Accounts. This counts margin loans only. Options, futures and leveraged funds add borrowing that these figures do not show, just as the fund’s contracts hid most of its bets.</p>`;
  } catch (err) { margin = ''; }
  const faq = [
    ['What was Long-Term Capital Management?', 'A hedge fund started in 1994 by former Salomon Brothers bond traders, with two professors who won the Nobel Prize in economics in 1997. It bought things that looked slightly cheap, sold similar things that looked slightly expensive, and borrowed heavily because each gap was tiny.'],
    ['Why did it fail?', 'Mostly size, borrowing and no way out. When Russia defaulted in August 1998, investors everywhere wanted safety, and nearly all of the fund’s bets lost at once. It could not sell, because it was the biggest owner and everyone knew it.'],
    ['How much did investors lose?', 'After fees, $1 put in at the start had grown to $2.85 by April 1998 and was worth 23 cents by late September. Many outside investors were lucky. The fund had sent much of their money back at the end of 1997, against their wishes. The partners lost $1.9 billion of their own.'],
    ['Did taxpayers bail it out?', 'No public money was used. The New York Fed called the banks together, and fourteen of them put in about $3.65 billion for 90% of the fund. Lowenstein thinks even that encouraged later risk-taking.'],
    ['When does a broker make a margin call?', 'US rules let you borrow up to half the price of most stocks, and your own share must stay at 25% or more of the value after that. Many brokers ask for 30% to 40%, and more for risky stocks.'],
  ];
  const body = `<h1>The LTCM leverage test: can you survive being right too early?</h1>
<p class="lede">In 1998 some of the smartest people in finance lost nearly all of a $4.7 billion fund in a few months. Roger Lowenstein’s book about it is the best lesson there is on borrowed money. Many of their ideas were sound. They were not able to wait.</p>
<p>These tools put the same questions to your own account.</p>
<h2 id="fall">1. How far can prices fall before you are out?</h2>
<form data-tool="lev"><div class="controls">
${field('Your own money $', 'own', 10000, 500, 'min="0"')}${field('Borrowed $', 'loan', 8000, 500, 'min="0"')}${field('Your share must stay above, %', 'm', 30, 5, 'min="0" max="90"')}
</div><div data-out aria-live="polite"></div></form>
<p class="note">The falls are those of the S&amp;P 500 from peak to low, without dividends. Single stocks often fall much further. Interest on the loan comes on top.</p>
<h2 id="story">What borrowing did to the fund</h2>
<p>Losing money raised its leverage, because the debts stayed while its own money shrank. The fund did not choose to be at 55 times.</p>
<div class="table-wrap"><table class="playbook"><thead><tr><th>When</th><th class="num">Leverage</th><th class="num">Its own money</th><th class="num">What it owned</th></tr></thead><tbody>
<tr><th scope="row">End of 1995</th>${['28 times', '$3.6 billion', '$102 billion'].map((v) => `<td class="num">${v}</td>`).join('')}</tr>
<tr><th scope="row">Start of 1998</th>${['28 times', '$4.7 billion', 'About $130 billion'].map((v) => `<td class="num">${v}</td>`).join('')}</tr>
<tr><th scope="row">End of August 1998</th>${['55 times', '$2.3 billion', '$125 billion'].map((v) => `<td class="num">${v}</td>`).join('')}</tr>
<tr><th scope="row">September 21, 1998</th>${['Over 100 times', 'Under $1 billion', 'Over $100 billion'].map((v) => `<td class="num">${v}</td>`).join('')}</tr>
</tbody></table></div>
<p>At the last figure, a further loss of 1% would have finished it. Paying out $2.7 billion at the end of 1997 had made this worse. The bets stayed the same size with less money behind them, and leverage jumped from 18 to 28 times.</p>
<h2 id="strip">Take the borrowing out of a great return</h2>
<p>In 1995 the fund made 59% before fees, and people thought its traders were geniuses. On everything it owned, the book works out, that was a return of about 2.45%. Count the bets that were not on its balance sheet and it was probably less than 1%. The rest came from the loans. Try it on a fund, or on a house.</p>
<form data-tool="strip"><div class="controls">
${field('Return on your own money, %', 'r', 15, 1)}${field('Owned for each $1 of your own', 'l', 5, 0.1, 'min="1" max="200"')}${field('Interest on the loan, %', 'b', 6.5, 0.25, 'min="0"')}
</div><p class="mq-actions"><button type="button" class="link-btn" data-strip="15|5|6.5">A house, 20% down</button> <button type="button" class="link-btn" data-strip="8|1.5|5.5">A fund with one third debt</button> <button type="button" class="link-btn" data-strip="25|2|7">Stocks, half on margin</button></p><div class="panel" data-out aria-live="polite"></div></form>
<p class="note">A 20% down payment means you own $5 of house for each $1 of yours. Funds often give their debt as a share of what they own: one third means $1.50 for each $1. For a house, this leaves out the rent you save, taxes and repairs.</p>
<h2 id="late">Right in the end, and too late for them</h2>
<p>Each of these bets said that a gap would close. The gaps got much wider first.</p>
<div class="table-wrap"><table class="playbook fit"><thead><tr><th>The gap</th><th class="num">Before</th><th class="num">Late 1998</th></tr></thead><tbody>
${LATE.map(([a, b, c]) => `<tr><th scope="row">${a}</th><td class="num">${b}</td><td class="num">${c}</td></tr>`).join('')}
</tbody></table></div>
<p>Shell and Royal Dutch became one company in 2005 and that gap went to zero. Somebody who owned it without a loan got paid. The fund’s founder had learned his trade in 1979, when he took over a bet like this from a man who could not wait any longer. It made money, and he remembered that gaps always close. He forgot what had happened to the other man.</p>
<h2 id="surprise">2. How often does the impossible happen?</h2>
<p>The fund’s model said it should almost never lose more than $45 million in a day. On August 21, 1998 it lost $553 million, and a month later it did so again. Models like that look at how much prices moved in the past year. We ran the same kind of check on daily prices since the 1990s.</p>
<div class="table-wrap"><table><thead><tr><th>Market</th><th class="num">“Impossible” days</th><th class="num">Very large moves</th><th class="num">Bell curve expects</th><th>Biggest surprise</th></tr></thead><tbody>
${TAILS.map(([m, y, n, a, b, w]) => `<tr><td>${m}<div class="muted small">since ${y}</div></td><td class="num"><strong>${b}</strong></td><td class="num">${a}</td><td class="num">${Math.round(n * P3)}</td><td>${w}</td></tr>`).join('')}
</tbody></table></div>
<p>An “impossible” day here is a move of more than five times the usual daily swing of the past year. Very large means more than three times, and the next column shows how many of those a bell curve would give in the same number of days. It expects an impossible one about every 7,000 years. In these markets one came every one to four years.</p>
<p>Look at the dates too. Oil and the yen had their biggest surprise on the same day in 2020. Trouble arrives everywhere at once, which is the next test.</p>
<h2 id="alike">3. Are your bets really different?</h2>
<p>The fund held thousands of positions in more than twenty countries. Lowenstein’s point is that most of them were one bet: that nervous investors would calm down. Ten stocks in one industry, or a stock fund plus a crypto coin plus your employer’s shares, can be the same.</p>
<form data-tool="alike"><div class="controls">
${field('Number of bets', 'n', 10, 1, 'min="1" max="500"')}${field('Usual yearly swing of each, %', 's', 30, 5, 'min="0"')}${field('How alike in normal times (0 to 1)', 'a', 0.3, 0.1, 'min="0" max="1"')}${field('How alike in a crisis (0 to 1)', 'b', 0.8, 0.1, 'min="0" max="1"')}
</div><div data-out aria-live="polite"></div></form>
<p class="note">0 means the bets have nothing to do with each other and 1 means they always move together. Large US stocks are usually somewhere around 0.3, and much closer to 1 in a panic. These are rough guides. The bad year assumes a bell curve, so a real one can be worse.</p>
<h2 id="exit">4. Can you get out?</h2>
<p>Selling is easy until everyone wants the same door. This matters for small stocks, thinly traded funds, options and property. It can hit good investments too. People who need cash in a panic do not sell what they should. They sell what they can.</p>
<form data-tool="exit"><div class="controls">
${field('Your position $', 'pos', 50000, 1000, 'min="0"')}${field('Traded on a normal day $', 'vol', 200000, 10000, 'min="0"')}${field('Share of trading you can be, %', 'k', 10, 5, 'min="1" max="100"')}
</div><div data-out class="panel" aria-live="polite"></div></form>
<p class="note">Daily trading in dollars is the number of shares traded times the price. Being more than about a tenth of a day’s trading tends to move the price against you.</p>
<h2 id="check">5. Eight questions before you borrow</h2>
<form data-save="eg-ltcm" data-title="Before I borrow to invest" data-score="ltcm" autocomplete="off">
<div class="controls"><label>What the loan is for <input type="text" name="Investment" maxlength="60" placeholder="For example, index fund on margin"></label></div>
${CHECK.map((q) => ask(q)).join('')}
<section class="panel" id="verdict" aria-live="polite"><h3>Where it stands</h3><p data-verdict>Answer the questions above and the result appears here.</p><ul data-reasons></ul></section>
${saveBar}</form>
<h2 id="signs">Seven signs that were there a year earlier</h2>
<p>The fund still looked perfect at the end of 1997. Lowenstein’s story shows what was already wrong. Ask the same about any fund or manager you trust.</p>
<ul>
<li><strong>The easy gains were used up.</strong> Its own letter to investors said 1997 would be much weaker than 1996.</li>
<li><strong>It went into things it did not know.</strong> It bought the stocks of companies in mergers, without following the deals. A friend called it picking up nickels in front of bulldozers. In 1998 one failed deal cost $150 million in a day.</li>
<li><strong>Its bets were too big for the market.</strong> In Shell and Royal Dutch it held ten times as much as Goldman Sachs, which liked the same trade.</li>
<li><strong>It would not say what it owned.</strong> Investors, banks and even its own staff were told very little.</li>
<li><strong>People objected and nothing happened.</strong> Several partners thought the bets were too large. The two traders who made them had their way.</li>
<li><strong>The lenders had stopped asking.</strong> Banks wanted the business so much that many took no deposit at all. When losses came, there was no cushion.</li>
<li><strong>The people in charge had borrowed to own more of it.</strong> That looks like confidence. It also means they cannot afford to be careful.</li>
</ul>
${margin}
<h2 id="lessons">What to take from it</h2>
<ul>
<li><strong>Borrowing changes the question.</strong> Without debt you only have to be right in the end. With a lot of debt you have to be right every day.</li>
<li><strong>Half a cycle is not a record.</strong> The fund earned more than 40% in both 1995 and 1996. Part of that was pay for a risk that had not shown up yet.</li>
<li><strong>Do not borrow more because returns are falling.</strong> A thin bargain with more debt is a riskier thin bargain.</li>
<li><strong>Leave a way out before you need it.</strong> The time to raise cash is while people still want to give it to you.</li>
<li><strong>Losses came from few places.</strong> Two kinds of trade, on interest rate swaps and on stock market swings, lost $2.9 billion of about $4.5 billion.</li>
</ul>
<h2 id="limits">Keep in mind</h2>
<ul>
<li><strong>This is one side’s account.</strong> The partners blamed a once-in-a-century storm and rivals who traded against them. Lowenstein answers that such storms come every few years, and that in 1999 one of their key prices went even further out of line.</li>
<li><strong>It happened to them again.</strong> The founder’s next fund was built to use less debt. Its main fund <a href="https://www.cityam.com/meriwether-fails-again-his-hedge-firm-jwm-shuts-down-its-main-fund/" rel="noopener">lost 44% in the 2008 crisis and closed in 2009</a>.</li>
<li><strong>He was right about the next one.</strong> Writing in 2000, he warned that bets hidden in private contracts would come back to haunt us. In 2008 they did. Two of the banks in the room that night in 1998, Bear Stearns and Lehman Brothers, did not survive that year.</li>
<li><strong>Not all debt is like this.</strong> A fixed-rate mortgage has no margin call. What ruined the fund was debt that others could call in at the worst moment.</li>
</ul>
<p>Next: <a href="/playbooks/pabrai-bet-calculator">how big should one bet be?</a> or <a href="/playbooks/marks-market-temperature">is the market hot or cold?</a></p>
${faqHtml(faq)}
<p class="note">Sources: the book; Federal Reserve and Cboe data from FRED for the surprise table, through December 2026; <a href="https://www.finra.org/rules-guidance/rulebooks/finra-rules/4210" rel="noopener">FINRA Rule 4210</a> and Regulation T for margin rules; <a href="https://www.fool.com/investing/2022/09/14/are-you-ready-for-the-next-bull-market" rel="noopener">S&amp;P 500 declines from Yardeni Research</a>.</p>
${source(BOOK, 'The story, the fund’s figures and the lessons are from the book. The calculators, the table of surprises and the eight questions are ours. ')}`;
  return bookPage(url, { slug: 'ltcm-leverage-test', who: 'Roger Lowenstein', name: 'LTCM leverage test',
    title: 'LTCM Leverage Test: How Much Borrowing Can Your Portfolio Survive?',
    description: 'Find the fall that brings a margin call or wipes you out, check whether your bets would all lose together, and answer eight questions before you borrow, with lessons from When Genius Failed.',
    body, faq });
}
