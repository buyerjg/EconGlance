// Native date and month boxes show the visitor's browser language. Replace them with English Month / Day / Year lists.
// The original input stays in the form (hidden) and keeps its YYYY-MM-DD or YYYY-MM value, so page scripts and form links work unchanged.
(function () {
  var MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  var native = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value');
  var two = function (n) { return ('0' + n).slice(-2); };

  document.querySelectorAll('input[type=date], input[type=month]').forEach(function (inp) {
    var hasDay = inp.type === 'date', now = new Date().getFullYear(), box = document.createElement('span');
    var list = function (name) { var s = document.createElement('select'); s.setAttribute('aria-label', name); s.add(new Option(name, '')); box.append(s); return s; };
    var get = function () { return native.get.call(inp); };
    box.className = 'ymd';
    var m = list('Month'), d = hasDay ? list('Day') : null, y = list('Year');
    MONTHS.forEach(function (n, i) { m.add(new Option(n, two(i + 1))); });
    if (d) for (var i = 1; i < 32; i++) d.add(new Option(i, two(i)));

    function years() {
      var keep = y.value, lo = +inp.min.slice(0, 4) || now - 1, hi = +inp.max.slice(0, 4) || Math.max(lo, now + 10);
      y.length = 1;
      for (var n = lo; n <= hi; n++) y.add(new Option(n, n), inp.max ? 1 : null); // past-only lists start with the latest year
      pick(keep);
    }
    function pick(v) { if (v && ![].some.call(y.options, function (o) { return o.value === v; })) y.add(new Option(v, v)); y.value = v; }
    function show() { var p = get().split('-'); pick(p[0] || ''); m.value = p[1] || ''; if (d) d.value = p[2] || ''; }

    box.addEventListener('change', function () {
      var v = '';
      if (y.value && m.value && (!d || d.value)) {
        v = y.value + '-' + m.value;
        if (d) v += '-' + two(Math.min(+d.value, new Date(+y.value, +m.value, 0).getDate()));
        if (inp.min && v < inp.min) v = inp.min;
        if (inp.max && v > inp.max) v = inp.max;
      }
      native.set.call(inp, v);
      if (v) show();
      ['input', 'change'].forEach(function (t) { inp.dispatchEvent(new Event(t, { bubbles: true })); });
    });
    // Keep the lists in step when a page script sets or clears the value, or changes the allowed range.
    Object.defineProperty(inp, 'value', { configurable: true, get: get, set: function (v) { native.set.call(inp, v); show(); } });
    new MutationObserver(function () { years(); show(); }).observe(inp, { attributes: true, attributeFilter: ['min', 'max'] });
    window.addEventListener('pageshow', show);

    years(); show();
    inp.style.display = 'none';
    inp.after(box);
  });
})();
