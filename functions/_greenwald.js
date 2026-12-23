// /playbooks/greenwald-earnings-power-value — Bruce Greenwald's three values: assets rebuilt, earnings without growth, and growth only
// behind a moat. Arithmetic: threeValues in functions/_quality.js; in the browser "epv", "fret" and "width" in public/books.js.
import { companyName } from './_fin.js';
import { escapeHtml as e } from './_lib.js';
import { has, p0, p1, usd, short, day, n0, num, bookPage, faqHtml, field, wanted, nameLink, tickerForm, missing, unavailable } from './_books.js';
import { loadRow, loadLists, threeValues, last } from './_quality.js';

const PATH = '/playbooks/greenwald-earnings-power-value';
const kind = (x) => (x.av <= 0 ? 'moat' : x.ratio > 1.25 ? 'moat' : x.ratio >= 0.75 ? 'even' : 'less');
const CASE = {
  moat: ['It earns more than its assets explain.', 'A rival could rebuild this business for less than its earnings are worth, and yet nobody has. Something keeps them out. Find out what it is before you pay for it: customers who would not bother to switch, a patent or license, or a scale that newcomers cannot match in the same market. If you cannot name it, expect profit to fall toward the first line.'],
  even: ['It earns about what its assets are worth.', 'That is what competition normally does. Growth adds nothing here, because every new dollar earns only what it costs. The stock is worth buying if it is clearly cheaper than both values.'],
  less: ['It earns less than its assets are worth.', 'Either the business is run badly or its industry has too much of everything. The assets are worth the first line only to somebody who uses them better. Without a sale, new managers or closures, this is how a cheap stock stays cheap.'],
};

// Dividends as a share of profit over the record. kept leaves out half of the first and last year (scripts/financials.py).
const paid = (r) => { const s = r.ni.reduce((a, v) => a + v, 0) - (r.ni[0] + last(r.ni)) / 2; return has(r.kept) && s > 0 ? Math.max(0, Math.min(100, Math.round(100 * (1 - r.kept / s)))) : 60; };

export async function greenwaldValue(env, url) {
  const raw = wanted(url);
  let L = null, X = null;
  try { [L, X] = await Promise.all([loadLists(env), raw ? loadRow(env, raw) : null]); } catch (err) { L = null; }
  if (!L || !L.green) return unavailable('Earnings power value');
  const G = L.green, when = L.period ? day(L.period) : 'the latest quarter-end', share = (k) => p0((100 * k) / G.n);

  let check = '', ret = { mv: 4000, ni: 240, pay: 60 };
  if (raw && !X) check = missing(raw);
  else if (raw) {
    const r = X.r, x = threeValues(r), T = e(r.t);
    if (!x) check = `<div class="panel" id="result"><h2>${nameLink({ ticker: r.t, name: r.name })}</h2><p>${r.fin ? 'This method does not work for banks, insurers, brokers and property companies. Their debt is part of the business, so earnings before interest mean little.' : 'Its filings do not show enough years of operating profit, or its debt or plant, for this calculation.'}</p></div>`;
    else {
      const k = kind(x), net = x.debt - x.cash, last1 = (100 * last(r.op)) / last(r.rev), out = has(x.ev) && x.epv > 0 ? 1 - x.epv / x.ev : null, odd = has(last1) && Math.abs(last1 - x.margin) > Math.max(3, 0.3 * Math.abs(x.margin));
      if (r.px > 0 && last(r.ni) > 0) ret = { mv: Math.round(x.mc), ni: Math.round(last(r.ni)), pay: paid(r) };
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
<form data-tool="fret"><div class="controls">${field('Market value, $ million', 'mv', ret.mv, 1, 'min="0"')}${field('Profit in a normal year, $ million', 'ni', ret.ni, 1)}${field('Paid out in dividends and buybacks, %', 'pay', ret.pay, 5, 'min="0"')}${field('Growth without extra investment, %', 'g', 3.5, 0.5)}${field('Value made per $1 kept', 'f', 1, 0.1, 'min="0"')}${field('Years until half the edge is gone', 'h', 50, 5, 'min="5"')}</div><div class="panel" data-out aria-live="polite"></div></form>
${raw && ret.mv !== 4000 ? `<p>The first three boxes hold ${e(raw)}’s market value, last year’s profit and the share of profit paid out as dividends over the years. Add its buybacks to the third.</p>` : ''}
<ul><li><strong>Growth without extra investment</strong> is usually close to growth of the whole economy.</li><li><strong>Value made per $1 kept</strong>: $1 is fair for most. Use $0.50 for managers who overpay for takeovers and $1.50 to $2 for growth inside the market they already lead.</li><li><strong>Years until half the edge is gone</strong>: he gives Coca-Cola about 80 and technology companies 15 to 20.</li></ul>
<h2 id="moat">How wide is the moat, in years?</h2>
<p>A newcomer needs a certain share of the market to survive. Customers change supplier at a certain speed. Divide one by the other and you know how long the newcomer has to lose money.</p>
<form data-tool="width"><div class="controls">${field('Share a newcomer needs, %', 'need', 20, 1, 'min="0"')}${field('Share that changes hands a year, %', 'move', 0.2, 0.1, 'min="0"')}</div><p class="quick-links">His examples: <button type="button" class="link-btn" data-width="20|0.2">cola</button> <button type="button" class="link-btn" data-width="2|1">luxury cars</button></p><div class="panel" data-out aria-live="polite"></div></form>
<p>A famous name is not enough. Everybody knows the luxury car brands, but a newcomer can live on 2% of the market, so carmakers with strong names have earned ordinary returns.</p>
${G.low.length ? `<h2 id="list">Selling for no more than today’s earnings are worth</h2>
<p>${n0(G.below)} companies worth $1 billion or more cost no more than their earnings power on ${e(when)}. These are the largest. The market expects many of them to earn less in the future, and it is often right. A price of 0.80 means 80 cents for each dollar of value. Compare the average margin with last year’s before you believe it.</p>
<div class="table-wrap"><table><thead><tr><th>Company</th><th class="num">Price</th><th class="num">Margin</th><th class="num">Last year</th></tr></thead><tbody>${G.low.slice(0, 25).map(([t, name, , pv, , m, m1]) => `<tr><td><a href="${PATH}?t=${encodeURIComponent(t)}#result"><strong>${e(t)}</strong></a> <span class="muted">${e(companyName(name))}</span></td>${num(pv.toFixed(2))}${num(p1(m))}${num(p1(m1))}</tr>`).join('')}</tbody></table></div>` : ''}
${faqHtml(faq)}
<h2>Source and limits of this page</h2>
<p class="note">Based on Value Investing: From Graham to Buffett and Beyond, 2nd edition, by Bruce Greenwald, Judd Kahn, Erin Bellissimo, Mark Cooper and Tano Santos (Wiley, 2020), in our own words. He adjusts each number by hand for the company in question. We cannot do that for ${n0(G.n)} companies, so plant and inventory are taken at book value, one-time charges stay in the profit, and plant spending that matches sales growth counts as growth, up to half of the total. Company figures come from annual reports filed with the SEC in XBRL${L.built ? `, last built ${e(L.built)}` : ''}. We are not affiliated with or endorsed by the authors or the publisher. Not investment advice.</p>`;
  return bookPage(url, {
    slug: 'greenwald-earnings-power-value', who: 'Bruce Greenwald', name: 'Earnings power value', title: 'Earnings Power Value Calculator: What a Company Is Worth Without Growth',
    description: `Type a ticker to see what a company’s assets would cost to rebuild, what its earnings are worth without growth, and how much of the price is hope. Based on Bruce Greenwald’s method, with SEC data for ${n0(G.n)} companies.`,
    body, faq,
  });
}
