// Graham stock screen: live price check and the stock/bond rebalancing helper.
(function () {
  var usd = function (v, d) { return '$' + v.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d }); };

  document.querySelectorAll('[data-graham]').forEach(function (f) {
    var eps = +f.dataset.eps, bv = +f.dataset.bv, cap = +f.dataset.cap, now = +f.dataset.now, out = f.querySelector('output');
    var side = function (p, c, name) { return c > 0 ? (p <= c ? 'Within ' + name + ' limit of ' + usd(c, 2) + '. ' : Math.round((p / c - 1) * 100) + '% above ' + name + ' limit of ' + usd(c, 2) + '. ') : ''; };
    function run() {
      var p = +f.elements.price.value;
      if (!(p > 0)) { out.textContent = ''; return; }
      out.textContent = (p / eps).toFixed(1) + ' times average earnings' + (bv > 0 ? ', ' + (p / bv).toFixed(2) + ' times book' : '') + '. ' + side(p, cap, 'the original') + side(p, now, 'today’s');
    }
    f.addEventListener('input', run);
    f.addEventListener('submit', function (ev) { ev.preventDefault(); run(); });
    run();
  });

  document.querySelectorAll('[data-graham-mix]').forEach(function (f) {
    var out = f.querySelector('output');
    function run() {
      var s = Math.max(0, +f.elements.s.value || 0), b = Math.max(0, +f.elements.b.value || 0), t = +f.elements.t.value, sum = s + b;
      if (!sum) { out.textContent = ''; return; }
      var w = s / sum * 100, move = s - sum * t / 100;
      if (Math.abs(w - t) < 5) out.textContent = 'You hold ' + w.toFixed(0) + '% in stocks, within five points of your target. Graham would leave it alone.';
      else out.textContent = 'You hold ' + w.toFixed(0) + '% in stocks. To get back to ' + t + '%, move about ' + usd(Math.abs(move), 0) + ' from ' + (move > 0 ? 'stocks to bonds.' : 'bonds to stocks.');
    }
    f.addEventListener('input', run);
    f.addEventListener('submit', function (ev) { ev.preventDefault(); run(); });
    run();
  });
})();
