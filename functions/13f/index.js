import { rpc, escapeHtml as e } from '../_lib.js';
import { page, html, SITE_NAME } from '../_layout.js';
import { money, dateText, investorLink, quarterName } from '../_fin.js';
import { quarterSlug, moveLists, subscribeForm, stockCell, whoList, FLOW_NOTE } from '../_moves.js';

// GET /13f — latest 13F filings from famous investors, newest first, with what each bought and sold.
export async function onRequestGet(context) {
  const { env, request } = context;
  const origin = new URL(request.url).origin;
  let feed = [], qtr = null;
  try {
    [feed, qtr] = await Promise.all([rpc(env, 'tt_13f_feed', { p_limit: 40 }), rpc(env, 'tt_13f_quarter', {})]);
  } catch (err) {
    return html(page({ title: `Latest 13F filings | ${SITE_NAME}`, description: '', path: '/13f', body: '<h1>Latest 13F filings</h1><p class="note">This page is temporarily unavailable. Try again in a few minutes.</p>' }), { status: 503, maxAge: 0 });
  }
  const qn = qtr ? quarterName(qtr.period) : '';
  const qs = qtr ? quarterSlug(qtr.period) : '';

  const top = (qtr && qtr.bought || []).slice(0, 8).map((s, i) =>
    `<tr><td class="num muted">${i + 1}</td><td>${stockCell(s.name, s.ticker, s.has_page !== false)}</td><td class="num">${s.n_buyers}</td><td>${whoList(s.who, 3)}</td></tr>`).join('');

  const cards = (feed || []).map((m) => {
    const c = m.counts || {};
    const head = `<a href="${investorLink(m.slug)}"><strong>${e(m.person || m.display_name)}</strong></a> <span class="muted">${e(m.display_name)}</span>`;
    const meta = `${e(quarterName(m.period))} 13F, filed ${e(dateText(m.filed))} · ${e(money(m.total_value))} in ${m.n_positions} positions`;
    const counts = m.prev_period ? `<p class="small muted">${c.new || 0} new, ${c.added || 0} added, ${c.reduced || 0} cut, ${c.sold || 0} sold out</p>` : '';
    const note = m.note ? `<p class="small note">${e(m.note)}</p>` : '';
    return `<article class="filing"><header><div>${head}</div><div class="small muted">${meta}</div></header>${note}${counts}${moveLists(m.buys, m.sells, { buyTitle: 'Biggest buys', sellTitle: 'Biggest sells', more: m.prev_period ? `<p class="small"><a href="${investorLink(m.slug)}#moves">See all ${(c.new || 0) + (c.added || 0)} buys and ${(c.reduced || 0) + (c.sold || 0)} sales</a></p>` : '' })}</article>`;
  }).join('');

  const body = `<h1>Latest 13F filings: what famous investors bought and sold</h1>
<p class="lede">Every quarter, investment firms managing over $100 million in US stocks report their holdings to the SEC on Form 13F. Here are the newest reports from Berkshire Hathaway, Stanley Druckenmiller, Bill Ackman and other well-known investors, with their biggest buys and sales.</p>
${subscribeForm({ title: 'Get an email when a new 13F comes out', text: 'We email you the biggest buys and sales the day a famous investor files. Free, unsubscribe any time.', source: '13f', button: 'Email me', all13f: true })}
${top ? `<h2 id="quarter">Most bought in ${e(qn)}</h2>
<p class="note">Stocks the most of these ${qtr.n_managers} investors opened or added to in ${e(qn)}. <a href="/13f/${e(qs)}">See the full ${e(qn)} list, including the most sold</a>.</p>
<div class="table-wrap"><table><thead><tr><th>#</th><th>Stock</th><th class="num">Investors buying</th><th>Who</th></tr></thead><tbody>${top}</tbody></table></div>` : ''}
<h2 id="filings">Newest filings</h2>
<div class="filings">${cards || '<p class="note">Filings are loading. Please check back shortly.</p>'}</div>
<h2 id="copy">Can you copy them?</h2>
<p>The fund manager Meb Faber tried it on paper. He bought the ten largest holdings of a famous investor in equal parts and updated the list every quarter, about seven weeks after the quarter had ended. Copying Berkshire Hathaway this way returned 10.5% a year from 2000 to 2014. The S&amp;P 500 returned 4.3%.</p>
<p>That looks easy. Now look at single years:</p>
<div class="table-wrap"><table><thead><tr><th>Berkshire copy against the S&amp;P 500</th><th class="num">Points</th></tr></thead><tbody>${[[2009, -5.5], [2010, -1.2], [2011, 9.4], [2012, -3.6], [2013, -6.6], [2014, -2.9]].map(([y, v]) => `<tr><th scope="row">${y}</th><td class="num">${v > 0 ? '+' : '−'}${Math.abs(v).toFixed(1)}</td></tr>`).join('')}</tbody></table></div>
<p>Five of the last six years were worse than the index. Most of the lead came from 2000 to 2002 and from 2008. Few people would have kept going.</p>
<h3>Twenty famous investors, not just one</h3>
<p>He did the same with twenty investors, among them David Tepper, Seth Klarman and David Einhorn. Every copy beat the S&amp;P 500 over the fifteen years. But the start date did a lot of the work: in 2000 the giant stocks in the index were wildly expensive, and almost anything else did better. A plain index of small companies returned 9.0% a year.</p>
<div class="table-wrap"><table><thead><tr><th>Return a year</th><th class="num">20 copies together</th><th class="num">S&amp;P 500</th></tr></thead><tbody>
<tr><th scope="row">2000 to 2006</th><td class="num">18.7%</td><td class="num">1.3%</td></tr>
<tr><th scope="row">2007 to 2014</th><td class="num">11.3%</td><td class="num">7.1%</td></tr>
</tbody></table></div>
<p class="muted small">Our sums from the yearly returns in the book, with the same money in each copy at the start of every year.</p>
<h3>How many holdings?</h3>
<div class="table-wrap"><table><thead><tr><th>What was copied, average of all investors, 2000 to 2014</th><th class="num">Return a year</th></tr></thead><tbody>
<tr><th scope="row">Only the largest holding</th><td class="num">8.8%</td></tr>
<tr><th scope="row">The three largest</th><td class="num">12.4%</td></tr>
<tr><th scope="row">The five largest</th><td class="num">13.2%</td></tr>
<tr><th scope="row">The ten largest, in equal parts</th><td class="num">13.3%</td></tr>
<tr><th scope="row">The ten largest, sized like the fund</th><td class="num">12.8%</td></tr>
</tbody></table></div>
<p>The largest holding is not the best idea. It is often just the one that has already gone up the most.</p>
<h3>If you want to try it</h3>
<ul>
<li><strong>Pick investors who hold for years.</strong> A report is up to 45 days old when it comes out, and a purchase in it can be 135 days old. In his test the delay cost about 1.5 points a year on average. For a fast trader the report is ancient history.</li>
<li><strong>Skip the funds you cannot see.</strong> Short sellers, computer-driven funds, funds that bet on currencies and commodities, and funds that buy one stock to sell another short. Bonds, short positions and most foreign stocks are not in the report, so you would copy half a bet.</li>
<li><strong>Mix investors who are different.</strong> One of them can lose interest, grow too big or simply be wrong for years. The copy of David Einhorn beat the index in every year from 2000 to 2006. From 2007 to 2014 it returned 2.7% a year and the index 7.1%.</li>
<li><strong>Stay away from the crowd.</strong> The stocks that hedge funds as a group love most have trailed the market by about 3 points a year. Valeant was in several of the best portfolios in 2015. It fell from $262 in August to about $70 in November. Dozens of funds sold in the summer, and nobody could see it until the middle of November.</li>
<li><strong>Beware of hindsight.</strong> He chose twenty investors who are famous because they had done well. Nobody knows which twenty will be famous in fifteen years.</li>
<li><strong>Use it for ideas first.</strong> A holding in a good portfolio is a reason to read the company’s report, not a reason to buy.</li>
</ul>
<p>Every <a href="/investors">investor page</a> has a calculator that splits your money over their largest holdings, so you can see what a copy would look like. You can leave out the largest.</p>
<p class="note">Based on Invest with the House by Mebane T. Faber (The Idea Farm, 2016), in our own words. His results are simulations without costs or taxes.</p>
<p class="note">${e(FLOW_NOTE)} 13F reports show US-listed stocks, ETFs and options held at quarter-end and are filed up to 45 days later; they leave out short positions, cash, bonds and non-US holdings. The people named are not affiliated with and do not endorse EconGlance. Not investment advice.</p>`;

  return html(page({
    title: `Latest 13F Filings: What Berkshire, Druckenmiller & Ackman Bought and Sold | ${SITE_NAME}`,
    description: `The newest 13F reports from famous investors${qn ? ` for ${qn}` : ''}: biggest buys, sales and new positions from Berkshire Hathaway, Stanley Druckenmiller, Bill Ackman and more.`,
    canonical: `${origin}/13f`, path: '/13f', body,
  }), { maxAge: 1800 });
}
