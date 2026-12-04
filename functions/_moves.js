// Shared pieces for 13F change pages and email sign-up forms.
import { escapeHtml as e } from './_lib.js';
import { money, companyName, companyLink, investorLink } from './_fin.js';

// "2026-09-30" <-> "2026-q3" (quarter pages use the short form in their address)
export function quarterSlug(period) {
  const [y, m] = String(period || '').split('-').map(Number);
  return y && m ? `${y}-q${Math.ceil(m / 3)}` : '';
}
export function quarterFromSlug(s) {
  const m = /^(\d{4})-q([1-4])$/.exec(String(s || '').toLowerCase());
  if (!m) return null;
  const end = ['03-31', '06-30', '09-30', '12-31'][+m[2] - 1];
  return `${m[1]}-${end}`;
}

const VERB = { new: 'New position', added: 'Added', reduced: 'Cut', sold: 'Sold out' };

// hasPage=false: a listed company we have no page for (e.g. a foreign filer such as TSMC)
export function stockCell(name, ticker, hasPage = true) {
  const nm = e(companyName(name || ''));
  if (!ticker) return nm;
  return hasPage ? `<a href="${companyLink(ticker)}">${nm}</a> <span class="muted">${e(ticker)}</span>` : `${nm} <span class="muted">${e(ticker)}</span>`;
}

// One row of a buy/sell list: stock, what happened, estimated dollars.
export function moveItem(m) {
  const pct = (m.change === 'added' || m.change === 'reduced') && m.pct != null ? ` ${m.pct > 0 ? '+' : ''}${(+m.pct).toFixed(0)}%` : '';
  const cls = m.flow > 0 ? 'up' : 'down';
  return `<li><span>${stockCell(m.name || m.issuer, m.ticker, m.has_page !== false)} <span class="${cls} small">${e((VERB[m.change] || '') + pct)}</span></span><span class="${cls}">${money(m.flow, { sign: true })}</span></li>`;
}

// Buys and sells side by side. With `show`, the first `show` of each are listed and the rest open on click.
export function moveLists(buys, sells, { buyTitle = 'Bought', sellTitle = 'Sold', show = 0, more = '' } = {}) {
  const col = (list, title, none) => {
    const items = (list || []).map(moveItem);
    if (!items.length) return `<div><h3>${e(title)}</h3><p class="note">${none}</p></div>`;
    const head = show ? items.slice(0, show) : items;
    const rest = show ? items.slice(show) : [];
    return `<div><h3>${e(title)} <span class="muted small">${items.length}</span></h3><ul class="mini">${head.join('')}</ul>${
      rest.length ? `<details class="more"><summary>Show all ${items.length}</summary><ul class="mini">${rest.join('')}</ul></details>` : ''}</div>`;
  };
  if (!(buys || []).length && !(sells || []).length) return '';
  return `<div class="two-col">${col(buys, buyTitle, 'No buys this quarter.')}${col(sells, sellTitle, 'No sales this quarter.')}</div>${more}`;
}

export const FLOW_NOTE = 'Dollar amounts are estimates: the change in shares valued at the quarter-end price (for sales out of a position, its value the quarter before).';

// The people behind one stock's moves, e.g. "Buffett (new), Tepper (added)"
export function whoList(who, max = 4) {
  const list = (who || []).slice(0, max).map((w) => {
    const short = String(w.person || '').replace(/\s*\(.*\)$/, '');
    return `<a href="${investorLink(w.slug)}">${e(short)}</a> <span class="muted small">${e((VERB[w.change] || w.change).toLowerCase())}</span>`;
  });
  const more = (who || []).length - max;
  return list.join(', ') + (more > 0 ? `, +${more} more` : '');
}

// Email sign-up form. Works with JavaScript (inline result) and without (posts to /email/subscribe).
export function subscribeForm({ follow = '', title, text, source = '', button = 'Subscribe', weekly = true, all13f = false } = {}) {
  return `<form class="subscribe" method="post" action="/email/subscribe" data-subscribe>
<div class="sub-text"><strong>${e(title || 'Get the weekly brief')}</strong><span>${e(text || 'One email a week: the week in markets, plus every new 13F from famous investors. Free, unsubscribe any time.')}</span></div>
<div class="sub-row">
<label class="sr-only" for="sub-email-${e(source)}">Email address</label>
<input id="sub-email-${e(source)}" type="email" name="email" required autocomplete="email" placeholder="you@example.com">
${follow ? `<input type="hidden" name="follow" value="${e(follow)}">` : ''}${all13f ? '<input type="hidden" name="all13f" value="1">' : ''}
<input type="hidden" name="weekly" value="${weekly ? '1' : '0'}">
<input type="hidden" name="source" value="${e(source)}">
<input class="hp" type="text" name="website" tabindex="-1" autocomplete="off" aria-hidden="true">
<button class="btn" type="submit">${e(button)}</button>
</div>
<p class="sub-msg" role="status" aria-live="polite"></p>
</form>`;
}
