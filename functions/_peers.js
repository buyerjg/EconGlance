// How a company compares with others in its industry. Cut points are worked out in scripts/quality_lists.mjs (qlists.json, "peers")
// from the same rows as the other tests, for US companies with sales of $100 million or more. Used by functions/_dorsey.js.
import { GROUPS, groupOf } from './_industry.js';
import { has, last } from './_quality.js';

// Financial companies have no operating profit or free cash flow to compare, so they get their own groups and measures.
const MONEY = [
  ['Banks', 'banks', [[6020, 6099]]], ['Lenders', 'lenders', [[6100, 6199]]], ['Asset managers and brokers', 'asset managers and brokers', [[6200, 6299]]],
  ['Health insurers', 'health insurers', [[6324, 6324]]], ['Other insurers', 'insurers', [[6300, 6323], [6325, 6399]]]];
export const PLAIN = ['om', 'fm', 'turn', 'debt'], BANK = ['roe', 'roa', 'eqa'];
export const NAMES = { om: 'Operating profit, % of sales', fm: 'Free cash flow, % of sales', turn: 'Sales for each $1 of assets', debt: 'Debt, % of assets', roe: 'Return on equity', roa: 'Return on assets', eqa: 'Equity, % of assets' };
export const show = (k, v) => (!has(v) ? '—' : k === 'turn' ? `$${v.toFixed(2)}` : k === 'roa' ? `${v.toFixed(1)}%`.replace('-', '−') : `${Math.round(v)}%`.replace('-', '−'));

export function peerGroup(r) { // key of its group, or null
  const m = MONEY.findIndex((g) => g[2].some(([a, b]) => r.sic >= a && r.sic <= b));
  if (m >= 0) return `m${m}`;
  const i = r.fin ? null : groupOf(r.sic);
  return i === null ? null : `i${i}`;
}
export const groupName = (k) => (k[0] === 'm' ? MONEY[k.slice(1)] : GROUPS[k.slice(1)]);
export const isMoney = (k) => k[0] === 'm' && k !== 'm3';
const sum3 = (v) => { const x = v.slice(-3); return x.length === 3 && x.every(has) ? x[0] + x[1] + x[2] : null; };
const per = (a, b) => (has(a) && b > 0 ? (100 * a) / b : null);
export function peerFigures(r) { // three-year figures, so that one odd year does not decide
  const rev = sum3(r.rev), a = last(r.assets), a0 = last(r.assets, 2), cash = r.cfo.map((v, i) => (has(v) && has(r.capex[i]) ? v - r.capex[i] : null));
  const owed = has(r.ltd) || has(r.std) ? (r.ltd || 0) + (r.std || 0) : null;
  return { om: per(sum3(r.op), rev), fm: per(sum3(cash), rev), turn: a > 0 && has(last(r.rev)) ? last(r.rev) / ((a + (a0 || a)) / 2) : null, debt: per(owed, a),
    roe: last(r.eq) > 0 ? per(sum3(r.ni), sum3(r.eq)) : null, roa: per(sum3(r.ni), sum3(r.assets)), eqa: per(last(r.eq), a) };
}
// Out of ten companies in the group, how many does this one beat? Less debt is better.
export function beats(k, v, cuts) { if (!has(v) || !cuts) return null; const n = cuts.filter((c) => v >= c).length; return k === 'debt' ? 9 - cuts.filter((c) => v > c).length : n; }
