// The turnaround test: a company that used to make money and has lost it for two years or more (Ta-chan, cyclical value stocks).
// Pure functions, shared by functions/_turnaround.js and scripts/quality_lists.mjs. Figures in $ millions, oldest year first.
import { has, last, capOf, yearsOf } from './_quality.js';
import { groupOf } from './_industry.js';

export const LIMIT = { years: 2, sales: 100, ps: 0.5, shares: 5 };
export function turn(r) {
  const ni = r.ni.map((v) => (has(v) ? v : null)), ys = yearsOf(r), n = ni.length;
  let run = 0;
  while (run < n && ni[n - 1 - run] !== null && ni[n - 1 - run] <= 0) run++;
  const before = ni.slice(0, n - run).filter((v) => v !== null), won = before.filter((v) => v > 0).length;
  const best = Math.max(...ni.map((v) => v ?? -Infinity)), top = Math.max(...r.rev.map((v) => v ?? -Infinity));
  const mc = capOf(r), sales = last(r.rev), cfo = last(r.cfo), cash = (r.cash || 0) + (r.secs || 0), eq = last(r.eq), assets = last(r.assets);
  const more = r.sh0 > 0 && r.sh > 0 && r.sh / r.sh0 < 1.8 && r.sh / r.sh0 > 0.55 ? 100 * (r.sh / r.sh0 - 1) : null; // outside that range it is a split we have missed
  const x = {
    run, before: before.length, won, lost: ys.filter((_, i) => ni[i] !== null && ni[i] <= 0), made: ys.filter((_, i) => ni[i] > 0), now: ni[n - 1], prev: ni[n - 2] ?? null, best: best > 0 ? best : null, bestY: ys[ni.indexOf(best)], top, topY: ys[r.rev.indexOf(top)],
    mc, sales, ps: mc && sales > 0 ? mc / sales : null, cfo, cash, left: has(cfo) && cfo < 0 && (has(r.cash) || has(r.secs)) ? cash / -cfo : null, more, eqr: has(eq) && assets > 0 ? (100 * eq) / assets : null, g: groupOf(r.sic),
  };
  // A good year for the owners: the best operating profit of the past ten years, after today's interest bill and 21% tax. Net profit would count one-time tax gains.
  const op = r.op.map((v) => (has(v) ? v : -Infinity)), bestOp = Math.max(...op), interest = has(last(r.int)) ? last(r.int) : (r.ltd || 0) + (r.std || 0) < 0.02 * assets ? 0 : null;
  x.bestOp = bestOp > 0 ? bestOp : null; x.opY = ys[r.op.indexOf(bestOp)]; x.interest = interest;
  x.good = x.bestOp !== null && interest !== null ? 0.79 * (bestOp - interest) : null;
  x.multiple = mc && x.good > 0 ? mc / x.good : null;
  x.target = x.good > 0 && r.sh > 0 ? (5 * x.good) / r.sh : null; // where he would think about selling: five times the profit of the best year
  x.t = {
    earner: x.before >= 3 ? won >= x.before / 2 : null, loss: run >= LIMIT.years, price: x.ps === null ? null : x.ps <= LIMIT.ps,
    cash: has(cfo) ? cfo > 0 : null, shares: more === null ? null : more <= LIMIT.shares,
  };
  x.fits = !r.fin && sales >= LIMIT.sales && Object.values(x.t).every((v) => v === true);
  return x;
}
// His two other lists, as written: cheap for what it owns, and cheap for what it earns.
export function cheapFor(r) {
  const mc = capOf(r), eq = last(r.eq), a = last(r.assets), ni = last(r.ni), op = last(r.op), s = last(r.rev);
  if (r.fin || r.reit || !mc || !(a > 0) || !has(eq)) return null;
  const pb = eq > 0 ? mc / eq : null, pe = ni > 0 ? mc / ni : null, om = has(op) && s > 0 ? (100 * op) / s : null, roa = has(ni) ? (100 * ni) / a : null;
  return { mc, pb, pe, om, roa, eqr: (100 * eq) / a, assets: pb !== null && pb <= 0.5 && eq / a >= 0.6, earns: om >= 10 && pe !== null && pe <= 10 && pb !== null && pb <= 1.5 && roa >= 7 };
}
