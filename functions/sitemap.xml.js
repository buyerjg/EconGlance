import { AMOUNTS } from './_rates.js';
import { STATES, stateSlug } from './home-prices.js';
import { SALARIES } from './paycheck.js';
import { METRO_SLUGS } from './cost-of-living.js';
import { PT_COUNTIES } from './_data_property.js';
import { countySlug, MIN_POP } from './property-tax.js';
import { CC_STATES } from './childcare.js';
import { OCC_SLUGS } from './occupations.js';
import { FX_SLUGS } from './fx.js';
import { FOMC_SLUGS } from './fomc.js';
import { SEND_SLUGS } from './send-money.js';
import { CPI_RELEASES } from './econ-calendar.js';
import { jobsMonths } from './jobs-report.js';
import { gdpSlugs } from './gdp-report.js';
import { pceMonths } from './pce-report.js';
import { TIP_SLUGS } from './new-deductions.js';
import { RENTERS_SLUGS } from './renters-insurance.js';
import { ppiMonths } from './ppi-report.js';
import { tradeMonths } from './trade-deficit.js';
import { METRO_HPI_SLUGS } from './home-metro.js';
import { retailMonths } from './retail-sales.js';
import { housingMonths } from './housing-market.js';
import { quarterSlug } from './_moves.js';
import { rpc } from './_lib.js';
import { CALCS } from './_calcs.js';
import { RANKINGS } from './_fin.js';
import { allArticles } from './_articles.js';
import { indexable } from './_indexable.js';

// First path segment -> sitemap section; everything else goes in "pages".
const SECTIONS = {
  company: 'companies', dividend: 'companies', rankings: 'companies', companies: 'companies', 'earnings-calendar': 'companies', dividends: 'companies',
  etf: 'etfs', 'compare-etfs': 'etfs', etfs: 'etfs',
  investor: 'investors', investors: 'investors', '13f': 'investors',
  'insider-trading': 'insider-trading',
  'congress-trades': 'congress-trades',
  indicator: 'indicators', indicators: 'indicators',
  'inflation-calculator': 'local', 'salary-by-occupation': 'local', salary: 'local', 'property-tax': 'local', 'paycheck-calculator': 'local',
  'rent-prices': 'local', 'home-prices': 'local', 'cost-of-living': 'local', 'unemployment-rate': 'local', 'home-affordability': 'local',
  'health-insurance': 'local', 'child-care-costs': 'local', 'renters-insurance-cost': 'local', 'scholarship-tax-credit': 'local', mortgage: 'local',
  analysis: 'analysis', briefs: 'analysis', brief: 'analysis',
  'exchange-rates': 'local', 'send-money-abroad': 'local', 'no-tax-on-tips': 'local',
  cpi: 'reports', 'jobs-report': 'reports', gdp: 'reports', ppi: 'reports', pce: 'reports', 'retail-sales': 'reports', 'trade-deficit': 'reports', 'housing-market': 'reports', fomc: 'reports',
};

// Last real change of a page's content. Google skips dates it catches being wrong, so change a date only with the content;
// pages without one get no lastmod. Articles use their own date. The index carries the newest date of each section,
// which tells Google to read that section again (it had left "pages" unread for 12 days in December 2026).
const CHANGED = {
  '/economic-calendar': '2026-12-24', '/net-worth-by-age': '2026-12-24', '/social-security-benefits': '2026-12-24', '/medicare-costs': '2026-12-24', '/rmd-calculator': '2026-12-24', '/retirement-calculator': '2026-12-24', '/recession-indicators': '2026-12-24', '/13f': '2026-12-24', '/cd-rates': '2026-12-22', '/savings-rates': '2026-12-22', '/send-money-abroad': '2026-12-22',
  '/playbooks': '2026-12-24', '/playbooks/fisher-15-points': '2026-12-22', '/playbooks/damodaran-value-calculator': '2026-12-22',
  ...Object.fromEntries(['buffett-indicator', 'buffett-look-through-earnings', 'graham-market-check', 'graham-stock-screen', 'graham-dodd-stock-test',
    'bogle-fund-checkup', 'dorsey-10-minute-test', 'marks-market-temperature',
    'bengen-4-percent-rule', 'greenwald-earnings-power-value', 'greenblatt-magic-formula', 'greenblatt-special-situations',
    'schilit-red-flags', 'klarman-margin-of-safety', 'oneil-short-selling-check', 'soros-boom-bust-test'].map((p) => [`/playbooks/${p}`, '2026-12-23'])),
  ...Object.fromEntries(['mauboussin-expectations-calculator', 'oshaughnessy-strategy-score', 'peters-dividend-test', 'seyhun-insider-buying-test', 'ellis-spending-cycle', 'siegel-holding-period', 'buffett-indicator', 'bengen-4-percent-rule', 'fed-liquidity', 'graham-market-check', 'graham-stock-screen', 'bogle-fund-checkup', 'schilit-red-flags', 'dorsey-10-minute-test', 'ta-chan-turnaround-test', 'capital-cycle-check', 'greenblatt-magic-formula', 'greenblatt-special-situations', 'oneil-short-selling-check', 'klarman-margin-of-safety', 'marks-market-temperature', 'soros-boom-bust-test', 'greenwald-earnings-power-value', 'dalio-debt-cycle', 'schwed-advice-check', 'ltcm-leverage-test', 'outsiders-ceo-scorecard', 'munger-stock-screen', 'munger-decision-checklist', 'bogle-cost-calculator', 'lynch-stock-sorter', 'fisher-15-points', 'pabrai-bet-calculator', 'buffett-stock-test'].map((p) => [`/playbooks/${p}`, '2026-12-24'])),
};

export async function onRequestGet(context) {
  const { env, request } = context;
  const origin = new URL(request.url).origin;
  // Each list is optional: a failed or empty call just leaves its pages out.
  const get = (fn) => rpc(env, fn).then((x) => (Array.isArray(x) ? x : [])).catch(() => []);
  const acaStates = await rpc(env, 'tt_aca_states').then((x) => (x && x.states) || []).catch(() => []);
  const [list, cos, etfs, invs, cg, cgt, pairs] = await Promise.all(
    ['tt_catalog', 'tt_company_index', 'tt_etf_index', 'tt_investors', 'tt_congress_members', 'tt_congress_tickers', 'tt_etf_pairs'].map(get));

  // Only comparisons between the most-held funds go in the sitemap; the rest stay reachable by link.
  const topEtf = new Set(etfs.slice(0, 40));
  const articles = await allArticles(env, rpc);
  const briefDates = await rpc(env, 'tt_brief_dates').then((x) => (Array.isArray(x) ? x : [])).catch(() => []);
  const urls = [`${origin}/`, `${origin}/analysis`, ...articles.map((a) => `${origin}/analysis/${a.slug}`), `${origin}/briefs`, ...briefDates.map((b) => `${origin}/brief/${b.d}`), `${origin}/indicators`, `${origin}/compare`, `${origin}/calculators`, `${origin}/mortgage-rates`, `${origin}/treasury-yields`, `${origin}/inflation-rate`, `${origin}/cd-rates`, `${origin}/tax-brackets`, `${origin}/credit-card-interest-rates`, `${origin}/home-prices`, `${origin}/health-insurance`, `${origin}/paycheck-calculator`, `${origin}/tax-refund-calculator`, `${origin}/tax-refund-schedule`, `${origin}/property-tax`, ...Object.keys(STATES).map((st) => `${origin}/property-tax/${stateSlug(st)}`), `${origin}/cost-of-living`, ...METRO_SLUGS.map((m) => `${origin}/cost-of-living/${m}`), `${origin}/net-worth-by-age`, `${origin}/eitc-calculator`, `${origin}/sales-tax-calculator`, `${origin}/car-sales-tax-calculator`, `${origin}/retirement-calculator`, `${origin}/rent-prices`, `${origin}/gas-prices`, `${origin}/electricity-rates`, `${origin}/medicare-costs`, `${origin}/minimum-wage`, `${origin}/student-loan-calculator`, `${origin}/grocery-prices`, `${origin}/contribution-limits`, `${origin}/car-insurance-cost`, `${origin}/i-bond-rate`, `${origin}/unemployment-rate-by-state`, ...Object.keys(STATES).map((st) => `${origin}/unemployment-rate/${stateSlug(st)}`), `${origin}/social-security-benefits`, `${origin}/home-affordability-by-state`, ...Object.keys(STATES).map((st) => `${origin}/home-affordability/${stateSlug(st)}`), `${origin}/state-tax-deadlines`, `${origin}/child-care-costs`, `${origin}/salary-by-occupation`, ...OCC_SLUGS.map((o) => `${origin}/salary-by-occupation/${o}`), `${origin}/inflation-calculator`, ...Array.from({ length: new Date().getUTCFullYear() - 1913 }, (_, i) => `${origin}/inflation-calculator/${1913 + i}`), `${origin}/tax-burden-by-state`, `${origin}/homeowners-insurance-cost`, `${origin}/vix`, `${origin}/recession-indicators`, `${origin}/fed-rate`, `${origin}/exchange-rates`, ...FX_SLUGS.map((p) => `${origin}/exchange-rates/${p}`), `${origin}/oil-prices`, `${origin}/fomc`, ...FOMC_SLUGS.map((m) => `${origin}/fomc/${m}`), `${origin}/send-money-abroad`, `${origin}/economic-calendar`, `${origin}/forecast`, ...jobsMonths().map((m) => `${origin}/jobs-report/${m}`), `${origin}/home-prices/metro`, ...METRO_HPI_SLUGS().map((m) => `${origin}/home-prices/metro/${m}`), `${origin}/this-week`, ...['new-tax-deductions', 'no-tax-on-tips', 'no-tax-on-overtime', 'car-loan-interest-deduction', 'senior-tax-deduction', 'trump-account-calculator', 'social-security-trust-fund', 'rap-calculator', 'tariff-revenue', 'tariff-refunds', 'aca-subsidy-calculator', 'salt-deduction-calculator', 'child-tax-credit-calculator', 'savers-match-calculator', 'roth-catch-up-calculator', 'medicare-part-d-costs', 'tax-changes-2027', 'scholarship-tax-credit', 'state-income-tax-changes-2027', 'free-tax-filing', 'w4-calculator', 'january-1-2027-changes', 'charitable-deduction-calculator', 'itemize-or-standard-deduction', '1099-threshold', 'year-end-tax-checklist', 'social-security-earnings-limit', 'rmd-calculator', 'estimated-tax-calculator', 'trump-account-how-to-claim', 'capital-gains-tax-calculator', 'national-debt', 'renters-insurance-cost'].map((p) => `${origin}/${p}`), ...TIP_SLUGS.map((t) => `${origin}/no-tax-on-tips/${t}`), ...RENTERS_SLUGS.map((t) => `${origin}/renters-insurance-cost/${t}`), ...Object.keys(STATES).filter((s) => s !== 'DC').map((s) => `${origin}/scholarship-tax-credit/${stateSlug(s)}`), ...tradeMonths().map((m) => `${origin}/trade-deficit/${m}`), ...ppiMonths().map((m) => `${origin}/ppi/${m}`), `${origin}/exchange-rates/weekly`, ...pceMonths().map((m) => `${origin}/pce/${m}`), ...retailMonths().map((m) => `${origin}/retail-sales/${m}`), ...housingMonths().map((m) => `${origin}/housing-market/${m}`), ...gdpSlugs().map((q) => `${origin}/gdp/${q}`), ...(() => { const out = []; const last = CPI_RELEASES.filter((r) => r[1] <= new Date().toISOString().slice(0, 10)).map((r) => r[0]).pop() || '2026-10'; for (let y = 2022; y <= +last.slice(0, 4); y++) for (let m = 1; m <= 12; m++) { const k = `${y}-${String(m).padStart(2, '0')}`; if (k <= last && k !== '2025-10') out.push(`${origin}/cpi/${k}`); } return out; })(), ...SEND_SLUGS.map((p) => `${origin}/send-money-abroad/${p}`), ...CC_STATES.map((st) => `${origin}/child-care-costs/${stateSlug(st)}`), ...Object.keys(STATES).map((st) => `${origin}/rent-prices/${stateSlug(st)}`), ...Object.entries(PT_COUNTIES).filter(([st, l]) => STATES[st] && l.length > 1).flatMap(([st, l]) => l.filter((c) => c[6] >= MIN_POP).map((c) => `${origin}/property-tax/${stateSlug(st)}/${countySlug(c[1])}`)), `${origin}/retirement-savings-by-age`, ...Object.keys(STATES).map((st) => `${origin}/paycheck-calculator/${stateSlug(st)}`), ...SALARIES.map((a) => `${origin}/salary/${a}`), ...acaStates.filter((a) => STATES[a.state]).map((a) => `${origin}/health-insurance/${stateSlug(a.state)}`), ...Object.keys(STATES).map((st) => `${origin}/home-prices/${stateSlug(st)}`), `${origin}/personal-loan-rates`, `${origin}/auto-loan-rates`, `${origin}/social-security-cola`, `${origin}/savings-rates`, ...AMOUNTS.map((a) => `${origin}/mortgage/${a}`), `${origin}/playbooks`, `${origin}/playbooks/buffett-indicator`, `${origin}/playbooks/druckenmiller-checklist`, `${origin}/playbooks/dalio-debt-cycle`, `${origin}/playbooks/ackman-hedge-triggers`, `${origin}/playbooks/dimon-stress-test`, `${origin}/playbooks/fed-liquidity`, `${origin}/playbooks/graham-market-check`, `${origin}/playbooks/graham-stock-screen`, `${origin}/playbooks/buffett-look-through-earnings`, `${origin}/playbooks/munger-stock-screen`, `${origin}/playbooks/munger-decision-checklist`, ...['lynch-stock-sorter', 'fisher-15-points', 'pabrai-bet-calculator', 'bogle-cost-calculator', 'dorsey-10-minute-test', 'marks-market-temperature', 'damodaran-value-calculator', 'graham-dodd-stock-test', 'outsiders-ceo-scorecard', 'ltcm-leverage-test', 'bogle-fund-checkup', 'schwed-advice-check', 'bengen-4-percent-rule', 'buffett-stock-test', 'greenwald-earnings-power-value', 'greenblatt-magic-formula', 'greenblatt-special-situations', 'schilit-red-flags', 'klarman-margin-of-safety', 'oneil-short-selling-check', 'soros-boom-bust-test',
    'mauboussin-expectations-calculator', 'oshaughnessy-strategy-score', 'peters-dividend-test', 'seyhun-insider-buying-test', 'ellis-spending-cycle', 'siegel-holding-period', 'ta-chan-turnaround-test', 'capital-cycle-check'].map((p) => `${origin}/playbooks/${p}`), ...Object.keys(CALCS).map((c) => `${origin}/calculators/${c}`), ...list.map((o) => `${origin}/indicator/${o.series_id}`), `${origin}/companies`, `${origin}/earnings-calendar`, `${origin}/dividends`, ...Object.keys(RANKINGS).map((k) => `${origin}/rankings/${k.replace(/_/g, '-')}`), ...cos.map(([t]) => `${origin}/company/${encodeURIComponent(t)}`), `${origin}/etfs`, `${origin}/compare-etfs`, ...pairs.filter((p) => topEtf.has(p.a) && topEtf.has(p.b)).map((p) => `${origin}/compare-etfs/${p.a.toLowerCase()}-vs-${p.b.toLowerCase()}`), ...etfs.map((t) => `${origin}/etf/${encodeURIComponent(t)}`), `${origin}/investors`, ...invs.map((m) => `${origin}/investor/${m.slug}`), `${origin}/13f`, `${origin}/insider-trading`, `${origin}/congress-trades`, `${origin}/congress-trades/leaders`, `${origin}/congress-trades/members`, ...cg.map((m) => `${origin}/congress-trades/${m.slug}`), ...cgt.map((t) => `${origin}/congress-trades/stock/${encodeURIComponent(t)}`), ...Object.entries(invs.reduce((a, m) => { if (m.period) a[m.period] = (a[m.period] || 0) + 1; return a; }, {})).filter(([, n]) => n >= 5).map(([p]) => `${origin}/13f/${quarterSlug(p)}`), `${origin}/about`, `${origin}/privacy`, `${origin}/terms`, `${origin}/contact`];
  // One sitemap per section (sitemap.xml is the index), so Search Console reports indexing
  // section by section.
  const changed = { ...CHANGED, ...Object.fromEntries(articles.map((a) => [`/analysis/${a.slug}`, a.updated || a.date])) };
  if (articles[0]) changed['/analysis'] = articles[0].date;
  const mod = (u) => { const d = changed[u.slice(origin.length)]; return /^\d{4}-\d\d-\d\d$/.test(d || '') ? `<lastmod>${d}</lastmod>` : ''; };
  const part = new URL(request.url).searchParams.get('s');
  // Temporary (remove after 2027-02): pages that got a noindex tag on 2026-12-22, with that date as lastmod, so
  // Google rechecks them sooner. Submitted by hand in Search Console; not listed in the sitemap index.
  if (part === 'recrawl') {
    const [divs, ins] = await Promise.all(['tt_dividend_tickers', 'tt_insider_tickers'].map(get));
    const out = [...urls, ...divs.map((t) => `${origin}/dividend/${encodeURIComponent(t)}`), ...ins.map((t) => `${origin}/insider-trading/${encodeURIComponent(t)}`)]
      .filter((u) => !indexable(u.slice(origin.length)));
    return new Response(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${out.map((u) => `  <url><loc>${u.replace(/&/g, '&amp;')}</loc><lastmod>2026-12-22</lastmod></url>`).join('\n')}\n</urlset>`,
      { headers: { 'Content-Type': 'application/xml', 'Cache-Control': 'public, max-age=3600' } });
  }
  const groups = {};
  for (const u of urls) {
    if (!indexable(u.slice(origin.length))) continue;  // same rule as the noindex tag in _layout.js
    const seg = u.slice(origin.length).split('/')[1] || '';
    const g = SECTIONS[seg] || 'pages';
    (groups[g] = groups[g] || []).push(u);
  }
  const head = { headers: { 'Content-Type': 'application/xml', 'Cache-Control': 'public, max-age=3600' } };
  if (!part) {
    const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${Object.keys(groups).sort().map((g) => `  <sitemap><loc>${origin}/sitemap.xml?s=${g}</loc>${groups[g].map(mod).sort().pop()}</sitemap>`).join('\n')}\n</sitemapindex>`;
    return new Response(xml, head);
  }
  const chosen = groups[part];
  if (!chosen) return new Response('Not found', { status: 404 });
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${chosen.map((u) => `  <url><loc>${u.replace(/&/g, '&amp;')}</loc>${mod(u)}</url>`).join('\n')}\n</urlset>`;
  return new Response(xml, head);
}
