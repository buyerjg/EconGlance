import { rpc, escapeHtml as e, SERIES_ID } from './_lib.js';
import { asOf, officialValue, SITE_NAME } from './_layout.js';

// GET /embed/indicator/:id — a bare chart for other sites to put in an <iframe>, with a credit
// link back to the full page. Not for search results (noindex); the full page is canonical.
export async function indicator({ env, params, request }) {
  const id = String(params.id || '').toUpperCase();
  const origin = new URL(request.url).origin;
  if (!SERIES_ID.test(id)) return new Response('Not found', { status: 404 });
  const start = new Date();
  start.setUTCDate(start.getUTCDate() - 7);
  let data;
  try { data = await rpc(env, 'tt_series', { p_id: id, p_start: start.toISOString().slice(0, 10) }); } catch (err) { data = null; }
  if (!data || !data.series) return new Response('Not found', { status: 404 });
  const s = data.series, l = data.latest || {};
  const full = `${origin}/indicator/${s.series_id}`;
  const doc = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${e(s.name)} | ${SITE_NAME}</title><meta name="robots" content="noindex"><link rel="canonical" href="${full}">
<link rel="stylesheet" href="/app.css">
<style>body{margin:0;padding:12px 14px;background:var(--bg,#fff)}h1{font-size:1.05rem;margin:0 0 2px}.sub{margin:0 0 8px;font-size:.85rem}.credit{font-size:.8rem;margin:6px 0 0}</style>
</head><body>
<h1>${e(s.name)}</h1>
<p class="sub muted">${e(officialValue(l.value, s.unit))} (${e(asOf(l.as_of, s.frequency))})</p>
<section class="chart-box" id="chart" data-series="${e(s.series_id)}" data-unit="${e(s.unit)}" data-name="${e(s.name)}">
  <div class="chart" aria-live="polite"><p class="note">Loading chart…</p></div>
  <p class="login-hint" hidden></p>
</section>
<p class="credit">Chart: <a href="${full}" target="_blank" rel="noopener">${SITE_NAME}</a> · Source: ${e(s.agency)}</p>
<script src="/chart.js" defer></script>
</body></html>`;
  return new Response(doc, { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'public, max-age=1800', 'X-Robots-Tag': 'noindex' } });
}
