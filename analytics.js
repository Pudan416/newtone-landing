// Website only. Never queue page views or clicks before opt-in.
(() => {
  if (location.hostname !== 'newtone.pudan.me' || location.protocol !== 'https:') return;

  const id = 'G-HX6C8CTSVR';
  const key = 'newtone.analytics.v1';
  const note = document.querySelector('#analytics-note');
  const settings = document.querySelector('#analytics-settings');
  const file = document.querySelector('dialog a[download$=".dmg"]');
  let active = false;
  let loaded = false;
  let source;

  function choice() {
    try { return localStorage.getItem(key); } catch { return null; }
  }

  function apply(allow) {
    if (active === allow) return;
    active = allow;
    window['ga-disable-' + id] = !allow;
    if (!allow) {
      window.gtag('consent', 'update', { analytics_storage: 'denied' });
      for (const item of document.cookie.split(';')) {
        const name = item.trim().split('=')[0];
        if (name.startsWith('newtone_ga')) {
          document.cookie = name + '=; Max-Age=0; Path=/; Secure; SameSite=Lax';
        }
      }
      return;
    }
    // Re-enable the existing tag without sending another page view.
    if (loaded) {
      window.gtag('consent', 'update', { analytics_storage: 'granted' });
      return;
    }
    loaded = true;
    window.dataLayer = window.dataLayer || [];
    window.gtag = function () { window.dataLayer.push(arguments); };
    window.gtag('consent', 'default', {
      analytics_storage: 'granted', ad_storage: 'denied',
      ad_user_data: 'denied', ad_personalization: 'denied'
    });
    window.gtag('js', new Date());
    window.gtag('config', id, {
      cookie_domain: 'none', cookie_prefix: 'newtone',
      allow_google_signals: false, allow_ad_personalization_signals: false,
      page_location: location.origin + location.pathname
    });
    const script = document.createElement('script');
    script.async = true;
    script.src = 'https://www.googletagmanager.com/gtag/js?id=' + id;
    document.head.append(script);
  }

  function show(open) {
    note.hidden = !open;
    settings.setAttribute('aria-expanded', String(open));
  }

  function sync() {
    const saved = choice();
    apply(saved === 'yes');
    show(saved !== 'yes' && saved !== 'no');
  }

  settings.hidden = false;
  settings.onclick = () => {
    show(note.hidden);
    if (!note.hidden) note.querySelector('button').focus({preventScroll:true});
  };
  note.querySelectorAll('button').forEach(button => {
    button.onclick = () => {
      try { localStorage.setItem(key, button.value); } catch {}
      apply(button.value === 'yes');
      show(false);
    };
  });
  window.addEventListener('storage', e => {
    if (e.key === key || e.key === null) sync();
  });
  window.addEventListener('pageshow', e => { if (e.persisted) sync(); });
  sync();

  function track(name) {
    window.gtag('event', name, { file_name: file.download, link_id: source });
  }
  document.querySelectorAll('[data-download]').forEach(button => {
    button.addEventListener('click', () => {
      if (!active) return;
      source = button.closest('.hero') ? 'hero' : 'lower';
      track('newtone_download_open');
    });
  });
  file.addEventListener('click', () => {
    if (active) track('newtone_download_click');
  });
})();
