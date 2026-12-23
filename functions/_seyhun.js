// /playbooks/seyhun-insider-buying-test — Nejat Seyhun: which purchases by company insiders have meant something.
// Trades: tt_insider_company and tt_insider_signals (SEC Form 4). Quarter-end price and company size: fin/q files. Calculator: public/books.js, "copies".
import { rpc, escapeHtml as e } from './_lib.js';
import { companyName, money, TICKER } from './_fin.js';
import { personName } from './insider-trading.js';
import { has, usd, day, n0, num, pill, bookPage, faqHtml, field, wanted, tickerForm, unavailable } from './_books.js';
import { loadRow } from './_quality.js';

const PATH = '/playbooks/seyhun-insider-buying-test';
const TOP = /\b(ceo|cfo|chief executive|chief financial|president|chair)/i, VICE = /vice/i;
const isTop = (role) => TOP.test(role) && !VICE.test(role);
const plus = (v) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v).toFixed(1)} points`;
// Yearly result against the average stock, counted from the month after the trade became public (chapter 14), or from the trade itself.
const WHO = [['Top executives', '+5.0'], ['Other officers', '+3.9'], ['Directors', '+3.6'], ['Owners of more than 10%', '+0.7']];
const SIZE = [['100 shares or fewer', '+0.8'], ['101 to 1,000', '+2.9'], ['1,001 to 10,000', '+4.0'], ['More than 10,000', '+4.4']];

function read(d, X, today) {
  const from = new Date(today - 90 * 864e5).toISOString().slice(0, 10), T = (d.trades || []).filter((t) => t.filed >= from);
  const buys = T.filter((t) => t.code === 'P'), real = buys.filter((t) => t.role !== '10% owner' && !t.plan), by = {};
  for (const t of real) { const p = (by[t.owner_cik] ||= { name: t.owner, role: t.role, shares: 0, value: 0, last: '' }); p.shares += +t.shares; p.value += +t.value; if (t.d1 > p.last) p.last = t.d1; }
  const who = Object.values(by).sort((a, b) => b.value - a.value), sells = T.filter((t) => t.code === 'S' && t.role !== '10% owner'), sellers = new Set(sells.map((t) => t.owner_cik)).size;
  const most = Math.max(0, ...who.map((p) => p.shares)), sum = who.reduce((a, p) => a + p.shares, 0), paid = sum ? who.reduce((a, p) => a + p.value, 0) / sum : null, px = X && X.r.px > 0 ? X.r.px : null;
  const top = who.some((p) => isTop(p.role)), topMost = Math.max(0, ...who.filter((p) => isTop(p.role)).map((p) => p.shares)), move = has(paid) && px ? 100 * (paid / px - 1) : null;
  return { buys, who, sells, sellers, most, paid, px, top, topMost, move, mv: px ? px * X.r.sh : null };
}

export async function insiderTest(env, url) {
  const raw = wanted(url), ok = TICKER.test(raw);
  let S = null, d = null, X = null;
  try { [S, d, X] = await Promise.all([rpc(env, 'tt_insider_signals', { p_days: 45, p_limit: 40 }), ok ? rpc(env, 'tt_insider_company', { p_ticker: raw }) : null, ok ? loadRow(env, raw) : null]); } catch (err) { S = null; }
  if (!S || !S.rows) return unavailable('The insider buying test');

  let check = '';
  if (raw) {
    const name = d ? companyName(d.issuer || raw) : raw, z = d ? read(d, X, Date.now()) : null, T = e(raw), link = d ? `<a href="/insider-trading/${encodeURIComponent(raw)}">${e(name)} (${T})</a>` : T;
    if (!z || !z.who.length) {
      check = `<div class="panel" id="result"><h2>${link}</h2><p><strong>No officer or director has bought on the open market in the past 90 days.</strong> ${z && z.buys.length ? 'There were purchases, but only by large outside owners or under plans set up in advance. Those told outsiders almost nothing in his data.' : `That is normal. Most insiders are paid in shares and never buy any.${z && z.sellers ? ` ${z.sellers === 1 ? 'One insider' : `${z.sellers} insiders`} sold in that time. People sell for many reasons, so that alone says little.` : ''}`}</p></div>`;
    } else {
      const rows = [
        ['Someone at the top bought', z.top ? 'Yes: a chief executive, finance chief, president or chair' : 'Only directors or other officers', z.top, 'They know most. Directors come next. Big outside owners do not count'],
        ['They bought a lot', `The largest buyer took ${n0(Math.round(z.most))} shares`, z.most > 1000, 'More than 1,000 shares counts, more than 10,000 counts most'],
        ['More than one bought', z.who.length === 1 ? 'One person' : `${z.who.length} people`, z.who.length > 1, 'Two or three is better than one. Ten is no better than three'],
        ['Nobody sold', z.sellers ? `${z.sellers === 1 ? 'One insider' : `${z.sellers} insiders`} sold ${money(z.sells.reduce((a, t) => a + +t.value, 0))}` : 'No sales in the past 90 days', !z.sellers, 'If some buy and others sell, the message is mixed'],
        ['The price had not dropped much', has(z.move) ? `They paid ${usd(z.paid)} on average, ${Math.abs(z.move) < 1 ? 'about the same as' : `${Math.abs(z.move).toFixed(0)}% ${z.move > 0 ? 'above' : 'below'}`} the price at the end of the last quarter we have (${usd(z.px)})` : 'We have no quarter-end price to compare with', has(z.move) ? z.move > -10 : null, 'Many insiders buy because the price has dropped. Those who paid up knew more'],
      ];
      const yes = rows.filter((q) => q[2] === true).length, avg = z.top ? (z.topMost > 10000 ? 6.7 : z.topMost > 1000 ? 5 : 1) : z.most > 10000 ? 4.2 : z.most > 1000 ? 3.2 : z.most > 100 ? 2 : 1;
      check = `<div class="panel" id="result"><h2>${link}</h2>
<p><strong>${z.who.length === 1 ? 'One officer or director' : `${z.who.length} officers and directors`} bought ${money(z.who.reduce((a, p) => a + p.value, 0))} in the past 90 days. ${yes} of 5 signs are there.</strong> ${avg > 1 ? `In his data, stocks bought ${z.top ? 'by top executives' : 'by insiders'} in this size went on to beat the average stock by about ${avg.toFixed(1)} points over the next year. That is an average of thousands of cases. About half of them did worse than the market.` : 'Purchases this small told outsiders almost nothing in his data.'}</p>
<div class="table-wrap"><table class="playbook"><thead><tr><th>Sign</th><th>${T}</th><th></th></tr></thead><tbody>${rows.map(([a, got, v, how]) => `<tr><th scope="row">${a}<div class="muted small">${how}</div></th><td>${got}</td><td>${pill(v, 'Yes', 'No')}</td></tr>`).join('')}</tbody></table></div>
<div class="table-wrap"><table><thead><tr><th>Who bought</th><th class="num">Shares</th><th class="num">Value</th><th class="num">Last trade</th></tr></thead><tbody>${z.who.slice(0, 8).map((p) => `<tr><td>${e(personName(p.name))} <span class="muted">${e(p.role)}</span></td>${num(n0(Math.round(p.shares)))}${num(money(p.value))}${num(e(day(p.last).replace(/, \d{4}$/, '')))}</tr>`).join('')}</tbody></table></div>
<p class="muted small">${has(z.mv) ? `Market value about ${money(z.mv * 1e6)}. ${z.mv < 1000 ? 'Insider purchases told more in small companies like this one.' : z.mv > 10000 ? 'In companies this large the effect was weakest.' : ''} ` : ''}Trades under plans set up in advance and by large outside owners are left out.</p></div>`;
    }
  }
  const faq = [
    ['Is it legal to follow insiders?', 'Yes. Officers, directors and owners of more than 10% have to report their trades to the SEC within two business days on Form 4, and anyone can read it. Trading on secret information is illegal for them and for you.'],
    ['Do I have to be fast?', 'No. In his data two thirds of the effect came within six months, and little of it in the days after the report became public. Waiting a month for the report cost outsiders about half a point. That was when reports took weeks. Today they take two days.'],
    ['What about insider sales?', 'Sales by insiders were followed by weaker prices on average, but people sell to pay taxes, buy a house or spread their money. Today many sales run under plans set up months before. We look at purchases, where there is only one good reason.'],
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
<p>Each figure is how much better the stock did than the average stock in the year after the purchase.</p>
<div class="table-wrap"><table><thead><tr><th>Who bought</th><th class="num">Points</th></tr></thead><tbody>${WHO.map(([a, b]) => `<tr><th scope="row">${a}</th>${num(b)}</tr>`).join('')}</tbody></table></div>
<div class="table-wrap"><table><thead><tr><th>How much they bought</th><th class="num">Points</th></tr></thead><tbody>${SIZE.map(([a, b]) => `<tr><th scope="row">${a}</th>${num(b)}</tr>`).join('')}</tbody></table></div>
<p>The signs work together. Top executives who bought more than 10,000 shares were followed by a gain of 8.9 points. Purchases made after the price had already begun to rise gained about 7 points, and those made after a fall only 2. In the smallest companies their edge was more than three times what it was in the largest. And a purchase means more when no colleague has sold in the past three months.</p>
<p class="muted small">All US public companies, 1975 to 1996, measured from the day of the trade. If you wait for the report, purchases as a whole gained 2 points instead of 4.5. For top executives with more than 10,000 shares it was still 6.7.</p>
<h2 id="list">${S.rows.length} companies with these signs now</h2>
<p>In the past 45 days, officers or directors bought shares of ${n0(S.n)} companies. In these, at least two of them took more than 1,000 shares, one of them runs the company, and we have seen no insider sell since ${e(since)}, when our records begin. Largest purchases first.</p>
<div class="table-wrap"><table><thead><tr><th>Company</th><th class="num">Buyers</th><th class="num">Bought</th><th class="num">Price paid</th><th class="num">Filed</th></tr></thead><tbody>${S.rows.map(list).join('')}</tbody></table></div>
<p class="muted small">Purchases of $250,000 or more in total at $5 a share or more. Most are small companies, and their shares swing a lot. This is a list to start reading from. The <a href="/insider-trading">insider trading page</a> has every purchase and sale.</p>
<h2 id="luck">How many do you need before luck stops deciding?</h2>
<p>An average gain of a few points is small next to how far a single stock can move in a year. One copied trade is close to a coin toss. The more companies you spread it over, the more the average shows. He puts the number at 50 to 100.</p>
<form data-tool="copies"><div class="controls">${field('Companies you copy', 'n', 5, 1, 'min="1"')}${field('Gain over the market, points', 'edge', 5, 0.5)}${field('Trading costs, points', 'cost', 1, 0.1, 'min="0"')}${field('How far a stock strays from the market in a year, points', 'sd', 35, 5, 'min="1"')}</div><div class="panel" data-out aria-live="polite"></div></form>
${faqHtml(faq)}
<h2>Source and limits of this page</h2>
<p class="note">Based on Investment Intelligence from Insider Trading by H. Nejat Seyhun (MIT Press, 1998), in our own words. The figures are from chapters 2 to 5 and 14. The five signs are his findings. The limits we use for them are ours: 90 days, 1,000 shares, and a price no more than 10% below the last quarter-end. The calculator assumes that results spread evenly around the average, which makes the odds look a little better than they are. The later study is <a href="https://www.nber.org/papers/w16454">Decoding Inside Information</a> by Cohen, Malloy and Pomorski (Journal of Finance, 2012). Trades come from Form 4 filings with the SEC since ${e(since)}. We are not affiliated with or endorsed by the authors or the publishers. Not investment advice.</p>`;
  return bookPage(url, {
    slug: 'seyhun-insider-buying-test', who: 'Nejat Seyhun', name: 'The insider buying test', title: 'Insider Buying: Which Purchases Matter? Check Any Stock',
    description: `Check any US stock for the five signs that made insider buying worth following in a study of a million trades: who bought, how much, how many, who sold and at what price. Plus ${S.rows.length} companies that show them now.`,
    body, faq,
  });
}
