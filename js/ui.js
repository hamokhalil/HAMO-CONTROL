/* ==========================================================================
   HAMO CONTROL - ui.js
   Icons, DOM helpers, toasts, modals, formatters and capability detection.
   ========================================================================== */
(function (HC) {
  'use strict';

  /* Shared registries created here because this file loads first. */
  HC.sections = HC.sections || {};
  HC.VERSION = '1.2.0';

  /* ---------------------------- Icons (stroke, 24x24) --------------------- */
  const P = {
    grid: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
    wifi: '<path d="M5 12.5a10 10 0 0 1 14 0"/><path d="M8.5 16a5.5 5.5 0 0 1 7 0"/><path d="M2 9a15 15 0 0 1 20 0"/><circle cx="12" cy="19.5" r="1"/>',
    device: '<rect x="6" y="2.5" width="12" height="19" rx="3"/><path d="M11 18.5h2"/>',
    folder: '<path d="M3 7.5A2.5 2.5 0 0 1 5.5 5h3l2 2.5h8A2.5 2.5 0 0 1 21 10v7a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 17z"/>',
    wrench: '<path d="M14.5 3.5a5 5 0 0 0-6.6 6.2L3.5 14l3 3 4.3-4.4a5 5 0 0 0 6.2-6.6l-2.6 2.6-2.4-.6-.6-2.4z"/>',
    activity: '<path d="M3 12h4l3-7 4 14 3-7h4"/>',
    shield: '<path d="M12 3l7.5 3v6c0 4.4-3.1 7.9-7.5 9.5C7.6 19.9 4.5 16.4 4.5 12V6z"/><path d="M9 12l2.2 2.2L15.5 10"/>',
    settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.6 1.7 1.7 0 0 0-1.9.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.9 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1A1.7 1.7 0 0 0 4.7 8a1.7 1.7 0 0 0-.3-1.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.9.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.9-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.9V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
    menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    moon: '<path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z"/>',
    globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a15 15 0 0 1 0 18 15 15 0 0 1 0-18z"/>',
    download: '<path d="M12 3v12"/><path d="M7.5 11.5L12 16l4.5-4.5"/><path d="M4 20h16"/>',
    upload: '<path d="M12 21V9"/><path d="M7.5 12.5L12 8l4.5 4.5"/><path d="M4 4h16"/>',
    trash: '<path d="M4 7h16"/><path d="M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/><path d="M6 7l1 13a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1l1-13"/><path d="M10 11v6M14 11v6"/>',
    eye: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/>',
    eyeOff: '<path d="M3 3l18 18"/><path d="M10.6 6.2A9.6 9.6 0 0 1 12 6c6 0 9.5 6 9.5 6a17 17 0 0 1-3.1 3.7"/><path d="M6.6 7.6A16.7 16.7 0 0 0 2.5 12S6 18 12 18a9.3 9.3 0 0 0 3.3-.6"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="M16.5 16.5L21 21"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    folderPlus: '<path d="M3 7.5A2.5 2.5 0 0 1 5.5 5h3l2 2.5h8A2.5 2.5 0 0 1 21 10v7a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 17z"/><path d="M12 11.5v5M9.5 14h5"/>',
    image: '<rect x="3" y="4" width="18" height="16" rx="2.5"/><circle cx="8.5" cy="9.5" r="1.5"/><path d="M21 16l-5-5-6 6"/>',
    music: '<path d="M9 18V6l11-2v12"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="17.5" cy="16" r="2.5"/>',
    video: '<rect x="2.5" y="6" width="13" height="12" rx="2.5"/><path d="M15.5 11l6-3.5v9l-6-3.5z"/>',
    file: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/>',
    check: '<path d="M4.5 12.5l5 5L20 7"/>',
    x: '<path d="M6 6l12 12M18 6L6 18"/>',
    alert: '<path d="M12 3.5L21.5 20H2.5z"/><path d="M12 9.5v5"/><circle cx="12" cy="17.3" r=".6" fill="currentColor"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5"/><circle cx="12" cy="7.8" r=".7" fill="currentColor"/>',
    refresh: '<path d="M20 11a8 8 0 1 0-2.3 6.3"/><path d="M20 5v6h-6"/>',
    play: '<path d="M7 4.5l12 7.5-12 7.5z"/>',
    pause: '<path d="M8 5v14M16 5v14"/>',
    stop: '<rect x="6" y="6" width="12" height="12" rx="2"/>',
    copy: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M15 9V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h3"/>',
    external: '<path d="M14 4h6v6"/><path d="M20 4l-8.5 8.5"/><path d="M18 14v4.5A1.5 1.5 0 0 1 16.5 20h-11A1.5 1.5 0 0 1 4 18.5v-11A1.5 1.5 0 0 1 5.5 6H10"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7.5V12l3.5 2"/>',
    cpu: '<rect x="6" y="6" width="12" height="12" rx="2"/><path d="M9.5 2.5v3M14.5 2.5v3M9.5 18.5v3M14.5 18.5v3M2.5 9.5h3M2.5 14.5h3M18.5 9.5h3M18.5 14.5h3"/>',
    monitor: '<rect x="2.5" y="4" width="19" height="13" rx="2"/><path d="M8 21h8M12 17v4"/>',
    battery: '<rect x="2.5" y="8" width="16" height="8" rx="2.5"/><path d="M21 11v2"/><rect x="4.5" y="10" width="8" height="4" rx="1" fill="currentColor" stroke="none"/>',
    database: '<ellipse cx="12" cy="6" rx="8" ry="3"/><path d="M4 6v6c0 1.7 3.6 3 8 3s8-1.3 8-3V6"/><path d="M4 12v6c0 1.7 3.6 3 8 3s8-1.3 8-3v-6"/>',
    zap: '<path d="M13 2.5L5 13.5h6l-1 8 8-11h-6z"/>',
    lock: '<rect x="4.5" y="10.5" width="15" height="10" rx="2.5"/><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3"/>',
    key: '<circle cx="8" cy="15" r="4"/><path d="M11 12l9-9"/><path d="M16.5 3.5l4 4"/><path d="M14 6l3.5 3.5"/>',
    qr: '<rect x="3.5" y="3.5" width="6" height="6" rx="1"/><rect x="14.5" y="3.5" width="6" height="6" rx="1"/><rect x="3.5" y="14.5" width="6" height="6" rx="1"/><path d="M14.5 14.5h2v2h-2zM19 14.5h1.5M14.5 19v1.5M18.5 19.5h2"/>',
    chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
    calculator: '<rect x="4.5" y="2.5" width="15" height="19" rx="2.5"/><path d="M8 7h8"/><path d="M8.5 12h1M12 12h1M15.5 12h1M8.5 16h1M12 16h1M15.5 16h1"/>',
    timer: '<circle cx="12" cy="13.5" r="7.5"/><path d="M12 9.5v4l2.5 2"/><path d="M9 2.5h6"/>',
    hash: '<path d="M5 9h14M5 15h14M10 4l-2 16M16 4l-2 16"/>',
    palette: '<path d="M12 3a9 9 0 1 0 0 18 2 2 0 0 0 0-4 2 2 0 0 1 0-4h3a5 5 0 0 0 0-10z"/><circle cx="8" cy="9" r="1" fill="currentColor"/><circle cx="12" cy="7" r="1" fill="currentColor"/><circle cx="7.5" cy="14" r="1" fill="currentColor"/>',
    code: '<path d="M9 7l-5 5 5 5M15 7l5 5-5 5"/>',
    type: '<path d="M5 5h14M12 5v14M9 19h6"/>',
    link: '<path d="M10 13a4 4 0 0 0 5.7 0l2.8-2.8a4 4 0 0 0-5.7-5.7L11.5 6"/><path d="M14 11a4 4 0 0 0-5.7 0L5.5 13.8a4 4 0 0 0 5.7 5.7L12.5 18"/>',
    filter: '<path d="M3 5h18l-7 8v6l-4-2v-4z"/>',
    arrowLeft: '<path d="M19 12H5"/><path d="M11 6l-6 6 6 6"/>',
    maximize: '<path d="M9 3.5H3.5V9M15 3.5h5.5V9M9 20.5H3.5V15M15 20.5h5.5V15"/>',
    bell: '<path d="M18 15V10a6 6 0 1 0-12 0v5l-2 3h16z"/><path d="M10 21h4"/>',
    gauge: '<path d="M4.5 18a9 9 0 1 1 15 0"/><path d="M12 13.5l4-4"/><circle cx="12" cy="14" r="1.4" fill="currentColor"/>',
    server: '<rect x="3.5" y="3.5" width="17" height="7" rx="2"/><rect x="3.5" y="13.5" width="17" height="7" rx="2"/><path d="M7 7h.01M7 17h.01"/>',
    pin: '<path d="M12 21s6.5-6.2 6.5-11a6.5 6.5 0 1 0-13 0C5.5 14.8 12 21 12 21z"/><circle cx="12" cy="10" r="2.5"/>',
    star: '<path d="M12 3.5l2.7 5.6 6.1.9-4.4 4.3 1 6.1-5.4-2.9-5.4 2.9 1-6.1L3.2 10l6.1-.9z"/>',
    hardDrive: '<rect x="2.5" y="8" width="19" height="9" rx="2.5"/><path d="M5.5 12.5h.01M9 12.5h.01"/><path d="M6 8l2-4h8l2 4"/>'
  };

  function icon(name, cls) {
    const body = P[name] || P.info;
    return '<svg class="' + (cls || '') + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + body + '</svg>';
  }

  /* ---------------------------- DOM helpers ------------------------------ */
  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function el(tag, attrs, html) {
    const node = document.createElement(tag);
    if (attrs) {
      Object.keys(attrs).forEach((k) => {
        if (k === 'class') node.className = attrs[k];
        else if (k === 'text') node.textContent = attrs[k];
        else if (k.startsWith('on') && typeof attrs[k] === 'function') node.addEventListener(k.slice(2).toLowerCase(), attrs[k]);
        else if (attrs[k] != null && attrs[k] !== false) node.setAttribute(k, attrs[k]);
      });
    }
    if (html != null) node.innerHTML = html;
    return node;
  }

  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }

  function on(root, sel, evt, handler) {
    root.addEventListener(evt, function (e) {
      const target = e.target.closest(sel);
      if (target && root.contains(target)) handler(e, target);
    });
  }

  /* ---------------------------- Formatters ------------------------------- */
  /* Numbers and clock times use Latin digits in both languages: Egyptian
     readers use 0-9, and the monospace font has no Arabic-Indic glyphs, which
     rendered the clock as dots. */
  function fmtLocale() {
    return HC.i18n && HC.i18n.lang === 'ar' ? 'ar-EG-u-nu-latn' : 'en-GB';
  }

  function fmtBytes(bytes, digits) {
    if (bytes == null || isNaN(bytes)) return '—';
    const b = Number(bytes);
    if (b < 1000) return b + ' B';
    const units = ['KB', 'MB', 'GB', 'TB', 'PB'];
    let i = -1, v = b;
    do { v /= 1024; i++; } while (v >= 1024 && i < units.length - 1);
    return v.toFixed(digits == null ? (v < 10 ? 2 : 1) : digits) + ' ' + units[i];
  }
  function fmtNum(n, digits) {
    if (n == null || isNaN(n)) return '—';
    return Number(n).toLocaleString(fmtLocale(), {
      maximumFractionDigits: digits == null ? 2 : digits,
      minimumFractionDigits: 0
    });
  }
  function fmtDur(ms) {
    if (ms == null || isNaN(ms)) return '—';
    const s = Math.round(ms / 1000);
    if (s < 60) return s + 's';
    const m = Math.floor(s / 60), rs = s % 60;
    if (m < 60) return m + 'm ' + rs + 's';
    const h = Math.floor(m / 60), rm = m % 60;
    return h + 'h ' + rm + 'm';
  }
  function fmtTimeOfDay(ms) {
    return new Date(ms).toLocaleTimeString(fmtLocale(), { hour12: false });
  }
  function fmtDateShort(ms) {
    return new Date(ms).toLocaleDateString(fmtLocale(), { day: '2-digit', month: 'short' });
  }
  function pad2(n) { return String(n).padStart(2, '0'); }

  /* ---------------------------- Toasts ----------------------------------- */
  let toastHost = null;
  function toast(message, type, ms) {
    if (!toastHost) {
      toastHost = document.getElementById('toasts');
      if (!toastHost) { toastHost = el('div', { id: 'toasts' }); document.body.appendChild(toastHost); }
    }
    const kind = type || 'info';
    const iconName = kind === 'ok' ? 'check' : kind === 'bad' ? 'alert' : kind === 'warn' ? 'alert' : 'info';
    const node = el('div', { class: 'toast ' + kind, role: 'status' },
      icon(iconName) + '<div class="grow">' + esc(message) + '</div>');
    toastHost.appendChild(node);
    const life = ms || (kind === 'bad' ? 6000 : 3600);
    setTimeout(() => {
      node.classList.add('out');
      setTimeout(() => node.remove(), 240);
    }, life);
    return node;
  }

  /* ---------------------------- Modal ------------------------------------ */
  function openModal(html, opts) {
    const options = opts || {};
    const backdrop = el('div', { class: 'modal-backdrop' });
    const modal = el('div', { class: 'modal', role: 'dialog', 'aria-modal': 'true' }, html);
    backdrop.appendChild(modal);
    document.body.appendChild(backdrop);
    document.body.style.overflow = 'hidden';
    function close() {
      backdrop.remove();
      document.body.style.overflow = '';
      document.removeEventListener('keydown', onKey);
      if (options.onClose) options.onClose();
    }
    function onKey(e) { if (e.key === 'Escape') close(); }
    document.addEventListener('keydown', onKey);
    backdrop.addEventListener('click', (e) => { if (e.target === backdrop && !options.locked) close(); });
    HC.i18n.apply(modal);
    return { root: modal, close: close };
  }

  function confirmDialog(opts) {
    return new Promise((resolve) => {
      const o = opts || {};
      const html =
        '<h3>' + esc(o.title || HC.t('common.confirm') || 'Confirm') + '</h3>' +
        '<p class="dim">' + esc(o.body || '') + '</p>' +
        '<div class="modal-foot">' +
        '<button class="btn ghost" data-act="no">' + esc(o.cancelText || HC.t('common.cancel')) + '</button>' +
        '<button class="btn ' + (o.danger ? 'danger' : 'primary') + '" data-act="yes">' + esc(o.okText || HC.t('common.yes')) + '</button>' +
        '</div>';
      const m = openModal(html);
      m.root.addEventListener('click', (e) => {
        const act = e.target.closest('[data-act]');
        if (!act) return;
        m.close();
        resolve(act.getAttribute('data-act') === 'yes');
      });
    });
  }

  /* ---------------------------- Clipboard / download --------------------- */
  async function copyText(text) {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
      } else {
        const ta = el('textarea', { style: 'position:fixed;opacity:0;top:0;left:0' });
        ta.value = text;
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        ta.remove();
      }
      toast(HC.t('msg.copiedToClipboard'), 'ok');
      return true;
    } catch (err) {
      toast(HC.t('msg.copyFailed'), 'bad');
      return false;
    }
  }

  function download(filename, data, mime) {
    const blob = data instanceof Blob ? data : new Blob([data], { type: mime || 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = el('a', { href: url, download: filename });
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    toast(HC.t('msg.downloadStarted'), 'ok');
  }

  function debounce(fn, wait) {
    let timer = null;
    return function () {
      const args = arguments, ctx = this;
      clearTimeout(timer);
      timer = setTimeout(() => fn.apply(ctx, args), wait || 220);
    };
  }

  function sleep(ms) { return new Promise((r) => setTimeout(r, ms)); }

  /* ---------------------------- Detection -------------------------------- */
  const detect = (function () {
    const ua = navigator.userAgent;
    let browser = { name: 'Unknown', version: '—', engine: '—' };
    const tests = [
      { name: 'Edge', re: /Edg(?:e|A|iOS)?\/([\d.]+)/ },
      { name: 'Opera', re: /OPR\/([\d.]+)/ },
      { name: 'Samsung Internet', re: /SamsungBrowser\/([\d.]+)/ },
      { name: 'Firefox', re: /(?:Firefox|FxiOS)\/([\d.]+)/ },
      { name: 'Chrome', re: /(?:Chrome|CriOS)\/([\d.]+)/ },
      { name: 'Safari', re: /Version\/([\d.]+).*Safari/ }
    ];
    for (const t of tests) {
      const m = ua.match(t.re);
      if (m) { browser = { name: t.name, version: m[1] }; break; }
    }
    if (/Trident|MSIE/.test(ua)) browser = { name: 'Internet Explorer', version: (ua.match(/(?:rv|MSIE)[: ]([\d.]+)/) || [])[1] || '—' };
    if (/Gecko\/|Firefox/.test(ua) && !/like Gecko/.test(ua)) browser.engine = 'Gecko';
    else if (/AppleWebKit/.test(ua)) browser.engine = /Chrome|Chromium|Edg|OPR/.test(ua) ? 'Blink' : 'WebKit';
    if (browser.engine === '—' && /Presto/.test(ua)) browser.engine = 'Presto';

    let os = 'Unknown';
    if (/Windows NT 10\.0/.test(ua)) os = 'Windows 10 / 11';
    else if (/Windows NT 6\.3/.test(ua)) os = 'Windows 8.1';
    else if (/Windows NT 6\.1/.test(ua)) os = 'Windows 7';
    else if (/Windows/.test(ua)) os = 'Windows';
    else if (/Android ([\d.]+)/.test(ua)) os = 'Android ' + ua.match(/Android ([\d.]+)/)[1];
    else if (/iPhone|iPad|iPod/.test(ua)) {
      const m = ua.match(/OS (\d+)[._](\d+)/);
      os = (/iPad/.test(ua) ? 'iPadOS' : 'iOS') + (m ? ' ' + m[1] + '.' + m[2] : '');
    } else if (/Mac OS X/.test(ua)) os = 'macOS ' + ((ua.match(/Mac OS X (\d+[._]\d+)/) || [])[1] || '').replace('_', '.');
    else if (/CrOS/.test(ua)) os = 'ChromeOS';
    else if (/Linux/.test(ua)) os = 'Linux';

    /* Chromium exposes structured client hints, which are more accurate than
       parsing the user agent and are not frozen the way the UA string is. */
    const uaData = navigator.userAgentData || null;
    if (uaData) {
      if (Array.isArray(uaData.brands)) {
        const exact = uaData.brands.find((b) => b.brand === browser.name);
        if (exact && exact.version) browser.version = exact.version;
      }
      if (uaData.platform) {
        if (uaData.platform === 'Android') os = 'Android' + (uaData.platformVersion ? ' ' + String(uaData.platformVersion).split('.')[0] : '');
        else if (uaData.platform === 'Windows') os = 'Windows';
        else if (uaData.platform === 'macOS') os = 'macOS';
        else if (uaData.platform === 'Chrome OS' || uaData.platform === 'Chromium OS') os = 'ChromeOS';
        else if (uaData.platform === 'Linux') os = 'Linux';
      }
    }
    /* navigator.platform is deprecated but still the only synchronous source
       outside Chromium, so it is kept as a fallback. */
    const platform = (uaData && uaData.platform) || navigator.platform || '—';

    return {
      browser: browser, os: os, ua: ua, platform: platform,
      isMobile: /Mobi|Android|iPhone|iPad/.test(ua) || (uaData && uaData.mobile === true)
    };
  })();

  const support = (function () {
    const test = (fn) => { try { return Boolean(fn()); } catch (e) { return false; } };
    return {
      serviceWorker: 'serviceWorker' in navigator,
      indexedDB: test(() => window.indexedDB),
      localStorage: test(() => window.localStorage),
      webGL: test(() => { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); }),
      webGL2: test(() => document.createElement('canvas').getContext('webgl2')),
      webAssembly: typeof WebAssembly === 'object',
      notifications: 'Notification' in window,
      geolocation: 'geolocation' in navigator,
      bluetooth: 'bluetooth' in navigator,
      usb: 'usb' in navigator,
      serial: 'serial' in navigator,
      clipboard: !!(navigator.clipboard && navigator.clipboard.writeText),
      share: typeof navigator.share === 'function',
      vibrate: typeof navigator.vibrate === 'function',
      wakeLock: 'wakeLock' in navigator,
      webRTC: 'RTCPeerConnection' in window,
      webAudio: 'AudioContext' in window || 'webkitAudioContext' in window,
      webSpeech: 'speechSynthesis' in window,
      speechRecognition: 'SpeechRecognition' in window || 'webkitSpeechRecognition' in window,
      payment: 'PaymentRequest' in window,
      fileSystemAccess: 'showOpenFilePicker' in window,
      dragDrop: 'ondrop' in window,
      canvas: test(() => document.createElement('canvas').getContext('2d')),
      fullscreen: !!(document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen),
      screenOrientation: 'orientation' in screen,
      deviceMemory: 'deviceMemory' in navigator,
      hardwareConcurrency: 'hardwareConcurrency' in navigator,
      connection: 'connection' in navigator || 'mozConnection' in navigator || 'webkitConnection' in navigator,
      battery: 'getBattery' in navigator,
      storageEstimate: !!(navigator.storage && navigator.storage.estimate),
      permissions: 'permissions' in navigator,
      webGPU: 'gpu' in navigator,
      credential: 'credentials' in navigator,
      idle: 'requestIdleCallback' in window,
      resizeObserver: 'ResizeObserver' in window,
      intersectionObserver: 'IntersectionObserver' in window,
      compressionStream: 'CompressionStream' in window,
      offscreenCanvas: 'OffscreenCanvas' in window,
      cryptoSubtle: !!(window.crypto && window.crypto.subtle),
      getRandomValues: !!(window.crypto && window.crypto.getRandomValues),
      webManifest: true
    };
  })();

  function conn() { return navigator.connection || navigator.mozConnection || navigator.webkitConnection || null; }

  HC.ui = {
    icon, esc, el, $, $$, on, fmtBytes, fmtNum, fmtDur, fmtTimeOfDay, fmtDateShort, pad2,
    toast, openModal, confirm: confirmDialog, copyText, download, debounce, sleep,
    detect, support, conn, fmtLocale
  };
  HC.fmtLocale = fmtLocale;
  HC.icon = icon;
  HC.esc = esc;
})(window.HC = window.HC || {});
