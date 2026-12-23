import { rpc } from './_lib.js';
import { GRAHAM_MARKET, earningsYield } from './_graham_market.js';
// "Investor playbooks": indicators well-known investors have said they watch, computed from official data.
// Values are for the period they describe (not as first published), so past readings can differ slightly
// from what was known on that day.

const DAY = 86400000;
const toT = (d) => new Date(String(d).slice(0, 10) + 'T00:00:00Z').getTime();
export const isoDate = (t) => new Date(t).toISOString().slice(0, 10);
export const addMonths = (d, m) => { const x = new Date(toT(d)); x.setUTCMonth(x.getUTCMonth() + m); return isoDate(x.getTime()); };

// obs: { SERIES: [[date, value], ...] } sorted by date
export function makeData(obs) {
  const S = {};
  // Monthly/quarterly/annual series are dated at the start of their period; treat a value as known
  // from the end of its period so past comparisons don't use data from later in that period.
  for (const [k, pts] of Object.entries(obs || {})) {
    let shift = 0;
    if (pts.length > 1 && pts.every(([d]) => String(d).endsWith('-01'))) {
      const gaps = pts.slice(1).map(([d], i) => (toT(d) - toT(pts[i][0])) / DAY).sort((a, b) => a - b);
      const g = gaps[gaps.length >> 1];
      shift = g > 300 ? 12 : g > 80 ? 3 : 1;
    }
    S[k] = pts.map(([d, v]) => [toT(shift ? addMonths(d, shift) : d) - (shift ? DAY : 0), +v, d]);
  }
  const at = (id, date) => {
    const pts = S[id]; if (!pts || !pts.length) return null;
    const t = toT(date);
    let lo = 0, hi = pts.length - 1, ans = -1;
    while (lo <= hi) { const mid = (lo + hi) >> 1; if (pts[mid][0] <= t) { ans = mid; lo = mid + 1; } else hi = mid - 1; }
    return ans < 0 ? null : { t: pts[ans][0], v: pts[ans][1], d: pts[ans][2] };
  };
  const prior = (id, date, months) => { const p = at(id, date); return p ? at(id, addMonths(isoDate(p.t), -months)) : null; };
  const yoy = (id, date) => { const p = at(id, date), q = prior(id, date, 12); return p && q && q.v ? { v: (p.v / q.v - 1) * 100, d: p.d } : null; };
  const chg = (id, date, months) => { const p = at(id, date), q = prior(id, date, months); return p && q ? { v: p.v - q.v, d: p.d } : null; };
  const pctChg = (id, date, months) => { const p = at(id, date), q = prior(id, date, months); return p && q && q.v ? { v: (p.v / q.v - 1) * 100, d: p.d } : null; };
  const high = (id, date, months) => {
    const p = at(id, date); if (!p) return null;
    const from = toT(addMonths(isoDate(p.t), -months));
    return Math.max(...S[id].filter(([t]) => t >= from && t <= p.t).map(([, v]) => v));
  };
  const latest = (id) => { const pts = S[id]; return pts && pts.length ? pts[pts.length - 1][2] : null; };
  // Total of the last twelve monthly values known at a date.
  const sum12 = (id, date) => {
    const pts = S[id], p = at(id, date); if (!p) return null;
    const i = pts.findIndex(([t]) => t === p.t);
    return i < 11 ? null : { t: p.t, d: p.d, v: pts.slice(i - 11, i + 1).reduce((a, x) => a + x[1], 0) };
  };
  return { S, at, yoy, chg, pctChg, high, latest, sum12 };
}

const f2 = (v) => (v == null ? '—' : (+v).toFixed(2));
const f1 = (v) => (v == null ? '—' : (+v).toFixed(1));
const sg = (v, d = 2) => (v == null ? '—' : (v > 0 ? '+' : '') + (+v).toFixed(d));
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const monthLabel = (d) => { if (!d) return ''; const [y, m] = d.split('-').map(Number); return `${MON[m - 1]} ${y}`; };
export const quarterLabel = (d) => { if (!d) return ''; const [y, m] = d.split('-').map(Number); return `Q${Math.floor((m - 1) / 3) + 1} ${y}`; };

// trend of a price index: near its 12-month high and rising, falling, or in between
function trend(D, id, date) {
  const p = D.at(id, date), h = D.high(id, date, 12), c = D.pctChg(id, date, 3);
  if (!p || h == null || !c) return null;
  const off = (p.v / h - 1) * 100;
  if (off > -2 && c.v > 0) return { label: 'Near 12-month high', tone: 'on', text: `${sg(c.v, 1)}% in 3 months`, d: p.d };
  if (c.v < -2) return { label: 'Falling', tone: 'off', text: `${sg(c.v, 1)}% in 3 months`, d: p.d };
  return { label: 'Mixed', tone: 'neutral', text: `${sg(c.v, 1)}% in 3 months, ${f1(Math.abs(off))}% below 12-month high`, d: p.d };
}

export const PLAYBOOKS = {
  'graham-market-check': GRAHAM_MARKET,
  'druckenmiller-checklist': {
    investor: 'Stanley Druckenmiller',
    title: 'The Druckenmiller checklist',
    seoTitle: 'Druckenmiller indicators: the macro checklist he watches, today vs. January 2026',
    blurb: 'The macro signals Stanley Druckenmiller has described watching — Fed policy against growth, commodities and copper, credit, the economy — with today’s readings from official data.',
    defaultVs: '2026-01-15',
    source: { url: 'https://www.youtube.com/watch?v=6r3D-CMJkuI', label: 'Watch the November 2026 interview on YouTube' },
    portfolio: 'duquesne-family-office',
    article: 'how-stan-druckenmiller-reads-markets',
    series: ['WALCL', 'WTREGEN', 'RRPONTSYD', 'GDP', 'DFF', 'DFEDTARU', 'PPIACO', 'WPU102502', 'GZSPREAD', 'DRTSCILM', 'NFCICREDIT', 'STLFSI4', 'A191RL1Q225SBEA', 'UNRATE', 'PCEPILFE', 'DTWEXBGS', 'DGS10', 'DCOILWTICO', 'M2SL', 'DEXJPUS', 'DEXKOUS'],
    intro: [
      'In a public conversation in November 2026, Druckenmiller compared the conditions he saw in January 2026 with those at the time. In January, he said, policy looked very loose: the federal funds rate was about 3.5% while nominal growth was around 6%, with more rate cuts expected. Commodities, copper included, were breaking out, market breadth was making new highs and credit spreads were tight, so a recession within a year looked very unlikely to him.',
      'By November he described almost all of that as reversed: the Fed tightening rather than cutting, commodities and copper rolling over, breadth peaking months before the indexes, credit spreads widening and defensive stocks leading cyclicals. With less clarity than at almost any time in his career, he said he had stepped back from big positions.',
      'In earlier interviews (late 2024 and January 2026) he added more rules of thumb: a rising dollar, rising interest rates and rising oil together have historically spelled trouble; the 10-year yield can drift toward nominal GDP growth if inflation returns; and fast money-supply growth was his early warning of the 2021 inflation. In 2026 he also held large positions in Japan and Korea.',
      'This page tracks the signals from that list that can be measured with free official data, so you can compare any two dates yourself.',
    ],
    notTracked: ['Stock market breadth (the advance-decline line) — needs daily prices for every listed stock', 'Cyclical vs. defensive stock performance — needs daily sector prices', 'High-yield (junk) bond spreads — licensed index data'],
    items: [
      { key: 'policy', label: 'Monetary policy: nominal growth minus the Fed funds rate', series: ['GDP', 'DFF'], why: 'When the economy grows much faster in dollar terms than the policy rate, money is loose.',
        calc: (D, date) => { const g = D.yoy('GDP', date), r = D.at('DFF', date); if (!g || !r) return null; const gap = g.v - r.v;
          return { value: `${sg(gap)} pts`, text: `Nominal GDP ${f1(g.v)}% y/y vs. Fed funds ${f2(r.v)}%`, label: gap >= 1 ? 'Loose' : gap <= -0.5 ? 'Tight' : 'Neutral', tone: gap >= 1 ? 'on' : gap <= -0.5 ? 'off' : 'neutral', d: g.d }; } },
      { key: 'liq', label: 'Fed net liquidity (balance sheet minus Treasury cash and reverse repos, 3-month change)', series: ['WALCL', 'WTREGEN', 'RRPONTSYD'], why: '“It’s liquidity that moves markets.” Money the Fed has put into the system that is not parked at the Treasury or in its reverse-repo facility.',
        calc: (D, date) => { const n = netLiq(D, date); if (!n) return null; const p = netLiq(D, addMonths(isoDate(n.t), -3)); if (!p) return null; const c = n.v - p.v;
          return { value: `$${f2(n.v)}T`, text: `${c >= 0 ? '+' : '−'}$${Math.round(Math.abs(c) * 1000)}B in 3 months`, label: c > 0.1 ? 'Rising' : c < -0.1 ? 'Draining' : 'Flat', tone: c > 0.1 ? 'on' : c < -0.1 ? 'off' : 'neutral', d: n.d }; } },
      { key: 'fed', label: 'Fed direction (target rate, last 6 months)', series: ['DFEDTARU'], why: 'Cutting supports markets; hiking drains liquidity.',
        calc: (D, date) => { const p = D.at('DFEDTARU', date), c = D.chg('DFEDTARU', date, 6); if (!p || !c) return null;
          return { value: `${f2(p.v)}%`, text: `${sg(c.v)} pts in 6 months`, label: c.v < 0 ? 'Cutting' : c.v > 0 ? 'Hiking' : 'On hold', tone: c.v < 0 ? 'on' : c.v > 0 ? 'off' : 'neutral', d: p.d }; } },
      { key: 'commod', label: 'Commodity prices (producer price index)', series: ['PPIACO'], why: 'Breakouts in raw materials signal strong demand. Monthly producer prices can lag market prices.',
        calc: (D, date) => { const t = trend(D, 'PPIACO', date); return t && { ...t, value: t.label }; } },
      { key: 'copper', label: 'Copper prices (copper & brass mill shapes PPI)', series: ['WPU102502'], why: 'Copper is a classic read on global industrial demand. Monthly producer prices can lag futures prices.',
        calc: (D, date) => { const t = trend(D, 'WPU102502', date); return t && { ...t, value: t.label }; } },
      { key: 'spread', label: 'Corporate bond credit spread (Federal Reserve GZ spread)', series: ['GZSPREAD'], why: 'The extra yield investors demand to lend to companies over Treasuries; he cited widening spreads as a warning.',
        calc: (D, date) => { const p = D.at('GZSPREAD', date), c = D.chg('GZSPREAD', date, 3); if (!p || !c) return null;
          return { value: `${f2(p.v)} pts`, text: `${sg(c.v)} in 3 months · ${monthLabel(p.d)}`, label: c.v > 0.1 ? 'Widening' : c.v < -0.1 ? 'Narrowing' : 'Stable', tone: c.v > 0.1 ? 'off' : c.v < -0.1 ? 'on' : 'neutral', d: p.d }; } },
      { key: 'banks', label: 'Banks tightening business-loan standards (Fed survey)', series: ['DRTSCILM'], why: 'Net share of banks making it harder for companies to borrow; above zero means tightening.',
        calc: (D, date) => { const p = D.at('DRTSCILM', date); if (!p) return null;
          return { value: `${sg(p.v, 1)}%`, text: quarterLabel(p.d), label: p.v > 10 ? 'Tightening' : p.v < 0 ? 'Easing' : 'Little change', tone: p.v > 10 ? 'off' : p.v < 0 ? 'on' : 'neutral', d: p.d }; } },
      { key: 'credit', label: 'Credit conditions (Chicago Fed credit subindex)', series: ['NFCICREDIT'], why: 'Tightening credit tends to come before slower growth; below zero means looser than average.',
        calc: (D, date) => { const p = D.at('NFCICREDIT', date), c = D.chg('NFCICREDIT', date, 3); if (!p || !c) return null;
          return { value: f2(p.v), text: `${sg(c.v)} in 3 months`, label: c.v > 0.02 ? 'Tightening' : c.v < -0.02 ? 'Easing' : 'Stable', tone: c.v > 0.02 ? 'off' : c.v < -0.02 ? 'on' : 'neutral', d: p.d }; } },
      { key: 'stress', label: 'Financial stress (St. Louis Fed index)', series: ['STLFSI4'], why: 'Zero is normal; above zero means more stress than usual.',
        calc: (D, date) => { const p = D.at('STLFSI4', date); if (!p) return null;
          return { value: f2(p.v), text: p.v < 0 ? 'Below-average stress' : 'Above-average stress', label: p.v < -0.5 ? 'Calm' : p.v > 0.5 ? 'Elevated' : 'Normal', tone: p.v < -0.5 ? 'on' : p.v > 0.5 ? 'off' : 'neutral', d: p.d }; } },
      { key: 'gdp', label: 'Economy: real GDP growth (annualized)', series: ['A191RL1Q225SBEA'], why: 'He called the economy strong in both January and November.',
        calc: (D, date) => { const p = D.at('A191RL1Q225SBEA', date); if (!p) return null;
          return { value: `${f1(p.v)}%`, text: quarterLabel(p.d), label: p.v >= 2 ? 'Strong' : p.v < 1 ? 'Weak' : 'Moderate', tone: p.v >= 2 ? 'on' : p.v < 1 ? 'off' : 'neutral', d: p.d }; } },
      { key: 'jobs', label: 'Unemployment rate (3-month change)', series: ['UNRATE'], why: 'A rising jobless rate is an early recession warning.',
        calc: (D, date) => { const p = D.at('UNRATE', date), c = D.chg('UNRATE', date, 3); if (!p || !c) return null;
          return { value: `${f1(p.v)}%`, text: `${sg(c.v, 1)} pts in 3 months`, label: c.v >= 0.3 ? 'Rising' : c.v <= -0.2 ? 'Falling' : 'Stable', tone: c.v >= 0.3 ? 'off' : 'on', d: p.d }; } },
      { key: 'infl', label: 'Core inflation vs. the Fed’s 2% target (core PCE)', series: ['PCEPILFE'], why: 'Inflation above target keeps the Fed from easing.',
        calc: (D, date) => { const p = D.yoy('PCEPILFE', date); if (!p) return null;
          return { value: `${f2(p.v)}%`, text: monthLabel(p.d), label: p.v > 2.5 ? 'Above target' : p.v < 1.5 ? 'Below target' : 'Near target', tone: p.v > 2.5 ? 'off' : 'neutral', d: p.d }; } },
      { key: 'lights', label: 'Three warning lights: dollar, 10-year yield and oil vs. a year ago', series: ['DTWEXBGS', 'DGS10', 'DCOILWTICO'], why: 'In 2000 he saw the dollar, interest rates and oil all rising and called it a deadly mix for markets; earnings fell sharply the next year.',
        calc: (D, date) => { const u = D.pctChg('DTWEXBGS', date, 12), r = D.chg('DGS10', date, 12), o = D.pctChg('DCOILWTICO', date, 12); if (!u || !r || !o) return null; const k = [u.v > 0, r.v > 0, o.v > 0].filter(Boolean).length;
          return { value: `${k} of 3 rising`, text: `Dollar ${sg(u.v, 1)}%, 10-yr ${sg(r.v)} pts, oil ${sg(o.v, 0)}%`, label: k === 3 ? 'All three on' : k === 2 ? 'Two on' : 'Mostly off', tone: k === 3 ? 'off' : k <= 1 ? 'on' : 'neutral', d: u.d }; } },
      { key: 'ngdp10', label: '10-year yield vs. nominal GDP growth', series: ['DGS10', 'GDP'], why: 'He has said the 10-year can rise toward the economy’s nominal growth rate if inflation comes back.',
        calc: (D, date) => { const r = D.at('DGS10', date), g = D.yoy('GDP', date); if (!r || !g) return null; const gap = g.v - r.v;
          return { value: `${sg(gap, 1)} pts`, text: `Nominal GDP ${f1(g.v)}% vs. 10-year ${f2(r.v)}%`, label: gap >= 1 ? 'Room for yields to rise' : gap <= -0.5 ? 'Yields above growth' : 'Yields near growth', tone: 'neutral', d: r.d }; } },
      { key: 'm2', label: 'Money supply growth (M2, year over year)', series: ['M2SL'], why: 'Explosive money growth in 2020–21 (M2 peaked near 27% a year) was a key reason he expected inflation; fast money growth also means easy liquidity.',
        calc: (D, date) => { const p = D.yoy('M2SL', date); if (!p) return null;
          return { value: `${sg(p.v, 1)}%`, text: monthLabel(p.d), label: p.v >= 8 ? 'Very fast' : p.v >= 4 ? 'Growing' : p.v < 0 ? 'Shrinking' : 'Slow', tone: p.v >= 4 ? 'on' : p.v < 2 ? 'off' : 'neutral', d: p.d }; } },
      { key: 'asia', label: 'Japan and Korea: yen and won against the dollar (6 months)', series: ['DEXJPUS', 'DEXKOUS'], why: 'In January 2026 he held big positions in Japan and Korea while betting against the dollar. A falling number means the local currency strengthened.',
        calc: (D, date) => { const y = D.pctChg('DEXJPUS', date, 6), w = D.pctChg('DEXKOUS', date, 6), py = D.at('DEXJPUS', date), pw = D.at('DEXKOUS', date); if (!y || !w || !py || !pw) return null; const both = y.v < 0 && w.v < 0, neither = y.v > 0 && w.v > 0;
          return { value: `¥${f1(py.v)} · ₩${Math.round(pw.v).toLocaleString('en-US')}`, text: `Yen ${sg(-y.v, 1)}%, won ${sg(-w.v, 1)}% vs. the dollar in 6 months`, label: both ? 'Both stronger' : neither ? 'Both weaker' : 'Mixed', tone: 'neutral', d: py.d }; } },
      { key: 'usd', label: 'US dollar (broad index, 3-month change)', series: ['DTWEXBGS'], why: 'He said his few remaining positions were in the dollar.',
        calc: (D, date) => { const p = D.at('DTWEXBGS', date), c = D.pctChg('DTWEXBGS', date, 3); if (!p || !c) return null;
          return { value: f2(p.v), text: `${sg(c.v, 1)}% in 3 months`, label: c.v > 1 ? 'Rising' : c.v < -1 ? 'Falling' : 'Flat', tone: 'neutral', d: p.d }; } },
    ],
  },
  'ackman-hedge-triggers': {
    investor: 'Bill Ackman',
    portfolio: 'pershing-square',
    article: 'how-bill-ackman-reads-markets',
    title: 'The Ackman hedge-trigger dashboard',
    seoTitle: 'Bill Ackman indicators: when he hedges, and what the data says today',
    blurb: 'Bill Ackman rarely bets on the economy — only when insurance against a big risk is cheap. These measures track how cheaply credit risk is priced, how fast the cost of capital is rising, and whether the Fed is tightening into a slowdown.',
    defaultVs: null,
    series: ['GZSPREAD', 'EBP', 'HQMCB10YR', 'DFII10', 'DFEDTARU', 'NFCI', 'STLFSI4', 'ICSA', 'UNRATE', 'DRTSCILM', 'PCEPILFE', 'T10Y2Y'],
    intro: [
      'Ackman runs a concentrated portfolio of about a dozen businesses and ignores short-term forecasts. He makes macro bets only as hedges: in 2020 he bought credit insurance because, as he put it, credit risk was priced near its cheapest ever, and turned about $27 million into roughly $2.6 billion; in 2021 he bet on rising rates as inflation built.',
      'In late 2026 he said the Fed’s December hike made sense but that more increases could tip the economy into recession, because the cost of both equity and debt capital had already risen sharply. The measures below follow that reasoning: how cheap protection is, how expensive capital has become, and whether the economy is starting to crack.',
    ],
    notTracked: ['Credit default swap index prices (CDX) — licensed market data', 'S&P 500 forward price/earnings ratio — licensed earnings estimates'],
    items: [
      { key: 'cds', label: 'How cheaply credit risk is priced (Fed GZ corporate spread)', series: ['GZSPREAD'], why: 'His 2020 hedge worked because protection was cheap. The long-run average since 1973 is about 1.7 points; below about 1.1 has been the cheapest fifth of history.',
        calc: (D, date) => { const p = D.at('GZSPREAD', date); if (!p) return null;
          return { value: `${f2(p.v)} pts`, text: `Long-run average ≈ 1.7 · ${monthLabel(p.d)}`, label: p.v < 1.2 ? 'Insurance cheap' : p.v > 2.5 ? 'Insurance expensive' : 'Normal', tone: p.v < 1.2 ? 'off' : 'neutral', d: p.d }; } },
      { key: 'fear', label: 'Fear priced into credit (excess bond premium)', series: ['EBP'], why: 'The part of credit spreads not explained by default risk. Very low means investors are complacent; high readings have preceded slowdowns.',
        calc: (D, date) => { const p = D.at('EBP', date), c = D.chg('EBP', date, 12); if (!p) return null;
          return { value: f2(p.v), text: c ? `${sg(c.v)} in a year · ${monthLabel(p.d)}` : monthLabel(p.d), label: p.v < -0.3 ? 'Complacent' : p.v > 0.5 ? 'Fearful' : 'Normal', tone: p.v < -0.3 || p.v > 0.5 ? 'off' : 'neutral', d: p.d }; } },
      { key: 'debt', label: 'Cost of debt capital (high-quality corporate 10-year yield, 1-year change)', series: ['HQMCB10YR'], why: 'He said the cost of debt capital had risen very materially — a key reason he worried about further Fed hikes.',
        calc: (D, date) => { const p = D.at('HQMCB10YR', date), c = D.chg('HQMCB10YR', date, 12); if (!p || !c) return null;
          return { value: `${f2(p.v)}%`, text: `${sg(c.v)} pts in a year · ${monthLabel(p.d)}`, label: c.v > 0.5 ? 'Rising fast' : c.v < -0.5 ? 'Falling' : 'Stable', tone: c.v > 0.5 ? 'off' : c.v < -0.5 ? 'on' : 'neutral', d: p.d }; } },
      { key: 'real', label: 'Discount rate for valuations (real 10-year yield, 1-year change)', series: ['DFII10'], why: 'He values companies on discounted cash flow; a higher real yield lowers what future cash is worth today.',
        calc: (D, date) => { const p = D.at('DFII10', date), c = D.chg('DFII10', date, 12); if (!p || !c) return null;
          return { value: `${f2(p.v)}%`, text: `${sg(c.v)} pts in a year`, label: c.v > 0.5 ? 'Rising fast' : c.v < -0.5 ? 'Falling' : 'Stable', tone: c.v > 0.5 ? 'off' : c.v < -0.5 ? 'on' : 'neutral', d: p.d }; } },
      { key: 'fed', label: 'Fed direction (target rate, last 6 months)', series: ['DFEDTARU'], why: 'He warned that following through on signaled hikes risks a recession.',
        calc: (D, date) => { const p = D.at('DFEDTARU', date), c = D.chg('DFEDTARU', date, 6); if (!p || !c) return null;
          return { value: `${f2(p.v)}%`, text: `${sg(c.v)} pts in 6 months`, label: c.v > 0 ? 'Hiking' : c.v < 0 ? 'Cutting' : 'On hold', tone: c.v > 0 ? 'off' : c.v < 0 ? 'on' : 'neutral', d: p.d }; } },
      { key: 'nfci', label: 'Financial conditions (Chicago Fed index, 3-month change)', series: ['NFCI'], why: 'He said financial conditions were already tightening and the market was slowing the economy.',
        calc: (D, date) => { const p = D.at('NFCI', date), c = D.chg('NFCI', date, 3); if (!p || !c) return null;
          return { value: f2(p.v), text: `${sg(c.v)} in 3 months (below 0 = looser than average)`, label: c.v > 0.05 ? 'Tightening' : c.v < -0.05 ? 'Easing' : 'Stable', tone: c.v > 0.05 ? 'off' : c.v < -0.05 ? 'on' : 'neutral', d: p.d }; } },
      { key: 'stress', label: 'Financial stress (St. Louis Fed index, 1-year change)', series: ['STLFSI4'], why: 'Stress rising from low levels is the early stage of the kind of shock he hedges against.',
        calc: (D, date) => { const p = D.at('STLFSI4', date), c = D.chg('STLFSI4', date, 12); if (!p || !c) return null;
          return { value: f2(p.v), text: `${sg(c.v)} in a year`, label: p.v > 0.5 ? 'Elevated' : c.v > 0.2 ? 'Rising' : 'Calm', tone: p.v > 0.5 || c.v > 0.2 ? 'off' : 'on', d: p.d }; } },
      { key: 'claims', label: 'Layoffs (weekly jobless claims, 6-month change)', series: ['ICSA'], why: 'The fastest sign that tighter policy is hitting the real economy.',
        calc: (D, date) => { const p = D.at('ICSA', date), c = D.pctChg('ICSA', date, 6); if (!p || !c) return null;
          return { value: `${Math.round(p.v / 1000)}K`, text: `${sg(c.v, 1)}% in 6 months (monthly average)`, label: c.v > 15 ? 'Rising' : c.v < -10 ? 'Falling' : 'Stable', tone: c.v > 15 ? 'off' : 'on', d: p.d }; } },
      { key: 'jobs', label: 'Unemployment rate (3-month change)', series: ['UNRATE'], why: 'A rising jobless rate is the classic recession signal.',
        calc: (D, date) => { const p = D.at('UNRATE', date), c = D.chg('UNRATE', date, 3); if (!p || !c) return null;
          return { value: `${f1(p.v)}%`, text: `${sg(c.v, 1)} pts in 3 months`, label: c.v >= 0.3 ? 'Rising' : c.v <= -0.2 ? 'Falling' : 'Stable', tone: c.v >= 0.3 ? 'off' : 'on', d: p.d }; } },
      { key: 'banks', label: 'Banks tightening business-loan standards (Fed survey)', series: ['DRTSCILM'], why: 'Companies that need outside capital — his principle 7 — suffer first when banks pull back.',
        calc: (D, date) => { const p = D.at('DRTSCILM', date); if (!p) return null;
          return { value: `${sg(p.v, 1)}%`, text: quarterLabel(p.d), label: p.v > 10 ? 'Tightening' : p.v < 0 ? 'Easing' : 'Little change', tone: p.v > 10 ? 'off' : p.v < 0 ? 'on' : 'neutral', d: p.d }; } },
      { key: 'infl', label: 'Core inflation (core PCE, y/y)', series: ['PCEPILFE'], why: 'Inflation above target is what keeps the Fed hiking.',
        calc: (D, date) => { const p = D.yoy('PCEPILFE', date); if (!p) return null;
          return { value: `${f2(p.v)}%`, text: monthLabel(p.d), label: p.v > 2.5 ? 'Above target' : 'Near target', tone: p.v > 2.5 ? 'off' : 'neutral', d: p.d }; } },
      { key: 'curve', label: 'Yield curve (10-year minus 2-year)', series: ['T10Y2Y'], why: 'A flat or inverted curve is the bond market expecting tight policy to slow growth.',
        calc: (D, date) => { const p = D.at('T10Y2Y', date); if (!p) return null;
          return { value: `${sg(p.v)} pts`, text: p.v < 0 ? 'Inverted' : 'Upward sloping', label: p.v < 0 ? 'Inverted' : p.v < 0.3 ? 'Flat' : 'Normal', tone: p.v < 0.3 ? 'off' : 'on', d: p.d }; } },
    ],
  },
  'dimon-stress-test': {
    investor: 'Jamie Dimon',
    article: 'how-jamie-dimon-thinks-about-risk',
    title: 'The Dimon stress test',
    seoTitle: 'Jamie Dimon stress test: how close are we to his worst-case scenarios?',
    blurb: 'JPMorgan’s CEO plans for a 10-year yield near 7%, credit spreads several points wider, oil at $200 and stocks down 40%. These measures show how far today’s readings are from those scenarios, and how big the government-debt risk he worries about has grown.',
    defaultVs: null,
    series: ['DGS10', 'HQMCB10YR', 'GZSPREAD', 'DCOILWTICO', 'VIXCLS', 'FYFSGDA188S', 'UNRATE', 'GFDEGDQ188S', 'GFDEBTN', 'TDSP', 'DRTSCILM', 'STLFSI4'],
    intro: [
      'Jamie Dimon says JPMorgan does not run the bank on a forecast. It runs around a hundred stress scenarios a week — stocks down 40%, credit spreads gapping out, 10-year yields at 8%, oil at $200, wars — and makes sure it can survive all of them. He urges business owners to ask what a 7% 10-year yield and credit spreads 4–5 points wider would do to them.',
      'He sees governments, not companies or consumers, as the weak point: record deficits run in good times, which he expects to end with volatile bond markets and the return of the “bond vigilantes.” The measures below show the distance to his scenarios and the size of that risk.',
    ],
    notTracked: ['Stock market drawdown from its peak — needs licensed index data (the VIX is used as a fear gauge instead)', 'High-yield bond yields — licensed index data'],
    items: [
      { key: 'ten', label: '10-year Treasury yield vs. his 7% scenario', series: ['DGS10'], why: 'He called a 7% 10-year yield quite possible; it would reprice every loan and mortgage.',
        calc: (D, date) => { const p = D.at('DGS10', date); if (!p) return null; const gap = 7 - p.v;
          return { value: `${f2(p.v)}%`, text: gap > 0 ? `${f2(gap)} pts below 7%` : `${f2(-gap)} pts above 7%`, label: gap <= 0 ? 'Scenario reached' : gap < 1.5 ? 'Getting close' : 'Far away', tone: gap < 1.5 ? 'off' : 'neutral', d: p.d }; } },
      { key: 'borrow', label: 'Strong-company borrowing cost in his scenario (7% Treasury + 4–5 pts wider spreads)', series: ['HQMCB10YR', 'DGS10'], why: 'He warned this combination would bankrupt many leveraged companies.',
        calc: (D, date) => { const c = D.at('HQMCB10YR', date), r = D.at('DGS10', date); if (!c || !r) return null; const sp = c.v - r.v, lo = 7 + sp + 4, hi = 7 + sp + 5;
          return { value: `${f1(lo)}–${f1(hi)}%`, text: `vs. ${f2(c.v)}% today (${monthLabel(c.d)})`, label: c.v >= 7 ? 'Already expensive' : 'Scenario', tone: c.v >= 7 ? 'off' : 'neutral', d: c.d }; } },
      { key: 'spread', label: 'Corporate credit spread (Fed GZ spread, 3-month change)', series: ['GZSPREAD'], why: 'He stress-tests spreads gapping out; the 2008 peak was near 8 points.',
        calc: (D, date) => { const p = D.at('GZSPREAD', date), c = D.chg('GZSPREAD', date, 3); if (!p || !c) return null;
          return { value: `${f2(p.v)} pts`, text: `${sg(c.v)} in 3 months · ${monthLabel(p.d)}`, label: p.v > 3 ? 'Stressed' : c.v > 0.25 ? 'Widening' : 'Calm', tone: p.v > 3 || c.v > 0.25 ? 'off' : 'on', d: p.d }; } },
      { key: 'oil', label: 'Oil (WTI) vs. his $200 scenario', series: ['DCOILWTICO'], why: 'Oil at $200 is one of the shocks the bank tests against.',
        calc: (D, date) => { const p = D.at('DCOILWTICO', date), c = D.pctChg('DCOILWTICO', date, 12); if (!p) return null;
          return { value: `$${f2(p.v)}`, text: `${Math.round((p.v / 200) * 100)}% of the way to $200${c ? ` · ${sg(c.v, 0)}% in a year` : ''}`, label: p.v >= 150 ? 'Near scenario' : p.v >= 100 ? 'High' : 'Far away', tone: p.v >= 100 ? 'off' : 'neutral', d: p.d }; } },
      { key: 'vix', label: 'Stock market fear (VIX)', series: ['VIXCLS'], why: 'A proxy for the “stocks down 40%” scenario: the VIX tends to spike above 30–40 in big sell-offs.',
        calc: (D, date) => { const p = D.at('VIXCLS', date); if (!p) return null;
          return { value: f1(p.v), text: 'Monthly average', label: p.v >= 30 ? 'Panic' : p.v >= 20 ? 'Nervous' : 'Calm', tone: p.v >= 20 ? 'off' : 'on', d: p.d }; } },
      { key: 'goodtimes', label: 'Deficits in good times (budget balance with unemployment)', series: ['FYFSGDA188S', 'UNRATE'], why: 'His core worry: the largest peacetime deficits, run while the economy is strong.',
        calc: (D, date) => { const b = D.at('FYFSGDA188S', date), u = D.at('UNRATE', date); if (!b || !u) return null; const flag = b.v <= -5 && u.v < 5;
          return { value: `${f1(b.v)}% of GDP`, text: `Fiscal ${b.d.slice(0, 4)}, unemployment ${f1(u.v)}%`, label: flag ? 'Big deficit, good times' : b.v <= -5 ? 'Big deficit' : 'Moderate', tone: flag ? 'off' : 'neutral', d: b.d }; } },
      { key: 'debtgdp', label: 'Federal debt as % of GDP', series: ['GFDEGDQ188S'], why: 'He notes average government debt in big economies is now around 100% of GDP.',
        calc: (D, date) => { const p = D.at('GFDEGDQ188S', date), c = D.chg('GFDEGDQ188S', date, 12); if (!p) return null;
          return { value: `${f1(p.v)}%`, text: c ? `${sg(c.v, 1)} pts in a year · ${quarterLabel(p.d)}` : quarterLabel(p.d), label: p.v >= 100 ? 'Very high' : 'High', tone: p.v >= 100 ? 'off' : 'neutral', d: p.d }; } },
      { key: 'debtgrowth', label: 'Federal debt added over the past year', series: ['GFDEBTN'], why: 'He says the US is adding roughly $2 trillion a year.',
        calc: (D, date) => { const p = D.at('GFDEBTN', date), c = D.chg('GFDEBTN', date, 12); if (!p || !c) return null;
          return { value: `+$${f2(c.v)}T`, text: `Total $${f1(p.v)}T · ${quarterLabel(p.d)}`, label: c.v >= 2 ? 'Fast' : c.v >= 1 ? 'Rising' : 'Slower', tone: c.v >= 2 ? 'off' : 'neutral', d: p.d }; } },
      { key: 'bondvol', label: 'Bond-market volatility (10-year yield move in 3 months)', series: ['DGS10'], why: 'He expects a debt reckoning to start with more volatile bond markets.',
        calc: (D, date) => { const c = D.chg('DGS10', date, 3); if (!c) return null; const a = Math.abs(c.v);
          return { value: `${sg(c.v)} pts`, text: 'Change in the monthly average over 3 months', label: a >= 0.5 ? 'Volatile' : a >= 0.25 ? 'Moving' : 'Quiet', tone: a >= 0.5 ? 'off' : 'neutral', d: c.d }; } },
      { key: 'hh', label: 'Household debt payments as % of income', series: ['TDSP'], why: 'He says consumers are not in bad shape, though lower-income households are weakening.',
        calc: (D, date) => { const p = D.at('TDSP', date); if (!p) return null;
          return { value: `${f2(p.v)}%`, text: quarterLabel(p.d), label: p.v >= 12 ? 'Stretched' : p.v >= 10 ? 'Moderate' : 'Low', tone: p.v >= 12 ? 'off' : 'on', d: p.d }; } },
      { key: 'banks', label: 'Banks tightening business-loan standards (Fed survey)', series: ['DRTSCILM'], why: 'He says JPMorgan is pulling back from some lending because standards have gone too far.',
        calc: (D, date) => { const p = D.at('DRTSCILM', date); if (!p) return null;
          return { value: `${sg(p.v, 1)}%`, text: quarterLabel(p.d), label: p.v > 10 ? 'Tightening' : p.v < 0 ? 'Easing' : 'Little change', tone: p.v > 10 ? 'off' : p.v < 0 ? 'neutral' : 'neutral', d: p.d }; } },
      { key: 'stress', label: 'Financial stress (St. Louis Fed index)', series: ['STLFSI4'], why: 'He sees leverage in the financial system as high but not systemic, unlike 2007.',
        calc: (D, date) => { const p = D.at('STLFSI4', date); if (!p) return null;
          return { value: f2(p.v), text: p.v < 0 ? 'Below-average stress' : 'Above-average stress', label: p.v < -0.5 ? 'Calm' : p.v > 0.5 ? 'Elevated' : 'Normal', tone: p.v > 0.5 ? 'off' : 'on', d: p.d }; } },
    ],
  },
  'dalio-debt-cycle': { // shown by functions/_dalio.js; group: 'long' = how exposed the government is, 'now' = whether trouble has started
    investor: 'Ray Dalio',
    portfolio: 'bridgewater-associates',
    title: 'The Dalio debt-cycle dashboard',
    seoTitle: 'Ray Dalio’s debt cycle: where the US stands today',
    blurb: 'How exposed is the US government to a debt crisis, and has one started? Ray Dalio’s own measures with live official data, a calculator for what would steady the debt, and what 48 past crises did to savers.',
    defaultVs: '2025-03-31', // the month his book’s US figures were written
    lookback: 26,
    series: ['TSY_DEBT_PUBLIC', 'MTSR133FMS', 'MTSO133FMS', 'TSY_CUSTOMS_REFUND', 'TSY_DUE12', 'TSY_MARKETABLE', 'TSY_AVG_RATE', 'A091RC1Q027SBEA', 'FGRECPT', 'GDP', 'FYGFDPUN', 'FDHBFIN', 'TREAST', 'RESPPLLOPNWW', 'CRDQUSAPABIS', 'TDSP',
      'DGS10', 'DGS2', 'DGS3MO', 'DFII10', 'T10YIE', 'THREEFYTP10', 'DTWEXBGS', 'BAA10YM', 'PCEPILFE'],
    items: [
      { key: 'debt', group: 'long', label: 'Federal debt, as % of a year’s revenue', series: ['TSY_DEBT_PUBLIC', 'MTSR133FMS'], why: 'He compares debt with what the government collects, not with GDP. In the crises he studied the peak was usually about 600%.',
        calc: (D, date) => { const x = D.at('TSY_DEBT_PUBLIC', date), r = D.sum12('MTSR133FMS', date); if (!x || !r) return null; const v = x.v / 1e6 / r.v * 100, g = D.at('GDP', date);
          return { v, value: `${v.toFixed(0)}%`, text: g ? `${(x.v / 1e9 / g.v * 100).toFixed(0)}% of GDP` : '', label: v >= 400 ? 'Very high' : v >= 250 ? 'High' : 'Moderate', tone: v >= 400 ? 'off' : 'neutral', d: x.d }; } },
      { key: 'revenue', group: 'long', label: 'Interest, as % of revenue', series: ['A091RC1Q027SBEA', 'FGRECPT'], why: 'What goes to interest cannot be spent on anything else. His book said 22%.',
        calc: (D, date) => { const i = D.at('A091RC1Q027SBEA', date), r = D.at('FGRECPT', date); if (!i || !r) return null; const v = (i.v / r.v) * 100;
          return { v, value: `${f1(v)}%`, text: quarterLabel(i.d), label: v >= 20 ? 'Squeezing' : v >= 12 ? 'Elevated' : 'Manageable', tone: v >= 20 ? 'off' : 'neutral', d: i.d }; } },
      { key: 'need', group: 'long', label: 'Money it must raise in a year, as % of revenue', series: ['MTSR133FMS', 'MTSO133FMS', 'TSY_DUE12'], why: 'The deficit plus all the debt that falls due. This is the amount at risk if lenders hesitate. His book said 239%.',
        calc: (D, date) => { const r = D.sum12('MTSR133FMS', date), o = D.sum12('MTSO133FMS', date), m = D.at('TSY_DUE12', date); if (!r || !o || !m || m.t < toT(date) - 400 * DAY) return null; const v = (o.v - r.v + m.v * 1e3) / r.v * 100;
          return { v, value: `${v.toFixed(0)}%`, text: `$${(m.v / 1e3).toFixed(1)} trillion falls due within 12 months`, label: v >= 200 ? 'Very high' : v >= 120 ? 'High' : 'Moderate', tone: v >= 200 ? 'off' : 'neutral', d: m.d }; } },
      { key: 'deficit', group: 'long', label: 'Deficit over 12 months, as % of GDP', series: ['MTSR133FMS', 'MTSO133FMS', 'GDP'], why: 'He wants it at 3% or less.',
        calc: (D, date) => { const r = D.sum12('MTSR133FMS', date), o = D.sum12('MTSO133FMS', date), g = D.at('GDP', date); if (!r || !o || !g) return null; const v = (o.v - r.v) / 1e3 / g.v * 100;
          return { v, value: `${f1(v)}%`, text: `${((o.v - r.v) / r.v * 100).toFixed(0)}% of revenue`, label: v > 5 ? 'Large' : v > 3 ? 'Above 3%' : 'Within 3%', tone: v > 5 ? 'off' : v > 3 ? 'neutral' : 'on', d: r.d }; } },
      { key: 'rg', group: 'long', label: 'Average interest rate on the debt, against growth', series: ['TSY_AVG_RATE', 'GDP', 'DGS10'], why: 'While the economy grows faster than the interest rate, old debt shrinks in proportion. When rates are above growth it feeds on itself.',
        calc: (D, date) => { const r = D.at('TSY_AVG_RATE', date), g = D.yoy('GDP', date), t = D.at('DGS10', date); if (!r || !g || !t) return null; const x = r.v - g.v;
          return { v: x, value: `${f1(r.v)}% vs. ${f1(g.v)}%`, text: `New 10-year debt costs ${f1(t.v)}%`, label: x > 0 ? 'Rate above growth' : t.v > g.v ? 'Closing' : 'Growth ahead', tone: x > 0 ? 'off' : t.v > g.v ? 'neutral' : 'on', d: r.d }; } },
      { key: 'short', group: 'long', label: 'Share of the debt due within a year', series: ['TSY_DUE12', 'TSY_MARKETABLE'], why: 'Governments in trouble borrow for shorter and shorter periods, starting about ten years before the crisis.',
        calc: (D, date) => { const m = D.at('TSY_DUE12', date), t = D.at('TSY_MARKETABLE', date), m0 = D.at('TSY_DUE12', addMonths(date, -12)), t0 = D.at('TSY_MARKETABLE', addMonths(date, -12)); if (!m || !t || m.t < toT(date) - 400 * DAY) return null; const v = m.v / t.v * 100, c = m0 && t0 && m0.t !== m.t ? v - m0.v / t0.v * 100 : null;
          return { v, value: `${f1(v)}%`, text: c == null ? '' : `${sg(c, 1)} points in a year`, label: c != null && c >= 2 ? 'Getting shorter' : c != null && c <= -2 ? 'Getting longer' : 'Steady', tone: c != null && c >= 2 ? 'off' : 'neutral', d: m.d }; } },
      { key: 'fedloss', group: 'long', label: 'Losses the Fed still has to earn back', series: ['RESPPLLOPNWW', 'GDP'], why: 'A small loss is worth noting. A central bank that must print a lot to cover its losses is one of his big red flags.',
        calc: (D, date) => { const p = D.at('RESPPLLOPNWW', date), g = D.at('GDP', date), q = D.at('RESPPLLOPNWW', addMonths(date, -12)); if (!p || !g) return null; const v = Math.max(0, -p.v / 1e3), y = v / g.v * 100, up = q ? v - Math.max(0, -q.v / 1e3) : 0;
          return { v: y, value: v < 1 ? 'None' : `$${v.toFixed(0)} billion`, text: v < 1 ? '' : `${f1(y)}% of GDP, ${up > 5 ? 'growing' : up < -5 ? 'shrinking' : 'steady'}`, label: y >= 2.5 ? 'Large' : v < 1 ? 'None' : 'Small', tone: y >= 2.5 ? 'off' : v < 1 ? 'on' : 'neutral', d: p.d }; } },
      { key: 'hh', group: 'long', label: 'Household debt payments, as % of income', series: ['TDSP', 'CRDQUSAPABIS', 'GDP'], why: 'Healthy households and companies can be taxed to help a weak government. He called them fairly healthy in 2025.',
        calc: (D, date) => { const p = D.at('TDSP', date), c = D.at('CRDQUSAPABIS', date), g = c && D.at('GDP', isoDate(c.t)); if (!p) return null;
          return { v: p.v, value: `${f1(p.v)}%`, text: g ? `Household and company debt ${(c.v / g.v * 100).toFixed(0)}% of GDP` : quarterLabel(p.d), label: p.v >= 13 ? 'Stretched' : p.v >= 12 ? 'Moderate' : 'Healthy', tone: p.v >= 13 ? 'off' : p.v >= 12 ? 'neutral' : 'on', d: p.d }; } },
      { key: 'foreign', group: 'now', label: 'Foreign holdings of Treasuries, 12-month change', series: ['FDHBFIN', 'FYGFDPUN'], why: 'His big red flag is owners selling the debt they already have. Foreign investors usually go first.',
        calc: (D, date) => { const c = D.pctChg('FDHBFIN', date, 12), f = D.at('FDHBFIN', date), q = f && D.at('FYGFDPUN', isoDate(f.t)), t = f && D.pctChg('FYGFDPUN', isoDate(f.t), 12); if (!c || !q || !t) return null;
          return { v: c.v, value: `${sg(c.v, 1)}%`, text: `They hold ${(f.v * 1e3 / q.v * 100).toFixed(0)}% of the debt; the debt grew ${f1(t.v)}%`, label: c.v < 0 ? 'Selling' : c.v < t.v - 1 ? 'Buying, but slowly' : 'Buying', tone: c.v < 0 ? 'off' : c.v < t.v - 1 ? 'neutral' : 'on', d: f.d }; } },
      { key: 'stress', group: 'now', label: 'Long rates up, short rates lagging, dollar down (6 months)', series: ['DGS10', 'DGS2', 'DTWEXBGS'], why: 'All three together are what the start of a government debt crisis looks like in the markets.',
        calc: (D, date) => { const l = D.chg('DGS10', date, 6), sh = D.chg('DGS2', date, 6), u = D.pctChg('DTWEXBGS', date, 6); if (!l || !sh || !u) return null; const n = (l.v > 0) + (l.v > sh.v) + (u.v < 0), hit = n === 3;
          return { v: n, value: `${n} of 3`, text: `10-year ${sg(l.v)}, 2-year ${sg(sh.v)}, dollar ${sg(u.v, 1)}%`, label: hit ? 'Warning' : n === 2 ? 'Partly' : 'Not seen', tone: hit ? 'off' : 'neutral', d: l.d }; } },
      { key: 'fedbuy', group: 'now', label: 'Treasuries held by the Fed, 12-month change', series: ['TREAST', 'GDP'], why: 'A central bank that keeps buying government debt is an early flag. Large purchases to push real rates down would be a big one.',
        calc: (D, date) => { const c = D.chg('TREAST', date, 12), g = D.at('GDP', date), p = D.at('TREAST', date); if (!c || !g) return null; const y = c.v / 1e3 / g.v * 100;
          return { v: y, value: `${c.v >= 0 ? '+' : '−'}$${Math.abs(c.v / 1e3).toFixed(0)} billion`, text: `${sg(y, 1)}% of GDP; it holds $${(p.v / 1e6).toFixed(1)} trillion`, label: y >= 1 ? 'Buying' : y <= -0.2 ? 'Shrinking' : 'Steady', tone: y >= 1 ? 'off' : 'neutral', d: p.d }; } },
      { key: 'tp', group: 'now', label: 'Extra yield for lending long (term premium)', series: ['THREEFYTP10'], why: 'It rises when there are too many bonds for the buyers.',
        calc: (D, date) => { const p = D.at('THREEFYTP10', date), c = D.chg('THREEFYTP10', date, 12); if (!p) return null;
          return { v: p.v, value: `${f2(p.v)}%`, text: c ? `${sg(c.v)} points in a year` : monthLabel(p.d), label: p.v >= 1.5 ? 'High' : c && c.v > 0.3 ? 'Rising' : p.v < 0 ? 'Negative' : 'Normal', tone: p.v >= 1.5 || (c && c.v > 0.3) ? 'off' : 'neutral', d: p.d }; } },
      { key: 'real', group: 'now', label: 'Real 10-year interest rate', series: ['DFII10'], why: 'He calls it the most important number in finance. About 2% has been fair to both sides over the past century.',
        calc: (D, date) => { const p = D.at('DFII10', date), c = D.chg('DFII10', date, 12); if (!p) return null;
          return { v: p.v, value: `${f2(p.v)}%`, text: c ? `${sg(c.v)} points in a year` : monthLabel(p.d), label: p.v > 3 ? 'Hard on borrowers' : p.v < 1 ? 'Hard on lenders' : 'Normal range', tone: p.v > 3 || p.v < 1 ? 'off' : 'on', d: p.d }; } },
      { key: 'infl', group: 'now', label: 'Inflation: core PCE, and what bond buyers expect', series: ['PCEPILFE', 'T10YIE'], why: 'High inflation makes it hard for the central bank to help.',
        calc: (D, date) => { const p = D.yoy('PCEPILFE', date), x = D.at('T10YIE', date); if (!p) return null;
          return { v: p.v, value: `${f1(p.v)}%`, text: x ? `Next ten years: ${f1(x.v)}% a year` : monthLabel(p.d), label: p.v > 3 || (x && x.v > 3) ? 'High' : p.v > 2.5 ? 'Above target' : 'Near target', tone: p.v > 3 || (x && x.v > 3) ? 'off' : p.v > 2.5 ? 'neutral' : 'on', d: p.d }; } },
      { key: 'baa', group: 'now', label: 'Extra yield on medium-grade company bonds', series: ['BAA10YM'], why: 'It widens when lenders get nervous.',
        calc: (D, date) => { const p = D.at('BAA10YM', date); if (!p) return null;
          return { v: p.v, value: `${f2(p.v)}%`, text: monthLabel(p.d), label: p.v >= 3 ? 'Stressed' : p.v >= 2.2 ? 'Uneasy' : 'Calm', tone: p.v >= 3 ? 'off' : p.v >= 2.2 ? 'neutral' : 'on', d: p.d }; } },
    ],
  },
};

// Fed net liquidity in $ trillions: WALCL ($T) − TGA (WTREGEN, $M) − reverse repos (RRPONTSYD, $B).
export function netLiq(D, date) {
  const b = D.at('WALCL', date), t = D.at('WTREGEN', date), r = D.at('RRPONTSYD', date);
  if (!b || !t || !r) return null;
  return { v: b.v - t.v / 1e6 - r.v / 1e3, t: b.t, d: b.d };
}

// Buffett indicator: market value of US nonfinancial corporate equities / nominal GDP (both quarterly)
export function buffettSeries(obs) {
  const gdp = new Map((obs.GDP || []).map(([d, v]) => [d.slice(0, 7), +v]));
  return (obs.NCBEILQ027S || []).map(([d, v]) => { const g = gdp.get(d.slice(0, 7)); return g ? [d, (+v / 1000 / g) * 100] : null; }).filter(Boolean);
}

// Weekly net liquidity ($T): Fed balance sheet minus Treasury cash account and overnight reverse repos.
export function netLiquiditySeries(obs) {
  const pick = (id) => (obs[id] || []).map(([d, v]) => [d, +v]);
  const bs = pick('WALCL'), tga = pick('WTREGEN'), rrp = pick('RRPONTSYD');
  const asOf = (arr, d) => { let lo = 0, hi = arr.length - 1, a = -1; while (lo <= hi) { const m = (lo + hi) >> 1; if (arr[m][0] <= d) { a = m; lo = m + 1; } else hi = m - 1; } return a < 0 ? null : arr[a][1]; };
  return bs.map(([d, b]) => { const t = asOf(tga, d), r = asOf(rrp, d); return t == null || r == null ? null : { d, bs: b, tga: t / 1e6, rrp: r / 1e3, net: b - t / 1e6 - r / 1e3 }; }).filter(Boolean);
}


// Today's headline reading from each playbook, for the playbooks index, the home page and the weekly email.
export async function playbookSnapshot(env) {
  const today = isoDate(Date.now());
  const dr = PLAYBOOKS['druckenmiller-checklist'], da = PLAYBOOKS['dalio-debt-cycle'], ac = PLAYBOOKS['ackman-hedge-triggers'], di = PLAYBOOKS['dimon-stress-test'], gr = PLAYBOOKS['graham-market-check'];
  const ids = [...new Set([...dr.series, ...da.series, ...ac.series, ...di.series])];
  const [m, q, lq, gm] = await Promise.all([
    rpc(env, 'tt_obs', { p_ids: ids, p_start: addMonths(today, -30), p_monthly: true }).catch(() => ({})),
    rpc(env, 'tt_obs', { p_ids: ['NCBEILQ027S', 'GDP'], p_start: addMonths(today, -36), p_monthly: false }).catch(() => ({})),
    rpc(env, 'tt_obs', { p_ids: ['WALCL', 'WTREGEN', 'RRPONTSYD'], p_start: addMonths(today, -14), p_monthly: false }).catch(() => ({})),
    rpc(env, 'tt_obs', { p_ids: gr.series, p_start: addMonths(today, -gr.lookback - 3), p_monthly: true }).catch(() => ({})),
  ]);
  const D = makeData(m);
  const G = makeData(gm);
  const count = (pb, D0 = D) => { let on = 0, off = 0, n = 0; for (const it of pb.items) { if (it.alt) continue; let r = null; try { r = it.calc(D0, today); } catch (err) { r = null; } if (r) { n++; if (r.tone === 'on') on++; if (r.tone === 'off') off++; } } return { on, off, n }; };
  const item = (pb, key) => { try { return pb.items.find((x) => x.key === key).calc(D, today); } catch (err) { return null; } };
  const bi = buffettSeries(q).pop();
  const L = netLiquiditySeries(lq), last = L[L.length - 1], back = (w) => L[Math.max(0, L.length - 1 - w)];
  return {
    buffett: bi ? { v: bi[1], q: quarterLabel(bi[0]) } : null,
    liq: last ? { v: last.net, d: last.d, ch1: last.net - back(1).net, ch4: last.net - back(4).net, ch13: last.net - back(13).net } : null,
    druck: count(dr),
    dalio: { ...count(da), rev: item(da, 'revenue') },
    ackman: { ...count(ac), cds: item(ac, 'cds') },
    dimon: { ...count(di), ten: item(di, 'ten') },
    graham: { ...count(gr, G), ey: earningsYield(G, today), bond: G.at('HQMCB10YR', today) },
  };
}
