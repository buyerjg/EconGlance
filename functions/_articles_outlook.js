// Year-ahead article: what large banks forecast for 2027, where they part, and which published numbers will decide.
// Forecasts are taken from the banks' own pages (linked). Market figures are frozen at the date of publication (Treasury yields and
// Brent of December 22, 2026). Bond returns: a par bond bought at that day's yield and sold one year later, semiannual coupons.
const GS27 = 'https://www.goldmansachs.com/insights/articles/the-global-economy-is-forecast-to-grow-2-point-8-percent-in-2027-as-oil-prices-decline';
const GS26 = 'https://www.goldmansachs.com/insights/articles/us-gdp-growth-is-projected-to-outperform-economist-forecasts-in-2026';
const JPM = 'https://www.jpmorgan.com/insights/global-research/outlook/market-outlook';
const DWS = 'https://www.deutsche-am.com/en-us/insights/cio-view/quarterly-market-outlook/';
const AM = 'https://am.jpmorgan.com/ie/en/asset-management/institutional/insights/market-insights/investment-outlook/';
const a = (href, text) => `<a href="${href}" rel="noopener">${text}</a>`;

export const OUTLOOK_ARTICLES = [
  {
    slug: '2027-outlook-where-big-banks-disagree',
    date: '2026-12-26',
    title: '2027 outlook: where the big banks disagree, and the numbers that will settle it',
    dek: 'Goldman Sachs, J.P. Morgan and DWS all expect growth next year. They split on interest rates, on Europe and on who profits from AI. Here is what each view needs to come true, and when you will know.',
    tags: ['Markets', 'Interest rates', 'Investing'],
    live: [
      ['PCEPILFE', 'The inflation measure the Fed watches. The whole argument about rates turns on it.'],
      ['DGS10', 'Goldman expects 4.6% at the end of 2027, DWS 4.7%, J.P. Morgan 4.95%.'],
      ['DGS2', 'What you earn without betting on where long-term rates go.'],
      ['DFEDTARU', 'The top of the Fed’s range.'],
      ['DCOILBRENTEU', 'Goldman and J.P. Morgan both expect it to get cheaper.'],
    ],
    html: `
<p>A forecast is most useful when you know what would prove it wrong. So we read the 2027 outlooks of three large firms and asked one question of each: which number has to move, by how much, and on what date will we see it?</p>
<p>First, a look at how last year’s forecasts did.</p>

<h2>Last year they got stocks right and the reasons wrong</h2>
<p>These are the main calls for 2026, next to what happened.</p>
<div class="table-wrap"><table class="playbook"><thead><tr><th>The call for 2026</th><th>What happened</th></tr></thead><tbody>
<tr><th scope="row">Stocks: strategists expected the S&amp;P 500 to end near ${a('https://www.bnnbloomberg.ca/business/2025/12/24/what-to-expect-in-2026-brokerage-forecasts-for-sp-500-global-gdp/', '7,490')}</th><td><strong>Close.</strong> It stood at ${a('https://finance.yahoo.com/quote/%5EGSPC/history/', '7,431')} on December 24.</td></tr>
<tr><th scope="row">Growth: Goldman expected ${a(GS26, '2.5%')} for the US</th><td><strong>A little low.</strong> The Fed now estimates ${a('https://www.schwab.com/learn/story/fomc-meeting', '2.9%')}.</td></tr>
<tr><th scope="row">Inflation: Goldman expected core prices to be rising 2.1% a year by December</th><td><strong>Wrong.</strong> The rate was 3.4% in November.</td></tr>
<tr><th scope="row">The Fed: Goldman expected two rate cuts</th><td><strong>Wrong direction.</strong> There were two increases.</td></tr>
</tbody></table></div>
<p>Goldman had called low inflation one of its strongest convictions. An oil shock got in the way. Yet stocks finished almost where the average strategist said they would, because company profits grew enough to make up for higher rates. Two lessons follow. A price target can come true by luck. And the number a bank is surest about deserves the closest watch.</p>

<h2>What they agree on for 2027</h2>
<p>All three expect the world economy to keep growing. Goldman puts global growth at ${a(GS27, '2.8%')}, J.P. Morgan at ${a(JPM, '2.7%')}, and both expect oil to get cheaper. J.P. Morgan and ${a('https://funds.deutsche-am.com/en-ch/inform/markets/market-outlook/market-and-macro/', 'DWS')}, the fund manager owned mostly by Deutsche Bank, both have the S&amp;P 500 at 8,200 in December 2027, about 10% above today. None of them promises a smooth ride: DWS and J.P. Morgan’s fund arm both expect more ups and downs, and Goldman says the risks lean to the downside.</p>

<h2>Split 1: do interest rates come down?</h2>
<p>Goldman says yes, late in the year. It expects one more increase in March, a first cut at the end of 2027 and three more in 2028. J.P. Morgan expects increases in January and March, and then a long wait. The Fed’s own officials pencil in two more increases in 2027.</p>
<p>The deciding number is <a href="/pce/2026-11">core PCE inflation</a>. Goldman has it falling to 2.4% by the end of 2027. For that, prices can rise only about 0.2% a month. Over the past three months they rose 0.3% a month. So this forecast needs a real slowdown, and Goldman expects it from spring, when last year’s tariff increases drop out of the yearly comparison.</p>
<p><strong>When you will know:</strong> the April 29 and May 27 reports. If the monthly figure is still 0.3% by then, the “higher for longer” side is winning.</p>

<h3>What that means for bonds</h3>
<p>The forecasts for the 10-year Treasury yield look close together: ${a('https://investinglive.com/central-banks/goldman-sachs-sees-a-shallow-fed-hiking-cycle-and-10-year-treasuries-easing-to-4-6-by-end-2027', '4.6%')} at Goldman, ${a(DWS, '4.7%')} at DWS and ${a(JPM, '4.95%')} at J.P. Morgan. In dollars the gap is wider. This is what a 10-year Treasury bought at 5.02% would return in one year, by our calculation:</p>
<div class="table-wrap"><table class="narrow-table"><thead><tr><th>If the yield ends at</th><th class="num">One-year return</th></tr></thead><tbody>
<tr><th scope="row">4.60% (Goldman)</th><td class="num">8.1%</td></tr>
<tr><th scope="row">4.70% (DWS)</th><td class="num">7.3%</td></tr>
<tr><th scope="row">4.95% (J.P. Morgan)</th><td class="num">5.5%</td></tr>
<tr><th scope="row">5.02% (no change)</th><td class="num">5.0%</td></tr>
<tr><th scope="row">6.02% (one point up)</th><td class="num">−1.9%</td></tr>
</tbody></table></div>
<p>A one-year Treasury pays 4.74% with none of that uncertainty. So if J.P. Morgan is right, taking the risk of a long bond earns you less than a point extra. If Goldman is right, it earns more than three. The 10-year has some padding: its yield could climb to about 5.75% before you lost money over the year. A 30-year bond has far less. One point up would cost it nearly 8%.</p>

<h2>Split 2: who makes money from AI?</h2>
<p>Nobody expects the spending to stop. Goldman sees worldwide AI investment going from $1.1 trillion to $1.8 trillion. But it also expects the <em>pace</em> of growth, measured against the economy, to peak in the first half of 2027. That matters, because the companies that sell the equipment are priced for growth, not for a high plateau.</p>
<p>J.P. Morgan’s fund arm makes a related point. The five biggest spenders plan more than $1 trillion a year, and their ${a(`${AM}tech-ai-risk-management/`, 'free cash flow is turning negative')}. Free cash flow is what is left after paying the bills and the building costs. They are borrowing to fill the gap. A slowdown in spending would be good news for those five and bad news for their suppliers.</p>
<p>It is a familiar pattern: high returns attract money, money builds capacity, and capacity brings returns down. Our <a href="/playbooks/capital-cycle-check">capital cycle check</a> shows how to look for it in any company.</p>
<p><strong>When you will know:</strong> the big technology companies report in late January and late April. Skip the headline spending figure. Look at free cash flow, and at whether next year’s spending plan went up by more or by less than last time.</p>

<h2>Split 3: America or Europe?</h2>
<p>Goldman is cautious on Europe. It expects high energy costs to reach household bills this winter, and it worries about France’s budget. J.P. Morgan’s fund managers see the same region as ${a(`${AM}european-equities-ai-opportunity/`, 'a way to spread your risk')}. Their case is that European indexes are full of banks, insurers, drug makers and telephone companies. Those businesses can use AI without paying to build it.</p>
<p>Both can be right. One is talking about the economy, the other about share prices, and the two often go separate ways.</p>
<p><strong>When you will know:</strong> watch oil first. Brent crude cost $93 a barrel on December 22. Goldman’s forecast has it at $78 by the end of 2027. If it stays above $90, Europe’s problem lasts longer, and so does America’s inflation.</p>

<h2>Which parts of the market each future favors</h2>
<p>This is our reading, not the banks’. No sector wins in every case, which is the point of the table.</p>
<div class="table-wrap"><table class="playbook"><thead><tr><th>If this happens</th><th>Better placed, and what could spoil it</th></tr></thead><tbody>
<tr><th scope="row">Inflation cools and rates fall</th><td><strong>Long-term bonds, utilities, real estate, smaller companies.</strong> They borrow a lot or pay steady income. Spoiler: heavy government borrowing keeps long-term rates up anyway.</td></tr>
<tr><th scope="row">Rates stay high</th><td><strong>Short-term Treasuries, banks, companies with little debt.</strong> Spoiler for banks: loans going bad.</td></tr>
<tr><th scope="row">AI spending slows but AI keeps spreading</th><td><strong>Users of AI: health care, finance, business software.</strong> Spoiler: software that AI can replace, not improve.</td></tr>
<tr><th scope="row">AI spending keeps speeding up</th><td><strong>Chips, electrical equipment, power.</strong> Spoiler: these fall together when spending plans are cut, so owning all three is one bet, not three.</td></tr>
<tr><th scope="row">Oil jumps again</th><td><strong>Energy producers and cash.</strong> Stocks and long-term bonds can fall at the same time, as they did in 2022.</td></tr>
</tbody></table></div>

<h2>The dates to put in your calendar</h2>
<ul>
<li><strong>Late January:</strong> big technology earnings.</li>
<li><strong>March 17:</strong> <a href="/fomc">Fed decision</a> with new forecasts. Goldman and J.P. Morgan both expect an increase that day. What counts is whether officials still show more to come.</li>
<li><strong>April 29 and May 27:</strong> core PCE for March and April, the first test of the spring slowdown.</li>
<li><strong>Late April:</strong> technology earnings again, inside the window when Goldman expects the AI pace to peak.</li>
<li><strong>June 9:</strong> Fed decision with new forecasts. By now one side of the rate argument should look clearly better.</li>
</ul>
<p>The exact days for every report are on our <a href="/economic-calendar">economic calendar</a>.</p>

<h2>How to use this</h2>
<p>You do not have to pick a winner. Last year’s forecasters had the wrong inflation, the wrong Fed and the right stock market, which shows how little a good story is worth on its own. A sturdier approach is to ask which of the five futures above would hurt you most, and check whether everything you own depends on avoiding it.</p>
<p class="note">Forecasts come from the firms’ published outlooks, read on December 26, 2026, and may have changed since. Treasury yields and the oil price are from December 22, 2026. Growth in the first table compares the fourth quarter with a year earlier. The strategists’ average is a Reuters poll from December 2025. Core PCE figures are our calculation from Bureau of Economic Analysis data. Bond returns assume you buy at face value and sell after one year, before taxes. We are not affiliated with any firm named here. For information only, not investment advice.</p>`,
    links: [['/economic-calendar', 'Every release date'], ['/playbooks/capital-cycle-check', 'Test a company for overbuilding'], ['/treasury-yields', 'Treasury yields today'], ['/recession-indicators', 'Which warning signs worked']],
  },
];
