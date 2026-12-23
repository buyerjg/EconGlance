// Reads Search Console for the site watch: impressions per day, when Google last opened each sitemap, and whether pages are
// indexed. Read-only. Needs the secret GSC_KEY: the JSON key of a Google service account that was added to each property as a
// user with "Restricted" rights. Runs with the 10-minute cron and does one small piece of work each time (scripts/sql/
// 2026-12-23-site-watch-google.sql decides which); without the key it does nothing.
import { rpc } from './_lib.js';

const API = 'https://searchconsole.googleapis.com';
const b64 = (x) => btoa(typeof x === 'string' ? x : String.fromCharCode(...new Uint8Array(x))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

export async function googleToken(key, now = Date.now()) {
  const der = Uint8Array.from(atob(key.private_key.replace(/-----[^-]+-----|\s/g, '')), (c) => c.charCodeAt(0));
  const k = await crypto.subtle.importKey('pkcs8', der, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign']);
  const iat = Math.floor(now / 1000) - 10;
  const head = `${b64(JSON.stringify({ alg: 'RS256', typ: 'JWT' }))}.${b64(JSON.stringify({ iss: key.client_email, scope: 'https://www.googleapis.com/auth/webmasters.readonly', aud: 'https://oauth2.googleapis.com/token', iat, exp: iat + 3600 }))}`;
  const jwt = `${head}.${b64(await crypto.subtle.sign('RSASSA-PKCS1-v1_5', k, new TextEncoder().encode(head)))}`;
  const r = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: jwt }) });
  const j = await r.json().catch(() => ({}));
  if (!j.access_token) throw new Error(`sign-in ${r.status} ${j.error || ''}`);
  return j.access_token;
}

export async function gscTick(env, now = Date.now()) {
  if (!env.GSC_KEY) return null;
  const job = await rpc(env, 'tt_watch_gsc_next', { p_n: 10 });
  if (!job || (!job.site && !job.pages.length)) return null;
  const out = { site: job.site ? job.site.id : null, pages: [] };
  try {
    const token = await googleToken(JSON.parse(env.GSC_KEY), now);
    const call = async (path, body) => {
      const r = await fetch(API + path, { method: body ? 'POST' : 'GET', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(`${r.status} ${String((j.error && j.error.message) || '').slice(0, 150)}`);
      return j;
    };
    if (job.site) {
      const prop = `/webmasters/v3/sites/${encodeURIComponent(job.site.gsc)}`;
      const day = (n) => new Date(now + n * 86400e3).toISOString().slice(0, 10);
      const perf = await call(`${prop}/searchAnalytics/query`, { startDate: day(-20), endDate: day(0), dimensions: ['date'], dataState: 'all' });
      const maps = (await call(`${prop}/sitemaps`)).sitemap || [];
      const all = [...maps];
      for (const m of maps.filter((x) => x.isSitemapsIndex).slice(0, 2)) all.push(...((await call(`${prop}/sitemaps?sitemapIndex=${encodeURIComponent(m.path)}`)).sitemap || []));
      out.days = (perf.rows || []).map((r) => ({ day: r.keys[0], clicks: r.clicks, impressions: r.impressions, position: r.position }));
      out.maps = [...new Map(all.map((m) => [m.path, m])).values()].map((m) => ({ path: m.path.replace(/^https?:\/\/[^/]+/, ''), read_at: m.lastDownloaded || null, errors: Number(m.errors || 0), warnings: Number(m.warnings || 0), pages: (m.contents || []).reduce((s, c) => s + Number(c.submitted || 0), 0) }));
    }
    for (const p of job.pages) {
      try {
        const i = ((await call('/v1/urlInspection/index:inspect', { inspectionUrl: p.url, siteUrl: p.gsc })).inspectionResult || {}).indexStatusResult || {};
        out.pages.push({ id: p.id, url: p.url, verdict: i.verdict || null, state: i.coverageState || null, crawled_at: i.lastCrawlTime || null });
      } catch (err) {
        out.pageError = String(err.message);
        break; // quota or a passing fault: the rest waits for the next round
      }
    }
  } catch (err) {
    out.error = String((err && err.message) || err);
  }
  await rpc(env, 'tt_watch_gsc_save', { p: out });
  return { site: out.site, days: (out.days || []).length, maps: (out.maps || []).length, pages: out.pages.length, error: out.error || out.pageError };
}
