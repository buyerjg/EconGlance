// /playbooks/fisher-15-points — Philip Fisher's fifteen points as a scorecard, plus his rules on selling and position size.
import { escapeHtml as e } from './_lib.js';
import { has, p0, p1, sg, n0, loadBooks, wanted, pick, nameLink, tickerForm, missing, years, bookPage, faqHtml, ask, saveBar, source, secNote } from './_books.js';

const PATH = '/playbooks/fisher-15-points';
const BOOK = '<a href="https://www.wiley.com/en-us/Common+Stocks+and+Uncommon+Profits+and+Other+Writings%2C+2nd+Edition-p-9780471445500" rel="noopener">Common Stocks and Uncommon Profits and Other Writings</a>, by Philip A. Fisher (Wiley, 2003)';

// [id, question, how to find out]
const POINTS = [
  ['Growth', [
    ['f1', 'Is the market big enough for sales to grow a lot for several years?', 'Judge growth in blocks of several years. Good companies often grow in bursts.'],
    ['f2', 'Is management already working on what comes after today’s products?', 'Look for products launched in the past five years, and what it says about the next five.'],
    ['f3', 'Does its research pay off, for a company of its size?', 'Do not stop at research spending. Ask how much of today’s sales comes from things that did not exist ten years ago.'],
    ['f4', 'Does it sell better than its rivals?', 'Customers and dealers know. Ask who they would miss.'],
  ]],
  ['Profit', [
    ['f5', 'Does it make a worthwhile profit on each dollar of sales?', 'Compare several years with the closest rivals. A thin margin is fine only if it is deliberately spending on growth.'],
    ['f6', 'Is it doing something to keep or improve that margin?', 'Better machines, cheaper methods, smarter design. Raising prices alone does not count.'],
    ['f10', 'Does it know what each product really costs it?', 'Hard to see from outside. Surprise charges and unprofitable lines that linger are bad signs.'],
    ['f11', 'Is it good at the things that matter most in its own industry?', 'Leases for a retailer, patents for a drug maker, credit losses for a lender.'],
  ]],
  ['People', [
    ['f7', 'Are its relations with employees very good?', 'Look at staff turnover, strikes and reviews, and whether people line up to work there.'],
    ['f8', 'Do its senior people work well together, and are they promoted from within?', 'Repeatedly hiring a chief executive from outside is a warning.'],
    ['f9', 'Could the company run without its star?', 'One boss who decides everything limits how far it can grow.'],
  ]],
  ['Owners', [
    ['f12', 'Does it think years ahead, even when that hurts this quarter?', 'See how it treats suppliers and customers when times are hard.'],
    ['f13', 'Can it grow without issuing so many shares that you gain little?', 'The share count over time tells you. It is in the table when you enter a ticker.'],
    ['f14', 'Does it speak as openly in bad years as in good ones?', 'Read the letters to shareholders from its two worst years.'],
    ['f15', 'Is the honesty of management beyond doubt?', 'Look at pay, deals with relatives and stock grants. This is the one point he would never bend on.'],
  ]],
];
const ASK = [
  ['Customers', 'Would they miss it? What do they complain about?', 'App store and shop reviews, sorted by lowest. For cars, <a href="https://www.nhtsa.gov/recalls" rel="noopener">complaints and recalls</a>. For banks and lenders, the <a href="https://www.consumerfinance.gov/data-research/consumer-complaints/" rel="noopener">federal complaint database</a>.'],
  ['Employees, past and present', 'Do good people stay? Do they trust the boss?', 'Reviews on job sites, over several years. The company’s own job ads: many openings for the same post mean that people keep leaving.'],
  ['Rivals', 'Whom do they fear, and why?', 'The “Competition” section of each rival’s annual report, and what they say when an analyst asks about the company on an earnings call.'],
  ['Suppliers and sellers', 'Does it pay on time? Does it sell by itself?', 'Large suppliers name their biggest customers in their own reports. Go to a shop and ask what gets returned.'],
  ['Researchers', 'Is its research any good?', '<a href="https://patents.google.com/" rel="noopener">Patents</a>, and how often others cite them. For medicines, trial results.'],
  ['Government buyers', 'Does it win contracts again?', '<a href="https://www.usaspending.gov/" rel="noopener">Every federal contract</a>, by company and year.'],
];
const SELL = [
  ['wrong', 'I had the facts wrong when I bought', 'Sell', 'This was his first reason to sell. The sooner you admit it, the less it costs. Take the small loss and move on.'],
  ['worse', 'The company no longer passes the points', 'Sell', 'If management has gone downhill, sell at once. If the company has simply run out of room to grow, there is less hurry. His test: at the next peak of the business cycle, will earnings per share have grown as much as they did between the last two?'],
  ['better', 'I have found something far better', 'Sell only if you are sure', 'He allowed it, but rarely. You know the stock you own better than the one you want, and you pay tax to switch.'],
  ['three', 'I have held it for three years and it has done nothing', 'Sell', 'He gave a stock three years to show a worthwhile result against the market, unless something had plainly changed. He never regretted a sale made for this reason alone.'],
  ['market', 'I am afraid the market will fall', 'Hold', 'He doubted that one seller in ten bought back below the price they sold at. You have to be right twice, and tax comes out of the difference.'],
  ['price', 'It looks overpriced', 'Hold, if the company is still outstanding', 'Nobody can say exactly how overpriced a growing company is. Selling makes sense only when the price is absurd against what the company could earn years from now.'],
  ['up', 'It has already gone up a lot', 'Hold', 'What it has done says nothing about what it will do. Ask only how it compares with the alternatives from here.'],
  ['even', 'It is down and I want to get back to even first', 'Not a reason to wait', 'He thought waiting to break even had cost investors more than any other single habit. Decide as if you had never owned it.'],
];

export async function fisherPoints(env, url) {
  const raw = wanted(url);
  let result = '', L = null;
  if (raw) {
    L = await loadBooks(env).catch(() => null);
    const r = pick(L, raw);
    result = !L ? '<div class="panel" id="result"><p>Company data is temporarily unavailable. The scorecard below still works.</p></div>' : r ? company(r) : missing(raw);
  }
  const all = POINTS.flatMap(([, qs]) => qs);
  const faq = [
    ['What are Philip Fisher’s 15 points?', 'Fifteen questions he asked about a company before buying it: room to grow, new products, research, selling, profit margins, employee and executive relations, depth of management, cost control, industry skills, long-term outlook, share issues, candor and honesty.'],
    ['How many of the 15 does a company need?', 'He said an excellent investment could miss on a very few of them, but never on the honesty of its management. Our result asks for at least 12 clear yes answers, including honesty. The number 12 is ours.'],
    ['What is scuttlebutt?', 'His word for asking around. Talk to customers, suppliers, former employees and competitors. Ask five companies in an industry about the strengths and weaknesses of the other four and a surprisingly clear picture appears. He then met management, after he already had at least half of what he wanted to know.'],
    ['When did Fisher say to buy?', 'When an outstanding company is in temporary trouble that will be fixed in months rather than years, or when a new plant or product has pushed up costs before the sales arrive. He told newcomers to spread their purchases over several years.'],
    ['How long did he hold?', 'If the buying was done right, the time to sell was almost never. He owned Motorola for decades.'],
  ];
  const body = `<h1>Philip Fisher’s 15 points: a scorecard for growth stocks</h1>
<p class="lede">Philip Fisher looked for a handful of outstanding companies, bought them and held them for decades. His checklist, first published in 1958, still covers what the numbers miss: the people, the products and the honesty of the company.</p>
<p>Most of these questions cannot be answered from a filing, and that was his point. We fill in what filings do show. You do the asking around.</p>
${tickerForm(PATH, raw, 'Look up a company', 'Show the facts', 'TXN')}
${result}
<form data-save="eg-fisher" data-title="Fisher’s 15 points" data-score="fisher" autocomplete="off">
<div class="controls"><label>Company I am scoring <input type="text" name="Company" maxlength="40" value="${result && raw && !result.includes('could not find') ? e(raw) : ''}" placeholder="Name or ticker"></label></div>
${POINTS.map(([h, qs]) => `<section><h2>${h}</h2>${qs.map((q) => ask(q)).join('')}</section>`).join('')}
<section class="panel" id="verdict" aria-live="polite"><h2>Where it stands</h2><p data-verdict>Answer the questions above and the result appears here.</p><ul data-reasons></ul></section>
<div class="mq-notes"><label>The best question he knew: what is this company doing that its competitors are not doing yet? <textarea name="What it does that rivals do not yet do" rows="3" maxlength="600"></textarea></label></div>
${saveBar}</form>
<h2 id="ask">Asking around, then and now</h2>
<p>He learned most about a company from people who dealt with it. He would ask five companies in an industry about the other four. Much of that talk is public now, and most investors never read it.</p>
<div class="table-wrap"><table class="playbook"><thead><tr><th>Whom he asked</th><th>Where to look today</th></tr></thead><tbody>
${ASK.map(([a, b, c]) => `<tr><th scope="row">${a}<div class="muted small">${b}</div></th><td>${c}</td></tr>`).join('')}
</tbody></table></div>
<p>Read them the way he listened. One angry voice means little. The same complaint from three sides means a lot, and someone who was fired may have a grudge. He went to see the managers only when he already knew half of what he needed. For every 250 companies he thought about, he bought roughly one.</p>
<h2 id="sell">Should I sell?</h2>
<p>Pick the reason you are thinking about it.</p>
<form data-tool="reason" class="mq-pick">${SELL.map(([id, q, a, why]) => `<label><input type="radio" name="why" value="${id}" data-a="${e(a)}" data-why="${e(why)}"> ${e(q)}</label>`).join('')}<p data-out class="panel" aria-live="polite" hidden></p></form>
<p>To see whether growth is over, he looked from peak to peak. Take profit per share in the last boom and in this one. Now ask whether it can rise by as much again by the next boom. If not, the company has grown up, and you can sell without hurry. He thought almost anyone can learn to spot a great company, and that hardly anyone guesses its next few months right more than six times out of ten. So he did not sell a good one because it might dip.</p>
<h2 id="size">How much of each</h2>
<p>He thought people were so afraid of having too few stocks that they ended up with too many they knew nothing about. More than twenty was a sign of not knowing what you were doing; ten or twelve was better.</p>
<div class="table-wrap"><table><thead><tr><th>Kind of company</th><th class="num">Most in one stock, at cost</th><th class="num">So at least</th></tr></thead><tbody>
<tr><td>Large, well-established growth company</td><td class="num">20%</td><td class="num">5 stocks</td></tr>
<tr><td>In between: past the riskiest stage, not yet a giant</td><td class="num">8–10%</td><td class="num">10 stocks</td></tr>
<tr><td>Small and risky, with a big possible payoff</td><td class="num">5%</td><td class="num">Only money you can afford to lose</td></tr>
</tbody></table></div>
<h2 id="cautious">For cautious investors</h2>
<p>In a later essay he said a low-risk stock needs four things at once.</p>
<ol>
<li><strong>It does its job at least as cheaply as anyone.</strong> If prices fall to 10 cents, a company with costs of 4 cents lives and one with costs of 9 cents does not.</li>
<li><strong>It is run by a team.</strong> One clue: if the chief executive is paid far more than the next two or three people, he took it as a warning.</li>
<li><strong>Something about the business is hard to copy.</strong> Ask what this company can do that others could not do about as well.</li>
<li><strong>The price does not already assume perfection.</strong> The safest purchase is a company with the first three that investors currently think too little of. A low price-to-earnings ratio on its own is as likely to be a warning as a bargain.</li>
</ol>
<h2 id="limits">What the record says</h2>
<ul>
<li><strong>Holding is hard.</strong> His own Texas Instruments shares fell about 80% from their 1962 peak before going on to twice the old high a few years later.</li>
<li><strong>Most stocks are not winners.</strong> He checked 140 New York Stock Exchange stocks from 1956 to 1961, when the Dow rose 41%. About 24% at least doubled and 27% lost money.</li>
<li><strong>The method depends on judgment.</strong> Two careful people can score the same company differently, and it takes far more time than most of us have. If you will not do the work, a broad index fund is the honest alternative.</li>
</ul>
${faqHtml(faq)}
${source(BOOK, `The ${all.length} questions follow his fifteen points, reworded and regrouped, with the hints shortened. The scoring is ours. ${raw ? secNote(L) : ''}`)}`;
  return bookPage(url, { slug: 'fisher-15-points', who: 'Philip Fisher', name: 'Fisher’s 15 points',
    title: 'Philip Fisher’s 15 Points Checklist: Score a Growth Stock',
    description: 'An interactive version of Philip Fisher’s 15 points from Common Stocks and Uncommon Profits. Look up the facts for any US company, score it, and check his rules for when to sell and how much to own.',
    body, faq });
}

function company(r) {
  const row = (n, q, a) => `<tr><th scope="row">${q}<div class="muted small">Helps with point ${n}</div></th><td>${a}</td></tr>`;
  const mk = r.mkind === 'op' ? 'Operating' : 'Net';
  return `<div class="panel" id="result"><h2>${nameLink(r)}</h2><p>What its filings say, over ${years(r)}. Compare each line with its closest rivals.</p>
<div class="table-wrap"><table class="playbook"><tbody>
${row('1, room to grow', 'Sales growth', `${has(r.rg) ? `${sg(r.rg, 1)} a year over the long run` : 'Too little history'}${has(r.rg3) ? `; ${sg(r.rg3, 1)} a year in the last three` : ''}`)}
${row('3, research', 'Research spending', has(r.rnd) ? `${p1(r.rnd)} of sales, average of three years` : 'Not reported')}
${row('5, profit', 'Net profit margin', has(r.nm) ? `${p1(r.nm)} in a typical year` : 'Not enough data')}
${row('6, keeping it', `${mk} margin, then and now`, has(r.m0) ? `${p1(r.m0)} at the start, ${p1(r.m1)} in the last three years` : 'Not enough data')}
${row('13, share issues', 'Share count', `${has(r.shc) ? `${sg(r.shc)} since the start of the record` : 'Not enough data'}${has(r.shc3) ? `; ${sg(r.shc3, 1)} in three years` : ''}`)}
${row('12, the long view', 'Earnings per share growth', has(r.eg) ? `${sg(r.eg, 1)} a year over the long run` : r.loss ? `Uneven, with ${n0(r.loss)} losing year${r.loss > 1 ? 's' : ''}` : 'Not enough data')}
</tbody></table></div><p class="note">The other points need asking around: customers, suppliers, former employees and rivals. Start with <a href="/company/${encodeURIComponent(r.ticker)}">the company’s full figures</a>.</p></div>`;
}
