import { HPI_METROS } from './_data_fhfa.js';
import { hpiSlug } from './home-metro.js';
import { rpc } from './_lib.js';
import { companyName } from './_fin.js';
import { PLAYBOOKS } from './_playbooks.js';
import { CALCS } from './_calcs.js';
import { HUB } from './_hub.js';
import { STATES, stateSlug } from './home-prices.js';
import { OEWS } from './_data_oews.js';
import { occSlug } from './occupations.js';
import { RPP_METROS } from './_data_rpp.js';
import { metroSlug } from './cost-of-living.js';
import { PT_COUNTIES } from './_data_property.js';
import { countySlug } from './property-tax.js';
import { CCY } from './fx.js';
import { CC_STATES } from './childcare.js';
import { MENU } from './_menu.js';
import { FOREIGN } from './_data_foreign.js';

// Plain-word aliases so "inflation" finds CPI and "jobs" finds payrolls.
const ALIASES = {
  CPIAUCSL: 'inflation cpi consumer prices', PCEPILFE: 'inflation core pce', UNRATE: 'jobs unemployment',
  PAYEMS: 'jobs payrolls employment', DGS10: 'treasury 10 year yield rates bonds', DFF: 'fed funds interest rates',
  MORTGAGE30US: 'mortgage rates housing', A191RL1Q225SBEA: 'gdp growth economy', DCOILWTICO: 'oil crude',
  GDP: 'gdp economy', ICSA: 'jobless claims unemployment', STLFSI4: 'stress fear',
};

export const secLink = (cik) => `https://www.sec.gov/edgar/browse/?CIK=${+cik}`;
const norm = (s) => String(s || '').toLowerCase();

let STATIC;
function staticItems() {
  if (STATIC) return STATIC;
  const out = [{ u: '/playbooks/buffett-indicator', t: 'Buffett Indicator', s: 'Stock market value vs GDP', k: 'Playbook', w: 'buffett warren valuation market cap gdp' }];
  out.push({ u: '/playbooks/buffett-look-through-earnings', t: 'Look-through earnings', s: 'Warren Buffett', k: 'Playbook', w: 'buffett warren berkshire owner earnings retained earnings portfolio dividends letters' });
  out.push({ u: '/playbooks/buffett-stock-test', t: 'The Buffett stock test', s: 'Warren Buffett and Robert Hagstrom', k: 'Playbook', w: 'buffett warren way hagstrom owner earnings intrinsic value twelve tenets return on equity one dollar test stocks buffett would buy' });
  out.push({ u: '/playbooks/greenwald-earnings-power-value', t: 'Earnings power value', s: 'Bruce Greenwald', k: 'Playbook', w: 'greenwald epv value without growth reproduction cost assets franchise moat columbia value investing expected return' });
  out.push({ u: '/playbooks/mauboussin-expectations-calculator', t: 'What the stock price expects', s: 'Michael Mauboussin and Alfred Rappaport', k: 'Playbook', w: 'mauboussin rappaport expectations investing reverse dcf calculator implied growth rate base rates price implied expectations' });
  out.push({ u: '/playbooks/oshaughnessy-strategy-score', t: 'The strategy score', s: 'James O’Shaughnessy', k: 'Playbook', w: 'oshaughnessy what works on wall street value composite trending value shareholder yield earnings quality rank stocks' });
  out.push({ u: '/playbooks/peters-dividend-test', t: 'The dividend test', s: 'Josh Peters', k: 'Playbook', w: 'peters ultimate dividend playbook is my dividend safe payout ratio dividend drill return dividend safety yield' });
  out.push({ u: '/playbooks/seyhun-insider-buying-test', t: 'The insider buying test', s: 'Nejat Seyhun', k: 'Playbook', w: 'seyhun insider trading buying form 4 cluster buys ceo purchases signal' });
  out.push({ u: '/playbooks/ellis-spending-cycle', t: 'The spending cycle', s: 'Joseph Ellis', k: 'Playbook', w: 'ellis ahead of the curve consumer spending leading indicator business cycle recession order of indicators' });
  out.push({ u: '/playbooks/siegel-holding-period', t: 'Stocks for the long run', s: 'Jeremy Siegel', k: 'Playbook', w: 'siegel stocks for the long run holding period how long to hold stocks vs bonds real return inflation time horizon' });
  out.push({ u: '/playbooks/greenblatt-magic-formula', t: 'The magic formula', s: 'Joel Greenblatt', k: 'Playbook', w: 'greenblatt little book that beats the market earnings yield return on capital ranking stock list' });
  out.push({ u: '/playbooks/greenblatt-special-situations', t: 'Spin-offs and takeovers', s: 'Joel Greenblatt', k: 'Playbook', w: 'you can be a stock market genius merger arbitrage calculator spin-off special situations sum of the parts deal spread rights offering closed-end fund' });
  out.push({ u: '/playbooks/capital-cycle-check', t: 'The capital cycle check', s: 'Marathon and Edward Chancellor', k: 'Playbook', w: 'capital returns capital cycle capex depreciation asset growth overinvestment supply glut oversupply new shares dilution ai spending data centers industry marathon asset management' });
  out.push({ u: '/playbooks/ta-chan-turnaround-test', t: 'The turnaround test', s: 'Ta-chan', k: 'Playbook', w: 'cyclical stocks turnaround losing money unprofitable value shipbuilding steel chemicals recovery price to sales tachan japanese investor' });
  out.push({ u: '/playbooks/schilit-red-flags', t: 'Accounting signs', s: 'Howard Schilit', k: 'Playbook', w: 'financial shenanigans red flags earnings quality days sales outstanding receivables inventory cash flow fraud accounting' });
  out.push({ u: '/playbooks/klarman-margin-of-safety', t: 'Margin of safety', s: 'Seth Klarman', k: 'Playbook', w: 'klarman margin of safety cheap stock value trap bargain forced selling' });
  out.push({ u: '/playbooks/oneil-short-selling-check', t: 'Short selling check', s: 'William O’Neil', k: 'Playbook', w: 'short sell calculator margin call days to cover borrow fee stop loss short squeeze can slim' });
  out.push({ u: '/playbooks/soros-boom-bust-test', t: 'Boom and bust test', s: 'George Soros', k: 'Playbook', w: 'soros reflexivity alchemy of finance bubble premium to nav bitcoin treasury share issuance acquisitions' });
  out.push({ u: '/playbooks/munger-stock-screen', t: 'The Munger stock screen', s: 'Charlie Munger', k: 'Playbook', w: 'munger quality moat return on capital great businesses poor charlie almanack' });
  out.push({ u: '/playbooks/munger-decision-checklist', t: 'The Munger decision checklist', s: 'Charlie Munger', k: 'Playbook', w: 'munger psychology bias before you buy invert mental models poor charlie almanack' });
  out.push({ u: '/playbooks/lynch-stock-sorter', t: 'The Lynch stock sorter', s: 'Peter Lynch', k: 'Playbook', w: 'lynch one up on wall street six types slow grower stalwart fast grower cyclical turnaround asset play peg ratio' });
  out.push({ u: '/playbooks/fisher-15-points', t: 'Fisher’s 15 points', s: 'Philip Fisher', k: 'Playbook', w: 'fisher common stocks uncommon profits scuttlebutt growth stocks checklist when to sell' });
  out.push({ u: '/playbooks/pabrai-bet-calculator', t: 'The Pabrai bet calculator', s: 'Mohnish Pabrai', k: 'Playbook', w: 'pabrai dhandho kelly formula position size odds heads i win' });
  out.push({ u: '/playbooks/bengen-4-percent-rule', t: 'The 4% rule calculator', s: 'William Bengen', k: 'Playbook', w: 'bengen 4 percent rule 4.7 percent safe withdrawal rate retirement income how long will my money last savings richer retirement' });
  out.push({ u: '/playbooks/bogle-cost-calculator', t: 'The Bogle cost calculator', s: 'John Bogle', k: 'Playbook', w: 'bogle index fund fees expense ratio adviser fee vanguard common sense investing return forecast' });
  out.push({ u: '/playbooks/dorsey-10-minute-test', t: 'The Dorsey 10-minute test', s: 'Pat Dorsey', k: 'Playbook', w: 'dorsey five rules successful stock investing economic moat morningstar margin of safety' });
  out.push({ u: '/playbooks/marks-market-temperature', t: 'Marks market temperature', s: 'Howard Marks', k: 'Playbook', w: 'howard marks most important thing cycle second level thinking oaktree market hot cold sentiment' });
  out.push({ u: '/playbooks/damodaran-value-calculator', t: 'The Damodaran value calculator', s: 'Aswath Damodaran', k: 'Playbook', w: 'damodaran valuation dcf discounted cash flow intrinsic value fair value calculator' });
  out.push({ u: '/playbooks/outsiders-ceo-scorecard', t: 'The Outsiders CEO scorecard', s: 'William Thorndike', k: 'Playbook', w: 'capital allocation buybacks share repurchases average price paid ceo test one dollar test acquisitions dividends singleton teledyne malone murphy' });
  out.push({ u: '/playbooks/ltcm-leverage-test', t: 'The LTCM leverage test', s: 'Roger Lowenstein', k: 'Playbook', w: 'when genius failed long-term capital management margin call calculator leverage borrow stocks diversification correlation risk' });
  out.push({ u: '/playbooks/bogle-fund-checkup', t: 'Bogle’s fund checkup', s: 'John Bogle', k: 'Playbook', w: 'clash of the cultures mutual fund etf score stewardship quotient investor return gap money weighted return yearly checkup' });
  out.push({ u: '/playbooks/schwed-advice-check', t: 'Where are the customers’ yachts? Wall Street advice check', s: 'Fred Schwed Jr.', k: 'Playbook', w: 'luck or skill stock picker forecast record adviser broker fees who gets paid income needed savings hot tip option price expected move my return against S&P 500' });
  out.push({ u: '/playbooks/graham-dodd-stock-test', t: 'The Graham and Dodd stock test', s: 'Benjamin Graham and David Dodd', k: 'Playbook', w: 'security analysis graham dodd investment or speculation earning power average earnings margin of safety compare stocks' });
  out.push({ u: '/playbooks/graham-stock-screen', t: 'The Graham stock screen', s: 'Benjamin Graham', k: 'Playbook', w: 'graham intelligent investor value stocks defensive net current asset margin of safety' });
  for (const [slug, p] of Object.entries(PLAYBOOKS)) out.push({ u: `/playbooks/${slug}`, t: p.title, s: p.investor, k: 'Playbook', w: norm(p.investor) });
  for (const [slug, c] of Object.entries(CALCS)) out.push({ u: `/calculators/${slug}`, t: c.h1, s: 'Calculator', k: 'Calculator', w: slug.replace(/-/g, ' ') });
  for (const [topic, links] of HUB) for (const [u, t] of links) out.push({ u, t, s: topic, k: 'Page', w: norm(`${topic} ${u.replace(/[/-]/g, ' ')}`) });
  const known = new Set(out.map((x) => x.u));
  for (const [topic, cols] of MENU) for (const [t2, links] of cols) for (const [u, t] of links) if (!known.has(u)) out.push({ u, t, s: topic, k: 'Page', w: norm(`${topic} ${t2} ${u.replace(/[/-]/g, ' ')}`) });
  // State pages for every topic that has them.
  const ST_TOPICS = [['paycheck-calculator', 'paycheck calculator', 'take home pay salary tax'], ['property-tax', 'property taxes', 'property tax rate'], ['home-prices', 'home prices', 'house values'], ['rent-prices', 'rent', 'average rent apartment'], ['unemployment-rate', 'unemployment rate', 'jobs jobless'], ['home-affordability', 'home affordability', 'afford house'], ['health-insurance', 'health insurance', 'aca obamacare marketplace']];
  for (const [st, n] of Object.entries(STATES)) {
    for (const [path, label, w] of ST_TOPICS) out.push({ u: `/${path}/${stateSlug(st)}`, t: `${n} ${label}`, s: 'State', k: 'Page', w: norm(`${st} ${w}`) });
    if (CC_STATES.includes(st)) out.push({ u: `/child-care-costs/${stateSlug(st)}`, t: `${n} child care costs`, s: 'State', k: 'Page', w: norm(`${st} daycare childcare`) });
  }
  for (const [st, list] of Object.entries(PT_COUNTIES)) if (STATES[st] && list.length > 1) for (const c of list) out.push({ u: `/property-tax/${stateSlug(st)}/${countySlug(c[1])}`, t: `${c[1]}, ${st} property tax`, s: STATES[st], k: 'County', w: norm(`${STATES[st]} county taxes rent income`) });
  for (const o of Object.values(OEWS)) if (o.g === 'detailed') out.push({ u: `/salary-by-occupation/${occSlug(o.t)}`, t: `${o.t} salary`, s: 'Occupation', k: 'Salary', w: 'salary pay wage job career how much make earn' });
  for (const m of Object.values(HPI_METROS)) out.push({ u: `/home-prices/metro/${hpiSlug(m.n)}`, t: `${m.n.replace(/\s*\(MSAD\)$/, '')} home prices`, s: 'Metro area', k: 'City', w: 'home prices house values real estate' });
  for (const m of Object.values(RPP_METROS)) out.push({ u: `/cost-of-living/${metroSlug(m.n)}`, t: `Cost of living in ${m.n}`, s: 'Metro area', k: 'City', w: 'cost of living city prices expensive' });
  for (const [, [c, n]] of Object.entries(CCY)) {
    out.push({ u: `/exchange-rates/usd-to-${c.toLowerCase()}`, t: `US dollar to ${n} (USD/${c})`, s: 'Exchange rate', k: 'Currency', w: norm(`${c} exchange rate currency convert fx`) });
    out.push({ u: `/send-money-abroad/usd-to-${c.toLowerCase()}`, t: `Send money in ${n}`, s: 'Money transfer', k: 'Currency', w: norm(`${c} remittance transfer wire send`) });
  }
  for (let y = 1913; y < new Date().getUTCFullYear(); y++) out.push({ u: `/inflation-calculator/${y}`, t: `$100 in ${y} today`, s: 'Inflation calculator', k: 'Year', w: `${y} inflation dollar value worth` });
  STATIC = out;
  return out;
}

// Returns up to `limit` results across companies, ETFs, indicators, investors and pages.
export async function siteSearch(env, q, limit = 10) {
  const ql = norm(q);
  const up = q.toUpperCase();
  const words = ql.split(/\s+/).filter(Boolean);
  const hit = (text) => words.every((w) => text.includes(w));

  const [cos, etfs, cat, invs, members, others] = await Promise.all([
    rpc(env, 'tt_companies', { p_sort: 'revenue', p_limit: 6, p_q: q }).catch(() => []),
    rpc(env, 'tt_etfs', { p_limit: 4, p_q: q }).catch(() => []),
    rpc(env, 'tt_catalog').catch(() => []),
    rpc(env, 'tt_investors').catch(() => []),
    q.length > 2 ? rpc(env, 'tt_congress_members').catch(() => []) : [],
    rpc(env, 'tt_company_lookup', { p_q: q }).catch(() => []),
  ]);

  const exact = [], secs = [], people = [], inds = [], pages = [];
  for (const r of etfs || []) (r.ticker === up ? exact : secs).push({ u: `/etf/${encodeURIComponent(r.ticker)}`, t: r.ticker, s: companyName(r.name), k: 'ETF' });
  for (const r of cos || []) (r.ticker === up ? exact : secs).push({ u: `/company/${encodeURIComponent(r.ticker)}`, t: r.ticker, s: companyName(r.name), k: r.kind === 'fund' ? 'Fund' : 'Stock' });
  for (const m of invs || []) {
    if (hit(norm(`${m.person} ${m.display_name}${m.slug === 'berkshire-hathaway' ? ' warren buffett' : ''}`))) people.push({ u: `/investor/${encodeURIComponent(m.slug)}`, t: m.person || m.display_name, s: m.display_name, k: 'Investor' });
  }
  for (const m of members || []) if (hit(norm(`${m.member} congress politician`))) people.push({ u: `/congress-trades/${encodeURIComponent(m.slug)}`, t: m.member, s: `${m.trades} stock trades`, k: 'Congress' });
  for (const [t, n, w] of FOREIGN) if (t === up || (q.length > 2 && hit(norm(`${t} ${n} ${w || ''}`)))) (t === up ? exact : secs).push({ u: `/company/${t}`, t, s: n, k: 'Stock' });
  // Listed companies we have no page for: send people to their official filings instead of "no matches".
  const covered = new Set([...exact, ...secs].map((x) => x.t));
  const filings = (others || []).filter((r) => !covered.has(r.ticker)).slice(0, 3).map((r) => ({ u: secLink(r.cik), t: r.ticker, s: `${companyName(r.name)}: filings on SEC.gov`, k: 'SEC.gov' }));
  for (const o of cat || []) {
    const text = norm(`${o.name} ${o.series_id} ${o.category} ${ALIASES[o.series_id] || ''}`);
    if (hit(text)) (o.series_id === up ? exact : inds).push({ u: `/indicator/${encodeURIComponent(o.series_id)}`, t: o.name, s: o.category, k: 'Indicator' });
  }
  // Pages: every word must appear; whole-word matches in the title rank first ("yen" should not match "Cheyenne").
  const esc = (w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const res = words.map((w) => new RegExp(`\\b${esc(w)}`));
  const scored = [];
  for (const it of staticItems()) {
    const title = norm(it.t), all = norm(`${it.t} ${it.s} ${it.w}`);
    if (!res.every((r) => r.test(all))) continue;
    const sc = res.reduce((a, r) => a + (r.test(title) ? 3 : 1), 0) - title.length / 200;
    scored.push([sc, it]);
  }
  scored.sort((a, b) => b[0] - a[0]);
  for (const [, it] of scored.slice(0, 40)) pages.push({ u: it.u, t: it.t, s: it.s, k: it.k });

  // A short all-letters query is probably a ticker; anything else is probably a name or topic.
  const tickerLike = /^[A-Za-z.\-]{1,5}$/.test(q);
  const own = filings.filter((r) => r.t === up), rest = filings.filter((r) => r.t !== up);
  const ordered = tickerLike ? [...exact, ...own, ...secs, ...people, ...pages, ...inds, ...rest] : [...exact, ...people, ...pages, ...inds, ...secs, ...rest];
  const seen = new Set();
  return ordered.filter((r) => (seen.has(r.u) ? false : seen.add(r.u))).slice(0, limit);
}
