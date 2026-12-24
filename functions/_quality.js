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

// ---- Rappaport and Mauboussin: read the sales growth out of the price. Rates in %, money in $ millions. ----
// p: rev, g (sales growth), m (margin), t (tax), fix and wc (investment for each $100 of new sales), k (cost of capital), inf (growth afterwards), cash, debt.
export function worth(p, n) {
  let v = 0, rev = p.rev, f = 1, after = 0;
  for (let i = 0; i < n; i++) {
    const next = rev * (1 + p.g / 100);
    after = (next * p.m * (1 - p.t / 100)) / 100; f *= 1 + p.k / 100;
    v += (after - ((next - rev) * (p.fix + p.wc)) / 100) / f; rev = next;
  }
  return v + (after * (1 + p.inf / 100)) / ((p.k - p.inf) / 100) / f + p.cash - p.debt;
}
// Sales growth that makes the business worth mv after n years of it. null when growth adds no value or no rate up to 60% is enough.
export function growthFor(p, mv, n = 10) {
  const at = (g) => worth({ ...p, g }, n);
  if (!(p.m > 0) || !(at(20) > at(0))) return null;
  let lo = -30, hi = 60;
  if (at(hi) < mv || at(lo) > mv) return null;
  for (let i = 0; i < 60; i++) { const q = (lo + hi) / 2; if (at(q) < mv) lo = q; else hi = q; }
  return hi;
}
// Yearly return the price offers if sales keep growing at p.g for n years. null when the business is not worth the price at any rate above final growth.
export function returnFor(p, mv, n = 10) {
  const at = (k) => worth({ ...p, k }, n);
  let lo = p.inf + 0.5, hi = 40;
  if (!(at(lo) > mv)) return null;
  if (at(hi) > mv) return hi;
  for (let i = 0; i < 60; i++) { const q = (lo + hi) / 2; if (at(q) > mv) lo = q; else hi = q; }
  return lo;
}
// Operating margin that makes the business worth mv with growth p.g for n years (value rises in a straight line with the margin).
export function marginFor(p, mv, n = 10) { const a = worth({ ...p, m: 0 }, n), b = worth({ ...p, m: 10 }, n); return b > a ? (10 * (mv - a)) / (b - a) : null; }
// Margin new sales must earn before growth adds any value: their threshold margin, for the added sales alone.
export const breakEven = (p) => (Math.max(0, p.fix + p.wc) * (p.k - p.inf)) / 100 / (1 - p.t / 100) / (1 + p.k / 100);
// Years of growth at p.g that the price needs: their market-implied forecast period.
export function yearsFor(p, mv, max = 40) { for (let n = 1; n <= max; n++) if (worth(p, n) >= mv) return n; return null; }
export const pace = (v, k) => { const a = last(v, k + 1), b = last(v); return a > 0 && b > 0 ? 100 * ((b / a) ** (1 / k) - 1) : null; };
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const ERP = 4.23; // what investors asked for above Treasuries at the start of 2026, by Damodaran’s estimate (same figure as the Damodaran page)
// What the last years suggest for each driver. rf: ten-year Treasury yield on the day of the price.
export function drivers(r, rf) {
  const mv = capOf(r), rev = last(r.rev), debt = has(r.debt1) ? r.debt1 : debtOf(r), k5 = Math.min(5, r.rev.length - 1);
  const om = tail(r.op, 3).map((v, i) => { const s = tail(r.rev, 3)[i]; return has(v) && s > 0 ? (100 * v) / s : null; });
  if (r.fin || !has(mv) || !has(debt) || om.length < 3 || !om.every(has) || k5 < 3) return null;
  const up = rev - r.rev[r.rev.length - 1 - k5], cx = sum(tail(r.capex, k5)), da = sum(tail(r.da, k5)), y = r.rec.length, own = (i) => (r.rec[i] || 0) + (r.inv[i] || 0) - (r.pay[i] || 0);
  const upWc = y >= 3 ? rev - r.rev[r.rev.length - y] : null, t = has(r.taxr) && r.taxr >= 10 && r.taxr <= 35 ? r.taxr : 21;
  const fix = has(cx) && has(da) && up > 0.05 * rev ? clamp((100 * (cx - da)) / up, 0, 80) : 15, wc = upWc > 0.05 * rev && has(r.rec[y - 1]) ? clamp((100 * (own(y - 1) - own(0))) / upWc, -20, 40) : 5;
  const part = debt / (debt + mv), k = (1 - part) * (rf + ERP) + part * (rf + 1.5) * (1 - t / 100);
  return { rev, m: mean(om), t, fix, wc, k: Math.max(6, k), inf: 1, cash: cashOf(r), debt, mv, g5: pace(r.rev, k5), g9: r.rev.length >= 10 ? pace(r.rev, 9) : null, k5 };
}

// ---- O'Shaughnessy: rank a company against all others on price, on accounting and on outside money ----
export const PRICE = ['pb', 'pe', 'ps', 'eb', 'pc', 'sy'], BOOKS = ['acc', 'noa', 'wear'];
export function measures(r) { // each one turned so that more is better; null = not known
  const mc = capOf(r), debt = has(r.debt1) ? r.debt1 : debtOf(r), ev = has(debt) && !r.fin ? mc + debt - cashOf(r) : null, a1 = last(r.assets), a0 = last(r.assets, 2), av = has(a1) && has(a0) ? (a1 + a0) / 2 : null;
  const of = (v) => (has(v) && mc > 0 ? (100 * v) / mc : null), ebitda = has(last(r.op)) && has(last(r.da)) ? last(r.op) + last(r.da) : null, paid = r.div ? last(r.div) : null;
  const div = has(paid) ? paid : has(r.dl) && r.dl >= r.fy - 1 ? null : 0, back = has(r.sh0) && r.sh0 > 0 ? 100 * (1 - r.sh / r.sh0) : null;
  const cfo = last(r.cfo), ni = last(r.ni), cx = last(r.capex), w = last(r.da);
  const out = has(av) && av > 0 && has(r.debt0) && has(r.debt1) ? (100 * (r.debt1 - r.debt0 + ((r.iss && last(r.iss)) || 0) - ((r.bb && last(r.bb)) || 0) - (div || 0))) / av : null;
  return { mc, pb: of(last(r.eq)), pe: of(ni), ps: r.fin ? null : of(last(r.rev)), eb: ev > 0 && has(ebitda) ? (100 * ebitda) / ev : null, pc: r.fin ? null : of(cfo), dy: has(div) ? of(div) : null, back,
    sy: has(div) && has(back) ? of(div) + back : null, acc: has(ni) && has(cfo) && av > 0 && !r.fin ? (-100 * (ni - cfo)) / av : null, noa: has(r.noa0) && has(r.noa1) && r.noa0 > 0 && !r.fin ? -100 * (r.noa1 / r.noa0 - 1) : null,
    wear: has(w) && cx > 0 && !r.fin ? (100 * w) / cx : null, out: r.fin ? null : has(out) ? -out : null };
}
export const place = (v, cuts) => { if (!has(v)) return null; let lo = 0, hi = cuts.length; while (lo < hi) { const q = (lo + hi) >> 1; if (cuts[q] <= v) lo = q + 1; else hi = q; } return lo + 1; }; // 1 to 100
export function strategy(x, cuts) { // unknown figures count as 50, as in the book
  const rank = Object.fromEntries([...PRICE, ...BOOKS, 'out'].map((k) => [k, place(x[k], cuts[k])])), add = (ks) => ks.reduce((a, k) => a + (rank[k] || 50), 0);
  const price = place(add(PRICE), cuts.price), books = BOOKS.some((k) => has(rank[k])) ? place(add(BOOKS), cuts.books) : null;
  return { rank, price, books, out: rank.out, known: PRICE.filter((k) => has(rank[k])).length };
}

// ---- Peters: the three questions about a dividend ----
export const HURDLE = [12, 12, 11, 10, 9, 9, 9, 9, 10, 11, 12]; // return he asks for at a yield of 0, 1, 2 ... 10%
export const hurdle = (y) => { const a = clamp(y, 0, 10), i = Math.min(9, Math.floor(a)); return HURDLE[i] + (HURDLE[i + 1] - HURDLE[i]) * (a - i); };
export function drill(px, dps, eps, g, roe) { // per share; g and roe in %
  const cost = roe > 0 ? (g / roe) * eps : 0, gap = eps - dps - cost, shares = (100 * gap) / px, dg = g + shares, y = (100 * dps) / px;
  return { cost, gap, shares, dg, y, ret: y + dg };
}
export const drillRoe = (roe) => clamp(roe, 5, 30); // he would not count on more than 25% to 30% on new money
export function dividend(r) {
  // A property company's profit is after a large charge for wear on buildings that keep their value, so its own measure adds it back (FFO).
  const back = (v, k) => (has(v) && r.reit && has((r.da || [])[k]) ? v + r.da[k] : v), made = r.ni.map(back), ffo = r.reit && has(last(r.da));
  // One year far above both neighbors holds a special dividend. It is left out, so that the return to normal does not look like a cut.
  const n = r.rev.length, D = r.dps || [], d = D.map((v, k) => (k && has(D[k - 1]) && has(D[k + 1]) && v > 1.5 * D[k - 1] && v > 1.5 * D[k + 1] ? null : v)), dps = last(d), eps = has(last(made)) && r.sh > 0 ? last(made) / r.sh : null, i = last(r.int), op = has(last(r.op)) && ffo ? last(r.op) + last(r.da) : last(r.op);
  const seen = d.map((v, k) => (k && has(v) && has(d[k - 1]) && d[k - 1] > 0 ? v / d[k - 1] - 1 : null)), known = d.filter(has).length;
  const dv = r.div || [], short = made.slice(made.length - dv.length).map((v, k) => (has(v) && has(dv[k]) && dv[k] > 0 ? v < dv[k] : null)).filter(has), roes = r.ni.map((v, k) => (has(v) && r.eq[k] > 0 ? (100 * v) / r.eq[k] : null)).slice(-5).filter(has);
  const fcf = tail(r.cfo, 3).map((v, k) => (has(v) && has(tail(r.capex, 3)[k]) ? v - tail(r.capex, 3)[k] : null)), f3 = mean(fcf), d3 = r.div ? mean(tail(r.div, 3)) : null;
  const ds = d.filter(has), typical = ds.length >= 4 ? [...ds.slice(-4, -1)].sort((a, b) => a - b)[1] : null;
  const ups = seen.filter((v) => has(v) && v > 0.005).length, up = last(seen), i0 = d.findIndex((v) => v > 0), first = i0 >= 0 && d[i0] > 1.5 * d[i0 + 1] ? i0 + 1 : i0, span = first < 0 ? 0 : d.length - 1 - first;
  const cuts = seen.filter((v) => has(v) && v < -0.02).length, early = cuts === 1 && first > i0;
  const x = { ffo, up, early, since: first, span, dpsG: span >= 5 && dps > 0 ? pace(d, span) : null, dps, eps, pay: has(dps) && eps > 0 ? (100 * dps) / eps : null, cuts, ups, known, paidYears: short.length, uncovered: short.filter(Boolean).length, n,
    cover: (!r.fin || r.reit) && has(op) && i > 0 ? op / i : null, cash: has(f3) && d3 > 0 && !r.fin && !r.reit ? f3 / d3 : null, roe: ffo ? 10 : roes.length >= 3 ? mean(roes) : null, extra: has(typical) && dps > 1.6 * typical, y: has(dps) && r.px > 0 ? (100 * dps) / r.px : null };
  const g5 = pace(r.rev, Math.min(5, n - 1)), g9 = pace(r.rev, n - 1), e9 = n >= 8 && mean(tail(r.ni, 3)) > 0 && mean(r.ni.slice(0, 3)) > 0 ? 100 * ((mean(tail(r.ni, 3)) / mean(r.ni.slice(0, 3))) ** (1 / (n - 3)) - 1) : null;
  x.g = clamp(Math.min(...[g5, g9, has(e9) ? e9 : g9].filter(has)), 0, 8); x.g5 = g5; x.g9 = g9; x.e9 = e9;
  const top = r.reit ? 85 : r.util ? 80 : 70;
  x.top = top;
  x.t = {
    pay: r.reit && !ffo ? null : has(x.pay) ? x.pay <= top : eps <= 0 ? false : null,
    cash: has(x.cash) && !r.util ? x.cash >= 1.2 : null,
    low: x.paidYears >= 6 ? x.uncovered <= 1 : null,
    cover: has(x.cover) ? x.cover >= (r.util || r.reit ? 2 : 4) : null,
    cut: known >= 8 && !early ? x.cuts === 0 : null,
    raise: known >= 8 && has(up) ? (up > 0.005 ? true : up > -0.005 && ups >= 0.8 * (known - 2) ? false : null) : null, // the one that raised almost every year and then did not
    yield: has(x.y) ? x.y < 7 : null,
  };
  x.ok = Object.values(x.t).filter((v) => v === true).length; x.bad = Object.values(x.t).filter((v) => v === false).length;
  return x;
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
