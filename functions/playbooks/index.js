import { escapeHtml as e } from '../_lib.js';
import { page, html, SITE_NAME } from '../_layout.js';
import { PLAYBOOKS, playbookSnapshot } from '../_playbooks.js';

const T = (v) => `$${v.toFixed(2)}T`, B = (v) => `${v >= 0 ? '+' : '−'}$${Math.round(Math.abs(v) * 1000).toLocaleString('en-US')}B`;

// Headline readings shared with the home page.
export function gaugeTiles(x) {
  const t = [];
  if (x.buffett) t.push(['/playbooks/buffett-indicator', 'Warren Buffett', 'Buffett Indicator', `${x.buffett.v.toFixed(0)}%`, `Stock market value vs. GDP, ${x.buffett.q}`]);
  if (x.graham && x.graham.ey) t.push(['/playbooks/graham-market-check', 'Benjamin Graham', 'Graham market check', `${x.graham.off} of ${x.graham.n}`, `tests flash caution; stocks earn ${x.graham.ey.v.toFixed(1)}%${x.graham.bond ? ` vs. ${x.graham.bond.v.toFixed(1)}% on bonds` : ''}`]);
  if (x.liq) t.push(['/playbooks/fed-liquidity', 'Stanley Druckenmiller', 'Fed net liquidity', T(x.liq.v), `${B(x.liq.ch13)} in 3 months`]);
  if (x.druck && x.druck.n) t.push(['/playbooks/druckenmiller-checklist', 'Stanley Druckenmiller', 'Druckenmiller checklist', `${x.druck.on} of ${x.druck.n}`, `signals favor risk-taking; ${x.druck.off} point the other way`]);
  if (x.ackman && x.ackman.n) t.push(['/playbooks/ackman-hedge-triggers', 'Bill Ackman', 'Ackman hedge triggers', `${x.ackman.off} of ${x.ackman.n}`, x.ackman.cds ? `warning signs; credit ${x.ackman.cds.label.toLowerCase()}` : 'measures flashing warning signs']);
  if (x.dimon && x.dimon.n) t.push(['/playbooks/dimon-stress-test', 'Jamie Dimon', 'Dimon stress test', x.dimon.ten ? x.dimon.ten.value : `${x.dimon.off} of ${x.dimon.n}`, x.dimon.ten ? `10-year yield, ${x.dimon.ten.text}; ${x.dimon.off} of ${x.dimon.n} warning signs` : 'measures flashing warning signs']);
  if (x.dalio && x.dalio.n) t.push(['/playbooks/dalio-debt-cycle', 'Ray Dalio', 'Dalio debt cycle', x.dalio.rev ? x.dalio.rev.value : `${x.dalio.off} of ${x.dalio.n}`, x.dalio.rev ? `of federal revenue goes to interest; ${x.dalio.off} of ${x.dalio.n} warning signs` : 'measures flashing warning signs']);
  return t;
}

// GET /playbooks — investor playbooks index with today's readings.
export async function onRequestGet(context) {
  let x = {};
  try { x = await playbookSnapshot(context.env); } catch (err) { x = {}; }
  const live = Object.fromEntries(gaugeTiles(x).map((t) => [t[0], t]));
  const cards = [
    ['buffett-indicator', 'Warren Buffett', 'The Buffett Indicator', 'Total stock market value against the size of the economy — the valuation gauge Buffett once called probably the best single measure.'],
    ['buffett-look-through-earnings', 'Warren Buffett', 'Look-through earnings', 'Enter the stocks you own and see your part of what the companies earned, paid out and kept, with Berkshire’s own statement as the example.'],
    ['fed-liquidity', 'Stanley Druckenmiller', 'Fed net liquidity', 'The Fed’s balance sheet minus Treasury cash and reverse repos, weekly — the liquidity Druckenmiller says moves markets.'],
    ['munger-decision-checklist', 'Charlie Munger', 'The Munger decision checklist', 'Twenty questions to answer before you buy a stock, from understanding the business to checking your own bias. Fill it in and keep the record.'],
    ['munger-stock-screen', 'Charlie Munger', 'The Munger stock screen', 'Which US companies earn high returns on capital, turn profit into cash and keep their margins, from ten years of SEC filings.'],
    ['graham-stock-screen', 'Benjamin Graham', 'The Graham stock screen', 'Which US companies pass the seven tests in The Intelligent Investor, with the highest price his rules would allow for each.'],
    ...Object.entries(PLAYBOOKS).map(([k, p]) => [k, p.investor, p.title, p.blurb]),
  ].map(([k, who, t, b]) => { const l = live[`/playbooks/${k}`]; return `<a href="/playbooks/${k}"><strong>${e(t)}</strong>${l ? `<span class="x-v">${e(l[3])}</span><span class="muted small">${e(l[4])}</span>` : ''}<span>${e(who)} · ${e(b)}</span></a>`; }).join('');
  const body = `<h1>Investor playbooks: what Munger, Graham, Buffett, Druckenmiller, Dalio, Ackman and Dimon watch</h1>
<p class="lede">The tests and indicators famous investors have described, rebuilt from free official data and updated automatically, with today’s reading where there is one.</p>
<div class="cards-link">${cards}</div>
<p class="note">These pages describe publicly stated views and frameworks. The investors named are not affiliated with and do not endorse EconGlance. Not investment advice.</p>`;
  return html(page({
    title: `Investor playbooks: Munger, Graham, Buffett, Druckenmiller, Dalio and Ackman indicators today | ${SITE_NAME}`,
    description: 'Charlie Munger’s checklist, Benjamin Graham’s value tests, the Buffett Indicator, Fed net liquidity and Stanley Druckenmiller’s macro checklist, Ray Dalio’s debt-cycle measures, Bill Ackman’s hedge triggers and Jamie Dimon’s stress test, computed daily from official US data.',
    canonical: `${new URL(context.request.url).origin}/playbooks`,
    body,
  }), { maxAge: 3600 });
}
