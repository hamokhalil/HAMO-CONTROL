/* ==========================================================================
   HAMO CONTROL - sections/tools.js
   Advanced tools section: a registry of self-contained utilities.
   Each tool registers itself from js/tools/*.js with toolkit.register().
   ========================================================================== */
(function (HC) {
  'use strict';
  const ui = HC.ui;
  const t = HC.t;

  const ORDER = ['qr', 'barcode', 'password', 'encoder', 'base64', 'json', 'html', 'css', 'js',
    'hash', 'color', 'units', 'calc', 'stopwatch', 'timer', 'worldclock', 'notes'];

  const registry = {};
  let cleanup = null;

  HC.toolkit = {
    register: function (id, def) { registry[id] = def; },
    get: function (id) { return registry[id]; },
    order: ORDER,
    /* Lazy-load a vendor script once, resolved when it is ready. */
    loadScript: function (src) {
      return new Promise((resolve, reject) => {
        const existing = document.querySelector('script[data-lib="' + src + '"]');
        if (existing) {
          if (existing.dataset.ready === '1') { resolve(); return; }
          existing.addEventListener('load', () => resolve());
          existing.addEventListener('error', () => reject(new Error('Could not load ' + src)));
          return;
        }
        const s = document.createElement('script');
        s.src = src;
        s.async = true;
        s.dataset.lib = src;
        s.onload = () => { s.dataset.ready = '1'; resolve(); };
        s.onerror = () => reject(new Error('Could not load ' + src));
        document.head.appendChild(s);
      });
    }
  };

  function tileHtml(id) {
    const def = registry[id];
    if (!def) return '';
    return '<button class="tool-tile reveal" data-tool="' + id + '">' +
      '<span class="ti">' + ui.icon(def.icon) + '</span>' +
      '<span><strong>' + ui.esc(t(def.titleKey)) + '</strong><span>' + ui.esc(t(def.descKey)) + '</span></span>' +
      '</button>';
  }

  function openTool(root, id) {
    const def = registry[id];
    if (!def) return;
    HC.store.bump('toolOpens');
    if (cleanup) { try { cleanup(); } catch (e) { /* ignore */ } cleanup = null; }
    root.innerHTML =
      '<div class="page-head">' +
        '<div class="row tight"><button class="btn sm ghost" id="toolBack">' + ui.icon('arrowLeft') + ui.esc(t('tools.backToAll')) + '</button>' +
        '<h1 style="margin:0">' + ui.esc(t(def.titleKey)) + '</h1></div>' +
        '<div class="sub">' + ui.esc(t(def.descKey)) + '</div>' +
      '</div>' +
      '<div id="toolHost"></div>';
    document.getElementById('toolBack').addEventListener('click', () => {
      if (cleanup) { try { cleanup(); } catch (e) { /* ignore */ } cleanup = null; }
      render(root);
    });
    const host = document.getElementById('toolHost');
    try {
      cleanup = def.render(host) || null;
    } catch (err) {
      host.innerHTML = '<div class="card"><div class="alert bad">' + ui.icon('alert') + '<div>' + ui.esc(err.message) + '</div></div></div>';
    }
    if (location.hash.indexOf('tool=') === -1) {
      history.replaceState(null, '', '#/tools?tool=' + id);
    }
  }

  function render(root) {
    if (cleanup) { try { cleanup(); } catch (e) { /* ignore */ } cleanup = null; }
    root.innerHTML =
      '<div class="page-head"><div><h1>' + ui.esc(t('tools.title')) + '</h1><div class="sub">' + ui.esc(t('tools.sub')) + '</div></div></div>' +
      '<div class="card reveal"><div class="tool-grid">' + ORDER.map(tileHtml).join('') + '</div></div>';
    root.querySelectorAll('[data-tool]').forEach((btn) => {
      btn.addEventListener('click', () => openTool(root, btn.dataset.tool));
    });
    const match = location.hash.match(/tool=([a-z0-9]+)/i);
    if (match && registry[match[1]]) openTool(root, match[1]);
  }

  function destroy() {
    if (cleanup) { try { cleanup(); } catch (e) { /* ignore */ } cleanup = null; }
  }

  HC.sections.tools = { render: render, destroy: destroy };
})(window.HC = window.HC || {});
