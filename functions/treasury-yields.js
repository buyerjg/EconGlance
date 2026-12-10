import { rpc, escapeHtml as e } from './_lib.js';
import { page, html, SITE_NAME } from './_layout.js';
import { curveChart, lineChart } from './_svg.js';
import { pctTxt, ptsTxt, weekText } from './_rates.js';

const CURVE = [['1M', 'DGS1MO'], ['3M', 'DGS3MO'], ['6M', 'DGS6MO'], ['1Y', 'DGS1'], ['2Y', 'DGS2'], ['3Y', 'DGS3'], ['5Y', 'DGS5'], ['7Y', 'DGS7'], ['10Y', 'DGS10'], ['20Y', 'DGS20'], ['30Y', 'DGS30']];
const NAME = { '1M': '1-month T-bill', '3M': '3-month T-bill', '6M': '6-month T-bill', '1Y': '1-year', '2Y': '2-year', '3Y': '3-year', '5Y': '5-year', '7Y': '7-year', '10Y': '10-year', '20Y': '20-year', '30Y': '30-year' };

// GET /treasury-yields — today's Treasury yield curve, changes, and the 10y–2y spread.
export async function onRequestGet({ env, request }) {
  const origin = new URL(request.url).origin;
  let R, obs;
  try {
    [R, obs] = await Promise.all([
      rpc(env, 'tt_rates'),
      rpc(env, 'tt_obs', { p_ids: ['DGS10', 'DGS2', 'DGS3MO'], p_start: '2015-01-01', p_monthly: true }),
    ]);
  } catch (err) {
    return html(page({ title: `Treasury yields | ${SITE_NAME}`, description: '', path: '/treasury-yields', body: '<h1>Treasury yields</h1><p class="note">This page is temporarily unavailable.</p>' }), { status: 503, maxAge: 0 });
  }
  const g = (id) => R[id] || {};
  const t10 = g('DGS10'), t2 = g('DGS2'), t3m = g('DGS3MO'), fed = g('DFEDTARU');
  const spread = t10.value - t2.value;
  const inverted = spread < 0;
  const rows = CURVE.map(([k, id]) => {
    const s = g(id);
    return `<tr><td>${e(NAME[k])}</td><td class="num"><strong>${pctTxt(s.value)}</strong></td><td class="num">${ptsTxt(s.value - s.week_ago)}</td><td class="num">${ptsTxt(s.value - s.month_ago)}</td><td class="num">${ptsTxt(s.value - s.year_ago)}</td><td class="num muted">${pctTxt(s.lo52)}–${pctTxt(s.hi52)}</td></tr>`;
  }).join('');
  const curve = curveChart(CURVE.map((c) => c[0]), [
    { name: `Today (${weekText(t10.date)})`, values: CURVE.map(([, id]) => g(id).value) },
    { name: 'A year ago', values: CURVE.map(([, id]) => g(id).year_ago) },
  ]);
  const hist = lineChart([
    { name: '10-year', points: obs.DGS10 || [] }, { name: '2-year', points: obs.DGS2 || [] }, { name: '3-month', points: obs.DGS3MO || [] },
  ], { label: 'Treasury yields since 2015' });
  const lede = `The 10-year Treasury yield was ${pctTxt(t10.value)} on ${e(weekText(t10.date))}, ${ptsTxt(t10.value - t10.week_ago)} on the week. The 2-year yielded ${pctTxt(t2.value)} and the 3-month bill ${pctTxt(t3m.value)}. ` +
    (inverted ? `The curve is inverted: the 2-year pays ${Math.abs(spread).toFixed(2)} points more than the 10-year, a pattern that has often come before recessions.` : `The 10-year pays ${spread.toFixed(2)} points more than the 2-year, so the curve slopes upward.`);
  const faq = [
    ['What is the 10-year Treasury yield today?', `${pctTxt(t10.value)} as of ${weekText(t10.date)} (daily close, constant maturity). A year earlier it was ${pctTxt(t10.year_ago)}.`],
    ['What does an inverted yield curve mean?', 'When short-term Treasuries yield more than long-term ones, investors expect rates to fall, usually because they expect the economy to slow. Since the 1970s, a 10-year yield below the 2-year has preceded most US recessions, though with long and uneven lead times.'],
    ['How do Treasury yields affect mortgage rates?', 'Mortgage rates track the 10-year Treasury yield plus a spread for lender risk and costs. See today’s spread on the mortgage rates page.'],
    ['How do T-bill yields relate to the Fed?', `Bills of three months and less trade close to the Fed’s policy rate (upper bound ${pctTxt(fed.value)}), so they move when the market expects the Fed to change rates.`],
  ];
  const ld = { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) };
  const body = `<h1>Treasury yields today: 10-year at ${e(pctTxt(t10.value))}, 2-year at ${e(pctTxt(t2.value))}</h1>
<p class="lede">${lede}</p>
<div class="stat-row">
<div class="stat"><div class="stat-label">10-year</div><div class="stat-value">${pctTxt(t10.value)}</div><div class="stat-sub">${ptsTxt(t10.value - t10.week_ago)} on the week</div></div>
<div class="stat"><div class="stat-label">2-year</div><div class="stat-value">${pctTxt(t2.value)}</div><div class="stat-sub">${ptsTxt(t2.value - t2.week_ago)} on the week</div></div>
<div class="stat"><div class="stat-label">10y minus 2y</div><div class="stat-value">${spread.toFixed(2)}</div><div class="stat-sub">${inverted ? 'inverted' : 'normal slope'}</div></div>
<div class="stat"><div class="stat-label">Fed funds (upper)</div><div class="stat-value">${pctTxt(fed.value)}</div><div class="stat-sub">policy rate</div></div>
</div>
<h2 id="curve">The yield curve</h2>
${curve}
<div class="table-wrap"><table><thead><tr><th>Maturity</th><th class="num">Yield</th><th class="num">1 week</th><th class="num">1 month</th><th class="num">1 year</th><th class="num">52-week range</th></tr></thead><tbody>${rows}</tbody></table></div>
<h2 id="history">Yields since 2015</h2>
${hist}
<h2 id="faq">Questions</h2>
<div class="faq">${faq.map(([q, a]) => `<h3>${e(q)}</h3><p>${e(a)}</p>`).join('')}</div>
<p class="note">Source: U.S. Department of the Treasury daily par yield curve (constant maturity), via FRED. See also <a href="/mortgage-rates">mortgage rates</a>, <a href="/indicator/T10Y2Y">the 10y–2y spread</a> and <a href="/playbooks/druckenmiller-checklist">the Druckenmiller checklist</a>.</p>`;
  return html(page({
    title: `Treasury Yields Today: 10-Year ${pctTxt(t10.value)}, 2-Year ${pctTxt(t2.value)} — Yield Curve | ${SITE_NAME}`,
    description: `US Treasury yields today: 10-year ${pctTxt(t10.value)}, 2-year ${pctTxt(t2.value)}, 3-month ${pctTxt(t3m.value)}. Full yield curve from 1 month to 30 years, weekly and yearly changes.`,
    canonical: `${origin}/treasury-yields`, path: '/treasury-yields', body, jsonld: ld,
  }), { maxAge: 3600 });
}
