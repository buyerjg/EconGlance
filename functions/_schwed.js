// /playbooks/schwed-advice-check — Fred Schwed Jr., Where Are the Customers' Yachts?: checks to run on Wall Street advice.
import { rpc } from './_lib.js';
import { has, field, bookPage, faqHtml, source } from './_books.js';
import { isoDate, addMonths } from './_playbooks.js';

const BOOK = '<a href="https://www.wiley-vch.de/en/areas-interest/finance-economics-law/where-are-the-customers-39-yachts-978-0-471-77089-3" rel="noopener">Where Are the Customers’ Yachts? or A Good Hard Look at Wall Street</a>, by Fred Schwed Jr. (first published 1940; Wiley edition 2006)';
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
    ['Was Schwed against investing?', 'No. He worked on Wall Street through the boom of the 1920s, the crash and the Depression, and thought most of the people he met there were honest. He just did not believe they knew the future.'],
  ];
  const body = `<h1>Where are the customers’ yachts? A check for Wall Street advice</h1>
<p class="lede">Fred Schwed was a trader who lived through the 1929 crash and wrote the funniest book about it. His question still works on anyone who offers to grow your money: how do they know, and who gets paid?</p>
<p>Here are five quick checks built on his ideas. Run them before you follow a tip, a fund manager or a video.</p>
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
<p class="note">Yields are the latest from the Treasury, the FDIC and FRED, before tax. “Your savings last” assumes that yield every year and the same spending, with no allowance for rising prices. See <a href="/treasury-yields">all Treasury yields</a> or <a href="/deposit-rates">what banks pay</a>.</p>` : ''}
<h2 id="paid">4. Who gets paid if you say yes?</h2>
<p>He did not think bad advice came from bad people. It came from people who earn more when you act than when you do nothing.</p>
<div class="table-wrap"><table class="playbook"><thead><tr><th>Who earns more when</th><th>What to ask</th></tr></thead><tbody>
${PAID.map(([a, b, c]) => `<tr><th scope="row">${a}<div class="muted small">${b}</div></th><td>${c}</td></tr>`).join('')}
</tbody></table></div>
<p>Look people up before you talk: <a href="https://brokercheck.finra.org/" rel="noopener">BrokerCheck</a> for brokers and <a href="https://adviserinfo.sec.gov/" rel="noopener">adviserinfo.sec.gov</a> for advisers.</p>
<h2 id="quiz">5. Should you be speculating at all?</h2>
<p>His book has a short aptitude test for speculators. This one is ours, in the same spirit. Pick an answer to see why.</p>
<form data-tool="quiz">${QUIZ.map(([q, as, why], i) => `<fieldset class="mq"><legend>${q}</legend><div class="mq-a">${as.map(([a, ok]) => `<label><input type="radio" name="q${i}" value="${ok}"> ${a}</label>`).join('')}</div><p data-why hidden>${why}</p></fieldset>`).join('')}<p data-out class="panel" aria-live="polite">Your score appears here when you have answered all five.</p></form>
<h2 id="rules">What he would tell you</h2>
<ul>
<li><strong>“I don’t know” is a good answer.</strong> It was the one he heard least on Wall Street. Trust people more when they say it.</li>
<li><strong>The most admired stocks are the ones with the highest prices.</strong> He cites a study of the most traded stocks at four dates between 1901 and 1926. By the end of 1936 a buyer of each group had done badly. Popular and good are different questions.</li>
<li><strong>Sitting still is hard and pays well.</strong> He sold one investment after it doubled, planning to buy it back lower. It never came back down.</li>
<li><strong>If a margin call comes, do not send more money.</strong> Of the three things people do, he thought closing the position was the best. See <a href="/playbooks/ltcm-leverage-test">how far prices can fall before you get one</a>.</li>
<li><strong>Be careful with exact values.</strong> From the same facts, respectable methods valued one steel company at $17.75 or $257.50 a share. Try it yourself with <a href="/playbooks/damodaran-value-calculator">the value calculator</a>.</li>
</ul>
<h2 id="since">What has changed since 1940?</h2>
<p>A lot, and for the better. Funds must publish their costs and results, insiders must report their trades, and an index fund lets you own the whole market for almost nothing. He would have liked that, since he saw the idea of a fund as perfect and the way it was run as poor.</p>
<p>Forecasting has not improved. S&amp;P checks how many winning funds keep winning. Of the 505 US stock funds in the top quarter in 2021, <strong>not one</strong> stayed there in each of the next four years. Even coin flips would have left about two.</p>
<h2 id="limits">Keep in mind</h2>
<ul>
<li><strong>It is a book of jokes with a point.</strong> He gives few numbers, so the calculators here are ours.</li>
<li><strong>Failing the luck test does not prove someone has no skill.</strong> It means the record is too short or too incomplete to tell.</li>
<li><strong>Good advice exists.</strong> Help with taxes, saving and staying calm can be worth paying for. Advice about where prices are going rarely is.</li>
</ul>
${faqHtml(faq)}
<p class="note">Sources: the book; <a href="https://www.spglobal.com/spdji/en/documents/spiva/persistence-scorecard-year-end-2025.pdf" rel="noopener">S&amp;P US Persistence Scorecard, year-end 2025</a>; yields from the US Treasury, FDIC and FRED.</p>
${source(BOOK, 'The ideas and stories are his. The tools, the quiz and the questions to ask are ours. ')}`;
  return bookPage(url, { slug: 'schwed-advice-check', who: 'Fred Schwed Jr.', name: 'Wall Street advice check',
    title: 'Where Are the Customers’ Yachts? How to Check Wall Street Advice',
    description: 'Is that stock picker skilled or lucky? Keep score of forecasts, see what safe money pays against the income you want, and find out who gets paid, with ideas from Fred Schwed’s classic book.',
    body, faq });
}
