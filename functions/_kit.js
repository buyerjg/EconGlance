// Kit (kit.com) as the email sender: free for up to 10,000 subscribers with unlimited broadcasts.
// Kit keeps the list, sends the double opt-in email, adds the unsubscribe link and postal address,
// and handles unsubscribes. We keep our own copy of sign-ups in Supabase so we can move later.
//
// Settings: KIT_API_KEY (Secret) and KIT_FORM_ID (a Kit form with double opt-in on), plus SITE_URL.
// Tags we use: "weekly-brief", "13f-all", and "13f:<investor-slug>" for each investor followed.
import { rpc } from './_lib.js';
import { alertContent, weeklyContent } from './_email.js';

const API = 'https://api.kit.com/v4';

export function kitReady(env) {
  return Boolean(env.KIT_API_KEY && env.KIT_FORM_ID && env.SITE_URL);
}

async function kit(env, method, path, body) {
  const res = await fetch(API + path, {
    method,
    headers: { 'X-Kit-Api-Key': env.KIT_API_KEY, 'Content-Type': 'application/json', Accept: 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`Kit ${method} ${path} ${res.status}: ${text.slice(0, 200)}`);
  return text ? JSON.parse(text) : {};
}

// Tag id by name, creating the tag in Kit the first time (cached in Supabase).
async function tagIds(env, names) {
  const known = await rpc(env, 'tt_kit_tags');
  const out = {};
  for (const name of names) {
    if (known[name]) { out[name] = known[name]; continue; }
    const r = await kit(env, 'POST', '/tags', { name });
    const id = r.tag && r.tag.id;
    if (!id) throw new Error(`Kit tag ${name}: no id`);
    await rpc(env, 'tt_kit_tag_save', { p_name: name, p_tag_id: id });
    out[name] = id;
  }
  return out;
}

// Sign-up: add to the double opt-in form (Kit emails the confirmation link) and tag the choices.
export async function kitSubscribe(env, { email, follow = [], weekly = true }) {
  await kit(env, 'POST', '/subscribers', { email_address: email, state: 'inactive' });
  await kit(env, 'POST', `/forms/${encodeURIComponent(env.KIT_FORM_ID)}/subscribers`, { email_address: email });
  const names = [...(weekly ? ['weekly-brief'] : []), ...follow.map((s) => (s === '*' ? '13f-all' : `13f:${s}`))];
  if (!names.length) return;
  const ids = await tagIds(env, names);
  for (const name of names) {
    await kit(env, 'POST', `/tags/${ids[name]}/subscribers`, { email_address: email });
  }
}

async function broadcast(env, { subject, preheader, body, tags }) {
  const ids = await tagIds(env, tags);
  const sendAt = new Date(Date.now() + 2 * 60 * 1000).toISOString();
  return kit(env, 'POST', '/broadcasts', {
    subject, preview_text: preheader || '', description: subject, content: body,
    public: false, send_at: sendAt,
    subscriber_filter: [{ any: [{ type: 'tag', ids: tags.map((t) => ids[t]) }] }],
    ...(env.KIT_EMAIL_FROM ? { email_address: env.KIT_EMAIL_FROM } : {}),
  });
}

// Cron: one broadcast per new 13F, to people following that investor or every investor.
export async function kitSend13f(env) {
  const events = await rpc(env, 'tt_events_claim');
  let sent = 0;
  for (const ev of events || []) {
    try {
      const c = await alertContent(env, ev.slug);
      if (c) { await broadcast(env, { ...c, tags: [`13f:${ev.slug}`, '13f-all'] }); sent++; }
    } catch (err) {
      console.error('kit 13f', ev.slug, err.message);
      await rpc(env, 'tt_event_unclaim', { p_id: ev.id }).catch(() => {});
    }
  }
  return { sent, events: (events || []).length };
}

// Cron (Saturdays): the weekly brief to everyone tagged weekly-brief.
export async function kitSendWeekly(env) {
  const c = await weeklyContent(env);
  await broadcast(env, { ...c, tags: ['weekly-brief'] });
  return { sent: 1 };
}
