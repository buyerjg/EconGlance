// /playbooks/oshaughnessy-strategy-score — James O'Shaughnessy's value, earnings quality and outside-money ranks for any US company.
// The measures, the cut points and the list: functions/_quality.js (measures, strategy) and scripts/quality_lists.mjs.
import { companyName } from './_fin.js';
import { escapeHtml as e } from './_lib.js';
import { has, p1, usd, short, day, n0, num, bookPage, faqHtml, wanted, nameLink, priceForm, typedPrice, missing, unavailable } from './_books.js';
import { loadRow, loadLists, measures, strategy, last, PRICE, BOOKS } from './_quality.js';

const PATH = '/playbooks/oshaughnessy-strategy-score';
const x1 = (v) => (v > 0 ? `${(100 / v).toFixed(1)}×` : 'Below zero');
// [key, name, what it is, how to show it]
const M = {
  pb: ['Price to book value', 'Price against the net worth on the balance sheet', x1], pe: ['Price to earnings', 'Price against last year’s profit', x1],
  ps: ['Price to sales', 'The one he trusted most in earlier editions, because sales are hard to dress up', x1], eb: ['Business value to EBITDA', 'Price plus debt minus cash, against profit before interest, tax and depreciation. The best single measure he tested', x1],
  pc: ['Price to cash flow', 'Price against the cash the business brought in', x1], sy: ['Paid back to owners', 'Dividends plus the drop in the number of shares, for each $100 of price', p1],
  acc: ['Profit that is not cash', 'Profit minus cash from operations, for each $100 of assets. Lower is better', (v) => p1(-v)], noa: ['Growth of the assets it runs on', 'Plant, stock, unpaid bills and goodwill, minus what it owes suppliers. Slower is better', (v) => p1(-v)],
  wear: ['Depreciation for each $100 of plant spending', 'A low figure means it writes its plant off slowly or is building a lot', (v) => usd(v)],
  out: ['New money from outside', 'New debt and shares, minus buybacks and dividends, for each $100 of assets. Lower is better', (v) => p1(-v)],
};
const word = (s) => (s === null ? 'No data' : s >= 90 ? 'Best tenth' : s >= 70 ? 'Good' : s > 30 ? 'Middle' : s > 10 ? 'Weak' : 'Worst tenth');
const tone = (s) => (s === null ? 'flat' : s >= 70 ? 'up' : s <= 30 ? 'down' : 'flat');
// [name, best tenth, worst tenth, years, note]
const TESTED = [
  ['Price score', '17.3%', '2.6%', 'All six price measures together'], ['Accounting score', '15.9%', '4.0%', 'Four measures of how solid the profit is'],
  ['Outside money', '14.1%', '−0.1%', 'Companies that raise little, against those that raise most'], ['All large and small stocks', '11.2%', '', 'His yardstick'],
];

export async function strategyScore(env, url) {
  const raw = wanted(url), P = typedPrice(url);
  let L = null, X = null;
  try { [L, X] = await Promise.all([loadLists(env), raw ? loadRow(env, raw) : null]); } catch (err) { L = null; }
  if (!L || !L.score) return unavailable('The O’Shaughnessy strategy score');
  const S = L.score, when = L.period ? day(L.period) : 'the latest quarter-end';

  if (P && X) X.r.px = P;
  let check = '';
  if (raw && !X) check = missing(raw);
  else if (raw) {
    const r = X.r, T = e(r.t), m = measures(r);
    if (!(m.mc > 0)) check = `<div class="panel" id="result"><h2>${nameLink({ ticker: r.t, name: r.name })}</h2><p>We have no price for this company in the latest 13F filings, so it cannot be ranked.</p></div>`;
    else {
      const s = strategy(m, S.cuts), up = last(r.ni) > 0 && last(r.ni) > (last(r.ni, 2) || 0), quality = has(s.books) ? s.books : null;
      const verdict = s.known < 3 ? 'Too many of the price measures are missing to say much.'
        : s.price > 90 ? (quality !== null && quality < 30 ? 'It is among the cheapest tenth, but its accounts are weak. In his tests that is how cheap stocks go wrong.' : has(s.out) && s.out <= 10 ? 'It is among the cheapest tenth, but it lives on new money from outside. That was the worst sign in his tests.' : !up ? 'It is among the cheapest tenth and its accounts look fine, but profit did not grow last year. He wanted to see growth, however small.' : 'It is among the cheapest tenth, its accounts hold up and profit is growing. It passes his main tests. The last one is the price chart: see below.')
          : s.price <= 10 ? 'It is among the most expensive tenth. In his tests, that group returned 2.6% a year, less than Treasury bills. A few such companies grew into their price. Most did not.'
            : s.price >= 60 ? 'It is cheaper than most, but not in the cheapest tenth, where he looked.' : 'On price it sits in the middle or above, where he found no advantage.';
      const line = (k) => { const v = m[k], q = s.rank[k]; return `<tr><th scope="row">${M[k][0]}<div class="muted small">${M[k][1]}</div></th>${num(has(v) ? M[k][2](v) : '—')}${num(has(q) ? `<strong>${q}</strong>` : '<span class="muted">50</span>')}</tr>`; };
      const box = (name, v) => `<div class="stat"><div class="stat-label">${name}</div><div class="stat-value">${has(v) ? v : '—'}</div><div class="stat-sub"><span class="pill ${tone(v)}">${word(v)}</span></div></div>`;
      check = `<div class="panel" id="result"><h2>${nameLink({ ticker: r.t, name: r.name })}</h2>
<div class="stat-row">${box('Price', s.price)}${box('Accounting', quality)}${box('Outside money', has(s.out) ? s.out : null)}</div>
<p>${verdict}</p>
<div class="table-wrap"><table class="playbook"><thead><tr><th>Measure</th><th class="num">${T}</th><th class="num">Rank</th></tr></thead><tbody>${[...PRICE, ...(r.fin ? [] : [...BOOKS, 'out'])].map(line).join('')}</tbody></table></div>
<p class="muted small">100 is best and 1 is worst of ${n0(S.n)} US companies worth $300 million or more. A missing figure counts as 50, as in the book. ${r.fin ? 'For banks, insurers and property companies only price, profit, net worth and payouts can be compared. ' : ''}Price: ${P ? 'the one you typed' : `median in 13F filings for ${e(when)}`}, ${usd(r.px)}. Market value: ${short(m.mc)}.</p>
<p class="note">More on ${T}: <a href="/playbooks/schilit-red-flags?t=${encodeURIComponent(r.t)}#result">accounting signs</a>, <a href="/playbooks/mauboussin-expectations-calculator?t=${encodeURIComponent(r.t)}#result">what the price expects</a>, <a href="/playbooks/greenblatt-magic-formula?t=${encodeURIComponent(r.t)}#result">magic formula rank</a>.</p></div>`;
    }
  }
  const faq = [
    ['Who is James O’Shaughnessy?', 'A money manager who wanted to know which investing rules had worked, instead of which ones sounded good. What Works on Wall Street tests them one by one on US stocks. The fourth edition, from 2012, covers 1964 to 2009 for all the results on this page and goes back to 1927 for some.'],
    ['Why put several measures together?', 'Because the best single one keeps changing. Price to book worked for decades and then badly. Several measures at once give a steadier result: with five of these six, his cheapest tenth beat the average stock in 98% of all five-year periods.'],
    ['Does this still work?', 'Cheap stocks had their longest bad stretch on record right after the period he studied. Jeremy Siegel counts more than 13 years from 2006 in which the cheapest stocks by book value fell behind the most expensive. Measured by earnings the damage was smaller. Nobody knows if the old advantage is back. Expect years in which this does not work.'],
    ['What is the last step he uses?', 'From the cheapest tenth he takes the 25 stocks whose price has gone up most in six months. That kept him out of companies that are cheap because they are dying. We do not have daily prices, so check the six-month chart yourself and leave out the ones that are still falling.'],
    ['Why are banks scored on fewer measures?', 'Sales, cash flow and debt mean something else for a lender. He handles missing figures by giving them the middle rank, 50. We do the same.'],
  ];
  const body = `<h1>The O’Shaughnessy strategy score: rank any stock by what has worked</h1>
<p class="lede">James O’Shaughnessy tested the rules investors live by on 45 years of US stocks. Three things stood out: a low price on several measures, profit that is backed by cash, and a company that does not need new money from outside. Type a ticker to see where it ranks.</p>
${priceForm(PATH, raw, P, 'Score a company', 'Show the ranks', 'CF')}
${check}
<h2 id="tested">What his tests found</h2>
<p>Every year he sorted all stocks into ten groups, held each for twelve months and sorted again. This is what the best and the worst tenth returned a year from 1964 to 2009.</p>
<div class="table-wrap"><table class="playbook"><thead><tr><th>Sorted by</th><th class="num">Best tenth</th><th class="num">Worst tenth</th></tr></thead><tbody>${TESTED.map(([a, b, c, d]) => `<tr><th scope="row">${a}<div class="muted small">${d}</div></th>${num(`<strong>${b}</strong>`)}${num(c || '—')}</tr>`).join('')}</tbody></table></div>
<p class="muted small">Chapters 14 and 15 of the book. Outside money is for 1971 to 2009. No trading costs or taxes. Treasury bills returned 5.6%.</p>
<p>The worst groups teach as much as the best. Companies that raised the most money from outside lost money for 38 years, and those whose assets grew fastest returned 3.5% a year. If you do nothing else with this page, use it to avoid the bottom tenth.</p>
<h2 id="list">${S.good} companies that pass</h2>
<p>Worth $1 billion or more, in the cheapest tenth, with accounts in the better half, no unusual need for outside money, and a profit that grew last year. Cheapest first. Of ${n0(S.n)} companies ranked, ${n0(S.cheap)} are in the cheapest tenth, and most of them fail one of the other tests.</p>
<div class="table-wrap"><table><thead><tr><th>Company</th><th class="num">Price</th><th class="num">Accounting</th><th class="num">P/E</th><th class="num">Paid back</th></tr></thead><tbody>${S.top.map(([t, name, , a, b, , pe, sy]) => `<tr><td><a href="${PATH}?t=${encodeURIComponent(t)}#result"><strong>${e(t)}</strong></a> <span class="muted">${e(companyName(name))}</span></td>${num(`<strong>${a}</strong>`)}${num(b)}${num(has(pe) ? pe.toFixed(1) : '—')}${num(p1(sy))}</tr>`).join('')}</tbody></table></div>
<p class="muted small">Prices are from ${e(when)}, so type today’s price above before you decide anything. A low P/E can come from a one-time gain, so look at the company before you believe it. Many cheap companies are shrinking stores and factories, which is why he bought 25 or 50 at a time and never just one.</p>
<h2 id="rules">His rules for using it</h2>
<ol><li><strong>Trust the numbers, not the story.</strong> A dull company at a low price has beaten an exciting one at a high price. The exciting one is easier to buy.</li><li><strong>Buy many.</strong> At least 25. He is betting on the group, not on any one of them.</li><li><strong>Sort again once a year</strong> and leave it alone in between.</li><li><strong>Expect to look foolish.</strong> In 1999 his cheapest tenth gained 4% while hot stocks doubled. In the five years to February 2000 it trailed the average stock by almost six points a year. Then it won it all back.</li><li><strong>If you cannot follow a rule through years like that, buy an index fund.</strong> That is his advice too. Most people who quit do it at the worst moment.</li></ol>
${faqHtml(faq)}
<h2>Source and limits of this page</h2>
<p class="note">Based on What Works on Wall Street, fourth edition, by James P. O’Shaughnessy (McGraw-Hill, 2012), in our own words. The ranks follow his Value Composite Two and his earnings quality measures. He uses two versions of the profit-against-cash measure and we use one. He also measures growth in shares over twelve months from daily data, and we compare annual reports. The note on cheap stocks since 2006 is from Stocks for the Long Run, sixth edition, by Jeremy Siegel (McGraw-Hill, 2023), page 176. Company figures come from annual reports filed with the SEC in XBRL${L.built ? `, last built ${e(L.built)}` : ''}. We are not affiliated with or endorsed by the author or the publisher. Past results are no promise. Not investment advice.</p>`;
  return bookPage(url, {
    slug: 'oshaughnessy-strategy-score', who: 'James O’Shaughnessy', name: 'The O’Shaughnessy strategy score', title: 'What Works on Wall Street: Score Any Stock on Value and Quality',
    description: `Rank any US stock from 1 to 100 on six price measures, on its accounting and on its need for outside money, as James O’Shaughnessy did in What Works on Wall Street. With the ${S.good} companies that pass today.`,
    body, faq, js: false,
  });
}
