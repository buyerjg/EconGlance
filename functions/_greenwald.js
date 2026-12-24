// /playbooks/greenwald-earnings-power-value — Bruce Greenwald's three values: assets rebuilt, earnings without growth, and growth only
// behind a moat. Arithmetic: threeValues in functions/_quality.js; in the browser "epv", "fret", "trace" and "width" in public/books.js.
import { companyName } from './_fin.js';
import { escapeHtml as e } from './_lib.js';
import { has, p0, p1, usd, short, day, n0, num, bookPage, faqHtml, field, saveBar, wanted, nameLink, tickerForm, missing, unavailable } from './_books.js';
import { loadRow, loadLists, threeValues, last } from './_quality.js';

const PATH = '/playbooks/greenwald-earnings-power-value';
const kind = (x) => (x.av <= 0 ? 'moat' : x.ratio > 1.25 ? 'moat' : x.ratio >= 0.75 ? 'even' : 'less');
const CASE = {
  moat: ['It earns more than its assets explain.', 'A rival could rebuild this business for less than its earnings are worth, and yet nobody has. Something keeps them out. Find out what it is before you pay for it: customers who would not bother to switch, a patent or license, or a scale that newcomers cannot match in the same market. If you cannot name it, expect profit to fall toward the first line.'],
  even: ['It earns about what its assets are worth.', 'That is what competition normally does. Growth adds nothing here, because every new dollar earns only what it costs. The stock is worth buying if it is clearly cheaper than both values.'],
  less: ['It earns less than its assets are worth.', 'Either the business is run badly or its industry has too much of everything. The assets are worth the first line only to somebody who uses them better. Without a sale, new managers or closures, this is how a cheap stock stays cheap.'],
};

// Five years of profit, what was paid out of it (dividends and buybacks, less shares sold), and how much sales grew.
const five = (r) => {
  const n = Math.min(5, r.ni.length - 1), add = (v) => (v || []).slice(-n).reduce((a, x) => a + (x || 0), 0), ni = add(r.ni), out = Math.max(0, add(r.div) + add(r.bb) - add(r.iss));
  return { n, ni, out, pay: ni > 0 ? Math.max(0, Math.min(100, Math.round((100 * out) / ni))) : 60, grew: last(r.rev) - r.rev[r.rev.length - 1 - n] };
};
// Share of last year's profit that sales growth of g% uses up in plant, customer bills and stock.
const needs = (r, g) => { const cap = Math.max(0, (last(r.ppe) || 0) + (last(r.rec) || 0) + (last(r.inv) || 0) - (last(r.pay) || 0)); return Math.max(0, Math.min(100, Math.round((g * cap) / last(r.ni)))); };
// What he and his co-authors worked out for the book, and what the stock then returned a year (tables Ex3.3, Ex4.11 and Ex4.12).
const TRIED = [['WD-40, September 1998', '9.7%', '9.2%', '10.8%', '5.3%'], ['WD-40, September 2000', '9.0%', '8.9%', '13.7%', '3.8%'], ['Intel, March 1999', '7.9%', '0.6%', '0.7%', '4.7%'], ['Intel, March 2003', '6.1%', '5.6%', '10.2%', '10.3%']];
const NOTE = [['Seller', 'Who is selling this to me, and why at this price?'], ['Key number', 'Which one number decides whether I am right?'], ['Owners', 'Who else owns it, and are its managers buying or selling?'], ['Habit', 'Which of my old mistakes could this be?']];

export async function greenwaldValue(env, url) {
  const raw = wanted(url);
  let L = null, X = null;
  try { [L, X] = await Promise.all([loadLists(env), raw ? loadRow(env, raw) : null]); } catch (err) { L = null; }
  if (!L || !L.green) return unavailable('Earnings power value');
  const G = L.green, when = L.period ? day(L.period) : 'the latest quarter-end', share = (k) => p0((100 * k) / G.n);

  let check = '', ret = { mv: 4000, ni: 240, pay: 60, use: 5 }, tr = null;
  if (raw && !X) check = missing(raw);
  else if (raw) {
    const r = X.r, x = threeValues(r), T = e(r.t);
    if (!x) check = `<div class="panel" id="result"><h2>${nameLink({ ticker: r.t, name: r.name })}</h2><p>${r.fin ? 'This method does not work for banks, insurers, brokers and property companies. Their debt is part of the business, so earnings before interest mean little.' : 'Its filings do not show enough years of operating profit, or its debt or plant, for this calculation.'}</p></div>`;
    else {
      const k = kind(x), net = x.debt - x.cash, last1 = (100 * last(r.op)) / last(r.rev), out = has(x.ev) && x.epv > 0 ? 1 - x.epv / x.ev : null, odd = has(last1) && Math.abs(last1 - x.margin) > Math.max(3, 0.3 * Math.abs(x.margin));
      if (r.px > 0 && last(r.ni) > 0) ret = { mv: Math.round(x.mc), ni: Math.round(last(r.ni)), pay: five(r).pay, use: needs(r, 3.5) };
      if (five(r).ni > 0) tr = five(r);
      const line = (name, v, how) => `<tr><th scope="row">${name}<div class="muted small">${how}</div></th>${num(short(v))}</tr>`;
      check = `<div class="panel" id="result"><h2>${nameLink({ ticker: r.t, name: r.name })}</h2>
<p><strong>${CASE[k][0]}</strong> ${CASE[k][1]}</p>
${has(out) ? `<p>${out > 0.05 ? `At ${usd(r.px)} (${e(when)}), about <strong>${p0(100 * out)}</strong> of what you pay is for growth that has not happened yet.` : out >= -0.05 ? `At ${usd(r.px)} (${e(when)}) you pay about what today’s earnings are worth. Any growth comes free.` : `At ${usd(r.px)} (${e(when)}) you pay ${p0(-100 * out)} less than today’s earnings are worth, if they last. The market thinks they will not. That is the question to answer.`}</p>` : x.epv <= 0 ? '<p>It has lost money on average, so its earnings are worth nothing until that changes.</p>' : ''}
<form data-tool="epv" data-v="${[last(r.rev), x.tax, x.extra, x.hard + x.soft, last(r.sga) || 0, x.owed, net, r.sh, r.px || 0].map((v) => +(+v).toFixed(3)).join('|')}"><div class="controls">${field('Operating margin, %', 'm', x.margin.toFixed(1), 0.1)}${field('Cost of capital, %', 'k', 9, 0.5, 'min="3"')}${field('Years of overhead to build the brand', 'y', 1, 0.5, 'min="0"')}</div>
<div data-out aria-live="polite"></div></form>
${odd ? `<p>Check the margin first. The box holds the ten-year average of ${p1(x.margin)}, but last year it was ${p1(last1)}. Decide which of the two is normal now.</p>` : ''}
<h3>How the numbers were made</h3>
<div class="table-wrap"><table class="playbook"><tbody>${line('Assets without cash and goodwill', x.hard, 'Taken from the balance sheet as they stand')}${x.soft ? line('Research, five years', x.soft, 'Recent years count more, as products age') : ''}${line('One year of overhead', x.brand, 'What it takes to find customers and train people again')}${line('Bills and other debts without interest', -x.owed, 'A new owner would get this credit too')}${line('<strong>Cost to rebuild</strong>', x.av, 'The first value')}</tbody></table></div>
<div class="table-wrap"><table class="playbook"><tbody>${line('Operating profit in a normal year', x.ebit, `Average margin of ${p1(x.margin)} on the latest sales`)}${line('After tax', x.after, `At ${p0(x.tax)}`)}${line('Depreciation beyond what upkeep costs', x.extra, 'Spending on growth is taken out of plant spending first')}${line('<strong>Earnings power</strong>', x.power, 'Divided by the cost of capital, this is the second value')}</tbody></table></div>
<p class="note">More on ${T}: <a href="/playbooks/buffett-stock-test?t=${encodeURIComponent(r.t)}#result">the Buffett test</a>, <a href="/playbooks/greenblatt-magic-formula?t=${encodeURIComponent(r.t)}#result">magic formula rank</a>, <a href="/playbooks/schilit-red-flags?t=${encodeURIComponent(r.t)}#result">accounting signs</a>, <a href="/playbooks/damodaran-value-calculator?t=${encodeURIComponent(r.t)}#result">a value with growth</a>.</p></div>`;
    }
  }
  const faq = [
    ['What is earnings power value?', 'The value of a company if it kept earning what it earns now and never grew. Take operating profit in a normal year after tax, add back depreciation that upkeep does not use, and divide by the return investors ask for. At 9%, each $1 of earnings power is worth about $11.'],
    ['Why ignore growth?', 'Because most growth is worth nothing. A company that invests $100 million at 10% when its money costs 10% has grown, and its owners are no richer. Growth adds value only when something keeps competitors away. It is also the hardest part to forecast, so he puts it last.'],
    ['Which cost of capital should I use?', 'Greenwald sets it by judgment: about 7% for steady companies such as utilities and food makers, 9% for an average one and 12% for risky, cyclical ones. Those were his figures for 2020, when interest rates were lower than now.'],
    ['Should I wait until a recession is over?', 'Fewer than one year in seven is a serious recession, and most are short. A company at 15 times earnings that loses two whole years of profit has lost about 13% of its value. Prices often fall by much more than that, which is where the chances come from. What matters is that it survives, so look at its debt first.'],
    ['What if nothing is cheap enough?', 'Decide in advance what you will do then, because the urge to buy something is strong. He suggests a mix of cash and a broad fund, set beforehand. Spread the rest over about 30 stocks in different industries, unless other people manage most of your money.'],
    ['Why rebuild the brand from overhead costs?', 'A newcomer has to find customers, train people and build systems, and none of that is on the balance sheet. He estimates it as one to three years of selling and administrative cost, plus several years of research. We start with one year. Move it to three and see whether the conclusion changes.'],
    ['When does this fail?', 'When the past margin says little about the future: a young company, a one-time boom, or an industry that has just changed. It also misreads companies whose assets are carried far from their real value, such as old land or recent takeovers. Banks and insurers need another method.'],
  ];
  const f1 = (g, k) => (1 / ((k - g) / 100)).toFixed(0);
  const body = `<h1>What is a company worth if it never grows?</h1>
<p class="lede">Bruce Greenwald taught value investing at Columbia, the school where Benjamin Graham once taught Warren Buffett. He puts three values next to each other: what the assets would cost to rebuild, what today’s earnings are worth, and what you are asked to pay. The gaps between them tell you more than any forecast.</p>
${tickerForm(PATH, raw, 'Value a company', 'Work it out', 'HSY')}
${check}
<h2 id="three">What the gap tells you</h2>
<p>We ran the first two values for ${n0(G.n)} US companies, with 9% as the cost of capital and one year of overhead.</p>
<div class="table-wrap"><table class="playbook"><thead><tr><th>Earnings against assets</th><th>What it means</th><th class="num">Companies</th></tr></thead><tbody><tr><th scope="row">Worth clearly more</th><td>Something keeps competitors out. Growth can be worth paying for</td>${num(share(G.moat))}</tr><tr><th scope="row">About equal</th><td>Normal competition. Growth is worth nothing</td>${num(share(G.even))}</tr><tr><th scope="row">Worth clearly less</th><td>Badly run, or too much capacity. It needs a change to be worth its assets</td>${num(share(G.less))}</tr></tbody></table></div>
<p>“Clearly” means a gap of more than 25%. The line between the groups moves with your assumptions, so do not read much into a company that sits close to it.</p>
<h2 id="dcf">Why he does not start with a forecast</h2>
<p>In most valuations, nearly all of the value comes from the years after the forecast ends, and that part is one small sum: 1 divided by the discount rate minus growth. Move each number by one point and look what happens to the price you would pay for $1 of cash.</p>
<div class="table-wrap"><table><thead><tr><th>Discount rate and growth</th><th class="num">Worth, per $1</th></tr></thead><tbody>${[[11, 4], [10, 5], [9, 6]].map(([k, g]) => `<tr><th scope="row">${k}% and ${g}%</th>${num(`$${f1(g, k)}`)}</tr>`).join('')}</tbody></table></div>
<p>All three are reasonable guesses, and the last answer is more than twice the first.</p>
<h2 id="return">What return can you expect from a great company?</h2>
<p>For a company with a moat he does not guess a value. He estimates the return at today’s price and compares it with the market’s. Three things add up: what you are paid, what growth brings by itself, and what managers do with the rest. Then he takes something off, because no moat lasts forever.</p>
<form data-tool="fret"><div class="controls">${field('Market value, $ million', 'mv', ret.mv, 1, 'min="0"')}${field('Profit in a normal year, $ million', 'ni', ret.ni, 1)}${field('Paid out in dividends and buybacks, %', 'pay', ret.pay, 5, 'min="0"')}${field('Growth by itself, %', 'g', 3.5, 0.5)}${field('Profit that this growth uses up, %', 'use', ret.use, 5, 'min="0"')}${field('Value made per $1 of the rest', 'f', 1, 0.1, 'min="0"')}${field('Years until half the edge is gone', 'h', 50, 5, 'min="5"')}${field('Return you ask for, %', 'k', 8, 0.5, 'min="1"')}</div><p class="quick-links">From the book: <button type="button" class="link-btn" data-fret="403|23|86|4|4|1.5|50|8">WD-40, 1998</button> <button type="button" class="link-btn" data-fret="194000|5900|60|8.5|17|0.5|30|12">Intel, 1999</button> <button type="button" class="link-btn" data-fret="232000|12300|80|4|13|0|40|10">Intel, 2018</button></p><div class="panel" data-out aria-live="polite"></div></form>
${raw && ret.mv !== 4000 ? `<p>The boxes hold ${e(raw)}’s market value, last year’s profit, the share of profit paid out over five years after shares sold, and a rough guess of what 3.5% growth would cost it.</p>` : ''}
<ul><li><strong>Growth by itself</strong> comes from ordinary business, without takeovers. It is usually close to growth of the whole economy.</li><li><strong>Profit that this growth uses up</strong>: more sales need more stock, unpaid bills and plant. WD-40 needed 14 cents for each new dollar of sales, Intel 45 cents.</li><li><strong>Value made per $1 of the rest</strong>: $1 is fair for most. Use $0.50 for managers who overpay for takeovers and $1.50 to $2 for growth inside the market they already lead.</li><li><strong>Years until half the edge is gone</strong>: he gives Coca-Cola about 80 and technology companies 15 to 20. A simple guess is that an edge lasts as long again as it has lasted so far.</li></ul>
<h3>Did it work?</h3>
<p>For the second edition the authors worked out the return on two companies at earlier dates, then compared it with what the stock did. The estimates leave out the wear on the edge.</p>
<div class="table-wrap"><table class="playbook tw-4"><thead><tr><th>Bought</th><th class="num">Expected a year</th><th class="num">Next 5 years</th><th class="num">Next 15 years</th><th class="num">S&amp;P 500, 15 years</th></tr></thead><tbody>${TRIED.map(([n, x, f5, f15, sp]) => `<tr><th scope="row">${n}</th><td class="num" data-l="Expected a year">${x}</td><td class="num" data-l="Next 5 years">${f5}</td><td class="num" data-l="Next 15 years">${f15}</td><td class="num" data-l="S&amp;P 500, 15 years">${sp}</td></tr>`).join('')}</tbody></table></div>
<p>Intel is the lesson. Its sales went from $29 billion in 1999 to more than $70 billion in 2018, and it stayed the leader in its market. The stock still returned about 2% a year from January 2000, because the price at the start already held decades of growth.</p>
<h2 id="wait">Do you need the price to rise?</h2>
<p>Suppose the whole business is worth $500 million, earns $50 million a year, and you buy it for half. Now suppose that the market never notices. This is what you make each year while you wait.</p>
<div class="table-wrap"><table class="playbook"><thead><tr><th>The managers</th><th class="num">You make a year</th></tr></thead><tbody><tr><th scope="row">Pay out all the profit</th>${num('20%')}</tr><tr><th scope="row">Keep half and invest it well</th>${num('20%')}</tr><tr><th scope="row">Keep half and waste half of that</th>${num('15%')}</tr><tr><th scope="row">Also run the business so badly that it earns half as much</th>${num('7.5%')}</tr></tbody></table></div>
<p>With good managers you can wait for as long as it takes. With bad ones, waiting eats your discount. Buy only if you can see what will remove them: a large owner who pushes, a sale, or a new boss with the power to change things. This is what people mean by a value trap.</p>
<h2 id="moat">How wide is the moat, in years?</h2>
<p>A newcomer needs a certain share of the market to survive. Customers change supplier at a certain speed. Divide one by the other and you know how long the newcomer has to lose money.</p>
<form data-tool="width"><div class="controls">${field('Share a newcomer needs, %', 'need', 20, 1, 'min="0"')}${field('Share that changes hands a year, %', 'move', 0.2, 0.1, 'min="0"')}</div><p class="quick-links">His examples: <button type="button" class="link-btn" data-width="20|0.2">cola</button> <button type="button" class="link-btn" data-width="2|1">luxury cars</button></p><div class="panel" data-out aria-live="polite"></div></form>
<p>A famous name is not enough. Everybody knows the luxury car brands, but a newcomer can live on 2% of the market, so carmakers with strong names have earned ordinary returns.</p>
<h2 id="magna">All of it at work: Magna, March 2009</h2>
<p>Magna makes car parts. In March 2009 carmakers were failing, and its shares cost $20. The authors work through it line by line in the book.</p>
<div class="table-wrap"><table class="playbook"><tbody><tr><th scope="row">Price of all its shares</th>${num('$2.2B')}</tr><tr><th scope="row">Cash it held, after debt</th>${num('$1.7B')}</tr><tr><th scope="row">Cost to rebuild, with the cash</th>${num('$12.2B')}</tr><tr><th scope="row">Earnings power, with the cash</th>${num('$10.9B')}</tr></tbody></table></div>
<p>The two values are close, so this was an ordinary company without a moat, and growth was worth nothing. That did not matter. You paid $0.5 billion for a business worth around $9 billion. The shares rose 26% a year over the next ten years.</p>
<p>At a price like that, the real work is to ask what could make it worthless. They checked three things: whether it could go bankrupt, whether the family in control could take the money, and whether the profit was invented.</p>
<h2 id="trace">Can the profit be real?</h2>
<p>Profit has to end up somewhere. It is paid out, it piles up as cash, or it is invested so that sales can grow. Take the first two away and divide the rest by the growth in sales. Magna needed 17 cents for each new dollar of sales. Enron would have needed more than $3.</p>
<form data-tool="trace"><div class="controls">${field('Profit over five years, $ million', 'p', tr ? Math.round(tr.ni) : 2650, 1)}${field('Dividends and buybacks, less shares sold, $ million', 'd', tr ? Math.round(tr.out) : 686, 1)}${field('Rise in cash after debt, $ million', 'c', tr ? '' : 512, 1)}${field('Growth in yearly sales, $ million', 's', tr ? Math.round(tr.grew) : 8359, 1)}</div><p class="quick-links">From the book: <button type="button" class="link-btn" data-trace="2650|686|512|8359">Magna, 2004–2008</button></p><div class="panel" data-out aria-live="polite"></div></form>
${tr ? `<p>Three boxes hold ${e(raw)}’s own figures for the last ${tr.n} years. Fill in the third yourself: cash minus debt in the latest report, less the same five years earlier.</p>` : ''}
<p>Pipelines, railroads and power companies need far more than $1 for each new dollar of sales, and that is normal. Compare a company with its rivals.</p>
${G.low.length ? `<h2 id="list">Selling for no more than today’s earnings are worth</h2>
<p>${n0(G.below)} companies worth $1 billion or more cost no more than their earnings power on ${e(when)}. These are the largest. The market expects many of them to earn less in the future, and it is often right. A price of 0.80 means 80 cents for each dollar of value. Compare the average margin with last year’s before you believe it.</p>
<div class="table-wrap"><table><thead><tr><th>Company</th><th class="num">Price</th><th class="num">Margin</th><th class="num">Last year</th></tr></thead><tbody>${G.low.slice(0, 25).map(([t, name, , pv, , m, m1]) => `<tr><td><a href="${PATH}?t=${encodeURIComponent(t)}#result"><strong>${e(t)}</strong></a> <span class="muted">${e(companyName(name))}</span></td>${num(pv.toFixed(2))}${num(p1(m))}${num(p1(m1))}</tr>`).join('')}</tbody></table></div>` : ''}
<h2 id="note">Who is on the other side?</h2>
<p>Every share you buy is sold by somebody who thinks you are paying enough. One of you is wrong. Answer these before you buy, and keep the notes of the stocks you passed on as well. Read them once a year. You are looking for the mistake that you make again and again.</p>
<form data-save="eg-greenwald-note" data-title="Who is selling to me, and why?" autocomplete="off"><div class="mq-notes"><label>Stock <input type="text" name="Stock" maxlength="40" placeholder="Name or ticker"></label>${NOTE.map(([n, q]) => `<label>${q} <textarea name="${n}" rows="2" maxlength="500"></textarea></label>`).join('')}</div>${saveBar}</form>
<p>Good answers to the first question: a fund that must sell, a company too small for large funds, a business that is dull or in the news for something bad, a division that has just been split off. For the third, see <a href="/insider-trading">what managers are buying and selling</a> and <a href="/13f">what the large funds own</a>.</p>
${faqHtml(faq)}
<h2>Source and limits of this page</h2>
<p class="note">Based on Value Investing: From Graham to Buffett and Beyond, 2nd edition, by Bruce Greenwald, Judd Kahn, Erin Bellissimo, Mark Cooper and Tano Santos (Wiley, 2020), in our own words. He adjusts each number by hand for the company in question. We cannot do that for ${n0(G.n)} companies, so plant and inventory are taken at book value, one-time charges stay in the profit, and plant spending that matches sales growth counts as growth, up to half of the total. Company figures come from annual reports filed with the SEC in XBRL${L.built ? `, last built ${e(L.built)}` : ''}. We are not affiliated with or endorsed by the authors or the publisher. Not investment advice.</p>`;
  return bookPage(url, {
    slug: 'greenwald-earnings-power-value', who: 'Bruce Greenwald', name: 'Earnings power value', title: 'Earnings Power Value Calculator: What a Company Is Worth Without Growth',
    description: `Type a ticker to see what a company’s assets would cost to rebuild, what its earnings are worth without growth, and how much of the price is hope. Based on Bruce Greenwald’s method, with SEC data for ${n0(G.n)} companies.`,
    body, faq,
  });
}
