/* ==========================================================================
   HAMO CONTROL - tools/time.js
   Scientific calculator, stopwatch, countdown timer, world clock, notes.
   ========================================================================== */
(function (HC) {
  'use strict';
  const ui = HC.ui;
  const t = HC.t;
  const kit = HC.toolkit;

  /* ----------------------------- Calculator ------------------------------ */
  function tokenize(src) {
    const tokens = [];
    let i = 0;
    const s = src.replace(/\s+/g, '').toLowerCase();
    const funcs = ['asin', 'acos', 'atan', 'sin', 'cos', 'tan', 'log', 'ln', 'sqrt', 'abs', 'exp', 'floor', 'ceil', 'round'];
    while (i < s.length) {
      const ch = s[i];
      if (/[0-9.]/.test(ch)) {
        let num = '';
        while (i < s.length && /[0-9.]/.test(s[i])) { num += s[i]; i++; }
        if ((num.match(/\./g) || []).length > 1) throw new Error('bad number');
        tokens.push({ type: 'num', value: parseFloat(num) });
        continue;
      }
      if (ch === 'p' && s.substr(i, 2) === 'pi') { tokens.push({ type: 'num', value: Math.PI }); i += 2; continue; }
      if (ch === 'e' && !/[a-z]/.test(s[i + 1] || '')) { tokens.push({ type: 'num', value: Math.E }); i += 1; continue; }
      let matched = null;
      for (const f of funcs) {
        if (s.substr(i, f.length) === f) { matched = f; break; }
      }
      if (matched) { tokens.push({ type: 'func', value: matched }); i += matched.length; continue; }
      if ('+-*/^%'.indexOf(ch) !== -1) { tokens.push({ type: 'op', value: ch }); i++; continue; }
      if (ch === '(' || ch === ')') { tokens.push({ type: ch === '(' ? 'lp' : 'rp' }); i++; continue; }
      if (ch === '!') { tokens.push({ type: 'fact' }); i++; continue; }
      throw new Error('Unexpected character: ' + ch);
    }
    return tokens;
  }

  function evaluate(expr, degrees) {
    const tokens = tokenize(expr);
    if (!tokens.length) throw new Error('empty');
    const out = [];
    const ops = [];
    const prec = { '+': 1, '-': 1, '*': 2, '/': 2, '%': 2, '^': 3, 'u-': 4 };
    const rightAssoc = { '^': true, 'u-': true };
    let prevType = null;
    tokens.forEach((tk) => {
      if (tk.type === 'num') { out.push(tk.value); prevType = 'num'; return; }
      if (tk.type === 'func') { ops.push(tk.value); prevType = 'func'; return; }
      if (tk.type === 'fact') { out.push('!'); prevType = 'fact'; return; }
      if (tk.type === 'lp') { ops.push('('); prevType = 'lp'; return; }
      if (tk.type === 'rp') {
        while (ops.length && ops[ops.length - 1] !== '(') out.push(ops.pop());
        if (!ops.length) throw new Error('unbalanced )');
        ops.pop();
        prevType = 'rp';
        return;
      }
      if (tk.type === 'op') {
        let op = tk.value;
        if (op === '-' && (prevType === null || prevType === 'op' || prevType === 'lp' || prevType === 'func')) op = 'u-';
        while (ops.length) {
          const top = ops[ops.length - 1];
          if (top === '(') break;
          const topPrec = prec[top] || 0;
          const curPrec = prec[op] || 0;
          if (topPrec > curPrec || (topPrec === curPrec && !rightAssoc[op])) out.push(ops.pop());
          else break;
        }
        ops.push(op);
        prevType = 'op';
      }
    });
    while (ops.length) {
      const top = ops.pop();
      if (top === '(') throw new Error('unbalanced (');
      out.push(top);
    }
    const stack = [];
    const toRad = (v) => degrees ? (v * Math.PI) / 180 : v;
    const fromRad = (v) => degrees ? (v * 180) / Math.PI : v;
    out.forEach((tk) => {
      if (typeof tk === 'number') { stack.push(tk); return; }
      if (tk === '!') {
        const a = stack.pop();
        if (a == null || a < 0 || Math.floor(a) !== a || a > 170) throw new Error('bad factorial');
        let r = 1;
        for (let k = 2; k <= a; k++) r *= k;
        stack.push(r);
        return;
      }
      if (['sin', 'cos', 'tan', 'asin', 'acos', 'atan', 'log', 'ln', 'sqrt', 'abs', 'exp', 'floor', 'ceil', 'round'].indexOf(tk) !== -1) {
        const a = stack.pop();
        if (a == null) throw new Error('missing value');
        let r;
        if (tk === 'sin') r = Math.sin(toRad(a));
        else if (tk === 'cos') r = Math.cos(toRad(a));
        else if (tk === 'tan') r = Math.tan(toRad(a));
        else if (tk === 'asin') r = fromRad(Math.asin(a));
        else if (tk === 'acos') r = fromRad(Math.acos(a));
        else if (tk === 'atan') r = fromRad(Math.atan(a));
        else if (tk === 'log') r = Math.log10(a);
        else if (tk === 'ln') r = Math.log(a);
        else if (tk === 'sqrt') r = Math.sqrt(a);
        else if (tk === 'abs') r = Math.abs(a);
        else if (tk === 'exp') r = Math.exp(a);
        else if (tk === 'floor') r = Math.floor(a);
        else if (tk === 'ceil') r = Math.ceil(a);
        else r = Math.round(a);
        stack.push(r);
        return;
      }
      const b = stack.pop();
      const a = stack.pop();
      if (a == null || b == null) throw new Error('missing value');
      if (tk === '+') stack.push(a + b);
      else if (tk === '-') stack.push(a - b);
      else if (tk === '*') stack.push(a * b);
      else if (tk === '/') { if (b === 0) throw new Error('division by zero'); stack.push(a / b); }
      else if (tk === '%') stack.push(a % b);
      else if (tk === '^') stack.push(Math.pow(a, b));
      else if (tk === 'u-') stack.push(-b);
    });
    if (stack.length !== 1) throw new Error('invalid expression');
    const result = stack[0];
    if (!isFinite(result)) throw new Error('not a finite number');
    return result;
  }

  kit.register('calc', {
    icon: 'calculator',
    titleKey: 'tools.calc',
    descKey: 'tools.calcDesc',
    render: function (host) {
      const keys = [
        ['sin', 'fn'], ['cos', 'fn'], ['tan', 'fn'], ['log', 'fn'], ['ln', 'fn'],
        ['(', 'op'], [')', 'op'], ['^', 'op'], ['sqrt(', 'fn'], ['π', 'fn'],
        ['7', ''], ['8', ''], ['9', ''], ['÷', 'op'], ['!', 'op'],
        ['4', ''], ['5', ''], ['6', ''], ['×', 'op'], ['%', 'op'],
        ['1', ''], ['2', ''], ['3', ''], ['−', 'op'], ['C', 'fn'],
        ['0', ''], ['.', ''], ['e', 'fn'], ['+', 'op'], ['=', 'eq']
      ];
      host.innerHTML =
        '<div class="grid">' +
          '<div class="card c7">' +
            '<div class="row between" style="margin-bottom:10px">' +
              '<span class="small dim">' + ui.esc(t('tools.calcDesc')) + '</span>' +
              '<div class="segmented" id="calcMode"><button data-deg="1" class="active">DEG</button><button data-deg="0">RAD</button></div>' +
            '</div>' +
            '<input type="text" id="calcDisplay" class="calc-display" inputmode="text" autocomplete="off" spellcheck="false" style="width:100%;margin-bottom:12px">' +
            '<div class="calc-keys" id="calcKeys">' +
              keys.map((k) => '<button class="' + k[1] + '" data-key="' + ui.esc(k[0]) + '">' + ui.esc(k[0]) + '</button>').join('') +
            '</div>' +
            '<div id="calcMsg" class="small" style="margin-top:10px"></div>' +
          '</div>' +
          '<div class="card c5">' +
            '<div class="card-head"><h3>' + ui.esc(t('tools.calcHistory')) + '</h3>' +
              '<button class="btn xs ghost" id="calcClear">' + ui.esc(t('common.clear')) + '</button></div>' +
            '<div id="calcHistory" class="small mono" style="max-height:420px;overflow:auto"></div>' +
          '</div>' +
        '</div>';

      const display = host.querySelector('#calcDisplay');
      const msg = host.querySelector('#calcMsg');
      const histBox = host.querySelector('#calcHistory');
      let degrees = true;
      let history = [];
      try { history = JSON.parse(localStorage.getItem('hamo-control.calc-history') || '[]'); } catch (e) { history = []; }

      function paintHistory() {
        if (!history.length) { histBox.innerHTML = '<div class="empty">' + ui.esc(t('common.none')) + '</div>'; return; }
        histBox.innerHTML = history.map((h, idx) =>
          '<div style="padding:6px 0;border-bottom:1px solid var(--border);cursor:pointer" data-hist="' + idx + '">' +
            '<div class="tiny faint">' + ui.esc(h.expr) + '</div><div>= ' + ui.esc(h.result) + '</div></div>'
        ).join('');
        histBox.querySelectorAll('[data-hist]').forEach((row) => {
          row.addEventListener('click', () => { display.value = history[Number(row.dataset.hist)].result; });
        });
      }

      function compute() {
        const expr = display.value;
        if (!expr.trim()) { msg.textContent = ''; return; }
        try {
          const result = evaluate(expr, degrees);
          const formatted = String(Math.round(result * 1e12) / 1e12);
          msg.innerHTML = '<span class="badge ok">= ' + ui.esc(formatted) + '</span>';
          history.unshift({ expr: expr, result: formatted });
          history = history.slice(0, 30);
          try { localStorage.setItem('hamo-control.calc-history', JSON.stringify(history)); } catch (e) { /* ignore */ }
          paintHistory();
          display.value = formatted;
        } catch (err) {
          msg.innerHTML = '<span class="badge bad">' + ui.esc(t('tools.calcError')) + '</span> <span class="tiny dim">' + ui.esc(err.message) + '</span>';
        }
      }

      host.querySelector('#calcKeys').addEventListener('click', (e) => {
        const btn = e.target.closest('[data-key]');
        if (!btn) return;
        const key = btn.dataset.key;
        if (key === '=') { compute(); return; }
        if (key === 'C') { display.value = ''; msg.textContent = ''; return; }
        let insert = key;
        if (key === '×') insert = '*';
        else if (key === '÷') insert = '/';
        else if (key === '−') insert = '-';
        else if (key === 'π') insert = 'pi';
        else if (key === 'e') insert = 'e';
        display.value += insert;
        display.focus();
      });
      display.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); compute(); } });
      host.querySelectorAll('#calcMode button').forEach((b) => {
        b.addEventListener('click', () => {
          degrees = b.dataset.deg === '1';
          host.querySelectorAll('#calcMode button').forEach((x) => x.classList.toggle('active', x === b));
        });
      });
      host.querySelector('#calcClear').addEventListener('click', () => {
        history = [];
        try { localStorage.removeItem('hamo-control.calc-history'); } catch (e) { /* ignore */ }
        paintHistory();
      });
      paintHistory();
    }
  });

  /* ------------------------------- Stopwatch ----------------------------- */
  kit.register('stopwatch', {
    icon: 'timer',
    titleKey: 'tools.stopwatch',
    descKey: 'tools.stopwatchDesc',
    render: function (host) {
      host.innerHTML =
        '<div class="grid">' +
          '<div class="card c7 center">' +
            '<div class="clock-face" id="swTime">00:00.00</div>' +
            '<div class="row" style="justify-content:center;margin-top:16px">' +
              '<button class="btn primary" id="swStart">' + ui.icon('play') + ui.esc(t('common.start')) + '</button>' +
              '<button class="btn" id="swLap" disabled>' + ui.icon('flag') + ui.esc(t('tools.lap')) + '</button>' +
              '<button class="btn ghost" id="swReset">' + ui.icon('refresh') + ui.esc(t('common.reset')) + '</button>' +
            '</div>' +
          '</div>' +
          '<div class="card c5">' +
            '<div class="card-head"><h3>' + ui.esc(t('tools.laps')) + '</h3></div>' +
            '<div id="swLaps" class="small mono" style="max-height:360px;overflow:auto"></div>' +
          '</div>' +
        '</div>';

      const timeEl = host.querySelector('#swTime');
      const startBtn = host.querySelector('#swStart');
      const lapBtn = host.querySelector('#swLap');
      const lapsBox = host.querySelector('#swLaps');
      let running = false;
      let startedAt = 0;
      let elapsed = 0;
      let timer = null;
      let laps = [];

      function fmt(ms) {
        const total = Math.max(0, ms);
        const m = Math.floor(total / 60000);
        const s = Math.floor((total % 60000) / 1000);
        const cs = Math.floor((total % 1000) / 10);
        return String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0') + '.' + String(cs).padStart(2, '0');
      }
      function paint() {
        timeEl.textContent = fmt(elapsed + (running ? performance.now() - startedAt : 0));
      }
      function paintLaps() {
        if (!laps.length) { lapsBox.innerHTML = '<div class="empty">' + ui.esc(t('tools.noLaps')) + '</div>'; return; }
        lapsBox.innerHTML = laps.map((l, i) =>
          '<div class="row between" style="padding:6px 0;border-bottom:1px solid var(--border)">' +
            '<span class="faint">#' + (laps.length - i) + '</span><span>' + fmt(l.total) + '</span>' +
            '<span class="text-accent">+' + fmt(l.split) + '</span></div>'
        ).join('');
      }
      function tickLoop() {
        paint();
        if (running) timer = requestAnimationFrame(tickLoop);
      }
      function start() {
        running = true;
        startedAt = performance.now();
        startBtn.innerHTML = ui.icon('pause') + ui.esc(t('common.pause'));
        lapBtn.disabled = false;
        tickLoop();
      }
      function stop() {
        running = false;
        elapsed += performance.now() - startedAt;
        if (timer) cancelAnimationFrame(timer);
        startBtn.innerHTML = ui.icon('play') + ui.esc(t('common.resume'));
        lapBtn.disabled = true;
        paint();
      }
      startBtn.addEventListener('click', () => { if (running) stop(); else start(); });
      lapBtn.addEventListener('click', () => {
        const total = elapsed + (running ? performance.now() - startedAt : 0);
        const prev = laps.length ? laps[0].total : 0;
        laps.unshift({ total: total, split: total - prev });
        paintLaps();
      });
      host.querySelector('#swReset').addEventListener('click', () => {
        running = false;
        if (timer) cancelAnimationFrame(timer);
        elapsed = 0;
        laps = [];
        startBtn.innerHTML = ui.icon('play') + ui.esc(t('common.start'));
        lapBtn.disabled = true;
        paint();
        paintLaps();
      });
      paint();
      paintLaps();
      return function cleanup() {
        running = false;
        if (timer) cancelAnimationFrame(timer);
      };
    }
  });

  /* -------------------------------- Timer -------------------------------- */
  kit.register('timer', {
    icon: 'clock',
    titleKey: 'tools.timer',
    descKey: 'tools.timerDesc',
    render: function (host) {
      host.innerHTML =
        '<div class="grid">' +
          '<div class="card c7 center">' +
            '<div class="clock-face" id="tmTime">00:00</div>' +
            '<div class="progress" style="margin:16px 0"><span id="tmBar" style="width:100%"></span></div>' +
            '<div class="row" style="justify-content:center">' +
              '<button class="btn primary" id="tmStart">' + ui.icon('play') + ui.esc(t('common.start')) + '</button>' +
              '<button class="btn ghost" id="tmReset">' + ui.icon('refresh') + ui.esc(t('common.reset')) + '</button>' +
            '</div>' +
            '<div id="tmMsg" class="small dim" style="margin-top:12px"></div>' +
          '</div>' +
          '<div class="card c5">' +
            '<div class="card-head"><h3>' + ui.esc(t('tools.timerDesc')) + '</h3></div>' +
            '<div class="row">' +
              '<div class="field grow"><label>' + ui.esc(t('tools.timerMinutes')) + '</label><input type="number" id="tmMin" value="5" min="0" max="999"></div>' +
              '<div class="field grow"><label>' + ui.esc(t('tools.timerSeconds')) + '</label><input type="number" id="tmSec" value="0" min="0" max="59"></div>' +
            '</div>' +
            '<div class="row" style="margin-top:12px">' +
              '<button class="btn sm ghost" data-preset="60">1 min</button>' +
              '<button class="btn sm ghost" data-preset="300">5 min</button>' +
              '<button class="btn sm ghost" data-preset="600">10 min</button>' +
              '<button class="btn sm ghost" data-preset="1500">25 min</button>' +
            '</div>' +
            '<p class="tiny faint" style="margin-top:14px">When the timer reaches zero this page plays a short tone, vibrates if the device allows it, and sends a notification if you allowed notifications in Settings.</p>' +
          '</div>' +
        '</div>';

      const timeEl = host.querySelector('#tmTime');
      const bar = host.querySelector('#tmBar');
      const startBtn = host.querySelector('#tmStart');
      const msg = host.querySelector('#tmMsg');
      const minEl = host.querySelector('#tmMin');
      const secEl = host.querySelector('#tmSec');
      let remaining = 0;
      let total = 0;
      let running = false;
      let endAt = 0;
      let interval = null;

      function fmt(ms) {
        const totalSec = Math.ceil(ms / 1000);
        const m = Math.floor(totalSec / 60);
        const s = totalSec % 60;
        return String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0');
      }
      function paint() {
        timeEl.textContent = fmt(Math.max(0, remaining));
        const pct = total ? Math.max(0, Math.min(100, (remaining / total) * 100)) : 100;
        bar.style.width = pct + '%';
      }
      function beep() {
        try {
          const Ctx = window.AudioContext || window.webkitAudioContext;
          const ctx = new Ctx();
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.value = 880;
          gain.gain.value = 0.18;
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start();
          setTimeout(() => { osc.stop(); ctx.close(); }, 900);
        } catch (e) { /* audio not available */ }
      }
      function finish() {
        running = false;
        clearInterval(interval);
        remaining = 0;
        paint();
        startBtn.innerHTML = ui.icon('play') + ui.esc(t('common.start'));
        msg.innerHTML = '<span class="badge warn">' + ui.esc(t('tools.timerDone')) + '</span>';
        beep();
        if (navigator.vibrate) navigator.vibrate([200, 100, 200]);
        if ('Notification' in window && Notification.permission === 'granted') {
          try { new Notification(t('app.name'), { body: t('tools.timerDone') }); } catch (e) { /* ignore */ }
        }
      }
      function loop() {
        remaining = endAt - Date.now();
        if (remaining <= 0) { finish(); return; }
        paint();
      }
      startBtn.addEventListener('click', () => {
        if (running) {
          running = false;
          clearInterval(interval);
          remaining = endAt - Date.now();
          startBtn.innerHTML = ui.icon('play') + ui.esc(t('common.resume'));
          paint();
          return;
        }
        if (!remaining || remaining <= 0) {
          const m = Math.max(0, Number(minEl.value) || 0);
          const s = Math.max(0, Number(secEl.value) || 0);
          const ms = (m * 60 + s) * 1000;
          if (ms <= 0) { ui.toast(t('tools.timerSet'), 'warn'); return; }
          total = ms;
          remaining = ms;
        }
        endAt = Date.now() + remaining;
        running = true;
        msg.textContent = '';
        startBtn.innerHTML = ui.icon('pause') + ui.esc(t('common.pause'));
        interval = setInterval(loop, 200);
        paint();
      });
      host.querySelector('#tmReset').addEventListener('click', () => {
        running = false;
        clearInterval(interval);
        remaining = 0;
        total = 0;
        msg.textContent = '';
        startBtn.innerHTML = ui.icon('play') + ui.esc(t('common.start'));
        paint();
      });
      host.querySelectorAll('[data-preset]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const secs = Number(btn.dataset.preset);
          minEl.value = Math.floor(secs / 60);
          secEl.value = secs % 60;
          remaining = secs * 1000;
          total = secs * 1000;
          paint();
        });
      });
      paint();
      return function cleanup() { clearInterval(interval); };
    }
  });

  /* ------------------------------ World clock ---------------------------- */
  const ZONES = [
    ['Africa/Cairo', 'Cairo'], ['Africa/Casablanca', 'Casablanca'], ['Africa/Lagos', 'Lagos'],
    ['Africa/Johannesburg', 'Johannesburg'], ['Africa/Nairobi', 'Nairobi'],
    ['Europe/London', 'London'], ['Europe/Paris', 'Paris'], ['Europe/Berlin', 'Berlin'],
    ['Europe/Madrid', 'Madrid'], ['Europe/Istanbul', 'Istanbul'], ['Europe/Moscow', 'Moscow'],
    ['America/New_York', 'New York'], ['America/Chicago', 'Chicago'], ['America/Denver', 'Denver'],
    ['America/Los_Angeles', 'Los Angeles'], ['America/Sao_Paulo', 'Sao Paulo'], ['America/Mexico_City', 'Mexico City'],
    ['Asia/Dubai', 'Dubai'], ['Asia/Riyadh', 'Riyadh'], ['Asia/Karachi', 'Karachi'],
    ['Asia/Kolkata', 'Mumbai'], ['Asia/Dhaka', 'Dhaka'], ['Asia/Bangkok', 'Bangkok'],
    ['Asia/Shanghai', 'Shanghai'], ['Asia/Singapore', 'Singapore'], ['Asia/Tokyo', 'Tokyo'],
    ['Asia/Seoul', 'Seoul'], ['Australia/Sydney', 'Sydney'], ['Pacific/Auckland', 'Auckland'],
    ['UTC', 'UTC']
  ];
  const WC_KEY = 'hamo-control.worldclock';

  kit.register('worldclock', {
    icon: 'globe',
    titleKey: 'tools.worldclock',
    descKey: 'tools.worldclockDesc',
    render: function (host) {
      let zones = ['Europe/London', 'America/New_York', 'Asia/Tokyo', 'Asia/Dubai'];
      try {
        const saved = JSON.parse(localStorage.getItem(WC_KEY) || 'null');
        if (Array.isArray(saved)) zones = saved;
      } catch (e) { /* ignore */ }
      const local = Intl.DateTimeFormat().resolvedOptions().timeZone;

      host.innerHTML =
        '<div class="grid">' +
          '<div class="card c8">' +
            '<div class="card-head"><h3>' + ui.esc(t('tools.worldLocal')) + '</h3><span class="badge accent mono">' + ui.esc(local) + '</span></div>' +
            '<div id="wcList"></div>' +
          '</div>' +
          '<div class="card c4">' +
            '<div class="card-head"><h3>' + ui.esc(t('tools.addCity')) + '</h3></div>' +
            '<div class="field"><select id="wcAdd"><option value="">—</option>' +
              ZONES.map((z) => '<option value="' + z[0] + '">' + ui.esc(z[1]) + '</option>').join('') + '</select></div>' +
            '<button class="btn sm primary wide" id="wcAddBtn" style="margin-top:10px">' + ui.icon('plus') + ui.esc(t('common.add')) + '</button>' +
          '</div>' +
        '</div>';

      function paint() {
        const box = host.querySelector('#wcList');
        if (!box) return;
        const now = new Date();
        const locale = HC.i18n.lang === 'ar' ? 'ar-EG' : 'en-GB';
        box.innerHTML = zones.map((z) => {
          let time = '—';
          let day = '';
          try {
            time = new Intl.DateTimeFormat(locale, { timeZone: z, hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false }).format(now);
            day = new Intl.DateTimeFormat(locale, { timeZone: z, weekday: 'short', day: 'numeric', month: 'short' }).format(now);
          } catch (e) { time = '—'; }
          const name = (ZONES.find((x) => x[0] === z) || [z, z])[1];
          return '<div class="world-row"><div><strong>' + ui.esc(name) + '</strong>' +
            '<div class="tiny faint mono">' + ui.esc(z) + '</div></div>' +
            '<div class="row tight"><span class="time">' + ui.esc(time) + '</span><span class="tiny faint">' + ui.esc(day) + '</span>' +
            '<button class="btn xs ghost" data-remove="' + ui.esc(z) + '">' + ui.icon('x') + '</button></div></div>';
        }).join('') || '<div class="empty">' + ui.esc(t('common.none')) + '</div>';
        box.querySelectorAll('[data-remove]').forEach((btn) => {
          btn.addEventListener('click', () => {
            zones = zones.filter((z) => z !== btn.dataset.remove);
            save();
            paint();
          });
        });
      }
      function save() {
        try { localStorage.setItem(WC_KEY, JSON.stringify(zones)); } catch (e) { /* ignore */ }
      }
      host.querySelector('#wcAddBtn').addEventListener('click', () => {
        const sel = host.querySelector('#wcAdd');
        const zone = sel.value;
        if (!zone) return;
        if (zones.indexOf(zone) === -1) zones.push(zone);
        sel.value = '';
        save();
        paint();
      });
      paint();
      const id = setInterval(paint, 1000);
      return function cleanup() { clearInterval(id); };
    }
  });

  /* --------------------------------- Notes ------------------------------- */
  kit.register('notes', {
    icon: 'file',
    titleKey: 'tools.notes',
    descKey: 'tools.notesDesc',
    render: function (host) {
      host.innerHTML =
        '<div class="card">' +
          '<div class="row between" style="margin-bottom:12px">' +
            '<input type="search" id="noteSearch" data-i18n-ph="tools.noteSearch" placeholder="' + ui.esc(t('tools.noteSearch')) + '" style="max-width:280px">' +
            '<button class="btn primary sm" id="noteNew">' + ui.icon('plus') + ui.esc(t('tools.noteNew')) + '</button>' +
          '</div>' +
          '<div id="noteList"></div>' +
          '<p class="tiny faint" style="margin-top:14px">Notes are stored in this browser on this device (IndexedDB). They are not encrypted, and clearing site data will delete them.</p>' +
        '</div>';

      const listBox = host.querySelector('#noteList');
      let notes = [];
      let filter = '';

      async function load() {
        try {
          notes = await HC.db.listNotes();
        } catch (err) {
          listBox.innerHTML = '<div class="alert bad">' + ui.icon('alert') + '<div>' + ui.esc(err.message) + '</div></div>';
          return;
        }
        notes.sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || b.updatedAt - a.updatedAt);
        paint();
      }

      function paint() {
        const visible = notes.filter((n) => {
          if (!filter) return true;
          const q = filter.toLowerCase();
          return (n.title || '').toLowerCase().includes(q) || (n.body || '').toLowerCase().includes(q);
        });
        if (!visible.length) {
          listBox.innerHTML = '<div class="empty">' + ui.icon('file') + '<div>' + ui.esc(t('tools.noteEmpty')) + '</div></div>';
          return;
        }
        listBox.innerHTML = '<div class="grid" style="gap:12px">' + visible.map((n) =>
          '<div class="c6"><div class="note-card ' + (n.pinned ? 'pinned' : '') + '">' +
            '<div class="row between"><span class="note-title">' + ui.esc(n.title || '—') + '</span>' +
              '<button class="btn xs ghost" data-pin="' + ui.esc(n.id) + '">' + ui.icon('star') + '</button></div>' +
            '<div class="note-body">' + ui.esc(n.body || '') + '</div>' +
            '<div class="row between"><span class="note-meta">' + new Date(n.updatedAt).toLocaleString(HC.i18n.lang === 'ar' ? 'ar-EG' : 'en-GB', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) + '</span>' +
              '<span class="row tight">' +
                '<button class="btn xs ghost" data-edit="' + ui.esc(n.id) + '">' + ui.icon('code') + '</button>' +
                '<button class="btn xs ghost" data-del="' + ui.esc(n.id) + '">' + ui.icon('trash') + '</button>' +
              '</span></div>' +
          '</div></div>'
        ).join('') + '</div>';

        listBox.querySelectorAll('[data-edit]').forEach((b) => b.addEventListener('click', () => editNote(notes.find((n) => n.id === b.dataset.edit))));
        listBox.querySelectorAll('[data-del]').forEach((b) => b.addEventListener('click', async () => {
          const ok = await ui.confirm({ title: t('common.delete'), body: t('tools.noteDeleteConfirm'), danger: true, okText: t('common.delete') });
          if (!ok) return;
          await HC.db.deleteNote(b.dataset.del);
          ui.toast(t('files.deleted'), 'ok');
          load();
        }));
        listBox.querySelectorAll('[data-pin]').forEach((b) => b.addEventListener('click', async () => {
          const note = notes.find((n) => n.id === b.dataset.pin);
          if (!note) return;
          note.pinned = !note.pinned;
          note.updatedAt = Date.now();
          await HC.db.putNote(note);
          load();
        }));
      }

      function editNote(existing) {
        const note = existing || { id: HC.db.uid('note'), title: '', body: '', pinned: false, createdAt: Date.now(), updatedAt: Date.now() };
        const html = '<h3>' + ui.esc(existing ? t('common.details') : t('tools.noteNew')) + '</h3>' +
          '<div class="field"><label>' + ui.esc(t('tools.noteTitle')) + '</label><input type="text" id="noteTitle" maxlength="80" value="' + ui.esc(note.title) + '"></div>' +
          '<div class="field" style="margin-top:10px"><label>' + ui.esc(t('tools.noteBody')) + '</label><textarea id="noteBody" rows="8">' + ui.esc(note.body) + '</textarea></div>' +
          '<div class="modal-foot"><button class="btn ghost" data-act="cancel">' + ui.esc(t('common.cancel')) + '</button>' +
          '<button class="btn primary" data-act="save">' + ui.esc(t('common.save')) + '</button></div>';
        const modal = ui.openModal(html);
        modal.root.querySelector('#noteTitle').focus();
        modal.root.addEventListener('click', async (e) => {
          const act = e.target.closest('[data-act]');
          if (!act) return;
          if (act.dataset.act === 'cancel') { modal.close(); return; }
          note.title = modal.root.querySelector('#noteTitle').value.trim();
          note.body = modal.root.querySelector('#noteBody').value;
          note.updatedAt = Date.now();
          if (!note.title && !note.body) { modal.close(); return; }
          await HC.db.putNote(note);
          modal.close();
          ui.toast(t('tools.noteSaved'), 'ok');
          load();
        });
      }

      host.querySelector('#noteNew').addEventListener('click', () => editNote(null));
      host.querySelector('#noteSearch').addEventListener('input', ui.debounce((e) => { filter = e.target.value.trim(); paint(); }, 160));
      load();
    }
  });
})(window.HC = window.HC || {});
