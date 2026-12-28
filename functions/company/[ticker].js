import { rpc, escapeHtml as e } from '../_lib.js';
import { companyData } from '../_company_data.js';
import { foreignData, usdSentence } from '../_foreign.js';
import { secLink } from '../_search.js';
import { filingUrl } from '../earnings-calendar.js';
import { page, html, SITE_NAME } from '../_layout.js';
import { companyChart } from '../_partner.js';
import { indexable } from '../_indexable.js';
import { TICKER, companyName, money, moneyWords, pct, eps, dateText, fyName, renderFinancials, renderFund, companyLink, etfLink, etfName, investorLink, quarterName, changeCell } from '../_fin.js';

// GET /company/:ticker — annual financials from SEC filings (latest 5 years; all years with a free account).
export async function onRequestGet(context) {
  const { env, params, request } = context;
  const raw = String(params.ticker || '');
  const ticker = raw.toUpperCase();
  if (!TICKER.test(ticker)) return notFound(env, '');
  if (raw !== ticker) return Response.redirect(new URL(companyLink(ticker), request.url).toString(), 301);

  let d, owners = [], investors = [], insiders = null, earn = null;
  try {
    [d, owners, investors, insiders, earn] = await Promise.all([
      companyData(env, ticker, false).then((x) => x || foreignData(env, ticker)),
      rpc(env, 'tt_company_etfs', { p_ticker: ticker }).catch(() => []),
      rpc(env, 'tt_company_investors', { p_ticker: ticker }).catch(() => []),
      rpc(env, 'tt_insider_company', { p_ticker: ticker }).catch(() => null),
      rpc(env, 'tt_earnings_company', { p_ticker: ticker }).catch(() => null),
    ]);
  } catch (err) {
    return html(page({ title: SITE_NAME, description: '', body: '<p class="note">This page is temporarily unavailable.</p>' }), { status: 503, maxAge: 0 });
  }
  if (!d) return notFound(env, ticker);
  if (d.ticker !== ticker) return Response.redirect(new URL(companyLink(d.ticker), request.url).toString(), 301);

  const origin = new URL(request.url).origin;
  if (d.kind === 'fund') return fundPage(d, origin);
  const F = d.foreign;
  const name = F ? d.name : companyName(d.name);
  // Our formatters write "$"; foreign companies are shown in the currency they report in.
  const cur = (t) => (F ? String(t).split('$').join(F.symbol).replace(/(₩\d+)\.\d\d(?![\d.]|[TBMK]| (?:tr|b|m)illion)/g, '$1') : t);
  const s = d.summary || {};
  const fy = fyName(s.fy_end);
  const fin = renderFinancials(d);
  fin.html = F ? cur(fin.html).replace('At the reporting date closest to each calendar year-end.', 'At each fiscal year-end.') : fin.html;

  const lede = s.fy_end
    ? cur(F && s.revenue == null
      ? `${e(name)} reported net income of ${moneyWords(s.net_income)} for fiscal year ${e(fy.slice(2))} (ended ${e(dateText(s.fy_end))})` + (s.eps_diluted != null ? `, or ${eps(s.eps_diluted)} per diluted share` : '') + '.'
      : `${e(name)} reported revenue of ${moneyWords(s.revenue)} for fiscal year ${e(fy.slice(2))} (ended ${e(dateText(s.fy_end))})` +
      (s.revenue_growth != null ? `, ${+s.revenue_growth >= 0 ? 'up' : 'down'} ${Math.abs(+s.revenue_growth).toFixed(1)}% from a year earlier` : '') +
      `. Net income was ${moneyWords(s.net_income)}` + (s.net_margin != null ? `, a net margin of ${(+s.net_margin).toFixed(1)}%` : '') +
      (s.eps_diluted != null ? `, or ${eps(s.eps_diluted)} per diluted share` : '') + '.' +
      (s.revenue_rank ? ` That makes it No. ${s.revenue_rank} by revenue among the US-listed companies we track.` : '')) + (F ? usdSentence(d, dateText) : '')
    : `${e(name)} financial statements from SEC filings.`;

  const stats = [
    ['Revenue', money(s.revenue), s.revenue_growth != null ? `${pct(s.revenue_growth, { sign: true })} vs. prior year` : '', s.revenue_growth != null ? (+s.revenue_growth >= 0 ? 'up' : 'down') : ''],
    ['Net income', money(s.net_income), s.net_margin != null ? `${pct(s.net_margin)} margin` : '', ''],
    ['Diluted EPS', eps(s.eps_diluted), '', ''],
    ['Free cash flow', money(s.fcf), '', ''],
  ].filter((r) => !F || r[1] !== '—').map(([l, val, sub, cls]) => `<div class="stat"><div class="stat-label">${e(l)} (${e(fy)})</div><div class="stat-value">${e(cur(val))}</div>${sub ? `<div class="stat-sub ${cls}">${e(sub)}</div>` : ''}</div>`).join('');

  const tickers = (d.tickers || []).length > 1 ? ` · Also trades as ${(d.tickers || []).filter((t) => t !== d.ticker).map(e).join(', ')}` : '';
  const peers = (d.peers || []).map(([t, n]) => `<a href="${companyLink(t)}"><strong>${e(t)}</strong><span>${e(F ? n : companyName(n))}</span></a>`).join('');
  const more = (d.years_available || 0) > (d.annual || []).length;
  const ownerRows = (owners || []).map((o) => `<tr><td><a href="${etfLink(o.ticker)}"><strong>${e(o.ticker)}</strong></a> <span class="muted">${e(etfName(o.name))}</span></td><td class="num">${(+o.pct).toFixed(2)}%</td><td class="num">${e(money(o.value))}</td><td class="num muted">${e(o.rep_date || '')}</td></tr>`).join('');
  const invRows = (investors || []).map((m) => `<tr><td><a href="${investorLink(m.slug)}"><strong>${e(m.person || m.display_name)}</strong></a> <span class="muted">${e(m.display_name)}</span></td><td class="num">${e(money(m.value))}</td><td class="num">${m.pct != null ? (+m.pct).toFixed(2) + '%' : '—'}</td><td>${changeCell(m)}</td><td class="num muted">${e(quarterName(m.period))}</td></tr>`).join('');
  const investorsHtml = invRows ? `<h2 id="investors">Famous investors who own ${e(d.ticker)}</h2><div class="table-wrap"><table><thead><tr><th>Investor</th><th class="num">Value</th><th class="num">% of their portfolio</th><th>Last quarter</th><th class="num">As of</th></tr></thead><tbody>${invRows}</tbody></table></div><p class="note">From 13F filings. <a href="/investors">See all tracked investors</a>.</p>` : '';
  const ownersHtml = ownerRows ? `<h2 id="etfs">ETFs that hold ${e(name)}</h2><p class="note">Funds with the largest share of their assets in ${e(d.ticker)}, among the ${'300'} biggest ETFs.</p><div class="table-wrap"><table><thead><tr><th>ETF</th><th class="num">% of fund</th><th class="num">Value held</th><th class="num">As of</th></tr></thead><tbody>${ownerRows}</tbody></table></div>` : '';
  const secUrl = F ? secLink(d.cik) : `https://www.sec.gov/cgi-bin/browse-edgar?action=getcompany&CIK=${d.cik}&type=10-K&dateb=&owner=include&count=40`;

  const body = `
<p class="crumbs"><a href="/companies">Companies</a> · ${F ? '<a href="/companies#foreign">Foreign companies</a>' : e(d.exchange || '')} ${tickers}</p>
<h1>${e(name)} (${e(d.ticker)}) financials</h1>
<p class="lede">${lede}</p>
<div class="stat-row">${stats}</div>

<section class="chart-box" id="fin-chart" data-cur="${e(F ? F.symbol : '$')}" data-chart='${e(JSON.stringify(fin.chart))}' aria-label="Revenue and net income by fiscal year">
  <div class="legend"><span><i style="background:var(--accent)"></i>Revenue</span><span><i style="background:var(--c2)"></i>Net income</span></div>
  <div class="chart"></div>
</section>
${more ? `<p class="login-hint" id="fin-more"><button type="button" class="link-btn" id="fin-all">Show all ${d.years_available} years</button> — free with an account. <a href="/login">Sign in</a></p>` : ''}

${indexable(`/company/${d.ticker}`) ? companyChart(d.ticker, d.exchange) : ''}
<div id="fin-tables" data-ticker="${e(d.ticker)}">${fin.html}</div>
${earningsBlock(earn, companyName(d.name))}
${investorsHtml}
${insiderBlock(insiders, d.ticker, companyName(d.name))}
${ownersHtml}
${peers ? `<h2>${F ? 'Other foreign companies' : 'Companies of similar size'}</h2><div class="cards-link small">${peers}</div>` : ''}

<section>
  <h2>About this data</h2>
  ${F ? `<p class="note">${e(name)} files annual reports with the SEC as a foreign company (Form 20-F or 40-F). Figures are in ${e(F.words)} under ${e(F.basis)}, so they are left out of our dollar rankings. Earnings per share are per ordinary share; one US-listed share (ADR) can stand for a different number of them.</p>` : ''}
  <p class="note">Figures are as reported by ${e(name)} in its filings with the U.S. Securities and Exchange Commission (XBRL financial data), not adjusted or “non-GAAP” numbers.${d.splits ? ' The one change we make: per-share figures and share counts from before a stock split are restated to today’s shares.' : ''} Fiscal years are named by the calendar year in which they end. ${F ? '' : 'Banks’ revenue is net interest income plus noninterest income when the company does not report a total. '}<a href="${e(secUrl)}" rel="nofollow noopener" target="_blank">View ${e(d.ticker)} filings on SEC EDGAR</a>. For information only — not investment advice.</p>
</section>`;

  const title = `${name} (${d.ticker}) Revenue, Net Income & Financials ${fy ? fy.slice(2) : ''} | ${SITE_NAME}`.replace('  ', ' ');
  const description = s.fy_end
    ? cur(`${name} ${s.revenue == null && F ? '' : `revenue was ${moneyWords(s.revenue)} and `}net income ${s.revenue == null && F ? 'was ' : ''}${moneyWords(s.net_income)} in fiscal ${fy.slice(2)}. Income statement, cash flow and balance sheet from SEC filings.`)
    : `${name} (${d.ticker}) income statement, cash flow and balance sheet from SEC filings.`;

  return html(page({
    title, description, canonical: `${origin}${companyLink(d.ticker)}`, body,
    scripts: '<script src="/company.js?v=2" defer></script>',
  }), { maxAge: 3600 });
}

function fundPage(d, origin) {
  const name = companyName(d.name);
  const s = d.summary || {};
  const fin = renderFund(d);
  const h0 = ((d.holdings || [])[0] || {}).vals || {};
  const asOf = dateText(s.latest_assets_date);
  const lede = `${e(name)} is an exchange-traded trust. It held ${moneyWords(s.latest_assets)} of assets as of ${e(asOf)}` +
    (h0.crypto_units != null ? `, or ${Math.round(h0.crypto_units).toLocaleString('en-US')} coins` : '') +
    (h0.nav_per_share != null ? `, with a net asset value of $${(+h0.nav_per_share).toFixed(2)} per share` : '') + '.' +
    (s.net_income != null ? ` In ${e(String(s.fy_end || '').slice(0, 4))} it reported a net ${+s.net_income >= 0 ? 'gain' : 'loss'} of ${moneyWords(Math.abs(+s.net_income))}.` : '');
  const stats = [
    ['Value of holdings', money(s.latest_assets), asOf],
    ['NAV per share', h0.nav_per_share != null ? '$' + (+h0.nav_per_share).toFixed(2) : '—', asOf],
    ...(h0.crypto_units != null ? [['Coins held', Math.round(h0.crypto_units).toLocaleString('en-US'), asOf]] : []),
    ['Net gain (loss)', money(s.net_income), s.fy_end ? String(s.fy_end).slice(0, 4) : ''],
  ].map(([l, v, sub]) => `<div class="stat"><div class="stat-label">${e(l)}</div><div class="stat-value">${e(v)}</div>${sub ? `<div class="stat-sub">${e(sub)}</div>` : ''}</div>`).join('');
  const peers = (d.peers || []).map(([t, n]) => `<a href="${companyLink(t)}"><strong>${e(t)}</strong><span>${e(companyName(n))}</span></a>`).join('');
  const secUrl = `https://www.sec.gov/cgi-bin/browse-edgar?action=getcompany&CIK=${d.cik}&type=10-&dateb=&owner=include&count=40`;
  const body = `
<p class="crumbs"><a href="/companies">Companies</a> · <a href="/rankings/fund-assets">Gold &amp; crypto ETFs</a> · ${e(d.exchange || '')}</p>
<h1>${e(name)} (${e(d.ticker)}): holdings &amp; NAV</h1>
<p class="lede">${lede}</p>
<div class="stat-row">${stats}</div>
<section class="chart-box" id="fin-chart" data-chart='${e(JSON.stringify(fin.chart))}' aria-label="Value of holdings over time">
  <div class="legend"><span><i style="background:var(--accent)"></i>Value of holdings</span></div>
  <div class="chart"></div>
</section>
<p class="login-hint" id="fin-more"><button type="button" class="link-btn" id="fin-all">Show full history</button> — free with an account. <a href="/login">Sign in</a></p>
<div id="fin-tables" data-ticker="${e(d.ticker)}">${fin.html}</div>
${peers ? `<h2>Similar-size ETFs</h2><div class="cards-link small">${peers}</div>` : ''}
<section>
  <h2>About this data</h2>
  <p class="note">From the trust’s quarterly and annual reports filed with the SEC. Values are at each quarter-end, not live prices. <a href="${e(secUrl)}" rel="nofollow noopener" target="_blank">View ${e(d.ticker)} filings on SEC EDGAR</a>. For information only — not investment advice.</p>
</section>`;
  return html(page({
    title: `${name} (${d.ticker}) Holdings, NAV & Assets | ${SITE_NAME}`,
    description: `${name} held ${moneyWords(s.latest_assets)} as of ${asOf}. Holdings, NAV per share and yearly gains from SEC filings.`,
    canonical: `${origin}${companyLink(d.ticker)}`, body,
    scripts: '<script src="/company.js?v=2" defer></script>',
  }), { maxAge: 3600 });
}

async function notFound(env, ticker) {
  const found = ticker ? ((await rpc(env, 'tt_company_lookup', { p_q: ticker }).catch(() => null)) || []).find((r) => r.ticker === ticker) : null;
  const body = found
    ? `<h1>${e(companyName(found.name))} (${e(ticker)})</h1><p>We don’t have a financials page for this company yet. Its annual and quarterly reports are on the SEC’s website.</p><p><a href="${e(secLink(found.cik))}" rel="noopener">Open ${e(ticker)} filings on SEC.gov</a></p><p><a href="/companies">See the companies we cover</a></p>`
    : '<h1>Company not found</h1><p>We cover about 1,800 US-listed companies with at least $1 billion in revenue, and about 50 well-known foreign ones. <a href="/companies">Search companies</a></p>';
  return new Response(page({ title: `Company not found | ${SITE_NAME}`, description: '', noindex: true, body }), { status: 404, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'public, max-age=300' } });
}

function insiderBlock(x, t, name) {
  if (!x) return '';
  const y = (x.summary || {})['365'] || {};
  const recent = (x.trades || []).slice(0, 5).map((r) => `<li>${r.code === 'P' ? 'Bought' : 'Sold'} ${e(money(r.value))} — ${e(r.role || 'Insider')}, ${e(r.filed)}</li>`).join('');
  return `<h2 id="insiders">Insider trading at ${e(name)}</h2>
<p>In the past 12 months insiders bought ${e(money(y.buy_value || 0))} and sold ${e(money(y.sell_value || 0))} of ${e(t)} on the open market.</p>
${recent ? `<ul class="plain">${recent}</ul>` : ''}
<p class="note"><a href="/insider-trading/${encodeURIComponent(t)}">All ${e(t)} insider trades</a> · From SEC Form 4.</p>`;
}

function earningsBlock(x, name) {
  if (!x || !x.last) return '';
  const fmt = (iso) => new Date(iso + 'T12:00:00Z').toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
  const past = (x.history || []).slice(0, 4).map((h) => `<a href="${e(filingUrl(x.cik, h.accn))}" rel="nofollow noopener">${e(fmt(h.filed))}</a>`).join(' · ');
  return `<h2 id="earnings">Earnings dates</h2>
<p>${e(name)} last reported results on ${e(fmt(x.last))}.${x.next ? ` Based on its past schedule, the next report is expected around <strong>${e(fmt(x.next))}</strong>.` : ''}</p>
<p class="note">Earlier reports: ${past}. <a href="/earnings-calendar">Earnings calendar</a>${x.dividend && x.ticker ? ` · <a href="/dividend/${encodeURIComponent(x.ticker)}">Dividend history</a>` : ''}</p>`;
}
