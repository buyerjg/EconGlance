import { json } from '../_lib.js';
import { readForm, subscribe } from '../_subscribe.js';

// POST /api/subscribe — sign-up from our pages' forms (JavaScript).
export async function onRequestPost({ env, request }) {
  try {
    const r = await subscribe(env, await readForm(request));
    return json(r, { status: r.ok ? 200 : 400, isPrivate: true });
  } catch (err) {
    return json({ ok: false, message: 'We couldn’t save that right now. Please try again in a few minutes.' }, { status: 503, isPrivate: true });
  }
}
