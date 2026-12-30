// What the economic calendar shows for each kind of release: name, topic, importance, link and figures.
// Dates and values come from the database (tt_calendar); see scripts/sql/calendar.sql.
// This is the only list of releases. Every page and email that names one reads it through loadCalendar(), and scripts/gate.mjs
// checks that. On December 30, 2026 the weekly email called a week with Fed minutes and jobless claims "quiet", because the
// home page, /this-week and the email still used an older list of ten kinds.
import { rpc } from './_lib.js';

const ok = (v) => v != null && isFinite(v);
const neg = (s, v) => (v < 0 ? `−${s}` : s);
const pct = (v, d = 1) => { if (!ok(v)) return null; const s = Math.abs(v).toFixed(d); return `${neg(s, +s === 0 ? 0 : v)}%`; };
const ch = (a, b) => (ok(a) && ok(b) && b ? (a / b - 1) * 100 : null);
const comma = (v, d = 0) => v.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
const signedK = (v) => (ok(v) ? `${v > 0 ? '+' : v < 0 ? '−' : ''}${comma(Math.abs(Math.round(v)))}K` : null);
const mil = (thousands, d = 2) => (ok(thousands) ? `${(thousands / 1000).toFixed(d)} million` : null);
const bn = (v, d = 1) => (ok(v) ? `${v < 0 ? '−' : ''}$${Math.abs(v).toFixed(d)} billion` : null);
const rng = (x) => (x && ok(x.hi) ? `${(+x.lo).toFixed(2)}–${(+x.hi).toFixed(2)}%` : null);

// v holds a series at [this period, one back, two back, a year back, a year and one back].
const mm = (label, s, d = 1) => [label, (v) => pct(ch(v[s][0], v[s][1]), d), (v) => pct(ch(v[s][1], v[s][2]), d)];
const yy = (label, s) => [label, (v) => pct(ch(v[s][0], v[s][3])), (v) => pct(ch(v[s][1], v[s][4]))];
const at = (label, s, f, shift = 0) => [label, (v) => f(v[s][shift]), (v) => f(v[s][1 + shift])];
// Revised estimates compare with the earlier estimate for the same quarter.
const est = (label, s) => [label, (v) => pct(v[s][0]), (v, pr) => pct(pr && ok(pr[s]) ? pr[s] : v[s][1])];
const G = (p) => `/gdp/${p.slice(0, 4)}-q${p.slice(5)}`;
const ind = (id) => () => `/indicator/${id}`;
const ext = (u) => () => u;

export const TOPICS = ['Inflation', 'Jobs', 'Growth', 'Spending', 'Housing', 'Trade', 'Fed', 'Treasury auctions'];

// imp: 3 high, 2 medium, 1 low
export const KINDS = {
  cpi: { n: 'Consumer Price Index (CPI)', s: 'CPI', c: 'Inflation', imp: 3, link: (p) => `/cpi/${p}`, rows: [yy('All items, 12 months', 'CPIAUCNS'), mm('All items, month', 'CPIAUCSL'), yy('Core, 12 months', 'CPILFENS'), mm('Core, month', 'CPILFESL')], by: 'Bureau of Labor Statistics', nowcast: true },
  pce: { n: 'PCE inflation, income and spending', s: 'PCE inflation', c: 'Inflation', imp: 3, link: (p) => `/pce/${p}`, rows: [yy('PCE prices, 12 months', 'PCEPI'), yy('Core PCE, 12 months', 'PCEPILFE'), mm('Core PCE, month', 'PCEPILFE'), mm('Personal income, month', 'PI'), mm('Consumer spending, month', 'PCE')], by: 'Bureau of Economic Analysis', nowcast: true },
  ppi: { n: 'Producer Price Index (PPI)', s: 'PPI', c: 'Inflation', imp: 2, link: (p) => `/ppi/${p}`, rows: [mm('Final demand, month', 'PPIFIS'), yy('Final demand, 12 months', 'PPIFID'), mm('Core, month', 'PPIFES')], by: 'Bureau of Labor Statistics' },
  importprices: { n: 'Import and export prices', c: 'Inflation', imp: 1, link: ext('https://www.bls.gov/mxp/'), rows: [mm('Import prices, month', 'IR'), mm('Export prices, month', 'IQ')], by: 'Bureau of Labor Statistics' },
  jobs: { n: 'Jobs report', s: 'the jobs report', c: 'Jobs', imp: 3, link: (p) => `/jobs-report/${p}`, rows: [['Jobs added', (v) => (ok(v.PAYEMS[1]) ? signedK(v.PAYEMS[0] - v.PAYEMS[1]) : null), (v) => (ok(v.PAYEMS[2]) ? signedK(v.PAYEMS[1] - v.PAYEMS[2]) : null)], at('Unemployment rate', 'UNRATE', pct), mm('Average hourly pay, month', 'CES0500000003')], by: 'Bureau of Labor Statistics' },
  jolts: { n: 'Job openings (JOLTS)', s: 'job openings', c: 'Jobs', imp: 2, link: ind('JTSJOL'), rows: [at('Job openings', 'JTSJOL', mil), at('People who quit', 'JTSQUL', mil)], by: 'Bureau of Labor Statistics' },
  // Private publishers: their figures belong to them, so we list the dates and link to the report.
  adp: { n: 'ADP private payrolls', s: 'ADP payrolls', c: 'Jobs', imp: 2, link: ext('https://adpemploymentreport.com/'), by: 'ADP' },
  ismman: { n: 'ISM manufacturing index', s: 'ISM manufacturing', c: 'Growth', imp: 2, link: ext('https://www.ismworld.org/supply-management-news-and-reports/reports/ism-pmi-reports/'), by: 'Institute for Supply Management' },
  ismsvc: { n: 'ISM services index', s: 'ISM services', c: 'Growth', imp: 2, link: ext('https://www.ismworld.org/supply-management-news-and-reports/reports/ism-pmi-reports/'), by: 'Institute for Supply Management' },
  chicago: { n: 'Chicago PMI', c: 'Growth', imp: 1, link: ext('https://www.mnimarkets.com/articles/chicago-business-barometer-aka-chicago-pmi-publication-calendar'), by: 'MNI' },
  empire: { n: 'Empire State factory survey', c: 'Growth', imp: 1, link: ext('https://www.newyorkfed.org/survey/empire/empiresurvey_overview'), by: 'Federal Reserve Bank of New York' },
  confidence: { n: 'Consumer confidence', s: 'consumer confidence', c: 'Spending', imp: 2, link: ext('https://www.conference-board.org/topics/consumer-confidence'), by: 'The Conference Board' },
  ehs: { n: 'Existing home sales', s: 'existing home sales', c: 'Housing', imp: 2, link: ext('https://www.nar.realtor/research-and-statistics/housing-statistics/existing-home-sales'), by: 'National Association of Realtors' },
  phs: { n: 'Pending home sales', c: 'Housing', imp: 1, link: ext('https://www.nar.realtor/research-and-statistics/housing-statistics/pending-home-sales'), by: 'National Association of Realtors' },
  claims: { n: 'Jobless claims', s: 'jobless claims', c: 'Jobs', imp: 2, link: ind('ICSA'), rows: [at('New claims', 'ICSA', (x) => (ok(x) ? comma(x) : null)), at('Continuing claims, a week earlier', 'CCSA', (x) => (ok(x) ? `${(x / 1e6).toFixed(2)} million` : null), 1)], by: 'Department of Labor' },
  eci: { n: 'Employment Cost Index', s: 'labor costs', c: 'Jobs', imp: 2, link: ind('ECIALLCIV'), rows: [mm('Pay and benefits, quarter', 'ECIALLCIV'), ['Pay and benefits, 12 months', (v) => pct(ch(v.ECIALLCIV[0], v.ECIALLCIV[3])), () => null]], by: 'Bureau of Labor Statistics' },
  productivity: { n: 'Productivity and labor costs', c: 'Jobs', imp: 1, link: ext('https://www.bls.gov/productivity/'), rows: [est('Output per hour, annual rate', 'PRS85006092'), est('Unit labor costs, annual rate', 'PRS85006112')], by: 'Bureau of Labor Statistics' },
  gdp: { n: 'GDP', s: 'GDP', c: 'Growth', imp: 3, link: G, rows: [est('GDP growth, annual rate', 'A191RL1Q225SBEA'), est('Consumer spending, annual rate', 'DPCERL1Q225SBEA')], by: 'Bureau of Economic Analysis' },
  indpro: { n: 'Industrial production', s: 'industrial production', c: 'Growth', imp: 2, link: ind('INDPRO'), rows: [mm('Industrial production, month', 'INDPRO'), at('Factory capacity in use', 'TCU', pct)], by: 'Federal Reserve' },
  durable: { n: 'Durable goods orders', s: 'durable goods orders', c: 'Growth', imp: 2, link: ext('https://www.census.gov/manufacturing/m3/adv/current/index.html'), rows: [mm('New orders, month', 'DGORDER'), mm('Without transportation, month', 'ADXTNO')], by: 'Census Bureau' },
  factory: { n: 'Factory orders', c: 'Growth', imp: 1, link: ext('https://www.census.gov/manufacturing/m3/index.html'), rows: [mm('New orders, month', 'AMTMNO')], by: 'Census Bureau' },
  businv: { n: 'Business inventories', c: 'Growth', imp: 1, link: ext('https://www.census.gov/mtis/index.html'), rows: [mm('Inventories, month', 'BUSINV')], by: 'Census Bureau' },
  retail: { n: 'Retail sales', s: 'retail sales', c: 'Spending', imp: 3, link: (p) => `/retail-sales/${p}`, rows: [mm('Retail sales, month', 'RSAFS'), mm('Without autos, month', 'RSFSXMV')], by: 'Census Bureau' },
  credit: { n: 'Consumer credit', c: 'Spending', imp: 1, link: ext('https://www.federalreserve.gov/releases/g19/current/'), rows: [['Change in borrowing', (v) => (ok(v.TOTALSL[1]) ? bn((v.TOTALSL[0] - v.TOTALSL[1]) / 1000) : null), (v) => (ok(v.TOTALSL[2]) ? bn((v.TOTALSL[1] - v.TOTALSL[2]) / 1000) : null)]], by: 'Federal Reserve' },
  umich: { n: 'Consumer sentiment', s: 'consumer sentiment', c: 'Spending', imp: 2, link: ext('http://www.sca.isr.umich.edu/'), by: 'University of Michigan' },
  housing: { n: 'Housing starts and building permits', s: 'housing starts', c: 'Housing', imp: 2, link: (p) => `/housing-market/${p}`, rows: [at('Housing starts, annual rate', 'HOUST', mil), at('Building permits, annual rate', 'PERMIT', mil)], by: 'Census Bureau' },
  newhome: { n: 'New home sales', s: 'new home sales', c: 'Housing', imp: 2, link: (p) => `/housing-market/${p}`, rows: [at('Homes sold, annual rate', 'HSN1F', (x) => (ok(x) ? comma(x * 1000) : null))], by: 'Census Bureau' },
  construction: { n: 'Construction spending', c: 'Housing', imp: 1, link: ext('https://www.census.gov/construction/c30/c30index.html'), rows: [mm('Construction spending, month', 'TTLCONS')], by: 'Census Bureau' },
  caseshiller: { n: 'Case-Shiller home prices', s: 'home prices', c: 'Housing', imp: 2, link: ext('https://www.spglobal.com/spdji/en/index-family/indicators/sp-cotality-case-shiller/'), by: 'S&P Dow Jones Indices' },
  fhfa: { n: 'FHFA house prices', c: 'Housing', imp: 1, link: ext('https://www.fhfa.gov/data/hpi'), rows: [mm('House prices, month', 'HPIPONM226S'), yy('House prices, 12 months', 'HPIPONM226S')], by: 'Federal Housing Finance Agency' },
  trade: { n: 'Trade balance', s: 'the trade balance', c: 'Trade', imp: 2, link: (p) => `/trade-deficit/${p}`, rows: [at('Goods and services', 'BOPGSTB', (x) => (ok(x) ? bn(x / 1000) : null))], by: 'Bureau of Economic Analysis' },
  fomc: { n: 'Fed interest rate decision', s: 'the Fed decision', c: 'Fed', imp: 3, link: (p) => `/fomc/${p.slice(0, 7)}`, by: 'Federal Reserve' },
  minutes: { n: 'Fed meeting minutes', s: 'Fed minutes', c: 'Fed', imp: 2, link: ext('https://www.federalreserve.gov/monetarypolicy/fomccalendars.htm'), by: 'Federal Reserve' },
  beige: { n: 'Beige Book', c: 'Fed', imp: 1, link: ext('https://www.federalreserve.gov/monetarypolicy/publications/beige-book-default.htm'), by: 'Federal Reserve' },
  speech: { n: 'Fed speech', c: 'Fed', imp: 1, link: ext('https://www.federalreserve.gov/newsevents/calendar.htm'), by: 'Federal Reserve' },
  auction: { n: 'Treasury auction', c: 'Treasury auctions', imp: 1, link: ext('https://www.treasurydirect.gov/auctions/upcoming/'), by: 'US Treasury' },
  holiday: { n: 'Federal holiday', c: '', imp: 0, by: '' },
};

// Kinds whose figures belong to a private publisher.
const ONLY_DATES = new Set(['adp', 'ismman', 'ismsvc', 'chicago', 'empire', 'confidence', 'ehs', 'phs', 'umich', 'caseshiller']);

const NY = 'America/New_York';
const dayFmt = new Intl.DateTimeFormat('en-CA', { timeZone: NY, year: 'numeric', month: '2-digit', day: '2-digit' });
const timeFmt = new Intl.DateTimeFormat('en-US', { timeZone: NY, hour: 'numeric', minute: '2-digit' });
export const nyDay = (ms) => dayFmt.format(new Date(ms));
export const nyTime = (ms) => timeFmt.format(new Date(ms)).replace(':00', '').replace(/\s?AM/, ' a.m.').replace(/\s?PM/, ' p.m.');
const utc = (iso, o) => new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-US', { timeZone: 'UTC', ...o });
export const monthName = (ym) => utc(`${ym}-01`, { month: 'long', year: 'numeric' });

export function periodName(k, p) {
  if (/^\d{4}Q\d$/.test(p)) return `Q${p.slice(5)} ${p.slice(0, 4)}`;
  if (/^\d{4}-\d{2}$/.test(p)) return monthName(p);
  if (k === 'claims') return `week ending ${utc(p, { month: 'long', day: 'numeric' })}`;
  return '';
}

// Turns the database rows into what the page prints. Each event: id, k, ms, day, time, name, c, imp, link, rows [label, actual, previous].
export function shape(raw, now = Date.now()) {
  const list = (raw && raw.events) || [];
  const last = {}, waiting = new Set(), out = [];
  const num = (v) => Object.fromEntries(Object.entries(v || {}).map(([s, a]) => [s, a.map((x) => (x == null ? null : +x))]));
  for (const x of list) {
    const K = KINDS[x.k];
    if (!K) continue;
    const ms = x.t * 1000, X = x.x || {}, ref = periodName(x.k, x.p), lastKey = x.k === 'auction' ? `auction ${x.p}` : x.k;
    const ev = { id: [x.k, x.p, x.k === 'gdp' ? x.e : null].filter(Boolean).join('|'), k: x.k, p: x.p, ms, day: nyDay(ms), time: nyTime(ms), c: K.c, imp: K.imp, by: K.by, link: K.link ? K.link(x.p) : null, past: ms <= now, moved: x.mv || null, note: '', rows: [] };
    ev.short = K.s || K.n;
    ev.name = ref ? `${K.n}, ${ref}` : K.n;
    if (x.k === 'gdp') { ev.name += ` (${x.e.toLowerCase()} estimate)`; if (x.e !== 'Advance') ev.imp = 2; if (!ev.past && ok(X.now)) ev.note = `Atlanta Fed model estimate: ${pct(X.now)} (GDPNow, ${utc(X.nowd, { month: 'short', day: 'numeric' })})`; }
    if (x.k === 'productivity') ev.name += x.e === 'P' ? ' (first estimate)' : ' (revised)';
    if (x.k === 'umich') ev.name = `Consumer sentiment, ${ref} (${x.e.toLowerCase()})`;
    if (ev.past && ONLY_DATES.has(x.k)) ev.note = 'The figures are on the publisher’s page';
    if (x.k === 'minutes' && X.of) ev.note = `Meeting of ${X.of}`;
    if (x.k === 'fomc' && X.sep) ev.note = 'With new projections (the “dot plot”)';
    if (x.k === 'holiday') { ev.name = `Federal holiday: ${x.n}`; ev.note = 'No government data releases'; }
    if (x.k === 'speech') {
      const [kind, who] = String(x.n || '').split(/\s+-\s+/);
      ev.name = `${who || x.n}${/testimony/i.test(kind) ? ' testifies' : ''}`; ev.note = [X.topic, X.where].filter(Boolean).join('. ');
      if (/^Chair(man|woman)?\b/.test(who || '')) { ev.imp = 2; ev.short = 'the Fed chair'; }
    }
    // "Previous" belongs to the next release only; later ones have nothing to compare with yet.
    const first = ev.past || !waiting.has(lastKey), before = first ? last[lastKey] : null;
    if (!ev.past) waiting.add(lastKey);
    if (x.k === 'auction') {
      ev.name = `${x.p.replace(/ (TIPS|FRN)$/, '')} Treasury ${/TIPS/.test(x.p) ? 'inflation-protected note' : /FRN/.test(x.p) ? 'floating-rate note' : parseInt(x.p, 10) >= 20 ? 'bond' : 'note'} auction`.replace('30-Year Treasury inflation-protected note', '30-Year Treasury inflation-protected bond');
      if (/^(10|30)-Year$/.test(x.p)) { ev.imp = 2; ev.short = `the ${x.p.toLowerCase()} Treasury auction`; }
      if (ok(X.amt)) ev.note = `$${comma(X.amt / 1e9)} billion offered`;
      const frn = /FRN/.test(x.p), y = (z) => (z && ok(z.hy) ? `${(+z.hy).toFixed(3)}%` : null);
      ev.rows = [[frn ? 'Spread over the 13-week bill' : 'Yield', y(X), y(before)], ['Bids for each $1 sold', ok(X.btc) ? `$${(+X.btc).toFixed(2)}` : null, before && ok(before.btc) ? `$${(+before.btc).toFixed(2)}` : null]];
      if (ok(X.hy)) last[lastKey] = X;
    } else if (x.k === 'fomc') {
      ev.rows = [['Target range', rng(X), rng(before)]];
      if (rng(X)) last[lastKey] = X;
    } else if (K.rows) {
      const v = x.v ? num(x.v) : null;
      if (v) {
        ev.rows = K.rows.map(([label, a, p]) => [label, a(v), p(v, x.pr)]);
        last[lastKey] = { rows: ev.rows };
      } else {
        // Not out yet: "previous" is the latest figure already published.
        ev.rows = K.rows.map(([label], i) => [label, null, before ? before.rows[i][1] : null]);
      }
      if (!ev.past && K.nowcast) ev.more = ['Cleveland Fed estimate', 'https://www.clevelandfed.org/indicators-and-data/inflation-nowcasting'];
    }
    if (!ev.past) ev.rows = ev.rows.filter((r) => r[2] != null);
    if (!first) ev.more = null;
    ev.done = !ev.past || !ev.rows.length || ev.rows[0][1] != null;
    out.push(ev);
  }
  return out.sort((a, b) => a.ms - b.ms || b.imp - a.imp);
}

// The calendar for any page or email. An empty answer is an error, never "a quiet week".
export async function loadCalendar(env, now = Date.now()) {
  const evs = shape(await rpc(env, 'tt_calendar', { p_back: 28 }, { fresh: 60, swr: 240 }), now);
  if (!evs.length) throw new Error('the calendar came back empty');
  return evs;
}
// What a summary shows: medium and high importance.
export const isMain = (x) => x.imp >= 2 && x.k !== 'holiday';
