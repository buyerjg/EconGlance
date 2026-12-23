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
    ['lynch-stock-sorter', 'Peter Lynch', 'The Lynch stock sorter', 'Which of his six types is your stock? Sort any US company, compare its price with its growth, and see when he would sell.'],
    ['dorsey-10-minute-test', 'Pat Dorsey', 'The Dorsey 10-minute test', 'Nine quick questions that decide whether a stock deserves your time, eight of them answered from SEC filings.'],
    ['damodaran-value-calculator', 'Aswath Damodaran', 'The Damodaran value calculator', 'Turn a story about growth and profit into a value per share, and see what today’s price assumes.'],
    ['marks-market-temperature', 'Howard Marks', 'Marks market temperature', 'Is the market hot or cold? Ten official readings against their own history, and a scorecard to repeat twice a year.'],
    ['fisher-15-points', 'Philip Fisher', 'Fisher’s 15 points', 'His checklist for growth stocks as a scorecard, plus the few good reasons to sell.'],
    ['pabrai-bet-calculator', 'Mohnish Pabrai', 'The Pabrai bet calculator', 'Heads I win, tails I don’t lose much. Check the odds and the size of a bet before you make it.'],
    ['bengen-4-percent-rule', 'William Bengen', 'The 4% rule calculator', 'How much of your savings can you spend each year in retirement? Test your number on every retirement since 1928, then run his yearly checkup.'],
    ['bogle-cost-calculator', 'John Bogle', 'The Bogle cost calculator', 'What fees and trading take from your savings, and what stocks might return over the next ten years.'],
    ['bogle-fund-checkup', 'John Bogle', 'Bogle’s fund checkup', 'Is your fund run for you or for the company that sells it? Score it, see what your own dollars earned, and run a yearly checkup.'],
    ['outsiders-ceo-scorecard', 'William Thorndike', 'The Outsiders CEO scorecard', 'Where did ten years of cash go, what did the company pay for its own shares, and what did each dollar kept become?'],
    ['ltcm-leverage-test', 'Roger Lowenstein', 'The LTCM leverage test', 'How far can prices fall before borrowed money ruins you? Test your account with the lessons of the 1998 hedge fund collapse.'],
    ['schwed-advice-check', 'Fred Schwed Jr.', 'Where are the customers’ yachts?', 'Luck or skill, who gets paid, and does safe money pay enough? Five checks to run on Wall Street advice.'],
    ['graham-dodd-stock-test', 'Graham and Dodd', 'The Graham and Dodd stock test', 'How much of a stock’s price is backed by what the company has earned, and how much is hope? Test any US stock or compare two.'],
    ['graham-stock-screen', 'Benjamin Graham', 'The Graham stock screen', 'The seven tests in The Intelligent Investor, run as he wrote them and in a version updated for today, with the reason for each change.'],
    ...Object.entries(PLAYBOOKS).map(([k, p]) => [k, p.investor, p.title, p.blurb]),
  ].map(([k, who, t, b]) => { const l = live[`/playbooks/${k}`]; return `<a href="/playbooks/${k}"><strong>${e(t)}</strong>${l ? `<span class="x-v">${e(l[3])}</span><span class="muted small">${e(l[4])}</span>` : ''}<span>${e(who)} · ${e(b)}</span></a>`; }).join('');
  const body = `<h1>Investor playbooks: tools built from what great investors do</h1>
<p class="lede">Checklists, stock tests, calculators and market gauges based on the methods of Buffett, Munger, Graham, Lynch, Fisher, Marks, Bogle and others. They run on free official data, with today’s reading where there is one.</p>
<div class="cards-link">${cards}</div>
<p class="note">These pages describe publicly stated views and frameworks. The investors named are not affiliated with and do not endorse EconGlance. Not investment advice.</p>`;
  return html(page({
    title: `Investor Playbooks: Tools From Buffett, Munger, Lynch, Graham and More | ${SITE_NAME}`,
    description: 'Free tools based on how great investors work: Peter Lynch’s stock types, Charlie Munger’s checklist, Philip Fisher’s 15 points, Benjamin Graham’s tests, Howard Marks’s market temperature, a stock value calculator, the Buffett Indicator and more.',
    canonical: `${new URL(context.request.url).origin}/playbooks`,
    body,
  }), { maxAge: 3600 });
}
