// /playbooks/seyhun-insider-buying-test — Nejat Seyhun: which purchases by company insiders have meant something.
// Trades: tt_insider_company and tt_insider_signals (SEC Form 4). Quarter-end price and company size: fin/q files. Calculator: public/books.js, "copies".
import { rpc, escapeHtml as e } from './_lib.js';
import { companyName, money, TICKER } from './_fin.js';
import { personName } from './insider-trading.js';
import { has, p0, usd, day, n0, num, pill, bookPage, faqHtml, field, wanted, tickerForm, unavailable } from './_books.js';
import { loadRow, loadLists, measures, place } from './_quality.js';

const PATH = '/playbooks/seyhun-insider-buying-test';
const TOP = /\b(ceo|cfo|chief executive|chief financial|president|chair)/i, VICE = /vice/i;
const isTop = (role) => TOP.test(role) && !VICE.test(role);
const plus = (v) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v).toFixed(1)} points`;
// How far the price moved the insiders' way in the next twelve months, against the average stock (chapter 3). WHO: purchases and sales together.
const WHO = [['Top executives', '5.0'], ['Other officers', '3.9'], ['Directors', '3.6'], ['Owners of more than 10%', '0.7']];
// [shares, all trades, purchases only, trades by top executives]
const SIZE = [['100 or fewer', '0.8', '0.8', '1.1'], ['101 to 1,000', '2.9', '4.3', '4.4'], ['1,001 to 10,000', '4.0', '6.4', '5.5'], ['More than 10,000', '4.4', '3.9', '6.1']];
// Large trades by top executives next to what else was known: [situation, after they bought, after they sold], points against the average stock.
const NEXT_TO = [['Cheap on book value (cheapest fifth)', '+11.1', '−1.7'], ['Expensive on book value (dearest fifth)', '−2.6', '−0.7'], ['Beat the market by 20% in the past year', '+12.2', '−0.7'], ['Trailed it by 20%', '+10.9', '−8.0'], ['Profit far above a year ago', '+6.1', '−0.8'], ['Profit far below a year ago', '+1.6', '−7.2']];

function read(d, X, L, today) {
  const from = new Date(today - 90 * 864e5).toISOString().slice(0, 10), T = (d.trades || []).filter((t) => t.filed >= from);
  const buys = T.filter((t) => t.code === 'P'), real = buys.filter((t) => t.role !== '10% owner' && !t.plan), by = {};
  for (const t of real) { const p = (by[t.owner_cik] ||= { name: t.owner, role: t.role, shares: 0, value: 0, last: '' }); p.shares += +t.shares; p.value += +t.value; if (t.d1 > p.last) p.last = t.d1; }
  const who = Object.values(by).sort((a, b) => b.value - a.value), sells = T.filter((t) => t.code === 'S' && t.role !== '10% owner'), sellers = new Set(sells.map((t) => t.owner_cik)).size;
  const free = sells.filter((t) => !t.plan && +t.shares > 0), out = new Set(free.map((t) => t.owner_cik)).size, got = free.length ? free.reduce((a, t) => a + +t.value, 0) / free.reduce((a, t) => a + +t.shares, 0) : null;
  const most = Math.max(0, ...who.map((p) => p.shares)), sum = who.reduce((a, p) => a + p.shares, 0), paid = sum ? who.reduce((a, p) => a + p.value, 0) / sum : null, px = X && X.r.px > 0 ? X.r.px : null;
  const top = who.some((p) => isTop(p.role)), topMost = Math.max(0, ...who.filter((p) => isTop(p.role)).map((p) => p.shares)), move = has(paid) && px ? 100 * (paid / px - 1) : null, cheap = X && L && L.score ? place(measures(X.r).pb, L.score.cuts.pb) : null;
  return { cheap, out, outTop: free.some((t) => isTop(t.role)), outMove: got && px ? 100 * (got / px - 1) : null, got, buys, who, sells, sellers, most, paid, px, top, topMost, move, mv: px ? px * X.r.sh : null };
}

// What the sales say when nobody bought: several people, no plan set up in advance, and not simply cashing in after a rise.
function sold(z) {
  const who = z.sellers === 1 ? 'One officer or director' : `${z.sellers} officers and directors`;
  if (!z.out) return `${who} sold in that time, all under plans set up in advance. That says nothing about what they think now.`;
  const n = z.out === 1 ? 'One of them' : `${z.out} of them`, drop = has(z.outMove) && z.outMove < -10, up = has(z.outMove) && z.outMove > 10;
  const lead = z.sellers === z.out ? `${who} sold in that time, not under a plan set up in advance.` : `${who} sold in that time. ${n} did so without a plan set up in advance.`, at = has(z.outMove) ? ` They got ${usd(z.got)} on average, ${Math.abs(z.outMove) < 1 ? 'about the same as' : `${Math.abs(z.outMove).toFixed(0)}% ${z.outMove > 0 ? 'above' : 'below'}`} the price at the end of the last quarter we have.` : '';
  if (z.out >= 3 && drop) return `${lead}${at} <strong>This is the kind of selling that meant something in his data:</strong> several people, after a fall. Find out what they might be worried about.`;
  if (z.out >= 3 && !up) return `${lead}${at} Three or more sellers with no buyer is worth a closer look. In his data such stocks trailed the average by about 5 points in the next year.`;
  return `${lead}${at} ${up ? 'Selling after a rise told nothing about the future in his data.' : 'One or two sellers say little. People sell to pay taxes or to buy a house.'}`;
}

export async function insiderTest(env, url) {
  const raw = wanted(url), ok = TICKER.test(raw);
  let S = null, d = null, X = null, L = null;
  try { [S, d, X, L] = await Promise.all([rpc(env, 'tt_insider_signals', { p_days: 45, p_limit: 40 }), ok ? rpc(env, 'tt_insider_company', { p_ticker: raw }) : null, ok ? loadRow(env, raw) : null, ok ? loadLists(env).catch(() => null) : null]); } catch (err) { S = null; }
  if (!S || !S.rows) return unavailable('The insider buying test');

  let check = '';
  if (raw) {
    const name = d ? companyName(d.issuer || raw) : raw, z = d ? read(d, X, L, Date.now()) : null, T = e(raw), link = d ? `<a href="/insider-trading/${encodeURIComponent(raw)}">${e(name)} (${T})</a>` : T;
    if (!z || !z.who.length) {
      check = `<div class="panel" id="result"><h2>${link}</h2><p><strong>No officer or director has bought on the open market in the past 90 days.</strong> ${z && z.buys.length ? 'There were purchases, but only by large outside owners or under plans set up in advance. Those told outsiders almost nothing in his data.' : 'That is normal. Most insiders are paid in shares and never buy any.'}</p>${z && z.sellers ? `<p>${sold(z)}</p>` : ''}</div>`;
    } else {
      const rows = [
        ['Someone at the top bought', z.top ? 'Yes: a chief executive, finance chief, president or chair' : 'Only directors or other officers', z.top, 'They know most. Directors come next. Big outside owners do not count'],
        ['They bought a lot', `The largest buyer took ${n0(Math.round(z.most))} shares`, z.most > 1000, 'More than 1,000 shares counts, more than 10,000 counts most'],
        ['More than one bought', z.who.length === 1 ? 'One person' : `${z.who.length} people`, z.who.length > 1, 'Two or three is better than one. Ten is no better than three'],
        ['Nobody sold', z.sellers ? `${z.sellers === 1 ? 'One insider' : `${z.sellers} insiders`} sold ${money(z.sells.reduce((a, t) => a + +t.value, 0))}` : 'No sales in the past 90 days', !z.sellers, 'If some buy and others sell, the message is mixed'],
        ['The price had not dropped much', has(z.move) ? `They paid ${usd(z.paid)} on average, ${Math.abs(z.move) < 1 ? 'about the same as' : `${Math.abs(z.move).toFixed(0)}% ${z.move > 0 ? 'above' : 'below'}`} the price at the end of the last quarter we have (${usd(z.px)})` : 'We have no quarter-end price to compare with', has(z.move) ? z.move > -10 : null, 'Many insiders buy because the price has dropped. Those who paid up knew more'],
        ['The stock is not expensive', has(z.cheap) ? `Cheaper on book value than ${z.cheap}% of US companies` : 'We cannot compare its book value', has(z.cheap) ? z.cheap > 20 : null, 'In the most expensive fifth, even large purchases by top executives did not help'],
      ];
      const yes = rows.filter((q) => q[2] === true).length, avg = z.top ? (z.topMost > 10000 ? 6.7 : z.topMost > 1000 ? 5 : 1) : z.most > 10000 ? 4.2 : z.most > 1000 ? 3.2 : z.most > 100 ? 2 : 1;
      check = `<div class="panel" id="result"><h2>${link}</h2>
<p><strong>${z.who.length === 1 ? 'One officer or director' : `${z.who.length} officers and directors`} bought ${money(z.who.reduce((a, p) => a + p.value, 0))} in the past 90 days. ${yes} of 6 signs are there.</strong> ${avg > 1 ? `In his data, following trades ${z.top ? 'by top executives' : 'by insiders'} of this size was worth about ${avg.toFixed(1)} points over the next year. That is an average of thousands of purchases and sales. About half of them did worse than the market.` : 'Purchases this small told outsiders almost nothing in his data.'}</p>
<div class="table-wrap"><table class="playbook"><thead><tr><th>Sign</th><th>${T}</th><th></th></tr></thead><tbody>${rows.map(([a, got, v, how]) => `<tr><th scope="row">${a}<div class="muted small">${how}</div></th><td>${got}</td><td>${pill(v, 'Yes', 'No')}</td></tr>`).join('')}</tbody></table></div>
<div class="table-wrap"><table><thead><tr><th>Who bought</th><th class="num">Shares</th><th class="num">Value</th><th class="num">Last trade</th></tr></thead><tbody>${z.who.slice(0, 8).map((p) => `<tr><td>${e(personName(p.name))} <span class="muted">${e(p.role)}</span></td>${num(n0(Math.round(p.shares)))}${num(money(p.value))}${num(e(day(p.last).replace(/, \d{4}$/, '')))}</tr>`).join('')}</tbody></table></div>
<p class="muted small">${has(z.mv) ? `Market value about ${money(z.mv * 1e6)}. ${z.mv < 1000 ? 'Insider purchases told more in small companies like this one.' : z.mv > 10000 ? 'In companies this large the effect was weakest.' : ''} ` : ''}Trades under plans set up in advance and by large outside owners are left out.</p></div>`;
    }
  }
  const faq = [
    ['Is it legal to follow insiders?', 'Yes. Officers, directors and owners of more than 10% have to report their trades to the SEC within two business days on Form 4, and anyone can read it. Trading on secret information is illegal for them and for you.'],
    ['Do I have to be fast?', 'No. In his data two thirds of the effect came within six months, and little of it in the days after the report became public. Waiting a month for the report cost outsiders about half a point. That was when reports took weeks. Today they take two days.'],
    ['Can insiders sell again right after they buy?', 'They can, but they would have to give the profit back to the company. That rule covers any purchase and sale within six months. So a purchase is a promise to stay in for at least half a year. It also means that someone who has just sold cannot buy for a while, even if the price falls to where they would like to.'],
    ['Do insiders buy before a takeover?', 'Almost never, at least not in their own name. In 1,913 takeovers their purchases did not tell which company would be next. That would be illegal and easy to prove. What they trade on is their view of the next year or two. It did help on the other side: companies that went shopping did better when their own insiders had been buying first.'],
    ['Does this still work?', 'Less evenly than it looks. His data end in 1996. In 2012 Lauren Cohen, Christopher Malloy and Lukasz Pomorski split insiders into those who trade in the same month every year and those who do not. The routine trades, more than half of all, predicted nothing. The others still did. So look for a purchase that is unusual for that person.'],
    ['Can I just copy every purchase?', 'He warns against it. Two professional newsletters that followed insiders trailed the index in the years he looked at. A single copied trade does worse than the market about half the time. Use it as one more question about a stock you already like.'],
  ];
  const since = S.since ? day(S.since) : '';
  const list = (r) => `<tr><td><a href="${PATH}?t=${encodeURIComponent(r.ticker)}#result"><strong>${e(r.ticker)}</strong></a> <span class="muted">${e(companyName(r.issuer || ''))}</span></td>${num(r.n)}${num(money(r.value))}${num(usd(r.price))}${num(e(day(r.filed).replace(/, \d{4}$/, '')))}</tr>`;
  const body = `<h1>Insider buying: which purchases mean something?</h1>
<p class="lede">When the people who run a company buy its shares with their own money, it is worth a look. Most of the time it still means little. Nejat Seyhun studied more than a million of their trades to find out which ones do. Type a ticker and we check the last 90 days against what he found.</p>
${tickerForm(PATH, raw, 'Check a company', 'Check the insiders', 'MTDR')}
${check}
<h2 id="found">What he found in a million trades</h2>
<p>The figures are points in the next twelve months, compared with the average stock. They count a rise after a purchase and a lag after a sale, so they show how well each group knew its own company.</p>
<div class="table-wrap"><table><thead><tr><th>Who traded</th><th class="num">Points</th></tr></thead><tbody>${WHO.map(([a, b]) => `<tr><th scope="row">${a}</th>${num(b)}</tr>`).join('')}</tbody></table></div>
<div class="table-wrap"><table><thead><tr><th>Shares</th><th class="num">All trades</th><th class="num">Purchases</th><th class="num">By top executives</th></tr></thead><tbody>${SIZE.map(([a, ...v]) => `<tr><th scope="row">${a}</th>${v.map(num).join('')}</tr>`).join('')}</tbody></table></div>
<p>The signs work together. Stocks that top executives bought in blocks of more than 10,000 shares beat the average by 8.9 points. Purchases made after the price had already begun to rise gained about 7 points, and those made after a fall only 2. In the smallest companies insiders did more than three times as well as in the largest. And a purchase means more when no colleague has sold in the past three months.</p>
<p>Trades of a million shares or more told nothing. Most were made by outside owners such as funds, not by people who work there. Those are often the ones that make the news.</p>
<p class="muted small">All US public companies, 1975 to 1994, measured from the day of the trade. If you wait for the report, purchases as a whole gained 2 points instead of 4.5. Following top executives who traded more than 10,000 shares was still worth 6.7.</p>
<h2 id="next">Put it next to what else you know</h2>
<p>A purchase by a top executive is worth more in some places than in others. The table shows what happened after their large trades.</p>
<div class="table-wrap"><table><thead><tr><th>The stock</th><th class="num">After they bought</th><th class="num">After they sold</th></tr></thead><tbody>${NEXT_TO.map(([a, b, c]) => `<tr><th scope="row">${a}</th>${num(b)}${num(c)}</tr>`).join('')}</tbody></table></div>
<p>The best place was a stock that nobody liked, cheap or beaten down, where the boss was buying. The worst was a beaten-down stock where the boss was selling. When the two disagreed, the insiders were the better guide. And it helps to look at the neighbors: for Ford, GM and Chrysler, what insiders did at the other two said more about a stock than what its own insiders did.</p>
<p class="muted small">More than 1,000 shares in the first four rows, more than 10,000 in the last two.</p>
<h2 id="sell">When selling means something</h2>
<ul><li><strong>Several sell and nobody buys.</strong> When three or more were selling, the stock trailed the average by 4.6 points. With a single seller it was 1.8.</li>
<li><strong>They sell although the price has not gone up.</strong> Selling after a rise is people cashing in, and those stocks did as well as any other. Selling after a flat or falling price was followed by a lag of about 5 points.</li>
<li><strong>It was not planned.</strong> Today many sales run under plans set up months before. Our check leaves them out.</li></ul>
<p>Even then most of these stocks still went up, only by less than others. A sale is a reason to look again, not a reason to bet against the company.</p>
${S.market && S.market.n > 100 ? `<h2 id="market">What insiders are doing across the market</h2>
<p><strong>In the past ${S.market.days} days insiders bought more than they sold in ${p0((100 * S.market.buy) / S.market.n)} of companies</strong> (${n0(S.market.buy)} of ${n0(S.market.n)} with trades). We leave out large outside owners and planned sales.</p>
<p>In his twenty years the average was 47%. It fell to 25% in 1982 and jumped to 78% in October 1987, right after the crash, when most people were selling. In the years after insiders had been mostly buying, the average stock gained 28.7%, and it rose in all seven of them. After years of mostly selling it gained 12.9%. So little buying was no signal to get out. Only a rush of buying said something, and that has been rare. It happened again in March 2020, when <a href="https://www.gurufocus.com/news/1089216/insider-buying-reaches-a-10year-high" rel="noopener">buyers outnumbered sellers by the most since 2009</a>.</p>
<p class="muted small">Executives get far more of their pay in shares now than they did then, and they sell many of them. So expect a lower figure than 47% in a normal month.</p>` : ''}
<h2 id="list">${S.rows.length} companies with these signs now</h2>
<p>In the past 45 days, officers or directors bought shares of ${n0(S.n)} companies. In these, at least two of them took more than 1,000 shares, one of them runs the company, and we have seen no insider sell since ${e(since)}, when our records begin. Largest purchases first.</p>
<div class="table-wrap"><table><thead><tr><th>Company</th><th class="num">Buyers</th><th class="num">Bought</th><th class="num">Price paid</th><th class="num">Filed</th></tr></thead><tbody>${S.rows.map(list).join('')}</tbody></table></div>
<p class="muted small">Purchases of $250,000 or more in total at $5 a share or more. Most are small companies, and their shares swing a lot. This is a list to start reading from. The <a href="/insider-trading">insider trading page</a> has every purchase and sale.</p>
<h2 id="luck">How many do you need before luck stops deciding?</h2>
<p>An average gain of a few points is small next to how far a single stock can move in a year. One copied trade is close to a coin toss. The more companies you spread it over, the more the average shows. He puts the number at 50 to 100.</p>
<form data-tool="copies"><div class="controls">${field('Companies you copy', 'n', 5, 1, 'min="1"')}${field('Gain over the market, points', 'edge', 5, 0.5)}${field('Trading costs, points', 'cost', 1, 0.1, 'min="0"')}${field('How far a stock strays from the market in a year, points', 'sd', 35, 5, 'min="1"')}</div><div class="panel" data-out aria-live="polite"></div></form>
${faqHtml(faq)}
<h2>Source and limits of this page</h2>
<p class="note">Based on Investment Intelligence from Insider Trading by H. Nejat Seyhun (MIT Press, 1998), in our own words. The figures are from chapters 2 to 5, 8, 10, 13 and 14. The six signs are his findings. The limits we use for them are ours: 90 days, 1,000 shares, a price no more than 10% below the last quarter-end and a book value that is not in the most expensive fifth. The calculator assumes that results spread evenly around the average, which makes the odds look a little better than they are. The later study is <a href="https://www.nber.org/papers/w16454">Decoding Inside Information</a> by Cohen, Malloy and Pomorski (Journal of Finance, 2012). Trades come from Form 4 filings with the SEC since ${e(since)}. We are not affiliated with or endorsed by the authors or the publishers. Not investment advice.</p>`;
  return bookPage(url, {
    slug: 'seyhun-insider-buying-test', who: 'Nejat Seyhun', name: 'The insider buying test', title: 'Insider Buying: Which Purchases Matter? Check Any Stock',
    description: `Check any US stock for six signs that made insider buying worth following in a study of a million trades: who bought, how much, how many, who sold and at what price. Plus ${S.rows.length} companies that show them now.`,
    body, faq,
  });
}
