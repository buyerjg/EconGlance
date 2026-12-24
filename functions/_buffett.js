// /playbooks/buffett-look-through-earnings — Warren Buffett's "look-through" way of reading a stock portfolio.
// Per-share profit comes from fin/graham.json (split-adjusted), dividends and cash flow from fin/company/<cik>.json,
// both in R2. Share counts are typed and kept in the visitor's browser (public/buffett.js); we never receive them.
import { rpc, escapeHtml as e } from './_lib.js';
import { page, html, SITE_NAME } from './_layout.js';
import { TICKER, companyName, companyLink, moneyWords, money } from './_fin.js';
import { quarterLabel } from './_playbooks.js';
import { HIST } from './_bengen.js';

const PATH = '/playbooks/buffett-look-through-earnings';
const MAX = 12;         // companies per statement
const GOOD = 0.10;      // extra yearly profit per $1 kept that we call good (our cut-off, not his)
const ALIAS = { GOOG: 'GOOGL', 'BRK-A': 'BRK-B' };
const has = (v) => v !== null && v !== undefined && isFinite(v);
const sum = (xs) => xs.reduce((a, b) => a + b, 0), mean = (xs) => sum(xs) / xs.length;
const usd = (v) => (has(v) ? `${v < 0 ? '−' : ''}$${Math.abs(v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : '—');
const day = (d) => new Date(d + 'T12:00:00Z').toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
const letter = (y) => `<a href="https://www.berkshirehathaway.com/letters/${y}.html" rel="noopener" target="_blank">${y} letter</a>`;

const NOT_HIM = 'EconGlance is not affiliated with or endorsed by Berkshire Hathaway, the authors or the publishers. Not investment advice.';
const RULES = '<a href="https://openroadmedia.com/ebook/warren-buffetts-ground-rules/9780062415578" rel="noopener" target="_blank">Warren Buffett’s Ground Rules</a>, by Jeremy C. Miller (HarperCollins, 2016)';
const WAY = '<a href="https://wiley-vch.de/en/areas-interest/finance-economics-law/the-warren-buffett-way-30th-anniversary-edition-978-1-394-23984-9" rel="noopener" target="_blank">The Warren Buffett Way</a>, by Robert G. Hagstrom (second edition, Wiley, 2005)';
const ESSAYS = '<a href="https://www.harriman-house.com/authors/lawrence-a-cunningham/the-essays-of-warren-buffett-8th-ed/9780966446159" rel="noopener" target="_blank">The Essays of Warren Buffett</a>, edited by Lawrence A. Cunningham (first published 1997)';
const box = (label, name, val, step, extra = '') => `<label>${label} <input type="number" name="${name}" step="${step}" inputmode="decimal" value="${val}" ${extra}></label>`;

// Value today of a yearly profit that grows at g for ten years and at gT after that, for a buyer who wants r a year.
export function valueOf(profit, g, r = 0.10, gT = 0.04) {
  let v = 0, c = profit;
  for (let t = 1; t <= 10; t++) { c *= 1 + g; v += c / Math.pow(1 + r, t); }
  return v + (c * (1 + gT)) / (r - gT) / Math.pow(1 + r, 10);
}
// Growth for ten years that makes the profit worth its price, in percent.
export function growthNeeded(profit, price) {
  let lo = -0.5, hi = 1;
  for (let i = 0; i < 60; i++) { const m = (lo + hi) / 2; if (valueOf(profit, m) < price) lo = m; else hi = m; }
  return lo * 100;
}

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

const needs = (eps, px) => {
  const g = growthNeeded(eps, px);
  return g > 25 ? 'To earn you 10% a year, profit must grow more than 25% a year for ten years' : g < 0.5 ? 'It can earn you 10% a year with no growth for ten years' : `To earn you 10% a year, profit must grow about ${g.toFixed(0)}% a year for ten years`;
};
function checks(L) {
  return `<div class="table-wrap"><table class="playbook"><thead><tr><th>Company</th><th>Is the money it kept working?</th><th>Does the profit show up as cash?</th><th>What do you get for the price?</th></tr></thead><tbody>${L.rows.map(({ t, r, x, px, yld }) => {
    const [label, tone, why] = verdict(x);
    const c1 = `<span class="pill ${tone}">${label}</span><div class="num-big">${has(x.per1) ? `${cents(x.per1)} per $1` : '—'}</div><div class="muted small">${why || `Kept ${usd(x.kept7)} a share over seven years; yearly profit ${x.rise >= 0 ? 'rose' : 'fell'} ${usd(Math.abs(x.rise))}`}</div>`;
    const c2 = x.bank ? '<div class="num-big">—</div><div class="muted small">Not a fair test for banks, insurers and similar companies</div>'
      : !has(x.cash) ? '<div class="num-big">—</div><div class="muted small">Not reported</div>'
      : `<div class="num-big">${usd(x.cash)}</div><div class="muted small">a share after all capital spending, against ${usd(x.eps)} of reported profit</div>`;
    const c3 = x.eps <= 0 ? `<div class="num-big">—</div><div class="muted small">It lost money in its latest year${has(px) ? `; price ${usd(px)}` : ''}</div>` : has(yld) ? `<div class="num-big">${yld.toFixed(1)}%</div><div class="muted small">a year in profit at ${usd(px)} a share</div><div class="small">${needs(x.eps, px)}</div>` : '<div class="num-big">—</div><div class="muted small">No comparable price</div>';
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
<p class="note">The growth line turns the price into a question you can answer: has this company ever grown that fast for ten years? The sum is ten years of growth, then 4% a year for good, for a buyer who wants 10% a year. Buffett used about 10% himself when government bonds paid less than 7%. It treats all profit as cash you could take out, so a company that has to reinvest a lot needs even more growth than this.</p>
<h2 id="use">How to use it</h2>
<ol>
<li><strong>Do it once a year.</strong> Save your total and compare it with last year’s. If your part of the profit keeps growing, a falling share price matters less. If it is shrinking, a rising one should not reassure you.</li>
<li><strong>Aim ten years out.</strong> Buffett’s advice was to build the portfolio that will have the highest look-through earnings about a decade from now. Doubling in ten years takes growth of 7.2% a year.</li>
<li><strong>Question whoever keeps your money.</strong> A company that keeps most of its profit and has little to show for it should be paying it out. A strong core business can hide this for years, so read what the new money went into.</li>
<li><strong>Before you swap one stock for another,</strong> compare how much profit you give up with how much you get for the same money. Then check the tax below.</li>
</ol>
<h2 id="switch">Should you switch to a better stock?</h2>
<p>A tax bill is a common reason for keeping a stock you no longer believe in. Buffett thought it was a poor one. In his view the tax on your gain is already owed, and selling only settles it early. A new stock does have to do a little better to make up for paying now. This shows how much better.</p>
<form data-tool="switch"><div class="controls">
${box('Your stock is worth $', 'v', 20000, 'any', 'min="0"')}${box('You paid $', 'c', 10000, 'any', 'min="0"')}${box('Tax on the gain, %', 't', 15, 'any', 'min="0" max="60"')}${box('Years you would hold', 'n', 10, 1, 'min="1" max="50"')}
</div><div class="controls">
${box('Return you expect if you stay, % a year', 'a', 7, 'any')}${box('Return you expect from the new stock, % a year', 'b', 9, 'any')}
</div><div data-out aria-live="polite"></div></form>
<p class="note">Most people pay 15% federal tax on gains from stocks held more than a year; some pay 0% or 20%, and most states add their own. Held a year or less, the gain is taxed like wages. In an IRA or 401(k) there is no tax on switching, so enter 0. The hard part is not the tax. It is being right that the new stock is better.</p>
<h2 id="sell">When to sell, and when not to</h2>
<div class="two-col"><div><h3>Good reasons</h3><ul>
<li>The business has got worse for good. It earns less on the money inside it, or its customers have found something better.</li>
<li>You no longer trust the people running it.</li>
<li>The price is far above anything you can justify.</li>
<li>You need the money for something clearly better, or that you understand better.</li>
</ul></div><div><h3>Bad reasons</h3><ul>
<li>The price went up, or you have owned it a long time.</li>
<li>The price went down, and nothing else changed.</li>
<li>Somebody expects the market to fall.</li>
<li>You are back to what you paid. The company does not know or care what you paid.</li>
</ul></div></div>
<h2 id="card">Your 20-slot card</h2>
<p>Buffett said an investor should act as if he had a card with 20 slots, one for every investment of his whole life. You would think longer before using one. Fill in a slot before you buy, and read it again before you sell.</p>
<form data-tool="card"><div class="controls"><label>Company or ticker <input type="text" name="co" maxlength="40" size="14" autocomplete="off" required></label><label>Price today $ <input type="number" name="px" min="0" step="any" inputmode="decimal"></label></div>
<div class="mq-notes"><label>Why will it earn much more in ten years? One sentence. <textarea name="why" rows="2" maxlength="300" required></textarea></label><label>What would prove you wrong? <textarea name="wrong" rows="2" maxlength="300"></textarea></label></div>
<p class="mq-actions"><button type="submit" class="btn">Use a slot</button> <span data-status role="status" class="muted"></span></p>
<div data-out></div></form>
<p class="note">Your card stays in this browser. We never see it.</p>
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
<p class="note">Ideas from Warren Buffett’s letters to Berkshire Hathaway shareholders, in our own words: look-through earnings (${letter(1991)}), judging money a company keeps (${letter(1984)}) and owner earnings (${letter(1986)}). Profit is diluted earnings per share for the latest fiscal year, from SEC filings, last built ${e(L.built || '')}. “Kept” is profit minus dividends. For the first question we take the seven years between the first and last three-year averages of the past decade, so one odd year does not decide the answer. Earlier years are adjusted for splits we detect, so a few companies may be misread. Free cash is operating cash flow minus capital spending. The section on switching follows his 1960s partnership letters, as collected in ${RULES}. The selling rules draw on those letters and on his 1987 letter, reprinted in ${ESSAYS}. The growth sum follows the way ${WAY}, values Coca-Cola, and the card is described there too; the 4% is ours. ${NOT_HIM}</p>
<p><a href="/playbooks/outsiders-ceo-scorecard">What companies did with the cash they kept</a> · <a href="/playbooks/munger-stock-screen">The Munger stock screen</a> · <a href="/playbooks/graham-stock-screen">The Graham stock screen</a> · <a href="/playbooks/buffett-indicator">The Buffett Indicator</a></p>`;
  return html(page({
    title: `Look-Through Earnings Calculator: Buffett’s Way to Read Your Portfolio | ${SITE_NAME}`,
    description: 'Enter the stocks you own and see your part of what the companies earned, what they paid you and what they kept, the way Warren Buffett looks at Berkshire’s holdings. From SEC filings.',
    canonical: `${url.origin}${PATH}`, body,
    jsonld: { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) },
    crumbs: [['Home', '/'], ['Investor playbooks', '/playbooks'], ['Look-through earnings', PATH]],
    scripts: '<script src="/buffett.js?v=1" defer></script><script src="/books.js?v=15" defer></script>',
  }), { maxAge: 3600 });
}

// ---------- /playbooks/buffett-indicator: what followed past readings, a ten-year sum, and what he did ----------
// s: [[date, ratio %], ...] by quarter; obs: NCBEILQ027S and GDP since 1950; now: dividends (BOGZ1FA106121075Q) and DGS10 for the past months.
export function indicatorStudy(s, obs, now) {
  const eq = new Map((obs.NCBEILQ027S || []).map(([d, v]) => [d, +v])), gdp = new Map((obs.GDP || []).map(([d, v]) => [d, +v]));
  const n = s.length, last = s[n - 1], avg = mean(s.map((x) => x[1])), avg20 = mean(s.slice(-80).map((x) => x[1]));
  const med = (xs) => { const a = [...xs].sort((p, q) => p - q), m = a.length >> 1; return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2; };
  // Growth of total market value over the ten years after each quarter, grouped by how high the ratio was.
  const then = s.slice(0, Math.max(0, n - 40)).map(([d, r], i) => ({ d, r, g: (Math.pow(eq.get(s[i + 40][0]) / eq.get(d), 0.1) - 1) * 100 })).sort((a, b) => a.r - b.r);
  const groups = then.length >= 80 ? [0, 1, 2, 3].map((k) => then.slice(Math.floor((k * then.length) / 4), Math.floor(((k + 1) * then.length) / 4))) : [];
  const old = s.filter(([d]) => d < '2001').reduce((a, b) => (b[1] > a[1] ? b : a), ['', 0]), over = s.find(([d, r]) => d > '2001' && r > old[1]);
  const g20 = n > 80 ? (Math.pow(gdp.get(last[0]) / gdp.get(s[n - 81][0]), 1 / 20) - 1) * 100 : null;
  const div = (now.BOGZ1FA106121075Q || []).slice(-4), dy = div.length === 4 ? (mean(div.map((x) => +x[1])) / eq.get(last[0])) * 100 : null;
  const ty = (now.DGS10 || []).filter((x) => has(x[1])).pop();
  return { last, avg, avg20, groups, med, decades: Math.floor(n / 40), first: s[0][0].slice(0, 4), at: (d) => { const x = s.find((q) => q[0] === d); return x ? x[1] : null; }, top: then.length ? then[then.length - 1].r : 0, old, over, since: over ? (eq.get(last[0]) / eq.get(over[0]) - 1) * 100 : null, g20, dy, bond: ty ? { d: ty[0], v: +ty[1] } : null };
}
const pct = (v, d = 1) => `${v < 0 ? '−' : ''}${Math.abs(v).toFixed(d)}%`;

export function indicatorSections(I) {
  const names = [' (cheapest quarter)', '', '', ' (most expensive quarter)'];
  const hist = I.groups.length ? `<h2 id="after">What happened after past readings</h2>
<p>We took every quarter since ${I.first} that has ten years of history after it, and measured how fast the total value of the market grew over those ten years. Low readings were followed by faster growth. The spread is wide, though, and even the most expensive readings were usually followed by a gain.</p>
<div class="table-wrap"><table class="fit"><thead><tr><th>Ratio at the start</th><th class="num">Worst ten years</th><th class="num">Middle</th><th class="num">Best ten years</th></tr></thead><tbody>${I.groups.map((g, i) => { const v = g.map((x) => x.g); return `<tr><th scope="row">${g[0].r.toFixed(0)}–${g[g.length - 1].r.toFixed(0)}%${names[i] ? `<span class="muted small">${names[i]}</span>` : ''}</th><td class="num">${pct(Math.min(...v))}</td><td class="num"><strong>${pct(I.med(v))}</strong></td><td class="num">${pct(Math.max(...v))}</td></tr>`; }).join('')}</tbody></table></div>
<p class="note">Growth a year in the total market value of US nonfinancial companies. Dividends would add to these figures. New shares and buybacks also move the total, so it is not the same as a stock index. The ten-year periods overlap, which means there are only about ${I.decades} separate decades here. ${I.last[1] > I.top ? `No reading as high as today’s has ten years of history behind it yet: the highest one in this table is ${I.top.toFixed(0)}%.` : ''}</p>` : '';
  const f = I.dy !== null && I.g20 !== null, tb = I.bond;
  const sum10 = f ? `<h2 id="decade">What could the next ten years pay?</h2>
<p>When Buffett judged the whole market, he did not ask where it would be next year. He added up what owners could expect over about ten years: dividends, plus growth, plus or minus any change in the price people pay. Then he compared the answer with bonds. Try it with today’s figures.</p>
<form data-tool="ratio" class="controls" data-now="${I.last[1].toFixed(1)}" data-a20="${I.avg20.toFixed(1)}" data-all="${I.avg.toFixed(1)}"${tb ? ` data-bond="${tb.v.toFixed(2)}"` : ''}>
${box('Dividends, % a year', 'dy', I.dy.toFixed(1), 'any', 'min="0"')}${box('Growth of the economy, % a year', 'g', I.g20.toFixed(1), 'any')}${box('Ratio in ten years, %', 'end', I.last[1].toFixed(0), 'any', 'min="1"')}
</form>
<div data-ratio-out aria-live="polite"></div>
<p class="note">Dividends are the last four quarters paid by US nonfinancial companies as a share of their market value; growth is the average for US GDP over the past 20 years, both before inflation. ${tb ? `The 10-year Treasury yield is from ${e(day(tb.d))}. ` : ''}The sum leaves out buybacks, which can add to the return for each share. In 1969 Buffett did this sum after tax, expected 3% from dividends and at most 6% from growth, and told his partners that tax-free bonds looked just as good. The estimate is only as good as your guess for the last box, and nobody knows that number.</p>` : '';
  const paid = (a, b) => { const x = HIST.filter((h) => h[0] >= a && h[0] <= b); return pct((Math.pow(x.reduce((p, h) => p * (1 + h[1] / 100), 1), 1 / x.length) - 1) * 100); };
  const fore = `<h2 id="forecasts">How his own forecasts turned out</h2>
<p>Buffett almost never predicted the market, but he did it twice for Fortune, with the same sum as above.</p>
<div class="table-wrap"><table class="playbook"><thead><tr><th>What he expected</th><th class="num">He said</th><th class="num">It was</th></tr></thead><tbody>
<tr><th scope="row">November 1999, for the next 17 years<div class="muted small">S&amp;P 500 with dividends, 2000 to 2016</div></th><td class="num">6%</td><td class="num"><strong>${paid(2000, 2016)}</strong></td></tr>
<tr><th scope="row">December 2001, for the next 10 to 20 years<div class="muted small">2002 to 2011, then 2002 to 2021</div></th><td class="num">7%</td><td class="num"><strong>${paid(2002, 2011)}, ${paid(2002, 2021)}</strong></td></tr>
</tbody></table></div>
<p>His figures were a year, after about one point of costs that the results do not include. In 1999 he sounded gloomy: investors in a survey expected 13% a year, and those new to the market 23%. Even he turned out to be too hopeful for the first ten years. The sum tells you roughly what to expect over a very long time. It does not tell you when. We <a href="/analysis/did-buffett-market-forecasts-come-true">ran his sum for every year since 1971</a> to see how far off it usually is.</p>
<h2 id="rates">Why he cared more about interest rates</h2>
<p>He liked to compare two periods of 17 years. In the first, the economy grew almost five times as large and the Dow ended where it had started. In the second, the economy grew less than three times as large and the Dow rose tenfold.</p>
<div class="table-wrap"><table><thead><tr><th>17 years</th><th class="num">Economy</th><th class="num">Treasury yield</th><th class="num">Dow</th></tr></thead><tbody><tr><th scope="row">1965–1981</th><td class="num">+373%</td><td class="num">4% to 14%</td><td class="num">874 to 875</td></tr><tr><th scope="row">1982–1998</th><td class="num">+177%</td><td class="num">14% to 5%</td><td class="num">875 to 9,181</td></tr></tbody></table></div>
<p>A dollar that a company earns in ten years is worth less today when a safe bond pays 14% than when it pays 5%. ${tb ? `The 10-year Treasury pays ${tb.v.toFixed(1)}% now. ` : ''}For stocks to repeat the second period from here, rates would have to fall a long way, or profits would have to take an even bigger share of the economy. The third way he named is the one most people count on: being better than everybody else.</p>`;
  const was = I.at('2001-10-01');
  const did = `<h2 id="did">What Buffett did when stocks looked expensive</h2>
<ul>
<li><strong>1956: he said so, and kept buying.</strong> In one of his first letters he called large US stocks overpriced. The Dow then returned 11.1% a year for eight years. He would have missed that by waiting. He looked for individual stocks that were still cheap instead.</li>
<li><strong>1966: he refused to guess.</strong> The Dow dropped from about 995 in February to 865 in May, and some partners called to say it would go lower. If they had seen this coming in February, he asked, why had nobody told him?</li>
<li><strong>1967: he lowered his goal, not his standards.</strong> Good ideas were getting rare. He cut his target from ten points a year better than the Dow to five, or 9% a year if that was less. He would not switch to a style he did not understand to keep up.</li>
<li><strong>1969: he stopped.</strong> He could not find enough good ideas, so he closed the partnership and paid everyone out.</li>
<li><strong>2017: he played the indicator down.</strong> Asked about this ratio at Berkshire’s annual meeting, he said such numbers sometimes matter a lot and <a href="https://finance.yahoo.com/news/warren-buffett-everything-valuation-gets-back-interest-rates-140328844.html" rel="noopener" target="_blank">sometimes hardly at all</a>, and that interest rates matter more.</li>
</ul>
<h3>What to do with a high reading</h3>
<ol>
<li>Expect less. If your retirement plan needs 10% a year from here, change the plan, not the kind of stocks you buy.</li>
<li>Do not sell everything because of one number. ${I.over ? `This ratio first passed its 2000 peak in ${e(quarterLabel(I.over[0]))}. The market’s total value has ${I.since >= 0 ? 'risen' : 'fallen'} ${Math.abs(I.since).toFixed(0)}% since then.` : ''}</li>
<li>Ask what a big fall would do to you. Buffett told his partners to expect a drop of 20% to 30% several times in a decade or two, and to stay out of stocks if that would hurt them badly. Money you need within a few years does not belong here at any reading.</li>
<li>If you buy index funds every month, keep going. A lower market later would let you buy more for the same money.</li>
</ol>`;
  return { hist, sum10, fore, did, was };
}
export const INDICATOR_SOURCES = `His forecasts and the two periods of 17 years come from his essays in Fortune of November 22, 1999 and December 10, 2001, reprinted in Tap Dancing to Work by Carol Loomis. Yearly returns are those on our <a href="/playbooks/bengen-4-percent-rule">4% rule page</a>. The 1950s and 1960s examples come from his partnership letters, as collected in ${RULES}. ${NOT_HIM}`;

// ---------- /investor/berkshire-hathaway: what the portfolio and his record can teach ----------
// Year: Dow with dividends, partnership before Buffett's share, limited partners (Buffett Partnership letters).
const RECORD = [[1957, -8.4, 10.4, 9.3], [1958, 38.5, 40.9, 32.2], [1959, 20.0, 25.9, 20.9], [1960, -6.2, 22.8, 18.6], [1961, 22.4, 45.9, 35.9], [1962, -7.6, 13.9, 11.9], [1963, 20.6, 38.7, 30.5], [1964, 18.7, 27.8, 22.3], [1965, 14.2, 47.2, 36.9], [1966, -15.6, 20.4, 16.8], [1967, 19.0, 35.9, 28.4], [1968, 7.7, 58.8, 45.6], [1969, -11.6, 6.8, 6.6]];
// S&P 500 total return by calendar year. Add the new year each January.
const SP500 = [[2021, 28.71], [2022, -18.11], [2023, 26.29], [2024, 25.02], [2025, 17.88]];
const CASES = [
  ['Sanborn Map, 1959', 'About $45 a share, for a small company that owned $65 a share in stocks and bonds.', 'The map business came free. He put 35% of the partnership into it, then pushed the board to share out the investments.'],
  ['American Express, 1964', '$13 million, after a customer’s fraud cut the price from $65 to $35.', 'Ask whether the damage reaches the business or only the price. The partnership made about $20 million.'],
  ['See’s Candies, 1972', '$25 million, for $8 million of assets earning about $2 million a year after tax.', 'It looked expensive. But it could raise prices and needed little new money. In 1995 it earned $50 million before tax on $5 million of assets.'],
  ['Washington Post, 1973', 'The market priced the whole company at about $100 million. He thought it was worth $400–500 million.', 'You do not need an exact value when the gap is that large.'],
  ['Coca-Cola, 1988', 'More than $1 billion, when the market priced the company at $14.8 billion.', 'By Hagstrom’s sums it was worth more than that even if profits grew only 5% a year. Berkshire still owned it 38 years later.'],
  ['Wells Fargo, 1990', '$290 million for 10% of the bank, less than five times its yearly profit.', 'He worked out a bad case first: a tenth of all loans go wrong and lose 30%. The bank would about break even that year. He could live with that.'],
  ['USAir, 1989', '$358 million in preferred stock. Five years later he had written off 75% of it.', 'He had trusted a good history and missed that its costs were too high. The money came back in the end, and he still called it a mistake.'],
];
// Berkshire's stocks at year-end: largest one and five largest, % of all its stocks (annual reports 1977-2021)
const CONC = [['1977', 'GEICO', 24, 65], ['1982', 'GEICO', 33, 78], ['1987', 'Capital Cities/ABC', 49, 100], ['1991', 'Coca-Cola', 42, 90], ['1996', 'Coca-Cola', 43, 85], ['2001', 'Coca-Cola', 33, 74], ['2006', 'Coca-Cola', 16, 59], ['2011', 'Coca-Cola', 18, 63], ['2016', 'Wells Fargo', 22, 62], ['2021', 'Apple', 46, 76]];
export function berkshireStudy(d) {
  const by = new Map();
  for (const h of (d.holdings || [])) if (!h.put_call) { const k = companyName(h.issuer); by.set(k, (by.get(k) || 0) + (+h.pct || 0)); }
  const top = [...by].sort((a, b) => b[1] - a[1]).slice(0, 5), five = sum(top.map((x) => x[1]));
  const yr = (i) => (Math.pow(RECORD.reduce((a, r) => a * (1 + r[i] / 100), 1), 1 / RECORD.length) - 1) * 100;
  const end = (i) => Math.round((10000 * RECORD.reduce((a, r) => a * (1 + r[i] / 100), 1)) / 1000) * 1000;
  const downs = RECORD.filter((r) => r[1] < 0);
  return `<h2 id="lessons">Before you copy this portfolio</h2>
<ul>
<li><strong>It is concentrated.</strong> ${top.length ? `${e(top[0][0].replace(/,? (Inc|Corp|Co|Ltd|PLC)\.?$/i, ''))} alone is ${top[0][1].toFixed(0)}%, and the five largest companies are ${five.toFixed(0)}%. ` : ''}Buffett ran his own partnership that way: in 1965 he allowed up to 40% in one stock. The condition was that he was almost certain of the facts, and that almost nothing could change the value quickly. In nine years only five or six stocks had gone above 25%.</li>
<li><strong>It suits a company with other income.</strong> Berkshire also owns whole businesses, a very large amount of cash and big stakes in Japanese companies. None of that is on this list. If one of these stocks halves, Berkshire will be fine. Would you?</li>
<li><strong>The list tells you what, not why.</strong> It is up to 45 days old when it comes out, and it does not say who chose each stock or what would make them sell. If you cannot write down your own reason, you will not know what to do when the price drops.</li>
<li><strong>He told most people not to try.</strong> For anyone who does not enjoy studying companies, his advice was a low-cost index fund, bought a little at a time.</li>
</ul>
<h2 id="concentration">Was it always this concentrated?</h2>
<p>Often even more. At the end of 1980 the list had 18 names, among them ordinary metal and food companies. The list for the end of 1987 showed three. At every year-end from 1981 through 2003 the largest stock was 29% or more of the total.</p>
<div class="table-wrap"><table class="playbook tw-4 tw-3"><thead><tr><th>Year-end</th><th>Largest stock</th><th>Five largest</th></tr></thead><tbody>${CONC.map(([y, n, a1, a5]) => `<tr><th scope="row">${y}</th><td data-l="Largest stock">${n}, ${a1}%</td><td data-l="Five largest">${a5}%</td></tr>`).join('')}${top.length ? `<tr><th scope="row">Latest</th><td data-l="Largest stock">${e(top[0][0].replace(/,? (Inc|Corp|Co|Ltd|PLC)\.?$/i, ''))}, ${top[0][1].toFixed(0)}%</td><td data-l="Five largest">${five.toFixed(0)}%</td></tr>` : ''}</tbody></table></div>
<p>Most of that came from holding, not from betting big again and again. American Express and Coca-Cola cost Berkshire $1.3 billion each, almost all of it spent by 1995. By the end of 2021 they were worth $24.8 billion and $23.7 billion. The other side of holding on is Wells Fargo. It was the largest stock from 2012 through 2017, and by the end of 2020 it was no longer on the list of main holdings.</p>
<p class="note">Shares of Berkshire’s stocks alone, at year-end prices, worked out from its annual reports for 1977 to 2021. The last line uses the latest 13F filing, which leaves out foreign stocks such as the Japanese trading companies.</p>
<h2 id="cases">Seven purchases that show how Buffett thought</h2>
<div class="table-wrap"><table class="cases"><thead><tr><th>Purchase</th><th>What he paid</th><th>What to learn from it</th></tr></thead><tbody>${CASES.map(([a, b, c]) => `<tr><th scope="row">${a}</th><td>${b}</td><td>${c}</td></tr>`).join('')}</tbody></table></div>
<h2 id="record">How he kept score, and how you can</h2>
<p>From 1957 to 1969 Buffett ran a private partnership. It returned ${yr(2).toFixed(1)}% a year before his share of the profits, against ${yr(1).toFixed(1)}% for the Dow. For the partners, $10,000 became about $${end(3).toLocaleString('en-US')}; in the Dow it would have been about $${end(1).toLocaleString('en-US')}. The Dow fell in ${downs.length} of those years. The partnership did not fall in any of them.</p>
<details class="more"><summary>See all 13 years</summary><div class="table-wrap"><table><thead><tr><th>Year</th><th class="num">Dow</th><th class="num">Partnership</th><th class="num">Partners, after his share</th></tr></thead><tbody>${RECORD.map(([y, ...v]) => `<tr><th scope="row">${y}</th>${v.map((x) => `<td class="num">${pct(x)}</td>`).join('')}</tr>`).join('')}</tbody></table></div></details>
<p>You are unlikely to match those numbers, and he said himself that they would not last. The way he measured them is worth copying. He picked the yardstick before he started. He looked at five years, and never fewer than three. And he judged each year against the market, not against zero. Losing 15% when the market loses 30% was a better year to him than gaining 20% along with everyone else.</p>
<form data-tool="score"><div class="table-wrap"><table><thead><tr><th>Year</th><th class="num">S&amp;P 500</th><th class="num">Your return, %</th></tr></thead><tbody>${SP500.map(([y, v]) => `<tr data-sp="${v}"><th scope="row">${y}</th><td class="num">${pct(v)}</td><td class="num"><input type="number" class="own-n" step="any" inputmode="decimal" aria-label="Your return in ${y}, in percent" name="y${y}"></td></tr>`).join('')}</tbody></table></div><div class="panel" data-out aria-live="polite"></div></form>
<p class="note">Use the return your broker shows for the whole account, including cash, after fees. Leave out years you did not invest. What you type stays on this page. S&amp;P 500 returns include dividends (<a href="https://www.slickcharts.com/sp500/returns" rel="noopener" target="_blank">Slickcharts</a>).</p>
<p class="note">Purchases and the partnership record are from ${RULES}, ${ESSAYS}, and ${WAY}, in our own words. More of his method: <a href="/playbooks/buffett-look-through-earnings">look-through earnings and when to sell</a> and <a href="/playbooks/buffett-indicator">the Buffett Indicator</a>.</p>`;
}
