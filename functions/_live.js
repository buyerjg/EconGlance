// Live feed for the home page: company news filings (Form 8-K) from SEC EDGAR, labeled in plain English.
// SEC filings are public domain. One request to the SEC at most every FRESH_S seconds per edge location.
import { rpc } from './_lib.js';
import { companyName } from './_fin.js';

const FEED = 'https://www.sec.gov/cgi-bin/browse-edgar?action=getcurrent&type=8-K&company=&dateb=&owner=include&count=100&output=atom';
const UA = 'EconGlance hello@econglance.com';
const KEY = 'https://live-cache.econglance.internal/filings';
const FRESH_S = 75;
const KEEP_S = 86400;

// 8-K item number -> what happened, most newsworthy first (a filing shows its first match).
const ITEMS = [
  ['1.03', 'Bankruptcy or receivership'], ['4.02', 'Earlier financial statements can no longer be relied on'], ['5.01', 'Change in control'],
  ['1.05', 'Cybersecurity incident'], ['2.02', 'Reported earnings results'], ['2.01', 'Completed an acquisition or sale'], ['2.06', 'Wrote down assets'],
  ['2.05', 'Restructuring or exit costs'], ['3.01', 'Delisting or listing-rule notice'], ['2.04', 'Debt repayment triggered early'],
  ['5.02', 'Executive or director change'], ['1.01', 'Signed a major agreement'], ['1.02', 'Ended a major agreement'], ['2.03', 'Took on new debt'],
  ['3.02', 'Sold unregistered shares'], ['3.03', 'Changed shareholder rights'], ['4.01', 'Changed its auditor'], ['5.07', 'Shareholder vote results'],
  ['5.03', 'Changed its charter or bylaws'], ['7.01', 'Investor update'], ['8.01', 'Company announcement'],
];

export function parseFilings(xml) {
  const out = [];
  const seen = new Set();
  for (const part of String(xml).split('<entry>').slice(1)) {
    const who = /<title>\s*8-K(\/A)?\s+-\s+(.+?)\s+\((\d{10})\)\s+\(Filer\)\s*<\/title>/.exec(part);
    const t = /<updated>([^<]+)<\/updated>/.exec(part);
    const href = /href="(https:\/\/www\.sec\.gov\/Archives\/[^"]+)"/.exec(part);
    const acc = /accession-number=([\d-]+)/.exec(part);
    if (!who || !t || !href || !acc || seen.has(acc[1])) continue;
    const codes = [...part.matchAll(/Item (\d\.\d\d)/g)].map((m) => m[1]);
    const hit = ITEMS.find(([c]) => codes.includes(c));
    if (!hit) continue;
    seen.add(acc[1]);
    out.push({ id: acc[1], cik: +who[3], t: new Date(t[1]).toISOString(), what: hit[1] + (who[1] ? ' (amended)' : ''), u: href[1] });
  }
  return out;
}

async function load(env) {
  const res = await fetch(FEED, { headers: { 'User-Agent': UA, Accept: 'application/atom+xml' }, signal: AbortSignal.timeout(6000) });
  if (!res.ok) throw new Error(`SEC feed ${res.status}`);
  const all = parseFilings(await res.text());
  const known = all.length ? await rpc(env, 'tt_cik_tickers', { p_ciks: [...new Set(all.map((f) => f.cik))].sort((a, b) => a - b) }) : {};
  const filings = all.filter((f) => known[f.cik]).slice(0, 20)
    .map((f) => ({ id: f.id, t: f.t, k: known[f.cik][0], n: companyName(known[f.cik][1]), w: f.what, u: f.u }));
  const data = { at: new Date().toISOString(), filings };
  if (filings.length) {
    try { await caches.default.put(KEY, new Response(JSON.stringify(data), { headers: { 'Content-Type': 'application/json', 'Cache-Control': `public, max-age=${KEEP_S}` } })); } catch { /* not cached this time */ }
  }
  return data;
}

// wait=false (page render): never hold the page for the SEC; use the last copy and refresh it in the background.
export async function liveFilings(env, { wait = true } = {}) {
  let old = null;
  try { const hit = await caches.default.match(KEY); if (hit) old = await hit.json(); } catch { /* cache unavailable */ }
  if (old && Date.now() - Date.parse(old.at) < FRESH_S * 1000) return old;
  const next = load(env).catch((err) => { console.error('live filings', err && err.message); return null; });
  if (!wait) { if (typeof env.__waitUntil === 'function') env.__waitUntil(next); return old || { at: null, filings: [] }; }
  return (await next) || old || { at: null, filings: [] };
}
