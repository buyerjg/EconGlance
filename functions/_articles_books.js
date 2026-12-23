// Articles that take one claim from an investing book and check it against data on this site. Our own words and our own sums.
// Figures are frozen at the date of publication: yearly returns from HIST in _bengen.js, ratio and dividends from Fed series,
// company tests from functions/_quality.js run on the files of December 23, 2026.
const FIVE = 'https://www.berkshirehathaway.com/letters/2017ltr.pdf';

export const BOOK_ARTICLES = [
  {
    slug: 'did-buffett-market-forecasts-come-true',
    date: '2026-12-23',
    title: 'Did Warren Buffett’s market predictions come true? We checked five',
    dek: 'Two sums, one bet, one newspaper column and a guess about the year 2117. We checked each against what stocks really paid, then ran his method for every year since 1971.',
    tags: ['Investing', 'Warren Buffett', 'Markets'],
    live: [
      ['DGS10', 'What a safe investment pays for ten years. He compared stocks with this first.'],
      ['GDP', 'Growth of the whole economy before inflation, the second part of his sum.'],
    ],
    html: `
<p>Warren Buffett, who died on December 1, liked to say that he had no idea what stocks would do next month or next year. He meant it. But at least five times he said in public what he expected over a longer stretch, and four of those can be graded by now.</p>

<h2>The scorecard</h2>
<div class="table-wrap"><table class="playbook"><thead><tr><th>What he said</th><th>What happened</th></tr></thead><tbody>
<tr><th scope="row">November 1999: about 6% a year for 17 years</th><td><strong>Too high.</strong> The S&amp;P 500 paid 4.5% a year from 2000 to 2016, dividends included.</td></tr>
<tr><th scope="row">December 2001: about 7% a year for the next 10 to 20 years</th><td><strong>Too high, then too low.</strong> 2.9% a year over ten years, 9.4% over twenty.</td></tr>
<tr><th scope="row">December 2007: an index fund will beat a group of hedge funds over ten years</th><td><strong>Right.</strong> <a href="${FIVE}" rel="noopener">8.5% a year against an average of 2.4%</a>.</td></tr>
<tr><th scope="row">October 2008: he is buying American stocks</th><td><strong>Right, and early.</strong> The index <a href="https://www.cnbc.com/2009/02/17/has-warren-buffett-been-buying-american-for-berkshire-hathaway-we-find-out-today.html" rel="noopener">fell another 20% in five weeks</a>. The ten years from 2009 paid 13.0% a year.</td></tr>
<tr><th scope="row">September 2017: <a href="https://www.cbsnews.com/news/warren-buffet-dow-1-million-in-100-years" rel="noopener">the Dow will pass 1 million within 100 years</a></th><td><strong>Open.</strong> It sounds bold and needs only 3.9% a year.</td></tr>
</tbody></table></div>
<p>The first two came with a sum that anyone can copy. So we did.</p>

<h2>The sum</h2>
<p>Over a long time, he argued, stocks can pay you three things: the dividends, the growth of the companies, and any change in the price people are willing to pay for a dollar of profit. The third can go either way and cannot go on forever. So he left it out, used the growth of the whole economy for the second, and took off about one point a year for what investors lose to fees and trading.</p>
<p>In 1999 that gave him 6%. A survey at the time found that experienced investors expected 13% a year and new ones 23%. If you had put $100,000 into the index at the end of 1999 and believed him, you would have hoped for about $270,000 by 2016. You got about $211,000, before any fees. The new investors in the survey were waiting for more than $3 million.</p>

<h2>What if he had done it every year?</h2>
<p>We ran the sum at the end of every year from 1971 to 2015: dividends, plus the growth of the economy over the 20 years before, minus one point. Then we looked at what the S&amp;P 500 paid over the next ten years.</p>
<div class="table-wrap"><table><thead><tr><th>End of</th><th class="num">The sum said</th><th class="num">Next ten years</th></tr></thead><tbody>
${[[1974, 10.0, 14.6], [1981, 12.3, 17.4], [1988, 11.2, 19.0], [1995, 9.5, 9.0], [1999, 7.1, -1.0], [2001, 7.1, 2.9], [2008, 8.6, 13.0], [2015, 6.2, 14.7]].map(([y, a, b]) => `<tr><th scope="row">${y}</th><td class="num">${a.toFixed(1)}%</td><td class="num">${b < 0 ? '−' : ''}${Math.abs(b).toFixed(1)}%</td></tr>`).join('')}</tbody></table></div>
<p>On average it missed by 4 points a year, in one direction or the other. Stocks did better than the sum in 33 of the 45 cases. Over 20 years the average miss shrank to 2.7 points. That is still a lot. At 6% a year, money triples in 19 years. At 8.7%, it takes 13.</p>
<p>So the sum does not tell you what you will get. It tells you what you would get if nobody changed their mind about what stocks are worth, and people always do.</p>

<h2>His other tool did better, but only on one side</h2>
<p>In the 2001 essay he also offered a quick check: the value of all US stocks divided by the size of the economy, now called the <a href="/playbooks/buffett-indicator">Buffett Indicator</a>. We sorted all year-ends from 1951 to 2015 by that ratio, from cheap to expensive.</p>
<div class="table-wrap"><table><thead><tr><th>Ratio</th><th class="num">Worst</th><th class="num">Middle</th><th class="num">Best</th></tr></thead><tbody>
${[['35–47%', 13.6, 15.6, 19.0], ['48–68%', 6.7, 11.6, 18.0], ['68–90%', 1.3, 6.8, 13.0], ['93–155%', -1.4, 7.6, 16.4]].map(([r, ...v]) => `<tr><th scope="row">${r}</th>${v.map((x) => `<td class="num">${x < 0 ? '−' : ''}${Math.abs(x).toFixed(1)}%</td>`).join('')}</tr>`).join('')}</tbody></table></div>
<p>Yearly return of the S&amp;P 500 over the following ten years. When stocks were cheap, the answer was clear: not one of those ten-year stretches paid less than 13.6% a year. When stocks were expensive, almost anything could follow, from a lost decade to more than 16% a year. The indicator was much better at telling people when to be brave than when to be afraid.</p>
<p>There is a catch. Ten-year periods overlap, and 13 of the 16 cheapest years lie between 1974 and 1988. That is mostly one lucky era, so do not read it as a law.</p>

<h2>What the sum says today</h2>
<p>Dividends are 1.8% of the market’s value. The economy has grown 4.4% a year over the past 20 years. Take off one point and you get about <strong>5% a year</strong>, the same as a 10-year Treasury pays, with the government as the borrower. In November 1999 the two numbers were also equal, at about 6%. Bonds won that round. From 2000 to 2016 they returned 5.4% a year, and stocks 4.5%.</p>
<p>The indicator stands at 255%. The highest reading in our table is 155%, so history has nothing to say about what comes after a number like this one.</p>

<h2>What to do with it</h2>
<ul>
<li><strong>Plan with 5%, not 10%.</strong> If more comes, you can retire earlier. The <a href="/calculators/retirement">retirement calculator</a> lets you try both.</li>
<li><strong>Do not sell because of it.</strong> At the end of 2015 it promised 6% a year. Stocks then paid 14.7%.</li>
<li><strong>Get rid of the one point.</strong> The only part of his sum you control is the cost. The <a href="/playbooks/bogle-cost-calculator">cost calculator</a> shows what it adds up to.</li>
<li><strong>Remember which forecast he put money on.</strong> It was not a number for the market. It was that most people would do better with a cheap index fund, and it is the one he won most clearly.</li>
</ul>
<p class="note">His two forecasts are from Fortune, November 22, 1999 and December 10, 2001, reprinted in Tap Dancing to Work by Carol Loomis. Yearly stock returns come from the table on our <a href="/playbooks/bengen-4-percent-rule">4% rule page</a>. The ratio and dividends cover US nonfinancial companies and come from the Federal Reserve, GDP from the Bureau of Economic Analysis. His own ratio counted every listed company and was a little higher. For information only, not investment advice.</p>`,
    links: [['/playbooks/buffett-indicator', 'The Buffett Indicator, live'], ['/playbooks/bengen-4-percent-rule', 'Stock returns since 1928'], ['/playbooks/marks-market-temperature', 'The market temperature'], ['/treasury-yields', 'Treasury yields today']],
  },
  {
    slug: 'companies-that-pass-buffett-tests',
    date: '2026-12-23',
    title: 'Only 71 US companies pass our six Buffett tests. What they have in common',
    dek: 'Nearly a third make things like pumps, pipes and motors. We ran ten years of SEC filings through the tests. Here is who passed, who failed by one, and how Berkshire’s own stocks scored.',
    tags: ['Investing', 'Warren Buffett', 'Stocks'],
    html: `
<p>Ask people what a Buffett stock is and they say Coca-Cola. It does pass our tests. So do Apple and Moody’s. But most of the companies that pass are names you rarely see in the news, and many of them make things that sit inside walls and machines.</p>

<h2>The six tests</h2>
<p>Buffett never published a checklist. The questions come from Robert Hagstrom, who has written about him since 1994. The cut-offs are ours, so that a computer can check them.</p>
<div class="table-wrap"><table class="playbook"><thead><tr><th>Test</th><th class="num">Pass</th></tr></thead><tbody>
${[['A dollar kept became more than a dollar of market value', 73], ['Owner earnings have grown', 65], ['No loss in at least eight years', 48], ['Debt could be repaid from four years of profit', 38], ['Return on equity of 15% or more', 37], ['Net margin of 10% or more, and margins have held', 34]].map(([a, b]) => `<tr><th scope="row">${a}</th><td class="num">${b}%</td></tr>`).join('')}</tbody></table></div>
<p>Each test alone is easy enough. A third to three quarters of the companies with enough data pass it. All six together are another matter. Of the 576 companies we could run through every test, 74 passed. Three of those have no recent price in our data, which leaves the 71 on the <a href="/playbooks/buffett-stock-test#list">live list</a>.</p>

<h2>What the 71 do for a living</h2>
<ul>
<li><strong>21 make machinery, parts and building products.</strong> IDEX makes pumps, Lincoln Electric welding equipment, Donaldson filters, Simpson steel connectors for wooden houses, Watts valves.</li>
<li><strong>9 are in health care,</strong> such as Johnson &amp; Johnson, Abbott, ResMed and IDEXX, which makes lab tests for pets.</li>
<li><strong>12 sell software or chip technology,</strong> from Microsoft and Intuit to KLA.</li>
<li><strong>Only a handful sell the everyday brands</strong> people connect with him: Coca-Cola, Procter &amp; Gamble, and in a wider sense Apple.</li>
</ul>
<p>The first group is the surprise, and it makes sense. A valve costs little compared with the building it goes into, and the engineer who specified it last time will specify it again. Nobody saves money by trying a cheaper one. That is the same protection a famous drink has, without the advertising.</p>

<h2>Who failed by one</h2>
<p>Exactly 100 companies pass five of the six. Half of them fail on margins, and that says as much about the test as about them.</p>
<ul>
<li><strong>Costco and TJX</strong> pass everything except the 10% net margin. Costco keeps less than 3 cents of each dollar it sells, on purpose. Low prices are its protection. A test that looks for high margins will always miss a company like that.</li>
<li><strong>Meta</strong> earns 30 cents on the dollar but fails because its operating margin was higher ten years ago.</li>
<li><strong>IBM, Merck and Sherwin-Williams</strong> have too much debt for the test.</li>
<li><strong>Tesla, Micron and Exxon Mobil</strong> had years with a loss.</li>
<li><strong>Salesforce</strong> earns too little on its equity.</li>
</ul>

<h2>How Berkshire’s own stocks score</h2>
<p>We ran the same tests on the ten largest holdings in Berkshire’s <a href="/investor/berkshire-hathaway">latest filing</a>, for September 30, 2026. Debt cannot be judged for banks and insurers, and some filings lack a figure we need. The second number is how many tests we could run.</p>
<div class="table-wrap"><table><thead><tr><th>Company</th><th class="num">Value</th><th class="num">Passed</th></tr></thead><tbody>
${[['Apple', 75.9, '6 of 6'], ['American Express', 46.1, '5 of 5'], ['Alphabet', 36.4, '5 of 5'], ['Coca-Cola', 34.4, '6 of 6'], ['Bank of America', 24.8, '3 of 4'], ['Chevron', 17.2, '3 of 6'], ['Occidental', 14.7, '3 of 5'], ['Moody’s', 11.2, '6 of 6'], ['Chubb', 11.1, '3 of 4'], ['Kraft Heinz', 7.4, '0 of 5']].map(([a, b, c]) => `<tr><th scope="row">${a}</th><td class="num">$${b.toFixed(1)}B</td><td class="num">${c}</td></tr>`).join('')}</tbody></table></div>
<p>The four largest pass everything we could test. The oil companies do not, because oil has bad years and no company sets its price. And Kraft Heinz fails every test. Buffett said in 2019 that Berkshire had <a href="https://www.cnbc.com/2019/02/25/buffett-says-berkshire-hathaway-overpaid-for-kraft-following-last-weeks-stock-plunge.html" rel="noopener">paid too much for Kraft</a>. A famous owner is no substitute for looking at the accounts.</p>

<h2>Good is not the same as cheap</h2>
<p>The typical company on the list costs about 27 times last year’s profit. For every $100 of market value, owners earned $3.70 in an average recent year. A 10-year Treasury pays about $5 with no risk, so buyers of the typical name are counting on years of growth.</p>
<p>In 19 of the 71, owner earnings alone beat the Treasury. The highest are Lululemon with 12.4%, Genpact with 10.3% and PayPal with 9.5%. (Ball shows 11.8%, but that includes the one-time gain from selling its space business in 2024.) A number like that is a warning as well as an invitation. The market expects these companies to earn less in the future. Eight of the 19 sell software, data, payments or office services, among them Accenture, Adobe, Intuit and FactSet. Whether artificial intelligence will take that work is a question no filing can answer, and it is the one to think about before you call them bargains.</p>

<h2>How to use a list like this</h2>
<ol>
<li>Cross out every company you could not explain to a friend. For most of us that leaves ten or fifteen.</li>
<li>Read the last annual report of one of them. Look for the reason customers stay.</li>
<li>Decide what you would pay, with growth you are sure of. The <a href="/playbooks/buffett-stock-test#value">owner earnings calculator</a> does the sum.</li>
<li>If the price is higher, write it down and wait. Most of the time the price is higher.</li>
</ol>
<p>And do not take the 71 as a portfolio. The tests look back ten years, so everything on the list has already done well. We do not know which of them will still pass in 2036. Some will not.</p>
<p class="note">Figures from annual reports filed with the SEC, processed on December 23, 2026, and prices for September 30, 2026. The live list changes as new reports come in, so its numbers will drift away from the ones here. Tests based on The Warren Buffett Way by Robert G. Hagstrom (Wiley, 2024). We are not affiliated with Berkshire Hathaway or the author. A list of companies that pass a test is not a recommendation to buy them. Not investment advice.</p>`,
    links: [['/playbooks/buffett-stock-test', 'Test any company'], ['/investor/berkshire-hathaway', 'Berkshire Hathaway’s portfolio'], ['/playbooks/greenwald-earnings-power-value', 'What a company is worth without growth'], ['/playbooks/munger-stock-screen', 'The Munger stock screen']],
  },
  {
    slug: 'does-the-magic-formula-still-work',
    date: '2026-12-23',
    title: 'Does Greenblatt’s magic formula still work? What later tests found',
    dek: 'The book promised 30.8% a year. Four outside tests, one experiment of our own and a group of investors who beat themselves show what is left of it.',
    tags: ['Investing', 'Joel Greenblatt', 'Stocks'],
    html: `
<p>In 2005 the hedge fund manager Joel Greenblatt published a small book with a big promise. Rank all companies by two numbers, buy the best 30, replace them after a year. From 1988 to 2004, he wrote, that would have made 30.8% a year while the S&amp;P 500 made 12.4%. He called it the magic formula, and he gave it away.</p>
<p>That was 21 years ago. Since then other people have tried it.</p>

<h2>The recipe</h2>
<p>The first number is the return on capital: operating profit compared with the plant and working capital needed to make it. It finds good businesses. The second is the earnings yield: the same profit compared with the price of the whole company, debt included. It finds cheap ones. Add the two ranks and take the companies with the lowest total. Our <a href="/playbooks/greenblatt-magic-formula">live ranking</a> does this for 848 companies worth $1 billion or more.</p>

<h2>What other people got</h2>
<div class="table-wrap"><table class="playbook"><thead><tr><th>Who and when</th><th>Result</th></tr></thead><tbody>
<tr><th scope="row">Greenblatt, 1988–2004</th><td>30.8% a year against 12.4% for the S&amp;P 500</td></tr>
<tr><th scope="row">Greenblatt’s update, 1988–2009</th><td>23.8% against 9.5%</td></tr>
<tr><th scope="row"><a href="https://alphaarchitect.com/2011/06/909/" rel="noopener">Wesley Gray</a>, 2011, larger companies</th><td>13.8%. Better than the market, and less than half of the book’s number. Adding small companies helped, but not nearly enough</td></tr>
<tr><th scope="row"><a href="https://reasonabledeviations.com/2020/06/08/greenblatt-magic-formula/" rel="noopener">Robert Martin</a>, 2003–2015</th><td>11.4% against 8.7%. After 2010 it was about 12% against 13%, so the lead was gone</td></tr>
<tr><th scope="row"><a href="https://thesis.eur.nl/pub/65582/MasterThesis_MartijnKreft_474788.pdf" rel="noopener">A thesis at Erasmus University</a>, 1987–2021</th><td>The best-ranked tenth clearly beat the worst-ranked tenth until 2009. From 2010 to 2021 there was no difference</td></tr>
<tr><th scope="row"><a href="https://papers.ssrn.com/sol3/papers.cfm?abstract_id=5043197" rel="noopener">Schwartz and Hanauer</a>, paper of 2024</th><td>It still worked for concentrated portfolios after 2000, with weaker results than before</td></tr>
</tbody></table></div>
<p>The two numbers from Greenblatt tell a story of their own. If both describe the same test, we can work out what must have happened in between. From 2005 to 2009, the five years after the first test ended, the formula made about 3% a year. The S&amp;P 500 made close to zero. It was still ahead. It was a long way from 30.8%.</p>

<h2>Why the tests disagree: we changed one thing at a time</h2>
<p>The recipe sounds exact, but anyone who builds it has to make choices. Does cash count? Last year’s profit, or an average? What about the money a company paid for other companies? We took today’s top 30 and changed one choice at a time, to see how many of the 30 names would survive.</p>
<div class="table-wrap"><table class="playbook"><thead><tr><th>What we changed</th><th class="num">Names that stay</th></tr></thead><tbody>
${[['Do not subtract cash from the price', 26], ['Leave out profits that jumped by half in a year', 25], ['Average profit of three years', 22], ['Count what was paid for takeovers as capital', 13], ['P/E and return on assets, a simpler pair he suggests to people without good data', 9]].map(([a, b]) => `<tr><th scope="row">${a}</th><td class="num">${b} of 30</td></tr>`).join('')}</tbody></table></div>
<p>With the simpler pair, more than two thirds of the list is different. Only four companies appear in all six versions: H&amp;R Block, Deckers, Yelp and Bath &amp; Body Works. So when two people say they tested the magic formula, they may have tested two different things. It also means you should not get attached to any single name on the list, ours included.</p>

<h2>What you would own</h2>
<p>The list is not glamorous. The typical company costs 11.5 times last year’s profit, against 26 for all 848. It is about half as large as the typical one, at $6 billion. Five of the 30 owe their place to a profit that jumped in a single year, among them PTC Therapeutics and Novavax at the very top. A jump like that rarely repeats. Only five also pass our <a href="/analysis/companies-that-pass-buffett-tests">Buffett tests</a>: Accenture, Deckers, Genpact, Adobe and Intuit.</p>
<p>These are stocks people avoid for a reason. That is the point of the formula, and it is also why the next part matters more than any backtest.</p>

<h2>The investors who beat themselves</h2>
<p>Greenblatt’s firm once let clients choose between two accounts. Both could buy only from the formula’s list. In one, a computer did everything. In the other, clients decided what to buy and when. After two years the automatic accounts were up 84.1%. The S&amp;P 500 was up 62.7%. The clients who decided for themselves were <a href="https://www.morningstar.in/posts/7587/why-retail-investors-find-it-tough-to-beat-the-market.aspx" rel="noopener">up 59.4%</a>.</p>
<p>They had the same list. They skipped the names that looked worst, which included some of the biggest winners, and they sold after bad stretches.</p>

<h2>So does it still work?</h2>
<p>Buying good companies at low prices beat the market in every test we found up to about 2009. In two of the three that look later, the lead disappears. Perhaps too many people now do the same thing, since cheap and profitable companies are easy to find with a computer. Perhaps it was a bad decade for cheap stocks, which has happened before. Eleven years are too few to tell.</p>
<p>If you want to try it, three things follow from all this:</p>
<ul>
<li><strong>Expect a point or two above the market at best,</strong> and years behind it. Greenblatt’s own test had a stretch of 34 months.</li>
<li><strong>Do it by rule or not at all.</strong> The people who used their judgment lost to an index fund.</li>
<li><strong>Use it as a place to look.</strong> Read about the first 50, keep the ones you understand, and check their accounts for <a href="/playbooks/schilit-red-flags">warning signs</a>.</li>
</ul>
<p>For everybody else the index fund won again, and it asks for nothing.</p>
<p class="note">Greenblatt’s figures come from The Little Book That Still Beats the Market (Wiley, 2010). The estimate for 2005 to 2009 is ours and follows from his two averages. The experiment uses SEC filings processed on December 23, 2026 and prices for September 30, 2026; the live ranking has changed since. Backtests leave out taxes and usually trading costs. We are not affiliated with or endorsed by Joel Greenblatt. Companies are named to show how the ranking behaves, not as recommendations. Not investment advice.</p>`,
    links: [['/playbooks/greenblatt-magic-formula', 'The live ranking and a buying plan'], ['/playbooks/greenblatt-special-situations', 'Merger and spin-off calculators'], ['/playbooks/bogle-cost-calculator', 'What costs take from your return'], ['/playbooks/schilit-red-flags', 'Accounting signs']],
  },
];
