import { escapeHtml as e } from './_lib.js';
import { STATES, stateSlug } from './home-prices.js';

// Tile-grid map of the US: one square per state at its rough geographic position (row, column).
const GRID = {
  AK: [0, 0], ME: [0, 11],
  VT: [1, 10], NH: [1, 11],
  WA: [2, 1], ID: [2, 2], MT: [2, 3], ND: [2, 4], MN: [2, 5], IL: [2, 6], WI: [2, 7], MI: [2, 8], NY: [2, 9], RI: [2, 10], MA: [2, 11],
  OR: [3, 1], NV: [3, 2], WY: [3, 3], SD: [3, 4], IA: [3, 5], IN: [3, 6], OH: [3, 7], PA: [3, 8], NJ: [3, 9], CT: [3, 10],
  CA: [4, 1], UT: [4, 2], CO: [4, 3], NE: [4, 4], MO: [4, 5], KY: [4, 6], WV: [4, 7], VA: [4, 8], MD: [4, 9], DE: [4, 10],
  AZ: [5, 2], NM: [5, 3], KS: [5, 4], AR: [5, 5], TN: [5, 6], NC: [5, 7], SC: [5, 8], DC: [5, 9],
  OK: [6, 4], LA: [6, 5], MS: [6, 6], AL: [6, 7], GA: [6, 8],
  HI: [7, 0], TX: [7, 4], FL: [7, 9],
};

// values: { ST: number }. Darker = higher (or lower, with invert). link(st) gives each tile's page.
export function stateMap(values, { title, fmt = (v) => v.toFixed(1), link = null, invert = false, legend = '' } = {}) {
  const vals = Object.entries(values).filter(([st, v]) => GRID[st] && v != null && isFinite(v));
  if (vals.length < 10) return '';
  const nums = vals.map(([, v]) => v);
  const lo = Math.min(...nums), hi = Math.max(...nums), span = hi - lo || 1;
  const tiles = vals.map(([st, v]) => {
    const [r, c] = GRID[st];
    const t = (v - lo) / span, k = Math.round((invert ? 1 - t : t) * 40) + 6;
    const name = (STATES[st] || st);
    const inner = `<span class="st">${st}</span><span class="v">${e(fmt(v))}</span>`;
    const tag = link ? `<a href="${link(st, stateSlug)}" title="${e(name)}: ${e(fmt(v))}">${inner}</a>` : `<span title="${e(name)}: ${e(fmt(v))}">${inner}</span>`;
    return `<li style="grid-row:${r + 1};grid-column:${c + 1};--h:${k}%">${tag}</li>`;
  }).join('');
  return `<figure class="state-map"><figcaption>${e(title || '')}</figcaption><ul role="list">${tiles}</ul><p class="note">${e(legend || `Darker = ${invert ? 'lower' : 'higher'}. Range: ${fmt(lo)} to ${fmt(hi)}.`)}</p></figure>`;
}
