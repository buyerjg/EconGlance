import { escapeHtml as e } from './_lib.js';
import { page, html, SITE_NAME } from './_layout.js';

// SSA Office of the Chief Actuary: COLA effective for December of the year shown, first paid the following January.
export const COLA = { 1975: 8.0, 1976: 6.4, 1977: 5.9, 1978: 6.5, 1979: 9.9, 1980: 14.3, 1981: 11.2, 1982: 7.4, 1983: 3.5, 1984: 3.5, 1985: 3.1, 1986: 1.3, 1987: 4.2, 1988: 4.0, 1989: 4.7, 1990: 5.4, 1991: 3.7, 1992: 3.0, 1993: 2.6, 1994: 2.8, 1995: 2.6, 1996: 2.9, 1997: 2.1, 1998: 1.3, 1999: 2.5, 2000: 3.5, 2001: 2.6, 2002: 1.4, 2003: 2.1, 2004: 2.7, 2005: 4.1, 2006: 3.3, 2007: 2.3, 2008: 5.8, 2009: 0.0, 2010: 0.0, 2011: 3.6, 2012: 1.7, 2013: 1.5, 2014: 1.7, 2015: 0.0, 2016: 0.3, 2017: 2.0, 2018: 2.8, 2019: 1.6, 2020: 1.3, 2021: 5.9, 2022: 8.7, 2023: 3.2, 2024: 2.5, 2025: 2.8, 2026: 3.6 };
// 2027 program amounts (SSA fact sheet, October 2026) with 2026 for comparison.
export const SS = {
  wageBase: [184500, 192300], qc: [1890, 1970], earnTest: [24480, 25560], earnTestFra: [65160, 67920],
  maxFra: [4152, 4188], avgRetired: [2095, 2170], ssi: [994, 1029], ssiCouple: [1491, 1544],
  bend: { 2026: [1286, 7749], 2027: [1340, 8077] },
};
const usd = (v) => '$' + Math.round(v).toLocaleString('en-US');

// GET /social-security-cola — the latest COLA, its history and the year's key Social Security numbers.
export async function onRequestGet({ request }) {
  const url = new URL(request.url);
  const years = Object.keys(COLA).map(Number).sort((a, b) => b - a);
  const last = years[0], c = COLA[last];
  const avg10 = years.slice(0, 10).reduce((a, y) => a + COLA[y], 0) / 10;
  const rows = years.map((y) => `<tr><td>${y}</td><td>${y <= 1982 ? `July ${y}` : `January ${y + 1}`}</td><td class="num"><strong>${COLA[y].toFixed(1)}%</strong></td></tr>`).join('');
  const bars = years.slice(0, 30).reverse();
  const max = Math.max(...bars.map((y) => COLA[y]));
  const chart = `<div class="chart-box"><svg viewBox="0 0 760 240" class="svg-chart" role="img" aria-label="Social Security COLA by year">${bars.map((y, i) => { const h = (COLA[y] / max) * 190; const x = 30 + i * 24; return `<rect x="${x}" y="${210 - h}" width="18" height="${h}" fill="var(--accent)" rx="2"><title>${y + 1}: ${COLA[y]}%</title></rect>${i % 3 === 0 ? `<text class="axis" x="${x + 9}" y="232" text-anchor="middle">${y + 1}</text>` : ''}`; }).join('')}</svg></div>`;
  const stat = (l, v, s) => `<div class="stat"><div class="stat-label">${e(l)}</div><div class="stat-value">${e(v)}</div>${s ? `<div class="stat-sub">${e(s)}</div>` : ''}</div>`;
  const tbl = [
    ['Average retired worker benefit', SS.avgRetired, '/mo'], ['Maximum benefit at full retirement age', SS.maxFra, '/mo'],
    ['Maximum taxable earnings', SS.wageBase, ''], ['Earnings test, under full retirement age', SS.earnTest, '/yr'],
    ['Earnings test, year you reach full retirement age', SS.earnTestFra, '/yr'], ['Earnings for one credit', SS.qc, ''],
    ['SSI, individual', SS.ssi, '/mo'], ['SSI, couple', SS.ssiCouple, '/mo'],
  ].map(([l, [a, b], u]) => `<tr><td>${e(l)}</td><td class="num">${usd(a)}${u}</td><td class="num"><strong>${usd(b)}${u}</strong></td></tr>`).join('');
  const faq = [
    [`What is the Social Security COLA for ${last + 1}?`, `${c.toFixed(1)}%, payable starting with January ${last + 1} benefits; SSI payments rise by the same percentage. It was ${COLA[last - 1].toFixed(1)}% for ${last}.`],
    ['How is the COLA calculated?', 'It equals the rise in the CPI-W (consumer prices for urban wage earners) from the third quarter of the previous year to the third quarter of this year, rounded to a tenth of a percent. If prices did not rise, there is no COLA.'],
    [`How much will my check go up in ${last + 1}?`, `About ${c.toFixed(1)}% of your current benefit. The average retired worker’s benefit goes from about ${usd(SS.avgRetired[0])} to ${usd(SS.avgRetired[1])} a month. Higher Medicare Part B premiums, deducted from many checks, can take part of the increase.`],
    ['What was the largest COLA?', `${Math.max(...years.map((y) => COLA[y])).toFixed(1)}% in 1980. There was no COLA in 2009, 2010 and 2015.`],
  ];
  const ld = { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) };
  const body = `<h1>Social Security COLA ${last + 1}: ${c.toFixed(1)}%</h1>
<p class="lede">Social Security and SSI benefits rise ${c.toFixed(1)}% in ${last + 1}, up from ${COLA[last - 1].toFixed(1)}% the year before and above the ten-year average of ${avg10.toFixed(1)}%. The average retired worker gets about ${usd(SS.avgRetired[1] - SS.avgRetired[0])} more a month.</p>
<div class="stat-row">${stat(`COLA for ${last + 1}`, `${c.toFixed(1)}%`, '')}${stat('Average retirement benefit', usd(SS.avgRetired[1]), 'per month after COLA')}${stat('Maximum taxable earnings', usd(SS.wageBase[1]), `${last + 1}`)}${stat('10-year average COLA', `${avg10.toFixed(1)}%`, '')}</div>
<p><a class="btn" href="/calculators/social-security">Estimate your Social Security benefit</a> · <a href="/social-security-earnings-limit">Working while on Social Security: 2027 earnings limit</a></p>
<h2 id="numbers">Key Social Security numbers for ${last + 1}</h2>
<div class="table-wrap"><table class="narrow-table wide"><thead><tr><th></th><th class="num">${last}</th><th class="num">${last + 1}</th></tr></thead><tbody>${tbl}</tbody></table></div>
<h2 id="history">COLA by year</h2>
${chart}
<div class="table-wrap"><table class="narrow-table"><thead><tr><th>Announced for</th><th>First paid</th><th class="num">COLA</th></tr></thead><tbody>${rows}</tbody></table></div>
<h2 id="faq">Questions</h2>
<div class="faq">${faq.map(([q, a]) => `<h3>${e(q)}</h3><p>${e(a)}</p>`).join('')}</div>
<p class="note">Source: Social Security Administration, Office of the Chief Actuary (COLA series and automatic determinations) and the ${last + 1} COLA fact sheet. The 1999 COLA was originally 2.4% and set at 2.5% by law. See also <a href="/inflation-rate">the current inflation rate</a>.</p>`;
  return html(page({
    title: `Social Security COLA ${last + 1}: ${c.toFixed(1)}% Increase, History and ${last + 1} Benefit Numbers | ${SITE_NAME}`,
    description: `The ${last + 1} Social Security cost-of-living adjustment is ${c.toFixed(1)}%. Average benefit ${usd(SS.avgRetired[1])}/month, taxable maximum ${usd(SS.wageBase[1])}, and every COLA since 1975.`,
    canonical: `${url.origin}/social-security-cola`, path: '/social-security-cola', body, jsonld: ld,
  }), { maxAge: 86400 });
}
