import { escapeHtml as e } from './_lib.js';
import { page, html, SITE_NAME } from './_layout.js';
import { TAX, STATUS, incomeTax } from './_tax.js';

const usd = (v) => '$' + Math.round(v).toLocaleString('en-US');

function bracketTable(year) {
  const t = TAX[year];
  const cell = (tops, i) => (i === 0 ? `$0 to ${usd(tops[0])}` : i < tops.length ? `${usd(tops[i - 1] + 1)} to ${usd(tops[i])}` : `${usd(tops[i - 1] + 1)} or more`);
  return `<div class="table-wrap"><table><thead><tr><th>Rate</th><th class="num">Single</th><th class="num">Married filing jointly</th><th class="num">Head of household</th></tr></thead><tbody>${t.rates.map((r, i) => `<tr><td><strong>${r}%</strong></td><td class="num">${cell(t.single, i)}</td><td class="num">${cell(t.mfj, i)}</td><td class="num">${cell(t.hoh, i)}</td></tr>`).join('')}</tbody></table></div>`;
}

// GET /tax-brackets — federal income tax brackets, standard deduction and capital gains rates.
export async function onRequestGet({ request }) {
  const url = new URL(request.url);
  const a = TAX[2026], b = TAX[2027];
  const ex = [50000, 75000, 100000, 150000, 250000].map((inc) => {
    const r6 = incomeTax(2026, 'single', Math.max(0, inc - a.std.single)), r7 = incomeTax(2027, 'single', Math.max(0, inc - b.std.single));
    return `<tr><td>${usd(inc)}</td><td class="num">${usd(r6.tax)}</td><td class="num">${(100 * r6.tax / inc).toFixed(1)}%</td><td class="num">${r6.marginal}%</td><td class="num">${usd(r7.tax)}</td></tr>`;
  }).join('');
  const cgRows = (t) => Object.keys(STATUS).map((s) => `<tr><td>${e(STATUS[s])}</td><td class="num">up to ${usd(t.cg[s][0])}</td><td class="num">${usd(t.cg[s][0] + 1)} to ${usd(t.cg[s][1])}</td><td class="num">over ${usd(t.cg[s][1])}</td></tr>`).join('');
  const faq = [
    ['What are the 2026 tax brackets?', `Seven rates: 10%, 12%, 22%, 24%, 32%, 35% and 37%. For a single filer, the 37% rate starts above ${usd(a.single[5])} of taxable income; for married couples filing jointly, above ${usd(a.mfj[5])}. They apply to income earned in 2026, reported on returns filed in 2027.`],
    ['What is the standard deduction for 2026?', `${usd(a.std.single)} for single filers, ${usd(a.std.mfj)} for married couples filing jointly and ${usd(a.std.hoh)} for heads of household. For 2027 it rises to ${usd(b.std.single)}, ${usd(b.std.mfj)} and ${usd(b.std.hoh)}.`],
    ['Does my whole income get taxed at my top rate?', 'No. Each rate applies only to the slice of taxable income inside its band. A single filer just into the 22% bracket pays 10% on the first slice, 12% on the next, and 22% only on the part above the 12% band.'],
    ['How are long-term capital gains taxed?', `At 0%, 15% or 20% depending on taxable income. In 2026 a single filer pays 0% on gains while taxable income is up to ${usd(a.cg.single[0])}. Higher earners may also owe the 3.8% net investment income tax.`],
  ];
  const ld = { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.map(([q, ans]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: ans } })) };
  const body = `<h1>2026 and 2027 federal income tax brackets</h1>
<p class="lede">The IRS sets seven tax rates, from 10% to 37%, and adjusts the income bands for inflation each year. The 2026 brackets apply to returns filed in early 2027; the 2027 brackets were published in November 2026. The standard deduction for a single filer is ${usd(a.std.single)} in 2026 and ${usd(b.std.single)} in 2027.</p>
<p><a class="btn" href="/calculators/income-tax">Estimate your federal income tax</a> <a href="/paycheck-calculator">Paycheck calculator</a></p>
<h2 id="y2026">2026 tax brackets (taxable income)</h2>
${bracketTable(2026)}
<h2 id="y2027">2027 tax brackets (taxable income)</h2>
${bracketTable(2027)}
<h2 id="standard">Standard deduction</h2>
<div class="table-wrap"><table class="narrow-table wide"><thead><tr><th>Filing status</th><th class="num">2026</th><th class="num">2027</th></tr></thead><tbody>${Object.keys(STATUS).map((s) => `<tr><td>${e(STATUS[s])}</td><td class="num">${usd(a.std[s])}</td><td class="num">${usd(b.std[s])}</td></tr>`).join('')}</tbody></table></div>
<h2 id="examples">What a single filer pays</h2>
<p class="note">Federal income tax on wages only, after the standard deduction, before credits.</p>
<div class="table-wrap"><table class="narrow-table wide"><thead><tr><th>Income</th><th class="num">2026 tax</th><th class="num">Effective rate</th><th class="num">Top bracket</th><th class="num">2027 tax</th></tr></thead><tbody>${ex}</tbody></table></div>
<h2 id="capital-gains">Long-term capital gains rates (2026)</h2>
<div class="table-wrap"><table><thead><tr><th>Filing status</th><th class="num">0%</th><th class="num">15%</th><th class="num">20%</th></tr></thead><tbody>${cgRows(a)}</tbody></table></div>
<h2 id="capital-gains-2027">Long-term capital gains rates (2027)</h2>
<div class="table-wrap"><table><thead><tr><th>Filing status</th><th class="num">0%</th><th class="num">15%</th><th class="num">20%</th></tr></thead><tbody>${cgRows(b)}</tbody></table></div>
<p><a href="/calculators/capital-gains-tax">Capital gains tax calculator</a> · <a href="/calculators/rmd">RMD calculator</a></p>
<h2 id="faq">Questions</h2>
<div class="faq">${faq.map(([q, ans]) => `<h3>${e(q)}</h3><p>${e(ans)}</p>`).join('')}</div>
<p class="note">Source: IRS ${e(a.proc)} (tax year 2026) and ${e(b.proc)} (tax year 2027). Married filing separately uses half the joint bands for most rates. For information only, not tax advice.</p>`;
  return html(page({
    title: `2026 Tax Brackets and 2027 Tax Brackets: Federal Income Tax Rates, Standard Deduction | ${SITE_NAME}`,
    description: `Federal income tax brackets for 2026 and 2027 for single, married and head of household filers, standard deductions (${usd(a.std.single)} single in 2026) and capital gains rates, from the IRS.`,
    canonical: `${url.origin}/tax-brackets`, path: '/tax-brackets', body, jsonld: ld,
  }), { maxAge: 86400 });
}
