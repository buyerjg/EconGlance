import { rpc, emailPage, noStore, TOKEN, e } from '../_subscribe.js';

async function load(env, t) {
  const [sub, invs] = await Promise.all([rpc(env, 'tt_sub_get', { p_token: t }), rpc(env, 'tt_investors')]);
  return { sub, invs: (invs || []).filter((m) => m.status === 'ok') };
}

function form(t, sub, invs, saved) {
  const follows = new Set(sub.follows || []);
  const boxes = invs.sort((a, b) => String(a.person).localeCompare(String(b.person))).map((m) =>
    `<label class="check"><input type="checkbox" name="follow" value="${e(m.slug)}"${follows.has(m.slug) ? ' checked' : ''}> ${e(String(m.person || m.display_name).replace(/\s*\(.*\)$/, ''))} <span class="muted small">${e(m.display_name)}</span></label>`).join('');
  return `<h1>Your EconGlance emails</h1>
<p>Settings for <strong>${e(sub.email)}</strong>${sub.status === 'unsubscribed' ? ' (unsubscribed: saving turns emails back on)' : sub.status === 'pending' ? ' (not confirmed yet: check your inbox)' : ''}.</p>
${saved ? '<p class="notice">Saved.</p>' : ''}
<form method="post" action="/email/manage?t=${e(t)}" class="prefs">
<label class="check"><input type="checkbox" name="weekly" value="1"${sub.weekly ? ' checked' : ''}> <strong>Weekly brief</strong> <span class="muted small">the week’s economic calendar, last week’s data and new 13F filings, Mondays</span></label>
<label class="check"><input type="checkbox" name="all_13f" value="1"${sub.all_13f ? ' checked' : ''}> <strong>Every new 13F</strong> <span class="muted small">an email each time any investor below files</span></label>
<h2>Investors to follow</h2>
<p class="note">Get an email the day they file a new 13F.</p>
<div class="checks">${boxes}</div>
<p><button class="btn" type="submit">Save</button></p>
</form>
<p class="note"><a href="/email/unsubscribe?t=${e(t)}">Unsubscribe from everything</a></p>`;
}

export async function onRequestGet({ env, request }) {
  const url = new URL(request.url);
  const t = url.searchParams.get('t') || '';
  if (!TOKEN.test(t)) return noStore(emailPage(url.origin, 'Link not valid', '<h1>This link isn’t valid</h1>', 400));
  let d;
  try { d = await load(env, t); } catch (err) { return noStore(emailPage(url.origin, 'Try again', '<h1>Please try again in a few minutes</h1>', 503)); }
  if (!d.sub) return noStore(emailPage(url.origin, 'Link not valid', '<h1>This link isn’t valid</h1>', 400));
  return noStore(emailPage(url.origin, 'Email settings', form(t, d.sub, d.invs, url.searchParams.has('saved'))));
}

export async function onRequestPost({ env, request }) {
  const url = new URL(request.url);
  const t = url.searchParams.get('t') || '';
  if (!TOKEN.test(t)) return noStore(emailPage(url.origin, 'Link not valid', '<h1>This link isn’t valid</h1>', 400));
  const f = await request.formData().catch(() => null);
  if (!f) return noStore(emailPage(url.origin, 'Try again', '<h1>Please try again</h1>', 400));
  const follow = f.getAll('follow').map(String).filter((s) => /^[a-z0-9-]{2,60}$/.test(s)).slice(0, 60);
  try {
    await rpc(env, 'tt_sub_update', { p_token: t, p_weekly: f.get('weekly') === '1', p_all_13f: f.get('all_13f') === '1', p_follow: follow });
  } catch (err) { return noStore(emailPage(url.origin, 'Try again', '<h1>Please try again in a few minutes</h1>', 503)); }
  return Response.redirect(`${url.origin}/email/manage?t=${t}&saved=1`, 303);
}
