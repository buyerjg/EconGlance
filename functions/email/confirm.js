import { rpc, emailPage, noStore, TOKEN, e } from '../_subscribe.js';

// GET /email/confirm?t= — the link in the confirmation email.
export async function onRequestGet({ env, request }) {
  const url = new URL(request.url);
  const t = url.searchParams.get('t') || '';
  let r = null;
  if (TOKEN.test(t)) { try { r = await rpc(env, 'tt_sub_confirm', { p_token: t }); } catch (err) { r = { error: true }; } }
  if (r && r.ok) {
    return noStore(emailPage(url.origin, 'You’re subscribed', `<h1>You’re subscribed</h1>
<p>We’ll send updates to <strong>${e(r.email)}</strong>.</p>
<p><a class="btn" href="/email/manage?t=${e(t)}">Choose what you get</a></p>
<p class="note">Pick investors to follow for 13F alerts, or turn the weekly brief off. <a href="/13f">See the latest 13F filings</a>.</p>`));
  }
  return noStore(emailPage(url.origin, 'Link not valid', `<h1>This link isn’t valid</h1>
<p>${r && r.error ? 'We couldn’t check it right now. Please try again in a few minutes.' : 'It may be mistyped, or you unsubscribed. Sign up again from any page.'}</p><p><a href="/13f">Go to EconGlance</a></p>`, 400));
}
