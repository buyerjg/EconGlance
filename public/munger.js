// Munger playbooks: price check on the stock screen, the decision checklist, and the "sitting still" calculator.
(function () {
  var usd = function (v) { return '$' + Math.round(v).toLocaleString('en-US'); };
  var pc = function (v, d) { return v.toFixed(d == null ? 1 : d) + '%'; };

  // Price check: cash yield, and the growth a buyer needs. r = y(1+g) + g, so g = (r - y) / (1 + y).
  document.querySelectorAll('[data-munger-price]').forEach(function (f) {
    var cps = +f.dataset.cps, bond = +f.dataset.bond, past = f.dataset.past === '' ? null : +f.dataset.past, out = f.parentNode.querySelector('[data-munger-out]');
    function run() {
      var p = +f.elements.price.value, r = +f.elements.want.value;
      if (!(p > 0) || !(r > 0)) { out.textContent = ''; return; }
      var y = cps / p * 100, g = (r - y) / (100 + y) * 100;
      var t = 'At $' + p.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' the company earns you ' + pc(y) + ' a year in free cash flow' + (bond ? ', against ' + pc(bond, 2) + ' from a 10-year Treasury' : '') + '. ';
      t += g <= 0 ? 'That is already enough for ' + pc(r) + ' a year even if the cash never grows.' : 'To earn ' + pc(r) + ' a year, its cash per share would have to grow ' + pc(g) + ' a year without end.';
      if (past !== null && g > 0) t += ' Over the past seven years it ' + (past >= 0 ? 'grew ' + pc(past) : 'shrank ' + pc(-past)) + ' a year.';
      if (g > 5) t += ' Hardly any company can grow faster than about 5% a year forever, because it would outgrow the economy.';
      out.textContent = t;
    }
    f.addEventListener('input', run);
    f.addEventListener('submit', function (ev) { ev.preventDefault(); run(); });
    run();
  });

  // Sitting still: same investment, different amounts of activity.
  document.querySelectorAll('[data-munger-sit]').forEach(function (f) {
    var out = document.querySelector('[data-munger-sit-out]');
    var num = function (k, lo, hi) { var v = +f.elements[k].value; return Math.min(hi, Math.max(lo, isFinite(v) ? v : 0)); };
    function run() {
      var a = num('amt', 0, 1e12), n = Math.round(num('yrs', 1, 60)), r = num('ret', 0, 30) / 100, t = num('tax', 0, 60) / 100, net = (1 + r) * (1 - num('fee', 0, 5) / 100) - 1;
      var atEnd = function (g) { var v = a * Math.pow(1 + g, n); return v - t * Math.max(0, v - a); };
      var yearly = function (g) { return a * Math.pow(1 + (g > 0 ? g * (1 - t) : g), n); };
      var rows = [['Buy once, sell at the end', atEnd(r)], ['Buy once, but pay the yearly fee', atEnd(net)], ['Sell and switch every year, paying tax each time', yearly(r)], ['Switch every year and pay the fee too', yearly(net)]];
      out.textContent = '';
      rows.forEach(function (x, i) {
        var tr = document.createElement('tr');
        [x[0], usd(x[1]), a > 0 ? pc((Math.pow(x[1] / a, 1 / n) - 1) * 100, 2) : '—'].forEach(function (c, j) {
          var td = document.createElement(j ? 'td' : 'th');
          if (j) td.className = 'num'; else td.scope = 'row';
          td.textContent = c;
          if (i && j === 1) { var d = document.createElement('div'); d.className = 'muted small'; d.textContent = usd(Math.max(0, rows[0][1] - x[1])) + ' less'; td.append(d); }
          tr.append(td);
        });
        out.append(tr);
      });
    }
    f.addEventListener('input', run);
    f.addEventListener('submit', function (ev) { ev.preventDefault(); run(); });
    run();
  });

  // Decision checklist
  var form = document.getElementById('munger-form');
  if (!form) return;
  var KEY = 'eg-munger', box = document.getElementById('verdict'), say = box.querySelector('[data-verdict]'), list = box.querySelector('[data-reasons]'), status = form.querySelector('[data-status]');
  var qs = [].slice.call(form.querySelectorAll('[data-q]')), signs = [].slice.call(form.querySelectorAll('.mq-sign'));
  var fields = function () { return [].filter.call(form.elements, function (x) { return x.name; }); };
  var ans = function (q) { var c = q.querySelector('input:checked'); return c ? c.value : ''; };
  var text = function (q) { return q.querySelector('legend').textContent; };
  var open = function (n) { return n + (n === 1 ? ' question' : ' questions'); };

  function verdict() {
    var no = { know: 0, biz: 0, people: 0, price: 0 }, left = 0, reasons = [];
    qs.forEach(function (q) { var a = ans(q); if (!a) left++; if (a === 'n') { no[q.closest('[data-group]').dataset.group]++; reasons.push(text(q)); } });
    var on = signs.filter(function (s) { return s.querySelector('input').checked; });
    if (left === qs.length && !on.length) return { head: '', body: 'Answer the questions above and the result appears here.', reasons: [], on: [] };
    var v;
    if (no.know) v = ['Too hard pile', 'You don’t know this one well enough yet. Study it more or let it go. Most ideas belong here, and passing on them costs nothing.'];
    else if (no.people) v = ['Pass', 'If you don’t trust the people or the accounts, a low price will not save you.'];
    else if (no.biz > 1) v = ['Pass', 'The business has more than one weak spot, and over the years you will earn about what the business earns.'];
    else if (on.length > 2) v = ['Wait', on.length + ' pressures are pushing you the same way. Put it aside for a week, then answer again from the start.'];
    else if (no.price) v = ['Not at this price, or not this much', 'You may have a good company at the wrong moment. Work out the price or the amount that would turn that answer into a yes, and write it down.'];
    else if (no.biz) v = ['Probably not', 'One part of the business worries you. Find out whether it is minor before you go further.'];
    else if (left) v = ['So far, so good', open(left) + ' to go.'];
    else v = ['Worth your best work', 'Nothing here rules it out, which is rarer than it sounds. Fill in the notes below before you do anything else.'];
    if (left && v[0] !== 'So far, so good') v[1] += ' (' + open(left) + ' still open.)';
    return { head: v[0], body: v[1], reasons: reasons, on: on };
  }
  function run() {
    var r = verdict();
    signs.forEach(function (s) { s.querySelector('.fix').hidden = !s.querySelector('input').checked; });
    say.textContent = '';
    if (r.head) { var b = document.createElement('strong'); b.textContent = r.head + '. '; say.append(b); }
    say.append(r.body);
    list.textContent = '';
    r.reasons.forEach(function (t) { var li = document.createElement('li'); li.textContent = 'No, or not sure: ' + t; list.append(li); });
  }
  function save() {
    var o = {};
    fields().forEach(function (x) { if (x.type === 'radio' || x.type === 'checkbox') { if (x.checked) o[x.name] = x.value; } else if (x.value) o[x.name] = x.value; });
    try { localStorage.setItem(KEY, JSON.stringify(o)); } catch (e) { /* private mode */ }
  }
  function restore() {
    var o = {};
    try { o = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { o = {}; }
    fields().forEach(function (x) { if (!(x.name in o)) return; if (x.type === 'radio' || x.type === 'checkbox') x.checked = x.value === o[x.name]; else x.value = o[x.name]; });
  }
  function asText() {
    var r = verdict(), stock = form.elements.stock.value, L = ['Munger decision checklist' + (stock ? ': ' + stock : ''), new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' }), ''];
    if (r.head) L.push('Result: ' + r.head, '');
    qs.forEach(function (q) { var a = ans(q); L.push((a === 'y' ? '[yes] ' : a === 'n' ? '[no]  ' : '[  ]  ') + text(q)); });
    if (r.on.length) { L.push('', 'Pressures on me right now:'); r.on.forEach(function (s) { L.push('- ' + s.querySelector('label').textContent.trim()); }); }
    [['right', 'What has to go right'], ['wrong', 'How I could lose the money for good'], ['exit', 'What would make me admit I was wrong'], ['again', 'Look at this again on']].forEach(function (k) { var v = form.elements[k[0]].value; if (v) L.push('', k[1] + ': ' + v); });
    return L.concat(['', 'https://econglance.com/playbooks/munger-decision-checklist']).join('\n');
  }
  form.addEventListener('input', function () { status.textContent = ''; run(); save(); });
  form.addEventListener('submit', function (ev) { ev.preventDefault(); });
  form.querySelector('[data-copy]').addEventListener('click', function () {
    var blocked = function () { status.textContent = 'Copying is blocked in this browser.'; };
    if (!navigator.clipboard) { blocked(); return; }
    navigator.clipboard.writeText(asText()).then(function () { status.textContent = 'Copied. Paste it into your notes or an email to yourself.'; }, blocked);
  });
  form.querySelector('[data-clear]').addEventListener('click', function () {
    form.reset();
    fields().forEach(function (x) { if (x.type === 'radio' || x.type === 'checkbox') x.checked = false; else x.value = ''; });
    try { localStorage.removeItem(KEY); } catch (e) { /* ignore */ }
    run(); status.textContent = 'Cleared.';
  });
  restore(); run();
})();
