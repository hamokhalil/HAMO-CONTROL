/* ==========================================================================
   HAMO CONTROL - app.js
   Application shell: navigation, routing, clock, theme/language, service worker.
   ========================================================================== */
(function (HC) {
  'use strict';

  const ui = HC.ui;
  const t = HC.t;

  HC.sections = HC.sections || {};

  const NAV = [
    { group: 'nav.group.overview', items: [{ id: 'dashboard', icon: 'grid' }] },
    { group: 'nav.group.network', items: [{ id: 'internet', icon: 'wifi' }] },
    { group: 'nav.group.data', items: [{ id: 'device', icon: 'device' }, { id: 'files', icon: 'folder' }] },
    { group: 'nav.group.system', items: [{ id: 'tools', icon: 'wrench' }, { id: 'performance', icon: 'activity' }, { id: 'security', icon: 'shield' }] },
    { group: 'nav.group.config', items: [{ id: 'settings', icon: 'settings' }] }
  ];

  const state = {
    current: null,
    section: null,
    sessionStart: Date.now(),
    installPrompt: null,
    timers: []
  };

  HC.app = {
    state: state,
    get currentId() { return state.current; },
    rerender: function () { mount(state.current, true); },
    navigate: function (id) { location.hash = '#/' + id; }
  };

  /* ------------------------------- Sidebar -------------------------------- */
  function buildNav() {
    const nav = document.getElementById('nav');
    nav.innerHTML = '';
    NAV.forEach((group) => {
      const title = document.createElement('div');
      title.className = 'nav-group-title';
      title.setAttribute('data-i18n', group.group);
      title.textContent = t(group.group);
      nav.appendChild(title);
      group.items.forEach((item) => {
        const a = document.createElement('a');
        a.className = 'nav-item';
        a.href = '#/' + item.id;
        a.dataset.section = item.id;
        a.innerHTML = ui.icon(item.icon) + '<span class="nav-label">' + ui.esc(t('nav.' + item.id)) + '</span>';
        a.addEventListener('click', () => { closeMobileNav(); });
        nav.appendChild(a);
      });
    });
  }

  function markActive(id) {
    ui.$$('.nav-item').forEach((a) => {
      a.classList.toggle('active', a.dataset.section === id);
      a.setAttribute('aria-current', a.dataset.section === id ? 'page' : 'false');
    });
  }

  function closeMobileNav() {
    document.body.classList.remove('nav-open');
    const overlay = document.querySelector('.nav-overlay');
    if (overlay) overlay.remove();
  }

  function openMobileNav() {
    document.body.classList.add('nav-open');
    if (!document.querySelector('.nav-overlay')) {
      const overlay = ui.el('div', { class: 'nav-overlay' });
      overlay.addEventListener('click', closeMobileNav);
      document.body.appendChild(overlay);
    }
  }

  /* ------------------------------- Routing -------------------------------- */
  function parseRoute() {
    const raw = (location.hash || '').replace(/^#\/?/, '').split('?')[0];
    return raw && HC.sections[raw] ? raw : 'dashboard';
  }

  function mount(id, force) {
    const sectionId = id || 'dashboard';
    if (!force && state.current === sectionId) return;
    if (state.section && typeof state.section.destroy === 'function') {
      try { state.section.destroy(); } catch (e) { console.error('destroy failed', e); }
    }
    state.current = sectionId;
    state.section = HC.sections[sectionId];
    const view = document.getElementById('view');
    view.innerHTML = '';
    view.scrollTop = 0;
    markActive(sectionId);
    document.title = t('nav.' + sectionId) + ' · ' + t('app.name');
    const titleEl = document.getElementById('pageTitle');
    if (titleEl) titleEl.textContent = t('nav.' + sectionId);
    if (!state.section) {
      view.innerHTML = '<div class="empty">' + ui.icon('alert') + '<div>' + ui.esc(t('msg.errorGeneric')) + '</div></div>';
      return;
    }
    try {
      state.section.render(view);
    } catch (err) {
      console.error('Section render failed:', err);
      view.innerHTML = '<div class="card"><div class="alert bad">' + ui.icon('alert') +
        '<div><strong>' + ui.esc(t('msg.errorGeneric')) + '</strong><div class="small mono">' + ui.esc(err && err.message ? err.message : String(err)) + '</div></div></div></div>';
    }
    HC.i18n.apply(view);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }

  /* ------------------------------- Topbar --------------------------------- */
  function startClock() {
    const timeEl = document.getElementById('clockTime');
    const dateEl = document.getElementById('clockDate');
    const dashClock = () => {
      const now = new Date();
      const locale = HC.fmtLocale();
      if (timeEl) timeEl.textContent = now.toLocaleTimeString(locale, { hour12: false });
      if (dateEl) {
        dateEl.textContent = now.toLocaleDateString(locale, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
      }
    };
    dashClock();
    const id = setInterval(dashClock, 1000);
    state.timers.push(id);
  }

  function updateConnChip() {
    const chip = document.getElementById('connChip');
    if (!chip) return;
    const online = navigator.onLine;
    chip.classList.toggle('ok', online);
    chip.classList.toggle('bad', !online);
    chip.innerHTML = '<span class="dot"></span><span class="hide-sm">' + ui.esc(online ? t('topbar.online') : t('topbar.offline')) + '</span>';
    chip.title = online ? t('topbar.online') : t('topbar.offline');
  }

  function wireTopbar() {
    const navBtn = document.getElementById('navToggle');
    if (navBtn) {
      navBtn.addEventListener('click', () => {
        if (window.matchMedia('(max-width: 900px)').matches) {
          if (document.body.classList.contains('nav-open')) closeMobileNav(); else openMobileNav();
        } else {
          document.body.classList.toggle('sidebar-collapsed');
          const collapsed = document.body.classList.contains('sidebar-collapsed');
          try { localStorage.setItem('hamo-control.sidebar', collapsed ? '1' : '0'); } catch (e) { /* ignore */ }
        }
      });
    }
    if (localStorage.getItem('hamo-control.sidebar') === '1' && window.matchMedia('(min-width: 901px)').matches) {
      document.body.classList.add('sidebar-collapsed');
    }

    const themeBtn = document.getElementById('themeToggle');
    if (themeBtn) {
      themeBtn.addEventListener('click', () => {
        const next = HC.store.get('theme') === 'dark' ? 'light' : 'dark';
        HC.store.set('theme', next);
        HC.store.applyTheme();
        themeBtn.innerHTML = ui.icon(next === 'dark' ? 'moon' : 'sun');
      });
    }

    const langBtn = document.getElementById('langToggle');
    if (langBtn) {
      langBtn.addEventListener('click', () => {
        const next = HC.i18n.lang === 'ar' ? 'en' : 'ar';
        HC.store.set('lang', next);
        applyLanguage(next);
      });
    }

    window.addEventListener('online', () => {
      updateConnChip();
      ui.toast(t('msg.online'), 'ok');
    });
    window.addEventListener('offline', () => {
      updateConnChip();
      ui.toast(t('msg.offline'), 'warn', 6000);
    });

    window.addEventListener('resize', ui.debounce(() => {
      if (window.innerWidth > 900) closeMobileNav();
    }, 200));
  }

  function applyLanguage(lang) {
    HC.i18n.setLang(lang);
    document.getElementById('langToggle').innerHTML = ui.icon('globe');
    buildNav();
    markActive(state.current);
    HC.i18n.apply(document);
    document.getElementById('brandName').textContent = t('app.name');
    document.getElementById('brandTag').textContent = t('app.tagline');
    const titleEl = document.getElementById('pageTitle');
    if (titleEl) titleEl.textContent = t('nav.' + state.current);
    updateConnChip();
    mount(state.current, true);
  }

  /* ------------------------------- PWA ------------------------------------ */
  function wirePWA() {
    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      state.installPrompt = e;
      const btn = document.getElementById('installBtn');
      if (btn) btn.classList.remove('hidden');
    });
    window.addEventListener('appinstalled', () => {
      state.installPrompt = null;
      const btn = document.getElementById('installBtn');
      if (btn) btn.classList.add('hidden');
      ui.toast(t('msg.installed'), 'ok');
    });
    const installBtn = document.getElementById('installBtn');
    if (installBtn) {
      installBtn.addEventListener('click', async () => {
        if (!state.installPrompt) { ui.toast(t('msg.notInstallable'), 'warn'); return; }
        state.installPrompt.prompt();
        try { await state.installPrompt.userChoice; } catch (e) { /* dismissed */ }
        state.installPrompt = null;
        installBtn.classList.add('hidden');
      });
    }
    if ('serviceWorker' in navigator) {
      window.addEventListener('load', () => {
        /* updateViaCache 'none' keeps the worker script itself out of the HTTP
           cache, so a new sw.js is actually seen on the next visit. */
        navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' }).then((reg) => {
          HC.app.registration = reg;
          reg.update().catch(() => {});
          /* Ask again every hour while the tab stays open. */
          setInterval(() => { reg.update().catch(() => {}); }, 60 * 60 * 1000);
          reg.addEventListener('updatefound', () => {
            const installing = reg.installing;
            if (!installing) return;
            installing.addEventListener('statechange', () => {
              if (installing.state === 'installed' && navigator.serviceWorker.controller) {
                showUpdateBanner();
              }
            });
          });
        }).catch((err) => {
          console.warn('Service worker registration failed:', err.message);
        });
      });
    }
  }

  /* A new build is installed and waiting. Offer the reload instead of forcing
     it, so nothing the user is in the middle of is lost without a word. */
  function showUpdateBanner() {
    if (document.getElementById('updateBanner')) return;
    const banner = ui.el('div', {
      id: 'updateBanner',
      style: 'position:fixed;inset-inline:12px;inset-block-end:12px;z-index:130;display:flex;gap:10px;' +
        'align-items:center;justify-content:space-between;padding:12px 14px;border-radius:14px;' +
        'background:var(--panel-solid);border:1px solid var(--border-strong);box-shadow:var(--shadow);font-size:.86rem'
    }, '<span>' + ui.esc(t('msg.newVersion')) + '</span>');
    const btn = ui.el('button', { class: 'btn primary sm', text: t('update.reload') });
    btn.addEventListener('click', async () => {
      const reg = HC.app.registration || await navigator.serviceWorker.getRegistration();
      if (reg && reg.waiting) reg.waiting.postMessage({ type: 'SKIP_WAITING' });
      setTimeout(() => location.reload(), 250);
    });
    banner.appendChild(btn);
    document.body.appendChild(banner);
  }

  /* ------------------------------- Boot ----------------------------------- */
  function bootProgress(pct, text) {
    const bar = document.querySelector('.boot-bar span');
    const status = document.querySelector('.boot-status');
    if (bar) bar.style.width = Math.min(100, pct) + '%';
    if (status && text) status.textContent = text;
  }

  function init() {
    HC.store.applyTheme();
    HC.i18n.setLang(HC.store.get('lang'));

    document.getElementById('bootLogo').innerHTML = ui.icon('zap');
    document.getElementById('brandMark').innerHTML = ui.icon('zap');
    document.getElementById('themeToggle').innerHTML = ui.icon(HC.store.get('theme') === 'dark' ? 'moon' : 'sun');
    document.getElementById('langToggle').innerHTML = ui.icon('globe');
    document.getElementById('navToggle').innerHTML = ui.icon('menu');
    document.getElementById('installBtn').innerHTML = ui.icon('download');
    document.getElementById('installBtn').title = t('app.installTitle');
    document.getElementById('installBtn').setAttribute('aria-label', t('app.installTitle'));

    buildNav();
    wireTopbar();
    wirePWA();
    startClock();
    updateConnChip();
    HC.i18n.apply(document);
    document.getElementById('brandName').textContent = t('app.name');
    document.getElementById('brandTag').textContent = t('app.tagline');
    const footText = document.querySelector('.side-foot-text');
    if (footText) footText.textContent = t('side.build') + ' · v' + HC.VERSION;

    HC.store.countVisit();

    /* Force a re-mount on hash change: a tools deep link (#/tools?tool=qr)
       changes only the hash and must still open that tool. */
    window.addEventListener('hashchange', () => mount(parseRoute(), true));

    const steps = [
      [18, t('boot.step1')],
      [42, t('boot.step2')],
      [68, t('boot.step3')],
      [88, t('boot.step4')],
      [100, t('boot.ready')]
    ];
    let i = 0;
    const tick = () => {
      if (i < steps.length) {
        bootProgress(steps[i][0], steps[i][1]);
        i++;
        setTimeout(tick, 130);
      } else {
        const boot = document.getElementById('boot');
        if (boot) boot.classList.add('done');
        setTimeout(() => { if (boot && boot.parentNode) boot.parentNode.removeChild(boot); }, 600);
      }
    };
    mount(parseRoute(), true);
    tick();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})(window.HC = window.HC || {});
