// Charlie Munger playbooks:
//   /playbooks/munger-stock-screen        ten-year business quality from SEC data (fin/munger.json in R2; cut-offs live here)
//   /playbooks/munger-decision-checklist  questions to answer before buying (public/munger.js scores them in the browser)
import { rpc, escapeHtml as e } from './_lib.js';
import { page, html, SITE_NAME } from './_layout.js';
import { TICKER, companyName, companyLink } from './_fin.js';
import { SRC, twins } from './_modern.js';
import { BOOKS_JS, field, mil } from './_books.js';

const has = (v) => v !== null && v !== undefined;
const p0 = (v) => (has(v) ? `${v.toFixed(0)}%` : '—');
const p1 = (v) => (has(v) ? `${v.toFixed(1)}%` : '—');
const sg = (v) => (has(v) ? `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v).toFixed(0)}%` : '—');
const usd = (v) => (has(v) ? `$${(+v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : '—');
const day = (d) => new Date(d + 'T12:00:00Z').toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
const median = (xs) => { const s = [...xs].sort((a, b) => a - b), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const mark = (v) => (v === true ? '<span class="pill up">Pass</span>' : v === false ? '<span class="pill down">Fail</span>' : '<span class="pill flat">No data</span>');
const BOOK = '<a href="https://www.stripe.press/poor-charlies-almanack" rel="noopener">Poor Charlie’s Almanack</a>';
const TEST_NAMES = { roc: 'return on capital', cash: 'cash', margin: 'margins', loss: 'steady profits', debt: 'debt', dil: 'share count' };
const WANT = 10; // yearly return used in the list, percent

// Growth in cash per share, forever, that a buyer at cash yield y (%) needs to earn r (%) a year: r = y(1+g) + g.
export const neededGrowth = (y, r) => ((r - y) / (100 + y)) * 100;

// One company's tests. r: row object from munger.json, px: share price or null.
export function evaluate(r, px) {
  const roc = (r.roc || []).filter(has), med = roc.length >= 7 ? median(roc) : null, worst = roc.length ? Math.min(...roc) : null;
  const years = has(r.ltd) && r.fcf3 > 0 ? r.ltd / r.fcf3 : null;
  const t = {
    roc: has(med) ? med >= 15 : null,
    cash: has(r.conv) ? r.conv >= 80 : null,
    margin: has(r.m0) && has(r.m1) ? r.m1 > 0 && r.m1 >= 0.9 * r.m0 : null,
    loss: has(r.losses) ? r.losses === 0 : null,
    // Unreported long-term debt is replaced by everything owed beyond a year: enough to pass on, not to fail on.
    debt: r.fin || !has(r.ltd) || !has(r.fcf3) ? null : r.fcf3 > 0 && years <= 4 ? true : r.ltd_known || r.fcf3 <= 0 ? false : null,
    dil: has(r.share_chg) ? r.share_chg <= 5 : null,
  };
  // Stricter: research counted as an investment, and shares handed to staff counted as a cost.
  const fcfs = has(r.fcf3) ? r.fcf3 - (r.m_sbc3 || 0) : null, now = { ...t,
    roc: t.roc && has(r.m_roca) && r.m_rnda ? r.m_roca >= 15 : t.roc,
    debt: t.debt === null || !has(r.m_nd) || fcfs === null ? t.debt : fcfs > 0 && r.m_nd / fcfs <= 4 ? true : r.m_known || fcfs <= 0 ? false : null };
  const passed = Object.values(t).filter((v) => v === true).length;
  const cps = r.fcf3 > 0 && r.shares > 0 ? r.fcf3 / r.shares : null;
  const y = px > 0 && cps ? (cps / px) * 100 : null;
  const odd = y !== null && y > 40; // price and share count on different bases (another share class, or a split)
  return { t, now, allNow: Object.values(now).every((v) => v === true), passed, all: passed === 6, med, worst, years, cps, yld: odd ? null : y, odd };
}

async function load(env) {
  const [data, p, obs] = await Promise.all([
    env.FIN && env.FIN.get ? env.FIN.get('fin/munger.json').then((o) => (o ? o.json() : null)) : null,
    rpc(env, 'tt_13f_prices').catch(() => null),
    rpc(env, 'tt_obs', { p_ids: ['DGS10'], p_start: new Date(Date.now() - 40 * 864e5).toISOString().slice(0, 10), p_monthly: false }).catch(() => ({})),
  ]);
  const pts = (obs && obs.DGS10) || [];
  return { data, px: (p && p.px) || {}, period: p && p.period, bond: pts.length ? { d: pts[pts.length - 1][0], v: +pts[pts.length - 1][1] } : null };
}

export async function mungerScreen(env, url) {
  let L = null;
  try { L = await load(env); } catch (err) { L = null; }
  if (!L || !L.data || !Array.isArray(L.data.rows)) return html(page({ title: `Munger stock screen | ${SITE_NAME}`, description: '', body: '<h1>The Munger stock screen</h1><p class="note">Data is temporarily unavailable.</p>' }), { status: 503, maxAge: 0 });
  const { data, px, period, bond } = L;
  const rows = data.rows.map((a) => { const r = Object.fromEntries(data.cols.map((k, i) => [k, a[i]])); r.px = has(px[r.cik]) ? +px[r.cik] : null; r.x = evaluate(r, r.px); return r; });
  const n = rows.length, cnt = (k) => rows.filter((r) => r.x.t[k] === true).length;
  const pass = rows.filter((r) => r.x.all).sort((a, b) => (b.x.yld ?? -1) - (a.x.yld ?? -1));
  const near = rows.filter((r) => r.x.passed === 5).sort((a, b) => b.revenue - a.revenue);
  const pday = period ? day(period) : 'the latest quarter-end';

  const raw = (url.searchParams.get('t') || '').trim().toUpperCase().slice(0, 12);
  let check = '';
  if (raw) {
    const r = TICKER.test(raw) ? rows.find((q) => q.ticker === raw) : null;
    if (!r) check = `<div class="panel" id="result"><p>We could not find annual figures for “${e(raw)}”. The screen covers about ${n.toLocaleString('en-US')} US-listed companies that file 10-K reports.</p></div>`;
    else {
      const x = r.x, y1 = +String(r.fy).slice(2);
      const line = (name, rule, got, v) => `<tr><th scope="row">${name}<div class="muted small">${rule}</div></th><td>${got}</td><td>${mark(v)}</td></tr>`;
      const debtText = has(r.fcf3) && r.fcf3 <= 0 ? 'No free cash flow on average' : has(x.years) && !r.fin ? `${x.years < 0.1 ? 'Less than 0.1' : x.years.toFixed(1)} years of cash${r.ltd_known ? '' : ' at most (debt not reported separately)'}` : 'Not comparable';
      check = `<div class="panel" id="result"><h2><a href="${companyLink(r.ticker)}">${e(companyName(r.name))} (${e(r.ticker)})</a></h2>
<p><strong>Passes ${x.passed} of the 6 tests.</strong>${r.fin ? ' It does not report current assets, which is typical of banks, insurers and property companies. Debt means something different for them, so this screen cannot judge them.' : ''}</p>
<div class="table-wrap"><table class="playbook"><thead><tr><th>Test</th><th>${e(r.ticker)}</th><th>Result</th></tr></thead><tbody>
${line('1. High return on capital', 'A typical (median) year at 15% or more', has(x.med) ? `${p0(x.med)} in a typical year; ${p0(x.worst)} in the worst${has(r.m_roca) && r.m_rnda ? `. With <a href="#now">research counted as capital</a>: ${p0(r.m_roca)}` : ''}` : 'Fewer than seven usable years', x.t.roc)}
${line('2. Profits arrive as cash', 'Free cash flow of at least 80% of reported profit over 10 years', has(r.conv) ? `$${(r.conv / 100).toFixed(2)} of cash for each $1 of profit` : 'Not enough data, or losses overall', x.t.cash)}
${line('3. Margins are holding', `${r.mkind === 'op' ? 'Operating' : 'Net profit'} margin of the last three years at least 90% of the first three`, has(r.m0) ? `${p1(r.m0)} then, ${p1(r.m1)} now` : 'Not enough data', x.t.margin)}
${line('4. No losing years', 'A profit in each of the last 10 years', has(r.losses) ? (r.losses ? `${r.losses} losing year${r.losses > 1 ? 's' : ''}` : 'None') : 'Fewer than 10 years of data', x.t.loss)}
${line('5. Little debt', 'Long-term debt could be repaid from four years of free cash flow', debtText, x.t.debt)}
${line('6. Owners are not diluted', 'No more than 5% more shares than nine years earlier, adjusted for splits', has(r.share_chg) ? `${sg(r.share_chg)} shares` : 'Not enough data', x.t.dil)}
</tbody></table></div>
<h3>Return on capital, year by year</h3>
<div class="table-wrap"><table><thead><tr>${r.roc.map((v, i) => `<th class="num">${y1 - 9 + i}</th>`).join('')}</tr></thead><tbody><tr>${r.roc.map((v) => `<td class="num">${p0(v)}</td>`).join('')}</tr></tbody></table></div>
${x.cps ? `<h3>What would you have to believe at today’s price?</h3>
<form class="controls" data-munger-price data-cps="${x.cps.toFixed(4)}" data-bond="${bond ? bond.v : ''}" data-past="${has(r.growth) ? r.growth : ''}"><label>Price today $ <input type="number" step="0.01" min="0" inputmode="decimal" name="price" value="${has(r.px) && !x.odd ? r.px : ''}"></label><label>Return you want, % a year <input type="number" step="0.5" min="1" max="30" name="want" value="${WANT}"></label></form><p data-munger-out aria-live="polite"></p>` : ''}
<p class="note">${x.cps ? `Free cash flow is operating cash flow minus capital spending, averaged over the last three fiscal years: ${usd(x.cps)} a share. The price filled in is from ${e(pday)}, implied by 13F filings; type today’s price for a current answer. ` : ''}Numbers are half the job. Finish with the <a href="/playbooks/munger-decision-checklist">decision checklist</a>.</p></div>`;
    }
  }

  const row = (r, cells) => `<tr><td><a href="/playbooks/munger-stock-screen?t=${encodeURIComponent(r.ticker)}#result"><strong>${e(r.ticker)}</strong></a> <span class="muted">${e(companyName(r.name))}</span></td>${cells}</tr>`;
  const num = (v) => `<td class="num">${v}</td>`;
  const steps = [
    ['roc', 'Return on capital of 15% or more in a typical year', 'Hold a stock for decades and your return ends up close to what the business earns on the money tied up in it, even if you got a bargain at the start. That was a central point of his 1994 talk to business students.'],
    ['cash', 'At least 80 cents of free cash for each dollar of profit', 'He disliked businesses whose profit has to go straight back into new equipment. We count what is left after capital spending.'],
    ['margin', 'Profit margins no worse than nine years ago, give or take a tenth', 'Rivals wear most companies down. Steady margins are the best sign in the accounts that something is keeping them out.'],
    ['loss', 'No losing year in ten', 'He preferred staying out of trouble to being clever.'],
    ['debt', 'Long-term debt worth four years of free cash flow or less', 'Borrowing is how a sound business gets ruined by one bad stretch.'],
    ['dil', 'Share count up by no more than 5%', 'He counted stock options as a real cost to owners. Buybacks work the other way.'],
  ];
  const strict = rows.filter((r) => r.x.allNow), link = (rs) => rs.map((r) => `<a href="/playbooks/munger-stock-screen?t=${encodeURIComponent(r.ticker)}#result">${e(r.ticker)}</a>`).join(', ');
  const out = pass.filter((r) => !r.x.allNow).sort((a, b) => b.revenue - a.revenue), come = strict.filter((r) => !r.x.all).sort((a, b) => b.revenue - a.revenue), research = rows.filter((r) => r.x.t.roc && has(r.m_roca) && r.m_rnda > 0.1 * r.revenue), less = research.filter((r) => r.m_roca < 15).length;
  const of = (k) => `<strong>${rows.filter((r) => r.x.now[k] === true).length.toLocaleString('en-US')}</strong> of ${n.toLocaleString('en-US')} pass`, was = (k) => `<strong>${cnt(k).toLocaleString('en-US')}</strong> of ${n.toLocaleString('en-US')} pass`;
  const changes = [
    { q: 'How much does it earn on its capital?', was: 'Net income is 15% or more of equity and long-term debt in a typical year.', wasN: was('roc'), now: 'The same, with the past five years of research counted as capital too, and written off evenly.', nowN: of('roc'),
      why: `Accounts treat a new factory as an investment and a new drug or chip design as a cost of the year. A company that lives on research therefore seems to need hardly any capital. That mattered less when the average company spent almost seven times as much on plant and equipment as on research, as in 1975. By 2015 it spent more on research (${SRC.rnd}).${research.length ? ` For most companies the change is small. But of the ${research.length} research-heavy ones that pass the plain test, ${less} no longer do.` : ''}` },
    { q: 'Could it repay its debts quickly?', was: 'Long-term debt is worth four years of free cash flow or less.', wasN: was('debt'), now: 'The same, but we take cash off the debt, and stock pay off the free cash flow.', nowN: of('debt'),
      why: `Munger and Buffett argued for years that stock options are pay, and pay is a cost. Accounting rules have agreed since 2005 and 2006 (${SRC.stockpay}), but cash flow still leaves stock pay out. Taking cash off the debt works the other way. A company that could repay everything tomorrow should not fail a debt test.` },
  ];
  const faq = [
    ['Did Charlie Munger use these exact numbers?', 'No. He refused to hand out a formula and said each company needs its own checklist. The ideas are his. The cut-offs of 15%, 80%, four years and so on are ours, chosen so the ideas can be tested on public filings.'],
    ['Why is Berkshire Hathaway not on the list?', 'Banks, insurers and holding companies do not report current assets, and their debt works differently, so the screen leaves them out. Munger kept a pile for things that were too hard to judge. This is ours.'],
    ['What is return on capital here?', 'Net income divided by shareholders’ equity plus long-term debt, at the balance-sheet date nearest the fiscal year-end. Heavy buybacks shrink equity and push the figure up, so treat very high numbers with care.'],
    ['Is a company that passes a good buy?', 'Only at the right price. Munger warned that great companies become bad investments when everyone agrees they are great, as happened in the early 1970s. Use the growth columns: if the price needs far more growth than the company has managed, someone is likely to be disappointed.'],
  ];
  // Coca-Cola since his 1996 talk: $125 billion then, by his figure; the share price of $52.63 at the end of 1996 is before the 2-for-1 split of 2012.
  const ko = rows.find((r) => r.ticker === 'KO'), koV = ko && ko.px && ko.shares ? (ko.px * ko.shares) / 1e6 : null, koY = period ? (new Date(period) - new Date('1996-07-20')) / 31557600000 : null;
  const cagr = (a, b, n) => 100 * (Math.pow(b / a, 1 / n) - 1), koG = koV && koY ? cagr(125000, koV, koY) : null, koS = ko && ko.px && koY ? cagr(26.315, ko.px, koY - 0.45) : null, koLeft = period ? 2034.5 - +period.slice(0, 4) - (+period.slice(5, 7)) / 12 : null;
  const body = `<p class="crumbs"><a href="/playbooks">Investor playbooks</a> · Charlie Munger</p>
<h1>The Munger stock screen: ${pass.length} US companies pass six tests of a great business</h1>
<p class="lede">Charlie Munger, Warren Buffett’s partner, wanted to own a few excellent businesses and then leave them alone. We turned his description of an excellent business into six tests and ran them on ten years of SEC filings from ${n.toLocaleString('en-US')} companies.</p>
<p class="note">The numbers only tell you what a business has been. For the people, the price and your own state of mind, use the <a href="/playbooks/munger-decision-checklist">Munger decision checklist</a>.</p>
<form class="controls" method="get" action="/playbooks/munger-stock-screen#result"><label>Check a company <input type="text" name="t" value="${e(raw)}" placeholder="Ticker, e.g. COST" autocomplete="off" maxlength="12" required></label><button type="submit" class="btn">Run the tests</button></form>
${check}
<h2 id="tests">The six tests and how many companies pass each</h2>
<div class="table-wrap"><table class="playbook"><thead><tr><th>Test</th><th class="num">Pass</th></tr></thead><tbody>${steps.map(([k, a, b], i) => `<tr><th scope="row">${i + 1}. ${e(a)}<div class="muted small">${e(b)}</div></th><td class="num"><strong>${cnt(k).toLocaleString('en-US')}</strong><div class="muted small">of ${n.toLocaleString('en-US')}</div></td></tr>`).join('')}</tbody></table></div>
<h2 id="list">Companies that pass all six</h2>
<p>Listed by cash yield: the free cash flow you got for the price at ${e(pday)}, highest first. ${bond ? `For comparison, a 10-year Treasury paid ${bond.v.toFixed(2)}% on ${e(day(bond.d))}. ` : ''}The last two columns matter most: the yearly growth in cash per share a buyer would need, without end, to earn ${WANT}% a year, and the growth the company managed over the past seven years.</p>
<div class="table-wrap"><table><thead><tr><th>Company</th><th class="num">Return on capital, typical year</th><th class="num">Worst year</th><th class="num">Margin, then and now</th><th class="num">Shares</th><th class="num">Cash yield</th><th class="num">Growth needed</th><th class="num">Growth achieved</th></tr></thead><tbody>${pass.map((r) => row(r, [p0(r.x.med), p0(r.x.worst), `${p1(r.m0)} → ${p1(r.m1)}`, sg(r.share_chg), `<strong>${p1(r.x.yld)}</strong>`, has(r.x.yld) ? p1(neededGrowth(r.x.yld, WANT)) : '—', p1(r.growth)].map(num).join(''))).join('')}</tbody></table></div>
<h2 id="now">The same tests, with research and stock pay counted</h2>
<p>The ideas behind the six tests are not tied to any decade. Company accounts are. Two adjustments make them fit companies that invest in research and pay in shares.</p>
${twins(changes, 'Test above', 'Adjusted for today')}
<p>${strict.length} companies pass all six after these changes, against ${pass.length} before.${out.length ? ` ${out.length === 1 ? 'One drops' : `${out.length} drop`} out: ${link(out.slice(0, 30))}${out.length > 30 ? ` and ${out.length - 30} more` : ''}.` : ''}${come.length ? ` ${come.length === 1 ? 'One comes in, because its cash covers much of its debt:' : `${come.length} come in, mostly because their cash covers much of their debt:`} ${link(come.slice(0, 30))}${come.length > 30 ? ` and ${come.length - 30} more` : ''}.` : ''}</p>
<h2 id="earns">The business or the price: which one pays you?</h2>
<p>A company that earns 6% on its capital will earn you about 6% if you hold it for forty years, he said, even if you bought it cheap. One that earns 18% can make you rich even if the price looked high. Try it, including the part that people leave out: whether the company can put its profits back to work.</p>
<form data-tool="earns"><p class="mq-actions"><button type="button" class="link-btn" data-earns="6|100|0.5|1|40">Weak business at half price</button> <button type="button" class="link-btn" data-earns="18|100|4|2|20">Good business at a high price</button> <button type="button" class="link-btn" data-earns="18|20|4|2|20">Good business that can’t grow</button></p>
<div class="controls">${field('Return on capital, %', 'r', 18, 1, 'min="0" max="100"')}${field('Profit kept in the business, %', 'keep', 100, 10, 'min="0" max="100"')}${field('Price you pay, times book value', 'p', 4, 0.5, 'min="0"')}${field('Price at the end, times book value', 'q', 2, 0.5, 'min="0"')}${field('Years', 'n', 20, 1, 'min="1" max="60"')}</div><div class="panel" data-out aria-live="polite"></div></form>
<p class="note">Profit that is not kept is paid out as dividends, which you spend. Taxes are left out.</p>
${koG && koLeft > 1 ? `<h2 id="coke">His own example, thirty years later</h2>
<p>In 1996 Munger explained in a talk how a soft drink could become worth $2 trillion by 2034. Coca-Cola was worth $125 billion at the time. To get there it had to grow by only 8% a year, and to sell 6% more drinks every year.</p>
<div class="table-wrap"><table class="playbook fit"><thead><tr><th>Coca-Cola</th><th>What he counted on</th><th>What happened</th></tr></thead><tbody>
<tr><th scope="row">Market value</th><td>8% a year</td><td>${p1(koG)} a year, to ${mil(koV)}</td></tr>
<tr><th scope="row">Drinks sold a day</th><td>8 billion by 2034</td><td>1 billion in 1998, 2.2 billion in 2025</td></tr>
<tr><th scope="row">Growth in drinks</th><td>6% a year</td><td>3% a year</td></tr>
</tbody></table></div>
<p>He was right about the business. It still earns ${ko.x.med ? p0(ko.x.med) : 'a lot'} on its capital in a typical year. The price was the trouble. At the end of 1996 the stock cost 38 times its yearly profit, so most of the good news was already paid for. Since then the share price has risen ${p1(koS)} a year, plus dividends. To reach $2 trillion on time, the company would now have to grow by ${p0(cagr(koV, 2e6, koLeft))} a year.</p>
<p>So use both halves of the page: the six tests for the business, and the growth columns for the price.</p>
<p class="note">Sources: his figures are from the book. Price and profit in 1996 and drinks sold are from the company’s <a href="https://investors.coca-colacompany.com/_assets/_5bddbc09b8e289df1a4ff4ecf5d44d89/cocacolacompany/db/880/10130/annual_report/1996.pdf" rel="noopener">1996</a> and <a href="https://investors.coca-colacompany.com/_assets/_0569507137879c67e42bf418e0a50d8a/cocacolacompany/db/880/10134/annual_report/1997.pdf" rel="noopener">1997</a> annual reports and its <a href="https://www.sec.gov/Archives/edgar/data/21344/000162828026010047/R10.htm" rel="noopener">2025 filing</a>. Market value now is at ${e(pday)}.</p>
` : ''}<h2 id="near">One test short</h2>
<p>The largest companies that pass five of the six. Some are fine businesses that miss on a technicality, which is one reason he told people not to let a formula do their thinking.</p>
<div class="table-wrap"><table><thead><tr><th>Company</th><th class="num">Return on capital, typical year</th><th class="num">Cash yield</th><th>Missed on</th></tr></thead><tbody>${near.slice(0, 40).map((r) => { const k = Object.keys(r.x.t).find((q) => r.x.t[q] !== true); return row(r, `${num(p0(r.x.med))}${num(p1(r.x.yld))}<td>${e(TEST_NAMES[k])}${r.x.t[k] === null ? ' <span class="muted">(no data)</span>' : ''}</td>`); }).join('')}</tbody></table></div>
<h2 id="use">How to use the list</h2>
<ol>
<li><strong>Cross out what you cannot explain.</strong> If you could not tell a friend how the company makes money and what could end that, it goes in the too-hard pile. Expect most names to land there.</li>
<li><strong>Look for the reason behind the numbers.</strong> A brand, a cost advantage, a network, a habit. If you cannot name it, the margins may not last.</li>
<li><strong>Compare it with what you already own.</strong> He judged every idea against his best alternative, not against zero. For many people the best alternative is an index fund.</li>
<li><strong>Wait for a price.</strong> Doing nothing for long stretches was part of the method.</li>
<li><strong>Then run the <a href="/playbooks/munger-decision-checklist">decision checklist</a></strong> and write down why you bought.</li>
</ol>
<h2 id="faq">Questions</h2>
<div class="faq">${faq.map(([q, a]) => `<h3>${e(q)}</h3><p>${e(a)}</p>`).join('')}</div>
<h2>How we calculate it</h2>
<p class="note">Figures come from company XBRL filings with the SEC, rebuilt daily; last built ${e(data.built || '')}. Older balance sheets are available once per calendar year, so for companies whose fiscal year ends mid-year they can be up to six months away. Where long-term debt is not reported we use everything owed beyond a year, which can only make a company look worse. Share counts are adjusted for splits we detect, so a few may be misread. Free cash flow does not deduct stock paid to employees; the share-count test catches part of that. Cash yield is average free cash flow of the last three fiscal years, per diluted share, divided by the median price in 13F filings for ${e(pday)}. Growth achieved compares the first three years of the decade with the last three. The tests apply ideas from ${BOOK} (expanded third edition) in our own words. We are not affiliated with or endorsed by its publisher or the Munger family. A screen is a place to start research, not a recommendation. Not investment advice.</p>`;
  return html(page({
    title: `Charlie Munger Stock Screen: ${pass.length} Companies That Pass 6 Tests | ${SITE_NAME}`,
    description: `Six tests of a great business, drawn from Charlie Munger’s talks and run on 10 years of SEC data for ${n.toLocaleString('en-US')} US companies. See which ${pass.length} pass, or check any ticker.`,
    canonical: `${url.origin}/playbooks/munger-stock-screen`, body,
    jsonld: { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) },
    crumbs: [['Home', '/'], ['Investor playbooks', '/playbooks'], ['Munger stock screen', '/playbooks/munger-stock-screen']],
    scripts: '<script src="/munger.js?v=1" defer></script>' + BOOKS_JS,
  }), { maxAge: 3600 });
}

// ---- decision checklist ----
// [group id, heading, intro, [[question id, question, why it matters], ...]]
const GROUPS = [
  ['know', 'Do I understand it?', 'He sorted ideas into three piles: yes, no and too hard. Few ever reached the first one, and he saw no shame in the third.', [
    ['k1', 'Could I explain to a friend how this company makes money, and what could kill it?', 'If not, you are betting on a story someone else told you.'],
    ['k2', 'If someone asked a question my notes don’t cover, could I answer it?', 'Repeating an argument is not the same as knowing. Try it on someone who disagrees.'],
    ['k3', 'Can I make the case against buying as well as a skeptic could?', 'He did not think he was entitled to an opinion until he could argue the other side better than the people who held it.'],
  ]],
  ['biz', 'Is it a good business?', 'Over a long holding period the business does the work, not the purchase price.', [
    ['b1', 'Does something keep rivals out, and is it getting stronger?', 'A brand, low costs, a network, a location, a habit. Name it in one sentence.'],
    ['b2', 'Could it raise prices a little without losing customers?', 'A price that is too low for what customers get is one of the rare easy wins he looked for.'],
    ['b3', 'When it becomes more efficient, do the owners keep the savings?', 'Berkshire once owned textile mills. Better looms made cloth cheaper for its customers and did nothing for its shareholders.'],
    ['b5', 'Do its rivals leave everybody room to make money?', 'In breakfast cereal, he noted, almost all the big companies did well. In airlines, shareholders as a group had lost money since the Wright brothers. One rival who wants market share at any price is enough to ruin it.'],
    ['b4', 'Does the profit show up as cash it can spend anywhere?', 'The <a href="/playbooks/munger-stock-screen">stock screen</a> shows cash per dollar of profit for any US company.'],
  ]],
  ['people', 'Do I trust the people?', 'However smart you are, someone smarter can fool you if they want to.', [
    ['p1', 'Would I let the people running it look after my family’s savings?', 'Look at how they pay themselves and what they said the last time they were wrong.'],
    ['p2', 'Are the accounts plain?', 'Warning signs: a “one-time” charge every year, profit “before” a long list of real costs, stock pay treated as free.'],
  ]],
  ['price', 'Is it worth it at this price?', 'A wonderful company can still be a poor purchase.', [
    ['c1', 'Is it better than the best thing I already own or could buy?', 'That includes buying more of what you have, an index fund, or paying off a loan.'],
    ['c2', 'Would I still buy it if I only had 20 purchases in my whole life?', 'This is Buffett’s idea, and Munger liked to repeat it: fewer decisions make better ones.'],
    ['c3', 'Could I watch it fall by half without needing the money or selling?', 'Munger’s own partnership lost about 32% in 1973 and again in 1974, more than half in two years, before it recovered.'],
  ]],
];
// Warning signs: [id, statement, what to do]
const SIGNS = [
  ['w1', 'Someone gets paid if I say yes', 'Discount the advice to match the fee, and ask what they would say if they earned nothing.'],
  ['w2', 'Other people are making money on it and it bothers me', 'Someone will always be getting rich faster than you. That is not a reason to buy anything.'],
  ['w3', 'I am trying to win back a loss, or to prove I was right', 'Ask whether you would buy it today if you had never owned it.'],
  ['w4', 'I feel I have to decide today', 'Good ideas survive a night’s sleep. Doubt pushes people into quick answers just to make the doubt stop.'],
  ['w5', 'It looks cheap mainly because it used to cost more', 'Forget the old price. Compare today’s price with the cash the business produces.'],
  ['w6', 'My main reason is one vivid story, or the one number that was easy to find', 'What matters most is often hard to count. Write down what you have not been able to measure.'],
  ['w7', 'I like it because the last one like this worked, or because I love the product', 'List what is different this time, and how much of the last win was luck.'],
  ['w9', 'The seller did me a favor first, or came down on the price', 'A cup of coffee from a car dealer can cost you $500, he reckoned. We feel we owe something back. Decide as if you had asked for nothing and been given nothing.'],
  ['w10', 'It looks good mainly beside something worse that I was just shown', 'Agents show three awful houses before the one they want to sell. Compare it with everything you could buy, not with the last thing you saw.'],
  ['w8', 'A famous investor or expert owns it, and that is most of my case', 'You will not get a call when they sell. Make the case again without their name in it.'],
];

export async function mungerChecklist(env, url) {
  const q = ([id, t, why]) => `<fieldset class="mq" data-q="${id}"><legend>${e(t)}</legend><p class="muted small">${why.includes('<a') ? why : e(why)}</p><div class="mq-a"><label><input type="radio" name="${id}" value="y"> Yes</label><label><input type="radio" name="${id}" value="n"> No or not sure</label></div></fieldset>`;
  const total = GROUPS.reduce((a, g) => a + g[3].length, 0) + SIGNS.length;
  const faq = [
    ['What is Charlie Munger’s checklist?', 'He never published one form to fill in. In his talks he recommended several overlapping lists: rational questions about the business, a second pass for psychological traps, a few general habits such as working backward, and a list of 25 ways the mind goes wrong. This page combines the parts that apply to buying a stock.'],
    ['What does it mean to invert a problem?', 'Turn it around. Instead of asking how to do well, ask what would guarantee failure, and avoid that. For a stock, list every way you could lose the money for good, then check how many of them are present.'],
    ['How many stocks did he think were enough?', 'Very few. He believed someone who truly knew three excellent companies was diversified enough. He also said that index funds were a wiser choice for the average foundation than the active management it was paying for. If you cannot answer these questions with confidence, that second piece of advice is the one to follow.'],
    ['Where do my answers go?', 'Nowhere. They are stored only in this browser so that you can come back to them, and you can clear them at any time.'],
  ];
  const body = `<p class="crumbs"><a href="/playbooks">Investor playbooks</a> · Charlie Munger</p>
<h1>The Munger decision checklist: ${total} questions before you buy a stock</h1>
<p class="lede">Charlie Munger (1924–2023) put his success with Warren Buffett down to avoiding stupid mistakes more than to brilliance. Pilots, he liked to point out, never skip the checklist, however good they are. Here is his advice as one you can fill in for a stock you are thinking about.</p>
<p class="note">Start with the facts: <a href="/playbooks/munger-stock-screen">look up the company’s ten-year record</a> in the Munger stock screen.</p>
<form id="munger-form" autocomplete="off">
<div class="controls"><label>Stock I am thinking about <input type="text" name="stock" maxlength="40" placeholder="Name or ticker"></label></div>
${GROUPS.map(([id, h, intro, qs], i) => `<section data-group="${id}"><h2>${i + 1}. ${e(h)}</h2><p>${e(intro)}</p>${qs.map(q).join('')}</section>`).join('')}
<section data-group="head"><h2>5. Is my head clear?</h2><p>He looked at every decision twice: once for the facts, once for what might be quietly steering him. Tick whatever is true right now. One is normal. Several pushing the same way is when sensible people do foolish things.</p>
${SIGNS.map(([id, t, fix]) => `<div class="mq-sign"><label><input type="checkbox" name="${id}"> ${e(t)}</label><p class="fix" hidden>${e(fix)}</p></div>`).join('')}</section>
<section class="panel" id="verdict" aria-live="polite"><h2>Where you stand</h2><p data-verdict>Answer the questions above and the result appears here.</p><ul data-reasons></ul></section>
<h2 id="notes">6. Write it down</h2>
<p>Most people forget what they expected and remember only how it turned out. Munger praised a company that reopens its old decisions and compares the forecast with the result. A few sentences now make that possible.</p>
<div class="mq-notes"><label>What has to go right <textarea name="right" rows="3" maxlength="600"></textarea></label><label>How I could lose the money for good <textarea name="wrong" rows="3" maxlength="600"></textarea></label><label>What would make me admit I was wrong <textarea name="exit" rows="2" maxlength="400"></textarea></label><label>Look at this again on <input type="date" name="again"></label></div>
<p class="mq-actions"><button type="button" class="btn" data-copy>Copy my checklist</button> <button type="button" class="link-btn" data-clear>Clear everything</button> <span data-status role="status" class="muted"></span></p>
</form>
<p class="note">Your answers stay in this browser. We never see them.</p>

<h2 id="no">Six things he turned down without a checklist</h2>
<ul>
<li><strong>New stock offerings.</strong> There are a few good ones among many, and the average buyer gets hurt.</li>
<li><strong>Anything with a big commission and a 200-page brochure.</strong> You will miss something good now and then. Over a lifetime you come out far ahead.</li>
<li><strong>Tax shelters.</strong> He saw trying too hard to avoid tax as one of the usual reasons for really bad investments.</li>
<li><strong>Auctions.</strong> When people shout out bids, the crowd pulls you along. When bids are sealed, the winner is often the one who got the sums wrong.</li>
<li><strong>Bets where the house has the edge.</strong> He would not put $100 on one for the rest of his life.</li>
<li><strong>Card debt carried over to next month.</strong> Nobody gets ahead while paying 18%.</li>
</ul>
<h2 id="loom">Who keeps the savings?</h2>
<p>This is the sum he said nobody ever showed him. A salesman proves that a new machine pays for itself in three years, and it does. But your rivals buy it too, prices fall, and the savings go to your customers. Textile mills bought such machines for twenty years and earned about 4% a year. The only newspaper in a town would have kept every cent. Use it to judge a company’s big new project, or your own.</p>
<form data-tool="loom"><p class="mq-actions"><button type="button" class="link-btn" data-loom="300000|100000|20|2|10">Textile mill</button> <button type="button" class="link-btn" data-loom="300000|100000|20|20|100">The only paper in town</button> <button type="button" class="link-btn" data-loom="100000|50000|6|1|15">Software any rival can buy</button></p>
<div class="controls">${field('It costs $', 'c', 300000, 'any', 'min="0"')}${field('It saves a year $', 's', 100000, 'any', 'min="0"')}${field('Years it lasts', 'n', 20, 1, 'min="1" max="60"')}${field('Years until rivals have it', 'k', 2, 1, 'min="0"')}${field('Part you keep after that, %', 'q', 10, 5, 'min="0" max="100"')}</div><div class="panel" data-out aria-live="polite"></div></form>
<p class="note">The part you keep after rivals catch up is a guess. Ask what happened to prices the last time the whole industry bought something new.</p>
<h2 id="missed">His most expensive mistakes were things he did not do</h2>
<p>A broker once offered him 300 shares of Belridge Oil at $115, and he bought them. The next day he was offered 1,500 more at the same price. He said no, mostly because he would have had to sell something or borrow. Less than two years later Shell bought the company for about $3,700 a share. Saying no had cost him $5.4 million. Berkshire passed on Walmart because the price had gone up a little. The book puts the cost of that at $10 billion.</p>
<p>No account ever shows a mistake like this. So write down what you turned down too, and why. It is the only way to find out whether you say no for good reasons.</p>

<h2 id="sit">What sitting still is worth</h2>
<p>His favorite way to own a great company was to buy it and leave it alone. You pay less in fees, and tax waits until you sell. This shows how much that alone is worth when the investments themselves do equally well.</p>
<form class="controls" data-munger-sit>
<label>Starting amount $ <input type="number" name="amt" min="0" step="1000" value="10000"></label>
<label>Years <input type="number" name="yrs" min="1" max="60" value="30"></label>
<label>Growth before costs, % a year <input type="number" name="ret" min="0" max="30" step="0.5" value="10"></label>
<label>Tax on gains, % <input type="number" name="tax" min="0" max="60" step="1" value="15"></label>
<label>Yearly fee, % <input type="number" name="fee" min="0" max="5" step="0.05" value="1"></label>
</form>
<div class="table-wrap"><table><thead><tr><th>What you do</th><th class="num">After tax</th><th class="num">A year</th></tr></thead><tbody data-munger-sit-out></tbody></table></div>
<p class="note">Assumes steady growth, no dividends, the same tax rate in every row, and a taxable account. In an IRA or 401(k) set the tax to 0. Selling within a year is taxed at higher ordinary rates, which would widen the gap. With the example from his 1994 talk (15% growth, 35% tax, 30 years) we get 13.4% a year for holding against 9.75% for paying tax annually; he gave 13.3% and 9.75%.</p>
<p>He did a harder sum for charities, and it fits retirees too. If stocks grow 5% a year after inflation, and you lose 3% to costs and spend 5%, your money shrinks by 3% every year. The costs are the only part of that you can do something about.</p>

<h2 id="limits">Where his advice may not fit you</h2>
<ul>
<li><strong>Few stocks means big swings.</strong> His partnership compounded at 19.8% a year before fees from 1962 through 1975, against 5.0% for the Dow, but its investors had to sit through losing more than half of it on paper.</li>
<li><strong>He was unusually calm about losses.</strong> He told students to pick a strategy that suits their own temperament, and said that people who would be miserable about losses might be wise to invest conservatively all their lives.</li>
<li><strong>Beating the market is hard.</strong> He said investors as a group cannot do it, and that stockbrokers taken together would do worse than an index fund. Buying the index is a perfectly good answer to this checklist.</li>
</ul>
<h2 id="faq">Questions</h2>
<div class="faq">${faq.map(([a, b]) => `<h3>${e(a)}</h3><p>${e(b)}</p>`).join('')}</div>
<h2>Source</h2>
<p class="note">Based on ${BOOK} (expanded third edition), mainly the 1994 talk on worldly wisdom at USC, the 1998 talks to Harvard Law classmates and foundation officers, the 2007 USC law school address, the essay on the psychology of misjudgment, and shareholder-meeting answers collected by Whitney Tilson. The questions, grouping and wording are ours. We are not affiliated with or endorsed by the book’s publisher or the Munger family. This page cannot tell you whether a stock will go up. Not investment advice.</p>`;
  return html(page({
    title: `Charlie Munger’s Checklist: ${total} Questions Before You Buy a Stock | ${SITE_NAME}`,
    description: 'An interactive version of Charlie Munger’s investing checklist: understand it, judge the business, the people and the price, then check your own bias. Fill it in for any stock and keep a record.',
    canonical: `${url.origin}/playbooks/munger-decision-checklist`, body,
    jsonld: { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.map(([a, b]) => ({ '@type': 'Question', name: a, acceptedAnswer: { '@type': 'Answer', text: b } })) },
    crumbs: [['Home', '/'], ['Investor playbooks', '/playbooks'], ['Munger decision checklist', '/playbooks/munger-decision-checklist']],
    scripts: '<script src="/munger.js?v=1" defer></script>' + BOOKS_JS,
  }), { maxAge: 3600 });
}
