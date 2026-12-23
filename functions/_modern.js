// "As written" next to "today's version" for playbook rules that belong to another era: the shared cut-offs, sources and layout.
// Figures: the m_ columns that scripts/financials.py adds (MODERN_COLS). How the rules were tested: scripts/lab/.

const has = (v) => v !== null && v !== undefined;
export const COVER = 4.3; // Graham's own minimum for industrial bonds: average profit after tax against fixed charges (The Intelligent Investor, table 11-1)
export const REPAY = 4;   // years of free cash flow to repay the debt left after cash (ours)
export const TOP = 20;    // the most times average earnings Security Analysis (1940) allows

// The multiple of earnings at which a stock earns as much as high-grade bonds pay, never above 20.
export const fairMultiple = (bond) => (bond > 0 ? Math.min(TOP, 100 / bond) : TOP);

// Can it carry its debts? true / false / null (a figure is missing). m: { cov, nd, fcf3 }
// known: 0 where long-term debt is not reported separately and everything owed beyond a year stands in for it: enough to pass on, not to fail on.
export function carries({ cov, nd, fcf3, known = 1 }) {
  if (!has(nd)) return null;
  if (has(cov) && cov < COVER) return false; // also with more cash than debt: many of those companies are using the cash up
  if (nd <= 0) return true;
  if (!has(cov) || !has(fcf3)) return null;
  return fcf3 > 0 && nd / fcf3 <= REPAY ? true : known || fcf3 <= 0 ? false : null;
}
export const debtWords = ({ cov, nd, fcf3, known = 1 }, money) => {
  if (!has(nd)) return 'Debt not reported';
  const cover = !has(cov) ? 'No interest reported' : `Cover ${cov < 0 ? 'below zero' : cov >= 100 ? 'over 100 times' : `${cov.toFixed(1)} times`}`;
  const repay = nd <= 0 ? 'more cash than long-term debt' : fcf3 > 0 ? `${known ? '' : 'at most '}${(nd / fcf3).toFixed(1)} years to repay${known ? '' : ' (debt not reported separately)'}` : has(fcf3) ? 'no free cash flow to repay its debt' : `${money(nd)} of debt after cash`;
  return `${cover}; ${repay}`;
};
// The newest quarter is far smaller than the last fiscal year: part of the business has gone, or the year is seasonal.
export const shrunk = (now) => has(now) && now < 75;
export const SHRUNK = 'Its newest quarter is much smaller than its last fiscal year suggests. Either part of the business has been sold or spun off, or most of its sales come in one season. Until the next annual report, treat the price tests with care.';

const a = (href, text) => `<a href="${href}" rel="noopener">${text}</a>`;
export const SRC = {
  wc: a('https://mitsloan.mit.edu/sites/default/files/inline-files/Disappearing%20Working%20Capital.pdf', 'Na, 2019'),
  buyback: a('https://www.sec.gov/divisions/marketreg/r10b18faq0504.htm', 'SEC'),
  spx: a('https://press.spglobal.com/2025-12-18-S-P-500-Q3-2025-Buybacks-Post-Modest-6-2-Gain-to-249-0-Billion-After-Declining-20-1-Amidst-Uncertainty-in-Q2-Q4-2025-Expenditures-Expected-to-Post-Similar-Growth,-As-2025-Anticipates-a-Record-1-Trillion', 'S&amp;P Dow Jones Indices'),
  goodwill: a('https://dart.deloitte.com/USDART/home/codification/assets/asc350-20/goodwill/chapter-1-overview-scope/1-2-history-goodwill-impairment-model', 'Deloitte'),
  rnd: a('https://corpgov.law.harvard.edu/2017/03/24/is-the-american-public-corporation-in-trouble/', 'Kahle and Stulz, 2017'),
  intangible: a('https://cepr.org/voxeu/columns/intangible-value', 'Eisfeldt, Kim and Papanikolaou'),
  g1976: a('https://alphaarchitect.com/wp-content/uploads/2011/04/Simple-and-Easy-Approach-Medical-Economics-Graham-1976.pdf', 'Graham, 1976'),
  stockpay: a('https://iasplus.com/content/55ca1e6d-ddef-4d53-9416-83fcdc214b46', 'Deloitte'),
  z1: a('https://www.federalreserve.gov/Releases/Z1/current/html/S11_1_b.htm', 'Federal Reserve'),
  abroad: a('https://spglobal.com/spdji/en/research/article/sp-500-global-sales', 'S&amp;P Dow Jones Indices'),
  trading: a('https://alphaarchitect.com/the-best-research-paper-ever-written-on-trading-costs/', 'Frazzini, Israel and Moskowitz'),
  fundcost: a('https://www.ucdavis.edu/news/mutual-funds-have-invisible-costs', 'Edelen, Evans and Kadlec'),
  value: a('https://business.cornell.edu/?p=23568', 'Cornell'),
  proof: '<a href="/playbooks/graham-stock-screen#proof">our test</a>',
  book2018: a('https://www.berkshirehathaway.com/letters/2018ltr.pdf', 'Buffett’s 2018 letter'),
};

// items: { q, was, wasN, now, nowN, keep, why }. keep = the rule stands as written. rule text and why are trusted HTML.
export function twins(items, wasHead, nowHead = 'Today’s version') {
  const side = (head, rule, n, cls = '') => `<div${cls}><h4>${head}</h4><p>${rule}</p>${n ? `<p class="tw-n">${n}</p>` : ''}</div>`;
  return items.map((t, i) => `<section class="tw"><h3>${items.length > 2 ? `${i + 1}. ` : ''}${t.q}</h3><div class="tw-2${t.keep ? ' tw-keep' : ''}">${side(wasHead, t.was, t.wasN)}${t.keep ? side(nowHead, t.now || 'The same. No change needed.', t.nowN) : side(nowHead, t.now, t.nowN, ' class="tw-now"')}</div><p class="tw-why"><strong>${t.keep ? 'Why we kept it.' : 'Why.'}</strong> ${t.why}</p></section>`).join('\n');
}

// Results of the test in scripts/lab (run December 23, 2026): what happened to US companies in the three years after each rule was applied.
export const TEST = { cases: 9219, companies: 1732, from: 2015, to: 2022 };
export const testNote = `We took every US company in SEC filings above Graham’s size limit, including those that later went under or were bought: ${TEST.companies.toLocaleString('en-US')} companies, not counting banks and insurers. We applied each rule as it would have looked after each fiscal year from ${TEST.from} to ${TEST.to}, using the seven to ten years of history then on file, and followed the companies for the next three years. That makes ${TEST.cases.toLocaleString('en-US')} cases. The three-year periods overlap, and the companies that vanished could only be followed until their last filing.`;
// The short form, for the other pages.
export const testShort = `The test covers ${TEST.companies.toLocaleString('en-US')} US companies, including many that no longer exist, and ${TEST.cases.toLocaleString('en-US')} cases from ${TEST.from} to ${TEST.to}, each followed for three years. <a href="/playbooks/graham-stock-screen#proof">How we did it</a>.`;
export const money = (v) => { const b = Math.abs(v); return `${v < 0 ? '−' : ''}$${b >= 1e12 ? `${(b / 1e12).toFixed(2)} trillion` : b >= 1e9 ? `${(b / 1e9).toFixed(1)} billion` : `${(b / 1e6).toFixed(0)} million`}`; };
