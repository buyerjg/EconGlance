// Email sign-up forms: send without leaving the page; the form still works without JavaScript.
(function () {
  document.querySelectorAll('form[data-subscribe]').forEach((form) => {
    if (form.dataset.bound) return;
    form.dataset.bound = '1';
    const msg = form.querySelector('.sub-msg');
    const button = form.querySelector('button');
    form.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const data = Object.fromEntries(new FormData(form).entries());
      button.disabled = true;
      msg.textContent = 'Sending…';
      try {
        if (window.ttTurnstile) data.cf_token = await window.ttTurnstile(form);
        const res = await fetch('/api/subscribe', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-TT-Client': 'web' },
          body: JSON.stringify(data),
        });
        const r = await res.json();
        msg.textContent = r.message || (r.ok ? 'Check your inbox to confirm your email.' : 'Something went wrong. Please try again.');
        form.classList.toggle('done', !!r.ok);
        if (r.ok) form.querySelector('input[type=email]').value = '';
      } catch (e) {
        msg.textContent = 'We couldn’t reach the server. Check your connection and try again.';
      }
      button.disabled = false;
    });
  });
})();
