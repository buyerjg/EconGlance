// Shared by the playbooks built from investing books (Lynch, Fisher, Pabrai, Bogle, Dorsey, Marks, Damodaran, Thorndike, Schwed, Lowenstein).
// Company figures: fin/books.json in R2 (scripts/financials.py, book_rows). Prices: medians implied by 13F filings.
// The calculators and saved forms on these pages run in the browser (public/books.js).
import { rpc, escapeHtml as e } from './_lib.js';
import { page, html, SITE_NAME } from './_layout.js';
import { TICKER, companyName, companyLink } from './_fin.js';

export const has = (v) => v !== null && v !== undefined;
export const p0 = (v) => (has(v) ? `${v < 0 ? '−' : ''}${Math.abs(v).toFixed(0)}%` : '—');
export const p1 = (v) => (has(v) ? `${v < 0 ? '−' : ''}${Math.abs(v).toFixed(1)}%` : '—');
export const sg = (v, d = 0) => (has(v) ? `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v).toFixed(d)}%` : '—');
export const usd = (v) => (has(v) ? `${v < 0 ? '−' : ''}$${Math.abs(+v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : '—');
export const mil = (v) => { // $ millions
  if (!has(v)) return '—';
  const a = Math.abs(v), s = v < 0 ? '−' : '';
  return a >= 1e6 ? `${s}$${(a / 1e6).toFixed(2)} trillion` : a >= 1e3 ? `${s}$${(a / 1e3).toFixed(1)} billion` : `${s}$${a.toFixed(0)} million`;
};
export const short = (v) => mil(v).replace(' trillion', 'T').replace(' billion', 'B').replace(' million', 'M');
export const day = (d) => new Date(d + 'T12:00:00Z').toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
export const n0 = (v) => (+v).toLocaleString('en-US');
export const pill = (v, yes = 'Pass', no = 'Fail', none = 'No data') => (v === true ? `<span class="pill up">${yes}</span>` : v === false ? `<span class="pill down">${no}</span>` : `<span class="pill flat">${none}</span>`);
export const num = (v) => `<td class="num">${v}</td>`;

// All companies as objects, with a price (px) from the latest 13F quarter where we have one.
export async function loadBooks(env) {
  const [data, p] = await Promise.all([
    env.FIN && env.FIN.get ? env.FIN.get('fin/books.json').then((o) => (o ? o.json() : null)) : null,
    rpc(env, 'tt_13f_prices').catch(() => null),
  ]);
  if (!data || !Array.isArray(data.rows)) return null;
  const px = (p && p.px) || {}, period = p && p.period ? day(p.period) : 'the latest quarter-end';
  const rows = data.rows.map((a) => {
    const r = {};
    for (let i = 0; i < data.cols.length; i++) r[data.cols[i]] = a[i];
    r.px = has(px[r.cik]) ? +px[r.cik] : null;
    // Price and share count on different bases (another share class, or a split since the last annual report).
    if (r.px && r.eps > 0 && r.px / r.eps < 2.5) r.px = null;
    return r;
  });
  return { rows, period, built: data.built };
}
export const wanted = (url) => (url.searchParams.get('t') || '').trim().toUpperCase().slice(0, 12);
export const pick = (L, raw) => (L && TICKER.test(raw) ? L.rows.find((r) => r.ticker === raw) || null : null);
export const nameLink = (r) => `<a href="${companyLink(r.ticker)}">${e(companyName(r.name))} (${e(r.ticker)})</a>`;
export const coCell = (r, path) => `<td><a href="${path}?t=${encodeURIComponent(r.ticker)}#result"><strong>${e(r.ticker)}</strong></a> <span class="muted">${e(companyName(r.name))}</span></td>`;
export const tickerForm = (path, raw, label, button, ph = 'COST') => `<form class="controls" method="get" action="${path}#result"><label>${label} <input type="text" name="t" value="${e(raw)}" placeholder="Ticker, e.g. ${ph}" autocomplete="off" maxlength="12" required></label><button type="submit" class="btn">${button}</button></form>`;
// The same form with a box for today's price. Without one the pages use the latest quarter-end price from 13F filings.
export const typedPrice = (url) => { const v = parseFloat(url.searchParams.get('p')); return v > 0 && v < 1e6 ? v : null; };
export const priceForm = (path, raw, px, label, button, ph = 'COST') => `<form class="controls" method="get" action="${path}#result"><label>${label} <input type="text" name="t" value="${e(raw)}" placeholder="Ticker, e.g. ${ph}" autocomplete="off" maxlength="12" required></label><label>Price today, $ <input type="number" name="p" step="0.01" min="0" inputmode="decimal" value="${px || ''}" placeholder="Optional"></label><button type="submit" class="btn">${button}</button></form>`;
export const missing = (raw) => `<div class="panel" id="result"><p>We could not find annual figures for “${e(raw)}”. These pages cover about 1,700 US-listed companies that file 10-K reports.</p></div>`;
export const unavailable = (title) => html(page({ title: `${title} | ${SITE_NAME}`, description: '', body: `<h1>${e(title)}</h1><p class="note">Data is temporarily unavailable.</p>` }), { status: 503, maxAge: 0 });

// Percent of net income turned into free cash flow, net cash a share and similar figures used on more than one page.
export const netCashPerShare = (r) => (r.fin || !has(r.ltd) || !(has(r.cash) || has(r.secs)) || !r.sh ? null : ((r.cash || 0) + (r.secs || 0) - r.ltd) / r.sh);
export const years = (r) => `${r.n} fiscal year${r.n === 1 ? '' : 's'}`;

export const BOOKS_JS = '<script src="/books.js?v=27" defer></script>';
export function bookPage(url, { slug, who, name, title, description, body, faq, js = true }) {
  const path = `/playbooks/${slug}`;
  return html(page({
    title: `${title} | ${SITE_NAME}`, description, canonical: url.origin + path,
    body: `<p class="crumbs"><a href="/playbooks">Investor playbooks</a> · ${e(who)}</p>\n${body}`,
    jsonld: { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) },
    crumbs: [['Home', '/'], ['Investor playbooks', '/playbooks'], [name, path]],
    scripts: js ? BOOKS_JS : '',
  }), { maxAge: 3600 });
}
// A number box for a calculator form.
export const field = (label, name, val, step = 1, extra = '') => `<label>${label} <input type="number" name="${name}" step="${step}" inputmode="decimal" value="${val}" ${extra}></label>`;
export const faqHtml = (faq) => `<h2 id="faq">Questions</h2>\n<div class="faq">${faq.map(([q, a]) => `<h3>${e(q)}</h3><p>${e(a)}</p>`).join('')}</div>`;
// One yes/no question of a scorecard. The browser script reads data-q.
export const ask = ([id, q, how], extra = '') => `<fieldset class="mq" data-q="${id}"><legend>${e(q)}</legend><p class="muted small">${how}</p>${extra}<div class="mq-a"><label><input type="radio" name="${id}" value="y"> Yes</label><label><input type="radio" name="${id}" value="n"> No</label><label><input type="radio" name="${id}" value="u"> Don’t know</label></div></fieldset>`;
export const saveBar = '<p class="mq-actions"><button type="button" class="btn" data-copy>Copy my answers</button> <button type="button" class="link-btn" data-clear>Clear everything</button> <span data-status role="status" class="muted"></span></p>';
export const source = (book, extra = '') => `<h2>Source and limits of this page</h2>\n<p class="note">Based on ${book}, in our own words. ${extra}We are not affiliated with or endorsed by the author or the publisher. A page like this is a place to start research, not a recommendation. Not investment advice.</p>`;
export const secNote = (L) => `Company figures come from XBRL filings with the SEC, rebuilt daily${L ? `; last built ${e(L.built || '')}` : ''}. Per-share figures are adjusted for splits we detect, so a few may be misread. Prices filled in are medians implied by 13F filings${L ? ` for ${e(L.period)}` : ''}; type today’s price for a current answer. `;
