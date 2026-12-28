// Shared helpers for Cloudflare Pages Functions.

// Call a Supabase RPC with the server-side secret key (never sent to browsers).
// Read-only calls are kept in the edge cache: a copy younger than FRESH_S is
// used without asking Supabase (less database load and egress), and an older
// copy is served if Supabase is slow or down, so pages keep working.
const WRITES = /^tt_(sub|subscribe|outbox|queue|kit|event|fc_submit|fc_tick|watch)/;
const FRESH_S = 300;
const KEEP_S = 7 * 86400;
// A copy older than this is not served instantly; the visitor waits for fresh data (copy only used if Supabase fails).
const SWR_MAX_S = 3600;
const TIMEOUT_MS = 8000;

async function cacheKey(fn, body) {
  const digest = await crypto.subtle.digest('SHA-1', new TextEncoder().encode(body));
  const hex = [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
  return new Request(`https://rpc-cache.econglance.internal/${fn}/${hex}`);
}

// fresh: seconds a cached copy counts as current (default 5 minutes).
// swr: how old a copy may be and still be shown while a new one loads (shorter where minutes matter).
export async function rpc(env, fn, args = {}, { fresh = FRESH_S, swr = SWR_MAX_S } = {}) {
  if (!env.SUPABASE_SECRET_KEY) throw new Error('SUPABASE_SECRET_KEY is not set');
  const body = JSON.stringify(args);
  const cache = !WRITES.test(fn) && typeof caches !== 'undefined' ? caches.default : null;
  let key = null;
  let stale = null;
  if (cache) {
    try {
      key = await cacheKey(fn, body);
      stale = await cache.match(key);
    } catch { /* cache unavailable: go to Supabase */ }
  }
  const load = async () => {
    const res = await fetch(`${env.SUPABASE_URL}/rest/v1/rpc/${fn}`, {
      method: 'POST',
      headers: {
        apikey: env.SUPABASE_SECRET_KEY,
        Authorization: `Bearer ${env.SUPABASE_SECRET_KEY}`,
        'Content-Type': 'application/json',
      },
      body,
      signal: cache ? AbortSignal.timeout(TIMEOUT_MS) : undefined,
    });
    if (!res.ok) throw new Error(`Supabase ${fn} failed: ${res.status}`);
    const text = await res.text();
    if (cache && key) {
      try {
        await cache.put(key, new Response(text, { headers: { 'Content-Type': 'application/json', 'Cache-Control': `public, max-age=${KEEP_S}`, 'x-fetched': String(Date.now()) } }));
      } catch { /* not cached this time */ }
    }
    return text;
  };
  if (stale) {
    const age = Date.now() - Number(stale.headers.get('x-fetched') || 0);
    if (age < fresh * 1000) return stale.json();
    // Copy under an hour old (or swr): answer with it now and refresh it in the background (stale-while-revalidate).
    if (age < swr * 1000 && typeof env.__waitUntil === 'function') {
      env.__waitUntil(load().catch(() => {}));
      return stale.json();
    }
  }
  try {
    const text = await load();
    return text ? JSON.parse(text) : null; // functions that only save something answer 204 with no text
  } catch (err) {
    if (stale) return stale.json();
    throw err;
  }
}

// Returns the signed-in Supabase user for a Bearer token, or null.
export async function getUser(env, request) {
  const auth = request.headers.get('Authorization') || '';
  const m = auth.match(/^Bearer\s+(.+)$/i);
  if (!m) return null;
  const res = await fetch(`${env.SUPABASE_URL}/auth/v1/user`, {
    headers: { apikey: env.SUPABASE_PUBLISHABLE_KEY, Authorization: `Bearer ${m[1]}` },
  });
  if (!res.ok) return null;
  const user = await res.json();
  return user && user.id ? user : null;
}

export function json(data, { status = 200, maxAge = 0, isPrivate = false } = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': isPrivate ? 'private, no-store' : `public, max-age=${maxAge}`,
      'X-Robots-Tag': 'noindex',
    },
  });
}

// Edge cache wrapper for public (anonymous) responses.
export async function cached(request, ctx, ttlSeconds, produce) {
  const cache = caches.default;
  const key = new Request(new URL(request.url).toString(), { method: 'GET' });
  const hit = await cache.match(key);
  if (hit) return hit;
  const res = await produce();
  if (res.ok) {
    const copy = new Response(res.body, res);
    copy.headers.set('Cache-Control', `public, max-age=${ttlSeconds}`);
    ctx.waitUntil(cache.put(key, copy.clone()));
    return copy;
  }
  return res;
}

export function escapeHtml(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

export const SERIES_ID = /^[A-Z0-9]{2,20}$/;
