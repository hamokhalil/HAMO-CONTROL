/* ==========================================================================
   HAMO CONTROL - sections/settings.js
   Appearance, language, notifications, privacy, data export/import and reset.
   Only HAMO CONTROL data is ever touched.
   ========================================================================== */
(function (HC) {
  'use strict';
  const ui = HC.ui;
  const t = HC.t;
  const VERSION = HC.VERSION;

  function render(root) {
    const s = HC.store.settings;
    const notifState = ('Notification' in window) ? Notification.permission : 'unsupported';

    root.innerHTML =
      '<div class="page-head"><div><h1>' + ui.esc(t('set.title')) + '</h1><div class="sub">' + ui.esc(t('set.sub')) + '</div></div></div>' +
      '<div class="grid">' +
        '<div class="card c6 reveal">' +
          '<div class="card-head"><h2>' + ui.icon('palette') + ui.esc(t('set.appearance')) + '</h2></div>' +
          '<div class="field"><label>' + ui.esc(t('set.theme')) + '</label>' +
            '<div class="segmented" data-group="theme">' +
              '<button data-value="dark" class="' + (s.theme === 'dark' ? 'active' : '') + '">' + ui.icon('moon') + ' ' + ui.esc(t('set.themeDark')) + '</button>' +
              '<button data-value="light" class="' + (s.theme === 'light' ? 'active' : '') + '">' + ui.icon('sun') + ' ' + ui.esc(t('set.themeLight')) + '</button>' +
            '</div></div>' +
          '<div class="field" style="margin-top:14px"><label>' + ui.esc(t('set.accent')) + '</label>' +
            '<div class="row" data-group="accent">' +
              Object.keys(HC.store.ACCENTS).map((key) =>
                '<button class="btn xs" data-value="' + key + '" title="' + ui.esc(HC.store.ACCENTS[key].label) + '" ' +
                'style="width:34px;height:34px;background:' + HC.store.ACCENTS[key].main + ';border:' + (s.accent === key ? '2px solid var(--text)' : '1px solid var(--border)') + '"></button>'
              ).join('') +
            '</div></div>' +
          '<div class="field" style="margin-top:14px"><label>' + ui.esc(t('set.fontSize')) + '</label>' +
            '<div class="segmented" data-group="fontSize">' +
              '<button data-value="sm" class="' + (s.fontSize === 'sm' ? 'active' : '') + '">' + ui.esc(t('set.fontSm')) + '</button>' +
              '<button data-value="md" class="' + (s.fontSize === 'md' ? 'active' : '') + '">' + ui.esc(t('set.fontMd')) + '</button>' +
              '<button data-value="lg" class="' + (s.fontSize === 'lg' ? 'active' : '') + '">' + ui.esc(t('set.fontLg')) + '</button>' +
            '</div></div>' +
          '<div class="field" style="margin-top:14px"><label>' + ui.esc(t('set.motion')) + '</label>' +
            '<div class="segmented" data-group="motion">' +
              '<button data-value="on" class="' + (s.motion === 'on' ? 'active' : '') + '">' + ui.esc(t('set.motionOn')) + '</button>' +
              '<button data-value="off" class="' + (s.motion === 'off' ? 'active' : '') + '">' + ui.esc(t('set.motionOff')) + '</button>' +
            '</div></div>' +
          '<div class="field" style="margin-top:14px"><label>' + ui.esc(t('set.language')) + '</label>' +
            '<div class="segmented" data-group="lang">' +
              '<button data-value="en" class="' + (s.lang === 'en' ? 'active' : '') + '">' + ui.esc(t('set.langEn')) + '</button>' +
              '<button data-value="ar" class="' + (s.lang === 'ar' ? 'active' : '') + '">' + ui.esc(t('set.langAr')) + '</button>' +
            '</div></div>' +
        '</div>' +

        '<div class="card c6 reveal">' +
          '<div class="card-head"><h2>' + ui.icon('bell') + ui.esc(t('set.notifications')) + '</h2></div>' +
          '<div class="card-sub">' + ui.esc(t('set.notificationsSub')) + '</div>' +
          '<div class="row between">' +
            '<span class="badge ' + (notifState === 'granted' ? 'ok' : notifState === 'denied' ? 'bad' : 'warn') + '">' +
              ui.esc(notifState === 'granted' ? t('set.notifGranted') : notifState === 'denied' ? t('set.notifDenied') : notifState === 'unsupported' ? t('common.notSupported') : t('set.notifDefault')) +
            '</span>' +
            '<button class="btn sm" id="notifBtn" ' + (notifState === 'granted' || notifState === 'denied' || notifState === 'unsupported' ? 'disabled' : '') + '>' +
              ui.esc(t('set.enableNotifications')) + '</button>' +
          '</div>' +
          '<hr>' +
          '<div class="card-head"><h3>' + ui.icon('shield') + ui.esc(t('set.privacy')) + '</h3></div>' +
          '<label class="switch"><input type="checkbox" id="statsToggle" ' + (s.countStats ? 'checked' : '') + '><span class="track"></span>' +
            '<span class="small">' + ui.esc(t('set.countStats')) + '</span></label>' +
          '<div class="tiny faint" style="margin:6px 0 12px">' + ui.esc(t('set.countStatsSub')) + '</div>' +
          '<button class="btn sm ghost" id="clearStats">' + ui.icon('trash') + ui.esc(t('set.clearStats')) + '</button>' +
        '</div>' +

        '<div class="card c6 reveal">' +
          '<div class="card-head"><h2>' + ui.icon('database') + ui.esc(t('set.data')) + '</h2></div>' +
          '<div class="row">' +
            '<button class="btn sm" id="exportBtn">' + ui.icon('download') + ui.esc(t('set.export')) + '</button>' +
            '<button class="btn sm" id="importBtn">' + ui.icon('upload') + ui.esc(t('set.import')) + '</button>' +
            '<input type="file" id="importFile" accept="application/json,.json" class="hidden">' +
            '<button class="btn sm ghost" id="updateBtn">' + ui.icon('refresh') + ui.esc(t('set.checkUpdates')) + '</button>' +
          '</div>' +
          '<div class="kv" style="margin-top:14px">' +
            '<dt>' + ui.esc(t('set.storageUse')) + '</dt><dd class="mono" id="storageUse">—</dd>' +
            '<dt>' + ui.esc(t('set.appVersion')) + '</dt><dd class="mono">' + VERSION + '</dd>' +
          '</div>' +
        '</div>' +

        '<div class="card c6 reveal">' +
          '<div class="card-head"><h2>' + ui.icon('alert') + ui.esc(t('set.reset')) + '</h2></div>' +
          '<div class="card-sub">' + ui.esc(t('set.resetSub')) + '</div>' +
          '<button class="btn danger" id="resetBtn">' + ui.icon('trash') + ui.esc(t('set.reset')) + '</button>' +
          '<hr>' +
          '<div class="card-head"><h3>' + ui.icon('info') + ui.esc(t('set.about')) + '</h3></div>' +
          '<p class="small dim">' + ui.esc(t('set.aboutText')) + '</p>' +
        '</div>' +
      '</div>';

    /* segmented + swatch groups */
    root.querySelectorAll('[data-group]').forEach((group) => {
      const key = group.dataset.group;
      group.querySelectorAll('[data-value]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const value = btn.dataset.value;
          HC.store.set(key, value);
          if (key === 'lang') {
            HC.i18n.setLang(value);
            document.getElementById('brandName').textContent = t('app.name');
            document.getElementById('brandTag').textContent = t('app.tagline');
            document.querySelectorAll('.nav-item').forEach((a) => {
              const id = a.dataset.section;
              const label = a.querySelector('.nav-label');
              if (label) label.textContent = t('nav.' + id);
            });
            document.querySelectorAll('.nav-group-title').forEach((el) => {
              const first = el.getAttribute('data-i18n');
              if (first) el.textContent = t(first);
            });
            HC.app.rerender();
            return;
          }
          HC.store.applyTheme();
          HC.app.rerender();
        });
      });
    });

    const notifBtn = root.querySelector('#notifBtn');
    if (notifBtn) {
      notifBtn.addEventListener('click', async () => {
        try {
          const perm = await Notification.requestPermission();
          if (perm === 'granted') ui.toast(t('set.notifGranted'), 'ok');
          else ui.toast(t('msg.permissionDenied'), 'warn');
        } catch (err) {
          ui.toast(t('common.notSupported'), 'warn');
        }
        HC.app.rerender();
      });
    }

    root.querySelector('#statsToggle').addEventListener('change', (e) => {
      HC.store.set('countStats', e.target.checked);
      ui.toast(t('common.success'), 'ok');
    });

    root.querySelector('#clearStats').addEventListener('click', () => {
      HC.store.clearStats();
      ui.toast(t('set.statsCleared'), 'ok');
      HC.app.rerender();
    });

    root.querySelector('#exportBtn').addEventListener('click', () => {
      ui.download('hamo-control-settings.json', HC.store.exportSettings(), 'application/json');
      ui.toast(t('set.exported'), 'ok');
    });

    const importFile = root.querySelector('#importFile');
    root.querySelector('#importBtn').addEventListener('click', () => importFile.click());
    importFile.addEventListener('change', (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        const ok = HC.store.importSettings(String(reader.result));
        if (!ok) { ui.toast(t('set.importFailed'), 'bad'); return; }
        HC.i18n.setLang(HC.store.get('lang'));
        HC.store.applyTheme();
        ui.toast(t('set.imported'), 'ok');
        location.hash = '#/dashboard';
        HC.app.rerender();
      };
      reader.readAsText(file);
      e.target.value = '';
    });

    root.querySelector('#resetBtn').addEventListener('click', async () => {
      const ok = await ui.confirm({ title: t('set.reset'), body: t('set.resetConfirm'), danger: true, okText: t('set.reset') });
      if (!ok) return;
      await HC.store.clearEverything();
      try {
        if (window.caches) {
          const names = await caches.keys();
          for (const name of names) {
            if (name.indexOf('hamo-control') === 0) await caches.delete(name);
          }
        }
      } catch (e) { /* ignore */ }
      HC.i18n.setLang('en');
      HC.store.applyTheme();
      ui.toast(t('set.resetDone'), 'ok');
      location.hash = '#/dashboard';
      HC.app.rerender();
    });

    const updateBtn = root.querySelector('#updateBtn');
    if (updateBtn) {
      updateBtn.addEventListener('click', async () => {
        if (!('serviceWorker' in navigator)) { ui.toast(t('common.notSupported'), 'warn'); return; }
        try {
          const reg = await navigator.serviceWorker.getRegistration();
          if (!reg) { ui.toast(t('common.notSupported'), 'warn'); return; }
          await reg.update();
          if (reg.waiting) {
            ui.toast(t('set.updateFound'), 'info');
            reg.waiting.postMessage({ type: 'SKIP_WAITING' });
          } else {
            ui.toast(t('set.updateNone'), 'ok');
          }
        } catch (err) {
          ui.toast(t('common.error') + ': ' + err.message, 'bad');
        }
      });
    }

    HC.db.usage().then((est) => {
      const el = document.getElementById('storageUse');
      if (!el) return;
      el.textContent = est ? ui.fmtBytes(est.usage || 0) + ' / ' + ui.fmtBytes(est.quota || 0) : t('common.notSupported');
    });
  }

  HC.sections.settings = { render: render, destroy: function () {} };
})(window.HC = window.HC || {});
