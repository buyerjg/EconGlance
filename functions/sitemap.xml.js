import { AMOUNTS } from './_rates.js';
import { STATES, stateSlug } from './home-prices.js';
import { SALARIES } from './paycheck.js';
import { METRO_SLUGS } from './cost-of-living.js';
import { PT_COUNTIES } from './_data_property.js';
import { countySlug } from './property-tax.js';
import { quarterSlug } from './_moves.js';
import { rpc } from './_lib.js';
import { CALCS } from './_calcs.js';
import { RANKINGS } from './_fin.js';

export async function onRequestGet(context) {
  const { env, request } = context;
  const origin = new URL(request.url).origin;
  // Each list is optional: a failed or empty call just leaves its pages out.
  const get = (fn) => rpc(env, fn).then((x) => (Array.isArray(x) ? x : [])).catch(() => []);
  const acaStates = await rpc(env, 'tt_aca_states').then((x) => (x && x.states) || []).catch(() => []);
  const [list, cos, etfs, invs, ins, cg, cgt, pairs, divs] = await Promise.all(
    ['tt_catalog', 'tt_company_index', 'tt_etf_index', 'tt_investors', 'tt_insider_tickers', 'tt_congress_members', 'tt_congress_tickers', 'tt_etf_pairs', 'tt_dividend_tickers'].map(get));
  const today = new Date().toISOString().slice(0, 10);
  const urls = [`${origin}/`, `${origin}/indicators`, `${origin}/compare`, `${origin}/calculators`, `${origin}/mortgage-rates`, `${origin}/treasury-yields`, `${origin}/inflation-rate`, `${origin}/cd-rates`, `${origin}/tax-brackets`, `${origin}/credit-card-interest-rates`, `${origin}/home-prices`, `${origin}/health-insurance`, `${origin}/paycheck-calculator`, `${origin}/tax-refund-calculator`, `${origin}/tax-refund-schedule`, `${origin}/property-tax`, ...Object.keys(STATES).map((st) => `${origin}/property-tax/${stateSlug(st)}`), `${origin}/cost-of-living`, ...METRO_SLUGS.map((m) => `${origin}/cost-of-living/${m}`), `${origin}/net-worth-by-age`, `${origin}/eitc-calculator`, `${origin}/sales-tax-calculator`, `${origin}/car-sales-tax-calculator`, `${origin}/retirement-calculator`, `${origin}/rent-prices`, `${origin}/gas-prices`, `${origin}/electricity-rates`, `${origin}/medicare-costs`, `${origin}/minimum-wage`, `${origin}/student-loan-calculator`, ...Object.keys(STATES).map((st) => `${origin}/rent-prices/${stateSlug(st)}`), ...Object.entries(PT_COUNTIES).filter(([st, l]) => STATES[st] && l.length > 1).flatMap(([st, l]) => l.map((c) => `${origin}/property-tax/${stateSlug(st)}/${countySlug(c[1])}`)), `${origin}/retirement-savings-by-age`, ...Object.keys(STATES).map((st) => `${origin}/paycheck-calculator/${stateSlug(st)}`), ...SALARIES.map((a) => `${origin}/salary/${a}`), ...acaStates.filter((a) => STATES[a.state]).map((a) => `${origin}/health-insurance/${stateSlug(a.state)}`), ...Object.keys(STATES).map((st) => `${origin}/home-prices/${stateSlug(st)}`), `${origin}/personal-loan-rates`, `${origin}/auto-loan-rates`, `${origin}/social-security-cola`, `${origin}/savings-rates`, ...AMOUNTS.map((a) => `${origin}/mortgage/${a}`), `${origin}/playbooks`, `${origin}/playbooks/buffett-indicator`, `${origin}/playbooks/druckenmiller-checklist`, `${origin}/playbooks/dalio-debt-cycle`, ...Object.keys(CALCS).map((c) => `${origin}/calculators/${c}`), ...list.map((o) => `${origin}/indicator/${o.series_id}`), `${origin}/companies`, `${origin}/earnings-calendar`, `${origin}/dividends`, ...divs.map((t) => `${origin}/dividend/${encodeURIComponent(t)}`), ...Object.keys(RANKINGS).map((k) => `${origin}/rankings/${k.replace(/_/g, '-')}`), ...cos.map(([t]) => `${origin}/company/${encodeURIComponent(t)}`), `${origin}/etfs`, `${origin}/compare-etfs`, ...pairs.map((p) => `${origin}/compare-etfs/${p.a.toLowerCase()}-vs-${p.b.toLowerCase()}`), ...etfs.map((t) => `${origin}/etf/${encodeURIComponent(t)}`), `${origin}/investors`, ...invs.map((m) => `${origin}/investor/${m.slug}`), `${origin}/13f`, `${origin}/insider-trading`, `${origin}/congress-trades`, `${origin}/congress-trades/members`, ...cg.map((m) => `${origin}/congress-trades/${m.slug}`), ...cgt.map((t) => `${origin}/congress-trades/stock/${encodeURIComponent(t)}`), ...ins.map((t) => `${origin}/insider-trading/${encodeURIComponent(t)}`), ...Object.entries(invs.reduce((a, m) => { if (m.period) a[m.period] = (a[m.period] || 0) + 1; return a; }, {})).filter(([, n]) => n >= 5).map(([p]) => `${origin}/13f/${quarterSlug(p)}`), `${origin}/about`, `${origin}/privacy`, `${origin}/terms`, `${origin}/contact`];
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `  <url><loc>${u}</loc><lastmod>${today}</lastmod><changefreq>daily</changefreq></url>`).join('\n')}\n</urlset>`;
  return new Response(xml, { headers: { 'Content-Type': 'application/xml', 'Cache-Control': 'public, max-age=3600' } });
}
