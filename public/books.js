// Calculators and saved forms for the playbooks built from investing books (functions/_books.js and the page files).
(function () {
  // ---------- arithmetic ----------
  // Ten-year value of a business. gs, ms, rs: yearly growth, operating margin and discount rate as fractions.
  function opsValue(o) {
    var rev = o.rev, f = 1, sum = 0, rows = [];
    for (var i = 0; i < o.gs.length; i++) {
      var next = rev * (1 + o.gs[i]), ebit = next * o.ms[i], after = ebit > 0 ? ebit * (1 - o.tax) : ebit, inv = Math.max(0, next - rev) / o.s2c;
      f *= 1 + o.rs[i]; sum += (after - inv) / f;
      rows.push({ rev: next, after: after, inv: inv, cash: after - inv });
      rev = next;
    }
    var last = rev * (1 + o.gT) * o.ms[o.ms.length - 1], nopat = last > 0 ? last * (1 - o.tax) : last;
    var keep = nopat > 0 ? 1 - o.gT / o.roicT : 1, tv = nopat * keep / (o.rT - o.gT);
    return { value: sum + tv / f, late: tv / f, tv: tv, rows: rows };
  }
  function story(p) { // the page's simplified inputs, all in percent except amounts
    var gs = [], ms = [], rs = [], gT = Math.min(p.gT, p.rf) / 100, rT = Math.min(p.r0, p.rT) / 100;
    for (var t = 1; t <= 10; t++) {
      var w = t <= 5 ? 0 : (t - 5) / 5;
      gs.push(p.g / 100 + (gT - p.g / 100) * w);
      ms.push((p.m0 + (p.mT - p.m0) * Math.min(1, t / 5)) / 100);
      rs.push(p.r0 / 100 + (rT - p.r0 / 100) * w);
    }
    var v = opsValue({ rev: p.rev, gs: gs, ms: ms, rs: rs, tax: p.tax / 100, s2c: p.s2c, gT: gT, rT: rT, roicT: rT + p.edge / 100 });
    v.equity = (v.value + p.cash - p.debt) * (1 - p.fail / 100); v.share = v.equity / p.sh;
    return v;
  }
  function bankValue(p) {
    var b = p.b, r = p.r0 / 100, v = p.b, f = 1, gT = p.gT / 100;
    for (var t = 1; t <= 10; t++) { var roe = (p.roe + (p.roeT - p.roe) * t / 10) / 100; f *= 1 + r; v += (roe - r) * b / f; b *= 1 + roe * (1 - p.pay / 100); }
    return v + (p.roeT / 100 - r) * b / (r - gT) / f;
  }
  // Fraction of money that makes a repeated bet grow fastest. outs: [[return, probability], ...], returns as fractions.
  function kelly(outs) {
    var worst = Math.min.apply(null, outs.map(function (o) { return o[0]; })), mean = outs.reduce(function (a, o) { return a + o[0] * o[1]; }, 0);
    if (mean <= 0) return 0;
    if (worst >= 0) return Infinity;
    var slope = function (f) { return outs.reduce(function (a, o) { return a + o[1] * o[0] / (1 + f * o[0]); }, 0); };
    var lo = 0, hi = -1 / worst * (1 - 1e-9);
    if (slope(hi) > 0) return hi;
    for (var i = 0; i < 100; i++) { var m = (lo + hi) / 2; if (slope(m) > 0) lo = m; else hi = m; }
    return lo;
  }
  function grow(amt, add, yrs, ret, cost, load) { // monthly steps; costs come off the return
    var m = Math.pow((1 + ret) * (1 - cost), 1 / 12), v = amt * (1 - load);
    for (var i = 0; i < Math.round(yrs * 12); i++) v = v * m + add * (1 - load);
    return v;
  }
  // Selling a stock with a gain to buy another. v: worth now, c: paid, t: tax rate, n: years, a and b: yearly returns, as fractions.
  function swap(v, c, t, n, a, b) {
    var tax = Math.max(0, (v - c) * t), w = v - tax, after = function (x, base) { return x - Math.max(0, x - base) * t; };
    var stay = after(v * Math.pow(1 + a, n), c), lo = -0.9, hi = 9;
    for (var i = 0; i < 80; i++) { var m = (lo + hi) / 2; if (after(w * Math.pow(1 + m, n), w) < stay) lo = m; else hi = m; }
    return { tax: tax, left: w, stay: stay, move: after(w * Math.pow(1 + b, n), w), need: lo };
  }
  // Chance of at least k right out of n when each call is right with chance p.
  function normal(z) { var t = 1 / (1 + 0.2316419 * Math.abs(z)), q = Math.exp(-z * z / 2) / 2.5066283 * t * (0.31938153 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429)))); return z > 0 ? 1 - q : q; }
  function atLeast(k, n, p) { var sum = 0, c = 1; for (var i = 0; i <= n; i++) { if (i >= k) sum += c * Math.pow(p, i) * Math.pow(1 - p, n - i); c = c * (n - i) / (i + 1); } return Math.min(1, sum); }
  // Money added (or taken out, negative) at the start of each year, and the fund's return in that year. Returns are fractions.
  function ownReturn(add, rets) {
    var end = 0, idx = 1, n = add.length;
    for (var i = 0; i < n; i++) { end = Math.max(0, end + add[i]) * (1 + rets[i]); idx *= 1 + rets[i]; }
    var fund = Math.pow(idx, 1 / n) - 1, at = function (r) { return add.reduce(function (a, x, i) { return a + x * Math.pow(1 + r, n - i); }, 0); };
    var lo = -0.95, hi = 3; for (var j = 0; j < 80; j++) { var m = (lo + hi) / 2; if (at(m) < end) lo = m; else hi = m; }
    return { end: end, fund: fund, own: lo, same: at(fund) };
  }
  // A stock position bought partly with a loan. m: share of the value that must stay your own.
  function borrowed(own, loan, m) {
    var v = own + loan;
    return { times: v / own, call: 1 - loan / (1 - m) / v, gone: own / v, after: function (d) { var left = v * (1 - d) - loan; return { value: v * (1 - d), left: left, times: left > 0 ? v * (1 - d) / left : null }; } };
  }
  // Government debt as % of a year's revenue, year by year (same arithmetic as debtPath in functions/_dalio.js). All inputs in %.
  function debtPath(o) {
    var T = 1 + o.t / 100, q = ((100 + o.p) * (1 + o.s / 100) - 100 * T) / T, out = [o.d / T];
    for (var k = 0; k < o.n; k++) out.push((out[k] * (1 + o.i / 100) + q) / (1 + o.g / 100));
    return out;
  }
  // Retirement withdrawals (same arithmetic as functions/_bengen.js). H rows: [year, stocks, bonds, bills, inflation], in %.
  function retireAll(H, o) {
    var out = [];
    for (var i = 0; i + o.n <= H.length; i++) {
      var a = 1, b = 0, p = 1;
      for (var k = 0; k < o.n; k++) {
        var h = H[i + k], r = 1 + (o.s * h[1] + (100 - o.s - o.c) * h[2] + o.c * h[3]) / 1e4 - o.fee / 100;
        b = (b + p / 2) * r; a *= r; p *= 1 + h[4] / 100; b += p / 2;
      }
      out.push({ y: H[i][0], w: 100 * a / b, a: a, b: b, p: p });
    }
    return out;
  }
  function retireLasted(H, i, o, w) { // the year in which the money ran out
    var v = 100, p = 1;
    for (var k = 0; k < o.n; k++) {
      var h = H[i + k], r = 1 + (o.s * h[1] + (100 - o.s - o.c) * h[2] + o.c * h[3]) / 1e4 - o.fee / 100;
      if (v < w * p / 2) return k + 1;
      v = (v - w * p / 2) * r; p *= 1 + h[4] / 100;
      if (v < w * p / 2) return k + 1;
      v -= w * p / 2;
    }
    return o.n;
  }
  function planRate(w, n, k) { // share of the balance to take after k years of a plan that starts at w% and ends at zero after n years
    var pay = function (r, m) { return (Math.abs(r) < 1e-9 ? 1 / m : r / (1 - Math.pow(1 + r, -m))) / Math.sqrt(1 + r); }, lo = -0.2, hi = 0.5;
    for (var j = 0; j < 60; j++) { var m = (lo + hi) / 2; if (pay(m, n) * 100 < w) lo = m; else hi = m; }
    return 100 * pay(lo, n - k);
  }
  function retireChart(R, w) {
    var top = Math.max(8, Math.min(16, Math.ceil(Math.max.apply(null, R.map(function (r) { return r.w; }))))), bw = 326 / R.length, y = function (v) { return 150 - 140 * Math.min(v, top) / top; };
    return '<svg class="rt-bars" viewBox="0 0 360 170" role="img" aria-label="Highest first-year withdrawal rate that lasted, by year of retirement">' + [0, 4, 8, 12, 16].filter(function (v) { return v <= top; }).map(function (v) { return '<line class="ax" x1="26" x2="352" y1="' + y(v).toFixed(1) + '" y2="' + y(v).toFixed(1) + '"/><text x="22" y="' + (y(v) + 3).toFixed(1) + '" text-anchor="end">' + v + '%</text>'; }).join('') +
      R.map(function (r, i) { return '<rect' + (r.w < w ? ' class="neg"' : '') + ' x="' + (26 + i * bw).toFixed(2) + '" y="' + y(r.w).toFixed(2) + '" width="' + (bw * 0.78).toFixed(2) + '" height="' + (150 - y(r.w)).toFixed(2) + '"><title>' + r.y + ': ' + r.w.toFixed(1) + '%</title></rect>' + (r.y % 10 === 0 ? '<text x="' + (26 + (i + 0.4) * bw).toFixed(1) + '" y="163" text-anchor="middle">' + r.y + '</text>' : ''); }).join('') +
      '<line class="cut" x1="26" x2="352" y1="' + y(w).toFixed(1) + '" y2="' + y(w).toFixed(1) + '"/></svg>';
  }
  // Holding periods (same arithmetic as functions/_siegel.js): what $1 became after inflation, n years from January of year y.
  function holdAll(H, n, s) {
    var out = [];
    for (var i = 0; i + n <= H.length; i++) {
      var v = 1, p = 1;
      for (var k = 0; k < n; k++) { var h = H[i + k]; v *= 1 + (s * h[1] + (100 - s) * h[2]) / 1e4; p *= 1 + h[4] / 100; }
      out.push({ y: H[i][0], v: v / p });
    }
    return out;
  }
  function holdChart(R, n) {
    var V = R.map(function (r) { return 100 * (Math.pow(r.v, 1 / n) - 1); }), top = Math.max(10, Math.ceil(Math.max.apply(null, V) / 5) * 5), bot = Math.min(-5, Math.floor(Math.min.apply(null, V) / 5) * 5), y = function (v) { return 10 + 140 * (top - v) / (top - bot); }, bw = 326 / R.length, step = top - bot > 60 ? 20 : top - bot > 30 ? 10 : 5, t = '';
    for (var v = Math.ceil(bot / step) * step; v <= top; v += step) t += '<line class="ax" x1="26" x2="352" y1="' + y(v).toFixed(1) + '" y2="' + y(v).toFixed(1) + '"/><text x="22" y="' + (y(v) + 3).toFixed(1) + '" text-anchor="end">' + (v < 0 ? '−' : '') + Math.abs(v) + '%</text>';
    return '<svg class="rt-bars" viewBox="0 0 360 170" role="img" aria-label="Yearly return after inflation, by starting year">' + t + R.map(function (r, i) {
      return '<rect' + (V[i] < 0 ? ' class="neg"' : '') + ' x="' + (26 + i * bw).toFixed(2) + '" y="' + Math.min(y(V[i]), y(0)).toFixed(2) + '" width="' + (bw * 0.78).toFixed(2) + '" height="' + Math.max(0.6, Math.abs(y(V[i]) - y(0))).toFixed(2) + '"><title>' + r.y + ': ' + V[i].toFixed(1) + '%</title></rect>' + (r.y % 10 === 0 ? '<text x="' + (26 + (i + 0.4) * bw).toFixed(1) + '" y="166" text-anchor="middle">' + r.y + '</text>' : '');
    }).join('') + '</svg>';
  }
  if (typeof module !== 'undefined') { module.exports = { holdAll: holdAll, holdChart: holdChart, retireAll: retireAll, retireLasted: retireLasted, planRate: planRate, retireChart: retireChart, debtPath: debtPath, opsValue: opsValue, story: story, bankValue: bankValue, kelly: kelly, grow: grow, swap: swap, atLeast: atLeast, ownReturn: ownReturn, borrowed: borrowed }; return; }

  // ---------- helpers ----------
  var usd = function (v, d) { return (v < 0 ? '−' : '') + '$' + Math.abs(v).toLocaleString('en-US', { minimumFractionDigits: d == null ? 2 : d, maximumFractionDigits: d == null ? 2 : d }); };
  var pc = function (v, d) { return (v < 0 ? '−' : '') + Math.abs(v).toFixed(d == null ? 1 : d) + '%'; };
  var el = function (tag, text, cls) { var x = document.createElement(tag); if (text != null) x.textContent = text; if (cls) x.className = cls; return x; };
  var val = function (f, k, d) { var x = f.elements[k], v = x && x.value !== '' ? +x.value : NaN; return isFinite(v) ? v : d; };
  var put = function (box, parts) { box.textContent = ''; parts.forEach(function (p) { if (p) box.append(p); }); };
  var strong = function (t) { return el('strong', t); };
  var para = function () { var p = el('p'); [].forEach.call(arguments, function (x) { p.append(x); }); return p; };
  function table(head, rows) { // first column is the row heading
    var w = el('div', null, 'table-wrap'), t = el('table'), h = el('tr');
    head.forEach(function (x, i) { h.append(el('th', x, i ? 'num' : '')); });
    var th = el('thead'), tb = el('tbody'); th.append(h);
    rows.forEach(function (r) { var tr = el('tr'); r.forEach(function (x, i) { var c = el(i ? 'td' : 'th', x, i ? 'num' : ''); if (!i) c.scope = 'row'; tr.append(c); }); tb.append(tr); });
    t.append(th, tb); w.append(t); return w;
  }
  function tool(name, run) {
    document.querySelectorAll('[data-tool="' + name + '"]').forEach(function (f) {
      var go = function () { run(f, f.querySelector('[data-out]') || f.parentNode.querySelector('[data-out]')); };
      f.addEventListener('input', go); f.addEventListener('submit', function (ev) { ev.preventDefault(); go(); });
      go();
    });
  }
  var outside = function (k) { return document.querySelector('[data-' + k + '-out]'); };

  // ---------- Lynch: price against growth ----------
  tool('lynch', function (f) {
    var out = f.nextElementSibling, p = val(f, 'price', 0), eps = val(f, 'eps', 0), g = val(f, 'g', 0), d = val(f, 'dps', 0), nc = val(f, 'nc', 0);
    if (!(p > 0) || !(eps > 0)) { put(out, ['Type a price to see the comparison.']); return; }
    var pe = p / eps, y = d / p * 100, s = (g + y) / pe, ratio = g > 0 ? pe / g : null;
    var word = ratio === null ? 'There is no growth to pay for.' : ratio <= 0.5 ? 'Half the growth rate or less: very attractive by his rule.' : ratio <= 1 ? 'At or below the growth rate: fair or better.' : ratio < 2 ? 'Above the growth rate: on the expensive side.' : 'Twice the growth rate or more: very unattractive by his rule.';
    var sw = s >= 2 ? 'what he looked for' : s >= 1.5 ? 'all right' : s >= 1 ? 'below what he wanted' : 'poor';
    put(out, [strong('The price is ' + pe.toFixed(1) + ' times earnings, against growth of ' + pc(g) + '. ' + word), (y > 0.05 ? ' Growth plus the ' + pc(y) + ' dividend' : ' Growth') + ', divided by that ratio, comes to ' + s.toFixed(1) + ', which is ' + sw + '. ',
      nc > 0.02 * p && nc < p ? 'Without its net cash of ' + usd(nc) + ' a share, you are paying ' + ((p - nc) / eps).toFixed(1) + ' times earnings for the business.' : '']);
  });

  // ---------- pick a reason (Fisher) ----------
  tool('reason', function (f, out) {
    var c = f.querySelector('input:checked');
    out.hidden = !c;
    if (c) put(out, [strong(c.dataset.a + '. '), c.dataset.why]);
  });

  // ---------- Pabrai ----------
  tool('bet', function (f, out) {
    var p = val(f, 'price', 0), outs = [], tot = 0;
    for (var i = 0; i < 4; i++) { var q = val(f, 'p' + i, 0); if (q > 0) { outs.push([val(f, 'v' + i, 0) / (p || 1) - 1, q / 100]); tot += q; } }
    if (!(p > 0) || !outs.length) { put(out, [para('Type a price and at least one case.')]); return; }
    if (Math.abs(tot - 100) > 0.01) { put(out, [para('The chances add up to ' + tot + '%. They need to add up to 100%.')]); return; }
    var mean = function (o) { return o.reduce(function (a, x) { return a + x[0] * x[1]; }, 0) * 100; };
    var lose = outs.reduce(function (a, x) { return a + (x[0] < -1e-9 ? x[1] : 0); }, 0) * 100, k = kelly(outs);
    // move 20 points of chance from the best cases to the worst
    var s = outs.slice().sort(function (a, b) { return a[0] - b[0]; }).map(function (x) { return x.slice(); }), move = 0.2;
    for (var j = s.length - 1; j > 0 && move > 0; j--) { var m = Math.min(move, s[j][1]); s[j][1] -= m; s[0][1] += m; move -= m; }
    var m1 = mean(outs), m2 = mean(s), k2 = kelly(s), size = function (x) { return x === Infinity ? 'No limit' : pc(x * 100, 0); };
    var cap = Math.min(k === Infinity ? 1 : k / 4, 0.1) * 100;
    var head = m1 <= 0 ? 'The odds are against you. Do not bet.' : lose >= 40 ? 'You win on average, but you lose too often. This is a gamble, not his kind of bet.' : m2 <= 0 ? 'Good on paper, but only if your odds are right.' : lose <= 25 && m1 >= 50 ? 'Heads you win, tails you don’t lose much.' : 'The odds favor you, but not by the wide margin he waits for.';
    put(out, [para(strong(head)), table(['', 'Your odds', '20 points worse'], [
      ['Average result', pc(m1, 0), pc(m2, 0)], ['Chance of losing money', pc(lose, 0), pc(s.reduce(function (a, x) { return a + (x[0] < -1e-9 ? x[1] : 0); }, 0) * 100, 0)],
      ['Full Kelly bet, share of your money', size(k), size(k2)], ['A quarter of that', k === Infinity ? 'No limit' : pc(k * 25, 0), k2 === Infinity ? 'No limit' : pc(k2 * 25, 0)]]),
      para(m1 > 0 && k2 > 0 ? 'A quarter of Kelly, and never more than 10%: ' + pc(cap, 0) + ' of your portfolio.' : m1 > 0 ? 'Move 20 points of chance to the worst case and the bet turns bad. The safest size is none.' : 'The best size for a bet like this is none.')]);
  });
  document.querySelectorAll('[data-bet]').forEach(function (b) {
    b.addEventListener('click', function () {
      var f = document.querySelector('[data-tool="bet"]'), a = b.dataset.bet.split('|'); f.elements.price.value = a[0];
      for (var i = 0; i < 4; i++) { var x = a[i + 1] ? a[i + 1].split(':') : ['', '']; f.elements['v' + i].value = x[0]; f.elements['p' + i].value = x[1]; }
      f.dispatchEvent(new Event('input'));
    });
  });
  tool('cash', function (f) {
    var out = outside('cash'), cf = val(f, 'cf', 0), r = val(f, 'r', 10) / 100, v = 0, c = cf, p = val(f, 'price', 0), m = Math.min(15, val(f, 'm', 10));
    if (!(cf > 0)) { put(out, ['This only works for a business that produces cash.']); return; }
    for (var t = 1; t <= 10; t++) { c *= 1 + val(f, t <= 3 ? 'g1' : 'g2', 0) / 100; v += c / Math.pow(1 + r, t); }
    v += c * m / Math.pow(1 + r, 10) + val(f, 'x', 0);
    var parts = [strong('Worth about ' + usd(v) + ' a share. He would want to pay less than ' + usd(v / 2) + '. ')];
    if (p > 0 && v > 0) parts.push(p <= v / 2 ? 'At ' + usd(p) + ' it is under half of value.' : p < v ? 'At ' + usd(p) + ' you pay ' + pc(p / v * 100, 0) + ' of its value, which is not cheap enough for him.' : 'At ' + usd(p) + ' you pay more than it is worth on these numbers.');
    put(out, parts);
  });
  tool('sellrule', function (f) {
    var out = outside('sell'), paid = val(f, 'paid', 0), p = val(f, 'price', 0), v = val(f, 'value', 0), y = val(f, 'yrs', 0), sure = f.elements.sure.value === 'y', a, w;
    if (!(paid > 0 && p > 0 && v > 0)) { put(out, ['Fill in all the boxes.']); return; }
    var gap = p / v;
    if (p < paid && sure && v < p) { a = 'Sell'; w = 'You are sure it is worth less than someone will pay you today. That is the only case in which he sells at a loss early.'; }
    else if (p < paid && y < 3) { a = 'Hold'; w = 'Do not sell at a loss in the first two or three years unless you are very sure it is worth less than the price. A falling price alone tells you nothing.'; }
    else if (p < paid) { a = 'Sell'; w = 'Three years is long enough. You were probably wrong about the value, and there are better uses for the money.'; }
    else if (gap >= 0.9) { a = 'Sell'; w = 'The price is within 10% of your value or above it. The bargain is gone. If you are a few weeks short of the lower long-term tax rate, it can be worth waiting.'; }
    else { a = 'Hold'; w = 'There is still a gap of ' + pc((1 - gap) * 100, 0) + ' to your value.'; }
    var t = '';
    if (a === 'Hold' && v > p) t = ' If the price reaches your value in one year you earn ' + pc((v / p - 1) * 100, 0) + '; in two, ' + pc((Math.sqrt(v / p) - 1) * 100, 0) + ' a year; in three, ' + pc((Math.pow(v / p, 1 / 3) - 1) * 100, 0) + ' a year.';
    put(out, [strong(a + '. '), w + t]);
  });

  // ---------- Bogle ----------
  tool('cost', function (f, out) {
    var a = val(f, 'amt', 0), m = val(f, 'add', 0), y = Math.min(70, Math.max(1, val(f, 'yrs', 30))), r = val(f, 'ret', 7) / 100, load = Math.min(20, val(f, 'load', 0)) / 100;
    var c = (val(f, 'er', 0) + val(f, 'adv', 0) + val(f, 'turn', 0) / 100 * val(f, 'tc', 1)) / 100, x = val(f, 'idx', 0) / 100, real = (1 + r) / (1 + val(f, 'inf', 0) / 100) - 1;
    var free = grow(a, m, y, r, 0, 0), mine = grow(a, m, y, r, c, load), idx = grow(a, m, y, r, x, 0), inn = a + m * Math.round(y * 12);
    if (!(inn > 0) || !(free > 0)) { put(out, [para('Type an amount to invest.')]); return; }
    var keep = function (v) { return free > inn ? pc((v - inn) / (free - inn) * 100, 0) : '—'; };
    put(out, [para(strong('Your costs take ' + usd(free - mine, 0) + '.'), ' The index fund takes ' + usd(free - idx, 0) + '. The difference is ' + usd(idx - mine, 0) + ' of your money after ' + y + ' years.'),
      real > 0.0005 && c > 0 ? para('After inflation the market pays you ' + pc(real * 100) + ' a year. Your costs take ' + (c >= real ? 'all of that.' : pc(c / real * 100, 0) + ' of that.')) : '',
      table(['', 'Cost a year', 'You end with', 'Share of the gain you keep'], [['The market, with no costs', '0%', usd(free, 0), '100%'], ['Low-cost index fund', pc(x * 100, 2), usd(idx, 0), keep(idx)], ['Your fund', pc(c * 100, 2) + (load ? ' plus ' + pc(load * 100, 2) + ' upfront' : ''), usd(mine, 0), keep(mine)]])]);
  });
  tool('decade', function (f) {
    var out = outside('decade'), dy = val(f, 'dy', 0), g = val(f, 'g', 0), pe = val(f, 'pe', 0), pe2 = val(f, 'pe2', 0), avg = +out.dataset.avg;
    if (!(pe > 0 && pe2 > 0)) { put(out, []); return; }
    var spec = function (x) { return (Math.pow(x / pe, 0.1) - 1) * 100; }, base = dy + g, line = function (n, x) { return [n, pc(base), (spec(x) > 0.05 ? '+' : '') + pc(Math.abs(spec(x)) < 0.05 ? 0 : spec(x)), pc(base + spec(x))]; };
    var rows = [line('Your guess: ' + pe2.toFixed(1) + ' times', pe2)];
    if (Math.abs(pe2 - pe) > 0.05) rows.push(line('Unchanged: ' + pe.toFixed(1) + ' times', pe));
    if (Math.abs(avg - pe2) > 0.05) rows.push(line('Back to average: ' + avg.toFixed(1) + ' times', avg));
    put(out, [para(strong('About ' + pc(base + spec(pe2)) + ' a year'), ' before inflation and costs, if your guesses are right.'), table(['Price to earnings in ten years', 'Dividends plus growth', 'Change in price to earnings', 'Total a year'], rows)]);
  });
  tool('mix', function (f) {
    var out = outside('mix'), age = val(f, 'age', 40), t = val(f, 'tot', 0), fun = Math.min(100, Math.max(0, val(f, 'fun', 0))) / 100, fo = Math.min(100, Math.max(0, val(f, 'for', 0))) / 100;
    var b = Math.min(100, Math.max(0, age - +f.elements.rule.value)) / 100, s = 1 - fun, row = function (n, w) { return [n, pc(w * 100, 0), usd(t * w, 0)]; };
    put(out, [table(['', 'Share', 'Amount'], [row('US stock index fund', s * (1 - b) * (1 - fo)), row('Foreign stock index fund', s * (1 - b) * fo), row('Bond index fund', s * b), row('Funny money', fun)])]);
  });

  // ---------- Dorsey ----------
  tool('margin', function (f) {
    var out = f.nextElementSibling, v = val(f, 'v', 0), k = +f.elements.k.value;
    put(out, v > 0 ? [strong('Pay no more than ' + usd(v * (1 - k / 100)) + '. '), 'That is ' + k + '% below your estimate.' + (k === 35 ? ' He gave a range of 30–40%.' : '')] : ['Type your estimate.']);
  });

  // ---------- Marks ----------
  tool('panic', function (f) { // sell at the low, buy back higher
    var out = f.nextElementSibling, v = val(f, 'v', 0), d = Math.min(99, Math.max(0, val(f, 'd', 0))) / 100, s = Math.min(100, Math.max(0, val(f, 's', 0))) / 100, u = Math.max(0, val(f, 'u', 0)) / 100;
    var low = v * (1 - d), full = 1 / (1 - d) - 1, keep = 1 - s + s / (1 + u);
    if (!(v > 0) || !(d > 0)) { put(out, ['Type an amount and a fall.']); return; }
    put(out, [strong('Prices fall ' + pc(d * 100, 0) + ', then climb all the way back. If you had sat still, you would have ' + usd(v, 0) + ' again. You have ' + usd(v * keep, 0) + '.'),
      ' At the low your stocks were worth ' + usd(low, 0) + '. The climb back is a rise of ' + pc(full * 100, 0) + (u > full ? ', and you waited until prices were above where they started.' : s > 0 && u > 0 ? ', and you missed the first ' + pc(u * 100, 0) + ' of it. That part does not come back.' : '.')]);
  });
  tool('ladder', function (f, out) { // sales, operating profit, net profit, price: each step magnifies the one before
    var d = Math.min(60, Math.max(0, val(f, 'd', 0))) / 100, m = Math.min(60, Math.max(1, val(f, 'm', 12))), fx = Math.min(100, Math.max(0, val(f, 'fx', 0))) / 100, i = m * Math.min(99, Math.max(0, val(f, 'i', 0))) / 100, p = val(f, 'p', 0), q = val(f, 'q', 0);
    if (!(p > 0 && q > 0) || !(d > 0)) { put(out, [para('Type a fall in sales and both P/Es.')]); return; }
    var c = 100 - m, op = 100 * (1 - d) - c * (1 - fx) * (1 - d) - c * fx, net = op - i, fall = function (a, b) { return a <= 0 ? 'A loss' : a >= b ? 'No change' : '−' + Math.round((1 - a / b) * 100) + '%'; }, a = net / (m - i), px = a * q / p;
    put(out, [para(strong(net <= 0 ? 'Sales fall by ' + pc(d * 100, 0) + ', and the company loses money.' : 'Sales fall by ' + pc(d * 100, 0) + '. The stock falls by ' + pc((1 - px) * 100, 0) + '.'), net <= 0 ? ' With a loss there is no P/E. The price then depends on how long people believe it can last.' : ''),
      table(['Step', 'Change'], [['Sales', '−' + pc(d * 100, 0)], ['Operating profit, after fixed costs', fall(op, m)], ['Profit after interest', fall(net, m - i)]].concat(net > 0 ? [['Stock price, after the change in mood', px >= 1 ? 'Up' : '−' + pc((1 - px) * 100, 0)]] : [])),
      para('It works the same way on the way up. That is why the best years for stocks often begin while the news is still bad.')]);
  });
  tool('junk', function (f, out) { // what a risky yield leaves after failures: his default rates from chapter 8
    var y = val(f, 'y', 0) / 100, t = val(f, 't', 0) / 100, r = Math.min(100, Math.max(0, val(f, 'r', 40))) / 100;
    if (!(y > 0)) { put(out, [para('Type the yield.')]); return; }
    var net = function (d) { return y * (1 - d) - d * (1 - r); }, even = Math.max(0, (y - t) / (1 - r + y));
    put(out, [para(strong(y <= t ? 'You are not paid for the risk at all.' : 'You beat the Treasury as long as fewer than ' + pc(even * 100) + ' of the borrowers fail each year.'), y <= t ? '' : even >= 0.128 ? ' No year up to 2008 was that bad.' : even >= 0.073 ? ' That covers the worst five years on record, though not the worst single year.' : even >= 0.042 ? ' That covers an average year. Five bad ones in a row would put you behind.' : ' In an average year more than that failed. You need skill or luck.'),
      table(['If this many fail every year', 'You earn'], [['His own funds, average', 0.01], ['All risky bonds, average', 0.042], ['Worst five years', 0.073], ['Worst single year', 0.128], ['Half as bad again', 0.192]].map(function (a) { var v = net(a[1]) * 100; return [a[0] + ', ' + (a[1] * 100).toFixed(1).replace('.0', '') + '%', (v < 0 ? '−' : '') + pc(Math.abs(v))]; }))]);
  });
  tool('err', function (f) {
    var out = f.nextElementSibling, v = val(f, 'v', 0), p = val(f, 'p', 0);
    if (!(v > 0 && p > 0)) { put(out, ['Fill in both boxes.']); return; }
    var room = (1 - p / v) * 100, bad = v * 0.75;
    put(out, [strong(room > 0 ? 'The true value can be ' + pc(room, 0) + ' below your estimate before you start losing. ' : 'You have no room for error. '),
      'If the true value is a quarter lower than you think, you ' + (bad >= p ? 'still gain ' + pc((bad / p - 1) * 100, 0) + '.' : 'lose ' + pc((1 - bad / p) * 100, 0) + ', and then need a gain of ' + pc((p / bad - 1) * 100, 0) + ' to get back.')]);
  });
  document.querySelectorAll('[data-tool="temp"]').forEach(function (f) {
    var KEY = 'eg-marks-log', out = f.querySelector('[data-out]'), hist = f.querySelector('[data-history]'), status = f.querySelector('[data-status]');
    var names = []; f.querySelectorAll('input[type=radio]').forEach(function (x) { if (names.indexOf(x.name) < 0) names.push(x.name); });
    var log = []; try { log = JSON.parse(localStorage.getItem(KEY) || '[]') || []; } catch (e) { log = []; }
    var word = function (a) { return a >= 4 ? 'Hot' : a >= 3.4 ? 'Warm' : a > 2.6 ? 'In between' : a > 2 ? 'Cool' : 'Cold'; };
    var ADV = { Hot: 'People are eager and careless. Marks would hold on to his wallet.', Warm: 'More enthusiasm than fear. Lean toward caution, and be picky.', 'In between': 'No strong signal. That is normal. Decide each purchase on its own merits.', Cool: 'More fear than enthusiasm. Start looking for bargains.', Cold: 'People are frightened. This is when he becomes bold, in steps.' };
    function score() { var s = 0, n = 0; names.forEach(function (k) { var c = f.querySelector('input[name="' + k + '"]:checked'); if (c) { s += +c.value; n++; } }); return { n: n, avg: n ? s / n : 0 }; }
    function run() { var r = score(); if (r.n < 6) put(out, ['Score at least six lines and the result appears here.' + (r.n ? ' (' + r.n + ' so far.)' : '')]); else put(out, [strong(word(r.avg) + ': ' + r.avg.toFixed(1) + ' out of 5. '), ADV[word(r.avg)]]); }
    function show() {
      put(hist, log.length ? [el('h3', 'Your past readings'), table(['Date', 'Score', 'Reading'], log.slice().reverse().map(function (x) { return [x.d, x.a.toFixed(1), word(x.a)]; }))] : []);
    }
    f.addEventListener('input', function () { status.textContent = ''; run(); });
    f.addEventListener('submit', function (ev) { ev.preventDefault(); });
    f.querySelector('[data-log]').addEventListener('click', function () {
      var r = score(); if (r.n < 6) { status.textContent = 'Score at least six lines first.'; return; }
      var d = new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
      log = log.filter(function (x) { return x.d !== d; }).concat([{ d: d, a: r.avg }]).slice(-40);
      try { localStorage.setItem(KEY, JSON.stringify(log)); status.textContent = 'Saved in this browser. Come back in six months.'; } catch (e) { status.textContent = 'This browser does not allow saving.'; }
      show();
    });
    f.querySelector('[data-reset]').addEventListener('click', function () { f.reset(); status.textContent = ''; run(); });
    run(); show();
  });

  // ---------- Graham and Dodd ----------
  tool('hope', function (f) {
    var out = outside('hope'), p = val(f, 'price', 0), ep = val(f, 'ep', 0), m = val(f, 'm', 20);
    if (!(p > 0) || !(ep > 0)) { put(out, [para('Type a price to split it.')]); return; }
    var max = m * ep, hope = Math.max(0, p - max), need = p / m;
    var bar = el('div', null, 'gd-hope'), part = el('span'); part.style.width = Math.min(100, max / p * 100) + '%'; bar.append(part); bar.setAttribute('aria-hidden', 'true');
    put(out, [bar, hope > 0.005
      ? para(strong(usd(max) + ' is backed by earnings and ' + usd(hope) + ' (' + pc(hope / p * 100, 0) + ') is a bet on growth.'), ' For the record to support the whole price, it would have to earn ' + usd(need) + ' a share in an ordinary year, ' + pc((need / ep - 1) * 100, 0) + ' more than now.')
      : para(strong('Earnings it has already made cover the whole price.'), ' At ' + (p / ep).toFixed(1) + ' times earning power, you are not paying for growth. At ' + m + ' times the limit would be ' + usd(max) + '.')]);
  });

  // ---------- Buffett ----------
  tool('switch', function (f, out) {
    var v = val(f, 'v', 0), c = Math.max(0, val(f, 'c', 0)), t = Math.min(60, Math.max(0, val(f, 't', 0))) / 100, n = Math.min(50, Math.max(1, val(f, 'n', 10))), a = val(f, 'a', 0), b = val(f, 'b', 0);
    if (!(v > 0) || a <= -90 || b <= -90) { put(out, [para('Type what your stock is worth.')]); return; }
    var r = swap(v, c, t, n, a / 100, b / 100), need = r.need * 100, yrs = n + (n === 1 ? ' year' : ' years'), gap = r.move - r.stay;
    if (r.tax < 0.5) {
      put(out, [para(strong('Tax is no reason to stay.'), v < c ? ' You have a loss, so nothing is due, and the loss may cut your tax on other gains. If you buy the same stock back within 30 days, that tax break is delayed.' : ' Nothing is due on this sale, so the better company wins.'), para('After ' + yrs + ' you would have about ' + usd(r.stay, 0) + ' if you stay and ' + usd(r.move, 0) + ' if you switch, after tax.')]);
      return;
    }
    put(out, [para(strong('The new stock has to return more than ' + pc(need) + ' a year.'), ' That is ' + Math.abs(need - a).toFixed(1) + ' points more than you expect from the one you own.'),
      table(['', 'Tax now', 'Invested', 'After ' + yrs + ', tax paid'], [['Stay', usd(0, 0), usd(v, 0), usd(r.stay, 0)], ['Switch', usd(r.tax, 0), usd(r.left, 0), usd(r.move, 0)]]),
      para(Math.abs(gap) < 0.01 * r.stay ? 'On your numbers it makes almost no difference, so do nothing.' : gap > 0 ? 'On your numbers switching leaves you ' + usd(gap, 0) + ' better off.' : 'On your numbers staying leaves you ' + usd(-gap, 0) + ' better off.')]);
  });
  tool('ratio', function (f) {
    var out = outside('ratio'), d = f.dataset, now = +d.now, dy = val(f, 'dy', 0), g = val(f, 'g', 0), end = val(f, 'end', 0), bond = d.bond ? +d.bond : null;
    if (!(end > 0)) { put(out, []); return; }
    var chg = function (x) { return (Math.pow(x / now, 0.1) - 1) * 100; }, all = function (x) { return dy + ((1 + g / 100) * (1 + chg(x) / 100) - 1) * 100; };
    var line = function (name, x) { var c = chg(x); return [x.toFixed(0) + '% (' + name + ')', (c > 0.05 ? '+' : '') + pc(Math.abs(c) < 0.05 ? 0 : c), pc(all(x)), usd(10000 * Math.pow(1 + all(x) / 100, 10), 0)]; };
    var rows = [], same = Math.abs(end - now) < 1;
    if (!same) rows.push(line('your guess', end));
    rows.push(line('no change', now), line('20-year average', +d.a20), line('average since 1950', +d.all));
    var parts = [para('Dividends and growth add up to ' + pc(dy + g) + ' a year. What the ratio does decides the rest.'), table(['Ratio in ten years', 'Effect a year', 'Total a year', '$10,000 becomes'], rows)];
    if (bond !== null) {
      var lo = 1, hi = now * 20; for (var i = 0; i < 60; i++) { var m = (lo + hi) / 2; if (all(m) < bond) lo = m; else hi = m; }
      parts.push(para(strong('To beat a 10-year Treasury at ' + pc(bond, 2) + ', the ratio has to be above ' + lo.toFixed(0) + '% in ten years.'), lo > now ? ' That is higher than today.' : ' Today it is ' + now.toFixed(0) + '%.'));
    }
    put(out, parts);
  });
  tool('score', function (f, out) {
    var mine = 1, sp = 1, n = 0, ahead = 0, down = 0, held = 0;
    f.querySelectorAll('tr[data-sp]').forEach(function (r) {
      var i = r.querySelector('input'), m = i.value === '' ? NaN : +i.value, s = +r.dataset.sp;
      if (!isFinite(m) || m <= -100) return;
      n++; mine *= 1 + m / 100; sp *= 1 + s / 100; if (m > s) ahead++; if (s < 0) { down++; if (m > s) held++; }
    });
    if (!n) { put(out, [para('Type your returns to see how you did against the market.')]); return; }
    var y = function (x) { return (Math.pow(x, 1 / n) - 1) * 100; }, a = y(mine), b = y(sp), gap = a - b;
    var word = n < 3 ? 'Too early to say. He wanted at least three years, and preferred five.' : gap >= 0.5 ? 'You are ahead of the market.' + (n < 5 ? ' Check again when you have five years.' : ' Five years is a fair test, but luck can last that long too.') : gap > -0.5 ? 'You are about level with the market. An index fund would have done the same with no work.' : 'You are behind the market. He told his own partners to take their money elsewhere if he could not beat it, and an index fund is the obvious place.';
    put(out, [para(strong(word)), para('Over ' + n + (n === 1 ? ' year' : ' years') + ' you made ' + pc(a) + ' a year against ' + pc(b) + ' for the S&P 500. You were ahead in ' + ahead + ' of ' + n + '.' + (down ? ' When the market fell, you ' + (held ? 'did better than it.' : 'did no better.') : '')),
      para('$10,000 would have become ' + usd(10000 * mine, 0) + ' with you and ' + usd(10000 * sp, 0) + ' in the index.')]);
  });
  document.querySelectorAll('[data-tool="card"]').forEach(function (f) {
    var KEY = 'eg-20-slots', MAX = 20, out = f.querySelector('[data-out]'), status = f.querySelector('[data-status]'), list = [];
    try { list = JSON.parse(localStorage.getItem(KEY) || '[]') || []; } catch (e) { list = []; }
    function store() { try { localStorage.setItem(KEY, JSON.stringify(list)); return true; } catch (e) { return false; } }
    function show() {
      var left = MAX - list.length, dots = el('p', null, 'slots'); dots.setAttribute('role', 'img'); dots.setAttribute('aria-label', list.length + ' of ' + MAX + ' slots used');
      for (var i = 0; i < MAX; i++) dots.append(el('span', null, i < list.length ? 'on' : ''));
      var parts = [dots, para(strong(left + (left === 1 ? ' slot left.' : ' slots left.')))];
      list.forEach(function (x, i) {
        var d = el('div', null, 'slot'), rm = el('button', 'Remove', 'link-btn'); rm.type = 'button';
        rm.addEventListener('click', function () { if (rm.textContent === 'Remove') { rm.textContent = 'Really remove it?'; return; } list.splice(i, 1); store(); status.textContent = ''; show(); });
        d.append(para(strong((i + 1) + '. ' + x.co), ' ' + x.d + (x.px ? ', ' + usd(x.px) : '')), para(x.why)); if (x.wrong) d.append(para('Wrong if: ' + x.wrong)); d.append(rm); parts.push(d);
      });
      put(out, parts);
    }
    f.addEventListener('submit', function (ev) {
      ev.preventDefault();
      var g = function (k) { return f.elements[k].value.trim(); };
      if (!g('co') || !g('why')) { status.textContent = 'Name the company and give your reason first.'; return; }
      if (list.length >= MAX) { status.textContent = 'All 20 slots are used.'; return; }
      list.push({ co: g('co'), px: +g('px') || 0, why: g('why'), wrong: g('wrong'), d: new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' }) });
      status.textContent = store() ? 'Saved in this browser.' : 'This browser does not allow saving.'; f.reset(); show();
    });
    show();
  });

  // ---------- Lowenstein: Long-Term Capital Management ----------
  tool('lev', function (f, out) {
    var own = val(f, 'own', 0), loan = Math.max(0, val(f, 'loan', 0)), m = Math.min(90, Math.max(0, val(f, 'm', 25))) / 100;
    if (!(own > 0)) { put(out, [para('Type how much of your own money is in.')]); return; }
    if (!loan) { put(out, [para(strong('You owe nothing, so nobody can make you sell.'), ' A 50% fall leaves you with half. It hurts, but you can wait.')]); return; }
    var b = borrowed(own, loan, m), v = own + loan;
    if (b.call <= 0) { put(out, [para(strong('This loan is already too big.'), ' With a ' + pc(m * 100, 0) + ' requirement the lender would ask for money today.')]); return; }
    var rows = [['A dip', 0.1], ['2022', 0.254], ['2020', 0.339], ['2000–02', 0.491], ['2007–09', 0.568]].map(function (x) {
      var a = b.after(x[1]);
      return [x[0] + ', down ' + pc(x[1] * 100, 0), a.left > 0 ? usd(a.left, 0) : 'None, owing ' + usd(-a.left, 0), pc(Math.min(1, (own - a.left) / own) * 100, 0), x[1] >= b.call ? 'Yes' : 'No'];
    }), d = 0.1, sell = b.after(d).left > 0 ? b.after(d).value - b.times * b.after(d).left : null;
    put(out, [para(strong('A ' + pc(b.call * 100, 0) + ' fall brings a margin call, and a ' + pc(b.gone * 100, 0) + ' fall wipes you out.'), ' You own ' + usd(v, 0) + ' with ' + usd(own, 0) + ' of your own, or ' + b.times.toFixed(1) + ' times your money.'),
      table(['If stocks fall as in', 'You have left', 'You lose', 'Margin call?'], rows),
      sell ? para('Leverage grows by itself when prices fall. After a 10% dip you would have to sell ' + usd(sell, 0) + ' of stock, at the lower price, just to get back to ' + b.times.toFixed(1) + ' times.') : '']);
  });
  tool('strip', function (f, out) { // what the assets earned before borrowing: own return r = l*a - (l-1)*b
    var r = +f.elements.r.value, l = Math.max(1, val(f, 'l', 1)), b = val(f, 'b', 0);
    if (!isFinite(r)) { put(out, [para('Type the return.')]); return; }
    var a = (r + (l - 1) * b) / l, own = function (x) { return l * x - (l - 1) * b; };
    if (l <= 1) { put(out, [para(strong('There is no borrowing here.'), ' The whole ' + pc(r) + ' was earned.')]); return; }
    var sg = function (x) { return (x > 0 ? '+' : x < 0 ? '−' : '') + pc(Math.abs(x), 0); };
    put(out, [para(strong('Without the loan it would have earned ' + (a < 0 ? '−' : '') + pc(Math.abs(a)) + '.'), a <= b ? ' That is less than the loan cost. The borrowing made it worse.' : ' The loan did the rest.' , ' A fall of ' + pc(100 / l, 100 / l < 10 ? 1 : 0) + ' in what it owns would use up all of your money.'),
      table(['If what it owns moves', 'Your money'], [10, 5, 0, -5, -10, -20].map(function (x) { var y = own(x); return [sg(x) || '0%', y <= -100 ? 'All gone' : sg(y)]; })),
      para('One year, after paying the interest.')]);
  });
  tool('alike', function (f, out) {
    var n = Math.min(500, Math.max(1, Math.round(val(f, 'n', 10)))), s = val(f, 's', 20), a = Math.min(1, Math.max(0, val(f, 'a', 0.1))), b = Math.min(1, Math.max(0, val(f, 'b', 0.8)));
    var sd = function (r) { return s * Math.sqrt(r + (1 - r) / n); }, eff = function (r) { return n / (1 + (n - 1) * r); }, w = function (x) { return x < 9.95 ? x.toFixed(1) : x.toFixed(0); };
    put(out, [para(strong('In a crisis your ' + n + (n === 1 ? ' bet behaves like ' : ' bets behave like ') + w(eff(b)) + '.'), ' In normal times they behave like ' + w(eff(a)) + '.'),
      table(['', 'Normal times', 'Crisis'], [['Typical yearly swing of the whole', pc(sd(a)), pc(sd(b))], ['A bad year (one in twenty)', '−' + pc(sd(a) * 1.645, 0), '−' + pc(sd(b) * 1.645, 0)], ['Separate bets you really have', w(eff(a)), w(eff(b))]])]);
  });
  tool('exit', function (f, out) {
    var p = val(f, 'pos', 0), d = val(f, 'vol', 0), k = Math.min(100, val(f, 'k', 10)) / 100;
    if (!(p > 0 && d > 0 && k > 0)) { put(out, [para('Fill in all three boxes.')]); return; }
    var days = p / (d * k);
    put(out, [para(strong(days <= 1 ? 'You could be out within a day.' : 'It would take about ' + Math.ceil(days) + ' trading days to sell.'), days <= 1 ? ' Size is not your problem.' : days <= 5 ? ' That is fine if you own it outright. With borrowed money it is a risk, because a lender can want the cash tomorrow.' : ' Never hold a position like this with borrowed money. And expect the usual volume to shrink on the day everybody wants to sell.')]);
  });

  // ---------- Schwed ----------
  tool('luck', function (f, out) {
    var n = Math.min(200, Math.max(1, Math.round(val(f, 'n', 10)))), k = Math.min(n, Math.max(0, Math.round(val(f, 'k', 0)))), p = Math.min(99, Math.max(1, val(f, 'p', 50))) / 100, crowd = Math.max(1, Math.round(val(f, 'crowd', 1)));
    var one = atLeast(k, n, p), many = one * crowd, any = 1 - Math.pow(1 - one, crowd), odds = one >= 0.095 ? pc(one * 100, 0) : one >= 0.001 ? pc(one * 100) : '1 in ' + Math.round(1 / one).toLocaleString('en-US');
    var how = many >= 1.5 ? 'Luck alone would give about ' + Math.round(many).toLocaleString('en-US') + ' people a record this good.' : many >= 0.3 ? 'You would expect about one lucky person with a record this good.' : 'Luck alone would rarely produce this.';
    put(out, [para(strong(how), ' ' + (many >= 0.3 ? 'So the record tells you nothing yet.' + (crowd > many + 1.5 ? ' The other ' + (crowd - Math.max(1, Math.round(many))).toLocaleString('en-US') + ' are not on television.' : '') : 'Now ask whether you have seen every call, including the ones that went wrong.')),
      table(['If everybody is guessing', 'Chance'], [['One person gets ' + k + ' or more of ' + n, odds], ['Somebody in the crowd of ' + crowd.toLocaleString('en-US') + ' does', any > 0.999 ? 'Almost certain' : any < 0.0005 ? 'Close to zero' : pc(any * 100, any < 0.095 ? 1 : 0)]])]);
  });
  tool('need', function (f, out) {
    var s = val(f, 'sav', 0), n = val(f, 'need', 0), D = JSON.parse(f.dataset.rates);
    if (!(s > 0 && n > 0)) { put(out, [para('Fill in both boxes.')]); return; }
    var y = n / s * 100, top = D[D.length - 1][1], ten = D.filter(function (x) { return x[2]; })[0] || D[0];
    var lasts = function (r) { r /= 100; if (n <= s * r + 1e-9) return 'For good'; return Math.floor(r > 0 ? -Math.log(1 - s * r / n) / Math.log(1 + r) : s / n) + ' years'; };
    put(out, [para(strong('You need ' + pc(y) + ' a year.'), y <= ten[1] ? ' A 10-year Treasury pays that today, so there is no reason to reach for more risk. Remember that prices rise, so the same income buys less each year.' : y <= top ? ' That is more than a Treasury pays. Good corporate bonds pay it today, in exchange for some risk of loss.' : ' No high-quality bond pays that. An investment that promises it is taking risks with your savings, whatever it is called.'),
      table(['What pays today', 'Yield', 'Income on ' + usd(s, 0), 'Your savings last'], D.map(function (x) { return [x[0], pc(x[1]), usd(s * x[1] / 100, 0), lasts(x[1])]; })),
      y > ten[1] ? para('To live on the 10-year Treasury alone you would need ' + usd(n / ten[1] * 100, 0) + ', or spending of ' + usd(s * ten[1] / 100, 0) + ' a year.') : '']);
  });
  tool('tip', function (f, out) { // price of call + put at today's price = the average move the option market is paid for
    var px = val(f, 'px', 0), c = val(f, 'c', 0), q = val(f, 'q', 0), d = Math.max(1, val(f, 'd', 30)), up = val(f, 'up', 0), both = c + q;
    if (!(px > 0 && both > 0)) { put(out, [para('Type the price of the stock, the call and the put.')]); return; }
    var move = both / px * 100, sd = move / 0.798, ch = (1 - normal(up / sd)) * 100, need = c / px * 100;
    put(out, [para(strong('Option sellers expect a move of about ' + pc(move, 0) + ', up or down, in ' + d + ' days.'), up > 0 ? ' At these prices, a rise of ' + pc(up, 0) + ' or more has a chance of ' + (ch < 0.1 ? 'less than 1 in 1,000' : ch < 1 ? 'about 1 in ' + (+(100 / ch).toPrecision(2)).toLocaleString('en-US') : 'about ' + pc(ch, 0)) + '.' : ''),
      table(['', ''], [['Two times out of three it ends between', usd(Math.max(0, px * (1 - sd / 100))) + ' and ' + usd(px * (1 + sd / 100))], ['The call pays only above', usd(px + c) + ', a rise of ' + pc(need)], ['If the tip comes true, the call makes', up > need ? Math.round((up - need) / need * 100) + '%' : 'Nothing'], ['If nothing happens, the call loses', 'All of it']])]);
  });
  tool('home', function (f, out) { // your own return against the index and Treasury bills for the same money in the same years
    var Y = JSON.parse(f.dataset.y), y0 = Math.round(val(f, 'y', 2016)), a = val(f, 'a', 0), add = val(f, 'add', 0), v = val(f, 'v', 0), L = Y.filter(function (h) { return h[0] >= y0; }), n = L.length;
    if (!n || !(a + add > 0) || !(v > 0) || y0 < Y[0][0]) { put(out, [para('Fill in every box. The first year can be ' + Y[0][0] + ' to ' + Y[Y.length - 1][0] + '.')]); return; }
    var grow = function (r) { return L.reduce(function (s, h) { var g = r(h) / 100; return s * (1 + g) + add * (1 + g / 2); }, a); }, rate = function (goal) { var lo = -95, hi = 300; for (var i = 0; i < 80; i++) { var m = (lo + hi) / 2; if (grow(function () { return m; }) < goal) lo = m; else hi = m; } return (lo + hi) / 2; };
    var sp = grow(function (h) { return h[1]; }), tb = grow(function (h) { return h[2]; }), put0 = a + add * n, me = rate(v), gap = v - sp;
    var row = function (t, x) { return [t, usd(x, 0), pc(rate(x))]; };
    put(out, [para(strong(gap >= 0 ? 'You are ' + usd(gap, 0) + ' ahead of the index.' : v >= tb ? 'Staying at home with an index fund would have made you ' + usd(-gap, 0) + ' more.' : 'Even Treasury bills would have done better.'), ' You put in ' + usd(put0, 0) + ' and earned about ' + pc(me) + ' a year.' + (gap >= 0 ? (n < 10 ? ' That is ' + n + (n === 1 ? ' year' : ' years') + '. Try the first check on this page to see how often luck does the same.' : ' Doing that for ' + n + ' years is rare. Make sure you counted every account.') : '')),
      table(['', 'Value', 'A year'], [row('You', v), row('S&P 500', sp), row('Treasury bills', tb)])]);
  });
  document.querySelectorAll('[data-tool="quiz"]').forEach(function (f) {
    var out = f.querySelector('[data-out]'), qs = [].slice.call(f.querySelectorAll('fieldset'));
    f.addEventListener('change', function () {
      var done = 0, ok = 0;
      qs.forEach(function (q) {
        var c = q.querySelector('input:checked'), w = q.querySelector('[data-why]'); if (!c) return;
        var right = c.value === '1'; done++; if (right) ok++;
        if (!w.dataset.t) w.dataset.t = w.textContent;
        w.hidden = false; put(w, [strong(right ? 'Right. ' : 'No. '), w.dataset.t]);
      });
      if (done === qs.length) put(out, [strong(ok + ' of ' + done + '. '), ok === done ? 'You know how the odds work. That does not mean you will act on it when a stock is running.' : 'Anyone who trades with you hopes you will keep making these mistakes.']);
    });
  });
  document.querySelectorAll('[data-tool="calls"]').forEach(function (f) {
    var KEY = 'eg-calls', out = f.querySelector('[data-out]'), status = f.querySelector('[data-status]'), list = [];
    try { list = JSON.parse(localStorage.getItem(KEY) || '[]') || []; } catch (e) { list = []; }
    function store() { try { localStorage.setItem(KEY, JSON.stringify(list)); return true; } catch (e) { return false; } }
    function btn(t, go) { var b = el('button', t, 'link-btn'); b.type = 'button'; b.addEventListener('click', go); return b; }
    function show() {
      var by = {}, parts = [];
      list.forEach(function (x) { if (x.r == null) return; var k = x.who.toLowerCase(); by[k] = by[k] || { who: x.who, n: 0, ok: 0 }; by[k].n++; by[k].ok += x.r; });
      var names = Object.keys(by).sort(function (a, b) { return by[b].n - by[a].n; });
      if (names.length) parts.push(table(['Who', 'Right', 'A coin would do as well'], names.map(function (k) { var b = by[k]; return [b.who, b.ok + ' of ' + b.n, pc(atLeast(b.ok, b.n, 0.5) * 100, 0) + ' of the time']; })));
      list.forEach(function (x, i) {
        var d = el('div', null, 'slot'), set = function (r) { return function () { x.r = r; store(); show(); }; };
        d.append(para(strong(x.who), ' said on ' + x.d + ': ' + x.what), para(x.r == null ? 'Check ' + (x.by ? 'on ' + x.by : 'later') + '. ' : x.r ? 'Right. ' : 'Wrong. ', x.r == null ? btn('It was right', set(1)) : btn('Undo', set(null)), ' ', x.r == null ? btn('It was wrong', set(0)) : '', ' ', btn('Remove', function () { list.splice(i, 1); store(); show(); })));
        parts.push(d);
      });
      put(out, parts.length ? parts : [para('No forecasts yet. Add the next one you hear, including your own.')]);
    }
    f.addEventListener('submit', function (ev) {
      ev.preventDefault();
      var g = function (k) { return f.elements[k].value.trim(); };
      if (!g('who') || !g('what')) { status.textContent = 'Write who said it and what they said.'; return; }
      list.unshift({ who: g('who'), what: g('what'), by: g('by') ? new Date(g('by') + 'T12:00:00').toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' }) : '', d: new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' }), r: null });
      list = list.slice(0, 200); status.textContent = store() ? 'Saved in this browser.' : 'This browser does not allow saving.'; f.elements.what.value = ''; f.elements.by.value = ''; show();
    });
    show();
  });

  // ---------- Bogle: The Clash of the Cultures ----------
  tool('stew', function (f, out) {
    var n = 0, sum = 0, all = f.querySelectorAll('select'), zero = [];
    all.forEach(function (s) { if (s.value === '') return; n++; sum += +s.value; if (s.value === '0') zero.push(s.dataset.k); });
    if (n < 6) { put(out, [para('Answer at least six lines and the score appears here.' + (n ? ' (' + n + ' so far.)' : ''))]); return; }
    var q = Math.round(sum / n * 100), word = q >= 225 ? 'Run for its owners.' : q >= 150 ? 'Mixed. Look at the low scores.' : 'Run for the company that sells it. You can probably do better.';
    put(out, [para(strong(q + ' out of 300. ' + word), n < all.length ? ' Based on ' + n + ' of ' + all.length + ' lines.' : ''), zero.length ? para('No points for: ' + zero.join(', ') + '.') : '']);
  });
  tool('hit', function (f, out) {
    var p = val(f, 'p', 0), s = val(f, 's', 0), g = Math.max(-99, val(f, 'g', 0)) / 100, n = Math.min(20, Math.max(1, Math.round(val(f, 'n', 3))));
    if (!(p > 0) || !(s > 0) || p > s) { put(out, [para('Fill in both sales figures. The product cannot be larger than the company.')]); return; }
    var add = p * (Math.pow(1 + g, n) - 1), up = add / s * 100, share = p / s * 100, y = n === 1 ? 'a year' : n + ' years';
    put(out, [para(strong(up < 0 ? 'It takes ' + pc(-up) + ' off the company’s sales in ' + y + '.' : 'It adds ' + pc(up) + ' to the company’s sales in ' + y + '.'), up < 0 ? '' : up / n < 1 ? ' You will hardly see that in the profit. Buy the product, not the stock.' : up / n < 5 ? ' That helps, but other things will decide how the stock does.' : ' This product can move the whole company.'),
      para('The product is ' + pc(share) + ' of sales today. This leaves out everything else the company sells, and it assumes that the product earns about as much on each dollar as the rest.')]);
  });
  tool('twenty', function (f, out) {
    var a = val(f, 'amt', 0), n = Math.min(50, Math.max(1, Math.round(val(f, 'yrs', 10)))), r = val(f, 'ret', 0) / 100, fee = Math.min(20, Math.max(0, val(f, 'fee', 0))) / 100, cut = Math.min(100, Math.max(0, val(f, 'cut', 0))) / 100, h = Math.max(0, val(f, 'hur', 0)) / 100;
    if (!(a > 0)) { put(out, [para('Type an amount.')]); return; }
    var after = function (x) { var y = (1 + x) * (1 - fee) - 1; return y - cut * Math.max(0, y - h); }, net = after(r), goal = r - 0.0005, d0 = function (v) { return usd(v, 0); };
    var lo = -0.5, hi = 5; for (var i = 0; i < 80; i++) { var m = (lo + hi) / 2; if (after(m) < goal) lo = m; else hi = m; }
    var idx = a * Math.pow(1 + goal, n), mine = a * Math.pow(1 + net, n);
    put(out, [para(strong(cut >= 1 ? 'With all of the gain gone, nothing can match an index fund.' : 'To match an index fund, this manager has to earn ' + pc(lo * 100) + ' a year when the market earns ' + pc(r * 100) + '.')),
      table(['If the manager only matches the market', 'A year', 'You end with'], [['Index fund that costs 0.05%', pc(goal * 100), d0(idx)], ['This fund', (net < 0 ? '−' : '') + pc(Math.abs(net) * 100), d0(mine)]]),
      para('The fees take ' + d0(Math.max(0, a * Math.pow(1 + r, n) - mine)) + ' over ' + n + ' years. Real gains jump up and down, and a share of every good year without a refund in the bad ones costs you even more.')]);
  });
  tool('payout', function (f, out) {
    var a = val(f, 'a', 0), b = val(f, 'b', -1), d = val(f, 'd', 0), m = val(f, 'm', 0);
    if (!(a > 0) || !(b >= 0) || !(d >= 0)) { put(out, [para('Fill in both prices and what the fund paid out.')]); return; }
    var n = m > 0 ? m / a : 1, paid = d * n, earned = (b + d - a) * n, own = Math.max(0, Math.min(paid, paid - earned)), d0 = function (v) { return (v < 0 ? '−$' : '$') + Math.abs(Math.round(v)).toLocaleString('en-US'); };
    put(out, [para(strong(!(d > 0) ? 'It paid nothing out.' : own < paid * 0.005 ? 'It earned its payout this year.' : earned <= 0 ? 'The whole payout was your own money.' : 'Of the ' + d0(paid) + ' it paid you, ' + d0(own) + ' was your own money.'),
      d > 0 && earned < 0 ? ' The fund lost ' + d0(-earned) + ' for you in the year, payouts included.' : d > 0 && own >= paid * 0.005 ? ' The fund earned only ' + d0(earned) + ' for you.' : ''),
      table(['', 'Per year', 'In dollars'], [['What the fund paid out', pc(d / a * 100), d0(paid)], ['What it earned, price and payouts together', (earned < 0 ? '−' : '') + pc(Math.abs(b + d - a) / a * 100), d0(earned)], ['What your shares are worth now', '', d0(b * n)]]),
      own > 0.005 * paid && b > 0 && d > 0 ? para('If it goes on like this, your shares are worth ' + d0(m > 0 ? m * Math.pow(b / a, 5) : Math.pow(b / a, 5) * a) + ' after five years, and a payout at the same rate shrinks with them.') : '']);
  });
  tool('own', function (f, out) {
    var add = [], rets = [], inn = 0;
    f.querySelectorAll('tr[data-y]').forEach(function (r) { var x = r.querySelectorAll('input'), a = x[0].value === '' ? 0 : +x[0].value, b = x[1].value === '' ? 0 : +x[1].value; add.push(isFinite(a) ? a : 0); rets.push(isFinite(b) ? Math.max(-99, b) / 100 : 0); });
    while (add.length && !add[0]) { add.shift(); rets.shift(); }
    if (!add.length || add[0] < 0) { put(out, [para('Type what you put in, starting with your first year.')]); return; }
    add.forEach(function (a) { inn += a; });
    var r = ownReturn(add, rets), gap = (r.fund - r.own) * 100, cost = r.same - r.end, yrs = add.length + (add.length === 1 ? ' year' : ' years');
    if (!(r.end > 0)) { put(out, [para('You took out more than there was. Check the amounts.')]); return; }
    put(out, [para(strong(Math.abs(gap) < 0.1 ? 'Your money kept up with the fund.' : gap > 0 ? 'Your money earned ' + gap.toFixed(1) + ' points a year less than the fund.' : 'Your money earned ' + (-gap).toFixed(1) + ' points a year more than the fund.')),
      table(['Over ' + yrs, 'A year', 'You end with'], [['At the fund’s return', pc(r.fund * 100), usd(r.same, 0)], ['What you got', pc(r.own * 100), usd(r.end, 0)]]),
      para(Math.abs(gap) < 0.1 ? 'You put in ' + usd(inn, 0) + ' in all, net of withdrawals.' : gap > 0 ? 'The difference of ' + usd(cost, 0) + ' came from when you bought and sold, not from the fund.' : 'You had more money in before the good years than before the bad ones. That can be steady saving that happened to work out, or luck. It is hard to repeat on purpose.')]);
  });
  document.querySelectorAll('[data-own]').forEach(function (b) {
    b.addEventListener('click', function () {
      var f = document.querySelector('[data-tool="own"]'), a = b.dataset.own.split('|');
      f.querySelectorAll('tr[data-y]').forEach(function (r, i) { r.querySelector('input').value = a[i]; }); f.dispatchEvent(new Event('input'));
    });
  });

  // ---------- Thorndike ----------
  tool('uses', function (f, out) {
    var tax = Math.min(60, Math.max(0, val(f, 'tax', 21))) / 100, h = val(f, 'hurdle', 10), rows = [], y = function (cash, cost, g) { return cost > 0 ? cash / cost * 100 + g : null; };
    var add = function (name, r, how) { if (r !== null && isFinite(r)) rows.push([name, r, how]); };
    add('Grow the business you have', y(val(f, 'c1', 0), val(f, 'p1', 0), val(f, 'g1', 0)), 'cash plus growth');
    add('Buy another business', y(val(f, 'c2', 0), val(f, 'p2', 0), val(f, 'g2', 0)), 'cash plus growth');
    add('Buy back your own shares', y(val(f, 'c3', 0), val(f, 'p3', 0), val(f, 'g3', 0)), 'free cash flow yield plus growth');
    if (val(f, 'debt', 0) > 0) add('Pay off debt', val(f, 'debt', 0) * (1 - tax), 'interest saved, after tax');
    if (!rows.length) { put(out, [para('Fill in at least one choice.')]); return; }
    rows.sort(function (a, b) { return b[1] - a[1]; });
    var best = rows[0], ok = best[1] >= h;
    put(out, [para(strong(ok ? best[0] + ' comes first, at ' + pc(best[1]) + ' a year.' : 'Nothing clears your ' + pc(h, 0) + ' hurdle.'), ok ? ' Now ask how sure you are of each number. A certain ' + pc(Math.max(1, best[1] - 3), 0) + ' beats a hopeful ' + pc(best[1], 0) + '.' : ' Then pay the money out to the owners, or wait in cash until something does.'),
      table(['Choice', 'Return a year', 'Clears the hurdle?'], rows.map(function (r) { return [r[0], pc(r[1]), r[1] >= h ? 'Yes' : 'No']; }))]);
  });

  // ---------- Munger ----------
  function irr(cost, flows) { // yearly return that makes the later payments worth the cost, percent
    var worth = function (y) { return flows.reduce(function (a, c, i) { return a + c / Math.pow(1 + y, i + 1); }, 0); }, lo = -0.99, hi = 20;
    for (var i = 0; i < 100; i++) { var m = (lo + hi) / 2; if (worth(m) > cost) lo = m; else hi = m; }
    return lo * 100;
  }
  tool('loom', function (f, out) {
    var c = val(f, 'c', 0), s = val(f, 's', 0), n = Math.min(60, Math.max(1, Math.round(val(f, 'n', 20)))), k = Math.max(0, Math.round(val(f, 'k', 2))), q = Math.min(100, Math.max(0, val(f, 'q', 0))) / 100;
    if (!(c > 0) || !(s > 0)) { put(out, [para('Fill in the cost and the yearly saving.')]); return; }
    var all = [], mine = [], sum = 0;
    for (var i = 1; i <= n; i++) { all.push(s); mine.push(i <= k ? s : s * q); sum += mine[i - 1]; }
    var a = irr(c, all), b = irr(c, mine), d0 = function (v) { return '$' + Math.round(v).toLocaleString('en-US'); }, show = function (v) { return v < -95 ? 'Almost everything lost' : (v < 0 ? '−' : '') + pc(Math.abs(v)); };
    put(out, [para(strong(sum < c ? 'You never get the money back.' : b < 6 ? 'It works, and you hardly earn anything.' : b < a - 3 ? 'You keep part of it.' : 'You keep the savings.'), ' The sales pitch says it pays for itself in ' + (c / s).toFixed(1) + ' years. ' + (s * n - sum < 1 ? 'All ' + d0(sum) + ' saved over ' + n + ' years stays with you.' : 'Of the ' + d0(s * n) + ' saved over ' + n + ' years, you keep ' + d0(sum) + ' and your customers get ' + d0(s * n - sum) + '.')),
      table(['', 'Return a year'], [['If you kept all of it', show(a)], ['After rivals have it too', show(b)]])]);
  });
  tool('earns', function (f, out) {
    var g = val(f, 'r', 0) / 100, keep = Math.min(100, Math.max(0, val(f, 'keep', 100))) / 100, p = val(f, 'p', 0), q = val(f, 'q', 0), n = Math.min(60, Math.max(1, Math.round(val(f, 'n', 20)))), b = 1, flows = [];
    if (!(p > 0) || !(q >= 0)) { put(out, [para('Fill in both prices.')]); return; }
    for (var i = 1; i <= n; i++) { flows.push(b * g * (1 - keep)); b *= 1 + g * keep; }
    flows[n - 1] += b * q;
    var y = irr(p, flows), sum = flows.reduce(function (a, x) { return a + x; }, 0);
    put(out, [para(strong('You earn about ' + (y < 0 ? '−' : '') + pc(Math.abs(y)) + ' a year.'), ' The business earns ' + pc(g * 100, 0) + ' on its capital. Each dollar you put in turns into $' + (sum / p).toFixed(2) + ' over ' + n + ' years' + (keep < 1 ? ', dividends included.' : '.'), g * 100 - y > 3 ? ' The price you paid, or profits it could not put back to work, took the rest.' : y - g * 100 > 3 ? ' The low price did more for you than the business did. Wait longer and that fades.' : '')]);
  });

  // ---------- Dalio ----------
  tool('debt', function (f, out) {
    var o = { d: +f.dataset.d, p: +f.dataset.p, s: Math.max(-60, val(f, 's', 0)), t: Math.max(-60, val(f, 't', 0)), i: val(f, 'i', 0), g: val(f, 'infl', 0) + val(f, 'real', 0), n: 20 };
    var x = debtPath(o), T = 1 + o.t / 100, gd = +f.dataset.share * T, up = x[10] / x[0] - 1, first = x[10] - o.d;
    var head = x[10] <= 0 ? 'The debt would be paid off.' : first <= -0.03 * o.d ? 'That works. In ten years the debt is ' + pc(x[10], 0) + ' of revenue, down from ' + pc(o.d, 0) + '.' : first <= 0.03 * o.d ? 'That holds it. In ten years the debt is ' + pc(x[10], 0) + ' of revenue, about what it is now.' : 'Not enough. In ten years the debt is ' + pc(x[10], 0) + ' of revenue, up from ' + pc(o.d, 0) + '.';
    var rows = [0, 5, 10, 20].map(function (k) { var v = Math.max(0, x[k]); return [k ? 'In ' + k + ' years' : 'At the start', pc(v, 0), pc(v * gd, 0), pc(v * o.i / 100)]; });
    put(out, [para(strong(head), up > 0.03 && first <= 0.03 * o.d ? ' It is still growing from year to year, though.' : ''), table(['', 'Debt, % of revenue', 'Debt, % of GDP', 'Interest, % of revenue'], rows)]);
  });
  document.querySelectorAll('[data-debt]').forEach(function (b) {
    b.addEventListener('click', function () {
      var f = b.form, a = b.dataset.debt.split('|'); f.elements.s.value = a[0]; f.elements.t.value = a[1]; f.elements.i.value = a[2]; f.dispatchEvent(new Event('input'));
    });
  });
  tool('mydebt', function (f, out) {
    var pay = val(f, 'pay', 0), spend = val(f, 'spend', 0), debt = val(f, 'debt', 0), owe = val(f, 'owe', 0), cash = val(f, 'cash', 0), inv = val(f, 'inv', 0), need = spend + debt, left = pay - need;
    if (!(pay > 0) || !(need > 0)) { put(out, [para('Type your pay and what you spend.')]); return; }
    var m = function (x) { return x >= 120 ? 'Over 10 years' : x >= 24 ? (x / 12).toFixed(1) + ' years' : x.toFixed(1) + ' months'; }, a = cash / need, b = (cash + inv / 2) / need;
    put(out, [para(strong(left < 0 ? 'You spend ' + usd(-left, 0) + ' a month more than you bring in.' : 'You keep ' + usd(left, 0) + ' a month.'), left < 0 ? ' That is a deficit, and it has to come from savings or new debt.' : left < 0.05 * pay ? ' That is thin. One surprise turns it into borrowing.' : ''),
      table(['', 'You'], [['Debt payments, % of pay', pc(debt / pay * 100, 0)], ['Debts, % of a year’s pay', pc(owe / pay / 12 * 100, 0)], ['Without pay, your cash lasts', m(a)], ['Selling investments after they have halved', m(b)]]),
      para(b < 6 ? 'Under six months is thin. Build cash first. It is the one thing that keeps you from selling at the bottom.' : 'Crises often cost people their job and half the value of their stocks at the same time, so the last line is the one to watch.', owe > 0 ? ' For comparison, the US government owes ' + f.dataset.us + '% of its yearly revenue.' : '')]);
  });

  tool('sure', function (f, out) {
    var g = val(f, 'gain', 0), l = val(f, 'loss', 0), p = Math.min(100, Math.max(0, val(f, 'p', 0))), all = val(f, 'all', 0);
    if (!(g > 0) || !(l > 0)) { put(out, [para('Type what you can win and what you can lose.')]); return; }
    var need = 100 * l / (g + l), q = p * 0.75, avg = function (x) { return x / 100 * g - (1 - x / 100) * l; }, part = all > 0 ? l / all * 100 : 0;
    put(out, [para(strong(p <= need ? 'The odds are against you.' : q <= need ? 'It only works if you are as sure as you think.' : 'The odds are on your side, even if your chance is a quarter too high.'), ' You have to be right more than ' + pc(need, 0) + ' of the time just to break even.'),
      table(['', 'As you see it', 'If that is a quarter too high'], [['Chance of being right', pc(p, 0), pc(q, 0)], ['Average result', usd(avg(p), 0), usd(avg(q), 0)]]),
      part > 0 ? para(part >= 100 ? 'Being wrong once would take all your savings. No odds are good enough for that.' : part >= 20 ? 'Being wrong once would cost you ' + pc(part, 0) + ' of your savings, and ' + pc((1 - Math.pow(1 - part / 100, 3)) * 100, 0) + ' if it happened three times in a row. Make it smaller, whatever the odds say.' : 'Being wrong once would cost you ' + pc(part, part < 1 ? 1 : 0) + ' of your savings.') : null]);
  });

  // ---------- Bengen ----------
  tool('retire', function (f) {
    var out = outside('retire'), H = JSON.parse(document.getElementById('retire-data').textContent), save = val(f, 'save', 0), take = val(f, 'take', 0);
    var lim = function (v, a, b) { return Math.min(b, Math.max(a, v)); }, s = lim(val(f, 's', 60), 0, 100), o = { n: Math.round(lim(val(f, 'n', 30), 10, 50)), s: s, c: lim(val(f, 'c', 0), 0, 100 - s), fee: lim(val(f, 'fee', 0), 0, 5) };
    if (!(save > 0) || !(take > 0)) { put(out, [para('Type your savings and what you want to take out in the first year.')]); return; }
    var w = 100 * take / save, R = retireAll(H, o), N = R.length, bad = R.filter(function (r) { return r.w < w; }), ws = R.slice().sort(function (a, b) { return a.w - b.w; }), md = (ws[(N - 1) >> 1].w + ws[N >> 1].w) / 2;
    var ends = R.filter(function (r) { return r.w >= w; }).map(function (r) { return (r.a - w / 100 * r.b) / r.p; }).sort(function (a, b) { return a - b; }), years = bad.map(function (r) { return retireLasted(H, r.y - H[0][0], o, w); });
    var names = bad.map(function (r) { return r.y; }), box = el('div'); box.innerHTML = retireChart(R, Math.min(w, 99));
    put(out, [para(strong('Starting at ' + pc(w) + ', ' + usd(take / 12, 0) + ' a month, the money lasted ' + o.n + ' years in ' + (N - bad.length) + ' of ' + N + ' retirements.'), ' The worst start, ' + ws[0].y + ', could have carried ' + pc(ws[0].w) + ', or ' + usd(save * ws[0].w / 100, 0) + '. The middle one could have carried ' + pc(md) + '.'),
      bad.length ? para((names.length > 14 ? 'It fell short from ' + names.length + ' of the starting years. The worst were ' + ws.slice(0, 5).map(function (r) { return r.y; }).sort().join(', ') : 'It fell short for people who retired in ' + names.join(', ')) + '. The money ran out ' + (Math.min.apply(null, years) === Math.max.apply(null, years) ? 'in year ' + years[0] : 'between year ' + Math.min.apply(null, years) + ' and year ' + Math.max.apply(null, years)) + '.') : null,
      ends.length ? para('Where it lasted, the typical retiree finished with about ' + usd(Math.round(save * ends[ends.length >> 1] / 1000) * 1000, 0) + ' in first-year dollars' + (ends[ends.length >> 1] > 1 ? ', more than they started with.' : '.')) : null, box,
      el('p', 'Each bar is a year of retirement and shows the highest first-year rate that lasted. The line is your rate. Red bars fell short.', 'small muted')]);
  });
  document.querySelectorAll('[data-retire]').forEach(function (b) {
    b.addEventListener('click', function () { var f = document.querySelector('[data-tool="retire"]'); f.elements.take.value = Math.round(val(f, 'save', 1e6) * b.dataset.retire / 100); f.dispatchEvent(new Event('input')); });
  });
  tool('hold', function (f) {
    var out = outside('hold'), H = JSON.parse(document.getElementById('hold-data').textContent), lim = function (v, a, b) { return Math.min(b, Math.max(a, v)); }, put0 = val(f, 'put', 0), n = Math.round(lim(val(f, 'n', 10), 1, 40)), s = lim(val(f, 's', 100), 0, 100);
    if (!(put0 > 0)) { put(out, [para('Type how much money you want to put in.')]); return; }
    var R = holdAll(H, n, s), N = R.length, S = R.slice().sort(function (a, b) { return a.v - b.v; }), B = holdAll(H, n, 0), up = R.filter(function (r) { return r.v > 1; }).length, beat = R.filter(function (r, i) { return r.v > B[i].v; }).length, m = (S[(N - 1) >> 1].v + S[N >> 1].v) / 2, w = S[0], g = function (x) { return 100 * (Math.pow(x, 1 / n) - 1); }, cash = function (x) { var d = put0 * x; return usd(d >= 1000 ? Math.round(d / 100) * 100 : d, 0); };
    var box = el('div'), one = n === 1; box.innerHTML = holdChart(R, n);
    put(out, [para(strong('In ' + up + ' of ' + N + (one ? ' years' : ' periods of ' + n + ' years') + ', ' + (s === 100 ? 'stocks' : s === 0 ? 'Treasuries' : 'this mix') + ' bought more at the end than at the start.'), s > 0 ? ' ' + (s === 100 ? 'Stocks' : 'The mix') + ' beat 10-year Treasuries in ' + beat + ' of them.' : ''),
      para('What your ' + usd(put0, 0) + ' was worth in the end, in the money of the first day:'), table(['', 'Worst', 'Middle', 'Best'], [['Value', cash(w.v), cash(m), cash(S[N - 1].v)], [one ? 'Change' : 'A year', pc(g(w.v)), pc(g(m)), pc(g(S[N - 1].v))], ['Start', String(w.y), '', String(S[N - 1].y)]]), box,
      el('p', 'Each bar is a starting year and shows the gain per year after inflation. Red bars lost buying power.', 'small muted')]);
  });
  document.querySelectorAll('[data-hold]').forEach(function (b) {
    b.addEventListener('click', function () { var f = document.querySelector('[data-tool="hold"]'); f.elements.n.value = b.dataset.hold; f.dispatchEvent(new Event('input')); });
  });
  tool('checkup', function (f) {
    var out = outside('checkup'), w = val(f, 'w', 0), n = Math.round(val(f, 'n', 0)), k = Math.round(val(f, 'k', 0)), take = val(f, 'take', 0), left = val(f, 'left', 0);
    if (!(w > 0) || !(take > 0) || !(left > 0)) { put(out, [para('Fill in the boxes to see where you stand.')]); return; }
    if (!(k >= 0 && k < n)) { put(out, [para('The planned years have to be more than the years already retired.')]); return; }
    var now = 100 * take / left, plan = planRate(w, n, k), r = now / plan;
    var head = r <= 0.8 ? 'You are well below the line. There is room for a raise.' : r <= 1.1 ? 'You are on track.' : r <= 1.4 ? 'You are above the line. Find out why before you act.' : 'You are far above the line. This plan needs a cut.';
    var tail = r <= 0.8 ? ' Take it in steps and look again next year.' : r <= 1.1 ? ' Raise it with inflation and look again next year.' : r <= 1.4 ? ' After a market fall, waiting a year has usually been fine. If prices have been rising fast for years, a small cut now beats a big one later.' : ' The longer it waits, the bigger it gets.';
    put(out, [para(strong(head), tail), table(['', 'You', 'On plan'], [['Share taken', pc(now), pc(plan)], ['This year', usd(take, 0), usd(Math.round(left * plan / 1e4) * 100, 0)]]),
      el('p', 'There are ' + (n - k) + ' years left to pay for. The plan assumes the same return after inflation every year, just enough to spend the last dollar in the last year. The cut-offs for the wording, 20% below and 10% and 40% above, are ours.', 'small muted')]);
  });

  // ---------- Greenblatt ----------
  tool('mfplan', function (f) {
    var out = outside('mfplan'), v = val(f, 'v', 0), n = Math.round(Math.min(40, Math.max(4, val(f, 'n', 24)))), step = Math.min(6, Math.max(1, Math.round(val(f, 'm', 3)))), d0 = new Date(f.elements.d.value + 'T12:00:00');
    if (!(v > 0) || isNaN(d0)) { put(out, [para('Type an amount and a first date.')]); return; }
    var times = Math.max(1, Math.round(12 / step)), left = n, rows = [], show = function (d) { return d.toLocaleDateString('en-US', { month: 'numeric', day: 'numeric', year: '2-digit' }); };
    for (var i = 0; i < times && left > 0; i++) {
      var k = Math.ceil(left / (times - i)), b = new Date(d0), a = new Date(d0), z;
      b.setMonth(b.getMonth() + i * step); a = new Date(b); a.setFullYear(a.getFullYear() + 1); z = new Date(a); a.setDate(a.getDate() - 5); z.setDate(z.getDate() + 3);
      rows.push([show(b), String(k), show(a), show(z)]); left -= k;
    }
    put(out, [para(strong('Put about ' + usd(v / n, 0) + ' in each stock.')), table(['Buy on', 'Stocks', 'Losers by', 'Winners from'], rows), para('The last two columns are when to sell. Then use the money from each batch to buy new names from the list.' + (v / n < 200 ? ' With this little in each stock you need a broker that sells parts of shares.' : ''), ' In an IRA or 401(k) the dates do not matter for tax. Sell the whole batch after a year.')]);
  });
  tool('merger', function (f, out) {
    var px = val(f, 'px', 0), offer = val(f, 'cash', 0) + val(f, 'ratio', 0) * val(f, 'acq', 0), before = val(f, 'before', 0), m = Math.max(0.5, val(f, 'm', 6)), p = Math.min(100, Math.max(0, val(f, 'p', 0))) / 100;
    if (!(px > 0) || !(offer > 0)) { put(out, [para('Type the price and the offer.')]); return; }
    var up = offer - px, down = px - before, yr = Math.pow(1 + up / px, 12 / m) - 1, need = up > 0 && down > 0 ? down / (up + down) : null, mean = p * up - (1 - p) * down;
    if (up <= 0) { put(out, [para(strong('The stock costs more than the offer of ' + usd(offer) + '.'), ' Buyers are betting on a higher bid. If none comes, you lose ' + usd(-up) + ' a share when the deal closes.')]); return; }
    put(out, [para(strong(need === null ? 'The stock is no higher than before the news, so you risk little. Ask why nobody else has noticed.' : mean > 0 ? 'At your odds the bet pays, by ' + usd(mean) + ' a share on average.' : 'At your odds the bet loses money.'), need === null ? '' : ' You have to be more than ' + pc(need * 100, 0) + ' sure that the deal closes. One failure costs as much as ' + (down / up).toFixed(1) + ' successes earn.'),
      table(['', 'Per share', 'Return'], [['If it closes', '+' + usd(up), pc(up / px * 100)], ['Per year', '', pc(yr * 100, 0)], ['If it breaks', usd(-down), pc(-down / px * 100, 0)], ['On average', (mean > 0 ? '+' : '') + usd(mean), pc(mean / px * 100)]]),
      val(f, 'ratio', 0) > 0 ? para('Part of the payment is stock of the buyer, so the ' + usd(offer) + ' moves with its price until the day of the closing.') : null]);
  });
  tool('leaps', function (f, out) { // a long call seen as a loan of the fixed price, with interest and insurance paid in advance
    var px = val(f, 'px', 0), k = val(f, 'k', 0), c = val(f, 'c', 0), m = Math.max(1, val(f, 'm', 24)), own = Math.max(0, px - k), extra = c - own, even = k + c;
    if (!(px > 0 && k > 0 && c > 0)) { put(out, [para('Type the three prices.')]); return; }
    if (extra < 0) { put(out, [para('Check the numbers. An option to buy at ' + usd(k) + ' should cost at least ' + usd(own) + ' when the stock is at ' + usd(px) + '.')]); return; }
    var cost = extra / k * 1200 / m;
    put(out, [para(strong('You borrow ' + usd(k) + ' and pay about ' + pc(cost) + ' a year for the loan and the safety net.'), ' The stock has to reach ' + usd(even) + ' within ' + m + ' months, ' + pc((even / px - 1) * 100, 0) + ' above today, before you make a cent.'),
      table(['If the stock ends', 'Stock', 'Option'], [-50, -20, 0, 20, 50, 100].map(function (g) { var q = px * (1 + g / 100), v = Math.max(0, q - k); return [usd(q), (g > 0 ? '+' : g < 0 ? '−' : '') + Math.abs(g) + '%', v <= 0 ? 'All gone' : ((v - c) >= 0 ? '+' : '−') + Math.abs(Math.round((v - c) / c * 100)) + '%']; })),
      para('Dividends go to the owner of the stock, not to you. After ' + m + ' months the option is over, even if you were right and only too early.')]);
  });
  tool('parts', function (f, out) {
    var px = val(f, 'px', 0), a = val(f, 'r1', 0) * val(f, 'p1', 0), b = val(f, 'r2', 0) * val(f, 'p2', 0), x = val(f, 'x', 0), rest = px - a - b - x, eps = val(f, 'eps', 0), sales = val(f, 'sales', 0), pe = val(f, 'pe', 0), ps = val(f, 'ps', 0), rows = [];
    if (!(px > 0)) { put(out, [para('Type the price of the parent.')]); return; }
    rows.push(['Price of the parent', usd(px)]); if (a) rows.push(['First piece', '−' + usd(a)]); if (b) rows.push(['Second piece', '−' + usd(b)]); if (x) rows.push(['Other pieces', '−' + usd(x)]); rows.push(['You pay for the rest', usd(rest)]);
    var say = [];
    if (rest > 0 && eps > 0) say.push('That is ' + (rest / eps).toFixed(1) + ' times its profit' + (pe > 0 ? ', against ' + pe + ' for its rivals. At their price it would be worth ' + usd(eps * pe) + '.' : '.'));
    if (rest > 0 && sales > 0) say.push('That is ' + pc(rest / sales * 100, 0) + ' of its sales' + (ps > 0 ? ', against ' + ps + '% for its rivals.' : '.'));
    var gain = rest > 0 && eps > 0 && pe > 0 ? eps * pe / rest - 1 : null;
    put(out, [para(strong(rest <= 0 ? 'The pieces are worth more than the whole. You are paid to take the rest.' : 'You are paying ' + usd(rest) + ' for the rest.'), ' ' + (rest <= 0 ? 'Check the share counts, debt and taxes first. A result this good is usually a mistake.' : say.join(' ')), gain !== null ? (gain > 0.25 ? ' That is a wide gap. Now find out why.' : gain > 0 ? ' The gap is small.' : ' No bargain there.') : ''), table(['Per share of the parent', ''], rows)]);
  });
  tool('rights', function (f, out) {
    var px = val(f, 'px', 0), own = Math.max(0, val(f, 'own', 0)), r = Math.max(0, val(f, 'r', 0)), sub = val(f, 'sub', 0);
    if (!(px > 0) || !(r > 0) || !(sub > 0)) { put(out, [para('Type the price, the number of new shares and what they cost.')]); return; }
    var after = (px + r * sub) / (1 + r), worth = px - after, k = 1 + r;
    if (worth <= 0) { put(out, [para(strong('The new shares cost no less than the old ones.'), ' There is nothing to gain. You can buy in the market at the same price.')]); return; }
    put(out, [para(strong('If you do nothing, you lose about ' + usd(worth * own, 0) + ', or ' + pc(worth / px * 100, 0) + '.'), ' After the offer each share should be worth about ' + usd(after) + '.'),
      table(['Your choice', 'You pay', 'You end up with'], [['Do nothing', usd(0, 0), usd(after * own, 0)], ['Buy your part', usd(sub * r * own, 0), usd(after * k * own, 0)], ['Sell the right', usd(0, 0), usd(after * own, 0) + ' + ' + usd(worth * own, 0)]]),
      para('If you buy your part, you have put in ' + usd(sub * r * own, 0) + ' and lost nothing. Each extra share that others leave behind and you may buy at ' + usd(sub) + ' is worth ' + usd(after - sub) + ' more than it costs. This assumes that everybody takes part and that the new money is as well invested as the old.')]);
  });
  // ---------- Ta-chan: what a change in volume and price does to profit ----------
  tool('swing', function (f, out) {
    var s = val(f, 's', 0), v = val(f, 'v', 0), x = val(f, 'f', 0), dv = Math.min(90, Math.max(0, val(f, 'dv', 0))) / 100, dp = Math.min(90, Math.max(0, val(f, 'dp', 0))) / 100, n = val(f, 'n', 0), m = val(f, 'm', 5);
    if (!(s > 0)) { put(out, [para('Type the sales.')]); return; }
    var at = function (q, p) { return { s: s * (1 + q) * (1 + p), v: v * (1 + q), op: s * (1 + q) * (1 + p) - v * (1 + q) - x }; }, C = [at(-dv, -dp), at(0, 0), at(dv, dp)];
    var mil = function (z) { return usd(z, Math.abs(z) < 20 && Math.abs(z - Math.round(z)) > 0.05 ? 1 : 0) + 'M'; }, row = function (h, g) { return [h].concat(C.map(g)); }, good = C[2].op, each = n > 0 && good > 0 ? 0.79 * good * m / n : null;
    put(out, [para(strong(good <= 0 ? 'Even in the good year it loses money.' : 'From ' + mil(C[1].op) + ' to ' + mil(good) + ' in a good year.'), ' Sales rise by ' + pc((C[2].s / s - 1) * 100, 0) + '. ' + (good > 0 ? 'Every extra dollar of price goes straight to profit.' : 'The costs are too high for these prices.')),
      table(['$ million', 'Bad year', 'Now', 'Good year'], [row('Sales', function (c) { return mil(c.s); }), row('Moves with volume', function (c) { return mil(c.v); }), row('Fixed', function () { return mil(x); }), row('Operating profit', function (c) { return mil(c.op); })]),
      each ? para('After 21% tax, the good year at ' + m + ' times profit comes to about ' + usd(each) + ' a share.') : null]);
  });
  ['merger', 'parts', 'leaps', 'short', 'owner', 'width', 'fret', 'trace', 'range', 'line', 'junk', 'premium', 'sure', 'strip', 'uses', 'loom', 'earns', 'payout', 'hit', 'twenty'].forEach(function (k) { // example buttons: values in the order of the form fields
    document.querySelectorAll('[data-' + k + ']').forEach(function (b) {
      b.addEventListener('click', function () {
        var f = b.form || document.querySelector('[data-tool="' + k + '"]'), a = b.dataset[k].split('|'), els = [].filter.call(f.elements, function (x) { return x.name; });
        a.forEach(function (v, i) { if (els[i]) els[i].value = v; }); f.dispatchEvent(new Event('input'));
      });
    });
  });

  // ---------- Buffett stock test: owner earnings ----------
  function ownerValue(oe, g1, g2, k) { // same arithmetic as ownerValue in functions/_quality.js
    var v = 0, c = oe, f = 1;
    for (var i = 0; i < 10; i++) { c *= 1 + g1 / 100; f *= 1 + k / 100; v += c / f; }
    return v + c * (1 + g2 / 100) / ((k - g2) / 100) / f;
  }
  tool('owner', function (f, out) {
    var oe = val(f, 'oe', 0), g1 = Math.min(40, val(f, 'g1', 0)), g2 = val(f, 'g2', 0), k = val(f, 'k', 10), sh = +f.dataset.sh || 0, mv = f.elements.px ? val(f, 'px', 0) * sh : val(f, 'mv', 0);
    var big = function (x) { return Math.abs(x) >= 1e6 ? usd(x / 1e6, 2) + ' trillion' : Math.abs(x) >= 1e3 ? usd(x / 1e3, 1) + ' billion' : usd(x, 0) + ' million'; }, each = function (x) { return sh ? usd(x / sh) + ' a share' : big(x); };
    if (!(oe > 0)) { put(out, [para('This needs owner earnings above zero.')]); return; }
    if (g2 > k - 2) { put(out, [para('Growth after year ten has to be at least two points below the return you want. No company outgrows the economy forever.')]); return; }
    var v = ownerValue(oe, g1, g2, k), flat = oe / (k / 100), need = null;
    if (mv > 0) { var lo = -20, hi = 60; for (var i = 0; i < 60; i++) { var m = (lo + hi) / 2; if (ownerValue(oe, m, g2, k) < mv) lo = m; else hi = m; } need = lo; }
    var gap = mv > 0 ? 1 - mv / v : null;
    put(out, [para(strong('Worth about ' + each(v) + '.'), gap === null ? ' Type a price to compare.' : gap >= 0.25 ? ' The price of ' + each(mv) + ' is ' + pc(gap * 100, 0) + ' below that. That is a margin of safety, if your growth numbers are right.' : gap > 0 ? ' The price of ' + each(mv) + ' is only ' + pc(gap * 100, 0) + ' below that, which leaves little room for error.' : ' The price of ' + each(mv) + ' is higher than that.'),
      table(['', sh ? 'Per share' : 'Whole company'], [['Without any growth', sh ? usd(flat / sh) : big(flat)], ['With your growth', sh ? usd(v / sh) : big(v)]].concat(mv > 0 ? [['Price', sh ? usd(mv / sh) : big(mv)]] : [])),
      need !== null ? para(need >= 59 ? 'No reasonable growth rate justifies the price.' : need <= -19 ? 'The price would be fair even if owner earnings shrank.' : 'The price already assumes growth of ' + pc(need) + ' a year for ten years. ' + (need > 15 ? 'Very few large companies have managed that.' : need > 8 ? 'Good companies manage that. Most do not.' : 'That is within reach for a good company.')) : null]);
  });

  // ---------- Rappaport and Mauboussin: same arithmetic as worth() in functions/_quality.js ----------
  function worthOf(p, g, m, n) {
    var v = 0, rev = p.rev, f = 1, after = 0;
    for (var i = 0; i < n; i++) { var next = rev * (1 + g / 100); after = next * m / 100 * (1 - p.t / 100); f *= 1 + p.k / 100; v += (after - (next - rev) * (p.fix + p.wc) / 100) / f; rev = next; }
    return (v + after * (1 + p.inf / 100) / ((p.k - p.inf) / 100) / f + p.cash - p.debt) / p.sh;
  }
  tool('expect', function (f, out) {
    var p = {}; ['rev', 't', 'fix', 'wc', 'k', 'inf', 'cash', 'debt', 'sh'].forEach(function (k) { p[k] = val(f, k, 0); });
    var px = val(f, 'px', 0), n = Math.round(Math.min(40, Math.max(1, val(f, 'n', 10))));
    if (!(p.rev > 0) || !(p.sh > 0) || !(px > 0)) { put(out, [para('Type the price, the sales and the number of shares.')]); return; }
    if (p.k <= p.inf + 1) { put(out, [para('The return investors need has to be at least one point higher than growth afterwards.')]); return; }
    var C = [['Bad', 0], ['Middle', 1], ['Good', 2]].map(function (c) { var g = Math.min(60, val(f, 'g' + c[1], 0)), m = val(f, 'm' + c[1], 0); return { name: c[0], g: g, m: m, w: Math.max(0, val(f, 'w' + c[1], 0)), v: Math.max(0, worthOf(p, g, m, n)) }; });
    var W = C.reduce(function (a, c) { return a + c.w; }, 0), avg = W ? C.reduce(function (a, c) { return a + c.w * c.v; }, 0) / W : null, mid = C[1], need = null, yrs = null, i;
    if (mid.m > 0 && worthOf(p, 20, mid.m, n) > worthOf(p, 0, mid.m, n) && worthOf(p, 60, mid.m, n) > px && worthOf(p, -30, mid.m, n) < px) { var lo = -30, hi = 60; for (i = 0; i < 60; i++) { var q = (lo + hi) / 2; if (worthOf(p, q, mid.m, n) < px) lo = q; else hi = q; } need = hi; }
    for (i = 1; i <= 40; i++) if (worthOf(p, mid.g, mid.m, i) >= px) { yrs = i; break; }
    var d = avg === null ? 0 : avg / px - 1, wait = Math.min(10, Math.max(1, val(f, 'wait', 2))), pays = avg > 0 ? 100 * ((1 + p.k / 100) * Math.pow(avg / px, 1 / wait) - 1) : null;
    put(out, [avg === null ? null : para(strong('Your three cases average ' + usd(avg) + ' a share. '), Math.abs(d) < 0.1 ? 'That is about the price, so there is nothing here for you.' : d > 0 ? 'That is ' + pc(d * 100, 0) + ' above the price of ' + usd(px) + '.' : 'That is ' + pc(-d * 100, 0) + ' below the price of ' + usd(px) + '.', Math.abs(W - 100) > 0.5 && W ? ' (Your chances add up to ' + pc(W, 0) + ', so we scaled them to 100%.)' : ''),
      table(['Case', 'Growth', 'Margin', 'Chance', 'Worth'], C.map(function (c) { return [c.name, pc(c.g), pc(c.m), W ? pc(c.w / W * 100, 0) : '—', usd(c.v)]; })),
      para(strong('What the price needs: '), need !== null ? 'growth of ' + pc(need) + ' a year for ' + n + ' year' + (n === 1 ? '' : 's') + ' at your middle margin. ' : 'no growth rate fits it at your middle margin. ', yrs ? 'At your middle growth it takes ' + yrs + ' year' + (yrs === 1 ? '' : 's') + '.' : 'At your middle growth even 40 years are not enough.'),
      pays !== null && Math.abs(d) >= 0.1 ? para(strong('If the price moves to your average within ' + wait + ' year' + (wait === 1 ? '' : 's') + ', '), pays >= 0 ? 'you earn about ' + pc(pays) + ' a year. The longer it takes, the closer you get to the ' + pc(p.k) + ' that everybody asks for.' : 'you lose about ' + pc(-pays) + ' a year.') : null]);
  });

  tool('dealcheck', function (f, out) { // value of the savings against the premium, and the share of the buyer's value at stake if they never come
    var pr = Math.max(0, val(f, 'prem', 0)), k = Math.max(1, val(f, 'k', 8)), syn = Math.max(0, val(f, 'syn', 0)) * (1 - val(f, 't', 0) / 100) / (k / 100), mv = val(f, 'mv', 0), paid = val(f, 'paid', 0), stock = f.elements.how.value === 'stock';
    if (!(mv > 0) || !(paid > 0)) { put(out, [para('Type the value of the buyer and the price paid.')]); return; }
    var big = function (x) { return Math.abs(x) >= 1000 ? usd(x / 1000, 2) + ' billion' : usd(x, 0) + ' million'; }, risk = 100 * pr / (stock ? mv + paid : mv), gain = syn - pr, own = mv / (mv + paid);
    put(out, [para(strong(gain >= 0 ? 'The savings are worth ' + big(gain) + ' more than the extra price.' : 'The savings are worth ' + big(-gain) + ' less than the extra price.'), gain >= 0 ? ' The deal makes sense, if they arrive in full.' : ' Even if they all arrive, the buyer pays too much.'),
      table(['', ''], [['Savings after tax, for ever', big(syn)], ['Extra price paid', big(pr)], ['At stake for the buyer’s owners', pc(risk)]]),
      para(stock ? 'If no savings come, a share of the buyer loses about ' + pc(risk) + '. The owners of the other company carry ' + pc(100 * (1 - own), 0) + ' of the risk, because they now own that part of the whole.' : 'If no savings come, a share of the buyer loses about ' + pc(risk) + '. With cash its owners carry all of the risk and keep all of the gain.')]);
  });

  // ---------- Peters ----------
  tool('drill', function (f, out) {
    var px = val(f, 'px', 0), d = val(f, 'd', 0), eps = val(f, 'eps', 0), g = val(f, 'g', 0), roe = val(f, 'roe', 0);
    if (!(px > 0) || !(d > 0) || !(eps > 0) || !(roe > 0)) { put(out, [para('This needs a price, a dividend, earnings and a return on equity above zero.')]); return; }
    var cost = g / roe * eps, gap = eps - d - cost, sh = 100 * gap / px, dg = g + sh, y = 100 * d / px, ret = y + dg, H = [12, 12, 11, 10, 9, 9, 9, 9, 10, 11, 12], a = Math.min(10, y), i = Math.min(9, Math.floor(a)), h = H[i] + (H[i + 1] - H[i]) * (a - i), fair = h > dg ? d / ((h - dg) / 100) : null;
    put(out, [para(strong('About ' + pc(ret) + ' a year: ' + pc(y) + ' in dividends and ' + pc(dg) + ' in growth. '), 'At this yield he would ask for ' + pc(h) + '. ', ret >= h + 5 ? 'A figure this far above it usually means that the market expects profit to fall.' : ret >= h ? 'It offers that.' : 'It falls short by ' + pc(h - ret) + '.', dg < 2 ? ' The dividend would grow by less than 2% a year, slower than prices. He wants at least 2%.' : ''),
      table(['A share', ''], [['Earnings', usd(eps)], ['Paid as dividend', usd(d)], ['Kept to pay for growth of ' + pc(g), usd(cost)], [gap >= 0 ? 'Left to buy back shares' : 'Short, so it has to sell shares', usd(gap)], ['Change from that', (sh >= 0 ? '+' : '') + pc(sh)]]),
      fair ? para('With this growth, a price of ' + usd(fair) + ' or less would give him the ' + pc(h) + ' he asks for.') : null]);
  });

  tool('income', function (f, out) { // same-stock income growth: what the raises alone added
    var v = val(f, 'v', 0), a = val(f, 'a', 0), base = a - val(f, 's', 0) + val(f, 'b', 0), end = val(f, 'e', 0);
    if (!(v > 0) || !(base > 0)) { put(out, [para('Type the value of the portfolio and the dividends it paid at the start.')]); return; }
    var g = 100 * (end / base - 1);
    put(out, [para(strong('It yields ' + pc(100 * a / v) + ', and raises added ' + pc(g) + '.')), para('Without any raises it would pay ' + usd(base, 0) + ' a year now. It pays ' + usd(end, 0) + '. ', g < 0 ? 'Somebody cut. Find out who.' : g < 3 ? 'That may not keep up with prices.' : 'If that goes on, your income doubles in about ' + Math.round(Math.log(2) / Math.log(1 + g / 100)) + ' years.')]);
  });

  // ---------- Faber: a copy of a famous investor's largest holdings ----------
  tool('copyport', function (f) {
    var R = JSON.parse(f.dataset.rows), money = Math.max(0, val(f, 'money', 0)), n = Math.round(Math.min(R.length, Math.max(1, val(f, 'n', 10)))), size = f.elements.how.value === 'size', from = R.length > 1 ? Number(f.elements.skip.value) : 0, L = R.slice(from, from + n), sum = L.reduce(function (a, r) { return a + r[3]; }, 0), least = 0, out = outside('copyport');
    var rows = L.map(function (r) { var part = size && sum ? r[3] / sum : 1 / L.length, d = money * part; least = Math.max(least, r[2] / part); return [r[0] + ' · ' + r[1], pc(part * 100, 0), usd(d, 0), (d / r[2]).toFixed(d / r[2] < 10 ? 2 : 0)]; });
    put(out, [table(['Holding', 'Part', 'Money', 'Shares'], rows), money > 0 ? para(money < least ? 'To buy at least one whole share of each you would need about ' + usd(least, 0) + '. Many brokers also sell parts of a share.' : 'That buys at least one whole share of each.', n < 3 ? ' With fewer than three holdings, one bad year in one company decides everything.' : '') : null]);
  });

  // ---------- Seyhun: how many trades until the average shows ----------
  tool('copies', function (f, out) {
    var n = Math.max(1, Math.round(val(f, 'n', 1))), edge = val(f, 'edge', 0) - Math.max(0, val(f, 'cost', 0)), sd = Math.max(1, val(f, 'sd', 40));
    var P = function (z) { var t = 1 / (1 + 0.2316419 * Math.abs(z)), q = 0.3989423 * Math.exp(-z * z / 2) * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274)))); return z > 0 ? 1 - q : q; };
    var lag = function (k) { return 100 * P(-edge * Math.sqrt(k) / sd); }, need = function (z) { return edge > 0 ? Math.ceil(Math.pow(z * sd / edge, 2)) : null; };
    put(out, [para(strong('Chance of doing worse than the market: ' + pc(lag(n), 0) + '. '), edge <= 0 ? 'Your costs eat the whole advantage, so more trades only make it worse.' : 'To get it down to 20% you need about ' + need(0.8416).toLocaleString('en-US') + ' different companies, and to 10% about ' + need(1.2816).toLocaleString('en-US') + '.'),
      table(['Companies you copy', 'Chance of trailing'], [1, 5, 10, 25, 50, 100].map(function (k) { return [String(k), pc(lag(k), 0)]; }))]);
  });

  // ---------- Greenwald ----------
  tool('epv', function (f, out) { // same arithmetic as threeValues in functions/_quality.js; data-v is in $ millions
    var a = f.dataset.v.split('|').map(Number), m = val(f, 'm', 0), k = Math.max(1, val(f, 'k', 9)), y = Math.max(0, val(f, 'y', 1)), ebit = a[0] * m / 100, sh = a[7];
    var power = (ebit > 0 ? ebit * (1 - a[1] / 100) : ebit) + a[2], net = a[6], build = (a[3] + a[4] * y - a[5] - net) / sh, earn = (power / (k / 100) - net) / sh;
    put(out, [table(['Per share, after debt', ''], [['Cost to rebuild', usd(build)], ['Earnings, no growth', usd(earn)]].concat(a[8] ? [['Price', usd(a[8])]] : [])),
      a[8] && earn > 0 ? para(a[8] > 1.05 * earn ? 'The price is ' + (a[8] / earn).toFixed(1) + ' times what today’s earnings are worth. The rest has to come from growth.' : a[8] >= 0.95 * earn ? 'The price and the value of today’s earnings are the same.' : 'The price is ' + pc((1 - a[8] / earn) * 100, 0) + ' below what today’s earnings are worth.') : earn <= 0 ? para('After its debt, today’s earnings leave nothing for the shareholders.') : null]);
  });
  tool('fret', function (f, out) {
    var mv = val(f, 'mv', 0), ni = val(f, 'ni', 0), pay = Math.max(0, val(f, 'pay', 0)) / 100, g = val(f, 'g', 0), use = Math.max(0, val(f, 'use', 0)) / 100, v = val(f, 'f', 1), h = Math.max(1, val(f, 'h', 50)), k = Math.max(1, val(f, 'k', 8));
    if (!(mv > 0) || !(ni > 0)) { put(out, [para('This needs a price and a profit.')]); return; }
    var y = ni / mv * 100, a = y * pay, left = 1 - pay - use, c = y * left * (left > 0 ? v : 1), fade = 72 / h, first = a + g + c - fade;
    var part = g > 0 ? Math.min(1, Math.max(0, first / k)) : 1, g1 = g * part, sum = first - g + g1; // growth lifts the value of the company, not the price paid for it
    put(out, [para(strong('About ' + pc(sum) + ' a year.'), sum >= k + 2 ? ' That beats the ' + pc(k, k % 1 ? 1 : 0) + ' you ask for, with room for error.' : sum >= k ? ' That is what you ask for, with no room for error.' : ' That is less than the ' + pc(k, k % 1 ? 1 : 0) + ' you ask for.'),
      table(['Where it comes from', 'A year'], [['Paid to you', pc(a)], ['Growth by itself', pc(g1)], ['Rest of the profit, invested', pc(c)], ['Edge wearing off', pc(-fade)]]),
      part < 0.995 ? para('You typed ' + pc(g) + ' growth. At this price it brings you only ' + pc(g1) + ', because the company grows from what it is worth, and that is less than what you pay.') : null,
      left < 0 ? para('Payments and growth together cost more than the profit, so the third line is what it has to borrow.') : null]);
  });
  tool('trace', function (f, out) { // where did the profit go?
    var p = val(f, 'p', 0), d = val(f, 'd', 0), c = val(f, 'c', 0), s = val(f, 's', 0), rest = p - d - c, m = function (x) { return (x < 0 ? '−' : '') + usd(Math.abs(x), 0) + 'M'; };
    if (!(p > 0)) { put(out, [para('Type a profit.')]); return; }
    var r = s > 0 ? rest / s : null, head, tail;
    if (rest <= 0) { head = 'All of the profit can be seen.'; tail = ' It was paid out or is in the bank.'; }
    else if (r === null) { head = m(rest) + ' went into a business that did not grow.'; tail = ' Find out what it bought. It may be takeovers, new plants that are not open yet, or profit that was never there.'; }
    else { head = usd(r) + ' for each new dollar of sales.'; tail = r <= 0.75 ? ' The growth in sales explains it.' : r <= 1.5 ? ' That is a lot for most companies. See whether plants or takeovers explain it.' : ' Growth in sales does not explain this. Look for takeovers and large projects, and if you find neither, stay away.'; }
    put(out, [para(strong(head), tail), table(['Where the profit went', ''], [['Profit', m(p)], ['Paid to owners', m(d)], ['Added to cash', m(c)], ['Must have been invested', m(rest)]])]);
  });
  tool('width', function (f, out) {
    var a = val(f, 'need', 0), b = val(f, 'move', 0);
    if (!(a > 0) || !(b > 0)) { put(out, [para('Type both shares.')]); return; }
    var y = a / b;
    put(out, [para(strong('A newcomer needs about ' + (y >= 10 ? y.toFixed(0) : y.toFixed(1)) + ' years.'), y >= 20 ? ' Few owners would lose money that long. That is a real barrier.' : y >= 7 ? ' A patient rival with deep pockets could do it.' : ' That is short. Good profits here will attract company.')]);
  });

  // ---------- Klarman ----------
  tool('range', function (f, out) {
    var px = val(f, 'px', 0), drop = Math.min(95, Math.max(0, val(f, 'drop', 0))) / 100, V = [['Cash flows, low', 'a'], ['Cash flows, high', 'b'], ['Closed and sold', 'c'], ['Similar companies', 'd']].map(function (x) { return [x[0], val(f, x[1], null)]; }).filter(function (x) { return x[1] !== null; });
    if (!(px > 0) || !V.length) { put(out, [para('Type the price and at least one value.')]); return; }
    var lo = Math.min.apply(null, V.map(function (x) { return x[1]; })), hi = Math.max.apply(null, V.map(function (x) { return x[1]; })), m = lo > 0 ? 1 - px / lo : -1, after = lo * (1 - drop);
    var head = m >= 0.33 ? 'The price is ' + pc(m * 100, 0) + ' below your lowest value.' : m > 0 ? 'The price is only ' + pc(m * 100, 0) + ' below your lowest value.' : px < hi ? 'The price is above your lowest value.' : 'The price is above every value you typed.';
    var tail = m >= 0.33 ? ' That is real room for error.' : m > 0 ? ' There is some room, but not much.' : px < hi ? ' You are paying for the better case. There is no margin of safety, however good the other numbers look.' : ' There is nothing to discuss.';
    put(out, [para(strong(head), tail), table(['Your values', 'Per share', 'Price is below by'], V.map(function (x) { return [x[0], usd(x[1]), x[1] > px ? pc((1 - px / x[1]) * 100, 0) : 'No']; })),
      drop > 0 && m > 0 ? para(after >= px ? 'If the lowest value then fell by ' + pc(drop * 100, 0) + ', it would be ' + usd(after) + ', still no less than you paid.' : 'If the lowest value then fell by ' + pc(drop * 100, 0) + ', it would be ' + usd(after) + ', less than you paid.') : null,
      V.length > 1 && lo > 0 && hi / lo > 2 ? para('Your highest value is ' + (hi / lo).toFixed(1) + ' times the lowest. That shows how much nobody knows here, so trust the low one.') : null]);
  });
  tool('line', function (f, out) { // who is paid first: senior debt, junior debt, then the owners
    var v = val(f, 'v', 0), s = val(f, 's', 0), j = val(f, 'j', 0), p = val(f, 'p', 0), m = function (x) { return usd(x, 0) + ' million'; }, n = function (x) { return Math.round(x).toLocaleString('en-US'); };
    if (!(v >= 0) || !(s + j > 0)) { put(out, [para('Type a value and the debts.')]); return; }
    var a = Math.min(v, s), b = Math.min(v - a, j), c = v - a - b, cj = j ? b / j * 100 : 0, part = function (x, y) { return y ? Math.round(x / y * 100) + ' cents' : '—'; };
    put(out, [para(strong(c > 0 ? 'Everybody is paid, and the owners keep ' + m(c) + '.' : b > 0 ? 'The junior bonds decide this case. They get ' + Math.round(cj) + ' cents on the dollar.' : 'The money runs out before the junior bonds.'), c > 0 ? '' : ' The stock gets nothing.'),
      table(['$ million', 'Owed', 'Paid', 'Per dollar'], [['Senior debt', n(s), n(a), part(a, s)], ['Junior debt', n(j), n(b), part(b, j)], ['Shareholders', '', n(c), '']]),
      j && p > 0 ? para('At ' + p + ' cents the junior bonds ' + (cj > p ? 'would return ' + (cj / p).toFixed(1) + ' times your money. They break even if the business is worth ' + m(s + j * p / 100) + '.' : 'cost more than they would get. The business would have to be worth ' + m(s + j * p / 100) + ' for you to break even.') + ' The process often takes two or three years, and its lawyers are paid first.') : null]);
  });
  tool('probe', function (f, out) { // buying in two parts against all at once
    var a = val(f, 'a', 0), h = Math.min(100, Math.max(1, val(f, 'h', 50))) / 100, d = Math.min(100, Math.max(0, val(f, 'd', 0))) / 100, u = Math.max(0, val(f, 'u', 0)) / 100, g = Math.max(0, val(f, 'g', 0)) / 100;
    if (!(a > 0) || !(g > u)) { put(out, [para('The final rise has to be larger than the rise at which you buy the rest.')]); return; }
    var lw = a * d, lp = lw * h, gw = a * g, gp = a * h * g + a * (1 - h) * ((1 + g) / (1 + u) - 1), save = lw - lp, cost = gw - gp, p = cost + save > 0 ? cost / (cost + save) * 100 : 0;
    put(out, [para(strong('Two steps save ' + usd(save, 0) + ' when you are wrong and cost ' + usd(cost, 0) + ' when you are right.'), ' That pays if more than ' + pc(p, 0) + ' of your ideas fail. ' + 'Count how many of your last ten did.'),
      table(['', 'All at once', 'In two steps'], [['Idea fails early', '−' + usd(lw, 0), '−' + usd(lp, 0)], ['Idea works', '+' + usd(gw, 0), '+' + usd(gp, 0)]]),
      para('There is a third case. It rises, you buy the rest, and then it falls. You paid more on average, so set the new exit for the whole position at once.')]);
  });
  tool('grow', function (f, out) { // growth without the sales that were bought
    var a = val(f, 'a', 0), b = val(f, 'b', 0), c = val(f, 'c', 0), sg = function (x) { return (x < 0 ? '−' : '') + pc(Math.abs(x)); };
    if (!(a > 0 && b > 0) || c > b) { put(out, [para('Type the sales of both years. The bought part cannot be larger than this year’s sales.')]); return; }
    var all = (b / a - 1) * 100, own = ((b - c) / a - 1) * 100;
    put(out, [para(strong('It reports ' + sg(all) + '. On its own it grew ' + sg(own) + '.'), own < 0 ? ' Without the takeovers, sales are falling. It has to keep buying to look as if it grows.' : all > 0 && own < all / 2 ? ' Most of the growth was bought. It has to buy again next year to repeat it.' : ' Most of the growth is its own.'),
      para('This counts everything the bought company sold as bought. If it was growing by itself, part of that growth may last.')]);
  });
  tool('stores', function (f, out) { // sales per average store against the same-store figure the company reports
    var a = val(f, 'a', 0), b = val(f, 'b', 0), x = val(f, 'n0', 0), y = val(f, 'n1', 0), z = val(f, 'n2', 0), g = val(f, 'g', 0), sg = function (v) { return (v < 0 ? '−' : v > 0 ? '+' : '') + pc(Math.abs(v)); };
    if (!(a > 0 && b > 0 && x + y > 0 && y + z > 0)) { put(out, [para('Type sales and store numbers.')]); return; }
    var p = a / ((x + y) / 2), q = b / ((y + z) / 2), d = (q / p - 1) * 100;
    put(out, [para(strong('Sales per store: ' + sg(d) + '. The company says ' + sg(g) + '.'), g - d > 2 ? ' That is a gap worth a question. Either the new stores sell much less than the old ones, or the company changed which stores it counts.' : d - g > 2 ? ' New stores sell more than the old ones. That is a good sign, if they are not simply larger.' : ' The two agree, which is what you want to see.'),
      table(['Average store', 'Sales'], [['Last year', usd(p, 2) + ' million'], ['This year', usd(q, 2) + ' million']])]);
  });
  tool('steady', function (f, out) {
    var r = val(f, 'r', 0) / 100, q = val(f, 'q', 0) / 100, n = Math.round(Math.min(60, Math.max(2, val(f, 'n', 10)))), z = Math.min(100, Math.max(0, val(f, 'z', 0))) / 100;
    var a = 1000 * Math.pow(1 + r, n), b0 = 1000 * Math.pow(1 + q, n - 1), b = b0 * (1 - z), even = 1 - a / b0;
    put(out, [para(strong(a >= b ? 'The steady investor ends with more.' : 'The higher return still wins.'), even > 0 ? ' A loss of ' + pc(even * 100, 0) + ' in the last year is enough to make them equal.' : ' It would win even without the loss.'),
      table(['$1,000 becomes', 'Before the last year', 'At the end'], [['Steady', usd(a / (1 + r), 0), usd(a, 0)], ['Higher, then a loss', usd(b0, 0), usd(b, 0)]])]);
  });

  // ---------- O'Neil: selling short ----------
  tool('short', function (f, out) {
    var px = val(f, 'px', 0), n = val(f, 'sh', 0), stop = Math.max(0, val(f, 'stop', 0)) / 100, goal = Math.min(100, Math.max(0, val(f, 'goal', 0))) / 100, days = Math.max(0, val(f, 'days', 0)), cost = px * val(f, 'fee', 0) / 100 * days / 365 + val(f, 'div', 0), si = val(f, 'si', 0), vol = val(f, 'vol', 0);
    if (!(px > 0) || !(n > 0)) { put(out, [para('Type a price and a number of shares.')]); return; }
    var lose = px * stop + cost, win = px * goal - cost, need = win > 0 ? lose / (lose + win) : 1, x = win / lose;
    // Reg T: half the value of your own on the first day. FINRA 4210: then 30%, at least $5 a share (below $5: 100%, at least $2.50), and never less than $2,000.
    var must = function (p) { return Math.max(p < 5 ? Math.max(p, 2.5) : Math.max(0.3 * p, 5), 2000 / n); }, own = Math.max(px / 2, must(px)), call = px; while (call < 9 * px && px + own - call >= must(call)) call *= 1.001;
    var dtc = si > 0 && vol > 0 ? si / vol : null, risk = lose * n;
    put(out, [para(strong(win <= 0 ? 'The costs eat the whole profit.' : x >= 2 ? 'You can win ' + x.toFixed(1) + ' times what you risk.' : 'You can win only ' + x.toFixed(1) + ' times what you risk.'), win <= 0 ? '' : x >= 2 ? ' That meets his rule of at least two. You break even if ' + pc(need * 100, 0) + ' of such trades work.' : ' He wants at least two. As it is, ' + pc(need * 100, 0) + ' of such trades have to work before you earn anything.'),
      table(['After costs', 'Price', 'Result'], [['You give up', usd(px * (1 + stop)), usd(-risk, 0)], ['You take profit', usd(px * (1 - goal)), usd(win * n, 0)], ['It doubles overnight', usd(px * 2), usd(-(px + cost) * n, 0)]]),
      para('You need ' + usd(own * n, 0) + ' of your own to start. With no more than that in the account, the broker asks for more money ' + (call / px < 1.005 ? 'as soon as the price rises. ' : 'at about ' + usd(call) + ', a rise of ' + pc((call / px - 1) * 100, 0) + '. ') + (cost > 0 ? 'Borrowing and dividends cost ' + usd(cost * n, 0) + ' in ' + days + ' days.' : '')),
      dtc !== null ? para('It would take ' + dtc.toFixed(1) + ' days of normal trading to buy back all the shares sold short. ' + (dtc >= 5 ? 'That is crowded. Good news could start a rush to buy.' : dtc >= 3 ? 'That is a lot. Be careful before earnings.' : 'That is not crowded.')) : null]);
  });

  // ---------- Soros ----------
  tool('premium', function (f, out) {
    var a = val(f, 'a', 0), px = val(f, 'px', 0), s = Math.max(0, val(f, 's', 0)) / 100, r = val(f, 'r', 0) / 100, n = Math.round(Math.min(10, Math.max(1, val(f, 'n', 1)))), k = px / a, rows = [['Start', usd(a)].concat(r ? [usd(a * r)] : [])], v = a;
    if (!(a > 0) || !(px > 0)) { put(out, [para('Type the assets and the price.')]); return; }
    for (var i = 1; i <= n; i++) { v = (v + s * v * k) / (1 + s); rows.push(['Round ' + i, usd(v)].concat(r ? [usd(v * r)] : [])); } // each round at the same ratio of price to assets
    var g = v / a - 1;
    put(out, [para(strong(Math.abs(g) < 0.0005 ? 'Nothing changes for the old owners.' : g > 0 ? 'Each old share now has ' + pc(g * 100, 0) + ' more behind it.' : 'Each old share now has ' + pc(-g * 100, 0) + ' less behind it.'), g > 0.0005 ? ' The new buyers paid for that. It lasts as long as others pay ' + k.toFixed(1) + ' times what the assets are worth.' : g < -0.0005 ? ' The same machine now runs backwards. Growing makes the owners poorer, so it has to stop, and the story ends.' : ''),
      table(['Per share', 'Assets'].concat(r ? ['Profit'] : []), rows)]);
  });
  tool('deal', function (f, out) {
    var a = val(f, 'p1', 0), b = val(f, 'p2', 0), s = Math.max(0, val(f, 's', 0)) / 100;
    if (!(a > 0) || !(b > 0)) { put(out, [para('Type both P/Es.')]); return; }
    var g = (1 + s * a / b) / (1 + s) - 1, mix = (1 + s) / (1 / a + s / b);
    put(out, [para(strong('Profit per share ' + (Math.abs(g) < 0.0005 ? 'does not change.' : g > 0 ? 'rises ' + pc(g * 100, 0) + '.' : 'falls ' + pc(-g * 100, 0) + '.')), g > 0.0005 ? ' Neither business has grown.' : g < -0.0005 ? ' Its shares are too cheap to pay with.' : ''),
      para('Together the two are worth the same as before only at a P/E of ' + mix.toFixed(1) + '. If the market still pays ' + a + ' times profit, the stock rises ' + pc(g * 100, 0) + ' for no reason, and the next deal gets easier.')]);
  });

  // ---------- Damodaran ----------
  document.querySelectorAll('select[name=risk]').forEach(function (s) { s.addEventListener('input', function () { s.form.elements.r0.value = s.value; }); });
  function verdict(v, price) {
    if (!(price > 0)) return ['Type a price to compare.'];
    var d = (v / price - 1) * 100;
    return Math.abs(d) <= 10 ? ['That is within 10% of the price of ' + usd(price) + ', too close to call.'] : ['The price is ' + usd(price) + ', so on this story the stock is ' + (d > 0 ? 'cheap: worth ' + pc(d, 0) + ' more than it costs.' : 'expensive: worth ' + pc(-d, 0) + ' less than it costs.')];
  }
  tool('value', function (f, out) {
    var rf = +f.dataset.rf, p = { rf: rf, rT: +f.dataset.grown };
    ['g', 'm0', 'mT', 'r0', 'fail', 'rev', 'cash', 'debt', 'sh', 's2c', 'tax', 'gT'].forEach(function (k) { p[k] = val(f, k, 0); });
    p.edge = +f.elements.edge.value; p.fail = Math.min(100, Math.max(0, p.fail)); p.gT = Math.min(p.gT, rf);
    var price = val(f, 'price', 0);
    if (!(p.rev > 0 && p.sh > 0 && p.s2c > 0) || Math.min(p.r0, p.rT) <= p.gT + 0.5) { put(out, [para('Sales, shares and extra sales for each $1 invested must be above zero, and the return investors need must be higher than final growth.')]); return; }
    var v = story(p), at = function (o) { var q = {}; for (var k in p) q[k] = p[k]; for (k in o) q[k] = o[k]; return story(q).share; };
    var box = el('div', null, 'panel'), ok = v.share > 0;
    box.append(ok ? para(strong('Worth about ' + usd(v.share) + ' a share. '), verdict(v.share, price)[0]) : para(strong('On this story the shares are worth nothing. '), v.value > 0 ? 'The business is worth less than its debt.' : 'It uses more cash than it ever brings in.'));
    if (price > 0) {
      var lo = -20, hi = 80, t;
      if (at({ g: hi }) < price) t = 'Even 80% growth a year for five years would not justify the price with these margins and risk.';
      else if (at({ g: lo }) > price) t = 'The price would make sense even if sales shrank by 20% a year.';
      else if (at({ g: 5 }) > at({ g: 10 })) t = 'With these margins, growing faster makes it worth less: the money it has to invest earns too little.';
      else { for (var i = 0; i < 60; i++) { var m = (lo + hi) / 2; if (at({ g: m }) < price) lo = m; else hi = m; } t = 'To be worth today’s price, sales would have to grow ' + pc(lo) + ' a year for five years. Your story says ' + pc(p.g) + '.'; }
      box.append(para(strong('What the market assumes: '), t));
    }
    if (v.value > 0 && v.share > 0) box.append(para(pc(v.late / v.value * 100, 0) + ' of the value comes from after year ten, which is why final growth and lasting edge matter so much.'));
    var gs = [p.g - 5, p.g, p.g + 5], ms = [p.mT * 0.8, p.mT, p.mT * 1.2];
    var grid = table(['Value a share if…'].concat(ms.map(function (x) { return 'margin is ' + pc(x); })), gs.map(function (g) { return ['growth is ' + pc(g)].concat(ms.map(function (m) { return usd(Math.max(0, at({ g: g, mT: m }))); })); }));
    var d = el('details', null, 'more'), M = function (x) { return usd(x, 0); };
    d.append(el('summary', 'Year by year, $ million'), table(['Year', 'Sales', 'Operating profit after tax', 'Invested for growth', 'Free cash flow'], v.rows.map(function (r, i) { return [String(i + 1), M(r.rev), M(r.after), M(r.inv), M(r.cash)]; })));
    put(out, [box, p.mT > 0 ? grid : '', d]);
  });
  tool('bank', function (f, out) {
    var p = {}; ['b', 'roe', 'roeT', 'pay', 'r0', 'gT'].forEach(function (k) { p[k] = val(f, k, 0); });
    if (!(p.b > 0) || p.r0 <= p.gT + 0.5) { put(out, [para('Equity must be above zero, and the return you need must be higher than final growth.')]); return; }
    var v = Math.max(0, bankValue(p));
    put(out, [para(strong('Worth about ' + usd(v) + ' a share, or ' + (v / p.b).toFixed(1) + ' times book value. '), verdict(v, val(f, 'price', 0))[0])]);
  });

  // ---------- forms that are kept in this browser (and scored) ----------
  var SCORE = {
    fisher: function (a, q) {
      if (a.f15 === 'n') return ['Stop here', 'He would not own a company whose managers he did not trust, whatever else was good about it.'];
      if (q.open) return ['So far', q.yes + ' yes, ' + q.no + ' no, ' + q.unsure + ' unknown. ' + q.open + ' to go.'];
      if (q.unsure > 5 || a.f15 === 'u') return ['Not enough homework yet', (q.unsure === 1 ? 'One answer is' : q.unsure + ' answers are') + ' still unknown' + (a.f15 === 'u' ? ', including honesty' : '') + '. Ask customers, suppliers, former employees and competitors before you decide.'];
      if (q.yes >= 12) return ['An outstanding candidate', q.yes + ' of 15. Now wait for a good moment, such as temporary trouble or a costly new launch, and plan to hold it for years.'];
      return ['Not good enough for him', q.yes + ' of 15. He allowed only a very few misses.'];
    },
    pabrai: function (a, q) {
      if (q.no) return ['Pass', 'He needs seven clear yes answers. Passing costs nothing, and another idea will come.'];
      if (q.open) return ['So far, so good', q.open + ' to go.'];
      if (q.unsure) return ['Not yet', 'Turn every “don’t know” into a yes, or move on.'];
      return ['A bet worth making', 'Seven yes answers are rare. Size it with the calculator above and write down why.'];
    },
    ltcm: function (a, q) {
      if (q.no) return ['Do not borrow for this', 'Each no is a way to be right in the end and still lose everything first.'];
      if (q.open) return ['So far, so good', q.open + ' to go.'];
      if (q.unsure) return ['Not yet', 'Find out first. The lender will not wait while you do.'];
      return ['You could survive being wrong', 'That is the first requirement. It does not make this a good investment.'];
    },
    boom: function (a, q) {
      if (a.b1 === 'n') return ['Not this kind of boom', 'The price does not feed the business. It can still be too high, and the other pages help with that.'];
      if (q.open) return ['So far', q.yes + ' yes, ' + q.no + ' no. ' + q.open + ' to go.'];
      if (a.b1 !== 'y') return ['Answer the first question first', 'Look at the cash flow statement: how much came from selling shares and from loans in the past three years?'];
      if (a.b8 === 'y') return ['It is running backwards', 'The low price now hurts the business. This usually goes further than seems reasonable, and then too far. Survivors can become bargains.'];
      if (a.b7 === 'y') return ['It may be turning', 'He watched for this moment. The price no longer believes the news.'];
      if (a.b5 === 'y' || a.b6 === 'y') return ['Late', 'It needs more money and more believers all the time. What lifted it can now drop it.'];
      if (a.b3 === 'y' || a.b4 === 'y') return ['In full swing', 'Belief is strong and the price helps. It can run much longer than you think. Decide now what would make you leave.'];
      return ['Early', a.b2 === 'y' ? 'A real trend, and a price that helps it along. Few people have noticed yet.' : 'The price helps, but nothing real stands behind it so far.'];
    },
    cheap: function (a, q) {
      if (a.k7 === 'n') return ['Do not buy it', 'If a lower price would scare you, you do not know what it is worth.'];
      if (q.open) return ['So far', q.yes + ' yes, ' + q.no + ' no, ' + q.unsure + ' unknown. ' + q.open + ' to go.'];
      if (a.k1 !== 'y') return ['Find the seller first', 'Until you know why it is cheap, assume that somebody knows more than you.'];
      if (a.k3 === 'n') return ['The price itself is a danger', 'A company that needs money can be ruined by a low share price. He would ask for a much bigger discount or stay away.'];
      if (q.yes >= 6) return ['Looks like a real bargain', q.yes + ' of 8. Buy a part now and keep some money for a lower price.'];
      return ['Cheap, but not safe', q.yes + ' of 8. Wait for a lower price or for something that closes the gap.'];
    },
    short: function (a, q) {
      if (a.h1 === 'n') return ['Not now', 'He does not sell short in a rising market, whatever the chart looks like.'];
      if (q.no) return ['Leave it alone', q.no + (q.no === 1 ? ' answer is' : ' answers are') + ' no. There will be another one.'];
      if (q.open) return ['So far, so good', q.open + ' to go.'];
      if (q.unsure) return ['Not yet', 'Find out first. Here time costs money.'];
      return ['It passes his rules', 'Set the give-up price with your broker at the same moment as the sale.'];
    },
    turn: function (a, q) {
      if (a.t1 === 'n') return ['Leave it', 'A cycle comes back. An industry that is ending does not.'];
      if (a.t4 === 'n') return ['Too dangerous', 'It may not be there when the good times return. Lenders usually get the recovery, not the owners of the old shares.'];
      if (q.open) return ['So far', q.yes + ' yes, ' + q.no + ' no, ' + q.unsure + ' unknown. ' + q.open + ' to go.'];
      if (a.t2 !== 'y') return ['Watch it, do not buy it', 'Without a reason you can see, you are only guessing that it cannot get worse. It can.'];
      if (q.unsure > 2) return ['More homework first', q.unsure + ' answers are unknown. The last quarterly report and the call with analysts hold most of them.'];
      if (a.t5 === 'n') return ['Mind the new shares', 'The company may recover without you. Work out your share after the next sale of stock.'];
      if (q.yes >= 7) return ['He would be interested', q.yes + ' of 8. Write down your selling price now, and what would prove you wrong. Keep the amount small enough to lose.'];
      return ['Not yet', q.yes + ' of 8. Come back after the next quarterly report.'];
    },
    signs: function (a, q) {
      if (a.s6 === 'n') return ['Start with the auditor', 'Find out exactly why it changed before you look at anything else.'];
      if (q.open) return ['So far', q.yes + ' yes, ' + q.no + ' no, ' + q.unsure + ' unknown. ' + q.open + ' to go.'];
      if (q.no >= 3) return ['Too many questions', q.no + ' answers are no. You do not have to prove anything. There are thousands of other stocks.'];
      if (q.unsure >= 3) return ['Not read closely enough yet', q.unsure + ' answers are unknown. All of them can be found in the annual report, the proxy statement and the last few presentations.'];
      if (q.no) return ['Look into it', 'Find the reason for each no in the notes. If the report does not explain it, ask investor relations.'];
      return ['Nothing stands out', 'That is no guarantee, but the obvious places are clean.'];
    },
    buffett: function (a, q) {
      if (a.q1 === 'n') return ['Stop here', 'It is outside your circle. He passed on most companies for this reason alone.'];
      if (q.open) return ['So far', q.yes + ' yes, ' + q.no + ' no, ' + q.unsure + ' unknown. ' + q.open + ' to go.'];
      if (q.unsure > 1) return ['More homework first', q.unsure + ' answers are unknown. The annual report and the last few letters to shareholders hold most of them.'];
      if (a.q6 === 'n') return ['Good company, wrong price', 'Put it on a list with the price you would pay, and wait. Waiting costs nothing.'];
      if (q.yes === 6) return ['Worth owning by his questions', 'Write down why you bought and what would prove you wrong. Then try to leave it alone for years.'];
      return ['Not yet', q.yes + ' of 6. A weak business or a boss you do not trust is hard to fix by paying less.'];
    },
    spin: function (a, q) {
      if (a.p3 === 'n') return ['Be careful', 'If the people in charge own little of it, he loses interest fast.'];
      if (q.open) return ['So far', q.yes + ' yes, ' + q.no + ' no, ' + q.unsure + ' unknown. ' + q.open + ' to go.'];
      if (q.unsure > 2) return ['Read the filing first', q.unsure + ' answers are unknown, and nearly all of them are in the Form 10.'];
      if (q.yes >= 5) return ['Worth real work', q.yes + ' of 7. Now put a value on it and compare that with the price.'];
      return ['An ordinary spin-off', q.yes + ' of 7. The average one has done fine, but nothing here says this one is special.'];
    },
    bubble: function (a, q) {
      if (q.open) return ['So far', q.yes + ' yes, ' + q.no + ' no. ' + q.open + ' to go.'];
      if (q.yes >= 6) return ['It looks like a bubble', q.yes + ' of 7. The US in 2000 and 2007 and Japan in 1989 had all seven. A bubble can still grow for years before it bursts.'];
      if (q.yes >= 4) return ['Partly a bubble', q.yes + ' of 7. Past cases such as Spain in 2007 had only four. Do not own it with borrowed money.'];
      return ['Not a bubble by his test', q.yes + ' of 7. It can still fall. Prices do that without a bubble too.'];
    },
    bogle: function (a, q) {
      if (q.open) return ['So far', q.yes + ' yes, ' + q.no + ' no. ' + q.open + ' to go.'];
      if (!q.no && !q.unsure) return ['Stay the course', 'Nothing to fix. Come back in a year.'];
      return [(q.no + q.unsure) + ((q.no + q.unsure) === 1 ? ' thing to fix' : ' things to fix'), 'Start with costs, then with anything that is more than a tenth of your money.'];
    },
    cycle: function (a, q) {
      if (q.open) return ['So far', q.yes + ' yes, ' + q.no + ' no, ' + q.unsure + ' unknown. ' + q.open + ' to go.'];
      if (a.c5 === 'n') return ['The cycle may not turn', 'If the weak ones cannot close, the glut can last for decades.'];
      if (q.unsure > 3) return ['Count first', q.unsure + ' answers are unknown. Without the supply side this is a bet on demand.'];
      if (q.yes >= 7) return ['Supply is on your side', q.yes + ' of 9. Now check what the stock costs. It can still take years.'];
      if (q.yes >= 4) return ['Not yet', q.yes + ' of 9. See which answers are no, and look again in a year.'];
      return ['Everyone is building', q.yes + ' of 9. This is the part of the circle where the money is lost.'];
    },
    outsiders: function (a, q) {
      if (q.open) return ['So far', q.yes + ' yes, ' + q.no + ' no, ' + q.unsure + ' unknown. ' + q.open + ' to go.'];
      if (q.unsure > 3) return ['Read more first', q.unsure + ' answers are unknown. The last five letters to shareholders and the proxy statement hold most of them.'];
      if (q.yes >= 8) return ['Thinks like an owner', q.yes + ' of 10. That is rare. The price you pay still matters.'];
      if (q.yes >= 5) return ['Mixed', q.yes + ' of 10. See which answers are no, and whether they are getting better.'];
      return ['An ordinary boss', q.yes + ' of 10. The cash the business makes may not reach you.'];
    }
  };
  document.querySelectorAll('form[data-save]').forEach(function (f) {
    var KEY = f.dataset.save, status = f.querySelector('[data-status]'), qs = [].slice.call(f.querySelectorAll('[data-q]')), say = f.querySelector('[data-verdict]'), list = f.querySelector('[data-reasons]');
    var fields = function () { return [].filter.call(f.elements, function (x) { return x.name; }); };
    var ans = function (q) { var c = q.querySelector('input:checked'); return c ? c.value : ''; }, text = function (q) { return q.querySelector('legend').textContent; };
    function result() {
      var a = {}, q = { yes: 0, no: 0, unsure: 0, open: 0 };
      qs.forEach(function (x) { var v = ans(x); a[x.dataset.q] = v; q[v === 'y' ? 'yes' : v === 'n' ? 'no' : v === 'u' ? 'unsure' : 'open']++; });
      return qs.length && q.open < qs.length ? SCORE[f.dataset.score](a, q) : null;
    }
    function run() {
      if (!say) return;
      var r = result(); put(say, r ? [strong(r[0] + '. '), r[1]] : ['Answer the questions above and the result appears here.']);
      put(list, qs.filter(function (q) { return ans(q) === 'n'; }).map(function (q) { return el('li', 'No: ' + text(q)); }));
    }
    function save() {
      var o = {}; fields().forEach(function (x) { if (x.type === 'radio') { if (x.checked) o[x.name] = x.value; } else if (x.value) o[x.name] = x.value; });
      try { localStorage.setItem(KEY, JSON.stringify(o)); } catch (e) { /* private mode */ }
    }
    var kept = {}; try { kept = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { kept = {}; }
    // A ticker typed on this visit starts a new form instead of showing answers about another company.
    var id = f.querySelector('input[type=text]'), fresh = id && id.value && kept[id.name] && kept[id.name].toUpperCase() !== id.value.toUpperCase();
    if (!fresh) fields().forEach(function (x) { if (!(x.name in kept)) return; if (x.type === 'radio') x.checked = x.value === kept[x.name]; else x.value = kept[x.name]; });
    f.addEventListener('input', function () { status.textContent = ''; run(); save(); });
    f.addEventListener('submit', function (ev) { ev.preventDefault(); });
    f.querySelector('[data-copy]').addEventListener('click', function () {
      var r = result(), L = [f.dataset.title, new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' }), ''], blocked = function () { status.textContent = 'Copying is blocked in this browser.'; };
      if (r) L.push('Result: ' + r[0] + '. ' + r[1], '');
      qs.forEach(function (q) { L.push({ y: '[yes] ', n: '[no] ', u: '[?] ' }[ans(q)] || '[ ] ', text(q)); });
      var T = []; for (var i = 0; i < L.length; i++) T.push(/^\[.*\] $/.test(L[i]) ? L[i] + L[++i] : L[i]);
      fields().forEach(function (x) { if (x.type !== 'radio' && x.value) T.push('', x.name + ': ' + x.value); });
      T.push('', location.origin + location.pathname);
      if (!navigator.clipboard) { blocked(); return; }
      navigator.clipboard.writeText(T.join('\n')).then(function () { status.textContent = 'Copied. Paste it into your notes.'; }, blocked);
    });
    f.querySelector('[data-clear]').addEventListener('click', function () {
      fields().forEach(function (x) { if (x.type === 'radio') x.checked = false; else x.value = ''; });
      try { localStorage.removeItem(KEY); } catch (e) { /* ignore */ }
      run(); status.textContent = 'Cleared.';
    });
    run();
  });
})();
