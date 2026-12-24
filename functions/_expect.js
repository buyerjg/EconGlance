// /playbooks/mauboussin-expectations-calculator — Alfred Rappaport and Michael Mauboussin: start from the price and work out
// what sales growth it needs. Company figures and the solver: functions/_quality.js. Calculator: public/books.js, "expect".
import { companyName } from './_fin.js';
import { escapeHtml as e } from './_lib.js';
import { has, p0, p1, usd, short, day, n0, num, bookPage, faqHtml, field, wanted, nameLink, priceForm, typedPrice, missing, unavailable } from './_books.js';
import { loadRow, loadLists, drivers, worth, growthFor, yearsFor, returnFor, marginFor, breakEven, last, yearsOf, ERP } from './_quality.js';

const PATH = '/playbooks/mauboussin-expectations-calculator';
const ERP_URL = 'https://pages.stern.nyu.edu/~adamodar/New_Home_Page/datafile/histimpl.html';
const SIZE = ['under $1 billion', '$1 billion to $10 billion', '$10 billion to $50 billion', '$50 billion or more'];
const groupOf = (rev) => (rev >= 50000 ? 3 : rev >= 10000 ? 2 : rev >= 1000 ? 1 : 0);
const beat = (b, g) => 100 - (100 * b.cuts.filter((c) => c < g).length) / (b.cuts.length + 1); // share of companies that grew faster than g

export async function expectations(env, url) {
  const raw = wanted(url), P = typedPrice(url);
  let L = null, X = null;
  try { [L, X] = await Promise.all([loadLists(env), raw ? loadRow(env, raw) : null]); } catch (err) { L = null; }
  if (!L || !L.expect) return unavailable('What the stock price expects');
  const E = L.expect, when = L.period ? day(L.period) : 'the latest quarter-end', B = E.base;

  if (P && X) X.r.px = P;
  // Domino's in August 2020, the book's running example. Growth afterwards of 1.6% reproduces its values.
  let c = { rev: 3619, g: 7, m: 17.5, t: 16.5, fix: 10, wc: 15, k: 5.35, inf: 1.6, cash: 392, debt: 4170, sh: 39.3, px: 418, n: 8, lo: [3, 16.5, 25], hi: [11, 18.5, 20], who: '' };
  let check = '';
  if (raw && !X) check = missing(raw);
  else if (raw) {
    const r = X.r, T = e(r.t), p = drivers(r, E.rf);
    if (!p) {
      check = `<div class="panel" id="result"><h2>${nameLink({ ticker: r.t, name: r.name })}</h2><p>${r.fin ? 'This method does not suit banks, insurers and property companies, because debt is their raw material. The authors say so themselves. The <a href="/playbooks/damodaran-value-calculator#bank">bank form on our Damodaran page</a> starts from equity instead.' : 'We are missing a price, the debt or three years of operating profit for this company, so we cannot work backwards from its price. You can still type the numbers into the calculator below.'}</p></div>`;
    } else {
      const g = growthFor(p, p.mv), b = B[groupOf(p.rev)], share = has(g) ? beat(b, g) : null, own = has(p.g5) ? Math.max(-5, Math.min(25, p.g5)) : null;
      const yrs = has(own) ? yearsFor({ ...p, g: own }, p.mv) : null, ret = has(own) && p.m > 0 ? returnFor({ ...p, g: own }, p.mv) : null;
      const mNeed = has(own) ? marginFor({ ...p, g: own }, p.mv) : null, be = breakEven(p);
      const why = !(p.m > 0) ? 'It has no operating profit over the last three years, so sales growth alone cannot explain the price. Buyers are counting on much better margins.'
        : worth({ ...p, g: 20 }, 10) <= worth({ ...p, g: 0 }, 10) ? 'At its recent margins, new sales cost more to win than they bring in. Growth would make it worth less, so the price must expect better margins.'
          : worth({ ...p, g: 60 }, 10) < p.mv ? 'Even 60% growth a year for ten years would not be enough at its recent margins. Buyers expect far better margins, or something new.'
            : 'The price would make sense even if sales shrank by 30% a year for ten years. Buyers fear something the last accounts do not show.';
      const gap = has(g) && has(p.g5) ? g - p.g5 : null;
      const read = gap === null ? '' : gap <= -3 ? 'That is well below what it has managed. If the business carries on as before, the price is asking for little.' : gap < 3 ? 'That is close to what it has managed. The price expects more of the same.' : 'That is more than it has managed. Something has to get better: faster growth, higher margins, or buyers who accept a lower return.';
      const inputs = [['Sales, last year', short(p.rev), ''], ['Operating margin', p1(p.m), 'Average of three years'], ['Tax on profit', p1(p.t), ''], ['Invested in plant for each $100 of new sales', usd(p.fix), 'Plant spending above depreciation, last five years'], ['Tied up in stock and unpaid bills, for each $100', usd(p.wc), ''],
        ['Return investors need', p1(p.k), `10-year Treasury ${p1(E.rf)} plus ${ERP}%, with cheaper debt mixed in`], ['Growth after ten years', p1(p.inf), 'Half of 2% inflation'], ['Debt minus cash', short(p.debt - p.cash), '']];
      c = { rev: Math.round(p.rev), g: +(own ?? 5).toFixed(1), m: +p.m.toFixed(1), t: +p.t.toFixed(1), fix: +p.fix.toFixed(0), wc: +p.wc.toFixed(0), k: +p.k.toFixed(2), inf: p.inf, cash: Math.round(p.cash), debt: Math.round(p.debt), sh: +r.sh.toFixed(1), px: +r.px.toFixed(2), n: 10,
        lo: [+((own ?? 5) - 4).toFixed(1), +(p.m * 0.9).toFixed(1), 25], hi: [+((own ?? 5) + 4).toFixed(1), +(p.m * 1.1).toFixed(1), 25], who: r.t };
      check = `<div class="panel" id="result"><h2>${nameLink({ ticker: r.t, name: r.name })}</h2>
<p><strong>${has(g) ? `At ${usd(r.px)}, the price needs sales growth of about ${p1(g)} a year for ten years.` : `At ${usd(r.px)}, no steady sales growth explains the price.`}</strong> ${has(g) ? read : why}</p>
<div class="table-wrap"><table class="playbook"><thead><tr><th>${T}</th><th class="num">A year</th></tr></thead><tbody>
${has(g) ? `<tr><th scope="row">Growth the price needs</th>${num(`<strong>${p1(g)}</strong>`)}</tr>` : ''}
<tr><th scope="row">Growth, last ${p.k5} years</th>${num(p1(p.g5))}</tr>
${has(p.g9) ? `<tr><th scope="row">Growth, last 9 years</th>${num(p1(p.g9))}</tr>` : ''}
${has(mNeed) && mNeed > 0 && mNeed < 200 ? `<tr><th scope="row">Or: the margin it needs if sales keep growing ${p1(own)}<div class="muted small">It has averaged ${p1(p.m)} over three years</div></th>${num(p1(mNeed))}</tr>` : ''}
${has(ret) ? `<tr><th scope="row">What you earn if sales keep growing ${p1(own)}<div class="muted small">For ten more years, at the same margins</div></th>${num(ret >= 40 ? '40%+' : p1(ret))}</tr>` : ''}
</tbody></table></div>
${has(share) ? `<p><strong>How often does that happen?</strong> Of ${n0(b.n)} companies that had sales of ${SIZE[groupOf(p.rev)]} nine years earlier, ${share >= 1 ? `${p0(share)} grew faster than ${p1(g)} a year since` : `fewer than 1% grew faster than ${p1(g)} a year since`}. Companies that failed or were bought are not in that count, so the true odds are lower.</p>` : ''}
${p.m > 0 ? `<p><strong>Is growth worth having here?</strong> ${p.m > 3 * be ? `Yes. New sales pay for themselves above a margin of ${p1(be)}, and it earns ${p1(p.m)}. Faster growth would add a lot of value.` : p.m > be ? `Only just. New sales pay for themselves above a margin of ${p1(be)}, and it earns ${p1(p.m)}. Better margins would do more for it than more sales.` : `No. New sales need a margin of ${p1(be)} to pay for the plant and stock behind them, and it earns ${p1(p.m)}. Growing faster would make it worth less.`}</p>` : ''}
${has(yrs) && own > 0 ? `<p>Put another way: if it keeps growing ${p1(own)}, the price is paid for after <strong>${yrs} year${yrs === 1 ? '' : 's'}</strong> of such growth. The authors find that most US stocks price in 5 to 15.</p>` : has(own) && own > 0 && p.m > 0 ? `<p>If it only keeps growing ${p1(own)}, even 40 years of it would not pay for the price at these margins.</p>` : ''}
<details class="more"><summary>The numbers behind this</summary><div class="table-wrap"><table class="playbook"><tbody>${inputs.map(([a, v, w]) => `<tr><th scope="row">${a}${w ? `<div class="muted small">${w}</div>` : ''}</th>${num(v)}</tr>`).join('')}</tbody></table></div><p class="muted small">Fiscal ${yearsOf(r).slice(-1)[0]}. The price is ${P ? 'the one you typed' : `the median in 13F filings for ${e(when)}`}.</p></details>
<p class="note">More on ${T}: <a href="/playbooks/damodaran-value-calculator?t=${encodeURIComponent(r.t)}#result">value from a story</a>, <a href="/playbooks/greenwald-earnings-power-value?t=${encodeURIComponent(r.t)}#result">value without growth</a>, <a href="/playbooks/oshaughnessy-strategy-score?t=${encodeURIComponent(r.t)}#result">strategy score</a>.</p></div>`;
    }
  }
  const row = (name, id, [g, m, w]) => `<div class="controls">${field(`${name}: growth, %`, `g${id}`, g, 0.5)}${field('Margin, %', `m${id}`, m, 0.5)}${field('Chance, %', `w${id}`, w, 5, 'min="0" max="100"')}</div>`;
  const form = `<form data-tool="expect">
<div class="controls">${field('Price of a share, $', 'px', c.px, 0.01, 'min="0"')}${field('Years of good growth', 'n', c.n, 1, 'min="1" max="40"')}${field('Years until others see it your way', 'wait', 2, 1, 'min="1" max="10"')}</div>
${row('Bad case', 0, c.lo)}${row('Middle case', 1, [c.g, c.m, 100 - c.lo[2] - c.hi[2]])}${row('Good case', 2, c.hi)}
<details class="more"><summary>More assumptions</summary><div class="controls">${field('Sales, $ million', 'rev', c.rev, 1, 'min="0"')}${field('Tax, %', 't', c.t, 0.5)}${field('Plant for each $100 of new sales, $', 'fix', c.fix)}${field('Working capital for each $100, $', 'wc', c.wc)}${field('Return investors need, %', 'k', c.k, 0.1, 'min="1"')}${field('Growth afterwards, %', 'inf', c.inf, 0.1)}${field('Cash, $ million', 'cash', c.cash)}${field('Debt, $ million', 'debt', c.debt)}${field('Shares, million', 'sh', c.sh, 0.1, 'min="0"')}</div></details>
<div class="panel" data-out aria-live="polite"></div></form>`;
  const faq = [
    ['What is expectations investing?', 'Most people estimate growth first and end with a value. Alfred Rappaport and Michael Mauboussin turn that around. They begin with the one number nobody argues about, the price, and ask what growth, margins and investment it takes to justify it. Then you only have to decide whether that is too much or too little.'],
    ['Does a high number mean the stock is too expensive?', 'Not by itself. Some companies do beat what their price needs. It tells you what has to go right. If you cannot say why a company would grow that fast for ten years, you do not know something the market does not.'],
    ['Why ten years?', 'It is a common length, and it makes companies easy to compare. The authors look for the number of years that fits the price instead, and find 5 to 15 for most US stocks. A company with a strong position gets a longer period than one that anybody can copy.'],
    ['Which return do investors need?', `We take the 10-year Treasury yield and add ${ERP}%, Aswath Damodaran’s estimate of what investors asked for on top at the start of 2026. Every company gets the same addition. A risky company deserves more and a steady one less, so change it in the calculator.`],
    ['Why are margins kept the same?', 'To make the answer one number. Sales growth is usually what moves value most, but not always. If a company loses money today or its margins are about to change, use the three cases in the calculator.'],
  ];
  const body = `<h1>What does the stock price expect? Work backwards from the price</h1>
<p class="lede">You do not have to guess what a company is worth. Start with its price and ask how fast it has to grow to deserve it. Then compare that with what it has done, and with what companies of its size usually manage. Alfred Rappaport and Michael Mauboussin call this expectations investing.</p>
${priceForm(PATH, raw, P, 'Read a price', 'Work backwards', 'KO')}
${check}
<h2 id="calc">Your three cases</h2>
<p>${c.who ? `The boxes hold ${e(c.who)}’s figures. The middle case keeps its past growth and margin. The bad and good cases are four points of growth and a tenth of its margin away, which is our starting point, not a forecast.` : 'The boxes hold the example from the book: Domino’s Pizza in August 2020, at $418 a share. The authors found that the price made sense if the good years lasted eight more years.'} Change the cases and their chances until you believe them. A stock is interesting only if the average of all three is clearly above the price.</p>
${form}
<h2 id="big">What the 30 largest companies need</h2>
<p>The middle one of ${n0(E.n)} companies needs sales growth of <strong>${p1(E.mid)}</strong> a year for ten years to justify its price on ${e(when)}, while its sales grew ${p1(E.midPast)} a year over the past five. ${n0(E.more)} of them need more than they have managed. Part of the reason is that Treasuries pay ${p1(E.rf)}, so investors should ask a lot of stocks.</p>
<div class="table-wrap"><table><thead><tr><th>Company</th><th class="num">Needs</th><th class="num">Last 5 years</th><th class="num">Last 9 years</th></tr></thead><tbody>${E.big.map(([t, name, , g, g5, g9]) => `<tr><td><a href="${PATH}?t=${encodeURIComponent(t)}#result"><strong>${e(t)}</strong></a> <span class="muted">${e(companyName(name))}</span></td>${num(has(g) ? `<strong>${p1(g)}</strong>` : '<span class="muted">none fits</span>')}${num(p1(g5))}${num(p1(g9))}</tr>`).join('')}</tbody></table></div>
<p class="muted small">Sales growth a year, at the margins of the last three years. “None fits” means that no growth up to 60% explains the price at those margins, or that margins are below zero.</p>
<h2 id="odds">How fast do companies really grow?</h2>
<p>Before you accept a growth rate, look at how often it has happened. These are yearly sales growth rates over nine years, by the size a company had at the start. Big companies rarely grow fast for long.</p>
<div class="table-wrap"><table><thead><tr><th>Sales at the start</th><th class="num">Middle company</th><th class="num">Over 10%</th><th class="num">Over 15%</th><th class="num">Over 20%</th></tr></thead><tbody>${B.map((b, i) => `<tr><th scope="row">${SIZE[i][0].toUpperCase()}${SIZE[i].slice(1)}<div class="muted small">${n0(b.n)} companies</div></th>${num(p1(b.cuts[24]))}${[10, 15, 20].map((g) => num(p0(beat(b, g)))).join('')}</tr>`).join('')}</tbody></table></div>
<p class="muted small">US companies that still file annual reports today. Those that failed or were taken over are missing, so the real odds were lower. Inflation is included: prices rose about 3.4% a year in this period.</p>
<h2 id="use">How to use it</h2>
<ol>
<li><strong>Read the price.</strong> What growth does it need, and for how many years? Do this before you form an opinion, or you will find the answer you wanted.</li>
<li><strong>Find the one thing that matters most.</strong> It is usually sales growth, because more sales can also bring better margins. Ask what could make it differ from what the price needs: more customers, higher prices, a new product, or a rival.</li>
<li><strong>Check the odds.</strong> Compare with the table above before you believe a story.</li>
<li><strong>Make your range wider than feels right.</strong> Asked for a range that surely held the answer, security analysts were right 64% of the time and money managers 50%.</li>
<li><strong>Write down a number for each chance.</strong> “A real possibility” meant anything from 25% to 85% to the people who were asked. A number can be checked later, and that is how you get better.</li>
<li><strong>Weigh three cases.</strong> In the Domino’s example the middle case matched the price, so the stock was only worth buying for someone who had a reason to expect the good case.</li>
<li><strong>Before you buy, imagine it went wrong.</strong> It is a year from now and you lost money. Write down why. That is the bad case you forgot.</li>
</ol>
<h2 id="sell">When to sell</h2>
<p>There are three good reasons. The price has reached your average and you have checked that the average is still right. You have found something clearly better. Or the reason you bought has turned out to be wrong. A price that has fallen is not a reason, and neither is it a reason to buy more.</p>
<p>Count the tax before you switch. Say you paid $100 and the stock is now fairly priced at $121. If you sell and pay 20% tax on the gain, the next stock has to earn almost 10% in a year just to match keeping the old one at 6%.</p>
<h2 id="none">When no growth rate fits</h2>
<p>Some prices make no sense for the business as it is. Buyers are then paying for businesses that do not exist yet. That is not always foolish: Amazon sold books when it began. The authors would believe it only if three things are true. The future is wide open, for better or worse. The managers have started new things before and stopped the ones that failed. And the company leads its market, so it sees the chances first. It also needs a high share price to pay for all this. If the price falls, the plans may go with it.</p>
<h2 id="deal">When the company buys another one</h2>
<p>Ignore whether the deal “adds to earnings per share”. Of almost 100 large deals in 2015 and 2016, 86% were expected to, and three quarters of all of them left the buyer’s stock flat or lower. What counts is simple: are the savings worth more than the extra price paid? The boxes hold the example from the book.</p>
<form data-tool="dealcheck"><div class="controls">${field('Extra paid above the old price, $ million', 'prem', 1200, 10, 'min="0"')}${field('Savings a year before tax, $ million', 'syn', 100, 10, 'min="0"')}${field('Tax, %', 't', 20, 1)}${field('Return investors need, %', 'k', 8, 0.5, 'min="1"')}${field('Value of the buyer before, $ million', 'mv', 5000, 100, 'min="0"')}${field('Price paid in all, $ million', 'paid', 4000, 100, 'min="0"')}<label>Paid in <select name="how"><option value="cash">Cash</option><option value="stock">Its own shares</option></select></label></div><div class="panel" data-out aria-live="polite"></div></form>
<p>Be careful with promises. In one study more than one company in three reached the cost savings it had announced, but fewer than one in six reached the extra sales. And look at how it pays. A company that believes in the deal and in its own stock pays cash. Paying in shares lets the other side carry part of the risk, and hints that the managers think their stock is expensive.</p>
<h2 id="buyback">When it buys back its own shares</h2>
<p>Their rule: a company should buy its shares only when they cost less than they are worth, and when it has no better use for the money. Buying at half the value makes every remaining share worth more. Buying at twice the value does the opposite, even if earnings per share go up. If you keep your shares, the return on the buyback is the return investors need divided by price over value: at 80 cents on the dollar and a needed return of 8%, that is 10%. A company that buys only to make up for the shares it hands to its staff is not telling you that they are cheap. The <a href="/playbooks/outsiders-ceo-scorecard">CEO scorecard</a> shows what companies have paid for their own shares.</p>
${faqHtml(faq)}
<h2>Source and limits of this page</h2>
<p class="note">Based on Expectations Investing, revised edition, by Michael J. Mauboussin and Alfred Rappaport (Columbia University Press, 2021), in our own words. The Domino’s figures are from chapters 5 to 7, deals from chapter 10 and buybacks from chapter 11. The authors read forecasts from analysts to fill in the numbers. We use the company’s own past instead, take ten years for everybody and let growth fall to 1% afterwards. The premium for stocks is <a href="${ERP_URL}">Damodaran’s estimate</a>. Options given to employees and pension gaps are left out. Company figures come from annual reports filed with the SEC in XBRL${L.built ? `, last built ${e(L.built)}` : ''}. We are not affiliated with or endorsed by the authors or the publisher. Not investment advice.</p>`;
  return bookPage(url, {
    slug: 'mauboussin-expectations-calculator', who: 'Michael Mauboussin and Alfred Rappaport', name: 'What the stock price expects', title: 'Reverse DCF Calculator: What Growth Does a Stock Price Need?',
    description: `Type a ticker and see the sales growth its price needs for ten years, next to what the company has done and how often companies of its size manage it. A free reverse DCF with three cases, for ${n0(E.all)} US companies.`,
    body, faq,
  });
}
