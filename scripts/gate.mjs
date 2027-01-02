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

// Sign-up and 13F alert, from the form to the email service, with stand-ins that answer like the real ones. Until December 29, 2026
// the first person to follow an investor got an error: a database function that only saves something answers 204 with no text.
{
  const kitCalls = [];
  const tags = {};
  const pageFetch = globalThis.fetch;
  const reply = (x, status = 200) => new Response(x === null ? null : JSON.stringify(x), { status });
  globalThis.fetch = async (u, o = {}) => {
    const url = String(u), body = o.body ? JSON.parse(o.body) : {};
    if (url.startsWith('https://api.kit.com/v4')) {
      kitCalls.push([url.slice(22), body]);
      return reply(url.endsWith('/tags') ? { tag: { id: 100 + Object.keys(tags).length, name: body.name } } : { ok: true }, 201);
    }
    const fn = (/\/rpc\/(\w+)/.exec(url) || [])[1];
    if (fn === 'tt_subscribe') return reply({ ok: true, follow: body.p_follow.map((slug) => ({ slug })) });
    if (fn === 'tt_kit_tags') return reply(tags);
    if (fn === 'tt_kit_tag_save') { tags[body.p_name] = body.p_tag_id; return reply(null, 204); }
    if (fn === 'tt_events_claim') return reply([{ id: 1, slug: 'test-fund' }]);
    if (fn === 'tt_watch_ask_claim') return reply(true);
    if (fn === 'tt_calendar') return reply({ events: [{ k: 'claims', p: '2026-12-26', t: Math.floor(Date.now() / 1000) + 3600 }] });
    if (fn === 'tt_investor') return reply({ slug: 'test-fund', name: 'Test Fund', person: 'A. Tester', period: '2026-09-30', filed: '2026-11-16', total_value: 1e9, n_positions: 3, counts: {}, buys: [], sells: [], holdings: [] });
    return fn ? reply(null, 204) : new Response('', { status: 503 });
  };
  const mailEnv = { ...env, KIT_API_KEY: 'x', KIT_FORM_ID: '1' };
  const r = await worker.fetch(new Request(`${LIVE}/api/subscribe`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-forwarded-proto': 'https', 'X-TT-Client': 'web', 'Sec-Fetch-Site': 'same-origin', 'User-Agent': 'Mozilla/5.0 (gate)' }, body: JSON.stringify({ email: 'a@example.com', follow: 'test-fund', weekly: '1' }) }), mailEnv, { waitUntil: () => {} });
  const j = await r.json().catch(() => ({}));
  if (r.status !== 200 || !j.ok) problems.push(`email sign-up: status ${r.status}, ${j.message || 'no message'}`);
  for (const name of ['weekly-brief', '13f:test-fund']) if (!kitCalls.some(([p, b]) => p === `/tags/${tags[name]}/subscribers` && b.email_address === 'a@example.com')) problems.push(`email sign-up: not tagged ${name}`);
  const { kitSend13f, kitWeeklyDraft } = await import('../functions/_kit.js');
  const sent = await kitSend13f(mailEnv);
  const mail = (kitCalls.find(([p]) => p === '/broadcasts') || [])[1];
  if (sent.sent !== 1 || !mail || !/13F/.test(mail.subject) || !mail.content || mail.subscriber_filter[0].any[0].ids.some((x) => !x)) problems.push(`13F alert email: ${JSON.stringify(sent)}, ${mail ? 'incomplete' : 'no broadcast'}`);
  // The owner's test copy of the weekly brief must stay a draft: no send time, no recipients.
  kitCalls.length = 0;
  await kitWeeklyDraft(mailEnv).catch((err) => problems.push(`weekly brief draft: ${err.message}`));
  const draft = (kitCalls.find(([p]) => p === '/broadcasts') || [])[1];
  if (!draft || draft.send_at !== null || draft.subscriber_filter || !draft.subject || !draft.content) problems.push('weekly brief draft: missing, or it would be sent');
  globalThis.fetch = pageFetch;
}

// One calendar. A stand-in answer with every kind of release, all in the current week: each kind has to be on the calendar page, and each
// main one on /this-week, in the weekly email and in the home page's countdown. Until December 30, 2026 those three used an older list of
// ten kinds, and the weekly email called a week with Fed minutes and jobless claims quiet.
{
  const { KINDS, shape, isMain } = await import('../functions/_cal.js');
  const { weekWindow } = await import('../functions/this-week.js');
  const { weeklyContent } = await import('../functions/_email.js');
  const w = weekWindow(), noon = Date.parse(`${w.end}T17:00:00Z`) / 1000 - 2 * 86400;   // Friday of the week the pages show
  const events = Object.keys(KINDS).map((k, i) => ({ k, p: k === 'auction' ? '10-Year' : k === 'gdp' ? '2026Q4' : ['claims', 'fomc', 'minutes', 'holiday'].includes(k) ? w.start : '2026-12', e: k === 'gdp' ? 'Advance' : k === 'umich' ? 'Final' : k === 'productivity' ? 'P' : undefined, t: noon + i * 60, n: k === 'speech' ? 'Speech - Chair Tester' : k === 'holiday' ? 'Test Day' : undefined }));
  const pageFetch = globalThis.fetch;
  globalThis.fetch = async (u) => { const fn = (/\/rpc\/(\w+)/.exec(String(u)) || [])[1]; return new Response(fn === 'tt_calendar' ? JSON.stringify({ events }) : fn === 'tt_today' ? JSON.stringify({ brief: {} }) : 'null', { status: fn ? 200 : 503 }); };
  const all = shape({ events }), main = all.filter(isMain), text = (s) => s.replace(/&#39;/g, "'").replace(/&amp;/g, '&');
  if (all.length !== events.length || main.length < 20) problems.push(`calendar: ${all.length} of ${events.length} kinds, ${main.length} main ones`);
  const [cal, week, home] = await Promise.all(['/economic-calendar', '/this-week', '/'].map(open));
  const mail = await weeklyContent(env).catch((err) => { problems.push(`weekly email: ${err.message}`); return { body: '' }; });
  for (const x of all) if (!cal.body.includes(`data-id="${x.id}"`)) problems.push(`calendar page: ${x.name} is missing`);
  for (const x of main) {
    if (!week.body.includes(`data-id="${x.id}"`)) problems.push(`/this-week: ${x.name} is missing`);
    if (!text(mail.body).includes(x.name)) problems.push(`weekly email: ${x.name} is missing`);
  }
  if (main.some((x) => !x.past) && !home.body.includes('data-clock="next"')) problems.push('home page: no countdown to the next release');
  // An empty calendar has to stop the email and the page, not turn into "a quiet week".
  events.length = 0;
  if (await weeklyContent(env).then(() => true, () => false)) problems.push('weekly email: goes out even when the calendar is empty');
  if ((await open('/this-week')).status !== 503) problems.push('/this-week: shows an empty calendar as a quiet week');
  globalThis.fetch = pageFetch;
}

// Stress gauge: the published index with its sign, zero in the middle; and one VIX on the whole home page.
{
  const { stressGauge, fearGauge, SHOW_FEAR } = await import('../functions/_home.js');
  for (const [v, label, turn] of [[10, 'Extreme fear', -1], [44, 'Fear', -1], [50, 'Neutral', 0], [56, 'Greed', 1], [90, 'Extreme greed', 1]]) {
    const h = fearGauge({ score: v, week: 46, d: '2026-12-31', parts: {} }), b = +(/--b:(-?[\d.]+)deg/.exec(h) || [])[1];
    if (!h.includes(`mood-label">${label}<`) || Math.sign(b) !== turn || !h.includes('not CNN’s')) problems.push(`fear and greed gauge: ${v} is shown wrong (${b} degrees)`);
  }
  for (const [v, label, turn] of [[-0.72, 'Below-average', -1], [0, 'About average', 0], [1.5, 'Above-average', 1]]) {
    const h = stressGauge({ value: v, week: -0.24, as_of: '2026-12-25' }), b = +(/--b:(-?[\d.]+)deg/.exec(h) || [])[1];
    if (!h.includes(label) || Math.sign(b) !== turn) problems.push(`stress gauge: ${v} is shown as the wrong side (${b} degrees)`);
  }
  const pageFetch = globalThis.fetch;
  const pts = Array.from({ length: 40 }, (_, i) => [new Date(Date.UTC(2026, 10, 1 + i)).toISOString().slice(0, 10), 15 + (i % 5)]);
  const answer = { tt_today: { brief: { market_date: '2026-12-31', markets: [{ name: 'VIX', value: 17.69, chg: 0.87, chg_pct: 5.17 }] }, mood: { value: -0.72, week: -0.24, as_of: '2026-12-25' } },
    tt_home_markets: [{ id: 'VIXCLS', grp: 'Markets', name: 'VIX', unit: '', source: 'Cboe', date: '2026-12-30', value: 16.82, prev: 15.55 }], tt_obs: { VIXCLS: [...pts, ['2026-12-30', 16.82]] },
    tt_series: { series: { series_id: 'VIXCLS', name: 'VIX', category: 'Markets', unit: 'index', frequency: 'daily', display: 'level', agency: 'Cboe' }, points: [] } };
  globalThis.fetch = async (u) => { const fn = (/\/rpc\/(\w+)/.exec(String(u)) || [])[1]; return new Response(JSON.stringify(answer[fn] ?? null), { status: fn ? 200 : 503 }); };
  const home = (await open('/')).body;
  if (!home.includes('Financial stress gauge')) problems.push('home page: no gauge when the fear and greed index is missing');
  answer.tt_fear_greed = { d: '2026-12-31', score: 43, week: 47, parts: { vix: [65, '2026-12-31'] } };
  const withFear = (await open('/')).body;
  if (withFear.includes('Fear and greed gauge') !== SHOW_FEAR || withFear.includes('Financial stress gauge') === SHOW_FEAR) problems.push(`home page: the fear and greed gauge should be ${SHOW_FEAR ? 'shown' : 'hidden'}`);
  if (/17\.69/.test(home) || (home.match(/16\.82/g) || []).length < 2) problems.push('home page: shows a VIX close that is not from FRED');
  // An indicator without a latest value must not go out as a page that says "—".
  if ((await open('/indicator/VIXCLS')).status !== 503) problems.push('/indicator: a page goes out without its latest value');
  globalThis.fetch = pageFetch;
}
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
