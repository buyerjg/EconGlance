// /playbooks/dorsey-10-minute-test — Pat Dorsey (Morningstar, 2004): nine quick questions, moat numbers, red flags, margin of safety.
import { rpc, escapeHtml as e } from './_lib.js';
import { has, p0, p1, sg, usd, mil, n0, num, pill, loadBooks, wanted, pick, nameLink, coCell, tickerForm, missing, unavailable, years, bookPage, faqHtml, source, secNote } from './_books.js';
import { loadRow, loadLists } from './_quality.js';
import { peerGroup, peerFigures, groupName, isMoney, beats, show, NAMES, PLAIN, BANK } from './_peers.js';
import { COVER, carries, debtWords, money, SRC, twins, testShort } from './_modern.js';

const PATH = '/playbooks/dorsey-10-minute-test';
const BOOK = '<a href="https://www.wiley.com/en-us/The+Five+Rules+for+Successful+Stock+Investing%3A+Morningstar%27s+Guide+to+Building+Wealth+and+Winning+in+the+Market-p-9780471686170" rel="noopener">The Five Rules for Successful Stock Investing</a>, by Pat Dorsey (Morningstar / Wiley, 2004)';
const share = (a, b) => (b ? a / b : null);

// true = pass, false = fail, null = no data. `soft` marks a miss that he would look into rather than reject.
export function dorseyTest(r) {
  const cap = r.px ? r.px * r.sh : null, de = has(r.ltd) && r.eq > 0 ? r.ltd / r.eq : null, roe = share(r.fin ? r.roe12 : r.roe10, r.roe_y);
  const t = {
    size: r.n >= 5 && (cap === null || cap >= 300),
    profit: r.op_y ? r.op_n > 0 : r.loss < r.n,
    cash: r.cfo_y >= 5 ? r.cfo_n / r.cfo_y >= 0.9 : null,
    roe: r.roe_y >= 5 ? roe >= 0.8 && (r.fin || r.lev <= 4) : r.eq <= 0 ? false : null,
    steady: r.n >= 6 ? r.eg > 0 && r.edrop <= 1 && r.edown <= (r.n - 1) / 3 : null,
    sheet: r.fin ? null : r.eq <= 0 ? false : has(r.lev) ? r.lev <= 4 && (de === null || de <= 1) : null,
    fcf: r.fin || !has(r.fm) ? null : r.fm >= 5,
    shares: has(r.shc3) ? r.shc3 <= 6.1 : null,
  };
  // Today's version of three of them: debt judged by profit and cash instead of equity, profit on assets where buybacks have eaten the equity, and stock pay counted as a cost.
  const bent = !r.fin && (r.eq <= 0 || r.lev > 4), now = { ...t,
    roe: bent && r.roa_y >= 5 ? r.roa6 / r.roa_y >= 0.8 : t.roe,
    sheet: r.fin ? null : carries({ cov: r.m_cov, nd: r.m_nd, fcf3: r.m_fcf3, known: r.m_known }),
    fcf: r.fin || !has(r.m_fms) ? null : r.m_fms >= 5 };
  const soft = { roe: t.roe === false && roe >= 0.8, fcf: t.fcf === false && (r.fm > 0 || roe >= 0.8) };
  const vals = Object.values(t);
  return { t, soft, de, cap, passed: vals.filter((v) => v === true).length, failed: vals.filter((v) => v === false).length, all: vals.every((v) => v === true), now, bent, allNow: Object.values(now).every((v) => v === true) };
}
const moatOf = (r) => [[r.fm5, r.fm_y], [r.nm15, r.nm_y], [r.roe15, r.roe_y], [r.roa6, r.roa_y]];
// Free cash flow against the cost of the whole company: shares at market plus long-term debt minus cash.
const cashReturn = (r) => { if (!r.px || r.fin || !has(r.fcfs)) return null; const ev = r.px * r.sh + (r.ltd || 0) - (r.cash || 0) - (r.secs || 0); return ev > 0 ? ((r.fcfs * r.sh) / ev) * 100 : null; };

// What to look for by industry, from chapters 14 to 26 of the book. The last item names the groups in _peers.js whose middle company is shown next to it.
const INDUSTRY = [
  ['Banks', 'Equity of 8–9% of assets, a return on assets of 1.2% to 1.4%, and a steady return on equity in the mid to high teens. Costs under about 55% of revenue. A lender that grows much faster than its rivals is a warning. Compare the price with book value: a sound bank below twice book is worth a look.', ['m0'], ['roa', 'eqa', 'roe']],
  ['Insurers', 'Car and home insurers with a return on equity above 15% year after year. If claims and costs stay above 105% of premiums, something is wrong. Be wary of any insurer that grows much faster than the rest, because cheap policies are easy to sell.', ['m4'], ['roe', 'roa']],
  ['Asset managers', 'Operating margins of 30–40% are normal, since twice the money does not need twice the people. Look for new money coming in, in bad markets too, and for money that stays, such as retirement accounts.', ['m2'], ['roe']],
  ['Health insurers', 'Medical bills of about 84–85% of premiums. Plans in which the employer carries the risk are safer than those in which the insurer does.', ['m3'], ['om', 'debt']],
  ['Drug makers', 'The large ones keep 25–35% of sales as operating profit. Look for patents with years left and many drugs in late trials. A drug can lose 80% of its sales within six months of its patent ending, so if one drug brings in much of the money, demand a bigger discount.', ['i12'], ['om', 'fm']],
  ['Medical devices', 'Surgeons train on one maker’s tools and rarely switch. One of his favorite places to look.', ['i25'], ['om', 'fm']],
  ['Stores', 'A formula that works in new places. New stores flatter same-store sales for two or three years. Goods should sell faster, not pile up, and strong chains make suppliers wait for their money. Rent is debt too: next year’s lease payments times eight is a rough guide.', ['i35'], ['om', 'turn']],
  ['Restaurants', 'Most new chains fail before they are national. Profit from old restaurants should pay for the new ones. The best become cash machines once they stop growing.', ['i34'], ['om', 'fm']],
  ['Business services', 'Payroll, payments and credit records are among the best businesses: contracts of 5 to 10 years, and free cash flow in the mid-teens of sales. Consultants and staffing firms are weaker, because clients cut them first.', ['i38'], ['om', 'fm']],
  ['Airlines', 'US airlines lost $11 billion between 1978 and 2002, and 125 of them went bankrupt. Only the lowest-cost airline did well for long.', ['i28'], ['om', 'fm']],
  ['Software', 'Customers who would lose months by switching, sales growing by 10% a year or more in normal times, and growing payments in advance. Bills that take longer to collect are often the first sign of weak demand.', ['i37'], ['om', 'fm']],
  ['Hardware and chips', 'Better technology is not lasting protection. Inventories that grow faster than sales for several quarters are the warning sign. Expect booms and busts.', ['i20', 'i19'], ['om', 'fm']],
  ['Media', 'Free cash flow of 8–10% of sales. Subscriptions beat hits. Do not buy a company for one successful film or show.', ['i11'], ['om', 'fm']],
  ['Telecom', 'His team found no company with a wide moat here. If you must, ask for an operating margin of 20–30% and debt of no more than about three times yearly profit before interest, tax and depreciation.', ['i30'], ['om', 'debt']],
  ['Consumer brands', 'The top share in its category, brands it keeps advertising instead of putting on sale, and plenty of free cash flow that reaches the owners.', ['i6'], ['om', 'fm']],
  ['Factories and materials', 'The lowest-cost producer with little debt. Yearly sales at least equal to total assets. Debt above 40% of assets adds risk, and above 70% is a bad sign.', ['i18', 'i16', 'i13'], ['turn', 'debt']],
  ['Oil and gas', 'Profits even in years when prices slump, debt below equity, and more oil found than pumped. Companies that only drill for others have rarely earned a fair return.', ['i2', 'i3'], ['om', 'debt']],
  ['Utilities', 'He is careful here: rules cap what they earn. A dividend taking more than about 90% of profit may not last, and most of them carry a lot of debt.', ['i31'], ['om', 'debt']],
];

export async function dorseyPage(env, url) {
  const raw = wanted(url), [L, lists, Q, obs] = await Promise.all([loadBooks(env).catch(() => null), loadLists(env).catch(() => null), raw ? loadRow(env, raw).catch(() => null) : null, rpc(env, 'tt_obs', { p_ids: ['DGS10'], p_start: new Date(Date.now() - 40 * 864e5).toISOString().slice(0, 10), p_monthly: false }).catch(() => ({}))]);
  if (!L) return unavailable('The Dorsey 10-minute test');
  const bond = obs && obs.DGS10 && obs.DGS10.length ? +obs.DGS10[obs.DGS10.length - 1][1] : null;
  const P = lists && lists.peers, best = [], fresh = [], cnt = {}, cntNow = {};
  let moats = 0;
  for (const r of L.rows) {
    const x = dorseyTest(r);
    for (const k in x.t) { if (x.t[k] === true) cnt[k] = (cnt[k] || 0) + 1; if (x.now[k] === true) cntNow[k] = (cntNow[k] || 0) + 1; }
    const m = moatOf(r).every(([a, b]) => b >= 8 && a / b >= 0.8);
    if (m) moats++;
    if (x.all) best.push([r, cashReturn(r), m]);
    if (x.allNow) fresh.push([r, cashReturn(r), x.all]);
  }
  best.sort((a, b) => (b[1] ?? -1) - (a[1] ?? -1));
  const added = fresh.filter((x) => !x[2]).sort((a, b) => (b[1] ?? -1) - (a[1] ?? -1)), dropped = best.filter(([r]) => !fresh.some(([q]) => q === r)).sort((a, b) => b[0].rev - a[0].rev);
  const owing = L.rows.filter((r) => !r.fin && r.eq <= 0), pays = L.rows.filter((r) => !r.fin && r.m_fcf3 > 0), heavy = pays.filter((r) => r.m_sbc3 > 0.25 * r.m_fcf3);
  const of = (v) => `<strong>${n0(v || 0)}</strong> of ${n0(L.rows.length)} pass`, tick = (xs) => xs.map(([r]) => `<a href="${PATH}?t=${encodeURIComponent(r.ticker)}#result">${e(r.ticker)}</a>`).join(', ');
  const changes = [
    { q: 'Is the balance sheet clean?', was: 'Assets of no more than four times equity, and no more long-term debt than equity.', wasN: of(cnt.sheet),
      now: `Over up to seven years, profit after tax covers interest and a third of the rent at least ${COVER} times, and four years of free cash flow would repay any long-term debt left after cash.`, nowN: of(cntNow.sheet),
      why: `Equity used to be a fair picture of what the owners had put in. Buybacks have changed that. A company that buys its shares above book value shrinks its own equity, which is one reason Warren Buffett stopped judging Berkshire by book value (${SRC.book2018}). On paper, ${n0(owing.length)} of the companies here now owe more than everything they own is worth, and some of them are very profitable. So we ask what a lender asks: do profit and cash cover the debt? The ${COVER} comes from <a href="/playbooks/graham-stock-screen#tests">Benjamin Graham’s bond tests</a>, and the four years are ours. In ${SRC.proof} of US companies from 2015 on, 9% of those that passed only the new rule had a losing year within three years. For those that passed only the old one it was 43%.` },
    { q: 'Is return on equity above 10%?', was: '10% or more in at least four years out of five, with assets of no more than four times equity.', wasN: of(cnt.roe),
      now: 'The same. But if equity is negative, or assets are more than four times equity, we look at profit on all assets instead: 6% or more in at least four years out of five.', nowN: of(cntNow.roe),
      why: 'The same problem again. Divide by a very small equity and any profit looks wonderful, and with negative equity there is no answer at all. Dorsey gives the replacement himself: a return on assets of 6% is one of his signs of a moat.' },
    { q: 'Is there free cash flow?', was: '5% of sales or more in a typical year.', wasN: of(cnt.fcf), now: '5% of sales or more, after taking off the shares the company hands to its staff.', nowN: of(cntNow.fcf),
      why: `When the book came out, most stock options did not appear as a cost at all. Rules that took effect in 2005 and 2006 put them into profit (${SRC.stockpay}). Cash flow still leaves them out, because no cash changes hands on the day. The owners pay later, when the company buys shares to make up for the new ones. At ${n0(heavy.length)} of the ${n0(pays.length)} companies here with free cash flow, stock pay is worth more than a quarter of it.` },
  ];
  const amd = L.rows.find((r) => r.ticker === 'AMD');
  const old = L.rows.filter((r) => !r.fin && r.roa_y >= 8), then = old.filter((r) => WIDE.includes(r.ticker)), kept = then.filter(strong), pct = (a, b) => Math.round((100 * a) / b);
  let result = '';
  if (raw) { const r = pick(L, raw); result = r ? company(r, bond, L, peersOf(Q && Q.r, P)) : missing(raw); }
  const T = [
    ['size', 'Is it big and established enough?', 'He skips tiny companies, those that do not file with the SEC and most new listings. Spinoffs are an exception. We ask for five years of filings and a market value of $300 million.'],
    ['profit', 'Has it ever made an operating profit?', 'Companies still losing money often sound the most exciting, and more often than not they end badly for shareholders.'],
    ['cash', 'Does the business bring in cash every year?', 'Without it, a company has to keep borrowing or selling shares. We allow one bad year in ten.'],
    ['roe', 'Is return on equity above 10% in at least four years out of five?', '12% for banks and other financial companies. High debt can fake this number, so we also check that assets are no more than four times equity.'],
    ['steady', 'Do earnings grow fairly steadily?', 'If profits jump around, either the industry is rough or rivals are winning. We allow one deep drop, and falling earnings in no more than a third of years.'],
    ['sheet', 'Is the balance sheet clean?', 'Above four times equity in assets, or more long-term debt than equity, ask whether the business is stable, whether debt is falling and whether you understand it.'],
    ['fcf', 'Is there free cash flow?', '5% of sales is good. Less can be fine for a company with a high return on equity that is spending on growth.'],
    [null, 'How many “one-time” charges are there?', 'We cannot test this from data. Read the income statement for the past five years. If special charges show up again and again, they are not special.'],
    ['shares', 'Is the share count stable?', 'More than about 2% a year means your slice keeps shrinking.'],
  ];
  const faq = [
    ['What is Pat Dorsey’s 10-minute test?', 'Nine quick questions from his 2004 book for Morningstar. They are meant to throw out at least half of the stocks you come across, so that you can spend your time on the rest. Passing is a reason to start reading, not to buy.'],
    ['What are the five rules?', 'Do your homework. Find companies with an economic moat. Insist on a margin of safety. Hold for the long haul. Know when to sell.'],
    ['What is an economic moat?', 'Whatever keeps rivals from taking a company’s profits. He lists five kinds: a better product, a trusted brand, lower costs, customers who find it hard to leave, and rivals who find it hard to enter.'],
    ['How big should the margin of safety be?', 'In the book Morningstar used 20% below its estimate for very stable companies with a strong moat, 30–40% for most, and up to 60% for risky companies without one.'],
    ['When does he say to sell?', 'Not because the price has moved. Ask whether you made a mistake, whether the business has got worse, whether the price is far above what it is worth, whether you have a better use for the money, and whether it has grown past 10–15% of your portfolio.'],
  ];
  const body = `<h1>The Dorsey 10-minute test: is this stock worth your time?</h1>
<p class="lede">Pat Dorsey ran stock research at Morningstar. With thousands of stocks to choose from, he used nine quick questions to decide which ones deserved a closer look. We run eight of them on SEC filings. The ninth is yours.</p>
${tickerForm(PATH, raw, 'Test a stock', 'Run the test', 'MSFT')}
${result}
<h2 id="questions">The nine questions</h2>
<div class="table-wrap"><table class="playbook"><thead><tr><th>Question</th><th class="num">Companies that pass</th></tr></thead><tbody>${T.map(([k, q, w], i) => `<tr><th scope="row">${i + 1}. ${e(q)}<div class="muted small">${e(w)}</div></th><td class="num">${k ? `<strong>${n0(cnt[k] || 0)}</strong><div class="muted small">of ${n0(L.rows.length)}</div>` : 'Yours to check'}</td></tr>`).join('')}</tbody></table></div>
<h2 id="now">Three questions we updated, and why</h2>
<p>The book is from 2004, and most of its questions have not aged. Three of its yardsticks have. Here they are next to a version for today.</p>
${twins(changes, 'Dorsey, 2004')}
<p>With these three changes, ${n0(fresh.length)} companies pass all eight tests instead of ${n0(best.length)}.${added.length ? ` New on the list: ${tick(added.slice(0, 40))}${added.length > 40 ? ` and ${added.length - 40} more` : ''}.` : ''}${dropped.length ? ` No longer on it, usually because of debt or stock pay: ${tick(dropped.slice(0, 20))}${dropped.length > 20 ? ` and ${dropped.length - 20} more` : ''}.` : ''}</p>
<p class="note">${testShort}</p>
<h2 id="list">Companies that pass all eight as he wrote them</h2>
<p>${best.length} companies pass everything we can test. They are listed by cash return: free cash flow divided by what it would cost to buy the whole company, debt included. ${bond ? `A 10-year Treasury pays ${bond.toFixed(2)}%, without the risk but without the growth.` : ''}</p>
<div class="table-wrap"><table><thead><tr><th>Company</th><th class="num">Return on equity</th><th class="num">Free cash flow, % of sales</th><th class="num">Earnings growth</th><th class="num">Cash return</th><th>Moat numbers</th></tr></thead><tbody>${best.slice(0, 60).map(([r, c, m]) => `<tr>${coCell(r, PATH)}${[p0(r.roe), p0(r.fm), sg(r.eg), `<strong>${p1(c)}</strong>`].map(num).join('')}<td>${m ? 'All four' : ''}</td></tr>`).join('')}</tbody></table></div>
<p class="note">${best.length > 60 ? 'Showing the first 60. ' : ''}“All four” means the company also met his four signs of a moat in at least 80% of years: free cash flow of 5% of sales, a net margin of 15%, a return on equity of 15% and a return on assets of 6%. ${moats} companies do. Financial companies cannot appear here because two tests do not fit them.</p>
<h2 id="moat">Where does the moat come from?</h2>
<p>High profits attract rivals. If you cannot say what stops them, assume nothing does. Keep asking why.</p>
<div class="table-wrap"><table class="playbook"><thead><tr><th>Kind</th><th>How to spot it</th><th>How long it tends to last</th></tr></thead><tbody>
<tr><th scope="row">A better product</th><td>Customers pay more because it does more</td><td>Often short. Someone builds a better one</td></tr>
<tr><th scope="row">A trusted brand</th><td>People pay more for the same thing because of the name</td><td>Years to generations, if it keeps earning its cost</td></tr>
<tr><th scope="row">Lower costs</th><td>It sells for less and still profits, from size or a smarter process</td><td>Long, when size feeds on itself</td></tr>
<tr><th scope="row">Customers locked in</th><td>Leaving takes training, risk or months of work for a small gain</td><td>Long. The easiest kind to miss from outside</td></tr>
<tr><th scope="row">Rivals locked out</th><td>A license, a patent, or a network that is more useful the more people use it</td><td>Networks can last. Patents expire and licenses can be changed</td></tr>
</tbody></table></div>
<h2 id="margin">What should you pay?</h2>
<p>Work out what the company is worth first, for example with the <a href="/playbooks/damodaran-value-calculator">value calculator</a>. Then leave room for being wrong.</p>
<form data-tool="margin" class="controls"><label>My estimate of its worth $ a share <input type="number" name="v" min="0" step="0.01" value="100"></label><label>What kind of company? <select name="k"><option value="20">Very stable, strong moat</option><option value="35" selected>Most companies</option><option value="60">Risky, no moat</option></select></label></form><p data-out aria-live="polite" class="panel"></p>
<h2 id="after">If it passes: what to read, in order</h2>
<ol>
<li>Ten years of results. Note anything odd.</li>
<li>The latest annual report (10-K), front to back. Slow down for the business, competition, risks, legal matters and management’s own discussion.</li>
<li>The last two proxy statements (DEF 14A): how the bosses are paid, and who sits on the board.</li>
<li>The letters to shareholders from the past three years. Do they admit mistakes?</li>
<li>The last two quarterly reports, for anything new.</li>
<li>Then write the case against buying it. He skipped this once with a maker of film projectors whose customers were borrowing too much, and lost money.</li>
</ol>
<h2 id="mistakes">Seven mistakes he saw most</h2>
<ul>
<li><strong>Swinging for a home run.</strong> A stock that falls by half has to double to get back.</li>
<li><strong>Believing this time is different.</strong> It rarely is.</li>
<li><strong>Falling in love with a product.</strong> Ask whether you would buy the whole company.</li>
<li><strong>Panicking when prices fall.</strong> Funds nobody wanted did better than popular ones in nearly every three-year stretch Morningstar checked.</li>
<li><strong>Timing the market.</strong> Among thousands of funds, he had not found one that did it consistently.</li>
<li><strong>Ignoring the price.</strong> Hoping someone will pay more is not a plan.</li>
<li><strong>Looking only at earnings.</strong> If profit grows while cash from the business does not, find out why.</li>
</ul>
<h2 id="industry">What to look for by industry</h2>
<p>A good margin for a store would be a poor one for a software company. Nearly half of the book is about such differences. Here is what his analysts looked for, next to the company in the middle of that industry today.</p>
<div class="table-wrap"><table class="playbook tw-4 tw-3"><thead><tr><th>Industry</th><th>What they looked for</th><th>The middle company today</th></tr></thead><tbody>${INDUSTRY.map(([a, b, gs, ks]) => `<tr><th scope="row">${a}</th><td class="tw-full">${b}</td><td class="tw-full" data-l="The middle company today">${middle(P, gs, ks) || '—'}</td></tr>`).join('')}</tbody></table></div>
${P ? `<details class="more"><summary>All ${Object.keys(P).filter((k) => !isMoney(k)).length} industries: margins, sales and debt</summary><div class="table-wrap"><table class="playbook tw-4"><thead><tr><th>Industry</th><th>Operating profit</th><th>Free cash flow</th><th>Sales per $1 of assets</th><th>Debt, % of assets</th></tr></thead><tbody>${Object.keys(P).filter((k) => !isMoney(k)).sort((a, b) => (at(P, b, 'om') ?? -99) - (at(P, a, 'om') ?? -99)).map((k) => `<tr><th scope="row">${groupName(k)[0]}<div class="muted small">${P[k].n} companies</div></th>${['om', 'fm', 'turn', 'debt'].map((m) => `<td data-l="${{ om: 'Operating profit', fm: 'Free cash flow', turn: 'Sales per $1 of assets', debt: 'Debt, % of assets' }[m]}">${show(m, at(P, k, m))}</td>`).join('')}</tr>`).join('')}</tbody></table></div></details>
<p class="note">US companies with sales of $100 million or more, from their latest annual reports. Margins cover three years and are a share of sales. “Middle” means that half of the companies are above it and half below. Industries follow the codes in SEC filings, and groups of fewer than eight companies are left out.</p>` : ''}
${then.length > 30 ? `<h2 id="last">Do wide moats last?</h2>
<p>The book ends with a list of 96 companies that Morningstar gave a wide moat in 2003. A wide moat was supposed to hold for many years, so we looked them up.</p>
<ul>
<li><strong>18 were bought or merged away</strong>, among them Gillette, Wrigley, Genentech, Anheuser-Busch and Walgreen. The government took over two more, Fannie Mae and Freddie Mac, in 2008.</li>
<li><strong>${kept.length} of the ${then.length} we can test still look special.</strong> They earned 6% or more on everything they own in at least eight of the last ten years. That is ${pct(kept.length, then.length)}%. Among all companies outside finance, ${pct(old.filter(strong).length, old.length)}% manage it.</li>
<li><strong>The others slipped.</strong> Intel, IBM, Pitney Bowes, Medtronic and Harley-Davidson no longer pass. Most of them are still in business, and some still have a strong brand.</li>
</ul>
<p>So the list was good, about ${(kept.length / then.length / (old.filter(strong).length / old.length)).toFixed(1)} times as good as chance, and still wrong about nearly half of the names. A moat is a reason to look again every year. It is not a reason to stop looking.</p>
<p class="note">Banks, insurers and other financial companies are left out of the count, and so are foreign companies and those with fewer than eight years of figures. The list is in the appendix of the book.</p>
` : ''}<h2 id="limits">How the book has aged</h2>
<ul>
${amd && amd.px ? `<li><strong>The test will reject some winners.</strong> The book walks through AMD in 2003, at $12 a share, finds weak profits and heavy debt, and passes. In the third quarter of 2026 it traded around ${usd(amd.px)}. The reasoning was sound for what was known. Turnarounds do not pass tests like this.</li>` : ''}
<li><strong>Some yardsticks no longer fit.</strong> Buybacks and stock pay have changed what equity and cash flow tell you. See <a href="#now">what we updated and why</a>.</li>
</ul>
${faqHtml(faq)}
${source(BOOK, `The questions, the 4-in-5-years rule and the moat numbers are his. Where he gave no number, such as for size and steadiness, the cut-off is ours. The industry notes shorten chapters written by Morningstar analysts in 2003. ${secNote(L)}`)}`;
  return bookPage(url, { slug: 'dorsey-10-minute-test', who: 'Pat Dorsey', name: 'Dorsey 10-minute test',
    title: 'Pat Dorsey’s 10-Minute Test: Check Any US Stock',
    description: `Nine quick questions from Morningstar’s Pat Dorsey, run on SEC filings for any US company. See which ${best.length} companies pass, whether the numbers point to an economic moat, and how much to pay.`,
    body, faq });
}

// The companies the book gives a wide moat (appendix, 96 names) that still file reports we can read. Financial companies are left out.
const WIDE = 'ABT AMGN BSX BMY LLY BIIB JNJ MDT MRK PFE SYK UNH ZBH HRB HD LOW SYY WMT EBAY ADP CTAS EFX EXPD FISV MCO PAYX UPS MRSH ADBE ADSK INTU MSFT AMAT CSCO DELL IBM INTC QCOM CMCSA WLY SPGI GHC MO KO CL HOG PEP PG MMM GD GNTX PBI RTX KMI'.split(' ');
const strong = (r) => r.roa6 / r.roa_y >= 0.8; // 6% or more on all assets in at least eight years out of ten
const at = (P, k, m) => (P && P[k] && P[k][m] ? P[k][m][4] : null);
const middle = (P, gs, ks) => gs.filter((g) => P && P[g]).map((g) => `${gs.length > 1 ? `${groupName(g)[0]}: ` : ''}${ks.filter((k) => has(at(P, g, k))).map((k) => `${WORD[k]} ${show(k, at(P, g, k))}`).join(', ')}`).join('<br>');
const WORD = { om: 'operating margin', fm: 'free cash flow', turn: 'sales per $1 of assets', debt: 'debt', roe: 'return on equity', roa: 'return on assets', eqa: 'equity' };
function peersOf(q, P) { // table: this company next to its industry
  const k = q && P ? peerGroup(q) : null, g = k && P[k];
  if (!g) return '';
  const f = peerFigures(q), ks = (isMoney(k) ? BANK : PLAIN).filter((m) => has(f[m]) && g[m]);
  if (!ks.length) return '';
  return `<h3>How does it compare with its industry?</h3>
<div class="table-wrap"><table class="playbook tw-4 tw-3"><thead><tr><th>${e(q.t)} among ${g.n} ${groupName(k)[1]}</th><th>${e(q.t)}</th><th>Middle of the group</th></tr></thead><tbody>${ks.map((m) => { const b = beats(m, f[m], g[m]); return `<tr><th scope="row">${NAMES[m]}<div class="muted small">${b >= 9 ? 'Among the best tenth' : b <= 0 ? 'Among the weakest tenth' : `Better than ${b} in 10`}</div></th><td data-l="${e(q.t)}">${show(m, f[m])}</td><td data-l="Middle">${show(m, g[m][4])}</td></tr>`; }).join('')}</tbody></table></div>`;
}
function company(r, bond, L, rivals = '') {
  const x = dorseyTest(r), c = cashReturn(r);
  const also = r.fin ? {} : { sheet: debtWords({ cov: r.m_cov, nd: r.m_nd, fcf3: r.m_fcf3, known: r.m_known }, money), fcf: has(r.m_fms) ? `${p1(r.m_fms)} after stock pay` : 'No data', ...(x.bent ? { roe: r.roa_y ? `6% on assets in ${r.roa6} of ${r.roa_y} years` : 'No data' } : {}) };
  const line = (k, q, got) => `<tr><th scope="row">${q}</th><td class="tw-full">${got}</td><td data-l="As written">${x.soft[k] ? '<span class="pill flat">Look closer</span>' : pill(x.t[k])}</td><td data-l="Today’s version">${also[k] ? `${pill(x.now[k])}<div class="muted small">${also[k]}</div>` : x.soft[k] ? '<span class="pill flat">Look closer</span>' : pill(x.t[k])}</td></tr>`;
  const mrow = (q, a, b, typ) => `<tr><th scope="row">${q}</th><td>${b ? `${a} of ${b} years` : 'No data'}${has(typ) ? `; ${p1(typ)} in a typical year` : ''}</td></tr>`;
  const flags = [
    has(r.rec) && has(r.rg1) && r.rec > r.rg1 + 10 && r.rec > 10 ? `Customers owe it ${sg(r.rec)} more than a year ago while sales changed ${sg(r.rg1)}. It may be selling on easier terms.` : '',
    has(r.inv) && has(r.rg1) && r.inv > r.rg1 + 10 && r.inv > 10 ? `Inventories changed ${sg(r.inv)} while sales changed ${sg(r.rg1)}. Goods may be piling up.` : '',
    has(r.cfo3) && has(r.ni3) && r.ni3 > 10 && r.cfo3 < 0 ? `Over three years profit rose ${p0(r.ni3)} but cash from the business fell ${p0(-r.cfo3)}. This is the first warning sign on his list.` : '',
    r.n >= 6 && has(r.eg) && has(r.rg) && r.eg > r.rg + 5 ? `Earnings per share grew ${p0(r.eg)} a year on sales growth of ${p0(r.rg)}. Find out how much came from buybacks, tax or cost cuts, which run out.` : '',
    r.roe > 40 ? 'Return on equity above 40% usually means buybacks or write-offs have shrunk the equity, so do not read much into it.' : '',
  ].filter(Boolean);
  return `<div class="panel" id="result"><h2>${nameLink(r)}</h2>
<p><strong>Passes ${x.passed} of the 8 tests we can run${x.failed ? ` and misses ${x.failed}` : ''}.</strong>${r.fin ? '' : ` In today’s version it passes ${Object.values(x.now).filter((v) => v === true).length}.`}${r.fin ? ' It looks like a bank, insurer or property company, so the debt and free-cash tests do not apply.' : ''}</p>
<div class="table-wrap"><table class="playbook tw-4"><thead><tr><th>Test</th><th>${e(r.ticker)}</th><th>As written</th><th>Today’s version</th></tr></thead><tbody>
${line('size', '1. Established', `${years(r)} of filings${x.cap ? `, worth about ${mil(x.cap)}` : ''}`)}
${line('profit', '2. Has made an operating profit', r.op_y ? `In ${r.op_n} of ${r.op_y} years` : `Net profit in ${r.n - r.loss} of ${r.n} years`)}
${line('cash', '3. Cash from the business', r.cfo_y ? `Positive in ${r.cfo_n} of ${r.cfo_y} years` : 'No data')}
${line('roe', `4. Return on equity of ${r.fin ? 12 : 10}% or more`, r.roe_y ? `In ${r.fin ? r.roe12 : r.roe10} of ${r.roe_y} years; ${p0(r.roe)} in a typical year${has(r.lev) ? `, with assets ${r.lev.toFixed(1)} times equity` : ''}` : 'No usable equity figure')}
${line('steady', '5. Steady earnings growth', `${has(r.eg) ? `${sg(r.eg, 1)} a year; ` : ''}earnings fell in ${r.edown} of ${r.n - 1} years`)}
${line('sheet', '6. Clean balance sheet', r.fin ? 'Not comparable' : r.eq <= 0 ? 'Equity is negative' : `${has(r.lev) ? `Assets ${r.lev.toFixed(1)} times equity` : ''}${x.de !== null ? `; long-term debt ${x.de.toFixed(1)} times equity` : ''}`)}
${line('fcf', '7. Free cash flow', has(r.fm) ? `${p1(r.fm)} of sales in a typical year` : 'No data')}
<tr><th scope="row">8. “One-time” charges</th><td class="tw-full">Read the last five income statements</td><td data-l="As written"><span class="pill flat">Yours</span></td><td data-l="Today’s version"><span class="pill flat">Yours</span></td></tr>
${line('shares', '9. Share count', has(r.shc3) ? `${sg(r.shc3, 1)} in three years` : 'No data')}
</tbody></table></div>
<h3>Do the numbers point to a moat?</h3>
<div class="table-wrap"><table class="playbook"><tbody>
${mrow('Free cash flow of 5% of sales', r.fm5, r.fm_y, r.fm)}${mrow('Net margin of 15%', r.nm15, r.nm_y, r.nm)}${mrow('Return on equity of 15%', r.roe15, r.roe_y, r.roe)}${mrow('Return on assets of 6%', r.roa6, r.roa_y, r.roa)}
</tbody></table></div>
<p class="note">Consistency counts more than any single figure. These are rules of thumb, so compare with rivals in the same industry${rivals ? ':' : '.'}</p>
${rivals}
${flags.length ? `<h3>Look into this</h3><ul>${flags.map((f) => `<li>${e(f)}</li>`).join('')}</ul>` : '<p>None of the warning signs we can measure is flashing.</p>'}
${has(c) ? `<p><strong>Cash return: ${p1(c)}</strong> at ${usd(r.px)} a share (${e(L.period)})${bond ? `, against ${bond.toFixed(2)}% on a 10-year Treasury` : ''}. ${c < 0 ? 'It is spending more cash than it brings in.' : 'A company whose cash is growing can be worth buying at a lower figure than a bond pays; one that is not growing should pay you clearly more.'}</p>` : ''}</div>`;
}
