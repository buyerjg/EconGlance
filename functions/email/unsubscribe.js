import { rpc, emailPage, noStore, TOKEN, e } from '../_subscribe.js';

// GET /email/unsubscribe?t= — asks to confirm (link scanners only GET, so they can't unsubscribe people).
export async function onRequestGet({ request }) {
  const url = new URL(request.url);
  const t = url.searchParams.get('t') || '';
  if (!TOKEN.test(t)) return noStore(emailPage(url.origin, 'Link not valid', '<h1>This link isn’t valid</h1><p><a href="/">Go to EconGlance</a></p>', 400));
  return noStore(emailPage(url.origin, 'Unsubscribe', `<h1>Unsubscribe from EconGlance emails?</h1>
<form method="post" action="/email/unsubscribe?t=${e(t)}"><button class="btn" type="submit">Unsubscribe</button></form>
<p class="note">Or <a href="/email/manage?t=${e(t)}">choose which emails you get</a> instead.</p>`));
}

// POST /email/unsubscribe?t= — the button above, and one-click unsubscribe from mail apps (RFC 8058).
export async function onRequestPost({ env, request }) {
  const url = new URL(request.url);
  const t = url.searchParams.get('t') || '';
  let r = null;
  if (TOKEN.test(t)) { try { r = await rpc(env, 'tt_sub_unsubscribe', { p_token: t }); } catch (err) { r = { error: true }; } }
  if (r && r.ok) {
    return noStore(emailPage(url.origin, 'Unsubscribed', `<h1>You’re unsubscribed</h1>
<p>We won’t email <strong>${e(r.email)}</strong> again. Changed your mind? <a href="/email/manage?t=${e(t)}">Turn emails back on</a>.</p>`));
  }
  return noStore(emailPage(url.origin, 'Unsubscribe problem', `<h1>That didn’t work</h1><p>${r && r.error ? 'Please try again in a few minutes.' : 'This link isn’t valid.'}</p>`, 400));
}
