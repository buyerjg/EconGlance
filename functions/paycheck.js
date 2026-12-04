import { escapeHtml as e } from './_lib.js';
import { page, html, SITE_NAME } from './_layout.js';
import { STATES, stateSlug } from './home-prices.js';
import { takeHome, STATE_TAX } from '../public/paycheck.js';

const usd = (v) => '$' + Math.round(v).toLocaleString('en-US');
const fromSlug = Object.fromEntries(Object.keys(STATES).map((k) => [stateSlug(k), k]));
export const SALARIES = [...Array.from({ length: 35 }, (_, i) => 30000 + i * 5000), ...Array.from({ length: 10 }, (_, i) => 210000 + i * 10000), 350000, 400000, 500000];
const salaryWords = (a) => `$${a.toLocaleString('en-US')}`;
const NOTE = 'Estimates for tax year 2026 for a single W-2 employee, using the IRS 2026 federal brackets and standard deduction, Social Security (6.2% up to $184,500) and Medicare (1.45%, plus 0.9% above $200,000), and state brackets from the Tax Foundation’s 2026 table updated for the cuts Arkansas, Georgia, South Carolina, Utah and West Virginia enacted during 2026. Not included: city and county income taxes (enter a local rate in the calculator), state disability and paid-leave payroll taxes, credits other than the child tax credit, and income other than wages. Your employer’s withholding can differ from your final tax. Not tax advice.';

function form(st, salary) {
  const opts = Object.entries(STATES).map(([k, v]) => `<option value="${k}"${k === st ? ' selected' : ''}>${e(v)}</option>`).join('');
  return `<section class="chart-box" id="calculator">
<div class="controls">
<label>State<select id="pc-state">${opts}</select></label>
<label>Annual salary ($)<input id="pc-sal" type="number" min="0" step="1000" value="${salary}"></label>
<label>Filing status<select id="pc-status"><option value="single">Single</option><option value="mfj">Married filing jointly</option></select></label>
<label>Children under 17<input id="pc-kids" type="number" min="0" max="10" value="0"></label>
<label>Pay frequency<select id="pc-per"><option value="26">Every two weeks</option><option value="24">Twice a month</option><option value="12">Monthly</option><option value="52">Weekly</option><option value="1">Annual</option></select></label>
<label>401(k) contribution (%)<input id="pc-k" type="number" min="0" max="100" step="0.5" value="0"></label>
<label>Pre-tax health premiums ($/yr)<input id="pc-h" type="number" min="0" step="100" value="0"></label>
<label>Local income tax (%)<input id="pc-loc" type="number" min="0" max="5" step="0.05" value="0"></label>
</div>
<div class="calc-result" id="pc-result">—</div>
<p class="note" id="pc-detail"></p>
<div class="table-wrap"><table class="narrow-table wide"><thead><tr><th></th><th class="num">Per paycheck</th><th class="num">Per year</th></tr></thead><tbody id="pc-rows"></tbody></table></div>
</section>
<script type="module">
import { takeHome } from '/paycheck.js';
const $ = (id) => document.getElementById(id);
const usd = (v) => '$' + Math.round(v).toLocaleString('en-US');
function run() {
  const sal = +$('pc-sal').value || 0, n = +$('pc-per').value;
  const r = takeHome({ state: $('pc-state').value, salary: sal, status: $('pc-status').value, kids: $('pc-kids').value, k401: sal * (+$('pc-k').value || 0) / 100, health: $('pc-h').value, local: $('pc-loc').value });
  $('pc-result').textContent = usd(r.net / n) + (n === 1 ? ' take-home a year' : ' take-home per paycheck');
  $('pc-detail').textContent = 'Total taxes ' + usd(r.taxes) + ' a year, ' + r.effective.toFixed(1) + '% of gross pay. Top federal bracket ' + r.fedTop + '%' + (r.noTax ? '; no state income tax on wages.' : ', top state rate ' + r.stateTop + '%.') + (r.hasLocal ? ' Cities or counties in this state may add a local income tax.' : '');
  const rows = [['Gross pay', r.gross], ['Federal income tax', -r.fed], ['Social Security', -r.ss], ['Medicare', -r.med], ['State income tax', -r.state], ['Local income tax', -r.local], ['401(k)', -r.k401], ['Pre-tax health', -r.health], ['Take-home pay', r.net]];
  $('pc-rows').innerHTML = rows.filter(([l, v], i) => v !== 0 || i === 0 || i === 8 || l === 'State income tax').map(([l, v], i) => '<tr' + (i === 8 ? ' class="changed"' : '') + '><td>' + l + '</td><td class="num">' + (v < 0 ? '−' : '') + usd(Math.abs(v) / n) + '</td><td class="num">' + (v < 0 ? '−' : '') + usd(Math.abs(v)) + '</td></tr>').join('');
}
document.querySelectorAll('#calculator input, #calculator select').forEach((el) => el.addEventListener('input', run));
run();
</script>`;
}

// GET /paycheck-calculator
export async function onRequestGet({ request }) {
  const url = new URL(request.url);
  const st = (url.searchParams.get('state') || 'TX').toUpperCase();
  const at = (s, sal) => takeHome({ state: s, salary: sal, status: 'single' });
  const rows = Object.keys(STATES).map((s) => [s, at(s, 75000)]).sort((a, b) => b[1].net - a[1].net);
  const body = `<h1>Paycheck calculator: take-home pay after taxes in every state (2026)</h1>
<p class="lede">Enter your salary and state to see what lands in your account each payday after federal income tax, Social Security, Medicare and state income tax. On a $75,000 salary, a single filer keeps about ${usd(rows[0][1].net)} a year in ${e(STATES[rows[0][0]])} and ${usd(rows[rows.length - 1][1].net)} in ${e(STATES[rows[rows.length - 1][0]])}.</p>
${form(STATES[st] ? st : 'TX', 75000)}
<h2 id="states">Take-home pay on $75,000 by state</h2>
<div class="table-wrap"><table class="narrow-table wide"><thead><tr><th>State</th><th class="num">Take-home / year</th><th class="num">Every two weeks</th><th class="num">State tax</th></tr></thead><tbody>${rows.map(([s, r]) => `<tr><td><a href="/paycheck-calculator/${stateSlug(s)}">${e(STATES[s])}</a></td><td class="num">${usd(r.net)}</td><td class="num">${usd(r.net / 26)}</td><td class="num">${usd(r.state)}</td></tr>`).join('')}</tbody></table></div>
<p>Salary pages: ${[40000, 50000, 60000, 75000, 100000, 150000, 200000].map((a) => `<a href="/salary/${a}">${salaryWords(a)}</a>`).join(' · ')}</p>
<p class="note">${e(NOTE)}</p>`;
  return html(page({
    title: `Paycheck Calculator 2026: Take-Home Pay After Taxes by State | ${SITE_NAME}`,
    description: 'Free 2026 paycheck calculator for every state: take-home pay per paycheck after federal, state, Social Security and Medicare taxes, with 401(k) and filing status.',
    canonical: `${url.origin}/paycheck-calculator`, path: '/paycheck-calculator', body, scripts: '',
  }), { maxAge: 86400 });
}

// GET /paycheck-calculator/:state
export async function state({ params, request }) {
  const url = new URL(request.url);
  const st = fromSlug[String(params.state || '').toLowerCase()];
  if (!st) return html(page({ title: `Not found | ${SITE_NAME}`, description: '', noindex: true, body: '<h1>State not found</h1><p><a href="/paycheck-calculator">Paycheck calculator</a></p>' }), { status: 404, maxAge: 3600 });
  if (params.state !== stateSlug(st)) return Response.redirect(`${url.origin}/paycheck-calculator/${stateSlug(st)}`, 301);
  const name = STATES[st], T = STATE_TAX[st];
  const ex = [40000, 60000, 75000, 100000, 150000, 200000].map((a) => [a, takeHome({ state: st, salary: a, status: 'single' })]);
  const r75 = ex[2][1];
  const taxLine = T.none ? `${name} has no state income tax on wages, so only federal income tax, Social Security and Medicare come out of a paycheck.` : (T.s.length === 1 || (T.s.length === 2 && T.s[0][1] === 0) ? `${name} taxes wages at a flat ${T.s[T.s.length - 1][1]}%` : `${name} has ${T.s.filter((b) => b[1] > 0).length} income tax brackets, from ${T.s.find((b) => b[1] > 0)[1]}% to ${T.s[T.s.length - 1][1]}%`) + (T.none ? '' : `; a single filer earning $75,000 pays about ${usd(r75.state)} in state income tax.`) + (T.local ? ' Some cities or counties add a local income tax; enter its rate in the calculator.' : '');
  const rows = ex.map(([a, r]) => `<tr><td><a href="/salary/${a}">${salaryWords(a)}</a></td><td class="num">${usd(r.fed)}</td><td class="num">${usd(r.ss + r.med)}</td><td class="num">${usd(r.state)}</td><td class="num"><strong>${usd(r.net)}</strong></td><td class="num">${usd(r.net / 26)}</td></tr>`).join('');
  const faq = [
    [`How much is $75,000 a year after taxes in ${name}?`, `About ${usd(r75.net)} a year, or ${usd(r75.net / 26)} every two weeks, for a single filer with no pre-tax deductions in 2026.`],
    [`Does ${name} have a state income tax?`, T.none ? `No. ${name} does not tax wages.` : taxLine],
  ];
  const ld = { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) };
  const body = `<p class="crumbs"><a href="/paycheck-calculator">Paycheck calculator</a></p>
<h1>${e(name)} paycheck calculator 2026</h1>
<p class="lede">${e(taxLine)} On $75,000 a year, a single filer takes home about <strong>${usd(r75.net)}</strong>, or ${usd(r75.net / 26)} every two weeks.</p>
${form(st, 75000)}
<h2 id="examples">Take-home pay in ${e(name)} by salary</h2>
<div class="table-wrap"><table><thead><tr><th>Salary</th><th class="num">Federal tax</th><th class="num">Social Security + Medicare</th><th class="num">State tax</th><th class="num">Take-home / year</th><th class="num">Every two weeks</th></tr></thead><tbody>${rows}</tbody></table></div>
<h2 id="faq">Questions</h2>
<div class="faq">${faq.map(([q, a]) => `<h3>${e(q)}</h3><p>${e(a)}</p>`).join('')}</div>
<p class="note">${e(NOTE)}</p>`;
  return html(page({
    title: `${name} Paycheck Calculator 2026: Take-Home Pay After Taxes | ${SITE_NAME}`,
    description: `Calculate your 2026 take-home pay in ${name}: $75,000 a year is about ${usd(r75.net)} after federal${T.none ? '' : ', state'} and payroll taxes. Per-paycheck results for any salary.`,
    canonical: `${url.origin}/paycheck-calculator/${stateSlug(st)}`, path: '/paycheck-calculator', body, jsonld: ld,
    crumbs: [['Home', '/'], ['Paycheck calculator', '/paycheck-calculator'], [name, `/paycheck-calculator/${stateSlug(st)}`]],
  }), { maxAge: 86400 });
}

// GET /salary/:amount — "$75,000 a year after taxes" in every state.
export async function salary({ params, request }) {
  const url = new URL(request.url);
  const a = Number(String(params.amount || '').replace(/[^0-9]/g, ''));
  if (!a || a < 10000 || a > 5000000) return Response.redirect(`${url.origin}/paycheck-calculator`, 302);
  if (!SALARIES.includes(a)) { const near = SALARIES.reduce((b, x) => (Math.abs(x - a) < Math.abs(b - a) ? x : b)); return Response.redirect(`${url.origin}/salary/${near}`, 301); }
  const rows = Object.keys(STATES).map((s) => [s, takeHome({ state: s, salary: a, status: 'single' })]).sort((x, y) => y[1].net - x[1].net);
  const tx = takeHome({ state: 'TX', salary: a, status: 'single' });
  const hourly = a / 2080;
  const i = SALARIES.indexOf(a);
  const near = SALARIES.slice(Math.max(0, i - 3), i + 4).filter((x) => x !== a).map((x) => `<a href="/salary/${x}">${salaryWords(x)}</a>`).join(' · ');
  const body = `<p class="crumbs"><a href="/paycheck-calculator">Paycheck calculator</a></p>
<h1>${salaryWords(a)} a year after taxes: ${usd(rows[rows.length - 1][1].net)} to ${usd(rows[0][1].net)}, depending on your state</h1>
<p class="lede">A single filer earning ${salaryWords(a)} in 2026 keeps about ${usd(tx.net)} a year (${usd(tx.net / 12)} a month, ${usd(tx.net / 26)} every two weeks) in a state with no income tax such as Texas. ${salaryWords(a)} a year is about ${usd(hourly)} an hour for a 40-hour week, or ${usd(tx.net / 2080)} an hour after taxes in Texas. In ${e(STATES[rows[rows.length - 1][0]])}, the highest-tax state at this income, take-home pay is ${usd(rows[rows.length - 1][1].net)}.</p>
<div class="stat-row">
<div class="stat"><div class="stat-label">Per hour, before tax</div><div class="stat-value">${usd(hourly)}</div><div class="stat-sub">2,080 hours</div></div>
<div class="stat"><div class="stat-label">Federal income tax</div><div class="stat-value">${usd(tx.fed)}</div><div class="stat-sub">top bracket ${tx.fedTop}%</div></div>
<div class="stat"><div class="stat-label">Social Security + Medicare</div><div class="stat-value">${usd(tx.ss + tx.med)}</div></div>
<div class="stat"><div class="stat-label">Per month, no state tax</div><div class="stat-value">${usd(tx.net / 12)}</div></div>
</div>
<p><a class="btn" href="/paycheck-calculator?state=TX">Adjust for your situation</a></p>
<h2 id="states">${salaryWords(a)} after taxes in every state</h2>
<div class="table-wrap"><table><thead><tr><th>State</th><th class="num">State tax</th><th class="num">Take-home / year</th><th class="num">Per month</th><th class="num">Every two weeks</th></tr></thead><tbody>${rows.map(([s, r]) => `<tr><td><a href="/paycheck-calculator/${stateSlug(s)}">${e(STATES[s])}</a></td><td class="num">${usd(r.state)}</td><td class="num"><strong>${usd(r.net)}</strong></td><td class="num">${usd(r.net / 12)}</td><td class="num">${usd(r.net / 26)}</td></tr>`).join('')}</tbody></table></div>
<p class="note">Other salaries: ${near}</p>
<p class="note">${e(NOTE)}</p>`;
  return html(page({
    title: `${salaryWords(a)} a Year After Taxes in 2026: Take-Home Pay by State | ${SITE_NAME}`,
    description: `${salaryWords(a)} a year is about ${usd(tx.net)} after taxes in states with no income tax and ${usd(rows[rows.length - 1][1].net)} in ${STATES[rows[rows.length - 1][0]]} (2026, single filer). Monthly, biweekly and hourly pay for all 50 states.`,
    canonical: `${url.origin}/salary/${a}`, path: '/paycheck-calculator', body,
  }), { maxAge: 86400 });
}
