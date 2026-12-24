// /playbooks/ta-chan-turnaround-test — a Japanese doctor's method: old industries, companies that lose money and are about to stop.
// Tests: functions/_turn.js. Industries: functions/_industry.js. Calculator and questions: public/books.js ("swing", SCORE.turn).
// The results quoted below come from scripts/lab/cyclical.py (run December 24, 2026).
import { escapeHtml as e } from './_lib.js';
import { companyName } from './_fin.js';
import { has, p0, p1, sg, usd, short, day, n0, num, bookPage, faqHtml, field, ask, saveBar, source, wanted, nameLink, priceForm, typedPrice, missing, unavailable } from './_books.js';
import { loadRow, loadLists, last } from './_quality.js';
import { turn } from './_turn.js';
import { GROUPS, FROM, lossShare, usual, worst } from './_industry.js';
import { SRC } from './_modern.js';

const PATH = '/playbooks/ta-chan-turnaround-test', YEAR = FROM + GROUPS[0][4].length - 1;
const list = (v) => (v.length < 2 ? v.join('') : `${v.slice(0, -1).join(', ')} and ${v[v.length - 1]}`);
const yrs = (n) => `${n} year${n === 1 ? '' : 's'}`;
const times = (v) => (v >= 10 ? v.toFixed(0) : v.toFixed(1));

const STAGES = [
  ['Bottom', 'Flat', 'Flat', 'Nobody wants the stock. The company loses money.'],
  ['Recovery', 'Up', 'Flat', 'It sells more, but not yet at a better price. <strong>He bought here or just before.</strong>'],
  ['Growth', 'Up', 'Up', 'Losses turn into profit. The stock jumps.'],
  ['Overheating', 'Flat', 'Up', 'High prices bring new rivals. <strong>He got ready to sell.</strong>'],
  ['Peak', 'Flat', 'Flat', 'Record profit. The stock looks cheap against it.'],
  ['Slowdown', 'Down', 'Flat', 'Warehouses fill up.'],
  ['Slump', 'Down', 'Down', 'Everybody sells off stock at a loss.'],
  ['Before dawn', 'Flat', 'Down', 'It is so cheap that buyers come back. Weak rivals are gone.'],
];
// [group, cases, companies, profit again within three years, gone after three, typical three-year return, doubled, lost money] in %
const TEST = [
  ['All companies', 20217, 3255, 80, 17, 21, 17, 37],
  ['Two or more years of losses, after mostly good years', 1621, 794, 54, 27, 10, 24, 46],
  ['… and priced at no more than half of its sales', 548, 319, 54, 21, 19, 32, 42],
  ['… and cash still coming in, with no pile of new shares', 326, 223, 60, 21, 22, 33, 41],
];
const RULES = [
  ['Losses', 'Two years in a row is best. After one bad year people hold on. After two they give up and sell.', 'The same, but the company must have made money in at least half of the years before.', 'Companies that had rarely made money seldom started now: 38% had a profit within three years, against 54% of the others.'],
  ['Industry', 'Check five rivals. If they all lost money in the same years, the cycle is to blame and not the company.', 'We show it, but it is not a test.', 'It did not help. When 40% or more of the industry was losing money too, the typical stock went nowhere in three years. When the trouble was the company’s own, it gained 15%.'],
  ['Price', 'Price against sales, because there is no profit to compare with. Half of sales or less is cheap.', 'The same.', 'This made the biggest difference. Of the cheap ones, 32% doubled in three years. Of the others, 18% did.'],
  ['Staying alive', 'Count how many years its cash will last. Stay away from a company that sells new shares to get by.', 'Cash from operations above zero, and a share count up by no more than 5% in a year.', 'With cash coming in, 58% had a profit again. Without it, 41%. Companies that had sold new shares returned about nothing.'],
  ['Signs of a turn', 'Sales volume rises first. Better still if it builds new equipment while it still loses money.', 'We show both, but they are not tests.', 'In yearly figures neither made a difference. You need newer numbers: monthly output, orders and prices.'],
];
const QS = [
  ['t1', 'Will people still need what it makes in twenty years?', 'He passed on camera makers, because phones had replaced them. Ships, steel and electricity were different. If every company in an industry looks bad, ask whether the industry itself is ending.'],
  ['t2', 'Is there a reason for the profit to return that you can already see?', 'A better selling price, a rival that closed, a cost that is falling. “It has fallen so far” is not a reason. Without one he only watched.'],
  ['t3', 'Is it selling more than a year ago, in tons or units?', 'Volume comes before price, and price comes before profit. Look in the quarterly report for shipments, orders and backlog.'],
  ['t4', 'Can it pay its bills for three more years?', 'Add up cash and unused credit lines. Subtract the yearly loss in cash and the debt that comes due. The note on debt has the dates.'],
  ['t5', 'Has it got by without selling new shares?', 'New shares cut your part of the recovery. He did not buy companies that did this, and sold when one started.'],
  ['t6', 'Is it mostly one business?', 'In a simple company the turn shows up in the profit. In a big group, one good division gets lost among the others.'],
  ['t7', 'Does it have more than one big customer and supplier?', 'If half of its sales go to one company, you are really betting on that company.'],
  ['t8', 'Can you explain in 90 seconds why it will make money again?', 'He borrowed this one from Peter Lynch. If a teenager would not follow you, you do not understand it yet.'],
];

function checkup(X, P) {
  const r = X.r, T = e(r.t), head = `<h2>${nameLink({ ticker: r.t, name: r.name })}</h2>`;
  if (r.fin) return `<div class="panel" id="result">${head}<p>This test does not work for banks, insurers and property companies. Their sales and cash flow mean something else.</p></div>`;
  const x = turn(r), g = x.g === null ? null : GROUPS[x.g], y1 = r.fy, t = x.t, scored = Object.values(t), ok = scored.filter((v) => v === true).length, known = scored.filter((v) => v !== null).length;
  const mark = (v, yes = 'Yes', no = 'No') => (v === true ? `<span class="pill up">${yes}</span>` : v === false ? `<span class="pill down">${no}</span>` : '<span class="pill flat">No data</span>'), show = (v) => `<span class="pill flat">${v}</span>`;
  const row = (q, a, m, h) => `<tr><th scope="row">${q}<div class="muted small">${h}</div></th><td data-l="${T}">${a}</td><td data-l="Result">${m}</td></tr>`;
  const at = g ? lossShare(x.g, Math.min(y1, YEAR)) : null, lost = x.lost.filter((y) => lossShare(x.g, y) !== null), made = x.made.filter((y) => lossShare(x.g, y) !== null), av = (v) => v.reduce((a, y) => a + lossShare(x.g, y), 0) / v.length;
  const together = g && lost.length >= 2 && made.length >= 2 ? av(lost) - av(made) : null;
  const say = x.run === 0
    ? [`${T} made money in its last year, so it is not a turnaround.`, x.now === x.best && g && g[2] ? `It was its best profit in ${yrs(r.ni.length)}, in an industry that swings. He would ask how much longer that can last.` : 'He would put it aside and look at an industry that is in trouble.']
    : x.fits ? [`${T} is the kind of company he looked for.`, 'That is where the work starts. Four in ten companies like it lost money for their owners over the next three years. The questions further down are for finding out which kind this is.']
      : x.run === 1 ? [`${T} has lost money for one year.`, 'He liked to wait for a second one, because many owners still hope after the first.']
        : [`${T} has lost money for ${x.run} years in a row, but it misses ${known - ok === 1 ? 'one of our tests' : `${known - ok} of our tests`}.`, t.earner === false ? 'It has rarely made money at all. That is not a cycle.' : t.cash === false ? 'Cash is running out as well. That is the most dangerous kind of loss.' : t.price === false ? 'At this price a good part of the recovery is already paid for.' : 'Look at the lines below to see where.'];
  const px = P || r.px;
  return `<div class="panel" id="result">${head}
<p><strong>${say[0]}</strong> ${say[1]}</p>
<div class="table-wrap"><table class="playbook tw-4"><thead><tr><th>Question</th><th>${T}</th><th>Result</th></tr></thead><tbody>
${row('Is it losing money?', x.run ? `Yes, ${yrs(x.run)} in a row. Last year ${short(x.now)}` : `No. It made ${short(x.now)} in fiscal ${y1}`, mark(t.loss), 'Two years or more passes')}
${row('Did it make money before that?', x.before ? `In ${x.won} of ${yrs(x.before)}` : 'No earlier years', mark(t.earner), 'At least half of the earlier years')}
${row('Is it cheap for its sales?', x.ps === null ? 'We have no price for it. Type one above' : `You pay ${usd(x.ps)} for each $1 of sales`, mark(t.price), 'Up to $0.50 passes')}
${row('Does cash still come in?', has(x.cfo) ? `${short(x.cfo)} from operations${x.left !== null && x.left < 10 ? `. Its cash would last ${x.left < 1 ? 'less than a year' : `about ${yrs(Math.round(x.left))}`} at that pace` : ''}` : 'Not enough data', mark(t.cash), 'Above zero passes. A loss on paper is not always a loss in cash')}
${row('Does it get by without new shares?', x.more === null ? 'Not enough data' : Math.abs(x.more) < 0.5 ? 'About as many shares as a year before' : `${sg(x.more, 1)} shares in a year`, mark(t.shares), 'Up to 5% more passes')}
${g && at !== null ? row('Is the whole industry in trouble?', `${at}% of ${g[1]} lost money in ${Math.min(y1, YEAR)}. In a usual year it is ${usual(x.g)}%`, show(at >= usual(x.g) + 8 ? 'Yes' : at <= usual(x.g) - 5 ? 'No, it is doing well' : 'Not really'), 'Not a test. He wanted a yes here') : ''}
${x.run && has(x.prev) ? row('Is it getting better?', `Sales ${last(r.rev) > last(r.rev, 2) ? 'rose' : 'fell'}, and ${x.prev > 0 ? 'the year before it still had a profit' : `the loss was ${x.now > x.prev ? 'smaller' : 'bigger'} than the year before`}`, show(last(r.rev) > last(r.rev, 2) && x.now > x.prev ? 'Yes' : 'Not yet'), 'Not a test. Check the newest quarters too') : ''}
</tbody></table></div>
${together !== null && x.lost.length ? `<p>${T} lost money in ${list(x.lost)}. ${together >= 8 ? `Its bad years are its industry’s bad years: on average ${av(lost).toFixed(0)}% of ${g[1]} lost money then, against ${av(made).toFixed(0)}% in its good years. That is what a cycle looks like.` : `That was not much different for its rivals than its good years, so do not blame the cycle alone.`}</p>` : ''}
${x.bestOp && (x.run || (g && g[2])) ? `<h3>${x.run ? 'What if a good year came back?' : 'What is it worth in its best year?'}</h3>
<p>Its best operating profit in ${yrs(r.op.length)} was ${short(x.bestOp)}, in ${x.opY}. ${x.good === null ? 'We cannot read its interest bill, so we cannot say what would be left for the owners.' : x.good <= 0 ? `<strong>Today even that would not cover its interest of ${short(x.interest)} a year.</strong> The debt has grown too large for the old profits, or the business has shrunk.` : `After today’s interest and 21% tax, about ${short(x.good)} would be left for the owners.${x.mc ? ` You are paying <strong>${times(x.multiple)} times that</strong>.` : ''} He planned to think about selling at five times the profit of the peak. Here that would be <strong>${usd(x.target)} a share</strong>${px > 0 ? `, against a price of ${usd(px)}` : ''}.`}</p>` : ''}
<p class="note">${P ? 'With the price you typed.' : X.period ? `Price: the median in 13F filings for ${day(X.period)}.` : ''} Figures for fiscal ${y1}. More on ${T}: <a href="/company/${encodeURIComponent(r.t)}">all figures</a>, <a href="/playbooks/schilit-red-flags?t=${encodeURIComponent(r.t)}#result">accounting signs</a>, <a href="/playbooks/lynch-stock-sorter?t=${encodeURIComponent(r.t)}#result">the Lynch sorter</a>.</p></div>`;
}

export async function turnaroundTest(env, url) {
  const raw = wanted(url), P = typedPrice(url);
  let L = null, X = null;
  try { [L, X] = await Promise.all([loadLists(env), raw ? loadRow(env, raw) : null]); } catch (err) { L = null; }
  if (!L) return unavailable('The turnaround test');
  if (P && X) X.r.px = P;
  const V = L.turn || { fits: [], assets: null, earns: null }, when = L.period ? day(L.period) : 'the latest quarter-end', r = X && X.r, ownCost = r && last(r.cogs) > 0 && last(r.sga) > 0 && last(r.rev) > last(r.cogs);
  const co = (t, name) => `<th scope="row"><a href="${PATH}?t=${encodeURIComponent(t)}#result">${e(t)}</a> <span class="muted">${e(companyName(name))}</span></th>`;
  const ind = GROUPS.map((g, i) => ({ g, i, now: g[4][g[4].length - 1], u: usual(i), w: worst(i) })).filter((v) => v.now !== null), swing = ind.filter((v) => v.g[2]).sort((a, b) => (b.now - b.u) - (a.now - a.u));
  const iRow = ({ g, now, u, w }) => `<tr><th scope="row">${g[0]}<div class="muted small">Worst year: ${w[0]}% in ${w[1]}</div></th><td class="num"><strong${now >= u + 8 ? ' class="down"' : ''}>${now}%</strong></td><td class="num">${u}%</td></tr>`;
  const iHead = `<thead><tr><th>Industry</th><th class="num">${YEAR}</th><th class="num">Usual</th></tr></thead>`;
  const now3 = swing.filter((v) => v.now >= v.u + 8).slice(0, 3).map((v) => v.g[1]);

  const faq = [
    ['What is a cyclical stock?', 'A share in a company whose profit swings with the economy or with the price of what it sells: steel, chemicals, ships, oil, paper. The products of different companies are much the same, so price decides everything. In good years they all earn a lot. In bad years they all lose money.'],
    ['Why not use the price-to-earnings ratio?', 'A company with a loss has no such ratio. And in a cyclical industry it can mislead you. It looks lowest at the peak, when profit is at a record and about to fall. He compared the price with sales, and with the profit of the best year.'],
    ['Who was Ta-chan?', 'A Japanese anesthesiologist, the doctor who puts patients to sleep for surgery. He invested on the side. He started as a student in 1998 with ¥500,000. By his own account he had more than ¥5 billion by 2024. He wrote his book for his two daughters. He died on September 10, 2026.'],
    ['How long did he hold?', 'Months to years. He looked at prices once a day at most, and in one year he bought only four times. He bought a consumer lender in 2012 and sold after half a year, at seven times the price. He kept a steel builder for ten years.'],
    ['What did he do in a crash?', 'He bought with everything he had: in 2008, in March 2020 and in August 2024. His signs were more than 100 Japanese stocks falling by the daily limit, record trading, and share prices leading the evening news. US stocks have no such limit. The closest gauge here is the VIX. He borrowed to invest only three times in his life, each time after a crash, and never more than a fifth on top of his own money.'],
    ['Does this work for young companies that have never made money?', 'No. A company that has never had a good year has nothing to return to. In our test they did worse on every count. This is a method for old, dull industries.'],
  ];
  const body = `<h1>When is a company that loses money worth buying?</h1>
<p class="lede">Most investors run from losses. A Japanese doctor who wrote under the name Ta-chan went looking for them. By his own account he turned ¥500,000 into more than ¥5 billion, about $31 million today. Four fifths of it was in one kind of stock: old companies in old industries that were losing money, and about to stop.</p>
<p>This page runs his questions on any US company. We also tested them on 3,255 companies, and not all of them held up.</p>
${priceForm(PATH, raw, P, 'Check a company', 'Run the test', 'HUN')}
${raw && !X ? missing(raw) : raw ? checkup(X, P) : ''}
<h2 id="cycle">How the cycle turns</h2>
<p>Think of face masks in 2020. Shops ran out, then prices rose, then everybody started making masks. A year later nobody could give them away. Steel, ships and chemicals go around the same circle, only more slowly. Sales are volume times price, and the two do not move together.</p>
<div class="table-wrap"><table class="playbook tw-4 tw-3"><thead><tr><th>Stage</th><th>Volume</th><th>Price</th><th>Sales</th></tr></thead><tbody>${STAGES.map(([a, b, c, d], i) => `<tr><th scope="row">${i + 1}. ${a}<div class="muted small">${d}</div></th><td data-l="Volume">${b}</td><td data-l="Price">${c}</td><td data-l="Sales">${b === 'Flat' && c === 'Flat' ? 'Flat' : b === 'Down' || c === 'Down' ? 'Down' : 'Up'}</td></tr>`).join('')}</tbody></table></div>
<p>His best trade shows it. For years shipyards were paid 100 for a ship that cost them 105. That could not go on, because old ships wear out and have to be replaced. Namura Shipbuilding lost money six years in a row, and its stock fell to ¥150. Then the price of a ship went from 100 to 130. By 2024 the stock was at ¥2,400.</p>
<h2 id="rules">His rules, and what we kept</h2>
${RULES.map(([q, his, ours, why], i) => `<section class="tw"><h3>${i + 1}. ${q}</h3><div class="tw-2"><div><h4>In the book</h4><p>${his}</p></div><div><h4>On this page</h4><p>${ours}</p></div></div><p class="tw-why"><strong>Why:</strong> ${why}</p></section>`).join('')}
<h2 id="proof">Did it work with US companies?</h2>
<p>He said that of ten companies in a sick industry, three go under, seven get back on their feet, and one or two do extremely well. We looked at what happened to US companies in the three years after two bad years.</p>
<div class="table-wrap"><table class="playbook tw-4 tw-3"><thead><tr><th>After three years</th><th class="num">Had a profit again</th><th class="num">Gone</th><th class="num">Typical return</th><th class="num">Doubled</th><th class="num">Lost money</th></tr></thead><tbody>${TEST.map(([a, n, c, ...v]) => `<tr><th scope="row">${a}<div class="muted small">${n0(n)} cases, ${n0(c)} companies</div></th>${['Profit again', 'Gone', 'Typical return', 'Doubled', 'Lost money'].map((l, i) => `<td class="num" data-l="${l}">${i === 2 ? sg(v[i]) : p0(v[i])}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
<p><strong>He was right about the failures and too hopeful about the rest.</strong> About three in ten were gone. Of the others, only two in three had a profit in any of those years. Losses alone are a bad reason to buy: the typical stock gained 10% in three years, half as much as the average company.</p>
<p><strong>The filters helped, up to a point.</strong> With a low price, cash coming in and no pile of new shares, the typical return was the same as for any company. The difference is in the extremes. One in three doubled, twice as many as usual. Four in ten lost money all the same. So this is a way to find a few big winners among many failures. It pays only if you can tell them apart or own a good number of them.</p>
<p class="note">US companies in SEC filings with sales of $100 million or more, gone or not, without banks, insurers and property companies. Fiscal years 2012 to 2022, followed to 2025. The three-year periods overlap. Returns are middle values with dividends, worked out from the market value that companies print on the annual report, about half a year after the fiscal year ended. They exist only for companies that were still there at the end. Where we know that the old shares were wiped out in a bankruptcy, we counted a total loss. Some of the companies that were gone had failed, and others had been bought.</p>
<h2 id="now">Which industries are losing money now</h2>
<p>He never bought into an industry that was doing well. He looked next door, for one that was not. This is how many companies had a loss in fiscal ${YEAR}, with the industries furthest from normal first.${now3.length ? ` ${now3[0][0].toUpperCase()}${now3.join(', ').slice(1).replace(/, ([^,]*)$/, ' and $1')} stand out.` : ''}</p>
<div class="table-wrap"><table class="narrow-table">${iHead}<tbody>${swing.map(iRow).join('')}</tbody></table></div>
<details class="tw-more"><summary>Show industries that swing less</summary><div class="table-wrap"><table class="narrow-table">${iHead}<tbody>${ind.filter((v) => !v.g[2]).sort((a, b) => (b.now - b.u) - (a.now - a.u)).map(iRow).join('')}</tbody></table></div></details>
<p class="note">Companies with sales of $100 million or more. “Usual” is the middle year since ${FROM}. The groups are ours, made from the industry codes in SEC filings. For what the products themselves cost now, see <a href="/ppi">producer prices</a> and <a href="/oil-prices">oil prices</a>.</p>
${V.n ? `<h2 id="fit">Companies that fit today</h2>
<p>Of ${n0(V.n)} US companies, ${n0(V.losing)} lost money in their latest year. ${n0(V.two)} of them have done so for two years or more after mostly good years. ${V.fits.length} pass all five tests at ${e(when)} prices. This is a list to start reading from. By our own test, many of these will not make it.</p>` : ''}
${V.fits.length ? `<div class="table-wrap"><table class="playbook tw-4 tw-3"><thead><tr><th>Company</th><th class="num">Losing years</th><th class="num">Price for $1 of sales</th><th class="num">Price in good years</th></tr></thead><tbody>${V.fits.map(([t, name, , g, run, ps, , , m, over]) => `<tr>${co(t, name).replace('</th>', `<div class="muted small">${g === null ? '' : GROUPS[g][0]}</div></th>`)}<td class="num" data-l="Losing years">${run}</td><td class="num" data-l="For $1 of sales">${usd(ps)}</td><td class="num" data-l="In good years">${has(m) ? `${times(m)}×` : over ? 'Debt eats it' : '—'}</td></tr>`).join('')}</tbody></table></div>
<p class="note">Largest first. The last column compares the price with the profit of a good year: the best operating profit of the past ten years, after today’s interest bill and 21% tax. A very low number usually means that investors do not expect those days to return, or that there is a lot of debt.</p>` : ''}
<h2 id="swing">Why a small change in price does so much</h2>
<p>A company sells for 100 and spends 90 on materials and 10 on rent and salaries. It earns nothing. Now give it 10% more volume and a 10% better price. Materials go up with volume only, and rent does not move. Try your own numbers.</p>
<form data-tool="swing"><div class="controls">${field('Sales, $ million', 's', ownCost ? Math.round(last(r.rev)) : 100, 1, 'min="0"')}${field('Costs that move with volume', 'v', ownCost ? Math.round(last(r.cogs)) : 90, 1, 'min="0"')}${field('Costs that do not', 'f', ownCost ? Math.round(last(r.sga)) : 10, 1, 'min="0"')}${field('Volume, up or down %', 'dv', 10, 1, 'min="0" max="90"')}${field('Price, up or down %', 'dp', 10, 1, 'min="0" max="90"')}${field('Shares, million', 'n', ownCost ? r.sh : 10, 0.1, 'min="0"')}${field('Times profit', 'm', 5, 0.5, 'min="0"')}</div><div class="panel" data-out aria-live="polite"></div></form>
<p class="note">${ownCost ? `Filled in with ${e(r.t)}’s last fiscal year. We treat the cost of what it sold as moving with volume and overhead as fixed. The annual report may tell you more.` : 'His example from the book. The share count is made up.'} Interest is left out. He multiplied the profit of a good year by five, not ten or fifteen, because a good year does not last.</p>
<h2 id="ask">Eight questions before you buy</h2>
<p>The filings cannot answer these. “Yes” is the good answer every time.</p>
<form data-save="eg-turn" data-title="Turnaround: my answers" data-score="turn" autocomplete="off"><div class="controls"><label>Company <input type="text" name="Company" maxlength="40" value="${e(raw)}" placeholder="Name or ticker"></label></div>${QS.map((q) => ask(q)).join('')}<section class="panel" id="verdict" aria-live="polite"><h3>Where you stand</h3><p data-verdict>Answer the questions and the result appears here.</p><ul data-reasons></ul></section><div class="mq-notes"><label>Why it will make money again <textarea name="Why it will make money again" rows="3" maxlength="600"></textarea></label><label>What would prove me wrong <textarea name="What would prove me wrong" rows="3" maxlength="600"></textarea></label></div>${saveBar}</form>
<h2 id="sell">When he sold</h2>
<ul class="list"><li><strong>The story broke.</strong> If the reason he bought was gone, he sold the same day, at a loss if he had to.</li>
<li><strong>He found something better.</strong> He compared what he expected from each stock over the next year and dropped the lowest.</li>
<li><strong>It went up too fast.</strong> A jump with twenty times the usual number of shares changing hands was his signal.</li>
<li><strong>It reached his number.</strong> For a cyclical stock he worked it out before he bought: five times the profit at the peak.</li></ul>
<p>A lower price was never a reason. If the story was intact, he bought more. When he was unsure he asked himself one thing: if I saw this stock today for the first time, would I buy it?</p>
<p>He made the opposite mistake too. He sold a supermarket chain after it had tripled, when the whole company was worth ¥8 billion at his price and ¥24 billion at the sale. Later it was worth ¥900 billion.</p>
<h2 id="other">His two other lists</h2>
<p>When no industry was in trouble, he bought cheap companies of two other kinds. Few US stocks are that cheap now.</p>
${[['Cheap for what it owns', 'A price of no more than half of book value, and at least 60% of its assets paid for by the owners. He then went through the annual report for land and shares bought long ago. Accounts still show them at the old price. One company carried the site of a shopping mall at ¥42 million, and he worked out that it was worth ¥263 billion.', V.assets, (c) => `${usd(c[3])} for each $1 of book value${has(c[4]) ? '' : ', but it loses money'}`], ['Cheap for what it earns', 'An operating margin of 10% or more, a price of no more than 10 times earnings and 1.5 times book value, and at least 7% earned on its assets. He also wanted a company worth less than ¥30 billion, about $190 million, because big funds cannot buy those. We left the size out.', V.earns, (c) => `${times(c[4])} times earnings`]].map(([h, p, v, f]) => `<h3>${h}</h3><p>${p}</p><p>${!v ? '' : v.length ? `${v.length} US ${v.length === 1 ? 'company passes' : 'companies pass'}: ${v.slice(0, 12).map((c) => `<a href="/company/${encodeURIComponent(c[0])}">${e(companyName(c[1]))}</a> (${f(c)})`).join(', ')}.` : 'No US company passes now.'}</p>`).join('\n')}
<p>For longer versions of these two ideas see the <a href="/playbooks/graham-stock-screen">Graham stock screen</a> and the <a href="/playbooks/greenblatt-magic-formula">magic formula</a>.</p>
<h2 id="limits">Where to be careful</h2>
<ul class="list"><li><strong>It is one man’s record, told by himself.</strong> We cannot check it. For each person who got rich this way there are many who did not write a book.</li>
<li><strong>He put almost everything into one or two stocks.</strong> That is how the numbers got so large. With a method where four in ten lose money, it can also end the other way.</li>
<li><strong>The wait can be long.</strong> He counted on a cycle of about four years. His own table for Japan averages 55 months. In the US it has been <a href="https://www.nber.org/research/data/us-business-cycle-expansions-and-contractions" rel="noopener">75 months since 1945</a>.</li>
<li><strong>Cheap stocks have had bad decades.</strong> The figures he quotes for them end in 2000. From 2008 to 2023 they did poorly (${SRC.value}).</li></ul>
${faqHtml(faq)}
${source('<a href="https://diamond.jp/ud/authors/68118cd9b57622dd0b000000" rel="noopener">50万円を50億円に増やした 投資家の父から娘への教え</a> by Ta-chan (Diamond, Tokyo, 2025), read in the Korean edition (Big Forest, 2025)', `There is no English edition yet that we know of. His death was <a href="https://www.moneypost.jp/1446244" rel="noopener">reported by Money Post</a> in September 2026. Company figures come from SEC filings${L.built ? `, last built ${e(L.built)}` : ''}. Tags change between years and our software can misread a filing, so check the original. A dollar was worth about ¥162 in December 2026. `)}`;
  return bookPage(url, {
    slug: 'ta-chan-turnaround-test', who: 'Ta-chan', name: 'The turnaround test', title: 'Cyclical Stocks: When to Buy a Company That Is Losing Money',
    description: 'Type a ticker to see if a money-losing company looks like a turnaround: past profits, price against sales, cash and new shares. With a test on 3,255 US companies and the industries in trouble now.',
    body, faq,
  });
}
