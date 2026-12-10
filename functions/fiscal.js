// Tariff revenue tracker and national debt tracker, from the US Treasury's Fiscal Data API (public domain),
// loaded daily into Supabase by briefing.fetch_fiscal().
// GET /tariff-revenue, /national-debt
import { rpc, escapeHtml as e } from './_lib.js';
import { page, html, SITE_NAME } from './_layout.js';
import { lineChart } from './_svg.js';

const B = (v) => `$${(v / 1e9).toFixed(1)} billion`;
const Bs = (v) => `$${(v / 1e9).toFixed(1)}B`;
const T = (v, dp = 2) => `$${(v / 1e12).toFixed(dp)} trillion`;
const day = (d) => new Date(d + 'T00:00:00Z').toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
const mon = (d) => new Date(d + 'T00:00:00Z').toLocaleDateString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' });
const fy = (d) => +d.slice(0, 4) + (+d.slice(5, 7) >= 10 ? 1 : 0);
const faqBlock = (faq) => `<h2 id="faq">Questions</h2><div class="faq">${faq.map(([q, a]) => `<h3>${e(q)}</h3><p>${e(a)}</p>`).join('')}</div>`;
const ld = (faq) => ({ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) });
const unavailable = (t) => html(page({ title: `${t} | ${SITE_NAME}`, description: '', body: `<h1>${e(t)}</h1><p class="note">Data is temporarily unavailable.</p>` }), { status: 503, maxAge: 0 });
const pts = (obs, id) => (obs[id] || []).map(([d, v]) => [d, +v]).filter((p) => isFinite(p[1]));

export async function tariffs({ env, request }) {
  const url = new URL(request.url);
  let obs;
  try { obs = await rpc(env, 'tt_obs', { p_ids: ['TSY_CUSTOMS_GROSS', 'TSY_CUSTOMS_REFUND', 'TSY_CUSTOMS_NET', 'TSY_CUSTOMS_DAILY'], p_start: '2015-01-01', p_monthly: false }); } catch (err) { return unavailable('Tariff revenue tracker'); }
  const gross = pts(obs, 'TSY_CUSTOMS_GROSS'), refund = pts(obs, 'TSY_CUSTOMS_REFUND'), net = pts(obs, 'TSY_CUSTOMS_NET'), daily = pts(obs, 'TSY_CUSTOMS_DAILY');
  if (!net.length || !daily.length) return unavailable('Tariff revenue tracker');
  const last = net[net.length - 1], lm = last[0];
  const g = (arr, d) => (arr.find((p) => p[0] === d) || [])[1];
  const yAgo = `${+lm.slice(0, 4) - 1}${lm.slice(4)}`;
  // Fiscal-year totals of net customs duties (October–September).
  const byFy = {};
  for (const [d, v] of net) byFy[fy(d)] = (byFy[fy(d)] || 0) + v;
  const curFy = fy(lm), fyMonths = net.filter((p) => fy(p[0]) === curFy).length;
  const prevFytd = net.filter((p) => fy(p[0]) === curFy - 1).slice(0, fyMonths).reduce((a, p) => a + p[1], 0);
  // Daily deposits: this month so far vs. the same days a year ago; last 30 days.
  const lastDay = daily[daily.length - 1][0], mtdKey = lastDay.slice(0, 7), dd = +lastDay.slice(8);
  const mtd = daily.filter((p) => p[0].startsWith(mtdKey)).reduce((a, p) => a + p[1], 0) * 1e6;
  const lyKey = `${+mtdKey.slice(0, 4) - 1}${mtdKey.slice(4)}`;
  const mtdLy = daily.filter((p) => p[0].startsWith(lyKey) && +p[0].slice(8) <= dd).reduce((a, p) => a + p[1], 0) * 1e6;
  const cut30 = new Date(Date.parse(lastDay) - 30 * 864e5).toISOString().slice(0, 10);
  const last30 = daily.filter((p) => p[0] > cut30).reduce((a, p) => a + p[1], 0) * 1e6;
  const big = daily.filter((p) => p[0] > cut30).reduce((a, p) => (p[1] > a[1] ? p : a), ['', 0]);
  const lede = `The US collected ${B(g(gross, lm))} in customs duties in ${mon(lm)} and refunded ${B(g(refund, lm) || 0)}, leaving net tariff revenue of ${B(last[1])}${g(net, yAgo) != null ? `, compared with ${B(g(net, yAgo))} a year earlier` : ''}, according to the Monthly Treasury Statement. So far in fiscal ${curFy}, net customs receipts total ${B(byFy[curFy])} (${B(prevFytd)} at this point last year). Daily Treasury data show ${B(mtd)} deposited this month through ${day(lastDay).replace(/, \d{4}$/, '')}.`;
  const since = '2019-01-01';
  const mChart = lineChart([{ name: 'Gross duties', points: gross.filter((p) => p[0] >= since).map(([d, v]) => [d, +(v / 1e9).toFixed(2)]) }, { name: 'Net of refunds', points: net.filter((p) => p[0] >= since).map(([d, v]) => [d, +(v / 1e9).toFixed(2)]) }], { unit: '', decimals: 1, label: 'Monthly US customs duties since 2019, billions of dollars' });
  const fyRows = Object.keys(byFy).map(Number).filter((y) => y >= 2016).sort((a, b) => b - a).map((y) => `<tr><td>FY${y}${y === curFy ? ` (to ${mon(lm)})` : ''}</td><td class="num"><strong>${B(byFy[y])}</strong></td></tr>`).join('');
  const mRows = net.slice(-13).reverse().map(([d, v]) => `<tr><td>${mon(d)}</td><td class="num">${Bs(g(gross, d) || 0)}</td><td class="num">${Bs(g(refund, d) || 0)}</td><td class="num"><strong>${Bs(v)}</strong></td></tr>`).join('');
  const faq = [
    ['How much money do tariffs raise?', `Net customs duties were ${B(last[1])} in ${mon(lm)} and ${B(byFy[curFy - 1] || 0)} in fiscal ${curFy - 1}. Customs duties are paid by US importers when goods enter the country.`],
    ['Why are tariff refunds so large?', 'Refunds return duties that importers overpaid or that were later ruled invalid or reduced, along with drawback on goods that are re-exported. Large refund months reduce net revenue even when gross collections are steady.'],
    ['Which number is official?', 'The Monthly Treasury Statement’s customs duties line is the official monthly figure. The Daily Treasury Statement is faster but its category also includes some excise taxes and fees collected by Customs and Border Protection.'],
  ];
  const body = `<h1>Tariff revenue tracker: ${e(B(last[1]))} net in ${e(mon(lm))}</h1>
<p class="lede">${e(lede)}</p>
<div class="stat-row">
<div class="stat"><div class="stat-label">Net customs duties, ${e(mon(lm))}</div><div class="stat-value">${Bs(last[1])}</div><div class="stat-sub">gross ${Bs(g(gross, lm))}, refunds ${Bs(g(refund, lm) || 0)}</div></div>
<div class="stat"><div class="stat-label">Fiscal ${curFy} to date</div><div class="stat-value">${Bs(byFy[curFy])}</div><div class="stat-sub">last year: ${Bs(prevFytd)}</div></div>
<div class="stat"><div class="stat-label">Deposits, last 30 days</div><div class="stat-value">${Bs(last30)}</div><div class="stat-sub">largest day ${big[0] ? `${day(big[0]).replace(/, \d{4}$/, '')}: ${Bs(big[1] * 1e6)}` : '—'}</div></div>
</div>
<h2 id="monthly">Monthly customs duties</h2>
${mChart}
<div class="table-wrap"><table class="narrow-table wide"><thead><tr><th>Month</th><th class="num">Gross</th><th class="num">Refunds</th><th class="num">Net</th></tr></thead><tbody>${mRows}</tbody></table></div>
<h2 id="fiscal-years">By fiscal year (October–September)</h2>
<div class="table-wrap"><table class="narrow-table"><thead><tr><th>Fiscal year</th><th class="num">Net customs duties</th></tr></thead><tbody>${fyRows}</tbody></table></div>
<h2 id="daily">Daily deposits, last 90 days ($ millions)</h2>
${lineChart([{ name: 'Daily deposits', points: daily.slice(-63).map(([d, v]) => [d, v]) }], { unit: '', decimals: 0, label: 'Customs duties, taxes and fees deposited each business day, millions of dollars' })}
<p class="note">This month so far: ${Bs(mtd)} vs. ${Bs(mtdLy)} over the same days a year ago. Importers often pay in large lumps, so single days swing widely.</p>
<p><a href="/tariff-refunds">IEEPA tariff refund tracker</a> · <a href="/trade-deficit">Trade deficit and import prices</a> · <a href="/national-debt">National debt</a> · <a href="/playbooks/dalio-debt-cycle">Dalio debt-cycle dashboard</a></p>
${faqBlock(faq)}
<p class="note">Sources: US Treasury, Bureau of the Fiscal Service — Monthly Treasury Statement (Table 4, customs duties) and Daily Treasury Statement (deposits: “DHS – Customs Duties, Taxes, and Fees”), via the Fiscal Data API. Updated each business day.</p>`;
  return html(page({ title: `Tariff Revenue Tracker: ${Bs(last[1])} Net in ${mon(lm)}, Updated Daily | ${SITE_NAME}`, description: `US tariff revenue: ${B(last[1])} net customs duties in ${mon(lm)}, ${B(byFy[curFy])} so far in fiscal ${curFy}. Gross collections, refunds and daily deposits from Treasury data.`, canonical: `${url.origin}/tariff-revenue`, path: '/trade-deficit', body, jsonld: ld(faq) }), { maxAge: 3600 });
}

export async function debt({ env, request }) {
  const url = new URL(request.url);
  let obs;
  try { obs = await rpc(env, 'tt_obs', { p_ids: ['TSY_DEBT', 'TSY_DEBT_PUBLIC', 'TSY_DEBT_INTRAGOV', 'POPTHM', 'GFDEGDQ188S', 'A091RC1Q027SBEA'], p_start: '2015-01-01', p_monthly: false }); } catch (err) { return unavailable('National debt tracker'); }
  const D = pts(obs, 'TSY_DEBT');
  if (D.length < 300) return unavailable('National debt tracker');
  const [ld0, v] = D[D.length - 1];
  const at = (days) => { const c = new Date(Date.parse(ld0) - days * 864e5).toISOString().slice(0, 10); let r = D[0]; for (const p of D) { if (p[0] <= c) r = p; else break; } return r; };
  const y1 = at(365), m1 = at(30), y5 = at(365 * 5);
  const perDay = (v - y1[1]) / ((Date.parse(ld0) - Date.parse(y1[0])) / 864e5);
  const pop = (pts(obs, 'POPTHM').slice(-1)[0] || [])[1];
  const perPerson = pop ? v / (pop * 1000) : null;
  const pub = (pts(obs, 'TSY_DEBT_PUBLIC').slice(-1)[0] || [])[1], intra = (pts(obs, 'TSY_DEBT_INTRAGOV').slice(-1)[0] || [])[1];
  const gdpRatio = pts(obs, 'GFDEGDQ188S').slice(-1)[0], interest = pts(obs, 'A091RC1Q027SBEA').slice(-1)[0];
  const lede = `The US national debt was ${T(v, 3)} on ${day(ld0)}, according to the Treasury’s Debt to the Penny data. It rose ${T(v - y1[1])} over the past year — about ${B(perDay)} a day — and ${T(v - y5[1])} over five years.${perPerson ? ` That is about $${Math.round(perPerson).toLocaleString('en-US')} per US resident.` : ''} Of the total, ${T(pub)} is held by the public and ${T(intra)} by government trust funds.`;
  const chart = lineChart([{ name: 'Total public debt ($ trillions)', points: D.filter((_, i) => i % 5 === 0 || i === D.length - 1).map(([d, x]) => [d, +(x / 1e12).toFixed(3)]) }], { unit: '', decimals: 1, label: 'Total US public debt outstanding since 2015, trillions of dollars' });
  const faq = [
    ['How much is the US national debt right now?', `${T(v, 3)} as of ${day(ld0)} (total public debt outstanding). The Treasury updates the figure every business day.`],
    ['What is the difference between debt held by the public and intragovernmental debt?', 'Debt held by the public is owed to investors, including the Federal Reserve, foreign governments, banks and individuals. Intragovernmental holdings are Treasury securities owed to federal trust funds such as Social Security and Medicare.'],
    ['How much interest does the government pay?', interest ? `Federal interest payments ran at an annual rate of about $${(interest[1] / 1000).toFixed(2)} trillion in the latest quarter, according to the Bureau of Economic Analysis.` : 'See the Dalio debt-cycle dashboard for the latest interest figures.'],
  ];
  const body = `<h1>US national debt today: ${e(T(v, 3))}</h1>
<p class="lede">${e(lede)}</p>
<div class="stat-row">
<div class="stat"><div class="stat-label">Total debt</div><div class="stat-value">${T(v)}</div><div class="stat-sub">${e(day(ld0))}</div></div>
<div class="stat"><div class="stat-label">Past year</div><div class="stat-value">+${T(v - y1[1])}</div><div class="stat-sub">${B(perDay)} a day</div></div>
<div class="stat"><div class="stat-label">Past 30 days</div><div class="stat-value">${v - m1[1] >= 0 ? '+' : '−'}${B(Math.abs(v - m1[1]))}</div></div>
<div class="stat"><div class="stat-label">Per person</div><div class="stat-value">${perPerson ? '$' + Math.round(perPerson).toLocaleString('en-US') : '—'}</div></div>
</div>
<h2 id="trend">National debt since 2015</h2>
${chart}
<div class="table-wrap"><table class="narrow-table wide"><tbody>
<tr><td>Debt held by the public</td><td class="num"><strong>${T(pub)}</strong></td></tr>
<tr><td>Intragovernmental holdings (trust funds)</td><td class="num">${T(intra)}</td></tr>
${gdpRatio ? `<tr><td>Total debt as % of GDP (${e(mon(gdpRatio[0]))} quarter)</td><td class="num">${gdpRatio[1].toFixed(1)}%</td></tr>` : ''}
${interest ? `<tr><td>Federal interest payments, annual rate (${e(mon(interest[0]))} quarter)</td><td class="num">$${(interest[1] / 1000).toFixed(2)} trillion</td></tr>` : ''}
</tbody></table></div>
<p><a href="/playbooks/dalio-debt-cycle">Dalio debt-cycle dashboard</a> · <a href="/tariff-revenue">Tariff revenue</a> · <a href="/social-security-trust-fund">Social Security trust fund</a> · <a href="/treasury-yields">Treasury yields</a></p>
${faqBlock(faq)}
<p class="note">Sources: US Treasury, Bureau of the Fiscal Service, Debt to the Penny (via the Fiscal Data API); population (BEA) and debt-to-GDP and interest payments (BEA, OMB) via FRED. Per-person figure divides total debt by the US resident population.</p>`;
  return html(page({ title: `US National Debt Today: ${T(v, 2)} (${day(ld0)}) | ${SITE_NAME}`, description: `The US national debt is ${T(v, 3)}, up ${T(v - y1[1])} in a year (${B(perDay)} a day). Debt held by the public, trust funds, per-person debt and a chart since 2015.`, canonical: `${url.origin}/national-debt`, path: '/indicators', body, jsonld: ld(faq) }), { maxAge: 3600 });
}

// GET /tariff-refunds — IEEPA tariff refunds after Learning Resources v. Trump (Feb. 20, 2026), measured from Treasury's
// monthly customs refunds above their pre-ruling baseline, against CBP's estimate of $166 billion in IEEPA duties paid.
export const IEEPA = { owed: 166e9, ruling: '2026-02-20', start: '2026-03-01', baseFrom: '2025-01-01' };
export async function refunds({ env, request }) {
  const url = new URL(request.url);
  let obs;
  try { obs = await rpc(env, 'tt_obs', { p_ids: ['TSY_CUSTOMS_REFUND', 'TSY_CUSTOMS_GROSS', 'TSY_CUSTOMS_NET'], p_start: '2024-01-01', p_monthly: false }); } catch (err) { return unavailable('Tariff refund tracker'); }
  const refund = pts(obs, 'TSY_CUSTOMS_REFUND'), gross = pts(obs, 'TSY_CUSTOMS_GROSS');
  if (!refund.length) return unavailable('Tariff refund tracker');
  const pre = refund.filter((p) => p[0] >= IEEPA.baseFrom && p[0] < IEEPA.start), base = pre.reduce((a, p) => a + p[1], 0) / Math.max(1, pre.length);
  const post = refund.filter((p) => p[0] >= IEEPA.start);
  let cum = 0;
  const cumPts = post.map(([d, v]) => { cum += Math.max(0, v - base); return [d, +(cum / 1e9).toFixed(1)]; });
  const lm = refund[refund.length - 1][0], total = post.reduce((a, p) => a + p[1], 0), share = Math.min(100, 100 * cum / IEEPA.owed);
  const peak = post.reduce((a, p) => (p[1] > a[1] ? p : a), ['', 0]);
  const g = (d) => (gross.find((p) => p[0] === d) || [])[1];
  const rows = post.slice().reverse().map(([d, v]) => `<tr><td>${mon(d)}</td><td class="num">${Bs(v)}</td><td class="num">${Bs(Math.max(0, v - base))}</td><td class="num">${g(d) ? Bs(g(d)) : '—'}</td></tr>`).join('');
  const chart = lineChart([{ name: 'Cumulative excess refunds', points: cumPts }, { name: 'IEEPA duties paid (CBP estimate)', points: cumPts.map(([d]) => [d, IEEPA.owed / 1e9]) }], { unit: '', decimals: 0, label: 'Customs refunds above the normal monthly level since March 2026, billions of dollars' });
  const lede = `Treasury refunded ${B(total)} in customs duties from March through ${mon(lm)}, about ${B(cum)} more than the usual pace of ${B(base)} a month. That excess is a running estimate of tariff refunds triggered by the Supreme Court’s February 20, 2026 ruling that the International Emergency Economic Powers Act does not authorize tariffs — roughly ${Math.round(share)}% of the ${B(IEEPA.owed)} in IEEPA duties that Customs and Border Protection says importers paid (refunds also include interest).`;
  const faq = [
    ['Who gets IEEPA tariff refunds?', 'The importer of record — the company that filed the customs entry and paid the duty. Consumers who paid higher prices are not refunded directly. More than 330,000 importers paid IEEPA duties on over 53 million entries.'],
    ['How do importers claim a refund?', 'Through CBP’s CAPE (Consolidated Administration and Processing of Entries) function in the ACE portal, which opened in April 2026. Refunds started going out in mid-May, in phases by entry type. CBP warns that only the ACE portal processes these refunds; outside sites offering to do it are not official.'],
    ['How much has been refunded so far?', `This page estimates about ${B(cum)} through ${mon(lm)} from Treasury’s Monthly Treasury Statement. CBP reported in a court filing that it had paid $100 billion as of July 31, 2026. The figures differ in timing and because Treasury’s refunds include interest and ordinary non-IEEPA refunds.`],
    ['Are other tariffs affected?', 'No. Section 232 tariffs on steel, aluminum, autos and other goods and Section 301 tariffs on China rest on different laws and are still collected.'],
  ];
  const body = `<h1>Tariff refund tracker: about ${e(B(cum))} returned to importers</h1>
<p class="lede">${e(lede)}</p>
<div class="stat-row">
<div class="stat"><div class="stat-label">Excess refunds since March 2026</div><div class="stat-value">${Bs(cum)}</div><div class="stat-sub">${Math.round(share)}% of ${Bs(IEEPA.owed)} owed</div></div>
<div class="stat"><div class="stat-label">Refunds in ${e(mon(lm))}</div><div class="stat-value">${Bs(refund[refund.length - 1][1])}</div><div class="stat-sub">normal month: ${Bs(base)}</div></div>
<div class="stat"><div class="stat-label">Largest month</div><div class="stat-value">${Bs(peak[1])}</div><div class="stat-sub">${peak[0] ? e(mon(peak[0])) : '—'}</div></div>
</div>
<h2 id="progress">Refund progress</h2>
${chart}
<div class="table-wrap"><table class="narrow-table wide"><thead><tr><th>Month</th><th class="num">Customs refunds</th><th class="num">Above normal</th><th class="num">Gross duties collected</th></tr></thead><tbody>${rows}</tbody></table></div>
<h2 id="timeline">Timeline</h2>
<div class="table-wrap"><table class="narrow-table wide"><tbody>
<tr><td>Feb. 20, 2026</td><td>Supreme Court rules 6–3 in <em>Learning Resources v. Trump</em> that IEEPA does not authorize tariffs.</td></tr>
<tr><td>April 2026</td><td>CBP opens the CAPE refund function in the ACE portal.</td></tr>
<tr><td>May 12, 2026</td><td>First refunds paid; CBP reports a first wave of about $35.5 billion cleared.</td></tr>
<tr><td>July 31, 2026</td><td>CBP tells the Court of International Trade it has paid $100 billion.</td></tr>
</tbody></table></div>
${faqBlock(faq)}
<p><a href="/tariff-revenue">Tariff revenue tracker</a> · <a href="/trade-deficit">Trade deficit</a> · <a href="/national-debt">National debt</a></p>
<p class="note">Method: monthly customs refunds from the Monthly Treasury Statement minus the average monthly refund from January 2025 to February 2026 (${Bs(base)}), summed from March 2026. This is an estimate; it includes interest and any unusual non-IEEPA refunds. Sources: US Treasury, Bureau of the Fiscal Service; CBP filings with the Court of International Trade; CBP estimate of $166 billion in IEEPA duties.</p>`;
  return html(page({ title: `Tariff Refund Tracker: ${Bs(cum)} of IEEPA Tariffs Refunded | ${SITE_NAME}`, description: `How much of the ${Bs(IEEPA.owed)} in IEEPA tariffs struck down by the Supreme Court has been refunded: about ${B(cum)} through ${mon(lm)}, from monthly Treasury data.`, canonical: `${url.origin}/tariff-refunds`, path: '/trade-deficit', body, jsonld: ld(faq) }), { maxAge: 21600 });
}
