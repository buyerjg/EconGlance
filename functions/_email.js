// Email: building messages and sending them. Sending needs a provider:
//   RESEND_API_KEY (secret) — Resend's API, free for 3,000 emails a month / 100 a day; or
//   an EMAIL binding (Cloudflare Email Service, Workers Paid).
// Plus EMAIL_FROM (e.g. "EconGlance <brief@econglance.com>"), SITE_URL and MAIL_ADDRESS (postal address,
// required in commercial email under the US CAN-SPAM Act).
import { rpc, escapeHtml as e } from './_lib.js';
import { money, moneyWords, companyName, quarterName, dateText } from './_fin.js';
import { playbookSnapshot } from './_playbooks.js';
import { weekData, headline, moveText, valueText, shortDate, fxVal, fxPct } from './this-week.js';

const VERB = { new: 'new position', added: 'added', reduced: 'cut', sold: 'sold out' };

export function emailReady(env) {
  return Boolean((env.RESEND_API_KEY || env.EMAIL) && env.EMAIL_FROM && env.SITE_URL);
}

function shell({ env, title, preheader, bodyHtml, token }) {
  const site = env.SITE_URL;
  const manage = token ? `${site}/email/manage?t=${token}` : '';
  const unsub = token ? `${site}/email/unsubscribe?t=${token}` : '';
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${e(title)}</title></head>
<body style="margin:0;background:#f4f7f6;font-family:-apple-system,Segoe UI,Roboto,Arial,sans-serif;color:#142221">
<span style="display:none;max-height:0;overflow:hidden">${e(preheader || '')}</span>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:#ffffff;border:1px solid #dbe3e1;border-radius:6px">
<tr><td style="padding:20px 24px;border-bottom:3px solid #0b6e69"><a href="${e(site)}" style="color:#142221;text-decoration:none;font-family:Georgia,serif;font-size:22px;font-weight:bold">EconGlance</a></td></tr>
<tr><td style="padding:20px 24px;font-size:15px;line-height:1.55">${bodyHtml}</td></tr>
<tr><td style="padding:16px 24px;border-top:1px solid #dbe3e1;font-size:12px;color:#58696a;line-height:1.5">
${token ? `You get this email because you subscribed at EconGlance. <a href="${e(manage)}" style="color:#0b6e69">Choose what you get</a> · <a href="${e(unsub)}" style="color:#0b6e69">Unsubscribe</a><br>` : ''}
For information only, not investment advice.${env.MAIL_ADDRESS ? `<br>${e(env.MAIL_ADDRESS)}` : ''}
</td></tr></table></td></tr></table></body></html>`;
}

const btn = (href, label) => `<p style="margin:20px 0"><a href="${e(href)}" style="background:#0b6e69;color:#ffffff;padding:11px 18px;border-radius:6px;text-decoration:none;font-weight:600;display:inline-block">${e(label)}</a></p>`;
const h2 = (t) => `<h2 style="font-family:Georgia,serif;font-size:18px;margin:22px 0 8px">${e(t)}</h2>`;

function moveRowsHtml(list, site) {
  if (!list || !list.length) return '<p style="color:#58696a">None this quarter.</p>';
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="font-size:14px">${list.map((m) => {
    const name = companyName(m.issuer || m.name || '');
    const link = m.ticker && m.has_page !== false ? `<a href="${e(site)}/company/${encodeURIComponent(m.ticker)}" style="color:#142221">${e(name)}</a> <span style="color:#58696a">${e(m.ticker)}</span>` : e(name);
    const pct = (m.change === 'added' || m.change === 'reduced') && m.pct != null ? ` ${m.pct > 0 ? '+' : ''}${(+m.pct).toFixed(0)}%` : '';
    const color = m.flow > 0 ? '#137a45' : '#c03a2b';
    return `<tr><td style="padding:6px 0;border-bottom:1px solid #eef2f1">${link} <span style="color:${color};font-size:12px">${e((VERB[m.change] || '') + pct)}</span></td><td align="right" style="padding:6px 0;border-bottom:1px solid #eef2f1;color:${color};white-space:nowrap">${e(money(m.flow, { sign: true }))}</td></tr>`;
  }).join('')}</table>`;
}

function textFromHtml(h) {
  return h.replace(/<style[\s\S]*?<\/style>/g, '').replace(/<br\s*\/?>/g, '\n').replace(/<\/(p|tr|h2|li)>/g, '\n')
    .replace(/<a [^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/g, '$2 ($1)').replace(/<[^>]+>/g, '')
    .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'")
    .replace(/\n{3,}/g, '\n\n').trim();
}

// Build one outbox item into { to, subject, html, text, headers }. Returns null to skip it.
export async function buildEmail(env, item) {
  const site = env.SITE_URL;
  let subject, preheader, body;
  if (item.kind === 'confirm') {
    subject = 'Confirm your EconGlance subscription';
    preheader = 'One click and you are in.';
    body = `<p>Thanks for signing up. Please confirm your email address so we can send you updates.</p>
${btn(`${site}/email/confirm?t=${item.token}`, 'Confirm my email')}
<p style="color:#58696a;font-size:13px">If you didn’t sign up, ignore this email and you won’t hear from us again.</p>`;
    const html = shell({ env, title: subject, preheader, bodyHtml: body, token: null });
    return { to: item.email, subject, html, text: textFromHtml(html), headers: {} };
  }
  if (item.kind === '13f' || item.kind === 'weekly') {
    const c = item.kind === '13f' ? await alertContent(env, item.payload.slug) : await weeklyContent(env);
    if (!c) return null;
    ({ subject, preheader, body } = c);
  } else {
    return null;
  }
  const html = shell({ env, title: subject, preheader, bodyHtml: body, token: item.token });
  const unsub = `${site}/email/unsubscribe?t=${item.token}`;
  return {
    to: item.email, subject, html, text: textFromHtml(html),
    headers: { 'List-Unsubscribe': `<${unsub}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' },
  };
}


// The body of a 13F alert (also used for Kit broadcasts, which add their own header and footer).
export async function alertContent(env, slug) {
  const site = env.SITE_URL;
  let subject, preheader, body;
  const d = await rpc(env, 'tt_investor', { p_slug: slug, p_full: false });
    if (!d) return null;
    const who = String(d.person || d.name).replace(/\s*\(.*\)$/, '');
    const q = quarterName(d.period);
    const c = d.counts || {};
    subject = `${who} filed a new 13F: ${q} buys and sells`;
    preheader = `${d.name} reported ${moneyWords(d.total_value)} in ${d.n_positions} positions.`;
    body = `<p><strong>${e(d.name)}</strong>${d.person ? ` (${e(d.person)})` : ''} filed its ${e(q)} 13F on ${e(dateText(d.filed))}, reporting ${e(moneyWords(d.total_value))} in ${d.n_positions} US-listed positions.${d.prev_period ? ` Since ${e(quarterName(d.prev_period))} it opened ${c.new || 0} new positions, added to ${c.added || 0}, cut ${c.reduced || 0} and sold out of ${c.sold || 0}.` : ''}</p>
${h2('Biggest buys')}${moveRowsHtml((d.buys || []).slice(0, 10), site)}
${h2('Biggest sells')}${moveRowsHtml((d.sells || []).slice(0, 10), site)}
${btn(`${site}/investor/${d.slug}#moves`, `See all ${(c.new || 0) + (c.added || 0)} buys and ${(c.reduced || 0) + (c.sold || 0)} sales`)}
<p style="color:#58696a;font-size:12px">Dollar amounts are estimates: the change in shares at the quarter-end price. 13F reports are filed up to 45 days after the quarter ends and leave out shorts, cash and non-US holdings.</p>`;
  return { subject, preheader, body };
}

// The body of the weekly brief (Monday mornings): the week's data calendar, last week's results,
// weekly moves in rates, the dollar and energy, and new 13F filings.
export async function weeklyContent(env) {
  const site = env.SITE_URL;
  const [d, feed, snap] = await Promise.all([weekData(env), rpc(env, 'tt_13f_feed', { p_limit: 40 }).catch(() => []), playbookSnapshot(env).catch(() => ({}))]);
  const weekAgo = new Date(Date.now() - 7 * 864e5).toISOString().slice(0, 10);
  const filings = (feed || []).filter((m) => m.filed && m.filed >= weekAgo);
  const h = headline(d.week);
  const row = (a, b, c, color) => `<tr><td style="padding:5px 0;border-bottom:1px solid #eef2f1">${a}</td><td align="right" style="padding:5px 0 5px 12px;border-bottom:1px solid #eef2f1">${b}</td>${c != null ? `<td align="right" style="padding:5px 0 5px 12px;border-bottom:1px solid #eef2f1;color:${color || '#58696a'}">${c}</td>` : ''}</tr>`;
  const tbl = (rows) => `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="font-size:14px">${rows}</table>`;
  const url = (u) => (/^\//.test(u || '') ? site + u : u || `${site}/economic-calendar`);
  const name = (x) => (x.link ? `<a href="${e(url(x.link))}" style="color:#142221">${e(x.name)}</a>` : e(x.name));
  const dow = (iso) => new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-US', { weekday: 'short', timeZone: 'UTC' });
  const ahead = d.week.map((x) => row(name(x), `<span style="white-space:nowrap">${e(dow(x.day))}${x.k === 'holiday' ? '' : ` ${e(x.time)}`}</span>`, null)).join('');
  // Two figures per release, one line each: phones have no room for wide columns.
  const recent = d.last.filter((x) => x.rows.length && x.rows[0][1] != null).map((x) => `<tr><td style="padding:7px 0;border-bottom:1px solid #eef2f1">${name(x)}${x.rows.filter((r) => r[1] != null).slice(0, 2).map(([l, a, p]) => `<br><span style="color:#58696a">${e(l)}:</span> <strong>${e(a)}</strong>${p != null ? `<span style="color:#58696a">, was ${e(p)}</span>` : ''}`).join('')}</td></tr>`).join('');
  const mk = d.markets.map((m) => { const mv = moveText(m); const up = /^\+/.test(mv), dn = /^−/.test(mv); return row(e(m.name), e(valueText(m, m.value)), e(mv), up ? '#137a45' : dn ? '#c03a2b' : '#58696a'); }).join('');
  const fx = d.fx.map((r) => row(`<a href="${e(site)}/exchange-rates/usd-to-${r.code.toLowerCase()}" style="color:#142221">${e(r.code)} per dollar</a>`, e(fxVal(r.v)), e(fxPct(r.wk)), r.wk >= 0.05 ? '#137a45' : r.wk <= -0.05 ? '#c03a2b' : '#58696a')).join('');
  const fil = filings.slice(0, 8).map((m) => `<li style="margin:4px 0"><a href="${e(site)}/investor/${e(m.slug)}" style="color:#0b6e69">${e(String(m.person || m.display_name).replace(/\s*\(.*\)$/, ''))}</a>: ${e(quarterName(m.period))}, ${e(money(m.total_value))}${(m.buys || [])[0] ? `, biggest buy ${e(companyName(m.buys[0].name))}` : ''}</li>`).join('');
  // Flag big weekly or monthly swings in Fed net liquidity (Druckenmiller's favorite gauge).
  const L = snap && snap.liq, bnT = (v) => `$${Math.round(Math.abs(v) * 1000).toLocaleString('en-US')} billion`;
  const liqAlert = L && (Math.abs(L.ch1) >= 0.1 || Math.abs(L.ch4) >= 0.2)
    ? `Fed net liquidity ${(Math.abs(L.ch1) >= 0.1 ? L.ch1 : L.ch4) > 0 ? 'jumped' : 'dropped'} ${bnT(Math.abs(L.ch1) >= 0.1 ? L.ch1 : L.ch4)} ${Math.abs(L.ch1) >= 0.1 ? 'last week' : 'over the past four weeks'}, to $${L.v.toFixed(2)} trillion.` : '';
  const gauges = [snap && snap.buffett ? row(`<a href="${e(site)}/playbooks/buffett-indicator" style="color:#142221">Buffett Indicator</a>`, e(`${snap.buffett.v.toFixed(0)}%`), e(snap.buffett.q)) : '',
    L ? row(`<a href="${e(site)}/playbooks/fed-liquidity" style="color:#142221">Fed net liquidity</a>`, e(`$${L.v.toFixed(2)}T`), e(`${L.ch4 >= 0 ? '+' : '−'}${bnT(L.ch4).replace(' billion', 'B')} in 4 wks`), L.ch4 > 0 ? '#137a45' : L.ch4 < 0 ? '#c03a2b' : '#58696a') : '',
    snap && snap.dalio && snap.dalio.rev ? row(`<a href="${e(site)}/playbooks/dalio-debt-cycle" style="color:#142221">Interest as % of federal revenue</a>`, e(snap.dalio.rev.value), e(snap.dalio.rev.label)) : ''].join('');
  const subject = `The week ahead: ${h.charAt(0).toUpperCase() + h.slice(1)}`;
  const preheader = `US economic data for the week of ${shortDate(d.start)}, last week's numbers and how rates moved.`;
  const body = `<p style="font-size:16px">The week of ${e(shortDate(d.start))}: ${e(h)}.</p>
${liqAlert ? `<p style="padding:10px 12px;background:#fff6e5;border-left:3px solid #c98a00"><strong>Liquidity alert:</strong> ${e(liqAlert)} <a href="${e(site)}/playbooks/fed-liquidity" style="color:#0b6e69">See the chart</a></p>` : ''}
${ahead ? `${h2('The week ahead (Eastern time)')}${tbl(ahead)}` : ''}
${recent ? `${h2('What last week’s data showed')}${tbl(recent)}` : ''}
${mk ? `${h2('Rates, dollar and energy over the past week')}${tbl(mk)}` : ''}
${fx ? `${h2('The dollar this week')}${tbl(fx)}` : ''}
${gauges ? `${h2('What top investors watch')}${tbl(gauges)}` : ''}
${fil ? `${h2('New 13F filings this week')}<ul style="padding-left:18px">${fil}</ul>` : ''}
${btn(site + '/this-week', 'See the full week')}`;
  return { subject, preheader, body };
}

export async function sendEmail(env, msg) {
  if (env.EMAIL && typeof env.EMAIL.send === 'function') {
    const m = /^(.*)<([^>]+)>\s*$/.exec(env.EMAIL_FROM);
    await env.EMAIL.send({
      to: [{ email: msg.to }], from: m ? { email: m[2].trim(), name: m[1].trim() } : { email: env.EMAIL_FROM },
      subject: msg.subject, html: msg.html, text: msg.text, headers: msg.headers,
    });
    return;
  }
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: env.EMAIL_FROM, to: [msg.to], subject: msg.subject, html: msg.html, text: msg.text, headers: msg.headers }),
  });
  if (!res.ok) throw new Error(`Resend ${res.status}: ${(await res.text()).slice(0, 200)}`);
}

// Send what's queued, staying under the provider's daily cap. Called by the Worker's cron.
export async function processOutbox(env, { max = 20 } = {}) {
  if (!emailReady(env)) return { skipped: 'email not configured' };
  const cap = +(env.EMAIL_DAILY_CAP || (env.RESEND_API_KEY && !env.EMAIL ? 95 : 1000));
  const sentToday = await rpc(env, 'tt_outbox_sent_today');
  const room = Math.max(0, Math.min(max, cap - sentToday));
  if (!room) return { skipped: 'daily cap reached' };
  const items = await rpc(env, 'tt_outbox_claim', { p_limit: room });
  let sent = 0, failed = 0;
  for (const item of items || []) {
    try {
      const msg = await buildEmail(env, item);
      if (msg) await sendEmail(env, msg);
      await rpc(env, 'tt_outbox_done', { p_id: item.id, p_ok: true });
      sent++;
    } catch (err) {
      failed++;
      await rpc(env, 'tt_outbox_done', { p_id: item.id, p_ok: false, p_error: String(err && err.message || err) }).catch(() => {});
    }
  }
  return { sent, failed };
}
