// /playbooks/graham-stock-screen — Benjamin Graham's company tests applied to SEC data.
// Inputs come from fin/graham.json in R2 (scripts/financials.py, graham_rows); thresholds live here.
import { rpc, escapeHtml as e } from './_lib.js';
import { page, html, SITE_NAME } from './_layout.js';
import { TICKER, companyName, companyLink, money } from './_fin.js';

const CPI_1972 = 41.2; // CPI-U, January 1972 (seasonally adjusted, 1982-84 = 100)
const mean = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length;
const has = (v) => v !== null && v !== undefined;
const usd = (v) => (has(v) ? `$${(+v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : '—');
const x1 = (v) => (has(v) ? `${v.toFixed(1)}` : '—');
const x2 = (v) => (has(v) ? `${v.toFixed(2)}` : '—');
const day = (d) => new Date(d + 'T12:00:00Z').toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' });

// One company's tests. r: row object, px: share price or null, minSales: size cut-off in dollars.
export function evaluate(r, px, minSales) {
  const eps = r.eps || [], full = eps.length === 10 && eps.every(has);
  const wc = has(r.ca) && has(r.cl) ? r.ca - r.cl : null;
  const cr = has(r.ca) && r.cl > 0 ? r.ca / r.cl : null;
  const ltd = has(r.ltd) ? r.ltd : null;
  // If long-term debt is not reported, everything owed beyond a year is an upper limit for it.
  const beyond = has(r.liab) && has(r.cl) ? r.liab - r.cl : null;
  const debt = has(ltd) ? ltd : beyond, unsure = !has(ltd) && !(has(beyond) && beyond <= wc);
  const last3 = eps.slice(-3), eps3 = last3.length === 3 && last3.every(has) ? mean(last3) : null;
  const first3 = full ? mean(eps.slice(0, 3)) : null;
  const growth = first3 > 0 && has(eps3) ? (eps3 / first3 - 1) * 100 : null;
  const deficits = eps.filter((v) => has(v) && v <= 0).length;
  const bvps = r.equity > 0 && r.shares > 0 ? r.equity / r.shares : null;
  const fyYear = +String(r.fy).slice(2, 6);
  const paying = r.div_streak > 0 && r.div_last >= fyYear - 1;
  const fin = !has(cr); // banks, insurers and others that do not report current assets
  const t = {
    size: r.revenue >= minSales,
    finance: fin ? null : cr < 2 || wc <= 0 || (has(debt) && debt > wc && !unsure) ? false : unsure ? null : true,
    stable: full ? deficits === 0 : null,
    dividend: paying && r.div_streak >= 10,
    growth: has(growth) ? growth >= 33.3 : full ? false : null,
  };
  const quality = Object.values(t).every((v) => v === true);
  // Highest price that satisfies both price rules: 15 x average earnings, and P/E x P/B no more than 22.5.
  const cap = eps3 > 0 && bvps > 0 ? Math.min(15 * eps3, Math.sqrt(22.5 * eps3 * bvps)) : null;
  const pe = px > 0 && eps3 > 0 ? px / eps3 : null, pb = px > 0 && bvps > 0 ? px / bvps : null;
  const odd = (pe !== null && pe < 4) || (pb !== null && pb < 0.1); // usually a split after the last annual report, or another share class
  const cheap = cap !== null && px > 0 && !odd ? px <= cap : null;
  const ncav = has(r.ca) && has(r.liab) && r.shares > 0 ? (r.ca - r.liab) / r.shares : null;
  const e5 = eps.slice(-5);
  const enter = !fin && cr >= 1.5 && wc > 0 && has(debt) && debt <= 1.1 * wc && e5.every(has) && e5.every((v) => v > 0) && paying && e5[4] > e5[0]
    && px > 0 && !odd && e5[4] > 0 && px / e5[4] <= 10 && pb !== null && pb <= 1.2;
  return { t, quality, cr, wc, ltd, eps3, first3, growth, deficits, full, bvps, cap, pe, pb, odd, cheap, ncav, enter, fin, paying };
}

const mark = (v) => (v === true ? '<span class="pill up">Pass</span>' : v === false ? '<span class="pill down">Fail</span>' : '<span class="pill flat">No data</span>');

export async function grahamScreen(env, url) {
  const origin = url.origin;
  let data = null, px = {}, period = null, cpi = null;
  try {
    const [obj, p, c] = await Promise.all([
      env.FIN && env.FIN.get ? env.FIN.get('fin/graham.json').then((o) => (o ? o.json() : null)) : null,
      rpc(env, 'tt_13f_prices').catch(() => null),
      rpc(env, 'tt_obs', { p_ids: ['CPIAUCSL'], p_start: new Date(Date.now() - 200 * 864e5).toISOString().slice(0, 10), p_monthly: true }).catch(() => ({})),
    ]);
    data = obj;
    if (p) { px = p.px || {}; period = p.period; }
    const pts = (c && c.CPIAUCSL) || []; cpi = pts.length ? +pts[pts.length - 1][1] : null;
  } catch (err) { data = null; }
  if (!data || !Array.isArray(data.rows)) return html(page({ title: `Graham stock screen | ${SITE_NAME}`, description: '', body: '<h1>The Graham stock screen</h1><p class="note">Data is temporarily unavailable.</p>' }), { status: 503, maxAge: 0 });

  const minSales = 1e8 * ((cpi || 330) / CPI_1972);
  const sizeText = `$${Math.round(minSales / 1e6 / 10) * 10} million`;
  const rows = data.rows.map((a) => { const r = Object.fromEntries(data.cols.map((k, i) => [k, a[i]])); r.px = has(px[r.cik]) ? +px[r.cik] : null; r.x = evaluate(r, r.px, minSales); return r; });
  const n = rows.length, cnt = (f) => rows.filter(f).length;
  const quality = rows.filter((r) => r.x.quality);
  const all7 = quality.filter((r) => r.x.cheap === true);
  const enter = rows.filter((r) => r.x.enter && !r.x.quality).sort((a, b) => a.x.pb - b.x.pb);
  const nets = rows.filter((r) => r.x.ncav > 0 && r.px > 0 && r.px < r.x.ncav && r.eps[9] > 0 && !r.x.odd).sort((a, b) => a.px / a.x.ncav - b.px / b.x.ncav);
  const pday = period ? day(period) : 'the latest quarter-end';

  // Company checker
  const raw = (url.searchParams.get('t') || '').trim().toUpperCase().slice(0, 12);
  let check = '';
  if (raw) {
    const r = TICKER.test(raw) ? rows.find((q) => q.ticker === raw) : null;
    if (!r) check = `<div class="panel"><p>We could not find annual figures for “${e(raw)}”. The screen covers about ${n.toLocaleString('en-US')} US-listed companies that file 10-K reports.</p></div>`;
    else {
      const x = r.x, passed = Object.values(x.t).filter((v) => v === true).length;
      const line = (name, rule, got, v) => `<tr><th scope="row">${name}<div class="muted small">${rule}</div></th><td>${got}</td><td>${mark(v)}</td></tr>`;
      check = `<div class="panel" id="result"><h2><a href="${companyLink(r.ticker)}">${e(companyName(r.name))} (${e(r.ticker)})</a></h2>
<p><strong>Passes ${passed} of the 5 quality tests.</strong> ${x.cap ? `On its last three years of earnings and its book value, the most Graham’s rules would pay is <strong>${usd(x.cap)}</strong> a share.` : 'His price rules cannot be applied, because average earnings or book value is not positive or not available.'}</p>
<div class="table-wrap"><table class="playbook"><thead><tr><th>Test</th><th>${e(r.ticker)}</th><th>Result</th></tr></thead><tbody>
${line('1. Large enough', `Sales of at least ${sizeText} ($100 million in 1972 dollars)`, money(r.revenue), x.t.size)}
${line('2. Strong finances', 'Current assets at least twice current liabilities; long-term debt no more than working capital', x.fin ? 'Does not report current assets (typical for banks and insurers)' : `${x2(x.cr)} to 1; long-term debt ${has(r.ltd) ? money(r.ltd) : 'not reported separately'} vs. working capital ${money(x.wc)}`, x.t.finance)}
${line('3. Steady profits', 'A profit in each of the last 10 years', x.full ? (x.deficits ? `${x.deficits} losing year${x.deficits > 1 ? 's' : ''}` : 'No losing years') : 'Fewer than 10 years of data', x.t.stable)}
${line('4. Dividend record', '10 straight years (he asked for 20; our SEC data starts around 2012)', r.div_streak ? `${r.div_streak} year${r.div_streak > 1 ? 's' : ''} in our data` : 'None found', x.t.dividend)}
${line('5. Earnings growth', 'Per-share earnings up at least a third over 10 years, comparing three-year averages', has(x.growth) ? `${x.growth >= 0 ? '+' : ''}${x.growth.toFixed(0)}%` : '—', x.t.growth)}
${line('6. Price vs. earnings', 'No more than 15 times three-year average earnings', x.odd ? 'Share price and earnings are on different share bases' : has(x.pe) ? `${x1(x.pe)} times at ${usd(r.px)}` : 'No price available', x.odd || !has(x.pe) ? null : x.pe <= 15)}
${line('7. Price vs. assets', 'No more than 1.5 times book value, or P/E times P/B up to 22.5', x.odd ? '—' : has(x.pb) ? `${x2(x.pb)} times book` : '—', x.odd || !has(x.pb) ? null : x.pb <= 1.5 || (has(x.pe) && x.pe * x.pb <= 22.5))}
</tbody></table></div>
${x.cap ? `<form class="controls" data-graham data-eps="${x.eps3}" data-bv="${x.bvps}" data-cap="${x.cap}"><label>Price today $ <input type="number" step="0.01" min="0" inputmode="decimal" name="price" value="${has(r.px) && !x.odd ? r.px : ''}"></label><output aria-live="polite"></output></form>` : ''}
<p class="note">Average earnings ${usd(x.eps3)} a share (last three fiscal years, through ${e(String(r.fy).slice(2))}); book value ${usd(x.bvps)} a share${r.bs_date ? ` (${e(day(r.bs_date))})` : ''}. The price shown is from ${e(pday)}, implied by 13F filings; enter today’s price for a current answer.</p></div>`;
    }
  }

  const list = (rs, cols) => rs.map((r) => `<tr><td><a href="${companyLink(r.ticker)}"><strong>${e(r.ticker)}</strong></a> <span class="muted">${e(companyName(r.name))}</span></td>${cols.map((c) => `<td class="num">${c(r)}</td>`).join('')}</tr>`).join('');
  const sorted = [...quality].sort((a, b) => ((a.px && a.x.cap && !a.x.odd ? a.px / a.x.cap : 99) - (b.px && b.x.cap && !b.x.odd ? b.px / b.x.cap : 99)));
  const ratio = (r) => (r.px && r.x.cap && !r.x.odd ? `<span class="${r.px <= r.x.cap ? 'up' : 'down'}">${Math.round(r.px / r.x.cap * 100)}%</span>` : '—');
  const steps = [
    [`Sales of at least ${sizeText}`, 'Small firms get hit harder by bad luck. He set $100 million in 1972; we adjust it for inflation.', cnt((r) => r.x.t.size)],
    ['Current assets at least twice current liabilities, and long-term debt within working capital', 'A company this liquid can ride out a bad stretch without asking a bank for help.', cnt((r) => r.x.t.finance === true)],
    ['A profit in every one of the last 10 years', 'Ten years usually includes at least one recession or industry slump.', cnt((r) => r.x.t.stable === true)],
    ['Dividends paid without a break', 'He wanted 20 years. Digital SEC data does not go back that far, so we require 10.', cnt((r) => r.x.t.dividend)],
    ['Per-share earnings up by at least a third in 10 years', 'A low bar on purpose, about 3% a year. It weeds out companies going backwards.', cnt((r) => r.x.t.growth === true)],
    ['Price no more than 15 times three-year average earnings', 'Averaging stops one lucky year from flattering the price.', cnt((r) => r.x.pe !== null && !r.x.odd && r.x.pe <= 15)],
    ['Price no more than 1.5 times book value', 'A lower P/E can offset a higher price-to-book, as long as the two multiplied stay at or under 22.5.', cnt((r) => r.x.pb !== null && !r.x.odd && (r.x.pb <= 1.5 || (r.x.pe !== null && r.x.pe * r.x.pb <= 22.5)))],
  ];
  const faq = [
    ['What is the highest price shown for each company?', 'It is the largest share price that satisfies both of Graham’s price rules at once: 15 times average earnings of the last three years, and a P/E times P/B product of no more than 22.5. The second part is often called the Graham number.'],
    ['Why do so few companies pass?', `Graham’s limits were strict even in 1970, when only five of the 30 Dow stocks met all seven. Many strong companies today also run with little working capital on purpose, which fails the two-to-one test, and most sell far above 1.5 times book value.`],
    ['Does passing mean a stock is a good buy?', 'No. The tests remove weak or expensive companies; they do not predict returns. Graham expected some picks to disappoint and wanted 10 to 30 different holdings so that no single mistake would matter much.'],
    ['Why are banks and utilities missing?', 'Banks and insurers do not report current assets, so the financial-strength test cannot be run. Graham exempted utilities from the current-ratio test and used other standards for them; this screen does not, so most utilities fail it.'],
  ];
  const ld = { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) };

  const body = `<p class="crumbs"><a href="/playbooks">Investor playbooks</a> · Benjamin Graham</p>
<h1>The Graham stock screen: ${quality.length} companies pass his quality tests, ${all7.length || 'none'} ${all7.length === 1 ? 'passes' : 'pass'} on price too</h1>
<p class="lede">In The Intelligent Investor, Benjamin Graham gave cautious investors seven tests to run before buying a stock: five about the business and two about the price. We run them on ${n.toLocaleString('en-US')} US companies using their SEC filings.</p>
<p class="note">The method, explained: <a href="/analysis/graham-seven-stock-tests">Graham’s seven stock tests</a>. For the market as a whole, see the <a href="/playbooks/graham-market-check">Graham market check</a>. To see how much of a price rests on past earnings, try the <a href="/playbooks/graham-dodd-stock-test">Graham and Dodd stock test</a>.</p>
<form class="controls" method="get" action="/playbooks/graham-stock-screen#result"><label>Check a company <input type="text" name="t" value="${e(raw)}" placeholder="Ticker, e.g. KO" autocomplete="off" maxlength="12" required></label><button type="submit" class="btn">Run the tests</button></form>
${check}
<h2 id="tests">The seven tests and how many companies pass each</h2>
<div class="table-wrap"><table class="playbook"><thead><tr><th>Test</th><th class="num">Pass</th></tr></thead><tbody>${steps.map(([a, b, c], i) => `<tr><th scope="row">${i + 1}. ${e(a)}<div class="muted small">${e(b)}</div></th><td class="num"><strong>${c.toLocaleString('en-US')}</strong><div class="muted small">of ${n.toLocaleString('en-US')}</div></td></tr>`).join('')}</tbody></table></div>
<h2 id="list">Companies that pass all five quality tests</h2>
<p class="note">Sorted from cheapest to most expensive against Graham’s limit. A figure of 100% or less means the ${e(pday)} price was within his rules. Prices are implied by 13F filings and are not current; use the checker above with today’s price.</p>
<div class="table-wrap"><table><thead><tr><th>Company</th><th class="num">Current ratio</th><th class="num">10-year EPS growth</th><th class="num">3-year avg. EPS</th><th class="num">Highest price he would pay</th><th class="num">Price, ${e(period || '')}</th><th class="num">Price vs. limit</th></tr></thead><tbody>${list(sorted, [(r) => x1(r.x.cr), (r) => `+${r.x.growth.toFixed(0)}%`, (r) => usd(r.x.eps3), (r) => `<strong>${usd(r.x.cap)}</strong>`, (r) => (r.px && !r.x.odd ? usd(r.px) : '—'), ratio])}</tbody></table></div>
<h2 id="enterprising">The looser list for active investors</h2>
<p>For readers willing to do more work, Graham relaxed the tests and accepted smaller companies: current assets at least 1.5 times current liabilities, debt within 110% of working capital, no loss in five years, some dividend, earnings higher than four years earlier, and a price under 10 times earnings and 1.2 times book value (he used tangible book value; we use total book value, which is more lenient). ${enter.length ? `${enter.length} companies met them at ${e(pday)} prices.` : `No company we track met all of them at ${e(pday)} prices.`}</p>
${enter.length ? `<div class="table-wrap"><table><thead><tr><th>Company</th><th class="num">Sales</th><th class="num">Current ratio</th><th class="num">Price / latest EPS</th><th class="num">Price / book</th></tr></thead><tbody>${list(enter.slice(0, 40), [(r) => money(r.revenue), (r) => x1(r.x.cr), (r) => x1(r.px / r.eps[9]), (r) => x2(r.x.pb)])}</tbody></table></div>` : ''}
<h2 id="net-nets">Selling for less than working capital</h2>
<p>Graham’s favorite bargain was a profitable company priced below its current assets minus everything it owes, so the buyer pays nothing for buildings, equipment or brand. He aimed to pay two thirds of that figure or less, and to own many at once. ${nets.length ? `${nets.length} profitable ${nets.length === 1 ? 'company' : 'companies'} in our data sold below it at ${e(pday)}.` : `No profitable company in our data sold below it at ${e(pday)}, much as he found in the expensive markets of the 1960s.`}</p>
${nets.length ? `<div class="table-wrap"><table><thead><tr><th>Company</th><th class="num">Net current assets per share</th><th class="num">Price</th><th class="num">Price / net current assets</th></tr></thead><tbody>${list(nets.slice(0, 30), [(r) => usd(r.x.ncav), (r) => usd(r.px), (r) => `${Math.round(r.px / r.x.ncav * 100)}%`])}</tbody></table></div>` : ''}
<h2 id="mix">How much to hold in stocks at all</h2>
<p>Graham’s starting point was half stocks, half high-quality bonds, moved back into line whenever the split drifted by about five points, and never outside 25% to 75%.</p>
<form class="controls" data-graham-mix><label>Stocks $ <input type="number" name="s" min="0" step="100" value="60000"></label><label>Bonds and cash $ <input type="number" name="b" min="0" step="100" value="40000"></label><label>Target in stocks <select name="t"><option>25</option><option>40</option><option selected>50</option><option>60</option><option>75</option></select>%</label><output aria-live="polite"></output></form>
<h2 id="faq">Questions</h2>
<div class="faq">${faq.map(([q, a]) => `<h3>${e(q)}</h3><p>${e(a)}</p>`).join('')}</div>
<h2>How we calculate it</h2>
<p class="note">Annual and balance-sheet figures come from company XBRL filings with the SEC (frames API), rebuilt daily; last built ${e(data.built || '')}. Earnings are diluted earnings per share; earlier years are restated for stock splits we detect from share counts and the latest quarter, so a few companies may be misread. Book value is shareholders’ equity divided by diluted shares and includes goodwill. If a company does not report long-term debt separately, we use everything it owes beyond a year as an upper limit; if that is more than its working capital, the test is marked “No data.” Prices are the median value per share in 13F filings for ${e(pday)}. This page applies ideas from The Intelligent Investor (Benjamin Graham, revised edition 1973) in our own words and is not affiliated with the book’s publisher or Graham’s estate. A screen is a starting point for research, not a recommendation to buy or sell. Not investment advice.</p>`;
  return html(page({
    title: `Benjamin Graham Stock Screen: Companies That Pass His 7 Tests | ${SITE_NAME}`,
    description: `Benjamin Graham’s seven tests from The Intelligent Investor, run on ${n.toLocaleString('en-US')} US companies. ${quality.length} pass the quality tests; see the highest price his rules allow for each, or check any ticker.`,
    canonical: `${origin}/playbooks/graham-stock-screen`, body, jsonld: ld,
    crumbs: [['Home', '/'], ['Investor playbooks', '/playbooks'], ['Graham stock screen', '/playbooks/graham-stock-screen']],
    scripts: '<script src="/graham.js" defer></script>',
  }), { maxAge: 3600 });
}
