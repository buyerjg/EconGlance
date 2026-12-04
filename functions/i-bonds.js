import { rpc, escapeHtml as e } from './_lib.js';
import { page, html, SITE_NAME } from './_layout.js';

const p2 = (v) => (v == null || !isFinite(+v) ? '—' : `${(+v).toFixed(2)}%`);
// Series I savings bond rates announced by the Treasury each May 1 and Nov. 1: [issue period, fixed, composite].
const IB = [
  ['Nov. 2026 – Apr. 2027', 1.40, 5.51], ['May – Oct. 2026', 0.90, 4.26], ['Nov. 2025 – Apr. 2026', 0.90, 4.03], ['May – Oct. 2025', 1.10, 3.98],
  ['Nov. 2024 – Apr. 2025', 1.20, 3.11], ['May – Oct. 2024', 1.30, 4.28], ['Nov. 2023 – Apr. 2024', 1.30, 5.27], ['May – Oct. 2023', 0.90, 4.30],
  ['Nov. 2022 – Apr. 2023', 0.40, 6.89], ['May – Oct. 2022', 0.00, 9.62], ['Nov. 2021 – Apr. 2022', 0.00, 7.12],
];
const NOW = IB[0];
const SEMI = 2.04; // semiannual inflation rate behind the Nov. 2026 composite

// GET /i-bond-rate
export async function onRequestGet({ env, request }) {
  const url = new URL(request.url);
  let R = {};
  try { R = await rpc(env, 'tt_rates'); } catch (err) { /* table shows dashes */ }
  const v = (id) => (R[id] ? +R[id].value : null);
  const opts = [
    ['I bond (new, first 6 months)', NOW[2], 'Federal tax only, can defer to redemption; state tax-free. Hold 12 months; 3 months’ interest lost if cashed before 5 years. $10,000 per person a year.'],
    ['3-month Treasury bill', v('DGS3MO'), 'State tax-free. Buy at TreasuryDirect or a brokerage.'],
    ['6-month Treasury bill', v('DGS6MO'), 'State tax-free.'],
    ['1-year Treasury', v('DGS1'), 'State tax-free.'],
    ['12-month CD, national average', v('NDR12MCD'), 'FDIC national average; online banks often pay several times more. Fully taxable.'],
    ['Money market account, national average', v('MMNDR'), 'FDIC national average. Fully taxable.'],
    ['Savings account, national average', v('SNDR'), 'FDIC national average. Fully taxable.'],
  ];
  const rows = opts.map(([n, r, note]) => `<tr><td>${e(n)}</td><td class="num"><strong>${p2(r)}</strong></td><td class="num">${r == null ? '—' : '$' + Math.round(10000 * r / 100).toLocaleString('en-US')}</td><td>${e(note)}</td></tr>`).join('');
  const hist = IB.map(([per, f, c]) => `<tr><td>${per}</td><td class="num">${p2(f)}</td><td class="num"><strong>${p2(c)}</strong></td></tr>`).join('');
  const t6 = v('DGS6MO');
  const faq = [
    ['What is the I bond rate right now?', `${p2(NOW[2])} for I bonds bought from November 1, 2026 through April 30, 2027: a ${p2(NOW[1])} fixed rate that lasts for the life of the bond, plus an inflation rate of ${p2(SEMI)} for six months (${p2(SEMI * 2)} annualized).`],
    ['What will my older I bonds earn?', `Bonds you already own earn their own fixed rate plus the new inflation rate, about ${p2(SEMI * 2)} annualized, for their next six-month period starting in November 2026 or later. A bond bought in 2022 with a 0% fixed rate earns about ${p2(SEMI * 2)}.`],
    ['Are I bonds better than T-bills or CDs?', `For the first six months the new I bond pays ${p2(NOW[2])}${t6 ? ` versus ${p2(t6)} on a 6-month Treasury bill` : ''}. After that its rate resets with inflation, while the 1.40% fixed part stays. You cannot cash it for 12 months and lose three months of interest before five years, so it suits money you will not need soon.`],
    ['How much can I buy?', 'Up to $10,000 in electronic I bonds per person each calendar year through TreasuryDirect. Trusts and businesses have their own $10,000 limits.'],
  ];
  const ld = { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) };
  const body = `<h1>I bond rate: ${p2(NOW[2])} through April 2027, with a ${p2(NOW[1])} fixed rate</h1>
<p class="lede">New Series I savings bonds pay ${p2(NOW[2])} for their first six months if bought between November 1, 2026 and April 30, 2027, and keep a ${p2(NOW[1])} fixed rate above inflation for up to 30 years, the highest fixed rate since 2006. Compare that with Treasury bills, CDs and savings accounts, and estimate what your money would earn.</p>
<section class="chart-box" id="calculator">
<div class="controls">
<label>Amount ($)<input id="ib-a" type="number" min="25" max="10000" step="25" value="10000"></label>
<label>Months you will hold it<input id="ib-m" type="number" min="12" max="360" value="24"></label>
<label>Inflation you expect (%/yr)<input id="ib-inf" type="number" min="-2" max="15" step="0.1" value="${(SEMI * 2).toFixed(1)}"></label>
</div>
<div class="calc-result" id="ib-result">—</div>
<p class="note" id="ib-detail"></p>
</section>
<script>
(function () {
  var F = ${NOW[1]} / 100, S0 = ${SEMI} / 100;
  var $ = function (id) { return document.getElementById(id); };
  var usd = function (v) { return '$' + Math.round(v).toLocaleString('en-US'); };
  function run() {
    var a = Math.min(10000, Math.max(25, +$('ib-a').value || 0)), m = Math.max(12, Math.round(+$('ib-m').value || 12)), inf = (+$('ib-inf').value || 0) / 200;
    var v = a, rates = [];
    for (var k = 0; k < m; k++) {
      var period = Math.floor(k / 6), s = period === 0 ? S0 : inf;
      var comp = Math.max(0, F + 2 * s + F * s);
      rates[k] = comp;
      v *= Math.pow(1 + comp / 2, 1 / 6);
    }
    var pen = 0;
    if (m < 60) { var back = v; for (var j = m - 1; j >= m - 3; j--) back /= Math.pow(1 + rates[j] / 2, 1 / 6); pen = v - back; }
    var net = v - pen;
    $('ib-result').textContent = usd(net) + ' after ' + m + ' months';
    $('ib-detail').textContent = 'Interest ' + usd(net - a) + (pen ? ', after losing the last three months of interest (' + usd(pen) + ') for cashing before five years' : '') + '. Assumes inflation of ' + (inf * 200).toFixed(1) + '% a year after the first six months; the actual rate changes every May and November.';
  }
  document.querySelectorAll('#calculator input').forEach(function (el) { el.addEventListener('input', run); });
  run();
})();
</script>
<h2 id="compare">I bonds vs. Treasury bills, CDs and savings</h2>
<div class="table-wrap"><table><thead><tr><th>Option</th><th class="num">Rate</th><th class="num">A year’s interest on $10,000</th><th>What to know</th></tr></thead><tbody>${rows}</tbody></table></div>
<p class="note">Treasury yields are the latest daily constant-maturity yields from the Federal Reserve; deposit rates are FDIC national averages. The I bond figure is its first six-month rate, annualized.</p>
<h2 id="history">I bond rate history</h2>
<div class="table-wrap"><table class="narrow-table wide"><thead><tr><th>Bought in</th><th class="num">Fixed rate</th><th class="num">First 6-month rate</th></tr></thead><tbody>${hist}</tbody></table></div>
<h2 id="faq">Questions</h2>
<div class="faq">${faq.map(([q, a]) => `<h3>${e(q)}</h3><p>${e(a)}</p>`).join('')}</div>
<p>Related: <a href="/cd-rates">CD rates</a> · <a href="/savings-rates">savings rates</a> · <a href="/treasury-yields">Treasury yields</a> · <a href="/inflation-rate">inflation rate</a></p>
<p class="note">Source: US Treasury, Bureau of the Fiscal Service (TreasuryDirect) savings bond rate announcements. The composite rate equals the fixed rate plus twice the semiannual inflation rate plus the fixed rate times the semiannual inflation rate; it cannot fall below zero. Interest compounds semiannually and is added monthly.</p>`;
  return html(page({
    title: `I Bond Rate ${p2(NOW[2])} (Nov. 2026 – Apr. 2027): Fixed Rate ${p2(NOW[1])}, Calculator | ${SITE_NAME}`,
    description: `New I bonds pay ${p2(NOW[2])} with a ${p2(NOW[1])} fixed rate through April 2027. Compare with T-bills, CDs and savings, rate history and an I bond calculator.`,
    canonical: `${url.origin}/i-bond-rate`, path: '/i-bond-rate', body, jsonld: ld,
  }), { maxAge: 3600 });
}
