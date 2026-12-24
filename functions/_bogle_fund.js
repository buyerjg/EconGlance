// /playbooks/bogle-fund-checkup — John Bogle's The Clash of the Cultures: who is your fund run for, and what did your own dollars earn?
import { rpc } from './_lib.js';
import { field, ask, saveBar, bookPage, faqHtml, source, p1 } from './_books.js';
import { marketNow } from './_bogle.js';
import { quarterLabel } from './_playbooks.js';

const BOOK = '<a href="https://www.oreilly.com/library/view/-/9781118238219/" rel="noopener">The Clash of the Cultures: Investment vs. Speculation</a>, by John C. Bogle (Wiley, 2012)';
const SP500 = [[2016, 11.96], [2017, 21.83], [2018, -4.38], [2019, 31.49], [2020, 18.40], [2021, 28.71], [2022, -18.11], [2023, 26.29], [2024, 25.02], [2025, 17.88]];
// [group, [[short name, question, where to look, [[label, points]]]]]
const LINES = [
  ['What it costs you', [
    ['yearly cost', 'What does it charge each year?', 'The expense ratio is on the fund’s page.', [['Under 0.20%', 3], ['0.20% to 0.59%', 2], ['0.60% to 0.99%', 1], ['1% or more', 0]]],
    ['trading', 'How much of the portfolio does it replace each year?', 'Look for “portfolio turnover” in the prospectus.', [['Under 30%', 3], ['30% to 50%', 2], ['50% to 100%', 1], ['More than 100%', 0]]],
    ['sales charges', 'Do you pay to get in, get out or be sold to?', 'Loads and 12b-1 fees are in the fee table.', [['No', 3], ['A small 12b-1 fee', 2], ['A low sales charge', 1], ['A full sales charge', 0]]],
  ]],
  ['What it does with your money', [
    ['breadth', 'What does it own?', 'Look at the index it follows and its ten largest holdings.', [['The whole market', 3], ['Hundreds of large companies', 2], ['One style or size of company', 1], ['One industry, country or theme', 0]]],
    ['manager’s time', 'How long has the same person or team run it?', 'An index fund gets full points if it has followed the same index for ten years.', [['More than 10 years', 3], ['5 to 10 years', 2], ['Under 5 years', 1], ['New this year', 0]]],
    ['managers’ own money', 'Do the people running it own a lot of it?', 'The “statement of additional information” lists their holdings in ranges.', [['Yes, more than $1 million', 3], ['A fair amount', 2], ['A little', 1], ['Nothing', 0]]],
    ['size limits', 'Would it turn money away before it gets too big?', 'This matters for active funds in small companies. A broad index fund does not need to.', [['Yes, it has done so', 3], ['It says it would', 2], ['It has never said', 1], ['It keeps growing and changing', 0]]],
  ]],
  ['How the company behaves', [
    ['new funds', 'What kind of funds does it launch?', 'Look at what it launched last year.', [['Few, and it would own them itself', 3], ['Mostly sensible', 2], ['Some fashionable ones', 1], ['Whatever is hot', 0]]],
    ['advertising', 'How does it advertise?', 'Bogle had no time for ads that show off last year’s returns.', [['Hardly at all', 3], ['A little', 2], ['A lot', 1], ['With past returns', 0]]],
    ['investors who stay', 'How much money leaves each year?', 'Divide redemptions by net assets, both in the annual report.', [['Under 20%', 3], ['20% to 40%', 2], ['40% to 50%', 1], ['More than 50%', 0]]],
    ['who owns the company', 'Who gets the profit from running it?', 'A listed company or a bank has its own shareholders to please.', [['The fund’s investors', 3], ['The people who run it', 2], ['Stock market investors', 1], ['A bank or insurance group', 0]]],
    ['supervision', 'Is the board independent, and is the record clean?', 'Search the company’s name on sec.gov together with “litigation release”.', [['Yes to both', 3], ['Mostly', 2], ['A small fine or many insiders', 1], ['A serious case', 0]]],
  ]],
];
// Famous funds and the stretch that followed (the book, pages 302 to 307); returns are totals for the period.
const STARS = [
  ['Fidelity Magellan', '1981 to 1990', '588%', '268%', '1990 to 2011', '368%', '487%'],
  ['Janus', '1971 to 1999, yearly', '18.5%', '14.0%', '2000 to 2011', '−28%', '7%'],
  ['Legg Mason Value Trust', 'Ahead 15 years in a row, 1991 to 2005', '—', '—', '2006 to 2008', '−56%', '−22%'],
  ['CGM Focus', '1998 to 2007', '917%', '78%', '2008 to 2011', '−51%', '−6%'],
  ['Vanguard U.S. Growth, then called Ivest', '1961 to 1967', '327%', '108%', '1973 to 1974', '−55%', '−35%'],
];
const YEARLY = [
  ['b1', 'Do I know what all my investments cost me together, in dollars?', 'Add expense ratios, adviser fees and platform fees. Our <a href="/playbooks/bogle-cost-calculator">cost calculator</a> shows what they do over time.'],
  ['b2', 'Is most of my stock money in one or two broad, cheap index funds?', 'He called picking single funds looking for a needle, and told people to buy the haystack.'],
  ['b3', 'Is every single company, my employer included, below a tenth of my money?', 'If your employer fails, you can lose the job and the savings together.'],
  ['b4', 'Did I leave my plan alone when the news was frightening or exciting?', 'Buying because it went up counts as a no.'],
  ['b5', 'Am I saving about 15% of my pay, counting my employer’s part?', 'He thought 10% was too little for most people.'],
  ['b6', 'Does my share of bonds and cash still fit my age and nerves?', 'He used age as a rough guide to the bond share, and a half-and-half mix as a starting point.'],
  ['b7', 'Would I hold on if my stocks lost half their value?', 'Something close to that has happened twice since 2000. If the answer is no, own fewer stocks now, while prices are calm.'],
  ['b8', 'Have I left my retirement account alone, with no loans or cash-outs?', 'One worker in five had borrowed from the plan when he wrote. Six in ten took some of the money out when they changed jobs.'],
  ['b9', 'Does each fund still do what it did when I bought it?', 'Compare its stock share and its ten largest holdings with a report from five years ago. A change of owner or manager is a reason to look again.'],
  ['b10', 'Did my funds earn what they paid out?', 'If you own a fund for its payouts, use the <a href="#payout">payout test</a> above.'],
];

export async function bogleFund(env, url) {
  let M = null, then = null;
  try {
    const o = await rpc(env, 'tt_obs', { p_ids: ['NCBEILQ027S', 'NFCPATAX', 'BOGZ1FA106121075Q'], p_start: '1960-01-01', p_monthly: true });
    M = marketNow(o);
    const cut = (d) => Object.fromEntries(Object.entries(o).map(([k, s]) => [k, s.filter((x) => x[0] <= d)]));
    then = [marketNow(cut('2011-12-31')), marketNow(cut('2021-12-31'))];
  } catch (err) { M = null; }
  let k = 0;
  const faq = [
    ['What is the Stewardship Quotient?', 'A score Bogle made up to show whether a fund company works for its investors or for itself. It has fifteen lines worth zero to three points. The average, times 100, gives a number from 0 to 300. Ours is a shorter version with lines you can check yourself.'],
    ['How did the big fund companies score?', 'In 2012 he gave Vanguard 267, Longleaf 247, American Funds 193 and Putnam 67. He founded Vanguard, and he told readers to take that into account.'],
    ['Why do investors earn less than their funds?', 'They add money after good years and leave after bad ones. In the book, investors lagged their stock funds by 2.2 points a year over fifteen years, and by more in funds that swing a lot. Morningstar still finds a gap of 1.2 points a year across all US funds for 2016 to 2025.'],
    ['What is the difference between investing and speculating here?', 'Investing means owning businesses for their dividends and growth. Speculating means guessing what others will pay. Bogle split every market return into those two parts and showed that over long periods nearly all of it came from the first.'],
    ['How do I know whether a fund’s payout is really income?', 'Add the price today and everything paid out in the year, then subtract the price a year ago. That is what the fund earned. If it paid out more than that, the rest was your own money coming back.'],
    ['Are ETFs good or bad, in his view?', 'A broad, cheap ETF that you buy and keep is as good as an index fund. His complaint was about trading them all day and about narrow or leveraged ones, where he found that investors did much worse than the funds.'],
  ];
  const body = `<h1>Bogle’s fund checkup: is your fund run for you?</h1>
<p class="lede">In his last big fight, John Bogle said the fund business had changed sides. It used to look after money. Now it sells products. This page lets you check your own fund, your own timing and your own plan.</p>
<p>For what fees take from you over the years, use our <a href="/playbooks/bogle-cost-calculator">cost calculator</a> first. Costs are still the best single test.</p>
<h2 id="score">1. Score your fund</h2>
<p>Pick the answer that fits. Leave a line empty if you do not know. A fund company that makes the answer hard to find has told you something too.</p>
<form data-tool="stew" autocomplete="off">
${LINES.map(([g, ls]) => `<h3>${g}</h3>${ls.map(([key, q, where, opts]) => `<div class="mq"><label for="s${++k}"><strong>${q}</strong></label><p class="muted small">${where}</p><div class="controls"><select id="s${k}" name="s${k}" data-k="${key}"><option value="">Choose</option>${opts.map(([t, v]) => `<option value="${v}">${t}</option>`).join('')}</select></div></div>`).join('')}`).join('\n')}
<div class="panel" data-out aria-live="polite"></div></form>
<p class="note">For comparison, his own scores in 2012 were Vanguard 267, Longleaf 247, American Funds 193 and Putnam 67, on fifteen lines instead of our twelve. Vanguard was his company. The words we put on a score are ours. You can <a href="/etfs">look up what an ETF costs and owns</a> on our site.</p>
<h3 id="active">Still want a fund with a stock picker?</h3>
<p>He was not against every one of them. In 1984 he had to choose a manager for a new growth fund, and he asked four questions, with past returns last. Years later Morningstar rated funds on almost the same list and added the price.</p>
<ol>
<li><strong>People.</strong> Who makes the decisions, for how long have they done it together, and is their own money in the fund?</li>
<li><strong>Philosophy.</strong> Can you say in one sentence what they are trying to do? Do they hold for years or trade?</li>
<li><strong>Portfolio.</strong> Do the holdings match that sentence?</li>
<li><strong>Performance.</strong> Look at it only after the first three, and only at the years under the current team.</li>
<li><strong>Price.</strong> A cheap active fund has better odds. Over the ten years to June 2026, 33% of the cheapest fifth of active US funds beat the average index fund of their kind. Of the most expensive fifth, 20% did.</li>
</ol>
<p>The manager he picked, PRIMECAP, went on to earn 12.9% a year against 10.4% for the S&amp;P 500 over the next 26 years. The managers he picked in 1966 nearly ruined his oldest fund. That story comes next.</p>
<p>Even a good manager will test your patience. Joel Greenblatt looked at managers who ended a decade in the best quarter. Nearly all of them, 97%, had spent at least three of those ten years in the worse half. If you would leave after two bad years, buy the index fund now.</p>
<h3 id="changed">The fund that forgot what it was</h3>
<p>Wellington was a careful fund, about 62% in stocks and the rest in bonds. Around 1966, when daring funds were selling well, Bogle merged the company with a group of young stock pickers. They called the new plan “dynamic conservatism”.</p>
<div class="table-wrap"><table class="playbook fit"><thead><tr><th>Year</th><th>What happened</th></tr></thead><tbody>
<tr><th scope="row">1966</th><td>62% in stocks, about $1.9 billion in the fund.</td></tr>
<tr><th scope="row">1972</th><td>81% in stocks at the top of the market. Bogle wrote a warning in March. The manager answered that a balanced fund was an outdated idea.</td></tr>
<tr><th scope="row">1973 and 1974</th><td>The fund’s price fell 40% while the S&amp;P 500 fell 48%. The old mix was built to lose much less than that. Bogle was fired, and started Vanguard.</td></tr>
<tr><th scope="row">1978</th><td>The board fixed the stock share between 60% and 70% and went back to companies that pay dividends.</td></tr>
<tr><th scope="row">1983</th><td>The loss of 1973 and 1974 was finally made up.</td></tr>
<tr><th scope="row">2012</th><td>65% in stocks, about $55 billion in the fund.</td></tr>
</tbody></table></div>
<p>You can catch this early. Once a year, compare the fund’s stock share and its ten largest holdings with a report from five years ago. If the fund has changed and your reasons have not, one of you has to go.</p>
<h2 id="own">2. What did your own dollars earn?</h2>
<p>A fund’s return assumes you put your money in on day one and never touched it. Yours depends on when you bought. Type what you added at the start of each year, with a minus sign for money you took out.</p>
<p class="quick-links">Try: <button type="button" class="link-btn" data-own="1000|1000|1000|1000|1000|1000|1000|1000|1000|1000">$1,000 every year</button> <button type="button" class="link-btn" data-own="10000|0|5000|-8000|5000|0|8000|-10000|5000|5000">Buys after good years, sells after bad ones</button></p>
<form data-tool="own"><div class="table-wrap"><table class="narrow-table"><thead><tr><th>Year</th><th class="num">You added $</th><th class="num">Fund’s return, %</th></tr></thead><tbody>
${SP500.map(([y, v], i) => `<tr data-y="${y}"><th scope="row">${y}</th><td class="num"><input type="number" class="own-n" step="any" inputmode="text" name="a${y}" aria-label="Added in ${y}" value="${i ? 0 : 10000}"></td><td class="num"><input type="number" class="own-n" step="any" inputmode="text" name="r${y}" aria-label="Fund’s return in ${y}, percent" value="${v}"></td></tr>`).join('')}
</tbody></table></div><div class="panel" data-out aria-live="polite"></div></form>
<p class="note">The returns filled in are for the S&amp;P 500 with dividends. Replace them with your fund’s calendar-year returns.</p>
<div class="table-wrap"><table class="playbook"><thead><tr><th>Do investors keep up with their funds?</th><th class="num">Gap a year</th><th class="num">Funds</th><th class="num">Their investors</th></tr></thead><tbody>
<tr><th scope="row">In the book: stock funds over fifteen years</th><td class="num">2.2 points</td><td class="num">6.5%</td><td class="num">4.3%</td></tr>
<tr><th scope="row">The calmest fifth of those funds</th><td class="num">0.8 points</td><td class="num">—</td><td class="num">—</td></tr>
<tr><th scope="row">The wildest fifth</th><td class="num">3.0 points</td><td class="num">—</td><td class="num">—</td></tr>
<tr><th scope="row">In the book: 62 ETFs over ten years</th><td class="num">2.7 points</td><td class="num">6.9%</td><td class="num">4.2%</td></tr>
<tr><th scope="row">Morningstar, all US funds and ETFs, 2016 to 2025</th><td class="num">1.2 points</td><td class="num">9.9%</td><td class="num">8.7%</td></tr>
</tbody></table></div>
<p>The lesson is to pick funds you can sit still in. A fund that swings less, or a broad mix with bonds in it, makes that easier. So does adding the same amount every month without looking.</p>
<h3 id="winners">Do last year’s winners win again?</h3>
<p>Hardly ever. S&amp;P follows the best US stock funds to see how many stay on top. These are the figures from the 2024 edition of <em>The Intelligent Investor</em>.</p>
<div class="table-wrap"><table class="playbook tw-4 tw-3"><thead><tr><th>US stock funds</th><th class="num">Funds</th><th class="num">Still there in 2021</th><th class="num">And in 2022</th></tr></thead><tbody>
<tr><th scope="row">In the better half in 2020</th><td class="num" data-l="Funds">975</td><td class="num" data-l="Still in 2021">32.1%</td><td class="num" data-l="And in 2022">7.2%</td></tr>
<tr><th scope="row">In the best quarter in 2020</th><td class="num" data-l="Funds">488</td><td class="num" data-l="Still in 2021">4.1%</td><td class="num" data-l="And in 2022">None</td></tr>
</tbody></table></div>
<p>If the order were pure luck, half of the better half would stay there each year, and a quarter of the best quarter. The real funds did worse than that. One likely reason is that fast-growing technology stocks led in 2020 and fell the most in 2022. Over the ten years to June 2023, only 10.5% of funds that buy large US stocks were still open and ahead of their index.</p>
<h3 id="stars">Five stars and what came next</h3>
<p>These funds were famous for good reason. Much of the money arrived after the good years, when the fund was in the news.</p>
<div class="table-wrap"><table class="playbook tw-4 tw-3"><thead><tr><th>Fund</th><th>The good years</th><th class="num">Fund and S&amp;P 500</th><th class="num">Later: fund and S&amp;P 500</th></tr></thead><tbody>
${STARS.map(([n, a, f1, m1, b, f2, m2]) => `<tr><th scope="row">${n}</th><td data-l="The good years">${a}</td><td class="num" data-l="Fund / S&amp;P 500">${f1 === '—' ? '—' : f1 + (m1 === '—' ? '' : ' / ' + m1)}</td><td class="num" data-l="Later">${f2} / ${m2}<br><span class="muted small">${b}</span></td></tr>`).join('')}
</tbody></table></div>
<p>CGM Focus gained about 18% a year in the 2000s, the best of any US stock fund that decade. Its typical investor lost 11% a year, because most of the money came in near the top. The last fund on the list was his own company’s. No firm escapes this.</p>
<p>Ads arrive at the same moment. In March 2000, 44 funds advertised in one money magazine, with an average gain of 85.6% over the past year. Five years later nine of them no longer existed. The rest had lost 39.5% on average.</p>
<h2 id="payout">3. Does your fund pay you with your own money?</h2>
<p>A fund can pay out more than it earns. Then part of each payment is your own money coming back, and the price of the fund goes down to pay for it. Take the numbers from the fund’s page.</p>
<p class="quick-links">Made-up examples: <button type="button" class="link-btn" data-payout="100|109|2|10000">An ordinary stock fund</button> <button type="button" class="link-btn" data-payout="100|96|6|10000">A 6% promise in a flat year</button> <button type="button" class="link-btn" data-payout="20|11|10|10000">A fund that pays half its price</button></p>
<form data-tool="payout"><div class="controls">
${field('Price a year ago $', 'a', 20, 'any')}${field('Price today $', 'b', 18.5, 'any')}${field('Paid out per share in that year $', 'd', 2.4, 'any')}${field('Your money in the fund a year ago $', 'm', 10000, 500)}
</div><div class="panel" data-out aria-live="polite"></div></form>
<p>Bogle knew this from home. From the 1930s Wellington paid about 6% a year, whatever it earned. Selling winners covered the difference, and some years so did the investors’ own money. Brokers and savers loved it. When the winners ran out, the extra payment stopped, and in 1972 investors pulled out 22% of the fund. He called the policy a monster and ended it in 1979.</p>
<p>The idea is back. Morningstar looked at the 20 largest ETFs that sell options on a single stock, from November 2022 to September 2026. Investors put in more than $18 billion. The funds paid out about $13.1 billion, at an average rate near 68% a year. They earned about $392 million before fees, and the fees took $186 million of that. Nearly all of the payouts were the investors’ own money.</p>
<p class="note">One good year or one bad year proves little, so repeat the test for three to five years. US funds must send a notice, often called a 19(a) notice, that estimates how much of a payout is not income. For tax reasons that label can appear in a healthy fund too. Price plus payouts tells you more than the label does.</p>
<h2 id="forecast">4. He made a forecast. Was it right?</h2>
<p>In 2012 he wrote down what to expect for ten years. For stocks he added the dividend to likely profit growth, and assumed investors would go on paying about 16 times earnings. For bonds he used the yield they paid that day.</p>
<div class="table-wrap"><table class="narrow-table"><thead><tr><th>A year</th><th class="num">He expected</th><th class="num">2012 to 2021</th></tr></thead><tbody>
<tr><td>US stocks</td><td class="num">6% to 9%</td><td class="num"><strong>16.6%</strong></td></tr>
<tr><td>US bonds</td><td class="num">2% to 4%</td><td class="num"><strong>2.9%</strong></td></tr>
</tbody></table></div>
<p>With bonds, the starting yield decided the result, as he said it would. With stocks, profits grew faster than he thought and buyers paid far more for them.${then && then[0] && then[1] ? ` On Federal Reserve data, US companies outside finance went from ${then[0].pe.toFixed(0)} times profit at the end of 2011 to ${then[1].pe.toFixed(0)} times at the end of 2021.` : ''}</p>
<p>He always said the price people will pay is the part nobody can know. Use the method for a sober middle estimate. Do not use it to decide when to get out: someone who sold in 2012 missed one of the best decades on record.</p>
<p>He also counted how often high prices came back down. When stocks started a decade below 12 times earnings, the multiple was higher ten years later about nine times in ten. When they started above 18, it was lower about eight times in ten.${M ? ` At the end of ${quarterLabel(M.d)} the Federal Reserve figure was ${M.pe.toFixed(1)} times, and dividends paid ${p1(M.dy)}. The last decade is a reminder that eight in ten is not ten in ten.` : ''} You can <a href="/playbooks/bogle-cost-calculator#forecast">make your own ten-year estimate</a> and see where the returns of each decade since 1950 came from.</p>
<h2 id="yearly">5. Your yearly checkup</h2>
<p>His rules fit on one page and mostly tell you to do nothing. Go through these once a year, on a date you will remember.</p>
<form data-save="eg-bogle" data-title="My yearly fund checkup" data-score="bogle" autocomplete="off">
${YEARLY.map((q) => ask(q)).join('')}
<section class="panel" id="verdict" aria-live="polite"><h3>Where you stand</h3><p data-verdict>Answer the questions above and the result appears here.</p><ul data-reasons></ul></section>
<div class="mq-notes"><label>What I will change this year <textarea name="What I will change this year" rows="3" maxlength="600"></textarea></label></div>
${saveBar}</form>
<h3 id="vote">And use your vote</h3>
<p>Most US shares are held by funds and other institutions, and they vote for you at company meetings. He thought too many of them slept through it. You can now have a say at some companies. Vanguard lets investors pick a voting policy for their part of the fund, and from early 2027 that covers all of its index funds of US stocks. BlackRock has a similar program for some clients. Search your fund company’s name together with “voting choice”.</p>
<h2 id="limits">Keep in mind</h2>
<ul>
<li><strong>He was judging his rivals.</strong> A score that rewards low cost, broad funds and mutual ownership was always going to favor Vanguard. Costs and turnover are backed by data in the book. Several other lines are his opinion.</li>
<li><strong>A good score is not a forecast.</strong> A well-run stock fund still falls when stocks fall.</li>
<li><strong>Age in bonds is a rough guide.</strong> A pension, Social Security or a long working life ahead can all justify more stocks. He said so himself.</li>
</ul>
${faqHtml(faq)}
<p class="note">Sources: the book; <a href="https://www.morningstar.com/business/insights/research/mind-the-gap" rel="noopener">Morningstar, Mind the Gap 2026</a>, <a href="https://www.morningstar.com/lp/Active-Passive-barometer" rel="noopener">Active/Passive Barometer, mid-year 2026</a> and <a href="https://www.morningstar.com/funds/these-etfs-made-bundle-their-managers" rel="noopener">a study of single-stock option ETFs</a>; <a href="https://corporate.vanguard.com/content/corporatesite/us/en/corp/who-we-are/pressroom/press-release-vanguard-expands-investor-choice-to-all-us-equity-index-products-110926.html" rel="noopener">Vanguard on voting, November 2026</a>; <a href="https://www.slickcharts.com/sp500/returns/details" rel="noopener">S&amp;P 500 yearly returns</a>; <a href="https://www.upmyinterest.com/bloomberg-us-aggregate-bonds/" rel="noopener">Bloomberg US Aggregate Bond Index yearly returns</a>; Federal Reserve Financial Accounts and BEA profits; <a href="/analysis/graham-autopilot-portfolio">The Intelligent Investor</a>, third edition (2024), commentary by Jason Zweig, for the table of winners (S&amp;P Dow Jones Indices data).</p>
${source(BOOK, 'The idea of the score, the investor gap, the history of his funds, the forecast and the rules are his. We shortened the score to twelve lines, chose some of the cut-offs, wrote the questions and built the payout test. ')}`;
  return bookPage(url, { slug: 'bogle-fund-checkup', who: 'John Bogle', name: 'Bogle fund checkup',
    title: 'Bogle Fund Checkup: Is Your Fund Run for You or for the Company?',
    description: 'Score your mutual fund or ETF the way John Bogle did, find out what your own dollars earned, test whether a high payout is your own money coming back, and run a yearly checkup.',
    body, faq });
}
