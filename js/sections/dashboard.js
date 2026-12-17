/* ==========================================================================
   HAMO CONTROL - sections/dashboard.js
   Live dashboard: clock, connection, battery, browser/OS, screen, storage,
   locally-counted usage statistics and capability snapshot.
   ========================================================================== */
(function (HC) {
  'use strict';
  const ui = HC.ui;
  const t = HC.t;

  let timers = [];
  let batteryRefs = [];
  let sessionTimer = null;

  function card(titleKey, iconName, body, cls) {
    return '<div class="card hoverable ' + (cls || '') + '">' +
      '<div class="card-head"><h2>' + ui.icon(iconName) + ui.esc(t(titleKey)) + '</h2></div>' + body + '</div>';
  }

  function na() { return '<span class="na">' + ui.esc(t('common.notAvailableHere')) + '</span>'; }

  function connectionBody() {
    const conn = ui.conn();
    const online = navigator.onLine;
    const rows = [];
    rows.push('<div class="stat-label">' + ui.icon(online ? 'wifi' : 'x') + ui.esc(t('dash.connectionStatus')) + '</div>');
    rows.push('<div class="stat-value sm" style="margin:2px 0 10px">' + ui.esc(online ? t('topbar.online') : t('topbar.offline')) + '</div>');
    const kv = [];
    if (conn && conn.effectiveType) kv.push(['dash.effectiveType', ui.esc(conn.effectiveType.toUpperCase())]);
    if (conn && typeof conn.downlink === 'number') kv.push(['dash.downlink', ui.esc(conn.downlink + ' Mbps')]);
    if (conn && typeof conn.rtt === 'number') kv.push(['dash.rtt', ui.esc(conn.rtt + ' ms')]);
    if (conn && typeof conn.saveData === 'boolean') kv.push(['dash.dataSaver', ui.esc(conn.saveData ? t('common.on') : t('common.off'))]);
    if (!kv.length) {
      rows.push('<div class="alert info">' + ui.icon('info') + '<div>' + ui.esc(t('common.notSupported')) + '</div></div>');
    } else {
      rows.push('<dl class="kv">' + kv.map((r) => '<dt>' + ui.esc(t(r[0])) + '</dt><dd class="mono">' + r[1] + '</dd>').join('') + '</dl>');
    }
    return rows.join('');
  }

  function browserBody() {
    const d = ui.detect;
    return '<dl class="kv">' +
      '<dt>' + ui.esc(t('dash.browser')) + '</dt><dd>' + ui.esc(d.browser.name + ' ' + d.browser.version) + '</dd>' +
      '<dt>' + ui.esc(t('dash.engine')) + '</dt><dd>' + ui.esc(d.browser.engine) + '</dd>' +
      '</dl>';
  }

  function screenBody() {
    const s = window.screen;
    return '<dl class="kv">' +
      '<dt>' + ui.esc(t('dash.screen')) + '</dt><dd class="mono">' + s.width + ' × ' + s.height + '</dd>' +
      '<dt>' + ui.esc(t('dash.viewport')) + '</dt><dd class="mono" id="vpSize">' + window.innerWidth + ' × ' + window.innerHeight + '</dd>' +
      '<dt>' + ui.esc(t('dash.dpr')) + '</dt><dd class="mono">' + (window.devicePixelRatio || 1) + '×</dd>' +
      '</dl>';
  }

  function batteryBody() {
    if (!('getBattery' in navigator)) {
      return '<div class="alert">' + ui.icon('info') + '<div><div>' + ui.esc(t('common.notSupported')) + '</div>' +
        '<div class="tiny faint" style="margin-top:4px">' + ui.esc(t('dev.whyBattery')) + '</div></div></div>';
    }
    return '<div id="batteryBox"><div class="row"><span class="spinner"></span><span class="dim small">' + ui.esc(t('common.loading')) + '</span></div></div>';
  }

  function bindBattery() {
    const box = document.getElementById('batteryBox');
    if (!box || !('getBattery' in navigator)) return;
    navigator.getBattery().then((battery) => {
      const paint = () => {
        const pct = Math.round(battery.level * 100);
        box.innerHTML =
          '<div class="row between" style="margin-bottom:8px">' +
            '<span class="stat-value sm">' + pct + '%</span>' +
            '<span class="badge ' + (battery.charging ? 'ok' : '') + '">' + ui.esc(battery.charging ? t('dash.batteryChargingYes') : t('dash.batteryChargingNo')) + '</span>' +
          '</div>' +
          '<div class="progress"><span style="width:' + pct + '%"></span></div>' +
          '<div class="tiny faint" style="margin-top:8px">' +
            ui.esc(t('dash.batteryLevel')) + ' · ' + pct + '%' +
          '</div>';
      };
      paint();
      const onChange = () => paint();
      battery.addEventListener('levelchange', onChange);
      battery.addEventListener('chargingchange', onChange);
      batteryRefs.push({ battery: battery, fn: onChange });
    }).catch(() => {
      box.innerHTML = '<div class="alert warn">' + ui.icon('alert') + '<div>' + ui.esc(t('common.notAvailableHere')) + '</div></div>';
    });
  }

  function storageBody() {
    return '<div id="storageBox"><div class="row"><span class="spinner"></span><span class="dim small">' + ui.esc(t('common.loading')) + '</span></div></div>';
  }

  async function bindStorage() {
    const box = document.getElementById('storageBox');
    if (!box) return;
    if (!(navigator.storage && navigator.storage.estimate)) {
      box.innerHTML = '<div class="alert">' + ui.icon('info') + '<div>' + ui.esc(t('common.notSupported')) + '</div></div>';
      return;
    }
    try {
      const est = await navigator.storage.estimate();
      const usage = est.usage || 0;
      const quota = est.quota || 0;
      box.innerHTML = '<div id="storageDonut"></div>' +
        '<dl class="kv" style="margin-top:10px">' +
          '<dt>' + ui.esc(t('dash.storageUsed')) + '</dt><dd class="mono">' + ui.fmtBytes(usage) + '</dd>' +
          '<dt>' + ui.esc(t('dash.storageFree')) + '</dt><dd class="mono">' + ui.fmtBytes(Math.max(quota - usage, 0)) + '</dd>' +
        '</dl>';
      const donut = document.getElementById('storageDonut');
      if (donut) HC.charts.donut(donut, { used: usage, total: quota, text: quota ? Math.round((usage / quota) * 100) + '%' : '—', label: ui.fmtBytes(quota) });
    } catch (err) {
      box.innerHTML = '<div class="alert warn">' + ui.icon('alert') + '<div>' + ui.esc(err.message) + '</div></div>';
    }
  }

  function usageBody() {
    const s = HC.store.stats;
    return '<div class="grid" style="gap:12px">' +
      '<div class="c6"><div class="stat"><div class="stat-label">' + ui.icon('eye') + ui.esc(t('dash.visits')) + '</div><div class="stat-value">' + ui.fmtNum(s.visits || 0, 0) + '</div></div></div>' +
      '<div class="c6"><div class="stat"><div class="stat-label">' + ui.icon('clock') + ui.esc(t('dash.sessionTime')) + '</div><div class="stat-value" id="sessionTime">0s</div></div></div>' +
      '<div class="c6"><div class="stat"><div class="stat-label">' + ui.icon('wrench') + ui.esc(t('dash.toolsUsed')) + '</div><div class="stat-value">' + ui.fmtNum(s.toolOpens || 0, 0) + '</div></div></div>' +
      '<div class="c6"><div class="stat"><div class="stat-label">' + ui.icon('activity') + ui.esc(t('dash.testsRun')) + '</div><div class="stat-value">' + ui.fmtNum(s.testsRun || 0, 0) + '</div></div></div>' +
      '</div>' +
      '<p class="tiny faint" style="margin:12px 0 0">' + ui.esc(t('dash.countsAreReal')) + '</p>';
  }

  function capabilitiesBody() {
    const s = ui.support;
    const items = [
      ['Service Worker', s.serviceWorker], ['IndexedDB', s.indexedDB], ['WebGL 2', s.webGL2],
      ['WebAssembly', s.webAssembly], ['Notifications', s.notifications], ['Geolocation', s.geolocation],
      ['WebRTC', s.webRTC], ['Web Audio', s.webAudio], ['Web Share', s.share], ['Clipboard', s.clipboard],
      ['WebGPU', s.webGPU], ['File System Access', s.fileSystemAccess], ['Wake Lock', s.wakeLock],
      ['Compression Stream', s.compressionStream], ['OffscreenCanvas', s.offscreenCanvas], ['Bluetooth', s.bluetooth]
    ];
    return '<div class="row" style="gap:8px">' + items.map((it) =>
      '<span class="badge ' + (it[1] ? 'ok' : '') + '">' + ui.esc(it[0]) + ' ' + (it[1] ? '✓' : '✕') + '</span>'
    ).join('') + '</div>';
  }

  function render(root) {
    const now = new Date();
    const locale = HC.fmtLocale();
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
    const html =
      '<div class="page-head">' +
        '<div><h1>' + ui.esc(t('dash.title')) + '</h1><div class="sub">' + ui.esc(t('dash.sub')) + '</div></div>' +
        '<div class="row tight">' +
          '<button class="btn sm ghost" id="dashRefresh">' + ui.icon('refresh') + ui.esc(t('common.refresh')) + '</button>' +
        '</div>' +
      '</div>' +
      '<div class="grid">' +
        '<div class="card hoverable c4 reveal" style="display:flex;flex-direction:column;justify-content:center">' +
          '<div class="stat-label">' + ui.icon('clock') + ui.esc(t('dash.clock')) + '</div>' +
          '<div class="clock-face" id="dashClock">' + now.toLocaleTimeString(locale, { hour12: false }) + '</div>' +
          '<div class="small dim" id="dashDate">' + ui.esc(now.toLocaleDateString(locale, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })) + '</div>' +
          '<div class="tiny faint" style="margin-top:6px">' + ui.esc(tz) + '</div>' +
        '</div>' +
        '<div class="card hoverable c4 reveal">' + '<div class="card-head"><h2>' + ui.icon('wifi') + ui.esc(t('dash.connection')) + '</h2></div>' + connectionBody() + '</div>' +
        '<div class="card hoverable c4 reveal">' + '<div class="card-head"><h2>' + ui.icon('battery') + ui.esc(t('dash.battery')) + '</h2></div>' + batteryBody() + '</div>' +
        '<div class="card hoverable c3 reveal">' + '<div class="card-head"><h3>' + ui.icon('globe') + ui.esc(t('dash.browser')) + '</h3></div>' + browserBody() + '</div>' +
        '<div class="card hoverable c3 reveal">' + '<div class="card-head"><h3>' + ui.icon('cpu') + ui.esc(t('dash.os')) + '</h3></div>' +
          '<dl class="kv"><dt>' + ui.esc(t('dash.os')) + '</dt><dd>' + ui.esc(ui.detect.os) + '</dd><dt>' + ui.esc(t('dash.browser')) + '</dt><dd>' + ui.esc(ui.detect.isMobile ? t('common.deviceMobile') : t('common.deviceDesktop')) + '</dd></dl></div>' +
        '<div class="card hoverable c3 reveal">' + '<div class="card-head"><h3>' + ui.icon('monitor') + ui.esc(t('dash.screen')) + '</h3></div>' + screenBody() + '</div>' +
        '<div class="card hoverable c3 reveal">' + '<div class="card-head"><h3>' + ui.icon('database') + ui.esc(t('dash.storage')) + '</h3></div>' + storageBody() + '</div>' +
        '<div class="card c5 reveal">' + '<div class="card-head"><h2>' + ui.icon('chart') + ui.esc(t('dash.usage')) + '</h2></div>' + usageBody() + '</div>' +
        '<div class="card c7 reveal">' + '<div class="card-head"><h2>' + ui.icon('activity') + ui.esc(t('dash.activityChart')) + '</h2></div><div id="activityChart"></div></div>' +
        '<div class="card c12 reveal">' + '<div class="card-head"><h2>' + ui.icon('zap') + ui.esc(t('dash.capabilities')) + '</h2></div>' +
          '<div class="card-sub">' + ui.esc(t('dash.capabilitiesSub')) + '</div>' + capabilitiesBody() + '</div>' +
      '</div>';

    root.innerHTML = html;

    bindBattery();
    bindStorage();

    const days = HC.store.lastSevenDays();
    HC.charts.bars(document.getElementById('activityChart'), {
      values: days.map((d) => d.value),
      labels: days.map((d) => d.label),
      height: 190,
      unit: t('dash.sessions'),
      emptyText: t('dash.noData')
    });

    /* live clock */
    const clockEl = document.getElementById('dashClock');
    const dateEl = document.getElementById('dashDate');
    timers.push(setInterval(() => {
      if (!document.body.contains(clockEl)) return;
      const n = new Date();
      clockEl.textContent = n.toLocaleTimeString(locale, { hour12: false });
      dateEl.textContent = n.toLocaleDateString(locale, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
    }, 1000));

    /* viewport readout */
    const vp = document.getElementById('vpSize');
    const onResize = () => { if (vp && document.body.contains(vp)) vp.textContent = window.innerWidth + ' × ' + window.innerHeight; };
    window.addEventListener('resize', onResize);
    timers.push({ clear: () => window.removeEventListener('resize', onResize) });

    /* session timer */
    const started = HC.app.state.sessionStart;
    const paintSession = () => {
      const el = document.getElementById('sessionTime');
      if (!el) return;
      el.textContent = ui.fmtDur(Date.now() - started);
    };
    paintSession();
    sessionTimer = setInterval(paintSession, 1000);

    const refresh = document.getElementById('dashRefresh');
    if (refresh) refresh.addEventListener('click', () => { HC.app.rerender(); });
  }

  function destroy() {
    timers.forEach((id) => { if (typeof id === 'number') clearInterval(id); else if (id && id.clear) id.clear(); });
    timers = [];
    if (sessionTimer) { clearInterval(sessionTimer); sessionTimer = null; }
    batteryRefs.forEach((ref) => {
      try {
        ref.battery.removeEventListener('levelchange', ref.fn);
        ref.battery.removeEventListener('chargingchange', ref.fn);
      } catch (e) { /* ignore */ }
    });
    batteryRefs = [];
  }

  HC.sections.dashboard = { render: render, destroy: destroy };
})(window.HC = window.HC || {});
