import { escapeHtml as e } from './_lib.js';
import { page, html, SITE_NAME } from './_layout.js';
import { SS } from './social-security.js';
import { SCF } from './_data_scf.js';

const usd = (v) => '$' + Math.round(v).toLocaleString('en-US');
const P = SCF.p, G = SCF.groups;
const med = (k) => G[k].RET_HOLDERS.pct[P.indexOf(50)];

// GET /retirement-calculator — "Am I on track?" combining savings, Social Security and a spending goal.
export async function onRequestGet({ request }) {
  const url = new URL(request.url);
  const data = {
    ss: { base: SS.wageBase[1], bend: SS.bend[2027] },
    scf: { p: P, g: Object.fromEntries(Object.entries(G).map(([k, v]) => [k, v.RETQLIQ.pct])) },
  };
  const faq = [
    ['How much do I need to retire?', 'A common starting point is enough to replace 70% to 80% of your pre-retirement income, counting Social Security. Savings can then supply the rest; withdrawing about 4% of a portfolio in the first year, then adjusting for inflation, has historically lasted 30 years in most market conditions. The 70% to 80% is only an average. If you are within ten years of retiring, add up what you really spent in the last few years, take out the costs that end with work, and add health insurance.'],
    ['How much do people actually have saved?', `Among families with a 401(k), IRA or similar account, the median balance was ${usd(med('35-44'))} at ages 35 to 44, ${usd(med('45-54'))} at 45 to 54, ${usd(med('55-64'))} at 55 to 64 and ${usd(med('65-74'))} at 65 to 74, according to the Federal Reserve’s ${SCF.year} Survey of Consumer Finances.`],
    ['How is Social Security estimated here?', `From your current salary, assumed constant after wage growth over a full career and capped at the ${usd(SS.wageBase[1])} taxable maximum, run through the 2027 benefit formula and adjusted for the age you plan to claim. Your actual earnings record is at ssa.gov/myaccount.`],
  ];
  const ld = { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) };
  const body = `<h1>Retirement calculator: are you saving enough?</h1>
<p class="lede">See whether your savings plus Social Security will cover the income you want in retirement, how much more to save if they won’t, and how your balance compares with others your age. Everything is shown in today’s dollars.</p>
<section class="chart-box" id="calculator">
<div class="controls">
<label>Your age<input id="rc-age" type="number" min="18" max="80" value="35"></label>
<label>Retirement age<input id="rc-ret" type="number" min="50" max="80" value="67"></label>
<label>Annual salary ($)<input id="rc-sal" type="number" min="0" step="1000" value="75000"></label>
<label>Retirement savings now ($)<input id="rc-bal" type="number" min="0" step="1000" value="50000"></label>
<label>You and your employer save (% of pay)<input id="rc-pct" type="number" min="0" max="100" step="0.5" value="10"></label>
<label>Income goal in retirement (% of salary)<input id="rc-goal" type="number" min="10" max="150" step="5" value="75"></label>
<label>Investment return (%/yr)<input id="rc-r" type="number" min="0" max="15" step="0.1" value="6"></label>
<label>Inflation (%/yr)<input id="rc-inf" type="number" min="0" max="10" step="0.1" value="2.5"></label>
<label>Salary growth above inflation (%/yr)<input id="rc-g" type="number" min="-5" max="10" step="0.1" value="1"></label>
<label>Years the money must last<input id="rc-yrs" type="number" min="5" max="50" value="30"></label>
</div>
<div class="calc-result" id="rc-result">—</div>
<p class="note" id="rc-detail"></p>
<div class="table-wrap"><table class="narrow-table wide"><tbody id="rc-rows"></tbody></table></div>
</section>
<script>
(function () {
  var D = ${JSON.stringify(data)};
  var $ = function (id) { return document.getElementById(id); };
  var n = function (id) { return +$(id).value || 0; };
  var usd = function (v) { return '$' + Math.round(v).toLocaleString('en-US'); };
  function ssMonthly(salary, claimAge) {
    var aime = Math.min(salary, D.ss.base) / 12, b = D.ss.bend;
    var pia = 0.9 * Math.min(aime, b[0]) + 0.32 * Math.max(0, Math.min(aime, b[1]) - b[0]) + 0.15 * Math.max(0, aime - b[1]);
    var m = Math.round((Math.min(70, Math.max(62, claimAge)) - 67) * 12);
    var adj = m >= 0 ? 1 + m * 2 / 300 : 1 - Math.min(36, -m) * 5 / 900 - Math.max(0, -m - 36) * 5 / 1200;
    return pia * adj;
  }
  function grp(a) { return a < 35 ? 'under35' : a < 45 ? '35-44' : a < 55 ? '45-54' : a < 65 ? '55-64' : a < 75 ? '65-74' : '75+'; }
  function pctile(arr, v) { var p = D.scf.p; if (v < arr[0]) return 1; for (var i = 1; i < arr.length; i++) if (v < arr[i]) return p[i - 1] + (p[i] - p[i - 1]) * (v - arr[i - 1]) / Math.max(1, arr[i] - arr[i - 1]); return 99; }
  function project(extra) {
    var yrs = Math.max(0, n('rc-ret') - n('rc-age')), real = (1 + n('rc-r') / 100) / (1 + n('rc-inf') / 100) - 1;
    var bal = n('rc-bal'), sal = n('rc-sal');
    for (var y = 0; y < yrs; y++) { bal = bal * (1 + real) + sal * n('rc-pct') / 100 + extra * 12; sal *= 1 + n('rc-g') / 100; }
    return { bal: bal, sal: sal, real: real };
  }
  function annuity(bal, real, yrs) { return real ? bal * real / (1 - Math.pow(1 + real, -yrs)) / (1 + real) : bal / yrs; }
  function run() {
    var yrs = n('rc-yrs'), pr = project(0);
    var ss = ssMonthly(pr.sal, n('rc-ret')) * 12;
    var draw = annuity(pr.bal, pr.real, yrs), goal = pr.sal * n('rc-goal') / 100, gap = goal - ss - draw;
    var extra = 0;
    if (gap > 0) { var lo = 0, hi = 50000; for (var i = 0; i < 40; i++) { var mid = (lo + hi) / 2; var q = project(mid); if (annuity(q.bal, q.real, yrs) + ss < goal) lo = mid; else hi = mid; } extra = hi; }
    var g = grp(n('rc-age')), pc = pctile(D.scf.g[g], n('rc-bal'));
    $('rc-result').textContent = gap <= 0 ? 'On track: ' + usd(draw + ss) + ' a year vs. a ' + usd(goal) + ' goal' : 'Short by ' + usd(gap) + ' a year: save ' + usd(extra) + ' more a month';
    $('rc-detail').textContent = 'Your savings now are higher than about ' + Math.round(pc) + '% of US families in your age group (including those with no account). Amounts are in today’s dollars.';
    var rows = [['Savings at retirement', pr.bal], ['Yearly income from savings (' + yrs + ' years)', draw], ['Social Security (claiming at ' + n('rc-ret') + ')', ss], ['Total retirement income', draw + ss], ['Income goal', goal]];
    $('rc-rows').innerHTML = rows.map(function (r, i) { return '<tr' + (i === 3 ? ' class="changed"' : '') + '><td>' + r[0] + '</td><td class="num">' + usd(r[1]) + '</td></tr>'; }).join('');
  }
  document.querySelectorAll('#calculator input').forEach(function (el) { el.addEventListener('input', run); });
  run();
})();
</script>
<h2 id="benchmarks">Retirement savings by age</h2>
<div class="table-wrap"><table class="narrow-table wide"><thead><tr><th>Age</th><th class="num">Have an account</th><th class="num">Median balance (if any)</th><th class="num">Top quarter starts at</th></tr></thead><tbody>${[['under35', 'Under 35'], ['35-44', '35–44'], ['45-54', '45–54'], ['55-64', '55–64'], ['65-74', '65–74']].map(([k, l]) => `<tr><td>${l}</td><td class="num">${G[k].RET_HOLDERS.share.toFixed(0)}%</td><td class="num">${usd(med(k))}</td><td class="num">${usd(G[k].RET_HOLDERS.pct[P.indexOf(75)])}</td></tr>`).join('')}</tbody></table></div>
<p><a href="/retirement-savings-by-age">More on retirement savings by age</a> · <a href="/calculators/social-security">Social Security estimate</a> · <a href="/playbooks/bengen-4-percent-rule">4% rule calculator</a> · <a href="/calculators/retirement">401(k) calculator with employer match</a></p>
<h2 id="misses">What a calculator leaves out</h2>
<ul>
<li><strong>Stopping sooner than you planned.</strong> About half of retirees say they left work earlier than they meant to, mostly because of health, a lost job or a family member who needed care. Run the numbers above once more with a retirement age three to five years lower. If that breaks the plan, you know what to work on.</li>
<li><strong>A bad first decade.</strong> The calculator assumes the same return every year. Real markets do not work like that, and losses in the first ten years hurt the most. See <a href="/playbooks/bengen-4-percent-rule">how real retirements since 1928 turned out</a>.</li>
<li><strong>The second half of a marriage.</strong> When one of you dies, one Social Security check stops, so the income from Social Security falls by a third to a half. Taxes per dollar go up, because the survivor files as single. Costs fall much less.</li>
<li><strong>Care.</strong> The Department of Health and Human Services expects 56% of people turning 65 now to need long-term care, and 22% to need it for more than five years. Family gives much of it for free. When it is paid for, the middle price in 2025 was $74,400 a year in assisted living and $114,975 for a shared room in a nursing home. <a href="/medicare-costs#choose">Medicare does not cover it</a>. Travel, groceries and other spending drop when someone needs care, so not all of that is on top.</li>
</ul>
<h2 id="short">If the numbers fall short</h2>
<p>Working a little longer does the most. You save more, the savings grow for longer, they have fewer years to cover, and your Social Security check goes up. A Stanford study found that three to six more months of work help as much as saving 1% more of your pay for 30 years. After that comes <a href="/social-security-benefits#bridge">waiting to claim Social Security</a>, then spending less. Hoping for a higher return is last on the list, because it can also make things worse.</p>
<h2 id="faq">Questions</h2>
<div class="faq">${faq.map(([q, a]) => `<h3>${e(q)}</h3><p>${e(a)}</p>`).join('')}</div>
<p class="note">Assumptions: contributions and returns compound yearly; savings are drawn down evenly over the years you choose, with growth at your real (after-inflation) return; Social Security uses the 2027 benefit formula on your salary at retirement in today’s dollars, with early or delayed claiming adjustments around a full retirement age of 67. Taxes on withdrawals are not included. Benchmarks: Federal Reserve ${SCF.year} Survey of Consumer Finances. Long-term care needs: HHS, January 2021. Care costs: <a href="https://www.carescout.com/cost-of-care" rel="noopener">CareScout Cost of Care Survey, 2025</a>. What to plan for beyond the numbers follows Retirement Planning Guidebook by Wade D. Pfau (Retirement Researcher Media, 2021), chapters 2, 3, 8 and 12, in our own words. This is an estimate, not financial advice.</p>`;
  return html(page({
    title: `Retirement Calculator: Am I Saving Enough? (With Social Security) | ${SITE_NAME}`,
    description: 'Free retirement calculator: projects your savings and Social Security in today’s dollars, shows any shortfall and how much more to save, and compares you with others your age.',
    canonical: `${url.origin}/retirement-calculator`, path: '/retirement-calculator', body, jsonld: ld,
  }), { maxAge: 86400 });
}
