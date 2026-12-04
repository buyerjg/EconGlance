import { escapeHtml as e } from './_lib.js';
import { page, html, SITE_NAME } from './_layout.js';
import { SS } from './social-security.js';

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

// GET /social-security-benefits
export async function onRequestGet({ request }) {
  const url = new URL(request.url);
  const head = AGES.map((a) => `<th class="num">${a}</th>`).join('');
  const rows = SAL.map((s) => `<tr><td>${s === BASE ? `${usd(s)} (max)` : usd(s)}</td>${AGES.map((a) => `<td class="num${a === 67 ? ' strong' : ''}">${a === 67 ? `<strong>${usd(benefit(s, a))}</strong>` : usd(benefit(s, a))}</td>`).join('')}</tr>`).join('');
  const be = (() => { // break-even age between claiming at 62 and 70 for a $60k earner (no COLA, no discounting)
    const b62 = benefit(60000, 62), b70 = benefit(60000, 70);
    return 70 + (b62 * 96) / (b70 - b62) / 12;
  })();
  const faq = [
    ['How much Social Security will I get?', `It depends on your highest 35 years of earnings. Someone who earned the equivalent of $60,000 a year in today’s wages for a full career would get about ${usd(benefit(60000, 67))} a month at 67, ${usd(benefit(60000, 62))} at 62 or ${usd(benefit(60000, 70))} at 70, before Medicare premiums. Your own estimate is in your my Social Security account at ssa.gov.`],
    ['What is the maximum Social Security benefit?', `${usd(SS.maxFra[1])} a month at full retirement age in 2027 for someone who earned at or above the taxable maximum every year. Claiming at 70 raises it by 24%.`],
    ['How much do I lose by claiming at 62?', 'If your full retirement age is 67, claiming at 62 cuts your monthly benefit by 30% for life. Each year you wait past 67, up to 70, adds 8%.'],
    ['When does waiting until 70 pay off?', `Compared with claiming at 62, waiting until 70 comes out ahead if you live past about age ${Math.round(be)}, ignoring cost-of-living adjustments, investment returns and taxes.`],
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
<h2 id="faq">Questions</h2>
<div class="faq">${faq.map(([q, a]) => `<h3>${e(q)}</h3><p>${e(a)}</p>`).join('')}</div>
<p>Related: <a href="/social-security-cola">Social Security COLA</a> · <a href="/medicare-costs">Medicare costs</a> · <a href="/retirement-calculator">retirement calculator</a> · <a href="/calculators/social-security">detailed Social Security calculator</a></p>
<p class="note">Method: average indexed monthly earnings equal one-twelfth of the yearly earnings shown (capped at the taxable maximum), applied to the 2027 primary insurance amount formula (90% of the first ${usd(B1)}, 32% up to ${usd(B2)}, 15% above), then reduced 5/9 of 1% a month for the first 36 months before 67 and 5/12 of 1% after that, or increased 2/3 of 1% a month after 67. Real benefits use your actual earnings record and future cost-of-living adjustments; spousal, survivor and disability benefits and the earnings test are not included.</p>`;
  return html(page({
    title: `Social Security Benefits by Age and Income (2027 Chart) | ${SITE_NAME}`,
    description: 'Estimated monthly Social Security retirement benefits by earnings and claiming age from 62 to 70, using the 2027 formula, with a break-even calculator.',
    canonical: `${url.origin}/social-security-benefits`, path: '/social-security-cola', body, jsonld: ld,
  }), { maxAge: 86400 });
}
