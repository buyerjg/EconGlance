// /playbooks/schwed-advice-check — Fred Schwed Jr., Where Are the Customers' Yachts?: checks to run on Wall Street advice.
import { rpc } from './_lib.js';
import { has, field, bookPage, faqHtml, source } from './_books.js';
import { isoDate, addMonths } from './_playbooks.js';
import { HIST } from './_bengen.js';

const BOOK = '<a href="https://www.wiley-vch.de/en/areas-interest/finance-economics-law/where-are-the-customers-39-yachts-978-0-471-77089-3" rel="noopener">Where Are the Customers’ Yachts? or A Good Hard Look at Wall Street</a>, by Fred Schwed Jr. (first published 1940; Wiley edition 2006)';
// "Sell in the boom, buy in the panic": out of stocks after a five-year gain above `up`, back in after a year-end fall of 20% or more from the peak.
function boomPlan(up) {
  const L = [1]; let v = 1, held = 1, stocks = true, peak = 1, out = 0; const trades = [];
  for (const [y, s, b] of HIST) {
    v *= 1 + (stocks ? s : b) / 100; held *= 1 + s / 100; if (!stocks) out++;
    L.push(held); peak = Math.max(peak, held);
    if (stocks && L.length > 5 && held / L[L.length - 6] - 1 >= up) { stocks = false; trades.push([y]); }
    else if (!stocks && held / peak <= 0.8) { stocks = true; trades[trades.length - 1].push(y); }
  }
  const yr = (x) => (Math.pow(x, 1 / HIST.length) - 1) * 100;
  return { plan: yr(v), hold: yr(held), out, trades };
}
const QUIZ = [ // [question, [[answer, right?]], explanation]
  ['A fair coin has come up heads five times in a row. What is the chance of heads next time?', [['Less than half', 0], ['Exactly half', 1], ['More than half', 0]], 'The coin has no memory. Neither does a stock that has gone up five days in a row.'],
  ['You own 10 shares at $100. The stock splits two for one. What do you have?', [['More money', 0], ['The same money', 1], ['Less money', 0]], 'You have 20 shares at $50. It is one pizza cut into more slices.'],
  ['Your stock falls 50%. What gain gets you back to where you started?', [['50%', 0], ['75%', 0], ['100%', 1]], 'You have half as much, so it has to double. Avoiding large losses matters more than catching every gain.'],
  ['3,000 managers pick stocks by tossing coins. How many beat the market five years running?', [['None', 0], ['About 10', 0], ['About 90', 1]], 'Half are left after each year: 1,500, 750, 375, 188, 94. Each of the 94 will have a theory about how they did it.'],
  ['The news says there were more buyers than sellers today. What does that tell you?', [['Prices should keep rising', 0], ['Nothing', 1]], 'Every share bought was sold by somebody. Prices rose, and that is all anyone knows.'],
];
const PAID = [
  ['Broker or trading app', 'You trade often, borrow on margin or use options. Many apps are also paid by the firms that fill your orders.', 'What did I pay last year in all, including interest?'],
  ['Adviser who charges a share of your money', 'You keep more money with them. Paying off your mortgage or buying a cheap fund yourself lowers their income.', 'Do you have to put my interests first at all times, and will you write that down?'],
  ['Fund company', 'The fund gets bigger, whether or not you do well.', 'What does it cost each year, and what does an index fund for the same market cost?'],
  ['Seller of annuities or insurance', 'You sign. The commission is usually built into the price.', 'What do you earn if I say yes, and what do I lose if I leave early?'],
  ['Newsletter, channel or TV guest', 'You pay attention. Bold forecasts get more of it than honest doubt.', 'Where is the full list of your past calls, with the wrong ones?'],
];

export async function schwedCheck(env, url) {
  let O = {};
  try { O = await rpc(env, 'tt_obs', { p_ids: ['DGS3MO', 'DGS10', 'HQMCB10YR', 'SNDR'], p_start: addMonths(isoDate(Date.now()), -3), p_monthly: false }); } catch (err) { O = {}; }
  const last = (id) => { const s = O[id]; return s && s.length ? +s[s.length - 1][1] : null; };
  const rates = [['Average savings account', last('SNDR')], ['3-month Treasury bill', last('DGS3MO')], ['10-year Treasury note', last('DGS10'), 1], ['High-quality corporate bonds, 10 years', last('HQMCB10YR')]].filter((x) => has(x[1]));
  const safe = rates.some((x) => x[2]) && rates.length > 1;
  const faq = [
    ['What does the title mean?', 'A visitor to New York is shown the bankers’ yachts and the brokers’ yachts, and asks where the customers’ yachts are. There were none. The people who handle the money had done better than the people whose money it was.'],
    ['How can I tell whether a stock picker has skill?', 'You need many calls, a complete record and a fair comparison with an index. A short winning run among thousands of people trying is what luck looks like. The first tool on this page shows how much of it to expect.'],
    ['Do winning fund managers keep winning?', 'Rarely. Of 505 US stock funds in the top quarter in 2021, none stayed in the top quarter in every one of the next four years, according to S&P. Of the top funds of 2015 to 2020, 12% were in the top quarter again over the next five years and 31% were in the bottom quarter.'],
    ['Where can I check a broker or adviser?', 'BrokerCheck at finra.org shows a broker’s history and complaints. The SEC’s site adviserinfo.sec.gov has advisers and their fees. Both are free. Ask for the two-page Form CRS, which must say how they are paid.'],
    ['Do short sellers cause crashes?', 'Schwed thought their effect was small. A quiet stock that nobody sells short falls about as far in a panic as a popular one that many do, he wrote. In 2008 the US banned short selling in financial stocks for two weeks. They kept falling, and economists at the New York Fed and Notre Dame found that the ban did little except make trading cost more.'],
    ['Was Schwed against investing?', 'No. He worked on Wall Street through the boom of the 1920s, the crash and the Depression, and thought most of the people he met there were honest. He just did not believe they knew the future.'],
  ];
  const lastY = HIST[HIST.length - 1][0], firstY = HIST[0][0], plans = [['Doubled', 1], ['Rose by 150%', 1.5], ['Tripled', 2]].map(([t, up]) => [t, boomPlan(up)]);
  const yearly = HIST.filter((h) => h[0] >= 1970).map((h) => [h[0], h[1], h[3]]);
  const body = `<h1>Where are the customers’ yachts? A check for Wall Street advice</h1>
<p class="lede">Fred Schwed was a trader who lived through the 1929 crash and wrote the funniest book about it. His question still works on anyone who offers to grow your money: how do they know, and who gets paid?</p>
<p>Here are seven quick checks built on his ideas. Run them before you follow a tip, a fund manager or a video.</p>
<h2 id="luck">1. Is it skill or luck?</h2>
<p>Schwed imagined 400,000 people flipping coins. After fifteen rounds about a dozen would have won every time, and people would start writing books about them. Look at the record you have been shown, then ask how many others were trying.</p>
<form data-tool="luck"><div class="controls">
${field('Calls that were right', 'k', 8, 1, 'min="0" max="200"')}${field('Out of', 'n', 10, 1, 'min="1" max="200"')}${field('How many people were trying', 'crowd', 1000, 100, 'min="1"')}${field('Chance of being right by luck, %', 'p', 50, 5, 'min="1" max="99"')}
</div><div data-out aria-live="polite"></div></form>
<p class="note">Stocks rise in more years than they fall, so “the market will go up” is right more than half the time without any skill. Raise the last box for calls like that.</p>
<h2 id="calls">2. Keep the score nobody else keeps</h2>
<p>He noticed that a baseball player has a batting average and a market expert does not. So keep one. Write down each forecast when you hear it, and mark it later. Add your own.</p>
<form data-tool="calls" autocomplete="off"><div class="controls">
<label>Who <input type="text" name="who" maxlength="40" placeholder="Name"></label><label>What they said will happen <input type="text" name="what" maxlength="160" placeholder="The S&amp;P 500 will be lower"></label><label>By when <input type="date" name="by"></label>
</div><p class="mq-actions"><button type="submit" class="btn">Add forecast</button> <span data-status role="status" class="muted"></span></p><div data-out></div></form>
<p class="note">Only write down calls that can turn out wrong. “Volatility may continue” does not count. The list stays in this browser and is not sent to us. You can also <a href="/forecast">test your own forecasts</a> on the next inflation and jobs reports.</p>
${safe ? `<h2 id="need">3. Do you need more than safe money pays?</h2>
<p>Schwed describes a cautious family with $100,000 that earned a little over 3%, and then wanted $5,500 a year for a daughter’s school. Nobody told them to spend less. Their broker simply swapped the safe bonds for riskier ones. He thought honest mistakes like this cost people far more than crooks did.</p>
<form data-tool="need" data-rates='${JSON.stringify(rates)}'><div class="controls">
${field('Your savings $', 'sav', 500000, 10000, 'min="0"')}${field('Income you want each year $', 'need', 30000, 1000, 'min="0"')}
</div><div data-out aria-live="polite"></div></form>
<p>He laughed at the opposite mistake too. After the crash many trustees put everything in the safest place they could find and earned almost nothing. That protected the trustee. It did little for the family. He liked the way the English spoke of money: not what a man is worth, but what he has a year.</p>
<p class="note">Yields are the latest from the Treasury, the FDIC and FRED, before tax. “Your savings last” assumes that yield every year and the same spending, with no allowance for rising prices. See <a href="/treasury-yields">all Treasury yields</a> or <a href="/deposit-rates">what banks pay</a>.</p>` : ''}
<h2 id="paid">4. Who gets paid if you say yes?</h2>
<p>He did not think bad advice came from bad people. It came from people who earn more when you act than when you do nothing.</p>
<div class="table-wrap"><table class="playbook"><thead><tr><th>Who earns more when</th><th>What to ask</th></tr></thead><tbody>
${PAID.map(([a, b, c]) => `<tr><th scope="row">${a}<div class="muted small">${b}</div></th><td>${c}</td></tr>`).join('')}
</tbody></table></div>
<p>Look people up before you talk: <a href="https://brokercheck.finra.org/" rel="noopener">BrokerCheck</a> for brokers and <a href="https://adviserinfo.sec.gov/" rel="noopener">adviserinfo.sec.gov</a> for advisers.</p>
<h2 id="tip">5. Somebody gave you a hot tip?</h2>
<p>Before you act on one, he said, ask what an option on the stock costs. The people who sell options are betting real money that it will not go very far. Look up the call and the put with a strike closest to today’s price. Any broker shows them.</p>
<form data-tool="tip"><div class="controls">
${field('Stock price $', 'px', 50, 1, 'min="0.01"')}${field('Call costs $', 'c', 3, 0.1, 'min="0"')}${field('Put costs $', 'q', 2.8, 0.1, 'min="0"')}${field('Days until they end', 'd', 60, 1, 'min="1" max="730"')}${field('The tip says it will rise, %', 'up', 40, 5, 'min="0"')}
</div><div class="panel" data-out aria-live="polite"></div></form>
<p class="note">A rough guide. It treats ups and downs as equally likely, and real stocks make big jumps more often than this. The market can be wrong. But you should know why you are right and it is not.</p>
<h2 id="home">6. Would you have done better staying at home?</h2>
<p>A broker he describes paid $300,000 for his seat on the exchange and earned $20,000 a year for ten years. By then the seat was worth less than $100,000. All that good work had made him nothing. So count everything you put in, not just your best trades.</p>
<form data-tool="home" data-y='${JSON.stringify(yearly)}'><div class="controls">
${field('First year', 'y', 2016, 1, `min="1970" max="${lastY}"`)}${field('Started with $', 'a', 10000, 1000, 'min="0"')}${field('Added each year $', 'add', 5000, 500, 'min="0"')}${field(`Worth at the end of ${lastY} $`, 'v', 90000, 1000, 'min="0"')}
</div><div class="panel" data-out aria-live="polite"></div></form>
<p class="note">Subtract what you took out from what you added. The index includes dividends, before tax and before the small cost of a fund. The yearly money is treated as paid in through the year.</p>
<h2 id="quiz">7. Should you be speculating at all?</h2>
<p>His book has a short aptitude test for speculators. This one is ours, in the same spirit. Pick an answer to see why.</p>
<form data-tool="quiz">${QUIZ.map(([q, as, why], i) => `<fieldset class="mq"><legend>${q}</legend><div class="mq-a">${as.map(([a, ok]) => `<label><input type="radio" name="q${i}" value="${ok}"> ${a}</label>`).join('')}</div><p data-why hidden>${why}</p></fieldset>`).join('')}<p data-out class="panel" aria-live="polite">Your score appears here when you have answered all five.</p></form>
<h2 id="boom">His plan for getting rich, tested</h2>
<p>Schwed offered one plan for free. In a boom, sell all your stocks and buy safe bonds. In the next panic, sell the bonds and buy the stocks back. He said it had worked for every generation, and that he had never met anyone who did it.</p>
<p>We tried it on every year from ${firstY} to ${lastY}. It sells after stocks have risen a lot in five years, and buys back at the end of the first year that leaves them 20% or more below their peak.</p>
<div class="table-wrap"><table class="playbook tw-4"><thead><tr><th>Sell when stocks have</th><th>The plan, a year</th><th>Just holding, a year</th><th>Years in bonds</th></tr></thead><tbody>
${plans.map(([t, x]) => `<tr><th scope="row">${t} in five years</th><td data-l="The plan, a year">${x.plan.toFixed(1)}%</td><td data-l="Just holding, a year">${x.hold.toFixed(1)}%</td><td data-l="Years in bonds">${x.out} of ${HIST.length}</td></tr>`).join('')}
</tbody></table></div>
<p>The panic takes too long to come. The first plan sold at the end of ${plans[0][1].trades[1][0]} and did not buy back until ${plans[0][1].trades[1][1]}. Only the rule that waited for stocks to triple came out ahead, and it traded ${plans[2][1].trades.length === 1 ? `once: out after ${plans[2][1].trades[0][0]}, back in after ${plans[2][1].trades[0][1]}` : `${plans[2][1].trades.length} times`}. That is one lucky call, not a system. By 1955 Schwed had seen the problem himself. His own generation, he wrote, was the exception.</p>
<h2 id="rules">What he would tell you</h2>
<ul>
<li><strong>“I don’t know” is a good answer.</strong> It was the one he heard least on Wall Street. Trust people more when they say it.</li>
<li><strong>The most admired stocks are the ones with the highest prices.</strong> He cites a study of the most traded stocks at four dates between 1901 and 1926. By the end of 1936 a buyer of each group had done badly. Popular and good are different questions.</li>
<li><strong>Sitting still is hard and pays well.</strong> He sold one investment after it doubled, planning to buy it back lower. It never came back down.</li>
<li><strong>If a margin call comes, do not send more money.</strong> Of the three things people do, he thought closing the position was the best. See <a href="/playbooks/ltcm-leverage-test">how far prices can fall before you get one</a>.</li>
<li><strong>Be careful with exact values.</strong> From the same facts, respectable methods valued one steel company at $17.75 or $257.50 a share. Try it yourself with <a href="/playbooks/damodaran-value-calculator">the value calculator</a>.</li>
<li><strong>Say “it has gone up,” not “it is going up.”</strong> A golf ball in the air keeps going for a while. A price does not have to.</li>
<li><strong>Look up the price before you buy.</strong> A dealer sold a man bank shares at $760 while others sold them at $730. He explained that his firm went by value, not price. Today this happens with bonds and private funds. FINRA shows <a href="https://www.finra.org/finra-data/fixed-income" rel="noopener">what a bond last traded for</a>.</li>
<li><strong>Put some money where you cannot reach it on a bad day.</strong> In 1929 a customer with $7.5 million gave his wife $1.5 million in bonds and told her never to hand them back, whatever he said. Six months later he talked her into it, and lost that too.</li>
<li><strong>Cash is not an illness.</strong> He joked that some customers had a fear of holding any. Whenever the market went broke, so did they.</li>
</ul>
<h2 id="wrong">Where he was wrong</h2>
<ul>
<li><strong>Funds.</strong> In 1940 he made fun of them. In the 1955 edition he admitted that they had gone up ever since.</li>
<li><strong>Margin calls.</strong> By 1955 people told him they were a thing of the past. They are not. Brokers still sell your shares when the loan gets too big.</li>
<li><strong>His own money.</strong> He left Wall Street soon after Pearl Harbor. Stocks then rose almost without a break until he wrote the new introduction in 1955. He had sold whenever he had a profit, and he wished he had just sat on them.</li>
</ul>
<h2 id="since">What has changed since 1940?</h2>
<p>A lot, and for the better. Funds must publish their costs and results, insiders must report their trades, and an index fund lets you own the whole market for almost nothing. He would have liked that, since he thought the idea of a fund was close to perfect and the way it was run was poor.</p>
<p>Forecasting has not improved. S&amp;P checks how many winning funds keep winning. Of the 505 US stock funds in the top quarter in 2021, <strong>not one</strong> stayed there in each of the next four years. Even coin flips would have left about two.</p>
<h2 id="limits">Keep in mind</h2>
<ul>
<li><strong>It is a book of jokes with a point.</strong> He gives few numbers, so the calculators here are ours.</li>
<li><strong>Failing the luck test does not prove someone has no skill.</strong> It means the record is too short or too incomplete to tell.</li>
<li><strong>Good advice exists.</strong> Help with taxes, saving and staying calm can be worth paying for. Advice about where prices are going rarely is.</li>
</ul>
${faqHtml(faq)}
<p class="note">Sources: the book; <a href="https://www.spglobal.com/spdji/en/documents/spiva/persistence-scorecard-year-end-2025.pdf" rel="noopener">S&amp;P US Persistence Scorecard, year-end 2025</a>; <a href="https://www.newyorkfed.org/research/current_issues/ci18-5.pdf" rel="noopener">New York Fed on the 2008 ban</a>; yearly returns of stocks, bonds and bills from <a href="https://pages.stern.nyu.edu/~adamodar/New_Home_Page/datafile/histretSP.html" rel="noopener">Aswath Damodaran</a>; yields from the US Treasury, FDIC and FRED.</p>
${source(BOOK, 'The ideas and stories are his. The tools, the quiz and the questions to ask are ours. ')}`;
  return bookPage(url, { slug: 'schwed-advice-check', who: 'Fred Schwed Jr.', name: 'Wall Street advice check',
    title: 'Where Are the Customers’ Yachts? How to Check Wall Street Advice',
    description: 'Is that stock picker skilled or lucky? Keep score of forecasts, see what safe money pays against the income you want, and find out who gets paid, with ideas from Fred Schwed’s classic book.',
    body, faq });
}
