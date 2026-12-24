// The capital cycle check: is money rushing into a company or leaving it? (Marathon Asset Management; Capital Returns, edited by Edward Chancellor.)
// Pure functions, shared by functions/_capcycle.js and scripts/quality_lists.mjs. Figures in $ millions, oldest year first.
import { has, last } from './_quality.js';
import { groupOf } from './_industry.js';

export const LIMIT = { fast: 1.25, even: 1.1, more: 3, fewer: -1 }; // assets against sales over three years; shares in a year, percent
export function cycle(r) {
  const at = (v, k) => (v && v.length > k ? v[v.length - 1 - k] : null), a1 = at(r.assets, 0), a0 = at(r.assets, 3), s1 = at(r.rev, 0), s0 = at(r.rev, 3), pos = (v) => has(v) && v > 0;
  const grow = (x, y) => (pos(x) && pos(y) ? 100 * (y / x - 1) : null), ag = grow(a0, a1), sg3 = grow(s0, s1), over = ag !== null && sg3 !== null ? (1 + ag / 100) / (1 + sg3 / 100) : null;
  const more = r.sh0 > 0 && r.sh > 0 && r.sh / r.sh0 < 1.8 && r.sh / r.sh0 > 0.55 ? 100 * (r.sh / r.sh0 - 1) : null; // outside that range it is a split we have missed
  const wear = r.da.map((d, i) => (pos(d) && has(r.capex[i]) ? Math.abs(r.capex[i]) / d : null)), past = wear.slice(0, -1).filter((v) => v !== null).sort((x, y) => x - y), mid = past.length >= 4 ? past[past.length >> 1] : null; // the middle year: one bad tag cannot move it
  const deals = (r.deals || []).filter(has).reduce((a, v) => a + Math.max(0, v), 0), roa = (k) => (pos(at(r.assets, k)) && has(at(r.op, k)) ? (100 * at(r.op, k)) / at(r.assets, k) : null);
  const type = r.fin || over === null || more === null ? null : over >= LIMIT.fast ? (more > LIMIT.more ? 'in' : 'build') : over <= LIMIT.even && more <= LIMIT.fewer ? 'out' : 'mid';
  return { ag, sg: sg3, over, more, type, wear: last(wear) !== null && last(wear) < 8 ? last(wear) : null, wasWear: mid !== null && mid < 8 ? mid : null, dealShare: pos(a1) && deals > 0 ? (100 * deals) / a1 : null, roa1: roa(0), roa0: roa(3), g: groupOf(r.sic) };
}
// What each industry in GROUPS (functions/_industry.js) spends on buildings and equipment: [% of sales in fiscal 2025, average 2010 to 2024, three-year growth of assets %, of sales %, companies]; the page shows the first two.
// All SEC filers with sales of $100 million or more (scripts/lab/capcycle.py, December 2026). null = fewer than eight companies, or drilling costs reported under other names.
export const YEAR = 2025;
export const SPEND = [[3.4, 4.1, 1, 3, 12], null, null, [7.7, 11.8, 17, 24, 23], [8.2, 6.9, 32, 11, 18], [1.3, 1.2, 20, 16, 48], [3.3, 3.3, 6, 6, 60], [3.0, 3.6, -3, 2, 27], [4.6, 3.3, 6, -19, 9], [2.4, 2.8, 18, -6, 45], [5.6, 5.2, 17, 2, 18], [9.8, 7.7, -4, 6, 49], [4.7, 4.1, 14, 11, 132], [7.2, 5.9, 0, -13, 70], [7.0, 7.4, 16, -24, 11], [3.0, 3.9, -4, -7, 15], [8.4, 8.8, 20, 2, 30], [2.8, 2.7, 11, 5, 35], [3.3, 3.4, 21, 11, 72], [2.8, 3.5, 14, 9, 56], [9.0, 11.6, 47, 55, 67], [3.0, 3.7, 2, 15, 96], [4.8, 4.6, 16, 14, 48], [2.9, 2.6, 19, 25, 26], [2.6, 2.3, 12, 26, 9], [4.0, 4.6, 9, 20, 71], [6.5, 8.2, 11, -4, 35], [21.0, 26.6, 12, 61, 22], [6.8, 8.6, 9, 17, 18], null, [15.7, 14.1, 1, 0, 26], [35.9, 26.0, 19, 2, 78], null, [0.6, 0.7, 24, 18, 71], [6.3, 6.2, 14, 27, 43], [5.4, 2.9, 31, 16, 138], [6.6, 6.8, 3, 31, 45], [19.7, 7.4, 48, 39, 258], [2.4, 3.2, 20, 31, 153], [14.8, 12.7, 11, 3, 15], [4.9, 4.6, 8, 26, 52], [3.1, 5.0, 13, 44, 20]];
export const ratio = (i) => (SPEND[i] ? SPEND[i][0] / SPEND[i][1] : null);
