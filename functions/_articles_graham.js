// Six articles on Benjamin Graham's The Intelligent Investor (revised edition, 1973), organized by the
// questions a reader has, written in our own words. No text is reproduced from the book.
const NOTE = '<p class="note">This article explains ideas from <em>The Intelligent Investor</em> by Benjamin Graham (revised edition, 1973) and the commentary Jason Zweig added in 2003 and rewrote for the third edition in 2024, in our own words, with our own examples and current data. It is not a substitute for the book, which is worth reading in full. EconGlance is not affiliated with its publisher or with Graham’s estate. For information only, not investment advice.</p>';
const SERIES = '<p class="note">More in this series: <a href="/analysis/how-benjamin-graham-invests">how much to hold in stocks</a> · <a href="/analysis/graham-seven-stock-tests">the seven stock tests</a> · <a href="/analysis/graham-mr-market-margin-of-safety">Mr. Market and margin of safety</a> · <a href="/analysis/graham-reading-company-earnings">reading company earnings</a> · <a href="/analysis/graham-company-failures-and-look-alikes">company failures and look-alikes</a> · <a href="/analysis/graham-autopilot-portfolio">the autopilot portfolio</a></p>';

export const GRAHAM_ARTICLES = [
  {
    slug: 'how-benjamin-graham-invests',
    date: '2026-12-22', updated: '2026-12-24',
    title: 'Benjamin Graham’s plan for ordinary investors: how much to hold in stocks, and when to change it',
    dek: 'Warren Buffett’s teacher thought most people should own two simple things and rebalance them. Here is the plan from The Intelligent Investor, why it works on your nerves as much as your money, and what today’s numbers say.',
    tags: ['Investing', 'Benjamin Graham', 'Bonds'],
    live: [
      ['HQMCB10YR', 'What a high-quality company pays to borrow for 10 years: the bond yield stocks have to beat.'],
      ['DGS10', 'The same comparison with no credit risk.'],
      ['DFII10', 'A Treasury yield guaranteed to stay ahead of inflation. Nothing like it existed for Graham’s readers.'],
      ['T10YIE', 'The inflation rate the bond market expects.'],
      ['CPIAUCSL', 'Actual inflation. He planned on about 3%.'],
      ['GZSPREAD', 'The reward for lending to weaker companies.'],
    ],
    html: `
<p>Benjamin Graham taught Warren Buffett, ran an investment fund for three decades and helped invent the job of security analyst. The advice he gave ordinary savers was surprisingly plain. Own good bonds and the stocks of large, sound companies, keep the two in balance, and stop there unless you are ready to treat investing as a second job.</p>

<h2>First decide which kind of investor you are</h2>
<p>Graham split his readers in two, and the dividing line was effort, not courage. The <strong>defensive</strong> investor wants to avoid big mistakes and be left alone. The <strong>enterprising</strong> investor is willing to spend real time studying individual securities. He did not accept the usual idea that higher returns come from taking more risk. In his view they come from doing more, and better, work.</p>
<p>He also warned against the middle. Someone who puts in half the work should not expect half the extra reward; a bit of knowledge plus a lot of confidence often does worse than a simple plan. Age and wealth matter less than people think. A widow, a busy doctor and a young saver could all sensibly end up with the same basic portfolio.</p>

<h2>Know when you are speculating</h2>
<p>For Graham, a purchase counts as an investment only if you have studied it, your money is reasonably safe, and the return you expect is adequate rather than spectacular. Everything else is speculation. He did not say never to speculate. He said to know when you are doing it, use a small separate account, and never top that account up because it has been winning.</p>
<p>Jason Zweig, who writes the commentary in the current edition, puts a number on it: no more than 5% of your money, at a different broker. He also has a quick way to tell the two apart. An investor asks what something is worth to him and how long he can hold it. A speculator asks what it is worth to somebody else and how soon he can sell.</p>

<h2>The 50–50 plan</h2>
<p>The core of the plan is a range. Keep between 25% and 75% of your money in stocks, and the rest in high-grade bonds. Half and half is the natural resting point.</p>
<ul>
<li><strong>Rebalance on drift, not on news.</strong> If a rising market pushes stocks from 50% to about 55%, sell enough to get back to half. If a falling market takes them to 45%, buy.</li>
<li><strong>Move toward 75% only when prices are low</strong> after a long decline, and toward 25% only when they look dangerously high.</li>
<li><strong>Go above half only if you could sit through a deep fall.</strong> Between 1968 and 1970 leading stocks lost more than a third. If that would make you sell, you own too much.</li>
</ul>
<p>The mechanical rule has a hidden benefit: it gives restless people something useful to do. You end up trimming when everyone is cheerful and buying when they are not. You can try it with your own balances in the <a href="/playbooks/graham-stock-screen#mix">rebalancing helper</a>.</p>

<h2>Are stocks worth it against bonds?</h2>
<p>Graham’s test for the whole market takes one division. Turn the price-to-earnings ratio upside down to get the <strong>earnings yield</strong>, then compare it with the yield on high-grade corporate bonds. A stock portfolio ought to earn at least as much on its price as the bonds pay. When stocks earned 9% and bonds paid 4%, as in some earlier years, the gap built up a large cushion within a decade. By the early 1970s that cushion had gone, and he said so.</p>
<p>Our <a href="/playbooks/graham-market-check">Graham market check</a> runs this comparison for all US nonfinancial corporations. In the third quarter of 2026 their after-tax profits were about 3.5% of their market value, while high-quality 10-year corporate bonds paid well over 5%. By his standard, buyers of the average stock had no margin of safety. That is a reason for restraint, not a forecast: he had called the market expensive in 1959 and watched it climb for two more years.</p>

<h2>What about inflation?</h2>
<p>The common claim is that stocks protect you from inflation and bonds do not. Graham looked at five decades of data and found no reliable short-term link between rising prices and rising profits. Companies earned no more on their capital when inflation ran faster, and they piled up debt along the way. He still insisted on owning some stocks, as partial insurance against a rate of inflation nobody expects. He was equally unwilling to rely on gold or collectibles, although gold rose enormously in the decade after he wrote, and he underestimated how bad the 1970s would get.</p>
<p>Investors now have something close to a tool he wished for: <a href="/indicator/DFII10">Treasury inflation-protected securities</a>, whose principal rises with consumer prices. Held to the end, they pay what was promised. Sold early, they can hurt: when yields jumped in 2022, the longest ones lost more than 40%.</p>
<p>The 2024 edition adds up how the usual hedges have done:</p>
<div class="table-wrap"><table class="playbook"><thead><tr><th>What people buy</th><th>How it did against inflation</th></tr></thead><tbody>
<tr><th scope="row">Stocks</th><td>Fine while prices rise up to about 4% a year. When inflation reached double digits, they lost more than 7% a year after inflation. Over long periods, far ahead.</td></tr>
<tr><th scope="row">Gold</th><td>Up less than 0.8% a year after inflation from 1900 to 2022. It fell in both 2021 and 2022, when prices rose fastest.</td></tr>
<tr><th scope="row">A house</th><td>Up 0.3% a year after inflation from 1890 to 2014.</td></tr>
<tr><th scope="row">Bitcoin</th><td>Lost almost two thirds in 2022, the year its owners needed it most.</td></tr>
</tbody></table></div>
<p>None of them works every time, so do not bet everything on one. The best protection may be your own work. A raise or a new skill can outrun prices for decades.</p>

<h2>Choosing the bonds</h2>
<ul>
<li><strong>Do the tax arithmetic.</strong> Compare a tax-free municipal yield with what a taxable bond leaves you after tax.</li>
<li><strong>Decide how much price movement you can stand.</strong> Bonds maturing in about seven years or less barely move. Long bonds can fall as hard as stocks when interest rates jump, even if the borrower is perfectly sound.</li>
<li><strong>Do not reach for yield.</strong> An extra point or two is poor pay for risking your principal. Weak bonds are interesting only at a deep discount, and only for specialists. The <a href="/indicator/GZSPREAD">corporate credit spread</a> shows how much extra the market is paying.</li>
<li><strong>Read the call terms.</strong> If the issuer can repay early, it will do so exactly when your bond has become valuable.</li>
<li><strong>Be wary of preferred stock.</strong> It has neither the bondholder’s legal claim nor the shareholder’s upside.</li>
</ul>

<h2>Choosing the stocks without picking stocks</h2>
<p>A defensive investor who does want individual names should hold roughly 10 to 30 large, conservatively financed companies with long dividend records, and refuse to pay more than about 25 times their seven-year average earnings or 20 times the latest year’s. Our <a href="/playbooks/graham-stock-screen">stock screen</a> applies his stricter, later version.</p>
<p>He was just as comfortable with a fund. He observed that professional managers as a group could not beat the market, since they largely were the market, and that funds with dazzling recent records had usually taken risks that would show up later. Low-cost index funds, which arrived shortly after his last edition, fit his reasoning closely. Buying a fixed dollar amount every month also suits the plan, because it buys more shares when prices are low, provided you will keep going through a bad stretch.</p>

<h2>Write the plan down</h2>
<p>A plan in your head changes with the market. Zweig suggests one page that everybody in the household signs. It should say:</p>
<ul>
<li>what the money is for and when you need it;</li>
<li>the share for stocks, bonds and cash, and how many holdings you want in each at the least;</li>
<li>that you never borrow to invest, and keep six months of expenses in cash;</li>
<li>how often you rebalance, and the most you will pay in yearly costs. His ceiling is 1%;</li>
<li>how often you look. Four times a year is plenty;</li>
<li>that any exception needs a written reason.</li>
</ul>
<p>To choose the share for stocks, skip the quiz about how much risk you like. People answer it differently after a good month. Look up your old account statements instead, and see what you did in the last crash. You will probably do the same in the next one.</p>

<h2>Getting advice</h2>
<p>If you rely on someone else’s judgment, Graham’s rule was to keep them to standard, conservative investments. Follow a more original idea only if you understand it yourself or know the adviser exceptionally well. Expect an adviser to protect you from mistakes. Nobody sells a map to easy wealth, and you should be careful with anyone who earns a commission each time you trade.</p>
<p>Zweig has a list of questions for advisers in the 2024 edition. These four sort out most of them. Ask for the answers in writing.</p>
<div class="table-wrap"><table class="playbook"><thead><tr><th>Ask</th><th>You want to hear</th></tr></thead><tbody>
<tr><th scope="row">Will you always act in my best interest, as a fiduciary?</th><td>Yes</td></tr>
<tr><th scope="row">Do you earn more if I pick certain products?</th><td>No</td></tr>
<tr><th scope="row">Can you beat the market?</th><td>No</td></tr>
<tr><th scope="row">What return should I expect after costs, inflation and taxes?</th><td>4% a year at most</td></tr>
</tbody></table></div>
<p>You can check any US adviser’s record for free at <a href="https://brokercheck.finra.org" rel="noopener">BrokerCheck</a> and at the <a href="https://adviserinfo.sec.gov" rel="noopener">SEC’s adviser search</a>. A fee of 1% a year sounds small. On $1 million it is $10,000, every year.</p>
${SERIES}
${NOTE}`,
    links: [['/playbooks/graham-market-check', 'The Graham market check (live)'], ['/playbooks/graham-stock-screen', 'The Graham stock screen (live)'], ['/treasury-yields', 'Treasury yields today'], ['/indicator/HQMCB10YR', 'High-quality corporate bond yield'], ['/inflation-rate', 'Inflation rate'], ['/i-bond-rate', 'I bond rate'], ['/etfs', 'Largest ETFs and what they hold']],
  },
  {
    slug: 'graham-seven-stock-tests',
    date: '2026-12-22', updated: '2026-12-24',
    title: 'Benjamin Graham’s seven stock tests, explained and updated for today',
    dek: 'Size, finances, profits, dividends, growth and two price limits: the checklist from The Intelligent Investor, what each test protects you from, and which ones need adjusting half a century later.',
    tags: ['Investing', 'Benjamin Graham', 'Stocks'],
    html: `
<p>Near the end of his career Benjamin Graham boiled stock selection for cautious investors down to seven checks. Five ask whether the business is solid. Two ask whether the price leaves room for error. A company has to pass all of them. We run the tests on roughly 1,800 US companies in the <a href="/playbooks/graham-stock-screen">Graham stock screen</a>, where you can also look up any ticker.</p>

<h2>The five quality tests</h2>
<h3>1. Big enough to take a punch</h3>
<p>Graham’s floor was $100 million of annual sales. That was 1972 money; adjusted for consumer prices it is a little over $800 million now, which is what our screen uses. In the 2024 edition Zweig sets a higher bar for a “large” company: a market value of $15 billion, or net worth of $5 billion and sales of $10 billion. Smaller companies can be fine investments, but one lost customer can sink them, so he left them to people who do more research.</p>
<h3>2. Able to pay its bills twice over</h3>
<p>Current assets (cash, receivables, inventory) should be at least double the bills due within a year. Long-term debt should be smaller than what is left after those bills are covered. Of all his tests this one ages worst. Many strong modern businesses collect from customers before they pay suppliers and deliberately run lean. Failing it is a reason to look at the cash flow, not proof of weakness.</p>
<h3>3. Ten years without a loss</h3>
<p>Any company can look good for three years. A decade normally contains a recession, an industry slump or both.</p>
<h3>4. A dividend that never stopped</h3>
<p>Twenty unbroken years was his standard, because a long record is hard to fake. Machine-readable SEC data starts too recently for that, so our screen asks for ten. You can see each record on our <a href="/dividends">dividend pages</a>.</p>
<h3>5. Some growth</h3>
<p>Earnings per share should be at least a third higher than ten years earlier, comparing a three-year average at each end. That is only about 3% a year. The point is to remove companies in decline, not to find stars.</p>

<h2>The two price tests</h2>
<h3>6. No more than 15 times average earnings</h3>
<p>The average covers the last three years, so one exceptional year cannot flatter the price. For the whole portfolio he wanted something tighter: an earnings yield at least equal to the yield on high-grade bonds. The higher bond yields are, the lower the P/E you should accept. At a 5% bond yield that means an average P/E of 20 at the very most; at 7.5%, about 13.</p>
<h3>7. No more than one and a half times book value</h3>
<p>A lower P/E can earn a higher price-to-book, as long as the two multiplied together stay at or below 22.5. A stock at 9 times earnings could sell for 2.5 times book. Solve that for price and you get the figure often called the Graham number.</p>

<h2>A worked example</h2>
<p>Take a company that earned $4, $5 and $6 a share over three years and has a book value of $40 a share. Average earnings are $5.</p>
<ul>
<li>The earnings rule allows up to 15 × $5 = $75.</li>
<li>The combined rule allows up to the square root of 22.5 × $5 × $40, which is about $67.</li>
<li>The lower figure wins, so $67 is the most he would pay. Note that using only the latest year’s $6 would have suggested $90.</li>
</ul>

<h2>Why he avoided growth stocks</h2>
<p>Graham liked fast-growing companies. He objected to their prices. When a wonderful future is already in the price, you can be right about the business and still lose money, and the slightest disappointment hurts twice: earnings fall short and so does the multiple. IBM, the great success story of his day, lost about half its market value twice within a decade while the business kept growing.</p>
<p>To see what a price assumes, he offered a rough formula: take twice the yearly growth you expect for the coming decade or so, add 8.5, and that is a fair P/E. Turn it around and a stock at 40 times earnings is counting on almost 16% growth a year for most of a decade. He meant it as a reality check and warned readers not to treat its output as a forecast.</p>

<h2>What active investors can do differently</h2>
<p>For readers prepared to work, Graham described three hunting grounds. All share one trait: most people do not want to be there.</p>
<ul>
<li><strong>Large companies out of favor.</strong> Big firms have the resources to recover and enough followers for the recovery to be noticed. Buying the lowest-P/E stocks in the Dow beat the average in most periods he studied from the late 1930s through the 1960s, though not in the last one he checked.</li>
<li><strong>True bargains.</strong> He wanted a value at least 50% above the price. The clearest cases sold for less than their working capital after subtracting every debt. He bought these by the dozen, since any single one could fail.</li>
<li><strong>Special situations,</strong> such as mergers and liquidations. He considered this work for professionals even then.</li>
</ul>
<p>He loosened the tests for this group: a current ratio of 1.5, five years without a loss, any dividend at all, and a price below 10 times earnings and close to tangible book value. The screen lists companies that qualify.</p>

<h2>How to use the tests now</h2>
<ol>
<li>Treat them as a filter that removes trouble, then research what is left.</li>
<li>Buy a group. He suggested 10 to 30 holdings because some will disappoint.</li>
<li>Check why a company fails. Missing on size or price is different from missing on finances.</li>
<li>Review once a year. A good list should not need frequent changes.</li>
<li>Do not relax the price tests because nothing passes. A short list is information about the market.</li>
</ol>

<h2>What the numbers cannot tell you</h2>
<p>The stock market is a poor teacher. A price can rise for reasons you never thought of, and you will still feel clever. So write your reasons down before you buy. The 2024 edition has a checklist for this. In our words:</p>
<ol>
<li>Have I read the last three annual reports and this year’s quarterly ones? Our <a href="/companies">company pages</a> link to the filings.</li>
<li>How are the managers paid, and do they do business with their own company? The yearly proxy statement says so.</li>
<li>What keeps competitors away, and will it still work in ten years?</li>
<li>Do the managers keep their promises and admit mistakes?</li>
<li>It is a year from now and the company is bankrupt. What went wrong?</li>
<li>What do I know that most other buyers do not?</li>
<li>How sure am I, in percent, and how long should it take?</li>
<li>If the market closed for five years, would I be happy to own this?</li>
</ol>
<p>If you cannot answer all eight, do not buy. If you are new to this, pick a few stocks on paper, leave them alone for a year and compare them with an index fund. It costs nothing to find out that you are not good at it.</p>
${SERIES}
${NOTE}`,
    links: [['/playbooks/graham-stock-screen', 'Run the seven tests on any company'], ['/playbooks/graham-market-check', 'The Graham market check'], ['/companies', 'Company financials from SEC filings'], ['/dividends', 'Dividend growth streaks'], ['/investor/berkshire-hathaway', 'What Graham’s best-known student owns'], ['/playbooks/buffett-indicator', 'The Buffett Indicator']],
  },
  {
    slug: 'graham-mr-market-margin-of-safety',
    date: '2026-12-22', updated: '2026-12-24',
    title: 'Mr. Market and margin of safety: Benjamin Graham’s two ideas for surviving a volatile market',
    dek: 'Prices swing far more than businesses do. Graham’s answer was a way of thinking about price swings and a rule for how much to pay. Here is how to use both, and the warning signs he watched near market tops.',
    tags: ['Investing', 'Benjamin Graham', 'Markets'],
    live: [
      ['VIXCLS', 'How agitated Mr. Market is right now.'],
      ['STLFSI4', 'Financial stress. Bargains tend to appear when it is high.'],
      ['GZSPREAD', 'Credit fear. Wide spreads mean lenders want a bigger margin of safety.'],
      ['HQMCB10YR', 'The bond yield that sets the bar for stocks.'],
    ],
    html: `
<p>In his preface to <em>The Intelligent Investor</em>, Warren Buffett singles out two chapters above the rest: the one on market swings and the one on margin of safety. The first is about controlling yourself. The second is about surviving being wrong.</p>

<h2>The partner who shouts a price every day</h2>
<p>Graham asked readers to imagine owning a slice of a private business with an unusual partner, Mr. Market. Every day he names a price at which he will buy your share or sell you his. On some days the figure is sensible. On others he is giddy or terrified, and the figure is absurd. He never minds being ignored, and he always comes back tomorrow.</p>
<p>The stock market is that partner. His quotes are useful when they are silly enough to trade on. The rest of the time they tell you about his mood and nothing about your company. An investor who feels poorer whenever the quote drops has turned an advantage, the option to trade at any moment, into a source of misery.</p>
<p>A practical version: before reacting to a price, ask whether you would have done anything if the market had been closed this month. If the business has not changed, the answer is usually no.</p>

<h2>Expect the swings in advance</h2>
<p>Graham told investors to assume that most of their stocks would, at some point in the next five years, rise by half from a low and fall by a third from a high. He called that likely, not merely possible. If you plan for it, a fall is an event you were waiting for. If you do not, it feels like an emergency.</p>
<p>He used the grocery chain A&amp;P to show how far quotes can stray. In 1938 the market valued the country’s largest retailer at less than its working capital. By 1961 it was paying 30 times earnings for the same company, just before profits went into a long decline. The crowd was wrong twice, in opposite directions.</p>

<h2>The price you pay decides how long you wait</h2>
<p>The 2024 edition has a good modern example. Somebody bought Amazon in December 1999, sure that it would become one of the greatest growth companies in history. That turned out to be right. But the stock cost 15 times yearly sales. It fell 94%, and it took ten years to show a small profit. Somebody else bought in September 2001, at 0.74 times sales. Ten years later that money had grown 35 times. It was the same company.</p>
<p>Whole markets can keep you waiting too. The Nasdaq needed 15 years to get back to its peak of 2000. Japan needed more than 30 to get back to 1989. And the climb is longer than the fall: after a loss of 55%, you need a gain of 122% to be even.</p>

<h2>Pricing, not timing</h2>
<p>There are two ways to try to profit from swings. <strong>Timing</strong> means guessing where the market goes next. <strong>Pricing</strong> means buying when something costs less than it is worth and holding off when it costs more. Graham thought ordinary investors could do the second and that attempting the first would turn them into speculators.</p>
<p>He distrusted formulas as well. Systems for calling the market attract followers because they worked in the past, and tend to stop working about when they become popular. He admitted that this had happened to one of his own.</p>
<p>His rule of thumb for behavior is easy to remember: do not buy right after a big rise or sell right after a big drop.</p>

<h2>What to ask on the day of a crash</h2>
<p>You have the option to sell. You do not have to use it. Zweig suggests imagining that a friend has lost this money and wants your advice. Then ask:</p>
<ul>
<li>Apart from the price, what has changed at the company?</li>
<li>How much tax would I pay if I sold?</li>
<li>Has it fallen this much before? What would have happened if I had sold then?</li>
<li>If I liked it at the old price, why do I not like it more now?</li>
</ul>
<p>You also have an advantage over the professionals. A fund manager who falls behind for a year loses clients. Nobody can fire you for waiting.</p>

<h2>Margin of safety</h2>
<p>Asked to compress sound investing into three words, Graham chose “margin of safety.” Pay enough less than something is worth that you can be wrong, or unlucky, and still come out all right. An engineer does the same when a bridge meant for 10-ton trucks is built to hold 30.</p>
<p>The idea looks different in each corner of a portfolio:</p>
<ul>
<li><strong>Bonds:</strong> a company that earns many times its interest bill can suffer a serious slump and still pay you. For an industrial company he wanted average pretax earnings of about seven times interest.</li>
<li><strong>Ordinary stocks:</strong> the margin is the gap between the earnings yield and the bond yield, accumulated over years. See <a href="/playbooks/graham-market-check">today’s gap</a>.</li>
<li><strong>Bargain stocks:</strong> it is the difference between price and a careful estimate of value. He looked for prices no higher than two thirds of value.</li>
<li><strong>Growth stocks:</strong> the margin depends on forecasts, so the forecasts have to be modest. Often the price leaves nothing over.</li>
</ul>
<p>Two consequences follow. Risk depends on price: a mediocre bond at a steep discount can be safer than a fine company at a silly multiple. And the margin works on averages. It tilts the odds, as the zeros on a roulette wheel tilt them toward the casino, so it needs many bets to show. That is why diversification goes with it.</p>

<h2>When to sell a stock that has fallen</h2>
<p>If you were wrong, selling is what keeps you from ruin. These checks are from the 2024 edition:</p>
<ol>
<li><strong>Set alarms.</strong> At 25%, 33% and 50% below your price, read your original reasons again.</li>
<li><strong>Look at the company.</strong> If the facts have changed for the worse, sell. If only the price has changed, your margin of safety has grown.</li>
<li><strong>Divide your price by ten.</strong> If you had paid only that, would you still want to keep it? If not, sell now.</li>
<li><strong>Watch your temper.</strong> If you are angry at people who disagree, you may be the one who is wrong.</li>
<li><strong>Use the loss.</strong> In the US it can lower your tax, by up to $3,000 of other income a year. The rest of the money can go into a broad index fund.</li>
</ol>

<h2>Where the big losses come from</h2>
<p>You might expect Graham to say that investors lose most by overpaying for great companies. He thought the larger damage came from buying <em>poor</em> companies in good times, when a couple of strong years are mistaken for lasting earning power.</p>

<h2>Signs of an overheated market</h2>
<p>Looking back over many cycles, he noted that market peaks tended to share the same features:</p>
<ol>
<li>Prices high compared with their own history.</li>
<li>High price-to-earnings ratios.</li>
<li>Dividend yields that look small beside bond yields.</li>
<li>A lot of buying with borrowed money.</li>
<li>A rush of new stock offerings of declining quality.</li>
</ol>
<p>The first four can be tracked in our <a href="/playbooks/graham-market-check">market check</a>. The fifth he took especially seriously. New issues come with a sales force attached, and companies choose to sell shares when conditions suit the seller. When small, unproven firms go public at higher valuations than established ones, he thought the end of the rise was near. His advice was to let others have the quick profits.</p>

<h2>Four habits from the business world</h2>
<p>Graham’s closing argument was that investing works best when it is run like a business. In our words:</p>
<ul>
<li>Understand what you own as well as a shopkeeper understands the stock on the shelves.</li>
<li>Let someone else manage your money only if you can check their work or have exceptional reason to trust them.</li>
<li>Commit money only when the arithmetic favors you, and stay away from deals with little to gain and a lot to lose.</li>
<li>When your facts and reasoning are sound, act on them. Other people disagreeing does not make you wrong, or right.</li>
</ul>
<p>He was encouraging about the odds. A satisfactory result is easier to get than most people assume. A brilliant one is harder than it looks.</p>
${SERIES}
${NOTE}`,
    links: [['/playbooks/graham-market-check', 'The Graham market check (live)'], ['/playbooks/graham-stock-screen', 'The Graham stock screen (live)'], ['/vix', 'VIX today'], ['/playbooks/buffett-indicator', 'The Buffett Indicator'], ['/investor/berkshire-hathaway', 'Berkshire Hathaway’s holdings'], ['/recession-indicators', 'Recession indicators']],
  },
  {
    slug: 'graham-reading-company-earnings',
    date: '2026-12-22', updated: '2026-12-24',
    title: 'How Benjamin Graham read an earnings report: seven traps in the headline number',
    dek: 'One-off charges, dilution, changing accounting rules and tax quirks can all bend earnings per share. Graham’s warnings are half a century old and still describe this quarter’s press releases.',
    tags: ['Investing', 'Benjamin Graham', 'Company financials'],
    html: `
<p>Benjamin Graham gave two pieces of advice about earnings and admitted that they pull in different directions. Do not take any single year seriously. And if you must look at short-term figures, check them for traps. Here are the traps, with the modern version of each and where to find the numbers. You can follow along with any company on our <a href="/companies">company pages</a>, which use figures taken directly from SEC filings.</p>

<h2>1. “Special” charges that keep happening</h2>
<p>A large company is always closing something, selling something or losing a lawsuit. When those costs are labeled unusual and left out of the headline figure, reported profit describes only the good news. Look back five or ten years. If special items turn up in most of them, they are a cost of doing business and belong in earnings.</p>
<p>The habit is common. The 2024 edition counts 68 companies in the S&amp;P 500 that booked a restructuring charge in every single year from 2013 to 2022. In 2022, 36 of them left it out of their “adjusted” profit. Our <a href="/playbooks/schilit-red-flags">accounting signs</a> page looks for this in any company you type in.</p>

<h2>2. The big bath</h2>
<p>When a year is already ruined, managers may be tempted to pile future costs into it. Investors have written the year off, and the following years look better than they should because the costs have been booked in advance. Graham saw a wave of this at the end of 1970. Be skeptical of a sharp recovery that follows an enormous write-off.</p>

<h2>3. Dilution</h2>
<p>Convertible bonds, warrants and employee stock options can all become new shares, and each one shrinks your slice. Use <strong>diluted</strong> earnings per share, the figure we show, not basic. He disliked warrants so much that he wanted them restricted by law. Today’s closest equivalent is heavy stock-based pay: check whether the share count is falling after all those buybacks or merely standing still.</p>
<p>Many companies leave stock pay out of their adjusted figures, as if the staff worked for free. Over ten years Salesforce reported $25.6 billion of adjusted operating profit. By the normal accounting rules it was $3.1 billion, and $14.1 billion of the difference was pay in stock. Microsoft paid out $48.1 billion in stock over the same ten years and never left it out.</p>

<h2>4. Borrowed tax breaks</h2>
<p>A company with past losses may pay little tax for a few years, which inflates profit until the credits run out. Value the business as if it paid the normal rate, then add something extra for the temporary benefit.</p>

<h2>5. Changes in method</h2>
<p>Slower depreciation, a different inventory rule, or spreading development costs over several years can raise profit without anyone selling an extra unit. Graham pointed to one manufacturer whose impressive 20% gain owed about half to a switch in depreciation. The notes to the annual report disclose such changes. That is the place to look.</p>

<h2>6. Profits bought with acquisitions and debt</h2>
<p>He took apart several companies that grew by buying others with borrowed money or freshly issued securities. Sales soared and so did interest costs. Growth that needs constant deals deserves more suspicion than growth that pays for itself. Compare <a href="/rankings/fcf">free cash flow</a> with net income: if profit rises for years while cash does not, ask why.</p>

<h2>7. Precision about the future</h2>
<p>The more a valuation rests on distant forecasts, the more mathematical it tends to look and the less it should be trusted. A small change in an assumed growth rate, carried forward 15 years, can halve the answer. Graham said that after decades on Wall Street he had not seen a dependable valuation that needed more than arithmetic and simple algebra.</p>

<h2>What to do instead</h2>
<ul>
<li><strong>Average.</strong> Seven to ten years of earnings, special items included, says more about earning power than the latest quarter.</li>
<li><strong>Measure growth from averages.</strong> Compare the latest three-year average with the one ten years earlier.</li>
<li><strong>Separate the past from the forecast.</strong> Work out what the record alone would justify, then decide how much to add or subtract for the future. You will see exactly how much of the price is hope.</li>
<li><strong>Look at debt first.</strong> When the Penn Central railroad collapsed in 1970, basic checks such as interest coverage had been failing for years, and the company had long been paying almost no income tax on the profits it reported.</li>
</ul>

<h2>Judging the people in charge</h2>
<p>Graham thought good management shows up in the results, so counting it again as a separate reason to pay more leads to overpaying. He still wanted shareholders to behave like owners. Ask questions when returns are poor, worse than those of similar companies, and the share price has lagged for years.</p>
<p>Dividends were part of that test. He argued that a company should either pay out a good share of its profits, around two thirds in his day, or show that the money it kept has raised earnings per share. Keeping cash to expand a mediocre business did not count. Many companies now return cash through buybacks instead. The same question applies: did each dollar kept or spent leave the remaining owners better off? Our <a href="/dividends">dividend pages</a> show payout ratios and whether free cash flow covers them, and <a href="/insider-trading">insider filings</a> show what executives do with their own shares.</p>

<h2>A ten-minute routine</h2>
<ol>
<li>Open ten years of diluted earnings per share. Any losses? Any wild jumps?</li>
<li>Average the last three years and compare with the headline number.</li>
<li>Check the share count: up, down or flat?</li>
<li>Compare free cash flow with net income.</li>
<li>Compare long-term debt with working capital and with yearly profit.</li>
<li>Read the notes on accounting changes, special items and lawsuits.</li>
<li>Only then look at the price. The <a href="/playbooks/graham-stock-screen">Graham stock screen</a> does the arithmetic.</li>
</ol>
${SERIES}
${NOTE}`,
    links: [['/playbooks/graham-stock-screen', 'The Graham stock screen'], ['/companies', 'Company financials from SEC filings'], ['/earnings-calendar', 'Earnings calendar'], ['/rankings/fcf', 'Companies with the most free cash flow'], ['/dividends', 'Dividends and payout ratios'], ['/insider-trading', 'Insider trading']],
  },
  {
    slug: 'graham-company-failures-and-look-alikes',
    date: '2026-12-22', updated: '2026-12-24',
    title: 'How popular stocks blow up: Benjamin Graham’s company stories and the warning signs they share',
    dek: 'A giant railroad, a deal-hungry conglomerate, a minnow that swallowed a steelmaker and a hot new issue. What gave each one away beforehand, what happened when Graham compared dull companies with exciting ones, and a checklist you can run on any stock.',
    tags: ['Investing', 'Benjamin Graham', 'Stocks'],
    html: `
<p>Late in <em>The Intelligent Investor</em>, Benjamin Graham stops giving rules and starts telling stories about real companies. Four of them went badly wrong around 1970. Sixteen more are lined up in pairs, usually a plain business next to a fashionable one. Jason Zweig, who writes the commentary, repeated the exercise in 2003 with companies from the dot-com years, and again in 2024 with the favorites of the pandemic. The names change. The warning signs do not.</p>

<h2>Four ways to lose everything</h2>
<h3>The giant nobody checked: Penn Central</h3>
<p>The country’s largest railroad went bankrupt in 1970, and its shares and bonds were still sitting in cautious portfolios. In 1968 the stock had reached 24 times reported earnings. Yet pretax profit covered interest less than twice over, costs ran well above those of better railroads, and the company had gone years without paying meaningful income tax, which should have made people wonder how real the profits were. Bondholders could have switched into a sounder utility bond at almost the same price.</p>
<p><strong>Lesson:</strong> size is not safety. Three basic checks, done once a year, were enough.</p>
<h3>The empire built on debt: Ling-Temco-Vought</h3>
<p>Sales went from $7 million in 1958 to $2.8 billion in 1968, mostly by buying other companies. Debt rose with it, to more than $1.8 billion in 1969. Two years of losses then wiped out more than the company had earned in its whole history, and the shares fell from about $170 to about $7. Graham kept his sharpest question for the banks that went on lending.</p>
<p><strong>Lesson:</strong> when growth comes from deals, look at what is owed before looking at what is sold.</p>
<h3>The minnow and the whale: NVF and Sharon Steel</h3>
<p>A small plastics maker took over a steel company seven times its size and paid with newly printed bonds and warrants. The bonds quickly traded at around 40 cents on the dollar. Once an odd “asset” made of future borrowing costs was removed, almost nothing was left for shareholders. A stock guide later showed the shares at only two times earnings, the lowest multiple in the book. The figure ignored a flood of potential new shares.</p>
<p><strong>Lesson:</strong> a P/E that looks too good usually has something wrong with the E.</p>
<h3>The hot new issue: AAA Enterprises</h3>
<p>A mobile-home seller with a franchising idea went public at $13 in March 1969. The price soon doubled, to about 115 times its best year of earnings. Before the year was out it had lost nearly all its capital. Even so, the market still valued it at some $25 million at year-end. It filed for bankruptcy in January 1971.</p>
<p><strong>Lesson:</strong> a first-day jump tells you about the demand for the story. It says nothing about the business.</p>

<h2>The same stories in 2020 and 2021</h2>
<div class="table-wrap"><table>
<thead><tr><th>Company</th><th>What people paid for</th><th>What happened</th></tr></thead>
<tbody>
<tr><td>Nikola, electric trucks</td><td>Over $30 billion in June 2020, before it had sold a single vehicle. In its best-known video, the truck was rolling downhill.</td><td>Down 98% by the end of 2023. <a href="https://www.cbsnews.com/amp/news/nikola-founder-trevor-milton-pardoned-by-trump-instagram" rel="noopener">Bankrupt in February 2025</a>.</td></tr>
<tr><td>Peloton, exercise bikes</td><td>The idea that people would never go back to the gym. Up 434% in 2020.</td><td>Down 76%, 78% and 23% in the next three years.</td></tr>
<tr><td>Virgin Galactic, space tourism</td><td>About $14 billion in early 2021, for a company with $238,000 of sales the year before.</td><td>Worth 96% less by October 2023.</td></tr>
<tr><td>VinFast, electric cars</td><td>$190 billion in August 2023, twice as much as Ford and General Motors together. It had sold 740 cars in the US.</td><td>Down more than 90% in two months.</td></tr>
<tr><td>Bed Bath &amp; Beyond, a store chain</td><td>Hope. Traders kept buying after it warned that it might not survive.</td><td>Worth nothing in September 2023. Since 2012 it had spent $8.3 billion buying its own stock.</td></tr>
</tbody></table></div>
<p><strong>Lesson:</strong> people who lost money on one craze often swear off that craze. The better lesson is to stop chasing crazes.</p>

<h2>Dull against exciting</h2>
<p>Graham’s pairs were picked from neighbors on the stock-exchange list, and he admitted choosing them to make a point. These are the ones that still teach something.</p>
<div class="table-wrap"><table>
<thead><tr><th>Exciting, and dull</th><th>What happened</th></tr></thead>
<tbody>
<tr><td>National General, a sprawling conglomerate<br><span class="muted small">and National Presto, a pressure-cooker maker</span></td><td>69 times earnings, counting its warrants, against 7 (end of 1968).<br><strong>Then:</strong> National General lost $46 million in 1969. Presto’s profits kept growing, though its shares fell in 1970 too.</td></tr>
<tr><td>H&amp;R Block<br><span class="muted small">and Blue Bell, work clothes</span></td><td>Over 100 times earnings against 11 (end of 1969).<br><strong>Then:</strong> both rose by early 1971, Blue Bell by far more.</td></tr>
<tr><td>McGraw-Hill<br><span class="muted small">and McGraw Edison</span></td><td>35 times earnings, with profits already slipping, against less than half that (end of 1968).<br><strong>Then:</strong> McGraw-Hill fell to 10 in 1970, from 56 at its 1967 high.</td></tr>
<tr><td>Air Products<br><span class="muted small">and Air Reduction</span></td><td>16.5 times earnings against 9 (end of 1969).<br><strong>Then:</strong> the better company fell less in the 1970 slump. The cheaper one bounced back further.</td></tr>
<tr><td>Cisco<br><span class="muted small">and Sysco, food for restaurants and schools</span></td><td>219 times earnings against 26 (March 2000; Zweig’s pair).<br><strong>Then:</strong> by the end of 2002 Cisco had lost about three quarters of its value and Sysco had gained 56%.</td></tr>
<tr><td>Block, card payments by phone<br><span class="muted small">and H&amp;R Block, tax returns</span></td><td>Over 550 times earnings for Block (end of 2020; Zweig’s pair). H&amp;R Block sold for about 9 times earnings in late 2023.<br><strong>Then:</strong> from 2021 to 2023 Block lost almost two thirds, and H&amp;R Block tripled. Over all the years since it went public in 2015, Block still made more, for anyone who sat through a fall of 86%.</td></tr>
<tr><td>AMC, movie theaters<br><span class="muted small">and AMETEK, instruments</span></td><td>AMC rose 3,050% in five months of 2021 while its sales were half of what they had been in 2017. AMETEK rose 14%.<br><strong>Then:</strong> AMC fell 76% in 2022 and 83% in 2023.</td></tr>
</tbody></table></div>
<p>Three points are easy to miss.</p>
<ul>
<li><strong>The exciting company was often a good one.</strong> H&amp;R Block, McGraw-Hill (now <a href="/company/SPGI">S&amp;P Global</a>), <a href="/company/APD">Air Products</a> and <a href="/company/CSCO">Cisco</a> are all still in business. The trouble was the price.</li>
<li><strong>Overpriced does not mean about to fall.</strong> Block rose by about a third from a level Graham thought already inflated. He took that as a warning against betting on declines. Tesla is the modern case. Analysts called it far too expensive in 2013. From the start of 2011 to the end of 2021 it rose 18,400%.</li>
<li><strong>Cheap alone is not enough.</strong> International Harvester sold for 41% less than its net worth and Graham still passed, because its returns were too poor.</li>
</ul>

<h2>The checklist hidden in the stories</h2>
<ol>
<li><strong>Is growth bought or built?</strong> Zweig gets suspicious once a company averages more than two or three takeovers a year.</li>
<li><strong>Does cash back up the profit?</strong> Compare operating cash flow with net income over several years. Then see whether the company keeps selling shares or borrowing just to stand still. Our <a href="/companies">company pages</a> show both lines from SEC filings.</li>
<li><strong>Can it carry the debt?</strong> Zweig suggests long-term debt below half of total capital. Graham wanted profits to cover interest many times over.</li>
<li><strong>Are customers paying?</strong> Before their collapses, Nortel’s unpaid bills and inventory were swelling, and Lucent was lending customers the money to buy its products.</li>
<li><strong>Who is on the other side of the deal?</strong> Enron’s 1999 proxy statement disclosed that its finance chief ran partnerships that were buying Enron’s own assets. Read the section on transactions with insiders, and check whether executives are <a href="/insider-trading">buying or selling</a>.</li>
<li><strong>How many new shares are waiting?</strong> Options, warrants and convertibles all count. Use diluted figures.</li>
<li><strong>What must go right to justify the price?</strong> If you cannot answer in one sentence, treat the purchase as a speculation and size it that way.</li>
</ol>
<p>You will not catch every fraud with seven questions. You will avoid most of the companies that need one to survive. To see which businesses pass Graham’s own numerical tests, use the <a href="/playbooks/graham-stock-screen">stock screen</a>.</p>
${SERIES}
${NOTE}`,
    links: [['/playbooks/graham-stock-screen', 'Run Graham’s tests on any company'], ['/companies', 'Company financials from SEC filings'], ['/company/CSCO', 'Cisco’s financials today'], ['/company/SYY', 'Sysco’s financials today'], ['/insider-trading', 'Insider trading'], ['/rankings/fcf', 'Companies with the most free cash flow']],
  },
  {
    slug: 'graham-autopilot-portfolio',
    date: '2026-12-22', updated: '2026-12-24',
    title: 'The autopilot portfolio: The Intelligent Investor for people who would rather not pick stocks',
    dek: 'Index funds, automatic monthly investing, regular rebalancing and a realistic idea of returns. What Jason Zweig’s commentary adds to Benjamin Graham’s plan, with today’s numbers in the formula.',
    tags: ['Investing', 'Benjamin Graham', 'ETFs'],
    live: [
      ['T10YIE', 'The inflation part of the return formula.'],
      ['DFII10', 'What a Treasury bond pays on top of inflation, with no credit risk. A useful hurdle for stocks.'],
      ['HQMCB10YR', 'What good corporate bonds pay for comparison.'],
      ['CPIAUCSL', 'What your return has to beat before you are better off.'],
    ],
    html: `
<p>Benjamin Graham finished revising <em>The Intelligent Investor</em> in the early 1970s, before index funds were sold to the public and before most Americans had a 401(k). The editions sold today include commentary after each chapter by the journalist Jason Zweig. He wrote it in 2003, after the dot-com crash, and rewrote it for the third edition in 2024. For someone who does not want to analyze companies, his additions are the most practical part of the book.</p>

<h2>What return is realistic?</h2>
<p>Past averages are a poor guide, because they depend on where prices started. The 2024 edition uses a simple sum instead, known as the Gordon equation:</p>
<ul>
<li>the dividend yield;</li>
<li>plus the growth of dividends after inflation, which averaged 2.2% a year over the past half century.</li>
</ul>
<p>In early 2024 that came to 1.4% + 2.2% = <strong>3.6% a year after inflation</strong>. With current figures, dividends are about 1.7% of market value for US nonfinancial corporations, so the answer is about 3.9% after inflation. Add expected inflation of about 2.1% and it is <strong>about 6% a year before costs</strong>. High-quality 10-year corporate bonds yielded 5.9% in November 2026, so by this sum stocks offer hardly anything extra. Two cautions apply. The sum assumes that prices relative to profits stay where they are, and it leaves out share buybacks, which are larger now and could add to growth per share. The live version is in the <a href="/playbooks/graham-market-check">Graham market check</a>.</p>

<h2>Own everything, automatically</h2>
<p>A fund that holds the whole market takes away the hardest questions: which stock, which sector, which manager. Zweig’s example from the 2003 edition, for someone with $500 a month, is three funds: $300 in the total US market, $100 in foreign stocks and $100 in US bonds. You can see what is inside funds of each type on our pages for <a href="/etf/VTI">VTI</a>, <a href="/etf/VXUS">VXUS</a> and <a href="/etf/BND">BND</a>, which are examples and not recommendations.</p>
<p>At the end of 2023 there were more than 3,300 exchange-traded funds in the US, and most are not what you want. Three checks from the 2024 edition, easy to remember because they spell ETF:</p>
<ul>
<li><strong>Efficiency:</strong> a yearly cost of 0.10% or less.</li>
<li><strong>Tradability:</strong> at least $250,000 traded a day, and no more than 0.05% between the buying and the selling price.</li>
<li><strong>Fit:</strong> it covers the whole market you want. Leave out funds built around a theme.</li>
</ul>
<p>A theme fund shows why. ARK Innovation gained 153% in 2020, and in the months around the end of that year about $13 billion poured in. The fund then lost 23% and 67% in the next two years. It had a good record on paper. Its owners together lost as much as $10 billion.</p>
<p>Then have the money moved every month without asking you. A fixed dollar amount buys more shares after a fall and fewer after a rise. The same edition cites a striking case from Ibbotson Associates: $12,000 put into large US stocks at once in September 1929 had shrunk to about $7,200 ten years later, while $100 a month over the same decade grew to about $15,600. The monthly saver kept buying at Depression prices. In a market that mostly rises, investing a lump sum early has usually done better, so treat this as protection against bad timing and your own nerves, not as a way to earn more.</p>

<h2>Set the mix by your life, not your age</h2>
<p>The old rule of subtracting your age from 100 gets little sympathy here. A wealthy retiree investing for grandchildren can hold more stocks than a 25-year-old saving for a down payment. Better questions are how secure your job is, who depends on you, when you will need the money, and what you did in the last crash.</p>
<p>Graham’s limits still apply: at least 25% in bonds or cash. In 2003 Zweig allowed an all-stock portfolio only for a small group. They have a year of family expenses in cash and 20 years or more to go, and they have already been through a bear market without selling.</p>
<p>Rebalance on fixed dates. Zweig suggested every six months in 2003 and once a year in 2024. Graham’s own version waits until the mix has drifted by about five points. Any of them works; choosing one in advance is what matters. Doing it inside a retirement account avoids a tax bill. The <a href="/playbooks/graham-stock-screen#mix">rebalancing helper</a> does the sums.</p>

<h2>The things you can control</h2>
<div class="table-wrap"><table>
<thead><tr><th>You control</th><th>In practice</th></tr></thead>
<tbody>
<tr><td>Costs</td><td>Choose low-fee funds. A good year may not repeat, but the fee comes out every year.</td></tr>
<tr><td>Taxes</td><td>Hold for years, and keep taxable bonds in retirement accounts. See this year’s <a href="/contribution-limits">contribution limits</a>.</td></tr>
<tr><td>Risk</td><td>Decide the stock share first and spread the rest widely. In 2003 he was comfortable with as much as a third of the stock portion in foreign markets.</td></tr>
<tr><td>Expectations</td><td>Plan on something like the estimate above, then ask our <a href="/retirement-calculator">retirement calculator</a> whether you save enough.</td></tr>
<tr><td>Behavior</td><td>Automate, look less often, and write your plan down before you need it.</td></tr>
</tbody></table></div>

<h2>If you want to pick stocks anyway</h2>
<p>Know the odds first. Hendrik Bessembinder studied all 28,114 US stocks from 1926 to 2022. Six in ten lost their owners money. Just 966 of them, or 3.4%, made all of the market’s net gain, and 25 made a third of it. If you miss those few, you trail the index. If you own the index, you have them.</p>
<p>So keep most of your stock money in the index fund. Practice on paper for a year and compare your choices with the index. If you are behind, you have learned something for free. Money for pure speculation belongs in a separate account at another broker. The limit was 10% in the 2003 edition. In 2024 it is 5%, and you never add to it.</p>

<h2>Choosing an active fund</h2>
<p>Star managers leave, success attracts more money than a strategy can handle, and small trial funds are advertised only when they have done well. That is why last year’s winners rarely repeat. The numbers in the 2024 edition are hard to argue with. Of the funds that buy large US stocks, 10.5% survived the ten years to June 2023 and beat their index. Of the best quarter of all US stock funds in 2020, 4.1% were still in the best quarter a year later, and none the year after that. If you still want one, look for low fees (the average is 1.15% a year, plus about half a point in trading costs), managers with their own savings in the fund, holdings that differ from the index, and a willingness to turn new money away. Be ready to sit through three bad years.</p>

<h2>Why losses matter more than gains</h2>
<p>The arithmetic is lopsided:</p>
<div class="table-wrap"><table>
<thead><tr><th>If you lose</th><th>You need this gain to get back to even</th></tr></thead>
<tbody>
<tr><td>10%</td><td>11%</td></tr>
<tr><td>25%</td><td>33%</td></tr>
<tr><td>50%</td><td>100%</td></tr>
<tr><td>75%</td><td>300%</td></tr>
<tr><td>95%</td><td>1,900%</td></tr>
</tbody></table></div>
<p>The feelings are lopsided as well. The psychologists Daniel Kahneman and Amos Tversky found that a loss hurts about twice as much as an equal gain pleases. So before buying anything, ask two questions. How often have I been right about decisions like this? And if I am wrong this time, will I still be fine? You cannot do much about the first. Diversifying and keeping some cash take care of the second.</p>

<h2>When to pay for advice</h2>
<p>Consider it if your losses were much worse than the market’s, if you cannot keep to a budget, if everything you own rises and falls together, or if your life has just changed. Check the adviser’s record with regulators before you hand over money, ask how they are paid, and expect them to ask you hard questions too. A good one spends as much effort managing your behavior as your money.</p>
${SERIES}
${NOTE}`,
    links: [['/playbooks/graham-market-check', 'The Graham market check (live)'], ['/etfs', 'Largest ETFs and what they hold'], ['/compare-etfs', 'Compare ETFs side by side'], ['/retirement-calculator', 'Retirement calculator'], ['/contribution-limits', '401(k) and IRA contribution limits'], ['/indicator/T10YIE', 'Expected inflation'], ['/i-bond-rate', 'I bond rate']],
  },
];
