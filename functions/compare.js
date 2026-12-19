import { rpc, escapeHtml as e } from './_lib.js';
import { page, html, SITE_NAME } from './_layout.js';

// GET /compare?s=DGS10,CPIAUCSL&m=actual&r=1y — overlay up to six indicators on one chart.
export async function onRequestGet(context) {
  const { env, request } = context;
  let list = [];
  try { list = await rpc(env, 'tt_catalog'); } catch (err) { list = []; }
  const url = new URL(request.url);
  const ids = (url.searchParams.get('s') || 'DGS10,CPIAUCSL').toUpperCase().split(',').filter((x) => /^[A-Z0-9]{2,20}$/.test(x)).slice(0, 6);

  const options = (selected) => {
    let cat = null;
    let out = '<option value="">— none —</option>';
    list.forEach((o) => {
      if (o.category !== cat) { if (cat) out += '</optgroup>'; cat = o.category; out += `<optgroup label="${e(cat)}">`; }
      out += `<option value="${e(o.series_id)}"${o.series_id === selected ? ' selected' : ''}>${e(o.name)}</option>`;
    });
    return out + (cat ? '</optgroup>' : '');
  };

  const MODES = [['actual', 'Actual (own scales)'], ['shared', 'Actual (one scale)'], ['change', 'Change from start'], ['index', 'Index (start = 100)'], ['yoy', 'Change from a year earlier'], ['ratio', 'Ratio: 1st ÷ 2nd × 100']];
  const mode = MODES.some(([k]) => k === url.searchParams.get('m')) ? url.searchParams.get('m') : 'actual';
  const PRESETS = [
    ['Rates', [['10-year yield vs CPI', 'DGS10,CPIAUCSL'], ['Fed funds, 2-year and 10-year', 'DFF,DGS2,DGS10'], ['Mortgage rate vs 10-year yield', 'MORTGAGE30US,DGS10'], ['Yield curve: 10y–2y vs 10y–3m', 'T10Y2Y,T10Y3M'], ['US vs Germany vs Japan 10-year', 'DGS10,IRLTLT01DEM156N,IRLTLT01JPM156N'], ['Real yield vs breakeven inflation', 'DFII10,T10YIE']]],
    ['Inflation', [['Headline vs core vs trimmed-mean', 'CPIAUCSL,CPILFESL,PCETRIM12M159SFRBDAL'], ['CPI vs PCE', 'CPIAUCSL,PCEPI'], ['Oil vs gasoline', 'DCOILWTICO,GASREGW'], ['Money supply vs inflation', 'M2SL,CPIAUCSL'], ['Wages vs inflation', 'ECIALLCIV,CPILFESL']]],
    ['Jobs and recession', [['Fed funds vs unemployment', 'DFF,UNRATE'], ['Initial vs continuing claims', 'ICSA,CCSA'], ['Openings, hires, quits', 'JTSJOL,JTSHIL,JTSQUL'], ['Sahm rule vs unemployment', 'SAHMREALTIME,UNRATE'], ['Credit spread vs financial stress', 'GZSPREAD,STLFSI4']]],
    ['Credit and debt', [['Card vs mortgage vs CRE delinquencies', 'DRCCLACBS,DRSFRMACBS,DRCRELEXFACBS'], ['Bank lending standards vs delinquencies', 'DRTSCILM,DRALACBS'], ['Federal debt vs 10-year yield', 'GFDEGDQ188S,DGS10'], ['Household debt burden vs card rates', 'TDSP,TERMCBCCALLNS']]],
    ['Investor playbooks', [['Druckenmiller: dollar, rates, oil', 'DTWEXBGS,DGS10,DCOILWTICO'], ['Ackman: cost of debt vs real yield', 'HQMCB10YR,DFII10'], ['Dimon: deficit vs 10-year', 'FYFSGDA188S,DGS10'], ['Dalio: rates vs nominal growth', 'DGS10,GDP']]],
  ];

  const body = `<h1>Compare economic indicators</h1>
<p class="note">Put up to six official indicators on one chart. Switch the view to compare levels, changes, growth rates or a ratio, shade US recessions, and share the exact chart with the link.</p>
<section class="chart-box" id="compare">
  <div class="controls cmp-slots">
    ${[0, 1, 2, 3, 4, 5].map((i) => `<label>Indicator ${i + 1}<select data-slot="${i}">${options(ids[i])}</select></label>`).join('\n    ')}
  </div>
  <div class="controls">
    <label>View<select id="cmp-mode">${MODES.map(([k, l]) => `<option value="${k}"${k === mode ? ' selected' : ''}>${e(l)}</option>`).join('')}</select></label>
    <label class="check"><input type="checkbox" id="cmp-rec" checked> Shade recessions</label>
    <button type="button" class="btn" id="cmp-copy">Copy link</button>
  </div>
  <div class="range-buttons" role="group" aria-label="Chart range">
    <button data-range="1y" class="active">1Y</button><button data-range="5y">5Y</button><button data-range="10y">10Y</button><button data-range="max">Max</button>
  </div>
  <div class="legend" id="cmp-legend"></div>
  <div class="chart" aria-live="polite"><p class="note">Loading chart…</p></div>
  <p class="login-hint" hidden>Longer ranges (5Y, 10Y, Max) are free with an account. <a href="/login">Sign in</a></p>
</section>
<section><h2>Ready-made comparisons</h2>
${PRESETS.map(([g, list]) => `<h3>${e(g)}</h3><p class="quick-links">${list.map(([l, q]) => `<a href="/compare?s=${q}">${e(l)}</a>`).join(' · ')}</p>`).join('')}
</section>
<section><h2>How the views work</h2><ul class="list">
<li><strong>Actual (own scales)</strong> — each line on its own scale; the first two have labeled axes.</li>
<li><strong>Actual (one scale)</strong> — all lines share one axis; best for rates in the same unit.</li>
<li><strong>Change from start</strong> — percentage change from the first point (point change for rates).</li>
<li><strong>Index (start = 100)</strong> — every line starts at 100, so you can compare growth paths.</li>
<li><strong>Change from a year earlier</strong> — year-over-year % change (point change for rates). Series already shown as a yearly rate are left as they are.</li>
<li><strong>Ratio</strong> — the first indicator divided by the second, times 100.</li>
<li>Gray bands mark US recessions as dated by the NBER.</li>
</ul></section>`;

  return html(page({
    title: `Compare economic indicators | ${SITE_NAME}`,
    description: 'Chart Treasury yields, inflation, jobs, oil, money supply and more side by side using official US data.',
    canonical: `${url.origin}/compare`,
    body,
    scripts: '<script src="/compare.js" defer></script>',
  }), { maxAge: 1800 });
}
