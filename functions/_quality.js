// Ten years of company accounts for the Buffett stock test, Greenwald, Greenblatt and Schilit pages.
// scripts/financials.py writes one row per company (fin/q/<first letter>.json in R2, $ millions, oldest year first) and runs
// scripts/quality_lists.mjs, which uses the functions below to build the rankings (fin/qlists.json). Cut-offs live here.
import { TICKER } from './_fin.js';

export const has = (v) => v !== null && v !== undefined;
export const last = (v, k = 1) => (v && v.length >= k ? v[v.length - k] : null);
export const mean = (xs) => (xs.length && xs.every(has) ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
const median = (xs) => (xs.length && xs.every(has) ? [...xs].sort((a, b) => a - b)[xs.length >> 1] : null);
const sum = (xs) => (xs.every(has) ? xs.reduce((a, b) => a + b, 0) : null);
const tail = (v, k) => (v || []).slice(-k);
const div = (a, b) => (has(a) && has(b) && b !== 0 ? a / b : null);
export const toRow = (cols, a) => Object.fromEntries(cols.map((k, i) => [k, a[i]]));
export const yearsOf = (r) => r.ys || Array.from({ length: r.rev.length }, (_, i) => r.fy - r.rev.length + 1 + i);

const debtOf = (r) => { // interest-bearing debt; null when the filing hides it (interest is paid but no debt is tagged)
  if (has(r.ltd)) return r.ltd + (r.std || 0);
  const i = last(r.int);
  if (!has(r.std) && has(r.liab) && r.liab > 0.7 * last(r.assets)) return null; // a lender's or carmaker's finance arm, tagged in its own way
  return has(i) && i > 0.02 * Math.abs(last(r.op) || last(r.ni) || 0) ? null : r.std || 0;
};
export const cashOf = (r) => (r.cash || 0) + (r.secs || 0);
export const capOf = (r) => (r.px > 0 ? r.px * r.sh : null); // market value

// ---- Greenblatt: return on capital and earnings yield ----
export function magic(r) {
  const ebit = last(r.op), debt = debtOf(r), mc = capOf(r), ppe = last(r.ppe);
  if (r.fin || r.util || !has(ebit) || !has(ppe) || !has(r.ca) || !has(r.cl)) return null;
  // Plant that makes up little of an asset-heavy balance sheet means the filing tags wells, ships or rigs elsewhere.
  if (last(r.assets) - r.ca - ppe - (last(r.gwi) || 0) > 0.5 * last(r.assets)) return null;
  const wc = Math.max(0, r.ca - cashOf(r) - (r.cl - (r.std || 0))), cap = wc + ppe;
  const ev = has(mc) && has(debt) ? mc + debt - cashOf(r) : null, before = last(r.op, 2); // a jump in one year often means a one-time gain
  return { ebit, wc, ppe, cap, debt, mc, ev, roc: cap > 0 ? (100 * ebit) / cap : null, ey: ev > 0 ? (100 * ebit) / ev : null,
    jump: has(before) && ebit > 0 && ebit > 1.5 * before, pe: has(mc) && last(r.ni) > 0 ? mc / last(r.ni) : null, tax: r.taxr };
}

// ---- Buffett, as Robert Hagstrom sums him up: six tests on the accounts ----
export const ownerEarnings = (r) => r.ni.map((v, i) => (has(v) && has(r.da[i]) && has(r.capex[i]) ? v + r.da[i] - r.capex[i] : null));
export function buffettTests(r) {
  const n = r.rev.length, ni3 = mean(tail(r.ni, 3)), oe = ownerEarnings(r), debt = debtOf(r);
  const roes = r.ni.slice(-5).map((v, i) => { const q = r.eq.slice(-5)[i]; return has(v) && has(q) && q > 0 ? (100 * v) / q : null; });
  const om = r.op.map((v, i) => (has(v) && r.rev[i] > 0 ? (100 * v) / r.rev[i] : null)), nm = r.ni.map((v, i) => (has(v) && r.rev[i] > 0 ? (100 * v) / r.rev[i] : null));
  const mg = om.slice(0, 3).concat(om.slice(-3)).every(has) ? om : nm, m0 = mean(mg.slice(0, 3)), m1 = mean(tail(mg, 3));
  const roe = mean(roes), o0 = mean(oe.slice(0, 3)), o1 = mean(tail(oe, 3)), nm5 = mean(tail(nm, 5));
  const x = { n, oe, oe1: last(oe), oe3: o1, oe0: o0, roe, losses: r.ni.filter((v) => !(v > 0)).length, debt, dy: has(debt) && ni3 > 0 ? debt / ni3 : null, m0, m1, mk: mg === om ? 'op' : 'net', nm5,
    ratio: r.kept > 0 && has(r.made) ? r.made / r.kept : null, eqNeg: tail(r.eq, 5).some((v) => has(v) && v <= 0) };
  x.og = o0 > 0 && o1 > 0 && n >= 8 ? 100 * ((o1 / o0) ** (1 / (n - 3)) - 1) : null;
  x.t = {
    steady: n >= 8 ? x.losses === 0 : null,
    roe: has(roe) ? roe >= 15 : null,
    debt: r.fin || !has(debt) ? null : ni3 > 0 ? x.dy <= 4 : false,
    margin: n >= 8 && has(m0) && has(m1) && has(nm5) ? nm5 >= 10 && m1 >= 0.9 * m0 : null,
    owner: n >= 8 && has(o0) && has(o1) ? o1 > 0 && o1 > o0 : null,
    dollar: has(x.ratio) ? x.ratio >= 1 : null,
  };
  x.passed = Object.values(x.t).filter((v) => v === true).length;
  return x;
}
// Clues to a lasting advantage in the accounts, from Mary Buffett and David Clark. Averages over up to ten years.
export function clues(r) {
  const share = (a, b) => { const q = a.map((v, i) => (has(v) && has(b[i]) && b[i] > 0 ? (100 * v) / b[i] : null)).filter(has); return q.length >= 5 ? q.reduce((x, y) => x + y, 0) / q.length : null; };
  const cx = sum(r.capex), ni = sum(r.ni);
  return { gm: share(r.gp, r.rev), sga: share(r.sga, r.gp), rnd: share(r.rnd, r.gp), da: share(r.da, r.gp), int: share(r.int, r.op), nm: share(r.ni, r.rev), cx: has(cx) && ni > 0 ? (100 * cx) / ni : null };
}
// Owner earnings growing at g1 for ten years, then at g2 without end, discounted at k. All rates in %.
export function ownerValue(oe, g1, g2, k) {
  let v = 0, c = oe, f = 1;
  for (let i = 0; i < 10; i++) { c *= 1 + g1 / 100; f *= 1 + k / 100; v += c / f; }
  return v + (c * (1 + g2 / 100)) / ((k - g2) / 100) / f;
}

// ---- Greenwald: what the assets would cost to rebuild, and what today's earnings are worth without growth ----
export function threeValues(r, c = 9, yrs = 1) {
  const n = r.rev.length, rev = last(r.rev), debt = debtOf(r), om = r.op.map((v, i) => (has(v) && r.rev[i] > 0 ? v / r.rev[i] : null)).filter(has), ppe = last(r.ppe), assets = last(r.assets);
  if (r.fin || !has(debt) || om.length < 5 || !has(assets) || !has(ppe)) return null;
  const margin = mean(om), tax = has(r.taxr) && r.taxr >= 10 && r.taxr <= 35 ? r.taxr : 21, k = Math.min(5, n - 1);
  const da = median(tail(r.da, 5)), cx = mean(tail(r.capex, 5)), grew = Math.max(0, (rev - r.rev[n - 1 - k]) / k), keepUp = has(cx) ? Math.max(cx / 2, cx - (grew * ppe) / rev) : null; // at least half of plant spending is upkeep
  const ebit = margin * rev, after = ebit > 0 ? ebit * (1 - tax / 100) : ebit, extra = has(da) && has(keepUp) ? Math.max(-0.5 * Math.abs(after), Math.min(0.5 * Math.abs(after), da - keepUp)) : 0;
  const power = after + extra, soft = tail(r.rnd, 5).reduce((a, v, i, q) => a + (v || 0) * (1 - (q.length - 1 - i) / 5), 0);
  const all = has(r.liab) ? r.liab : assets - last(r.eq), owed = Math.max(0, all - debt), hard = assets - cashOf(r) - (last(r.gwi) || 0), brand = (last(r.sga) || 0) * yrs;
  const av = hard + soft + brand - owed, epv = power / (c / 100), mc = capOf(r);
  return { margin: 100 * margin, tax, ebit, after, extra, power, hard, soft, brand, owed, av, epv, debt, cash: cashOf(r), keepUp, da, ev: has(mc) ? mc + debt - cashOf(r) : null, mc, ratio: av > 0 ? epv / av : null };
}

// ---- Schilit: signs that profit and business are drifting apart. Each is a question to ask, not a finding. ----
export const FLAGS = ['cash', 'dso', 'dsi', 'mix', 'dpo', 'wear', 'special', 'deals'];
export function flags(r) {
  const y = r.rec.length, rev = r.rev.slice(-y), days = (a, b) => a.map((v, i) => (has(v) && b[i] > 0 ? (365 * v) / b[i] : null));
  const dso = days(r.rec, rev), dsi = days(r.inv, r.cogs), dpo = days(r.pay, r.cogs), up = (v, p, d) => { const a = last(v, 2), b = last(v); return has(a) && has(b) && a > 0 ? b / a - 1 >= p && b - a >= d : null; };
  const c3 = sum(tail(r.cfo, 3)), n3 = sum(tail(r.ni, 3)), wear = r.ppe.map((v, i) => { const d = r.dep[i]; return has(v) && v > 0 && has(d) && i ? (100 * d) / ((v + (r.ppe[i - 1] || v)) / 2) : null; });
  const w1 = last(wear), w0 = mean(wear.slice(1, -1).filter(has));
  const sp = (r.spec || []).slice(-7).map((v, i, q) => has(v) && v > 0.003 * r.rev[r.rev.length - q.length + i]), spN = sp.filter(Boolean).length;
  const d3 = tail(r.deals, 3).reduce((a, v) => a + (v || 0), 0), cx3 = sum(tail(r.capex, 3)), f3 = has(c3) && has(cx3) ? c3 - cx3 : null;
  const gm = r.gp.slice(-2).map((v, i) => (has(v) ? (100 * v) / r.rev[r.rev.length - 2 + i] : null)), gmUp = gm.length === 2 && gm.every(has) ? gm[1] - gm[0] : null, cfoUp = has(last(r.cfo)) && has(last(r.cfo, 2)) ? last(r.cfo) - last(r.cfo, 2) : null;
  const dsiUp = has(last(dsi)) && has(last(dsi, 2)) && last(dsi, 2) > 0 ? last(dsi) / last(dsi, 2) - 1 : null;
  const f = {
    dso: up(dso, 0.15, 5), dsi: up(dsi, 0.2, 10),
    dpo: has(up(dpo, 0.15, 7)) && has(cfoUp) ? up(dpo, 0.15, 7) && cfoUp > 0 : null,
    cash: has(c3) && has(n3) && has(last(r.cfo)) && has(last(r.ni)) ? n3 > 0 && last(r.cfo) < last(r.ni) && c3 < 0.9 * n3 : null,
    wear: has(w1) && has(w0) ? w1 <= 0.85 * w0 : null,
    special: r.rev.length >= 7 ? spN >= 6 : null, deals: has(f3) ? d3 > 0 && d3 > Math.max(0, f3) : null,
    mix: has(gmUp) && has(dsiUp) ? gmUp >= 2 && dsiUp >= 0.1 : null,
  };
  return { dso, dsi, dpo, c3, n3, wear, w0, w1, spN, d3, f3, gm, gmUp, f, on: FLAGS.filter((k) => f[k] === true).length, known: FLAGS.filter((k) => f[k] !== null).length };
}

// ---- loading ----
const read = async (env, key) => (env.FIN && env.FIN.get ? env.FIN.get(key).then((o) => (o ? o.json() : null)) : null);
export const shard = (t) => (/^[A-Z]/.test(t) ? t[0] : '0');
export async function loadRow(env, t) { // {row, period, built} or null
  if (!TICKER.test(t)) return null;
  const d = await read(env, `fin/q/${shard(t)}.json`);
  const a = d && d.rows.find((x) => x[0] === t);
  return a ? { r: toRow(d.cols, a), period: d.period, built: d.built } : null;
}
export const loadLists = (env) => read(env, 'fin/qlists.json');
