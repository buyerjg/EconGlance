// /playbooks/pabrai-bet-calculator — Mohnish Pabrai's "heads I win, tails I don't lose much" as arithmetic.
import { escapeHtml as e } from './_lib.js';
import { has, p1, usd, loadBooks, wanted, pick, nameLink, tickerForm, missing, netCashPerShare, years, bookPage, faqHtml, ask, saveBar, source, secNote } from './_books.js';

const PATH = '/playbooks/pabrai-bet-calculator';
const BOOK = '<a href="https://www.wiley.com/en-us/The+Dhandho+Investor%3A+The+Low+Risk+Value+Method+to+High+Returns-p-9780470043899" rel="noopener">The Dhandho Investor</a>, by Mohnish Pabrai (Wiley, 2007)';
const QS = [
  ['q1', 'Do I understand this business very well?', 'If the case does not fit in a short paragraph, or needs a spreadsheet, he took that as a red flag.'],
  ['q2', 'Do I know what it is worth today, and roughly what it will be worth in two or three years?', 'Use the estimate above, with low numbers.'],
  ['q3', 'Is the price less than half of that?', 'And would it still be a bargain if your estimate were too high?'],
  ['q4', 'Would I put a large part of my own money in it?', 'If not, why buy a little?'],
  ['q5', 'Is there very little to lose?', 'List what you would get back if things went badly.'],
  ['q6', 'Does something protect the business from rivals?', 'A lasting edge usually shows up as a high return on the money invested in it.'],
  ['q7', 'Are the people running it able and honest?', 'You are handing them your money.'],
];

export async function pabraiBet(env, url) {
  const raw = wanted(url);
  let L = null, r = null, result = '';
  if (raw) {
    L = await loadBooks(env).catch(() => null);
    r = pick(L, raw);
    result = !L ? '<div class="panel" id="result"><p>Company data is temporarily unavailable. You can still type your own numbers.</p></div>' : r ? '' : missing(raw);
  }
  const nc = r ? netCashPerShare(r) : null, ok = r && r.fcfs > 0 && !r.fin;
  const v = (x, d) => (has(x) && x > 0 ? (+x).toFixed(2) : d);
  const facts = r ? `<div class="panel" id="result"><h2>${nameLink(r)}</h2><p>${ok ? `It produced ${usd(r.fcfs)} of free cash flow a share on average over its last three years${has(r.fcfg) ? `, and that figure has ${r.fcfg >= 0 ? 'grown' : 'shrunk'} ${p1(Math.abs(r.fcfg))} a year over ${years(r)}` : ''}. ${has(nc) ? (nc > 0 ? `It has ${usd(nc)} a share more cash than long-term debt.` : `Long-term debt is ${usd(-nc)} a share more than its cash.`) : ''} The boxes below are filled in. Change anything you disagree with.` : r.fin ? 'This looks like a bank, insurer or property company. Free cash flow means little for those, so fill in the boxes yourself.' : 'It has not produced free cash flow on average over its last three years, so there is nothing to fill in. He would probably move on.'}</p></div>` : result;
  const faq = [
    ['What does “heads I win, tails I don’t lose much” mean?', 'It is how Pabrai sums up the way Gujarati families from India came to own a large share of American motels. They bought places where the worst case cost little and the good case paid many times over. He looks for stocks with the same lopsided odds.'],
    ['What is the Kelly formula?', 'It gives the share of your money to put into a bet so that it grows fastest over many bets. For a bet that doubles your stake or loses it all, it is the chance of winning minus the chance of losing. For several outcomes this page solves it exactly.'],
    ['Why not bet the full Kelly amount?', 'Because you never know the true odds of a stock. Overestimate them a little and full Kelly bets far too much. In the book Pabrai describes putting about 10% in each idea, and later using roughly a quarter of what the formula says.'],
    ['What is the difference between risk and uncertainty here?', 'Risk is the chance of losing money for good. Uncertainty is a wide range of outcomes. Markets often dislike both equally. He looks for low risk with high uncertainty, because that is where a scared market sells too cheaply.'],
    ['Does he recommend this for everyone?', 'No. He writes that most active managers trail the index and that index funds are a very good choice for most people.'],
  ];
  const body = `<h1>The Pabrai bet calculator: heads I win, tails I don’t lose much</h1>
<p class="lede">Mohnish Pabrai treats a stock as a bet: a price, a few possible outcomes and the odds of each. He makes few bets, makes them large, and only when the price has the odds badly wrong. Put your own numbers in and see whether yours is that kind of bet.</p>
<h2 id="bet">1. Is it a good bet?</h2>
<p>Say what the stock could be worth in two or three years, and how likely each case is. Write down the bad cases first.</p>
<p class="quick-links">Try one of his: <button type="button" class="link-btn" data-bet="35|105:90|35:5|31.5:4|0:1">American Express, 1964</button> <button type="button" class="link-btn" data-bet="2|4:80|2:19|0:1">Stewart Enterprises, 2000</button> <button type="button" class="link-btn" data-bet="10|20:51|0:49">A coin that is barely fair</button></p>
<form data-tool="bet"><div class="controls"><label>Price today $ <input type="number" name="price" step="0.01" min="0" inputmode="decimal" value="${r && r.px ? r.px : 50}"></label></div>
<div class="table-wrap"><table class="bet"><thead><tr><th>Case</th><th>Worth $ a share</th><th>Chance, %</th></tr></thead><tbody>
${[['Goes well', 100, 50], ['So-so', 60, 30], ['Disappoints', 40, 15], ['Disaster', 0, 5]].map(([n, a, b], i) => `<tr><th scope="row">${n}</th><td><input type="number" name="v${i}" step="0.01" min="0" inputmode="decimal" aria-label="${n}: worth per share" value="${r && r.px ? (r.px * a / 50).toFixed(2) : a}"></td><td><input type="number" name="p${i}" step="1" min="0" max="100" inputmode="decimal" aria-label="${n}: chance in percent" value="${b}"></td></tr>`).join('')}
</tbody></table></div><div data-out class="panel" aria-live="polite"></div></form>
<p class="note">The American Express case uses a price of $35, close to where it traded during the salad oil scandal, and his guesses at Warren Buffett’s odds: 90% for tripling, 5% for no change, 4% for losing a tenth and 1% for losing it all. Buffett put 40% of his partnership in it, less than half of what the formula allows.</p>
<h2 id="value">2. What is it worth?</h2>
<p>He values a business by the cash you could take out of it. To stay honest he looks no more than ten years ahead, and never assumes a sale at more than 15 times cash flow.</p>
${tickerForm(PATH, raw, 'Fill in from a company’s filings', 'Fill in', 'MSFT')}
${facts}
<form data-tool="cash" class="controls">
<label>Free cash flow a share $ <input type="number" name="cf" step="0.01" value="${ok ? v(r.fcfs, '') : 5}"></label>
<label>Growth, years 1–3, % <input type="number" name="g1" step="0.5" value="${ok && has(r.fcfg) ? Math.max(0, Math.min(15, r.fcfg)).toFixed(1) : 8}"></label>
<label>Growth, years 4–10, % <input type="number" name="g2" step="0.5" value="${ok && has(r.fcfg) ? Math.max(0, Math.min(7, r.fcfg / 2)).toFixed(1) : 4}"></label>
<label>Sold in year 10 at this many times cash flow <input type="number" name="m" step="0.5" min="0" max="15" value="${ok ? 12 : 10}"></label>
<label>Return you want, % <input type="number" name="r" step="0.5" min="1" value="10"></label>
<label>Extra cash a share (minus debt) $ <input type="number" name="x" step="0.01" value="${has(nc) ? nc.toFixed(2) : 0}"></label>
<label>Price today $ <input type="number" name="price" step="0.01" min="0" value="${r && r.px ? r.px : 50}"></label>
</form><p data-cash-out aria-live="polite" class="panel"></p>
<h2 id="seven">3. Seven questions before you buy</h2>
<p>He wants a yes to every one.</p>
<form data-save="eg-pabrai" data-title="Pabrai’s seven questions" data-score="pabrai" autocomplete="off"><div class="controls"><label>Stock <input type="text" name="Stock" maxlength="40" value="${r ? e(r.ticker) : ''}" placeholder="Name or ticker"></label></div>
${QS.map((q) => ask([q[0], q[1], e(q[2])])).join('')}
<section class="panel" id="verdict" aria-live="polite"><h2>Result</h2><p data-verdict>Answer the questions above and the result appears here.</p><ul data-reasons></ul></section>
<div class="mq-notes"><label>The case in one short paragraph <textarea name="The case" rows="4" maxlength="600"></textarea></label></div>${saveBar}</form>
<h2 id="sell">4. Should I sell?</h2>
<p>His rules are strict in the first years, because cheap stocks often get cheaper before they recover. The gap usually closes within about 18 months, he found, and he allows three years.</p>
<form data-tool="sellrule" class="controls">
<label>I paid $ <input type="number" name="paid" step="0.01" min="0" value="50"></label>
<label>Price now $ <input type="number" name="price" step="0.01" min="0" value="38"></label>
<label>I think it is worth $ <input type="number" name="value" step="0.01" min="0" value="90"></label>
<label>Years held <input type="number" name="yrs" step="0.5" min="0" value="1"></label>
<label>Am I sure of the value? <select name="sure"><option value="n">Not really</option><option value="y">Yes, very sure</option></select></label>
</form><p data-sell-out aria-live="polite" class="panel"></p>
<h2 id="find">Where he finds such bets</h2>
<p>He wants a business that is easy to understand and a price beaten down by bad news. He looks where frightened people sell:</p>
<ul>
<li><strong>The headlines.</strong> One company or industry in trouble that may pass. American Express in 1964 was one.</li>
<li><strong>Lists of losers.</strong> The biggest falls of the past three months, new one-year lows, the lowest prices against earnings. Most deserve to be there.</li>
<li><strong>What good investors bought last quarter.</strong> See <a href="/13f">their filings</a>. He copies openly and says so.</li>
<li><strong>A formula.</strong> He likes Joel Greenblatt’s list of <a href="/playbooks/greenblatt-magic-formula">good and cheap companies</a> as a place to start.</li>
</ul>
<p>Then he waits, and it can hurt first. Warren Buffett bought the Washington Post in 1973 at about a quarter of what he thought it was worth, and the stock fell another 25%. Pabrai also looked back at nine crises from 1940 to 1998. The Dow fell 17% on average, and half a year later it was up 18.5% from the low.</p>
<h2 id="limits">What the record says</h2>
<ul>
<li><strong>The method has worked, with a rough ride.</strong> His flagship fund is reported to have earned 11.7% a year from 1999 into 2024, about four points a year more than the S&amp;P 500, turning $1 into $12.51 against $4.72 (<a href="https://www.theinvestorspodcast.com/?p=93181" rel="noopener">The Investor’s Podcast</a>).</li>
<li><strong>It can also fall a long way.</strong> At his 2009 meeting an investor put the drop from peak to trough at about 70% (<a href="https://www.gurufocus.com/news/118560" rel="noopener">meeting notes</a>).</li>
<li><strong>The formula is only as good as your odds.</strong> Pabrai says so himself. That is why the calculator also shows what happens if you were 20 points too hopeful.</li>
</ul>
<p>Next: <a href="/playbooks/ltcm-leverage-test">what borrowed money does to a good bet</a>.</p>
${faqHtml(faq)}
${source(BOOK, `The questions, limits and selling rules are his, reworded. The 20-point test, the layout and the default numbers are ours. ${raw ? secNote(L) : ''}`)}`;
  return bookPage(url, { slug: 'pabrai-bet-calculator', who: 'Mohnish Pabrai', name: 'Pabrai bet calculator',
    title: 'Mohnish Pabrai Bet Calculator: Kelly Formula for Stocks',
    description: 'Enter a price, a few outcomes and their odds. See the expected return, the chance of losing money and the Kelly bet size, then check Mohnish Pabrai’s seven questions and his rules for selling.',
    body, faq });
}
