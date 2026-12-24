import { rpc, escapeHtml as e } from './_lib.js';
import { page, html, SITE_NAME } from './_layout.js';
import { SS } from './social-security.js';
import { TAX } from './_tax.js';
import { AGE65 } from './yearend.js';

const usd = (v) => '$' + Math.round(v).toLocaleString('en-US');
const BASE = SS.wageBase[1], [B1, B2] = SS.bend[2027];
// Monthly benefit (today's dollars) for a career at a steady wage-indexed salary, claimed at `age` with full retirement age 67.
export function benefit(salary, age) {
  const aime = Math.min(salary, BASE) / 12;
  const pia = 0.9 * Math.min(aime, B1) + 0.32 * Math.max(0, Math.min(aime, B2) - B1) + 0.15 * Math.max(0, aime - B2);
  const m = Math.round((Math.min(70, Math.max(62, age)) - 67) * 12);
  return pia * (m >= 0 ? 1 + m * 2 / 300 : 1 - Math.min(36, -m) * 5 / 900 - Math.max(0, -m - 36) * 5 / 1200);
}
const SAL = [20000, 30000, 40000, 50000, 60000, 75000, 90000, 100000, 125000, 150000, BASE];
const AGES = [62, 63, 64, 65, 66, 67, 68, 69, 70];

// Yearly return above inflation from giving up the benefit at 62 to get the larger one at 70, for someone who lives to `age`.
export function waitReturn(age) {
  const flow = Array.from({ length: age - 62 }, (_, i) => (i < 8 ? -70 : 54));
  let lo = -0.5, hi = 0.5;
  for (let k = 0; k < 80; k++) { const m = (lo + hi) / 2; if (flow.reduce((a, c, i) => a + c / (1 + m) ** i, 0) > 0) lo = m; else hi = m; }
  return 100 * lo;
}

// GET /social-security-benefits
export async function onRequestGet({ request, env }) {
  const url = new URL(request.url);
  const head = AGES.map((a) => `<th class="num">${a}</th>`).join('');
  const rows = SAL.map((s) => `<tr><td>${s === BASE ? `${usd(s)} (max)` : usd(s)}</td>${AGES.map((a) => `<td class="num${a === 67 ? ' strong' : ''}">${a === 67 ? `<strong>${usd(benefit(s, a))}</strong>` : usd(benefit(s, a))}</td>`).join('')}</tr>`).join('');
  const be = (() => { // break-even age between claiming at 62 and 70 for a $60k earner (no COLA, no discounting)
    const b62 = benefit(60000, 62), b70 = benefit(60000, 70);
    return 70 + (b62 * 96) / (b70 - b62) / 12;
  })();
  const b62 = benefit(60000, 62), b70 = benefit(60000, 70);
  let tips = null;
  try { const x = await rpc(env, 'tt_obs', { p_ids: ['DFII10'], p_start: new Date(Date.now() - 40 * 864e5).toISOString().slice(0, 10), p_monthly: false }); const q = (x.DFII10 || []).slice(-1)[0]; if (q) tips = +q[1]; } catch (err) { tips = null; }
  const wait = [78, 80, 85, 90, 95].map((a) => { const x = (b70 - b62) * 12 * (a - 70) - b62 * 96, r = waitReturn(a); return `<tr><th scope="row">${a}</th><td class="num">${x < 0 ? '−' : '+'}${usd(Math.abs(Math.round(x / 100) * 100))}</td><td class="num"><strong>${r < 0 ? '−' : ''}${Math.abs(r).toFixed(1)}%</strong></td></tr>`; }).join('');
  const T = { r: TAX[2027].rates, single: TAX[2027].single, mfj: TAX[2027].mfj, std: TAX[2027].std, old: AGE65[2027] };
  const faq = [
    ['How much Social Security will I get?', `It depends on your highest 35 years of earnings. Someone who earned the equivalent of $60,000 a year in today’s wages for a full career would get about ${usd(benefit(60000, 67))} a month at 67, ${usd(benefit(60000, 62))} at 62 or ${usd(benefit(60000, 70))} at 70, before Medicare premiums. Your own estimate is in your my Social Security account at ssa.gov.`],
    ['What is the maximum Social Security benefit?', `${usd(SS.maxFra[1])} a month at full retirement age in 2027 for someone who earned at or above the taxable maximum every year. Claiming at 70 raises it by 24%.`],
    ['How much do I lose by claiming at 62?', 'If your full retirement age is 67, claiming at 62 cuts your monthly benefit by 30% for life. Each year you wait past 67, up to 70, adds 8%.'],
    ['When does waiting until 70 pay off?', `Compared with claiming at 62, waiting until 70 comes out ahead if you live past about age ${Math.round(be)}, ignoring cost-of-living adjustments, investment returns and taxes.`],
    ['Is Social Security taxed?', 'Often in part. Add half of your benefit to all your other income, including tax-free bond interest. Under $25,000 for a single person, or $32,000 for a couple filing together, none of the benefit is taxed. Above $34,000 or $44,000, up to 85% of it counts as income. These limits have never been raised for inflation.'],
    ['Do I have to claim Social Security when I stop working?', 'No. Retiring and claiming are two separate decisions. You can stop at 62 and claim at 70, or claim while you still work, although before full retirement age the earnings limit can hold back part of your checks.'],
  ];
  const ld = { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) };
  const body = `<h1>Social Security benefits by age and income (2027)</h1>
<p class="lede">How much you get from Social Security depends on what you earned and when you claim. This table shows estimated monthly retirement benefits in today’s dollars for steady career earnings, using the 2027 benefit formula, for anyone born in 1960 or later (full retirement age 67). The average retired worker receives about ${usd(SS.avgRetired[1])} a month in 2027.</p>
<section class="chart-box" id="calculator">
<div class="controls">
<label>Typical yearly earnings in today’s dollars ($)<input id="sb-s" type="number" min="0" step="1000" value="60000"></label>
<label>Age you claim<input id="sb-a" type="number" min="62" max="70" value="67"></label>
<label>Life expectancy<input id="sb-l" type="number" min="62" max="110" value="85"></label>
</div>
<div class="calc-result" id="sb-result">—</div>
<p class="note" id="sb-detail"></p>
</section>
<script>
(function () {
  var BASE = ${BASE}, B1 = ${B1}, B2 = ${B2};
  function benefit(s, age) { var a = Math.min(s, BASE) / 12; var p = 0.9 * Math.min(a, B1) + 0.32 * Math.max(0, Math.min(a, B2) - B1) + 0.15 * Math.max(0, a - B2); var m = Math.round((Math.min(70, Math.max(62, age)) - 67) * 12); return p * (m >= 0 ? 1 + m * 2 / 300 : 1 - Math.min(36, -m) * 5 / 900 - Math.max(0, -m - 36) * 5 / 1200); }
  var $ = function (id) { return document.getElementById(id); };
  var usd = function (v) { return '$' + Math.round(v).toLocaleString('en-US'); };
  function run() {
    var s = Math.max(0, +$('sb-s').value || 0), a = Math.min(70, Math.max(62, +$('sb-a').value || 67)), l = Math.max(62, +$('sb-l').value || 85);
    var b = benefit(s, a), life = function (age) { return benefit(s, age) * 12 * Math.max(0, l - age); };
    var best = [62, 63, 64, 65, 66, 67, 68, 69, 70].reduce(function (x, y) { return life(y) > life(x) ? y : x; }, 62);
    $('sb-result').textContent = usd(b) + ' a month claiming at ' + a;
    $('sb-detail').textContent = usd(b * 12) + ' a year. Lifetime benefits to age ' + l + ': ' + usd(life(a)) + '. If you live to ' + l + ', claiming at ' + best + ' pays the most in total (' + usd(life(best)) + ').';
  }
  document.querySelectorAll('#calculator input').forEach(function (el) { el.addEventListener('input', run); });
  run();
})();
</script>
<h2 id="table">Estimated monthly benefit by earnings and claiming age</h2>
<div class="table-wrap"><table><thead><tr><th>Yearly earnings</th>${head}</tr></thead><tbody>${rows}</tbody></table></div>
<p class="note">Full retirement age (67) column in bold. ${usd(BASE)} is the 2027 maximum taxable earnings.</p>
<h2 id="wait">Claim at 62 or wait until 70?</h2>
<p>Waiting from 62 to 70 raises the monthly check by about 77%, for life, on top of every cost-of-living increase. The price is eight years of smaller checks you never got. Think of it as an investment: you give up ${usd(b62)} a month until 70 and get ${usd(b70 - b62)} a month more after that. This is how waiting pays for the $60,000 earner. The real return is what it earns a year above inflation.</p>
<div class="table-wrap"><table class="narrow-table wide"><thead><tr><th>You live to</th><th class="num">Gain</th><th class="num">Real return</th></tr></thead><tbody>${wait}</tbody></table></div>
<p>${tips ? `The closest thing you can buy is an inflation-protected Treasury bond, and the 10-year one pays ${tips.toFixed(1)}% above inflation today. ` : ''}Someone who reaches 90 earns ${waitReturn(90).toFixed(1)}%, not far below the 7% or so that US stocks have paid after inflation, and without the risk. Someone who dies at 75 loses. But the two mistakes do not cost the same. If you wait and die early, you leave a bit less behind. If you claim early and live to 95, you live on the smaller check for thirty years. That is why the retirement researcher Wade Pfau calls waiting insurance against a long life, not a bet on one.</p>
<h3>When claiming early is the right call</h3>
<ul>
<li>You need the money and have nothing else to live on.</li>
<li>A doctor has told you that you are unlikely to reach your 80s. A bad feeling is not the same thing.</li>
<li>You have a child under 18, or a disabled child, who can draw a benefit on your record once you claim.</li>
<li>You are the lower earner in a couple. See below.</li>
</ul>
<h3>Couples: whose check matters most</h3>
<p>When one of you dies, the household keeps the larger of the two checks and loses the smaller one. So the higher earner’s check has to last until the second death. That makes it the one to delay, to 70 if you can. The smaller check stops at the first death, so there is less to gain from delaying it. A common plan is that the lower earner claims earlier and the higher earner waits.</p>
<p>A spouse who earned little can get up to half of the other’s age-67 benefit. That half does not grow after 67, so there is no reason to delay a spousal benefit past that age. One catch: a spouse cannot draw on your record until you have claimed yourself.</p>
<h2 id="bridge">Can you afford to wait? The bridge test</h2>
<p>You do not have to keep working to wait. You can stop at 62, live on savings until 70, and take less from them for the rest of your life. The test is simple: set aside the checks you are skipping, and see what is left.</p>
<section class="chart-box" id="bridge-calc">
<div class="controls">
<label>Age you stop working<input id="br-a" type="number" min="62" max="69" value="62"></label>
<label>Retirement savings ($)<input id="br-s" type="number" min="0" step="10000" value="900000"></label>
<label>Yearly spending, before tax ($)<input id="br-y" type="number" min="0" step="1000" value="60000"></label>
<label>Monthly benefit at 67 ($)<input id="br-b" type="number" min="0" step="50" value="${Math.round(benefit(60000, 67) / 10) * 10}"></label>
</div>
<div class="calc-result" id="br-result">—</div>
<p class="note" id="br-detail"></p>
<div class="table-wrap"><table class="playbook tw-4"><thead><tr><th></th><th class="num">Set aside now</th><th class="num">Yearly share of the rest</th><th class="num">Income for life</th></tr></thead><tbody id="br-rows"></tbody></table></div>
</section>
<p>Below about 4%, savings have usually lasted 30 years: test your own number on the <a href="/playbooks/bengen-4-percent-rule">4% rule calculator</a>. “Income for life” is what still arrives if the savings ever run out, and that is where waiting helps the most. The money you set aside has eight years at most, so keep it in Treasuries, TIPS or CDs that come due year by year, not in stocks. A market fall in those years would break the bridge.</p>
<h2 id="tax">Is your Social Security taxed?</h2>
<p>There is a special formula. Add half of your yearly benefit to everything else you live on that counts as income: pensions, wages, withdrawals from a traditional IRA or 401(k), interest, dividends and gains, plus tax-free bond interest. The sum is your combined income, and this is how much of the benefit it makes taxable.</p>
<div class="table-wrap"><table class="narrow-table wide"><thead><tr><th>Taxed</th><th class="num">Single</th><th class="num">Couple</th></tr></thead><tbody><tr><td>None</td><td class="num">to $25,000</td><td class="num">to $32,000</td></tr><tr><td>Up to 50%</td><td class="num">to $34,000</td><td class="num">to $44,000</td></tr><tr><td>Up to 85%</td><td class="num">over $34,000</td><td class="num">over $44,000</td></tr></tbody></table></div>
<p>The limits date from 1983 and 1993 and have never moved with inflation, so more people cross them every year.</p>
<section class="chart-box" id="tax-calc">
<div class="controls">
<label>Filing status<select id="tx-st"><option value="single">Single</option><option value="mfj">Married, filing together</option></select></label>
<label>Social Security for the year, all of it ($)<input id="tx-b" type="number" min="0" step="500" value="28500"></label>
<label>Other income for the year ($)<input id="tx-o" type="number" min="0" step="1000" value="30000"></label>
<label>People 65 or older<select id="tx-n"><option value="1">1</option><option value="2">2</option><option value="0">0</option></select></label>
</div>
<div class="calc-result" id="tx-result">—</div>
<p class="note" id="tx-detail"></p>
</section>
<p>Look at what the next $1,000 costs. While your benefit is being pulled into tax, one dollar from an IRA makes up to 85 cents of Social Security taxable too. In the 12% bracket you then pay about 22 cents on that dollar, and in the 22% bracket almost 41. Planners call this the tax torpedo. Three things help: money from a Roth IRA does not count, a later claim leaves more years to move money to a Roth at low rates, and a large one-time expense does not have to come out of the IRA all in one year. The <a href="/rmd-calculator#before">years before required withdrawals start</a> are the time to do it.</p>
<h2 id="future">Will Social Security run out?</h2>
<p>Not to zero. The trustees’ report of June 2026 says the retirement fund’s reserve is used up in late 2032. After that, payroll taxes would still cover 78% of promised retirement benefits. Counting the disability fund as well, it is 83% in 2034. Congress can change taxes or benefits before then, and it did the last time the date came close, in 1983. A cut that hits everyone would hit a check claimed at 62 as well as one claimed at 70, so it is a weak reason to claim early. If you want a cautious plan, count on about three quarters of your estimate.</p>
<h2 id="faq">Questions</h2>
<div class="faq">${faq.map(([q, a]) => `<h3>${e(q)}</h3><p>${e(a)}</p>`).join('')}</div>
<script>
(function () {
  var T = ${JSON.stringify(T)}, $ = function (id) { return document.getElementById(id); };
  var usd = function (v) { return '$' + Math.round(v).toLocaleString('en-US'); };
  function part(age) { var m = Math.round((age - 67) * 12); return m >= 0 ? 1 + m * 2 / 300 : 1 - Math.min(36, -m) * 5 / 900 - Math.max(0, -m - 36) * 5 / 1200; }
  function bridge() {
    var a = Math.min(69, Math.max(62, Math.round(+$('br-a').value || 62))), s = Math.max(0, +$('br-s').value || 0), y = Math.max(0, +$('br-y').value || 0), p = Math.max(0, +$('br-b').value || 0) * 12;
    var all = [], c;
    for (c = a; c <= 70; c++) { var b = p * part(c), set = Math.min(b, y) * (c - a), left = s - set; all.push({ c: c, b: b, set: set, r: y <= b ? (left >= 0 ? 0 : null) : left > 0 ? 100 * (y - b) / left : null }); }
    var show = all.filter(function (x) { return x.c === a || x.c === 65 || x.c === 67 || x.c === 70; }), pct = function (r) { return r === null ? 'not enough' : r > 99 ? 'over 99%' : r.toFixed(1) + '%'; };
    $('br-rows').innerHTML = show.map(function (x) { return '<tr><th scope="row">Claim at ' + x.c + '</th><td class="num" data-l="Set aside now">' + usd(x.set) + '</td><td class="num" data-l="Yearly share of the rest"><strong>' + pct(x.r) + '</strong></td><td class="num" data-l="Income for life">' + usd(x.b) + '</td></tr>'; }).join('');
    var f = all[0], l = all[all.length - 1];
    if (!s || !y) { $('br-result').textContent = 'Enter your savings and spending'; $('br-detail').textContent = ''; return; }
    $('br-result').textContent = l.r === null ? 'Waiting until 70 would use up your savings' : l.r <= f.r + 0.05 ? 'You can afford to wait: ' + pct(l.r) + ' a year instead of ' + pct(f.r) : 'Waiting until 70 is a stretch: ' + pct(l.r) + ' a year instead of ' + pct(f.r);
    var best = all.filter(function (x) { return x.r !== null; }).sort(function (m, n) { return m.r - n.r; })[0];
    $('br-detail').textContent = (l.r !== null && l.r <= f.r + 0.05 ? 'Set aside ' + usd(l.set) + ' for the years to 70. After that, ' + usd(l.b) + ' a year arrives for life, against ' + usd(f.b) + ' if you claim at ' + a + '.' : best ? 'With these numbers the lightest load on your savings comes from claiming at ' + best.c + ' (' + pct(best.r) + ' a year). Spending less or working one more year changes this more than the claiming age does.' : 'These savings do not cover this spending at any claiming age. Spending less or working longer matters more here than when you claim.') + ' In today’s dollars, assuming the money set aside keeps up with inflation and earns no more. Income tax comes out of the spending figure.';
  }
  function taxed(st, b, o) { var x = st === 'mfj' ? 32000 : 25000, y = st === 'mfj' ? 44000 : 34000, c = o + b / 2; if (c <= x) return 0; if (c <= y) return Math.min(b, c - x) / 2; return Math.min(0.85 * b, 0.85 * (c - y) + Math.min(b, y - x) / 2); }
  function tax(st, b, o, n) {
    var agi = o + taxed(st, b, o), extra = n * Math.max(0, 6000 - 0.06 * Math.max(0, agi - (st === 'mfj' ? 150000 : 75000))), t = Math.max(0, agi - T.std[st] - n * T.old[st] - extra), sum = 0, lo = 0;
    T.r.forEach(function (r, i) { var hi = i < T[st].length ? T[st][i] : 1e15; if (t > lo) sum += (Math.min(t, hi) - lo) * r / 100; lo = hi; });
    return sum;
  }
  function taxes() {
    var st = $('tx-st').value, b = Math.max(0, +$('tx-b').value || 0), o = Math.max(0, +$('tx-o').value || 0), n = Math.min(+$('tx-n').value, st === 'mfj' ? 2 : 1);
    var t = taxed(st, b, o), now = tax(st, b, o, n), more = tax(st, b, o + 1000, n) - now, pull = taxed(st, b, o + 1000) - t;
    $('tx-result').textContent = !b ? 'Enter your benefit' : t < 1 ? 'None of your benefit is taxed' : Math.round(100 * t / b) + '% of your benefit is taxed: ' + usd(t);
    $('tx-detail').textContent = 'Federal income tax for the year: about ' + usd(now) + '. Another $1,000 from an IRA or a job would add about ' + usd(more) + ' in tax' + (pull > 1 && more > 1 ? ', because it also makes ' + usd(pull) + ' more of your benefit taxable' : '') + '. Uses 2027 brackets, the standard deduction and the extra deductions for people 65 and older, and treats all other income as ordinary income.';
  }
  document.querySelectorAll('#bridge-calc input').forEach(function (el) { el.addEventListener('input', bridge); });
  document.querySelectorAll('#tax-calc input, #tax-calc select').forEach(function (el) { el.addEventListener('input', taxes); });
  bridge(); taxes();
})();
</script>
<p>Related: <a href="/social-security-cola">Social Security COLA</a> · <a href="/medicare-costs">Medicare costs</a> · <a href="/retirement-calculator">retirement calculator</a> · <a href="/calculators/social-security">detailed Social Security calculator</a></p>
<p class="note">Method: average indexed monthly earnings equal one-twelfth of the yearly earnings shown (capped at the taxable maximum), applied to the 2027 primary insurance amount formula (90% of the first ${usd(B1)}, 32% up to ${usd(B2)}, 15% above), then reduced 5/9 of 1% a month for the first 36 months before 67 and 5/12 of 1% after that, or increased 2/3 of 1% a month after 67. Real benefits use your actual earnings record and future cost-of-living adjustments; spousal, survivor and disability benefits and the earnings test are not included. The bridge test and the advice on who should wait follow Retirement Planning Guidebook by Wade D. Pfau (Retirement Researcher Media, 2021), chapters 6 and 10, in our own words and with our own figures. Trust fund dates: <a href="https://www.ssa.gov/news/en/press/releases/2026-06-09.html" rel="noopener">Social Security Administration, June 9, 2026</a>. Not tax or investment advice.</p>`;
  return html(page({
    title: `Social Security Benefits by Age and Income (2027 Chart), 62 or 70? | ${SITE_NAME}`,
    description: 'Estimated monthly Social Security retirement benefits by earnings and claiming age from 62 to 70, using the 2027 formula. Test whether you can afford to wait until 70 and how much of your benefit is taxed.',
    canonical: `${url.origin}/social-security-benefits`, path: '/social-security-cola', body, jsonld: ld,
  }), { maxAge: 86400 });
}
