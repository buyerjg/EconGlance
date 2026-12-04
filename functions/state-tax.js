import { escapeHtml as e } from './_lib.js';
import { page, html, SITE_NAME } from './_layout.js';
import { STATES } from './home-prices.js';
import { STATE_TAX } from '../public/paycheck.js';

// 2026 state returns due in 2027. Weekend shifts applied (May 15 and May 1, 2027 fall on Saturdays).
const LATE = { HI: 'April 20, 2027', DE: 'April 30, 2027', IA: 'April 30, 2027', VA: 'May 3, 2027', LA: 'May 17, 2027' };
const NOTES = { WA: 'No tax on wages; a capital gains tax return is due April 15 if you owe it.', NH: 'No tax on wages.', TN: 'No tax on wages.', SC: 'Penalties and interest are generally waived if you file and pay electronically by May 1.' };
const due = (st) => (STATE_TAX[st] && STATE_TAX[st].none ? 'No income tax return' : LATE[st] || 'April 15, 2027');
const CHECKLIST = [
  ['Identity', ['Social Security numbers (or ITINs) for you, your spouse and dependents', 'Last year’s tax return and your adjusted gross income', 'Bank routing and account numbers for direct deposit', 'IRS Identity Protection PIN, if you have one']],
  ['Income', ['W-2s from every employer (due to you by Feb. 1, 2027)', '1099-NEC and 1099-K for freelance, gig and platform income', '1099-INT, 1099-DIV and 1099-B for interest, dividends and investment sales', '1099-R for retirement distributions and SSA-1099 for Social Security', '1099-G for unemployment benefits and state tax refunds', 'Records of cash tips and overtime pay (for the new tips and overtime deductions)']],
  ['Deductions and credits', ['Form 1098 mortgage interest and property tax bills', 'Form 1098-T tuition and 1098-E student loan interest', 'Childcare provider names, addresses and taxpayer ID numbers, and amounts paid', 'Charitable donation receipts', 'Form 1095-A if you had Marketplace health insurance', 'Form 5498-SA and 1099-SA for HSA contributions and withdrawals', 'Car purchase paperwork showing loan interest (for the new car loan interest deduction on US-assembled new vehicles)']],
  ['Self-employed', ['Income and expense records, mileage log and home office details', 'Estimated tax payments made during 2026 (federal and state)']],
];

// GET /state-tax-deadlines
export async function onRequestGet({ request }) {
  const url = new URL(request.url);
  const rows = Object.entries(STATES).map(([st, n]) => `<tr${LATE[st] ? ' class="changed"' : ''}><td>${e(n)}</td><td>${due(st)}</td><td>${e(NOTES[st] || (STATE_TAX[st] && STATE_TAX[st].none ? 'No state income tax.' : ''))}</td></tr>`).join('');
  const opts = Object.entries(STATES).filter(([st]) => STATE_TAX[st] && !STATE_TAX[st].none).map(([k, v]) => `<option value="${k}"${k === 'CA' ? ' selected' : ''}>${e(v)}</option>`).join('');
  const faq = [
    ['When are state taxes due in 2027?', `In most states, 2026 state income tax returns are due April 15, 2027, the same day as federal returns. Later deadlines: Hawaii (April 20), Delaware and Iowa (April 30), Virginia (May 3) and Louisiana (May 17).`],
    ['Which states have no income tax?', `${Object.entries(STATES).filter(([st]) => STATE_TAX[st] && STATE_TAX[st].none).map(([, n]) => n).join(', ')} do not tax wages.`],
    ['Does a federal extension extend my state deadline?', 'Many states automatically accept the federal extension or grant their own, but some require a separate form, and an extension to file is never an extension to pay. Check your state revenue department.'],
  ];
  const ld = { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) };
  const body = `<h1>State tax deadlines 2027 and state refund estimator</h1>
<p class="lede">Most states want 2026 income tax returns by April 15, 2027, but five states give you longer. Estimate your state refund below, then check the deadline and the documents you will need.</p>
<section class="chart-box" id="calculator">
<div class="controls">
<label>State<select id="sr-s">${opts}</select></label>
<label>Wages ($)<input id="sr-w" type="number" min="0" step="1000" value="70000"></label>
<label>State tax withheld, W-2 box 17 ($)<input id="sr-wh" type="number" min="0" step="50" value="3000"></label>
<label>Filing status<select id="sr-st"><option value="single">Single</option><option value="mfj">Married filing jointly</option></select></label>
<label>Children<input id="sr-k" type="number" min="0" max="10" value="0"></label>
<label>401(k) and pre-tax deductions ($)<input id="sr-k4" type="number" min="0" step="500" value="0"></label>
</div>
<div class="calc-result" id="sr-result">—</div>
<p class="note" id="sr-detail"></p>
</section>
<script type="module">
import { takeHome } from '/paycheck.js';
const $ = (id) => document.getElementById(id);
const usd = (v) => '$' + Math.round(v).toLocaleString('en-US');
function run() {
  const r = takeHome({ state: $('sr-s').value, salary: +$('sr-w').value || 0, status: $('sr-st').value, kids: $('sr-k').value, k401: +$('sr-k4').value || 0 });
  const bal = (+$('sr-wh').value || 0) - r.state;
  $('sr-result').textContent = bal >= 0 ? 'Estimated state refund: ' + usd(bal) : 'You may owe the state: ' + usd(-bal);
  $('sr-detail').textContent = 'Estimated 2026 state income tax: ' + usd(r.state) + ' (top rate ' + r.stateTop + '%). Uses the state’s standard deduction and main credits only; local income taxes are not included.';
}
document.querySelectorAll('#calculator input, #calculator select').forEach((el) => el.addEventListener('input', run));
run();
</script>
<p><a class="btn" href="/tax-refund-calculator">Estimate your federal refund</a></p>
<h2 id="deadlines">2027 state income tax deadlines</h2>
<div class="table-wrap"><table><thead><tr><th>State</th><th>2026 return due</th><th>Notes</th></tr></thead><tbody>${rows}</tbody></table></div>
<h2 id="checklist">Tax document checklist</h2>
${CHECKLIST.map(([h, items]) => `<h3>${e(h)}</h3><ul>${items.map((i) => `<li>${e(i)}</li>`).join('')}</ul>`).join('')}
<h2 id="faq">Questions</h2>
<div class="faq">${faq.map(([q, a]) => `<h3>${e(q)}</h3><p>${e(a)}</p>`).join('')}</div>
<p>Related: <a href="/tax-refund-schedule">refund schedule</a> · <a href="/eitc-calculator">EITC calculator</a> · <a href="/paycheck-calculator">paycheck calculator</a></p>
<p class="note">Deadlines are for calendar-year individual returns as published by state revenue departments; when a due date falls on a weekend it moves to the next business day. Disaster declarations can extend deadlines for affected areas. State tax estimates use the same 2026 state brackets as our paycheck calculator.</p>`;
  return html(page({
    title: `State Tax Deadlines 2027 and State Refund Calculator | ${SITE_NAME}`,
    description: 'When 2026 state income tax returns are due in all 50 states, a state tax refund estimator, and a checklist of tax documents to gather.',
    canonical: `${url.origin}/state-tax-deadlines`, path: '/tax-refund-calculator', body, jsonld: ld,
  }), { maxAge: 86400 });
}
