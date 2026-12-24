// /playbooks/lynch-stock-sorter — Peter Lynch's six types of stock, his numbers, and what to check for each type.
import { escapeHtml as e } from './_lib.js';
import { has, p0, p1, sg, usd, n0, num, pill, loadBooks, wanted, pick, nameLink, coCell, tickerForm, field, missing, unavailable, netCashPerShare, years, bookPage, faqHtml, saveBar, source, secNote } from './_books.js';
import { companyName } from './_fin.js';
import { COVER, carries, debtWords, money, SRC, twins, testShort } from './_modern.js';

const sound = (r) => (r.fin ? null : carries({ cov: r.m_cov, nd: r.m_nd, fcf3: r.m_fcf3, known: r.m_known }));
const share = (r) => (has(r.ltd) && !r.fin ? (r.eq > 0 ? (r.ltd / (r.ltd + r.eq)) * 100 : 100) : null); // long-term debt, % of debt and equity

const PATH = '/playbooks/lynch-stock-sorter';
const BOOK = '<a href="https://www.simonandschuster.com/books/One-Up-On-Wall-Street/Peter-Lynch/9780743200400" rel="noopener">One Up on Wall Street</a>, by Peter Lynch with John Rothchild (1989, 2000 edition)';

// key: [name, what it is, what he expected from it, [what to check], [when to sell]]
const TYPES = {
  slow: ['Slow grower', 'Large, mature, growing about as fast as the economy', 'A dividend. Hardly any price growth.',
    ['Has the dividend ever been cut, and is it raised every year?', 'How much of the profit goes to the dividend? A low share leaves room for a bad year.', 'Is management buying unrelated businesses to look busier?'],
    ['The price is up 30–50%, or the business is getting worse.', 'It has lost customers for two years running.', 'The dividend no longer pays you enough to wait.']],
  stalwart: ['Stalwart', 'Big and dependable, earnings growing around 10–12% a year', 'A 30–50% gain over a year or two, then look for the next one. Good company in a recession.',
    ['Is the price-to-earnings ratio low compared with its own past?', 'Has it bought businesses it does not understand?', 'How did it do in the last recession?', 'Is long-term growth holding up, or slowing?'],
    ['The price has run ahead of earnings and the ratio is well above its normal range.', 'Similar companies of the same quality are cheaper.', 'Growth now comes from cost cutting, and that will run out.', 'No insider has bought shares in the past year.']],
  fast: ['Fast grower', 'Young and aggressive, earnings growing 20–25% a year', 'The biggest winners, and big losses when growth stops.',
    ['Is the exciting product a large part of its sales?', 'Has the formula worked in more than one place?', 'Is there still room to expand?', 'Is growth speeding up or slowing down?', 'Is the price-to-earnings ratio at or below the growth rate?', 'Do few professionals own it or follow it?'],
    ['Sales at existing stores or customers fall.', 'New outlets disappoint and senior people leave.', 'The price assumes far more growth than anyone expects. He gave the example of paying 30 times earnings for growth of 15–20%.', 'Everybody already owns it.']],
  cyclical: ['Cyclical', 'Sales and profits rise and fall with the economy or a commodity: cars, airlines, steel, chemicals', 'Money made by timing. Bought at the wrong moment, it can lose more than half its value and take years to return.',
    ['Are inventories building up?', 'Are new competitors or new factories arriving?', 'Is the industry heading into or out of a slump? You need an edge here, such as working in it.', 'Remember that a low price-to-earnings ratio often marks the top of the cycle.'],
    ['Inventories pile up and the company cannot sell them.', 'The commodity price is falling.', 'Factories are full and the company is spending heavily on new ones.', 'Rivals cut prices to win customers.']],
  turnaround: ['Turnaround', 'In trouble, recently losing money, and trying to recover', 'A quick rebound that depends little on the wider market, or nothing at all.',
    ['Can it survive a raid by its creditors? Compare cash with debt first.', 'If it went under, what would be left for shareholders?', 'What exactly is the plan, and is it working yet?', 'Are customers coming back, and are costs coming down?'],
    ['The recovery has happened and everybody knows it. Sort the stock again as what it has become.', 'Debt starts to rise again.', 'Inventories grow twice as fast as sales.']],
  asset: ['Asset play', 'Sitting on something valuable that the market has missed: cash, land, a brand, a tax loss', 'Patience pays when someone notices.',
    ['What is the asset worth, and how much debt sits against it?', 'Is the company borrowing more and eating into the value?', 'Is anyone likely to force the value out?'],
    ['Someone has bid for the company, or the value is now recognized.', 'Management is issuing shares to diversify.', 'Large institutions own most of it.']],
};
const OTHER = {
  early: ['No steady earnings yet', 'It has lost money in most of the years on file. Lynch called companies like this long shots. He preferred to wait for real earnings: a company that turns out well leaves plenty of time to buy later.'],
  new: ['Too little history', 'It has fewer than four years of comparable annual figures. That is not enough to sort it.'],
};

// Our cut-offs. He gave typical ranges (slow 2–4%, stalwart 10–12%, fast 20–25%); the lines between them are halfway points.
export function sortStock(r) {
  if (r.n < 4) return 'new';
  if (r.loss >= 0.6 * r.n) return r.rev >= 10000 ? 'turnaround' : 'early';
  if (r.loss && r.loss_ago <= 1) return 'turnaround';
  const g = has(r.eg) ? r.eg : r.rg;
  if (r.edrop >= 2 && r.rfall >= 15) return 'cyclical';
  if (r.edrop >= 4 || (r.loss && r.rfall >= 20)) return 'cyclical';
  if (g >= 16 && r.rg3 >= 10 && r.rfall < 20) return 'fast';
  return g >= 7 ? 'stalwart' : 'slow';
}
// Growth used against the price: the slower of the long record and the past three years, at most 25%.
export const paceOf = (r) => { const xs = [r.eg, r.eg3].filter(has); return xs.length ? Math.min(25, ...xs) : null; };

export async function lynchSorter(env, url) {
  const L = await loadBooks(env).catch(() => null);
  if (!L) return unavailable('The Lynch stock sorter');
  const raw = wanted(url), cnt = {}, big = {}, fast = [], solid = [];
  for (const r of L.rows) {
    const t = sortStock(r); cnt[t] = (cnt[t] || 0) + 1; (big[t] = big[t] || []).push(r);
    const g = paceOf(r), pe = r.px && r.eps > 0 ? r.px / r.eps : null;
    if (!pe || !has(g) || !(r.rg1 > 0) || !(r.eps > r.eps0)) continue;
    const y = r.dps && r.div_last >= r.fy ? (r.dps / r.px) * 100 : 0;
    if (r.eps3 > 0 && r.eps > (t === 'fast' ? 2 : 1.5) * r.eps3) continue; // one-off jump in profit
    if (t === 'fast' && g >= 12 && r.rg1 >= 10 && pe <= g) fast.push([r, g, pe, y]);
    if (t === 'stalwart' && !r.fin && (g + y) / pe >= 1 && r.rev >= 1000) solid.push([r, g, pe, y]);
  }
  const by = (a, b) => (b[1] + b[3]) / b[2] - (a[1] + a[3]) / a[2];
  fast.sort(by); solid.sort(by);
  const names = (t) => (big[t] || []).sort((a, b) => b.rev - a.rev).slice(0, 4).map((r) => `<a href="${PATH}?t=${encodeURIComponent(r.ticker)}#result">${e(companyName(r.name).replace(/,? (Inc|Corp|Co|Ltd|Company|Corporation|Incorporated)\.?$/i, ''))}</a>`).join(', ');

  const own = L.rows.filter((r) => !r.fin), noInv = own.filter((r) => !has(r.inv)).length, of = (f) => `<strong>${n0(own.filter(f).length)}</strong> of ${n0(own.length)} pass`;
  const changes = [
    { q: 'Is the debt light?', was: 'About 25% debt and 75% equity is normal. 80% debt is weak. We call a third or less light.', wasN: of((r) => share(r) !== null && share(r) <= 33),
      now: `Profit after tax covers interest and a third of the rent at least ${COVER} times over up to seven years, and four years of free cash flow would repay any long-term debt left after cash.`, nowN: of((r) => sound(r) === true),
      why: `In the 1980s equity still showed roughly what owners had put in. Since then many companies have bought back so many of their own shares that little of it is left. For ${n0(own.filter((r) => r.eq <= 0).length)} of these companies it is zero or less, and some of them are very healthy. What he cared about was who survives a bad year, so we measure that directly. The ${COVER} is <a href="/playbooks/graham-stock-screen#tests">Benjamin Graham’s</a> figure, and the four years are ours. In ${SRC.proof} of US companies from 2015 on, 12% of those that passed only the new rule had a losing year within three years. For those that passed only the old one it was 46%.` },
    { q: 'Are goods piling up?', was: 'Inventories growing faster than sales are a red flag.', now: 'The same, and we add one more: money owed by customers growing faster than sales.',
      why: `${n0(noInv)} of these ${n0(own.length)} companies report no inventories we can compare, because they sell software, services or access. When their sales weaken, nothing piles up in a warehouse. Unpaid bills do, because the company gives easier terms to keep sales up. Our line is his: more than 10 points faster than sales is a warning. The 10 points are ours.` },
    { q: 'Is the price below the growth rate?', keep: true, was: 'Growth plus the dividend yield, divided by the price-to-earnings ratio. Below 1 is poor, 2 or more is what he looked for.', now: 'The same. We do not add buybacks.',
      why: 'It is tempting to add them, since companies now return more money that way than through dividends. But fewer shares already make earnings per share grow faster, so the growth rate has buybacks in it. Adding them would count the same money twice.' },
  ];
  let result = '';
  if (raw) {
    const r = pick(L, raw);
    result = r ? company(r, L) : missing(raw);
  }
  const listed = (xs) => xs.map(([r, g, pe, y]) => `<tr>${coCell(r, PATH)}${[p0(g), y ? p1(y) : '—', pe.toFixed(1), `<strong>${((g + y) / pe).toFixed(1)}</strong>`, has(netCashPerShare(r)) ? usd(netCashPerShare(r)) : '—', has(r.inv) && has(r.rg1) ? (r.inv > r.rg1 + 10 ? 'Faster' : 'In line') : '—'].map(num).join('')}</tr>`).join('');
  const head = '<thead><tr><th>Company</th><th class="num">Growth</th><th class="num">Dividend</th><th class="num">Price to earnings</th><th class="num">Growth + dividend ÷ P/E</th><th class="num">Net cash a share</th><th class="num">Inventories vs. sales</th></tr></thead>';
  const faq = [
    ['What are Peter Lynch’s six types of stock?', 'Slow growers, stalwarts, fast growers, cyclicals, turnarounds and asset plays. He sorted every stock into one of them first, because each type has different prospects, different warning signs and a different time to sell.'],
    ['How did Lynch use the price-to-earnings ratio?', 'He compared it with the growth rate. A fairly priced company had a ratio about equal to its growth rate. Half the growth rate was very attractive and twice the growth rate was very unattractive. For dividend payers he added the yield to the growth rate and divided by the ratio: below 1 is poor, 1.5 is all right, and 2 or more is what he looked for.'],
    ['Did he pick the cut-offs used here?', 'Not all of them. He described typical growth rates for each type. The dividing lines, and the rules for spotting cyclicals and turnarounds in filings, are ours. A company can also change type, and one company can fit two.'],
    ['How many stocks did he suggest owning?', 'Between three and ten for a small portfolio, and only companies you know something about. If your picks have not beaten an index fund after three to five years, he said, buy the index fund instead.'],
    ['Does liking a product mean you should buy the stock?', 'No. He was often quoted that way and said so himself in the 2000 edition. Liking the product is a reason to start the research, not to skip it.'],
  ];
  const body = `<h1>The Lynch stock sorter: which of his six types is your stock?</h1>
<p class="lede">Peter Lynch ran Fidelity’s Magellan Fund from 1977 to 1990 and averaged about 29% a year. Before judging any stock he asked what kind it was. A price that is fine for a fast grower is silly for a slow one, and the right time to sell depends on the type.</p>
<p>Enter a ticker. We sort the company from up to ten years of SEC filings, run his numbers, and list what he checked and when he sold for that type.</p>
${tickerForm(PATH, raw, 'Sort a stock', 'Sort it', 'NVDA')}
${result}
<h2 id="types">The six types</h2>
<div class="table-wrap"><table class="playbook"><thead><tr><th>Type</th><th>What he expected</th><th class="num">Companies now</th><th>Largest examples</th></tr></thead><tbody>
${Object.entries(TYPES).map(([k, [name, what, expect]]) => `<tr><th scope="row">${name}<div class="muted small">${e(what)}</div></th><td>${e(expect)}</td><td class="num">${k === 'asset' ? '—' : `<strong>${n0(cnt[k] || 0)}</strong>`}</td><td>${k === 'asset' ? 'Filings show land and brands at old cost, so a screen cannot find these. You have to.' : names(k)}</td></tr>`).join('')}
</tbody></table></div>
<p class="note">${n0(L.rows.length)} companies sorted. Another ${n0(cnt.early || 0)} have lost money in most years and ${n0(cnt.new || 0)} have too little history.</p>
<h2 id="fast">Fast growers priced below their growth rate</h2>
<p>${fast.length} fast growers cost no more than one times their growth rate, sales grew at least 10% last year and earnings rose. This is where he found his biggest winners, and where he lost the most when growth stopped.</p>
<div class="table-wrap"><table>${head}<tbody>${listed(fast.slice(0, 40))}</tbody></table></div>
${solid.length ? `<h2 id="stalwarts">Stalwarts where growth plus dividend beats the price</h2>
<p>${solid.length} dependable growers with sales of at least $1 billion score 1 or better on his dividend-adjusted test. He wanted 1.5, ideally 2.</p>
<div class="table-wrap"><table>${head}<tbody>${listed(solid.slice(0, 40))}</tbody></table></div>` : ''}
<p class="note">Growth is the slower of the long-run rate and the past three years, counted at 25% at most, because he distrusted faster growth than that. It is the past, not a forecast. “Faster” means inventories grew over 10 points more than sales, which he treated as a red flag. We leave out companies whose latest profit is far above their recent average, because one-time gains make them look cheap. Some slip through, so open the filing before you believe a very low ratio.</p>
<h2 id="hit">Does the product you like matter to the company?</h2>
<p>Liking a product was where his research began. His next question was how much of the company it is. When a product is 2% of sales, even a doubling hardly shows.</p>
<p class="quick-links">Made-up examples: <button type="button" class="link-btn" data-hit="600|60000|30|3">A hit at a giant</button> <button type="button" class="link-btn" data-hit="600|900|30|3">The same hit at a small company</button></p>
<form data-tool="hit"><div class="controls">${field('Sales of the product, $ million a year', 'p', 600, 10, 'min="0"')}${field('Sales of the whole company, $ million', 's', 60000, 10, 'min="0"')}${field('Growth of the product, % a year', 'g', 30, 1)}${field('Years', 'n', 3, 1, 'min="1" max="20"')}</div><div class="panel" data-out aria-live="polite"></div></form>
<p class="note">Product sales are in the annual report under “segments” or “disaggregated revenue”. If the report does not mention the product, it is small.</p>
<h2 id="look">What made him look closer, and what made him leave</h2>
<h3>He liked</h3>
<ul class="list">
<li>A dull name in a dull or slightly disgusting business.</li>
<li>An industry that does not grow, where nobody new shows up.</li>
<li>A niche, and something people have to buy again and again.</li>
<li>A company spun off from a larger one.</li>
<li>Few funds own it and hardly any analyst calls.</li>
<li>Several managers buying the stock with their own money. People sell for many reasons, he said, but they buy for only one.</li>
<li>Fewer shares every year.</li></ul>
<h3>He avoided</h3>
<ul class="list">
<li>The hottest stock in the hottest industry.</li>
<li>The “next” version of a famous company.</li>
<li>A business that buys others it knows nothing about.</li>
<li>A great story with no profit yet. He waited for the profit.</li>
<li>A supplier that sells a quarter or more of its goods to one customer.</li>
<li>Most new listings. Three out of four that he bought disappointed him.</li>
<li>Any stock bought because it has fallen so far already.</li></ul>
<p>You can check two of these here: <a href="/insider-trading">what managers are buying</a> and, for any ticker above, whether the share count is falling.</p>
<h2 id="now">His yardsticks, then and now</h2>
<p>He wrote in 1989. The types and the questions still work. We checked the numbers behind three of them.</p>
${twins(changes, 'Lynch, 1989')}
<p class="note">${testShort}</p>
<h2 id="script">Your two-minute script</h2>
<p>Before buying, he wanted to be able to explain a stock in two minutes, simply enough for a child to follow. Write yours. It stays in this browser.</p>
<form data-save="eg-lynch" data-title="Two-minute stock script" autocomplete="off"><div class="mq-notes"><label>Stock and type <input type="text" name="Stock and type" maxlength="60" placeholder="e.g. XYZ, fast grower"></label><label>Why I am interested <textarea name="Why I am interested" rows="3" maxlength="600"></textarea></label><label>What has to happen for it to work <textarea name="What has to happen" rows="3" maxlength="600"></textarea></label><label>What could trip it up <textarea name="What could trip it up" rows="2" maxlength="600"></textarea></label><label>What would make me sell <textarea name="What would make me sell" rows="2" maxlength="400"></textarea></label></div>${saveBar}</form>
<h2 id="limits">Where this can go wrong</h2>
<ul>
<li><strong>His numbers come from the 1980s.</strong> Interest rates were higher and stocks were cheaper. Fewer companies pass today, which may tell you about prices or about his era. For debt and inventories we show <a href="#now">a version for today</a> next to his.</li>
<li><strong>Past growth fades.</strong> Fast growers become stalwarts and stalwarts become slow growers. He rechecked the story every few months.</li>
<li><strong>Being right six times out of ten was a good record, he said.</strong> His own fund fell between 10% and 35% eight times before the first edition of the book.</li>
</ul>
${faqHtml(faq)}
${source(BOOK, `The typical growth ranges, ratio tests, checks and sell signs are his. The cut-offs between types are ours. ${secNote(L)}`)}`;
  return bookPage(url, { slug: 'lynch-stock-sorter', who: 'Peter Lynch', name: 'Lynch stock sorter',
    title: 'Peter Lynch’s 6 Stock Types: Sort Any US Stock by Ticker',
    description: 'Is your stock a slow grower, stalwart, fast grower, cyclical or turnaround? Sort any US company from its SEC filings, compare price with growth the way Peter Lynch did, and see what to check and when to sell.',
    body, faq });
}

function company(r, L) {
  const t = sortStock(r), T = TYPES[t], O = OTHER[t], g = paceOf(r), nc = netCashPerShare(r);
  const debt = has(r.ltd) && r.eq > 0 && !r.fin ? (r.ltd / (r.ltd + r.eq)) * 100 : null;
  const why = [
    has(r.eg) ? `Earnings per share ${r.eg >= 0 ? 'grew' : 'shrank'} ${p1(Math.abs(r.eg))} a year over ${years(r)}` : has(r.rg) ? `Sales ${r.rg >= 0 ? 'grew' : 'shrank'} ${p1(Math.abs(r.rg))} a year over ${years(r)}; earnings were too uneven to measure` : `${years(r)} on file`,
    has(r.rg3) ? `sales have ${r.rg3 >= 0 ? 'grown' : 'shrunk'} ${p1(Math.abs(r.rg3))} a year in the last three` : '',
    r.rfall >= 10 ? `sales once fell ${p0(r.rfall)} from an earlier high` : '',
    r.edrop ? `earnings dropped by 30% or more in ${r.edrop} year${r.edrop > 1 ? 's' : ''}` : '',
    r.loss ? `it lost money in ${r.loss} year${r.loss > 1 ? 's' : ''}` : '',
  ].filter(Boolean).join('; ');
  const row = (name, rule, got, v, y, n) => `<tr><th scope="row">${name}<div class="muted small">${rule}</div></th><td>${got}</td><td>${v === undefined ? '' : pill(v, y, n)}</td></tr>`;
  const invGap = has(r.inv) && has(r.rg1) ? r.inv - r.rg1 : null;
  return `<div class="panel" id="result"><h2>${nameLink(r)}</h2>
<p><strong>${T ? `${T[0]}.` : `${O[0]}.`}</strong> ${T ? `${e(why)}.` : e(O[1])}</p>
${t === 'cyclical' ? '<p class="note">We call it a cyclical because of the swings in its record. If they had another cause, such as a one-time charge or the 2020 lockdowns, sort it yourself with the table below.</p>' : ''}
${r.fin ? '<p class="note">This looks like a bank, insurer or property company. Lynch judged those by equity, loan losses and book value, so skip the debt and cash lines.</p>' : ''}
${r.eps > 0 && has(g) ? `<h3>Price against growth</h3>
<form class="controls" data-tool="lynch"><label>Price today $ <input type="number" name="price" step="0.01" min="0" inputmode="decimal" value="${r.px || ''}"></label><label>Earnings per share $ <input type="number" name="eps" step="0.01" inputmode="decimal" value="${r.eps.toFixed(2)}"></label><label>Growth counted, % (25 at most) <input type="number" name="g" step="0.5" value="${g.toFixed(1)}"></label><label>Dividend a share $ <input type="number" name="dps" step="0.01" min="0" value="${r.dps && r.div_last >= r.fy ? r.dps.toFixed(2) : 0}"></label><label>Net cash a share $ <input type="number" name="nc" step="0.01" value="${has(nc) && nc > 0 ? nc.toFixed(2) : 0}"></label></form>
<p data-out aria-live="polite"></p>` : '<p class="note">With no earnings or no steady growth to compare, his price test does not apply. For a turnaround, look at cash and debt first.</p>'}
<h3>His other numbers</h3>
<div class="table-wrap"><table class="playbook"><thead><tr><th>Measure</th><th>${e(r.ticker)}</th><th></th></tr></thead><tbody>
${row('Long-term debt', 'He called 25% debt and 75% equity normal, and 80% debt weak', has(debt) ? `${p0(debt)} debt, ${p0(100 - debt)} equity` : r.fin ? 'Not comparable' : r.eq <= 0 ? 'Equity is negative' : 'Not reported separately', has(debt) ? (debt <= 33 ? true : debt >= 60 ? false : null) : null, 'Light', 'Heavy', '')}
${r.fin ? '' : row('Debt, today’s version', `Cover of at least ${COVER} times, and four years or less to repay. <a href="#now">Why we added this</a>`, debtWords({ cov: r.m_cov, nd: r.m_nd, fcf3: r.m_fcf3, known: r.m_known }, money), sound(r), 'Light', 'Heavy')}
${row('Net cash', 'Cash and securities minus long-term debt. A big pile puts a floor under the price', has(nc) ? `${usd(nc)} a share${has(r.secs) ? '' : ', not counting any securities it holds'}` : 'Not enough data', has(nc) ? (nc > 0 ? true : undefined) : undefined, 'Net cash')}
${row('Inventories', 'A warning when they grow faster than sales', has(invGap) ? `Inventories ${sg(r.inv)}, sales ${sg(r.rg1)}` : 'None reported', has(invGap) ? invGap <= 10 : undefined, 'In line', 'Too fast')}
${row('Unpaid customer bills', 'Today’s addition: the same warning for companies with little or no inventory', has(r.rec) && has(r.rg1) ? `Owed by customers ${sg(r.rec)}, sales ${sg(r.rg1)}` : 'None reported', has(r.rec) && has(r.rg1) ? r.rec - r.rg1 <= 10 : undefined, 'In line', 'Too fast')}
${row('Free cash flow', 'Cash left after capital spending, averaged over three years', has(r.fcfs) ? `${usd(r.fcfs)} a share${r.px && r.fcfs > 0 ? `, ${p1((r.fcfs / r.px) * 100)} of the price` : ''}` : 'Not enough data', has(r.fcfs) ? r.fcfs > 0 : undefined, 'Positive', 'Negative')}
${row('Share count, three years', 'Buybacks were one of the best things a company could do for its owners', has(r.shc3) ? `${sg(r.shc3, 1)}` : 'Not enough data', has(r.shc3) ? (r.shc3 <= 0 ? true : r.shc3 > 6 ? false : undefined) : undefined, 'Shrinking', 'Growing')}
${row('Dividend', 'A record of 20 or 30 years of raises was what he liked in slow growers', r.dps && r.div_last >= r.fy ? `${usd(r.dps)} a share${r.streak > 1 ? `, raised ${r.streak} years in a row in our data` : ''}${has(r.payout) ? `; ${p0(r.payout)} of profit` : ''}` : 'None')}
</tbody></table></div>
${T ? `<h3>What to find out next for a ${T[0].toLowerCase()}</h3><ul>${T[3].map((x) => `<li>${e(x)}</li>`).join('')}</ul>
<h3>When he would sell a ${T[0].toLowerCase()}</h3><ul>${T[4].map((x) => `<li>${e(x)}</li>`).join('')}</ul>` : ''}
${has(nc) && r.px && nc > 0.3 * r.px ? `<p><strong>Possible asset play:</strong> net cash alone was ${p0((nc / r.px) * 100)} of the share price at ${e(L.period)}.</p>` : ''}</div>`;
}
