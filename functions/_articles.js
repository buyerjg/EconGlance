// Written analysis. Each article: slug, date (published), updated (optional), title, dek, tags, html.
// Figures come from the official series shown on the linked pages; links point to the live data.
import { GRAHAM_ARTICLES } from './_articles_graham.js';
import { BOOK_ARTICLES } from './_articles_books.js';
import { OUTLOOK_ARTICLES } from './_articles_outlook.js';

export const ARTICLES = [
  ...OUTLOOK_ARTICLES, ...BOOK_ARTICLES,
  ...GRAHAM_ARTICLES,
  {
    slug: 'how-jamie-dimon-thinks-about-risk',
    date: '2026-12-18',
    title: 'How Jamie Dimon thinks about risk: prepare for the bad scenarios instead of predicting them',
    dek: 'JPMorgan’s CEO does not try to forecast the economy. He runs about a hundred stress scenarios a week and builds the bank to survive all of them. Here is his framework, the risks he ranks highest, and the data to track them.',
    tags: ['Risk', 'Banking', 'Debt and deficits'],
    signals: ['dimon-borrowing-stress'],
    live: [
      ['DGS10', 'He says a 10-year yield of 7% is quite possible; it sets borrowing costs for everything.'],
      ['HQMCB10YR', 'What a strong company pays to borrow for 10 years today.'],
      ['GZSPREAD', 'Corporate credit spreads, which he warns could widen by 4–5 points.'],
      ['EBP', 'The fear component of credit spreads.'],
      ['GFDEBTN', 'Total federal debt, which he says is rising by about $2 trillion a year.'],
      ['GFDEGDQ188S', 'Federal debt relative to the economy.'],
      ['FYFSGDA188S', 'The deficit as a share of GDP — large even in good times, his core worry.'],
      ['DCOILWTICO', 'Oil. His bank stress-tests oil at $200.'],
      ['DTWEXBGS', 'The dollar, whose reserve status he ties to US military and economic strength.'],
      ['TDSP', 'Household debt payments as a share of income: how stretched consumers are.'],
      ['DRTSCILM', 'Whether banks are tightening business lending, as JPMorgan says it is in some areas.'],
      ['STLFSI4', 'Financial stress across markets.'],
    ],
    html: `
<p>Jamie Dimon has run JPMorgan Chase, the largest US bank, since 2005. His annual shareholder letters are read as a state-of-the-world report, and he speaks often about the economy. In a conversation at the Economic Club of Chicago in 2026, after Anthropic had filed its IPO prospectus, he laid out how he thinks about uncertainty, government debt, the dollar, AI and cyber risk. Unlike a fund manager, Dimon is not trying to make a market call. His method is about surviving whatever comes — which makes it useful for anyone who runs a business, carries debt or invests for the long term.</p>

<h2>Principle 1: Don’t guess — prepare</h2>
<p>Dimon’s central point is that JPMorgan does not run the company on a forecast. Instead it prepares for many outcomes at once: low rates and high rates, stocks down 40%, credit spreads blowing out, 10-year bond yields at 8%, high-yield bonds yielding 15%, oil at $200, wars in different regions. The Fed’s annual stress test is one scenario a year; he says the bank runs around a hundred a week, tracing the first-, second-, third- and fourth-order effects on the bank and on clients, name by name.</p>
<p>The goal is not to make money in every scenario but to stay healthy enough to keep serving clients and investing through good and bad times. He notes that JPMorgan has never pulled back its investment plans because of the economic cycle: the economy goes up and down, and they plan for both.</p>
<p><strong>What to take from it:</strong> write down the three or four scenarios that would hurt you most — a big rise in borrowing costs, a 40% drop in stocks, a spike in fuel prices, losing a big customer — and check whether you could survive each one. Do not bet everything on one forecast.</p>

<h2>Principle 2: Market history is full of 45% drops</h2>
<p>Dimon reminds audiences that record highs mean little on their own. Stocks hit highs in 1972 and fell about 45% by 1974; hit highs in 1980 and fell sharply by 1982; and similar declines followed 1990, the internet bubble, the financial crisis and, briefly, COVID. His advice is blunt: read economic history, because these things happen.</p>
<p>He bought his first stocks as a teenager — in 1974 by his account, in the middle of one of those crashes; his father was a stockbroker. He also recommends a humbling exercise: take a company’s annual report, rip out the pages showing the stock price, and decide what you think the business is worth. Most people, he says, are shocked at how far off they are.</p>

<h2>Principle 3: Ask what higher rates would do to you</h2>
<p>The specific scenario Dimon urges business owners to consider is a combination of a 10-year Treasury yield near 7% and credit spreads 4 to 5 percentage points wider than today. He says that would bankrupt many leveraged companies, and that it is quite possible — even if people react as though he were being alarmist. The automatic calculation below shows what that scenario would mean for a strong company’s borrowing cost compared with today’s.</p>
<p>He separates where the risk sits today. Corporations, in his view, are in good financial shape and consumers are not in bad shape, though lower-income households are getting weaker. There is leverage in the financial system that he considers high but manageable, not systemic the way mortgage debt was in 2007. The real problem, he says, is governments.</p>

<h2>Principle 4: Government deficits in good times are the tectonic risk</h2>
<p>Dimon distinguishes the ordinary noise of every era — wars, politics, deficits, impeachments — from what he sees as genuine “moving tectonic plates” today: Ukraine, Iran and the Middle East, the US relationship with China, and the largest peacetime government deficits the world has seen, run during good times rather than recessions. He says the level of geopolitical risk has not been this high since before World War II.</p>
<p>His argument about government spending is worth understanding. Deficit spending flows straight into business revenue — machine tools, restaurants, pools, homes — and because profits are made at the margin, a modest increase in sales can produce a large increase in profits. That makes everyone feel good. But if the spending is inflationary, he argues, the prosperity is partly an illusion. He compared it to a drug. He put US government borrowing and spending since 2020 at about $12 trillion, on top of trillions in quantitative easing, and said average government debt in many large economies is now around 100% of GDP.</p>
<p>How does it end? Dimon doubts Congress will fix it proactively. More likely, in his view, it happens in stages: first, more volatile bond markets, with yields rising and everyone talking about the deficit; then a more sustained rise in rates as investors become reluctant to hold Treasuries or fear inflation — the return of the “bond vigilantes” that forces action. He does not predict it, but will not rule it out. The deficit, debt and Treasury yield figures in the tables below are the ones to watch.</p>

<h2>Principle 5: Reserve-currency status rests on two pillars</h2>
<p>On whether the dollar could lose its global role, Dimon’s view is simple: as long as the US has the strongest military and the strongest economy, the dollar remains the leading reserve currency. Dollar assets can be used freely and are protected by geography, the military and the rule of law — he joked about countries moving gold out of New York vaults to places within reach of foreign armies. If the US loses either pillar, he expects a more fragmented world with several reserve currencies. He also acknowledges that the US sometimes misuses its financial power through sanctions, which gives other countries reasons to avoid dollars, and notes that foreign central banks have been reducing their Treasury holdings even as sovereign wealth funds and pension funds have added a little.</p>

<h2>Principle 6: AI is an industrial revolution — and a cyber risk</h2>
<p>Dimon says JPMorgan has used AI since 2012 and now has thousands of uses, from fraud and risk to marketing and customer service. He considers it the equivalent of the industrial revolution, only much faster — a tsunami that no regulator can stop because the models are everywhere, open and closed, in many countries. He is optimistic about the long run: in his view it could help cure diseases, produce new materials and cut road deaths sharply, and in 30 years people might work three and a half or four days a week with far higher incomes.</p>
<p>The near-term danger he stresses is cyber. Powerful models can find hundreds of serious vulnerabilities in code that companies thought was safe, including widely used open-source software. Large banks spend heavily on defense, but he says some sectors — water systems, some hospitals and some government agencies — are nearly unprotected, as are many companies’ vendors. AI agents that act on users’ behalf make it worse: giving an agent the ability to make payments means letting it into your bank account and trusting it to behave. His stance is to manage the risk hard rather than debate whether it is existential. <strong>For any business:</strong> check your vendors and your open-source dependencies, not just your own systems.</p>

<h2>Principle 7: A fortress balance sheet and conservative accounting</h2>
<p>Dimon is often called conservative, and he accepts it. Before the 2008 financial crisis, JPMorgan’s leverage was about a third to a half of other big banks’; critics said it was leaving money on the table, but it survived without needing a government rescue. Today, he says, the bank is deliberately pulling back from some types of lending because standards have gone too far, and he tells clients who want riskier terms to take the other bank’s deal.</p>
<p>He applies the same rule to accounting: book profits later rather than earlier, build reserves up front, and write off what has no value — if $100 million of a $200 million software project was wasted, write off the $100 million now instead of deferring it. In a downturn, he warns, every aggressive accounting choice reverses, and that is exactly what happened in the financial crisis, particularly with trading profits booked up front. He says he is starting to see some of that behavior again.</p>
<p><strong>For investors:</strong> when you read a company’s results, ask whether profits are being pulled forward, whether reserves look thin and whether the balance sheet carries assets that would not survive a downturn. Companies that account conservatively tend to have fewer nasty surprises.</p>

<h2>Principle 8: Put your own money where your mouth is</h2>
<p>When Dimon became CEO of Bank One in 2000, a struggling bank whose stock had halved and whose shareholders were unhappy, he put about half his net worth into its shares the same day. He says it was not because he thought the stock was a bargain, but to show everyone he was committed to fixing it. For investors, management’s own buying — visible in insider filings — is one signal of conviction, though not proof of value. EconGlance tracks <a href="/insider-trading">insider buying and selling</a> from Form 4 filings.</p>

<h2>A risk checklist you can use</h2>
<div class="table-wrap"><table>
<thead><tr><th>Question</th><th>Dimon’s principle</th><th>Where to check</th></tr></thead>
<tbody>
<tr><td>Could I survive stocks down 40%?</td><td>Prepare, don’t predict</td><td>Your own plan</td></tr>
<tr><td>Could I survive a 7% 10-year yield and spreads 4–5 points wider?</td><td>Stress your borrowing costs</td><td>Automatic check on this page; <a href="/treasury-yields">Treasury yields</a></td></tr>
<tr><td>How much of my sales depends on government spending?</td><td>Deficit-fueled profits can be an illusion</td><td>Your own customers; <a href="/indicator/FYFSGDA188S">deficit data</a></td></tr>
<tr><td>Are bond markets getting more volatile over the deficit?</td><td>Stage one of a debt reckoning</td><td><a href="/indicator/DGS10">10-year yield</a>, <a href="/indicator/GFDEBTN">federal debt</a></td></tr>
<tr><td>What would $200 oil do to me?</td><td>Run the scenario</td><td><a href="/indicator/DCOILWTICO">Oil prices</a>, <a href="/gas-prices">gas prices</a></td></tr>
<tr><td>Are my vendors and software exposed to AI-found vulnerabilities?</td><td>Cyber is the near-term AI risk</td><td>Your IT and vendor review</td></tr>
<tr><td>Is a company booking profits early or reserving late?</td><td>Conservative accounting</td><td><a href="/companies">Company financials</a></td></tr>
<tr><td>Are insiders putting their own money in?</td><td>Skin in the game</td><td><a href="/insider-trading">Insider trading</a></td></tr>
</tbody></table></div>
<p class="note">This article summarizes Jamie Dimon’s public remarks in a conversation at the Economic Club of Chicago in 2026, along with his widely reported statements elsewhere. Figures he cited (such as government borrowing since 2020 or Europe’s income relative to the US) are his and are attributed as such. It is for information only and is not investment advice. EconGlance has no affiliation with JPMorgan Chase. See also: <a href="/analysis/how-bill-ackman-reads-markets">how Bill Ackman reads the market</a> and <a href="/analysis/how-stan-druckenmiller-reads-markets">how Stan Druckenmiller reads the market</a>.</p>`,
    links: [['/playbooks/dimon-stress-test', 'The Dimon stress test (live)'], ['/treasury-yields', 'Treasury yields today'], ['/indicator/GZSPREAD', 'Corporate credit spread'], ['/indicator/GFDEBTN', 'Federal debt'], ['/indicator/FYFSGDA188S', 'Federal deficit as % of GDP'], ['/insider-trading', 'Insider trading'], ['/recession-indicators', 'Recession indicators']],
  },
  {
    slug: 'how-stan-druckenmiller-reads-markets',
    date: '2026-12-18',
    title: 'How Stan Druckenmiller reads the market: liquidity, the 18-month view and the art of sizing',
    dek: 'The macro investor who went three decades without a losing year explains what he watches, how he spots big trends early, and why he buys first and investigates later. Here is his method, with live data to apply it.',
    tags: ['Investing', 'Markets', 'Federal Reserve'],
    signals: ['three-warning-lights', 'yield-vs-nominal-gdp'],
    live: [
      ['NFCI', 'Financial conditions, his main “market animal” gauge. Below zero means looser than average.'],
      ['STLFSI4', 'Financial stress. Rising toward zero means conditions are tightening.'],
      ['GZSPREAD', 'Credit spreads. He called the Fed’s 2024 cut risky with spreads this tight.'],
      ['DFEDTARU', 'The Fed’s policy rate. He makes most money from Fed mistakes.'],
      ['M2SL', 'Money supply growth. Its 2020–21 surge was his inflation warning.'],
      ['CPILFESL', 'Core inflation. He watches for a second 1970s-style wave.'],
      ['PCEPILFE', 'The Fed’s preferred inflation gauge.'],
      ['T10Y2Y', 'Yield curve slope.'],
      ['DTWEXBGS', 'The dollar. He was bearish in early 2026 because it sat near the top of its range.'],
      ['DEXKOUS', 'Won per dollar. He held big positions in Korea and Japan in 2026.'],
      ['DEXJPUS', 'Yen per dollar.'],
      ['WPU102502', 'Copper prices at the producer level. He was long copper in 2026.'],
      ['DCOILWTICO', 'Oil, one of his three warning lights.'],
      ['GFDEGDQ188S', 'Federal debt relative to the economy: his long-run worry.'],
      ['FYFSGDA188S', 'The budget deficit as a share of GDP.'],
    ],
    html: `
<p>Stan Druckenmiller ran Duquesne Capital from 1981 to 2010, compounding at roughly 30% a year without a single losing year, and for much of that time also ran George Soros’s Quantum Fund. Today he manages his own money at the Duquesne Family Office. He is known as a macro investor — currencies, bonds, central banks — but in two recent long interviews (with Norway’s sovereign wealth fund chief in late 2024, and on Morgan Stanley’s <em>Hard Lessons</em> series, recorded January 30, 2026) he explained that much of his process starts somewhere else entirely. This article lays out the method as a set of rules you can apply, with links to the data that supports each one.</p>

<h2>Rule 1: Never invest in the present</h2>
<p>The lesson Druckenmiller credits to his first mentor in Pittsburgh is to picture the world 18 to 24 months from now, ask how that will differ from today, and ask whether today’s prices reflect it. He calls investing on current conditions the biggest mistake investors make — skating to where the puck is rather than where it is going. The present, in his view, is already in the price.</p>
<p>His simplest illustration is a cyclical industry. If companies are losing money and everyone is shutting capacity, it does not take a genius to see that in 18 to 24 months, with no new capacity, the survivors could be very profitable. The stock reflects the losses today, not the profits ahead.</p>
<p>A 2025 example he described: Teva Pharmaceuticals, an Israeli generic-drug maker trading at about six times earnings. A new CEO was cutting costs and, more importantly, shifting the company toward biosimilars and new drugs. Druckenmiller noticed a mismatch in who owned it: value investors disliked the growth strategy and were selling, while growth investors would not touch it until the transition was proven. Once the strategy showed results, the stock roughly doubled, from about $16 to $32, and re-rated to about 12 times earnings. The question to ask is not “what is this company now?” but “how will investors see it once the change is visible?”</p>

<h2>Rule 2: Do macro from the bottom up</h2>
<p>Asked what data matters most, Druckenmiller said he listens primarily to companies. If businesses are not reporting material weakness, he does not expect an economic problem in the next three to six months, whatever the forecasts say. When he returned from a sabbatical in 2000, he called his clients — mostly small business owners — and heard that business was terrible. That anecdotal evidence, combined with the data, drove one of his best trades.</p>
<p>For individual investors the equivalent is reading earnings reports and conference-call commentary, and watching the fastest hard data on the real economy, such as <a href="/indicator/ICSA">weekly jobless claims</a> and <a href="/retail-sales">retail sales</a>, rather than relying on economists’ forecasts.</p>

<h2>Rule 3: Liquidity and the Fed move markets</h2>
<p>Druckenmiller describes himself as more “market animal” than economist, and the market variable he watches most is financial conditions: how easy or hard it is to borrow, how high the dollar and interest rates are, how tight credit spreads are. Over his career he has said that liquidity from central banks matters more for the overall market than earnings. In late 2024 he noted that financial conditions were looser than when the Fed began raising rates, and had only tightened after the Fed’s first cut because the dollar and bond yields rose.</p>
<p>He makes much of his money from central-bank mistakes, and he is specific about what he thinks the Fed’s job is: to avoid the really big errors — the 1970s inflation, the 2008 financial crisis, the 2021–22 inflation — rather than to fine-tune a “soft landing.” Two of his criticisms are worth knowing:</p>
<ul>
<li><strong>Forward guidance removes flexibility.</strong> Once a central bank promises a path, changing course looks like a loss of credibility, so it gets stuck. Druckenmiller says the opposite habit — changing his mind quickly when he is wrong — is the main reason for his record.</li>
<li><strong>Beware a second inflation wave.</strong> In the 1970s, inflation fell sharply after the first oil shock and then came back even higher. In 2024 he worried the Fed was declaring victory too early by cutting half a point while credit spreads were tight, gold was at record highs and stocks were booming.</li>
</ul>
<p>The data to watch for this rule — financial conditions, financial stress, credit spreads, the money supply and core inflation — update automatically in the table at the end of this article.</p>

<h2>Rule 4: Three warning lights — the dollar, rates and oil</h2>
<p>In the summer of 2000, Druckenmiller took a sabbatical and refused to look at markets at all. When he came back in September, stocks had nearly recovered their highs, but the dollar, interest rates and oil had all risen. He considered that combination a historically deadly mix for markets. An economist he called ran the numbers: on a one-year-forward basis, those three factors pointed to a sharp drop in corporate earnings even as Wall Street expected growth. Druckenmiller bought Treasury bonds aggressively — eventually equal to 3.5 times the fund’s capital in 10-year-equivalent terms — and made about 40% in the fourth quarter as the economy weakened.</p>
<p>He credits the clean slate: having stepped away, he looked only at the new evidence without defending old positions. The automatic check below shows whether the three lights are rising today. Treat it as a prompt to look closer, not a signal on its own.</p>

<h2>Rule 5: Know where bond yields could go</h2>
<p>Druckenmiller offers a simple anchor: if inflation returns while the economy keeps growing, the 10-year Treasury yield can drift up toward the growth rate of nominal GDP (real growth plus inflation). In late 2024 he said that if inflation reached about 4.5% with real growth of 2.5–3%, a 10-year yield of 6–7% would be consistent — while stressing he was not predicting it. He also noted that in the 1970s the bond market barely reacted until inflation had climbed back from about 3% to 12%.</p>
<p>On the budget deficit, he separates the investor from the citizen. As a practitioner he cannot trade it on a three-to-six-month view; as an American he is very worried, because debt cannot rise faster than the economy forever. The reserve-currency status of the dollar has let the US run deficits other countries could not, and low mortgage rates locked in during the pandemic have delayed the pain. The trigger for a reckoning could be a failed Treasury auction or an inflation rebound that forces the Fed to raise rates again — and it could come in six months or six years.</p>
<p>The automatic comparison of the 10-year yield with nominal GDP growth below shows how much room that gap leaves.</p>

<h2>Rule 6: Find big trends early — and follow the people</h2>
<p>Druckenmiller looks for trends that run two to four years, and his best recent example shows how he spots them. In 2022 his young partners kept talking about AI, and he noticed engineering students at Stanford and MIT shifting from crypto to AI — the same signal that had led him to Palantir years earlier, when it was where the best graduates wanted to work. He asked his team how to play it; they said Nvidia, which he says he barely knew. He bought a meaningful but not huge position. A few weeks later ChatGPT launched, and he doubled it. When a tech analyst on a Morgan Stanley call told a room of macro investors they were missing the biggest story of all, he doubled again.</p>
<p>Once he owns the core idea, he maps the chain of effects. With AI that meant power and uranium; with the 1990 German reunification it meant a booming German economy, a strict Bundesbank and a stronger Deutsche mark. He calls a theme’s knock-on effects “the dominoes.”</p>
<p>Other examples he gave: weight-loss drugs, where he reasoned that patients who stop gain the weight back, making it a recurring, razor-blade-style business; and biotech in 2025–26, where he combined three signals — a long bear market in the sector, momentum turning up on the charts, and his view (from 30 years on the board of Memorial Sloan Kettering) that drug discovery is one of AI’s best uses. He relies on specialists he trusts, and says their level of enthusiasm matters to him almost as much as the facts.</p>

<h2>Rule 7: Invest, then investigate</h2>
<p>Soros’s phrase, which Druckenmiller adopted: when he hears an idea he likes, he buys a real but not enormous position first, then does the work. If the work shows a mistake, he sells; if not, he adds. His reasoning is that markets are fast and getting faster. Spend three months analyzing and you may miss much of the move, and then it is psychologically hard to buy a stock at 160 that you were studying at 100, even if it is going to 400.</p>

<h2>Rule 8: Sizing matters more than being right</h2>
<p>The most important thing he says he learned from Soros was not how to predict currencies but how to size. It is not whether you are right or wrong, but how much you make when you are right and how much you lose when you are wrong. In baseball terms, Druckenmiller says he had the higher batting average, Soros the higher slugging percentage.</p>
<p>The 1992 British pound trade shows the pattern. The pound was pegged to the Deutsche mark while Britain’s housing-driven economy was weakening and Germany’s was booming. Insuring against a break cost only about half a percent for six months, so Druckenmiller put on a position worth about 20–25% of the fund as an “invest, then investigate” bet. When the Bundesbank’s head signaled in the press that the two currencies need not stay linked, he moved to 100% of the fund; Soros told him a one-way bet that rare deserved 200%. The peg broke within a day. He then bought British government bonds and stocks, reasoning that a cheaper pound and lower rates were what the economy needed.</p>
<p>The lessons: look for <strong>asymmetric bets</strong> where the cost of being wrong is small and known; go big only when conviction is high; and keep thinking about the second-order trades.</p>

<h2>Rule 9: Use five buckets, not one</h2>
<p>Druckenmiller attributes much of his never-a-losing-year record to being willing to trade stocks, bonds, currencies, credit and commodities. When the risk-reward in stocks is unclear, he can put equities “in the drawer” and focus where the opportunity is clearer — and the biggest moves in bonds and currencies tend to come during stock bear markets. Those markets are also more liquid, which makes it easier to change your mind. Concentrate, he says, but across several buckets.</p>
<p>In early 2026 he built a “matrix” of positions that hedge one another: long an eclectic mix of stocks plus big positions in Japan and Korea, short the US dollar, long copper and some gold, and short Treasury bonds. The bond short was not a bet he expected to win on its own: if growth stayed strong without inflation he would roughly break even, and if growth turned inflationary he would make a lot — and either way it let him hold the risk assets.</p>

<h2>Rule 10: Read the market’s own signals, but know which ones still work</h2>
<ul>
<li><strong>Narrowing leadership.</strong> He notes that bear markets have historically begun with leadership narrowing to a few stocks. Narrow leadership is a yellow light, not a red one.</li>
<li><strong>Tops.</strong> To a technician, a top is when the rate of rise slows and the price flattens for a while. The hard part is that the same shape can be a pause before another leg up.</li>
<li><strong>Signals that faded.</strong> He says technical analysis is now perhaps a fifth as effective as when few people used it, and the old rule that good news a stock fails to rally on signals coming trouble has also weakened, because everyone now knows it. There is no silver bullet; he relies on decades of pattern recognition instead.</li>
</ul>

<h2>Rule 11: Contrarianism is overrated</h2>
<p>Druckenmiller quotes Soros: the crowd is right about 80% of the time; you just cannot be caught in the other 20%. He does not mind a crowded trade if the thesis is right and the trend is with him, though crowding matters for entry points. What gives him extra conviction is when he is very sure and no one else believes it. Volatility from short-term traders and new kinds of funds does not change his 18-month to three-year horizon; it mainly gives better entry points when prices move against a view he still holds.</p>

<h2>Rule 12: Sell on the thesis, not the price</h2>
<p>If the reason he bought is no longer true, he sells regardless of what he paid, and he is willing to buy something back at a higher price. He points out that chart resistance often exists because many people are waiting to get back to their purchase price — money that could have been working elsewhere. His own regrets are mostly about selling winners too early: Nvidia at roughly $800 (it kept climbing), Eli Lilly, and a large bet against bonds in 2021 that he closed after yields rose 1.5 points instead of the 5 they eventually moved. His worst episode was emotional: in 2000 he sold his tech stocks near the top, watched others keep winning, and bought them back within an hour of the peak.</p>

<h2>How his early-2026 calls have played out</h2>
<p>Druckenmiller said in January 2026 that he often changes his mind within weeks, so his positions then are not a guide to his positions now. Still, comparing his views with the data is instructive. He expected the Fed not to hike and probably to cut; instead the Fed raised rates twice in 2026, the second time in December. His short-bond position fared well, with the 10-year yield up about two-thirds of a point over the year. Copper producer prices were up about 19% from a year earlier in November. On the dollar the picture is mixed: the broad trade-weighted dollar was higher than a year earlier, though it weakened sharply against the Korean won. The live tables below track all of these.</p>

<h2>A checklist you can use</h2>
<div class="table-wrap"><table>
<thead><tr><th>Question</th><th>His rule</th><th>Where to check</th></tr></thead>
<tbody>
<tr><td>What will this look like in 18–24 months, and is that in the price?</td><td>Never invest in the present</td><td>Company pages, <a href="/economic-calendar">release calendar</a></td></tr>
<tr><td>What are companies saying about demand?</td><td>Macro from the bottom up</td><td>Earnings calls; <a href="/indicator/ICSA">jobless claims</a>, <a href="/retail-sales">retail sales</a></td></tr>
<tr><td>Are financial conditions loosening or tightening?</td><td>Liquidity moves markets</td><td><a href="/indicator/NFCI">Financial conditions</a>, <a href="/indicator/STLFSI4">financial stress</a></td></tr>
<tr><td>Is the Fed easing into strength or tightening into weakness?</td><td>Profit from Fed mistakes</td><td><a href="/fed-rate">Fed rate</a>, <a href="/fomc">FOMC decisions</a></td></tr>
<tr><td>Are the dollar, rates and oil all rising?</td><td>Three warning lights</td><td>Automatic check on this page</td></tr>
<tr><td>Could inflation come back in a second wave?</td><td>Watch the 1970s pattern</td><td><a href="/cpi">CPI</a>, <a href="/pce">PCE</a>, <a href="/indicator/M2SL">money supply</a></td></tr>
<tr><td>How far could bond yields go?</td><td>Toward nominal GDP growth</td><td><a href="/treasury-yields">Treasury yields</a>, <a href="/gdp">GDP</a></td></tr>
<tr><td>Where are the best young people going?</td><td>Follow the talent</td><td>Your own network</td></tr>
<tr><td>Is the risk small and the payoff large?</td><td>Size big only on asymmetric, high-conviction bets</td><td>Your own judgment</td></tr>
<tr><td>Is the reason I bought still true?</td><td>Sell on the thesis, not the price</td><td>Your own notes</td></tr>
</tbody></table></div>

<h2>What not to copy</h2>
<p>Druckenmiller says plainly that much of his skill is innate and that he had two exceptional mentors. His trades used leverage — the 1992 pound position was the size of the whole fund, and Soros wanted double — and his bond positions were several times his capital. Shorting currencies and bonds, rolling commodity futures and borrowing to concentrate can produce large losses quickly, and he says even he felt physically sick during drawdowns. The transferable parts are the habits: look 18 months ahead, watch liquidity, follow the evidence rather than your purchase price, size by conviction and asymmetry, and change your mind fast when you are wrong. He also suggests that the best investor of the future will be an intuitive human using AI as a co-pilot, not a machine alone.</p>
<p class="note">This article summarizes Stan Druckenmiller’s public statements, including a late-2024 interview on Norges Bank Investment Management’s <em>In Good Company</em> podcast and Morgan Stanley’s <em>Hard Lessons</em> episode recorded January 30, 2026, plus his well-known earlier remarks. It is for information only and is not investment advice. EconGlance has no affiliation with Duquesne or Morgan Stanley. See also: <a href="/analysis/how-bill-ackman-reads-markets">how Bill Ackman reads the market</a> and <a href="/analysis/how-jamie-dimon-thinks-about-risk">how Jamie Dimon thinks about risk</a>.</p>`,
    links: [['/playbooks/druckenmiller-checklist', 'The Druckenmiller checklist (live)'], ['/indicator/NFCI', 'Financial conditions index'], ['/fed-rate', 'Fed funds rate'], ['/treasury-yields', 'Treasury yields'], ['/indicator/DTWEXBGS', 'Broad dollar index'], ['/indicator/WPU102502', 'Copper producer prices'], ['/recession-indicators', 'Recession indicators']],
  },
  {
    slug: 'how-bill-ackman-reads-markets',
    date: '2026-12-18',
    title: 'How Bill Ackman reads the market: his stock checklist, his macro signals, and how to track them yourself',
    dek: 'Pershing Square’s founder picks a dozen businesses on a strict checklist and only bets on the economy when he sees cheap insurance against a big risk. Here is the method, step by step, with the live data to apply it.',
    tags: ['Investing', 'Markets', 'Federal Reserve'],
    live: [
      ['GZSPREAD', 'Price of corporate credit risk. Ackman hedged in 2020 because credit insurance was priced near its cheapest.'],
      ['EBP', 'The part of credit spreads that reflects investor fear rather than default risk.'],
      ['NFCI', 'Overall financial conditions. Below zero means looser than average.'],
      ['STLFSI4', 'Financial stress. Rising toward zero means conditions are getting tighter.'],
      ['DFEDTARU', 'The Fed’s policy rate. He warned that hiking much further risks a recession.'],
      ['HQMCB10YR', 'What a strong company pays to borrow for 10 years: the cost of debt capital.'],
      ['DFII10', 'Real (after-inflation) 10-year yield, the base rate in any discounted cash flow.'],
      ['T10Y2Y', 'Yield curve slope. A flat or inverted curve signals tight policy ahead.'],
      ['PCEPILFE', 'The Fed’s preferred inflation gauge; it decides how far the Fed goes.'],
      ['DRTSCILM', 'Whether banks are tightening lending to businesses.'],
      ['ICSA', 'Weekly layoffs, the fastest read on whether the economy is cracking.'],
    ],
    html: `
<p>Bill Ackman runs Pershing Square, a firm that has compounded at roughly 16% a year since 2004, well ahead of the S&amp;P 500. He is best known for a handful of famous bets, but most of what he does is quieter: he owns about a dozen companies and holds them for years. In a long podcast interview in late 2026 he walked through how he thinks about stocks, the Fed, AI and risk. This article organizes that thinking into a method you can apply, and links each step to data you can check on this site.</p>
<p>The key idea: Ackman works in two layers. <strong>Layer one</strong> is picking great businesses and valuing them. That is his day job, and it ignores short-term economic forecasts. <strong>Layer two</strong> is macro, and he uses it only to buy insurance when he sees a large risk the market is pricing too cheaply. He does not trade the economy month to month.</p>

<h2>Layer one: what counts as a great business</h2>
<p>Ackman’s definition is a company you would be comfortable owning even if the stock market closed for ten years or more, because you are confident it will be worth much more in 5, 10 or 20 years and that a pair of college dropouts in a garage will not displace it. By his estimate only about 15% of the companies in the S&amp;P 500 meet that bar, and many of those are too expensive most of the time.</p>
<p>Pershing Square writes its standards down — literally, on a stone tablet in the office. The eight principles, as Ackman has described them publicly:</p>
<ol>
<li><strong>Simple and predictable.</strong> You can forecast revenue, margins and cash flow years out with reasonable confidence.</li>
<li><strong>Free cash flow generative.</strong> The business produces more cash than it needs to run and grow.</li>
<li><strong>Dominant market position.</strong></li>
<li><strong>High barriers to entry</strong> — a moat that keeps competitors out.</li>
<li><strong>High return on capital.</strong> Each dollar reinvested earns a lot.</li>
<li><strong>Limited exposure to risks it can’t control</strong>, such as commodity prices, interest rates or regulation.</li>
<li><strong>A strong balance sheet</strong> that does not depend on capital markets to survive.</li>
<li><strong>Excellent management and good governance.</strong></li>
</ol>
<p>He has said that every time the firm drifted from these rules — most painfully in 2015–2016 — it lost money. That is the first lesson: write your rules down before you need them.</p>
<p><strong>How to check this yourself:</strong> every <a href="/companies">company page</a> on EconGlance shows revenue, net income, free cash flow and margins from SEC filings over several years. Look for steady, rising free cash flow and stable margins (principles 1, 2 and 5). The <a href="/rankings/fcf">free cash flow ranking</a> and the <a href="/rankings/net_margin">profit margin ranking</a> are a quick way to find candidates.</p>

<h2>Two tests he adds on top of the checklist</h2>
<p><strong>The “dispersion of outcomes” test.</strong> Ackman asks how wide the range of plausible futures is. He explained that he does not own Nvidia, despite admiring the company, because he cannot confidently predict its gross margins five years out, or how new chip designers and big customers building their own chips will change its position. He prefers businesses like Microsoft, Amazon and Netflix whose revenue, margins and cash flow he can forecast with higher confidence — he compares them to bonds whose coupon grows every year. Upside surprises are welcome; what he avoids is a wide spread of bad outcomes.</p>
<p>He applied the same test when he sold Netflix the first time: after the company reported subscriber losses and said it would introduce advertising, the range of outcomes had become too wide for him, so he left. Willingness to sell when the facts change is part of the method.</p>
<p><strong>The “one metric that matters” test.</strong> When Netflix shares fell roughly 60% from their highs on worries that people were watching less, Ackman focused on a different number: whether subscribers were cancelling. Renewal rates stayed very high, and part of the drop in viewing time reflected growth in countries where people simply watch differently. He concluded the market was looking at the wrong metric and bought back in. For any company you own, ask: which single number would tell me the thesis is broken? Then watch that number, not the headlines.</p>

<h2>Valuation: let earnings do the work</h2>
<p>Ackman values businesses with a discounted cash flow model: estimate the cash a company will generate over many years, discount it back to today, and compare with the share price. If the gap is large, he buys and assumes it will close eventually, without trying to guess when.</p>
<p>His Uber example shows the arithmetic in a simple form. Pershing bought Uber at about 24 times earnings a little over a year ago. By late 2026 the share price was not far from where it bought, but earnings had grown so much that the stock traded below 16 times earnings. If earnings grow another 30–35% in the next year, either the price rises or the multiple shrinks to around 12. He considers a 12 multiple very unlikely for a business like that.</p>
<p>The general rule: <strong>if the price stays flat while earnings grow by g, the P/E falls by a factor of 1/(1+g).</strong> At 30% growth, a 16× P/E becomes about 12.3× in a year. Rapid earnings growth puts a floor under a stock — but only if the growth is reliable, which is why the checklist comes first.</p>
<p>He also says price is secondary to long-term compounding: you can modestly overpay for a business and still do well if you are right about its growth for many years. The ideal is both — a fast-growing, durable business at an attractive price — and Pershing targets roughly 20% annual returns on each investment.</p>

<h2>Why volatility creates the opportunity</h2>
<p>Ackman argues the market has changed structurally in two ways. First, index funds now own so much of each large company that the shares actively traded — the real float — are smaller. Second, short-term traders control more capital than ever: multi-manager hedge funds run many small teams that are paid on short-term results, use leverage and cannot tolerate losses. Together these push prices around far more than business values change.</p>
<p>For a patient investor, that is the opportunity. Ackman says swings in even the largest companies sometimes make great businesses available at prices that make no sense on a three- to five-year view. He holds roughly 12 to 15 stocks, because he can know each one deeply, respond fast to news, and be a large enough owner to influence management. The trade-off is that a concentrated, long-term portfolio will lag the market for stretches; he says 2026 was one of those years, partly because of a large position in Fannie Mae and Freddie Mac.</p>

<h2>Layer two: when and how he bets on the economy</h2>
<p>Ackman rarely makes macro bets, but when he does, they follow a pattern. He identifies one large risk, then finds the market where insurance against that risk is cheapest, and buys a hedge sized so the downside is small and the payoff is large. He keeps his stock portfolio and uses the hedge to protect it.</p>
<ul>
<li><strong>2020, COVID.</strong> In early 2020 he concluded that the virus would force a global economic shutdown. Instead of selling stocks, Pershing bought credit default swaps — insurance against corporate bond defaults — on investment-grade and high-yield indexes. The reasoning, as he described it, was that the price of credit risk was close to the cheapest it had ever been. About $27 million of premiums became roughly $2.6 billion as spreads blew out, and he used the proceeds to buy more of the companies he owned while they were 30% or more cheaper.</li>
<li><strong>2021, inflation.</strong> About nine months later he worried about the opposite: zero interest rates, trillions in fiscal spending and a reopening demand surge colliding with broken supply chains. He bought interest-rate swaptions that would pay off if rates rose sharply. They did, and the hedges earned billions over 2021–2022.</li>
<li><strong>2026, cyber risk.</strong> In the late-2026 interview he named cyber risk as his current worry and said Pershing holds a small hedge against it, without giving details.</li>
</ul>
<p>The method to copy is the question he asks, not the instruments: <em>What is the one risk that would really hurt what I own, and where is protection against it priced as if it could never happen?</em> Credit spreads near historic lows were his signal in 2020. You can watch the same gauges in the table below.</p>

<h2>His macro view right now (December 2026)</h2>
<p>In the interview Ackman said the Fed’s December quarter-point hike made sense, but that the further increases the Fed is signalling could be a mistake. His reasoning: the cost of both equity and debt capital has already risen sharply, financial conditions are tightening, and the market is already slowing the economy — so doing what the Fed says it will do risks tipping the US into recession. He put the S&amp;P 500 at roughly 17 times forward earnings or less, below recent years.</p>
<p>The data partly back him up and partly do not. The cost of borrowing has clearly risen: a strong company’s 10-year borrowing rate is close to a full point higher than a year ago, and the real 10-year Treasury yield is up by a similar amount. The St. Louis Fed’s stress index has moved toward zero. But broad financial-conditions indexes are still looser than their long-run average, and corporate credit spreads remain low by history: the Fed’s GZ spread is lower than about 80% of months since 1973. In Ackman’s own framework, that is the condition in which credit insurance is cheap — worth knowing, though he has not said he is buying it now.</p>

<h2>How AI changes the checklist</h2>
<p>Ackman says disruption is the biggest risk a long-term investor faces, and AI has made it the first thing his team discusses. His argument: intelligence used to be a competitive advantage, but models — including very cheap open-weight ones — now make it widely available, so businesses need advantages that do not come from intelligence alone. AI-native start-ups can attack large incumbents from scratch. So for every holding, ask what protects it from an AI-native competitor: a network, a brand, distribution, a royalty-like position. He sees franchise restaurants such as Restaurant Brands as largely protected (AI improves the drive-through rather than replacing it), and big cloud platforms like Microsoft as beneficiaries.</p>
<p>He also offered two related judgments. First, heavy capital spending that turns cash flow negative is not automatically bad: if a highly rated company can invest hundreds of billions at high returns to meet real customer demand, that is the kind of opportunity Warren Buffett would have welcomed. Second, companies that must keep raising outside capital — such as AI labs still burning cash, or debt-heavy “neocloud” data-center firms — carry a risk if capital markets tighten. That is principle 7 in action.</p>

<h2>A checklist you can use</h2>
<div class="table-wrap"><table>
<thead><tr><th>Question</th><th>Ackman’s rule</th><th>Where to check</th></tr></thead>
<tbody>
<tr><td>Does the business throw off cash every year?</td><td>Free cash flow generative</td><td><a href="/companies">Company pages</a>, <a href="/rankings/fcf">FCF ranking</a></td></tr>
<tr><td>Are margins high and stable?</td><td>Predictable, high return on capital</td><td><a href="/rankings/net_margin">Margin ranking</a></td></tr>
<tr><td>Is earnings growth fast enough to shrink the P/E?</td><td>P/E falls by 1/(1+g) if the price is flat</td><td>Company pages (net income trend)</td></tr>
<tr><td>How wide is the range of outcomes in five years?</td><td>Avoid wide downside dispersion</td><td>Your own judgment</td></tr>
<tr><td>What one metric would break the thesis?</td><td>Watch it, not the headlines</td><td>Company filings and earnings</td></tr>
<tr><td>Could an AI-native rival displace it?</td><td>Disruption is the biggest risk</td><td>Your own judgment</td></tr>
<tr><td>Does it need outside capital to survive?</td><td>Strong balance sheet</td><td>Company pages; <a href="/indicator/HQMCB10YR">corporate borrowing costs</a></td></tr>
<tr><td>Is protection against a big risk unusually cheap?</td><td>Hedge when insurance is mispriced</td><td><a href="/indicator/GZSPREAD">Credit spreads</a>, <a href="/indicator/NFCI">financial conditions</a></td></tr>
<tr><td>Is the Fed tightening into a slowing economy?</td><td>Recession risk rises</td><td><a href="/fed-rate">Fed rate</a>, <a href="/recession-indicators">recession indicators</a></td></tr>
</tbody></table></div>
<p>You can also see what Pershing Square actually owns, from its quarterly 13F filings, on our <a href="/investor/pershing-square">Pershing Square portfolio page</a>.</p>

<h2>What not to copy</h2>
<p>Some of Ackman’s edge is not available to individuals. He has permanent capital that cannot be withdrawn in a panic, which he calls an enormous luxury; he can buy large stakes and push management to change; and his macro hedges use derivatives that are complex, can lose their entire premium and are generally unsuitable for individual investors. A 12-stock portfolio also means long stretches of underperformance. The transferable parts are the discipline — written rules, predictable cash flows, patience through volatility, and asking what one risk could hurt you most.</p>
<p class="note">This article summarizes Bill Ackman’s public statements, including a late-2026 podcast interview, Pershing Square’s published investment principles and press coverage of past trades. It is for information only and is not investment advice. EconGlance has no affiliation with Pershing Square. See also: <a href="/analysis/how-stan-druckenmiller-reads-markets">how Stan Druckenmiller reads the market</a> and <a href="/analysis/how-jamie-dimon-thinks-about-risk">how Jamie Dimon thinks about risk</a>.</p>`,
    links: [['/playbooks/ackman-hedge-triggers', 'The Ackman hedge-trigger dashboard (live)'], ['/investor/pershing-square', 'Pershing Square’s current holdings (13F)'], ['/indicator/GZSPREAD', 'Corporate credit spread'], ['/indicator/NFCI', 'Financial conditions index'], ['/recession-indicators', 'Recession indicators'], ['/rankings/fcf', 'Companies with the most free cash flow'], ['/fed-rate', 'Fed funds rate']],
  },
  {
    slug: 'fed-december-2026-rate-hike',
    date: '2026-12-17',
    title: 'The Fed raised rates again in December 2026. What it means for borrowers and savers',
    dek: 'A quarter-point hike to 4.00%–4.25%, a unanimous vote and a signal of more to come in 2027. Here is how it reaches mortgages, credit cards and savings accounts.',
    tags: ['Federal Reserve', 'Interest rates'],
    html: `
<p>On December 9, 2026 the Federal Reserve raised its benchmark rate by a quarter of a percentage point, to a target range of 4.00% to 4.25%. It was the Fed’s second increase of the year, the vote was unanimous, and the officials’ own projections point to at least two more increases in 2027. Futures markets had priced the move at roughly 95% before the meeting, so the decision itself was not a surprise. What mattered more was the message: the Fed is not done.</p>

<h2>Why the Fed is raising rates while growth looks fine</h2>
<p>The short answer is inflation. Consumer prices were up 3.7% from a year earlier in November, and the Fed’s preferred gauge, the PCE price index, was up 3.8% in October. Both are far from the Fed’s 2% target and, more importantly, both are higher than a year ago, when CPI inflation was about 3.0%. Producer prices have been running hotter still: the all-commodities PPI was up about 11% over the year. When price pressure is building in the pipeline, central banks tend to keep tightening even when headline growth and hiring look healthy.</p>
<p>And growth does look healthy on paper. Real GDP grew at a 4.3% annualized pace in the third quarter, and the unemployment rate fell to 4.0% in November. That combination — solid growth, a tight-looking job market and inflation drifting the wrong way — is exactly the setup in which the Fed prefers to lean against demand.</p>

<h2>What changes for you</h2>
<p><strong>Credit cards and other variable-rate debt.</strong> The bank prime rate moved up to 7.25% almost immediately. Most credit card rates are set as prime plus a margin, so card APRs typically rise within one or two billing cycles. The average rate on all card accounts was already about 21% in the Fed’s latest survey. Home equity lines of credit follow the same path.</p>
<p><strong>Mortgages.</strong> Fixed mortgage rates do not follow the Fed directly; they follow the 10-year Treasury yield, which reflects where investors think rates and inflation will be over many years. The 30-year fixed rate was 7.23% in Freddie Mac’s survey on December 10, more than a full point above a year earlier. Long-term yields actually dipped after the decision, because markets read a tougher Fed as a sign inflation will eventually cool. That is why a rate hike does not automatically mean a higher mortgage rate the next week.</p>
<p><strong>Savings and CDs.</strong> This is where the gap is widest. The effective fed funds rate is about 4.1%, but the FDIC’s national average savings rate is 0.39% and the average 12-month CD pays 1.81%. Big banks rarely pass rate increases on to depositors, while online banks and Treasury bills do. A 3-month Treasury bill yielded about 4.4% in mid-December. If your savings sit in a traditional account, the hike is a reminder to compare.</p>

<h2>What to watch next</h2>
<p>Several Fed officials spoke after the meeting. New York Fed President John Williams said inflation is still too high and more tightening is likely next year, and St. Louis Fed President Alberto Musalem said he expects several more increases. Futures moved to price a high chance of another quarter-point move at the January meeting. The data that will decide it are the December jobs report, the December CPI in mid-January and the PCE inflation figures. If core inflation keeps running near 0.3%–0.4% a month, expect the Fed to follow through.</p>
<p>One warning sign is worth tracking: the gap between the 10-year and 2-year Treasury yields has narrowed to about 0.2 percentage points, the smallest in two years. A flattening curve is the bond market’s way of saying it expects tighter policy to slow the economy. See our <a href="/analysis/yield-curve-flattening-december-2026">yield curve explainer</a> for why that matters.</p>`,
    links: [['/fed-rate', 'Fed funds rate, live'], ['/fomc', 'Every FOMC decision'], ['/credit-card-interest-rates', 'Credit card rates'], ['/savings-rates', 'Savings rates'], ['/mortgage-rates', 'Mortgage rates']],
  },
  {
    slug: 'november-2026-cpi-inflation',
    date: '2026-12-12',
    title: 'November 2026 CPI: prices fell on the month, but inflation is still 3.7%',
    dek: 'Cheaper gasoline pulled the monthly number below zero. Underneath, core inflation kept rising, which is why the report did little to change the Fed’s plans.',
    tags: ['Inflation', 'CPI'],
    html: `
<p>The Consumer Price Index fell 0.1% in November 2026, the Bureau of Labor Statistics reported on December 10. A monthly decline sounds like good news, and for anyone who filled a gas tank in November it was. But prices were still 3.7% higher than a year earlier, and the core index — which strips out food and energy — rose 0.2% on the month and 2.9% over the year. Markets fell sharply that day, and the report did nothing to talk the Fed out of the rate increase it had delivered the day before.</p>

<h2>Headline versus core: why both matter</h2>
<p>Headline CPI measures everything households buy. Core CPI removes food and energy because those prices swing with weather, wars and harvests, and the swings usually reverse. Economists treat core as the better guide to where inflation is heading over the next year. In November the two moved in opposite directions: gasoline prices dropped (the national average for regular fell toward $3.40 a gallon by mid-December), which dragged the headline down, while core prices kept climbing at a pace that annualizes to well above the Fed’s 2% goal.</p>
<p>A useful rule of thumb: a monthly core reading of 0.2% annualizes to roughly 2.4%, 0.3% to about 3.7%, and 0.4% to almost 5%. One month is noisy, so look at the three- and six-month trend rather than any single print.</p>

<h2>The pipeline is still hot</h2>
<p>Producer prices, released a few days later, told a similar story. The PPI for final demand slipped 0.1% in November, again because of gasoline, but the core measure excluding food, energy and trade rose 0.4% for a second straight month, and final-demand PPI was up about 5.7% from a year earlier. Producer prices are costs businesses pay before goods reach store shelves. When they run this far ahead of consumer prices, some of that pressure usually shows up in CPI later, as companies try to protect margins.</p>
<p>The Fed’s preferred inflation measure, the PCE price index, was running at 3.8% in October, with core PCE at 3.3%. PCE tends to run a little below CPI, so readings this high suggest broad-based pressure rather than a single category.</p>

<h2>What it means for your budget</h2>
<p>At 3.7% inflation, prices double in about 19 years, and a dollar loses roughly a third of its buying power in a decade. Wages have to rise at least that fast just to keep living standards flat. Savers are hit hardest: with the average savings account paying 0.39%, money in a typical bank account is losing more than 3% of its value each year in real terms. Our <a href="/inflation-calculator">inflation calculator</a> shows what any past amount is worth in today’s dollars.</p>

<h2>What to watch</h2>
<p>The December CPI is due in mid-January, before the Fed’s first meeting of 2027. If gasoline stabilizes and core stays at 0.2% or below, the case for another hike weakens. If core returns to 0.3% or higher, another increase is likely.</p>`,
    links: [['/cpi', 'Latest CPI report'], ['/cpi/2026-11', 'November 2026 CPI in detail'], ['/inflation-rate', 'Inflation rate today'], ['/ppi', 'Producer prices'], ['/pce', 'PCE inflation']],
  },
  {
    slug: 'yield-curve-flattening-december-2026',
    date: '2026-12-16',
    title: 'The yield curve is flattening again. What the 2-year/10-year spread is saying',
    dek: 'The gap between long and short Treasury yields shrank to about 0.2 points in December, the narrowest in two years. Here is how to read it, and what it has and has not predicted in the past.',
    tags: ['Treasury yields', 'Recession signals'],
    html: `
<p>In mid-December 2026 the 10-year Treasury yielded about 4.84% and the 2-year about 4.67%. The difference between them — the 10-year minus 2-year spread — was roughly 0.19 percentage points, down from about 0.67 a year earlier and the narrowest in two years. Traders call this a flattening yield curve, and it is one of the most closely watched signals in finance.</p>

<h2>What the yield curve is</h2>
<p>The yield curve plots the interest rate on government bonds against how long they last, from three months to thirty years. Normally it slopes upward: lenders want more to tie money up for longer, so long rates sit above short rates. Today the curve runs from about 4.39% for 3-month bills to about 5.24% for 30-year bonds, so it still slopes up overall. But the middle section, from two to ten years, has gone nearly flat.</p>
<p>Short-term yields are anchored by the Fed. The 2-year yield is largely the market’s guess of the average fed funds rate over the next two years, so it rises when investors expect more hikes. Long-term yields reflect expectations for growth and inflation over many years. When short yields climb faster than long ones, the market is saying it expects the Fed’s tightening to slow the economy and, eventually, bring rates back down.</p>

<h2>Flat, inverted, and what each has meant</h2>
<p>When the 2-year yield rises above the 10-year, the curve is inverted. An inversion has preceded every US recession since the late 1970s, usually by 6 to 24 months. It has also produced false alarms and long lags: the curve inverted in 2022 and stayed that way for about two years without a recession arriving on the usual schedule. So an inversion is best treated as a sign that financial conditions are tight, not as a countdown clock.</p>
<p>A flattening curve, like today’s, sits one step earlier. It tells you the bond market expects more Fed tightening and somewhat weaker growth ahead. It does not yet say a downturn is likely.</p>

<h2>Reading it alongside other signals</h2>
<p>The curve is more useful with company. Right now the other signals are mixed. Financial stress is low: the St. Louis Fed’s stress index is below zero, meaning conditions are calmer than average, and corporate credit spreads are near historical lows. Initial jobless claims are low at around 193,000 a week. But payrolls slipped by about 6,000 in November, labor force participation is falling, and banks are no longer easing lending standards. Our <a href="/recession-indicators">recession indicators page</a> tracks these side by side.</p>

<h2>What it means for you</h2>
<p>A flat curve means you are paid almost nothing extra to lock money up for longer. A 2-year Treasury and a 10-year Treasury yield about the same, so savers can keep money short — in Treasury bills or short CDs — without giving up much income, and keep the flexibility to reinvest if rates rise again. For borrowers, a flat curve often comes before a period when long-term rates, including mortgage rates, start to fall, but the timing is unreliable.</p>`,
    links: [['/treasury-yields', 'Treasury yields today'], ['/indicator/T10Y2Y', '10y–2y spread chart'], ['/recession-indicators', 'Recession indicators'], ['/indicator/DGS10', '10-year yield history']],
  },
  {
    slug: 'mortgage-rates-above-7-percent-december-2026',
    date: '2026-12-14',
    title: 'Why mortgage rates are back above 7% even as home price growth cools',
    dek: 'The 30-year fixed rate was 7.23% in mid-December, a full point higher than a year earlier. What sets it, why it moved, and what buyers can actually control.',
    tags: ['Mortgage rates', 'Housing'],
    html: `
<p>The average 30-year fixed mortgage rate was 7.23% in Freddie Mac’s weekly survey on December 10, 2026, up from about 6.2% a year earlier. The 15-year fixed was 6.51%. At the same time, home price growth has slowed: the FHFA house price index was up about 2.9% over the year in its latest reading, and the National Association of Home Builders’ sentiment index fell to 24 in December, deep in pessimistic territory. Higher borrowing costs and cooling prices are two sides of the same story.</p>

<h2>What actually sets your mortgage rate</h2>
<p>Mortgage rates are not set by the Fed. They track the 10-year Treasury yield plus a spread that covers the lender’s costs and the risk that borrowers refinance early. Over the past year the 10-year yield rose from about 4.2% to about 4.8%, and mortgage rates followed. The spread between mortgages and the 10-year has been roughly 2.4 points, wider than the 1.5 to 2 points that was normal before 2020.</p>
<p>The 10-year yield, in turn, has risen because inflation has moved back up (CPI was 3.7% in November), the Fed has resumed raising rates, and the government is borrowing heavily — federal debt is now about 121% of GDP. Investors want a higher return to hold long-dated bonds in that environment.</p>

<h2>What a point means in dollars</h2>
<p>On a $400,000 loan, the monthly principal and interest payment at 6.2% is about $2,450. At 7.23% it is about $2,720 — roughly $270 more a month, or more than $3,200 a year. Over 30 years that adds up to close to $100,000 in extra interest. Our <a href="/mortgage/400000">$400,000 mortgage page</a> shows the payment at today’s rate, and the <a href="/mortgage-rates">mortgage rates page</a> has the full weekly history.</p>

<h2>What buyers can control</h2>
<ul>
<li><strong>Credit score.</strong> The gap between a 680 and a 760 score is often half a percentage point or more.</li>
<li><strong>Down payment.</strong> Putting 20% down avoids private mortgage insurance, which can add 0.5% to 1% of the loan per year.</li>
<li><strong>Shopping lenders.</strong> Freddie Mac’s own research has found that getting several quotes saves borrowers meaningful money; the survey average is just an average.</li>
<li><strong>Loan type.</strong> A 15-year loan carries a lower rate, though a much higher monthly payment. Adjustable-rate loans start lower but carry the risk of resetting higher.</li>
</ul>

<h2>Where rates go next</h2>
<p>Nobody knows, and forecasts of mortgage rates have a poor track record. The signals to watch are the 10-year Treasury yield, the next CPI reports and the Fed’s January decision. The flattening yield curve suggests bond investors expect tighter policy to slow the economy, which historically has come before lower long-term rates — but often with a lag of a year or more.</p>`,
    links: [['/mortgage-rates', 'Mortgage rates this week'], ['/home-prices', 'Home prices by state'], ['/housing-market', 'Housing market report'], ['/home-affordability-by-state', 'Home affordability by state']],
  },
  {
    slug: 'november-2026-jobs-report',
    date: '2026-12-09',
    title: 'November jobs: payrolls slipped, yet unemployment fell to 4.0%. How both can be true',
    dek: 'Employers cut about 6,000 jobs, but the unemployment rate dropped. The explanation is in who is counted as looking for work.',
    tags: ['Jobs', 'Labor market'],
    html: `
<p>The November 2026 employment report looked contradictory at first glance. Nonfarm payrolls fell by about 6,000, a sharp slowdown from the previous month. Yet the unemployment rate dropped a tenth of a point to 4.0%, its lowest in more than a year and down from 4.5% a year earlier. Both numbers are right. They come from two different surveys and measure different things.</p>

<h2>Two surveys, two questions</h2>
<p>The payroll number comes from the establishment survey, which asks about 120,000 businesses and government agencies how many people are on their payrolls. The unemployment rate comes from the household survey, which asks about 60,000 households whether each adult worked, looked for work, or did neither. The household survey counts self-employed people and farm workers; the payroll survey counts jobs, so a person with two jobs is counted twice.</p>
<p>The unemployment rate only counts people who are actively looking for work. If someone stops looking, they leave the labor force and stop counting as unemployed. That is the key to November.</p>

<h2>The participation rate is the tell</h2>
<p>Labor force participation fell to 61.8% in November, down from 62.5% a year earlier. Seven-tenths of a point sounds small, but in a population of about 270 million adults it works out to nearly two million fewer people working or looking for work than if participation had held steady. An unemployment rate that falls because people stop looking is a weaker signal than one that falls because people find jobs. Some of the decline is demographic — more baby boomers are retiring every year — and some reflects slower immigration, which shrinks the pool of new workers.</p>

<h2>Other signals say the market is still tight</h2>
<p>Not everything points to weakness. Initial claims for unemployment benefits were about 193,000 in early December, low by historical standards, which means layoffs remain rare. Job openings were about 7.7 million in October, up from a year earlier. The picture is of a labor market where employers are holding on to workers but hiring fewer new ones, and where the supply of workers is shrinking.</p>

<h2>Why the Fed cares</h2>
<p>For the Fed, a shrinking labor supply is an inflation risk: if fewer people are available to work, employers compete harder for them and wages rise. That is part of why the Fed raised rates in December despite a weak payroll number. A falling unemployment rate, even for the wrong reasons, makes officials less worried about the employment side of their mandate.</p>
<p>The December report, due in early January, will include annual benchmark revisions to past payrolls. Those revisions can be large, so treat any single month — including November — as provisional.</p>`,
    links: [['/jobs-report', 'Latest jobs report'], ['/jobs-report/2026-11', 'November 2026 jobs in detail'], ['/indicator/UNRATE', 'Unemployment rate chart'], ['/indicator/CIVPART', 'Participation rate chart'], ['/unemployment-rate-by-state', 'Unemployment by state']],
  },
  {
    slug: 'savings-rates-vs-fed-funds-gap',
    date: '2026-12-15',
    title: 'The Fed pays banks 4%. Your savings account pays 0.39%. Where the gap goes',
    dek: 'Rates have risen for two years, but the average bank deposit barely moved. How banks set deposit rates, and where ordinary savers can earn closer to the market rate.',
    tags: ['Savings', 'Interest rates'],
    html: `
<p>The federal funds rate — the rate banks charge each other overnight, and roughly what they earn on reserves parked at the Fed — was about 4.1% in December 2026. The FDIC’s national average savings rate was 0.39%. The average 12-month CD paid 1.81%. That gap, close to four percentage points on savings, is one of the most persistent and least discussed costs in personal finance.</p>

<h2>Why banks can pay so little</h2>
<p>Banks set deposit rates based on what they must pay to keep customers, not on what the money earns. Most people do not move their checking or savings accounts often; switching is a hassle, direct deposits and bill payments are tied to the account, and many people do not check their rate. Economists call this deposit “stickiness.” Large banks with millions of customers can keep rates low and still hold onto most of their deposits. The difference between what they earn on that money and what they pay is a large share of their profit.</p>
<p>The national average is also dragged down by the biggest banks, which hold a disproportionate share of deposits and often pay 0.01% to 0.10% on standard savings. Smaller banks, credit unions and online banks compete harder and pay much more.</p>

<h2>What the money could be earning</h2>
<p>On $20,000, the difference between 0.39% and 4% is about $720 a year. Options that pay closer to market rates include:</p>
<ul>
<li><strong>High-yield savings accounts</strong> at online banks, which typically pay within a point or so of the fed funds rate and are FDIC-insured up to $250,000 per depositor, per bank.</li>
<li><strong>Treasury bills</strong>, bought directly at TreasuryDirect or through a brokerage. The 3-month bill yielded about 4.4% in mid-December, and the interest is exempt from state and local income tax.</li>
<li><strong>Money market funds</strong>, which invest in short-term government debt and pass most of the yield through. They are not FDIC-insured, though government money funds have a strong safety record.</li>
<li><strong>CDs</strong> from banks that compete for deposits. With the yield curve flat, short CDs pay about as much as long ones, so there is little reason to lock up money for five years.</li>
</ul>

<h2>With inflation at 3.7%</h2>
<p>Consumer prices rose 3.7% over the year to November. At 0.39%, money in an average savings account is losing more than 3% of its buying power a year. Even at 4%, the real return is only about a third of a point. For emergency savings, safety and access matter more than yield, but there is no reason to accept a rate a tenth of what the market pays.</p>`,
    links: [['/savings-rates', 'Savings rates today'], ['/cd-rates', 'CD rates'], ['/fed-rate', 'Fed funds rate'], ['/treasury-yields', 'Treasury bill yields'], ['/i-bond-rate', 'I bond rate']],
  },
  {
    slug: 'how-to-read-economic-reports',
    date: '2026-12-17',
    title: 'How to read a government economic report without getting fooled',
    dek: 'Month-over-month versus year-over-year, headline versus core, seasonal adjustment and revisions: a short guide to the five things that trip up most readers.',
    tags: ['Guides'],
    html: `
<p>Every month the US government publishes dozens of statistics that move markets: inflation, jobs, retail sales, GDP. Headlines boil each one down to a single number, and that number is often misleading on its own. Here are the five things worth checking before you draw a conclusion from any report.</p>

<h2>1. Is it month-over-month or year-over-year?</h2>
<p>A month-over-month change compares this month with last month. A year-over-year change compares it with the same month a year earlier. They answer different questions. In November 2026, CPI fell 0.1% from October but was up 3.7% from November 2025. The monthly number tells you about momentum right now; the annual number tells you how far prices have come. A single monthly reading is noisy. To spot a trend, multiply the average of the last three monthly changes by twelve and compare it with the annual rate.</p>

<h2>2. Headline or core?</h2>
<p>Many reports come in two versions. Headline includes everything; core strips out the most volatile pieces, usually food and energy for inflation, or autos and gasoline for retail sales. Core is a better guide to the underlying trend, but households still pay for food and fuel, so headline is what you feel. When the two diverge sharply, as they did in November 2026 when cheap gasoline pulled headline inflation down while core rose, look at what is driving the gap.</p>

<h2>3. Seasonally adjusted?</h2>
<p>Retail sales jump every December; construction slows every winter. Most headline figures are seasonally adjusted to remove these regular patterns, so a month can be compared with the month before. If you compare unadjusted numbers month to month, you will see big swings that mean nothing. Year-over-year comparisons largely sidestep this problem because they compare the same month.</p>

<h2>4. Nominal or real?</h2>
<p>Nominal figures are in current dollars; real figures remove inflation. Retail sales were up about 6% from a year earlier in November 2026, but with prices up nearly 4%, the real increase in what people bought was much smaller. GDP is usually reported in real terms, as an annualized rate — the third-quarter 2026 figure of 4.3% means the economy would grow 4.3% over a year if it kept that quarter’s pace, not that it grew 4.3% in three months.</p>

<h2>5. It will be revised</h2>
<p>First estimates are based on incomplete data. Payroll numbers are revised twice in the following two months and again in an annual benchmark; GDP goes through several rounds. Revisions of 50,000 jobs or more are common, and they occasionally change the story. Treat the first print as a draft.</p>

<h2>Where to find the originals</h2>
<p>The agencies publish everything for free: the Bureau of Labor Statistics (inflation, jobs), the Bureau of Economic Analysis (GDP, PCE), the Census Bureau (retail sales, housing) and the Federal Reserve (rates, industrial production). The St. Louis Fed’s FRED database collects most of them in one place. Every indicator page on EconGlance links back to its official source and shows the full history, so you can check the trend yourself.</p>`,
    links: [['/indicators', 'All economic indicators'], ['/economic-calendar', 'Economic release calendar'], ['/compare', 'Compare indicators'], ['/this-week', 'This week in the economy']],
  },
];

export const bySlug = Object.fromEntries(ARTICLES.map((a) => [a.slug, a]));
export const latestArticles = (n = 5) => [...ARTICLES].sort((a, b) => (a.date < b.date ? 1 : -1)).slice(0, n);

// Articles written by the scheduled job live in briefing.articles. Their HTML is reduced to a
// small allow-list (paragraphs, headings, lists, emphasis, links) before it reaches the page.
const ALLOWED = new Set(['p', 'h2', 'h3', 'ul', 'ol', 'li', 'strong', 'em', 'a', 'table', 'thead', 'tbody', 'tr', 'th', 'td']);
export function cleanHtml(src) {
  return String(src || '')
    .replace(/<(script|style|iframe|object|embed|form)[\s\S]*?<\/\1>/gi, '')
    .replace(/<\/?([a-z0-9]+)([^>]*)>/gi, (tag, name, attrs) => {
      const n = name.toLowerCase();
      if (!ALLOWED.has(n)) return '';
      if (tag.startsWith('</')) return `</${n}>`;
      if (n === 'a') {
        const m = /href\s*=\s*"([^"]*)"/i.exec(attrs);
        const href = m ? m[1] : '';
        if (/^\/[a-z0-9\-/._?=&%]*$/i.test(href)) return `<a href="${href}">`;
        if (/^https:\/\/[a-z0-9.-]+\.(gov|org|com)(\/[^"<>\s]*)?$/i.test(href)) return `<a href="${href}" rel="nofollow noopener">`;
        return '<a>';
      }
      return `<${n}>`;
    });
}

// All articles: built-in ones plus published ones from the database, newest first.
export async function allArticles(env, rpc) {
  let db = [];
  try { db = await rpc(env, 'tt_articles'); } catch (err) { db = []; }
  const seen = new Set(ARTICLES.map((a) => a.slug));
  const merged = [...ARTICLES.map(({ slug, date, updated, title, dek, tags }) => ({ slug, date, updated, title, dek, tags })), ...(Array.isArray(db) ? db : []).filter((a) => !seen.has(a.slug))];
  return merged.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
}

export async function getArticle(env, rpc, slug) {
  if (bySlug[slug]) return bySlug[slug];
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)) return null;
  let a = null;
  try { a = await rpc(env, 'tt_article', { p_slug: slug }); } catch (err) { a = null; }
  if (!a) return null;
  return { ...a, tags: a.tags || [], html: cleanHtml(a.html), links: (Array.isArray(a.links) ? a.links : []).filter((l) => Array.isArray(l) && /^\/[a-z0-9\-/]*$/i.test(String(l[0]))) };
}
