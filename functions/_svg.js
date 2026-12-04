// Small server-rendered SVG charts (no JavaScript needed; scale with the page).
import { escapeHtml as e } from './_lib.js';

const COLORS = ['var(--accent)', 'var(--c2)', 'var(--c3)'];

function niceTicks(min, max, n = 5) {
  const span = max - min || 1;
  const step0 = span / n;
  const mag = Math.pow(10, Math.floor(Math.log10(step0)));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= step0) || step0;
  const out = [];
  for (let v = Math.ceil(min / step) * step; v <= max + 1e-9; v += step) out.push(+v.toFixed(10));
  return out;
}

// series: [{ name, points: [[isoDate, value], ...] }]
export function lineChart(series, { height = 280, unit = '%', decimals = 1, label = 'Chart' } = {}) {
  const W = 760, H = height, L = 44, R = 12, T = 12, B = 28;
  const all = series.flatMap((s) => s.points).filter((p) => p[1] != null);
  if (all.length < 2) return '';
  const xs = all.map((p) => Date.parse(p[0]));
  const ys = all.map((p) => +p[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs);
  let y0 = Math.min(...ys), y1 = Math.max(...ys);
  const pad = (y1 - y0) * 0.08 || 1; y0 -= pad; y1 += pad;
  if (Math.min(...ys) >= 0 && y0 < 0) y0 = 0;
  const sx = (t) => L + ((t - x0) / (x1 - x0 || 1)) * (W - L - R);
  const sy = (v) => T + (1 - (v - y0) / (y1 - y0 || 1)) * (H - T - B);
  const grid = niceTicks(y0, y1).map((v) => `<line class="grid" x1="${L}" x2="${W - R}" y1="${sy(v).toFixed(1)}" y2="${sy(v).toFixed(1)}"/><text class="axis" x="${L - 6}" y="${(sy(v) + 4).toFixed(1)}" text-anchor="end">${v.toFixed(v % 1 ? decimals : 0)}${unit === '%' ? '%' : ''}</text>`).join('');
  const y0yr = new Date(x0).getUTCFullYear(), y1yr = new Date(x1).getUTCFullYear();
  const yrStep = Math.max(1, Math.ceil((y1yr - y0yr) / 8));
  let xt = '';
  for (let y = Math.ceil(y0yr / yrStep) * yrStep; y <= y1yr; y += yrStep) {
    const t = Date.UTC(y, 0, 1); if (t < x0 || t > x1) continue;
    xt += `<text class="axis" x="${sx(t).toFixed(1)}" y="${H - 8}" text-anchor="middle">${y}</text>`;
  }
  const lines = series.map((s, i) => {
    const d = s.points.filter((p) => p[1] != null).map((p, j) => `${j ? 'L' : 'M'}${sx(Date.parse(p[0])).toFixed(1)},${sy(+p[1]).toFixed(1)}`).join('');
    return `<path d="${d}" fill="none" stroke="${COLORS[i % 3]}" stroke-width="2" stroke-linejoin="round"/>`;
  }).join('');
  const legend = series.length > 1 ? `<div class="legend">${series.map((s, i) => `<span><i style="background:${COLORS[i % 3]}"></i>${e(s.name)}</span>`).join('')}</div>` : '';
  return `${legend}<div class="chart-box"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${e(label)}" class="svg-chart">${grid}${xt}${lines}</svg></div>`;
}

// A yield curve: categories on x (e.g. "1M" ... "30Y"), one or more lines.
export function curveChart(labels, series, { height = 260 } = {}) {
  const W = 760, H = height, L = 44, R = 12, T = 12, B = 28;
  const ys = series.flatMap((s) => s.values).filter((v) => v != null).map(Number);
  if (!ys.length) return '';
  let y0 = Math.min(...ys), y1 = Math.max(...ys);
  const pad = (y1 - y0) * 0.15 || 0.5; y0 = Math.max(0, y0 - pad); y1 += pad;
  const sx = (i) => L + (i / (labels.length - 1)) * (W - L - R);
  const sy = (v) => T + (1 - (v - y0) / (y1 - y0)) * (H - T - B);
  const grid = niceTicks(y0, y1).map((v) => `<line class="grid" x1="${L}" x2="${W - R}" y1="${sy(v).toFixed(1)}" y2="${sy(v).toFixed(1)}"/><text class="axis" x="${L - 6}" y="${(sy(v) + 4).toFixed(1)}" text-anchor="end">${v.toFixed(v % 1 ? 1 : 0)}%</text>`).join('');
  const xt = labels.map((l, i) => `<text class="axis" x="${sx(i).toFixed(1)}" y="${H - 8}" text-anchor="middle">${e(l)}</text>`).join('');
  const lines = series.map((s, k) => {
    const pts = s.values.map((v, i) => (v == null ? null : [sx(i), sy(+v)])).filter(Boolean);
    const d = pts.map((p, j) => `${j ? 'L' : 'M'}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join('');
    const dots = pts.map((p) => `<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="3" fill="${COLORS[k % 3]}"/>`).join('');
    return `<path d="${d}" fill="none" stroke="${COLORS[k % 3]}" stroke-width="2"${k ? ' stroke-dasharray="5 4"' : ''}/>${dots}`;
  }).join('');
  const legend = `<div class="legend">${series.map((s, i) => `<span><i style="background:${COLORS[i % 3]}"></i>${e(s.name)}</span>`).join('')}</div>`;
  return `${legend}<div class="chart-box"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Treasury yield curve" class="svg-chart">${grid}${xt}${lines}</svg></div>`;
}
