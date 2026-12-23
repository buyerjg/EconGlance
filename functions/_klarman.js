// /playbooks/klarman-margin-of-safety — Seth Klarman: several values instead of one, why a stock is cheap, and what one bad year costs.
// Calculators "range" and "steady" and the scorecard SCORE.cheap run in public/books.js.
import { bookPage, faqHtml, field, ask, saveBar } from './_books.js';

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
  const faq = [
    ['What is a margin of safety?', 'The gap between what you pay and what you get. Klarman’s short version is buying a dollar for fifty cents. The gap has to cover your mistakes, bad luck and a business that shrinks while you own it. The idea comes from Benjamin Graham.'],
    ['How big should it be?', 'He gives no number. It depends on how much bad luck you can bear. A company with cash and buildings needs less than one whose whole value is a brand or a forecast. If you want a rule, start at a third and ask for more when you know less.'],
    ['Why use several values?', 'Because each method has its own blind spot. Cash flows depend on a forecast, a sale of the assets ignores the business, and the prices of similar companies can all be wrong together. If the numbers are far apart, that tells you how little you know. He then uses the lower ones.'],
    ['Does he use stop-loss orders?', 'No. He calls the idea crazy, because it sells a bargain when it becomes a better one. William O’Neil, who picks stocks from price charts, says the opposite and sells every loser at 7% to 8%. Both make sense. If you know what a stock is worth, a lower price is good news. If you do not, a stop is all you have.'],
    ['Is it wrong to hold cash?', 'Not for him. Cash is what is left when he cannot find a bargain, and it is what lets him buy when others must sell. It is not a forecast about the market. For most people with a job and a retirement plan, buying a cheap index fund every month is simpler and has worked well.'],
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
<h2 id="why">Who is selling, and why?</h2>
<p>A stock is most likely to be a real bargain when the sellers have no choice or do not care. In these cases the price falls for a reason that has nothing to do with the business.</p>
<div class="table-wrap"><table class="playbook"><thead><tr><th>What happens</th><th>Who sells</th></tr></thead><tbody>${FORCED.map(([a, b]) => `<tr><th scope="row">${a}</th><td>${b}</td></tr>`).join('')}</tbody></table></div>
<p>A high dividend yield is not on the list. It is often high because the price has fallen, and a company that keeps paying what it cannot afford is giving you your own money back.</p>
<h2 id="test">Eight questions before you buy</h2>
<form data-save="eg-klarman" data-title="Margin of safety: my answers" data-score="cheap" autocomplete="off"><div class="controls"><label>Company <input type="text" name="Company" maxlength="40" placeholder="Name or ticker"></label></div>${QS.map((q) => ask(q)).join('')}<section class="panel" id="verdict" aria-live="polite"><h3>Where you stand</h3><p data-verdict>Answer the questions and the result appears here.</p><ul data-reasons></ul></section>${saveBar}</form>
<h2 id="loss">What one bad year costs</h2>
<p>Most people compare good years. He compares what is left at the end. The first numbers are his: one investor earns 16% every year for ten years, the other earns 20% for nine years and loses 15% in the tenth. The second one looks smarter nine years out of ten.</p>
<form data-tool="steady"><div class="controls">${field('Steady return, %', 'r', 16, 0.5)}${field('Higher return, %', 'q', 20, 0.5)}${field('Years', 'n', 10, 1, 'min="2" max="60"')}${field('Loss in the last year, %', 'z', 15, 1, 'min="0" max="100"')}</div><div class="panel" data-out aria-live="polite"></div></form>
<h2 id="own">After you buy</h2>
<ul><li><strong>Buy in parts.</strong> If you spend all your money for it on the first day, you can only watch when it gets cheaper.</li><li><strong>Ten to fifteen holdings are enough,</strong> if they can fail for different reasons. Twenty companies that all need low interest rates are one bet.</li><li><strong>Sell when the price reaches the value,</strong> or when something better turns up. A target set on the day you bought, or a fixed gain such as 50%, says nothing about what it is worth today.</li><li><strong>Look for holdings that pay you back.</strong> A buyout or a company that is closing down returns cash in months. That gives you something to spend when others must sell.</li></ul>
<p>If you give your money to somebody else, his first question is whether they keep their own in the same place. He also asks how they did in falling markets, whether one or two lucky hits made the record, and whether they now manage far more than when they earned it.</p>
${faqHtml(faq)}
<h2>Source and limits of this page</h2>
<p class="note">Based on Margin of Safety: Risk-Averse Value Investing Strategies for the Thoughtful Investor by Seth A. Klarman (HarperBusiness, 1991), in our own words. The value for Esco’s similar companies is ours: he says they sold for 60% to 100% of tangible book value, which was above $25 a share, and we used the low end. The 30% fall in value, the cut-offs in the results and the “start at a third” are ours too. We are not affiliated with or endorsed by the author, his firm or the publisher. A page like this is a place to start research, not a recommendation. Not investment advice.</p>`;
  return bookPage(url, {
    slug: 'klarman-margin-of-safety', who: 'Seth Klarman', name: 'Margin of safety', title: 'Margin of Safety Calculator: Is This Stock Cheap for a Reason?',
    description: 'Put several values of a stock next to its price, see how much room for error is left, and check who is selling and why. Eight questions and two calculators based on Seth Klarman’s Margin of Safety.',
    body, faq,
  });
}
