// /playbooks/capital-cycle-check — Marathon Asset Management's capital cycle: watch how much is being built, not how much people want.
// Test: functions/_cycle.js. Industries: functions/_industry.js. Questions: public/books.js (SCORE.cycle).
// The results quoted below come from scripts/lab/capcycle.py (run December 24, 2026).
import { escapeHtml as e, rpc } from './_lib.js';
import { companyName } from './_fin.js';
import { has, p0, p1, sg, short, day, n0, bookPage, faqHtml, ask, saveBar, source, wanted, nameLink, tickerForm, missing, unavailable } from './_books.js';
import { quarterLabel } from './_playbooks.js';
import { loadRow, loadLists } from './_quality.js';
import { cycle, SPEND, YEAR, ratio } from './_cycle.js';
import { GROUPS } from './_industry.js';

const PATH = '/playbooks/capital-cycle-check', WELLS = 'E318RC1Q027SBEA';
const TURN = [
  ['Good years', 'The industry earns more than its money costs. Everybody can see it, and the bankers can too.'],
  ['Everyone builds', 'Bosses order plants, ships and stores. Each one plans to win a bigger share, and all of them use the same cheerful forecast.'],
  ['Too much', 'The new capacity arrives years later, all at once. Prices fall. Profits follow.'],
  ['The clear-out', 'Projects are cancelled, bosses are replaced, weak companies fail or are bought. Nobody wants to own the stocks. <strong>This is where Marathon went shopping.</strong>'],
  ['Room to breathe', 'Few are left and nobody builds. A little more demand is enough for prices to rise, and it starts again.'],
];
// [type, name, rule, cases, companies, typical three-year return, difference from the typical company that year, lost money, gone] in %
const TEST = [
  ['in', 'Money rushing in', 'Assets grew at least 25% more than sales, and more than 3% new shares', 1333, 848, 3, -21, 49, 18],
  ['build', 'Building faster than it sells', 'The same, without the new shares', 2971, 1565, 15, -4, 41, 13],
  ['mid', 'In between', 'Everything else', 9731, 2620, 23, 1, 35, 17],
  ['out', 'Money going out', 'Assets kept in line with sales, and at least 1% fewer shares', 3395, 1318, 29, 6, 30, 13],
];
const ALL = [19024, 3253];
// [start of the three years, investment in US wells and mines the calendar year before in $ billions, typical oil producer, typical company] in %
const OIL = [['mid-2013', 153, -39, 26], ['mid-2014', 152, -69, 18], ['mid-2015', 181, -15, 26], ['mid-2016', 129, -27, 32], ['mid-2017', 70, -57, 1], ['mid-2018', 98, -32, 37], ['mid-2019', 115, 42, 22], ['mid-2020', 117, 288, 46], ['mid-2021', 68, 86, 2], ['mid-2022', 70, 9, 15]];
const QS = [
  ['c1', 'Do I know who is building, and when it will be ready?', 'Look for “capacity”, “under construction” and “expected to begin” in the annual reports of the three largest rivals. If you cannot answer this, you only know half of the story.'],
  ['c2', 'Is capacity growing more slowly than sales, in tons or units?', 'Trade groups and government statistics often have both numbers.'],
  ['c3', 'Have weak companies left the industry in the last few years?', 'Bankruptcies, closed plants and mergers all count.'],
  ['c4', 'Are only a few large companies left, and do they talk more about profit than about market share?', 'Three or four sensible rivals can live well. It takes only one that wants to grow at any price to end that.'],
  ['c5', 'Can the weak ones really close?', 'Governments keep steel mills, airlines and banks alive. So do very low interest rates. Then the clear-out never comes.'],
  ['c6', 'Is the industry out of fashion?', 'Few new listings, few conferences, few analysts left. If bankers are selling new shares in it every month, the money is still rushing in.'],
  ['c7', 'Did the boss buy when times were bad, and hold back when they were good?', 'Most do the opposite. They buy rivals and their own shares at the top and sell new shares at the bottom.'],
  ['c8', 'Do the people in charge own a lot of the stock, and have they for years?', 'The proxy statement has a table of what they own.'],
  ['c9', 'Does it still work if demand stays flat?', 'Marathon trusted counts of ships and factories more than forecasts of demand. A case that needs a boom is a forecast.'],
];
const VERDICT = {
  in: (T) => [`Money is rushing into ${T}.`, 'Half of the companies in this group lost money for their owners over the next three years. Find out what all this money is for, and what happens if rivals are doing the same.'],
  build: (T) => [`${T} is building faster than it sells.`, 'That can be a plant that opens next year or a purchase that has not paid off yet. As a group, companies like this did a little worse than the rest.'],
  mid: (T) => [`${T} is in between.`, 'Money is neither rushing in nor leaving. Here the test has nothing to tell you, so look at the business and the price.'],
  out: (T) => [`Money is going out of ${T}.`, 'It has not piled up assets and its share count is falling. As a group, companies like this did better than the rest, and three in ten still lost money for their owners.'],
};

function checkup(X) {
  const r = X.r, T = e(r.t), head = `<h2>${nameLink({ ticker: r.t, name: r.name })}</h2>`;
  if (r.fin) return `<div class="panel" id="result">${head}<p>This test does not work for banks, insurers and property companies. For a bank, look at <a href="#banks">how fast it lends</a>.</p></div>`;
  const x = cycle(r), g = x.g === null ? null : GROUPS[x.g], S = x.g === null ? null : SPEND[x.g], from = r.fy - 3;
  if (!x.type) return `<div class="panel" id="result">${head}<p>We are missing a figure for this test: ${x.over === null ? `assets and sales for fiscal ${from} and ${r.fy}` : 'a share count we can trust for two years in a row'}.</p></div>`;
  const say = VERDICT[x.type](T), t = TEST.find((v) => v[0] === x.type), pill = (v, c) => `<span class="pill ${c}">${v}</span>`;
  const row = (q, a, m, h) => `<tr><th scope="row">${q}<div class="muted small">${h}</div></th><td data-l="${T}">${a}</td><td data-l="Reading">${m}</td></tr>`;
  const x1 = (v) => `$${v.toFixed(2)}`;
  return `<div class="panel" id="result">${head}
<p><strong>${say[0]}</strong> ${say[1]}</p>
<div class="table-wrap"><table class="playbook tw-4"><thead><tr><th>Question</th><th>${T}</th><th>Reading</th></tr></thead><tbody>
${row('Is it growing faster than it sells?', `Assets ${sg(x.ag)}, sales ${sg(x.sg)} from fiscal ${from} to ${r.fy}`, x.over >= 1.25 ? pill('Much faster', 'down') : x.over > 1.1 ? pill('A bit faster', 'flat') : pill(x.over < 0.95 ? 'No, slower' : 'No', 'up'), 'Everything it owns, against everything it sold')}
${row('Does it sell new shares?', Math.abs(x.more) < 0.5 ? 'About as many shares as a year before' : `${sg(x.more, 1)} shares in a year`, x.more > 3 ? pill('Yes', 'down') : x.more <= -1 ? pill('No, there are fewer', 'up') : pill('Hardly', 'flat'), 'New shares to pay for growth were the worst sign in our test')}
${has(x.wear) ? row('Does it build more than it wears out?', `${x1(x.wear)} spent on equipment for each $1 of wear${x.wasWear !== null ? `. It used to be ${x1(x.wasWear)}` : ''}`, x.wasWear !== null && x.wear >= 1.25 * x.wasWear && x.wear > 1.1 ? pill('More than usual', 'flat') : x.wasWear !== null && x.wear <= 0.8 * x.wasWear ? pill('Less than usual', 'flat') : pill('About as usual', 'flat'), 'Not part of the test. Marathon watched this number closely') : ''}
${x.dealShare !== null ? row('Did it buy its growth?', x.dealShare < 0.5 ? 'Hardly any purchases of other companies' : `Purchases of other companies in four years come to ${p0(x.dealShare)} of its assets`, x.dealShare >= 15 ? pill('Yes', 'flat') : pill('Not much', 'flat'), 'Not part of the test. Buying a rival adds no new capacity, but it is often paid for at the top') : ''}
${has(x.roa1) && has(x.roa0) ? row('What does it earn on what it owns?', `${x.roa1 < 0 ? 'An operating loss' : `Operating profit is ${p1(x.roa1)} of its assets`}, after ${p1(x.roa0)} three years before`, x.roa1 >= x.roa0 + 2 ? pill('Rising', 'up') : x.roa1 <= x.roa0 - 2 ? pill('Falling', 'down') : pill('Steady', 'flat'), 'Not part of the test. High returns are what brings the money in') : ''}
${S ? row('Is its whole industry building?', `${g[0]}: ${p1(S[0])} of sales, against ${p1(S[1])} in a usual year`, S[0] >= 1.25 * S[1] ? pill('More than usual', 'flat') : S[0] <= 0.8 * S[1] ? pill('Less than usual', 'flat') : pill('About as usual', 'flat'), `Spending on buildings and equipment, fiscal ${YEAR}. Not part of the test`) : ''}
</tbody></table></div>
<p>In our test the typical company in this group returned ${sg(t[5])} in three years, ${t[6] < 0 ? `${-t[6]} points less than` : `${t[6]} ${t[6] === 1 ? 'point' : 'points'} more than`} the typical company in the same years. ${p0(t[7])} lost money.</p>
<p class="note">Figures for fiscal ${r.fy}. If it sells something with a price that swings, like oil or steel, sales can fall without any building. More on ${T}: <a href="/company/${encodeURIComponent(r.t)}">all figures</a>, <a href="/playbooks/outsiders-ceo-scorecard?t=${encodeURIComponent(r.t)}#result">what the boss did with the cash</a>, <a href="/playbooks/schilit-red-flags?t=${encodeURIComponent(r.t)}#result">accounting signs</a>.</p></div>`;
}

export async function capitalCycle(env, url) {
  const raw = wanted(url);
  let L = null, X = null, W = null;
  try { [L, X] = await Promise.all([loadLists(env), raw ? loadRow(env, raw) : null]); } catch (err) { L = null; }
  if (!L) return unavailable('The capital cycle check');
  try { const o = await rpc(env, 'tt_obs', { p_ids: [WELLS], p_start: '2025-01-01', p_monthly: true }); W = ((o || {})[WELLS] || []).at(-1) || null; } catch (err) { W = null; }
  const V = L.cycle || { n: 0, top: [] };
  const co = (t, name) => `<th scope="row"><a href="${PATH}?t=${encodeURIComponent(t)}#result">${e(t)}</a> <span class="muted">${e(companyName(name))}</span>`;
  const ind = GROUPS.map((g, i) => ({ g, s: SPEND[i], q: ratio(i) })).filter((v) => v.s).sort((a, b) => b.q - a.q), hot = ind.slice(0, 7), cold = ind.slice(-7).reverse(), rest = ind.slice(7, -7);
  const iTable = (v) => `<div class="table-wrap"><table class="narrow-table"><thead><tr><th>Share of sales spent</th><th class="num">${YEAR}</th><th class="num">Usual</th></tr></thead><tbody>${v.map(({ g, s }) => `<tr><th scope="row">${g[0]}</th><td class="num"><strong>${p1(s[0])}</strong></td><td class="num">${p1(s[1])}</td></tr>`).join('')}</tbody></table></div>`;

  const faq = [
    ['What is the capital cycle?', 'High profits attract money, the money builds too much, and profits fall. Then money leaves, supply shrinks, and profits come back. The term was made popular by Marathon Asset Management in London and by the historian Edward Chancellor, who edited its reports into a book.'],
    ['Is it the same as the business cycle?', 'No. The business cycle is about the whole economy going up and down. A capital cycle belongs to one industry and can last ten years or more. Shipping can be in a glut while restaurants are doing fine.'],
    ['What is capex to depreciation?', 'It compares what a company spends on buildings and equipment with how much of them it uses up in a year. Around $1 for each $1 means that it replaces what wears out. Far more means that it is adding capacity. Mining companies went from about $1.10 in 2001 to $3 in 2012, and the price of iron ore then fell by about 70%.'],
    ['Does heavy spending on AI mean a bubble?', 'Nobody knows yet. The amount is far above normal for software and internet companies, and that is a reason to ask who will use all of it. But in our test, industries that spent much more than usual did no worse than others on average. Internet companies had spent more than usual before, in 2014 for example, and it paid off.'],
    ['How long does it take?', 'Longer than you expect. Oil companies cut back sharply in 2015 and 2016. Someone who bought the typical producer a year after that still lost more than half in three years. The turn came in 2020.'],
  ];
  const body = `<h1>Where is the money rushing in?</h1>
<p class="lede">Most people ask how many chips, houses or barrels of oil the world will want. Marathon, a fund company in London, asks something else: how much is being built? Where profits are high, money pours in and everybody builds until there is too much. Where profits are poor, money leaves, and that is what makes them good again.</p>
<p>They call it the capital cycle. Type a ticker to see which way the money is going. We tested the idea on ${n0(ALL[1])} US companies, and one part of it worked much better than the other.</p>
${tickerForm(PATH, raw, 'Check a company', 'Run the check', 'INTC')}
${raw && !X ? missing(raw) : raw ? checkup(X) : ''}
<h2 id="turn">How it goes around</h2>
<ol class="list">${TURN.map(([a, b]) => `<li><strong>${a}.</strong> ${b}</li>`).join('')}</ol>
<p>Cargo ships show all five. From 2001 to 2007 the price of hiring one rose tenfold. Owners ordered new ships, which take years to build, and from 2004 to 2009 the fleet doubled. Then the price of hiring fell by about 90%. The world had not stopped shipping. There were simply too many ships.</p>
<p>Why does nobody stop? Each boss sees only his own order book. His pay grows with the size of the company. Bankers earn a fee for every new share they sell. And demand is a pleasant thing to forecast, while counting other people’s shipyards is dull work.</p>
<h2 id="proof">Did it work with US companies?</h2>
<p>For every year from 2012 to 2021 we sorted companies by two facts anyone could look up: how much faster their assets had grown than their sales over three years, and whether they had more shares than a year before. Then we looked at the next three years.</p>
<div class="table-wrap"><table class="playbook tw-4"><thead><tr><th>Group</th><th class="num">Typical return, three years</th><th class="num">Against the typical company</th><th class="num">Lost money</th><th class="num">Gone</th></tr></thead><tbody>${TEST.map(([, a, h, n, c, ret, d, lost, gone]) => `<tr><th scope="row">${a}<div class="muted small">${h}. ${n0(n)} cases, ${n0(c)} companies</div></th><td class="num" data-l="Return"><strong>${sg(ret)}</strong></td><td class="num" data-l="Against typical">${d > 0 ? '+' : '−'}${Math.abs(d)} ${Math.abs(d) === 1 ? 'point' : 'points'}</td><td class="num" data-l="Lost money">${p0(lost)}</td><td class="num" data-l="Gone">${p0(gone)}</td></tr>`).join('')}</tbody></table></div>
<p><strong>The warning works better than the invitation.</strong> Companies that built much faster than they sold, and asked shareholders for the money, went nowhere in three years. It was the same before and after 2017, and among companies with sales of $1 billion or more, where the gap was 13 points. Companies that money was leaving did better than the rest, but only by six points.</p>
<p>Researchers found the same thing long before us. A well-known study of US stocks from 1968 to 2003 showed that companies whose assets grew the most did worst in the year after, large companies included (${'<a href="https://econpapers.repec.org/RePEc:bla:jfinan:v:63:y:2008:i:4:p:1609-1651" rel="noopener">Cooper, Gulen and Schill</a>'}). A later one says that most of the damage comes from raising money outside the company (<a href="https://core.ac.uk/download/35456666.pdf" rel="noopener">working paper</a>). Our table points the same way: with new shares the gap is 21 points, without them 4.</p>
<p class="note">US companies in SEC filings with sales of $100 million or more, gone or not, without banks, insurers and property companies. The same company can appear in several years, and the three-year periods overlap. Returns are middle values with dividends, worked out from the market value that companies print on the annual report, about half a year after the fiscal year ended. They exist only for companies that were still there at the end. Where we know that the old shares were wiped out in a bankruptcy, we counted a total loss. Some of the companies that were gone had failed, and others had been bought.</p>
<h2 id="oil">One full turn: American oil</h2>
<p>Oil cost around $100 a barrel from 2011 to the middle of 2014, and producers drilled as if it always would. This is how much went into US wells and mines each year, and what the typical oil producer’s stock did afterwards.</p>
<div class="table-wrap"><table class="playbook fit"><thead><tr><th>Three years from</th><th class="num">Spent the year before</th><th class="num">Typical oil producer</th><th class="num">Typical company</th></tr></thead><tbody>${OIL.map(([y, v, a, b]) => `<tr><th scope="row">${y}</th><td class="num">$${v}B</td><td class="num"><strong${a < 0 ? ' class="down"' : ''}>${sg(a)}</strong></td><td class="num">${sg(b)}</td></tr>`).join('')}</tbody></table></div>
<p>Two lessons. High spending was a warning years ahead: whoever bought in the best years lost the most. But the first cut was not the moment to buy. Drilling came back in 2017, and the stocks fell again. It took a second crash, in 2020, before the producers stopped chasing growth.${W ? ` In ${quarterLabel(W[0])} spending ran at $${Math.round(W[1])} billion a year, far below 2014.` : ''}</p>
<p class="note">Spending: <a href="https://fred.stlouisfed.org/series/${WELLS}" rel="noopener">Bureau of Economic Analysis via FRED</a>, investment in mining exploration, shafts and wells, not adjusted for inflation. Returns: our own test, 32 to 47 producers in each row that were still listed three years later. The last crash low is the start of the best row, so do not expect that number again.</p>
<h2 id="now">Which industries are building now</h2>
<p>This is the share of sales that each industry put into buildings and equipment in fiscal ${YEAR}, with those furthest above their own habit first.</p>
${iTable(hot)}
<p>Software and internet companies stand out. Alphabet, Meta, Microsoft and Oracle alone spent $281 billion, much of it on data centers. Amazon, which counts as a store here, spent another $132 billion. Power companies are building too, partly to feed those data centers.</p>
<p>Marathon’s own number is just as striking. At the top of the mining boom in 2012, miners spent about $3 on equipment for each $1 that wore out. In their latest fiscal years Microsoft spent $2.97, Meta $3.74, Alphabet $4.33 and Oracle $5.99. New equipment has hardly begun to wear, so the ratio looks high early in any build-out. The bill arrives later, as depreciation, whether the customers come or not.</p>
<p><strong>Do not trade on this table.</strong> We tested it. Over 375 industry-years since 2012, the industries that spent the most compared with their past did neither better nor worse than the others over the next three years. Internet companies spent far more than usual in 2014, for example, and their stocks then beat most others. What an industry spends tells you where to ask questions. The table further up, about single companies, is the one that worked.</p>
<h3>Building less than usual</h3>
${iTable(cold)}
<details class="tw-more"><summary>Show the industries in between</summary>${iTable(rest)}</details>
<p class="note">“Usual” is the average from 2010 to 2024. Added up over all US filers with sales of $100 million or more, so the largest companies decide the number. Chip makers look low because Nvidia sells so much and lets others make its chips. The factories in Taiwan are not in here. Cruise lines count as shipping. Oil producers, pipelines and coal are left out, because many report their drilling under other names or there are too few of them.</p>
${V.top.length ? `<h2 id="fit">Quiet corners: money going out</h2>
<p>Marathon liked companies that nobody was throwing money at. Of ${n0(V.n)} US companies we can test, ${n0(V.out)} have money going out. These ${V.top.length} also have sales of $1 billion or more, made a profit, and sit in an industry that builds less than it used to. The ones that cut their share count the most come first. It is a list to start reading from.</p>
<div class="table-wrap"><table class="playbook tw-4 tw-3"><thead><tr><th>Company</th><th class="num">Assets, three years</th><th class="num">Sales, three years</th><th class="num">Shares, one year</th></tr></thead><tbody>${V.top.map(([t, name, i, a, s, m]) => `<tr>${co(t, name)}<div class="muted small">${GROUPS[i][0]}</div></th><td class="num" data-l="Assets">${sg(a)}</td><td class="num" data-l="Sales">${sg(s)}</td><td class="num" data-l="Shares">${sg(m, 1)}</td></tr>`).join('')}</tbody></table></div>
<p class="note">Latest fiscal year on file${L.built ? `, built ${e(L.built)}` : ''}. A company can also shrink because its business is dying. The list does not know the difference. The share count includes shares that options and convertible bonds could create, so it can fall without any buying back.</p>` : ''}
<h2 id="fails">Where the cycle does not turn</h2>
<ul class="list">
<li><strong>Something keeps rivals out.</strong> A few companies earn a lot for decades and nobody can copy them. Marathon liked products that cost little and would be a disaster to get wrong, products that are built into the way a customer works, and products chosen by someone who does not pay the bill, like the plumber who picks the pipes.</li>
<li><strong>Nothing can be built.</strong> Where land or permits are short, high prices do not bring new supply. House prices in Britain and Australia recovered quickly for that reason. In Spain and Ireland, where builders had put up far too much, they did not.</li>
<li><strong>Nobody is allowed to fail.</strong> When a government protects its steel mills, or loans are almost free, weak companies stay and drag the others down. Marathon stayed away from most of China for the same reason. The economy grew fast and shareholders got little.</li>
<li><strong>It takes too long.</strong> Being right about the glut and early by four years feels exactly like being wrong.</li></ul>
<h2 id="banks">For a bank, count the loans</h2>
<p>A bank’s capacity is what it lends. Before 2008 Marathon met the managers of Anglo Irish Bank several times and wrote down what bothered it. The same signs are easy to check today.</p>
<ul class="list"><li>Loans grow much faster than the economy, year after year.</li><li>Most of the loans are for property, and the property is the only security.</li><li>The money comes from short-term lenders instead of savers. That is what broke Northern Rock.</li><li>The boss talks about the share price and sells his own shares.</li></ul>
<p>Sweden’s Handelsbanken did the opposite. It lent carefully and grew slowly, and it needed no rescue. The FDIC shows loans, deposits and losses of <a href="https://banks.data.fdic.gov/bankfind-suite/bankfind" rel="noopener">every US bank</a>.</p>
<h2 id="ask">Nine questions about supply</h2>
<p>Pick an industry you know. “Yes” is the good answer every time.</p>
<form data-save="eg-cycle" data-title="Capital cycle: my answers" data-score="cycle" autocomplete="off"><div class="controls"><label>Industry or company <input type="text" name="Industry or company" maxlength="60" value="${e(raw)}" placeholder="Paper mills"></label></div>${QS.map((q) => ask(q)).join('')}<section class="panel" id="verdict" aria-live="polite"><h3>Where you stand</h3><p data-verdict>Answer the questions and the result appears here.</p><ul data-reasons></ul></section><div class="mq-notes"><label>What would tell me that building has started again <textarea name="What would tell me that building has started again" rows="3" maxlength="600"></textarea></label></div>${saveBar}</form>
<p>Next: the <a href="/playbooks/ta-chan-turnaround-test">turnaround test</a> looks at the same circle from the bottom, and the <a href="/playbooks/greenwald-earnings-power-value">earnings power page</a> asks whether anything keeps rivals out.</p>
<h2 id="limits">Where to be careful</h2>
<ul class="list"><li><strong>Assets are not capacity.</strong> A purchase, a pile of cash or a change in the rules for leases can make them jump. Look at what grew.</li>
<li><strong>Building is not always a mistake.</strong> Some companies in the warning group doubled: 16%, about as many as elsewhere.</li>
<li><strong>Ten years is a short test.</strong> They were good years for US stocks, and large technology companies led most of them.</li></ul>
${faqHtml(faq)}
${source('<a href="https://link.springer.com/book/10.1007/978-1-137-57165-6" rel="noopener">Capital Returns: Investing Through the Capital Cycle</a>, reports by Marathon Asset Management from 2002 to 2015, edited by Edward Chancellor (Palgrave Macmillan, 2015)', `We worked from a detailed summary and the publisher’s <a href="https://content.e-bookshelf.de/media/reading/L-7749948-a90cf9059f.pdf" rel="noopener">sample of the introduction</a>, not from the whole book. The cycle, the shipping and mining figures and the bank story are theirs. The test, the cut-offs, the tables and the questions are ours. Company figures come from SEC filings${L.built ? `, last built ${e(L.built)}` : ''}. Tags change between years and our software can misread a filing, so check the original. `)}`;
  return bookPage(url, {
    slug: 'capital-cycle-check', who: 'Marathon and Edward Chancellor', name: 'The capital cycle check', title: 'Capital Cycle Check: Is a Company Building Faster Than It Sells?',
    description: 'Type a ticker to see whether money is rushing into a company or leaving it: assets against sales, new shares, equipment spending. With a test on 3,253 US companies and the industries building the most now.',
    body, faq,
  });
}
