// /playbooks/damodaran-value-calculator — Aswath Damodaran's intrinsic value, with the questions that matter at each stage of a company's life.
import { rpc, escapeHtml as e } from './_lib.js';
import { has, p0, p1, usd, mil, loadBooks, wanted, pick, nameLink, tickerForm, missing, years, bookPage, faqHtml, source, secNote } from './_books.js';
import { sortStock } from './_lynch.js';

const PATH = '/playbooks/damodaran-value-calculator';
const BOOK = '<a href="https://www.wiley.com/en-us/The+Little+Book+of+Valuation%3A+How+to+Value+a+Company%2C+Pick+a+Stock+and+Profit-p-9781118004777" rel="noopener">The Little Book of Valuation</a>, by Aswath Damodaran (Wiley, 2011)';
const ERP = 4.23; // his implied equity risk premium for the US, January 2026
const ERP_URL = 'https://pages.stern.nyu.edu/~adamodar/New_Home_Page/datafile/histimpl.html';
const TAX = 25, GT = 4; // tax rate, and growth after year ten (about the pace of the economy before inflation is taken out)

// key: [name, which companies, the questions, his example]
const STAGES = {
  young: ['Young', 'Little revenue, usually losing money', 'How big could sales get? What margin will it earn once grown up? Will it survive until then?', 'Evergreen Solar, 2009: worth $0.63 a share if it survived. With a one-in-three chance of failure, $0.42. The stock cost $2.70.'],
  growth: ['Growing', 'Sales still rising fast', 'How quickly will growth slow as it gets bigger? Can it keep its margin when rivals arrive? Does it earn more on new money than that money costs?', 'Under Armour, 2009: about $25 a share against a price of $19, even though other clothing stocks were cheaper for their earnings.'],
  mature: ['Mature', 'Growing about as fast as the economy', 'Could it be run better, or use a sensible amount of debt? Is there any chance that management will change?', 'Hormel, 2009: $31.91 as it was run, $37.80 if run differently. He gave change a 10% chance, so $32.51.'],
  decline: ['Shrinking', 'Sales flat or falling', 'What is it worth if it recovers? How likely is failure? What would be left for shareholders then?', 'Las Vegas Sands, 2009: $8.21 if it recovered. With a 28% chance of default, $5.89. The stock cost $4.25.'],
  cycle: ['Cyclical', 'Profits follow the economy or a commodity', 'What does it earn in a normal year? Use an average margin over a whole cycle, not last year’s.', 'Toyota, 2009: valued on its 12-year average margin of 7.3%, because the latest year was a slump.'],
  bank: ['Bank, insurer or lender', 'Money is the raw material, so debt means something else', 'What return on equity can it keep earning? Does it hold more capital than it has to?', 'Wells Fargo, October 2008: about $28 a share, valued on its equity and what that equity earns.'],
};

export function stageOf(r) {
  if (r.fin) return 'bank';
  const t = sortStock(r);
  if (t === 'new' || t === 'early') return 'young';
  if (r.rg3 < 0 && (!has(r.rg) || r.rg < 1)) return 'decline';
  if (t === 'cyclical') return 'cycle';
  return Math.min(r.rg3 ?? r.rg ?? 0, r.rg ?? r.rg3 ?? 0) >= 10 ? 'growth' : 'mature';
}
const RISK = { young: 1.6, growth: 1.3, mature: 1, decline: 1.3, cycle: 1.3, bank: 1.2 };
const riskOf = (r, st) => (st === 'mature' && !r.loss && r.edrop <= 1 ? 0.8 : RISK[st]);
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

export async function damodaranValue(env, url) {
  const raw = wanted(url);
  const [L, obs] = await Promise.all([raw ? loadBooks(env).catch(() => null) : null, rpc(env, 'tt_obs', { p_ids: ['DGS10'], p_start: new Date(Date.now() - 40 * 864e5).toISOString().slice(0, 10), p_monthly: false }).catch(() => ({}))]);
  const rf = obs && obs.DGS10 && obs.DGS10.length ? +obs.DGS10[obs.DGS10.length - 1][1] : 4.5;
  const r = pick(L, raw), st = r ? stageOf(r) : 'growth';
  // Blended rate: what shareholders need, and what lenders need (1.5 points over the safe rate, after tax), by market weight.
  const debt = r ? (has(r.ltd) ? r.ltd : r.beyond || 0) : 0, w = r && !r.fin ? (r.px ? debt / (debt + r.px * r.sh) : 0.15) : 0;
  const blend = (k, d) => (1 - d) * (rf + k * ERP) + d * (rf + 1.5) * (1 - TAX / 100), rate = (k) => +blend(k, w).toFixed(1);
  // Prefilled story. Without a ticker: a made-up company.
  let S = { rev: 1000, g: 10, m0: 12, mT: 14, s2c: 2, cash: 100, debt: 200, sh: 100, price: 20 };
  if (r) {
    const m = has(r.om1) ? r.om1 : has(r.nm) ? r.nm / (1 - TAX / 100) : 5, typ = has(r.om) ? r.om : m, cash = (r.cash || 0) + (r.secs || 0);
    const inv = (r.eq || 0) + debt - cash;
    S = { rev: r.rev, g: +clamp(st === 'cycle' ? clamp(r.rg ?? 2, 0, 6) : st === 'mature' && has(r.rg) && has(r.rg3) ? (r.rg + r.rg3) / 2 : r.rg3 ?? r.rg ?? 3, -5, 25).toFixed(1), m0: st === 'cycle' ? typ : m, mT: +(st === 'young' ? Math.max(typ, 10) : st === 'cycle' || st === 'decline' ? typ : Math.max(typ, m)).toFixed(1), s2c: +clamp(inv > 0 ? r.rev / inv : 5, 0.3, 5).toFixed(1), cash, debt, sh: r.sh, price: r.px || '' };
  }
  const bank = st === 'bank' && r;
  const f = (label, name, val, step, note = '') => `<label>${label} <input type="number" name="${name}" step="${step}" inputmode="decimal" value="${val}">${note ? `<span class="muted small">${note}</span>` : ''}</label>`;
  const riskSel = `<label>How risky is it? <select name="risk">${[[0.8, 'Safer than most'], [1, 'Average'], [1.2, 'A bit riskier'], [1.3, 'Riskier'], [1.6, 'Young and unproven']].map(([k, t]) => `<option value="${rate(k)}"${k === (r ? riskOf(r, st) : 1) ? ' selected' : ''}>${t}</option>`).join('')}</select></label>`;
  const k0 = rate(r ? riskOf(r, st) : 1);
  const roe = r && r.fin && r.eq > 0 && r.eps ? (r.eps * r.sh / r.eq) * 100 : r ? r.roe : null; // latest year

  let head = '';
  if (raw && !L) head = '<div class="panel" id="result"><p>Company data is temporarily unavailable. You can still type your own numbers.</p></div>';
  else if (raw && !r) head = missing(raw);
  else if (r) {
    const [name, , q] = STAGES[st];
    head = `<div class="panel" id="result"><h2>${nameLink(r)}</h2><p><strong>${name}.</strong> ${e(q)}</p>
<p>${bank ? `Its equity is ${mil(r.eq)}, or ${usd(r.eq / r.sh)} a share, and it earned ${p1(r.roe)} on equity in a typical year over ${years(r)}.` : `It sold ${mil(r.rev)} last year. Sales ${has(r.rg3) ? `changed ${p1(r.rg3)} a year over the last three years` : 'history is short'}${has(r.rg) ? ` and ${p1(r.rg)} a year over the long run` : ''}. ${has(r.om1) ? `It kept ${p1(r.om1)} of sales as operating profit last year${has(r.om) ? ` and ${p1(r.om)} in a typical year` : ''}.` : 'It does not report operating profit, so we estimated the margin from net profit.'}`} We filled in the form from these figures. The past is only a starting point, so put in your own story.</p></div>`;
  }

  const form = bank ? `<form data-tool="bank" id="calc">
<div class="controls">${f('Equity (book value) a share $', 'b', (r.eq / r.sh).toFixed(2), 0.01)}${f('Return on equity now, %', 'roe', clamp(roe || 10, 0, 35).toFixed(1), 0.5)}${f('Return on equity in 10 years, %', 'roeT', Math.min(clamp(r.roe || 10, 0, 35), k0 + 3).toFixed(1), 0.5)}${f('Share of profit paid out, %', 'pay', clamp(r.payout || 40, 0, 100), 5)}</div>
<div class="controls">${riskSel}${f('Return you need, % a year', 'r0', k0, 0.1)}${f('Growth after year 10, %', 'gT', GT, 0.25, `At most ${rf.toFixed(1)}`)}${f('Price today $', 'price', r.px || '', 0.01)}</div>
<div data-out class="panel" aria-live="polite"></div></form>` : `<form data-tool="value" id="calc" data-rf="${rf.toFixed(2)}" data-grown="${blend(1, 0.2).toFixed(2)}">
<h3>The story</h3>
<div class="controls">${f('Sales growth, years 1–5, % a year', 'g', S.g, 0.5)}${f('Operating margin now, %', 'm0', (+S.m0).toFixed(1), 0.5)}${f('Margin in year 5 and after, %', 'mT', S.mT, 0.5)}${riskSel}${f('Return investors need, % a year', 'r0', k0, 0.1)}${f('Chance it fails, %', 'fail', st === 'young' && r ? 20 : 0, 1)}</div>
<div class="controls"><label>Does it have a lasting edge? <select name="edge"><option value="0">No, rivals catch up</option><option value="3"${st === 'young' || st === 'decline' ? '' : ' selected'}>Some</option><option value="8">Strong and lasting</option></select></label>${f('Price today $', 'price', S.price, 0.01)}</div>
<details class="more"${r ? '' : ' open'}><summary>The company’s figures</summary><div class="controls">${f('Sales, last year, $ million', 'rev', S.rev, 1)}${f('Cash and securities, $ million', 'cash', S.cash, 1)}${f('Debt, $ million', 'debt', S.debt, 1)}${f('Shares, million', 'sh', S.sh, 0.01)}${f('Extra sales for each $1 invested', 's2c', S.s2c, 0.1)}${f('Tax rate, %', 'tax', TAX, 1)}${f('Growth after year 10, %', 'gT', GT, 0.25, `At most ${rf.toFixed(1)}`)}</div></details>
<div data-out aria-live="polite"></div></form>`;

  const faq = [
    ['What is intrinsic value?', 'What a business is worth based on the cash it will produce, how fast that cash grows and how sure you can be of it. It does not depend on what similar stocks cost.'],
    ['How do I choose the return I need?', `Start from a safe rate and add something for risk. The 10-year Treasury pays ${rf.toFixed(2)}%. Damodaran estimated that investors demanded ${ERP}% on top for average US stocks at the start of 2026. We add more or less depending on how risky you say the company is, and count the cheaper cost of its debt.`],
    ['Why can growth not stay high forever?', 'Nothing can outgrow the economy without end. His rule of thumb is that growth after year ten should not be higher than the safe interest rate.'],
    ['The calculator says my stock is worth half its price. Is it wrong?', 'Perhaps. All valuations are wrong to some degree. Look at the growth rate that would justify today’s price, and ask whether you believe it. If you do, you know what you are betting on.'],
    ['Why does fast growth sometimes add nothing?', 'Growth has to be paid for. If new money invested in the business earns no more than it costs, a bigger company is not a more valuable one per share.'],
  ];
  const body = `<h1>The Damodaran value calculator: turn a story into a price</h1>
<p class="lede">Aswath Damodaran, who teaches valuation at New York University, says every stock price tells a story about growth, profit and risk. Tell your own story in a few numbers and see what it is worth. Then see which story the market is telling.</p>
${tickerForm(PATH, raw, 'Start from a company’s filings', 'Fill in', 'NKE')}
${head}
<h2>${r ? 'Its value' : 'Try it'}</h2>
${form}
<p class="note">${bank ? 'Equity can include preferred shares, which belong to someone else, so check the filing. A bank that earns exactly the return you need is worth its book value. Each point above or below that adds or subtracts value.' : 'The numbers filled in carry the past forward. Most large stocks cost more than that, because buyers expect better, so look first at what the market assumes. Sales growth fades to its final rate between years 6 and 10. The return needed blends what shareholders and lenders ask, and moves toward that of an average company as this one matures. Leases, pensions, lawsuits and stock options are not included. Utilities, and carmakers that lend to their customers, do not fit this simple model.'}</p>
<h2 id="stage">Which questions matter depends on the company’s age</h2>
<div class="table-wrap"><table class="playbook"><thead><tr><th>Stage</th><th>Ask</th><th>From the book</th></tr></thead><tbody>${Object.values(STAGES).map(([n, w, q, ex]) => `<tr><th scope="row">${n}<div class="muted small">${e(w)}</div></th><td>${e(q)}</td><td>${e(ex)}</td></tr>`).join('')}</tbody></table></div>
<p><strong>Companies that live on research</strong> need one more step. Accountants treat research as a running cost, but it is an investment. When he spread Amgen’s research over ten years, its value rose from about $44 to $63 a share. If you value a drug or software company, expect this calculator to come out low when its research pays off.</p>
<h2 id="fail">How likely is failure?</h2>
<p>A bond rating is a good place to start. These are the shares of companies that defaulted within ten years, from 1971 to 2007.</p>
<div class="table-wrap"><table><thead><tr>${['A', 'BBB', 'BB', 'B', 'CCC'].map((x) => `<th class="num">${x}</th>`).join('')}</tr></thead><tbody><tr>${['0.7%', '7.5%', '19.6%', '36.8%', '59.0%'].map(num2).join('')}</tr></tbody></table></div>
<p>New businesses are riskier still. Of the American businesses started in 1998, 44% survived four years and 31% survived seven.</p>
<h2 id="cheap">Cheap compared with what?</h2>
<p>Most price comparisons use a ratio. He suggests pairing each ratio with the one thing that explains it best. A bargain is a mismatch: a low ratio where the other number is good.</p>
<div class="table-wrap"><table class="playbook"><thead><tr><th>Ratio</th><th>Compare it with</th><th>A mismatch worth a look</th></tr></thead><tbody>
<tr><th scope="row">Price to earnings</th><td>Expected growth</td><td>Low ratio, high growth</td></tr>
<tr><th scope="row">Price to book value</th><td>Return on equity</td><td>Low ratio, high return</td></tr>
<tr><th scope="row">Price to sales</th><td>Net profit margin</td><td>Low ratio, high margin</td></tr>
<tr><th scope="row">Company value to operating cash profit (EBITDA)</th><td>How much it must reinvest</td><td>Low ratio, low reinvestment</td></tr>
</tbody></table></div>
<p>Compare with the middle company, not the average. In January 2010 the average US stock cost 29.6 times earnings and the middle one 14.9, because a few extreme ratios pull the average up.</p>
<h2 id="habits">Habits that help</h2>
<ul>
<li><strong>Write down your bias first.</strong> Do you already own it? Do you love the product? You will find reasons for the answer you want.</li>
<li><strong>Keep it simple.</strong> If three numbers will do, do not use five.</li>
<li><strong>Give it three to five years.</strong> He worked out $87 for 3M when it cost $80 and did not buy, because the gap was within his margin of error. Months later his estimate was $72 and the price $54, and he did.</li>
<li><strong>Spread your bets.</strong> Even good valuations need the market to come around, and some luck.</li>
</ul>
${faqHtml(faq)}
${source(BOOK, `The method, the stages and the examples are his. The simplified ten-year model, the default numbers and the three levels of lasting edge (0, 3 and 8 points above the return you need) are ours. The premium for stocks is from <a href="${ERP_URL}" rel="noopener">his data page</a>, January 2026. ${raw ? secNote(L) : ''}`)}`;
  return bookPage(url, { slug: 'damodaran-value-calculator', who: 'Aswath Damodaran', name: 'Damodaran value calculator',
    title: 'Damodaran Value Calculator: What Is Your Stock Worth?',
    description: 'A simple discounted cash flow calculator based on Aswath Damodaran’s Little Book of Valuation. Fill it in from any US company’s SEC filings, tell your story, and see the growth today’s price assumes.',
    body, faq });
}
const num2 = (v) => `<td class="num">${v}</td>`;
