import { escapeHtml as e } from './_lib.js';
import { HUB } from './_hub.js';

// Main menu: every page worth finding sits one tap away, instead of in the footer.
// [label, [[column title, [[path, name], ...]], ...]]
const hub = (t) => HUB.find(([name]) => name === t)[1];
export const MENU = [
  ['Stocks', [
    ['Who is buying', [['/congress-trades', 'Congress stock trades'], ['/congress-trades/leaders', 'Most active in Congress'], ['/investors', 'Famous investors’ portfolios'], ['/13f', 'Latest 13F filings'], ['/insider-trading', 'Insider buying and selling']]],
    ['Companies', [['/companies', 'Company financials'], ['/rankings/revenue', 'Company rankings'], ['/earnings-calendar', 'Earnings calendar'], ['/dividends', 'Dividend stocks'], ['/playbooks/munger-stock-screen', 'Charlie Munger stock screen'], ['/playbooks/graham-stock-screen', 'Benjamin Graham stock screen'], ['/playbooks/lynch-stock-sorter', 'Peter Lynch stock sorter'], ['/playbooks/dorsey-10-minute-test', 'Pat Dorsey 10-minute test'], ['/playbooks/damodaran-value-calculator', 'Stock value calculator']]],
    ['Funds', [['/etfs', 'ETF holdings'], ['/compare-etfs', 'Compare two ETFs'], ['/rankings/fund-assets', 'Gold and crypto funds']]],
  ]],
  ['Economy', [
    ['Reports', [['/this-week', 'This week'], ['/economic-calendar', 'Economic calendar'], ['/cpi', 'Inflation report (CPI)'], ['/jobs-report', 'Jobs report'], ['/gdp', 'GDP'], ['/pce', 'PCE inflation'], ['/ppi', 'Producer prices (PPI)'], ['/retail-sales', 'Retail sales'], ['/trade-deficit', 'Trade deficit'], ['/housing-market', 'Housing starts']]],
    ['Markets and the Fed', [['/fed-rate', 'Fed interest rate'], ['/fomc', 'FOMC meetings'], ['/vix', 'VIX today'], ['/recession-indicators', 'Recession indicators'], ['/exchange-rates', 'Exchange rates'], ['/exchange-rates/weekly', 'The dollar this week'], ['/oil-prices', 'Oil prices'], ['/playbooks/fed-liquidity', 'Fed net liquidity']]],
    ['Government', [['/national-debt', 'National debt today'], ['/tariff-revenue', 'Tariff revenue'], ['/tariff-refunds', 'Tariff refunds'], ['/social-security-trust-fund', 'Social Security trust fund']]],
    ['Explore', [['/forecast', 'Forecast challenge'], ['/indicators', 'All indicators'], ['/compare', 'Compare indicators'], ['/inflation-rate', 'Inflation rate']]],
  ]],
  ['Rates', [
    ['Borrowing', [['/mortgage-rates', 'Mortgage rates'], ['/auto-loan-rates', 'Auto loan rates'], ['/personal-loan-rates', 'Personal loan rates'], ['/credit-card-interest-rates', 'Credit card rates']]],
    ['Saving', [['/savings-rates', 'Savings rates'], ['/cd-rates', 'CD rates'], ['/treasury-yields', 'Treasury yields'], ['/i-bond-rate', 'I bond rate']]],
    ['Sending money', [['/send-money-abroad', 'Money transfer calculator']]],
  ]],
  ['Taxes', [['Calculators and guides', hub('Taxes')]]],
  ['Home and prices', [['Housing', hub('Housing')], ['Prices and cost of living', hub('Prices and cost of living')]]],
  ['Work and retirement', [['Work and income', hub('Work and income')], ['Retirement and benefits', hub('Retirement and benefits')]]],
  ['Ideas', [
    ['Read', [['/analysis', 'Economic analysis'], ['/briefs', 'Daily market brief archive']]],
    ['Playbooks', [['/playbooks', 'All investor playbooks'], ['/playbooks/buffett-stock-test', 'Buffett stock test'], ['/playbooks/greenblatt-magic-formula', 'Magic formula'], ['/playbooks/mauboussin-expectations-calculator', 'What the price expects'], ['/playbooks/oshaughnessy-strategy-score', 'Strategy score'], ['/playbooks/peters-dividend-test', 'Dividend test'], ['/playbooks/capital-cycle-check', 'Capital cycle check'], ['/playbooks/seyhun-insider-buying-test', 'Insider buying test'], ['/playbooks/ta-chan-turnaround-test', 'Turnaround test'], ['/playbooks/greenwald-earnings-power-value', 'Earnings power value'], ['/playbooks/schilit-red-flags', 'Accounting signs'], ['/playbooks/graham-dodd-stock-test', 'Graham and Dodd stock test'], ['/playbooks/klarman-margin-of-safety', 'Margin of safety'], ['/playbooks/greenblatt-special-situations', 'Spin-offs and takeovers'], ['/playbooks/buffett-indicator', 'Buffett Indicator'], ['/playbooks/graham-market-check', 'Graham market check'], ['/playbooks/marks-market-temperature', 'Marks market temperature'], ['/playbooks/ellis-spending-cycle', 'Spending cycle'], ['/playbooks/dalio-debt-cycle', 'Dalio debt cycle'], ['/playbooks/bengen-4-percent-rule', '4% rule calculator'], ['/playbooks/bogle-fund-checkup', 'Bogle fund checkup'], ['/playbooks/ltcm-leverage-test', 'LTCM leverage test']]],
    ['Tools', [['/calculators', 'All calculators']]],
  ]],
];
const BY_SECTION = { Companies: 'Stocks', ETFs: 'Stocks', Investors: 'Stocks', Economy: 'Economy', Rates: 'Rates', Analysis: 'Ideas', Playbooks: 'Ideas' };
const OWNER = new Map();
for (const [label, cols] of MENU) for (const [, links] of cols) for (const [u] of links) { const k = u.split('/')[1]; if (!OWNER.has(k)) OWNER.set(k, label); }

// <details> works without JavaScript; pulse.js closes the others and adds the phone menu button.
export function menuHtml(here, section) {
  const seg = here.split('/')[1] || '';
  const on = here === '/' ? '' : (section && BY_SECTION[section[0]] === 'Ideas' ? 'Ideas' : OWNER.get(seg)) || (section && BY_SECTION[section[0]]) || '';
  return `<a href="/"${here === '/' ? ' aria-current="page"' : ''}>Today</a>` + MENU.map(([label, cols]) => `<details class="menu${label === on ? ' on' : ''}"><summary>${e(label)}</summary><div class="menu-panel"><div class="menu-cols">${cols.map(([t, links]) => `<div${links.length > 12 ? ' class="many"' : ''}><h2>${e(t)}</h2><ul>${links.map(([u, n]) => `<li><a href="${u}"${u === here ? ' aria-current="page"' : ''}>${e(n)}</a></li>`).join('')}</ul></div>`).join('')}</div></div></details>`).join('');
}
