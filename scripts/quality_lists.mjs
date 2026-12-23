// Rankings and counts for the pages built on functions/_quality.js. Called by scripts/financials.py:
//   node scripts/quality_lists.mjs quality.json qlists.json
import fs from 'fs';
import { toRow, last, has, magic, buffettTests, threeValues, flags, FLAGS } from '../functions/_quality.js';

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

const out = { built: d.built, period: d.period,
  magic: { n: M.length, top: ranked.slice(0, 50), big: ranked.filter((x) => x[2] >= 10000).slice(0, 25), at: Object.fromEntries(M.map((x, i) => [x.r.t, [x.a, x.b, i + 1]])) },
  buffett: { n: R.length, of: Object.fromEntries(keys.map((k) => [k, [B.filter((b) => b.x.t[k] === true).length, B.filter((b) => b.x.t[k] !== null).length]])), pass },
  green: { n: G.length, moat: G.filter((x) => x.v.ratio > 1.25).length, even: G.filter((x) => x.v.ratio >= 0.75 && x.v.ratio <= 1.25).length, less: G.filter((x) => x.v.ratio < 0.75).length, below: low.length,
    low: low.slice(0, 40).map((x) => [x.r.t, x.r.name, Math.round(x.v.mc), r1(x.v.ev / x.v.epv, 2), r1(x.v.ratio, 1), r1(x.v.margin), r1((100 * last(x.r.op)) / last(x.r.rev))]) },
  flags: { n: F.length, of: Object.fromEntries(FLAGS.map((k) => [k, [F.filter((f) => f.f[k] === true).length, F.filter((f) => f.f[k] !== null).length]])), dist } };
fs.writeFileSync(to, JSON.stringify(out));
console.log('ranked', M.length, 'buffett', pass.length, 'greenwald', G.length, 'flags', F.length);
