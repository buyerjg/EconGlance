import { escapeHtml as e } from './_lib.js';
import { page, html, SITE_NAME } from './_layout.js';
import { STATES } from './home-prices.js';

const usd2 = (v) => '$' + (+v).toFixed(2);
const usd = (v) => '$' + Math.round(v).toLocaleString('en-US');
const FED = 7.25;
// [rate in effect Dec. 2026, rate from Jan. 1, 2027 (null = no change), note]. Sources: US Department of Labor state
// minimum wage table (updated Nov. 5, 2026) and state announcements of Jan. 1, 2027 increases.
export const MW = {
  AL: [FED, null, 'No state minimum wage; the federal rate applies.'], AK: [14, null, 'Rises to $15.00 on July 1, 2027.'],
  AZ: [15.15, 15.65, 'Inflation adjustment.'], AR: [11, null, 'Employers with 4 or more employees.'], CA: [16.9, 17.4, 'Inflation adjustment. Many cities set higher rates.'],
  CO: [15.16, 15.71, 'Inflation adjustment. Denver and some other cities set higher rates.'], CT: [16.94, 17.48, 'Inflation adjustment.'], DE: [15, null, ''],
  DC: [18.4, null, 'Adjusted each July 1.'], FL: [15, null, 'Annual inflation adjustments begin Jan. 1, 2028.'], GA: [FED, null, 'State rate is $5.15; the federal $7.25 applies to most jobs.'],
  HI: [16, null, ''], ID: [FED, null, ''], IL: [15, null, ''], IN: [FED, null, ''], IA: [FED, null, ''], KS: [FED, null, ''], KY: [FED, null, ''],
  LA: [FED, null, 'No state minimum wage; the federal rate applies.'], ME: [15.1, 15.7, 'Inflation adjustment.'], MD: [15, null, ''], MA: [15, null, ''],
  MI: [13.73, 15, 'Scheduled increase under 2025 law, then annual adjustments.'], MN: [11.41, 11.87, 'Inflation adjustment. Minneapolis and St. Paul set higher rates.'],
  MS: [FED, null, 'No state minimum wage; the federal rate applies.'], MO: [15, null, ''], MT: [10.85, 11.2, 'Inflation adjustment (businesses over $110,000 in sales).'],
  NE: [15, 15.26, 'Fixed increase, then annual adjustments.'], NV: [12, null, ''], NH: [FED, null, ''], NJ: [15.92, 16.48, 'Inflation adjustment; lower for small and seasonal employers.'],
  NM: [12, null, 'Some cities and counties set higher rates.'], NY: [16, null, '$17.00 in New York City, Long Island and Westchester. The scheduled 2027 inflation increase was not triggered.'],
  NC: [FED, null, ''], ND: [FED, null, ''], OH: [11, 11.4, 'Inflation adjustment (employers with gross receipts of $405,000 or more).'],
  OK: [FED, null, ''], OR: [15.55, null, 'Standard rate; $16.80 in the Portland metro area and $14.55 in rural counties. Adjusted each July 1.'],
  PA: [FED, null, ''], RI: [16, 17, 'Increase under state law.'], SC: [FED, null, 'No state minimum wage; the federal rate applies.'], SD: [11.85, 12.3, 'Inflation adjustment.'],
  TN: [FED, null, 'No state minimum wage; the federal rate applies.'], TX: [FED, null, ''], UT: [FED, null, ''], VT: [14.42, 14.91, 'Inflation adjustment.'],
  VA: [12.77, 13.75, 'Increase under state law.'], WA: [17.13, 17.73, 'Inflation adjustment. Seattle and some other cities set higher rates.'],
  WV: [8.75, null, ''], WI: [FED, null, ''], WY: [FED, null, 'State rate is $5.15; the federal $7.25 applies to most jobs.'],
};
const now = (s) => MW[s][1] ?? MW[s][0];

// GET /minimum-wage
export async function onRequestGet({ request }) {
  const url = new URL(request.url);
  const rows = Object.keys(STATES).map((s) => ({ s, old: MW[s][0], neu: now(s), up: MW[s][1] != null, note: MW[s][2] })).sort((a, b) => b.neu - a.neu);
  const ups = rows.filter((r) => r.up);
  const fed = rows.filter((r) => r.neu === FED).length;
  const lede = `${ups.length} states raise their minimum wage on January 1, 2027. The highest statewide rates are in ${rows.slice(0, 3).map((r) => `${STATES[r.s]} (${usd2(r.neu)})`).join(', ')}. ${fed} states still pay the federal minimum of $7.25 an hour, unchanged since 2009. A full-time worker at $7.25 earns about ${usd(FED * 2080)} a year before taxes.`;
  const table = rows.map((r, i) => `<tr${r.up ? ' class="changed"' : ''}><td class="num">${i + 1}</td><td>${e(STATES[r.s])}</td><td class="num"><strong>${usd2(r.neu)}</strong></td><td class="num">${r.up ? `+${usd2(r.neu - r.old)}` : '—'}</td><td class="num">${usd(r.neu * 2080)}</td><td>${e(r.note)}</td></tr>`).join('');
  const opts = Object.entries(STATES).map(([k, v]) => `<option value="${k}"${k === 'CA' ? ' selected' : ''}>${e(v)}</option>`).join('');
  const faq = [
    ['What is the minimum wage in 2027?', `The federal minimum wage is $7.25 an hour. State rates range up to ${usd2(rows[0].neu)} in ${STATES[rows[0].s]}, and many cities set higher rates still.`],
    ['Which states raise the minimum wage on January 1, 2027?', ups.map((r) => `${STATES[r.s]} (${usd2(r.old)} to ${usd2(r.neu)})`).join(', ') + '.'],
    ['How much is minimum wage a year?', 'Multiply the hourly rate by 2,080 hours for full-time work (40 hours a week, 52 weeks). At $15 an hour that is $31,200 a year before taxes.'],
  ];
  const ld = { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) };
  const body = `<h1>Minimum wage by state in 2027</h1>
<p class="lede">${e(lede)}</p>
<section class="chart-box" id="calculator">
<div class="controls">
<label>State<select id="mw-s">${opts}</select></label>
<label>Hourly wage ($)<input id="mw-w" type="number" min="0" step="0.05"></label>
<label>Hours a week<input id="mw-h" type="number" min="1" max="80" value="40"></label>
</div>
<div class="calc-result" id="mw-result">—</div>
<p class="note" id="mw-detail"></p>
</section>
<script type="module">
import { takeHome } from '/paycheck.js';
const W = ${JSON.stringify(Object.fromEntries(Object.keys(MW).map((s) => [s, now(s)])))};
const $ = (id) => document.getElementById(id);
const usd = (v) => '$' + Math.round(v).toLocaleString('en-US');
function setWage() { $('mw-w').value = W[$('mw-s').value].toFixed(2); run(); }
function run() {
  const st = $('mw-s').value, w = +$('mw-w').value || 0, h = +$('mw-h').value || 0, gross = w * h * 52;
  const r = takeHome({ state: st, salary: gross, status: 'single' });
  $('mw-result').textContent = usd(gross) + ' a year before taxes';
  $('mw-detail').textContent = 'About ' + usd(r.net) + ' a year after taxes (' + usd(r.net / 26) + ' every two weeks) for a single filer. ' + usd(w * h) + ' a week before taxes.' + (h > 40 ? ' Hours over 40 are usually paid at 1.5 times the rate; this estimate does not add overtime.' : '');
}
$('mw-s').addEventListener('input', setWage);
['mw-w', 'mw-h'].forEach((id) => $(id).addEventListener('input', run));
setWage();
</script>
<h2 id="states">2027 minimum wage by state</h2>
<p class="note">Highlighted rows rise on January 1, 2027. Annual pay assumes 40 hours a week, 52 weeks.</p>
<div class="table-wrap"><table><thead><tr><th class="num">Rank</th><th>State</th><th class="num">Minimum wage</th><th class="num">Increase</th><th class="num">Full-time pay</th><th>Notes</th></tr></thead><tbody>${table}</tbody></table></div>
<h2 id="faq">Questions</h2>
<div class="faq">${faq.map(([q, a]) => `<h3>${e(q)}</h3><p>${e(a)}</p>`).join('')}</div>
<p>Related: <a href="/paycheck-calculator">paycheck calculator</a> · <a href="/eitc-calculator">EITC calculator</a> · <a href="/cost-of-living">cost of living by city</a></p>
<p class="note">Sources: US Department of Labor, Wage and Hour Division, state minimum wage table (updated November 5, 2026), and state labor department announcements of January 1, 2027 rates. Tipped, youth, training and small-employer rates differ in many states, and some cities and counties set higher minimums. Where a state rate is below $7.25, the federal rate applies to jobs covered by the Fair Labor Standards Act.</p>`;
  return html(page({
    title: `Minimum Wage by State 2027: New Rates Effective January 1 | ${SITE_NAME}`,
    description: `2027 minimum wage in every state: ${ups.length} states raise pay on Jan. 1. Hourly rates, full-time annual pay and a take-home calculator.`,
    canonical: `${url.origin}/minimum-wage`, path: '/minimum-wage', body, jsonld: ld,
  }), { maxAge: 86400 });
}
