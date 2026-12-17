/* ==========================================================================
   HAMO CONTROL - sections/device.js
   Everything the browser will actually report about this device.
   ========================================================================== */
(function (HC) {
  'use strict';
  const ui = HC.ui;
  const t = HC.t;

  let listeners = [];

  function kv(rows) {
    return '<dl class="kv">' + rows.map((r) =>
      '<dt>' + ui.esc(t(r[0])) + '</dt><dd' + (r[2] ? ' class="' + r[2] + '"' : '') + '>' + r[1] + '</dd>'
    ).join('') + '</dl>';
  }
  function val(v) { return v == null || v === '' ? '<span class="na">' + ui.esc(t('dev.notReported')) + '</span>' : ui.esc(v); }
  function mono(v) { return v == null || v === '' ? '<span class="na">' + ui.esc(t('dev.notReported')) + '</span>' : '<span class="mono small">' + ui.esc(v) + '</span>'; }

  function gpuInfo() {
    try {
      const canvas = document.createElement('canvas');
      const gl = canvas.getContext('webgl') || canvas.getContext('experimental-webgl');
      if (!gl) return null;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      if (!ext) return gl.getParameter(gl.RENDERER) || null;
      const vendor = gl.getParameter(ext.UNMASKED_VENDOR_WEBGL) || '';
      const renderer = gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) || '';
      return (vendor + ' · ' + renderer).trim() || null;
    } catch (e) { return null; }
  }

  function supportRows() {
    const s = ui.support;
    const items = [
      ['Service Worker', s.serviceWorker], ['IndexedDB', s.indexedDB], ['localStorage', s.localStorage],
      ['WebGL', s.webGL], ['WebGL 2', s.webGL2], ['WebAssembly', s.webAssembly],
      ['WebGPU', s.webGPU], ['WebRTC', s.webRTC], ['Web Audio', s.webAudio],
      ['Web Speech', s.webSpeech], ['Speech Recognition', s.speechRecognition], ['Notifications', s.notifications],
      ['Geolocation', s.geolocation], ['Bluetooth', s.bluetooth], ['USB', s.usb], ['Serial', s.serial],
      ['Clipboard', s.clipboard], ['Web Share', s.share], ['Vibration', s.vibrate], ['Wake Lock', s.wakeLock],
      ['Payment Request', s.payment], ['File System Access', s.fileSystemAccess], ['Drag & Drop', s.dragDrop],
      ['Canvas 2D', s.canvas], ['Fullscreen', s.fullscreen], ['Screen Orientation', s.screenOrientation],
      ['Device Memory', s.deviceMemory], ['Hardware Concurrency', s.hardwareConcurrency], ['Network Information', s.connection],
      ['Battery Status', s.battery], ['Storage Estimate', s.storageEstimate], ['Permissions API', s.permissions],
      ['Credential Management', s.credential], ['requestIdleCallback', s.idle], ['ResizeObserver', s.resizeObserver],
      ['IntersectionObserver', s.intersectionObserver], ['Compression Stream', s.compressionStream],
      ['OffscreenCanvas', s.offscreenCanvas], ['Web Crypto', s.cryptoSubtle], ['Crypto Random', s.getRandomValues]
    ];
    return '<div class="row" style="gap:8px">' + items.map((it) =>
      '<span class="badge ' + (it[1] ? 'ok' : 'bad') + '">' + ui.esc(it[0]) + ' ' + (it[1] ? '✓' : '✕') + '</span>'
    ).join('') + '</div>';
  }

  function pwaRows() {
    const standalone = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
    const manifest = document.querySelector('link[rel="manifest"]');
    const swSupported = 'serviceWorker' in navigator;
    return kv([
      ['dev.pwaInstalled', '<span class="badge ' + (standalone ? 'ok' : '') + '">' + ui.esc(standalone ? t('common.yes') : t('common.no')) + '</span>'],
      ['dev.pwaDisplayMode', mono(window.matchMedia('(display-mode: standalone)').matches ? 'standalone' : 'browser')],
      ['dev.pwaServiceWorker', '<span class="badge ' + (swSupported ? 'ok' : 'bad') + '">' + ui.esc(swSupported ? t('common.available') : t('common.unavailable')) + '</span>'],
      ['dev.pwaManifest', '<span class="badge ' + (manifest ? 'ok' : 'bad') + '">' + ui.esc(manifest ? (manifest.getAttribute('href') || 'linked') : t('common.unavailable')) + '</span>'],
      ['dev.pwaInstallable', '<span id="installState" class="badge">' + ui.esc(t('common.unknown')) + '</span>']
    ]);
  }

  /* Plain reasons for readings this browser does not expose, so an empty
     field never looks like a fault in the app. */
  function degradeNotes(mem, gpu, conn) {
    const notes = [];
    if (!mem) notes.push(t('dev.whyMemory'));
    if (!gpu) notes.push(t('dev.whyGpu'));
    if (!(conn && typeof conn.downlink === 'number')) notes.push(t('dev.whyNetwork'));
    if (!('getBattery' in navigator)) notes.push(t('dev.whyBattery'));
    if (!notes.length) {
      return '<div class="alert ok">' + ui.icon('check') + '<div class="small">' + ui.esc(t('common.available')) + '</div></div>';
    }
    return notes.map((n) => '<div class="tiny faint">' + ui.icon('info') + ' ' + ui.esc(n) + '</div>').join('');
  }

  function render(root) {
    const d = ui.detect;
    const s = window.screen;
    const conn = ui.conn();
    const cores = navigator.hardwareConcurrency;
    const mem = navigator.deviceMemory;
    const gpu = gpuInfo();

    root.innerHTML =
      '<div class="page-head"><div><h1>' + ui.esc(t('dev.title')) + '</h1><div class="sub">' + ui.esc(t('dev.sub')) + '</div></div></div>' +
      '<div class="grid">' +
        '<div class="card c6 reveal"><div class="card-head"><h2>' + ui.icon('globe') + ui.esc(t('dev.browserCard')) + '</h2></div>' +
          kv([
            ['dev.browserName', ui.esc(d.browser.name)],
            ['dev.browserVersion', mono(d.browser.version)],
            ['dash.engine', ui.esc(d.browser.engine)],
            ['dev.os', ui.esc(d.os)],
            ['dev.platform', mono(ui.detect.platform || null)],
            ['dev.language', mono(navigator.language + (navigator.languages ? ' (' + navigator.languages.join(', ') + ')' : ''))],
            ['dev.timezone', mono(Intl.DateTimeFormat().resolvedOptions().timeZone)],
            ['dev.ua', mono(d.ua)]
          ]) + '</div>' +
        '<div class="card c6 reveal"><div class="card-head"><h2>' + ui.icon('monitor') + ui.esc(t('dev.screenCard')) + '</h2></div>' +
          kv([
            ['dev.screenSize', mono(s.width + ' × ' + s.height)],
            ['dev.viewport', mono(window.innerWidth + ' × ' + window.innerHeight)],
            ['dev.dpr', mono(String(window.devicePixelRatio || 1) + '×')],
            ['dev.colorDepth', mono(String(s.colorDepth) + ' bit')],
            ['dev.orientation', mono(s.orientation && s.orientation.type ? s.orientation.type : (window.innerWidth > window.innerHeight ? 'landscape' : 'portrait'))],
            ['dev.touch', ui.esc(('ontouchstart' in window || navigator.maxTouchPoints > 0) ? t('common.yes') : t('common.no'))],
            ['dev.maxTouch', mono(navigator.maxTouchPoints != null ? String(navigator.maxTouchPoints) : null)]
          ]) + '</div>' +
        '<div class="card c6 reveal"><div class="card-head"><h2>' + ui.icon('cpu') + ui.esc(t('dev.hardwareCard')) + '</h2></div>' +
          kv([
            ['dev.cores', cores ? mono(String(cores)) : val(null)],
            ['dev.memory', mem ? mono(mem + ' GB') : val(null)],
            ['dev.gpu', gpu ? mono(gpu) : val(null)],
            ['dev.dataSaver', conn && typeof conn.saveData === 'boolean'
              ? '<span class="badge ' + (conn.saveData ? 'warn' : 'ok') + '">' + ui.esc(conn.saveData ? t('dev.saveDataOn') : t('dev.saveDataOff')) + '</span>'
              : val(null)]
          ]) +
          '<div class="col" style="margin-top:12px;gap:6px">' + degradeNotes(mem, gpu, conn) + '</div>' +
        '</div>' +
        '<div class="card c6 reveal"><div class="card-head"><h2>' + ui.icon('download') + ui.esc(t('dev.pwaCard')) + '</h2></div>' + pwaRows() + '</div>' +
        '<div class="card c12 reveal"><div class="card-head"><h2>' + ui.icon('zap') + ui.esc(t('dev.techCard')) + '</h2></div>' + supportRows() + '</div>' +
      '</div>';

    const installState = document.getElementById('installState');
    if (installState) {
      const hasPrompt = Boolean(HC.app.state.installPrompt);
      installState.className = 'badge ' + (hasPrompt ? 'ok' : '');
      installState.textContent = hasPrompt ? t('common.yes') : t('common.no');
    }
  }

  function destroy() {
    listeners.forEach((fn) => { try { fn(); } catch (e) { /* ignore */ } });
    listeners = [];
  }

  HC.sections.device = { render: render, destroy: destroy };
})(window.HC = window.HC || {});
