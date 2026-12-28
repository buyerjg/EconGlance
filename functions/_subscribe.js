// Shared handling for email sign-ups (form post and JSON API) and the token pages.
import { rpc, escapeHtml as e } from './_lib.js';
import { page, html, SITE_NAME } from './_layout.js';
import { kitReady, kitSubscribe } from './_kit.js';

const SLUG = /^[a-z0-9-]{2,60}$/;
export const TOKEN = /^[a-f0-9]{36}$/;

export async function readForm(request) {
  const type = request.headers.get('Content-Type') || '';
  if (type.includes('application/json')) {
    const j = await request.json().catch(() => ({}));
    return { email: j.email, follow: j.follow, weekly: j.weekly, all13f: j.all13f, source: j.source, website: j.website, token: j.cf_token };
  }
  const f = await request.formData().catch(() => null);
  if (!f) return {};
  return { email: f.get('email'), follow: f.getAll('follow').join(','), weekly: f.get('weekly'), all13f: f.get('all13f'), source: f.get('source'), website: f.get('website'), token: f.get('cf-turnstile-response') };
}

// Turnstile check, only once the TURNSTILE_SECRET secret is set in Cloudflare.
export async function humanCheck(env, token) {
  if (!env.TURNSTILE_SECRET) return true;
  if (!token) return false;
  try {
    const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      body: new URLSearchParams({ secret: env.TURNSTILE_SECRET, response: String(token).slice(0, 2048) }),
      signal: AbortSignal.timeout(5000),
    });
    return !!(await res.json()).success;
  } catch {
    return true;  // Cloudflare's check is down: don't turn real people away
  }
}

// Returns { ok, message }. A sign-up that fails on our side goes to the site watch, which mails the owner; the next one that works clears it.
export async function subscribe(env, input) {
  const tell = (level, msg) => rpc(env, 'tt_watch_note', { p_key: 'subscribe', p_level: level, p_msg: msg }).catch(() => {});
  try {
    const r = await signUp(env, input);
    if (r.done) await tell(0, 'ok');
    return { ok: r.ok, message: r.message };
  } catch (err) {
    if (/^Kit POST \/subscribers 422/.test(String(err && err.message))) return { ok: false, message: 'Enter a valid email address.' };
    await tell(2, `이메일 구독 가입이 실패했어요 (${String((err && err.message) || err).replace(/[^\s@]+@[^\s@]+/g, '(주소)').slice(0, 160)})`);
    throw err;
  }
}

async function signUp(env, input) {
  // Bots fill the hidden "website" field; pretend it worked.
  if (input.website) return { ok: true, message: 'Check your inbox to confirm your email.' };
  if (!(await humanCheck(env, input.token))) return { ok: false, message: 'We couldn’t confirm you’re not a bot. Reload the page and try again.' };
  const email = String(input.email || '').trim().slice(0, 254);
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return { ok: false, message: 'Enter a valid email address.' };
  const follow = String(Array.isArray(input.follow) ? input.follow.join(',') : input.follow || '')
    .split(',').map((s) => s.trim().toLowerCase()).filter((s) => SLUG.test(s)).slice(0, 30);
  const weekly = !(input.weekly === false || input.weekly === '0' || input.weekly === 0);
  const all13f = input.all13f === true || input.all13f === '1';
  const useKit = kitReady(env);
  // Our own copy of every sign-up (and, without Kit, the confirmation email queue).
  const r = await rpc(env, 'tt_subscribe', { p_email: email, p_follow: follow, p_weekly: weekly, p_source: String(input.source || '').slice(0, 40) || null, p_send_confirm: !useKit, p_all_13f: all13f });
  if (!r || !r.ok) return { ok: false, message: 'Enter a valid email address.' };
  if (useKit) {
    const slugs = (r.follow || []).map((f) => f.slug);
    await kitSubscribe(env, { email: email.toLowerCase(), follow: all13f ? [...slugs, '*'] : slugs, weekly });
  }
  return { ok: true, done: true, message: 'Check your inbox to confirm your email. If you’re already subscribed, your choices have been added.' };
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
