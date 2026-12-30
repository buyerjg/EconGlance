// Cloudflare Worker entry point. Static files in /public are served by Workers Static Assets
// before this code runs; everything else (pages and the data API) is routed here.
import { onRequest as middleware } from '../functions/_middleware.js';
import { rpc } from '../functions/_lib.js';
import { page, html, SITE_NAME } from '../functions/_layout.js';

import * as home from '../functions/index.js';
import * as about from '../functions/about.js';
import * as privacy from '../functions/privacy.js';
import * as terms from '../functions/terms.js';
import * as contact from '../functions/contact.js';
import * as search from '../functions/search.js';
import * as sitemap from '../functions/sitemap.xml.js';
import * as indicators from '../functions/indicators.js';
import * as indicator from '../functions/indicator/[id].js';
import * as embed from '../functions/embed.js';
import * as compare from '../functions/compare.js';
import * as calculators from '../functions/calculators/index.js';
import * as calculator from '../functions/calculators/[name].js';
import * as companies from '../functions/companies.js';
import * as company from '../functions/company/[ticker].js';
import * as rankings from '../functions/rankings/[metric].js';
import * as etfs from '../functions/etfs.js';
import * as etf from '../functions/etf/[ticker].js';
import * as investors from '../functions/investors.js';
import * as investor from '../functions/investor/[slug].js';
import * as playbooks from '../functions/playbooks/index.js';
import * as playbook from '../functions/playbooks/[name].js';
import * as apiToday from '../functions/api/today.js';
import * as apiLive from '../functions/api/live.js';
import * as apiCpi from '../functions/api/cpi.js';
import * as apiSearch from '../functions/api/search.js';
import * as apiCompanies from '../functions/api/companies.js';
import * as apiCompany from '../functions/api/company/[ticker].js';
import * as apiEtf from '../functions/api/etf/[ticker].js';
import * as apiInvestor from '../functions/api/investor/[slug].js';
import * as apiSeries from '../functions/api/series/[id].js';
import * as apiSubscribe from '../functions/api/subscribe.js';
import * as f13 from '../functions/13f/index.js';
import * as f13q from '../functions/13f/[quarter].js';
import * as emailSubscribe from '../functions/email/subscribe.js';
import * as emailConfirm from '../functions/email/confirm.js';
import * as emailManage from '../functions/email/manage.js';
import * as emailUnsub from '../functions/email/unsubscribe.js';
import * as mortgageRates from '../functions/mortgage-rates.js';
import * as mortgageAmt from '../functions/mortgage/[amount].js';
import * as treasury from '../functions/treasury-yields.js';
import * as paycheck from '../functions/paycheck.js';
import * as health from '../functions/health-insurance.js';
import * as propertyTax from '../functions/property-tax.js';
import * as costOfLiving from '../functions/cost-of-living.js';
import * as netWorth from '../functions/net-worth.js';
import * as taxRefund from '../functions/tax-refund.js';
import * as eitcPage from '../functions/eitc.js';
import * as salesTax from '../functions/sales-tax.js';
import * as retirementCalc from '../functions/retirement.js';
import * as rent from '../functions/rent.js';
import * as gas from '../functions/gas-prices.js';
import * as electricity from '../functions/electricity.js';
import * as medicare from '../functions/medicare.js';
import * as minWage from '../functions/minimum-wage.js';
import * as studentLoans from '../functions/student-loans.js';
import * as groceries from '../functions/grocery-prices.js';
import * as limits from '../functions/contribution-limits.js';
import * as carInsurance from '../functions/car-insurance.js';
import * as iBonds from '../functions/i-bonds.js';
import * as unemployment from '../functions/unemployment.js';
import * as ssBenefits from '../functions/ss-benefits.js';
import * as affordability from '../functions/affordability.js';
import * as stateTax from '../functions/state-tax.js';
import * as childcare from '../functions/childcare.js';
import * as occupations from '../functions/occupations.js';
import * as dollarValue from '../functions/dollar-value.js';
import * as taxBurden from '../functions/tax-burden.js';
import * as homeIns from '../functions/home-insurance.js';
import * as markets from '../functions/markets.js';
import * as fedRate from '../functions/fed-rate.js';
import * as fx from '../functions/fx.js';
import * as oil from '../functions/oil-prices.js';
import * as fomc from '../functions/fomc.js';
import * as sendMoney from '../functions/send-money.js';
import * as cpiReport from '../functions/cpi-report.js';
import * as econCal from '../functions/econ-calendar.js';
import * as forecast from '../functions/forecast.js';
import * as apiForecast from '../functions/api/forecast.js';
import { forecastTick } from '../functions/_forecast.js';
import * as jobsReport from '../functions/jobs-report.js';
import * as gdpReport from '../functions/gdp-report.js';
import * as pceReport from '../functions/pce-report.js';
import * as retailSales from '../functions/retail-sales.js';
import * as housingMarket from '../functions/housing-market.js';
import * as tradeDeficit from '../functions/trade-deficit.js';
import * as ppiReport from '../functions/ppi-report.js';
import * as thisWeek from '../functions/this-week.js';
import * as newDed from '../functions/new-deductions.js';
import * as policy from '../functions/policy-calcs.js';
import * as fiscal from '../functions/fiscal.js';
import * as acaCliff from '../functions/aca-cliff.js';
import * as taxX from '../functions/tax-extras.js';
import * as y27 from '../functions/y2027.js';
import * as j27 from '../functions/jan2027.js';
import * as ye from '../functions/yearend.js';
import * as rt from '../functions/retire-tax.js';
import * as renters from '../functions/renters-insurance.js';
import * as homePrices from '../functions/home-prices.js';
import * as homeMetro from '../functions/home-metro.js';
import * as loanRates from '../functions/loan-rates.js';
import * as socialSecurity from '../functions/social-security.js';
import * as taxBrackets from '../functions/tax-brackets.js';
import * as dividends from '../functions/dividends.js';
import * as earnings from '../functions/earnings-calendar.js';
import * as deposits from '../functions/deposit-rates.js';
import * as congress from '../functions/congress.js';
import * as insider from '../functions/insider-trading.js';
import * as analysis from '../functions/analysis.js';
import * as briefs from '../functions/briefs.js';
import * as etfCompare from '../functions/etf-compare.js';
import * as inflationRate from '../functions/inflation-rate.js';
import { processOutbox } from '../functions/_email.js';
import { kitReady, kitSend13f, kitCheck, kitSendWeekly, kitWeeklyDraft } from '../functions/_kit.js';
import { opsTick } from '../functions/_ops.js';
import { gscTick } from '../functions/_gsc.js';

// [path pattern, module, parameter name]. ":p" matches one path segment.
const ROUTES = [
  ['/', home], ['/about', about], ['/privacy', privacy], ['/terms', terms], ['/contact', contact],
  ['/search', search], ['/sitemap.xml', sitemap],
  ['/analysis', analysis], ['/analysis/:p', { onRequestGet: analysis.article }, 'slug'], ['/briefs', briefs], ['/brief/:p', { onRequestGet: briefs.day }, 'date'],
  ['/indicators', indicators], ['/indicator/:p', indicator, 'id'], ['/embed/indicator/:p', { onRequestGet: embed.indicator }, 'id'], ['/compare', compare],
  ['/calculators', calculators], ['/calculators/:p', calculator, 'name'],
  ['/companies', companies], ['/company/:p', company, 'ticker'], ['/rankings/:p', rankings, 'metric'],
  ['/etfs', etfs], ['/compare-etfs', etfCompare], ['/compare-etfs/:p', etfCompare, 'pair'], ['/etf/:p', etf, 'ticker'],
  ['/investors', investors], ['/investor/:p', investor, 'slug'],
  ['/playbooks', playbooks], ['/playbooks/:p', playbook, 'name'],
  ['/mortgage-rates', mortgageRates], ['/mortgage/:p', mortgageAmt, 'amount'], ['/treasury-yields', treasury], ['/inflation-rate', inflationRate], ['/cd-rates', deposits], ['/earnings-calendar', earnings], ['/dividends', dividends], ['/tax-brackets', taxBrackets], ['/social-security-cola', socialSecurity], ['/credit-card-interest-rates', loanRates], ['/home-prices', homePrices], ['/home-prices/metro', homeMetro], ['/home-prices/metro/:p', { onRequestGet: homeMetro.metro }, 'slug'], ['/health-insurance', health], ['/paycheck-calculator', paycheck], ['/property-tax', propertyTax], ['/property-tax/:p', { onRequestGet: propertyTax.state }, 'state'], ['/property-tax/:p/:p', { onRequestGet: propertyTax.county }, ['state', 'county']], ['/eitc-calculator', eitcPage], ['/sales-tax-calculator', salesTax], ['/car-sales-tax-calculator', { onRequestGet: salesTax.car }], ['/retirement-calculator', retirementCalc], ['/rent-prices', rent], ['/gas-prices', gas], ['/electricity-rates', electricity], ['/medicare-costs', medicare], ['/minimum-wage', minWage], ['/student-loan-calculator', studentLoans], ['/grocery-prices', groceries], ['/contribution-limits', limits], ['/car-insurance-cost', carInsurance], ['/i-bond-rate', iBonds], ['/unemployment-rate-by-state', unemployment], ['/unemployment-rate/:p', { onRequestGet: unemployment.state }, 'state'], ['/social-security-benefits', ssBenefits], ['/home-affordability-by-state', affordability], ['/home-affordability/:p', { onRequestGet: affordability.state }, 'state'], ['/state-tax-deadlines', stateTax], ['/child-care-costs', childcare], ['/salary-by-occupation', occupations], ['/salary-by-occupation/:p', { onRequestGet: occupations.occupation }, 'slug'], ['/inflation-calculator', dollarValue], ['/inflation-calculator/:p', { onRequestGet: dollarValue.year }, 'year'], ['/tax-burden-by-state', taxBurden], ['/homeowners-insurance-cost', homeIns], ['/vix', { onRequestGet: markets.vix }], ['/recession-indicators', markets], ['/fed-rate', fedRate], ['/exchange-rates', fx], ['/exchange-rates/weekly', { onRequestGet: fx.weekly }], ['/exchange-rates/:p', { onRequestGet: fx.pair }, 'pair'], ['/oil-prices', oil], ['/fomc', fomc], ['/fomc/:p', { onRequestGet: fomc.meeting }, 'month'], ['/send-money-abroad', sendMoney], ['/cpi', cpiReport], ['/cpi/:p', { onRequestGet: cpiReport.month }, 'month'], ['/economic-calendar', econCal], ['/economic-calendar.ics', econCal.ics], ['/forecast', forecast], ['/new-tax-deductions', { onRequestGet: newDed.all }], ['/no-tax-on-tips', { onRequestGet: newDed.tips }], ['/no-tax-on-tips/:p', { onRequestGet: newDed.occupation }, 'occupation'], ['/no-tax-on-overtime', { onRequestGet: newDed.overtime }], ['/car-loan-interest-deduction', { onRequestGet: newDed.car }], ['/senior-tax-deduction', { onRequestGet: newDed.senior }], ['/trump-account-calculator', { onRequestGet: policy.trumpAccount }], ['/social-security-trust-fund', { onRequestGet: policy.ssTrustFund }], ['/rap-calculator', { onRequestGet: policy.rap }], ['/tariff-revenue', { onRequestGet: fiscal.tariffs }], ['/national-debt', { onRequestGet: fiscal.debt }], ['/tariff-refunds', { onRequestGet: fiscal.refunds }], ['/aca-subsidy-calculator', acaCliff], ['/salt-deduction-calculator', { onRequestGet: taxX.salt }], ['/child-tax-credit-calculator', { onRequestGet: taxX.ctc }], ['/savers-match-calculator', { onRequestGet: y27.saversMatch }], ['/roth-catch-up-calculator', { onRequestGet: y27.rothCatchup }], ['/medicare-part-d-costs', { onRequestGet: y27.partD }], ['/tax-changes-2027', { onRequestGet: y27.changes2027 }], ['/scholarship-tax-credit', { onRequestGet: y27.scholarship }], ['/scholarship-tax-credit/:p', { onRequestGet: y27.scholarshipState }, 'state'], ['/state-income-tax-changes-2027', { onRequestGet: j27.stateTax }], ['/free-tax-filing', { onRequestGet: j27.freeFiling }], ['/w4-calculator', { onRequestGet: j27.w4 }], ['/january-1-2027-changes', { onRequestGet: j27.jan1 }], ['/charitable-deduction-calculator', { onRequestGet: ye.charity }], ['/itemize-or-standard-deduction', { onRequestGet: ye.itemize }], ['/1099-threshold', { onRequestGet: ye.forms1099 }], ['/year-end-tax-checklist', { onRequestGet: ye.checklist }], ['/social-security-earnings-limit', { onRequestGet: rt.earningsTest }], ['/rmd-calculator', { onRequestGet: rt.rmd }], ['/estimated-tax-calculator', { onRequestGet: rt.estimatedTax }], ['/trump-account-how-to-claim', { onRequestGet: rt.trumpClaim }], ['/capital-gains-tax-calculator', { onRequestGet: rt.capitalGains }], ['/renters-insurance-cost', renters], ['/renters-insurance-cost/:p', { onRequestGet: renters.state }, 'state'], ['/this-week', thisWeek], ['/jobs-report', jobsReport], ['/jobs-report/:p', { onRequestGet: jobsReport.month }, 'month'], ['/gdp', gdpReport], ['/gdp/:p', { onRequestGet: gdpReport.quarter }, 'q'], ['/ppi', ppiReport], ['/ppi/:p', { onRequestGet: ppiReport.month }, 'month'], ['/pce', pceReport], ['/pce/:p', { onRequestGet: pceReport.month }, 'month'], ['/retail-sales', retailSales], ['/retail-sales/:p', { onRequestGet: retailSales.month }, 'month'], ['/trade-deficit', tradeDeficit], ['/trade-deficit/:p', { onRequestGet: tradeDeficit.month }, 'month'], ['/housing-market', housingMarket], ['/housing-market/:p', { onRequestGet: housingMarket.month }, 'month'], ['/send-money-abroad/:p', { onRequestGet: sendMoney.pair }, 'pair'], ['/child-care-costs/:p', { onRequestGet: childcare.state }, 'state'], ['/rent-prices/:p', { onRequestGet: rent.state }, 'state'], ['/cost-of-living', costOfLiving], ['/cost-of-living/:p', { onRequestGet: costOfLiving.metro }, 'metro'], ['/net-worth-by-age', netWorth], ['/retirement-savings-by-age', { onRequestGet: netWorth.retirement }], ['/tax-refund-calculator', taxRefund], ['/tax-refund-schedule', { onRequestGet: taxRefund.schedule }], ['/paycheck-calculator/:p', { onRequestGet: paycheck.state }, 'state'], ['/salary/:p', { onRequestGet: paycheck.salary }, 'amount'], ['/health-insurance/:p', { onRequestGet: health.state }, 'state'], ['/home-prices/:p', { onRequestGet: homePrices.state }, 'state'], ['/personal-loan-rates', { onRequestGet: loanRates.personal }], ['/auto-loan-rates', { onRequestGet: loanRates.auto }], ['/dividend/:p', { onRequestGet: dividends.company }, 'ticker'], ['/savings-rates', { onRequestGet: deposits.savings }],
  ['/insider-trading', insider], ['/insider-trading/:p', { onRequestGet: insider.company }, 'ticker'],
  ['/congress-trades', congress], ['/congress-trades/:p', { onRequestGet: congress.member }, 'slug'], ['/congress-trades/stock/:p', { onRequestGet: congress.stock }, 'ticker'],
  ['/13f', f13], ['/13f/:p', f13q, 'quarter'],
  ['/email/subscribe', emailSubscribe], ['/email/confirm', emailConfirm], ['/email/manage', emailManage], ['/email/unsubscribe', emailUnsub],
  ['/api/subscribe', apiSubscribe], ['/api/forecast', apiForecast],
  ['/api/today', apiToday], ['/api/live', apiLive], ['/api/cpi', apiCpi], ['/api/search', apiSearch], ['/api/companies', apiCompanies],
  ['/api/company/:p', apiCompany, 'ticker'], ['/api/etf/:p', apiEtf, 'ticker'],
  ['/api/investor/:p', apiInvestor, 'slug'], ['/api/series/:p', apiSeries, 'id'],
].map(([pattern, mod, param]) => {
  const parts = pattern.split('/');
  return { parts, mod, param };
});

function match(pathname) {
  const segs = pathname.split('/');
  for (const r of ROUTES) {
    if (r.parts.length !== segs.length) continue;
    let value = null;
    let ok = true;
    for (let i = 0; i < segs.length; i++) {
      if (r.parts[i] === ':p') {
        if (!segs[i]) { ok = false; break; }
        try { value = decodeURIComponent(segs[i]); } catch (err) { ok = false; break; }
      } else if (r.parts[i] !== segs[i]) { ok = false; break; }
    }
    if (ok) {
      if (Array.isArray(r.param)) {
        const vals = segs.filter((_, i) => r.parts[i] === ':p').map((v) => { try { return decodeURIComponent(v); } catch (err) { return v; } });
        return { mod: r.mod, params: Object.fromEntries(r.param.map((n, i) => [n, vals[i]])) };
      }
      return { mod: r.mod, params: r.param ? { [r.param]: value } : {} };
    }
  }
  return null;
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);

    // HTTPS only: Google picked http://econglance.com/ as the canonical home because plain
    // HTTP was served without a redirect.
    const plain = url.protocol === 'http:' || request.headers.get('x-forwarded-proto') === 'http' || /"scheme":"http"/.test(request.headers.get('cf-visitor') || '');
    if (plain && !/^(localhost|127\.0\.0\.1)(:|$)/.test(url.host)) {
      url.protocol = 'https:';
      return Response.redirect(url.toString(), 301);
    }

    // One host: send www. and the workers.dev address to the main domain once SITE_URL is set.
    if (env.SITE_URL) {
      const home = new URL(env.SITE_URL);
      if (url.host !== home.host && (url.host === 'www.' + home.host || url.host.endsWith('.workers.dev'))) {
        return Response.redirect(home.origin + url.pathname + url.search, 301);
      }
    }

    // One address per page: drop trailing slashes (/etfs/ -> /etfs).
    if (url.pathname.length > 1 && url.pathname.endsWith('/') && !url.pathname.startsWith('/login')) {
      url.pathname = url.pathname.replace(/\/+$/, '');
      return Response.redirect(url.toString(), 301);
    }

    const route = match(url.pathname);
    // Per-request view of env so data calls can refresh cached copies after the response is sent.
    const reqEnv = Object.create(env);
    reqEnv.__waitUntil = (p) => ctx.waitUntil(p);
    const context = {
      request,
      env: reqEnv,
      params: route ? route.params : {},
      waitUntil: (p) => ctx.waitUntil(p),
      next: async () => {
        if (!route) return new Response('Not found', { status: 404 });
        const m = request.method;
        const handler = m === 'GET' || m === 'HEAD' ? route.mod.onRequestGet : m === 'POST' ? route.mod.onRequestPost : null;
        if (!handler) {
          const allow = [route.mod.onRequestGet && 'GET, HEAD', route.mod.onRequestPost && 'POST'].filter(Boolean).join(', ');
          return new Response('Method not allowed', { status: 405, headers: { Allow: allow } });
        }
        const res = await handler(context);
        return m === 'HEAD' ? new Response(null, res) : res;
      },
    };
    // Edge cache for public pages: pages are the same for everyone (sign-in runs in the browser), so a cached
    // copy saves a Worker CPU run and the Supabase calls behind it (free-tier egress). Honors each page's max-age.
    // Browsers keep HTML only briefly, so a returning visitor sees updates soon; the edge copy keeps the page's own max-age.
    const forBrowser = (r) => {
      if (!/text\/html/.test(r.headers.get('Content-Type') || '')) return r;
      const out = new Response(r.body, r);
      out.headers.set('Cache-Control', 'public, max-age=60');
      return out;
    };
    const cacheable = (request.method === 'GET' || request.method === 'HEAD') && !url.pathname.startsWith('/api/')
      && !url.pathname.startsWith('/login') && !url.pathname.startsWith('/account') && typeof caches !== 'undefined';
    const cacheKey = cacheable ? new Request(url.toString(), { method: 'GET' }) : null;
    if (cacheable) {
      try {
        const hit = await caches.default.match(cacheKey);
        if (hit) { const out = forBrowser(hit); return request.method === 'HEAD' ? new Response(null, out) : out; }
      } catch (err) { /* cache unavailable: render normally */ }
    }
    try {
      const res = await middleware(context);
      if (cacheable && request.method === 'GET' && res.status === 200 && !res.headers.has('Set-Cookie')) {
        const m = /public,\s*max-age=(\d+)/.exec(res.headers.get('Cache-Control') || '');
        if (m && +m[1] > 0) {
          const copy = new Response(res.body, res);
          ctx.waitUntil(caches.default.put(cacheKey, copy.clone()).catch(() => {}));
          return forBrowser(copy);
        }
      }
      return res;
    } catch (err) {
      console.error(err && err.stack ? err.stack : err);
      if (url.pathname.startsWith('/api/')) {
        return new Response(JSON.stringify({ error: 'Something went wrong. Try again shortly.' }), { status: 500, headers: { 'Content-Type': 'application/json' } });
      }
      return html(page({ title: `Temporarily unavailable | ${SITE_NAME}`, description: '', noindex: true, path: '/500', body: '<h1>This page is temporarily unavailable</h1><p>Try again in a minute. Meanwhile, <a href="/">today’s markets</a> and <a href="/search">search</a> may still work.</p>' }), { status: 500, maxAge: 0 });
    }
  },

  // Crons (wrangler.jsonc): every 10 minutes send queued email; Mondays queue the weekly brief;
  // daily ping so the free Supabase project never counts as inactive and pauses.
  async scheduled(event, env, ctx) {
    // Forecast challenge: store official results soon after each release (never blocks the email jobs below).
    ctx.waitUntil(forecastTick(env, { daily: event.cron === '23 18 * * *' })
      .then((r) => r && console.log('forecast', JSON.stringify(r)))
      .catch((err) => console.error('forecast tick failed', err && err.message)));
    // Owner's alarm mail (site checks run in the database).
    if (event.cron === '*/10 * * * *') ctx.waitUntil(opsTick(env).then((r) => r && (r.sent || r.why) && console.log('ops', JSON.stringify(r))).catch((err) => console.error('ops failed', err && err.message)));
    if (event.cron === '*/10 * * * *') ctx.waitUntil(gscTick(env).then((r) => r && console.log('gsc', JSON.stringify(r))).catch((err) => console.error('gsc failed', err && err.message)));
    const job = async () => {
      if (event.cron === '23 18 * * *') {
        const r = await rpc(env, 'tt_etf_index');
        console.log('keep-alive ok', Array.isArray(r) ? r.length : r);
        return;
      }
      // Kit sends as broadcasts (free up to 10,000 subscribers); otherwise our own queue via Resend.
      if (kitReady(env)) {
        if (event.cron === '7 11 * * 1') console.log('kit weekly', JSON.stringify(await kitSendWeekly(env)));
        console.log('kit 13f', JSON.stringify(await kitSend13f(env)));
        const draft = await kitWeeklyDraft(env).catch((err) => ({ error: err && err.message }));
        if (draft) console.log('kit weekly draft', JSON.stringify(draft));
        const c = await kitCheck(env).catch((err) => ({ error: err && err.message }));
        if (c) console.log('kit check', JSON.stringify(c));
        return;
      }
      if (event.cron === '7 11 * * 1') console.log('weekly queued', await rpc(env, 'tt_queue_weekly'));
      console.log('outbox', JSON.stringify(await processOutbox(env, { max: 25 })));
    };
    ctx.waitUntil(job().catch((err) => console.error('cron failed', event.cron, err && err.message)));
  },
};
