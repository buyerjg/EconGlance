// /playbooks/buffett-look-through-earnings — Warren Buffett's "look-through" way of reading a stock portfolio.
// Per-share profit comes from fin/graham.json (split-adjusted), dividends and cash flow from fin/company/<cik>.json,
// both in R2. Share counts are typed and kept in the visitor's browser (public/buffett.js); we never receive them.
import { rpc, escapeHtml as e } from './_lib.js';
import { page, html, SITE_NAME } from './_layout.js';
import { TICKER, companyName, companyLink, moneyWords, money } from './_fin.js';

const PATH = '/playbooks/buffett-look-through-earnings';
const MAX = 12;         // companies per statement
const GOOD = 0.10;      // extra yearly profit per $1 kept that we call good (our cut-off, not his)
const ALIAS = { GOOG: 'GOOGL', 'BRK-A': 'BRK-B' };
const has = (v) => v !== null && v !== undefined && isFinite(v);
const sum = (xs) => xs.reduce((a, b) => a + b, 0), mean = (xs) => sum(xs) / xs.length;
const usd = (v) => (has(v) ? `${v < 0 ? '−' : ''}$${Math.abs(v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : '—');
const day = (d) => new Date(d + 'T12:00:00Z').toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
const letter = (y) => `<a href="https://www.berkshirehathaway.com/letters/${y}.html" rel="noopener" target="_blank">${y} letter</a>`;

export function tickers(raw) {
  const out = [];
  for (const w of String(raw || '').toUpperCase().slice(0, 200).split(/[\s,;]+/)) {
    const t = ALIAS[w.replace(/\./g, '-')] || w.replace(/\./g, '-');
    if (t && TICKER.test(t) && !out.includes(t)) out.push(t);
  }
  return out.slice(0, MAX);
}

// One company. r: row object from graham.json (eps: ten years, oldest first, today's share basis); h: company history from R2.
export function evaluate(r, h) {
  const y1 = +String(r.fy).slice(2, 6), eps = [...(r.eps || [])];
  const by = Object.fromEntries(((h && h.annual) || []).map((a) => [a.period, a.vals || {}]));
  const vals = eps.map((_, i) => by[`CY${y1 - 9 + i}`] || {});
  // Fill a year without reported EPS (American Express before 2019) from net income and shares, on the next year's share basis.
  for (let i = eps.length - 2; i >= 0; i--) {
    const v = vals[i], n = vals[i + 1];
    if (!has(eps[i]) && has(eps[i + 1]) && has(v.net_income) && v.diluted_shares > 0 && n.diluted_shares > 0 && Math.abs(n.diluted_shares / v.diluted_shares - 1) < 0.25 && +n.net_income) {
      eps[i] = (v.net_income / v.diluted_shares) * (eps[i + 1] / (n.net_income / n.diluted_shares));
    }
  }
  // Profit divided by profit per share must give a steady share count; a jump means a split we missed, so claim nothing.
  const sh = eps.map((x, i) => (has(x) && Math.abs(x) >= 0.1 && +vals[i].net_income * x > 0 ? vals[i].net_income / x : null)).filter(has);
  const steady = sh.every((s, i) => !i || (s / sh[i - 1] < 1.8 && s / sh[i - 1] > 0.55));
  const told = vals.map((v) => (has(v.dps) ? +v.dps : has(v.dividends) ? +v.dividends : null)), first = told.findIndex((q) => q > 0);
  const pays = first >= 0, none = pays && told.slice(0, first).includes(0); // did not pay before the first dividend
  // Dividends per share on the same share basis as eps: reported per share where there is one, else total cash paid.
  const dps = eps.map((x, i) => {
    const v = vals[i];
    if (!pays || (none && i < first)) return h ? 0 : null;
    if (!has(x)) return null;
    if (has(v.dps) && Math.abs(v.eps_diluted) >= 0.05) return (+v.dps * x) / +v.eps_diluted;
    if (has(v.dividends) && +v.net_income) return (+v.dividends * x) / +v.net_income;
    return null;
  });
  const last = eps[9], paid = dps[9];
  // Kept money: the seven years between the first three-year average and the last one.
  const mid = [1, 2, 3, 4, 5, 6, 7];
  const full = eps.length === 10 && steady && eps.every(has) && mid.every((i) => has(dps[i]));
  const kept7 = full ? sum(mid.map((i) => eps[i] - dps[i])) : null;
  const rise = full ? mean(eps.slice(7)) - mean(eps.slice(0, 3)) : null;
  // No ratio where little was kept, or where a losing year makes the comparison flattering.
  const little = full && kept7 < 0.25 * sum(mid.map((i) => Math.abs(eps[i])));
  const uneven = full && !little && rise > 0 && eps.slice(0, 8).some((x) => x <= 0);
  const per1 = full && !little && !uneven ? rise / kept7 : null;
  const v = vals[9], bank = !has(r.ca);
  const cash = !bank && has(v.op_cash_flow) && has(v.capex) && r.shares > 0 ? (v.op_cash_flow - Math.abs(v.capex)) / r.shares : null;
  return { eps: has(last) ? last : null, dps: has(paid) ? paid : null, kept7, rise, per1, full, little, uneven, cash, bank };
}

async function load(env, want) {
  const [data, prices, obs, berk] = await Promise.all([
    env.FIN && env.FIN.get ? env.FIN.get('fin/graham.json').then((o) => (o ? o.json() : null)) : null,
    rpc(env, 'tt_13f_prices').catch(() => null),
    rpc(env, 'tt_obs', { p_ids: ['DGS10'], p_start: new Date(Date.now() - 40 * 864e5).toISOString().slice(0, 10), p_monthly: false }).catch(() => ({})),
    want ? null : rpc(env, 'tt_investor', { p_slug: 'berkshire-hathaway', p_full: false }).catch(() => null),
  ]);
  if (!data || !Array.isArray(data.rows)) return null;
  const at = data.cols.indexOf('ticker'), find = new Map(data.rows.map((a) => [a[at], a]));
  let list = want, own = null, share = null;
  if (!want) {
    own = new Map();
    for (const x of (berk && berk.holdings) || []) if (x.ticker && !x.put_call) { const o = own.get(x.ticker) || { shares: 0, pct: 0 }; o.shares += +x.shares; o.pct += +x.pct || 0; own.set(x.ticker, o); }
    list = [...own.keys()].filter((t) => find.has(t)).sort((a, b) => own.get(b).pct - own.get(a).pct).slice(0, 10);
    share = sum(list.map((t) => own.get(t).pct));
  }
  const px = (prices && prices.px) || {};
  const rows = (await Promise.all(list.map(async (t) => {
    const a = find.get(t);
    if (!a) return { t, miss: true };
    const r = Object.fromEntries(data.cols.map((k, i) => [k, a[i]]));
    const h = await env.FIN.get(`fin/company/${r.cik}.json`).then((o) => (o ? o.json() : null)).catch(() => null);
    const x = evaluate(r, h);
    if (!has(x.eps)) return { t, miss: true };
    const p = has(px[r.cik]) ? +px[r.cik] : null, y = p > 0 ? (x.eps / p) * 100 : null;
    return { t, r, x, px: p, yld: y !== null && y < 40 ? y : null, own: own ? own.get(t).shares : null };
  })));
  const pts = (obs && obs.DGS10) || [], last = pts[pts.length - 1];
  return { rows: rows.filter((q) => !q.miss), miss: rows.filter((q) => q.miss).map((q) => q.t), built: data.built, period: prices && prices.period, bond: last ? { d: last[0], v: +last[1] } : null, berk, share };
}

const kept = (x) => (has(x.dps) ? x.eps - x.dps : null);
const verdict = (x) => {
  if (!x.full) return ['No data', 'flat', 'Fewer than ten comparable years'];
  if (x.little) return ['Little kept', 'flat', 'It paid out most of its profit, or lost money, so there is little to judge'];
  if (x.uneven) return ['Uneven', 'flat', 'A losing year in the period would make the answer look better than it is'];
  return x.per1 >= GOOD ? ['Working', 'up', ''] : x.per1 > 0 ? ['Slow', 'flat', ''] : ['Not working', 'down', ''];
};
const cents = (v) => (v < 0 ? `lost ${Math.round(-v * 100)}¢` : `${Math.round(v * 100)}¢`);

function checks(L) {
  return `<div class="table-wrap"><table class="playbook"><thead><tr><th>Company</th><th>Is the money it kept working?</th><th>Does the profit show up as cash?</th><th>What do you get for the price?</th></tr></thead><tbody>${L.rows.map(({ t, r, x, px, yld }) => {
    const [label, tone, why] = verdict(x);
    const c1 = `<span class="pill ${tone}">${label}</span><div class="num-big">${has(x.per1) ? `${cents(x.per1)} per $1` : '—'}</div><div class="muted small">${why || `Kept ${usd(x.kept7)} a share over seven years; yearly profit ${x.rise >= 0 ? 'rose' : 'fell'} ${usd(Math.abs(x.rise))}`}</div>`;
    const c2 = x.bank ? '<div class="num-big">—</div><div class="muted small">Not a fair test for banks, insurers and similar companies</div>'
      : !has(x.cash) ? '<div class="num-big">—</div><div class="muted small">Not reported</div>'
      : `<div class="num-big">${usd(x.cash)}</div><div class="muted small">a share after all capital spending, against ${usd(x.eps)} of reported profit</div>`;
    const c3 = x.eps <= 0 ? `<div class="num-big">—</div><div class="muted small">It lost money in its latest year${has(px) ? `; price ${usd(px)}` : ''}</div>` : has(yld) ? `<div class="num-big">${yld.toFixed(1)}%</div><div class="muted small">a year in profit at ${usd(px)} a share</div>` : '<div class="num-big">—</div><div class="muted small">No comparable price</div>';
    return `<tr><th scope="row"><a href="${companyLink(t)}">${e(t)}</a><div class="muted small">${e(companyName(r.name))}</div></th><td>${c1}</td><td>${c2}</td><td>${c3}</td></tr>`;
  }).join('')}</tbody></table></div>`;
}

const fyEnd = (r) => (r.fy_end ? new Date(r.fy_end + 'T12:00:00Z').toLocaleDateString('en-US', { month: 'short', year: 'numeric', timeZone: 'UTC' }) : String(r.fy).slice(2));

function mine(L) {
  const rows = L.rows.map(({ t, r, x }) => `<tr data-own="${e(t)}" data-eps="${x.eps}" data-dps="${has(x.dps) ? x.dps : ''}"><th scope="row"><a href="${companyLink(t)}">${e(t)}</a><div class="muted small">Year to ${e(fyEnd(r))}</div></th><td><input type="number" min="0" step="any" inputmode="decimal" aria-label="Shares of ${e(t)} you own" class="own-n"></td><td class="num" data-out>—</td><td class="num">${usd(x.eps)}</td><td class="num">${usd(x.dps)}</td><td class="num">${usd(kept(x))}</td></tr>`).join('');
  return `<div id="result"><h2>Your statement</h2>
<p>Type how many shares you own. “Your profit” is your part of what the company earned. The other figures are for one share, from its latest annual report.</p>
<div class="table-wrap"><table data-own-table><thead><tr><th>Company</th><th>Shares you own</th><th class="num">Your profit</th><th class="num">Per share</th><th class="num">Paid out</th><th class="num">Kept</th></tr></thead><tbody>${rows}</tbody></table></div>
<div class="panel" aria-live="polite"><p data-own-sum>Enter your share counts to see your total.</p><p class="mq-actions"><button type="button" class="btn" data-own-save hidden>Save today’s total</button> <button type="button" class="link-btn" data-own-clear hidden>Clear everything</button></p><ul class="mini" data-own-log></ul></div>
<p class="note">Your share counts and saved totals stay in this browser. We never see them.</p>
<h2 id="checks">Three questions for each company</h2>
${checks(L)}</div>`;
}

function berkshire(L) {
  const T = (f) => sum(L.rows.map((q) => q.own * (f(q.x) || 0)));
  const total = T((x) => x.eps), paid = T((x) => x.dps), q = day(L.berk.period);
  const loss = L.rows.filter((r) => r.x.eps < 0).map((r) => companyName(r.r.name));
  const rows = L.rows.map(({ t, r, x, own }) => `<tr><th scope="row"><a href="${companyLink(t)}">${e(companyName(r.name))}</a></th><td class="num"><strong>${money(own * x.eps)}</strong></td><td class="num">${has(x.dps) ? money(own * x.dps) : '—'}</td><td class="num">${has(x.dps) ? money(own * kept(x)) : '—'}</td><td class="num">${(own / 1e6).toFixed(1)}M</td></tr>`).join('');
  return `<h2 id="berkshire">Berkshire’s own statement</h2>
<p>Here is the method on Berkshire Hathaway’s ${L.rows.length} largest US-listed holdings that we have figures for, ${L.share.toFixed(0)}% of its reported stock portfolio. For the shares it held on ${e(q)}, its part of those companies’ latest yearly profit was <strong>${moneyWords(total)}</strong>. About ${moneyWords(paid)} of that was paid out as dividends. The other ${moneyWords(total - paid)} stayed inside the companies, where most investors never think to count it.${loss.length ? ` The total includes a loss at ${e(loss.join(' and '))}.` : ''}</p>
<div class="table-wrap"><table><thead><tr><th>Company</th><th class="num">Its part of profit</th><th class="num">Paid out</th><th class="num">Kept</th><th class="num">Shares held</th></tr></thead><tbody>${rows}</tbody></table></div>
<p class="note">Shares from Berkshire’s 13F filing with the SEC. See its <a href="/investor/berkshire-hathaway">full portfolio and latest trades</a>.</p>
<h2 id="checks">Three questions for each company</h2>
${checks(L)}`;
}

export async function lookThrough(env, url) {
  const list = tickers(url.searchParams.get('t'));
  let L = null;
  try { L = await load(env, list.length ? list : null); } catch (err) { L = null; }
  if (!L) return html(page({ title: `Look-through earnings | ${SITE_NAME}`, description: '', body: '<h1>Look-through earnings</h1><p class="note">Data is temporarily unavailable.</p>' }), { status: 503, maxAge: 0 });

  const missed = L.miss.length ? `<p class="notice">No yearly profit per share on file for ${e(L.miss.join(', '))}. We cover US-listed companies that file 10-K reports. Funds, most foreign companies and a few companies with several share classes are missing.</p>` : '';
  const main = list.length ? missed + (L.rows.length ? mine(L) : '') : L.rows.length ? berkshire(L) : '';
  const faq = [
    ['What are look-through earnings?', 'Your part of everything the companies you own earned, whether or not they paid it to you. If a company earns $5 a share and pays a $2 dividend, your brokerage account shows $2. The other $3 was also earned for you; the company kept it.'],
    ['Is this how Berkshire calculates its figure?', 'It is a simpler version. Buffett started with Berkshire’s own operating profit, added its part of what the companies it held had kept, and subtracted the tax Berkshire would have owed had that money been paid out. He called the result very rough. We use net income, which includes one-time gains and write-downs, and we do not subtract tax.'],
    ['What is a good result for the money a company kept?', `Buffett’s test is that each dollar kept should add at least a dollar of market value over time. Yearly profit is easier to check. We call ${Math.round(GOOD * 100)}¢ or more of extra yearly profit per dollar kept “working,” because that is roughly what US stocks have returned over the long run. The cut-off is ours.`],
    ['Why is free cash so much lower than profit at some companies?', 'We subtract all capital spending, including money spent to grow. Buffett subtracted only what a business must spend to hold its position, which most companies do not report. A company building data centers or factories will therefore look worse here than on his measure, so ask what the spending is for.'],
  ];
  const body = `<p class="crumbs"><a href="/playbooks">Investor playbooks</a> · Warren Buffett</p>
<h1>Look-through earnings: what your stocks really earned for you</h1>
<p class="lede">Warren Buffett suggested that investors treat their stocks as one company they own, and ask what it earned this year instead of what its shares did. Enter your stocks to get that statement from their SEC filings.</p>
<form class="controls" method="get" action="${PATH}#result"><label>Your stocks <input type="text" name="t" value="${e(list.join(', '))}" placeholder="KO, AAPL, COST" autocomplete="off" autocapitalize="characters" maxlength="120" size="28" required></label><button type="submit" class="btn">Make my statement</button></form>
<p class="note" data-own-back hidden></p>
<p class="note">Up to ${MAX} US companies, by ticker.${list.length ? ` <a href="${PATH}">See Berkshire’s own statement</a>.` : ''}</p>
${main}
${L.bond ? `<p class="note">For the last column, compare: a 10-year Treasury paid ${L.bond.v.toFixed(2)}% on ${e(day(L.bond.d))}. A stock’s profit can grow and a bond’s interest cannot, but the profit can also shrink. Prices are ${L.period ? `from ${e(day(L.period))}` : 'from the latest quarter-end'}, implied by 13F filings.</p>` : ''}
<h2 id="use">How to use it</h2>
<ol>
<li><strong>Do it once a year.</strong> Save your total and compare it with last year’s. If your part of the profit keeps growing, a falling share price matters less. If it is shrinking, a rising one should not reassure you.</li>
<li><strong>Aim ten years out.</strong> Buffett’s advice was to build the portfolio that will have the highest look-through earnings about a decade from now. Doubling in ten years takes growth of 7.2% a year.</li>
<li><strong>Question whoever keeps your money.</strong> A company that keeps most of its profit and has little to show for it should be paying it out. A strong core business can hide this for years, so read what the new money went into.</li>
<li><strong>Before you swap one stock for another,</strong> compare how much profit you give up with how much you get for the same money.</li>
</ol>
<h2 id="limits">Where it can mislead you</h2>
<ul>
<li>One year can be unusual. A write-down or a one-time gain counts in full.</li>
<li>Companies that spend what they keep on buying back shares raise profit per share without the business growing. That helps you only if the shares were bought at a sensible price.</li>
<li>Inflation lifts profits too, so part of any increase is not real growth.</li>
<li>If you own index funds, this will not cover them. For most people, a fund is still the simpler choice.</li>
</ul>
<h2 id="faq">Questions</h2>
<div class="faq">${faq.map(([q, a]) => `<h3>${e(q)}</h3><p>${e(a)}</p>`).join('')}</div>
<h2>Sources and method</h2>
<p class="note">Ideas from Warren Buffett’s letters to Berkshire Hathaway shareholders, in our own words: look-through earnings (${letter(1991)}), judging money a company keeps (${letter(1984)}) and owner earnings (${letter(1986)}). Profit is diluted earnings per share for the latest fiscal year, from SEC filings, last built ${e(L.built || '')}. “Kept” is profit minus dividends. For the first question we take the seven years between the first and last three-year averages of the past decade, so one odd year does not decide the answer. Earlier years are adjusted for splits we detect, so a few companies may be misread. Free cash is operating cash flow minus capital spending. Warren Buffett and Berkshire Hathaway are not affiliated with and do not endorse EconGlance. Not investment advice.</p>
<p><a href="/playbooks/munger-stock-screen">The Munger stock screen</a> · <a href="/playbooks/graham-stock-screen">The Graham stock screen</a> · <a href="/playbooks/buffett-indicator">The Buffett Indicator</a></p>`;
  return html(page({
    title: `Look-Through Earnings Calculator: Buffett’s Way to Read Your Portfolio | ${SITE_NAME}`,
    description: 'Enter the stocks you own and see your part of what the companies earned, what they paid you and what they kept, the way Warren Buffett looks at Berkshire’s holdings. From SEC filings.',
    canonical: `${url.origin}${PATH}`, body,
    jsonld: { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) },
    crumbs: [['Home', '/'], ['Investor playbooks', '/playbooks'], ['Look-through earnings', PATH]],
    scripts: '<script src="/buffett.js?v=1" defer></script>',
  }), { maxAge: 3600 });
}
