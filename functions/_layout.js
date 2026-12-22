import { escapeHtml as e } from './_lib.js';
import { indexable } from './_indexable.js';
import { menuHtml } from './_menu.js';

const ADSENSE = 'ca-pub-3392503690477115';
export const SITE_NAME = 'EconGlance';
const TAGLINE = 'Markets, the economy and public companies, from official data';

// path segment -> [section name, section page]
const SECTION = {
  analysis: ['Analysis', '/analysis'], briefs: ['Analysis', '/analysis'], brief: ['Analysis', '/analysis'],
  indicators: ['Economy', '/indicators'], indicator: ['Economy', '/indicators'], compare: ['Economy', '/indicators'], calculators: ['Economy', '/indicators'],
  companies: ['Companies', '/companies'], company: ['Companies', '/companies'], rankings: ['Companies', '/companies'],
  etfs: ['ETFs', '/etfs'], 'compare-etfs': ['ETFs', '/etfs'], etf: ['ETFs', '/etfs'],
  investors: ['Investors', '/investors'], investor: ['Investors', '/investors'], '13f': ['Investors', '/investors'], 'insider-trading': ['Investors', '/investors'], 'congress-trades': ['Investors', '/investors'],
  playbooks: ['Playbooks', '/playbooks'],
  'mortgage-rates': ['Rates', '/mortgage-rates'], mortgage: ['Rates', '/mortgage-rates'], 'treasury-yields': ['Rates', '/mortgage-rates'], 'inflation-rate': ['Economy', '/indicators'], 'cd-rates': ['Rates', '/mortgage-rates'], 'earnings-calendar': ['Companies', '/companies'], dividends: ['Companies', '/companies'], 'tax-brackets': ['Rates', '/mortgage-rates'], 'social-security-cola': ['Economy', '/indicators'], 'credit-card-interest-rates': ['Rates', '/mortgage-rates'], 'home-prices': ['Economy', '/indicators'], 'health-insurance': ['Rates', '/mortgage-rates'], 'property-tax': ['Economy', '/indicators'], 'cost-of-living': ['Economy', '/indicators'], 'net-worth-by-age': ['Economy', '/indicators'], 'retirement-savings-by-age': ['Economy', '/indicators'], 'tax-refund-calculator': ['Rates', '/mortgage-rates'], 'eitc-calculator': ['Rates', '/mortgage-rates'], 'sales-tax-calculator': ['Rates', '/mortgage-rates'], 'car-sales-tax-calculator': ['Rates', '/mortgage-rates'], 'retirement-calculator': ['Rates', '/mortgage-rates'], 'rent-prices': ['Economy', '/indicators'], 'gas-prices': ['Economy', '/indicators'], 'electricity-rates': ['Economy', '/indicators'], 'medicare-costs': ['Rates', '/mortgage-rates'], 'minimum-wage': ['Economy', '/indicators'], 'student-loan-calculator': ['Rates', '/mortgage-rates'], 'grocery-prices': ['Economy', '/indicators'], 'contribution-limits': ['Rates', '/mortgage-rates'], 'car-insurance-cost': ['Rates', '/mortgage-rates'], 'i-bond-rate': ['Rates', '/mortgage-rates'], 'unemployment-rate-by-state': ['Economy', '/indicators'], 'unemployment-rate': ['Economy', '/indicators'], 'social-security-benefits': ['Economy', '/indicators'], 'home-affordability-by-state': ['Economy', '/indicators'], 'home-affordability': ['Economy', '/indicators'], 'state-tax-deadlines': ['Rates', '/mortgage-rates'], 'child-care-costs': ['Economy', '/indicators'], 'salary-by-occupation': ['Economy', '/indicators'], 'inflation-calculator': ['Economy', '/indicators'], 'tax-burden-by-state': ['Rates', '/mortgage-rates'], 'homeowners-insurance-cost': ['Rates', '/mortgage-rates'], vix: ['Economy', '/indicators'], 'recession-indicators': ['Economy', '/indicators'], 'fed-rate': ['Rates', '/mortgage-rates'], 'exchange-rates': ['Economy', '/indicators'], 'oil-prices': ['Economy', '/indicators'], fomc: ['Rates', '/mortgage-rates'], 'send-money-abroad': ['Economy', '/indicators'], cpi: ['Economy', '/indicators'], 'economic-calendar': ['Economy', '/indicators'], forecast: ['Economy', '/indicators'], 'this-week': ['Economy', '/indicators'], 'new-tax-deductions': ['Taxes', '/tax-brackets'], 'no-tax-on-tips': ['Taxes', '/tax-brackets'], 'no-tax-on-overtime': ['Taxes', '/tax-brackets'], 'car-loan-interest-deduction': ['Taxes', '/tax-brackets'], 'senior-tax-deduction': ['Taxes', '/tax-brackets'], 'trump-account-calculator': ['Calculators', '/calculators'], 'social-security-trust-fund': ['Retirement', '/social-security-benefits'], 'rap-calculator': ['Calculators', '/calculators'], 'tariff-revenue': ['Economy', '/indicators'], 'tariff-refunds': ['Economy', '/indicators'], 'aca-subsidy-calculator': ['Calculators', '/calculators'], 'salt-deduction-calculator': ['Taxes', '/tax-brackets'], 'child-tax-credit-calculator': ['Taxes', '/tax-brackets'], 'savers-match-calculator': ['Calculators', '/calculators'], 'roth-catch-up-calculator': ['Calculators', '/calculators'], 'medicare-part-d-costs': ['Rates', '/mortgage-rates'], 'tax-changes-2027': ['Taxes', '/tax-brackets'], 'scholarship-tax-credit': ['Taxes', '/tax-brackets'], 'state-income-tax-changes-2027': ['Taxes', '/tax-brackets'], 'free-tax-filing': ['Taxes', '/tax-brackets'], 'w4-calculator': ['Calculators', '/calculators'], 'january-1-2027-changes': ['Taxes', '/tax-brackets'], 'charitable-deduction-calculator': ['Taxes', '/tax-brackets'], 'itemize-or-standard-deduction': ['Taxes', '/tax-brackets'], '1099-threshold': ['Taxes', '/tax-brackets'], 'year-end-tax-checklist': ['Taxes', '/tax-brackets'], 'social-security-earnings-limit': ['Rates', '/mortgage-rates'], 'rmd-calculator': ['Calculators', '/calculators'], 'estimated-tax-calculator': ['Calculators', '/calculators'], 'trump-account-how-to-claim': ['Calculators', '/calculators'], 'capital-gains-tax-calculator': ['Calculators', '/calculators'], 'national-debt': ['Economy', '/indicators'], 'renters-insurance-cost': ['Insurance', '/homeowners-insurance-cost'], 'jobs-report': ['Economy', '/indicators'], gdp: ['Economy', '/indicators'], pce: ['Economy', '/indicators'], ppi: ['Economy', '/indicators'], 'retail-sales': ['Economy', '/indicators'], 'trade-deficit': ['Economy', '/indicators'], 'housing-market': ['Real estate', '/home-prices'], 'paycheck-calculator': ['Rates', '/mortgage-rates'], salary: ['Rates', '/mortgage-rates'], 'personal-loan-rates': ['Rates', '/mortgage-rates'], 'auto-loan-rates': ['Rates', '/mortgage-rates'], dividend: ['Companies', '/companies'], 'savings-rates': ['Rates', '/mortgage-rates'],
};

// page({ title, description, canonical, body, scripts, crumbs: [[name, path], ...], jsonld: {...} })
export function page({ title, description, canonical, body, scripts = '', crumbs = null, jsonld = null, path = '', noindex = false }) {
  let origin = '';
  try { origin = canonical ? new URL(canonical).origin : ''; } catch (err) { origin = ''; }
  if (canonical && !indexable(new URL(canonical).pathname)) noindex = true;
  const here = path || (canonical ? new URL(canonical).pathname : '');
  const seg = here.split('/')[1] || '';
  const section = SECTION[seg];
  // Breadcrumbs for search results: section, then this page.
  if (!crumbs && section && here !== section[1] && here.split('/').length > 2) {
    crumbs = [['Home', '/'], section, [String(title).split(' | ')[0].split(':')[0].trim(), here]];
  }

  const ld = [];
  if (here === '/' && origin) {
    ld.push({
      '@context': 'https://schema.org', '@type': 'WebSite', name: SITE_NAME, url: `${origin}/`,
      potentialAction: { '@type': 'SearchAction', target: `${origin}/search?q={search_term_string}`, 'query-input': 'required name=search_term_string' },
    });
    ld.push({
      '@context': 'https://schema.org', '@type': 'Organization', name: SITE_NAME, url: `${origin}/`, logo: `${origin}/og.png`,
      email: 'hello@econglance.com', sameAs: ['https://x.com/econglance', 'https://bsky.app/profile/econglance.bsky.social'],
    });
  }
  if (crumbs && crumbs.length && origin) {
    ld.push({
      '@context': 'https://schema.org', '@type': 'BreadcrumbList',
      itemListElement: crumbs.map(([name, p], i) => ({ '@type': 'ListItem', position: i + 1, name, item: `${origin}${p}` })),
    });
  }
  if (jsonld) ld.push(jsonld);
  // JSON inside <script> must not be able to close the tag
  const ldTags = ld.map((o) => `<script type="application/ld+json">${JSON.stringify(o).replace(/</g, '\\u003c')}</script>`).join('\n');

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${e(title)}</title>
<meta name="description" content="${e(description)}">
${noindex ? '<meta name="robots" content="noindex">' : ''}
${canonical ? `<link rel="canonical" href="${e(canonical)}">` : ''}
<meta property="og:site_name" content="${SITE_NAME}">
<meta property="og:title" content="${e(title)}">
<meta property="og:description" content="${e(description)}">
<meta property="og:type" content="website">
${canonical ? `<meta property="og:url" content="${e(canonical)}">` : ''}
${origin ? `<meta property="og:image" content="${origin}/og.png">` : ''}
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#0b6e69">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="preload" href="/fonts/fira-Regular.woff" as="font" type="font/woff" crossorigin>
<link rel="preload" href="/fonts/bitter.woff" as="font" type="font/woff" crossorigin>
<link rel="stylesheet" href="/app.css?v=1222m">
<script>document.documentElement.classList.add('js');try{var t=localStorage.getItem('tt-theme');if(t)document.documentElement.dataset.theme=t;}catch(e){}</script>
${ldTags}
<meta name="google-adsense-account" content="${ADSENSE}">
${noindex ? '' : `<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${ADSENSE}" crossorigin="anonymous"></script>`}
</head>
<body>
<a class="skip" href="#main">Skip to content</a>
<header class="site-header">
  <div class="bar">
    <a class="brand" href="/" aria-label="${SITE_NAME} home"><svg class="brand-mark" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 12 L18.5 6.5" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/><circle cx="12" cy="12" r="2.2" fill="currentColor"/></svg>EconGlance</a>
    <form class="site-search" role="search" action="/search" method="get" data-search>
      <label for="site-q" class="sr-only">Search companies, ETFs, indicators and investors</label>
      <input id="site-q" name="q" type="search" placeholder="Search Apple, SPY, inflation, Buffett…" autocomplete="off" spellcheck="false">
      <ul class="search-results" hidden></ul>
    </form>
    <div class="bar-end">
${here === '/' ? '' : '      <a class="mkt" id="mkt-state" href="/economic-calendar" hidden><i class="dot"></i><span></span></a>\n'}      <button type="button" class="menu-btn" id="menu-btn" aria-expanded="false" aria-controls="site-nav" hidden>Menu</button>
      <a href="/login" id="account-link" class="account">Sign in</a>
      <button type="button" class="theme-toggle" id="theme-toggle" aria-label="Switch between light and dark theme"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 2a8 8 0 1 0 0 16z" fill="currentColor"/><circle cx="10" cy="10" r="7.25" fill="none" stroke="currentColor" stroke-width="1.5"/></svg></button>
    </div>
  </div>
  <nav class="site-nav" id="site-nav" aria-label="Main">${menuHtml(here, section)}</nav>
  <nav class="quick-nav" aria-label="Popular"><a href="/congress-trades">Congress trades</a><a href="/investors">Investors</a><a href="/companies">Companies</a><a href="/mortgage-rates">Mortgage rates</a><a href="/tax-refund-calculator">Tax refund</a><a href="/economic-calendar">Calendar</a><a href="/analysis">Analysis</a></nav>
</header>
<main class="wrap" id="main">
${body}
</main>
<footer class="site-footer">
  <div class="foot-cols">
    <div>
      <form class="foot-sub" method="post" action="/email/subscribe" data-subscribe>
        <label for="foot-email"><strong>The weekly brief</strong> — the week’s economic calendar, last week’s data and new 13F filings, every Monday. Free.</label>
        <div class="sub-row"><input id="foot-email" type="email" name="email" required autocomplete="email" placeholder="you@example.com"><input type="hidden" name="weekly" value="1"><input type="hidden" name="source" value="footer"><input class="hp" type="text" name="website" tabindex="-1" autocomplete="off" aria-hidden="true"><button class="btn" type="submit">Subscribe</button></div>
        <p class="sub-msg" role="status" aria-live="polite"></p>
      </form>
      <p class="foot-brand">EconGlance</p>
      <p class="foot-social">Follow: <a href="https://x.com/econglance" rel="me">X</a> · <a href="https://bsky.app/profile/econglance.bsky.social" rel="me">Bluesky</a> · <a href="mailto:hello@econglance.com">hello@econglance.com</a></p>
      <p>${TAGLINE}. Economic data from U.S. government agencies; company and fund data from SEC filings. For information only, not investment advice.</p>
      <p class="foot-fred">This product uses the FRED® API but is not endorsed or certified by the Federal Reserve Bank of St. Louis. Use of FRED data is subject to the <a href="https://fred.stlouisfed.org/docs/api/terms_of_use.html" rel="noopener">FRED API Terms of Use</a>, which apply to users of this site.</p>
    </div>
    <nav aria-label="Popular pages">
      <a href="/congress-trades">Congress stock trades</a>
      <a href="/investors">Famous investors</a>
      <a href="/companies">Company financials</a>
      <a href="/etfs">ETF holdings</a>
      <a href="/economic-calendar">Economic calendar</a>
      <a href="/mortgage-rates">Mortgage rates</a>
      <a href="/cd-rates">CD rates</a>
      <a href="/tax-refund-calculator">Tax refund calculator</a>
      <a href="/analysis">Economic analysis</a>
      <a href="/#topics">All tools and data</a>
    </nav>
    <nav aria-label="About">
      <a href="/about">About and data sources</a>
      <a href="/privacy">Privacy policy</a>
      <a href="/terms">Terms of use</a>
      <a href="/contact">Contact</a>
    </nav>
  </div>
  <p class="foot-legal">© ${new Date().getUTCFullYear()} EconGlance</p>
</footer>
<script src="/pulse.js?v=2" defer></script>
<script src="/dates.js?v=1" defer></script>
<script src="/account.js" defer></script>
<script src="/search.js" defer></script>
<script src="/turnstile.js" defer></script>
<script src="/subscribe.js" defer></script>
${scripts}
</body>
</html>`;
}

export function html(markup, { maxAge = 600, status = 200 } = {}) {
  const headers = { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': `public, max-age=${maxAge}` };
  // 503 = "come back later": search engines retry instead of indexing a placeholder page.
  if (status === 503) headers['Retry-After'] = '600';
  return new Response(markup, { status, headers });
}

// ---- formatting ----
export function num(v, d = 2) {
  if (v === null || v === undefined || v === '' || !isFinite(+v)) return '—';
  return (+v).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
}
export function signed(v, d = 2) {
  if (v === null || v === undefined || v === '' || !isFinite(+v)) return '';
  return (+v > 0 ? '+' : '') + num(v, d);
}
export function dir(v) {
  if (v === null || v === undefined || v === '' || !isFinite(+v) || +v === 0) return 'flat';
  return +v > 0 ? 'up' : 'down';
}
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export function asOf(s, freq) {
  if (!s) return '';
  const [y, m, d] = String(s).slice(0, 10).split('-').map(Number);
  if (freq === 'monthly') return `${MON[m - 1]} ${y}`;
  if (freq === 'quarterly') return `Q${Math.floor((m - 1) / 3) + 1} ${y}`;
  if (freq === 'annual') return String(y);
  if (freq === 'weekly') return `Week of ${MON[m - 1]} ${d}, ${y}`;
  return `${MON[m - 1]} ${d}, ${y}`;
}
export function officialValue(v, unit, withSign = false) {
  if (v === null || v === undefined || !isFinite(+v)) return '—';
  const f = withSign ? signed : num;
  if (unit === 'claims' || unit.startsWith('thousands')) return f(v, 0);
  if (unit.startsWith('%')) return withSign ? `${f(v, 2)} pts` : `${num(v, 2)}%`;
  return f(v, 2);
}
export function slug(id) {
  return `/indicator/${encodeURIComponent(id)}`;
}
export function safeUrl(u) {
  return typeof u === 'string' && /^https?:\/\//.test(u) ? u : null;
}
export function sourceLink(url, label) {
  const u = safeUrl(url);
  return u ? `<a href="${e(u)}" rel="nofollow noopener" target="_blank">${e(label || 'source')}</a>` : e(label || '');
}
