// Look-through earnings: multiplies per-share figures by the visitor's share counts. Nothing leaves the browser.
(function () {
  var KEY = 'eg-look-through', PATH = '/playbooks/buffett-look-through-earnings';
  var S = { shares: {}, log: [] };
  try { S = Object.assign(S, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { /* private mode */ }
  function store() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* private mode */ } }
  function usd(v) { var a = Math.abs(v), d = a < 1000 ? 2 : 0; return (v < 0 ? '−' : '') + '$' + a.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d }); }

  var table = document.querySelector('[data-own-table]'), back = document.querySelector('[data-own-back]');
  if (!table) {
    var mine = Object.keys(S.shares).filter(function (t) { return S.shares[t] > 0; });
    if (back && mine.length) {
      var a = document.createElement('a');
      a.href = PATH + '?t=' + encodeURIComponent(mine.join(',')) + '#result';
      a.textContent = 'Open the statement you made before (' + mine.join(', ') + ')';
      back.appendChild(a); back.hidden = false;
    }
    return;
  }
  var rows = [].slice.call(table.querySelectorAll('[data-own]')), sum = document.querySelector('[data-own-sum]');
  var save = document.querySelector('[data-own-save]'), clear = document.querySelector('[data-own-clear]'), log = document.querySelector('[data-own-log]'), total = null;

  function run() {
    var paid = 0, partial = false, any = false; total = 0;
    rows.forEach(function (r) {
      var n = +r.querySelector('input').value, eps = +r.dataset.eps, out = r.querySelector('[data-out]');
      if (!(n > 0)) { out.textContent = '—'; return; }
      any = true; total += n * eps; out.textContent = usd(n * eps);
      if (r.dataset.dps === '') partial = true; else paid += n * +r.dataset.dps;
    });
    save.hidden = clear.hidden = !any;
    if (!any) { sum.textContent = 'Enter your share counts to see your total.'; total = null; return; }
    var kept = total - paid;
    sum.textContent = (total >= 0 ? 'Your companies earned ' + usd(total) + ' for you in their latest year. ' : 'Your companies lost ' + usd(-total) + ' on your behalf in their latest year. ') +
      (partial ? 'They paid you at least ' + usd(paid) + '; one or more did not report a dividend we can use.' :
        kept >= 0 ? 'They paid you ' + usd(paid) + ' and kept ' + usd(kept) + ' to use for you.' : 'They paid you ' + usd(paid) + ', which is ' + usd(-kept) + ' more than they earned.');
  }
  function showLog() {
    log.textContent = '';
    S.log.forEach(function (x, i) {
      var li = document.createElement('li'), d = document.createElement('span'), v = document.createElement('span'), p = S.log[i - 1];
      d.textContent = new Date(x.d + 'T12:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
      v.textContent = usd(x.v) + (p && p.v > 0 ? ' (' + (x.v >= p.v ? '+' : '−') + Math.abs((x.v / p.v - 1) * 100).toFixed(0) + '%)' : '');
      li.appendChild(d); li.appendChild(v); log.appendChild(li);
    });
  }
  rows.forEach(function (r) {
    var i = r.querySelector('input'), t = r.dataset.own;
    if (S.shares[t] > 0) i.value = S.shares[t];
    i.addEventListener('input', function () { if (+i.value > 0) S.shares[t] = +i.value; else delete S.shares[t]; store(); run(); });
  });
  save.addEventListener('click', function () {
    if (total === null) return;
    var n = new Date(), d = n.getFullYear() + '-' + ('0' + (n.getMonth() + 1)).slice(-2) + '-' + ('0' + n.getDate()).slice(-2);
    S.log = S.log.filter(function (x) { return x.d !== d; }).concat([{ d: d, v: Math.round(total * 100) / 100 }]).slice(-20);
    store(); showLog();
  });
  clear.addEventListener('click', function () { S = { shares: {}, log: [] }; store(); rows.forEach(function (r) { r.querySelector('input').value = ''; }); showLog(); run(); });
  showLog(); run();
})();
