// Runs before every deploy (wrangler.jsonc "build"). A failure stops the deploy and the live site stays as it is.
//   1. Every page that needs no live data must render: status 200, a title, a matching canonical, no "undefined" or "NaN".
//   2. No more than LIMIT new pages for search engines at once, and none lost in bulk. In December 2026 about 9,800 pages
//      went out within days and Google stopped showing the site. publish-allow.json lifts the limit for one day, with a reason.
import fs from 'node:fs';

const LIMIT = 20;
const LIVE = 'https://econglance.com';
const realFetch = globalThis.fetch;
const problems = [];

async function liveUrls() {
  if (process.env.GATE_LIVE) return new Set(fs.readFileSync(process.env.GATE_LIVE, 'utf8').split('\n').filter(Boolean)); // for tests
  const get = async (u) => { const r = await realFetch(u, { headers: { 'user-agent': 'EconGlance-gate/1.0' }, signal: AbortSignal.timeout(20000) }); if (!r.ok) throw new Error(`${u} ${r.status}`); return r.text(); };
  const locs = (x) => [...x.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1].replace(/&amp;/g, '&'));
  const parts = await Promise.all(locs(await get(`${LIVE}/sitemap.xml`)).map((u) => get(u).then(locs)));
  return new Set(parts.flat());
}

// Render without the database: data calls answer "nothing", the rest of the network is closed.
globalThis.caches = { default: { match: async () => undefined, put: async () => {} } };
globalThis.fetch = async (u) => new Response(/\/rpc\//.test(String(u)) ? 'null' : '', { status: /\/rpc\//.test(String(u)) ? 200 : 503 });
const log = console.error; console.error = () => {};
const worker = (await import('../src/worker.js')).default;
const env = { SUPABASE_SECRET_KEY: 'x', SUPABASE_URL: 'https://x.test', SITE_URL: LIVE, FIN: { get: async () => null, put: async () => {} } };
const open = async (p) => { const r = await worker.fetch(new Request(LIVE + p, { headers: { 'x-forwarded-proto': 'https' } }), env, { waitUntil: () => {} }); return { status: r.status, body: await r.text() }; };

const index = await open('/sitemap.xml');
const sections = [...index.body.matchAll(/<loc>[^<]*\?s=([a-z0-9-]+)<\/loc>/g)].map((m) => m[1]);
const mine = new Set();
for (const s of sections) for (const m of (await open(`/sitemap.xml?s=${s}`)).body.matchAll(/<loc>([^<]+)<\/loc>/g)) mine.add(m[1].replace(/&amp;/g, '&'));
// Every playbook linked on /playbooks has to be in the sitemap too: five new ones were forgotten on December 24, 2026.
for (const m of new Set([...(await open('/playbooks')).body.matchAll(/href="(\/playbooks\/[a-z0-9-]+)"/g)].map((x) => x[1]))) if (![...mine].some((u) => u.endsWith(m))) problems.push(`${m}: on /playbooks, but not in the sitemap`);
if (mine.size < 300) problems.push(`the sitemap has only ${mine.size} pages without live data`);

// Pages that do not depend on data: every playbook, calculator and article written in code, and the information pages.
const pages = [...mine].map((u) => u.slice(LIVE.length) || '/').filter((p) => /^\/(playbooks|calculators|analysis)(\/|$)|^\/(about|privacy|terms|contact|compare)$|-calculator$/.test(p));
let rendered = 0;
for (const p of pages) {
  const { status, body } = await open(p);
  if (status === 503 || /temporarily unavailable/i.test(body)) continue; // needs data
  rendered += 1;
  if (status !== 200) problems.push(`${p}: status ${status}`);
  else {
    if (!/<title>[^<]+<\/title>/.test(body)) problems.push(`${p}: no title`);
    if (/>\s*(undefined|NaN|\[object Object\])\s*</.test(body)) problems.push(`${p}: shows undefined or NaN`);
    const c = (/<link[^>]*rel="canonical"[^>]*href="([^"]+)"/.exec(body) || [])[1];
    if (!c || c.replace(/\/$/, '') !== (LIVE + p).replace(/\/$/, '')) problems.push(`${p}: canonical is ${c || 'missing'}`);
    if (/<meta[^>]*name="robots"[^>]*noindex/i.test(body)) problems.push(`${p}: noindex, but in the sitemap`);
  }
}
if (rendered < 30) problems.push(`only ${rendered} pages could be rendered`);
console.error = log;

console.log(`gate: ${rendered} pages rendered, ${mine.size} pages for search engines from code alone`);
const allow = JSON.parse(fs.readFileSync(new URL('../publish-allow.json', import.meta.url), 'utf8'));
const today = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
const extra = allow.date === today ? allow : { new: 0, removed: 0 };
try {
  const live = await liveUrls();
  const added = [...mine].filter((u) => !live.has(u));
  const cap = Math.max(LIMIT, extra.new || 0);
  console.log(`gate: ${added.length} new against the live sitemap of ${live.size} (limit ${cap})`);
  if (added.length > cap) problems.push(`${added.length} new pages for search engines, limit ${cap}: ${added.slice(0, 5).map((u) => u.slice(LIVE.length)).join(', ')} … Publish about 20 first, check that Google indexes them, then add more. To go ahead anyway, fill in publish-allow.json.`);
  // Lost pages: whole families that exist only in code. Data-driven families are watched once a day in the database.
  const family = (u) => u.slice(LIVE.length).split('/')[1];
  const mineFam = new Set([...mine].map(family));
  const lost = [...live].filter((u) => mineFam.has(family(u)) && !mine.has(u) && /^\/(playbooks|calculators|analysis)\//.test(u.slice(LIVE.length)));
  const lostCode = lost.filter((u) => !/\/analysis\//.test(u)); // some articles live in the database
  if (lostCode.length > Math.max(3, extra.removed || 0)) problems.push(`${lostCode.length} pages would disappear: ${lostCode.slice(0, 5).map((u) => u.slice(LIVE.length)).join(', ')}`);
} catch (err) {
  console.log(`gate: live sitemap not reachable (${err.message}); page limit not checked`);
}

if (problems.length) {
  console.error(`\nDEPLOY STOPPED by scripts/gate.mjs:\n- ${problems.slice(0, 20).join('\n- ')}\n`);
  process.exit(1);
}
console.log('gate: ok');
process.exit(0);
