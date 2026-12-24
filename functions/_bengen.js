// /playbooks/bengen-4-percent-rule — William Bengen's withdrawal rule: how much of your savings can you spend each year?
// Every retirement since 1928 is replayed with yearly returns; the same arithmetic runs in the browser (public/books.js, "retire").
import { rpc, escapeHtml as e } from './_lib.js';
import { bookPage, faqHtml, field, day } from './_books.js';

// [year, S&P 500 with dividends, 10-year Treasury bond, 3-month T-bill, inflation December to December], in %.
// Returns: Aswath Damodaran (NYU Stern), January 2026. Inflation: BLS CPI-U, not seasonally adjusted. Add a row each January.
export const HIST = [[1928,43.81,0.84,3.08,-1.16],[1929,-8.3,4.2,3.16,0.58],[1930,-25.12,4.54,4.55,-6.4],[1931,-43.84,-2.56,2.31,-9.32],[1932,-8.64,8.79,1.07,-10.27],[1933,49.98,1.86,0.96,0.76],[1934,-1.19,7.96,0.28,1.52],[1935,46.74,4.47,0.17,2.99],[1936,31.94,5.02,0.17,1.45],[1937,-35.34,1.38,0.28,2.86],[1938,29.28,4.21,0.07,-2.78],[1939,-1.1,4.41,0.05,0],[1940,-10.67,5.4,0.04,0.71],[1941,-12.77,-2.02,0.13,9.93],[1942,19.17,2.29,0.34,9.03],[1943,25.06,2.49,0.38,2.96],[1944,19.03,2.58,0.38,2.3],[1945,35.82,3.8,0.38,2.25],[1946,-8.43,3.13,0.38,18.13],[1947,5.2,0.92,0.6,8.84],[1948,5.7,1.95,1.05,2.99],[1949,18.3,4.66,1.12,-2.07],[1950,30.81,0.43,1.2,5.93],[1951,23.68,-0.3,1.52,6],[1952,18.15,2.27,1.72,0.75],[1953,-1.21,4.14,1.89,0.75],[1954,52.56,3.29,0.94,-0.74],[1955,32.6,-1.34,1.72,0.37],[1956,7.44,-2.26,2.62,2.99],[1957,-10.46,6.8,3.22,2.9],[1958,43.72,-2.1,1.77,1.76],[1959,12.06,-2.65,3.39,1.73],[1960,0.34,11.64,2.87,1.36],[1961,26.64,2.06,2.35,0.67],[1962,-8.81,5.69,2.77,1.33],[1963,22.61,1.68,3.16,1.64],[1964,16.42,3.73,3.55,0.97],[1965,12.4,0.72,3.95,1.92],[1966,-9.97,2.91,4.86,3.46],[1967,23.8,-1.58,4.29,3.04],[1968,10.81,3.27,5.34,4.72],[1969,-8.24,-5.01,6.67,6.2],[1970,3.56,16.75,6.39,5.57],[1971,14.22,9.79,4.33,3.27],[1972,18.76,2.82,4.06,3.41],[1973,-14.31,3.66,7.04,8.71],[1974,-25.9,1.99,7.85,12.34],[1975,37,3.61,5.79,6.94],[1976,23.83,15.98,4.98,4.86],[1977,-6.98,1.29,5.26,6.7],[1978,6.51,-0.78,7.18,9.02],[1979,18.52,0.67,10.05,13.29],[1980,31.74,-2.99,11.39,12.52],[1981,-4.7,8.2,14.04,8.92],[1982,20.42,32.81,11.09,3.83],[1983,22.34,3.2,8.95,3.79],[1984,6.15,13.73,9.92,3.95],[1985,31.24,25.71,7.72,3.8],[1986,18.49,24.28,6.15,1.1],[1987,5.81,-4.96,5.96,4.43],[1988,16.54,8.22,6.89,4.42],[1989,31.48,17.69,8.39,4.65],[1990,-3.06,6.24,7.75,6.11],[1991,30.23,15,5.54,3.06],[1992,7.49,9.36,3.51,2.9],[1993,9.97,14.21,3.07,2.75],[1994,1.33,-8.04,4.37,2.67],[1995,37.2,23.48,5.66,2.54],[1996,22.68,1.43,5.15,3.32],[1997,33.1,9.94,5.2,1.7],[1998,28.34,14.92,4.91,1.61],[1999,20.89,-8.25,4.78,2.68],[2000,-9.03,16.66,6,3.39],[2001,-11.85,5.57,3.48,1.55],[2002,-21.97,15.12,1.64,2.38],[2003,28.36,0.38,1.03,1.88],[2004,10.74,4.49,1.4,3.26],[2005,4.83,2.87,3.22,3.42],[2006,15.61,1.96,4.85,2.54],[2007,5.48,10.21,4.48,4.08],[2008,-36.55,20.1,1.4,0.09],[2009,25.94,-11.12,0.15,2.72],[2010,14.82,8.46,0.14,1.5],[2011,2.1,16.04,0.05,2.96],[2012,15.89,2.97,0.09,1.74],[2013,32.15,-9.1,0.06,1.5],[2014,13.52,10.75,0.03,0.76],[2015,1.38,1.28,0.05,0.73],[2016,11.77,0.69,0.32,2.07],[2017,21.61,2.8,0.95,2.11],[2018,-4.23,-0.02,1.97,1.91],[2019,31.21,9.64,2.11,2.29],[2020,18.02,11.33,0.36,1.36],[2021,28.47,-4.42,0.04,7.04],[2022,-18.04,-17.83,2.09,6.45],[2023,26.06,3.88,5.28,3.35],[2024,24.88,-1.64,5.18,2.89],[2025,17.78,7.8,4.21,2.68]];

// Yearly return of a mix after fees, as a fraction. s, c: % in stocks and in T-bills; the rest is in bonds.
const ret = (h, o) => (o.s * h[1] + (100 - o.s - o.c) * h[2] + o.c * h[3]) / 1e4 - o.fee / 100;

// Highest first-year withdrawal (% of savings) that lasted o.n years from row i, raised with inflation every year.
// Half of each year's money is taken at the start and half at the end, close to monthly withdrawals.
export function best(i, o) {
  let a = 1, b = 0, p = 1; // balance = a - w * b
  for (let k = 0; k < o.n; k++) {
    const h = HIST[i + k], r = 1 + ret(h, o);
    b = (b + p / 2) * r; a *= r; p *= 1 + h[4] / 100; b += p / 2;
  }
  return 100 * a / b;
}
// One retirement. way: real (raise with inflation), flat (same dollars), pct (same % of the balance), band (same %, kept within 10% of the first year's buying power).
export function replay(i, o, way = 'real') {
  let v = 100, p = 1; const inc = [];
  for (let k = 0; k < o.n && HIST[i + k]; k++) {
    const h = HIST[i + k], r = 1 + ret(h, o);
    let w = way === 'real' ? o.w * p : way === 'flat' ? o.w : v * o.w / 100;
    if (way === 'band') w = Math.min(1.1 * o.w * p, Math.max(0.9 * o.w * p, w));
    const next = way === 'real' ? w * (1 + h[4] / 100) : w;
    if (v < w / 2) return { years: k, end: 0, inc };
    v = (v - w / 2) * r; p *= 1 + h[4] / 100;
    if (v < next / 2) return { years: k + 1, end: 0, inc };
    v -= next / 2; inc.push(w / (p / (1 + h[4] / 100)));
  }
  return { years: Infinity, end: v / p, inc, n: inc.length };
}
// The same retirement with part of the savings kept in T-bills next to the 60/40 mix. In a year that the mix is worth less
// than on day one, the money comes from the bills until they are gone. True if it lasted.
export function cushion(i, o, cash) {
  const start = 100 - cash; let v = start, b = cash, p = 1;
  const take = (x) => { const c = v < start ? Math.min(b, x) : 0, m = Math.min(v, x - c), d = x - c - m; if (d > b - c + 1e-9) return false; b -= c + d; v -= m; return true; };
  for (let k = 0; k < o.n; k++) {
    const h = HIST[i + k];
    if (!take(o.w * p / 2)) return false;
    v *= 1 + ret(h, o); b *= 1 + h[3] / 100; p *= 1 + h[4] / 100;
    if (!take(o.w * p / 2)) return false;
  }
  return true;
}
// Highest first-year rate over 30 years when the share in stocks changes: s(k) is the % in stocks in year k+1.
// Also the cut in year 11 (in %) if the first ten years pay out e more than that rate.
export function glide(i, s, e = 0) {
  let a = 1, b = 0, c = 0, p = 1;
  for (let k = 0; k < 30; k++) {
    const h = HIST[i + k], x = s(k), r = 1 + (x * h[1] + (100 - x) * h[2]) / 1e4, early = k < 10;
    if (early) b += p / 2; else c += p / 2;
    b *= r; c *= r; a *= r; p *= 1 + h[4] / 100;
    if (early) b += p / 2; else c += p / 2;
  }
  const later = (b + c - b * (1 + e)) / c;
  return { w: 100 * a / (b + c), cut: 100 * (1 - later / (1 + e)) };
}
const starts = (n) => HIST.length - n + 1;
export const all = (o) => Array.from({ length: starts(o.n) }, (_, i) => ({ y: HIST[i][0], w: best(i, o) }));
const mid = (xs) => { const s = [...xs].sort((a, b) => a - b), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };

// Share of the balance to take in year k+1 of a plan that starts at w% and spends the last dollar in year n, at one steady real return.
export function planRate(w, n, k) {
  const pay = (r, m) => (Math.abs(r) < 1e-9 ? 1 / m : r / (1 - (1 + r) ** -m)) / Math.sqrt(1 + r);
  let lo = -0.2, hi = 0.5;
  for (let j = 0; j < 60; j++) { const m = (lo + hi) / 2; if (pay(m, n) * 100 < w) lo = m; else hi = m; }
  return 100 * pay(lo, n - k);
}

// Bars: the highest first-year rate that lasted, for every start year; red where the chosen rate was too high. Same drawing as retireChart in public/books.js.
export function retireChart(R, w) {
  const top = Math.max(8, Math.min(16, Math.ceil(Math.max(...R.map((r) => r.w))))), bw = 326 / R.length, y = (v) => 150 - 140 * Math.min(v, top) / top;
  return `<svg class="rt-bars" viewBox="0 0 360 170" role="img" aria-label="Highest first-year withdrawal rate that lasted, by year of retirement">${[0, 4, 8, 12, 16].filter((v) => v <= top).map((v) => `<line class="ax" x1="26" x2="352" y1="${y(v).toFixed(1)}" y2="${y(v).toFixed(1)}"/><text x="22" y="${(y(v) + 3).toFixed(1)}" text-anchor="end">${v}%</text>`).join('')}${R.map((r, i) => `<rect${r.w < w ? ' class="neg"' : ''} x="${(26 + i * bw).toFixed(2)}" y="${y(r.w).toFixed(2)}" width="${(bw * 0.78).toFixed(2)}" height="${(150 - y(r.w)).toFixed(2)}"><title>${r.y}: ${r.w.toFixed(1)}%</title></rect>${r.y % 10 === 0 ? `<text x="${(26 + (i + 0.4) * bw).toFixed(1)}" y="163" text-anchor="middle">${r.y}</text>` : ''}`).join('')}<line class="cut" x1="26" x2="352" y1="${y(w).toFixed(1)}" y2="${y(w).toFixed(1)}"/></svg>`;
}

const p1 = (v) => `${v.toFixed(1)}%`, usd = (v) => `$${Math.round(v).toLocaleString('en-US')}`;

const PATHS = [['60% all the way', () => 60], ['From 60% up to 89%', (k) => 60 + k], ['75% all the way', () => 75], ['From 45% up to 74%', (k) => 45 + k], ['From 75% down to 46%', (k) => 75 - k]];
const EARLY = [5, 10, 15, 20];
export async function bengenRule(env, url) {
  const G = Array.from({ length: starts(30) }, (_, i) => i), beat = G.filter((i) => glide(i, PATHS[1][1]).w > glide(i, PATHS[0][1]).w).length;
  const o = { w: 4, n: 30, s: 60, c: 0, fee: 0 }, R = all(o), N = R.length, first = HIST[0][0], last = HIST[HIST.length - 1][0];
  let tips = null;
  try { const x = await rpc(env, 'tt_obs', { p_ids: ['DFII10'], p_start: new Date(Date.now() - 40 * 864e5).toISOString().slice(0, 10), p_monthly: false }); const q = (x.DFII10 || []).slice(-1)[0]; if (q) tips = { d: q[0], v: +q[1] }; } catch (err) { tips = null; }
  const ladder = tips && tips.v > 0 ? 100 * (tips.v / 100) / (1 - (1 + tips.v / 100) ** -30) / Math.sqrt(1 + tips.v / 100) : null;
  const ok = (w, q = {}) => all({ ...o, ...q }).filter((r) => r.w >= w).length, low = (q) => { const x = all({ ...o, ...q }); return x.reduce((a, r) => (r.w < a.w ? r : a)); };
  const worst = [...R].sort((a, b) => a.w - b.w), at = (y) => R.find((r) => r.y === y);

  const mixes = [25, 50, 60, 75, 100], rates = [3.5, 4, 4.5, 4.7, 5, 5.5, 6];
  const grids = mixes.map((s) => all({ ...o, s }));
  const grid = `<div class="table-wrap"><table><thead><tr><th>In stocks</th>${mixes.map((s) => `<th class="num">${s}%</th>`).join('')}</tr></thead><tbody>${rates.map((w) => `<tr><th scope="row">Take ${w}%</th>${grids.map((g) => { const k = g.filter((r) => r.w >= w).length; return `<td class="num${k === N ? ' pos' : ''}">${k}</td>`; }).join('')}</tr>`).join('')}<tr><th scope="row">Never failed</th>${grids.map((g) => `<td class="num"><strong>${p1(Math.min(...g.map((r) => r.w)))}</strong></td>`).join('')}</tr></tbody></table></div>`;

  const ten = (y) => { const i = y - first; let v = 1, p = 1; for (let k = 0; k < 10; k++) { v *= 1 + ret(HIST[i + k], o); p *= 1 + HIST[i + k][4] / 100; } return [100 * (v ** 0.1 - 1), 100 * (p ** 0.1 - 1)]; };
  const story = [1929, 1966, 1973, 1982, 1996].map((y) => { const [a, b] = ten(y); return `<tr><th scope="row">${y}</th><td class="num">${b < 0 ? '−' : ''}${Math.abs(b).toFixed(1)}%</td><td class="num">${a.toFixed(1)}%</td><td class="num"><strong>${p1(at(y).w)}</strong></td></tr>`; }).join('');
  const y2k = [4, 4.7].map((w) => { const x = replay(2000 - first, { ...o, w, n: 60 }); return { w, x, now: 100 * w / x.end }; }), age = last - 2000 + 1;

  const w5 = { ...o, w: 5 }, ways = [['real', 'Raise with inflation'], ['band', '5%, within limits'], ['pct', '5% of what is left'], ['flat', 'Same dollars']].map(([k, t]) => {
    const X = R.map((r) => replay(r.y - first, w5, k)), done = X.filter((x) => x.years === Infinity).length, round = (v) => usd(Math.round(v * 100) * 100);
    return `<tr><th scope="row">${t}</th><td class="num">${done} of ${N}</td><td class="num">${round(mid(X.map((x) => Math.min(...x.inc))))}</td><td class="num">${done === N ? round(Math.min(...X.map((x) => Math.min(...x.inc)))) : '$0'}</td></tr>`;
  }).join('');

  const safest = (y) => { let lo = 2, hi = 8; for (let k = 0; k < 20; k++) { const w = (lo + hi) / 2; if (R.every((r) => cushion(r.y - first, { ...o, w }, y * w))) lo = w; else hi = w; } return lo; };
  const line = (l, xs) => `<tr><th scope="row">${l}</th>${xs.map((x) => `<td class="num">${x}</td>`).join('')}</tr>`;
  const spans = [10, 15, 20, 25, 30, 35, 40], fees = [0, 0.5, 1, 1.5];
  const faq = [
    ['Is the 4% rule 4% a year?', 'No, and this is the most common mistake. You take 4% of your savings in the first year only. After that you give yourself the same dollar amount plus inflation, whatever the market does. After ten good years that can be 2% of the balance, and after ten bad ones more than 8%.'],
    ['Why does Bengen now say 4.7%?', 'His first study had two investments, large US stocks and government bonds, and the worst retiree since 1926 could take 4.15%. Adding small, mid-size and foreign stocks and some cash raised the worst case to about 4.7%. The rule did not get braver. The portfolio got wider.'],
    [`Why does this page find ${p1(worst[0].w)} instead?`, 'We use yearly returns of two investments, the S&P 500 and the 10-year Treasury bond, because those records are free to check. He uses quarterly figures and seven kinds of investments. The worst years are the same: people who retired in the second half of the 1960s.'],
    ['Does it include Social Security?', 'No. The rule covers savings only. Add Social Security, a pension or rent on top, and subtract taxes, which come out of the withdrawal if the money is in a traditional 401(k) or IRA. The more of your basic bills those checks cover, the less harm it does if savings run low, and the more risk you can take with the rate.'],
    ['Is it still safe today?', 'Nobody knows, because the answer depends on the next ten years. Bengen says new retirees could start a little above 4.7% unless inflation returns. Morningstar, which works from forecasts instead of history, says 4.1% for people retiring in 2027. Both assume you never adjust, and you can.'],
  ];
  const T = (v) => v.toFixed(1);
  const body = `<h1>The 4% rule calculator: test your withdrawals on every retirement since ${first}</h1>
<p class="lede">William Bengen worked out the 4% rule in 1994 by asking what the unluckiest retiree in modern history could have spent. In 2025 he raised it to 4.7%. Put in your own numbers and see how many of ${N} real 30-year stretches your plan would have survived.</p>
<h2 id="calc">Would your money have lasted?</h2>
<form class="controls" data-tool="retire" novalidate>${field('Savings, $', 'save', 1000000, 10000, 'min="0"')}${field('First-year withdrawal, $', 'take', 40000, 1000, 'min="0"')}${field('Years it has to last', 'n', 30, 1, 'min="10" max="50"')}${field('In stocks, %', 's', 60, 5, 'min="0" max="100"')}${field('In cash, %', 'c', 0, 5, 'min="0" max="100"')}${field('Fees, % a year', 'fee', 0, 0.1, 'min="0" max="5"')}</form>
<p class="quick-links">Try: <button type="button" class="link-btn" data-retire="4">4%</button> <button type="button" class="link-btn" data-retire="4.7">4.7%</button> <button type="button" class="link-btn" data-retire="5.5">5.5%</button></p>
<div class="panel" data-retire-out aria-live="polite"><p><strong>At 4%, or $40,000 from $1,000,000, the money lasted 30 years in ${ok(4)} of ${N} retirements.</strong> It fell short for people who retired in ${worst.filter((r) => r.w < 4).map((r) => r.y).sort().join(', ')}. The worst start, ${worst[0].y}, could have carried ${p1(worst[0].w)}. The middle one could have carried ${p1(mid(R.map((r) => r.w)))}.</p>${retireChart(R, 4)}<p class="small muted">Each bar is a year of retirement and shows the highest first-year rate that lasted. The line is your rate. Red bars fell short.</p></div>
<script type="application/json" id="retire-data">${JSON.stringify(HIST)}</script>
<p class="note">Each withdrawal after the first rises with that year’s inflation. Half is taken at the start of the year and half at the end, which is close to monthly. The mix is reset every January. What is not in stocks or cash is in 10-year Treasuries. Taxes are not taken out.</p>
<h2 id="grid">How many of ${N} retirements each rate survived</h2>
<p>The first number is how much of your savings you take in the first year. Thirty years, no fees, the rest in 10-year Treasuries. The last row is the highest rate that never failed.</p>
${grid}
<p>Two things stand out. Between about half and three quarters in stocks, the mix hardly matters in the worst case. Bengen found the same with his wider portfolio. And too few stocks did more damage than too many, because a portfolio that was mostly bonds lost the race with inflation.</p>
<p>Jeremy Siegel got a similar answer in a different way, by drawing thousands of random 30-year retirements from the years since 1926. At 4%, half in stocks failed least often, in 3.6% of them. At 5%, it took 65% in stocks, and still 13.6% failed. When he assumed lower returns than in the past, more stocks were better at both rates: 80% and more. See his <a href="/playbooks/siegel-holding-period">holding-period test</a>.</p>
<h2 id="start">Your first ten years decide</h2>
<p>Inflation and the return of a 60/40 mix are yearly averages for the ten years after someone retired in January of that year. The best rate is the highest one that lasted 30 years.</p>
<div class="table-wrap"><table><thead><tr><th>Retired in</th><th class="num">Inflation</th><th class="num">Return</th><th class="num">Best rate</th></tr></thead><tbody>${story}</tbody></table></div>
<p>The 1929 retiree lived through the worst crash on record and could still take more than the one from 1966, because prices fell and withdrawals fell with them. That is why Bengen calls inflation, not a bear market, the greatest enemy of retirees. Stocks come back. A withdrawal that inflation has pushed up stays up.</p>
<p>The latest hard test is still running. Someone who retired in January 2000 with 60% in stocks has now lived on savings for ${age} years. At 4% they still had ${T(y2k[0].x.end)}% of their starting buying power at the end of ${last} and were taking ${p1(y2k[0].now)} of the balance a year. At 4.7% they had ${T(y2k[1].x.end)}% left and were taking ${p1(y2k[1].now)}${y2k[1].now > 14 ? ', which leaves little room for four more years' : ''}.</p>
<h2 id="check">The yearly checkup</h2>
<p>The rule tells you where to start, not when to worry. Bengen’s test is simple: divide this year’s withdrawal by what is left, and compare the result with what a plan that is on track would show. That share is supposed to climb as you get older, because there are fewer years left to pay for.</p>
<form class="controls" data-tool="checkup" novalidate>${field('First-year rate, %', 'w', 4.7, 0.1, 'min="1" max="20"')}${field('Planned years in all', 'n', 30, 1, 'min="5" max="60"')}${field('Years already retired', 'k', 5, 1, 'min="0" max="59"')}${field('This year’s withdrawal, $', 'take', 55000, 1000, 'min="0"')}${field('Savings left, $', 'left', 900000, 10000, 'min="0"')}</form>
<div class="panel" data-checkup-out aria-live="polite"></div>
<p>What to do when you are above the line depends on why. After a market fall with tame inflation, his advice is mostly to sit still, because past markets recovered. When the cause is inflation that will not go away, he cuts early: waiting makes the cut bigger. If you are about 20% below the line, you can give yourself a raise.</p>
<h2 id="ways">Four ways to take the money</h2>
<ul>
<li><strong>Raise it with inflation every year.</strong> Bengen’s standard. Your buying power never changes, so all the risk lands on the balance.</li>
<li><strong>Take 5% of what is left, within limits.</strong> Your income moves with the balance, but never by more than 10% above or below the first year’s buying power.</li>
<li><strong>Take 5% of what is left.</strong> It cannot run out. Your income goes wherever the market goes.</li>
<li><strong>Take the same dollars every year.</strong> Easy on the balance and hard on you: prices keep rising and your income does not.</li>
</ul>
<p>Here is how they did over 30 years, starting with $50,000 from $1,000,000 in a 60/40 mix. The last two columns show the leanest year in a typical retirement and in the worst one, in first-year dollars.</p>
<div class="table-wrap"><table><thead><tr><th>Method</th><th class="num">Lasted</th><th class="num">Typical low</th><th class="num">Worst low</th></tr></thead><tbody>${ways}</tbody></table></div>
<p>There is no free choice here. You can have a steady income or a balance that cannot run out, and flexibility buys you a higher start. Bengen himself prefers the steady income with a yearly checkup.</p>
<h2 id="levers">How long does it have to last?</h2>
<p>Thirty years takes a 65-year-old to 95. That used to be cautious. Of non-smokers who reach 65 in average health, one man in ten now lives to 96 and one woman in ten to 98. For couples it is longer still: there is a one in four chance that one of you reaches 96, and one in ten that one of you reaches 100. If you are healthy, or retire before 65, plan for 35 or 40 years. If you are 80, you can take much more than 4%.</p>
<p>This is the highest first-year rate that never failed, and the rate the middle retiree could have taken, in the same 60/40 mix.</p>
<div class="table-wrap"><table class="narrow-table wide"><thead><tr><th>Years</th><th class="num">Never failed</th><th class="num">Middle retiree</th></tr></thead><tbody>${spans.map((n) => `<tr><th scope="row">${n}</th><td class="num"><strong>${p1(low({ n }).w)}</strong></td><td class="num">${p1(mid(all({ ...o, n }).map((r) => r.w)))}</td></tr>`).join('')}</tbody></table></div>
<p>The same for 30 years, with fees:</p>
<div class="table-wrap"><table><thead><tr><th>Fees a year</th>${fees.map((f) => `<th class="num">${f}%</th>`).join('')}</tr></thead><tbody>${line('Never failed', fees.map((fee) => p1(low({ fee }).w)))}</tbody></table></div>
<p>If an adviser and funds take 1% a year between them, that comes out of your spending: see the <a href="/playbooks/bogle-cost-calculator">cost calculator</a>.</p>
<h2 id="path">Should the plan change as you get older?</h2>
<p>Two ideas come up often. The first is to change how much you hold in stocks. Bengen likes adding one point of stocks every year, and calls the higher rate it allows a free lunch. In our data, going from 60% to 89% did beat staying at 60% in ${beat} of ${G.length} retirements. But that retiree also owned more stocks. Compare plans with the same average, and the lunch is gone.</p>
<div class="table-wrap"><table class="playbook tw-4 tw-3"><thead><tr><th>In stocks</th><th>Never failed</th><th>Middle retiree</th></tr></thead><tbody>${PATHS.map(([n, f]) => { const r = G.map((i) => glide(i, f).w); return `<tr><th scope="row">${n}</th><td data-l="Never failed">${p1(Math.min(...r))}</td><td data-l="Middle retiree">${p1(mid(r))}</td></tr>`; }).join('')}</tbody></table></div>
<p>So pick a share you can live with and do not worry about the path. The one real case for starting low and going up is your own nerves: a crash in the first years does the most harm, and fewer stocks make it easier to sit through.</p>
<p>The second idea is to spend more while you are young enough to travel, and less later. It works, and it has a price. This is how much a typical retiree has to cut in year 11 after ten years of spending more than the plan allows:</p>
<div class="table-wrap"><table class="narrow-table"><thead><tr><th>Extra in years 1–10</th>${EARLY.map((x) => `<th class="num">${x}%</th>`).join('')}</tr></thead><tbody><tr><th scope="row">Cut in year 11</th>${EARLY.map((x) => `<td class="num">${Math.round(mid(G.map((i) => glide(i, () => 60, x / 100).cut)))}%</td>`).join('')}</tr></tbody></table></div>
<p>Bengen’s own figures are almost the same: 15% extra now means a cut of 27% or more later. A cut that size is fine if it was only ever travel money. Decide which spending it is before you begin.</p>
<h2 id="cushion">Does a cash cushion help?</h2>
<p>Many retirees keep two or three years of spending in cash and live on it after a market fall, so that they never sell stocks at the bottom. We tested it on all ${N} retirements. In a year that the 60/40 mix was worth less than on day one, the money came from Treasury bills until they were gone.</p>
<div class="table-wrap"><table class="narrow-table wide"><thead><tr><th>Cash held aside</th><th class="num">Never failed</th><th class="num">Take 5%</th></tr></thead><tbody>${[[0, 'None'], [2, 'Two years'], [3, 'Three years']].map(([y, t]) => `<tr><th scope="row">${t}</th><td class="num"><strong>${p1(safest(y))}</strong></td><td class="num">${R.filter((r) => cushion(r.y - first, { ...o, w: 5 }, y * 5)).length} of ${N}</td></tr>`).join('')}</tbody></table></div>
<p>Cash carved out of your own savings hardly changes the result. What it saves in bad years, it costs in good ones, when it earns little. Wade Pfau, who studies this for a living, found the same for “buckets” of short, middle and long money: they do not let you spend more. They do help you sit still, and that is worth something. A cushion pays off when it is extra money, such as a paid-up life insurance policy or a home credit line you can draw on in bad years. A bank can freeze an ordinary credit line, though, and many did in 2008 and 2020.</p>
<h2 id="today">What to use if you retire now</h2>
<ul>
<li><strong>Bengen, 2025: 4.7%, or a bit more.</strong> The worst case with seven kinds of investments, 55% in stocks, 40% in bonds and 5% in cash. For new retirees he has suggested 5.25% to 5.5%, and 4.7% if you expect inflation to become a serious problem. He adjusts the number for how expensive stocks are and how high inflation is. Stocks today cost more than almost any past retiree paid, so history has little to say about this case. He says so himself.</li>
<li><strong>Morningstar, December 2026: 4.1%.</strong> For people retiring in 2027, with 40% in stocks and a 90% chance of lasting 30 years, based on forecasts. <a href="https://www.morningstar.com/business/insights/research/the-state-of-retirement-income" rel="noopener">Its yearly report</a> also finds that people who are willing to cut back in bad years can start higher.</li>
${ladder ? `<li><strong>Inflation-protected Treasuries: about ${p1(ladder)}.</strong> The 10-year TIPS paid ${tips.v.toFixed(2)}% above inflation on ${e(day(tips.d))}. Spread your savings over TIPS that come due year by year at that yield, and you could take about ${p1(ladder)} a year, raised with inflation, for 30 years. The Treasury stands behind it, but nothing is left at the end, and nothing covers year 31.</li>` : ''}
</ul>
${ladder ? `<p>That last number is also a test. Take your yearly spending, subtract Social Security and any pension, and divide by your savings. If the result is below ${p1(ladder)}, you could cover 30 years without owning a single stock. Then the risk you take is a choice and not a need. If you retire before you claim, <a href="/social-security-benefits#bridge">the bridge test</a> shows what waiting does to this number.</p>` : ''}
<p>The gap between these numbers is smaller than it looks. On $1,000,000, half a point is $5,000 a year. If you are in doubt, start at the low end. A raise later is easy. A cut is not.</p>
<h2 id="case">Is 4% right for you?</h2>
<p>The rule was built for one kind of retiree: 30 years, half in large US stocks and half in government bonds, no fees, no taxes, the same buying power every year and nothing left at the end. The retirement researcher Wade Pfau worked out what happens when your case is different. These are the highest first-year rates that never failed in US history by his count.</p>
<div class="table-wrap"><table class="playbook"><thead><tr><th>Your case</th><th class="num">Rate</th></tr></thead><tbody>${[['The standard case', '4.0%', ''], ['You lose 1% a year to fees or bad timing', '3.6%', 'Less than a full point, because the withdrawals themselves shrink the balance the fee is charged on'], ['Your money is in a taxable account and a fifth of your income goes to tax', '3.7%', 'Bengen’s estimate from 2006, against 4.15% without tax. In a 401(k) or IRA, the tax comes out of the withdrawal instead: 4% is 3% to spend at a 25% tax rate'], ['It has to last 40 years', '3.7%', ''], ['You want to leave as many dollars as you started with', '3.8%', 'Dollars, not buying power'], ['You want to keep your full buying power for your heirs', '2.7%', ''], ['Your spending falls as you age, as surveys say it usually does', '4.7%', 'After inflation it drops by up to a quarter until age 84, then rises with medical costs']].map(([a, b, c]) => `<tr><th scope="row">${a}${c ? `<div class="muted small">${c}</div>` : ''}</th><td class="num"><strong>${b}</strong></td></tr>`).join('')}</tbody></table></div>
<p>Do not add these up. Use the line that worries you most as a check on your number.</p>
<ul>
<li><strong>It is an American rule.</strong> With their own stocks and bonds, retirees in only two of 20 countries could always take 4%: the United States and Canada. In half of them the worst case was below 3%.</li>
<li><strong>Bonds matter at the start.</strong> In 2021, when bonds paid less than inflation, he gave 4% only a 56% chance of lasting 30 years.${tips ? ` That part of the worry is ${tips.v >= 1.5 ? 'much smaller now' : tips.v > 0 ? 'smaller now' : 'back'}: 10-year TIPS pay ${tips.v.toFixed(2)}% above inflation.` : ''}</li>
<li><strong>“It worked 95% of the time” is not “it has a 95% chance.”</strong> There have been only about three separate 30-year periods since 1926. The rest overlap.</li>
</ul>
<h2 id="mistakes">Four mistakes with the 4% rule</h2>
<ol>
<li><strong>Taking 4% of the balance every year.</strong> That is a different method. It never runs out, but your income drops with the market.</li>
<li><strong>Forgetting what comes out before you can spend it.</strong> Withdrawals from a traditional 401(k) or IRA are taxed as income. From age 73 or 75 you also have to take out a minimum: see the <a href="/rmd-calculator">RMD calculator</a>. That is a tax rule, not a spending plan.</li>
<li><strong>Setting it once and never looking again.</strong> A small correction early beats a large one late. Run the checkup every January.</li>
<li><strong>Treating “never failed” as a promise.</strong> It means it survived about a hundred years of US history, one of the best stretches any stock market has had.</li>
</ol>
${faqHtml(faq)}
<h2>Source and limits of this page</h2>
<p class="note">Based on <a href="https://www.wiley.com/en-us/A+Richer+Retirement%3A+Supercharging+the+4%25+Rule+to+Spend+More+and+Enjoy+More-p-9781394343171" rel="noopener">A Richer Retirement</a> by William P. Bengen (Wiley, 2025), in our own words. The table of cases is from Retirement Planning Guidebook by Wade D. Pfau (Retirement Researcher Media, 2021), pages 26 to 28, 87 to 110. The simulations by Siegel are from Stocks for the Long Run (6th edition, 2022). The back-tests are ours, not theirs. Yearly returns of the S&amp;P 500 with dividends, the 10-year Treasury bond and 3-month Treasury bills are from <a href="https://pages.stern.nyu.edu/~adamodar/New_Home_Page/datafile/histretSP.html" rel="noopener">Aswath Damodaran, NYU Stern</a>, ${first} to ${last}; inflation is the Consumer Price Index from the Bureau of Labor Statistics, December to December. The ${N} retirements overlap, so they are far from ${N} independent tests. Index funds did not exist in the first half of the period, and trading costs and taxes are left out. We are not affiliated with or endorsed by the authors, the publishers or Morningstar. A page like this is a place to start, not a recommendation. Not investment advice.</p>`;
  return bookPage(url, {
    slug: 'bengen-4-percent-rule', who: 'William Bengen', name: 'The 4% rule calculator', title: 'The 4% Rule Calculator: Test Your Withdrawals Since 1928 (Now 4.7%)',
    description: `Will your retirement savings last? Test your own withdrawal rate, mix and fees on ${N} real 30-year retirements since 1928, run Bengen’s yearly checkup, and see why his 4% rule is now 4.7%.`,
    body, faq,
  });
}
