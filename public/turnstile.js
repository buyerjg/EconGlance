// Cloudflare Turnstile: an invisible check that the person submitting a form is not a bot.
// window.ttTurnstile() resolves to a token, or to '' when Turnstile is off or can't load
// (the server decides what to do without one).
(function () {
  const SITEKEY = '0x4AAAAAAGjcfa7CvePcTvUb';  // public site key from Cloudflare → Turnstile; empty = off
  let loading = null;
  function load() {
    if (window.turnstile) return Promise.resolve();
    if (!loading) {
      loading = new Promise((resolve, reject) => {
        const s = document.createElement('script');
        s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
        s.async = true;
        s.onload = resolve;
        s.onerror = reject;
        document.head.appendChild(s);
      });
    }
    return loading;
  }
  window.ttTurnstile = async function (form) {
    if (!SITEKEY) return '';
    try {
      await load();
      let box = form.querySelector('.ts-box');
      if (!box) {
        box = document.createElement('div');
        box.className = 'ts-box';
        form.appendChild(box);
      }
      return await new Promise((resolve) => {
        const timer = setTimeout(() => resolve(''), 15000);
        if (box.dataset.id) window.turnstile.remove(box.dataset.id);
        box.dataset.id = window.turnstile.render(box, {
          sitekey: SITEKEY,
          appearance: 'interaction-only',  // shown only if Cloudflare needs the person to click
          callback: (t) => { clearTimeout(timer); resolve(t); },
          'error-callback': () => { clearTimeout(timer); resolve(''); },
        });
      });
    } catch (e) {
      return '';
    }
  };
})();
