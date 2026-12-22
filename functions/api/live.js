import { json } from '../_lib.js';
import { liveFilings } from '../_live.js';

// GET /api/live — newest company filings for the home page's live list.
export async function onRequestGet({ env }) {
  const data = await liveFilings(env);
  return json(data, { maxAge: 30, status: data.filings.length ? 200 : 503 });
}
