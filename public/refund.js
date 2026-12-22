// Federal refund estimate, tax year 2026. Shared by the server page (worked examples) and the browser calculator.
// R: parameters from functions/tax-refund.js. x: { st, wages, withheld, other, paid, kids, tips, ot, car, s65, eitc }
export function refund(R, x) {
  const st = x.st, w = x.wages || 0, kids = Math.floor(x.kids || 0), agi = w + (x.other || 0);
  const s65 = st === 'mfj' ? x.s65 || 0 : Math.min(1, x.s65 || 0);
  const std = R.std[st] + s65 * R.age65[st];
  const cut = Math.ceil(Math.max(0, agi - R.tipPhase[st]) / 1000) * 100;
  const tips = Math.max(0, Math.min(x.tips || 0, R.tips) - cut);
  const ot = Math.max(0, Math.min(x.ot || 0, R.ot[st]) - cut);
  // Schedule 1-A Part V: the 6% reduction applies to each person's $6,000 separately.
  const senior = s65 * Math.max(0, R.senior - Math.max(0, agi - R.seniorPhase[st]) * 0.06);
  const car = Math.max(0, Math.min(x.car || 0, R.car) - Math.ceil(Math.max(0, agi - R.carPhase[st]) / 1000) * 200);
  const taxable = Math.max(0, agi - std - tips - ot - car - senior);
  let tax = 0, lo = 0, top = R.rates[0];
  for (let i = 0; i < R.rates.length; i++) {
    const hi = i < R.br[st].length ? R.br[st][i] : Infinity;
    if (taxable > lo) { tax += (Math.min(taxable, hi) - lo) * R.rates[i] / 100; top = R.rates[i]; }
    lo = hi;
  }
  const ctc = Math.max(0, kids * R.ctc - Math.ceil(Math.max(0, agi - R.ctcPhase[st]) / 1000) * 50);
  const nonref = Math.min(tax, ctc), actc = Math.min(ctc - nonref, kids * R.actc, Math.max(0, w - 2500) * 0.15);
  const E = R.eitc, k = Math.min(3, kids), es = st === 'mfj' ? 'mfj' : 'single';
  const ei = x.eitc && w > 0 ? Math.max(0, Math.round(Math.min(w * E.rate[k] / 100, E.max[k]) - Math.max(0, Math.max(w, agi) - E.th[es][k]) * E.po[k] / 100)) : 0;
  const paid = (x.withheld || 0) + (x.paid || 0), net = tax - nonref - actc - ei;
  return { agi, std, tips, ot, car, senior, taxable, tax, top, child: nonref + actc, ei, paid, net, balance: paid - net };
}
