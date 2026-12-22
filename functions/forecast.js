import { rpc, escapeHtml as e } from './_lib.js';
import { page, html, SITE_NAME } from './_layout.js';
import { faqHtml, faqLd } from './_monthly.js';
import { subscribeForm } from './_moves.js';
import { DECISIONS } from './fomc.js';
import { KINDS, openQuestions, closedQuestions, history, past, lastPrint, fmt, comesOut } from './_forecast.js';

const dayLong = (iso) => new Date(iso + 'T00:00:00Z').toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' });
const dayFull = (iso) => new Date(iso + 'T00:00:00Z').toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', timeZone: 'UTC' });
const short = (q, d) => (KINDS[q.kind].quarterly ? `Q${Math.floor((+d.slice(5, 7) - 1) / 3) + 1} ’${d.slice(2, 4)}` : new Date(d + 'T00:00:00Z').toLocaleDateString('en-US', { month: 'short', timeZone: 'UTC' }) + ` ’${d.slice(2, 4)}`);
const clock = (q) => (q.kind === 'fed' ? ['2\u00a0p.m.', '1:30\u00a0p.m.'] : ['8:30\u00a0a.m.', '8\u00a0a.m.']);

// Past values as a line, with an empty slot on the right where the visitor's forecast goes (moved by forecast.js).
const W = 340, H = 140, L = 14, R = 34, T = 22, B = 24;
function chart(q, pts) {
  if (pts.length < 3) return '';
  const k = KINDS[q.kind], ys = pts.map((p) => p[1]);
  const lo0 = Math.min(...ys), hi0 = Math.max(...ys), pad = Math.max((hi0 - lo0) * 0.45, k.step * 4);
  const lo = lo0 - pad, hi = hi0 + pad;
  const x = (i) => L + (i / pts.length) * (W - L - R), y = (v) => T + (1 - (v - lo) / (hi - lo)) * (H - T - B);
  const last = pts[pts.length - 1], xl = x(pts.length - 1), xn = x(pts.length);
  const line = pts.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p[1]).toFixed(1)}`).join('');
  const zero = lo < 0 && hi > 0 ? `<line class="fc-zero" x1="${L}" x2="${W - R}" y1="${y(0).toFixed(1)}" y2="${y(0).toFixed(1)}"/>` : '';
  return `<svg class="fc-chart" viewBox="0 0 ${W} ${H}" data-lo="${lo}" data-hi="${hi}" data-t="${T}" data-h="${H - T - B}" data-xl="${xl.toFixed(1)}" data-yl="${y(last[1]).toFixed(1)}" role="img" aria-label="${e(k.name)}, last ${pts.length} readings, from ${e(fmt(q.kind, pts[0][1]))} in ${e(short(q, pts[0][0]))} to ${e(fmt(q.kind, last[1]))} in ${e(short(q, last[0]))}">
<rect class="fc-slot" x="${(xn - 13).toFixed(1)}" y="${T - 14}" width="26" height="${H - T - B + 22}" rx="4"/>${zero}
<path class="fc-line" d="${line}"/>${pts.map((p, i) => `<circle class="fc-pt" cx="${x(i).toFixed(1)}" cy="${y(p[1]).toFixed(1)}" r="2.4"><title>${e(short(q, p[0]))}: ${e(fmt(q.kind, p[1]))}</title></circle>`).join('')}
<text class="axis" x="${(xl + 6).toFixed(1)}" y="${(y(last[1]) - 9).toFixed(1)}" text-anchor="end">${e(fmt(q.kind, last[1]))}</text>
<text class="axis" x="${L}" y="${H - 6}">${e(short(q, pts[0][0]))}</text><text class="axis" x="${(xn + 13).toFixed(1)}" y="${H - 6}" text-anchor="end">${e(short(q, q.d))}</text>
<path class="fc-ext" d=""/><g class="fc-hand" transform="translate(${xn.toFixed(1)} ${y(last[1]).toFixed(1)})"><circle class="fc-hit" r="20"/><circle class="fc-dot" r="7"/></g></svg>`;
}

const avg = (a) => a.reduce((x, y) => x + y, 0) / a.length;
// What to check before choosing, worked out from the same official series.
function clue(q, S, F) {
  const k = KINDS[q.kind];
  if (q.kind === 'fed') {
    const done = DECISIONS.filter((d) => F[d] && F[d].hi_after != null).slice(-6).reverse();
    const cur = F[q.date] || {};
    return `<p>${cur.hi_before != null ? `The target range going in is ${(+cur.lo_before).toFixed(2)}–${(+cur.hi_before).toFixed(2)}%.` : ''}${cur.mkt && cur.mkt.DGS2 && cur.mkt.DGS2[0] != null ? ` The 2-year Treasury yield, which moves with expected Fed policy, is ${(+cur.mkt.DGS2[0]).toFixed(2)}%.` : ''}</p>${done.length ? `<p>Recent decisions: ${done.map((d) => `<a href="/fomc/${d.slice(0, 7)}">${dayLong(d).replace(/^\w+, /, '')}</a> ${fmt('fed', Math.round((F[d].hi_after - F[d].hi_before) * 100)).toLowerCase()}`).join(', ')}.</p>` : ''}`;
  }
  const h = past(S, q, 24).map((p) => p[1]);
  if (h.length < 6) return '';
  if (q.kind === 'cpi' || q.kind === 'pce') {
    const get = (n) => { const t = new Date(q.d + 'T00:00:00Z'); t.setUTCMonth(t.getUTCMonth() - n); const p = (S[k.series] || []).find((x) => x[0] === t.toISOString().slice(0, 10)); return p ? +p[1] : null; };
    const prev = get(1), base = get(12), base1 = get(13);
    if (!prev || !base) return '';
    const mid = base1 ? Math.round((base / base1 - 1) * 1000) / 10 + 0 : 0.2;
    const ms = [-0.2, -0.1, 0, 0.1, 0.2].map((x) => Math.round((mid + x) * 10) / 10 + 0);
    const sa = q.kind === 'cpi' ? ' before seasonal adjustment' : '';
    return `<p>The 12-month rate drops a month from a year ago and adds the new one. ${base1 ? `In the same month last year prices changed ${fmt('cpi', mid)}${sa}.` : ''} What each monthly change would mean this time:</p>
<div class="table-wrap"><table class="fc-math"><tbody><tr><th scope="row">Monthly change</th>${ms.map((m) => `<td class="num">${fmt('cpi', m)}</td>`).join('')}</tr><tr><th scope="row">12-month rate</th>${ms.map((m) => `<td class="num"><strong>${fmt('cpi', (prev * (1 + m / 100) / base - 1) * 100)}</strong></td>`).join('')}</tr></tbody></table></div>`;
  }
  if (q.kind === 'jobs') return `<p>Payrolls changed by an average of ${fmt('jobs', avg(h.slice(-3)))} a month over the last three months and ${fmt('jobs', avg(h.slice(-12)))} over the last 12. Single months ranged from ${fmt('jobs', Math.min(...h.slice(-12)))} to ${fmt('jobs', Math.max(...h.slice(-12)))}. Past months include later revisions.</p>`;
  if (q.kind === 'unrate') {
    const big = h.slice(1).filter((v, i) => Math.abs(v - h[i]) > 0.15).length;
    return `<p>Over the last 12 readings the rate stayed between ${fmt('unrate', Math.min(...h.slice(-12)))} and ${fmt('unrate', Math.max(...h.slice(-12)))}. It moved by more than 0.1 point from one reading to the next ${big === 0 ? 'in none' : `in ${big}`} of the last ${h.length - 1}.</p>`;
  }
  return `<p>The last four quarters grew ${h.slice(-4).map((v) => fmt('gdp', v)).join(', ')}, an average of ${fmt('gdp', avg(h.slice(-4)))}. The first estimate relies on partial data for the quarter’s last month and is revised twice.</p>`;
}

const pub = (s) => e(JSON.stringify({ n: (s && s.n) || 0, m: s ? s.m : null, b: (s && s.b) || {} }));

function card(q, S, F, state) {
  const k = KINDS[q.kind], prior = lastPrint(S, q), pts = past(S, q, 12), [out, shut] = clock(q);
  const start = prior == null ? '' : k.fmt === 'pct' ? prior.toFixed(1) : prior;
  const hint = clue(q, S, F);
  const input = k.fmt === 'fed'
    ? `<fieldset class="fc-pick"><legend class="sr-only">Your forecast</legend>${[-50, -25, 0, 25, 50].map((v) => `<label><input type="radio" name="v" value="${v}"${v === 0 ? ' checked' : ''}><span>${fmt('fed', v)}</span></label>`).join('')}</fieldset>`
    : `<div class="fc-num"><button type="button" data-d="-1" aria-label="Lower">−</button><label><span class="sr-only">Your forecast for ${e(k.name)}</span><input type="number" name="v" inputmode="decimal" step="${k.fmt === 'pct' ? '0.1' : '1'}" min="${k.min}" max="${k.max}" value="${start}" required><span class="fc-unit">${k.fmt === 'pct' ? '%' : 'K'}</span></label><button type="button" data-d="1" aria-label="Higher">+</button></div>`;
  return `<form class="fc-card" id="${q.kind}" data-q="${q.id}" data-fmt="${k.fmt}" data-step="${k.step}" data-closes="${q.closes}" data-s="${pub(state[q.id])}" novalidate>
<h3>${e(k.name)}, ${e(q.label)}</h3>
<p class="fc-when">Out ${dayLong(q.date)}, ${out}\u00a0ET. Closes at ${shut}</p>
${chart(q, pts)}
<p class="fc-what">${e(k.what)}.</p>
<div class="fc-row">${input}<button class="btn" type="submit">Save forecast</button></div>
<p class="fc-msg" role="status" aria-live="polite"></p>
<div class="fc-crowd" hidden></div>
${hint ? `<details class="more"><summary>Before you choose</summary>${hint}<p><a href="${KINDS[q.kind].page((KINDS[q.kind].releases().filter((r) => r[1] < q.date).pop() || [q.ref])[0])}">Latest report</a></p></details>` : ''}
</form>`;
}

// GET /forecast
export async function onRequestGet({ env, request }) {
  const url = new URL(request.url);
  const open = openQuestions(), closed = closedQuestions();
  const fomcDates = [...DECISIONS.filter((d) => d < new Date().toISOString().slice(0, 10)).slice(-6), ...open.filter((q) => q.kind === 'fed').map((q) => q.date)];
  const [S, F, state] = await Promise.all([
    history(env).then((x) => x || {}).catch(() => ({})),
    rpc(env, 'tt_fomc', { p_dates: fomcDates }).then((x) => x || {}).catch(() => ({})),
    rpc(env, 'tt_fc_state', { p_ids: [...open, ...closed].map((q) => q.id) }).then((x) => x || {}).catch(() => ({})),
  ]);
  const first = open[0];
  const rows = closed.map((q) => {
    const s = state[q.id] || {}, done = s.a != null;
    return `<tr data-q="${q.id}" data-fmt="${KINDS[q.kind].fmt}"${done ? ` data-a="${s.a}"` : ''}${s.p != null ? ` data-p="${s.p}"` : ''} data-s="${pub(s)}"><td><a href="${q.page}">${e(KINDS[q.kind].name)}, ${e(q.label)}</a><br><span class="small muted">${dayLong(q.date)}</span></td><td class="num"><strong>${done ? fmt(q.kind, s.a) : 'Due soon'}</strong></td><td class="num fc-you">—</td><td class="num">${q.kind === 'fed' ? 'Hold' : fmt(q.kind, s.p)}</td><td class="num">${s.n >= 5 && q.kind !== 'fed' ? fmt(q.kind, +s.m) : '—'}</td></tr>`;
  }).join('');
  const faq = [
    ['How is my forecast scored?', 'We compare it with the first number the agency publishes and show how far off you were. We also show how far off “no change” was, meaning the last published number repeated.'],
    ['Can I change my forecast?', 'Yes, as often as you like until it closes: 8 a.m. Eastern on release day, or 1:30 p.m. for Fed decisions.'],
    ['Do I need an account, and are there prizes?', 'No account, no cost and no prizes. Forecasts have no cash value. They are saved with a random ID kept in this browser, so clearing your browser data or switching devices starts you over.'],
    ['When do I see what other people said?', 'After you save your own forecast, once at least five people have made one. These are forecasts from visitors to this page, not from professional economists.'],
  ];
  const body = `<h1>Forecast the next CPI, jobs report and Fed decision</h1>
<p class="lede">Pick a number for the next big economic release. When the official figure comes out, this page shows how close you were and whether you beat the simplest forecast there is: no change.</p>
<p class="note">Free, no sign-up, no prizes. ${first ? `${e(comesOut(first))}.` : ''}</p>
<div class="stat-row fc-record" hidden></div>
<h2 id="open">Open forecasts</h2>
<noscript><p class="notice">Saving a forecast needs JavaScript. The charts and past readings below work without it.</p></noscript>
<div class="fc-grid">${open.map((q) => card(q, S, F, state)).join('')}</div>
<h2 id="results">Results</h2>
${rows ? `<div class="table-wrap"><table class="fc-results"><thead><tr><th>Release</th><th class="num">Official</th><th class="num">Yours</th><th class="num">No change</th><th class="num">Median forecast</th></tr></thead><tbody>${rows}</tbody></table></div><p class="note">Official figures are the first ones published and stay fixed here even if the agency revises them later. The median appears once five people have made a forecast.</p>` : `<p>The first result is due ${first ? `${dayFull(first.date)}, when ${e(KINDS[first.kind].name)} for ${e(first.label)} is published` : 'after the next release'}.</p>`}
${subscribeForm({ source: 'forecast', title: 'Get next week’s releases by email', text: 'The weekly brief lists what is coming out and what came in, every Monday. Free, unsubscribe any time.' })}
${faqHtml(faq)}
<p>Related: <a href="/economic-calendar">economic calendar</a> · <a href="/this-week">this week in the economy</a> · <a href="/cpi">CPI report</a> · <a href="/jobs-report">jobs report</a> · <a href="/fomc">FOMC meetings</a></p>
<p class="note">Sources: Bureau of Labor Statistics, Bureau of Economic Analysis and Federal Reserve via FRED. For information and fun only, not investment advice.</p>`;
  return html(page({
    title: `Forecast the Next CPI, Jobs Report and Fed Decision | ${SITE_NAME}`,
    description: 'Make your own forecast for the next CPI, core PCE, jobs report, GDP and Fed decision, then see how close you were when the official number comes out. Free, no sign-up.',
    canonical: `${url.origin}/forecast`, path: '/forecast', body, jsonld: faqLd(faq),
    crumbs: [['Home', '/'], ['Economy', '/indicators'], ['Forecast challenge', '/forecast']],
    scripts: '<script src="/forecast.js?v=1" defer></script>',
  }), { maxAge: 300 });
}
