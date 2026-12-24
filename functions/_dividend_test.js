// /playbooks/peters-dividend-test — Josh Peters' three questions about a dividend: is it safe, will it grow, what is the return?
// Tests, core growth and the drill: functions/_quality.js (dividend, drill, hurdle). Calculator: public/books.js, "drill".
import { companyName } from './_fin.js';
import { escapeHtml as e, rpc } from './_lib.js';
import { has, p0, p1, usd, day, n0, num, pill, bookPage, faqHtml, field, wanted, nameLink, priceForm, typedPrice, missing, unavailable } from './_books.js';
import { loadRow, loadLists, dividend, drill, drillRoe, hurdle, last, yearsOf } from './_quality.js';

const PATH = '/playbooks/peters-dividend-test';
// [example, price, dividend, earnings, core growth %, return on equity %]
const BOOK = [['Hershey, 2007', 52, 1.08, 2.46, 5, 68], ['Bemis, 2007', 34, 0.84, 2.03, 8, 16], ['Great Plains Energy, 2007', 29, 1.66, 1.85, 6, 10], ['Piedmont Natural Gas, 2007', 25, 1, 1.45, 6, 11]];

// How far prices rose between two years, % a year. C: monthly CPI, [[date, value]].
const inflation = (C, a, b) => {
  const avg = (y) => { const v = (C || []).filter((o) => o[0].startsWith(String(y))).map((o) => +o[1]); return v.length ? v.reduce((p, q) => p + q, 0) / v.length : null; }, p = avg(a), q = avg(b);
  return p && q && b > a ? 100 * ((q / p) ** (1 / (b - a)) - 1) : null;
};
// Years until the dividends alone have paid the price back.
const payback = (px, d, g) => { let sum = 0, pay = d, k = 0; while (sum < px && k < 100) { sum += pay; pay *= 1 + g / 100; k++; } return sum >= px ? k : null; };

export async function dividendTest(env, url) {
  const raw = wanted(url), P = typedPrice(url);
  let L = null, X = null, I = null;
  try { [L, X, I] = await Promise.all([loadLists(env), raw ? loadRow(env, raw) : null, raw ? rpc(env, 'tt_obs', { p_ids: ['CPIAUCSL'], p_start: `${new Date().getUTCFullYear() - 13}-01-01`, p_monthly: true }).catch(() => null) : null]); } catch (err) { L = null; }
  if (!L || !L.div) return unavailable('The dividend test');
  const V = L.div, when = L.period ? day(L.period) : 'the latest quarter-end';

  if (P && X) X.r.px = P;
  let check = '', c = { px: 52, d: 1.08, eps: 2.46, g: 5, roe: 68 };
  if (raw && !X) check = missing(raw);
  else if (raw) {
    const r = X.r, T = e(r.t), x = dividend(r), head = `<h2>${nameLink({ ticker: r.t, name: r.name })}</h2>`;
    if (!(x.dps > 0)) check = `<div class="panel" id="result">${head}<p>We find no regular dividend in its last annual report. Some companies label it in a way we cannot read. If you know what it pays, use the calculator below.</p></div>`;
    else {
      const ys = yearsOf(r), t = x.t, z = x.eps > 0 && x.roe > 0 && r.px > 0 ? drill(r.px, x.dps, x.eps, x.g, drillRoe(x.roe)) : null, h = z ? hurdle(z.y) : null;
      const y1 = ys[ys.length - 1], y0 = y1 - x.span, cpi = has(x.dpsG) ? inflation(I && I.CPIAUCSL, y0, y1) : null, back = z ? payback(r.px, x.dps, Math.max(0, z.dg)) : null, what = x.ffo ? 'cash profit' : 'profit';
      const rows = [
        ['pay', 'Profit covers the dividend', r.reit && !x.ffo ? 'Not a fair test for this kind of property company' : has(x.pay) ? `${p0(x.pay)} of ${what} is paid out` : 'It had no profit', `Up to ${x.top}% passes${r.util ? ' for a utility' : x.ffo ? ' for a property company. We add back the yearly charge for wear on its buildings, close to the figure that such companies call FFO' : ''}. The rest is the safety margin`],
        ['cash', 'Cash covers it too', has(x.cash) ? `${usd(x.cash)} of free cash for each $1 paid` : r.reit ? 'Not a fair test for a property company' : r.fin ? 'Not comparable for a bank or insurer' : 'Not enough data', r.util ? 'Utilities borrow to build, so this is not scored' : r.reit ? 'It buys buildings with new money each year' : 'Average of three years, after plant spending. $1.20 or more passes'],
        ['low', 'It got through bad years', x.paidYears >= 6 ? (x.uncovered ? `Earned less than it paid in ${x.uncovered} of ${x.paidYears} years` : `Earned more than it paid in each of ${x.paidYears} years`) : 'Not enough years', 'No more than one such year passes'],
        ['cover', 'Debt is easy to carry', has(x.cover) ? `Operating profit is ${x.cover >= 100 ? 'over 100' : x.cover.toFixed(1)} times the interest` : r.reit ? 'Not enough data' : r.fin ? 'Not comparable for a bank or insurer' : 'It reports no interest', `${r.util || r.reit ? '2' : '4'} times passes. Below 2 made him nervous`],
        ['cut', 'No cut on record', x.known >= 8 ? (x.early ? 'One drop, right after the first year we have. That may be the end of a special dividend' : x.cuts ? `Lower than the year before in ${x.cuts} of ${x.known - 1} years` : `Raised in ${x.ups} of ${x.known - 1} years, never cut`) : 'Not enough years', 'A company that has cut before finds it easier to do it again'],
        ['raise', 'It did not just stop raising', x.known >= 8 && has(x.up) ? (x.up > 0.005 ? `The latest year was ${p1(100 * x.up)} higher` : x.up < -0.005 ? 'The latest year was lower' : `Raised in ${x.ups} of ${x.known - 1} years, but not in the latest`) : 'Not enough years', 'The safest dividend is one that was just raised. When a company that always raises does not, ask why'],
        ['yield', 'The yield is not a warning', has(x.y) ? `It pays ${p1(x.y)} at ${usd(r.px)}` : 'No price', 'Under 7% passes. A very high yield means that buyers expect a cut'],
      ];
      const safe = x.bad === 0 && x.ok >= 3 ? 'Nothing here says the dividend is in danger.' : x.bad >= 3 ? 'Several tests fail. Find out why before you count on this dividend.' : x.bad ? 'Look into the failed test before you count on this dividend.' : 'There is too little data to judge the safety.';
      if (z) c = { px: +r.px.toFixed(2), d: +x.dps.toFixed(3), eps: +x.eps.toFixed(2), g: +x.g.toFixed(1), roe: +drillRoe(x.roe).toFixed(0) };
      check = `<div class="panel" id="result">${head}
<h3>1. Is it safe?</h3><p><strong>${safe}</strong>${x.extra ? ' The last year includes a much larger payment than usual, probably a special dividend. Do not expect it every year.' : ''}${r.fin && !r.reit ? ' For a bank or insurer these tests see too little. <a href="#after">In 2008 bank dividends that looked safe were cut</a>, because the loans went bad.' : ''}</p>
<div class="table-wrap"><table class="playbook"><thead><tr><th>Test</th><th>${T}</th><th>Result</th></tr></thead><tbody>${rows.map(([k, name, got, how]) => `<tr><th scope="row">${name}<div class="muted small">${how}</div></th><td>${got}</td><td>${pill(t[k], 'Pass', 'Fail', 'Not scored')}</td></tr>`).join('')}</tbody></table></div>
<h3>2. Will it grow?</h3>${has(cpi) ? `<p>The dividend itself went from ${usd(r.dps[x.since])} in ${y0} to ${usd(x.dps)} in ${y1}, ${p1(x.dpsG)} a year. Prices rose ${p1(cpi)} a year. ${x.dpsG >= cpi + 0.3 ? 'So it buys more than it did.' : x.dpsG > cpi - 0.3 ? 'So it only kept up.' : '<strong>So it buys less than it did.</strong>'}</p>` : ''}<p>Sales grew ${p1(x.g5)} a year over five years${x.n >= 9 ? ` and ${p1(x.g9)} over ${x.n - 1}` : ''}${has(x.e9) ? `. Profit grew ${p1(x.e9)}` : ''}. We take the lowest of these, between 0% and 8%, as the growth of the business: <strong>${p1(x.g)}</strong>.${z ? ` To pay for that it has to keep ${usd(z.cost)} of the ${usd(x.eps)}${x.ffo ? ' of cash profit' : ''} it earns a share. After the dividend, ${z.gap >= 0 ? `${usd(z.gap)} is left, enough to buy back ${p1(z.shares)} of its shares each year` : `it is ${usd(-z.gap)} short, so it has to sell about ${p1(-z.shares)} more shares each year`}.` : ''}</p>
<h3>3. What is the return?</h3><p>${z ? `<strong>About ${p1(z.ret)} a year</strong>: ${p1(z.y)} in dividends and ${p1(z.dg)} in growth. At this yield he would ask for ${p1(h)}. ${z.ret >= h + 5 ? 'A figure this far above it is a warning, not a gift. It usually means that last year’s profit had help, or that buyers expect profit to fall.' : z.ret >= h ? 'It offers that, if the growth holds.' : 'It falls short.'}` : 'It needs a profit, some equity and a price to work this out.'}</p>${back ? `<p>Suppose the stock market closed tomorrow and you could never sell. If the dividend grew ${p1(Math.max(0, z.dg))} a year, it would pay back the ${usd(r.px)} in <strong>${back} years</strong>.</p>` : ''}
<p class="muted small">Fiscal ${ys[ys.length - 1]}. Price: ${P ? 'the one you typed' : `median in 13F filings for ${e(when)}`}. The dividend is what the last annual report shows, so a raise since then is missing.</p>
<p class="note">More on ${T}: <a href="/dividend/${encodeURIComponent(r.t)}">dividend history and dates</a>, <a href="/playbooks/schilit-red-flags?t=${encodeURIComponent(r.t)}#result">accounting signs</a>, <a href="/playbooks/oshaughnessy-strategy-score?t=${encodeURIComponent(r.t)}#result">strategy score</a>.</p></div>`;
    }
  }
  const form = `<form data-tool="drill"><div class="controls">${field('Price, $', 'px', c.px, 0.01, 'min="0"')}${field('Dividend a year, $', 'd', c.d, 0.01, 'min="0"')}${field('Earnings a share, $', 'eps', c.eps, 0.01)}${field('Growth of the business, %', 'g', c.g, 0.5)}${field('Return on equity, %', 'roe', c.roe, 1, 'min="1"')}</div><div class="panel" data-out aria-live="polite"></div></form>`;
  const of = (k) => `${n0(V.of[k][0])} of ${n0(V.of[k][1])}`;
  const faq = [
    ['What is a good payout ratio?', 'It depends on how steady the business is. Peters accepted 60% to 80% for utilities and about 30% to 50% for banks and food companies. What matters is the part that is left. If profit falls by that much, the dividend is still covered. We let 70% pass, and 80% for a utility.'],
    ['Is a high dividend yield good?', 'Up to a point. Above 7% or so, the yield is high because the price has fallen, and the price has fallen because buyers expect a cut. But a normal yield is no guarantee either. ConAgra yielded only about 5%, its highest in 20 years, before it cut its dividend by a third.'],
    ['Why does he ask for more from a low yield?', 'Because growth is a forecast and a dividend is cash. If a stock yields 1% or 2%, nearly all of your return depends on the forecast. He asks for 9% from a stock that yields 4% to 7%, and up to 12% at either end.'],
    ['Does this work for REITs and pipelines?', 'With a different profit figure. Their accounts deduct a large yearly charge for wear, so they often pay out more than they earn and can afford it. For property companies we add that charge back, and up to 85% passes. If a company publishes funds from operations (FFO) a share, type that into the calculator instead of earnings. For a pipeline partnership use distributable cash flow.'],
    ['Can I buy just before the ex-dividend date and sell after it?', 'You will get the dividend, but it is not free money. On the ex-dividend date the price opens lower by about the same amount, and you pay tax on the dividend. In the US you also need to hold the stock for more than 60 days around that date to get the lower tax rate.'],
    ['Why does my broker show a different yield?', 'Some sites add up everything paid in the last twelve months, including one-time special dividends. Others are slow to show a raise. Take the latest regular payment, multiply it by the number of payments a year and divide by the price.'],
    ['Who is Josh Peters?', 'He wrote Morningstar’s DividendInvestor newsletter and ran its model portfolios of dividend stocks. The Ultimate Dividend Playbook came out in 2008.'],
  ];
  const body = `<h1>The dividend test: is it safe, will it grow, what is the return?</h1>
<p class="lede">A dividend is only worth what the company behind it can keep paying. Josh Peters asked three questions about every dividend stock, in this order. Type a ticker and we answer them from up to ten years of annual reports.</p>
${priceForm(PATH, raw, P, 'Test a dividend', 'Ask the three questions', 'KO')}
${check}
<h2 id="calc">What is the return?</h2>
<p>He called this the Dividend Drill. A company earns money, pays part of it to you and keeps some to grow. What is left can buy back shares. Add it up and you get the return you can expect if the price stays in line with earnings. ${raw && c.px !== 52 ? `The boxes hold ${e(raw)}’s figures.` : 'The boxes hold his example, Hershey in the middle of 2007.'}</p>
${form}
<h2 id="hurdle">How much should you ask for?</h2>
<div class="table-wrap"><table><thead><tr><th>Dividend yield</th>${[1, 2, 3, 5, 8, 9, 10].map((y) => `<th class="num">${y === 5 ? '4–7%' : `${y}%`}</th>`).join('')}</tr></thead><tbody><tr><th scope="row">Return he wants</th>${[1, 2, 3, 5, 8, 9, 10].map((y) => num(p0(hurdle(y)))).join('')}</tr></tbody></table></div>
<p>He set these when he expected about 8% a year from the whole market. A low yield leaves you with a forecast. A very high one says that something is wrong. The middle is where a dividend does its job. He also wanted the dividend itself to grow by at least 2% a year.</p>
<div class="table-wrap"><table><thead><tr><th>His examples</th><th class="num">Yield</th><th class="num">Dividend growth</th><th class="num">Return</th></tr></thead><tbody>${BOOK.map(([n, px, d, eps, g, roe]) => { const z = drill(px, d, eps, g, roe); return `<tr><th scope="row">${n}</th>${num(p1(z.y))}${num(p1(z.dg))}${num(`<strong>${p1(z.ret)}</strong>`)}</tr>`; }).join('')}</tbody></table></div>
<h2 id="list">${V.pays} dividends that pass today</h2>
<p>Of ${n0(V.n)} US companies worth $1 billion or more that pay a dividend, ${n0(V.safe)} fail none of the safety tests, and ${V.pays} of those also offer the return he would ask for at a yield of 1.5% or more. Largest first.</p>
<div class="table-wrap"><table><thead><tr><th>Company</th><th class="num">Yield</th><th class="num">Paid out</th><th class="num">Growth</th><th class="num">Return</th></tr></thead><tbody>${V.top.map(([t, name, , y, pay, g, , ret, h]) => `<tr><td><a href="${PATH}?t=${encodeURIComponent(t)}#result"><strong>${e(t)}</strong></a> <span class="muted">${e(companyName(name))}</span></td>${num(p1(y))}${num(p0(pay))}${num(p1(g))}${num(`<strong>${ret >= h + 5 ? '*' : ''}${p1(ret)}</strong>`)}</tr>`).join('')}</tbody></table></div>
<p class="muted small">Prices are from ${e(when)}. A star marks returns that look too good: they usually rest on one unusually good year, or buyers expect profit to fall.</p>
<p>How common is each kind of trouble? Of the companies with enough data, ${of('pay')} pay out a share of profit that leaves room, ${of('cash')} earn $1.20 of free cash for each $1 paid, ${of('low')} earned less than they paid in no more than one year, ${of('cover')} carry their debt easily and ${of('cut')} have no cut on record.</p>
<h2 id="change">What happens after a dividend changes</h2>
<p>James O’Shaughnessy’s research team looked at every change they could find and measured the stock against its market over the next year.</p>
<div class="table-wrap"><table class="narrow-table wide"><thead><tr><th>What the company did</th><th class="num">Cases</th><th class="num">Next year</th></tr></thead><tbody>${[['Started to pay one', '6,035', '+9.2'], ['Raised it', '46,358', '+4.5'], ['Cut it by less than half', '4,722', '−0.7'], ['Cut it by half or more', '801', '−3.6'], ['Stopped it', '3,329', '−5.1']].map(([a, b, c]) => `<tr><th scope="row">${a}</th>${num(b)}${num(`<strong>${c} pts</strong>`)}</tr>`).join('')}</tbody></table></div>
<p>A small cut hardly mattered. After a deep cut or a stop, the stock kept falling behind for another year, so waiting for it to recover did not pay on average. He sells when a dividend is cut by half or more.</p>
<p>He also sorted stocks by the share of profit they pay out. The middle did best, at 12.8% a year from 1964 to 2009. Those that paid out the most returned 10.4% and those that paid out the least 10.3%.</p>
<h2 id="sell">When Peters would sell</h2>
<ul><li><strong>The dividend is no longer safe.</strong> Sell, even if the price has already dropped 20% or 30%. Companies rarely trim a dividend by a tenth. Half is closer to normal.</li>
<li><strong>The cut comes as a surprise.</strong> Do not rush. Run the test again with the new, lower dividend. Prices sometimes reach their low right around the cut.</li>
<li><strong>Something clearly better turns up.</strong> The new stock should offer at least one or two points a year more than your weakest one, and also what he asks for at its yield. Otherwise keep what you have.</li></ul>
<p>A lower price alone is not on his list. If the dividend is still safe and still growing, nothing you bought it for has changed. He checked each stock once a year and wrote down the growth he expected, so that he could see when it fell behind.</p>
<h2 id="income">Keep score by income, not by price</h2>
<p>Peters judged his portfolio by two numbers: what it pays, and how fast that grows. Buying and selling can hide the second one, so take them out first. The boxes hold round numbers that are close to his results for 2006.</p>
<form data-tool="income"><div class="controls">${field('Value at the start of the year, $', 'v', 100000, 1000, 'min="0"')}${field('Dividends a year at the start, $', 'a', 4700, 10, 'min="0"')}${field('Of these, from stocks you sold, $', 's', 500, 10, 'min="0"')}${field('Dividends a year of stocks you bought, $', 'b', 700, 10, 'min="0"')}${field('Dividends a year now, $', 'e', 5240, 10, 'min="0"')}</div><div class="panel" data-out aria-live="polite"></div></form>
<h2 id="after">What happened after the book</h2>
<p>Peters finished it in the middle of 2007. That gives us almost twenty years to check it.</p>
<ul><li><strong>He expected 7% to 9% a year from the whole market.</strong> The S&amp;P 500 returned 11.1% a year from 2008 through 2025. The dividends behind it grew 6.0% a year from 2007 to 2024, inside his range of 5% to 7%. The rest came from buyers who paid more for each dollar of dividends.</li>
<li><strong>He called banks the best mix of yield and growth.</strong> Within two years the largest had cut. When he wrote, they paid out about half of their profit, which passes the payout test. Then the loans went bad and the profit was gone.</li>
<li><strong>None of the 34 energy partnerships that Morningstar covered had ever cut.</strong> In December 2015 Kinder Morgan, one of his examples, cut by 75%. It had more debt than its plans could carry.</li></ul>
<p class="muted small">What each paid every three months:</p><div class="table-wrap"><table class="playbook"><thead><tr><th>Bank</th><th class="num">Before</th><th class="num">After</th></tr></thead><tbody><tr><th scope="row"><a href="https://www.cbsnews.com/news/bank-of-americas-dividend-cut-one-of-many-facing-investors" rel="noopener">Bank of America</a>, 2008 to 2009</th>${num('$0.64')}${num('$0.01')}</tr><tr><th scope="row"><a href="https://www.ibtimes.com/wells-fargo-cuts-dividend-85-pct-sees-new-savings-237296" rel="noopener">Wells Fargo</a>, March 2009</th>${num('$0.34')}${num('$0.05')}</tr><tr><th scope="row"><a href="https://www.eleconomista.es/empresas-finanzas/amp/1077278/US-Bancorp-cuts-dividend-88-percent" rel="noopener">U.S. Bancorp</a>, March 2009, after 36 years of raises</th>${num('$0.425')}${num('$0.05')}</tr></tbody></table></div>
<p>So a payout ratio is only as good as the profit under it. For a lender, look at how many of its loans went bad in the last recession and how much of its own capital stands behind them. And do not let one industry pay most of your income, however good its yields look.</p>
${faqHtml(faq)}
<h2>Source and limits of this page</h2>
<p class="note">Based on The Ultimate Dividend Playbook by Josh Peters (Morningstar and Wiley, 2008), in our own words. The three questions, the drill, the returns he asks for, the rules for selling and the two income numbers are his (pages 101 to 201). He judged growth, safety and strength case by case. The cut-offs of 70%, $1.20, four times and 7%, the test for a stopped raise and the growth rate taken from past sales and profit are ours. As he suggests, we never count on more than a 30% return on new money, and we use 10% for property companies. The figures on dividend changes and payout ratios are from What Works on Wall Street, fourth edition, by James P. O’Shaughnessy (McGraw-Hill, 2012), page 201. S&amp;P 500 dividends: S&amp;P Dow Jones Indices. Kinder Morgan: <a href="https://www.ajot.com/news/update-1-pipeline-giant-kinder-morgan-slashes-dividend-75-percent" rel="noopener">Reuters</a>. Company figures come from annual reports filed with the SEC in XBRL${L.built ? `, last built ${e(L.built)}` : ''}. A company can cut its dividend at any time, whatever a test says. We are not affiliated with or endorsed by the author, Morningstar or the publisher. Not investment advice.</p>`;
  return bookPage(url, {
    slug: 'peters-dividend-test', who: 'Josh Peters', name: 'The dividend test', title: 'Is This Dividend Safe? Test Any Stock’s Payout, Growth and Return',
    description: `Type a ticker to check a dividend: seven safety tests from ten years of SEC filings, the growth the company can afford, and the yearly return to expect. With ${V.pays} US dividend stocks that pass every test today.`,
    body, faq,
  });
}
