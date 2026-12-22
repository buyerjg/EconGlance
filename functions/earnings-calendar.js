import { rpc, escapeHtml as e } from './_lib.js';
import { page, html, SITE_NAME } from './_layout.js';
import { money, companyLink, companyName } from './_fin.js';

const dayName = (iso) => new Date(iso + 'T12:00:00Z').toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', timeZone: 'UTC' });
const short = (iso) => new Date(iso + 'T12:00:00Z').toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
// Exxon reported under its old registrant number (34088) until mid-2026.
export const filingUrl = (cik, accn) => `https://www.sec.gov/Archives/edgar/data/${String(accn).startsWith('0000034088-') ? 34088 : cik}/${String(accn).replace(/-/g, '')}/${accn}-index.htm`;
const co = (r) => `<a href="${companyLink(r.ticker)}"><strong>${e(r.ticker)}</strong></a> <span class="muted">${e(companyName(r.name || ''))}</span>`;

function byDay(rows, key) {
  const m = new Map();
  for (const r of rows) { if (!m.has(r[key])) m.set(r[key], []); m.get(r[key]).push(r); }
  return [...m.entries()];
}

// GET /earnings-calendar — who reported this week and who is expected next.
export async function onRequestGet({ env, request }) {
  const url = new URL(request.url);
  let x;
  try { x = await rpc(env, 'tt_earnings_calendar', { p_back: 7, p_ahead: 14 }); } catch (err) {
    return html(page({ title: `Earnings calendar | ${SITE_NAME}`, description: '', path: '/earnings-calendar', body: '<h1>Earnings calendar</h1><p class="note">This page is temporarily unavailable.</p>' }), { status: 503, maxAge: 0 });
  }
  const exp = x.expected || [], rep = x.reported || [];
  const bigExp = exp.filter((r) => r.revenue_rank && r.revenue_rank <= 100).slice(0, 6).map((r) => r.ticker);
  const lede = `${exp.length} companies are expected to report in the next two weeks${bigExp.length ? `, including ${bigExp.join(', ')}` : ''}. ${rep.length} reported results in the past seven days.`;
  const expHtml = exp.length ? byDay(exp, 'expected').map(([d, rows]) => `<h3>${e(dayName(d))}</h3>
<div class="table-wrap"><table class="narrow-table wide"><thead><tr><th>Company</th><th>Usually reports</th><th class="num">Last year’s revenue</th></tr></thead><tbody>${rows.map((r) => `<tr><td>${co(r)}</td><td class="muted">${e(r.when || '—')}</td><td class="num">${r.revenue ? e(money(r.revenue)) : '—'}</td></tr>`).join('')}</tbody></table></div>`).join('') : '<p class="note">No expected reports in the next two weeks yet.</p>';
  const repHtml = rep.length ? `<div class="table-wrap"><table><thead><tr><th>Reported</th><th>Company</th><th>When</th><th class="num">Last fiscal-year revenue</th><th>Filing</th></tr></thead><tbody>${rep.slice(0, 120).map((r) => `<tr><td class="muted">${e(short(r.filed))}</td><td>${co(r)}</td><td class="muted">${e(r.when || '')}</td><td class="num">${r.revenue ? e(money(r.revenue)) : '—'}</td><td><a href="${e(filingUrl(r.cik, r.accn))}" rel="nofollow noopener">Press release</a></td></tr>`).join('')}</tbody></table></div>` : '<p class="note">None in the past week.</p>';
  const faq = [
    ['How are the dates estimated?', 'Most companies report on a regular schedule. We take the date a company reported the same quarter a year earlier, one year on (same weekday), or 91 days after its last report if there is no history. Companies confirm exact dates in their own announcements, which can differ.'],
    ['Where do the results come from?', 'Companies file their earnings press release with the SEC on Form 8-K, item 2.02, usually minutes after releasing it. The links go to those filings.'],
    ['What do “before open” and “after close” mean?', 'Before the 9:30 a.m. Eastern opening bell or after the 4 p.m. close. Here they reflect when the company filed its last earnings release with the SEC.'],
  ];
  const ld = { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) };
  const body = `<h1>Earnings calendar</h1>
<p class="lede">${e(lede)}</p>
<h2 id="upcoming">Expected in the next two weeks</h2>
<p class="note">Estimated from each company’s past reporting dates. Check the company’s announcement for the confirmed date.</p>
${expHtml}
<h2 id="reported">Reported in the past week</h2>
${repHtml}
<h2 id="faq">Questions</h2>
<div class="faq">${faq.map(([q, a]) => `<h3>${e(q)}</h3><p>${e(a)}</p>`).join('')}</div>
<p class="note">Source: SEC Form 8-K filings (item 2.02, results of operations) for about ${Number(x.coverage || 0).toLocaleString('en-US')} US-listed companies. Revenue is from the latest annual report.</p>`;
  return html(page({
    title: `Earnings Calendar This Week and Next: Upcoming Earnings Dates | ${SITE_NAME}`,
    description: `Upcoming earnings dates for the next two weeks${bigExp.length ? ` (${bigExp.slice(0, 4).join(', ')} and more)` : ''} and companies that reported this week, from SEC filings.`,
    canonical: `${url.origin}/earnings-calendar`, path: '/earnings-calendar', body, jsonld: ld,
  }), { maxAge: 1800 });
}
