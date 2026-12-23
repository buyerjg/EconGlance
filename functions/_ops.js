// Alarm mail for the owner. The checks run in the database (schema "watch", scripts/sql/2026-12-23-site-watch.sql) and queue
// a mail when something breaks; this sends it through Cloudflare Email Routing, which is free for verified addresses.
// It is also the watch on the watch: when the database stops answering or its checks stop running, the mail starts here.
// Runs with the 10-minute cron. Needs the OPS_MAIL binding (wrangler.jsonc) and the FIN bucket for its own small state file.
import { rpc, escapeHtml as e } from './_lib.js';

const FROM = { email: 'alerts@econglance.com', name: 'Site watch' };
const STATE = 'ops/state.json';
const LATE_MIN = 45;          // the checks run every 10 minutes
const REPEAT_MS = 12 * 3600e3; // remind twice a day while it lasts

async function send(env, to, subject, body) {
  const html = `<div style="font:15px/1.6 -apple-system,'Apple SD Gothic Neo',Segoe UI,sans-serif;color:#142221;max-width:640px">${e(body).replace(/\n/g, '<br>')}</div>`;
  const list = String(to || '').split(',').map((x) => x.trim()).filter(Boolean);
  if (!list.length) throw new Error('no address');
  const failed = [];
  for (const addr of list) {
    try { await env.OPS_MAIL.send({ from: FROM, to: addr, subject, text: body, html }); } catch (err) { failed.push(String((err && (err.code || err.message)) || err)); }
  }
  if (failed.length === list.length) throw new Error(failed.join('; '));
}

export async function opsTick(env, now = Date.now()) {
  if (!env.OPS_MAIL || !env.FIN) return null;
  const old = await env.FIN.get(STATE).then((o) => (o ? o.json() : {})).catch(() => ({}));
  let w = null;
  let why = '';
  try { w = await rpc(env, 'tt_watch_mail'); } catch (err) { why = `EconGlance 데이터베이스가 응답하지 않아요 (${String((err && err.message) || err).slice(0, 120)})`; }
  if (w && !(w.minutes < LATE_MIN)) why = `자동 점검이 ${w.minutes == null ? '한 번도 돌지 않았어요' : `${w.minutes}분째 멈춰 있어요`}`;

  const next = { to: (w && w.to) || old.to || '' };
  const out = { sent: 0, why };
  if (why) {
    next.since = old.since || now;
    next.mailed = old.mailed || 0;
    // Two late rounds in a row before the alarm, so one slow answer does not wake anyone.
    if (old.since && now - next.mailed > REPEAT_MS && next.to) {
      await send(env, next.to, '[사이트 경보] 자동 점검이 멈췄어요', `${why}\n시작: ${new Date(next.since + 9 * 3600e3).toISOString().slice(0, 16).replace('T', ' ')} (한국 시간)\n\n멈춘 동안에는 네 사이트의 다른 문제도 알려 드리지 못해요.\nClaude에게 "사이트 경보 확인해줘"라고 하면 원인을 찾아 고칩니다.`);
      next.mailed = now;
      out.sent += 1;
    }
  } else if (old.mailed) {
    await send(env, next.to, '[사이트 경보] 자동 점검이 다시 돌아요', '데이터베이스와 자동 점검이 다시 정상이에요.').catch(() => {});
    out.sent += 1;
  }
  if (JSON.stringify(next) !== JSON.stringify(old)) await env.FIN.put(STATE, JSON.stringify(next));

  for (const m of (w && w.mail) || []) {
    let err = null;
    try { await send(env, w.to, m.subject, m.body); out.sent += 1; } catch (x) { err = String((x && x.message) || x); }
    await rpc(env, 'tt_watch_mailed', { p_id: m.id, p_err: err });
  }
  return out;
}
