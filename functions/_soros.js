// /playbooks/soros-boom-bust-test — George Soros on reflexivity: when a rising share price improves the business itself, and what happens when
// it turns. Calculators "premium" and "deal" and the scorecard SCORE.boom run in public/books.js.
import { bookPage, faqHtml, field, ask, saveBar } from './_books.js';

const QS = [
  ['b1', 'Does the high price itself help the business?', 'It can sell new shares, borrow against them, buy other companies with them or hire people for them. This is the question that matters. If the answer is no, what follows is an ordinary rise and fall.'],
  ['b2', 'Is there a real trend underneath?', 'Something that grew before the price did, such as a new product or a change in the law. Most booms begin with one.'],
  ['b3', 'Has it been through a serious fall and come back stronger?', 'Surviving a test is what turns interest into belief.'],
  ['b4', 'Do people shrug off bad results?', 'By now a weak quarter no longer hurts the price. Expectations have run ahead of the business.'],
  ['b5', 'Are others copying the idea?', 'New companies appear with the same plan, and there are more new shares every month.'],
  ['b6', 'Does it need ever larger deals or more new money to keep growing?', 'What moved the numbers when it was small no longer does.'],
  ['b7', 'Does the price fall now although the news is still good?', 'The bias has been noticed. Those who know best are often the first to leave.'],
  ['b8', 'Has it become hard to sell new shares or renew loans?', 'Then the machine runs backwards. The lower price hurts the business, and that hurts the price.'],
];
const CASES = [
  ['Conglomerates, 1960s', 'Companies with a high P/E paid for others with their own shares. Profit per share rose with every deal, and the P/E rose with it', 'The deals had to get larger each time. When one of them reached for a big New York bank and failed, prices turned, and the hidden problems came out'],
  ['Mortgage trusts, 1970–74', 'They sold new shares for more than their assets were worth, so the assets behind each old share grew', 'So many new trusts were founded that they lent to anybody. Most went broke'],
  ['Internet and telecom, 1998–2001', 'Investors paid for growing sales instead of profit, and the companies paid their bills by selling more shares', 'Phone companies had to pay huge sums for new mobile licenses to justify their share prices. The high price stopped bringing cash in and began to cost cash. Enron had backed the debts of its partnerships with its own stock, so its fall uncovered them'],
  ['Companies that own bitcoin, 2024–26', 'The same machine as the trusts. In 2024 the best known one was priced at more than twice its coins, and nearly 200 companies did the same', 'By late 2025 at least 37 of the 100 largest were worth less than their coins. In June 2026 the leader slipped below that line too'],
];
const DIARY = [
  ['Oil would collapse', 'It did, from $28 to $11 in a year', 'up'],
  ['The dollar would fall', 'It did, though he nearly sold two weeks too early', 'up'],
  ['A recession', 'It never came', 'down'],
  ['A collapse of the banking system', 'It never came', 'down'],
  ['A US tax on imported oil', 'It never came', 'down'],
  ['“The bull market of a lifetime” is over, he wrote in October 1986', 'It took off again in January', 'down'],
  ['The next crash would start in Japan', 'In October 1987 New York fell 22% in a day. Japan’s turn came two years later', 'down'],
];
const NOTE = [
  ['My idea in one sentence', 'My idea in one sentence'],
  ['What most people believe that I think is wrong', 'What do most people believe that I think is wrong?'],
  ['The weak point of my idea', 'What is the weak point of my idea? If you cannot name one, you have not looked.'],
  ['What would show that I am wrong', 'What would show that I am wrong? A price, a number in the next report or a date.'],
  ['What I will do then', 'What will I do then?'],
];

export async function sorosBoom(env, url) {
  const faq = [
    ['What does reflexivity mean?', 'That the price of something can change what it is worth. We usually assume that a stock follows the company. Soros says that it also works the other way, because a company with an expensive stock can raise money cheaply, buy rivals and attract staff. The belief makes itself true for a while.'],
    ['Does this happen to every stock?', 'No. Most of the time the effect is too small to matter, and he says so himself. Look for companies that sell many new shares, buy others with their shares or depend on loans. Funds that pay out all their income, such as real estate trusts, are the classic case because they can only grow with new money.'],
    ['Can it tell me when a boom will end?', 'No. He writes that the turning point cannot be known until it has happened. He thought the end had come in 1982 and was wrong by years. The questions tell you what a boom depends on, not how long it lasts.'],
    ['Why are crashes faster than booms?', 'Because of loans. While prices rise, lenders accept the higher value as security and lend more, which lifts prices again. That takes years. When prices fall, the loans are called at once, and everybody has to sell together.'],
    ['Should I bet against a boom once I see through it?', 'He tried that with internet stocks and lost money, because he was too early. He also expected Japan’s market to crack in 1987, when a phone company there sold at 270 times its profit. He was right about the price and more than two years early. Trends are right most of the time and wrong at the turn, so he preferred to ride a boom and leave when it stopped working.'],
    ['What about stop orders and portfolio insurance?', 'They limit the loss of one person, and that works as long as few people use them. When everybody has the same plan, they all sell at the same moment. He names this as one reason why the crash of October 1987 was so deep.'],
    ['Is a premium over assets always a bad sign?', 'No. A company that earns more on its assets than others can be worth more than they cost. The danger is a premium that exists only because the company can sell shares at a premium.'],
  ];
  const body = `<h1>Boom or bust? Test whether the price is feeding the business</h1>
<p class="lede">We are used to thinking that a stock goes up because the company does well. George Soros made part of his fortune by looking for cases where it works the other way around: the company does well because its stock goes up. Such a boom can run for years, and it depends on one thing. The price must not fall.</p>
<h2 id="shares">The machine that sells its own shares</h2>
<p>In February 1970 he explained it to investors with a trust that owns $10 of assets per share and earns 12% on them. If it doubles its assets by selling half as many new shares at $20, the old owners suddenly have $13.33 of assets and more profit per share, although nobody has worked any better. Now try a price below $10.</p>
<form data-tool="premium"><div class="controls">${field('Assets per share, $', 'a', 10, 0.01, 'min="0"')}${field('Share price, $', 'px', 20, 0.01, 'min="0"')}${field('New shares per round, % of the old', 's', 50, 5, 'min="0"')}${field('It earns on its assets, %', 'r', 12, 0.5)}${field('Rounds', 'n', 1, 1, 'min="1" max="10"')}</div>
<p class="quick-links">Try <button type="button" class="link-btn" data-premium="10|20|50|12|1">his trust</button> <button type="button" class="link-btn" data-premium="10|8|50|12|1">the same trust at $8</button> <button type="button" class="link-btn" data-premium="100|200|20|0|3">a company that only holds coins, at twice their value</button> <button type="button" class="link-btn" data-premium="100|90|20|0|3">the same one at 0.9 times</button></p>
<div class="panel" data-out aria-live="polite"></div></form>
<h2 id="deals">The machine that buys other companies</h2>
<p>A company with a high P/E pays with its own shares for companies with a low one. Profit per share jumps, the market sees growth and pays an even higher P/E. Take the deals away and there is no growth at all.</p>
<form data-tool="deal"><div class="controls">${field('P/E of the buyer', 'p1', 20, 1, 'min="0"')}${field('P/E of what it buys', 'p2', 10, 1, 'min="0"')}${field('New shares it issues, % of the old', 's', 100, 5, 'min="0"')}</div><div class="panel" data-out aria-live="polite"></div></form>
<p>When you read that profit per share grew 20%, look at how many shares there are and what was bought. Our <a href="/playbooks/outsiders-ceo-scorecard">CEO scorecard</a> shows both for any US company, and <a href="/playbooks/schilit-red-flags">accounting signs</a> tells you if takeovers cost more than the company earns.</p>
<h2 id="stage">Where are you in the boom?</h2>
<p>The questions follow the order in which he saw it happen. Here “yes” is not good or bad. The last yes tells you how far it has gone.</p>
<form data-save="eg-soros" data-title="Boom test: my answers" data-score="boom" autocomplete="off"><div class="controls"><label>Stock or market <input type="text" name="Stock or market" maxlength="40" placeholder="Name"></label></div>${QS.map((q) => ask(q)).join('')}<section class="panel" id="verdict" aria-live="polite"><h3>Where you stand</h3><p data-verdict>Answer the questions and the result appears here.</p><ul data-reasons hidden></ul></section>${saveBar}</form>
<h2 id="cases">Four times the same machine</h2>
<div class="table-wrap"><table class="playbook"><thead><tr><th>When</th><th>How it worked and how it ended</th></tr></thead><tbody>${CASES.map((c) => `<tr><th scope="row">${c[0]}</th><td>${c[1]}.<div class="muted">${c[2]}.</div></td></tr>`).join('')}</tbody></table></div>
<p>His report on the trusts became part of the story. It was copied so often that the shares nearly doubled in about a month, new trusts rushed to the market, and prices fell back just as fast. The real boom came later. He sold with a good profit, returned years afterwards when the bad loans showed up, and earned more on the way down.</p>
<h2 id="diary">He was wrong most of the time. How did he make money?</h2>
<p>In August 1985 he began to write down what he expected and what he did about it, and he published all of it. Here is how his forecasts did.</p>
<div class="table-wrap"><table class="playbook"><thead><tr><th>He expected</th><th>What happened</th></tr></thead><tbody>${DIARY.map((c) => `<tr><th scope="row">${c[0]}</th><td><span class="pill ${c[2]}">${c[2] === 'up' ? 'Right' : 'Wrong'}</span> ${c[1]}.</td></tr>`).join('')}</tbody></table></div>
<p>In the first eleven months his fund gained 126% while the S&amp;P 500 rose 27%. In the five months that followed it lost 2%. He called his own forecasts of the economy dismal. What worked was the way he treated them. An idea was a draft. He put money on it, watched what the market did, and crossed it out when it did not fit.</p>
<p>From early 1969 to the end of 1986 every $1,000 in the fund grew to about $235,000, or 35% a year. One year was bad: it lost 23% in 1981. These were his rules for staying alive:</p>
<ul><li><strong>He risked profits, not savings.</strong> After a good run he let it swing. After losses he made everything smaller. Apart from 1981 the fund never fell more than 20% from its peak.</li><li><strong>No single market got more than the whole fund was worth.</strong> He set that limit himself, because he was allowed to borrow far more.</li><li><strong>If the pattern broke, he cut the position in half</strong> and thought again.</li><li><strong>He distrusted ideas without a weak point.</strong> Every idea has one. As long as he knew what it was, he knew when to leave.</li></ul>
<h2 id="half">Start small and add when it works</h2>
<p>If he liked an idea, he bought a little at once and did the homework afterwards. If it turned out to be wrong, he was out with a small loss. If it held up, he bought more, even at a higher price. Here is what that costs and what it saves.</p>
<form data-tool="probe"><div class="controls">${field('Full position, $', 'a', 10000, 500, 'min="0"')}${field('First part, %', 'h', 40, 5, 'min="1" max="100"')}${field('Out if it falls, %', 'd', 10, 1, 'min="0"')}${field('Buy the rest after a rise of, %', 'u', 8, 1, 'min="0"')}${field('If right, it rises, %', 'g', 40, 5, 'min="0"')}</div><div class="panel" data-out aria-live="polite"></div></form>
<h2 id="note">Write the idea down before you buy</h2>
<p>He found that writing made him sharper, because a clear sentence can be proved wrong. Fill this in once for each purchase and read it again when the price has moved.</p>
<form data-save="eg-soros-note" data-title="My idea and its weak point" autocomplete="off"><div class="mq-notes"><label>Stock <input type="text" name="Stock" maxlength="40" placeholder="Name or ticker"></label>${NOTE.map(([n, q]) => `<label>${q} <textarea name="${n}" rows="2" maxlength="500"></textarea></label>`).join('')}</div>${saveBar}</form>
<h2 id="use">How to use this if you do not trade</h2>
<ul><li><strong>Find out what growth depends on.</strong> If it needs a high share price, value the company as if it could never sell another share.</li><li><strong>Look for the flaw.</strong> Every boom rests on one thing that people misunderstand. In the first two cases above, they took growth per share for skill.</li><li><strong>Do not own it with borrowed money.</strong> The <a href="/playbooks/ltcm-leverage-test">leverage test</a> shows how far it can fall before you are out.</li><li><strong>It also works in reverse.</strong> When nobody wants to give an industry money, the companies that can live without it have less competition. That is where some of the best purchases come from.</li></ul>
${faqHtml(faq)}
<h2>Source and limits of this page</h2>
<p class="note">Based on The Alchemy of Finance by George Soros (first published in 1987; Wiley edition of 2003), in our own words. The diary runs from August 1985 to November 1986. The last forecast in the table is from the chapter on the crash of 1987. The case of the companies that own bitcoin is ours, not his. Figures: <a href="https://finance.yahoo.com/news/bitcoin-treasury-slump-deepens-40-212654322.html" rel="noopener">DL News on discounts among the 100 largest</a>, <a href="https://www.theblock.co/post/406438/strategy-loses-bitcoin-premium-enterprise-mnav-dips-below-1" rel="noopener">The Block on Strategy, June 26, 2026</a>. The calculators leave out fees, taxes and debt. We are not affiliated with or endorsed by the author or the publisher. Not investment advice.</p>`;
  return bookPage(url, {
    slug: 'soros-boom-bust-test', who: 'George Soros', name: 'Boom and bust test', title: 'Boom and Bust Test: Is a High Share Price Feeding the Business?',
    description: 'George Soros looked for booms in which a rising share price improves the company itself. Two calculators show how selling shares above asset value and buying companies with a high P/E create growth, and eight questions show how far a boom has gone. With his diary: what he got wrong and how he still made money.',
    body, faq,
  });
}
