// Shared helpers for monthly economic-report pages (/pce, /retail-sales, /housing-market).
import { rpc, escapeHtml as e } from './_lib.js';
import { page, html, SITE_NAME } from './_layout.js';

export const mon = (ym) => new Date(ym + '-01T00:00:00Z').toLocaleDateString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' });
export const monShort = (ym) => new Date(ym + '-01T00:00:00Z').toLocaleDateString('en-US', { month: 'long', timeZone: 'UTC' });
export const day = (iso) => new Date(iso + 'T00:00:00Z').toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
export const shift = (d, n) => { const t = new Date(d + 'T00:00:00Z'); t.setUTCMonth(t.getUTCMonth() + n); return t.toISOString().slice(0, 10); };
export const pct = (v, dp = 1) => (v == null || !isFinite(v) ? '—' : `${v < 0 ? '−' : ''}${Math.abs(v).toFixed(dp)}%`);
export const spct = (v, dp = 1) => (v == null || !isFinite(v) ? '—' : `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v).toFixed(dp)}%`);
export const chg = (a, b) => (a == null || b == null || !b ? null : (a / b - 1) * 100);
export const moved = (v, up = 'rose', down = 'fell', flat = 'was unchanged') => (v == null ? flat : Math.abs(v) < 0.05 ? flat : v > 0 ? `${up} ${pct(v)}` : `${down} ${pct(-v)}`);

// All report months from `first` through the latest month whose release date has passed.
export function reportMonths(first, releases, fallback) {
  const today = new Date().toISOString().slice(0, 10);
  const last = releases.filter((r) => r[1] <= today).map((r) => r[0]).pop() || fallback;
  const out = [];
  for (let d = `${first}-01`; d.slice(0, 7) <= last; d = shift(d, 1)) out.push(d.slice(0, 7));
  return out;
}

export function notFound(what, link) {
  return html(page({ title: `Not found | ${SITE_NAME}`, description: '', noindex: true, body: `<h1>No ${e(what)} for that month</h1><p><a href="${link}">Latest ${e(what)}</a></p>` }), { status: 404, maxAge: 600 });
}

// Loads values for `ids` at `back` months before ym (inclusive of ym). ym=null → latest month of ids[0].
export async function load(env, ids, ym, back = 40) {
  if (!ym) { const probe = await rpc(env, 'tt_series_at', { p_ids: [ids[0]], p_dates: [] }); ym = ((probe.dates || []).slice(-1)[0] || '').slice(0, 7); }
  if (!/^\d{4}-\d{2}$/.test(ym)) return { ym: null };
  const base = `${ym}-01`;
  const d = await rpc(env, 'tt_series_at', { p_ids: ids, p_dates: Array.from({ length: back + 1 }, (_, i) => shift(base, -i)) });
  const V = d.v || {};
  const g = (id, dt) => (V[id] && V[id][dt] != null ? +V[id][dt] : null);
  return { ym, base, g };
}

export function pendingPage({ url, slug, what, agency, report, rel, ym, extra = '', path }) {
  const body = `<p class="crumbs"><a href="/${slug}">${e(what)}</a></p><h1>${e(report)} for ${mon(ym)}: due ${day(rel)}</h1><p class="lede">The ${e(agency)} releases ${e(report.toLowerCase())} data for ${mon(ym)} on ${day(rel)} at 8:30 a.m. Eastern. ${e(extra)}This page fills in automatically once the numbers are published.</p><p><a href="/economic-calendar">Economic calendar</a> · <a href="/${slug}">Latest ${e(what.toLowerCase())}</a></p>`;
  return html(page({ title: `${report} ${mon(ym)}: Release Date ${day(rel)} | ${SITE_NAME}`, description: `The ${mon(ym)} ${report.toLowerCase()} report is released ${day(rel)} at 8:30 a.m. ET.`, canonical: `${url.origin}/${slug}/${ym}`, path, body }), { maxAge: 1800 });
}

export const faqLd = (faq) => ({ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) });
export const faqHtml = (faq) => `<h2 id="faq">Questions</h2><div class="faq">${faq.map(([q, a]) => `<h3>${e(q)}</h3><p>${e(a)}</p>`).join('')}</div>`;
export const navLinks = (slug, months, ym, extra) => { const i = months.indexOf(ym), pv = months[i - 1], nx = i >= 0 ? months[i + 1] : null; return `<p>${pv ? `<a href="/${slug}/${pv}">← ${mon(pv)}</a> · ` : ''}${nx ? `<a href="/${slug}/${nx}">${mon(nx)} →</a> · ` : ''}<a href="/economic-calendar">Economic calendar</a>${extra ? ' · ' + extra : ''}</p>`; };
export const series = (g, id, base, n, f) => Array.from({ length: n }, (_, i) => shift(base, -n + 1 + i)).map((dt) => [dt, f ? f(dt) : g(id, dt)]).filter((p) => p[1] != null && isFinite(p[1]));
