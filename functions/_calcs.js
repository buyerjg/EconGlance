export const CALCS = {
  inflation: {
    h1: 'Inflation calculator',
    title: 'Inflation calculator: what is a dollar from any year worth today?',
    blurb: 'What a dollar from any year since 1947 is worth today, using official CPI.',
    description: 'See what an amount of money from any month since 1947 is worth today, using the official US Consumer Price Index (CPI-U).',
    form: `
  <div class="controls">
    <label>Amount ($)<input id="inf-amount" type="number" min="0" step="0.01" value="100"></label>
    <label>From (year-month)<input id="inf-from" type="month" min="1947-01" value="2015-01"></label>
    <label>To (year-month)<input id="inf-to" type="month" min="1947-01"></label>
  </div>
  <div class="calc-result" id="inf-result">—</div>
  <p class="note" id="inf-detail"></p>`,
    about: '<p>The calculator compares the Consumer Price Index for All Urban Consumers (CPI-U, seasonally adjusted) for the two months you pick. If prices rose 40% between them, $100 then buys about what $140 buys now. Source: U.S. Bureau of Labor Statistics via FRED.</p>',
  },
  mortgage: {
    h1: 'Mortgage calculator',
    title: 'Mortgage calculator: monthly payment and total interest',
    blurb: 'Monthly payment, total interest and payoff for a fixed-rate mortgage.',
    description: 'Calculate the monthly payment, total interest and total cost of a fixed-rate mortgage.',
    form: `
  <div class="controls">
    <label>Home price ($)<input id="mtg-price" type="number" min="0" step="1000" value="400000"></label>
    <label>Down payment ($)<input id="mtg-down" type="number" min="0" step="1000" value="80000"></label>
    <label>Interest rate (%)<input id="mtg-rate" type="number" min="0" step="0.01" value="{M30}"></label>
    <label>Term (years)<select id="mtg-term"><option>30</option><option>20</option><option>15</option><option>10</option></select></label>
  </div>
  <div class="calc-result" id="mtg-result">—</div>
  <p class="note" id="mtg-detail"></p>`,
    about: '<p>Uses the standard amortization formula for a fixed-rate loan: payment = P·r / (1 − (1 + r)<sup>−n</sup>), where r is the monthly rate and n the number of payments. Taxes, insurance and PMI are not included. The rate starts at this week’s average 30-year fixed rate from Freddie Mac’s survey ({M30}%); see <a href="/mortgage-rates">mortgage rates today</a>.</p>',
  },
  'compound-interest': {
    h1: 'Compound interest calculator',
    title: 'Compound interest calculator with monthly contributions',
    blurb: 'How savings grow with a starting amount, monthly additions and a yearly return.',
    description: 'See how an investment grows with compound interest, a starting balance and monthly contributions.',
    form: `
  <div class="controls">
    <label>Starting amount ($)<input id="ci-start" type="number" min="0" step="100" value="10000"></label>
    <label>Monthly contribution ($)<input id="ci-monthly" type="number" min="0" step="50" value="500"></label>
    <label>Annual return (%)<input id="ci-rate" type="number" step="0.1" value="7"></label>
    <label>Years<input id="ci-years" type="number" min="1" max="80" step="1" value="20"></label>
  </div>
  <div class="calc-result" id="ci-result">—</div>
  <p class="note" id="ci-detail"></p>`,
    about: '<p>Interest compounds monthly and contributions are added at the end of each month. Returns are not guaranteed; this is an illustration, not investment advice.</p>',
  },
  'home-affordability': {
    h1: 'How much house can I afford?',
    title: 'Home affordability calculator: how much house can I afford?',
    blurb: 'The home price your income supports under the 28/36 rule, at today’s mortgage rate.',
    description: 'Estimate how much house you can afford from your income, debts and down payment, using the 28/36 rule and this week’s average mortgage rate.',
    live: true,
    form: `
  <div class="controls">
    <label>Annual income ($)<input id="ha-income" type="number" min="0" step="1000" value="100000"></label>
    <label>Monthly debt payments ($)<input id="ha-debts" type="number" min="0" step="50" value="500"></label>
    <label>Down payment ($)<input id="ha-down" type="number" min="0" step="1000" value="60000"></label>
    <label>Interest rate (%)<input id="ha-rate" type="number" min="0" step="0.01" value="{M30}"></label>
    <label>Term (years)<select id="ha-term"><option>30</option><option>15</option></select></label>
    <label>Tax + insurance (% of price/yr)<input id="ha-tax" type="number" min="0" step="0.1" value="1.5"></label>
  </div>
  <div class="calc-result" id="ha-result">—</div>
  <p class="note" id="ha-detail"></p>`,
    about: '<p>Lenders commonly cap housing costs (principal, interest, property tax and insurance) at 28% of gross monthly income, and all debt payments at 36%. The calculator finds the highest price that fits both limits. Lenders may allow more or less depending on credit score and loan type; PMI is not included.</p>',
  },
  refinance: {
    h1: 'Refinance calculator',
    title: 'Mortgage refinance calculator: monthly savings and break-even',
    blurb: 'Whether refinancing pays off: new payment, monthly savings and months to break even.',
    description: 'Compare your current mortgage with a refinance at today’s average rate: new payment, monthly savings, break-even point and lifetime interest.',
    live: true,
    form: `
  <div class="controls">
    <label>Loan balance ($)<input id="rf-bal" type="number" min="0" step="1000" value="300000"></label>
    <label>Current rate (%)<input id="rf-old" type="number" min="0" step="0.01" value="7.75"></label>
    <label>Years left<input id="rf-left" type="number" min="1" max="40" step="1" value="27"></label>
    <label>New rate (%)<input id="rf-new" type="number" min="0" step="0.01" value="{M30}"></label>
    <label>New term (years)<select id="rf-term"><option>30</option><option>20</option><option>15</option></select></label>
    <label>Closing costs ($)<input id="rf-cost" type="number" min="0" step="100" value="6000"></label>
  </div>
  <div class="calc-result" id="rf-result">—</div>
  <p class="note" id="rf-detail"></p>`,
    about: '<p>Compares the payment on your remaining balance and term with a new loan of the same balance. Break-even is closing costs divided by the monthly saving. Lifetime interest compares what you would still pay on the old loan with the total interest on the new one, so a longer new term can cost more overall even when the payment drops.</p>',
  },
  'auto-loan': {
    h1: 'Auto loan calculator',
    title: 'Auto loan calculator: monthly car payment',
    blurb: 'Monthly car payment with down payment, trade-in and sales tax.',
    description: 'Calculate your monthly car payment, total interest and total cost, including down payment, trade-in value and sales tax.',
    form: `
  <div class="controls">
    <label>Car price ($)<input id="al-price" type="number" min="0" step="500" value="35000"></label>
    <label>Down payment ($)<input id="al-down" type="number" min="0" step="500" value="5000"></label>
    <label>Trade-in ($)<input id="al-trade" type="number" min="0" step="500" value="0"></label>
    <label>Sales tax (%)<input id="al-tax" type="number" min="0" step="0.1" value="6"></label>
    <label>APR (%)<input id="al-rate" type="number" min="0" step="0.01" value="{AUTO60}"></label>
    <label>Term<select id="al-term"><option value="36">36 months</option><option value="48">48 months</option><option value="60" selected>60 months</option><option value="72">72 months</option><option value="84">84 months</option></select></label>
  </div>
  <div class="calc-result" id="al-result">—</div>
  <p class="note" id="al-detail"></p>`,
    about: '<p>Sales tax is charged on the price minus the trade-in (as in most states) and is rolled into the loan. Fees, registration and dealer add-ons are not included. The starting APR is the Federal Reserve’s latest average for a 60-month new-car loan at banks ({AUTO60}%); see <a href="/auto-loan-rates">auto loan rates</a>.</p>',
  },
  retirement: {
    h1: '401(k) and retirement calculator',
    title: '401(k) retirement calculator with employer match',
    blurb: 'What your 401(k) could grow to by retirement, with employer match, in today’s dollars.',
    description: 'Project your 401(k) or retirement savings with salary growth, your contribution, employer match and investment return, shown in future and today’s dollars.',
    live: true,
    form: `
  <div class="controls">
    <label>Current age<input id="rt-age" type="number" min="16" max="80" value="35"></label>
    <label>Retirement age<input id="rt-ret" type="number" min="40" max="85" value="65"></label>
    <label>Current balance ($)<input id="rt-bal" type="number" min="0" step="1000" value="50000"></label>
    <label>Salary ($)<input id="rt-sal" type="number" min="0" step="1000" value="80000"></label>
    <label>You contribute (% of salary)<input id="rt-pct" type="number" min="0" max="100" step="0.5" value="8"></label>
    <label>Employer match (% of your contribution)<input id="rt-match" type="number" min="0" max="200" step="5" value="50"></label>
    <label>Match up to (% of salary)<input id="rt-cap" type="number" min="0" max="100" step="0.5" value="6"></label>
    <label>Annual return (%)<input id="rt-ret-rate" type="number" step="0.1" value="6"></label>
    <label>Salary growth (%/yr)<input id="rt-grow" type="number" step="0.1" value="3"></label>
    <label>Inflation (%/yr)<input id="rt-inf" type="number" step="0.1" value="{INF}"></label>
  </div>
  <div class="calc-result" id="rt-result">—</div>
  <p class="note" id="rt-detail"></p>`,
    about: '<p>Contributions are made monthly and grow at the annual return you enter. Your own contribution is capped at the IRS limit for employees under 50 ($24,500 for 2026; catch-up contributions are not modeled). The inflation default is the market’s 10-year breakeven inflation rate ({INF}%), used to show the result in today’s dollars. A rough rule is that a balance supports withdrawals of about 4% a year. Not investment advice.</p>',
  },
  cd: {
    h1: 'CD calculator',
    title: 'CD calculator: interest earned on a certificate of deposit',
    blurb: 'What a CD earns by maturity, compared with the national average rate.',
    description: 'Calculate the interest and ending balance of a certificate of deposit from its APY and term, compared with the FDIC national average CD rate.',
    live: true,
    form: `
  <div class="controls">
    <label>Deposit ($)<input id="cd-amt" type="number" min="0" step="500" value="10000"></label>
    <label>APY (%)<input id="cd-apy" type="number" min="0" step="0.01" value="{T1}" data-avg="{CD12}"></label>
    <label>Term (months)<select id="cd-term"><option>3</option><option>6</option><option selected>12</option><option>18</option><option>24</option><option>36</option><option>48</option><option>60</option></select></label>
    <label>Federal + state tax rate (%)<input id="cd-tax" type="number" min="0" max="60" step="1" value="0"></label>
  </div>
  <div class="calc-result" id="cd-result">—</div>
  <p class="note" id="cd-detail"></p>`,
    about: '<p>APY already includes compounding, so the balance after t years is deposit × (1 + APY)^t. The starting APY is this week’s 1-year Treasury yield ({T1}%), roughly what competitive banks pay; the FDIC national average for a 12-month CD is {CD12}%. Interest is taxed as ordinary income in the year it is credited. See <a href="/cd-rates">CD rates today</a>.</p>',
  },
  'income-tax': {
    h1: 'Federal income tax calculator',
    title: 'Federal income tax calculator 2026 and 2027',
    blurb: 'Your federal income tax, effective rate and top bracket for 2026 or 2027.',
    description: 'Estimate your 2026 or 2027 federal income tax from income, filing status and deductions, with your effective and marginal tax rates.',
    form: `
  <script type="application/json" id="tax-data">{TAXJSON}</script>
  <div class="controls">
    <label>Tax year<select id="it-year"><option>2026</option><option>2027</option></select></label>
    <label>Filing status<select id="it-status"><option value="single">Single</option><option value="mfj">Married filing jointly</option><option value="hoh">Head of household</option></select></label>
    <label>Gross income ($)<input id="it-inc" type="number" min="0" step="1000" value="85000"></label>
    <label>Pre-tax 401(k)/IRA/HSA ($)<input id="it-pre" type="number" min="0" step="500" value="6000"></label>
    <label>Itemized deductions ($, 0 = standard)<input id="it-item" type="number" min="0" step="500" value="0"></label>
    <label>Tax credits ($)<input id="it-cred" type="number" min="0" step="100" value="0"></label>
  </div>
  <div class="calc-result" id="it-result">—</div>
  <p class="note" id="it-detail"></p>`,
    about: '<p>Taxable income is gross income minus pre-tax contributions and the larger of the standard deduction or your itemized deductions. Each bracket rate applies only to the income inside its band. Credits reduce the tax dollar for dollar. Payroll taxes, state taxes, the senior deduction and other special deductions are not included. Brackets: <a href="/tax-brackets">2026 and 2027 tax brackets</a>.</p>',
  },
  'capital-gains-tax': {
    h1: 'Capital gains tax calculator',
    title: 'Capital gains tax calculator 2026: long-term and short-term',
    blurb: 'Federal tax on stock or property gains, at 0%, 15% or 20% plus the 3.8% NIIT.',
    description: 'Calculate federal tax on long-term and short-term capital gains for 2026 or 2027, including the 0%, 15% and 20% rates and the 3.8% net investment income tax.',
    form: `
  <script type="application/json" id="tax-data">{TAXJSON}</script>
  <div class="controls">
    <label>Tax year<select id="cg-year"><option>2026</option><option>2027</option></select></label>
    <label>Filing status<select id="cg-status"><option value="single">Single</option><option value="mfj">Married filing jointly</option><option value="hoh">Head of household</option></select></label>
    <label>Other taxable income ($, after deductions)<input id="cg-ord" type="number" min="0" step="1000" value="70000"></label>
    <label>Long-term gain ($, held over 1 year)<input id="cg-lt" type="number" min="0" step="1000" value="25000"></label>
    <label>Short-term gain ($)<input id="cg-st" type="number" min="0" step="1000" value="0"></label>
  </div>
  <div class="calc-result" id="cg-result">—</div>
  <p class="note" id="cg-detail"></p>`,
    about: '<p>Short-term gains are added to ordinary income and taxed at your bracket rates. Long-term gains stack on top of ordinary income: the part that falls below the 0% threshold is untaxed, the part up to the 20% threshold is taxed at 15%, the rest at 20%. The 3.8% net investment income tax applies to the smaller of your investment income and the amount your income exceeds $200,000 (single) or $250,000 (joint); taxable income is used here as an approximation of modified AGI. Qualified dividends are taxed like long-term gains. Collectibles and depreciation recapture have other rates.</p>',
  },
  rmd: {
    h1: 'Required minimum distribution (RMD) calculator',
    title: 'RMD calculator: required minimum distributions from IRAs and 401(k)s',
    blurb: 'Your required minimum withdrawal from an IRA or 401(k) this year and the next ten.',
    description: 'Calculate your required minimum distribution from a traditional IRA or 401(k) using the IRS Uniform Lifetime Table, with a projection of future RMDs.',
    form: `
  <script type="application/json" id="ult-data">{ULTJSON}</script>
  <div class="controls">
    <label>Birth year<input id="rmd-born" type="number" min="1920" max="1990" value="1952"></label>
    <label>Account balance on Dec 31 last year ($)<input id="rmd-bal" type="number" min="0" step="1000" value="500000"></label>
    <label>Expected return (%)<input id="rmd-ret" type="number" step="0.1" value="5"></label>
  </div>
  <div class="calc-result" id="rmd-result">—</div>
  <p class="note" id="rmd-detail"></p>
  <div class="table-wrap"><table class="narrow-table"><thead><tr><th>Year</th><th>Age</th><th class="num">Divisor</th><th class="num">RMD</th></tr></thead><tbody id="rmd-rows"></tbody></table></div>`,
    about: '<p>Under the SECURE 2.0 Act, RMDs start at age 73 for people born 1951 to 1959 and at 75 for those born in 1960 or later. Each year’s RMD is the previous December 31 balance divided by the IRS Uniform Lifetime Table factor for your age that year. If your spouse is the sole beneficiary and more than ten years younger, the Joint Life table gives a smaller RMD. Roth IRAs have no RMDs for the owner. Missing an RMD costs a 25% excise tax (10% if corrected in time). Not tax advice.</p>',
  },
  'social-security': {
    h1: 'Social Security benefit calculator',
    title: 'Social Security benefit calculator: estimate your monthly benefit by claiming age',
    blurb: 'Estimate your monthly Social Security retirement benefit at 62, full retirement age and 70.',
    description: 'Estimate your Social Security retirement benefit from your salary and years of work, using the 2027 benefit formula, and compare claiming at 62, full retirement age or 70.',
    form: `
  <script type="application/json" id="ss-data">{SSJSON}</script>
  <div class="controls">
    <label>Birth year<input id="ss-born" type="number" min="1940" max="2008" value="1970"></label>
    <label>Annual earnings today ($)<input id="ss-sal" type="number" min="0" step="1000" value="75000"></label>
    <label>Years worked so far<input id="ss-yrs" type="number" min="0" max="50" value="25"></label>
    <label>Stop working at age<input id="ss-stop" type="number" min="40" max="75" value="65"></label>
    <label>Claim at age<select id="ss-claim"><option>62</option><option>63</option><option>64</option><option>65</option><option>66</option><option selected>67</option><option>68</option><option>69</option><option>70</option></select></label>
  </div>
  <div class="calc-result" id="ss-result">—</div>
  <p class="note" id="ss-detail"></p>
  <div class="table-wrap"><table class="narrow-table"><thead><tr><th>Claim at</th><th class="num">Monthly benefit</th><th class="num">Per year</th></tr></thead><tbody id="ss-rows"></tbody></table></div>`,
    about: '<p>A rough estimate in today’s dollars. It assumes you earned the same amount, adjusted for wage growth, in every year you worked, up to the taxable maximum ({SSBASE}). Your benefit is based on your highest 35 years: average monthly indexed earnings (AIME) run through the 2027 formula, 90% of the first ${SSB1}, 32% up to ${SSB2} and 15% above. Claiming before full retirement age cuts the benefit by 5/9 of 1% a month for the first 36 months and 5/12 of 1% after that; waiting past it adds 2/3 of 1% a month up to age 70. Your real earnings record is on your statement at ssa.gov/myaccount. See the <a href="/social-security-cola">Social Security COLA</a>.</p>',
  },
  'debt-consolidation': {
    h1: 'Debt consolidation calculator',
    title: 'Debt consolidation calculator: would a consolidation loan save you money?',
    blurb: 'Compare paying off your cards as they are with one consolidation loan.',
    description: 'Compare your current credit card or loan payments with a single debt consolidation loan: monthly payment, total interest, payoff time and the effect of an origination fee.',
    live: true,
    form: `
  <div class="controls">
    <label>Total balance ($)<input id="dc-bal" type="number" min="0" step="500" value="15000"></label>
    <label>Current average APR (%)<input id="dc-apr" type="number" min="0" step="0.1" value="{CC}"></label>
    <label>Current monthly payment ($)<input id="dc-pay" type="number" min="0" step="10" value="450"></label>
    <label>Loan APR (%)<input id="dc-loan" type="number" min="0" step="0.1" value="{PL}"></label>
    <label>Loan term (years)<select id="dc-term"><option>2</option><option selected>3</option><option>4</option><option>5</option></select></label>
    <label>Origination fee (%)<input id="dc-fee" type="number" min="0" max="12" step="0.5" value="3"></label>
  </div>
  <div class="calc-result" id="dc-result">—</div>
  <p class="note" id="dc-detail"></p>`,
    about: '<p>The loan amount includes the origination fee, since lenders usually take it out of the money they send you. The current-debt side assumes a fixed payment and no new charges. Starting rates are Federal Reserve averages: {CC}% for credit cards charged interest and {PL}% for a 24-month bank personal loan. See <a href="/personal-loan-rates">personal loan rates</a>.</p>',
  },
  'personal-loan': {
    h1: 'Personal loan calculator',
    title: 'Personal loan calculator: monthly payment, interest and APR with fees',
    blurb: 'Monthly payment, total interest and true APR of a personal loan with an origination fee.',
    description: 'Calculate the monthly payment and total interest on a personal loan, and the true APR once an origination fee is taken out.',
    live: true,
    form: `
  <div class="controls">
    <label>Amount you need ($)<input id="pl-amt" type="number" min="0" step="500" value="10000"></label>
    <label>Interest rate (%)<input id="pl-rate" type="number" min="0" step="0.1" value="{PL}"></label>
    <label>Term (years)<select id="pl-term"><option>1</option><option>2</option><option selected>3</option><option>4</option><option>5</option><option>7</option></select></label>
    <label>Origination fee (%)<input id="pl-fee" type="number" min="0" max="12" step="0.5" value="0"></label>
  </div>
  <div class="calc-result" id="pl-result">—</div>
  <p class="note" id="pl-detail"></p>`,
    about: '<p>When a lender deducts an origination fee, you must borrow more to receive the amount you need, and the APR (which counts the fee) is higher than the interest rate. The starting rate is the Federal Reserve’s average for a 24-month personal loan at banks ({PL}%). See <a href="/personal-loan-rates">personal loan rates</a>.</p>',
  },
  'home-equity': {
    h1: 'Home equity and HELOC calculator',
    title: 'Home equity calculator: how much equity do I have and how much can I borrow?',
    blurb: 'Your home’s estimated value and equity from state price data, and what a HELOC or home equity loan would cost.',
    description: 'Estimate your home’s current value from the FHFA price index for your state, your equity, how much you could borrow with a HELOC or home equity loan, and the monthly payments.',
    live: true,
    form: `
  <script type="application/json" id="hpi-data">{HPIJSON}</script>
  <div class="controls">
    <label>State<select id="he-st">{STATEOPTIONS}</select></label>
    <label>Year you bought<input id="he-year" type="number" min="1975" max="2026" value="2018"></label>
    <label>Purchase price ($)<input id="he-price" type="number" min="0" step="5000" value="350000"></label>
    <label>Current value ($, blank = estimate)<input id="he-value" type="number" min="0" step="5000" placeholder="estimate"></label>
    <label>Mortgage balance ($)<input id="he-bal" type="number" min="0" step="5000" value="220000"></label>
    <label>Lender limit (combined LTV)<select id="he-ltv"><option value="80">80%</option><option value="85" selected>85%</option><option value="90">90%</option></select></label>
    <label>HELOC rate (%)<input id="he-rate" type="number" min="0" step="0.05" value="{HELOC}"></label>
    <label>Home equity loan rate (%)<input id="he-hel" type="number" min="0" step="0.05" value="{HEL}"></label>
  </div>
  <div class="calc-result" id="he-result">—</div>
  <p class="note" id="he-detail"></p>
  <div class="table-wrap"><table class="narrow-table"><thead><tr><th>If you borrow the maximum</th><th class="num">Monthly payment</th></tr></thead><tbody id="he-rows"></tbody></table></div>`,
    about: '<p>The value estimate moves your purchase price by the change in the FHFA house price index for your state since the year you bought; an appraisal of your own home can differ a lot. Lenders usually let your mortgage plus the new loan reach 80% to 90% of the home’s value. HELOCs are variable and priced off the prime rate ({PRIME}% now); the default HELOC rate is prime plus 0.5 points and the default home equity loan rate is the 30-year mortgage average plus 1.5 points, both rough starting points. A HELOC usually allows interest-only payments for a 10-year draw period, then repayment over 20 years. See <a href="/home-prices">home prices by state</a>.</p>',
  },
  'savings-goal': {
    h1: 'Savings goal calculator',
    title: 'Savings goal calculator: how much to save each month',
    blurb: 'How much to save each month to reach a goal by a date.',
    description: 'Find how much you need to save each month to reach a savings goal, given what you have now and the interest rate you earn.',
    form: `
  <div class="controls">
    <label>Goal ($)<input id="sg-goal" type="number" min="0" step="500" value="50000"></label>
    <label>Already saved ($)<input id="sg-have" type="number" min="0" step="500" value="5000"></label>
    <label>Years<input id="sg-years" type="number" min="0.25" max="60" step="0.25" value="5"></label>
    <label>Interest rate (%)<input id="sg-rate" type="number" min="0" step="0.05" value="4"></label>
  </div>
  <div class="calc-result" id="sg-result">—</div>
  <p class="note" id="sg-detail"></p>`,
    about: '<p>Assumes deposits at the end of each month and interest compounded monthly. High-yield savings and money-market rates track the Fed’s policy rate, so they change over time.</p>',
  },
  'credit-card-payoff': {
    h1: 'Credit card payoff calculator',
    title: 'Credit card payoff calculator: months to pay off and interest',
    blurb: 'How long a balance takes to pay off and what it costs in interest.',
    description: 'See how many months it takes to pay off a credit card balance at a fixed monthly payment, and how much interest you will pay.',
    form: `
  <div class="controls">
    <label>Balance ($)<input id="cc-bal" type="number" min="0" step="100" value="6000"></label>
    <label>APR (%)<input id="cc-apr" type="number" min="0" step="0.1" value="{CC}"></label>
    <label>Monthly payment ($)<input id="cc-pay" type="number" min="0" step="10" value="200"></label>
  </div>
  <div class="calc-result" id="cc-result">—</div>
  <p class="note" id="cc-detail"></p>`,
    about: '<p>Interest accrues monthly at APR ÷ 12 and no new purchases are added. If the payment does not cover the monthly interest, the balance never falls. The starting APR is the Federal Reserve’s average for card accounts charged interest ({CC}%); see <a href="/credit-card-interest-rates">credit card interest rates</a>.</p>',
  },
};
