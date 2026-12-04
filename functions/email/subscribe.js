import { readForm, subscribe, emailPage, noStore, e } from '../_subscribe.js';

// POST /email/subscribe — sign-up form without JavaScript.
export async function onRequestPost({ env, request }) {
  const origin = new URL(request.url).origin;
  let r;
  try { r = await subscribe(env, await readForm(request)); } catch (err) {
    r = { ok: false, message: 'We couldn’t save that right now. Please try again in a few minutes.' };
  }
  return noStore(emailPage(origin, r.ok ? 'Check your inbox' : 'Sign-up problem',
    `<h1>${r.ok ? 'Check your inbox' : 'That didn’t work'}</h1><p>${e(r.message)}</p><p><a href="/">Back to EconGlance</a></p>`, r.ok ? 200 : 400));
}

export async function onRequestGet({ request }) {
  return Response.redirect(new URL('/13f', request.url).toString(), 302);
}
