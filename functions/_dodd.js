// /playbooks/graham-dodd-stock-test — Benjamin Graham and David Dodd, Security Analysis (second edition, 1940):
// is the record steady, is the debt safe, and how much of the price rests on earnings already made?
// Company figures: fin/dodd.json in R2 (scripts/financials.py, book_rows). Thresholds live here.
import { rpc, escapeHtml as e } from './_lib.js';
import { TICKER, companyName } from './_fin.js';
import { has, p0, p1, usd, mil, n0, num, pill, day, nameLink, coCell, missing, unavailable, bookPage, faqHtml, source } from './_books.js';
import { TOP, REPAY, fairMultiple, shrunk, SRC, twins, testShort } from './_modern.js';

const PATH = '/playbooks/graham-dodd-stock-test';
const BOOK = '<a href="https://www.mheducation.com/highered/mhp/product/security-analysis-sixth-edition-foreword-warren-buffett.html" rel="noopener">Security Analysis</a>, by Benjamin Graham and David L. Dodd (McGraw-Hill; the sixth edition of 2009 reprints the 1940 text)';
const CAP = 20, OLD_CAP = 16, TYPICAL = 12.5; // times average earnings: the most the 1940 and the 1934 edition allow, and what suits a company with ordinary prospects
const set = (s) => new Set(s.split(' '));
const UTILITY = set('NEE DUK SO D AEP EXC SRE XEL PEG ED WEC EIX ES DTE PPL FE AEE ETR CMS CNP NI LNT EVRG ATO PNW OGE IDA POR NWE BKH AVA MGEE OTTR NJR SR SWX NFG OGS NWN UGI AWK WTRG CWT AWR HTO MSEX YORW PCG TXNM HE ALE UTL CPK AES NWEC');
const RAIL = set('UNP CSX NSC');
const STORE = set('WMT TGT COST KR HD LOW TJX ROST BURL DG DLTR FIVE BBY M KSS DDS GAP ANF AEO URBN ULTA SFM ACI CVS ORLY AZO AAP TSCO BJ OLLI WSM RH DKS ASO FL BOOT BKE GCO SIG PSMT CASY MUSA GME VSCO BBWI WMK IMKTA VLGEA SVV PLCE CATO CTRN SCVL DBI HIBB ODP FND LL AN KMX PAG LAD ABG GPI SAH');
const mean = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length;
const x1 = (v) => (has(v) ? (Math.abs(v) >= 99.5 ? '100+' : v.toFixed(1)) : '—');
const times = (v) => (has(v) ? `${v < 0 ? 'below zero' : `${x1(v)} times`}` : 'not reported');
const TESTED = '<a href="/playbooks/graham-stock-screen">Graham stock screen</a>';

// Cover the book asks for, on average: 3 for industry, 2 for railroads and store chains, 1.75 for utilities.
const needed = (t) => (UTILITY.has(t) ? 1.75 : RAIL.has(t) || STORE.has(t) ? 2 : 3);

// kind: pass | price | debt | record | fin | short | open (a figure is missing)
export function doddTest(r) {
  const s = r.eps || [], full = s.length >= 7 && s.every(has), x = { need: needed(r.ticker) };
  if (full) {
    x.avg = mean(s); x.avg3 = mean(s.slice(-3)); x.last = s[s.length - 1];
    // a year with next to no profit (under a tenth of the average, and down from the year before) counts as a losing one
    x.loss = s.filter((v, i) => v <= 0 || (i > 0 && v < 0.1 * x.avg && v < s[i - 1])).length;
    x.drops = s.slice(1).filter((v, i) => s[i] > 0 && v < s[i] * (2 / 3)).length;
    x.trend = x.avg3 > 1.1 * x.avg ? 'up' : x.avg3 < 0.9 * x.avg ? 'down' : 'flat';
    x.ep = x.trend === 'flat' ? x.avg : Math.min(x.last, x.avg3); // never more than it has already earned in ordinary years
    if (x.ep >= 0.1) x.ep = Math.round(x.ep * 100) / 100; // the same figure the form below the result starts from
    x.steady = x.loss === 0 && x.drops <= 2;
  }
  x.cover = has(r.covl) ? r.covl : r.cov;
  const noDebt = !has(x.cover) && r.ltd === 0, mv = r.px ? r.px * r.sh : null;
  x.debt = r.fin ? null : noDebt ? true : has(x.cover) ? x.cover >= x.need : null;
  if (x.debt && mv && r.ltd > mv * (UTILITY.has(r.ticker) ? 2 : 1)) { x.debt = false; x.thin = true; }
  x.noDebt = noDebt; x.mv = mv;
  x.max = x.steady && x.ep > 0 ? CAP * x.ep : null;
  x.mult = r.px && x.ep > 0 ? r.px / x.ep : null;
  x.price = x.max && r.px ? r.px <= x.max : null;
  x.hope = x.max && r.px ? Math.max(0, 1 - x.max / r.px) * 100 : null;
  x.kind = !full ? 'short' : !x.steady ? 'record' : r.fin ? 'fin' : x.debt === false ? 'debt' : x.debt === null || x.price === null ? 'open' : x.price ? 'pass' : 'price';
  return x;
}

// Today's version of the debt and price tests. Cover: Graham's own later minimums (The Intelligent Investor, 1973, table 11-1, after tax).
const needNow = (t) => (UTILITY.has(t) ? 2.65 : RAIL.has(t) || STORE.has(t) ? 3.2 : 4.3);
export function doddNow(r, bond) {
  const x = r.x, need = needNow(r.ticker), nd = r.m_nd, y = { need, years: nd > 0 && r.m_fcf3 > 0 ? nd / r.m_fcf3 : null, net: has(nd) && nd <= 0, max: fairMultiple(bond) };
  const cover = x.noDebt ? true : has(x.cover) ? x.cover >= need : y.net ? true : null;
  const repay = y.net ? true : UTILITY.has(r.ticker) ? (r.eq > 0 && has(r.ltd) ? r.ltd <= 2 * r.eq : null) : !has(nd) || !has(r.m_fcf3) ? null : y.years !== null && y.years <= REPAY ? true : r.m_known || r.m_fcf3 <= 0 ? false : null;
  y.debt = r.fin ? null : cover === false || repay === false ? false : cover && repay ? true : null;
  y.price = has(x.mult) && !shrunk(r.m_now) ? x.mult <= y.max : null;
  y.all = !!x.steady && y.debt === true && y.price === true;
  return y;
}

// The book's warning about cheap debt: cover last year if all long-term debt cost what top company bonds pay now. Null where that changes little.
export function refinance(r, bond) {
  if (r.fin || !bond || !(r.int > 0) || !(r.ltd > 0) || !has(r.ni)) return null;
  const rate = r.int / r.ltd * 100, rent = (r.rent || 0) / 3, before = r.ni + r.int + rent;
  if (rate < 1 || rate > bond - 0.5) return null; // below 1% the filing tags only part of the interest
  return { rate, now: before / (r.int + rent), then: before / (r.ltd * bond / 100 + rent) };
}

// The market as a whole, added up the way the authors did for the end of 1938 (appendix, note 61).
function market(rows) {
  const s = rows.filter((r) => !r.fin && !UTILITY.has(r.ticker) && !RAIL.has(r.ticker) && r.px > 0 && r.sh > 0 && r.eps.length >= 5 && r.eps.every(has) && has(r.eq) && has(r.ca) && has(r.liab) && r.cl > 0);
  if (s.length < 300) return null;
  const sum = (f) => s.reduce((a, r) => a + f(r), 0), mv = (r) => r.px * r.sh, tang = (r) => r.eq - (r.gw || 0), all = sum(mv), share = (f) => s.filter(f).length / s.length * 100;
  return { n: s.length, last: all / sum((r) => r.eps[r.eps.length - 1] * r.sh), five: all / sum((r) => mean(r.eps.slice(-5)) * r.sh), tang: all / sum(tang),
    below: share((r) => tang(r) > mv(r)), net: share((r) => r.ca - r.liab > mv(r)), liquid: sum((r) => r.ca) / sum((r) => r.cl) };
}

async function load(env) {
  const [data, p, obs] = await Promise.all([
    env.FIN && env.FIN.get ? env.FIN.get('fin/dodd.json').then((o) => (o ? o.json() : null)) : null,
    rpc(env, 'tt_13f_prices').catch(() => null),
    rpc(env, 'tt_obs', { p_ids: ['HQMCB10YR'], p_start: new Date(Date.now() - 200 * 864e5).toISOString().slice(0, 10), p_monthly: true }).catch(() => ({})),
  ]);
  if (!data || !Array.isArray(data.rows)) return null;
  const px = (p && p.px) || {}, b = (obs && obs.HQMCB10YR) || [];
  const rows = data.rows.map((a) => {
    const r = {};
    for (let i = 0; i < data.cols.length; i++) r[data.cols[i]] = a[i];
    r.px = has(px[r.cik]) ? +px[r.cik] : null;
    const last = r.eps[r.eps.length - 1];
    if (r.px && last > 0 && r.px / last < 2.5) r.px = null; // another share class, or a split since the annual report
    r.x = doddTest(r);
    return r;
  });
  return { rows, built: data.built, period: p && p.period ? day(p.period) : 'the latest quarter-end', bond: b.length ? +b[b.length - 1][1] : null };
}

const code = (url, k) => (url.searchParams.get(k) || '').trim().toUpperCase().slice(0, 12);
const find = (L, t) => (TICKER.test(t) ? L.rows.find((r) => r.ticker === t) || null : null);
const form = (a, b) => `<form class="controls" method="get" action="${PATH}#result"><label>Stock to test <input type="text" name="t" value="${e(a)}" placeholder="Ticker, e.g. KO" autocomplete="off" maxlength="12" required></label><label>Compare with (optional) <input type="text" name="vs" value="${e(b)}" placeholder="e.g. PEP" autocomplete="off" maxlength="12"></label><button type="submit" class="btn">Run the test</button></form>`;

export async function doddPage(env, url) {
  const L = await load(env).catch(() => null);
  if (!L) return unavailable('The Graham and Dodd stock test');
  const t = code(url, 't'), vs = code(url, 'vs');
  const by = (k) => L.rows.filter((r) => r.x.kind === k).sort((a, b) => (b.x.mv || 0) - (a.x.mv || 0));
  const G = Object.fromEntries(['pass', 'price', 'debt', 'record', 'fin', 'short', 'open'].map((k) => [k, by(k)]));
  const low = L.bond ? 100 / (2 * L.bond) : null; // the book's own formula: capitalize at twice the yield of top bonds
  const nLow = low ? G.pass.filter((r) => r.x.mult <= low).length : null;
  const strict = G.pass.filter((r) => r.x.mult <= OLD_CAP), loose = G.pass.filter((r) => r.x.mult > OLD_CAP), M = market(L.rows);
  const cheapDebt = G.pass.map((r) => [r, refinance(r, L.bond)]).filter(([r, f]) => f && f.now >= r.x.need && f.then < r.x.need).map(([r]) => r);
  const tested = L.rows.filter((r) => ['pass', 'price', 'debt', 'record', 'open'].includes(r.x.kind)), of = (f) => `<strong>${n0(tested.filter(f).length)}</strong> of ${n0(tested.length)} pass`;
  for (const r of L.rows) r.y = doddNow(r, L.bond);
  const today = L.rows.filter((r) => r.y.all).sort((a, b) => a.x.mult - b.x.mult), mt = L.bond ? fairMultiple(L.bond).toFixed(1) : String(TOP);
  const changes = [
    { q: 'Is the record steady?', keep: true, was: 'No losing year, and no more than two deep drops in up to ten years.', wasN: of((r) => r.x.steady),
      why: `This rule is hard on companies that write off a bad acquisition. Until 2001 that cost was spread over up to 40 years. Now it lands in one (${SRC.goodwill}). So we checked whether a single loss can be ignored. It cannot. Of the companies with one losing year behind them, 33% lost money again within three years, against 16% of those with a clean record. A write-off is often a sign of what comes next.` },
    { q: 'Is the debt safe?', was: 'Profit after tax covers interest and a third of the rent 3 times. For railroads and stores 2 times, for utilities 1.75.', wasN: of((r) => r.x.debt === true),
      now: 'The cover rises to 4.3 times, 3.2 for railroads and stores, and 2.65 for utilities. Four years of free cash flow would also repay any long-term debt left after cash. A utility’s debt may instead be up to twice its equity.', nowN: of((r) => r.y.debt === true),
      why: `Graham raised these limits himself. The higher figures are from the 1973 edition of The Intelligent Investor, and so is the rule for utilities. Repayment is our addition, because cover alone flatters old loans at low rates that will have to be renewed at today’s. In ${SRC.proof}, using 4.3 for every company, 15% of those that passed had a losing year within three years. Of those that met the old 3 times but not this rule, 26% did.` },
    { q: 'Is the price covered?', was: `At most ${CAP} times earning power in the 1940 edition, or ${OLD_CAP} in the 1934 one.`, wasN: of((r) => r.x.price === true),
      now: `At most ${mt} times. That is the price at which earnings equal what high-grade 10-year company bonds pay${L.bond ? `, now ${L.bond.toFixed(2)}%` : ''}. Never more than ${TOP}.`, nowN: of((r) => r.y.price === true),
      why: 'The authors moved their limit once, because bond yields had fallen. A fixed number has to be moved by hand every time that happens, so we tie it to the yield. The method is Graham’s own from 1973: stocks should earn at least what good bonds pay. The ceiling of 20 is from this book.' },
  ];
  let result = '';
  if (t) {
    const a = find(L, t), b = vs && vs !== t ? find(L, vs) : null;
    result = !a ? missing(t) : `${company(a, L, low)}${vs && vs !== t ? (b ? compare(a, b, L) : missing(vs).replace(' id="result"', '')) : ''}`;
  }
  const names = (rs, n = 5) => rs.slice(0, n).map((r) => `<a href="${PATH}?t=${encodeURIComponent(r.ticker)}#result">${e(r.ticker)}</a>`).join(', ');
  const group = (name, rs, what, then) => `<tr><th scope="row">${name}<div class="muted small">${what}</div></th><td class="num"><strong>${n0(rs.length)}</strong></td><td>${names(rs)}</td><td>${then}</td></tr>`;
  const ko = find(L, 'KO'), ge = find(L, 'GE'), gt = find(L, 'GT');
  const now = (r) => !r ? '—' : r.x.kind === 'record' ? `Uneven record${r.x.loss ? `: ${r.x.loss} losing year${r.x.loss > 1 ? 's' : ''} in ${r.n}` : ''}` : r.px ? `${x1(r.x.mult)} times earning power` : 'No recent price';
  const cheap = [...G.pass].sort((a, b) => a.x.mult - b.x.mult);
  const worst = (r) => p0(Math.min(...r.eps) / r.x.avg * 100);
  const faq = [
    ['What is the difference between investment and speculation?', 'In Security Analysis, buying a stock counts as an investment only if careful study shows that your money is safe and the return is good enough at the price you pay. Everything else is speculation. The same stock can be an investment at one price and a speculation at another.'],
    ['What P/E ratio did Graham and Dodd allow?', 'In the first edition, in 1934, no more than 16 times average earnings over five to ten years. In the 1940 edition they raised that to about 20, because bond yields had fallen by more than a third. For a company with ordinary prospects they wanted about 12. They did not say that paying more was always a mistake. They said it was speculation, and that people who do it as a habit tend to lose money.'],
    ['Why use average earnings instead of last year’s?', 'One good year is a poor guide. U.S. Steel’s stock rose to 126 in 1937 on a single good year and was down to 42 within twelve months. An average over a full business cycle is steadier, as long as the yearly figures stay reasonably close to it.'],
    ['How is this different from the seven tests in The Intelligent Investor?', 'The Intelligent Investor, written later for ordinary readers, gives a pass-or-fail list with strict limits on size, dividends and book value. Security Analysis asks how much of the price the record can support. You can run the seven tests on our Graham stock screen.'],
    ['Why does a famous company fail?', 'Usually because of losing years. One large write-off is enough to put a loss in the record, even when the business is healthy. Read the annual report for that year and decide whether it was really a one-time event.'],
  ];
  const body = `<h1>Investment or speculation? The Graham and Dodd stock test</h1>
<p class="lede">Every stock price has two parts. One rests on what the company has already earned. The other is a bet on what comes next. Security Analysis, the book that taught Wall Street to study companies, shows how to tell them apart. Try it on any of ${n0(L.rows.length)} US companies.</p>
${form(t, vs)}
${result}
<h2 id="now">Where US stocks stand</h2>
<p>We ran the book’s three tests on SEC filings. At ${e(L.period)} prices, ${n0(G.pass.length)} companies pass all of them if you allow 20 times earnings, as the 1940 edition does. If you allow 16, as the 1934 edition did, ${n0(strict.length)} pass.</p>
<div class="table-wrap"><table class="playbook gd-groups"><thead><tr><th>Group</th><th class="num">Companies</th><th>Largest</th><th>What the book would do</th></tr></thead><tbody>
${group('Pass all three', strict, 'Steady record, safe debt, and at most 16 times earning power', 'Read further, then spread your money over a group of them')}
${group('Pass, but only just', loose, 'The same, at 16 to 20 times earning power', 'Pay this much only when bonds pay little (<a href="#aged">why</a>)')}
${group('Good record, high price', G.price, 'More than 20 times earning power', 'Admit that part of the price is a bet on growth')}
${group('Too much debt', G.debt, 'Profit does not cover interest and rent well enough', 'Leave it unless the price is very low')}
${group('Uneven record', G.record, 'A losing year, or three deep drops', 'Do not trust the average. Look at the assets instead')}
${group('Not fully tested', [...G.fin, ...G.open, ...G.short].sort((a, b) => (b.x.mv || 0) - (a.x.mv || 0)), 'Banks, insurers, short records and missing prices', `The book warned small investors off bank and insurance stocks, because swings in the securities they hold distort their profits`)}
</tbody></table></div>
<h2 id="hope">Great companies, and how much of the price is hope</h2>
<p>These are the largest companies with a steady record and safe debt that cost more than 20 times their earning power. The first figure is the part of the price that their record cannot support.</p>
<div class="table-wrap"><table class="fit gd-list"><thead><tr><th>Company</th><th class="num">Share that is hope</th><th class="num">Price, ${e(L.period)}</th><th class="num">Backed by earnings</th><th class="num">Bet on growth</th></tr></thead><tbody>${G.price.slice(0, 20).map((r) => `<tr>${coCell(r, PATH)}${[`<strong>${p0(r.x.hope)}</strong>`, usd(r.px), usd(r.x.max), usd(r.px - r.x.max)].map(num).join('')}</tr>`).join('')}</tbody></table></div>
<p class="note">A high figure does not mean the stock will fall. It means that growth has to arrive for the price to make sense.</p>
<h2 id="list">Companies that pass all three tests</h2>
<p>Cheapest first. The book’s own examples of sound stocks in December 1938 sold for 6 to 9 times their ten-year average earnings.${low ? ` ${nLow ? `Only ${nLow} of these ${nLow === 1 ? 'sells' : 'sell'}` : 'None of these sells'} for ${x1(low)} times or less, which is what the book’s formula gives at today’s bond yields (<a href="#aged">explained below</a>).` : ''}</p>
<div class="table-wrap"><table class="fit gd-list"><thead><tr><th>Company</th><th class="num">Price / earning power</th><th class="num">Earning power a share</th><th class="num">Worst year vs. average</th><th class="num">Interest and rent cover</th></tr></thead><tbody>${cheap.slice(0, 40).map((r) => `<tr>${coCell(r, PATH)}${[`<strong>${x1(r.x.mult)}</strong>`, usd(r.x.ep), worst(r), r.x.noDebt ? 'No debt' : x1(r.x.cover)].map(num).join('')}</tr>`).join('')}</tbody></table></div>
${cheap.length > 40 ? '<p class="note">Showing the first 40.</p>' : ''}
${cheapDebt.length ? `<p><strong>Watch for cheap old debt.</strong> The book warns that a low interest rate can make weak debt look safe, until the company has to borrow again. ${cheapDebt.length === 1 ? 'One company that passes' : `${['', '', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten'][cheapDebt.length] || n0(cheapDebt.length)} companies that pass`} would miss the debt test on last year’s profit if all their long-term debt cost ${L.bond.toFixed(1)}%, which is what top company bonds pay now: ${names(cheapDebt, 12)}.</p>` : ''}
<h2 id="tests">The three tests</h2>
<ol>
<li><strong>Is the record steady?</strong> We want at least seven years of earnings, no year with a loss or next to no profit, and no more than two years in which earnings per share fell by over a third. An average means something only if real years look like it.</li>
<li><strong>Is the debt safe?</strong> Over up to seven years, profit after tax has to cover interest at least 3 times. The book accepts 2 for railroads and store chains and 1.75 for utilities. It also counts a third of the rent, because a long lease is a debt in disguise. And the stock should be worth at least as much as the long-term debt (half as much for a utility).</li>
<li><strong>Is the price covered?</strong> Find the earning power, then allow at most 20 times that figure, or 16 when bonds pay as much as they did in 1934. If earnings have been level, earning power is the ten-year average. If they are rising or falling, we use the lower of last year and the last three years’ average, because the book never counts profits that have not been made yet.</li>
</ol>
<p>The book tried this on General Electric in 1939. Its shares averaged $38. Over the previous ten years it had earned about $1.25 a share in a typical year, and the authors put the part backed by earnings at about $25, which is 20 times that. The other $13 was a bet on the future.</p>
<h2 id="today">The three tests, brought up to date</h2>
<p>The questions have lasted. Some of the numbers have not. With the changes below, ${n0(today.length)} ${today.length === 1 ? 'company passes' : 'companies pass'} all three tests at ${e(L.period)} prices, against ${n0(G.pass.length)} under the 1940 limits.</p>
${twins(changes, 'Graham and Dodd, 1940')}
${today.length ? `<p><strong>Pass in today’s version, cheapest first:</strong> ${today.slice(0, 60).map((r) => `<a href="${PATH}?t=${encodeURIComponent(r.ticker)}#result">${e(r.ticker)}</a> (${x1(r.x.mult)})`).join(', ')}${today.length > 60 ? ` and ${today.length - 60} more` : ''}. The figure is the price divided by earning power.</p>` : ''}
<p class="note">${testShort}</p>
<h2 id="average">An average you can trust, and one you cannot</h2>
<p>At the end of 1932 these two companies had almost the same ten-year average. Only one of the averages said anything about what came next.</p>
<div class="table-wrap"><table class="playbook fit"><thead><tr><th>Earnings a share</th><th class="num">S. H. Kress (stores)</th><th class="num">Hudson Motors</th></tr></thead><tbody>
<tr><th scope="row">Average, 1923–1932</th><td class="num">$4.36</td><td class="num">$4.75</td></tr>
<tr><th scope="row">Worst and best year</th><td class="num">$2.80 to $5.92</td><td class="num">−$3.54 to $13.39</td></tr>
<tr><th scope="row">Average, 1933–1939</th><td class="num"><strong>$4.21</strong></td><td class="num"><strong>−$0.83</strong></td></tr>
</tbody></table></div>
<h2 id="worked">Did it work? What the authors found</h2>
<p>The 1940 edition goes back to earlier picks and tests to see how they did. The samples are small and not every result flatters the authors.</p>
<div class="table-wrap"><table class="cases"><thead><tr><th>What they checked</th><th>What they found</th></tr></thead><tbody>${WORKED.map(([a, b]) => `<tr><th scope="row">${a}</th><td>${b}</td></tr>`).join('')}</tbody></table></div>
<h2 id="check">Eight questions the numbers cannot answer</h2>
<p>A company can pass all three tests and still be a trap. These are the book’s warnings, with cases it lived through.</p>
<div class="table-wrap"><table class="cases"><thead><tr><th>Ask</th><th>What happened then</th><th>Where to look now</th></tr></thead><tbody>${CASES.map(([a, b, c]) => `<tr><th scope="row">${a}</th><td>${b}</td><td>${c}</td></tr>`).join('')}</tbody></table></div>
<h2 id="then">1938 and today</h2>
${M ? `<p>For the end of 1938 the authors’ students at Columbia added up 648 industrial companies on the New York Stock Exchange. We did the same with the ${n0(M.n)} companies in our data that are not banks, insurers, utilities or railroads.</p>
<div class="table-wrap"><table class="playbook fit"><thead><tr><th>All companies together</th><th class="num">End of 1938</th><th class="num">${e(L.period)}</th></tr></thead><tbody>
<tr><th scope="row">Price, times last year’s earnings</th>${num('28')}${num(M.last.toFixed(0))}</tr>
<tr><th scope="row">Price, times five-year average earnings</th>${num('20')}${num(M.five.toFixed(0))}</tr>
<tr><th scope="row">Price of each $1 of net assets, without goodwill and other intangibles</th>${num('$1.47')}${num(usd(M.tang))}</tr>
<tr><th scope="row">Companies that sold for less than those net assets</th>${num('47%')}${num(M.below < 1 ? 'Under 1%' : p0(M.below))}</tr>
<tr><th scope="row">Companies that sold for less than current assets minus all debts</th>${num('8%')}${num(M.net === 0 ? 'None' : M.net < 1 ? 'Under 1%' : p0(M.net))}</tr>
<tr><th scope="row">Current assets for each $1 due in a year</th>${num('$5.00')}${num(usd(M.liquid))}</tr>
</tbody></table></div>
<p class="note">Profits were poor in 1938, so the first figure for that year is higher than usual. And much of what companies own today, such as software and brands, is not counted in those net assets.</p>` : ''}
<p>The book also sorted nine stocks that month. Three of them still trade today.</p>
<div class="table-wrap"><table class="playbook"><thead><tr><th>Company</th><th>December 1938</th><th>${e(L.period)}</th></tr></thead><tbody>
<tr><th scope="row">Coca-Cola</th><td>Speculative because of its price: 37 times average earnings</td><td>${now(ko)}</td></tr>
<tr><th scope="row">General Electric</th><td>Speculative because of its price: 35 times average earnings</td><td>${now(ge)}</td></tr>
<tr><th scope="row">Goodyear</th><td>Speculative because of its record: four losing years in ten</td><td>${now(gt)}</td></tr>
</tbody></table></div>
<h2 id="aged">How the book has aged</h2>
<ul>
<li><strong>Speculative did not mean bad.</strong> The book put Coca-Cola in the speculative group at the end of 1938. <a href="https://berkshirehathaway.com/letters/1993.html" rel="noopener">Warren Buffett worked out</a> that $40 put into the stock that same month, with dividends reinvested, became $25,000 by the end of 1993. The growth arrived. For the A&amp;P grocery chain, then the largest retailer in America, it did not: its shares went from 494 in 1929 to 36 in 1938.</li>
<li><strong>The price limit moved with interest rates.</strong> In 1934 the authors stopped at 16 times earnings. Good company bonds paid about 4.7% at the time. By early 1940 those bonds paid 2.8%, and the limit went up to 20. The fall in rates alone would have pointed to about 25. They refused to go that far, because the more you pay, the longer it takes to earn your money back, and because low rates may bring lower profits with them.${L.bond ? ` Top company bonds now pay ${L.bond.toFixed(1)}%. ${L.bond >= 4 ? 'That is much closer to 1934 than to 1940, so 16 is the better limit for now.' : 'That is closer to 1940 than to 1934, so 20 is a fair limit for now.'}` : ''}</li>
${low ? `<li><strong>A stricter rule in the same book gives even less.</strong> It suggests valuing stocks so that they earn about twice what top bonds pay. Twice ${L.bond.toFixed(1)}% is a price of only ${x1(low)} times earnings. You can switch to either figure after you test a stock.</li>
` : ''}<li><strong>One-time losses are more common in reports now.</strong> Accounting rules make companies write down past deals in a single year. We use earnings as reported, so the test is hard on companies that bought a lot of others.</li>
<li><strong>Bargains like those of the 1930s are rare.</strong> At some point in 1932 more than 40% of the industrial stocks on the New York Stock Exchange sold for less than their current assets minus all debts. The few that do so today are on our ${TESTED}.</li>
</ul>
${faqHtml(faq)}
${source(BOOK, `We read the whole 1940 text, with its appendix. The limits of 16 and 20 times, the 12½ times for ordinary companies, the debt minimums, the one-third-of-rent rule and the liquidation percentages are theirs. The book gives no exact cut-off for a steady record, so the two-drop rule is ours, and so is the way we pick earning power when earnings are rising or falling. Company figures come from XBRL filings with the SEC, rebuilt daily; last built ${e(L.built || '')}. Earnings are diluted earnings per share as reported, adjusted for splits we detect, so a few may be misread. Figures for foreign companies are per US-traded share (ADS). Bond yields are from the US Treasury’s corporate bond curve. Prices are medians implied by 13F filings for ${e(L.period)}; type today’s price for a current answer. `)}`;
  return bookPage(url, { slug: 'graham-dodd-stock-test', who: 'Benjamin Graham and David Dodd', name: 'Graham and Dodd stock test',
    title: 'Investment or Speculation? Graham and Dodd’s Stock Test',
    description: `How much of a stock’s price is backed by earnings, and how much is hope? The three tests from Graham and Dodd’s Security Analysis, run on ${n0(L.rows.length)} US companies. Test any ticker or compare two.`,
    body, faq });
}

const CASES = [
  ['Is there a one-time gain in the profit?', 'Manhattan Electrical Supply reported $10.25 a share for 1926. Without the sale of its battery business it was about $3.40.', '“Gain on sale” and “discontinued operations” in the income statement'],
  ['Does the tax bill match the profit?', 'In 1929 Park &amp; Tilford’s tax bill pointed to a profit of about $744,000. It told shareholders $1,076,000.', 'Taxes paid in cash, in the cash flow statement or the tax note'],
  ['Is it charging enough for wear and tear?', 'Baldwin Locomotive reported an average of $3.33 a share for 1924–1928. With proper depreciation it was $0.06.', 'Depreciation next to what it spends on plant each year, in the cash flow statement. Be wary if spending is always higher and the company is not growing'],
  ['Will the source of the profit last?', 'Freeport sold stock in 1933 on its past earnings. Most of them came from a sulphur deposit with about three years left.', 'Patents, contracts and big customers, under “Risk Factors” in the 10-K'],
  ['Is it a fashion?', 'Coty, the cosmetics maker, sold for 30 times its best year in 1929, at $82 a share. In 1932 it touched $1.50.', 'How sales did after the last craze'],
  ['Is money pouring into the industry?', 'When beer became legal in 1933, new breweries sold shares on what they would earn at full capacity. Of 72 such stocks, 62 were below their offering price at the end of 1938. Together they had lost half their value.', 'New listings and new factories in the same business'],
  ['Has part of the growth been promised to others?', 'Barnsdall, an oil company, earned $5.34 a share in 1926. It had also given out rights to buy almost as many new shares at a fixed price. Counting those, it was $3.54.', 'Options, warrants and stock pay. Use diluted earnings, as we do here, and check whether the share count keeps rising'],
  ['Do you trust the people in charge?', 'United Cigar Stores had profits that covered its preferred dividend about seven times in 1928. It was bankrupt in 1932. The authors’ rule: no discount makes up for managers you cannot trust, so stay away.', 'Pay, share sales and deals with insiders, in the proxy statement'],
];

const WORKED = [
  ['Cheap stocks or expensive ones?', 'Every March from 1924 to 1931 they took the quarter of New York industrial stocks that cost most for last year’s earnings and the quarter that cost least. The expensive companies did grow faster, but not by enough to make up for a price about three times as high. The authors called the result inconclusive, with a lean toward the cheap ones.'],
  ['Does interest cover protect you?', 'In the slump of 1937–38, industrial bonds whose interest had been covered more than three times fell about 9% from high to low. Those covered less than two and a half times fell about 26%.'],
  ['Nine stocks from July 1933, held to the end of 1939', 'With dividends, the three that met the tests gained a little under half and the three high-priced ones gained 16%. The three with uneven records more than doubled. The authors called that an accident.'],
  ['Record or outlook?', 'In late 1933 a stock service told readers to hold Baldwin Locomotive for its better outlook and to switch out of Beatrice Creamery. The authors, going by the record, saw it the other way round. By the end of 1939 Beatrice had gone from $12.50 to $27.50, and Baldwin from about $11 to the equivalent of $3.'],
  ['When safe was not safe', 'In 1928 Willys-Overland, the carmaker, earned the interest on its bonds 12 times over, and its stock was worth 22 times the bonds. After four years of losses it was in receivership. Good figures lower the odds of trouble. They do not remove it.'],
];

const yearsOf = (r) => (Array.isArray(r.ys) ? r.ys : r.eps.map((_, i) => r.fy - r.eps.length + 1 + i)); // ys is set only when a year is missing
function bars(r) {
  const s = r.eps, ys = yearsOf(r), x = r.x, W = 360, T = 18, H = 112, hi = Math.max(...s, x.ep || 0, 0), lo = Math.min(...s, 0), span = hi - lo || 1, w = W / s.length, y = (v) => T + (hi - v) / span * H, foot = T + H + (lo < 0 ? 28 : 15);
  const col = s.map((v, i) => `<rect x="${(i * w + w * 0.14).toFixed(1)}" y="${Math.min(y(v), y(0)).toFixed(1)}" width="${(w * 0.72).toFixed(1)}" height="${Math.max(1, Math.abs(y(v) - y(0))).toFixed(1)}" class="${v < 0 ? 'neg' : ''}"/>`).join('');
  const val = s.map((v, i) => `<text x="${((i + 0.5) * w).toFixed(1)}" y="${(v < 0 ? y(v) + 11 : y(v) - 4).toFixed(1)}">${Math.abs(v) >= 100 ? v.toFixed(0) : Math.abs(v) >= 10 ? v.toFixed(1) : v.toFixed(2)}</text>`).join('');
  const yr = s.map((_, i) => `<text x="${((i + 0.5) * w).toFixed(1)}" y="${foot}" class="yr">${String(ys[i]).slice(2)}</text>`).join('');
  const line = x.steady && x.ep > 0 ? `<line x1="0" x2="${W}" y1="${y(x.ep).toFixed(1)}" y2="${y(x.ep).toFixed(1)}"/>` : '';
  return `<svg class="gd-bars" viewBox="0 0 ${W} ${foot + 5}" role="img" aria-label="Earnings per share, fiscal years ${ys[0]} to ${r.fy}: ${s.map((v) => v.toFixed(2)).join(', ')}">${col}${line}${val}${yr}</svg>`;
}

function company(r, L, low) {
  const x = r.x, f = x.debt ? refinance(r, L.bond) : null, at = r.px ? `${usd(r.px)} on ${e(L.period)}` : '';
  // The splitter opens on 20, or on 16 where that limit is the one that matters: a price between the two while bonds pay as they did in 1934.
  const m = x.price && x.mult > OLD_CAP && L.bond >= 4 ? OLD_CAP : CAP, max = x.max ? m * x.ep : null, hope = max && r.px ? Math.max(0, 1 - max / r.px) * 100 : null;
  const opt = (v, label) => `<option value="${v}"${+v === m ? ' selected' : ''}>${v}, ${label}</option>`;
  const trend = { up: x.last < x.avg3 ? 'Earnings are well above their long average but have slipped, so we count last year’s figure and no more.' : 'Earnings are rising, so we count only what it already makes, not what it might.', down: 'Earnings are falling, so the ten-year average would flatter it.', flat: 'Earnings have been roughly level, so the average is a fair guide.' }[x.trend];
  const head = {
    pass: `<strong>${x.mult <= OLD_CAP ? 'Passes all three tests.' : 'Passes, but only just.'}</strong> At ${at}, it cost ${x1(x.mult)} times its earning power. ${x.mult <= TYPICAL ? 'That is a fair price even for a company with ordinary prospects.' : x.mult <= OLD_CAP ? 'That is within the 16 the authors allowed in 1934 and the 20 they allowed in 1940. For a company with ordinary prospects they wanted about 12, so this price assumes it is better than ordinary.' : `That is within the 20 the authors allowed in 1940, when good bonds paid 2.8%. In 1934, with bonds at about 4.7%, they stopped at 16.${L.bond >= 4 ? ` Top bonds pay ${L.bond.toFixed(1)}% now, so 16 is the better limit.` : ''}`}`,
    price: `<strong>A good record at a speculative price.</strong> At ${at}, it cost ${x1(x.mult)} times its earning power. The book stops at 20.`,
    debt: `<strong>The debt is too heavy for this test.</strong> ${x.thin ? 'Its stock is worth less than its long-term debt.' : `Profit covers interest and a third of rents ${times(x.cover)} on average. The book asks for ${x.need}.`}`,
    record: `<strong>The record is too uneven to value.</strong> ${x.loss ? `It lost money in ${x.loss} of ${r.n} years.` : `Earnings per share fell by more than a third in ${x.drops} different years.`} An average of figures like these says little about the next ten years. ${x.loss <= 1 ? 'Before you rule it out, check whether a single write-off caused it.' : 'The book would set the average aside and look at what the company owns.'}`,
    fin: `<strong>We can run only two of the three tests.</strong> It looks like a bank, an insurer or another company that does not report current assets, so the debt test does not fit.${x.max && r.px ? ` ${x.price ? `At ${at}, it cost ${x1(x.mult)} times its earning power, within the limit of 20.` : `At ${at}, ${p0(x.hope)} of the price was a bet on growth.`}` : ''}`,
    short: '<strong>The record is too short.</strong> We need at least seven years of earnings per share. The book treats a new company as a speculation, however good it looks.',
    open: `<strong>One figure is missing.</strong> ${x.debt === null ? 'It does not report enough about its debt for the second test.' : 'We have no recent price for it. Type one below.'}`,
  }[x.kind];
  const row = (n, rule, got, v, w) => `<tr><th scope="row">${n}<div class="muted small">${rule}</div></th><td class="tw-full">${got}</td><td data-l="As written">${v}</td><td data-l="Today’s version">${w}</td></tr>`, y = r.y, sub = (t) => `<div class="muted small">${t}</div>`;
  const per = (v) => (has(v) && r.sh ? v / r.sh : null);
  const book = per(r.eq), tang = has(r.eq) ? per(r.eq - (r.gw || 0)) : null, ncav = has(r.ca) && has(r.liab) ? per(r.ca - r.liab) : null;
  let liq = null;
  if (!r.fin && has(r.ca) && has(r.liab) && has(r.assets) && has(r.cash) && has(r.rec)) {
    const cash = Math.min(r.ca, (r.cash || 0) + (r.secs || 0)), rec = Math.min(r.ca - cash, r.rec), inv = Math.min(r.ca - cash - rec, r.inv || 0);
    liq = per(cash + 0.8 * rec + (2 / 3) * inv + 0.15 * Math.max(0, r.assets - cash - rec - inv - (r.gw || 0)) - r.liab);
  }
  const vs = (v) => (r.px && has(v) && v > 0 ? p0(v / r.px * 100) : '—');
  const short = has(r.ca) && r.cl > 0 ? r.ca / r.cl : null, quick = r.cl > 0 && has(r.cash) ? (r.cash + (r.secs || 0) + (r.rec || 0)) / r.cl : null;
  const liquid = !has(quick) ? (short >= 2 ? ', which meets the book’s mark of $2.' : '. The book wanted $2.') : short >= 2 && quick >= 1 ? '. That meets both of the book’s marks, $2 and $1.'
    : short >= 2 || quick >= 1 ? '. The book’s marks were $2 and $1, and it meets one of them.' : '. The book’s marks were $2 and $1, and it counted missing both strongly against a stock. Many large companies now run this lean on purpose.';
  const melt = ncav > 0 && has(r.ncav0) && r.ncav0 > 0 ? (ncav / r.ncav0 - 1) * 100 : null;
  return `<div class="panel" id="result"><h2>${nameLink(r)}</h2>
<p>${head}</p>
${x.steady && x.ep > 0 ? `<form data-tool="hope" class="controls"><label>Price today $ <input type="number" name="price" min="0" step="0.01" inputmode="decimal" value="${r.px ? r.px.toFixed(2) : ''}"></label><label>Earning power $ <input type="number" name="ep" min="0" step="0.01" inputmode="decimal" value="${x.ep.toFixed(2)}"></label><label>How many times earnings? <select name="m">${opt(CAP, 'the 1940 limit')}${opt(OLD_CAP, 'the 1934 limit')}${opt(TYPICAL, 'ordinary prospects')}${low ? opt(low.toFixed(1), 'twice today’s bond yield') : ''}</select></label></form><div data-hope-out aria-live="polite">${hope !== null ? `<div class="gd-hope" aria-hidden="true"><span style="width:${(100 - hope).toFixed(1)}%"></span></div><p><strong>${hope > 0 ? `${usd(max)} is backed by earnings and ${usd(r.px - max)} (${p0(hope)}) is a bet on growth.` : 'Earnings it has already made cover the whole price.'}</strong></p>` : ''}</div>` : ''}
${x.kind === 'short' ? '' : `<h3>Earnings per share</h3>${bars(r)}
<p class="note">Fiscal years ${yearsOf(r)[0]} to ${r.fy}, as reported${r.ys ? ' (one year is missing)' : ''}.${x.steady && x.ep > 0 ? ` The line is its earning power, ${usd(x.ep)} a share. ${trend}` : ''}</p>
<div class="table-wrap"><table class="playbook tw-4"><thead><tr><th>Test</th><th>${e(r.ticker)}</th><th>As written</th><th>Today’s version</th></tr></thead><tbody>
${row('1. Steady record', 'No year with a loss or next to no profit, and at most two drops of over a third', `${x.loss ? `${x.loss} losing year${x.loss > 1 ? 's' : ''}` : 'No losing year'}; ${x.drops || 'no'} deep drop${x.drops === 1 ? '' : 's'} in ${r.n} years`, pill(x.steady), pill(x.steady))}
${row('2. Safe debt', r.fin ? 'Does not fit banks and insurers' : `Profit covers interest and a third of rents ${x.need} times or more`, r.fin ? '—' : x.noDebt ? 'No long-term debt or interest' : `${has(x.cover) ? `${x1(x.cover)} times on average` : 'Not reported'}${has(r.covw) ? `; ${times(r.covw)} for interest alone in the worst year` : ''}`, r.fin ? pill(null, '', '', 'Not tested') : pill(x.debt), r.fin ? pill(null, '', '', 'Not tested') : pill(y.debt) + sub(`Cover of ${y.need} times${UTILITY.has(r.ticker) ? '; debt up to twice equity' : y.net ? '; more cash than long-term debt' : y.years !== null ? `; ${y.years.toFixed(1)} years to repay` : ''}`))}
${row('3. Fair price', `At most ${CAP} times earning power`, x.steady ? (x.mult ? `${x1(x.mult)} times${x.price && x.mult > OLD_CAP ? ', over the 1934 limit of 16' : ''}` : 'No recent price') : 'No earning power to measure', pill(x.steady ? x.price : null), pill(x.steady ? y.price : null) + sub(`At most ${y.max.toFixed(1)} times`))}
</tbody></table></div>${f ? `
<p>${f.then >= x.need ? '' : '<strong>Cheap debt flatters this result.</strong> '}It pays about ${f.rate.toFixed(1)}% on its long-term debt. If all of that debt cost ${L.bond.toFixed(1)}%, which is what top company bonds pay now, last year’s profit would cover interest and a third of rents ${times(f.then)} instead of ${x1(f.now)}.</p>` : ''}`}
<h3>What stands behind a share</h3>
<p>${x.mv ? `At this price the whole company sells for ${mil(x.mv)}. ${has(r.eq) ? `Its owners have ${r.eq > 0 ? `${mil(r.eq)} of net assets in it on paper` : 'no net assets in it on paper, usually because it has bought back so many shares'}. ` : ''}${r.rev > 0 ? `Each $1 of stock comes with $${(r.rev / x.mv).toFixed(2)} of yearly sales.` : ''}` : 'The book’s first question is what the whole company sells for. Multiply the price by the number of shares.'}</p>
<div class="table-wrap"><table class="playbook"><thead><tr><th>A share</th><th class="num">Amount</th><th class="num">Of the price</th></tr></thead><tbody>
<tr><th scope="row">Book value</th>${num(usd(book))}${num(vs(book))}</tr>
${r.gw ? `<tr><th scope="row">Without goodwill and other intangibles</th>${num(usd(tang))}${num(vs(tang))}</tr>` : ''}
${r.fin ? '' : `<tr><th scope="row">Current assets minus all debts</th>${num(usd(ncav))}${num(vs(ncav))}</tr>${has(liq) ? `
<tr><th scope="row">Rough value if closed and sold off<div class="muted small">Cash in full, 80% of what customers owe, two thirds of inventory, 15% of the rest, minus all debts</div></th>${num(usd(liq))}${num(vs(liq))}</tr>` : ''}`}
</tbody></table></div>
${r.fin ? '' : `<p>${has(ncav) && ncav <= 0 || has(liq) && liq <= 0 ? 'A figure below zero here is common for a healthy company. It is worth what it earns, not what it could be sold off for.' : r.px && ncav >= r.px ? 'The stock sells for less than its current assets minus all debts. The book would look closely, as long as those assets are not melting away.' : ''}${melt !== null ? ` Three years earlier the current-asset figure was ${usd(r.ncav0)} a share${melt < -25 ? ', so it is shrinking fast. The book would avoid that' : ''}.` : ''}${has(short) ? ` It has $${short.toFixed(2)} of current assets for every $1 due within a year${has(quick) ? `, and $${quick.toFixed(2)} without counting inventory` : ''}${liquid}` : ''}</p>`}
</div>`;
}

function compare(a, b, L) {
  const f = (r) => {
    const x = r.x, mv = x.mv, s = r.eps, five = s.length >= 5 && s.slice(-5).every(has) ? mean(s.slice(-5)) : null, y = (v) => (r.px && has(v) ? v / r.px * 100 : null);
    return { ep: x.steady ? y(x.ep) : null, avg: has(x.avg) ? y(x.avg) : null, five: y(five), last: y(s[s.length - 1]), cap: mv && !r.fin ? (r.ni + (r.int || 0)) / (mv + (r.ltd || 0)) * 100 : null, margin: r.rev > 0 ? r.ni / r.rev * 100 : null,
      sales: mv ? r.rev / mv : null, cover: r.fin ? null : x.noDebt ? 'No debt' : x.cover, worst: has(x.avg) && x.avg > 0 ? Math.min(...s) / x.avg * 100 : null, cr: has(r.ca) && r.cl > 0 ? r.ca / r.cl : null, inv: r.inv && r.rev ? r.inv / r.rev * 100 : null, dy: y(r.dps), book: mv && has(r.eq) ? r.eq / mv : null };
  };
  const A = f(a), B = f(b), td = (k, fmt) => `${num(fmt(A[k]))}${num(fmt(B[k]))}`;
  const row = (name, k, fmt) => `<tr><th scope="row">${name}</th>${td(k, fmt)}</tr>`, d2 = (v) => (has(v) ? `$${v.toFixed(2)}` : '—');
  const key = has(A.ep) && has(B.ep) ? 'ep' : 'five', p = A[key], q = B[key];
  let verdict = '';
  if (p > 0 && q > 0) {
    const [hi, loR, H, W] = p >= q ? [a, b, A, B] : [b, a, B, A], more = (Math.max(p, q) / Math.min(p, q) - 1) * 100;
    const agree = !(has(H.cap) && has(W.cap)) || H.cap >= W.cap;
    verdict = more < 5 ? 'On this measure you get about the same for your money, so there is no reason to switch from one to the other.'
      : `<strong>${e(hi.ticker)} gives you ${p0(more)} more ${key === 'ep' ? 'earning power' : 'average earnings'} for each dollar than ${e(loR.ticker)}.</strong> ${more >= 50 ? 'That clears the book’s bar, which was at least 50% more. Before you switch, find out why the market pays less for it. A weaker outlook or poor managers can be a good reason.' : 'The book would not switch for that. It wanted at least 50% more for the money.'}${agree ? '' : ` But ${e(loR.ticker)} earned more last year on stock and debt together. The book wanted both measures to agree.`}`;
  } else verdict = 'One of the two has no recent price or no positive earnings, so there is no fair comparison on price.';
  return `<div class="panel" id="compare"><h2>${e(a.ticker)} against ${e(b.ticker)}</h2><p>${verdict}</p>
<div class="table-wrap"><table class="playbook gd-vs"><thead><tr><th></th><th class="num">${e(a.ticker)}</th><th class="num">${e(b.ticker)}</th></tr></thead><tbody>
${row('Earning power, % of price', 'ep', p1)}${row('Five-year average earnings, % of price', 'five', p1)}${row('Last year’s earnings, % of price', 'last', p1)}
${row('Earned on stock and debt together', 'cap', p1)}${row('Profit on each $100 of sales', 'margin', (v) => (has(v) ? usd(v) : '—'))}${row('Sales for each $1 of stock', 'sales', d2)}
${row('Interest and rent cover', 'cover', (v) => (typeof v === 'string' ? v : x1(v)))}${row('Worst year against the average', 'worst', p0)}
${row('Current assets for each $1 due in a year', 'cr', d2)}${row('Inventory, % of sales', 'inv', p1)}${row('Net assets for each $1 of stock', 'book', d2)}${row('Dividend, % of price', 'dy', p1)}
</tbody></table></div>
<p class="note">Prices from ${e(L.period)}. A comparison like this works best when both companies sell much the same thing, such as steel, oil or groceries. Where brands compete, one often grows at the other’s expense, and the past tells you less.</p></div>`;
}
