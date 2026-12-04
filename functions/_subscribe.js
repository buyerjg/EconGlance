// Shared handling for email sign-ups (form post and JSON API) and the token pages.
import { rpc, escapeHtml as e } from './_lib.js';
import { page, html, SITE_NAME } from './_layout.js';

const SLUG = /^[a-z0-9-]{2,60}$/;
export const TOKEN = /^[a-f0-9]{36}$/;

export async function readForm(request) {
  const type = request.headers.get('Content-Type') || '';
  if (type.includes('application/json')) {
    const j = await request.json().catch(() => ({}));
    return { email: j.email, follow: j.follow, weekly: j.weekly, source: j.source, website: j.website };
  }
  const f = await request.formData().catch(() => null);
  if (!f) return {};
  return { email: f.get('email'), follow: f.getAll('follow').join(','), weekly: f.get('weekly'), source: f.get('source'), website: f.get('website') };
}

// Returns { ok, message }.
export async function subscribe(env, input) {
  // Bots fill the hidden "website" field; pretend it worked.
  if (input.website) return { ok: true, message: 'Check your inbox to confirm your email.' };
  const email = String(input.email || '').trim().slice(0, 254);
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return { ok: false, message: 'Enter a valid email address.' };
  const follow = String(Array.isArray(input.follow) ? input.follow.join(',') : input.follow || '')
    .split(',').map((s) => s.trim().toLowerCase()).filter((s) => SLUG.test(s)).slice(0, 30);
  const weekly = !(input.weekly === false || input.weekly === '0' || input.weekly === 0);
  const r = await rpc(env, 'tt_subscribe', { p_email: email, p_follow: follow, p_weekly: weekly, p_source: String(input.source || '').slice(0, 40) || null });
  if (!r || !r.ok) return { ok: false, message: 'Enter a valid email address.' };
  return { ok: true, message: 'Check your inbox to confirm your email. If you’re already subscribed, your choices have been added.' };
}

export function emailPage(origin, title, bodyHtml, status = 200) {
  return html(page({
    title: `${title} | ${SITE_NAME}`, description: '', canonical: `${origin}/email`, noindex: true, path: '/email/x',
    body: `<div class="narrow-page">${bodyHtml}</div>`,
  }), { status, maxAge: 0 });
}

export function noStore(res) {
  const r = new Response(res.body, res);
  r.headers.set('Cache-Control', 'private, no-store');
  r.headers.set('Referrer-Policy', 'no-referrer');
  return r;
}

export { e, rpc };
