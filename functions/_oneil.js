// /playbooks/oneil-short-selling-check — William O'Neil on selling short: when, what, and how to limit the loss, brought up to today's rules.
// Calculator "short" and the scorecard SCORE.short run in public/books.js.
import { HIST } from './_bengen.js';
import { bookPage, faqHtml, field, ask, saveBar, num } from './_books.js';

const QS = [
  ['h1', 'Is the whole market falling?', 'His first rule. When the market rises, most stocks rise with it, good or bad. When it falls, almost all of them give in sooner or later. He waits until several days of heavy selling have hit an index near its high and the rally that follows has failed.'],
  ['h2', 'Was the stock a leader of the last boom?', 'He looks for the big winners that every fund owns. When they turn, there are millions of shares to sell.'],
  ['h3', 'Did it peak at least five months ago?', 'The first fall brings in people who think it is now cheap. They have to give up before the long slide starts. Most of his examples fell apart five to seven months after the top, or later.'],
  ['h4', 'Has it tried to recover three or four times and failed?', 'A typical leader climbs back above its 50-day average several times. He sells when it drops below again on heavy volume, not while it is rising.'],
  ['h5', 'Do more than a million shares trade each day?', 'In a thinly traded stock a few buyers can push the price far up against you.'],
  ['h6', 'Would it take fewer than three days to buy back all the shares sold short?', 'Divide the shares sold short by the shares traded on an average day. If everybody wants out at once, they push the price up together. His example is five days. The limit of three days is ours.'],
  ['h7', 'Do you have a better reason than “it is too expensive”?', 'Expensive stocks become more expensive. In May 2003 a money manager said on television that he was shorting JetBlue in the mid-$30s because it was worth much less. Four months later it was above $70.'],
  ['h8', 'Have you written down the price at which you give up?', 'He decides on it before the trade, and sets it a little closer than the 8% he allows for stocks he owns.'],
  ['h9', 'Is there room to earn at least twice what you risk?', 'He takes profits at 20% to 30%. If you win twice what you lose, you can be wrong two times out of three and still come out even.'],
  ['h10', 'Could you pay the whole loss if the price doubled overnight?', 'A stop order does not help when a takeover is announced before the market opens. You then buy back at the new price.'],
];
const FALLS = [['Cisco', '2000–02', '90%'], ['Yahoo', '2000–01', '97%'], ['Broadcom', '2000–02', '96%'], ['Calpine', '2001–02', 'over 80%']];

export async function oneilShort(env, url) {
  const up = HIST.filter((h) => h[1] > 0).length, y0 = HIST[0][0], y1 = HIST[HIST.length - 1][0];
  const faq = [
    ['Can I lose more than I put in?', 'Yes. A stock you own can fall by 100% at most. A stock you sold short can rise by 100%, 200% or more, and you owe the difference. That is why the give-up price matters more here than anywhere else.'],
    ['What does it cost to hold a short position?', 'You pay a fee to borrow the shares. It is close to zero for large companies and can be over 50% a year for stocks that many people want to short. You also pay every dividend yourself. Your broker may ask for the shares back at any time.'],
    ['When does the broker ask for more money?', 'US rules want 150% of the value of the shares in your account on the first day: the money from the sale plus half as much of your own. After that it must stay at 130% or more for stocks above $16.67, and more for cheaper ones. With the minimum deposit, that point comes when the price has risen by about 15%. Many brokers ask for more.'],
    ['Is the uptick rule in the book still in force?', 'No. The old rule was dropped in 2007. Since 2010, a stock that falls 10% or more in one day may be sold short only above the best bid for the rest of that day and the next.'],
    ['Are put options safer?', 'Your loss is limited to what you paid, but a put also has an end date. You can be right about the company and still lose everything because it took a month too long. He suggests using only a small part of your money for them.'],
    ['Should I sell short at all?', 'Most people should not, and he says it is the hard side of the business. If you only want less risk in a falling market, selling part of what you own does that without borrowing anything.'],
  ];
  const body = `<h1>Should you short this stock? Work out the loss first</h1>
<p class="lede">William O’Neil, the founder of Investor’s Business Daily, wrote a short book on making money from falling stocks. Most of it is about not losing too much. Here are his rules as a checklist, with a calculator that uses today’s margin rules, because some of the book’s are out of date.</p>
<h2 id="calc">What you can win and lose</h2>
<form data-tool="short"><div class="controls">${field('You sell at, $', 'px', 50, 0.01, 'min="0"')}${field('Number of shares', 'sh', 200, 1, 'min="1"')}${field('You give up if it rises, %', 'stop', 7, 0.5, 'min="0"')}${field('You take profit if it falls, %', 'goal', 20, 1, 'min="0" max="100"')}${field('Days you hold it', 'days', 60, 5, 'min="0"')}${field('Fee to borrow, % a year', 'fee', 1, 0.5, 'min="0"')}${field('Dividends in that time, $ a share', 'div', 0, 0.05, 'min="0"')}${field('Shares sold short, million', 'si', 10, 0.1, 'min="0"')}${field('Traded on an average day, million', 'vol', 5, 0.1, 'min="0"')}</div>
<p class="quick-links">Try <button type="button" class="link-btn" data-short="50|200|7|20|60|1|0|10|5">a large company</button> <button type="button" class="link-btn" data-short="12|1000|7|20|60|60|0|30|4">a crowded small one</button></p>
<div class="panel" data-out aria-live="polite"></div></form>
<h2 id="check">His rules as ten questions</h2>
<p>One “no” is enough to leave it alone. Somebody who owns stocks can wait out a mistake. Here time works against you.</p>
<form data-save="eg-oneil" data-title="Short selling check: my answers" data-score="short" autocomplete="off"><div class="controls"><label>Company <input type="text" name="Company" maxlength="40" placeholder="Name or ticker"></label></div>${QS.map((q) => ask(q)).join('')}<section class="panel" id="verdict" aria-live="polite"><h3>Where you stand</h3><p data-verdict>Answer the questions and the result appears here.</p><ul data-reasons></ul></section>${saveBar}</form>
<h2 id="odds">Why the odds are against you</h2>
<p>Large US stocks rose in ${up} of the ${HIST.length} years from ${y0} to ${y1}. Whoever owns them is paid to wait. Whoever sells short pays to wait, and needs the bad years, which nobody announces in advance.</p>
<p>When a leader does break, it can fall further than anybody expects. These were among the most admired stocks of their day:</p>
<div class="table-wrap"><table><thead><tr><th>Stock</th><th class="num">Years</th><th class="num">Fell by</th></tr></thead><tbody>${FALLS.map(([a, b, c]) => `<tr><th scope="row">${a}</th>${num(b)}${num(c)}</tr>`).join('')}</tbody></table></div>
<p>The list is useful even if you never sell short. It is what a former favorite can do to you if you keep it because it is “already down a lot”. Shares that had halved fell by another 80%.</p>
<h2 id="charts">What his model charts show</h2>
<p>More than half of the book is charts: about 120 famous declines from 1966 to 2004, with his notes on them. They are hand-picked, so they say nothing about your odds. But three things keep coming back, and they help owners as much as sellers.</p>
<ul>
<li><strong>The last rise is a quiet one.</strong> The stock reaches a new high, or climbs back toward it, while fewer shares trade than usual. The busiest weeks are the ones in which it falls. Large funds are using the good days to sell.</li>
<li><strong>The obvious moment is a trap.</strong> On more than a dozen charts he marks the first drop below an earlier low as too early. Everybody was watching that line. The price dipped under it, jumped back and scared off the new short sellers. The long slide began weeks later.</li>
<li><strong>He takes his money at an old low.</strong> EMC fell to about $25 in the spring of 2001, just under a low from 1999. Then it rose to about $45 before it fell again.</li>
</ul>
<p>Look at the names, too. Home Depot and Nike are there for 1984, Adobe for 1987, Oracle for 1990 and Netflix for 2004. All five later rose far above the price they had fallen from. JDS Uniphase, CMGI and Krispy Kreme never got back to theirs. A chart like this is about the next few months. Whether a company is worth keeping is another question, and only its business can answer it.</p>
<h2 id="owner">If you own the stock instead</h2>
<ul><li><strong>Sell at a small loss.</strong> He cuts every loser at 7% to 8% below the price he paid. That rule fits people who buy on price moves. If you buy on value, read what <a href="/playbooks/klarman-margin-of-safety#faq">Klarman says about it</a> first.</li><li><strong>Do not buy more because it fell.</strong> The question is whether you would buy it today for the first time.</li><li><strong>Look at the whole market.</strong> Our <a href="/playbooks/marks-market-temperature">market temperature</a> page asks the questions that matter near a top.</li></ul>
${faqHtml(faq)}
<h2>Source and limits of this page</h2>
<p class="note">Based on How to Make Money Selling Stocks Short by William J. O’Neil with Gil Morales (Wiley, 2005), in our own words. His chart patterns come from hand-picked examples, and we know of no test that shows ordinary investors make money with them. Margin rules: <a href="https://www.finra.org/rules-guidance/rulebooks/finra-rules/4210" rel="noopener">FINRA Rule 4210</a> and the Federal Reserve’s Regulation T. Price limits: <a href="https://www.sec.gov/divisions/marketreg/rule201faq.htm" rel="noopener">SEC Rule 201</a>. Yearly returns are those on our <a href="/playbooks/bengen-4-percent-rule">4% rule page</a>. We are not affiliated with or endorsed by the authors or the publisher. Short selling can cost you more than you put in. Not investment advice.</p>`;
  return bookPage(url, {
    slug: 'oneil-short-selling-check', who: 'William O’Neil', name: 'Short selling check', title: 'Short Selling Calculator and Checklist: Loss, Margin Call and Borrow Cost',
    description: 'Work out what a short sale can cost before you make it: loss at your stop, margin call price, borrowing fee and days to cover. With William O’Neil’s rules as ten questions, updated to current US rules.',
    body, faq,
  });
}
