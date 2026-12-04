import { page, html, SITE_NAME } from '../_layout.js';
import { CALCS } from '../_calcs.js';
import { rpc } from '../_lib.js';

export async function onRequestGet({ env, params, request }) {
  const slug = String(params.name || '');
  const c = CALCS[slug];
  if (!c) return html(page({ title: `Not found | ${SITE_NAME}`, description: '', body: '<h1>Calculator not found</h1><p><a href="/calculators">All calculators</a></p>' }), { maxAge: 300 });
  // Fill today's rates into calculators that start from them.
  let m30 = '6.50', inf = '2.30';
  if (/\{(M30|INF)\}/.test(c.form + c.about)) {
    try { const R = await rpc(env, 'tt_rates'); if (R.MORTGAGE30US) m30 = (+R.MORTGAGE30US.value).toFixed(2); if (R.T10YIE) inf = (+R.T10YIE.value).toFixed(2); } catch (err) { /* keep defaults */ }
  }
  const fill = (t) => t.replaceAll('{M30}', m30).replaceAll('{INF}', inf);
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
  }), { maxAge: /\{(M30|INF)\}/.test(c.form) ? 3600 : 86400 });
}
