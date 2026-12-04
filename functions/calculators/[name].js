import { page, html, SITE_NAME } from '../_layout.js';
import { CALCS } from '../_calcs.js';
import { rpc } from '../_lib.js';
import { TAX, NIIT, ULT } from '../_tax.js';
import { SS } from '../social-security.js';
import { STATES } from '../home-prices.js';

export async function onRequestGet({ env, params, request }) {
  const url = new URL(request.url);
  const slug = String(params.name || '');
  const c = CALCS[slug];
  if (!c) return html(page({ title: `Not found | ${SITE_NAME}`, description: '', body: '<h1>Calculator not found</h1><p><a href="/calculators">All calculators</a></p>' }), { maxAge: 300 });
  // Fill today's rates into calculators that start from them.
  let m30 = '6.50', inf = '2.30', t1 = '4.00', cd12 = '1.80', cc = '22.00', pl = '12.00', auto60 = '7.50', prime = '7.00';
  if (/\{(M30|INF|T1|CD12|CC|PL|AUTO60|PRIME|HELOC|HEL)\}/.test(c.form + c.about)) {
    try { const R = await rpc(env, 'tt_rates'); if (R.MORTGAGE30US) m30 = (+R.MORTGAGE30US.value).toFixed(2); if (R.T10YIE) inf = (+R.T10YIE.value).toFixed(2); if (R.DGS1) t1 = (+R.DGS1.value).toFixed(2); if (R.NDR12MCD) cd12 = (+R.NDR12MCD.value).toFixed(2); if (R.TERMCBCCINTNS) cc = (+R.TERMCBCCINTNS.value).toFixed(2); if (R.TERMCBPER24NS) pl = (+R.TERMCBPER24NS.value).toFixed(2); if (R.RIFLPBCIANM60NM) auto60 = (+R.RIFLPBCIANM60NM.value).toFixed(2); if (R.DPRIME) prime = (+R.DPRIME.value).toFixed(2); } catch (err) { /* keep defaults */ }
  }
  let hpi = '{}';
  if ((c.form || '').includes('{HPIJSON}')) {
    try { const H = await rpc(env, 'tt_home_prices'); hpi = JSON.stringify({ annual: H.annual, latest: H.latest }); } catch (err) { /* estimate unavailable */ }
  }
  const stOpts = Object.entries(STATES).map(([k, v]) => `<option value="${k}"${k === (url.searchParams.get('state') || 'TX').toUpperCase() ? ' selected' : ''}>${v}</option>`).join('');
  const fill = (t) => t.replaceAll('{M30}', m30).replaceAll('{INF}', inf).replaceAll('{T1}', t1).replaceAll('{CD12}', cd12).replaceAll('{CC}', cc).replaceAll('{PL}', pl).replaceAll('{AUTO60}', auto60).replaceAll('{PRIME}', prime).replaceAll('{HELOC}', (+prime + 0.5).toFixed(2)).replaceAll('{HEL}', (+m30 + 1.5).toFixed(2)).replaceAll('{HPIJSON}', hpi.replace(/</g, '\\u003c')).replaceAll('{STATEOPTIONS}', stOpts).replaceAll('{TAXJSON}', JSON.stringify({ TAX, NIIT })).replaceAll('{ULTJSON}', JSON.stringify(ULT)).replaceAll('{SSJSON}', JSON.stringify({ base: SS.wageBase[1], bend: SS.bend[2027] })).replaceAll('{SSBASE}', '$' + SS.wageBase[1].toLocaleString('en-US')).replaceAll('{SSB1}', SS.bend[2027][0].toLocaleString('en-US')).replaceAll('{SSB2}', SS.bend[2027][1].toLocaleString('en-US'));
  const body = `<p class="crumbs"><a href="/calculators">Calculators</a></p>
<h1>${c.h1}</h1>
<section class="chart-box" data-calc="${slug}">${fill(c.form)}</section>
<section><h2>How it works</h2>${fill(c.about)}</section>`;
  return html(page({
    title: `${c.title} | ${SITE_NAME}`,
    description: c.description,
    canonical: `${new URL(request.url).origin}/calculators/${slug}`,
    body,
    scripts: '<script src="/calc.js" defer></script>',
  }), { maxAge: /\{(M30|INF|T1|CD12|CC|PL|AUTO60|PRIME)\}/.test(c.form + c.about) ? 3600 : 86400 });
}
