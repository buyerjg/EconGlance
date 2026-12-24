// /playbooks/klarman-margin-of-safety — Seth Klarman: several values instead of one, why a stock is cheap, and what one bad year costs.
// Calculators "range" and "steady" and the scorecard SCORE.cheap run in public/books.js.
import { has, usd, short, day, wanted, tickerForm, bookPage, faqHtml, field, ask, saveBar } from './_books.js';
import { companyName, companyLink } from './_fin.js';
import { escapeHtml as e } from './_lib.js';
import { loadRow, last, yearsOf } from './_quality.js';
import { HIST } from './_bengen.js';

// What is left if the plan fails, and how much of the cash is really free: Klarman's shortcuts on one company's accounts ($ millions).
export function floors(r) {
  const eb = r.op.map((v, i) => (has(v) && has(r.da[i]) ? v + r.da[i] : null)), k = Math.min(5, eb.length), t5 = (xs) => { const t = xs.slice(-k); return t.every(has) ? t.reduce((a, b) => a + b, 0) : null; };
  const e5 = t5(eb), c5 = t5(r.capex), n5 = t5(r.ni.map((v, i) => (has(v) && has(r.da[i]) && has(r.capex[i]) ? v + r.da[i] - r.capex[i] : null)));
  const x = { k, liab: has(r.liab) ? r.liab : has(last(r.assets)) && has(last(r.eq)) ? last(r.assets) - last(r.eq) : null };
  x.net = !r.fin && has(r.ca) && has(x.liab) && r.sh ? (r.ca - x.liab) / r.sh : null;
  x.tang = has(last(r.eq)) && r.sh ? (last(r.eq) - (last(r.gwi) || 0)) / r.sh : null;
  x.eb = last(eb); x.spent = !r.fin && e5 > 0 && has(c5) ? c5 / e5 : null; x.free = !r.fin && has(n5) && r.sh ? n5 / k / r.sh : null;
  x.cover = !r.fin && has(last(r.op)) && last(r.int) > 0 ? last(r.op) / last(r.int) : null;
  return x;
}
function floorPanel(X, raw) {
  if (!X) return `<div class="panel" id="result"><p>We could not find annual figures for “${e(raw)}”. This check covers about 1,700 US-listed companies that file 10-K reports.</p></div>`;
  const { r, period } = X, f = floors(r), px = r.px > 0 ? r.px : null, name = e(companyName(r.name)), low = Math.max(f.net ?? -1e9, f.tang ?? -1e9), cents = (v) => (v > 1 ? `$${v.toFixed(2)}, more than all of it` : `${Math.round(100 * v)} cents`);
  const rows = [
    ['If it closed: current assets minus everything it owes', has(f.net) ? (f.net > 0 ? `${usd(f.net)} a share` : 'Less than nothing') : null, has(f.net) ? (f.net > 0 ? (px && px < f.net ? 'You would pay less than the cash, bills and stock on hand after all debts. That is very rare. Look for losses that eat it up.' : 'This much would be left even if the plant brought in nothing.') : 'The debts are larger than what it could turn into cash within a year. That is normal for a going business. It means there is no floor here.') : ''],
    ['Tangible book value', has(f.tang) ? (f.tang > 0 ? `${usd(f.tang)} a share` : 'Less than nothing') : null, has(f.tang) ? (f.tang > 0 ? 'What the owners have in things you can touch or count, without brands and the price paid for past takeovers.' : 'All of the owners’ money is in brands, takeovers or past buybacks. The value has to come from future profit.') : ''],
    ['Cash left for the owners, a year', has(f.free) ? (f.free > 0 ? `${usd(f.free)} a share` : `${usd(f.free)} a share`) : null, has(f.free) ? `Profit after tax, plus wear and tear, minus what it spent on plant and equipment. Average of ${f.k} years.${px && f.free > 0 ? ` You pay ${(px / f.free).toFixed(0)} times that.` : ''}` : ''],
    ['Of each dollar of EBITDA, spent on plant', has(f.spent) ? cents(f.spent) : null, has(f.spent) ? (f.spent >= 0.6 ? 'Most of what the company calls cash earnings goes straight back into the business. EBITDA says very little here.' : f.spent >= 0.2 ? 'A good part of it is not free. Do not value this company on EBITDA alone.' : 'It needs little new plant, so EBITDA is not far off before tax and interest.') : ''],
    ['Profit before interest and tax covers the interest', has(f.cover) ? (f.cover <= 0 ? 'Not at all' : `${f.cover >= 50 ? 'Over 50' : f.cover.toFixed(1)} times`) : null, has(f.cover) ? (f.cover < 1 ? 'It did not earn its interest last year. The new junk bonds of 1988 were like this on average.' : f.cover < 3 ? 'That is thin. A bad year would hurt.' : 'Enough for a bad year or two.') : ''],
  ].filter((a) => a[1]);
  return `<div class="panel" id="result"><h3>${name} (${e(r.ticker || r.t)})</h3><p>${px ? `Price at ${day(period)}: <strong>${usd(px)}</strong>. ` : ''}${low > 0 && px ? (px < low ? `The stock costs less than ${f.net > 0 && px < f.net ? 'its net current assets' : 'its tangible book value'}. That is the kind of gap he looks for. The next question is who is selling, and why.` : `Things you can touch or count stand behind ${usd(low)} a share at best, or ${Math.round(100 * low / px)}% of the price. The rest is a bet on the future.`) : 'Nothing much would be left if the business stopped, so everything rests on the profit it will make.'}</p>
<div class="table-wrap"><table class="playbook"><tbody>${rows.map(([a, b, c]) => `<tr><th scope="row">${a}</th><td><strong>${b}</strong><br><span class="muted">${c}</span></td></tr>`).join('')}</tbody></table></div>
<p class="muted">Annual report for fiscal ${yearsOf(r).slice(-1)[0]}. ${r.fin ? 'Banks and insurers owe money as their trade, so only book value is shown.' : 'Old land and buildings may be worth more than the books say, and old goods less.'} More on this company: <a href="${companyLink(r.t)}">its page</a>${r.fin ? '' : `, <a href="/playbooks/greenwald-earnings-power-value?t=${encodeURIComponent(r.t)}#result">what it is worth without growth</a>`}.</p></div>`;
}

const SPX = `$${(Math.round(HIST.filter((h) => h[0] >= 1991 && h[0] <= 2025).reduce((v, h) => v * (1 + h[1] / 100), 1000) / 1000) * 1000).toLocaleString('en-US')}`;
const QS = [
  ['k1', 'Do you know who is selling, and why?', 'A house at half the usual price makes you ask what is wrong with it. Do the same with a stock. If you cannot find the reason, you have not finished.'],
  ['k2', 'Are they selling for a reason that has nothing to do with the business?', 'See the list above. This is the best kind of cheap.'],
  ['k3', 'Could it get through two bad years without raising money?', 'A low price does not hurt a company that needs nothing. For one that must sell shares or renew its loans, a low price can cause the failure that people fear.'],
  ['k4', 'Would something be left if the plan failed?', 'Cash, buildings, or goods that others would buy. Brands and formulas can be worth more, but they protect you less when something goes wrong.'],
  ['k5', 'Is something going to close the gap?', 'A sale, a spin-off, a buyback, a debt paid off. Without it you may be right for years and earn nothing.'],
  ['k6', 'Do the managers own shares, or have they just bought some?', 'People sell for many reasons. They buy for one.'],
  ['k7', 'Would you buy more if it fell by a third?', 'If not, you are not sure about the value, and he would not buy the first share.'],
  ['k8', 'Is it a better bargain than the weakest thing you own?', 'Every holding competes with every new idea. If the answer is yes, one of them should go.'],
];
const FORCED = [
  ['A small company is split off from a big one', 'Funds get shares they never asked for, often too small for their rules'],
  ['It leaves an index', 'Index funds have to sell, whatever the price'],
  ['Its debt loses the investment-grade rating', 'Many bond funds may not keep it'],
  ['It cuts its dividend', 'Income funds sell, and so do people who live on the payments'],
  ['December, after a bad year', 'Owners sell to claim the loss on their taxes'],
  ['A lender calls', 'Somebody who bought with borrowed money has to sell today'],
  ['It is tiny, dull or hard to understand', 'No analyst writes about it'],
];

export async function klarmanSafety(env, url) {
  const raw = wanted(url), X = raw ? await loadRow(env, raw).catch(() => null) : null;
  const faq = [
    ['What is a margin of safety?', 'The gap between what you pay and what you get. Klarman’s short version is buying a dollar for fifty cents. The gap has to cover your mistakes, bad luck and a business that shrinks while you own it. The idea comes from Benjamin Graham.'],
    ['How big should it be?', 'He gives no number. It depends on how much bad luck you can bear. A company with cash and buildings needs less than one whose whole value is a brand or a forecast. If you want a rule, start at a third and ask for more when you know less.'],
    ['Why use several values?', 'Because each method has its own blind spot. Cash flows depend on a forecast, a sale of the assets ignores the business, and the prices of similar companies can all be wrong together. If the numbers are far apart, that tells you how little you know. He then uses the lower ones.'],
    ['Does he use stop-loss orders?', 'No. He calls the idea crazy, because it sells a bargain when it becomes a better one. William O’Neil, who picks stocks from price charts, says the opposite and sells every loser at 7% to 8%. Both make sense. If you know what a stock is worth, a lower price is good news. If you do not, a stop is all you have.'],
    ['Is it wrong to hold cash?', 'Not for him. Cash is what is left when he cannot find a bargain, and it is what lets him buy when others must sell. It is not a forecast about the market. For most people with a job and a retirement plan, buying a cheap index fund every month is simpler and has worked well.'],
    ['Was he right about everything?', `No. In 1991 he called index funds another Wall Street fad that would pass. Instead, $1,000 in the S&P 500 at the start of that year, with dividends, had grown to about ${SPX} by the end of 2025. He was right that index funds buy without asking the price. For most people that has been a small cost next to low fees.`],
    ['Is the book still useful?', 'It came out in 1991 and has been out of print for years. Its chapters on savings banks and junk bonds are history. Two things have changed for the worse: many more people now look for bargains, and screens find the simple ones in seconds. The reasons for forced selling have not changed.'],
  ];
  const body = `<h1>Margin of safety: is it a bargain, or cheap for a reason?</h1>
<p class="lede">Seth Klarman wrote one book, in 1991, about how not to lose money. His point is simple. You cannot know exactly what a company is worth, so work out several values, trust the low ones, and pay far less. Then find out why somebody is willing to sell it to you at that price.</p>
<h2 id="range">Put your values next to each other</h2>
<p>Fill in what you have. One value is enough to start, and two or three are better. The last box is for the part people forget: the value itself can fall while you wait.</p>
<form data-tool="range"><div class="controls">${field('Price per share, $', 'px', 3, 0.01, 'min="0"')}${field('From its cash flows, low, $', 'a', 4.7, 0.01)}${field('From its cash flows, high, $', 'b', 14.76, 0.01)}${field('If it closed and sold everything, $', 'c', 15, 0.01)}${field('At the price of similar companies, $', 'd', 15, 0.01)}${field('How far could the value fall, %', 'drop', 30, 5, 'min="0" max="95"')}</div>
<p class="quick-links"><button type="button" class="link-btn" data-range="3|4.7|14.76|15|15|30">Esco Electronics, 1990</button> <button type="button" class="link-btn" data-range="||||||30">Empty the boxes</button></p>
<div class="panel" data-out aria-live="polite"></div></form>
<p>The first numbers are his own example. Emerson Electric gave Esco, a defense company, to its shareholders in October 1990. For each Emerson share, worth about $40, they got 15 cents of Esco, so most sold it without a look. At $3 it cost less than any way of valuing it, although nobody knew if its contracts would lose more money. A few months later it was above $8.</p>
<ul><li><strong>From its cash flows:</strong> use the <a href="/playbooks/buffett-stock-test#value">owner earnings calculator</a> or the <a href="/playbooks/damodaran-value-calculator">value calculator</a> twice, once with growth you are sure of and once with growth you hope for.</li><li><strong>If it closed:</strong> count cash in full, unpaid invoices at a little less, goods at what a buyer would pay, and take off all debts. A quick version is current assets minus everything it owes.</li><li><strong>Similar companies:</strong> multiply its profit by their P/E. Use this last, because in a boom all of them are too expensive.</li></ul>
<h2 id="floor">What would be left if the plan failed?</h2>
<p>He wants to know this before he thinks about growth. Type a ticker and we work out his shortcuts from the company’s last annual reports.</p>
${tickerForm('/playbooks/klarman-margin-of-safety', raw, 'Company', 'Check it', 'NUE')}
${raw ? floorPanel(X, raw) : ''}
<h3>Why he does not trust EBITDA</h3>
<p>EBITDA is profit before interest, tax and wear and tear. Buyers in the 1980s used it because it made high prices look sensible. Klarman’s glossary calls it a nonsense number, and he shows why with two companies.</p>
<div class="table-wrap"><table class="playbook"><thead><tr><th>$ million a year</th><th class="num">Service company</th><th class="num">Manufacturer</th></tr></thead><tbody>
<tr><th scope="row">Sales</th><td class="num" data-l="Service company">100</td><td class="num" data-l="Manufacturer">100</td></tr>
<tr><th scope="row">Costs paid in cash</th><td class="num" data-l="Service company">80</td><td class="num" data-l="Manufacturer">80</td></tr>
<tr><th scope="row">EBITDA</th><td class="num" data-l="Service company">20</td><td class="num" data-l="Manufacturer">20</td></tr>
<tr><th scope="row">Machines that wear out</th><td class="num" data-l="Service company">0</td><td class="num" data-l="Manufacturer">20</td></tr>
<tr class="changed"><th scope="row">Left over</th><td class="num" data-l="Service company">20</td><td class="num" data-l="Manufacturer">0</td></tr></tbody></table></div>
<p>By EBITDA they are twins. The second one can pay interest only by letting its machines rot. When a company tells you about its “adjusted EBITDA”, ask what it spends on plant each year and take that off.</p>
<h2 id="why">Who is selling, and why?</h2>
<p>A stock is most likely to be a real bargain when the sellers have no choice or do not care. In these cases the price falls for a reason that has nothing to do with the business.</p>
<div class="table-wrap"><table class="playbook"><thead><tr><th>What happens</th><th>Who sells</th></tr></thead><tbody>${FORCED.map(([a, b]) => `<tr><th scope="row">${a}</th><td>${b}</td></tr>`).join('')}</tbody></table></div>
<p>A high dividend yield is not on the list. It is often high because the price has fallen, and a company that keeps paying what it cannot afford is giving you your own money back.</p>
<h2 id="test">Eight questions before you buy</h2>
<form data-save="eg-klarman" data-title="Margin of safety: my answers" data-score="cheap" autocomplete="off"><div class="controls"><label>Company <input type="text" name="Company" maxlength="40" placeholder="Name or ticker"></label></div>${QS.map((q) => ask(q)).join('')}<section class="panel" id="verdict" aria-live="polite"><h3>Where you stand</h3><p data-verdict>Answer the questions and the result appears here.</p><ul data-reasons></ul></section>${saveBar}</form>
<h2 id="line">Who gets paid when a company fails</h2>
<p>A failed company is shared out in order: first the banks and others with a claim on its property, then the senior bonds, then the junior ones. Shareholders get what is left. So his first step is to value the business, and only then to look at the line. Try it.</p>
<form data-tool="line"><div class="controls">${field('Value of the business, $ million', 'v', 1500, 50, 'min="0"')}${field('Senior debt, $ million', 's', 800, 50, 'min="0"')}${field('Junior debt, $ million', 'j', 950, 50, 'min="0"')}${field('Price of a junior bond, cents on the dollar', 'p', 25, 1, 'min="0"')}</div>
<p class="quick-links"><button type="button" class="link-btn" data-line="1500|800|950|25">Harcourt Brace Jovanovich, 1990</button> <button type="button" class="link-btn" data-line="600|800|950|25">The same with a bad result</button></p>
<div class="panel" data-out aria-live="polite"></div></form>
<p>The first numbers are his. Harcourt was a publisher that had borrowed too much. In four months the price of all its stock and bonds together fell from $4.6 billion to $1 billion, although part of that was debt it had paid off. The business alone was worth at least $1.4 billion. A year later another company offered to buy it, and holders of the junior bonds were to get nearly 50 cents for bonds that had cost 25. That is less than the sum above says. Real cases have more claims and more delay.</p>
<p>Two warnings from the same chapter. The first bond buyers after a bankruptcy get the best prices and know the least. And the <strong>stock</strong> of a bankrupt company is almost never worth buying, even at pennies. It often trades far above the little or nothing its owners will receive.</p>
<h2 id="new">Before you buy something new from Wall Street</h2>
<p>A third of the book is about how products are sold. His examples are from 1983 to 1990. The pattern is older than that, and it has not stopped.</p>
<div class="table-wrap"><table class="playbook"><thead><tr><th>Ask this</th><th>Because</th></tr></thead><tbody>
<tr><th scope="row">Who earns a fee on the day I buy?</th><td>New closed-end funds were sold at $10 a share. After the sales charge $9.20 was left to invest, and within months the shares usually sold for less than that.</td></tr>
<tr><th scope="row">Would I pay this price for the parts?</th><td>In 1989 the Spain Fund went from 8% below the value of its stocks to more than twice that value in three months. Anyone could have bought the same stocks in Madrid at half the price. A year later the gap was gone.</td></tr>
<tr><th scope="row">Is the high yield partly my own money?</th><td>Some funds pay out part of your capital, or the fee from selling options, and call it yield. Look at the total return, with the change in price.</td></tr>
<tr><th scope="row">Has it been through a recession?</th><td>New junk bonds looked safe because so many were being sold. Failures come years later, but each year’s failures were divided by a much larger pile of bonds. When the selling stopped in 1990, the failure rate jumped.</td></tr>
<tr><th scope="row">If it goes well, what do I gain? If not, what do I lose?</th><td>An old bond that fell to 40 cents can double. A new one sold at 100 can only pay its interest or fall. Two bonds with the same risk of failure are not the same bet.</td></tr>
<tr><th scope="row">Has everybody found it already?</th><td>In 1983 twelve makers of disk drives were worth $5.4 billion together. No forecast could make all of them winners. By the end of 1984 it was $1.5 billion.</td></tr></tbody></table></div>
<h2 id="loss">What one bad year costs</h2>
<p>Most people compare good years. He compares what is left at the end. The first numbers are his: one investor earns 16% every year for ten years, the other earns 20% for nine years and loses 15% in the tenth. The second one looks smarter nine years out of ten.</p>
<form data-tool="steady"><div class="controls">${field('Steady return, %', 'r', 16, 0.5)}${field('Higher return, %', 'q', 20, 0.5)}${field('Years', 'n', 10, 1, 'min="2" max="60"')}${field('Loss in the last year, %', 'z', 15, 1, 'min="0" max="100"')}</div><div class="panel" data-out aria-live="polite"></div></form>
<h2 id="own">After you buy</h2>
<ul><li><strong>Buy in parts.</strong> If you spend all your money for it on the first day, you can only watch when it gets cheaper.</li><li><strong>Ten to fifteen holdings are enough,</strong> if they can fail for different reasons. Twenty companies that all need low interest rates are one bet.</li><li><strong>Sell when the price reaches the value,</strong> or when something better turns up. A target set on the day you bought, or a fixed gain such as 50%, says nothing about what it is worth today.</li><li><strong>Look for holdings that pay you back.</strong> A buyout or a company that is closing down returns cash in months. That gives you something to spend when others must sell.</li></ul>
<p>If you give your money to somebody else, his first question is whether they keep their own in the same place. He also asks how they did in falling markets, whether one or two lucky hits made the record, and whether they now manage far more than when they earned it.</p>
${faqHtml(faq)}
<h2>Source and limits of this page</h2>
<p class="note">Based on Margin of Safety: Risk-Averse Value Investing Strategies for the Thoughtful Investor by Seth A. Klarman (HarperBusiness, 1991), in our own words. The value for Esco’s similar companies is ours: he says they sold for 60% to 100% of tangible book value, which was above $25 a share, and we used the low end. Harcourt’s value is the takeover offer of 1991, inside his range of $1.4 to $1.7 billion. The 30% fall in value, the cut-offs in the results and the “start at a third” are ours too. We are not affiliated with or endorsed by the author, his firm or the publisher. A page like this is a place to start research, not a recommendation. Not investment advice.</p>`;
  return bookPage(url, {
    slug: 'klarman-margin-of-safety', who: 'Seth Klarman', name: 'Margin of safety', title: 'Margin of Safety Calculator: Is This Stock Cheap for a Reason?',
    description: 'Put several values of a stock next to its price, see how much room for error is left, and check who is selling and why. A check of any US company, eight questions and three calculators based on Seth Klarman’s Margin of Safety.',
    body, faq,
  });
}
