// Outlook articles. The first (health care, December 30, 2026) has its sources in HC below; its estimates are explained in the note at its end.
// Year-ahead article: what large banks forecast for 2027, where they part, and which published numbers will decide.
// Forecasts are taken from the banks' own pages (linked). Market figures are frozen at the date of publication (Treasury yields and
// Brent of December 22, 2026). Bond returns: a par bond bought at that day's yield and sold one year later, semiannual coupons.
const GS27 = 'https://www.goldmansachs.com/insights/articles/the-global-economy-is-forecast-to-grow-2-point-8-percent-in-2027-as-oil-prices-decline';
const GS26 = 'https://www.goldmansachs.com/insights/articles/us-gdp-growth-is-projected-to-outperform-economist-forecasts-in-2026';
const JPM = 'https://www.jpmorgan.com/insights/global-research/outlook/market-outlook';
const DWS = 'https://www.deutsche-am.com/en-us/insights/cio-view/quarterly-market-outlook/';
const AM = 'https://am.jpmorgan.com/ie/en/asset-management/institutional/insights/market-insights/investment-outlook/';
const a = (href, text) => `<a href="${href}" rel="noopener">${text}</a>`;

// Sources for the health care article (company filings with the SEC where one exists).
const SEC = 'https://www.sec.gov/Archives/edgar/data';
const HC = {
  reuters: 'https://srnnews.com/healthcare-stocks-prove-an-antidote-to-tech-tremors/',
  schwab: 'https://www.schwab.com/learn/story/stock-sector-outlook',
  factsetApr: 'https://advantage.factset.com/hubfs/Website/Resources%20Section/Research%20Desk/Earnings%20Insight/EarningsInsight_041026A.pdf',
  factsetDec: 'https://advantage.factset.com/hubfs/Website/Resources%20Section/Research%20Desk/Earnings%20Insight/EarningsInsight_121826A.pdf',
  siblis: 'https://siblisresearch.com/data/health-care-sector-valuation/',
  macro: 'https://en.macromicro.me/series/20527/s5hlth-forward-pe-ratio',
  zacks5: 'https://finance.yahoo.com/healthcare/articles/5-big-pharma-stocks-poised-130500969.html',
  zacksMrk: 'https://www.tradingview.com/news/zacks:65344fabd094b:0-mrk-vs-pfe-which-drugmaker-holds-an-edge-amid-soft-2027-outlook/',
  mrkQ3: `${SEC}/0000310158/000110465926119825/tm2628203d1_ex99-1.htm`,
  mrkQ4: `${SEC}/310158/000110465926009495/tm264564d1_ex99-1.htm`,
  mrk10k: `${SEC}/310158/000031015826000063/mrk-20251231.htm`,
  bmy10k: `${SEC}/14272/000001427226000004/bmy-20251231.htm`,
  gildQ3: `${SEC}/882095/000088209526000037/exhibit991earningspressrel.htm`,
  gildQ4: `${SEC}/882095/000088209526000003/exhibit991earningspressrel.htm`,
  llyQ1: `${SEC}/0000059478/000005947826000043/q126lillysalesandearningsp.htm`,
  llyQ2: `${SEC}/0000059478/000005947826000077/q226lillysalesandearningsp.htm`,
  llyQ3: `${SEC}/0000059478/000005947826000104/q326lillysalesandearningsp.htm`,
  llyQ4: `${SEC}/59478/000005947826000008/q425lillysalesandearningsp.htm`,
  unhQ3: `${SEC}/0000731766/000073176626000255/earningsrelease3q26unh.htm`,
  unhQ4: `${SEC}/731766/000073176626000025/a991unherq42025.htm`,
  unhDec: `${SEC}/731766/000073176626000288/unh-20261215.htm`,
  humQ3: `${SEC}/0000049071/000004907126000064/hum-2026q3xex99x2detailedx.htm`,
  humDec: 'https://www.fiercehealthcare.com/payers/humana-expects-2027-earnings-top-estimates-projects-growth-2028-and-beyond',
  jnjQ4: `${SEC}/200406/000020040626000002/a2025q4exhibit991.htm`,
  jnjDec1: `${SEC}/200406/000020040626000201/jnj-20261201.htm`,
  jnjDec8: `${SEC}/200406/000020040626000207/a2026ebrpressrelease1282.htm`,
  elvQ3: `${SEC}/1156039/000115603926000068/a3q2026elvearningsrelease.htm`,
  elvQ4: `${SEC}/1156039/000115603926000006/a4q2025elvearningsrelease.htm`,
  cms: 'https://www.beckerspayer.com/payer/medicare-advantage/cms-hikes-medicare-advantage-rate-2-48-for-2027-6-notes/',
  dive: 'https://www.healthcaredive.com/news/humana-issues-rosy-earnings-outlook-despite-medicare-advantage-risks/877009/',
  tmo: 'https://au.investing.com/news/stock-market-news/thermo-fisher-at-ubs-2026-ceo-call-series-growth-outlook-brightens-93CH-4783793',
};

export const OUTLOOK_ARTICLES = [
  {
    slug: 'health-care-profits-2027-growth-or-rebound',
    date: '2026-12-30',
    title: 'Health care profits are forecast to jump 22% in 2027. About half of that is a rebound',
    dek: 'Three drug companies charged about $35 billion of deals against their 2026 profits. When those charges drop out, profits leap without one extra pill being sold. Here is the growth that is left, what it costs to own, and how to check it yourself.',
    tags: ['Health care', 'Earnings', 'Investing'],
    html: `
<p>Analysts expect the health care companies in the S&amp;P 500 to earn ${a(HC.reuters, '22% more in 2027')}, after growth of less than 3% in 2026. ${a(HC.schwab, 'Only one sector')} is expected to grow faster. Share prices have noticed: by early December the group was up about 20% since June.</p>
<p>It looks like a sleepy business that suddenly woke up. We took the 22% apart, company by company, and found something less dramatic.</p>

<h2>What held profits down in 2026</h2>
<p>Suppose a drug maker buys a small company that has a promising drug and no sales. Accounting rules often make the buyer count nearly the whole price as a research expense, all at once. It will own the drug for years, but one year’s profit takes the hit. Companies usually leave one-time costs out of the “adjusted” profit they show investors. These costs stay in.</p>
<p>In 2026 three companies had very large ones:</p>
<ul>
<li><strong><a href="/company/MRK">Merck</a></strong> took charges of ${a(HC.mrkQ3, '$9.0 billion and $5.7 billion')} for two takeovers, plus a small one for a license. That is $6.05 a share. It expects to earn about $2.80 a share for the year. In 2025 it earned $8.98.</li>
<li><strong><a href="/company/GILD">Gilead</a></strong> took ${a(HC.gildQ3, '$12.4 billion, or $9.88 a share')}, for four deals. It expects to lose about $1 a share, after earning ${a(HC.gildQ4, '$8.15')} in 2025.</li>
<li><strong><a href="/company/LLY">Eli Lilly</a></strong> took ${a(HC.llyQ1, '$0.52')}, ${a(HC.llyQ2, '$3.03')} and ${a(HC.llyQ3, '$4.57')} a share in the first three quarters. That is $8.12 a share, or about $7.3 billion. It still expects to earn $35 to $36 a share. Without the charges it would be close to $44.</li>
</ul>
<p>Together that is about $35 billion, in a sector that earns roughly $295 billion a year by our estimate. In April, FactSet expected the sector’s first-quarter profit to ${a(HC.factsetApr, 'fall 9.8%')}. Leave out Merck alone, and it was expected to rise 2.8%.</p>

<h2>Where the 22 points come from</h2>
<p>Forecasts for 2027 contain no new charges of this kind, because companies do not predict deals they have not made. So profits spring back even if nothing else improves. This is our breakdown:</p>
<div class="table-wrap"><table class="narrow-table wide fit"><thead><tr><th>Source of the growth</th><th class="num">Points, about</th></tr></thead><tbody>
<tr><th scope="row">Merck’s and Gilead’s deal charges drop out</th><td class="num">9</td></tr>
<tr><th scope="row">Eli Lilly’s deal charges drop out</th><td class="num">2½</td></tr>
<tr><th scope="row">Eli Lilly sells more medicine</th><td class="num">2</td></tr>
<tr><th scope="row">UnitedHealth and Humana recover</th><td class="num">1</td></tr>
<tr><th scope="row">Everything else, at more than 50 companies</th><td class="num">7</td></tr>
</tbody></table></div>
<p>So about 12 of the 22 points are arithmetic. If you leave the charges out of 2026, profit grows <strong>9% to 10%</strong> in 2027, not 22%.</p>
<p>The same arithmetic makes 2026 look better. Leave the big deal charges out of both 2025 and 2026, and profit grew about 12% or 13%, not 3%. The true picture is not a slump and then a boom. It is two good years in a row, with the second a little slower.</p>

<h2>A simpler test: skip a year</h2>
<p>You can get around a distorted year by comparing 2027 with 2025. On that basis the sector’s profit grows about 25%, or 12% a year. That is still faster than its ${a(HC.siblis, '7.4% a year')} over the past decade. But look at how unevenly it is spread. These are adjusted profits per share:</p>
<div class="table-wrap"><table class="fit gd-list"><thead><tr><th>Company</th><th class="num">2025</th><th class="num">2026</th><th class="num">2027</th><th class="num">Two years</th></tr></thead><tbody>
<tr><th scope="row"><a href="/company/LLY">Eli Lilly</a></th><td class="num">${a(HC.llyQ4, '$24.21')}</td><td class="num">$35.50</td><td class="num">${a(HC.zacks5, '$50.98')}</td><td class="num">+111%</td></tr>
<tr><th scope="row"><a href="/company/UNH">UnitedHealth</a></th><td class="num">${a(HC.unhQ4, '$16.35')}</td><td class="num">$20.75</td><td class="num">${a(HC.unhDec, '$23.50')}*</td><td class="num">+44%</td></tr>
<tr><th scope="row"><a href="/company/GILD">Gilead</a></th><td class="num">$8.15</td><td class="num">−$1.03</td><td class="num">${a(HC.zacks5, '$10.12')}</td><td class="num">+24%</td></tr>
<tr><th scope="row"><a href="/company/HUM">Humana</a></th><td class="num">${a(HC.humQ3, '$17.14')}</td><td class="num">$9.50</td><td class="num">${a(HC.humDec, '$20.00')}*</td><td class="num">+17%</td></tr>
<tr><th scope="row"><a href="/company/JNJ">Johnson &amp; Johnson</a></th><td class="num">${a(HC.jnjQ4, '$10.79')}</td><td class="num">${a(HC.jnjDec1, '$10.20')}</td><td class="num">${a(HC.jnjDec8, '$11.00')}*</td><td class="num">+2%</td></tr>
<tr><th scope="row"><a href="/company/MRK">Merck</a></th><td class="num">$8.98</td><td class="num">$2.80</td><td class="num">${a(HC.zacksMrk, '$9.03')}</td><td class="num">+1%</td></tr>
<tr><th scope="row"><a href="/company/ELV">Elevance</a></th><td class="num">${a(HC.elvQ4, '$30.29')}</td><td class="num">${a(HC.elvQ3, '$29.00')}</td><td class="num">$29.96*</td><td class="num">−1%</td></tr>
</tbody></table></div>
<p class="note">* The company’s own target; for UnitedHealth, Humana and Elevance it is a minimum. The other 2027 figures are averages of analysts’ forecasts. 2026 figures are the companies’ guidance, using the middle of any range.</p>
<p>Merck’s profit is forecast to triple in 2027, and that only takes it back to where it was in 2025. UnitedHealth earned $27.66 in 2024, so two years of recovery still leave it short of its old peak. Lilly is the exception. By our estimate it supplies about a third of the whole sector’s growth over the two years.</p>

<h2>Three kinds of growth, and what could spoil each</h2>
<h3>New medicines</h3>
<p>Lilly’s sales rose 39% in the third quarter of 2026. It sold <strong>53% more medicine at prices 15% lower</strong>. That works as long as the first number stays well ahead of the second. A failed trial, a rival’s pill or a steeper price cut would hurt, and one company carries much of the sector.</p>
<h3>Health insurers</h3>
<p>They raised prices and dropped unprofitable customers. UnitedHealth spent ${a(HC.unhQ3, '88.4 cents of each premium dollar')} on care in the third quarter, down from 89.9 cents. Its 2027 plan has profit up 13% on sales up about 2%. The margin is thin: <strong>one more cent of care per premium dollar would take about $3 off its profit per share</strong>, which is more than the whole gain it plans for 2027. The government matters too. Medicare’s average payment to private plans rises ${a(HC.cms, '2.48% in 2027')}, after 5.06% in 2026, and ${a(HC.dive, 'proposed rules')} would lower payments further.</p>
<h3>Lab equipment and services</h3>
<p>These companies earn money from research, whichever drug wins. <a href="/company/TMO">Thermo Fisher</a> says new money for biotech companies has ${a(HC.tmo, 'roughly doubled')} in a year, and it expects sales growth of 3% to 6% in 2027, before acquisitions and currency changes. That is steady, not fast, and biotech money dries up quickly when markets turn.</p>
<p>One question sorts them out: is profit rising because the company sells more, or because it stopped losing money? Selling more can go on for years. A recovery ends when margins are back to normal.</p>

<h2>The 22% is already in the price</h2>
<p>In November the sector cost ${a(HC.reuters, 'almost 20 times')} the profit expected over the next 12 months. That was its highest in more than ten years, and about 15% above its ten-year average, which works out to about 17.3. On December 28 it was ${a(HC.macro, '19.0')}. The S&amp;P 500 as a whole was at ${a(HC.factsetDec, '16.9')} on December 18.</p>
<p>Notice what that ratio does. It divides today’s price by <em>next year’s</em> profit, rebound included. Measured against 2026 profit, the sector costs about 23 times. So if 2027 turns out exactly as forecast, that is not news, and it gives prices no push. A year from now two other things will decide: how much growth people expect for 2028, and how much they will pay for it.</p>
<div class="table-wrap"><table class="fit"><thead><tr><th>By the end of 2027</th><th class="num">10% growth expected for 2028</th><th class="num">5% growth expected</th></tr></thead><tbody>
<tr><th scope="row">Price stays at 19 times profit</th><td class="num">+10%</td><td class="num">+5%</td></tr>
<tr><th scope="row">Price returns to the average, 17.3 times</th><td class="num">0%</td><td class="num">−4%</td></tr>
<tr><th scope="row">Still 19 times, but 2027 profit is 10% below forecast</th><td class="num">−1%</td><td class="num">−6%</td></tr>
<tr><th scope="row">Both: 17.3 times, and profit 10% below forecast</th><td class="num">−10%</td><td class="num">−14%</td></tr>
</tbody></table></div>
<p>These are examples of the change in price, before dividends, not forecasts. The second row is the one to remember. Profits can rise 22%, just as promised, while the shares go nowhere.</p>

<h2>What comes after the rebound</h2>
<p>By late 2027 investors will be looking at 2028 and 2029, and some of those years are hard. Merck’s annual report says cheaper copies of its cancer drug Keytruda ${a(HC.mrk10k, 'could arrive in December 2028')}, when the main US patent runs out. Keytruda brought in ${a(HC.mrkQ4, '$31.7 billion')} in 2025, nearly half of Merck’s sales. Bristol Myers Squibb lists ${a(HC.bmy10k, '2028')} for the US patents on both Eliquis and Opdivo.</p>
<p>That is why drug makers are buying so many small companies, and why the charges are unlikely to stop. Johnson &amp; Johnson says recent deals will still cost it ${a(HC.jnjDec8, 'about $1.43 a share')} in 2027. Any large new deal would push the sector’s growth below 22%, the way Merck and Gilead did in 2026. If you see that headline, check the reason before you decide that business has turned bad.</p>

<h2>A health care fund is less spread out than it looks</h2>
<p>On September 30, <a href="/etf/XLV">the largest health care fund</a> had 15% of its money in Eli Lilly and 44% in just five companies: Lilly, Johnson &amp; Johnson, AbbVie, Merck and UnitedHealth. Ten companies made up 61%. Someone who buys the sector to own a bit of everything is mostly buying large drug makers, and above all one maker of weight-loss drugs.</p>

<h2>How to check this yourself</h2>
<ul>
<li><strong>Late January to mid-February:</strong> companies report 2026 and give their 2027 targets. See whether those targets add up to anything like 22%. Dates are on our <a href="/earnings-calendar">earnings calendar</a>.</li>
<li><strong>In any drug maker’s report,</strong> search for “acquired in-process research and development” or “IPR&amp;D”. Add that charge back in both years, and only then compare them.</li>
<li><strong>At insurers,</strong> look for the medical care ratio, the share of premiums spent on care. Small moves matter more than sales do.</li>
<li><strong>At Lilly,</strong> compare the growth in volume with the fall in prices.</li>
<li><strong>By early April:</strong> Medicare sets its 2028 payments to private plans.</li>
<li><strong>From summer:</strong> watch what analysts expect for 2028. By then, 22% will be old news.</li>
</ul>

<h2>How to use this</h2>
<p>None of this says health care is a bad place to be. Growth of 9% or 10% from businesses people need in good times and bad is worth something. It is just not 22%, and the price already assumes a good deal. The habit is useful far beyond this sector: when a profit forecast jumps, look at the year before it. Often the jump is really the hole it is climbing out of.</p>
<p class="note">The breakdown and the $295 billion are our estimates. We took the S&amp;P 500’s market value and health care’s 10.5% share of it, divided by the forward price-to-earnings ratio, then compared the result with FactSet’s quarterly totals. Using $285 to $305 billion instead moves the growth without charges only between 9.1% and 9.9%. The figure for 2026 without charges counts five companies (Merck, Gilead, Lilly, AbbVie, Johnson &amp; Johnson), so treat it as approximate. Lilly’s charges in dollars are the per-share amounts times 894 million shares. Humana’s and UnitedHealth’s share counts are from their latest reports. The UnitedHealth example uses its third-quarter premiums at a yearly rate and a 20% tax rate. Company guidance and analysts’ averages were read on December 30, 2026, and will change. For information only, not investment advice.</p>`,
    links: [['/company/LLY', 'Eli Lilly: ten years of results'], ['/company/UNH', 'UnitedHealth: ten years of results'], ['/etf/XLV', 'What the health care fund owns'], ['/earnings-calendar', 'Who reports when'], ['/playbooks/schilit-red-flags', 'More ways to check a company’s profit']],
  },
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
