// /playbooks/buffett-stock-test — Robert Hagstrom's twelve questions: six answered from ten years of SEC filings, six for the reader,
// plus the owner-earnings value (public/books.js, "owner") and what Buffett paid for stocks he bought. Data: functions/_quality.js.
import { companyName } from './_fin.js';
import { escapeHtml as e } from './_lib.js';
import { has, p0, p1, sg, usd, short, day, n0, num, pill, bookPage, faqHtml, field, ask, saveBar, wanted, nameLink, tickerForm, missing, unavailable } from './_books.js';
import { loadRow, loadLists, buffettTests, clues, magic, last, yearsOf } from './_quality.js';

const PATH = '/playbooks/buffett-stock-test';
const QS = [
  ['q1', 'Can you explain how it makes money, in a few sentences?', 'Not the whole industry, just this company: who pays, for what, and why they keep paying.'],
  ['q2', 'Will people need this in ten years, with nothing close to replace it?', 'He called such a business a franchise. It is needed or wanted, has no close substitute and can raise its prices. Everything else is a commodity and competes on price.'],
  ['q3', 'Have managers used the cash well?', 'If the business earns high returns, reinvest. If it does not, pay the money out or buy back shares below their value. Buying other companies to keep growing is the usual mistake.'],
  ['q4', 'Do they tell owners the bad news too?', 'Read the last three letters to shareholders. Look for a mistake admitted in plain words.'],
  ['q5', 'Do they resist copying everyone else?', 'He called the urge to do what rivals do the institutional imperative: projects appear to use up the cash, and the staff finds numbers to support whatever the boss wants.'],
  ['q6', 'Is the price well below what you think it is worth?', 'Use the calculator above. If you need optimistic growth to make it work, the answer is no.'],
];
const RULES = [
  ['steady', 'A profit every year', 'At least eight years of figures and no loss. He avoided turnarounds and companies that are changing what they do.'],
  ['roe', 'Return on equity of 15% or more', 'Average of the past five years. He watched this instead of earnings per share, which can grow just because the company keeps more money.'],
  ['debt', 'Little debt', 'It could be repaid from four years of profit. A good return should not need borrowing.'],
  ['margin', 'Margins that are good and holding', 'Net margin of 10% or more over five years, and the last three years no more than a tenth below the first three.'],
  ['owner', 'Growing owner earnings', 'Profit plus depreciation, minus what it spends on plant and equipment. The last three years against the first three.'],
  ['dollar', 'A dollar kept has become more than a dollar', 'Market value added over the years for each dollar of profit that was not paid out.'],
];
// [year, company, P/E, price of the business / operating profit, return on tangible capital after tax, what the record showed]
const PAID = [
  ['1973', 'Washington Post', '10.9', '5.3', '18%', 'Sales up ten years out of ten'],
  ['1985', 'Cap Cities', '14.4', '8.3', '26%', 'Near its high for the year. He did not care'],
  ['1988', 'Coca-Cola', '16.5', '11.9', '55%', 'Earnings per share up ten years out of ten'],
  ['1990', 'Wells Fargo', '5.3', '', '', 'Profit could have halved for good and the price was still fair'],
  ['2009', 'BNSF Railway', '20', '13', '8%', 'Low return, but new track earned 15% or more'],
  ['1989', 'USAir', '9', '', '5%', 'Earned less than it paid on its debt. He wrote off three quarters'],
  ['2011', 'IBM', '14.7', '', '36%', 'Earnings per share doubled while sales grew 1.6% a year. By 2018 he had sold it all'],
];

// A savings account also shows record profits every year if the interest stays in it. So: how much more does the company earn for each dollar it kept?
function keptLine(r) {
  const ni = r.ni.filter(has), sum = (v) => (v || []).filter(has).reduce((a, b) => a + b, 0), av = (v) => sum(v) / v.length, kept = sum(ni) - sum(r.div) - sum(r.bb); // after dividends and buybacks
  if (r.fin || ni.length < 8 || kept < 0.2 * sum(ni) || kept < 50) return '';
  const more = av(ni.slice(-3)) - av(ni.slice(0, 3)), c = (100 * more) / kept; // cents of yearly profit for each dollar kept
  return `<p><strong>What did the money it kept earn?</strong> After dividends and buybacks it held on to ${short(kept)} in ${ni.length} years. It now makes ${more >= 0 ? `${short(more)} a year more` : `${short(-more)} a year less`} than at the start, ${c > 0 ? `or ${c < 1 ? 'less than a cent' : `${c.toFixed(0)} cent${c.toFixed(0) === '1' ? '' : 's'}`} a year for each $1 kept` : 'so the kept dollars earned nothing extra'}. ${c < 4 ? 'A savings account at 4% would have done better.' : 'In a savings account at 4% it would be 4 cents.'} Buffett used this comparison because record profits prove little: money left in the bank earns a new record every year too.</p>\n`;
}

export async function buffettTest(env, url) {
  const raw = wanted(url);
  let L = null, X = null;
  try { [L, X] = await Promise.all([loadLists(env), raw ? loadRow(env, raw) : null]); } catch (err) { L = null; }
  if (!L || !L.buffett) return unavailable('The Buffett stock test');
  const B = L.buffett, when = L.period ? day(L.period) : 'the latest quarter-end';

  let check = '', calc = { oe: 828, g1: 12, g2: 5, k: 9, mv: 14800, sh: null, px: null };
  if (raw && !X) check = missing(raw);
  else if (raw) {
    const r = X.r, x = buffettTests(r), c = clues(r), m = magic(r), ys = yearsOf(r), n = x.n, mc = r.px > 0 ? r.px * r.sh : null, T = e(r.t);
    const got = {
      steady: x.losses ? `${x.losses} losing year${x.losses > 1 ? 's' : ''} in ${n}` : `No loss in ${n} years`,
      roe: has(x.roe) ? `${p0(x.roe)}${x.roe > 60 ? '. Buybacks have shrunk its equity, which pushes this up' : ''}` : x.eqNeg ? 'Equity is below zero, usually after years of buybacks' : 'Not enough data',
      debt: r.fin ? 'Not comparable for a bank, insurer or property company' : has(x.dy) ? `${x.dy.toFixed(1)} years of profit` : has(x.debt) ? 'No profit to repay it from' : 'Debt is not reported separately',
      margin: has(x.nm5) ? `${p1(x.nm5)} net. ${x.mk === 'op' ? 'Operating' : 'Net'} margin ${has(x.m0) && has(x.m1) ? `${p1(x.m0)} then, ${p1(x.m1)} now` : 'incomplete'}` : 'Not enough data',
      owner: has(x.oe0) && has(x.oe3) ? `${short(x.oe0)} then, ${short(x.oe3)} now` : 'Not enough data',
      dollar: has(x.ratio) ? `$${x.ratio >= 10 ? x.ratio.toFixed(0) : x.ratio.toFixed(2)} for each $1 kept${r.kept > 0 && r.kept < 0.1 * r.ni.reduce((a, v) => a + (v || 0), 0) ? '. It paid out nearly everything, so this says little' : ''}` : has(r.kept) && r.kept <= 0 ? 'It paid out more than it earned' : 'Not enough data',
    };
    const g = n >= 8 && r.rev[0] > 0 ? 100 * ((last(r.rev) / r.rev[0]) ** (1 / (n - 1)) - 1) : null;
    const slow = has(g) && g < 2 && has(x.og) && x.og > 5;
    if (last(x.oe) > 0) calc = { oe: Math.round(last(x.oe)), g1: Math.max(0, Math.min(10, Math.round(has(x.og) ? x.og : 5))), g2: 3, k: 10, mv: mc ? Math.round(mc) : '', sh: r.sh, px: r.px };
    const y5 = ys.slice(-5), at = (v) => v.slice(-5), oeRow = (label, v, b) => `<tr><th scope="row">${label}</th>${at(v).map((q) => num(b ? `<strong>${short(q)}</strong>` : short(q))).join('')}</tr>`;
    const clue = (name, v, like, ok) => (has(v) ? `<tr><th scope="row">${name}</th>${num(p0(v))}<td>${like}${ok === null ? '' : `<br>${pill(ok, 'Good sign', 'Weak sign')}`}</td></tr>` : '');
    const cl = [clue('Gross margin', c.gm, '40% or more', c.gm >= 40 ? true : c.gm <= 20 ? false : null), clue('Overhead, % of gross profit', c.sga, 'Under 30%, steady', c.sga < 30 ? true : c.sga > 80 ? false : null), clue('Research, % of gross profit', c.rnd, 'Little or none', null),
      clue('Depreciation, % of gross profit', c.da, 'The lower the better', null), clue('Interest, % of operating profit', c.int, 'Under 15%', c.int < 15 ? true : c.int > 40 ? false : null), clue('Net margin', c.nm, '20% or more', c.nm >= 20 ? true : c.nm < 10 ? false : null), clue('Plant spending, % of profit', c.cx, 'Under 25%; 50% is fine', c.cx <= 50 ? true : c.cx > 100 ? false : null)].join('');
    check = `<div class="panel" id="result"><h2>${nameLink({ ticker: r.t, name: r.name })}</h2>
<p><strong>Passes ${x.passed} of the 6 number tests.</strong>${slow ? ` One warning: sales grew only ${p1(g)} a year while owner earnings grew ${p1(x.og)}. Selling a division can do that, and so can cost cuts and buybacks. IBM looked like this when he bought it in 2011, and he sold a few years later.` : has(g) ? ` Sales grew ${p1(g)} a year over ${n - 1} years.` : ''}</p>
<div class="table-wrap"><table class="playbook"><thead><tr><th>Test</th><th>${T}</th><th>Result</th></tr></thead><tbody>${RULES.map(([k, name, how], i) => `<tr><th scope="row">${i + 1}. ${name}<div class="muted small">${how}</div></th><td>${got[k]}</td><td>${pill(x.t[k])}</td></tr>`).join('')}</tbody></table></div>
${keptLine(r)}<h3>Owner earnings, last five years</h3>
<div class="table-wrap"><table><thead><tr><th>Fiscal year</th>${y5.map((y) => `<th class="num">${y}</th>`).join('')}</tr></thead><tbody>${oeRow('Profit', r.ni)}${oeRow('Depreciation', r.da)}${oeRow('Plant spending', r.capex.map((v) => (has(v) ? -v : null)))}${oeRow('Owner earnings', x.oe, true)}</tbody></table></div>
${cl ? `<h3>Clues to a lasting advantage</h3>
<div class="table-wrap"><table class="playbook"><thead><tr><th>Average, up to 10 years</th><th class="num">${T}</th><th>Looked for</th></tr></thead><tbody>${cl}</tbody></table></div>
<p class="muted small">These yardsticks are from Mary Buffett and David Clark, who read them into his choices. He never published them. They favor makers of everyday brands: Apple’s gross margin was 33% in 2008, and it still became his largest holding.</p>` : ''}
${mc && m && has(m.roc) ? `<p>At ${usd(r.px)} (${e(when)}) you pay ${m.pe ? `${m.pe.toFixed(1)} times profit` : 'a price it has no profit to support'}${has(m.ey) && m.ey > 0 ? ` and ${(100 / m.ey).toFixed(1)} times operating profit for the whole business` : ''}. Compare that with <a href="#paid">what he paid</a>.</p>` : ''}
<p class="note">More on ${T}: <a href="/playbooks/greenwald-earnings-power-value?t=${encodeURIComponent(r.t)}#result">what it is worth without growth</a>, <a href="/playbooks/schilit-red-flags?t=${encodeURIComponent(r.t)}#result">accounting signs</a>, <a href="/playbooks/munger-stock-screen?t=${encodeURIComponent(r.t)}#result">Munger’s tests</a>.</p></div>`;
  }
  const form = `<form data-tool="owner"${calc.sh ? ` data-sh="${calc.sh}"` : ''}><div class="controls">${field('Owner earnings, $ million a year', 'oe', calc.oe, 1, 'min="0"')}${field('Growth, first 10 years, %', 'g1', calc.g1, 0.5)}${field('Growth after that, %', 'g2', calc.g2, 0.5)}${field('Return you want, %', 'k', calc.k, 0.5, 'min="1"')}${calc.sh ? field('Price today, $', 'px', calc.px || '', 0.01, 'min="0"') : field('Price of the company, $ million', 'mv', calc.mv, 1, 'min="0"')}</div>
${calc.sh ? '' : '<p class="quick-links">Try Coca-Cola in 1988 with growth of <button type="button" class="link-btn" data-owner="828|0|0|9|14800">0%</button> <button type="button" class="link-btn" data-owner="828|10|5|9|14800">10%</button> <button type="button" class="link-btn" data-owner="828|12|5|9|14800">12%</button> <button type="button" class="link-btn" data-owner="828|15|5|9|14800">15%</button></p>'}
<div class="panel" data-out aria-live="polite"></div></form>`;
  const of = (k) => `${n0(B.of[k][0])} of ${n0(B.of[k][1])}`;
  const faq = [
    ['Is this Warren Buffett’s own checklist?', 'No. He never published one. The twelve questions are Robert Hagstrom’s summary, first published in 1994 and drawn from Buffett’s letters and purchases. The cut-offs of 15%, 10% and four years are ours, chosen so that the ideas can be tested on public filings.'],
    ['What are owner earnings?', 'What an owner could take out in a year without hurting the business. Start with profit, add back depreciation and other costs that take no cash, and subtract what it must spend to keep its position. Companies do not report that last number, so we subtract everything they spend on plant and equipment. For a fast-growing company this is too harsh.'],
    ['Which discount rate did Buffett use?', 'He pointed to the long-term Treasury yield as his yardstick and wanted a big margin of safety on top. Hagstrom now uses 10%, which is about what stocks have returned over the long run. The calculator starts with his number, and you can change it.'],
    ['Why does Berkshire’s own favorite fail a test?', 'It happens. Return on equity means little after huge buybacks, banks cannot be judged by their debt, and railroads need heavy spending. Treat a fail as a question. The company needs a good answer.'],
    ['How much below its value should the price be?', 'He spoke of a margin of safety but gave no number. The less certain the business, the more you need. If you would have to argue about whether the stock is cheap, it is not cheap enough.'],
  ];
  const body = `<h1>The Buffett stock test: twelve questions, six answered from the accounts</h1>
<p class="lede">Warren Buffett (1930–2026) never handed out a checklist. Robert Hagstrom, who has written about him for more than thirty years, found the same twelve questions behind almost every purchase. Type a ticker and we answer the six that numbers can answer. The other six are up to you.</p>
${tickerForm(PATH, raw, 'Test a company', 'Run the test', 'KO')}
${check}
<h2 id="value">What is it worth?</h2>
<p>A business is worth the cash you can take out of it, counted in today’s money. ${calc.sh ? `The boxes start with ${e(raw)}’s latest owner earnings, its own past growth (never more than 10%), 3% after that, and 10% as the return you want. Change them until you believe them.` : 'The example is Coca-Cola in 1988, when Berkshire began to buy. It earned $828 million for its owners and the whole company cost $14.8 billion. Test a company above and the boxes fill with its figures.'}</p>
${form}
<h2 id="you">Your half of the test</h2>
<form data-save="eg-buffett-test" data-title="Buffett stock test: my six answers" data-score="buffett" autocomplete="off"><div class="controls"><label>Company <input type="text" name="Company" maxlength="40" value="${e(raw)}" placeholder="Name or ticker"></label></div>${QS.map((q) => ask(q)).join('')}<section class="panel" id="verdict" aria-live="polite"><h3>Where you stand</h3><p data-verdict>Answer the questions and the result appears here.</p><ul data-reasons></ul></section>${saveBar}</form>
<h2 id="list">${B.pass.length} companies that pass all six number tests</h2>
<p>Largest first. ROE is the return on equity and growth is the yearly growth of owner earnings. The yield is what owners earned in an average recent year for each $100 of market value on ${e(when)}. Look at it first, because most of these are famous and few famous companies are cheap.</p>
<div class="table-wrap"><table><thead><tr><th>Company</th><th class="num">ROE</th><th class="num">Margin</th><th class="num">Growth</th><th class="num">Yield</th></tr></thead><tbody>${B.pass.map(([t, name, , roe, , nm, og, , y]) => `<tr><td><a href="${PATH}?t=${encodeURIComponent(t)}#result"><strong>${e(t)}</strong></a> <span class="muted">${e(companyName(name))}</span></td>${num(roe > 100 ? '100%+' : p0(roe))}${num(p0(nm))}${num(sg(og))}${num(`<strong>${p1(y)}</strong>`)}</tr>`).join('')}</tbody></table></div>
<p>Growth compares the first three years of the record with the last three. Of the companies with enough data, ${of('steady')} never lost money, ${of('roe')} earn 15% on equity, ${of('debt')} could repay their debt from four years of profit, ${of('margin')} pass on margins, ${of('owner')} have growing owner earnings and ${of('dollar')} turned a dollar kept into more than a dollar. The last one is easier to pass when the whole market has gone up. Our article on <a href="/analysis/companies-that-pass-buffett-tests">what these companies have in common</a> also shows who failed by one and how Berkshire’s own stocks score.</p>
<h2 id="paid">What he paid</h2>
<p>A great company at any price was never the idea. These are estimates by the fund manager Yefei Lu from the annual reports of the time. EV/EBIT is the price of the whole business with its debt, divided by operating profit. Return is what it earned after tax on the capital it needed.</p>
<div class="table-wrap"><table class="playbook"><thead><tr><th>Purchase</th><th class="num">P/E</th><th class="num">EV/EBIT</th><th class="num">Return</th></tr></thead><tbody>${PAID.map(([y, c, pe, ev, ro, w]) => `<tr><th scope="row">${c}, ${y}<div class="muted small">${w}</div></th>${num(pe)}${num(ev || '—')}${num(ro || '—')}</tr>`).join('')}</tbody></table></div>
<p>Two of the seven went wrong, and the numbers had warned him. USAir looked cheap at nine times earnings, but in a good year it earned about 5% on its capital and paid more than 9% on its debt. IBM’s profit per share kept rising because of cost cuts and buybacks while sales hardly moved. If the test shows a high return and no growth in sales, ask where the next ten years of growth will come from.</p>
${faqHtml(faq)}
<h2>Source and limits of this page</h2>
<p class="note">Based on The Warren Buffett Way, 30th Anniversary Edition, by Robert G. Hagstrom (Wiley, 2024), with yardsticks from Warren Buffett and the Interpretation of Financial Statements by Mary Buffett and David Clark (Scribner, 2008) and purchase figures from Inside the Investments of Warren Buffett by Yefei Lu (Columbia, 2016), in our own words. Company figures come from annual reports filed with the SEC in XBRL${L.built ? `, last built ${e(L.built)}` : ''}. Market values for the dollar test are based on the value companies report on the cover of their annual report. Changes in working capital are left out of owner earnings. We are not affiliated with or endorsed by Berkshire Hathaway, the authors or the publishers. A test like this is a place to start research, not a recommendation. Not investment advice.</p>`;
  return bookPage(url, {
    slug: 'buffett-stock-test', who: 'Warren Buffett', name: 'The Buffett stock test', title: 'Buffett Stock Test: Check Any Company Against His 12 Questions',
    description: `Would Warren Buffett look at this stock? Six tests run on ten years of SEC filings, an owner earnings calculator, what he paid for Coca-Cola and others, and the ${B.pass.length} US companies that pass every number test.`,
    body, faq,
  });
}
