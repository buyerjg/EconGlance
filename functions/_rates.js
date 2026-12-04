// Shared numbers for the mortgage and rates pages.
export function payment(principal, ratePct, years) {
  const r = ratePct / 100 / 12, n = years * 12;
  return r ? (principal * r) / (1 - Math.pow(1 + r, -n)) : principal / n;
}
export const usd = (v, d = 0) => '$' + (+v).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
export const pctTxt = (v, d = 2) => (v == null || !isFinite(+v) ? '—' : `${(+v).toFixed(d)}%`);
export const ptsTxt = (v) => (v == null || !isFinite(+v) ? '—' : `${v > 0 ? '+' : ''}${(+v).toFixed(2)} pts`);

// Loan amounts that get their own page (/mortgage/400000). Others redirect to the nearest one.
export const AMOUNTS = [
  ...Array.from({ length: 20 }, (_, i) => 50000 + i * 25000),   // 50k .. 525k by 25k
  ...Array.from({ length: 19 }, (_, i) => 550000 + i * 50000),  // 550k .. 1.45M by 50k
  ...Array.from({ length: 11 }, (_, i) => 1500000 + i * 100000), // 1.5M .. 2.5M by 100k
];
export function amountWords(a) {
  return a >= 1e6 ? `$${(a / 1e6).toFixed(a % 1e6 ? 2 : 0).replace(/\.?0+$/, '')} million` : `$${(a / 1000).toFixed(0)},000`;
}
export function shortAmount(a) {
  return a >= 1e6 ? `$${(a / 1e6).toFixed(2).replace(/\.?0+$/, '')}M` : `$${(a / 1000).toFixed(0)}K`;
}
// Rates to show around today's: a grid in quarter points.
export function rateGrid(current, below = 6, above = 6) {
  const c = Math.round(current * 4) / 4;
  const out = [];
  for (let i = -below; i <= above; i++) { const r = +(c + i * 0.25).toFixed(2); if (r > 0) out.push(r); }
  return out;
}
export function weekText(iso) {
  const d = new Date(iso + 'T12:00:00Z');
  return d.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
}
