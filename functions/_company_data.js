// Company financials: summary and peers from Supabase, history from Cloudflare R2 (binding FIN) once the
// financials pipeline publishes there. Without the binding it falls back to the old all-in-Supabase RPC.
import { rpc } from './_lib.js';

const LIMITS = { annual: 5, balance: 5, holdings: 6, quarterly: 4 };

export async function companyData(env, ticker, full) {
  if (env.FIN && typeof env.FIN.get === 'function') {
    try {
      const meta = await rpc(env, 'tt_company_meta', { p_ticker: ticker });
      if (!meta) return null;
      const obj = await env.FIN.get(`fin/company/${meta.cik}.json`);
      if (obj) {
        const h = await obj.json();
        const out = { ...meta, full: !!full, years_available: h.years_available, splits: h.splits || null };
        for (const k of Object.keys(LIMITS)) out[k] = h[k] == null ? null : full ? h[k] : h[k].slice(0, LIMITS[k]);
        return out;
      }
    } catch (err) { /* fall through to the RPC */ }
  }
  return rpc(env, 'tt_company', { p_ticker: ticker, p_full: !!full });
}
