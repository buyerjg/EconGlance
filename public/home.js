// Home page: relative "updated" times and the slowly rotating release spotlight.
(function () {
  var now = Date.now();
  document.querySelectorAll('time[datetime]').forEach(function (t) {
    var d = new Date(t.getAttribute('datetime')).getTime();
    if (!isFinite(d)) return;
    var mins = Math.round((now - d) / 60000), text;
    if (t.hasAttribute('data-day')) {
      var days = Math.floor((new Date().setHours(0, 0, 0, 0) - new Date(d).setHours(0, 0, 0, 0)) / 864e5);
      text = days <= 0 ? 'Today' : days === 1 ? 'Yesterday' : days < 7 ? days + ' days ago' : new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    } else if (mins < 1) text = 'just now';
    else if (mins < 60) text = mins + ' min ago';
    else if (mins < 48 * 60) text = Math.round(mins / 60) + ' hr ago';
    else text = Math.round(mins / 1440) + ' days ago';
    t.textContent = text;
    t.title = new Date(d).toLocaleString();
  });

  var spot = document.querySelector('.spot');
  if (!spot) return;
  var items = spot.querySelectorAll('li');
  if (items.length < 2) return;
  spot.classList.add('rot');
  var i = 0, timer = null;
  function show(n) {
    i = (n + items.length) % items.length;
    items.forEach(function (li, k) { li.hidden = k !== i; });
  }
  show(0);
  var still = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function start() { if (!still && !timer) timer = setInterval(function () { show(i + 1); }, 6000); }
  function stop() { clearInterval(timer); timer = null; }
  spot.addEventListener('mouseenter', stop);
  spot.addEventListener('mouseleave', start);
  spot.addEventListener('focusin', stop);
  spot.addEventListener('focusout', start);
  spot.querySelectorAll('[data-spot]').forEach(function (b) {
    b.addEventListener('click', function () { show(i + +b.getAttribute('data-spot')); });
  });
  start();
})();
