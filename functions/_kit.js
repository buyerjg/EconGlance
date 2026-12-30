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

// Trouble goes to the site watch, which mails the owner; the next one that works clears it.
const tell = (env, key, err) => rpc(env, 'tt_watch_note', { p_key: key, p_level: err ? 2 : 0, p_msg: err ? `${key === 'weekly' ? '주간 메일' : '13F 알림 메일'}을 보내지 못했어요 (${String(err.message || err).slice(0, 220)})` : 'ok' }).catch(() => {});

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
      if (c) { await broadcast(env, { ...c, tags: [`13f:${ev.slug}`, '13f-all'] }); sent++; await tell(env, 'alert13f'); }
    } catch (err) {
      console.error('kit 13f', ev.slug, err.message);
      await tell(env, 'alert13f', err);
      await rpc(env, 'tt_event_unclaim', { p_id: ev.id }).catch(() => {});
    }
  }
  return { sent, events: (events || []).length };
}

// Cron (Mondays): the weekly brief to everyone tagged weekly-brief.
export async function kitSendWeekly(env) {
  try {
    const c = await weeklyContent(env);
    await broadcast(env, { ...c, tags: ['weekly-brief'] });
  } catch (err) {
    await tell(env, 'weekly', err);
    throw err;
  }
  await tell(env, 'weekly');
  return { sent: 1 };
}

// Owner's look at the weekly brief: `insert into watch.ask values ('weekly-draft')` and the next ten-minute round puts the real
// brief in Kit as a draft. A draft goes to nobody; the owner mails himself a copy with "Send test email" in Kit.
export async function kitWeeklyDraft(env) {
  if (!(await rpc(env, 'tt_watch_ask_claim', { p_name: 'weekly-draft' }))) return null;
  try {
    const c = await weeklyContent(env);
    const r = await kit(env, 'POST', '/broadcasts', { subject: c.subject, preview_text: c.preheader, description: 'Weekly brief, test copy', content: c.body, public: false, send_at: null });
    return { draft: (r.broadcast || {}).id };
  } catch (err) {
    await tell(env, 'weekly', err);
    throw err;
  }
}

// Cron, once a day: does the email service really send? Sign-ups were accepted in December 2026 while no confirmation mail arrived.
// Reads only. Keeps counts and the state of the account, never subscribers' addresses.
const CHECK = 'ops/kit.json';
export async function kitCheck(env, now = Date.now()) {
  if (!kitReady(env) || !env.FIN) return null;
  const old = await env.FIN.get(CHECK).then((o) => (o ? o.json() : {})).catch(() => ({}));
  if (now - (old.at || 0) < 20 * 3600e3) return null;
  await env.FIN.put(CHECK, JSON.stringify({ at: now }));
  const get = (path) => kit(env, 'GET', path).catch((err) => ({ error: String(err.message).slice(0, 160) }));
  const count = async (state) => { const r = await get(`/forms/${env.KIT_FORM_ID}/subscribers?status=${state}&per_page=1&include_total_count=true`); return r.error || (r.pagination && r.pagination.total_count); };
  const [acc, forms, casts, active, inactive, bounced, all] = await Promise.all([
    get('/account'), get('/forms?per_page=100'), get('/broadcasts?slim=true&per_page=8'), count('active'), count('inactive'), count('bounced'), count('all')]);
  const a = acc.account || {};
  const form = (forms.forms || []).find((f) => String(f.id) === String(env.KIT_FORM_ID));
  const mails = [];
  for (const b of (casts.broadcasts || []).slice(0, 5)) {
    const s = await get(`/broadcasts/${b.id}/stats`);
    const x = (s.broadcast && s.broadcast.stats) || {};
    mails.push({ subject: b.subject, status: b.status || x.status, send_at: b.send_at, recipients: x.recipients, opened: x.emails_opened });
  }
  const data = {
    account: acc.error || { plan: a.plan_type, created: a.created_at, senders: (a.sending_addresses || []).map((s) => ({ from: s.email_address, status: s.status, main: s.is_default, verified: s.is_verified, dmarc: s.is_dmarc_configured })) },
    form: forms.error || (form ? { name: form.name, type: form.type, archived: form.archived } : 'not found'), on_form: { active, inactive, bounced, all }, mails: casts.error || mails,
  };
  await rpc(env, 'tt_watch_kit', { p: data });
  return { checked: 1 };
}
