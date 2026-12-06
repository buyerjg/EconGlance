import { escapeHtml as e } from './_lib.js';
import { page, html, SITE_NAME } from './_layout.js';

const usd = (v) => '$' + Math.round(v).toLocaleString('en-US');
// IRS Notice 2026-66 (retirement plans, Nov. 12, 2026) and Rev. Proc. 2026-24 (HSAs, May 29, 2026).
export const L = {
  k401: [25500, 24500], k401cu: [8500, 8000], k401cu6063: [11750, 11250], total415c: [75000, 72000],
  ira: [7500, 7500], iracu: [1100, 1100],
  simple: [17500, 17000], simplecu: [4000, 4000], simplecu6063: [5250, 5250],
  hsaSelf: [4500, 4400], hsaFam: [9000, 8750], hsaCu: [1000, 1000], hdhpDedSelf: [1750, 1700], hdhpDedFam: [3500, 3400], hdhpOopSelf: [8700, 8500], hdhpOopFam: [17400, 17000],
  roth: { single: [[158000, 173000], [153000, 168000]], mfj: [[250000, 260000], [242000, 252000]] },
  tradCovered: { single: [[83000, 93000], [81000, 91000]], mfj: [[133000, 153000], [129000, 149000]], spouse: [[250000, 260000], [242000, 252000]] },
  hce: [170000, 160000], comp: [375000, 360000], rothCatchupWage: [155000, 150000],
};
const row = (label, k, note = '') => `<tr><td>${label}</td><td class="num"><strong>${usd(L[k][0])}</strong></td><td class="num">${usd(L[k][1])}</td><td>${e(note)}</td></tr>`;
const rng = (a) => `${usd(a[0])} – ${usd(a[1])}`;

// GET /contribution-limits
export async function onRequestGet({ request }) {
  const url = new URL(request.url);
  const faq = [
    ['What is the 401(k) limit for 2027?', `${usd(L.k401[0])} in employee deferrals, up from ${usd(L.k401[1])}. Workers 50 and older can add ${usd(L.k401cu[0])} (a total of ${usd(L.k401[0] + L.k401cu[0])}), and those aged 60 to 63 can add ${usd(L.k401cu6063[0])} instead. Employee plus employer contributions together are capped at ${usd(L.total415c[0])}.`],
    ['What is the IRA contribution limit for 2027?', `${usd(L.ira[0])}, unchanged from 2026, plus a ${usd(L.iracu[0])} catch-up for people 50 and older. The limit is shared between traditional and Roth IRAs.`],
    ['What are the Roth IRA income limits for 2027?', `Contributions phase out between ${rng(L.roth.single[0])} of modified AGI for single filers and heads of household, and ${rng(L.roth.mfj[0])} for married couples filing jointly.`],
    ['What is the HSA limit for 2027?', `${usd(L.hsaSelf[0])} with self-only coverage and ${usd(L.hsaFam[0])} with family coverage, plus ${usd(L.hsaCu[0])} if you are 55 or older. You must be covered by a high-deductible plan with a deductible of at least ${usd(L.hdhpDedSelf[0])} (self) or ${usd(L.hdhpDedFam[0])} (family).`],
    ['Do high earners have to make catch-up contributions as Roth?', `Yes. Starting with SECURE 2.0’s rule, if your FICA wages from the employer exceeded ${usd(L.rothCatchupWage[0])} in 2026, your 2027 catch-up contributions to a 401(k), 403(b) or governmental 457 plan must go in as Roth.`],
  ];
  const ld = { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) };
  const body = `<h1>2027 contribution limits: 401(k), IRA, HSA and more</h1>
<p class="lede">The IRS raised the 401(k) limit to ${usd(L.k401[0])} for 2027 and kept the IRA limit at ${usd(L.ira[0])}. HSA limits rise to ${usd(L.hsaSelf[0])} for self-only coverage and ${usd(L.hsaFam[0])} for families. Enter your age and income to see the most you can put away.</p>
<section class="chart-box" id="calculator">
<div class="controls">
<label>Your age at the end of 2027<input id="cl-age" type="number" min="18" max="100" value="45"></label>
<label>Filing status<select id="cl-st"><option value="single">Single or head of household</option><option value="mfj">Married filing jointly</option></select></label>
<label>Modified AGI ($)<input id="cl-i" type="number" min="0" step="1000" value="120000"></label>
<label>Workplace plan<select id="cl-p"><option value="401k">401(k), 403(b), 457 or TSP</option><option value="simple">SIMPLE IRA</option><option value="none">None</option></select></label>
<label>HSA-eligible health plan<select id="cl-h"><option value="none">No</option><option value="self">Yes, self-only</option><option value="fam">Yes, family</option></select></label>
</div>
<div class="calc-result" id="cl-result">—</div>
<p class="note" id="cl-detail"></p>
<div class="table-wrap"><table class="narrow-table wide"><tbody id="cl-rows"></tbody></table></div>
</section>
<script>
(function () {
  var L = ${JSON.stringify(L)};
  var $ = function (id) { return document.getElementById(id); };
  var usd = function (v) { return '$' + Math.round(v).toLocaleString('en-US'); };
  function phase(full, inc, r) { if (inc <= r[0]) return full; if (inc >= r[1]) return 0; var v = full * (r[1] - inc) / (r[1] - r[0]); return Math.max(200, Math.ceil(v / 10) * 10); }
  function run() {
    var age = +$('cl-age').value || 0, st = $('cl-st').value, inc = Math.max(0, +$('cl-i').value || 0), plan = $('cl-p').value, h = $('cl-h').value;
    var rows = [], total = 0;
    if (plan === '401k') { var cu = age >= 60 && age <= 63 ? L.k401cu6063[0] : age >= 50 ? L.k401cu[0] : 0; rows.push(['401(k) deferrals' + (cu ? ' incl. ' + usd(cu) + ' catch-up' : ''), L.k401[0] + cu]); total += L.k401[0] + cu; }
    if (plan === 'simple') { var sc = age >= 60 && age <= 63 ? L.simplecu6063[0] : age >= 50 ? L.simplecu[0] : 0; rows.push(['SIMPLE IRA deferrals' + (sc ? ' incl. catch-up' : ''), L.simple[0] + sc]); total += L.simple[0] + sc; }
    var ira = L.ira[0] + (age >= 50 ? L.iracu[0] : 0), roth = phase(ira, inc, L.roth[st][0]);
    rows.push(['IRA (traditional or Roth)', ira]); total += ira;
    var note = roth >= ira ? 'You can put the full IRA amount in a Roth.' : roth > 0 ? 'Your Roth IRA limit is reduced to about ' + usd(roth) + ' by income; the rest can go to a traditional IRA.' : 'Your income is above the Roth IRA limit; consider a traditional (nondeductible) IRA.';
    if (plan !== 'none') { var r = L.tradCovered[st][0]; note += inc >= r[1] ? ' Traditional IRA contributions would not be deductible because you are covered by a workplace plan.' : inc > r[0] ? ' Your traditional IRA deduction is partly phased out.' : ''; }
    if (h !== 'none') { var hs = (h === 'self' ? L.hsaSelf[0] : L.hsaFam[0]) + (age >= 55 ? L.hsaCu[0] : 0); rows.push(['HSA', hs]); total += hs; }
    $('cl-result').textContent = 'Up to ' + usd(total) + ' in tax-advantaged savings in 2027';
    $('cl-detail').textContent = note + ' Employer contributions to a 401(k) are extra, up to a combined ' + usd(L.total415c[0]) + '.';
    $('cl-rows').innerHTML = rows.map(function (x) { return '<tr><td>' + x[0] + '</td><td class="num">' + usd(x[1]) + '</td></tr>'; }).join('') + '<tr class="changed"><td>Total</td><td class="num">' + usd(total) + '</td></tr>';
  }
  document.querySelectorAll('#calculator input, #calculator select').forEach(function (el) { el.addEventListener('input', run); });
  run();
})();
</script>
<h2 id="workplace">401(k), 403(b), 457 and TSP limits</h2>
<div class="table-wrap"><table><thead><tr><th>Limit</th><th class="num">2027</th><th class="num">2026</th><th>Notes</th></tr></thead><tbody>
${row('Employee deferral', 'k401')}${row('Catch-up, age 50+', 'k401cu')}${row('Catch-up, ages 60–63', 'k401cu6063', 'Replaces the regular catch-up for those ages')}${row('Total employee + employer', 'total415c', 'Section 415(c) annual additions')}${row('SIMPLE IRA / SIMPLE 401(k)', 'simple')}${row('SIMPLE catch-up, age 50+', 'simplecu')}${row('SIMPLE catch-up, ages 60–63', 'simplecu6063')}${row('Compensation limit', 'comp')}${row('Highly compensated employee', 'hce')}${row('Roth catch-up wage threshold', 'rothCatchupWage', 'Prior-year FICA wages above this require Roth catch-ups')}
</tbody></table></div>
<h2 id="ira">IRA limits and income ranges</h2>
<div class="table-wrap"><table><thead><tr><th>Limit</th><th class="num">2027</th><th class="num">2026</th><th>Notes</th></tr></thead><tbody>
${row('IRA contribution', 'ira', 'Shared between traditional and Roth')}${row('IRA catch-up, age 50+', 'iracu')}
<tr><td>Roth IRA phase-out, single / HOH</td><td class="num">${rng(L.roth.single[0])}</td><td class="num">${rng(L.roth.single[1])}</td><td>Modified AGI</td></tr>
<tr><td>Roth IRA phase-out, married joint</td><td class="num">${rng(L.roth.mfj[0])}</td><td class="num">${rng(L.roth.mfj[1])}</td><td></td></tr>
<tr><td>Traditional IRA deduction, single, covered at work</td><td class="num">${rng(L.tradCovered.single[0])}</td><td class="num">${rng(L.tradCovered.single[1])}</td><td>Deduction phases out</td></tr>
<tr><td>Traditional IRA deduction, married joint, covered</td><td class="num">${rng(L.tradCovered.mfj[0])}</td><td class="num">${rng(L.tradCovered.mfj[1])}</td><td></td></tr>
<tr><td>Traditional IRA deduction, only spouse covered</td><td class="num">${rng(L.tradCovered.spouse[0])}</td><td class="num">${rng(L.tradCovered.spouse[1])}</td><td></td></tr>
</tbody></table></div>
<h2 id="hsa">HSA and high-deductible health plan limits</h2>
<div class="table-wrap"><table><thead><tr><th>Limit</th><th class="num">2027</th><th class="num">2026</th><th>Notes</th></tr></thead><tbody>
${row('HSA, self-only coverage', 'hsaSelf')}${row('HSA, family coverage', 'hsaFam')}${row('HSA catch-up, age 55+', 'hsaCu', 'Set by law, not indexed')}${row('Minimum HDHP deductible, self', 'hdhpDedSelf')}${row('Minimum HDHP deductible, family', 'hdhpDedFam')}${row('Maximum out-of-pocket, self', 'hdhpOopSelf')}${row('Maximum out-of-pocket, family', 'hdhpOopFam')}
</tbody></table></div>
<h2 id="faq">Questions</h2>
<div class="faq">${faq.map(([q, a]) => `<h3>${e(q)}</h3><p>${e(a)}</p>`).join('')}</div>
<p>Related: <a href="/retirement-calculator">retirement calculator</a> · <a href="/calculators/retirement">401(k) calculator</a> · <a href="/tax-brackets">tax brackets</a> · <a href="/medicare-costs">Medicare costs</a></p>
<p class="note">Sources: IRS Notice 2026-66 and news release IR-2026-136 (November 12, 2026) for retirement plan and IRA limits; IRS Revenue Procedure 2026-24 (May 29, 2026) for HSA and high-deductible plan limits. The Roth IRA amount shown in the calculator is an approximation of the IRS worksheet.</p>`;
  return html(page({
    title: `2027 Contribution Limits: 401(k) ${usd(L.k401[0])}, IRA ${usd(L.ira[0])}, HSA ${usd(L.hsaSelf[0])} | ${SITE_NAME}`,
    description: `2027 IRS limits for 401(k), 403(b), IRA, Roth IRA income ranges, SIMPLE and HSA, with catch-ups and a calculator for your maximum contribution.`,
    canonical: `${url.origin}/contribution-limits`, path: '/contribution-limits', body, jsonld: ld,
  }), { maxAge: 86400 });
}
