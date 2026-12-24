// /playbooks/graham-stock-screen — Benjamin Graham's company tests applied to SEC data.
// Inputs come from fin/graham.json in R2 (scripts/financials.py, graham_rows); thresholds live here.
import { rpc, escapeHtml as e } from './_lib.js';
import { page, html, SITE_NAME } from './_layout.js';
import { TICKER, companyName, companyLink, money } from './_fin.js';
import { COVER, REPAY, TOP, fairMultiple, carries, debtWords, shrunk, SHRUNK, SRC, twins, TEST, testNote } from './_modern.js';

const CPI_1972 = 41.2; // CPI-U, January 1972 (seasonally adjusted, 1982-84 = 100)
const mean = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length;
const has = (v) => v !== null && v !== undefined;
const usd = (v) => (has(v) ? `$${(+v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : '—');
const x1 = (v) => (has(v) ? `${v.toFixed(1)}` : '—');
const x2 = (v) => (has(v) ? `${v.toFixed(2)}` : '—');
const day = (d) => new Date(d + 'T12:00:00Z').toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' });

// Today's version of the same seven tests, next to evaluate() below. x: its result, m: the fair multiple at today's bond yield.
export function modernize(r, x, px, m) {
  const p = has(r.m_nd) || has(r.m_fcf3), paysBack = has(r.m_shch) && r.m_yrs >= 7 && r.m_bbn >= 0.8 * r.m_yrs && r.m_shch < 0;
  const cash = x.fin ? true : r.m_cfoy >= 7 ? r.m_cfon === r.m_cfoy : null; // a bank’s operating cash flow says little
  const t = {
    size: x.t.size,
    finance: x.fin || !p ? null : carries({ cov: r.m_cov, nd: r.m_nd, fcf3: r.m_fcf3, known: r.m_known }),
    stable: x.t.stable === true ? cash : x.t.stable,
    dividend: x.t.dividend || paysBack,
    growth: x.t.growth,
  };
  const cps = has(r.m_fcf3) && r.shares > 0 ? (r.m_fcf3 - (r.m_sbc3 || 0)) / r.shares : null;            // free cash after stock pay, a share
  const bv = has(r.equity) && r.shares > 0 ? (r.equity + (r.m_rnda || 0)) / r.shares : null;                 // book value with research counted
  const byBook = bv > 0 && x.eps3 > 0 ? Math.max(1.5 * bv, Math.sqrt(22.5 * x.eps3 * bv)) : 0, byCash = cps > 0 ? m * cps : 0;
  const solid = Math.max(byBook, byCash), cap = x.eps3 > 0 && solid > 0 ? Math.min(m * x.eps3, solid) : null;
  const part = shrunk(r.m_now), ok = px > 0 && !x.odd;
  return { t, quality: Object.values(t).every((v) => v === true), cps, bv, cap, part, paysBack,
    earn: ok && has(x.pe) ? x.pe <= m : null, solid: ok ? px <= solid : null, cheap: ok && cap !== null && !part ? px <= cap : null };
}

// Graham's last set of rules (1976): price at most 100 / (2 x bond yield) times last year's earnings, between 7 and 10, and at least half the assets paid for by owners.
const last = (r) => (r.eps || [])[9];
export const limit1976 = (bond) => Math.min(10, Math.max(7, 100 / (2 * bond)));
const by1976 = (r, lim) => !r.x.fin && !r.x.odd && !shrunk(r.m_now) && r.px > 0 && last(r) > 0 && r.px / last(r) <= lim && r.px / last(r) >= 3 && r.assets > 0 && r.equity / r.assets >= 0.5;

// One company's tests, as Graham wrote them. r: row object, px: share price or null, minSales: size cut-off in dollars.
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
  let data = null, px = {}, period = null, cpi = null, bond = null;
  try {
    const [obj, p, c] = await Promise.all([
      env.FIN && env.FIN.get ? env.FIN.get('fin/graham.json').then((o) => (o ? o.json() : null)) : null,
      rpc(env, 'tt_13f_prices').catch(() => null),
      rpc(env, 'tt_obs', { p_ids: ['CPIAUCSL', 'HQMCB10YR'], p_start: new Date(Date.now() - 200 * 864e5).toISOString().slice(0, 10), p_monthly: true }).catch(() => ({})),
    ]);
    data = obj;
    if (p) { px = p.px || {}; period = p.period; }
    const pts = (c && c.CPIAUCSL) || []; cpi = pts.length ? +pts[pts.length - 1][1] : null;
    const by = (c && c.HQMCB10YR) || []; bond = by.length ? +by[by.length - 1][1] : null;
  } catch (err) { data = null; }
  if (!data || !Array.isArray(data.rows)) return html(page({ title: `Graham stock screen | ${SITE_NAME}`, description: '', body: '<h1>The Graham stock screen</h1><p class="note">Data is temporarily unavailable.</p>' }), { status: 503, maxAge: 0 });

  const minSales = 1e8 * ((cpi || 330) / CPI_1972);
  const B = bond || 5.9, m = fairMultiple(B), mt = m.toFixed(1), yt = `${(100 / m).toFixed(2)}%`;
  const sizeText = `$${Math.round(minSales / 1e6 / 10) * 10} million`;
  const rows = data.rows.map((a) => { const r = Object.fromEntries(data.cols.map((k, i) => [k, a[i]])); r.px = has(px[r.cik]) ? +px[r.cik] : null; r.x = evaluate(r, r.px, minSales); r.m = modernize(r, r.x, r.px, m); return r; });
  const n = rows.length, cnt = (f) => rows.filter(f).length;
  const quality = rows.filter((r) => r.x.quality);
  const all7 = quality.filter((r) => r.x.cheap === true);
  const enter = rows.filter((r) => r.x.enter && !r.x.quality).sort((a, b) => a.x.pb - b.x.pb);
  const nets = rows.filter((r) => r.x.ncav > 0 && r.px > 0 && r.px < r.x.ncav && r.eps[9] > 0 && !r.x.odd).sort((a, b) => a.px / a.x.ncav - b.px / b.x.ncav);
  const pday = period ? day(period) : 'the latest quarter-end';
  const nq = rows.filter((r) => r.m.quality), now7 = nq.filter((r) => r.m.cheap).sort((a, b) => a.px / a.m.cap - b.px / b.m.cap), lim76 = limit1976(B);
  const list76 = rows.filter((r) => by1976(r, lim76)).sort((a, b) => a.px / last(a) - b.px / last(b));

  // Company checker
  const raw = (url.searchParams.get('t') || '').trim().toUpperCase().slice(0, 12);
  let check = '';
  if (raw) {
    const r = TICKER.test(raw) ? rows.find((q) => q.ticker === raw) : null;
    if (!r) check = `<div class="panel"><p>We could not find annual figures for “${e(raw)}”. The screen covers about ${n.toLocaleString('en-US')} US-listed companies that file 10-K reports.</p></div>`;
    else {
      const x = r.x, y = r.m, count = (t) => Object.values(t).filter((v) => v === true).length;
      const cell = (v, got) => `<td>${mark(v)}<div class="muted small">${got}</div></td>`;
      const line = (name, was, a, now, b) => `<tr><th scope="row">${name}</th>${cell(a, was)}${cell(b, now)}</tr>`;
      const pe = x.odd ? 'Price and earnings are on different share bases' : has(x.pe) ? `${x1(x.pe)} times at ${usd(r.px)}` : 'No price available';
      const years = has(r.m_cfoy) ? `cash came in ${r.m_cfon} of ${r.m_cfoy} years` : 'no cash flow data', lost = x.full ? (x.deficits ? `${x.deficits} losing year${x.deficits > 1 ? 's' : ''}` : 'No losing years') : 'Fewer than 10 years of data';
      const divs = r.div_streak ? `Dividends ${r.div_streak} year${r.div_streak > 1 ? 's' : ''} running` : 'No dividend found', grew = has(x.growth) ? `${x.growth >= 0 ? '+' : ''}${x.growth.toFixed(0)}%` : '—';
      const buys = has(r.m_bbn) ? `${divs}; buybacks in ${r.m_bbn} of ${r.m_yrs} years, share count ${has(r.m_shch) ? `${r.m_shch > 0 ? '+' : ''}${r.m_shch.toFixed(0)}%` : 'not known'}` : divs;
      const cashYield = has(y.cps) && r.px > 0 && !x.odd ? `Free cash after stock pay is ${(y.cps / r.px * 100).toFixed(1)}% of the price` : 'Free cash flow or price missing';
      check = `<div class="panel" id="result"><h2><a href="${companyLink(r.ticker)}">${e(companyName(r.name))} (${e(r.ticker)})</a></h2>
<p><strong>Passes ${count(x.t)} of the 5 quality tests as Graham wrote them, and ${count(y.t)} of 5 in today’s version.</strong> ${x.cap && y.cap ? `The most the price rules allow is <strong>${usd(x.cap)}</strong> a share in the original and <strong>${usd(y.cap)}</strong> in today’s version.` : x.cap ? `The most the original price rules allow is <strong>${usd(x.cap)}</strong> a share. Today’s version cannot be worked out, because a figure is missing.` : y.cap ? `The original price rules cannot be used, because book value is not positive. Today’s version allows up to <strong>${usd(y.cap)}</strong> a share.` : 'The price rules cannot be used, because average earnings are not positive or a figure is missing.'}</p>
${y.part ? `<p><strong>Careful:</strong> ${SHRUNK}</p>` : ''}
<div class="table-wrap"><table class="playbook tw-check"><thead><tr><th>Test</th><th>As written</th><th>Today’s version</th></tr></thead><tbody>
${line('1. Large enough', `Sales ${money(r.revenue)}`, x.t.size, 'Same', y.t.size)}
${line('2. Debt it can carry', x.fin ? 'Does not report current assets, which is typical of banks and insurers' : `Current ratio ${x2(x.cr)}; long-term debt ${has(r.ltd) ? money(r.ltd) : 'not reported separately'}, working capital ${money(x.wc)}`, x.t.finance, x.fin ? 'Not suited to banks and insurers' : debtWords({ cov: r.m_cov, nd: r.m_nd, fcf3: r.m_fcf3, known: r.m_known }, money), y.t.finance)}
${line('3. Steady profits', lost, x.t.stable, x.fin ? `${lost}; cash flow is not used for banks and insurers` : `${lost}; ${years}`, y.t.stable)}
${line('4. Pays its owners', divs, x.t.dividend, buys, y.t.dividend)}
${line('5. Growing', `Earnings a share ${grew}`, x.t.growth, 'Same', y.t.growth)}
${line('6. Price and earnings', `${pe}. Limit 15`, x.odd || !has(x.pe) ? null : x.pe <= 15, x.odd || !has(x.pe) ? pe : `${x1(x.pe)} times. Limit ${mt}`, y.earn)}
${line('7. Something solid behind the price', x.odd ? '—' : has(x.pb) ? `${x2(x.pb)} times book` : 'Book value is not positive', x.odd || !has(x.pb) ? null : x.pb <= 1.5 || (has(x.pe) && x.pe * x.pb <= 22.5), cashYield, y.solid)}
</tbody></table></div>
${x.cap || y.cap ? `<form class="controls" data-graham data-eps="${x.eps3}" data-bv="${x.bvps || ''}" data-cap="${x.cap || ''}" data-now="${y.cap || ''}"><label>Price today $ <input type="number" step="0.01" min="0" inputmode="decimal" name="price" value="${has(r.px) && !x.odd ? r.px : ''}"></label><output aria-live="polite"></output></form>` : ''}
<p class="note">Average earnings ${usd(x.eps3)} a share (last three fiscal years, through ${e(String(r.fy).slice(2))}); book value ${usd(x.bvps)} a share${r.bs_date ? ` (${e(day(r.bs_date))})` : ''}${has(y.cps) ? `; free cash flow after stock pay ${usd(y.cps)} a share` : ''}. The price shown is from ${e(pday)}, implied by 13F filings; enter today’s price for a current answer.</p></div>`;
    }
  }

  const list = (rs, cols) => rs.map((r) => `<tr><td><a href="${companyLink(r.ticker)}"><strong>${e(r.ticker)}</strong></a> <span class="muted">${e(companyName(r.name))}</span></td>${cols.map((c) => `<td class="num">${c(r)}</td>`).join('')}</tr>`).join('');
  const sorted = [...quality].sort((a, b) => ((a.px && a.x.cap && !a.x.odd ? a.px / a.x.cap : 99) - (b.px && b.x.cap && !b.x.odd ? b.px / b.x.cap : 99)));
  const ratio = (r) => (r.px && r.x.cap && !r.x.odd ? `<span class="${r.px <= r.x.cap ? 'up' : 'down'}">${Math.round(r.px / r.x.cap * 100)}%</span>` : '—');
  const of = (k) => `<strong>${k.toLocaleString('en-US')}</strong> of ${n.toLocaleString('en-US')} pass`;
  const saved = rows.filter((r) => r.x.t.finance === false && r.m.t.finance === true).sort((a, b) => b.revenue - a.revenue).slice(0, 4).map((r) => e(companyName(r.name).replace(/(\.com)?,? (Inc|Corp|Co|Ltd|Company|Corporation|Group Inc)\.?$/i, '')));
  const names = saved.length > 1 ? `${saved.slice(0, -1).join(', ')} and ${saved[saved.length - 1]}` : '';
  const tests = [
    { q: 'Is it big enough?', keep: true, was: 'Sales of at least $100 million a year, in 1972 dollars.', now: `Sales of at least ${sizeText}. Only the dollars have changed.`, wasN: of(cnt((r) => r.x.t.size)),
      why: `Small firms get hit harder by bad luck, now as then. Consumer prices are ${((cpi || 330) / CPI_1972).toFixed(1)} times what they were at the start of 1972, so we moved the line with them. Jason Zweig, who edits the book now, asks for much more: a market value of $15 billion, or net worth of $5 billion and sales of $10 billion (2024 edition). ${now7.length ? `Of the ${now7.length} companies that pass all of today’s tests, ${now7.filter((r) => r.px * r.shares >= 15e9 || (r.equity >= 5e9 && r.revenue >= 10e9)).length} are that large.` : ''}` },
    { q: 'Can it carry its debts?', was: 'Current assets at least twice current liabilities, and long-term debt no larger than the difference between the two.', wasN: of(cnt((r) => r.x.t.finance === true)),
      now: `Over up to seven years, profit after tax covers interest and a third of the rent at least ${COVER} times. And ${REPAY === 4 ? 'four' : REPAY} years of free cash flow would repay any long-term debt left after using up cash and short-term investments.`, nowN: of(cnt((r) => r.m.t.finance === true)),
      why: `Companies used to need a thick cushion of stock and unpaid bills. Faster ordering and payment shrank it: apart from cash, working capital fell from 28.9% of assets in the 1970s to 6.5% in the 2010s (${SRC.wc}).${names ? ` That is why ${names} fail the old test.` : ''} Graham had another way to judge debt. For bonds he asked how many times profit covers the fixed charges, and his minimum for an industrial company was ${COVER} times after tax. We use that number. The four-year limit is ours. <a href="#proof">In our test</a>, 13% of the companies that passed only the new rule had a losing year within three years. Of those that passed only the old one, 47% did. Our first draft let any company with more cash than debt pass. But half of those whose profits did not cover their interest well had a losing year soon after, so cover is now required of everyone.` },
    { q: 'Has it made money every year?', was: 'A profit in each of the last 10 years.', wasN: of(cnt((r) => r.x.t.stable === true)),
      now: 'The same, and the business also brought in cash in every one of those years.', nowN: of(cnt((r) => r.m.t.stable === true)),
      why: `We expected to loosen this rule. Since 2001 a company that overpaid for another one no longer spreads that cost over up to 40 years. It takes the loss when it admits the mistake (${SRC.goodwill}), so one bad year can sit in a healthy record. But a single loss turned out to be a real warning. Of the companies with one losing year behind them, 33% lost money again within three years, against 16% of those with a clean record. Even where the business itself had made money and brought in cash every year, so that the loss was probably a write-off, it was 32%. So his rule stays. We added cash because a profit on paper can hide trouble. Among companies with no losing years, 29% of those that had once run short of cash did so again within three years. For the others it was 5%.` },
    { q: 'Does it pay its owners?', was: 'Dividends without a break. He wanted 20 years. Digital SEC data does not go back that far, so we require 10.', wasN: of(cnt((r) => r.x.t.dividend)),
      now: 'The same, or buybacks in at least eight years out of ten that left fewer shares than at the start.', nowN: of(cnt((r) => r.m.t.dividend)),
      why: `In 1972 a company buying its own shares risked being accused of moving the price. The SEC wrote safe rules for it in 1982 (${SRC.buyback}). S&amp;P 500 companies now spend more this way than on dividends: $1.02 trillion against $665 billion in the year to September 2025 (${SRC.spx}). Many buybacks only replace shares handed to staff, so we ask that the share count really fell. In our test the companies this lets in were as safe as the dividend payers: 21% had a losing year within three years, against 22%.` },
    { q: 'Is it growing?', keep: true, was: 'Earnings per share up by at least a third in 10 years, comparing three-year averages.', wasN: of(cnt((r) => r.x.t.growth === true)),
      why: 'We checked whether inflation had made it too easy. Between the middle years of the two averages, consumer prices rose 27% in his day (1963 to 1970) and 28% now (2017 to 2024). So the test still asks what it asked then: has the company at least kept ahead of prices?' },
    { q: 'Is the price fair for what it earns?', was: 'No more than 15 times three-year average earnings.', wasN: of(cnt((r) => r.x.pe !== null && !r.x.odd && r.x.pe <= 15)),
      now: `No more than ${mt} times. At that price the company earns ${yt} on what you pay${m < TOP ? ', the same as high-grade 10-year company bonds' : ''}. Never more than ${TOP} times, however low rates go.`, nowN: of(cnt((r) => r.m.earn === true)),
      why: `This is his rule as well. Just before he tried the seven tests on the Dow, he wrote that a group of stocks should earn at least as much on its price as good bonds pay. With bonds at 7.5% that meant 13.3 times. A fixed 15 takes no notice of interest rates. The ceiling of ${TOP} comes from <a href="/playbooks/graham-dodd-stock-test">Security Analysis</a>. Without it, the bond yield of 2020 would have allowed more than 40 times. Jason Zweig does the same sum in the 2024 edition of the book. With bonds at 4.9% he gets 20.4 times at the most, and about 16 for a typical holding.` },
    { q: 'Is there something solid behind the price?', was: 'No more than 1.5 times book value. A lower P/E can offset a higher price-to-book, as long as the two multiplied stay at or under 22.5.', wasN: of(cnt((r) => r.x.pb !== null && !r.x.odd && (r.x.pb <= 1.5 || (r.x.pe !== null && r.x.pe * r.x.pb <= 22.5)))),
      now: `Free cash flow, after counting stock pay as a cost, is at least ${yt} of the price. Or his own rule passes once five years of research spending are added to book value.`, nowN: of(cnt((r) => r.m.solid === true)),
      why: `Accounts put a factory on the books, but not research or a brand the company built itself. In 1975 the average public company spent almost seven times as much on plant and equipment as on research. By 2015 it spent more on research (${SRC.rnd}). Buybacks above book value distort the figure too, one reason Buffett stopped using it to measure Berkshire (${SRC.book2018}). Graham himself left it out of his last set of rules (${SRC.g1976}). Cash is harder to argue with. Stock pay is a cost because someone has to buy those shares back.` },
  ];
  const faq = [
    ['What is the highest price shown for each company?', 'In the original version it is the largest share price that satisfies both of Graham’s price rules at once: 15 times average earnings of the last three years, and a P/E times P/B product of no more than 22.5. The second part is often called the Graham number. Today’s version works the same way with its own two rules.'],
    ['Why do so few companies pass the original tests?', `Graham’s limits were strict even in 1970, when only five of the 30 Dow stocks met all seven. Many strong companies today also run with little working capital on purpose, which fails the two-to-one test, and most sell far above 1.5 times book value.`],
    ['Which version should I use?', 'Look at both. The original tells you what Graham would have accepted. Today’s version asks the same seven questions with measures that fit how companies work now. If a company fails only the original debt test, find out why its current ratio is low before you worry. If it fails today’s debt test, take that seriously.'],
    ['Did Graham approve these changes?', 'No. He died in 1976. Several of the replacement measures are his own, taken from other parts of his work, and we say which cut-offs are ours.'],
    ['Does passing mean a stock is a good buy?', 'No. The tests remove weak or expensive companies; they do not predict returns. Graham expected some picks to disappoint and wanted 10 to 30 different holdings so that no single mistake would matter much.'],
    ['Why are banks and utilities missing?', 'Banks and insurers do not report current assets, so the financial-strength test cannot be run. Graham exempted utilities from the current-ratio test and used other standards for them; this screen does not, so most utilities fail it.'],
  ];
  const ld = { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) };

  const all = (rs) => list(rs, [(r) => (r.px && r.m.cap && !r.x.odd ? `<strong class="${r.m.cheap ? 'up' : r.m.part ? 'flat' : 'down'}">${Math.round(r.px / r.m.cap * 100)}%${r.m.part ? '*' : ''}</strong>` : '—'), (r) => (r.px && !r.x.odd ? usd(r.px) : '—'), (r) => usd(r.m.cap), (r) => x1(r.x.pe), (r) => (r.m.cps && r.px && !r.x.odd ? `${(r.m.cps / r.px * 100).toFixed(1)}%` : '—'), (r) => (has(r.m_cov) ? (r.m_cov >= 100 ? '100+' : x1(r.m_cov)) : 'No interest'), (r) => (r.x.quality ? 'Yes' : 'No')]);
  const head = '<thead><tr><th>Company</th><th class="num">Price vs. limit</th><th class="num">Price</th><th class="num">Highest price</th><th class="num">Price / 3-year earnings</th><th class="num">Cash yield after stock pay</th><th class="num">Interest and rent cover</th><th class="num">Passes the original quality tests</th></tr></thead>';
  const rest = nq.filter((r) => !r.m.cheap).sort((a, b) => (a.px && a.m.cap && !a.x.odd ? a.px / a.m.cap : 99) - (b.px && b.m.cap && !b.x.odd ? b.px / b.m.cap : 99));
  const body = `<p class="crumbs"><a href="/playbooks">Investor playbooks</a> · Benjamin Graham</p>
<h1>The Graham stock screen: his seven tests, then and now</h1>
<p class="lede">In The Intelligent Investor, Benjamin Graham gave cautious investors seven tests to run before buying a stock: five about the business and two about the price. Some of his yardsticks belong to 1972. We run the tests on ${n.toLocaleString('en-US')} US companies twice: as he wrote them, and with the outdated measures replaced. Under each change we say why.</p>
<div class="table-wrap"><table class="playbook tw-sum"><thead><tr><th>Companies that pass</th><th class="num">As written</th><th class="num">Today’s version</th></tr></thead><tbody>
<tr><th scope="row">All five quality tests</th><td class="num"><a href="#list">${quality.length}</a></td><td class="num"><a href="#today">${nq.length}</a></td></tr>
<tr><th scope="row">Both price tests too, at ${e(pday)} prices</th><td class="num">${all7.length || 'None'}</td><td class="num"><a href="#today">${now7.length || 'None'}</a></td></tr>
</tbody></table></div>
<p class="note">The method, explained: <a href="/analysis/graham-seven-stock-tests">Graham’s seven stock tests</a>. For the market as a whole, see the <a href="/playbooks/graham-market-check">Graham market check</a>. To see how much of a price rests on past earnings, try the <a href="/playbooks/graham-dodd-stock-test">Graham and Dodd stock test</a>.</p>
<form class="controls" method="get" action="/playbooks/graham-stock-screen#result"><label>Check a company <input type="text" name="t" value="${e(raw)}" placeholder="Ticker, e.g. KO" autocomplete="off" maxlength="12" required></label><button type="submit" class="btn">Run both versions</button></form>
${check}
<h2 id="tests">The seven tests, what we changed and why</h2>
${twins(tests, 'Graham, 1973 edition')}
<h2 id="proof">Did the changes help? We tested them</h2>
<p>A new rule should do its job better than the old one. The job of the quality tests is to keep you out of companies that get into trouble. So we looked at what happened to US companies in the three years after each version passed them.</p>
<div class="table-wrap"><table class="playbook tw-sum"><thead><tr><th>In the next three years</th><th class="num">All companies</th><th class="num">Passed the original</th><th class="num">Passed today’s version</th></tr></thead><tbody>
<tr><th scope="row">Had at least one losing year</th><td class="num">33%</td><td class="num">8.8%</td><td class="num"><strong>6.2%</strong></td></tr>
<tr><th scope="row">Had a year when the business used up cash</th><td class="num">13%</td><td class="num">3.5%</td><td class="num"><strong>2.0%</strong></td></tr>
<tr><th scope="row">Earned at least a third less a share, on average</th><td class="num">17%</td><td class="num">14%</td><td class="num"><strong>12%</strong></td></tr>
<tr><th scope="row">Times a company passed</th><td class="num">${TEST.cases.toLocaleString('en-US')}</td><td class="num">284</td><td class="num">1,161</td></tr>
</tbody></table></div>
<p>Today’s version finds about four times as many companies, and they stayed out of trouble a little more often. Most of the gain comes from the debt test. In every one of the eight starting years, the companies that only the new debt rule accepted lost money less often than those that only the old rule accepted.</p>
<p><strong>The price tests did not add to returns in these years.</strong> The typical company returned about 23% over three years. Those that passed the quality tests returned about 34% (original) and 36% (today’s version). Adding the price tests lowered that to 14%, from only 31 cases, and 33%. Cheap stocks in general did poorly from 2008 to 2023 (${SRC.value}), so this may say more about the years than about the rule. It is still a reason not to expect too much from a low price alone.</p>
<p class="note">${testNote} Returns are middle values, with dividends. We hold no long price history, so we worked them out from the market value that companies print on the cover of the annual report once a year. They are rough, and only cases with a figure three years later count.</p>
<h2 id="today">Companies that pass all of today’s tests</h2>
<p>${now7.length ? `${now7.length} companies pass the five quality tests and were priced within both price rules on ${e(pday)}, cheapest first.` : `No company passes all seven at ${e(pday)} prices.`} It is a list to start reading from, not a list to buy.</p>
${now7.length ? `<div class="table-wrap"><table class="fit gd-list">${head}<tbody>${all(now7)}</tbody></table></div>` : ''}
<details class="tw-more"><summary>Show the ${rest.length} that pass the quality tests but cost too much</summary><div class="table-wrap"><table class="fit gd-list">${head}<tbody>${all(rest)}</tbody></table></div>
<p class="note">* The newest quarter is much smaller than the last fiscal year suggests, because part of the business is gone or because sales are seasonal. We leave these companies out of the list above until the next annual report.</p></details>
<h2 id="list">Companies that pass his original quality tests</h2>
<p class="note">Sorted from cheapest to most expensive against Graham’s limit. A figure of 100% or less means the ${e(pday)} price was within his rules. Prices are implied by 13F filings and are not current; use the checker above with today’s price.</p>
<div class="table-wrap"><table><thead><tr><th>Company</th><th class="num">Current ratio</th><th class="num">10-year EPS growth</th><th class="num">3-year avg. EPS</th><th class="num">Highest price he would pay</th><th class="num">Price, ${e(period || '')}</th><th class="num">Price vs. limit</th></tr></thead><tbody>${list(sorted, [(r) => x1(r.x.cr), (r) => `+${r.x.growth.toFixed(0)}%`, (r) => usd(r.x.eps3), (r) => `<strong>${usd(r.x.cap)}</strong>`, (r) => (r.px && !r.x.odd ? usd(r.px) : '—'), ratio])}</tbody></table></div>
<h2 id="last">Graham’s own update, 1976</h2>
<p>Shortly before he died, Graham boiled his method down to two tests (${SRC.g1976}). Pay no more than 100 divided by twice the yield on top-rated bonds, and never more than 10 times last year’s earnings. And buy only companies whose owners have paid for at least half of the assets. He wanted about 30 of them, each sold after a gain of 50% or at the end of the second year. With bonds at ${B.toFixed(2)}% his limit is ${lim76.toFixed(1)} times. That is far stricter than either version above.</p>
<p>${list76.length ? `${list76.length} companies met both tests at ${e(pday)} prices: ${list76.slice(0, 40).map((r) => `<a href="/playbooks/graham-stock-screen?t=${encodeURIComponent(r.ticker)}#result">${e(r.ticker)}</a> (${x1(r.px / last(r))})`).join(', ')}. The figure is the price divided by last year’s earnings. Many are cheap because last year’s earnings were unusually high or because investors expect them to fall.` : `No company met both tests at ${e(pday)} prices.`}</p>
<h2 id="enterprising">The looser list for active investors</h2>
<p>For readers willing to do more work, Graham relaxed the tests and accepted smaller companies: current assets at least 1.5 times current liabilities, debt within 110% of working capital, no loss in five years, some dividend, earnings higher than four years earlier, and a price under 10 times earnings and 1.2 times book value (he used tangible book value; we use total book value, which is more lenient). ${enter.length ? `${enter.length} companies met them at ${e(pday)} prices.` : `No company we track met all of them at ${e(pday)} prices.`}</p>
${enter.length ? `<div class="table-wrap"><table><thead><tr><th>Company</th><th class="num">Sales</th><th class="num">Current ratio</th><th class="num">Price / latest EPS</th><th class="num">Price / book</th></tr></thead><tbody>${list(enter.slice(0, 40), [(r) => money(r.revenue), (r) => x1(r.x.cr), (r) => x1(r.px / r.eps[9]), (r) => x2(r.x.pb)])}</tbody></table></div>` : ''}
<h2 id="net-nets">Selling for less than working capital</h2>
<p>Graham’s favorite bargain was a profitable company priced below its current assets minus everything it owes, so the buyer pays nothing for buildings, equipment or brand. He aimed to pay two thirds of that figure or less, and to own many at once. ${nets.length ? `${nets.length} profitable ${nets.length === 1 ? 'company' : 'companies'} in our data sold below it at ${e(pday)}.` : `No profitable company in our data sold below it at ${e(pday)}, much as he found in the expensive markets of the 1960s.`} That is normal now. At the end of 2023 about 80 of 3,100 US stocks sold below this figure, and most were tiny drug developers without profits (AJO Vista, quoted in the 2024 edition). Like Graham, we leave out companies that lose money.</p>
${nets.length ? `<div class="table-wrap"><table><thead><tr><th>Company</th><th class="num">Net current assets per share</th><th class="num">Price</th><th class="num">Price / net current assets</th></tr></thead><tbody>${list(nets.slice(0, 30), [(r) => usd(r.x.ncav), (r) => usd(r.px), (r) => `${Math.round(r.px / r.x.ncav * 100)}%`])}</tbody></table></div>` : ''}
<h2 id="mix">How much to hold in stocks at all</h2>
<p>Graham’s starting point was half stocks, half high-quality bonds, moved back into line whenever the split drifted by about five points, and never outside 25% to 75%.</p>
<form class="controls" data-graham-mix><label>Stocks $ <input type="number" name="s" min="0" step="100" value="60000"></label><label>Bonds and cash $ <input type="number" name="b" min="0" step="100" value="40000"></label><label>Target in stocks <select name="t"><option>25</option><option>40</option><option selected>50</option><option>60</option><option>75</option></select>%</label><output aria-live="polite"></output></form>
<h2 id="faq">Questions</h2>
<div class="faq">${faq.map(([q, a]) => `<h3>${e(q)}</h3><p>${e(a)}</p>`).join('')}</div>
<h2>How we calculate it</h2>
<p class="note">Annual and balance-sheet figures come from company XBRL filings with the SEC (frames API), rebuilt daily; last built ${e(data.built || '')}. Earnings are diluted earnings per share; earlier years are restated for stock splits we detect from share counts and the latest quarter, so a few companies may be misread. Book value is shareholders’ equity divided by diluted shares and includes goodwill. If a company does not report long-term debt separately, we use everything it owes beyond a year as an upper limit; if that is more than its working capital, the test is marked “No data.” Prices are the median value per share in 13F filings for ${e(pday)}. Today’s version uses the same filings: interest coverage counts a third of rent, as Graham did; stock pay is share-based compensation; research spending is written off evenly over five years; and buybacks are cash spent on the company’s own shares. Bond yields are the 10-year point of the US Treasury’s high-quality corporate curve (${B.toFixed(2)}%), which includes bonds rated A and better, so it runs a little above the AAA yield Graham used in 1976. This page applies ideas from The Intelligent Investor (Benjamin Graham, revised edition 1973) in our own words and is not affiliated with the book’s publisher or Graham’s estate. A screen is a starting point for research, not a recommendation to buy or sell. Not investment advice.</p>`;
  return html(page({
    title: `Benjamin Graham Stock Screen: His 7 Tests, Then and Now | ${SITE_NAME}`,
    description: `Benjamin Graham’s seven tests from The Intelligent Investor, run on ${n.toLocaleString('en-US')} US companies as he wrote them and in a version updated for today, with the reason for each change. Check any ticker.`,
    canonical: `${origin}/playbooks/graham-stock-screen`, body, jsonld: ld,
    crumbs: [['Home', '/'], ['Investor playbooks', '/playbooks'], ['Graham stock screen', '/playbooks/graham-stock-screen']],
    scripts: '<script src="/graham.js?v=2" defer></script>',
  }), { maxAge: 3600 });
}
