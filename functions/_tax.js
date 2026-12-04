// Federal income tax parameters from IRS Revenue Procedures 2025-32 (tax year 2026) and 2026-35 (tax year 2027).
// Brackets list the top of each band; the last band has no top.
export const TAX = {
  2026: {
    proc: 'Rev. Proc. 2025-32',
    rates: [10, 12, 22, 24, 32, 35, 37],
    single: [12400, 50400, 105700, 201775, 256225, 640600],
    mfj: [24800, 100800, 211400, 403550, 512450, 768700],
    hoh: [17700, 67450, 105700, 201750, 256200, 640600],
    std: { single: 16100, mfj: 32200, hoh: 24150 },
    cg: { single: [49450, 545500], mfj: [98900, 613700], hoh: [66200, 579600] },
  },
  2027: {
    proc: 'Rev. Proc. 2026-35',
    rates: [10, 12, 22, 24, 32, 35, 37],
    single: [12800, 52025, 109125, 208325, 264550, 661375],
    mfj: [25600, 104050, 218250, 416650, 529100, 793650],
    hoh: [18250, 69650, 109100, 208300, 264550, 661350],
    std: { single: 16600, mfj: 33200, hoh: 24925 },
    cg: { single: [51050, 563200], mfj: [102100, 633600], hoh: [68350, 598400] },
  },
};
// Net investment income tax thresholds (not indexed for inflation).
export const NIIT = { single: 200000, mfj: 250000, hoh: 200000 };
export const STATUS = { single: 'Single', mfj: 'Married filing jointly', hoh: 'Head of household' };

// IRS Uniform Lifetime Table (Treas. Reg. §1.401(a)(9)-9, in effect from 2022).
export const ULT = { 72: 27.4, 73: 26.5, 74: 25.5, 75: 24.6, 76: 23.7, 77: 22.9, 78: 22.0, 79: 21.1, 80: 20.2, 81: 19.4, 82: 18.5, 83: 17.7, 84: 16.8, 85: 16.0, 86: 15.2, 87: 14.4, 88: 13.7, 89: 12.9, 90: 12.2, 91: 11.5, 92: 10.8, 93: 10.1, 94: 9.5, 95: 8.9, 96: 8.4, 97: 7.8, 98: 7.3, 99: 6.8, 100: 6.4, 101: 6.0, 102: 5.6, 103: 5.2, 104: 4.9, 105: 4.6, 106: 4.3, 107: 4.1, 108: 3.9, 109: 3.7, 110: 3.5, 111: 3.4, 112: 3.3, 113: 3.1, 114: 3.0, 115: 2.9, 116: 2.8, 117: 2.7, 118: 2.5, 119: 2.3, 120: 2.0 };

export function incomeTax(year, status, taxable) {
  const t = TAX[year], tops = t[status];
  let tax = 0, lo = 0, marginal = t.rates[0];
  for (let i = 0; i < t.rates.length; i++) {
    const hi = i < tops.length ? tops[i] : Infinity;
    if (taxable > lo) { tax += (Math.min(taxable, hi) - lo) * t.rates[i] / 100; marginal = t.rates[i]; }
    lo = hi;
  }
  return { tax, marginal };
}
