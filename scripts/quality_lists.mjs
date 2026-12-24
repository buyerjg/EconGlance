// Rankings and counts for the pages built on functions/_quality.js. Called by scripts/financials.py:
//   node scripts/quality_lists.mjs quality.json qlists.json
import fs from 'fs';
import { toRow, last, has, magic, buffettTests, threeValues, flags, FLAGS, capOf, drivers, growthFor, pace, measures, strategy, place as rankOf, PRICE, BOOKS, dividend, drill, drillRoe, hurdle } from '../functions/_quality.js';
import { turn, cheapFor } from '../functions/_turn.js';
import { cycle, ratio } from '../functions/_cycle.js';
import { peerGroup, peerFigures, isMoney, PLAIN, BANK } from '../functions/_peers.js';

const [, , from, to] = process.argv, d = JSON.parse(fs.readFileSync(from, 'utf8'));
const R = d.rows.map((a) => toRow(d.cols, a)), r1 = (v, n = 1) => (has(v) && Number.isFinite(v) ? +v.toFixed(n) : null);

// Greenblatt: rank by return on capital and by earnings yield, add the two ranks. Companies worth $1 billion or more.
const M = R.map((r) => ({ r, m: magic(r) })).filter((x) => x.m && has(x.m.roc) && has(x.m.ey) && x.m.mc >= 1000);
const place = (k, name) => [...M].sort((x, y) => y.m[k] - x.m[k]).forEach((x, i) => { x[name] = i + 1; });
place('roc', 'a'); place('ey', 'b');
M.sort((x, y) => x.a + x.b - y.a - y.b || y.m.ey - x.m.ey);
const mRow = (x, i) => [x.r.t, x.r.name, Math.round(x.m.mc), r1(x.m.roc, 0), r1(x.m.ey), r1(x.m.pe), x.m.jump ? 1 : 0, i + 1];
const ranked = M.map(mRow);

// Buffett: how many pass each test, and who passes all six.
const B = R.map((r) => ({ r, x: buffettTests(r) })), keys = ['steady', 'roe', 'debt', 'margin', 'owner', 'dollar'];
const pass = B.filter((b) => b.x.passed === 6 && b.r.px > 0).sort((a, b) => b.r.px * b.r.sh - a.r.px * a.r.sh)
  .map(({ r, x }) => [r.t, r.name, Math.round(r.px * r.sh), r1(x.roe, 0), r1(x.dy), r1(x.nm5), r1(x.og), r1(x.ratio), r1((100 * x.oe3) / (r.px * r.sh))]);

// Greenwald: which of the three cases each company falls into, and who sells for no more than today's earnings are worth.
const G = R.filter((r) => !r.util).map((r) => ({ r, v: threeValues(r) })).filter((x) => x.v && has(x.v.ratio));
const low = G.filter((x) => x.v.ev > 0 && x.v.mc >= 1000 && x.v.epv > 0 && x.v.ev <= x.v.epv).sort((a, b) => b.v.mc - a.v.mc);

// Schilit: how common each sign is. No company is named in this file.
const F = R.filter((r) => !r.fin).map((r) => flags(r)), dist = {};
F.forEach((f) => { dist[f.on] = (dist[f.on] || 0) + 1; });

// Rappaport and Mauboussin: the sales growth each price needs for ten years, and how often companies of that size have managed it.
const rf = has(d.rf) ? d.rf : 4.5, cutsOf = (v, n) => { const s = v.filter((x) => has(x) && Number.isFinite(x)).sort((a, b) => a - b); return Array.from({ length: n - 1 }, (_, i) => s[Math.min(s.length - 1, Math.floor(((i + 1) * s.length) / n))]); };
const E = R.map((r) => ({ r, x: drivers(r, rf) })).filter((e) => e.x && e.x.mv >= 1000).map((e) => ({ ...e, g: growthFor(e.x, e.x.mv) }));
const eRow = (e) => [e.r.t, e.r.name, Math.round(e.x.mv), r1(e.g), r1(e.x.g5), r1(e.x.g9), r1(e.x.m)];
const SIZES = [0, 1000, 10000, 50000, Infinity], old = R.filter((r) => !r.fin && r.rev.length >= 10 && r.rev[0] > 100).map((r) => [r.rev[0], pace(r.rev, 9)]).filter((v) => has(v[1]));
const known = E.filter((e) => has(e.g) && has(e.x.g5));

// O'Shaughnessy: cut points for each measure among companies worth $300 million or more, so that a page can rank any company.
const U = R.filter((r) => capOf(r) >= 300).map((r) => ({ r, m: measures(r) })), r4 = (v) => +v.toPrecision(5), cuts = {};
for (const k of [...PRICE, ...BOOKS, 'out']) cuts[k] = cutsOf(U.map((u) => u.m[k]), 100).map(r4);
const total = (u, ks) => ks.reduce((a, k) => a + (rankOf(u.m[k], cuts[k]) || 50), 0);
cuts.price = cutsOf(U.map((u) => total(u, PRICE)), 100); cuts.books = cutsOf(U.filter((u) => BOOKS.some((k) => has(u.m[k]))).map((u) => total(u, BOOKS)), 100);
U.forEach((u) => { u.s = strategy(u.m, cuts); });
const cheap = U.filter((u) => u.s.price > 90), good = cheap.filter((u) => u.m.mc >= 1000 && u.s.known >= 5 && u.s.books >= 50 && u.s.out >= 11 && last(u.r.ni) > 0 && last(u.r.ni) > (last(u.r.ni, 2) || 0)).sort((a, b) => total(b, PRICE) - total(a, PRICE));
const sRow = (u) => [u.r.t, u.r.name, Math.round(u.m.mc), u.s.price, u.s.books, u.s.out, r1(100 / u.m.pe), r1(u.m.sy)];

// Peters: which dividends pass his questions, and which offer the return he would ask for.
const D = R.filter((r) => r.px > 0 && r.dps && has(last(r.dps)) && !r.reit && capOf(r) >= 1000).map((r) => { const x = dividend(r); return { r, x, z: x.eps > 0 && x.roe > 0 ? drill(r.px, x.dps, x.eps, x.g, drillRoe(x.roe)) : null }; });
const safe = D.filter((v) => v.x.bad === 0 && v.x.ok >= 4 && !v.x.extra), pays = safe.filter((v) => v.z && v.z.y >= 1.5 && v.z.dg >= 2 && v.z.ret >= hurdle(v.z.y)).sort((a, b) => capOf(b.r) - capOf(a.r));
const dRow = (v) => [v.r.t, v.r.name, Math.round(capOf(v.r)), r1(v.z.y), r1(v.x.pay, 0), r1(v.x.g), r1(v.z.shares), r1(v.z.ret), r1(hurdle(v.z.y))];

// Ta-chan: who fits the turnaround test, and his two other lists.
const W = R.filter((r) => !r.fin && last(r.rev) >= 100).map((r) => ({ r, x: turn(r) })), two = W.filter((w) => w.x.t.loss && w.x.t.earner), fits = W.filter((w) => w.x.fits).sort((a, b) => b.x.mc - a.x.mc);
const C = R.map((r) => ({ r, x: cheapFor(r) })).filter((c) => c.x), cRow = (c) => [c.r.t, c.r.name, Math.round(c.x.mc), r1(c.x.pb, 2), r1(c.x.pe), r1(c.x.eqr, 0), r1(c.x.om, 0), r1(c.x.roa, 0)], bySize = (a, b) => b.x.mc - a.x.mc;

// The capital cycle: large profitable companies that money is leaving, in industries that build less than usual for them.
const Y = R.filter((r) => last(r.rev) >= 100).map((r) => ({ r, x: cycle(r) })).filter((v) => v.x.type), quiet = Y.filter(({ r, x }) => x.type === 'out' && last(r.rev) >= 1000 && last(r.ni) > 0 && x.g !== null && ratio(x.g) !== null && ratio(x.g) < 0.95).sort((a, b) => a.x.more - b.x.more);

// Industries: nine cut points for each measure, in groups of eight companies or more with sales of $100 million or more.
const peers = {}, by = {};
R.filter((r) => last(r.rev) >= 100).forEach((r) => { const k = peerGroup(r); if (k) (by[k] ||= []).push(peerFigures(r)); });
for (const [k, v] of Object.entries(by)) { if (v.length < 8) continue; const g = { n: v.length }; for (const m of isMoney(k) ? BANK : PLAIN) { const x = v.map((f) => f[m]).filter(has); if (x.length >= 8) g[m] = cutsOf(x, 10).map((c) => r1(c, m === 'turn' || m === 'roa' ? 2 : 1)); } peers[k] = g; }

const out = { built: d.built, period: d.period,
  peers,
  expect: { rf, n: known.length, mid: r1(known.map((e) => e.g).sort((a, b) => a - b)[known.length >> 1]), midPast: r1(known.map((e) => e.x.g5).sort((a, b) => a - b)[known.length >> 1]), more: known.filter((e) => e.g > e.x.g5).length,
    none: E.length - E.filter((e) => has(e.g)).length, all: E.length, big: E.sort((a, b) => b.x.mv - a.x.mv).slice(0, 30).map(eRow),
    base: SIZES.slice(0, -1).map((lo, i) => { const v = old.filter((o) => o[0] >= lo && o[0] < SIZES[i + 1]).map((o) => o[1]); return { lo, n: v.length, cuts: cutsOf(v, 50).map((x) => r1(x)) }; }) },
  score: { n: U.length, cuts, cheap: cheap.length, good: good.length, top: good.slice(0, 30).map(sRow) },
  div: { n: D.length, of: Object.fromEntries(['pay', 'cash', 'low', 'cover', 'cut', 'raise', 'yield'].map((k) => [k, [D.filter((v) => v.x.t[k] === true).length, D.filter((v) => v.x.t[k] !== null).length]])), safe: safe.length, pays: pays.length, top: pays.slice(0, 40).map(dRow) },
  magic: { n: M.length, top: ranked.slice(0, 50), big: ranked.filter((x) => x[2] >= 10000).slice(0, 25), at: Object.fromEntries(M.map((x, i) => [x.r.t, [x.a, x.b, i + 1]])) },
  buffett: { n: R.length, of: Object.fromEntries(keys.map((k) => [k, [B.filter((b) => b.x.t[k] === true).length, B.filter((b) => b.x.t[k] !== null).length]])), pass },
  green: { n: G.length, moat: G.filter((x) => x.v.ratio > 1.25).length, even: G.filter((x) => x.v.ratio >= 0.75 && x.v.ratio <= 1.25).length, less: G.filter((x) => x.v.ratio < 0.75).length, below: low.length,
    low: low.slice(0, 40).map((x) => [x.r.t, x.r.name, Math.round(x.v.mc), r1(x.v.ev / x.v.epv, 2), r1(x.v.ratio, 1), r1(x.v.margin), r1((100 * last(x.r.op)) / last(x.r.rev))]) },
  cycle: { n: Y.length, in: Y.filter((v) => v.x.type === 'in').length, build: Y.filter((v) => v.x.type === 'build').length, out: Y.filter((v) => v.x.type === 'out').length, quiet: quiet.length, top: quiet.slice(0, 25).map(({ r, x }) => [r.t, r.name, x.g, r1(x.ag, 0), r1(x.sg, 0), r1(x.more)]) },
  turn: { n: W.length, losing: W.filter((w) => w.x.run > 0).length, two: two.length, cheap: two.filter((w) => w.x.t.price).length,
    fits: fits.slice(0, 40).map(({ r, x }) => [r.t, r.name, Math.round(x.mc), x.g, x.run, r1(x.ps, 2), r1(x.bestOp, 0), x.opY, r1(x.multiple), x.good !== null && x.good <= 0 ? 1 : 0]),
    assets: C.filter((c) => c.x.assets).sort(bySize).map(cRow), earns: C.filter((c) => c.x.earns).sort(bySize).map(cRow) },
  flags: { n: F.length, of: Object.fromEntries(FLAGS.map((k) => [k, [F.filter((f) => f.f[k] === true).length, F.filter((f) => f.f[k] !== null).length]])), dist } };
fs.writeFileSync(to, JSON.stringify(out));
console.log('ranked', M.length, 'buffett', pass.length, 'greenwald', G.length, 'flags', F.length, 'expect', known.length, 'score', U.length, good.length, 'dividends', D.length, safe.length, pays.length, 'turnaround', two.length, fits.length);
