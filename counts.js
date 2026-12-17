(() => {
  if (location.origin !== 'https://newtone.pudan.me') return;
  // Retire the old site-specific consent choice and cookies, without reading them.
  try {
    localStorage.removeItem('newtone.analytics.v1');
    for (const name of ['newtone_ga', 'newtone_ga_HX6C8CTSVR']) {
      document.cookie = name + '=; Max-Age=0; Path=/; Secure; SameSite=Lax';
    }
  } catch {}

  // Each request carries just one of three fixed event names.
  function count(body) {
    fetch('https://newtone.kostill.chatgpt.site/count', {
      method: 'POST', body, credentials: 'omit', referrerPolicy: 'no-referrer',
      cache: 'no-store', keepalive: true, redirect: 'error'
    }).catch(() => {});
  }

  function visible() {
    if (document.visibilityState !== 'visible' || document.prerendering) return;
    document.removeEventListener('visibilitychange', visible);
    document.removeEventListener('prerenderingchange', visible);
    count('view');
  }
  document.addEventListener('visibilitychange', visible);
  document.addEventListener('prerenderingchange', visible);
  visible();

  const dialog = document.querySelector('dialog[aria-labelledby="downloadTitle"]');
  document.querySelectorAll('[data-download]').forEach(button => {
    button.addEventListener('click', () => { if (dialog.open) count('open'); });
  });
  dialog.querySelector('a[download$=".dmg"]').addEventListener('click', () => count('dmg'));
})();
