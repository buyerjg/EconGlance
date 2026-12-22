import { rpc, json } from '../_lib.js';
import { humanCheck } from '../_subscribe.js';
import { KINDS, openQuestions } from '../_forecast.js';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const no = (message, status = 400) => json({ ok: false, message }, { status, isPrivate: true });

// POST /api/forecast { q, v, id, cf_token } — save or change one forecast; answers with everyone's forecasts so far.
export async function onRequestPost({ env, request }) {
  const b = await request.json().catch(() => ({})) || {};
  const q = openQuestions().find((x) => x.id === b.q);
  if (!q) return no('Forecasts for this release are closed.', 409);
  const k = KINDS[q.kind], v = Number(b.v);
  const grid = k.fmt === 'pct' ? 10 : k.fmt === 'jobs' ? 1 : 1 / k.step;  // one decimal, whole thousands, or 25 bp steps
  if (b.v == null || b.v === '' || !isFinite(v) || v < k.min || v > k.max || Math.abs(v * grid - Math.round(v * grid)) > 1e-6) return no('Enter a number in the allowed range.');
  if (!UUID.test(String(b.id || ''))) return no('Reload the page and try again.');
  if (!(await humanCheck(env, b.cf_token))) return no('We couldn’t confirm you’re not a bot. Reload the page and try again.');
  try {
    const s = await rpc(env, 'tt_fc_submit', { p_question: q.id, p_voter: b.id, p_value: Math.round(v * 10) / 10 });
    if (!s || s.busy) return no('Too many forecasts are coming in right now. Try again in a minute.', 503);
    return json({ ok: true, s: { n: s.n, m: s.m, b: s.b } }, { isPrivate: true });
  } catch (err) {
    console.error('forecast save failed:', err && err.message);
    return no('We couldn’t save that right now. Try again in a few minutes.', 503);
  }
}
