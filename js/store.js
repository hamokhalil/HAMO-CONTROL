/* ==========================================================================
   HAMO CONTROL - store.js
   Settings + statistics in localStorage, files/folders/notes in IndexedDB.
   ========================================================================== */
(function (HC) {
  'use strict';

  const LS_SETTINGS = 'hamo-control.settings.v1';
  const LS_STATS = 'hamo-control.stats.v1';
  const LS_NETLOG = 'hamo-control.netlog.v1';
  const LS_PERF = 'hamo-control.perf.v1';

  const DEFAULTS = {
    lang: 'en',
    theme: 'dark',
    accent: 'sky',
    fontSize: 'md',
    motion: 'on',
    notifications: false,
    countStats: true
  };

  const ACCENTS = {
    sky: { main: '#38bdf8', alt: '#0ea5e9', label: 'Sky' },
    cyan: { main: '#22d3ee', alt: '#06b6d4', label: 'Cyan' },
    violet: { main: '#a78bfa', alt: '#8b5cf6', label: 'Violet' },
    emerald: { main: '#34d399', alt: '#10b981', label: 'Emerald' },
    amber: { main: '#fbbf24', alt: '#f59e0b', label: 'Amber' },
    rose: { main: '#fb7185', alt: '#f43f5e', label: 'Rose' }
  };

  /* Day buckets must follow the device clock, not UTC: with toISOString() a
     session at 00:30 in Cairo (UTC+2) was filed under the previous day. */
  function localDayKey(date) {
    const d = date || new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return y + '-' + m + '-' + day;
  }

  function safeParse(raw, fallback) {
    if (!raw) return fallback;
    try {
      const v = JSON.parse(raw);
      return v == null ? fallback : v;
    } catch (e) { return fallback; }
  }

  function readSettings() {
    let saved = {};
    try { saved = safeParse(localStorage.getItem(LS_SETTINGS), {}); } catch (e) { saved = {}; }
    return Object.assign({}, DEFAULTS, saved);
  }

  let settings = readSettings();
  const listeners = [];

  const store = {
    DEFAULTS: DEFAULTS,
    ACCENTS: ACCENTS,
    get settings() { return Object.assign({}, settings); },
    get(key) { return settings[key]; },
    set(key, value) {
      settings[key] = value;
      persist();
      listeners.forEach((fn) => { try { fn(key, value); } catch (e) { console.error(e); } });
      return value;
    },
    onChange(fn) { listeners.push(fn); },
    applyTheme() {
      const root = document.documentElement;
      root.setAttribute('data-theme', settings.theme);
      root.setAttribute('data-motion', settings.motion);
      root.setAttribute('data-fontsize', settings.fontSize);
      const accent = ACCENTS[settings.accent] || ACCENTS.sky;
      root.style.setProperty('--accent', accent.main);
      root.style.setProperty('--accent-2', accent.alt);
      root.style.setProperty('--accent-soft', hexToRgba(accent.main, 0.14));
      root.style.setProperty('--accent-glow', hexToRgba(accent.main, 0.35));
      const meta = document.querySelector('meta[name="theme-color"]');
      if (meta) meta.setAttribute('content', settings.theme === 'light' ? '#eef2f8' : '#05070a');
    },
    exportSettings() {
      return JSON.stringify({
        app: 'HAMO-CONTROL',
        version: 1,
        exportedAt: new Date().toISOString(),
        settings: settings,
        stats: store.stats,
        netlog: store.netlog,
        perf: store.perfRuns
      }, null, 2);
    },
    importSettings(text) {
      const data = safeParse(text, null);
      if (!data || data.app !== 'HAMO-CONTROL' || !data.settings) return false;
      settings = Object.assign({}, DEFAULTS, data.settings);
      persist();
      if (Array.isArray(data.netlog)) store.netlog = data.netlog.slice(0, 200);
      if (Array.isArray(data.perf)) store.perfRuns = data.perf.slice(0, 40);
      if (data.stats && typeof data.stats === 'object') store.stats = Object.assign(store.stats, data.stats);
      listeners.forEach((fn) => { try { fn('*', settings); } catch (e) { console.error(e); } });
      return true;
    },
    resetSettings() {
      settings = Object.assign({}, DEFAULTS);
      persist();
      listeners.forEach((fn) => { try { fn('*', settings); } catch (e) { console.error(e); } });
    },

    /* ------------------------- statistics -------------------------------- */
    get stats() {
      const raw = safeParse(localStorage.getItem(LS_STATS), null);
      const today = localDayKey();
      const base = raw && typeof raw === 'object' ? raw : { visits: 0, toolOpens: 0, testsRun: 0, days: {}, firstSeen: Date.now() };
      base.days = base.days || {};
      base.days[today] = base.days[today] || 0;
      return base;
    },
    set stats(value) {
      try { localStorage.setItem(LS_STATS, JSON.stringify(value)); } catch (e) { /* storage full */ }
    },
    bump(key, by) {
      if (!settings.countStats) return;
      const s = store.stats;
      s[key] = (s[key] || 0) + (by || 1);
      store.stats = s;
    },
    countVisit() {
      if (!settings.countStats) return;
      const s = store.stats;
      const today = localDayKey();
      s.visits = (s.visits || 0) + 1;
      s.days[today] = (s.days[today] || 0) + 1;
      store.stats = s;
    },
    lastSevenDays() {
      const s = store.stats;
      const out = [];
      for (let i = 6; i >= 0; i--) {
        const d = new Date();
        d.setDate(d.getDate() - i);
        const key = localDayKey(d);
        out.push({ key: key, label: d.toLocaleDateString(HC.i18n.lang === 'ar' ? 'ar-EG' : 'en-GB', { weekday: 'short' }), value: s.days[key] || 0 });
      }
      return out;
    },
    localDayKey: localDayKey,
    clearStats() {
      const s = store.stats;
      s.visits = 0; s.toolOpens = 0; s.testsRun = 0; s.days = {};
      store.stats = s;
    },

    /* ------------------------- network log ------------------------------- */
    get netlog() {
      const v = safeParse(localStorage.getItem(LS_NETLOG), []);
      return Array.isArray(v) ? v : [];
    },
    set netlog(rows) {
      try { localStorage.setItem(LS_NETLOG, JSON.stringify((rows || []).slice(0, 200))); } catch (e) { /* ignore */ }
    },
    addNetResult(entry) {
      const rows = store.netlog;
      rows.unshift(Object.assign({ at: Date.now() }, entry));
      store.netlog = rows;
      store.bump('testsRun');
    },
    clearNetLog() { store.netlog = []; },

    /* ------------------------- performance runs -------------------------- */
    get perfRuns() {
      const v = safeParse(localStorage.getItem(LS_PERF), []);
      return Array.isArray(v) ? v : [];
    },
    set perfRuns(rows) {
      try { localStorage.setItem(LS_PERF, JSON.stringify((rows || []).slice(0, 40))); } catch (e) { /* ignore */ }
    },
    addPerfRun(run) {
      const rows = store.perfRuns;
      rows.unshift(run);
      store.perfRuns = rows;
    },

    /* ------------------------- global reset ------------------------------ */
    async clearEverything() {
      store.netlog = [];
      store.perfRuns = [];
      localStorage.removeItem(LS_STATS);
      localStorage.removeItem(LS_SETTINGS);
      settings = Object.assign({}, DEFAULTS);
      try { await HC.db.wipe(); } catch (e) { console.error(e); }
    }
  };

  function persist() {
    try { localStorage.setItem(LS_SETTINGS, JSON.stringify(settings)); } catch (e) { /* quota */ }
  }

  function hexToRgba(hex, alpha) {
    const h = hex.replace('#', '');
    const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
    const num = parseInt(full, 16);
    const r = (num >> 16) & 255, g = (num >> 8) & 255, b = num & 255;
    return 'rgba(' + r + ', ' + g + ', ' + b + ', ' + alpha + ')';
  }

  /* ------------------------------ IndexedDB -------------------------------- */
  const DB_NAME = 'hamo-control-db';
  const DB_VERSION = 1;
  let dbPromise = null;

  function openDB() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise((resolve, reject) => {
      if (!window.indexedDB) { reject(new Error('IndexedDB is not available in this browser')); return; }
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = function (event) {
        const db = req.result;
        if (!db.objectStoreNames.contains('files')) {
          const s = db.createObjectStore('files', { keyPath: 'id' });
          s.createIndex('folderId', 'folderId', { unique: false });
        }
        if (!db.objectStoreNames.contains('folders')) {
          db.createObjectStore('folders', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('notes')) {
          db.createObjectStore('notes', { keyPath: 'id' });
        }
        void event;
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error || new Error('IndexedDB could not be opened'));
      req.onblocked = () => reject(new Error('IndexedDB is blocked by another tab'));
    });
    return dbPromise;
  }

  function tx(storeName, mode) {
    return openDB().then((db) => db.transaction(storeName, mode || 'readonly').objectStore(storeName));
  }

  function reqToPromise(req) {
    return new Promise((resolve, reject) => {
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  function uid(prefix) {
    const rnd = (window.crypto && crypto.randomUUID) ? crypto.randomUUID() : Math.random().toString(36).slice(2) + Date.now().toString(36);
    return (prefix || 'id') + '-' + rnd;
  }

  const db = {
    ready: openDB,
    uid: uid,

    /* files */
    async listFiles() {
      const s = await tx('files');
      return reqToPromise(s.getAll());
    },
    async getFile(id) {
      const s = await tx('files');
      return reqToPromise(s.get(id));
    },
    async addFile(record) {
      const s = await tx('files', 'readwrite');
      await reqToPromise(s.add(record));
      return record;
    },
    async putFile(record) {
      const s = await tx('files', 'readwrite');
      await reqToPromise(s.put(record));
      return record;
    },
    async deleteFile(id) {
      const s = await tx('files', 'readwrite');
      return reqToPromise(s.delete(id));
    },

    /* folders */
    async listFolders() {
      const s = await tx('folders');
      return reqToPromise(s.getAll());
    },
    async addFolder(record) {
      const s = await tx('folders', 'readwrite');
      await reqToPromise(s.add(record));
      return record;
    },
    async deleteFolder(id) {
      const s = await tx('folders', 'readwrite');
      return reqToPromise(s.delete(id));
    },

    /* notes */
    async listNotes() {
      const s = await tx('notes');
      return reqToPromise(s.getAll());
    },
    async putNote(record) {
      const s = await tx('notes', 'readwrite');
      await reqToPromise(s.put(record));
      return record;
    },
    async deleteNote(id) {
      const s = await tx('notes', 'readwrite');
      return reqToPromise(s.delete(id));
    },

    async wipe() {
      const names = ['files', 'folders', 'notes'];
      for (const name of names) {
        const s = await tx(name, 'readwrite');
        await reqToPromise(s.clear());
      }
    },
    async usage() {
      if (!navigator.storage || !navigator.storage.estimate) return null;
      try { return await navigator.storage.estimate(); } catch (e) { return null; }
    }
  };

  HC.store = store;
  HC.db = db;
})(window.HC = window.HC || {});
