// Take-home pay estimate, tax year 2026. Shared by the server pages and the browser calculator.
// Brackets: [[from, rate%], ...] on taxable income. sd = standard deduction [single, joint].
// pe = personal exemption [self, spouse, dependent] (deduction) unless pecredit, in which case they are tax credits.
// Sources: Tax Foundation "State Individual Income Tax Rates and Brackets, 2026" (law as of Feb 11, 2026), updated for
// cuts enacted later in 2026 and retroactive to Jan 1: Arkansas (3.7% top), Georgia (4.99%, $15,000/$30,000),
// South Carolina (H.4216: 1.99%/5.21%, SCIAD), Utah (4.45%), West Virginia (all rates cut 5%).
export const STATE_TAX = {
  AL: { s: [[0, 2], [500, 4], [3000, 5]], m: [[0, 2], [1000, 4], [6000, 5]], sd: [3000, 8500], pe: [1500, 3000, 1000], fedDeduct: true, local: true },
  AK: { none: true },
  AZ: { s: [[0, 2.5]], m: [[0, 2.5]], sd: [8350, 16700], pe: [0, 0, 100], depCredit: true },
  AR: { s: [[0, 2], [4600, 3.7]], m: [[0, 2], [4600, 3.7]], sd: [2470, 4940], pe: [29, 29, 29], pecredit: true },
  CA: { s: [[0, 1], [11079, 2], [26264, 4], [41452, 6], [57542, 8], [72724, 9.3], [371479, 10.3], [445771, 11.3], [742953, 12.3], [1000000, 13.3]], m: [[0, 1], [22158, 2], [52528, 4], [82904, 6], [115084, 8], [145448, 9.3], [742958, 10.3], [891542, 11.3], [1000000, 12.3], [1485906, 13.3]], sd: [5540, 11080], pe: [153, 153, 153], pecredit: true },
  CO: { s: [[0, 4.4]], m: [[0, 4.4]], sd: [16100, 32200], pe: [0, 0, 0] },
  CT: { s: [[0, 2], [10000, 4.5], [50000, 5.5], [100000, 6], [200000, 6.5], [250000, 6.9], [500000, 6.99]], m: [[0, 2], [20000, 4.5], [100000, 5.5], [200000, 6], [400000, 6.5], [500000, 6.9], [1000000, 6.99]], sd: [0, 0], pe: [15000, 9000, 0], ctPhase: true },
  DE: { s: [[0, 0], [2000, 2.2], [5000, 3.9], [10000, 4.8], [20000, 5.2], [25000, 5.55], [60000, 6.6]], m: [[0, 0], [2000, 2.2], [5000, 3.9], [10000, 4.8], [20000, 5.2], [25000, 5.55], [60000, 6.6]], sd: [3250, 6500], pe: [110, 110, 110], pecredit: true },
  DC: { s: [[0, 4], [10000, 6], [40000, 6.5], [60000, 8.5], [250000, 9.25], [500000, 9.75], [1000000, 10.75]], m: [[0, 4], [10000, 6], [40000, 6.5], [60000, 8.5], [250000, 9.25], [500000, 9.75], [1000000, 10.75]], sd: [16100, 32200], pe: [0, 0, 0] },
  FL: { none: true },
  GA: { s: [[0, 4.99]], m: [[0, 4.99]], sd: [15000, 30000], pe: [0, 0, 5000] },
  HI: { s: [[0, 1.4], [9600, 3.2], [14400, 5.5], [19200, 6.4], [24000, 6.8], [36000, 7.2], [48000, 7.6], [125000, 7.9], [175000, 8.25], [225000, 9], [275000, 10], [325000, 11]], m: [[0, 1.4], [19200, 3.2], [28800, 5.5], [38400, 6.4], [48000, 6.8], [72000, 7.2], [96000, 7.6], [250000, 7.9], [350000, 8.25], [450000, 9], [550000, 10], [650000, 11]], sd: [4400, 8800], pe: [1144, 1144, 1144] },
  ID: { s: [[0, 0], [4811, 5.3]], m: [[0, 0], [9622, 5.3]], sd: [16100, 32200], pe: [0, 0, 0] },
  IL: { s: [[0, 4.95]], m: [[0, 4.95]], sd: [0, 0], pe: [2925, 2925, 2925] },
  IN: { s: [[0, 2.95]], m: [[0, 2.95]], sd: [0, 0], pe: [1000, 1000, 1000], local: true },
  IA: { s: [[0, 3.8]], m: [[0, 3.8]], sd: [16100, 32200], pe: [40, 40, 40], pecredit: true, local: true },
  KS: { s: [[0, 5.2], [23000, 5.58]], m: [[0, 5.2], [46000, 5.58]], sd: [3605, 8240], pe: [9160, 9160, 2320] },
  KY: { s: [[0, 3.5]], m: [[0, 3.5]], sd: [3360, 3360], pe: [0, 0, 0], local: true },
  LA: { s: [[0, 3]], m: [[0, 3]], sd: [12875, 25750], pe: [0, 0, 0] },
  ME: { s: [[0, 5.8], [27399, 6.75], [64849, 7.15]], m: [[0, 5.8], [54849, 6.75], [129749, 7.15]], sd: [8350, 16700], pe: [5300, 5300, 0] },
  MD: { s: [[0, 2], [1000, 3], [2000, 4], [3000, 4.75], [100000, 5], [125000, 5.25], [150000, 5.5], [250000, 5.75], [500000, 6.25], [1000000, 6.5]], m: [[0, 2], [1000, 3], [2000, 4], [3000, 4.75], [150000, 5], [175000, 5.25], [225000, 5.5], [300000, 5.75], [600000, 6.25], [1200000, 6.5]], sd: [3350, 6700], pe: [3200, 3200, 3200], local: true },
  MA: { s: [[0, 5], [1083150, 9]], m: [[0, 5], [1083150, 9]], sd: [0, 0], pe: [4400, 4400, 1000] },
  MI: { s: [[0, 4.25]], m: [[0, 4.25]], sd: [0, 0], pe: [5900, 5900, 5900], local: true },
  MN: { s: [[0, 5.35], [33310, 6.8], [109430, 7.85], [203150, 9.85]], m: [[0, 5.35], [48700, 6.8], [193480, 7.85], [337930, 9.85]], sd: [15300, 30600], pe: [0, 0, 5300] },
  MS: { s: [[0, 0], [10000, 4]], m: [[0, 0], [10000, 4]], sd: [2300, 4600], pe: [6000, 6000, 1500] },
  MO: { s: [[0, 0], [1348, 2], [2696, 2.5], [4044, 3], [5392, 3.5], [6740, 4], [8088, 4.5], [9436, 4.7]], m: [[0, 0], [1348, 2], [2696, 2.5], [4044, 3], [5392, 3.5], [6740, 4], [8088, 4.5], [9436, 4.7]], sd: [16100, 32200], pe: [0, 0, 0], local: true },
  MT: { s: [[0, 4.7], [47500, 5.65]], m: [[0, 4.7], [95000, 5.65]], sd: [16100, 32200], pe: [0, 0, 0] },
  NE: { s: [[0, 2.46], [4130, 3.51], [24760, 4.55]], m: [[0, 2.46], [8250, 3.51], [49530, 4.55]], sd: [8850, 17700], pe: [176, 176, 176], pecredit: true },
  NV: { none: true },
  NH: { none: true },
  NJ: { s: [[0, 1.4], [20000, 1.75], [35000, 3.5], [40000, 5.53], [75000, 6.37], [500000, 8.97], [1000000, 10.75]], m: [[0, 1.4], [20000, 1.75], [50000, 2.45], [70000, 3.5], [80000, 5.53], [150000, 6.37], [500000, 8.97], [1000000, 10.75]], sd: [0, 0], pe: [1000, 1000, 1500] },
  NM: { s: [[0, 1.5], [5500, 3.2], [16500, 4.3], [33500, 4.7], [66500, 4.9], [210000, 5.9]], m: [[0, 1.5], [8000, 3.2], [25000, 4.3], [50000, 4.7], [100000, 4.9], [315000, 5.9]], sd: [16100, 32200], pe: [0, 0, 4000] },
  NY: { s: [[0, 3.9], [8500, 4.4], [11700, 5.15], [13900, 5.4], [80650, 5.9], [215400, 6.85], [1077550, 9.65], [5000000, 10.3], [25000000, 10.9]], m: [[0, 3.9], [17150, 4.4], [23600, 5.15], [27900, 5.4], [161550, 5.9], [323200, 6.85], [2155350, 9.65], [5000000, 10.3], [25000000, 10.9]], sd: [8000, 16050], pe: [0, 0, 1000], local: true },
  NC: { s: [[0, 3.99]], m: [[0, 3.99]], sd: [12750, 25500], pe: [0, 0, 0] },
  ND: { s: [[0, 0], [48475, 1.95], [244825, 2.5]], m: [[0, 0], [80975, 1.95], [298075, 2.5]], sd: [16100, 32200], pe: [0, 0, 0] },
  OH: { s: [[0, 0], [26050, 2.75]], m: [[0, 0], [26050, 2.75]], sd: [0, 0], pe: [2400, 2400, 2400], local: true },
  OK: { s: [[0, 0], [3750, 2.5], [4900, 3.5], [7200, 4.5]], m: [[0, 0], [7500, 2.5], [9800, 3.5], [14400, 4.5]], sd: [6350, 12700], pe: [1000, 1000, 1000] },
  OR: { s: [[0, 4.75], [4550, 6.75], [11400, 8.75], [125000, 9.9]], m: [[0, 4.75], [9100, 6.75], [22800, 8.75], [250000, 9.9]], sd: [2910, 5820], pe: [256, 256, 256], pecredit: true, local: true },
  PA: { s: [[0, 3.07]], m: [[0, 3.07]], sd: [0, 0], pe: [0, 0, 0], taxes401k: true, local: true },
  RI: { s: [[0, 3.75], [82050, 4.75], [186450, 5.99]], m: [[0, 3.75], [82050, 4.75], [186450, 5.99]], sd: [11200, 22400], pe: [5250, 5250, 5250] },
  SC: { s: [[0, 1.99], [30000, 5.21]], m: [[0, 1.99], [30000, 5.21]], sd: [15000, 30000], pe: [0, 0, 0], sciad: true },
  SD: { none: true },
  TN: { none: true },
  TX: { none: true },
  UT: { s: [[0, 4.45]], m: [[0, 4.45]], sd: [0, 0], pe: [0, 0, 0], utCredit: true },
  VT: { s: [[0, 3.35], [49400, 6.6], [119700, 7.6], [249700, 8.75]], m: [[0, 3.35], [82500, 6.6], [199450, 7.6], [304000, 8.75]], sd: [7650, 15300], pe: [5300, 5300, 5300] },
  VA: { s: [[0, 2], [3000, 3], [5000, 5], [17000, 5.75]], m: [[0, 2], [3000, 3], [5000, 5], [17000, 5.75]], sd: [8750, 17500], pe: [930, 930, 930] },
  WA: { none: true },
  WV: { s: [[0, 2.11], [10000, 2.81], [25000, 3.16], [40000, 4.22], [60000, 4.58]], m: [[0, 2.11], [10000, 2.81], [25000, 3.16], [40000, 4.22], [60000, 4.58]], sd: [0, 0], pe: [2000, 2000, 2000] },
  WI: { s: [[0, 3.5], [15110, 4.4], [51950, 5.3], [332720, 7.65]], m: [[0, 3.5], [20150, 4.4], [69260, 5.3], [443630, 7.65]], sd: [13960, 25840], pe: [700, 700, 700] },
  WY: { none: true },
};

// Federal, tax year 2026 (IRS Rev. Proc. 2025-32; SSA wage base).
export const FED = {
  single: [[0, 10], [12400, 12], [50400, 22], [105700, 24], [201775, 32], [256225, 35], [640600, 37]],
  mfj: [[0, 10], [24800, 12], [100800, 22], [211400, 24], [403550, 32], [512450, 35], [768700, 37]],
  sd: { single: 16100, mfj: 32200 },
  ctc: 2200, ctcPhase: { single: 200000, mfj: 400000 },
  ssRate: 6.2, ssBase: 184500, medRate: 1.45, addMed: 0.9, addMedAt: { single: 200000, mfj: 250000 },
};
export const PERIODS = { 52: 'week', 26: 'two weeks', 24: 'half month', 12: 'month', 1: 'year' };

function bracketTax(br, x) {
  let t = 0;
  for (let i = 0; i < br.length; i++) {
    const lo = br[i][0], hi = i + 1 < br.length ? br[i + 1][0] : Infinity;
    if (x > lo) t += (Math.min(x, hi) - lo) * br[i][1] / 100;
  }
  return t;
}
const topRate = (br, x) => br.reduce((r, [lo, rate]) => (x > lo ? rate : r), 0);

// o: { state, salary, status: 'single'|'mfj', kids, k401 (annual $), health (annual pre-tax $), local (%) }
export function takeHome(o) {
  const st = o.status === 'mfj' ? 'mfj' : 'single', j = st === 'mfj' ? 1 : 0;
  const gross = Math.max(0, +o.salary || 0), k = Math.min(Math.max(0, +o.k401 || 0), gross), h = Math.max(0, +o.health || 0);
  const kids = Math.max(0, Math.floor(+o.kids || 0));
  // Federal income tax
  const fedWages = Math.max(0, gross - k - h);
  const fedTaxable = Math.max(0, fedWages - FED.sd[st]);
  let fed = bracketTax(FED[st], fedTaxable);
  const ctc = Math.max(0, kids * FED.ctc - Math.ceil(Math.max(0, fedWages - FED.ctcPhase[st]) / 1000) * 50);
  fed = Math.max(0, fed - ctc);
  // FICA (health premiums under a cafeteria plan are exempt; 401(k) deferrals are not)
  const ficaWages = Math.max(0, gross - h);
  const ss = Math.min(ficaWages, FED.ssBase) * FED.ssRate / 100;
  const med = ficaWages * FED.medRate / 100 + Math.max(0, ficaWages - FED.addMedAt[st]) * FED.addMed / 100;
  // State income tax
  const s = STATE_TAX[o.state] || { none: true };
  let state = 0, stateTop = 0;
  if (!s.none) {
    const wages = Math.max(0, gross - h - (s.taxes401k ? 0 : k));
    let ded = s.sd[j];
    if (s.sciad) { const [lo, span] = st === 'mfj' ? [80000, 110000] : [40000, 55000]; ded = Math.max(0, ded * (1 - Math.max(0, wages - lo) / span)); }
    let pe = s.pe[0] + (j ? s.pe[1] : 0);
    if (s.ctPhase) { const start = j ? 48000 : 30000; pe = Math.max(0, pe - Math.ceil(Math.max(0, wages - start) / 1000) * 1000); }
    const dep = kids * s.pe[2];
    if (s.fedDeduct) ded += fed;
    let taxable = Math.max(0, wages - ded - (s.pecredit || s.depCredit ? 0 : pe + dep));
    state = bracketTax(s[j ? 'm' : 's'], taxable);
    if (s.pecredit) state -= pe + dep;
    if (s.depCredit) state -= dep;
    if (s.utCredit) { const base = 0.06 * (FED.sd[st] + kids * 2111); const phase = Math.max(0, wages - (j ? 36426 : 18213)) * 0.013; state -= Math.max(0, base - phase); }
    state = Math.max(0, state);
    stateTop = topRate(s[j ? 'm' : 's'], taxable);
  }
  const local = Math.max(0, gross - k - h) * Math.max(0, +o.local || 0) / 100;
  const taxes = fed + ss + med + state + local;
  return {
    gross, k401: k, health: h, fed, ss, med, state, local, taxes,
    net: gross - k - h - taxes,
    fedTop: topRate(FED[st], fedTaxable), stateTop, effective: gross ? (100 * taxes) / gross : 0,
    hasLocal: !!s.local, noTax: !!s.none,
  };
}
