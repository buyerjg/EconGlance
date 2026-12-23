// /playbooks/peters-dividend-test — Josh Peters' three questions about a dividend: is it safe, will it grow, what is the return?
// Tests, core growth and the drill: functions/_quality.js (dividend, drill, hurdle). Calculator: public/books.js, "drill".
import { companyName } from './_fin.js';
import { escapeHtml as e } from './_lib.js';
import { has, p0, p1, usd, day, n0, num, pill, bookPage, faqHtml, field, wanted, nameLink, priceForm, typedPrice, missing, unavailable } from './_books.js';
import { loadRow, loadLists, dividend, drill, hurdle, last, yearsOf } from './_quality.js';

const PATH = '/playbooks/peters-dividend-test';
// [example, price, dividend, earnings, core growth %, return on equity %]
const BOOK = [['Hershey, 2007', 52, 1.08, 2.46, 5, 68], ['Bemis, 2007', 34, 0.84, 2.03, 8, 16], ['Great Plains Energy, 2007', 29, 1.66, 1.85, 6, 10], ['Piedmont Natural Gas, 2007', 25, 1, 1.45, 6, 11]];

export async function dividendTest(env, url) {
  const raw = wanted(url), P = typedPrice(url);
  let L = null, X = null;
  try { [L, X] = await Promise.all([loadLists(env), raw ? loadRow(env, raw) : null]); } catch (err) { L = null; }
  if (!L || !L.div) return unavailable('The dividend test');
  const V = L.div, when = L.period ? day(L.period) : 'the latest quarter-end';

  if (P && X) X.r.px = P;
  let check = '', c = { px: 52, d: 1.08, eps: 2.46, g: 5, roe: 68 };
  if (raw && !X) check = missing(raw);
  else if (raw) {
    const r = X.r, T = e(r.t), x = dividend(r), head = `<h2>${nameLink({ ticker: r.t, name: r.name })}</h2>`;
    if (!(x.dps > 0)) check = `<div class="panel" id="result">${head}<p>We find no regular dividend in its last annual report. Some companies label it in a way we cannot read. If you know what it pays, use the calculator below.</p></div>`;
    else {
      const ys = yearsOf(r), t = x.t, z = x.eps > 0 && x.roe > 0 && r.px > 0 ? drill(r.px, x.dps, x.eps, x.g, Math.max(5, x.roe)) : null, h = z ? hurdle(z.y) : null;
      const rows = [
        ['pay', 'Profit covers the dividend', r.reit ? 'Not a fair test for a property company, which pays out nearly all its profit' : has(x.pay) ? `${p0(x.pay)} of profit is paid out` : 'It had no profit', `Up to ${x.top}% passes${r.util ? ' for a utility' : ''}. The rest is the safety margin`],
        ['cash', 'Cash covers it too', has(x.cash) ? `${usd(x.cash)} of free cash for each $1 paid` : r.fin ? 'Not comparable for a bank or insurer' : 'Not enough data', r.util ? 'Utilities borrow to build, so this is not scored' : 'Average of three years, after plant spending. $1.20 or more passes'],
        ['low', 'It got through bad years', x.paidYears >= 6 ? (x.uncovered ? `Earned less than it paid in ${x.uncovered} of ${x.paidYears} years` : `Earned more than it paid in each of ${x.paidYears} years`) : 'Not enough years', 'No more than one such year passes'],
        ['cover', 'Debt is easy to carry', has(x.cover) ? `Operating profit is ${x.cover >= 100 ? 'over 100' : x.cover.toFixed(1)} times the interest` : r.fin ? 'Not comparable for a bank or insurer' : 'It reports no interest', `${r.util ? '2' : '4'} times passes. Below 2 made him nervous`],
        ['cut', 'No cut on record', x.known >= 8 ? (x.cuts ? `Lower than the year before in ${x.cuts} of ${x.known - 1} years` : `Raised in ${x.ups} of ${x.known - 1} years, never cut`) : 'Not enough years', 'A company that has cut before finds it easier to do it again'],
        ['yield', 'The yield is not a warning', has(x.y) ? `It pays ${p1(x.y)} at ${usd(r.px)}` : 'No price', 'Under 7% passes. A very high yield means that buyers expect a cut'],
      ];
      const safe = x.bad === 0 && x.ok >= 3 ? 'Nothing here says the dividend is in danger.' : x.bad >= 3 ? 'Several tests fail. Find out why before you count on this dividend.' : x.bad ? 'Look into the failed test before you count on this dividend.' : 'There is too little data to judge the safety.';
      if (z) c = { px: +r.px.toFixed(2), d: +x.dps.toFixed(3), eps: +x.eps.toFixed(2), g: +x.g.toFixed(1), roe: +Math.max(5, x.roe).toFixed(0) };
      check = `<div class="panel" id="result">${head}
<h3>1. Is it safe?</h3><p><strong>${safe}</strong>${x.extra ? ' The last year includes a much larger payment than usual, probably a special dividend. Do not expect it every year.' : ''}</p>
<div class="table-wrap"><table class="playbook"><thead><tr><th>Test</th><th>${T}</th><th>Result</th></tr></thead><tbody>${rows.map(([k, name, got, how]) => `<tr><th scope="row">${name}<div class="muted small">${how}</div></th><td>${got}</td><td>${pill(t[k])}</td></tr>`).join('')}</tbody></table></div>
<h3>2. Will it grow?</h3><p>Sales grew ${p1(x.g5)} a year over five years${x.n >= 9 ? ` and ${p1(x.g9)} over ${x.n - 1}` : ''}${has(x.e9) ? `. Profit grew ${p1(x.e9)}` : ''}. We take the lowest of these, between 0% and 8%, as the growth of the business: <strong>${p1(x.g)}</strong>.${z ? ` To pay for that it has to keep ${usd(z.cost)} of the ${usd(x.eps)} it earns a share. After the dividend, ${z.gap >= 0 ? `${usd(z.gap)} is left, enough to buy back ${p1(z.shares)} of its shares each year` : `it is ${usd(-z.gap)} short, so it has to sell about ${p1(-z.shares)} more shares each year`}.` : ''}</p>
<h3>3. What is the return?</h3><p>${z ? `<strong>About ${p1(z.ret)} a year</strong>: ${p1(z.y)} in dividends and ${p1(z.dg)} in growth. At this yield he would ask for ${p1(h)}. ${z.ret >= h + 5 ? 'A figure this far above it is a warning, not a gift. It usually means that last year’s profit had help, or that buyers expect profit to fall.' : z.ret >= h ? 'It offers that, if the growth holds.' : 'It falls short.'}` : 'It needs a profit, some equity and a price to work this out.'}</p>
<p class="muted small">Fiscal ${ys[ys.length - 1]}. Price: ${P ? 'the one you typed' : `median in 13F filings for ${e(when)}`}. The dividend is what the last annual report shows, so a raise since then is missing.</p>
<p class="note">More on ${T}: <a href="/dividend/${encodeURIComponent(r.t)}">dividend history and dates</a>, <a href="/playbooks/schilit-red-flags?t=${encodeURIComponent(r.t)}#result">accounting signs</a>, <a href="/playbooks/oshaughnessy-strategy-score?t=${encodeURIComponent(r.t)}#result">strategy score</a>.</p></div>`;
    }
  }
  const form = `<form data-tool="drill"><div class="controls">${field('Price, $', 'px', c.px, 0.01, 'min="0"')}${field('Dividend a year, $', 'd', c.d, 0.01, 'min="0"')}${field('Earnings a share, $', 'eps', c.eps, 0.01)}${field('Growth of the business, %', 'g', c.g, 0.5)}${field('Return on equity, %', 'roe', c.roe, 1, 'min="1"')}</div><div class="panel" data-out aria-live="polite"></div></form>`;
  const of = (k) => `${n0(V.of[k][0])} of ${n0(V.of[k][1])}`;
  const faq = [
    ['What is a good payout ratio?', 'It depends on how steady the business is. Peters accepted 60% to 80% for utilities and about 30% to 50% for banks and food companies. What matters is the part that is left. If profit falls by that much, the dividend is still covered. We let 70% pass, and 80% for a utility.'],
    ['Is a high dividend yield good?', 'Up to a point. Above 7% or so, the yield is high because the price has fallen, and the price has fallen because buyers expect a cut. But a normal yield is no guarantee either. ConAgra yielded only about 5%, its highest in 20 years, before it cut its dividend by a third.'],
    ['Why does he ask for more from a low yield?', 'Because growth is a forecast and a dividend is cash. If a stock yields 1% or 2%, nearly all of your return depends on the forecast. He asks 9% from a stock that yields 4% to 7%, and up to 12% at either end.'],
    ['Does this work for REITs and pipelines?', 'Not the payout test. Their profit is reduced by large depreciation, so they often pay out more than they earn and can afford it. Use funds from operations a share, which they publish, in place of earnings.'],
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
<h2 id="sell">When he would sell</h2>
<ul><li>The dividend is no longer safe. Do not wait for the cut, because the price falls before it.</li><li>It has stopped growing and nobody can say when it will start again.</li><li>The price has risen so much that the expected return is below what he asks for. Take the calculator, type the new price and look.</li></ul>
${faqHtml(faq)}
<h2>Source and limits of this page</h2>
<p class="note">Based on The Ultimate Dividend Playbook by Josh Peters (Morningstar and Wiley, 2008), in our own words. The three questions, the drill and the returns he asks for are his (pages 101 to 157). He judged growth, safety and strength case by case. The cut-offs of 70%, $1.20, four times and 7%, and the growth rate taken from past sales and profit, are ours. Company figures come from annual reports filed with the SEC in XBRL${L.built ? `, last built ${e(L.built)}` : ''}. A company can cut its dividend at any time, whatever a test says. We are not affiliated with or endorsed by the author, Morningstar or the publisher. Not investment advice.</p>`;
  return bookPage(url, {
    slug: 'peters-dividend-test', who: 'Josh Peters', name: 'The dividend test', title: 'Is This Dividend Safe? Test Any Stock’s Payout, Growth and Return',
    description: `Type a ticker to check a dividend: six safety tests from ten years of SEC filings, the growth the company can afford, and the yearly return to expect. With ${V.pays} US dividend stocks that pass every test today.`,
    body, faq,
  });
}
