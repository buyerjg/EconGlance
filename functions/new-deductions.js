// New federal deductions for tax years 2025-2028 (One Big Beautiful Bill Act / "Working Families Tax Cuts"):
// no tax on tips, no tax on overtime, car loan interest, and the extra $6,000 deduction for people 65+.
// GET /new-tax-deductions, /no-tax-on-tips, /no-tax-on-tips/:occupation, /no-tax-on-overtime,
//     /car-loan-interest-deduction, /senior-tax-deduction
import { escapeHtml as e } from './_lib.js';
import { page, html, SITE_NAME } from './_layout.js';
import { TAX } from './_tax.js';
import { TTOC } from './_data_ttoc.js';
import { OEWS } from './_data_oews.js';
import { occSlug } from './occupations.js';

export const tipSlug = (t) => t.toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
export const TIP_SLUGS = TTOC.map((o) => tipSlug(o.t));
const BY_SLUG = Object.fromEntries(TTOC.map((o) => [tipSlug(o.t), o]));
const tc = (t) => t.replace(/\b([a-z])([a-z]*)/g, (m, a, b) => (['and', 'or', 'of', 'the', 'except'].includes(m) ? m : a.toUpperCase() + b));
const usd = (v) => `$${Math.round(v).toLocaleString('en-US')}`;

// The rules, for the page text and the calculator. Phase-outs: tips and overtime $100 per $1,000 of MAGI over the
// threshold; car loan interest $200 per $1,000; the senior deduction 6% of MAGI over the threshold, per person.
const RULES = {
  tips: { name: 'No tax on tips', max: 'up to $25,000', start: '$150,000 ($300,000 joint)', rate: '$100 for each $1,000 over' },
  ot: { name: 'No tax on overtime', max: 'up to $12,500 ($25,000 joint)', start: '$150,000 ($300,000 joint)', rate: '$100 for each $1,000 over' },
  car: { name: 'Car loan interest deduction', max: 'up to $10,000 of interest', start: '$100,000 ($200,000 joint)', rate: '$200 for each $1,000 over' },
  senior: { name: 'Senior deduction', max: '$6,000 per person 65 or older', start: '$75,000 ($150,000 joint)', rate: '6% of income over the threshold, per person' },
};

const SOURCE = 'Sources: IRS, “One, Big, Beautiful Bill Act: Tax deductions for working Americans and seniors” and Schedule 1-A instructions; Treasury Tipped Occupation Codes (final regulations, TD 10044); tax brackets and standard deductions from Rev. Proc. 2025-32 (2026) and 2026-35 (2027). Estimates only, not tax advice. Phase-out amounts are rounded the simple way; the IRS worksheet may round reductions up to the next $1,000 of income.';

function calculator(kind, preset = {}) {
  const show = (k) => kind === 'all' || kind === k;
  const T = Object.fromEntries(Object.entries(TAX).map(([y, t]) => [y, { r: t.rates, b: { single: t.single, mfj: t.mfj, hoh: t.hoh }, s: t.std }]));
  return `<section class="chart-box" id="calc">
<h2>${kind === 'all' ? 'Calculate all four new deductions' : `Calculate your ${e(RULES[kind].name.toLowerCase())}`}</h2>
<div class="controls">
<label>Tax year<select id="nd-y">${Object.keys(TAX).map((y) => `<option${y === '2026' ? ' selected' : ''}>${y}</option>`).join('')}</select></label>
<label>Filing status<select id="nd-s"><option value="single">Single</option><option value="mfj">Married filing jointly</option><option value="hoh">Head of household</option><option value="mfs">Married filing separately</option></select></label>
<label>Income (MAGI, $)<input id="nd-i" type="number" min="0" step="1000" value="${preset.income || 55000}"></label>
${show('tips') ? `<label>Qualified tips ($)<input id="nd-t" type="number" min="0" step="100" value="${preset.tips ?? 8000}"></label>` : ''}
${show('ot') ? `<label>Overtime premium ($)<input id="nd-o" type="number" min="0" step="100" value="${preset.ot ?? (kind === 'ot' ? 6000 : 0)}"></label>` : ''}
${show('car') ? `<label>Car loan interest paid ($)<input id="nd-c" type="number" min="0" step="100" value="${preset.car ?? (kind === 'car' ? 2400 : 0)}"></label>` : ''}
${show('senior') ? `<label>People 65 or older<select id="nd-a"><option value="0"${kind === 'senior' ? '' : ' selected'}>0</option><option value="1"${kind === 'senior' ? ' selected' : ''}>1</option><option value="2">2 (both spouses)</option></select></label>` : ''}
</div>
<div class="calc-result" id="nd-r">—</div>
<div class="table-wrap"><table class="narrow-table wide"><tbody id="nd-b"></tbody></table></div>
<p class="note" id="nd-n"></p>
</section>
<script>
(function () {
  var T = ${JSON.stringify(T)};
  var $ = function (x) { return document.getElementById('nd-' + x); };
  var num = function (x) { var el = $(x); return el ? Math.max(0, +el.value || 0) : 0; };
  var usd = function (v) { return '$' + Math.round(v).toLocaleString('en-US'); };
  function tax(y, st, inc) {
    var t = T[y], tops = t.b[st === 'mfs' ? 'single' : st], lo = 0, out = 0;
    for (var i = 0; i < t.r.length; i++) { var hi = i < tops.length ? tops[i] : Infinity; if (st === 'mfs' && i < tops.length) hi = t.b.mfj[i] / 2; if (inc > lo) out += (Math.min(inc, hi) - lo) * t.r[i] / 100; lo = hi; }
    return out;
  }
  function run() {
    var y = $('y').value, st = $('s').value, inc = num('i'), joint = st === 'mfj', mfs = st === 'mfs';
    var tips = num('t'), ot = num('o'), car = num('c'), age = $('a') ? +$('a').value : 0;
    if (!joint && age > 1) age = 1;
    var rows = [], total = 0;
    function add(label, claimed, max, start, rate, note) {
      if (claimed <= 0 && !/Senior/.test(label)) return;
      var base = Math.min(claimed, max), cut = Math.max(0, inc - start) * rate, d = Math.max(0, base - cut);
      if (note) d = 0;
      total += d;
      rows.push('<tr><td>' + label + '</td><td class="num"><strong>' + usd(d) + '</strong></td><td class="muted small">' + (note || (cut > 0 && base > 0 ? 'reduced by ' + usd(Math.min(cut, base)) + ' for income over ' + usd(start) : base < claimed ? 'capped at ' + usd(max) : '')) + '</td></tr>');
    }
    if ($('t')) add('No tax on tips', tips, 25000, joint ? 300000 : 150000, 0.1, mfs && tips ? 'not allowed when married filing separately' : '');
    if ($('o')) add('No tax on overtime', ot, joint ? 25000 : 12500, joint ? 300000 : 150000, 0.1, mfs && ot ? 'not allowed when married filing separately' : '');
    if ($('c')) add('Car loan interest', car, 10000, joint ? 200000 : 100000, 0.2, '');
    if ($('a') && age > 0) {
      var per = Math.max(0, 6000 - Math.max(0, inc - (joint ? 150000 : 75000)) * 0.06);
      add('Senior deduction (' + age + (age > 1 ? ' people' : ' person') + ')', per * age, per * age, 0, 0, mfs ? 'not allowed when married filing separately' : per === 0 ? 'fully phased out at this income' : '');
    }
    var std = T[y].s[mfs ? 'single' : st], before = tax(y, st, Math.max(0, inc - std)), after = tax(y, st, Math.max(0, inc - std - total));
    $('b').innerHTML = rows.join('') + '<tr class="changed"><td>Total new deductions</td><td class="num">' + usd(total) + '</td><td></td></tr>';
    $('r').textContent = 'About ' + usd(before - after) + ' less federal income tax';
    $('n').textContent = 'Tax year ' + y + ': federal income tax falls from about ' + usd(before) + ' to ' + usd(after) + ' with the standard deduction of ' + usd(std) + '. The deductions do not reduce Social Security and Medicare (FICA) taxes or most state income taxes, and you take them on Schedule 1-A whether or not you itemize.';
  }
  ['y', 's', 'i', 't', 'o', 'c', 'a'].forEach(function (k) { var el = $(k); if (el) { el.addEventListener('input', run); el.addEventListener('change', run); } });
  run();
})();
</script>`;
}

const rulesTable = (keys) => `<div class="table-wrap"><table class="narrow-table wide"><thead><tr><th>Deduction</th><th>Maximum</th><th>Starts shrinking above (MAGI)</th><th>Reduction</th></tr></thead><tbody>${keys.map((k) => `<tr><td><strong>${e(RULES[k].name)}</strong></td><td>${e(RULES[k].max)}</td><td>${e(RULES[k].start)}</td><td>${e(RULES[k].rate)}</td></tr>`).join('')}</tbody></table></div>`;
const faqBlock = (faq) => `<h2 id="faq">Questions</h2><div class="faq">${faq.map(([q, a]) => `<h3>${e(q)}</h3><p>${e(a)}</p>`).join('')}</div>`;
const ld = (faq) => ({ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) });
const related = '<p><a href="/new-tax-deductions">All four new deductions</a> · <a href="/no-tax-on-tips">No tax on tips</a> · <a href="/no-tax-on-overtime">No tax on overtime</a> · <a href="/car-loan-interest-deduction">Car loan interest</a> · <a href="/senior-tax-deduction">Senior deduction</a> · <a href="/tax-brackets">Tax brackets</a> · <a href="/tax-refund-calculator">Tax refund calculator</a></p>';

const PAGES = {
  all: {
    path: '/new-tax-deductions', title: 'New Tax Deductions Calculator: Tips, Overtime, Car Loan Interest and Seniors',
    h1: 'New tax deductions calculator: tips, overtime, car loans and seniors',
    lede: 'Four new federal deductions apply for tax years 2025 through 2028: no tax on tips (up to $25,000), no tax on overtime (up to $12,500, or $25,000 for couples), up to $10,000 of interest on a new US-assembled car, and an extra $6,000 for each person 65 or older. You claim them on Schedule 1-A whether or not you itemize. Enter your numbers to see how much each one cuts your federal tax.',
    keys: ['tips', 'ot', 'car', 'senior'],
    faq: [['Do I have to itemize to get these deductions?', 'No. All four are claimed on the new Schedule 1-A and reduce taxable income on top of the standard deduction.'],
      ['Do the deductions reduce Social Security and Medicare taxes?', 'No. They lower federal income tax only. FICA payroll taxes still apply to tips and overtime, and most states set their own rules.'],
      ['How long do the new deductions last?', 'Tax years 2025 through 2028, unless Congress extends them.'],
      ['Can married couples filing separately claim them?', 'Not the tips, overtime or senior deductions; those require a joint return if you are married.']],
  },
  tips: {
    path: '/no-tax-on-tips', title: 'No Tax on Tips Calculator: How Much You Save, Who Qualifies (71 Occupations)',
    h1: 'No tax on tips: calculator and the 71 occupations that qualify',
    lede: 'Workers in occupations that customarily received tips before 2025 can deduct up to $25,000 of qualified tips a year from federal taxable income for 2025 through 2028. The deduction shrinks by $100 for every $1,000 of income above $150,000 ($300,000 for joint filers). The Treasury list includes 71 occupations, from bartenders and hairstylists to rideshare drivers and digital content creators.',
    keys: ['tips'],
    faq: [['What counts as a qualified tip?', 'Cash or card tips that a customer pays voluntarily, in an occupation on the Treasury list, reported on a W-2, 1099 or Form 4137. Mandatory service charges are not tips unless the customer can choose the amount.'],
      ['Do I still pay Social Security and Medicare tax on tips?', 'Yes. The deduction only reduces federal income tax.'],
      ['Can self-employed workers claim it?', 'Yes, if their occupation is on the list, but the deduction cannot exceed the net income of the business, and workers in a specified service trade or business cannot claim it.'],
      ['Is married filing separately allowed?', 'No. Married taxpayers must file jointly to claim it, and you need a valid Social Security number on the return.']],
  },
  ot: {
    path: '/no-tax-on-overtime', title: 'No Tax on Overtime Calculator: Deduct Up to $12,500 ($25,000 Joint)',
    h1: 'No tax on overtime calculator',
    lede: 'You can deduct the extra “half” of time-and-a-half overtime pay required by the Fair Labor Standards Act — up to $12,500 a year, or $25,000 on a joint return — for tax years 2025 through 2028. The deduction shrinks by $100 for each $1,000 of income above $150,000 ($300,000 joint). Only the premium part counts: if you earn $30 an hour and $45 for overtime, $15 of each overtime hour is deductible.',
    keys: ['ot'],
    faq: [['Which part of overtime pay is deductible?', 'Only the premium above your regular rate that federal law requires — usually half your regular hourly rate for hours over 40 in a week. Overtime paid only because of a union contract or state law generally does not count.'],
      ['Where do I find the number?', 'Employers report qualified overtime compensation on your W-2 (or another statement). For 2025, many workers had to estimate it from pay stubs under IRS transition relief.'],
      ['Do I still pay payroll taxes on overtime?', 'Yes, Social Security and Medicare taxes still apply.']],
  },
  car: {
    path: '/car-loan-interest-deduction', title: 'Car Loan Interest Deduction Calculator: Up to $10,000 (2025-2028)',
    h1: 'Car loan interest deduction calculator',
    lede: 'Interest on a loan for a new car, SUV, pickup, van or motorcycle assembled in the United States is deductible up to $10,000 a year for 2025 through 2028, if the loan began after December 31, 2024 and the vehicle is for personal use. The deduction shrinks by $200 for each $1,000 of income above $100,000 ($200,000 joint), and you must list the vehicle’s VIN on your return.',
    keys: ['car'],
    faq: [['Do used cars or leases qualify?', 'No. The vehicle must be new (its original use starts with you), and leases do not qualify. Refinanced loans on a qualifying vehicle generally do.'],
      ['How do I know if my car was assembled in the US?', 'The final assembly location is on the vehicle’s window sticker and can be decoded from the VIN with NHTSA’s VIN decoder.'],
      ['How much interest will I pay in a year?', 'Your lender reports it. As a rough guide, a $40,000 loan at 7% pays about $2,600 of interest in the first year.']],
  },
  senior: {
    path: '/senior-tax-deduction', title: 'Senior Tax Deduction Calculator: Extra $6,000 for People 65+ (2025-2028)',
    h1: 'Senior deduction calculator: the extra $6,000 for people 65 and older',
    lede: 'Taxpayers who are 65 or older by the end of the year get an extra $6,000 deduction for 2025 through 2028 — $12,000 for a married couple when both qualify — on top of the regular additional standard deduction for seniors. Each person’s $6,000 shrinks by 6% of income above $75,000 ($150,000 joint) and is gone at $175,000 ($250,000 joint).',
    keys: ['senior'],
    faq: [['Does this mean no tax on Social Security?', 'Not exactly. It is a deduction anyone 65 or older can take against any income, and it phases out at higher incomes. Social Security benefits are still taxed under the usual rules.'],
      ['Do I have to itemize?', 'No. It is claimed on Schedule 1-A in addition to the standard or itemized deduction.'],
      ['Can married couples filing separately claim it?', 'No. Married couples must file jointly, and each qualifying person needs a valid Social Security number.']],
  },
};

function tipsTable() {
  const groups = {};
  for (const o of TTOC) (groups[o.g] ||= []).push(o);
  return Object.entries(groups).map(([g, list]) => `<h3>${e(g)}</h3><ul class="link-list">${list.map((o) => `<li><a href="/no-tax-on-tips/${tipSlug(o.t)}">${e(o.t)}</a> <span class="muted small">${o.c}</span></li>`).join('')}</ul>`).join('');
}

function render(kind, url) {
  const P = PAGES[kind];
  const body = `<h1>${e(P.h1)}</h1>
<p class="lede">${e(P.lede)}</p>
${calculator(kind)}
<h2 id="rules">The rules</h2>
${rulesTable(P.keys)}
<p class="note">All four apply for tax years 2025 through 2028, need a Social Security number on the return, and are claimed on Schedule 1-A. MAGI is your adjusted gross income plus a few excluded amounts, such as foreign earned income.</p>
${kind === 'tips' || kind === 'all' ? `<h2 id="occupations">Occupations that qualify for no tax on tips</h2>${tipsTable()}` : ''}
${faqBlock(P.faq)}
${related}
<p class="note">${e(SOURCE)}</p>`;
  return html(page({ title: `${P.title} | ${SITE_NAME}`, description: P.lede.slice(0, 155), canonical: `${url.origin}${P.path}`, path: '/tax-brackets', body, jsonld: ld(P.faq) }), { maxAge: 86400 });
}

export const all = ({ request }) => render('all', new URL(request.url));
export const tips = ({ request }) => render('tips', new URL(request.url));
export const overtime = ({ request }) => render('ot', new URL(request.url));
export const car = ({ request }) => render('car', new URL(request.url));
export const senior = ({ request }) => render('senior', new URL(request.url));
export const onRequestGet = all;

// GET /no-tax-on-tips/:occupation
export function occupation({ params, request }) {
  const url = new URL(request.url);
  const o = BY_SLUG[String(params.occupation || '').toLowerCase()];
  if (!o) return html(page({ title: `Not found | ${SITE_NAME}`, description: '', noindex: true, body: '<h1>Occupation not on the list</h1><p><a href="/no-tax-on-tips">The 71 occupations that qualify for no tax on tips</a></p>' }), { status: 404, maxAge: 3600 });
  const wages = o.soc.map((s) => (OEWS[s] ? { s, t: OEWS[s].t, med: OEWS[s].n[4], emp: OEWS[s].n[0] } : null)).filter(Boolean);
  const main = wages.sort((a, b) => b.emp - a.emp)[0];
  // Example: a single filer at the occupation's median wage plus $10,000 of tips.
  const t = TAX[2026], base = main ? main.med : 40000, tipsEx = 10000;
  const tx = (inc) => { let out = 0, lo = 0; for (let i = 0; i < t.rates.length; i++) { const hi = i < t.single.length ? t.single[i] : Infinity; if (inc > lo) out += (Math.min(inc, hi) - lo) * t.rates[i] / 100; lo = hi; } return out; };
  const inc = base + tipsEx, saved = tx(Math.max(0, inc - t.std.single)) - tx(Math.max(0, inc - t.std.single - tipsEx));
  const same = TTOC.filter((x) => x.g === o.g && x.c !== o.c);
  const name = o.t.replace(/\s*,\s*/g, ', ');
  const lede = `${name} are on the Treasury’s list of occupations that customarily received tips before 2025 (Treasury Tipped Occupation Code ${o.c}, ${o.g.toLowerCase()}), so qualified tips they receive can be deducted from federal taxable income — up to $25,000 a year for 2025 through 2028.${main ? ` For example, a single filer earning the occupation’s median wage of ${usd(main.med)} plus ${usd(tipsEx)} in tips would owe about ${usd(saved)} less federal income tax for 2026.` : ''}`;
  const faq = [[`Do ${name.toLowerCase()} pay tax on tips?`, `Tips still count as income and are still subject to Social Security and Medicare taxes, but ${name.toLowerCase()} can deduct up to $25,000 of qualified tips from federal taxable income for 2025 through 2028. The deduction shrinks above $150,000 of income ($300,000 joint).`],
    ['What code goes on the W-2?', `From 2026, employers report qualified tips and the worker’s Treasury Tipped Occupation Code. The code for ${name.toLowerCase()} is ${o.c}.`],
    ['Does it matter if I am self-employed?', 'Self-employed workers in a listed occupation can claim it, but the deduction cannot exceed the net profit of the business that earned the tips.']];
  const body = `<p class="crumbs"><a href="/no-tax-on-tips">No tax on tips</a> · ${e(o.g)}</p>
<h1>No tax on tips for ${e(name.toLowerCase())}: who qualifies and how much you save</h1>
<p class="lede">${e(lede)}</p>
<div class="stat-row">
<div class="stat"><div class="stat-label">Tipped occupation code</div><div class="stat-value">${o.c}</div><div class="stat-sub">${e(o.g)}</div></div>
<div class="stat"><div class="stat-label">Maximum deduction</div><div class="stat-value">$25,000</div><div class="stat-sub">per return, 2025–2028</div></div>
${main ? `<div class="stat"><div class="stat-label">Median wage (May 2025)</div><div class="stat-value">${usd(main.med)}</div><div class="stat-sub"><a href="/salary-by-occupation/${occSlug(main.t)}">${e(main.t)}</a></div></div>` : ''}
</div>
<p>Covered work: ${e(o.ex)}. Related standard occupation code${o.soc.length > 1 ? 's' : ''}: ${o.soc.join(', ')}.</p>
${calculator('tips', { income: main ? Math.round((main.med + tipsEx) / 1000) * 1000 : 50000, tips: tipsEx })}
${faqBlock(faq)}
${same.length ? `<h2 id="related">Other ${e(o.g.toLowerCase())} occupations on the list</h2><ul class="link-list">${same.map((x) => `<li><a href="/no-tax-on-tips/${tipSlug(x.t)}">${e(x.t)}</a></li>`).join('')}</ul>` : ''}
${related}
<p class="note">${e(SOURCE)} Wages: BLS Occupational Employment and Wage Statistics, May 2025; BLS wage figures may or may not include tips.</p>`;
  return html(page({
    title: `No Tax on Tips for ${tc(o.t)} (Code ${o.c}): Do You Qualify? | ${SITE_NAME}`,
    description: `${o.t} qualify for the no-tax-on-tips deduction (Treasury code ${o.c}). Deduct up to $25,000 of tips from federal taxable income for 2025–2028; calculator included.`,
    canonical: `${url.origin}/no-tax-on-tips/${tipSlug(o.t)}`, path: '/tax-brackets', body, jsonld: ld(faq),
    crumbs: [['Home', '/'], ['No tax on tips', '/no-tax-on-tips'], [o.t, `/no-tax-on-tips/${tipSlug(o.t)}`]],
  }), { maxAge: 86400 });
}
