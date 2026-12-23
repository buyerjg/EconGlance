// /playbooks/outsiders-ceo-scorecard — William N. Thorndike, The Outsiders: how well does a boss use the company's cash?
// Company figures: fin/capital.json in R2 (scripts/financials.py, book_rows). Cut-offs live here.
import { rpc, escapeHtml as e } from './_lib.js';
import { TICKER, companyName } from './_fin.js';
import { has, p0, p1, sg, usd, mil, num, day, field, ask, saveBar, nameLink, coCell, tickerForm, missing, unavailable, wanted, bookPage, faqHtml, source } from './_books.js';

const PATH = '/playbooks/outsiders-ceo-scorecard';
const BOOK = 'The Outsiders: Eight Unconventional CEOs and Their Radically Rational Blueprint for Success, by William N. Thorndike Jr. (Harvard Business Review Press, 2012)';
const CUT = -30, LOWDIV = 25, BOLD = 25; // percent: shares retired, profit paid out, size of a big deal against the company's value
// [company, boss, years, yearly return, S&P 500 over the same years, value made per $1 kept]
const EIGHT = [
  ['Teledyne', 'Henry Singleton', '1963–1990', 20.4, 8.0, '$2.00'], ['Capital Cities', 'Tom Murphy', '1966–1995', 19.9, 10.1, '$2.70'],
  ['TCI', 'John Malone', '1973–1998', 30.3, 14.3, null], ['Berkshire Hathaway', 'Warren Buffett', '1965–2011', 20.7, 9.3, '$2.30'],
  ['Washington Post', 'Katharine Graham', '1971–1993', 22.3, 7.4, '$1.90'], ['General Dynamics', 'Bill Anders and successors', '1991–2008', 23.3, 8.9, '$3.50'],
  ['Ralston Purina', 'Bill Stiritz', '1981–2000', 20.0, 14.7, '$2.40'], ['General Cinema', 'Dick Smith', '1962–2005', 16.1, 9.0, '$3.60'],
];
const CHECK = [
  ['o1', 'Does the boss personally decide where the cash goes?', 'Look for letters that explain choices in the first person, with numbers. If the finance department writes them, that is a clue.'],
  ['o2', 'Does the company name a minimum return, and stick to it?', 'Thorndike’s eight wanted at least 10% to 15% a year after tax, without counting on debt.'],
  ['o3', 'Does it compare every use of cash, from factories to buybacks to paying off debt?', 'The word “strategic” in place of a number is a warning.'],
  ['o4', 'Does it judge a takeover against simply buying its own shares?', 'If its own stock is the better deal, why buy somebody else’s?'],
  ['o5', 'Has it bought back stock mainly when the price was low?', 'Look at the yearly prices in the table above. Many companies do the opposite.'],
  ['o6', 'Does it talk about cash and value per share more than about size?', 'Sales growth and reported earnings are easier to buy than value per share.'],
  ['o7', 'Is head office small, with managers running their own units?', 'Look for few layers between the boss and the people who run each business.'],
  ['o8', 'Does it set a clear limit on debt and keep some cash for bad times?', 'The best deals in the book were done when others could not pay.'],
  ['o9', 'Will it sell a business, or shares, when somebody offers a silly price?', 'Growing is not the only choice. General Dynamics sold its fighter-jet business when a rival offered a very high price.'],
  ['o10', 'Does the boss own a lot of stock, bought with their own money?', 'See the ownership table in the proxy statement, and our <a href="/insider-trading">insider trades</a>.'],
];

export async function loadCapital(env) {
  const [data, p] = await Promise.all([env.FIN && env.FIN.get ? env.FIN.get('fin/capital.json').then((o) => (o ? o.json() : null)) : null, rpc(env, 'tt_13f_prices').catch(() => null)]);
  if (!data || !Array.isArray(data.rows)) return null;
  const px = (p && p.px) || {}, rows = data.rows.map((a) => {
    const r = {}; for (let i = 0; i < data.cols.length; i++) r[data.cols[i]] = a[i];
    r.px = has(px[r.cik]) ? +px[r.cik] : null; return r;
  });
  return { rows, date: p && p.period ? p.period : null, period: p && p.period ? day(p.period) : 'the latest quarter-end', built: data.built };
}
const total = (xs) => xs.reduce((a, b) => a + (b || 0), 0);
const median = (xs) => { const s = xs.slice().sort((a, b) => a - b); return s.length ? s[Math.floor(s.length / 2)] : null; };

export function capitalTest(r, date) {
  const x = { y1: r.fy, years: r.ys || r.sh.map((_, i) => r.fy - r.sh.length + 1 + i) }, s = r.sh, first = s[0], last = s[s.length - 1];
  x.chg = first && last ? 100 * (last / first - 1) : null;
  // a fall of more than 40% in one year is a reverse split or a change of structure we could not adjust for
  if (s.some((v, i) => i && v && s[i - 1] && (v / s[i - 1] < 0.6 || v / s[i - 1] > 4))) x.chg = null;
  x.bb = total(r.bb);
  x.pay = r.ni > 0 && has(r.div) ? 100 * r.div / r.ni : null;
  x.cut = has(x.chg) ? Math.round(x.chg) <= CUT : null;
  x.per = r.kept > 0 && has(r.made) && r.n >= 6 && r.kept > 0.2 * Math.max(0, r.ni) * (r.n - 1) / r.n ? r.made / r.kept : null;
  if (x.chg === null) { x.per = null; x.vg = null; } else x.vg = r.vg;
  let paid = 0, got = 0; const lots = [];
  r.bb.forEach((b, i) => { const p = r.bbp[i]; if (b > 0 && p > 0) { paid += b; got += b / p; lots.push([b, p, i]); } });
  x.cover = x.bb ? 100 * paid / x.bb : 0;
  const lp = lots.length ? lots[lots.length - 1][1] : null;
  x.px = r.px && (!lp || (r.px / lp < 4 && r.px / lp > 0.2)) ? r.px : null;
  if (paid && x.cover >= 60) {
    x.avg = paid / got;
    if (x.px && date) {
      const end = Date.parse(date), t = lots.map(([b, p, i]) => [b, p, (end - Date.parse(r.fy_end)) / 3.156e10 + (r.sh.length - 1 - i) + 0.5]);
      let lo = -0.9, hi = 3; for (let k = 0; k < 60; k++) { const m = (lo + hi) / 2; if (t.reduce((a, [b, , y]) => a + b * Math.pow(1 + m, y), 0) < got * x.px) lo = m; else hi = m; }
      x.irr = lo * 100;
    }
  }
  return x;
}

const mark = (v) => (v === true ? '<span class="pill up">Yes</span>' : v === false ? '<span class="pill down">No</span>' : '<span class="pill flat">No data</span>');

function company(r, x, L, mid) {
  const n = r.n, span = `${n} years`, name = e(companyName(r.name));
  const cut = x.cut, low = has(x.pay) ? x.pay <= LOWDIV : null, bold = has(r.dealp) ? r.dealp >= BOLD : null, per = has(x.per) ? x.per >= 1 : null, ahead = has(x.vg) && has(mid) && n >= 9 ? x.vg > mid : null;
  const habits = [cut, low, bold], got = habits.filter((v) => v === true).length;
  const say = [];
  if (has(x.chg)) say.push(x.chg <= -1 ? `cut its share count by ${p0(-x.chg)}` : x.chg >= 1 ? `let its share count grow by ${p0(x.chg)}` : 'kept its share count about the same');
  if (has(x.vg)) say.push(x.vg >= 0 ? `raised its market value per share by ${p1(x.vg)} a year` : `lost ${p1(-x.vg)} of market value per share a year`);
  const head = say.length ? `Over ${span}, ${name} ${say.join(' and ')}.` : `We hold ${span} of figures for ${name}, but not enough to judge its share count.`;
  const row = (a, b, c, v) => `<tr><th scope="row">${a}<div class="muted small">${b}</div></th><td>${mark(v)}<div>${c}</div></td></tr>`;
  const table = `<div class="table-wrap"><table class="playbook"><thead><tr><th>What the eight did</th><th>${e(r.ticker)}</th></tr></thead><tbody>
${row('Retired a lot of shares', 'Seven of the eight bought back 30% or more.', has(x.chg) ? `Share count ${sg(x.chg)}` : 'We cannot follow the share count across the period', cut)}
${row('Paid little in dividends', 'Dividends were low or zero, because tax and better uses came first.', has(x.pay) ? (r.div ? `${p0(x.pay)} of profit paid out` : 'None') : r.ni > 0 ? 'Not reported in a form we can read' : 'No profit over the period', low)}
${row('Made at least one very big deal', 'One worth a quarter of the company or more.', has(r.dealp) ? (r.deals === 0 ? 'None paid for in cash' : `Biggest year: ${r.dealp < 1 ? 'under 1%' : p0(r.dealp)} of its value, in ${r.deal1y}`) : r.fin ? 'Not comparable for a lender or insurer' : 'Not reported in a form we can read', bold)}
${row('Added more than a dollar of value for each dollar kept', 'They added $1.90 to $3.60, over much longer periods.', has(x.per) ? (x.per >= 0 ? `${usd(x.per)} added` : `${usd(-x.per)} lost`) : r.kept !== null && r.kept <= 0 ? 'It paid out all it earned, or more' : has(r.kept) && has(r.made) ? 'It kept too little for a fair test' : 'No data', per)}
${row('Beat others per share', 'All eight beat their rivals and the market by far.', has(x.vg) ? `${sg(x.vg, 1)} a year, against ${sg(mid, 1)} for the middle company in our data` : 'No data', ahead)}
</tbody></table></div>`;
  let flow = '';
  if (!r.fin && r.cfo > 0) {
    const debt = has(r.ltd0) && has(r.ltd1) ? r.ltd1 - r.ltd0 : null, out = [['Buildings and equipment', r.capex], ['Takeovers', r.deals], ['Dividends', r.div], ['Its own shares', x.bb || null]];
    const inn = [['Cash the business made', r.cfo], ['New shares sold', r.issued], [debt > 0 ? 'New long-term debt' : 'Long-term debt paid off', debt]];
    const rest = inn.reduce((a, [, v]) => a + (v || 0), 0) - out.reduce((a, [, v]) => a + (v || 0), 0);
    const per100 = (v) => `${v < 0 ? '−' : ''}$${Math.abs(100 * v / r.cfo).toFixed(0)}`;
    const tr = ([l, v], sign) => `<tr><td>${l}</td>${num(v === 0 ? 'None' : has(v) ? `${sign ? '−' : ''}${mil(v)}` : 'Not found')}${num(has(v) ? per100(v) : '—')}</tr>`;
    const gaps = out.filter(([, v]) => !has(v)).length;
    flow = `<h3>Where ${span} of cash went</h3>
<div class="table-wrap"><table><thead><tr><th>In and out</th><th class="num">Total</th><th class="num">Per $100 made</th></tr></thead><tbody>
${inn.filter(([, v], i) => i === 0 || has(v)).map((a) => tr(a)).join('')}${out.map((a) => tr(a, true)).join('')}<tr><td>${rest >= 0 ? 'Left over' : 'Short by'}</td>${num(mil(Math.abs(rest)))}${num(per100(Math.abs(rest)))}</tr>
</tbody></table></div>
<p class="note">${gaps ? 'Lines marked “Not found” were not reported under a label we can read, and end up in the last line. ' : ''}${rest >= 0 ? 'What is left over went into cash, investments and everything else. ' : 'The shortfall came from savings, short-term debt or things it sold. '}${r.sbc > 0 && x.bb > 0 ? `Over the same years it gave staff stock worth ${mil(r.sbc)}, equal to ${p0(100 * r.sbc / x.bb)} of what it spent on its own shares. That part of the buying only makes up for new shares.` : ''}</p>`;
  }
  let buys = '';
  if (x.bb > 0) {
    const max = Math.max(...r.bb.map((v) => v || 0)), at = r.bb.indexOf(max);
    buys = `<h3>What it paid for its own shares</h3>
<p>${has(x.avg) ? `It paid ${usd(x.avg)} a share on average${x.cover < 95 ? `, counting the ${p0(x.cover)} of the money we can price` : ''}. ${x.px ? `The price was about ${usd(x.px)} on ${e(L.period)}. ${has(x.irr) ? `So the money has ${x.irr >= 0 ? `earned about ${p1(x.irr)}` : `lost about ${p1(-x.irr)}`} a year, before dividends saved.` : ''}` : ''}` : 'Its filings do not give enough share counts for us to work out an average price.'} The biggest year was ${x.years[at]}, at ${mil(max)}${r.bbp[at] ? ` and ${usd(r.bbp[at])} a share` : ''}.</p>
<div class="table-wrap"><table class="narrow-table wide"><thead><tr><th>Fiscal year</th><th class="num">Spent</th><th class="num">Average price</th><th class="num">Shares, million</th></tr></thead><tbody>${r.bb.map((b, i) => `<tr><td>${x.years[i]}</td>${num(has(b) ? mil(b) : '—')}${num(usd(r.bbp[i]))}${num(has(r.sh[i]) ? r.sh[i].toLocaleString('en-US', { maximumFractionDigits: r.sh[i] < 100 ? 1 : 0 }) : '—')}</tr>`).join('')}</tbody></table></div>`;
  }
  return `<section class="panel" id="result"><h2>${nameLink(r)}</h2>
<p><strong>${head}</strong> ${has(cut) && has(low) ? `It has ${got} of the first three habits below.` : ''}</p>
${table}
<p class="note">${span} to ${r.fy_end ? day(r.fy_end) : r.fy}. Market value is what the company states on the cover of its annual report, for the middle of its fiscal year. The third line counts takeovers paid in cash, since deals paid in stock do not show up here. “Each dollar kept” is profit minus dividends, against the rise in market value plus what it spent on its own shares, less any new shares sold.</p>
${flow}${buys}</section>`;
}

export async function outsidersPage(env, url) {
  const L = await loadCapital(env).catch(() => null);
  if (!L) return unavailable('The Outsiders CEO scorecard');
  const raw = wanted(url), all = L.rows.map((r) => [r, capitalTest(r, L.date)]), long = all.filter(([r, x]) => r.n >= 9 && has(x.vg)), mid = median(long.map(([, x]) => x.vg));
  const hit = TICKER.test(raw) ? all.find(([r]) => r.ticker === raw) : null;
  const result = raw ? (hit ? company(hit[0], hit[1], L, mid) : missing(raw)) : '';
  const cut = long.filter(([, x]) => x.cut && x.chg > -85 && x.bb > 0), good = cut.filter(([, x]) => x.vg > mid).length, bad = cut.filter(([, x]) => x.vg < 0).length;
  const big = cut.filter(([r]) => r.mv1 >= 10000).sort((a, b) => b[1].vg - a[1].vg);
  const of = (t) => { const a = all.find(([r]) => r.ticker === t); return a && has(a[1].chg) ? a : null; };
  const [ap, ms, cs] = ['AAPL', 'MSFT', 'CSCO'].map(of);
  const kept = long.map(([, x]) => x.per).filter(has), under = Math.round(100 * kept.filter((v) => v < 1).length / kept.length);
  const faq = [
    ['What is The Outsiders about?', 'Eight American bosses whose shareholders did far better than the market and their rivals. Few of them were famous when they started. What they had in common was not charisma or brilliant operations but careful decisions about where the company’s cash went.'],
    ['What is capital allocation?', 'Deciding what to do with the money a business makes. There are five choices: put it into the business, buy another one, pay off debt, pay dividends or buy back shares. The money can come from operations, from lenders or from new shares.'],
    ['Are buybacks good for shareholders?', `Only at a price below what the shares are worth. Of ${cut.length} companies in our data that retired 30% or more of their shares in about ten years, ${good} raised their value per share faster than the middle company, and ${bad} are worth less per share than when they started.`],
    ['What is the one-dollar test?', 'Warren Buffett’s check on management: over several years, each dollar of profit the company keeps should add at least a dollar of market value. If it does not, the money should have been paid out.'],
    ['What return did the eight insist on?', 'Most wanted 10% to 15% a year after tax, worked out with cautious numbers and without help from debt. If nothing cleared that, they waited, sometimes for years, and then made one very large move.'],
  ];
  const body = `<h1>The Outsiders scorecard: does the boss use your money well?</h1>
<p class="lede">A company that earns a lot can still waste it. William Thorndike studied eight bosses who turned $1 into far more than the market did, and found that they were investors first. This page checks any US company against them, using ten years of its own filings.</p>
${tickerForm(PATH, raw, 'Look up a company', 'Show the record', 'AZO')}
${result}
<h2 id="list">Big companies that retired 30% of their shares</h2>
<p>Buying back shares is the habit seven of the eight shared. These are the companies that did it over about ten years and were worth $10 billion or more in their latest annual report. The best results are at the top, and the bottom of the list shows that shrinking alone is not enough.</p>
<div class="table-wrap"><table><thead><tr><th>Company</th><th class="num">Shares</th><th class="num">Value per share, a year</th><th class="num">Value added per $1 kept</th><th class="num">Spent on own shares</th></tr></thead><tbody>
${big.map(([r, x]) => `<tr>${coCell(r, PATH)}${num(sg(x.chg))}${num(sg(x.vg, 1))}${num(has(x.per) ? usd(x.per) : '—')}${num(mil(x.bb))}</tr>`).join('')}
</tbody></table></div>
<p class="note">Counting smaller companies too, ${cut.length} retired 30% or more. ${good} of them beat the middle company, whose value per share grew ${p1(mid)} a year, and ${bad} lost value. A dash means the company kept too little profit for a fair test. Of all the companies we can test, ${under}% added less than a dollar of value for each dollar they kept. Pick a company to see what it paid for its shares each year.</p>
<h2 id="uses">Rank the uses of cash yourself</h2>
<p>Thorndike says the best of them could fit the sums for any decision on one page. Compare the choices on the same scale, then take the best one that clears your bar. This works for a small business as well.</p>
<form data-tool="uses">
${[['Grow the business you have', 1, 100, 14, 0, ''], ['Buy another business', 2, 1000, 80, 4, 'Count only savings you are sure of.'], ['Buy back your own shares', 3, 50, 4, 5, 'Use the share price and free cash flow per share.']].map(([l, i, p, c, g, t]) => `<h3>${l}</h3>${t ? `<p class="muted small">${t}</p>` : ''}<div class="controls">${field('It costs $', 'p' + i, p, 'any', 'min="0"')}${field('Cash it adds a year, after tax $', 'c' + i, c, 'any')}${field('That cash grows, % a year', 'g' + i, g, 'any')}</div>`).join('')}
<h3>Pay off debt, and your bar</h3>
<div class="controls">${field('Interest on your debt, %', 'debt', 6, 0.25, 'min="0"')}${field('Tax rate, %', 'tax', 21, 1, 'min="0"')}${field('Lowest return, %', 'hurdle', 10, 1, 'min="0"')}</div>
<div data-out aria-live="polite"></div></form>
<p class="note">Return here is this year’s cash divided by the cost, plus growth. It assumes growth goes on for a long time, so be careful with anything above 5%. Ralston Purina used a stricter version: the return on buying its own stock was the bar that every other use of cash had to clear.</p>
<h2 id="check">Ten questions about the boss</h2>
<p>Numbers show the past. These questions, based on the book’s closing checklist, help you judge the person who will decide what comes next.</p>
<form data-save="eg-outsiders" data-title="Outsiders checklist" data-score="outsiders" autocomplete="off">
<div class="controls"><label>Company I am judging <input type="text" name="Company" maxlength="40" value="${hit ? e(raw) : ''}" placeholder="Name or ticker"></label></div>
${CHECK.map((q) => ask(q)).join('')}
<section class="panel" id="verdict" aria-live="polite"><h3>Where it stands</h3><p data-verdict>Answer the questions above and the result appears here.</p><ul data-reasons></ul></section>
${saveBar}</form>
<h2 id="eight">The eight, in numbers</h2>
<div class="table-wrap"><table><thead><tr><th>Company</th><th>Led by</th><th>Years</th><th class="num">Return a year</th><th class="num">S&amp;P 500</th><th class="num">Value added per $1 kept</th></tr></thead><tbody>
${EIGHT.map(([c, b, y, r, s, d]) => `<tr><td>${c}</td><td>${b}</td><td>${y}</td>${num(p1(r))}${num(p1(s))}${num(d || '—')}</tr>`).join('')}
</tbody></table></div>
<p>Teledyne shows how it works. In the 1960s, when its stock sold for more than 25 times earnings, Singleton used it to buy about 130 companies. When the price fell below 8 times earnings he turned around and bought back 90% of the shares. The same boss did opposite things, because the price had changed.</p>
<h2 id="since">He made a prediction in 2012</h2>
<p>Thorndike noticed that large technology companies were full of cash and cheap, and guessed that some would start buying back their own shares on a huge scale. ${ap ? `Apple did it: its share count is down ${p0(-ap[1].chg)} in ten fiscal years, after ${mil(ap[1].bb)} of buying. ` : ''}${ms && cs ? `The names he gave were more mixed. Cisco’s count is down ${p0(-cs[1].chg)}, and Microsoft’s only ${p0(-ms[1].chg)}, because new shares for staff ate up much of what it bought. ` : ''}</p>
<h2 id="limits">Keep in mind</h2>
<ul>
<li><strong>He picked winners and looked for what they shared.</strong> Others did the same things and failed. Our list above includes some of them.</li>
<li><strong>Ten good years for stocks help everyone.</strong> Many companies pass the one-dollar test only because investors now pay more for profits. Compare a company with its rivals, not only with $1.</li>
<li><strong>No fixed recipe.</strong> His own conclusion is that the right move depends on prices at the time. High dividends or a growing share count can be right too.</li>
<li><strong>Filings are messy.</strong> We drop figures that do not fit together, so some companies show “No data”. Check anything important in the annual report.</li>
</ul>
<p>Next: <a href="/playbooks/munger-stock-screen">companies that earn high returns on capital</a>, <a href="/playbooks/buffett-look-through-earnings">what your stocks earned for you</a> or <a href="/dividends">dividend records</a>.</p>
${faqHtml(faq)}
${source(BOOK, `The eight, their results, the one-dollar test and the checklist ideas are from the book. The cut-offs for a match, the ranking tool and the wording are ours. Company figures come from annual reports filed with the SEC, last rebuilt ${e(L.built || '')}. Prices are medians implied by 13F filings for ${e(L.period)}. `)}`;
  return bookPage(url, { slug: 'outsiders-ceo-scorecard', who: 'William Thorndike', name: 'Outsiders CEO scorecard',
    title: 'The Outsiders CEO Scorecard: Who Uses Shareholders’ Cash Well?',
    description: 'Look up any US company to see where ten years of cash went, what it paid for its own shares and what each dollar kept became, against the eight CEOs in The Outsiders.',
    body, faq });
}
