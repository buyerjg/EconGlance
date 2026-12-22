// Forecast challenge: which releases can be called, how each number is read from the official series,
// and the cron step that freezes results. Page: forecast.js, saving: api/forecast.js.
import { rpc, escapeHtml as e } from './_lib.js';
import { CPI_RELEASES, JOBS_RELEASES, GDP_RELEASES, PCE_RELEASES } from './econ-calendar.js';
import { DECISIONS } from './fomc.js';

const LAUNCH = '2026-12-22';  // releases before this never took calls
const DAY = 864e5;

const back = (d, n) => { const t = new Date(d + 'T00:00:00Z'); t.setUTCMonth(t.getUTCMonth() - n); return t.toISOString().slice(0, 10); };
const r1 = (v) => Math.round(v * 10) / 10 + 0;
const mon = (ym) => new Date(ym + '-01T00:00:00Z').toLocaleDateString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' });
const monthRef = (ref) => ref + '-01';
const qRef = (q) => `${q.slice(0, 4)}-${String((+q.slice(5) - 1) * 3 + 1).padStart(2, '0')}-01`;
const at = (S, id, d) => { const p = (S[id] || []).find((x) => x[0] === d); return p && p[1] != null ? +p[1] : null; };
const yoy = (id) => (S, d) => { const a = at(S, id, d), b = at(S, id, back(d, 12)); return a == null || !b ? null : r1((a / b - 1) * 100); };
const level = (id) => (S, d) => { const a = at(S, id, d); return a == null ? null : r1(a); };

// fmt: pct | jobs | fed. value(S, date) gives the number exactly as the agency's headline shows it.
// releases is a function because the calendar pages import teaser() from here (circular import).
export const KINDS = {
  pce: { name: 'Core PCE inflation', what: '12-month change in the PCE price index, excluding food and energy', fmt: 'pct', step: 0.1, min: -2, max: 12, series: 'PCEPILFE', value: yoy('PCEPILFE'), releases: () => PCE_RELEASES, page: (r) => `/pce/${r}` },
  jobs: { name: 'Jobs added', what: 'Monthly change in nonfarm payrolls, in thousands, as first reported', fmt: 'jobs', step: 5, min: -900, max: 900, series: 'PAYEMS', value: (S, d) => { const a = at(S, 'PAYEMS', d), b = at(S, 'PAYEMS', back(d, 1)); return a == null || b == null ? null : Math.round(a - b); }, releases: () => JOBS_RELEASES, page: (r) => `/jobs-report/${r}` },
  unrate: { name: 'Unemployment rate', what: 'Share of the labor force without a job and looking for one, seasonally adjusted', fmt: 'pct', step: 0.1, min: 1, max: 15, series: 'UNRATE', value: level('UNRATE'), releases: () => JOBS_RELEASES, page: (r) => `/jobs-report/${r}` },
  cpi: { name: 'CPI inflation', what: '12-month change in consumer prices, all items, not seasonally adjusted (the headline rate)', fmt: 'pct', step: 0.1, min: -2, max: 12, series: 'CPIAUCNS', value: yoy('CPIAUCNS'), releases: () => CPI_RELEASES, page: (r) => `/cpi/${r}` },
  fed: { name: 'Fed rate decision', what: 'Change in the federal funds target range', fmt: 'fed', step: 25, min: -50, max: 50, releases: () => DECISIONS.map((d) => [d.slice(0, 7), d]), page: (r) => `/fomc/${r}`, out: '14:00', closes: '13:30' },
  gdp: { name: 'GDP growth', what: 'Quarterly growth at an annual rate, first (advance) estimate', fmt: 'pct', step: 0.1, min: -15, max: 15, series: 'A191RL1Q225SBEA', value: level('A191RL1Q225SBEA'), releases: () => GDP_RELEASES.filter((x) => x[2] === 'Advance'), quarterly: true, page: (r) => `/gdp/${r.slice(0, 4)}-q${r.slice(5)}` },
};

// Eastern wall-clock time -> timestamp (handles daylight saving).
export function eastern(date, hhmm) {
  const tz = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', timeZoneName: 'shortOffset' }).formatToParts(new Date(`${date}T17:00:00Z`)).find((p) => p.type === 'timeZoneName').value;
  const off = Math.abs(parseInt(tz.replace('GMT', ''), 10));
  return Date.parse(`${date}T${hhmm}:00Z`) + off * 36e5;
}

function build(kind, [ref, date]) {
  const k = KINDS[kind];
  return {
    id: `${kind}-${ref.toLowerCase()}`, kind, ref, date,
    label: k.quarterly ? `Q${ref.slice(5)} ${ref.slice(0, 4)}` : mon(ref),
    d: k.quarterly ? qRef(ref) : monthRef(ref),
    closes: eastern(date, k.closes || '08:00'), out: eastern(date, k.out || '08:30'), page: k.page(ref),
  };
}
const all = () => Object.keys(KINDS).flatMap((kind) => KINDS[kind].releases().filter((r) => r[1] >= LAUNCH).map((r) => build(kind, r)));

// The next release of each kind that still takes calls, soonest first.
export function openQuestions(now = Date.now()) {
  const seen = new Set();
  return all().sort((a, b) => a.out - b.out).filter((q) => q.closes > now && !seen.has(q.kind) && seen.add(q.kind));
}
// Closed questions, newest first.
export function closedQuestions(now = Date.now(), limit = 24) {
  return all().filter((q) => q.closes <= now).sort((a, b) => b.out - a.out).slice(0, limit);
}

export function fmt(kind, v) {
  if (v == null || !isFinite(v)) return '—';
  const f = KINDS[kind].fmt, a = Math.abs(v), neg = v < 0 ? '−' : '';
  if (f === 'fed') return +v === 0 ? 'Hold' : `${v > 0 ? 'Hike' : 'Cut'} ${a} bp`;
  if (f === 'jobs') return `${v > 0 ? '+' : neg}${Math.round(a).toLocaleString('en-US')}K`;
  return `${neg}${a.toFixed(1)}%`;
}

// Official history behind every question.
export async function history(env) {
  const start = back(new Date().toISOString().slice(0, 8) + '01', 32);
  return rpc(env, 'tt_obs', { p_ids: Object.values(KINDS).map((k) => k.series).filter(Boolean), p_start: start, p_monthly: false });
}
// The last `n` published values before a question's period: [[date, value], ...] (gaps skipped).
export function past(S, q, n = 12) {
  const k = KINDS[q.kind];
  if (!k.series) return [];
  return (S[k.series] || []).map((x) => x[0]).filter((d) => d < q.d).map((d) => [d, k.value(S, d)]).filter((x) => x[1] != null).slice(-n);
}
export const lastPrint = (S, q) => (q.kind === 'fed' ? 0 : (past(S, q, 1)[0] || [])[1] ?? null);

// Cron: remember the last published number for open questions, and store each official number once, when it first
// appears (jobs and GDP are revised later; the first print is what people forecast). Between daily runs only results
// that are still missing are looked up, so most runs make one small call or none.
export async function forecastTick(env, { daily = false, now = Date.now() } = {}) {
  const open = daily ? openQuestions(now) : [];
  const due = closedQuestions(now).filter((q) => q.out <= now && q.out > now - 21 * DAY);
  if (!open.length && !due.length) return null;
  const state = await rpc(env, 'tt_fc_state', { p_ids: [...open, ...due].map((q) => q.id) });
  const waiting = due.filter((q) => (state[q.id] || {}).a == null);
  if (!open.length && !waiting.length) return null;
  const S = await history(env);
  const prior = {}, actual = {};
  for (const q of open) { const p = lastPrint(S, q); if (p != null && p !== (state[q.id] || {}).p) prior[q.id] = p; }
  if (waiting.some((q) => q.kind === 'fed')) {
    const F = await rpc(env, 'tt_fomc', { p_dates: waiting.filter((q) => q.kind === 'fed').map((q) => q.date) });
    for (const q of waiting) { const x = (F || {})[q.date]; if (q.kind === 'fed' && x && x.hi_after != null) actual[q.id] = Math.round((x.hi_after - x.hi_before) * 100); }
  }
  for (const q of waiting) if (q.kind !== 'fed') { const v = KINDS[q.kind].value(S, q.d); if (v != null) actual[q.id] = v; }
  if (Object.keys(prior).length || Object.keys(actual).length) await rpc(env, 'tt_fc_tick', { p_prior: prior, p_actual: actual });
  return { prior, actual };
}

// "The jobs report for December 2026 comes out Friday, January 8"
export function comesOut(q) {
  const when = new Date(q.date + 'T00:00:00Z').toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', timeZone: 'UTC' });
  if (q.kind === 'fed') return `The next Fed rate decision is due ${when}`;
  return `${KINDS[q.kind].series === 'PAYEMS' || q.kind === 'unrate' ? 'The jobs report' : KINDS[q.kind].name} for ${q.label} comes out ${when}`;
}

// One-line invitation used on the home page, the calendar and the report pages. No data calls.
export function teaser(kind) {
  const q = openQuestions().find((x) => !kind || x.kind === kind);
  if (!q) return '';
  return `<p class="fc-teaser"><strong>What’s your number?</strong> ${e(comesOut(q))}. <a href="/forecast#${q.kind}">Make your forecast</a> and see how close you get.</p>`;
}
