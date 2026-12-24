// /playbooks/schilit-red-flags — accounting signs from Howard Schilit's Financial Shenanigans, checked against SEC filings, plus questions
// for reading a report (public/books.js, SCORE.signs). Rules: flags in functions/_quality.js. Never publish a list of companies by number of signs.
import { escapeHtml as e } from './_lib.js';
import { has, p0, p1, short, n0, num, bookPage, faqHtml, ask, saveBar, wanted, nameLink, tickerForm, missing, unavailable, field } from './_books.js';
import { loadRow, loadLists, flags, yearsOf, last, FLAGS } from './_quality.js';

const PATH = '/playbooks/schilit-red-flags';
const d0 = (v) => (has(v) ? `${v.toFixed(0)} days` : '—');
const SIGNS = {
  cash: ['Profit without cash', 'Over three years, less than 90% of profit turned up as cash from operations, and last year fell short too.', 'Has it counted sales that customers have not paid for, or moved costs out of the profit figure?'],
  dso: ['Customers take longer to pay', 'Money owed by customers, in days of sales, rose by 15% or more in a year.', 'Were big sales booked in the last weeks of the year? Were customers given longer to pay?'],
  dsi: ['Goods pile up', 'Inventory, in days of cost, rose by 20% or more in a year.', 'Is it stocking up for something it expects to sell, or are the goods not moving?'],
  mix: ['Better margins on more unsold goods', 'Gross margin rose by two points or more while inventory days grew by a tenth.', 'Making more than you sell spreads the factory’s costs over more goods. Did margins improve for that reason alone?'],
  dpo: ['Paying suppliers later', 'Unpaid bills, in days of cost, rose by 15% or more, and cash from operations went up.', 'Paying late helps cash flow once. How much of the improvement is just that?'],
  wear: ['Slower depreciation', 'Depreciation as a share of plant fell 15% or more below its recent average.', 'Did it decide that its equipment lasts longer? The notes have to say so.'],
  special: ['One-time costs every year', 'Restructuring charges or write-downs of at least 0.3% of sales in six of the past seven years.', 'If it happens every year, it is a normal cost. Does the company’s own “adjusted” profit leave it out?'],
  deals: ['Takeovers cost more than it earns', 'Money spent on buying companies over three years was more than free cash flow.', 'How fast does it grow without the companies it bought?'],
};
const QS = [
  ['s1', 'Does it count sales the same way as last year?', 'Look in the notes for “revenue recognition”. A sale booked earlier than before lifts this year at the cost of the next.'],
  ['s2', 'Can you get from its “adjusted” profit back to the official one without raising an eyebrow?', 'Every company that reports its own version has to show the bridge. Read what is left out, and whether it was left out last year too.'],
  ['s3', 'Is it still reporting the same measures as last year?', 'When a number gets worse, some companies stop publishing it or change how it is counted. Compare the slides with those from two years ago.'],
  ['s4', 'Is the profit free of gains from selling things?', 'Selling a building or a division is not a result of the business. Check whether the gain sits inside operating profit.'],
  ['s5', 'Are its customers independent?', 'Watch for sales to a partner it owns part of, or to customers it lends money to.'],
  ['s6', 'Has the auditor stayed, without a quarrel?', 'A change of auditor or finance chief needs a boring reason. A dispute with the auditor is the most serious sign in this list.'],
  ['s7', 'Did cash flow improve without a one-time push?', 'Look under “Liquidity” in management’s discussion. It has to explain large changes, such as selling unpaid invoices to a bank.'],
  ['s8', 'Has it missed its forecast now and then?', 'Real businesses have bad quarters. A long, perfect record of just beating forecasts deserves a second look.'],
  ['s9', 'Is the boss’s bonus based on a number the auditor checks?', 'The yearly proxy statement (DEF 14A) says so. Valeant paid its chief for a profit figure that left out the cost of takeovers. He kept buying companies.'],
  ['s10', 'Is the “risk factors” section the same as last year?', 'New sentences are there for a reason. Peregrine added one of 12 words about selling its unpaid bills. It was bankrupt within a year.'],
  ['s11', 'Do senior people leave with normal notice?', 'The finance chief of Hertz left with one week’s notice, just before the year-end accounts. Six months later the company began to report errors.'],
];
const CASES = [
  ['Computer Associates, 1998', 'Customers’ unpaid bills reached 247 days of sales, 20 more than a year before. With long-term contracts it was 342', 'The company later admitted booking sales too early and paid $225 million into a fund for shareholders'],
  ['Symbol Technologies, 2000–01', 'Days of sales owed went from 80 to 119 in a year, then dropped at once to 90', 'Unpaid bills had been turned into loans, which moved them out of the figure. A sudden improvement can be a sign too'],
  ['AOL, 1996', 'A profit of $30 million, with $67 million flowing out of the business', 'It had spread the cost of its mailed-out disks over two years. Without that, it had a loss'],
  ['Enron, 1995–2000', 'Sales went from $9 billion to $101 billion while profit only doubled', 'It booked the full value of trades as sales. It went bankrupt in 2001'],
  ['IBM, 1999', 'Sales rose 7% and operating profit 30%', 'It had sold a business for a gain of $4.1 billion and taken that off its office costs. Without it, operating profit fell 14%. A note in the report said so'],
  ['WorldCom, 2000', 'Cash from operations was $7.7 billion, but $11.5 billion went into “equipment”. The year before it had $2.3 billion left over', 'It had booked rent for phone lines as equipment. It went bankrupt in 2002'],
  ['Home Depot, 2001–02', 'It took 34 days to pay suppliers, up from 22. Cash from operations more than doubled, to $6.0 billion, then fell to $4.8 billion', 'Nothing improper. The jump came from paying later, and it could not be repeated'],
  ['Linn Energy, 2012', 'It paid $679 million in dividends. That same year its spending on wells was $694 million more than its cash from operations', 'Its own measure left out two thirds of that spending, so the dividend looked covered. It went bankrupt in 2016'],
  ['Valeant, 2013–16', 'Its own measure showed $9.6 billion of profit. By the official rules it lost $2.7 billion', 'It left out the costs of the companies it kept buying. The stock lost over 90%'],
];
const TRACES = [
  ['Sales counted too early, or invented', 'Sales and profit', 'Customers owe more and more. Unpaid bills grow faster than sales'],
  ['Everyday costs booked as equipment or “other assets”', 'Profit and cash from operations', 'Spending on equipment jumps for no clear reason, and the cash left after it shrinks'],
  ['A loan dressed up as a sale', 'Sales and cash from operations', 'A large, odd deal in the last weeks of the year. Delphi “sold” metal worth $200 million to a bank and bought it back. That was three quarters of its cash flow for 2000'],
  ['A huge write-off when a new boss arrives', 'Profit in the years after', 'Margins leap right after the charge. Sunbeam’s operating profit for nine months went from $4 million to $133 million a year later. Most of that year’s profit had to be taken back'],
  ['A good year hidden for later', 'A smooth record', 'Money taken in but not yet counted as sales, or reserves, grow in good years and shrink in bad ones. Freddie Mac reported growth of 63% and 39%. The true figures were −14% and +220%'],
  ['Growth that was bought', 'Sales and cash from operations', 'Little is left after the takeovers are paid for. Tyco took in $3.6 to $6.9 billion a year. After equipment and more than 700 takeovers it was short every year, once by $9.0 billion'],
];

export async function schilitFlags(env, url) {
  const raw = wanted(url);
  let L = null, X = null;
  try { [L, X] = await Promise.all([loadLists(env), raw ? loadRow(env, raw) : null]); } catch (err) { L = null; }
  if (!L || !L.flags) return unavailable('Accounting signs');
  const F = L.flags, common = (k) => p0((100 * F.of[k][0]) / F.of[k][1]), dist = (a, b = 99) => Object.entries(F.dist).reduce((s, [k, v]) => (+k >= a && +k <= b ? s + v : s), 0);

  let check = '';
  if (raw && !X) check = missing(raw);
  else if (raw && X.r.fin) check = `<div class="panel" id="result"><h2>${nameLink({ ticker: X.r.t, name: X.r.name })}</h2><p>These signs do not work for banks, insurers, brokers and property companies, because they have no inventory and their cash flow follows other rules.</p></div>`;
  else if (raw) {
    const r = X.r, x = flags(r), T = e(r.t), y = yearsOf(r).slice(-r.rec.length), pair = (v, f) => (has(last(v, 2)) && has(last(v)) ? `${f(last(v, 2))}, then ${f(last(v))}` : 'Not enough data');
    const got = {
      cash: has(x.c3) && has(x.n3) ? `${short(x.c3)} of cash against ${short(x.n3)} of profit in three years` : 'Not enough data', dso: pair(x.dso, d0), dsi: pair(x.dsi, d0),
      mix: has(x.gmUp) ? `Margin ${pair(x.gm, p1)}` : 'Not enough data', dpo: pair(x.dpo, d0), wear: has(x.w1) && has(x.w0) ? `${p1(x.w0)} of plant on average, then ${p1(x.w1)}` : 'Not enough data',
      special: r.rev.length >= 7 ? `${x.spN} of the past 7 years` : 'Not enough data', deals: has(x.f3) ? `${x.d3 > 0 ? short(x.d3) : 'Nothing'} on takeovers, ${short(x.f3)} of free cash flow` : 'Not enough data',
    };
    const hit = FLAGS.filter((k) => x.f[k] === true), row = (label, v) => (v.some(has) ? `<tr><th scope="row">${label}</th>${v.map((q) => num(has(q) ? q.toFixed(0) : '—')).join('')}</tr>` : '');
    const same = p0((100 * dist(0, x.on)) / F.n), k5 = Math.min(5, r.cfo.length, r.capex.length), tl = (a) => { const q = (a || []).slice(-k5); return Array(k5 - q.length).fill(null).concat(q); };
    const yc = tl(yearsOf(r)), C = tl(r.cfo), E = tl(r.capex), D = tl(r.deals), free = C.map((v, i) => (has(v) && has(E[i]) ? v - E[i] : null)), after = free.map((v, i) => (has(v) ? v - (D[i] || 0) : null)), cash = (label, v) => `<tr><th scope="row">${label}</th>${v.map((q) => num(has(q) ? short(q) : '—')).join('')}</tr>`;
    check = `<div class="panel" id="result"><h2>${nameLink({ ticker: r.t, name: r.name })}</h2>
<p><strong>${x.on === 0 ? `None of the ${x.known} signs we could check.` : `${x.on} of the ${x.known} signs we could check.`}</strong> ${x.on === 0 ? 'That is good, but it does not prove anything. The rest of the work is reading the notes.' : `Each is a question for the annual report, not a finding. Most companies with a sign have an honest reason for it.`} ${x.on <= 2 ? `${n0(dist(x.on, x.on))} of ${n0(F.n)} companies have the same number.` : `${same} of companies have this many or fewer.`}</p>
${hit.length ? `<h3>What to look up in the report</h3><ul>${hit.map((k) => `<li><strong>${SIGNS[k][0]}.</strong> ${SIGNS[k][2]}</li>`).join('')}</ul>` : ''}
<div class="table-wrap"><table class="playbook"><thead><tr><th>Sign</th><th>${T}</th><th>Result</th></tr></thead><tbody>${FLAGS.map((k) => `<tr><th scope="row">${SIGNS[k][0]}<div class="muted small">${SIGNS[k][1]}</div></th><td>${got[k]}</td><td>${x.f[k] === true ? '<span class="pill down">Look closer</span>' : x.f[k] === false ? '<span class="pill up">Clear</span>' : '<span class="pill flat">No data</span>'}</td></tr>`).join('')}</tbody></table></div>
${[x.dso, x.dsi, x.dpo].some((v) => v.some(has)) ? `<h3>In days, year by year</h3>
<div class="table-wrap"><table><thead><tr><th>Fiscal year</th>${y.map((v) => `<th class="num">${v}</th>`).join('')}</tr></thead><tbody>${row('Customers pay in', x.dso)}${row('Goods in stock', x.dsi)}${row('Bills paid in', x.dpo)}</tbody></table></div>` : ''}
${free.some(has) ? `<h3>What is left of the cash</h3>
<p>Buying a company adds its customers’ payments to cash from operations, while the price is booked somewhere else. So take the price off too.${D.some((v) => v > 0) ? '' : ' This company reported no takeovers in these years.'}</p>
<div class="table-wrap"><table><thead><tr><th>Fiscal year</th>${yc.map((v) => `<th class="num">${v}</th>`).join('')}</tr></thead><tbody>${cash('From operations', C)}${cash('After equipment', free)}${D.some((v) => v > 0) ? cash('After takeovers', after) : ''}</tbody></table></div>` : ''}
<p class="note">More on ${T}: <a href="/playbooks/buffett-stock-test?t=${encodeURIComponent(r.t)}#result">the Buffett test</a>, <a href="/playbooks/greenwald-earnings-power-value?t=${encodeURIComponent(r.t)}#result">what it is worth without growth</a>, <a href="/playbooks/graham-dodd-stock-test?t=${encodeURIComponent(r.t)}#result">the Graham and Dodd test</a>.</p></div>`;
  }
  const faq = [
    ['Does a sign mean the company is cheating?', `No. ${p0((100 * dist(1)) / F.n)} of the companies we checked show at least one, and accounting fraud is rare. Inventory rises before a product launch, customers pay later in a recession, and a takeover distorts every comparison for a year. A sign tells you which note to read first.`],
    ['Why look at cash instead of profit?', 'Profit contains estimates: when a sale counts, how long a machine lasts, which customers will not pay. Cash contains fewer. Over several years the two should be close, and in most healthy companies cash is the higher one because depreciation takes no money. When profit keeps running ahead, somebody’s estimate is generous.'],
    ['Can cash flow be dressed up too?', 'Yes. A company can pay its suppliers later, sell its unpaid invoices to a bank or spend less on stock before the year ends. All three are legal and all three work only once. That is why the test looks at bills as well.'],
    ['Is it safe to buy after the first bad news?', 'Rarely. The first figure a company gives is an early guess, and the full check takes months. Hertz spoke of $28 million and ended at $349 million. If the stock is still cheap once the corrected accounts are out, you lose little by having waited.'],
    ['Where do I find the explanation?', 'In the annual report, form 10-K. Read “Liquidity and capital resources” in management’s discussion first, because large changes in receivables, inventory and payables have to be explained there. Then read the first notes to the accounts, which say how sales are counted.'],
    ['Why is there no list of the worst companies?', 'Because the test cannot tell a dishonest company from an unlucky or a growing one. A list would name many good companies next to words they do not deserve.'],
  ];
  const body = `<h1>Accounting signs worth a question before you buy</h1>
<p class="lede">Howard Schilit has spent a career reading the accounts of companies that later fell apart. The tricks repeat, and many leave marks in the published numbers: customers who suddenly pay later, goods that pile up, profit that never arrives as cash. Type a ticker and we check eight of those marks against its own past.</p>
${tickerForm(PATH, raw, 'Check a company', 'Check the accounts', 'NKE')}
${check}
<h2 id="signs">The eight signs, and how common they are</h2>
<p>We checked ${n0(F.n)} US companies, leaving out banks, insurers and property companies. ${p0((100 * dist(0, 0)) / F.n)} have no sign, ${p0((100 * dist(1, 1)) / F.n)} have one, ${p0((100 * dist(2, 2)) / F.n)} have two and ${p0((100 * dist(3)) / F.n)} have three or more. The cut-offs are ours. The book gives examples, not limits.</p>
<div class="table-wrap"><table class="playbook"><thead><tr><th>Sign</th><th>Ask</th><th class="num">Share with it</th></tr></thead><tbody>${FLAGS.map((k) => `<tr><th scope="row">${SIGNS[k][0]}<div class="muted small">${SIGNS[k][1]}</div></th><td>${SIGNS[k][2]}</td>${num(common(k))}</tr>`).join('')}</tbody></table></div>
<h2 id="traces">Fix one number and another gives it away</h2>
<p>A company reports profit, cash and what it owns and owes. The three are tied together, so a trick that improves one of them usually leaves a mark on another.</p>
<div class="table-wrap"><table class="playbook tw-4"><thead><tr><th>The trick</th><th>Looks better</th><th>Look here</th></tr></thead><tbody>${TRACES.map((c) => `<tr><th scope="row">${c[0]}</th><td class="tw-full" data-l="Looks better">${c[1]}</td><td class="tw-full" data-l="Look here">${c[2]}.</td></tr>`).join('')}</tbody></table></div>
<h2 id="bought">Did it grow, or did it buy?</h2>
<p>Sales of a company it bought count from the day the deal closes. There is no official rule for “organic” growth, so each company works it out its own way. Do it yourself. The note on acquisitions often says how much the new business added.</p>
<form data-tool="grow"><div class="controls">${field('Sales last year, $ million', 'a', 1000, 10, 'min="0"')}${field('Sales this year, $ million', 'b', 1200, 10, 'min="0"')}${field('Of this year’s, from companies it bought', 'c', 170, 10, 'min="0"')}</div>
<div class="panel" data-out aria-live="polite"></div></form>
<p>Shops and restaurants have their own version. “Same-store sales” is not an official figure either, and the company chooses which stores count. Compare it with sales per store.</p>
<form data-tool="stores"><div class="controls">${field('Sales last year, $ million', 'a', 1000, 10, 'min="0"')}${field('Sales this year, $ million', 'b', 1100, 10, 'min="0"')}${field('Stores two years ago', 'n0', 400, 1, 'min="0"')}${field('Stores a year ago', 'n1', 440, 1, 'min="0"')}${field('Stores now', 'n2', 520, 1, 'min="0"')}${field('Same-store growth it reports, %', 'g', 4, 0.5)}</div>
<div class="panel" data-out aria-live="polite"></div></form>
<h2 id="read">Eleven questions for the annual report</h2>
<p>No computer can answer these for you. Each takes a few minutes with the report open. “Yes” is the good answer every time.</p>
<form data-save="eg-schilit" data-title="Accounting signs: my reading of the report" data-score="signs" autocomplete="off"><div class="controls"><label>Company <input type="text" name="Company" maxlength="40" value="${e(raw)}" placeholder="Name or ticker"></label></div>${QS.map((q) => ask(q)).join('')}<section class="panel" id="verdict" aria-live="polite"><h3>Where you stand</h3><p data-verdict>Answer the questions and the result appears here.</p><ul data-reasons></ul></section>${saveBar}</form>
<h2 id="cases">What it looked like in the numbers</h2>
<div class="table-wrap"><table class="playbook"><thead><tr><th>Company</th><th>Accounts, then reason</th></tr></thead><tbody>${CASES.map((c) => `<tr><th scope="row">${c[0]}</th><td>${c[1]}.<div class="muted">${c[2]}.</div></td></tr>`).join('')}</tbody></table></div>
<p>Most of them were praised by analysts at the time. The figures were in the reports for anyone who compared two years.</p>
<h2 id="after">When a company says it found a mistake</h2>
<p>The first announcement is usually calm: a few errors, nothing large, an inquiry is under way. Here is how it went on.</p>
<div class="table-wrap"><table class="playbook tw-4"><thead><tr><th>Company</th><th>First figure</th><th>Final figure</th><th>The stock</th></tr></thead><tbody>
<tr><th scope="row">Hertz, 2014</th><td data-l="First figure">$28 million</td><td data-l="Final figure">$349 million, 13 months later</td><td data-l="The stock">Down almost 75% from its peak</td></tr>
<tr><th scope="row">Toshiba, 2015</th><td data-l="First figure">$1.2 billion</td><td data-l="Final figure">$1.9 billion, two months later</td><td data-l="The stock">Down 5% on the first news, and 60% by December</td></tr>
</tbody></table></div>
<p>Both had been hiding a business in trouble, and that part was not fixed by correcting the accounts. So ask what the wrong numbers were covering up, and wait until you can see the right ones.</p>
<p>Valeant shows what guessing costs. The stock fell from $263 to $94 in less than three months of 2015, and many people bought because it looked cheap. By April 2017 it was at $8.51. They had lost another 91%.</p>
<h2 id="adjusted">When “adjusted” profit leaves out the bills</h2>
<p>“Adjusted” profit has no fixed meaning. Each company decides what to leave out. These are some of the boldest examples.</p>
<div class="table-wrap"><table class="playbook"><thead><tr><th>Company</th><th>Two answers to the same question</th></tr></thead><tbody>
<tr><th scope="row">Groupon, 2008 to 2010</th><td>It lost $423 million by the rules. By its own measure it made $63 million.<div class="muted">Left out: what it spent on online advertising. The SEC made it put that back.</div></td></tr>
<tr><th scope="row">WeWork, 2017</th><td>It lost $933 million by the rules. By its own measure it made $233 million.<div class="muted">Left out: sales, marketing and head-office costs.</div></td></tr>
<tr><th scope="row">Salesforce, ten years added up</th><td>It made $3.1 billion by the rules and $25.6 billion by its own measure.<div class="muted">Left out: mostly pay in the form of stock.</div></td></tr>
</tbody></table></div>
<p>WeWork went bankrupt in late 2023. Salesforce is a healthy company, and what it does is common and legal. The question to ask is simple. Would the business still run if it stopped paying for this? If not, it is a cost. And if a “one-time” cost comes back every year, it is a cost too: 68 companies in the S&amp;P 500 booked a restructuring charge every year from 2013 to 2022.</p>
<p class="note">Figures in this section are from Jason Zweig’s commentary in The Intelligent Investor, third edition (2024). See also <a href="/analysis/graham-reading-company-earnings">how Benjamin Graham read an earnings report</a>.</p>
${faqHtml(faq)}
<h2>Source and limits of this page</h2>
<p class="note">Based on Financial Shenanigans, 4th edition, by Howard Schilit, Jeremy Perler and Yoni Engelhart (McGraw-Hill, 2018), in our own words. Company figures come from annual reports filed with the SEC in XBRL${L.built ? `, last built ${e(L.built)}` : ''}, and compare year-ends only. Tags change between years, takeovers distort comparisons and our software can misread a filing, so check the original before you draw a conclusion. Nothing here says or suggests that a company has done something wrong. We are not affiliated with or endorsed by the authors or the publisher. Not investment advice.</p>`;
  return bookPage(url, {
    slug: 'schilit-red-flags', who: 'Howard Schilit', name: 'Accounting signs', title: 'Accounting Red Flags Checker: 8 Signs in Any Company’s Filings',
    description: `Type a ticker to check eight accounting signs from Financial Shenanigans against SEC filings: receivables, inventory, late bills, cash behind profit and more. Shows how common each sign is among ${n0(F.n)} US companies.`,
    body, faq,
  });
}
