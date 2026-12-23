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
  if (typeof module !== 'undefined') { module.exports = { opsValue: opsValue, story: story, bankValue: bankValue, kelly: kelly, grow: grow, swap: swap }; return; }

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
    var c = (val(f, 'er', 0) + val(f, 'adv', 0) + val(f, 'turn', 0) / 100) / 100, x = val(f, 'idx', 0) / 100;
    var free = grow(a, m, y, r, 0, 0), mine = grow(a, m, y, r, c, load), idx = grow(a, m, y, r, x, 0), inn = a + m * Math.round(y * 12);
    if (!(inn > 0) || !(free > 0)) { put(out, [para('Type an amount to invest.')]); return; }
    var keep = function (v) { return free > inn ? pc((v - inn) / (free - inn) * 100, 0) : '—'; };
    put(out, [para(strong('Your costs take ' + usd(free - mine, 0) + '.'), ' The index fund takes ' + usd(free - idx, 0) + '. The difference is ' + usd(idx - mine, 0) + ' of your money after ' + y + ' years.'),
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
