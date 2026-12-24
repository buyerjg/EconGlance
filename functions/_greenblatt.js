// Joel Greenblatt:
//   /playbooks/greenblatt-magic-formula       ranking by return on capital and earnings yield (fin/qlists.json, functions/_quality.js)
//   /playbooks/greenblatt-special-situations  merger and spin-off calculators (public/books.js: "merger", "parts")
import { rpc, escapeHtml as e } from './_lib.js';
import { companyName } from './_fin.js';
import { has, p0, p1, usd, short, day, n0, num, bookPage, faqHtml, field, ask, saveBar, wanted, nameLink, tickerForm, missing, unavailable } from './_books.js';
import { loadRow, loadLists, magic, last } from './_quality.js';

const PATH = '/playbooks/greenblatt-magic-formula';
const roc = (v) => (!has(v) ? '—' : v > 500 ? '500%+' : p0(v));

export async function magicFormula(env, url) {
  const raw = wanted(url);
  let L = null, X = null, bond = null;
  try { [L, X, bond] = await Promise.all([loadLists(env), raw ? loadRow(env, raw) : null, rpc(env, 'tt_obs', { p_ids: ['DGS10'], p_start: new Date(Date.now() - 40 * 864e5).toISOString().slice(0, 10), p_monthly: false }).then((o) => (o && o.DGS10 ? o.DGS10.slice(-1)[0] : null)).catch(() => null)]); } catch (err) { L = null; }
  if (!L || !L.magic) return unavailable('The magic formula');
  const M = L.magic, when = L.period ? day(L.period) : 'the latest quarter-end';

  let check = '';
  if (raw && !X) check = missing(raw);
  else if (raw) {
    const r = X.r, m = magic(r), at = M.at[raw];
    if (!m) check = `<div class="panel" id="result"><h2>${nameLink({ ticker: r.t, name: r.name })}</h2><p>${r.fin ? 'The formula leaves out banks, insurers, brokers and property companies. Debt is their raw material, so neither of the two numbers means much for them.' : r.util ? 'The formula leaves out utilities, because regulators decide what they may earn.' : 'The filing does not break out the figures the formula needs, so we cannot rank this company.'}</p></div>`;
    else {
      const tax = has(m.tax) && m.tax > 5 && m.tax < 40 ? m.tax : 21, own = has(m.ey) ? m.ey * (1 - tax / 100) : null;
      check = `<div class="panel" id="result"><h2>${nameLink({ ticker: r.t, name: r.name })}</h2>
<p><strong>${at ? `Ranked ${n0(at[2])} of ${n0(M.n)}.</strong> It is number ${n0(at[0])} on how good the business is and number ${n0(at[1])} on how cheap it is.` : `Not ranked.</strong> ${!has(m.ey) ? 'We could not work out a price for the whole company.' : m.mc < 1000 ? 'Our ranking covers companies worth $1 billion or more.' : ''}`}${m.jump ? ' Operating profit in the latest year was more than 50% above the year before. If that was a one-time gain, both numbers flatter the company.' : ''}</p>
<div class="table-wrap"><table><thead><tr><th>How good is the business?</th><th class="num">Fiscal ${r.fy}</th></tr></thead><tbody>
<tr><th scope="row">Operating profit</th>${num(short(m.ebit))}</tr>
<tr><th scope="row">Plant and equipment</th>${num(short(m.ppe))}</tr>
<tr><th scope="row">Working capital</th>${num(m.wc > 0 ? short(m.wc) : 'None')}</tr>
<tr><th scope="row">Return on capital</th>${num(`<strong>${roc(m.roc)}</strong>`)}</tr></tbody></table></div>
<div class="table-wrap"><table><thead><tr><th>How cheap is it?</th><th class="num">At ${usd(r.px)}</th></tr></thead><tbody>
<tr><th scope="row">All the shares</th>${num(short(m.mc))}</tr>
<tr><th scope="row">Debt</th>${num(short(m.debt))}</tr>
<tr><th scope="row">Less cash</th>${num(short((r.cash || 0) + (r.secs || 0)))}</tr>
<tr><th scope="row">Whole business</th>${num(short(m.ev))}</tr>
<tr><th scope="row">Earnings yield</th>${num(`<strong>${p1(m.ey)}</strong>`)}</tr>
${bond && has(own) ? `<tr><th scope="row">After tax</th>${num(p1(own))}</tr><tr><th scope="row">10-year Treasury</th>${num(`${(+bond[1]).toFixed(2)}%`)}</tr>` : ''}</tbody></table></div>
<p>${bond && has(own) ? (own < Math.max(6, +bond[1]) ? `After tax you earn ${p1(own)} on the price. Greenblatt would not look at a stock that yields less than a 10-year Treasury, and never less than 6%, unless he expected profits to grow a lot.` : `After tax you earn ${p1(own)} on the price, more than the ${(+bond[1]).toFixed(2)}% on a 10-year Treasury and above his floor of 6%. The question is whether the profit will last.`) : ''}</p>
<p class="note">The price is the median in 13F filings for ${e(when)}. See also the <a href="/playbooks/schilit-red-flags?t=${encodeURIComponent(r.t)}#result">accounting signs</a> and the <a href="/playbooks/buffett-stock-test?t=${encodeURIComponent(r.t)}#result">Buffett stock test</a> for ${e(r.t)}.</p></div>`;
    }
  }
  const table = (rows) => `<div class="table-wrap"><table><thead><tr><th>Company</th><th class="num">Rank</th><th class="num">Return</th><th class="num">Yield</th><th class="num">P/E</th></tr></thead><tbody>${rows.map(([t, name, , a, b, pe, jump, i]) => `<tr><td><a href="${PATH}?t=${encodeURIComponent(t)}#result"><strong>${e(t)}</strong></a> <span class="muted">${e(companyName(name))}</span>${jump || (pe && pe <= 5) ? ' <span class="pill flat">Unusual year?</span>' : ''}</td>${num(i)}${num(roc(a))}${num(p1(b))}${num(has(pe) ? pe.toFixed(1) : '—')}</tr>`).join('')}</tbody></table></div>`;
  const faq = [
    ['What is the magic formula?', 'A way to rank stocks by two numbers. Return on capital is operating profit divided by the plant, equipment and working capital the business needs. Earnings yield is operating profit divided by the price of the whole business, debt included. Rank every company on each, add the two ranks, and the lowest totals are good businesses at low prices.'],
    ['Does the magic formula still work?', 'Nobody can promise that. In Greenblatt’s own test it earned 30.8% a year from 1988 to 2004 with small companies included. Researchers who repeated the test got far less, about 13.8% a year in one published attempt, which was still ahead of the market. He tells readers himself to expect less than the test showed and to be ready for years of lagging behind.'],
    ['Why are banks, utilities and some oil companies missing?', 'Greenblatt leaves out financial companies and utilities. We also drop companies whose filings put most of their wells, ships or rigs under other headings, because their return on capital would look absurdly high.'],
    ['Why do some companies show 500%+?', 'Because the business needs almost no equipment and its customers pay early. Software firms, consultants and brands that rent everything look like this. Above a certain point the number says “excellent” and nothing more.'],
    ['How is this different from his own site?', 'His free site, magicformulainvesting.com, uses the latest twelve months and daily prices and does not show the numbers. We use the latest fiscal year and the price in the last round of 13F filings, and we show every step.'],
  ];
  const body = `<h1>The magic formula: good companies at low prices, ranked</h1>
<p class="lede">Joel Greenblatt wrote <em>The Little Book That Beats the Market</em> so that his children could understand it. Buy good businesses when they are cheap, he says, and let two numbers decide which ones those are. Here is his ranking of ${n0(M.n)} US companies worth $1 billion or more, with the arithmetic in the open.</p>
${tickerForm(PATH, raw, 'Look up a company', 'Show its rank', 'DECK')}
${check}
<h2 id="list">The top 30</h2>
<p>Return is the return on capital and shows how good the business is. Yield is the earnings yield, the operating profit you get for the price of the whole company. Prices are from ${e(when)}.</p>
${table(M.top.slice(0, 30))}
<p>Expect to dislike the list. These companies rank high because investors are worried about them, and some of the worries are right. In his tests only 50% to 60% of the stocks beat the market. The profit came from the average of many. “Unusual year?” marks an operating profit that jumped by more than 50% in one year, or a price under five times earnings. Look there first for a one-time gain.</p>
<h2 id="big">The top 20 above $10 billion</h2>
${table(M.big.slice(0, 20))}
<h2 id="why">Why these two numbers</h2>
<p>Greenblatt explains it to his son with two shops. Each costs $400,000 to open. The gum shop earns $200,000 a year and the broccoli shop earns $10,000. That is a 50% return on capital against 2.5%. Every new gum shop makes the owner richer. Every new broccoli shop loses to a government bond, so the owner would do better to stop building. That is the first number, and it tells you whether growth is worth having.</p>
<p>The second number is about you, not the shop. If a share of the gum business earns $1.20 and costs $12, you earn 10% on your price. At $6 you earn 20% from exactly the same shops. Prices offer you such chances more often than you might think. Greenblatt opens his course by asking students to name any large company, then reads out its highest and lowest price of the past year. The gap is nearly always huge, and no large business doubles or halves in value every year.</p>
<h2 id="run">How to run it</h2>
<ol>
<li><strong>Own 20 to 30 of them.</strong> Last year’s profit is a poor guide to one company and a decent guide to thirty.</li>
<li><strong>Buy five to seven every two or three months</strong> until you have them all. That spreads the starting date over a year.</li>
<li><strong>Hold each one for a year.</strong> In a taxable account, sell the losers a few days before the year is up and the winners a few days after. A loss is then short-term and the gain is taxed at the lower long-term rate.</li>
<li><strong>Replace what you sold</strong> with names from the new list.</li>
<li><strong>Keep going for three to five years at least</strong>, above all when it is not working.</li>
</ol>
<form data-tool="mfplan" class="controls">${field('Money for this plan, $', 'v', 30000, 1000, 'min="0"')}${field('Stocks in all', 'n', 24, 1, 'min="4" max="40"')}${field('Months between purchases', 'm', 3, 1, 'min="1" max="6"')}<label>First purchase <input type="date" name="d" value="${new Date().toISOString().slice(0, 10)}"></label></form>
<div class="panel" data-mfplan-out aria-live="polite"></div>
<h2 id="record">What it earned, and who got it</h2>
<div class="table-wrap"><table><thead><tr><th>Yearly return</th><th class="num">Formula</th><th class="num">S&amp;P 500</th></tr></thead><tbody>
<tr><th scope="row">1988–2004, his test</th>${num('30.8%')}${num('12.4%')}</tr>
<tr><th scope="row">1988–2009, his test</th>${num('23.8%')}${num('9.5%')}</tr>
<tr><th scope="row">1988–2009, large only</th>${num('19.7%')}${num('9.5%')}</tr>
<tr><th scope="row">1988–2004, repeated</th>${num('13.8%')}${num('12.4%')}</tr></tbody></table></div>
<p>His test covered the 3,500 largest US stocks, or the 1,000 largest in the third line. The last line is a repeat by Wesley Gray, a finance professor at the time. He could not get near the published numbers and <a href="https://alphaarchitect.com/2011/06/909/" rel="noopener">said so</a>. He still found that the formula beat the market. We compare <a href="/analysis/does-the-magic-formula-still-work">more tests, and what happens to the list when you change one definition</a>.</p>
<p>Then there is the investor. Greenblatt’s firm once offered two kinds of accounts, both limited to the formula’s list. In two years the automatic ones made 84.1%, while clients who picked from the list themselves made 59.4%. The S&amp;P 500 made 62.7%. The clients <a href="https://www.morningstar.in/posts/7587/why-retail-investors-find-it-tough-to-beat-the-market.aspx" rel="noopener">skipped the scariest names</a>, which turned out to be some of the biggest winners, and sold after bad stretches.</p>
<p>Bad stretches are part of the deal. In his own test of the largest 1,000 companies, the formula lost to the market in five months out of twelve and in one year out of four. In the ten years to 2009 it beat the index easily and still lagged for 34 months in a row. In 2008 it fell 38.8%, a little more than the market. If everyone could sit through that, he writes, it would have stopped working long ago.</p>
<h2 id="alone">If you would rather pick your own</h2>
<p>He suggests a middle way: choose only from the top 50 or 100. And replace last year’s profit with what the company should earn in a normal year, three or four years from now. If you cannot estimate that, he says bluntly, you have no business picking single stocks, and an index fund is a good choice.</p>
${faqHtml(faq)}
<h2>Source and limits of this page</h2>
<p class="note">Based on The Little Book That Still Beats the Market by Joel Greenblatt (Wiley, 2010), in our own words. Company figures come from the latest annual reports filed with the SEC in XBRL${L.built ? `, last built ${e(L.built)}` : ''}, so they can be up to a year old. Operating profit is as reported; where a company does not report it, we use profit before tax plus interest. Working capital below zero counts as zero. All cash and marketable securities are taken off the price, although a business needs some of it. Banks, insurers, brokers, property companies and utilities are left out by industry code. The ranking is a list to research, not a recommendation, and it is not affiliated with or endorsed by the author, his firm or the publisher. Not investment advice.</p>`;
  return bookPage(url, {
    slug: 'greenblatt-magic-formula', who: 'Joel Greenblatt', name: 'The magic formula', title: 'Magic Formula Stocks Now: Greenblatt’s Ranking With the Math Shown',
    description: `Joel Greenblatt’s magic formula run on ${n0(M.n)} US companies from SEC filings: the top 30 today, any company’s rank with every step shown, a buying schedule, and what independent tests found.`,
    body, faq,
  });
}

// ---- special situations ----
const SPIN = [
  ['p1', 'Will the owners who receive the shares want to get rid of them?', 'The new company is tiny next to the parent, in another business, or too small for the index the parent belongs to. Those holders sell without looking, which is the whole point.'],
  ['p2', 'Is that the only reason they are selling?', 'Selling because of size or index rules is good news. Selling because the business is dying is not.'],
  ['p3', 'Will the people running it own a lot of it?', 'Look for stock and options reserved for managers, often 10% to 20% of the company, and for what the most able manager of the parent chose to do. He calls this the most important thing to check.'],
  ['p4', 'Can you see value that was hidden before?', 'A good business buried under a bad one, a low price against similar companies, or cash flow that reported profit does not show.'],
  ['p5', 'If it carries heavy debt, would a small improvement make a big difference?', 'With $25 of debt for each $5 of stock, assets that gain 15% nearly double the stock. A 15% loss wipes most of it out.'],
  ['p6', 'Have you read the first pages of the filing, the pay section and the pro forma accounts?', 'A spin-off files a Form 10 with the SEC. The reasons for the split and the managers’ share plan are near the front.'],
  ['p7', 'Do you know when the managers’ option price is set?', 'Until that day a low share price suits them. Do not expect them to talk the stock up before it.'],
];
const PATH2 = '/playbooks/greenblatt-special-situations';
export async function specialSituations(env, url) {
  const faq = [
    ['What is merger arbitrage?', 'Buying a company’s stock after a takeover has been announced, for a little less than the buyer has promised to pay. If the deal closes you earn the gap. If it falls apart the stock usually drops back to where it was, which costs you many times as much.'],
    ['How often do announced mergers fail?', 'A study of 5,058 agreements for US public companies signed from 1996 to 2020 found that about 9% did not close as first announced in calm years and about 12% in turbulent ones. Some of those ended with a better offer, not with a loss.'],
    ['Do spin-offs beat the market?', 'On average they have. The study Greenblatt used, for the 25 years to 1988, found that they beat the S&P 500 by about 10 points a year over three years. Later research, including S&P’s own for 1998 to 2016, still found an edge, but a smaller one. The average hides plenty of failures.'],
    ['Should I try merger arbitrage myself?', 'Greenblatt, who did it for a living, says no. Professionals watch every deal all day, the gaps are small, and one broken deal eats the profit of ten good ones. The calculator shows you why.'],
  ];
  const body = `<h1>Merger and spin-off calculators: is the gap worth the risk?</h1>
<p class="lede">Joel Greenblatt’s fund made 50% a year from 1985 to 1994, after costs and before the managers’ share, by looking where few others bother: takeovers, spin-offs and other one-time events. His advice for the rest of us is to skip the takeovers and study the spin-offs. These calculators show why.</p>
<h2 id="merger">A takeover has been announced</h2>
<p>A buyer offers $40. The stock stood at $25 and jumps to $38. You can still make $2, or lose $13 if the deal falls apart. So the question is never how big the gap is. It is how sure you have to be.</p>
<form data-tool="merger"><div class="controls">${field('Price now, $', 'px', 38, 0.01, 'min="0"')}${field('Cash per share, $', 'cash', 40, 0.01, 'min="0"')}${field('Shares of the buyer you get', 'ratio', 0, 0.0001, 'min="0"')}${field('Price of the buyer, $', 'acq', 0, 0.01, 'min="0"')}${field('Price before the news, $', 'before', 25, 0.01, 'min="0"')}${field('Months until it closes', 'm', 6, 0.5, 'min="0.5"')}${field('Chance it closes, your guess in %', 'p', 90, 1, 'min="0" max="100"')}</div>
<p class="quick-links">Try: <button type="button" class="link-btn" data-merger="38|40|0|0|25|6|90">The example</button> <button type="button" class="link-btn" data-merger="7.5|0|0.16|51.875|4.5|3|95">Cypress Gardens, 1985</button> <button type="button" class="link-btn" data-merger="32|34|0|0|18|2|95">Ryan Insurance, 1982</button> <button type="button" class="link-btn" data-merger="6.69|7.42|0|0|5.5|6|97">Texas National, 1963</button></p>
<div class="panel" data-out aria-live="polite"></div></form>
<h3>What happened to those three</h3>
<ul>
<li><strong>Florida Cypress Gardens, 1985.</strong> Harcourt Brace Jovanovich offered shares for a theme park Greenblatt remembered from childhood. Weeks before the closing, the main pavilion fell into a sinkhole. The price was cut, the shares he had sold short went up, and he lost about $1 on a $7.50 stock.</li>
<li><strong>Ryan Insurance, 1982.</strong> A gap of $2 against a fall of $14. At the meeting that was supposed to approve the deal, the 80-year-old founder of the buyer changed his mind at the microphone. It took him the rest of the day to change it back.</li>
<li><strong>Texas National Petroleum, 1963.</strong> Warren Buffett bought at $6.69 with $7.42 on the way. Insiders held 40% of the votes, so the remaining risk was a tax ruling and time. The deal took longer than planned, paid slightly more, and returned about 22% a year. The price before the news is our assumption.</li>
</ul>
<p>Buffett asked four questions before he bought: how likely is the deal to close, how long will my money be tied up, could something better turn up, and what do I lose if it breaks? He only acted on announced deals, never on rumors, and held ten or more at a time.</p>
<h2 id="spin">A company splits in two</h2>
<p>In a spin-off, a company hands its shareholders the stock of a division. Most of them never asked for it, so they sell at once and at any price. Sometimes the better bargain is the parent. Take its price, subtract the market value of what is being handed out, and see what you are paying for the rest.</p>
<form data-tool="parts"><div class="controls">${field('Price of the parent, $', 'px', 54, 0.01, 'min="0"')}${field('First piece: shares you get per parent share', 'r1', 0.4, 0.01, 'min="0"')}${field('Its price, $', 'p1', 37, 0.01, 'min="0"')}${field('Second piece: shares per parent share', 'r2', 1, 0.01, 'min="0"')}${field('Its price, $', 'p2', 29, 0.01, 'min="0"')}${field('Other pieces you can value, $ per share', 'x', 5, 0.01, 'min="0"')}${field('Profit of the rest, $ per share', 'eps', 0, 0.01)}${field('Sales of the rest, $ per share', 'sales', 79, 0.01, 'min="0"')}${field('What rivals sell for, times profit', 'pe', 15, 0.5, 'min="0"')}${field('What rivals sell for, % of sales', 'ps', 56, 1, 'min="0"')}</div>
<p class="quick-links">Try: <button type="button" class="link-btn" data-parts="54|0.4|37|1|29|5|0|79|15|56">Sears, 1993</button> <button type="button" class="link-btn" data-parts="29|0.2|18.5|0|0|0|2.65|0|13|0">American Express, 1994</button></p>
<div class="panel" data-out aria-live="polite"></div></form>
<ul>
<li><strong>Sears, July 1993.</strong> At $54 you got $15 of Dean Witter stock and $29 of Allstate. That left $10 for stores in three countries and a real estate broker, or about $5 for the American department stores. They sold $79 of goods for every share. A dollar of sales cost 6 cents here and 56 cents at J. C. Penney. What was left of Sears rose 50% in a few months.</li>
<li><strong>American Express, 1994.</strong> At $29 you got Lehman Brothers shares worth nearly $4. The card and advice business that remained cost less than ten times earnings, because Lehman’s wild results had been hiding it. It reached $36 within a year, and Warren Buffett bought almost 10% of it.</li>
<li><strong>Host Marriott, 1993.</strong> Marriott put its unsellable hotels and nearly all its debt into one company and the good business into another. Greenblatt wanted the bad one. Everyone was going to dump it, and the man who had designed the split chose to run it. The stock nearly tripled in four months.</li>
</ul>
<h2 id="list">The spin-off checklist</h2>
<form data-save="eg-spin" data-title="Spin-off checklist" data-score="spin" autocomplete="off"><div class="controls"><label>Company <input type="text" name="Company" maxlength="40" placeholder="Name or ticker"></label></div>${SPIN.map((q) => ask(q)).join('')}<section class="panel" id="verdict" aria-live="polite"><h3>Where you stand</h3><p data-verdict>Answer the questions and the result appears here.</p><ul data-reasons></ul></section>${saveBar}</form>
<h2 id="rights">You are offered new shares at a discount</h2>
<p>Closed-end funds and companies that need money sometimes give their owners the right to buy new shares below the market price. It sounds like a gift, and many people throw the letter away. That is the one choice that always costs you. The new cheap shares make every old one worth less, and only those who take part get that back.</p>
<form data-tool="rights"><div class="controls">${field('Price before the offer, $', 'px', 25, 0.01, 'min="0"')}${field('Shares you own', 'own', 200, 1, 'min="0"')}${field('New shares per share you own', 'r', 1, 0.01, 'min="0"')}${field('Price of a new share, $', 'sub', 15, 0.01, 'min="0"')}</div><div class="panel" data-out aria-live="polite"></div></form>
<p>Read the letter for three things: the last day to answer, whether the right can be sold, and whether you may ask for the shares that others leave behind. If you may, that is where the profit is.</p>
<h2 id="more">Other moments when owners sell without looking</h2>
<div class="table-wrap"><table class="playbook"><thead><tr><th>What happens</th><th>What to look at</th></tr></thead><tbody>
<tr><th scope="row">A takeover is paid partly in odd securities</th><td>Bonds, preferred stock or warrants land with people who owned a stock and may not even be allowed to keep them. In 1989 warrants from the sale of the grocer Super Rite traded at $6. Two years later they were worth over $40. The terms were in the merger documents.</td></tr>
<tr><th scope="row">A company comes out of bankruptcy</th><td>Its new shares go to banks and suppliers, who want cash. A study of 1980 to 1993 found that such shares beat the market by about 20 points in their first 200 trading days, mostly the small ones. Never buy the old shares. They usually end up worth nothing.</td></tr>
<tr><th scope="row">A company sells or closes a big division</th><td>Losses in one part hide profits in the others. If a company earns $3 a share in two divisions and loses $1 in a third, $26 looks like 13 times earnings. Without the third it is less than 9.</td></tr>
</tbody></table></div>
<p>His advice on selling is short: trade the bad ones, invest in the good ones. If an average company was simply mispriced, sell when the price is right. If the event led you to an excellent one, keep it.</p>
<h2 id="leaps">Borrowing with a safety net: long options</h2>
<p>Sometimes Greenblatt liked a stock but could not rule out a disaster. Then he bought a call option with two years or more to run, known as LEAPS. It is the right to buy the stock at a fixed price until a fixed day. He looks at it as a loan. You own the gains on a share you have not paid for, and if it falls you walk away from the loan. The price of the option is the interest and the insurance, paid in advance.</p>
<form data-tool="leaps"><div class="controls">${field('Price of the stock, $', 'px', 77, 0.01, 'min="0"')}${field('Fixed price, $', 'k', 80, 0.01, 'min="0"')}${field('Price of the option, $ a share', 'c', 14, 0.01, 'min="0"')}${field('Months it runs', 'm', 25, 1, 'min="1"')}</div>
<p class="quick-links">Try: <button type="button" class="link-btn" data-leaps="77|80|14|25">Wells Fargo, 1992</button></p>
<div class="panel" data-out aria-live="polite"></div></form>
<p><strong>Wells Fargo, December 1992.</strong> California property was in its worst slump since the 1930s, and for each $77 share the bank had $249 of commercial property loans. Yet it earned about $36 a share before losses on loans, half of its doubtful loans were still being paid on time, and it had not had a losing year in 140 years. He saw a stock that would either double or, with a small chance, be wiped out. With the option he could lose $14 instead of $77. By September 1994 the stock was at $160.</p>
<p>Two of his rules keep this from being a lottery ticket. Decide on the company first, and look at options only afterwards. And he advises against holding more than 10–15% of your money in them. If the stock stands still for two years, its owner has lost nothing and you have lost everything.</p>
<h2 id="where">Where the news is filed</h2>
<p>Every one of these events has to be reported to the SEC, and reading the reports is free. You can search them by form at <a href="https://www.sec.gov/edgar/search/" rel="noopener">EDGAR</a>.</p>
<div class="table-wrap"><table class="playbook"><tbody>
<tr><th scope="row">Form 10</th><td>A spin-off: the business, the reasons, the debt and the managers’ share plan</td></tr>
<tr><th scope="row">Form S-4</th><td>A merger or rescue in which owners are paid in new stock or bonds</td></tr>
<tr><th scope="row">Schedule 13D</th><td>Somebody owns more than 5% and wants a say. Often the first sign of change</td></tr>
<tr><th scope="row">Schedule TO</th><td>An offer to buy shares from every owner, by an outsider or by the company itself</td></tr>
<tr><th scope="row">Schedule 13E-3</th><td>Insiders want to take the company private. It has to tell you more than most filings, so read it closely</td></tr>
<tr><th scope="row">Form 8-K</th><td>Something important has just happened: a sale, a bankruptcy, a new boss</td></tr>
<tr><th scope="row">Proxy statement (DEF 14A)</th><td>What the managers own and how they are paid</td></tr></tbody></table></div>
<p>One good idea every two or three months is plenty, he says, and five to eight at a time are enough. By the figures he quotes, eight stocks from different industries already remove about 81% of the risk that belongs to single companies, and 32 remove 96%. No number of stocks protects you from a falling market. For that he keeps money he will need in the next two or three years out of stocks altogether.</p>
<h2 id="evidence">What the research says</h2>
<p>The study in the book covered 25 years to 1988. Spin-offs beat the S&amp;P 500 by about 10 points a year in their first three years, and their parents did better than other companies in their industry too. The best stretch was the second year, after the forced selling had stopped. Later work points the same way with smaller numbers: S&amp;P found that buying every US spin-off of the past three years beat the market by <a href="https://www.spglobal.com/marketintelligence/en/news-insights/research/capital-market-implications-of-spinoffs" rel="noopener">0.48% a month from 1998 to 2016</a>. An edge that has been in print since 1997 has probably shrunk. You can find new ones among the Form 10 filings on <a href="https://www.sec.gov/cgi-bin/browse-edgar?action=getcurrent&type=10-12B" rel="noopener">the SEC’s site</a>.</p>
<p>For mergers, a review of <a href="https://corpgov.law.harvard.edu/2024/10/15/how-deals-die/" rel="noopener">5,058 agreements signed from 1996 to 2020</a> found that 9% to 12% did not close as announced.</p>
${faqHtml(faq)}
<h2>Source and limits of this page</h2>
<p class="note">Based on You Can Be a Stock Market Genius by Joel Greenblatt (Simon &amp; Schuster, 1997), in our own words. The 1963 deal comes from Inside the Investments of Warren Buffett by Yefei Lu (Columbia, 2016), and the example of new shares at a discount from Margin of Safety by Seth Klarman (HarperBusiness, 1991). The calculators leave out dividends, trading costs, taxes and the cost of borrowing shares. When you are paid in shares of the buyer, the gap is only safe if you sell those shares short, which has risks of its own. We are not affiliated with or endorsed by the authors or publishers. Not investment advice.</p>`;
  return bookPage(url, {
    slug: 'greenblatt-special-situations', who: 'Joel Greenblatt', name: 'Merger and spin-off calculators', title: 'Merger Arbitrage and Spin-Off Calculators (Break-Even Odds, Stub Value)',
    description: 'How sure do you have to be that a takeover closes? What are you paying for the rest of a company after a spin-off? What is a rights offer worth? Three calculators and a checklist from Joel Greenblatt’s methods, with real cases.',
    body, faq,
  });
}
