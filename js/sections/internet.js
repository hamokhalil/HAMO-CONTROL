/* ==========================================================================
   HAMO CONTROL - sections/internet.js
   Real network measurements: speed, latency, stability, public IP,
   reachability, plus a stored log of results.
   Endpoints: Cloudflare's public speed test service, ipify for the IP.
   ========================================================================== */
(function (HC) {
  'use strict';
  const ui = HC.ui;
  const t = HC.t;

  const DOWN = 'https://speed.cloudflare.com/__down?bytes=';
  const UP = 'https://speed.cloudflare.com/__up';
  const IP_URL = 'https://api.ipify.org?format=json';
  const REACH = [
    { name: 'Cloudflare', url: 'https://speed.cloudflare.com/__down?bytes=0' },
    { name: 'GitHub', url: 'https://github.com/favicon.ico' },
    { name: 'Google', url: 'https://www.google.com/favicon.ico' },
    { name: 'Wikipedia', url: 'https://www.wikipedia.org/favicon.ico' }
  ];

  let busy = false;
  let aborted = false;

  function timedFetch(url, opts, timeoutMs) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs || 20000);
    const t0 = performance.now();
    return fetch(url, Object.assign({ cache: 'no-store', signal: ctrl.signal }, opts || {}))
      .then((res) => res.arrayBuffer().then((buf) => ({ ms: performance.now() - t0, bytes: buf.byteLength, ok: res.ok, status: res.status })))
      .finally(() => clearTimeout(timer));
  }

  function mean(arr) { return arr.reduce((a, b) => a + b, 0) / (arr.length || 1); }
  function stdev(arr) {
    if (arr.length < 2) return 0;
    const m = mean(arr);
    return Math.sqrt(mean(arr.map((v) => (v - m) * (v - m))));
  }

  /* ----------------------------- measurements ---------------------------- */
  async function measureLatency(count, onTick) {
    const samples = [];
    for (let i = 0; i < count; i++) {
      if (aborted) throw new Error('aborted');
      try {
        const r = await timedFetch(DOWN + '0', {}, 8000);
        samples.push(r.ms);
      } catch (e) { /* a single failed probe is skipped */ }
      if (onTick) onTick(i + 1, count);
    }
    if (!samples.length) throw new Error('no latency samples');
    const diffs = [];
    for (let i = 1; i < samples.length; i++) diffs.push(Math.abs(samples[i] - samples[i - 1]));
    return {
      samples: samples,
      min: Math.min.apply(null, samples),
      avg: mean(samples),
      max: Math.max.apply(null, samples),
      jitter: diffs.length ? mean(diffs) : 0,
      stdev: stdev(samples)
    };
  }

  async function measureDownload(onProgress) {
    await timedFetch(DOWN + '250000', {}, 15000);
    const sizes = [2000000, 5000000, 8000000];
    let bytes = 0, ms = 0;
    for (let i = 0; i < sizes.length; i++) {
      if (aborted) throw new Error('aborted');
      const r = await timedFetch(DOWN + sizes[i], {}, 40000);
      bytes += r.bytes; ms += r.ms;
      if (onProgress) onProgress((i + 1) / sizes.length, bytes, ms);
    }
    if (!ms) throw new Error('download failed');
    return { mbps: (bytes * 8) / (ms / 1000) / 1e6, bytes: bytes, ms: ms };
  }

  async function measureUpload(onProgress) {
    const size = 1024 * 1024;
    const payload = new Uint8Array(size);
    if (window.crypto && crypto.getRandomValues) {
      for (let off = 0; off < size; off += 65536) crypto.getRandomValues(payload.subarray(off, Math.min(off + 65536, size)));
    }
    let bytes = 0, ms = 0;
    for (let i = 0; i < 3; i++) {
      if (aborted) throw new Error('aborted');
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 40000);
      const t0 = performance.now();
      try {
        const res = await fetch(UP, {
          method: 'POST', body: payload, cache: 'no-store', signal: ctrl.signal,
          headers: { 'Content-Type': 'application/octet-stream' }
        });
        await res.arrayBuffer();
        ms += performance.now() - t0;
        bytes += size;
      } finally { clearTimeout(timer); }
      if (onProgress) onProgress((i + 1) / 3, bytes, ms);
    }
    if (!ms) throw new Error('upload failed');
    return { mbps: (bytes * 8) / (ms / 1000) / 1e6, bytes: bytes, ms: ms };
  }

  /* ------------------------------ rendering ------------------------------ */
  function render(root) {
    root.innerHTML =
      '<div class="page-head"><div><h1>' + ui.esc(t('net.title')) + '</h1><div class="sub">' + ui.esc(t('net.sub')) + '</div></div></div>' +
      '<div id="netOffline"></div>' +
      '<div class="grid">' +
        '<div class="card c8 reveal">' +
          '<div class="card-head"><h2>' + ui.icon('activity') + ui.esc(t('net.speedTest')) + '</h2>' +
            '<button class="btn primary sm" id="speedBtn">' + ui.icon('play') + ui.esc(t('net.startTest')) + '</button></div>' +
          '<div class="card-sub">' + ui.esc(t('net.speedTestSub')) + '</div>' +
          '<div class="grid" style="gap:12px">' +
            '<div class="c3"><div id="gaugeDown"></div><div class="center small dim">' + ui.esc(t('net.download')) + '</div></div>' +
            '<div class="c3"><div id="gaugeUp"></div><div class="center small dim">' + ui.esc(t('net.upload')) + '</div></div>' +
            '<div class="c3"><div id="gaugePing"></div><div class="center small dim">' + ui.esc(t('net.ping')) + '</div></div>' +
            '<div class="c3"><div id="gaugeJitter"></div><div class="center small dim">' + ui.esc(t('net.jitter')) + '</div></div>' +
          '</div>' +
          '<div class="progress indeterminate hidden" id="speedProgress" style="margin-top:14px"><span></span></div>' +
          '<div class="small dim" id="speedPhase" style="margin-top:10px">' + ui.esc(t('net.phase.idle')) + '</div>' +
          '<div class="tiny faint" style="margin-top:10px">' + ui.esc(t('net.disclaimer')) + '</div>' +
          '<div class="tiny faint" style="margin-top:4px">' + ui.esc(t('net.server')) + ': speed.cloudflare.com</div>' +
        '</div>' +
        '<div class="card c4 reveal">' +
          '<div class="card-head"><h2>' + ui.icon('globe') + ui.esc(t('net.publicIp')) + '</h2></div>' +
          '<div class="card-sub">' + ui.esc(t('net.publicIpSub')) + '</div>' +
          '<div id="ipBox" class="mono small dim">—</div>' +
          '<button class="btn sm wide" id="ipBtn" style="margin-top:10px">' + ui.icon('link') + ui.esc(t('net.showIp')) + '</button>' +
          '<hr>' +
          '<div class="card-head"><h3>' + ui.icon('server') + ui.esc(t('net.networkInfo')) + '</h3></div>' +
          '<div id="netInfo"></div>' +
        '</div>' +
        '<div class="card c6 reveal">' +
          '<div class="card-head"><h2>' + ui.icon('activity') + ui.esc(t('net.stability')) + '</h2>' +
            '<button class="btn sm ghost" id="stabBtn">' + ui.esc(t('net.runStability')) + '</button></div>' +
          '<div class="card-sub">' + ui.esc(t('net.stabilitySub')) + '</div>' +
          '<div id="stabOut" class="dim small">—</div>' +
          '<div id="stabChart" style="margin-top:12px"></div>' +
        '</div>' +
        '<div class="card c6 reveal">' +
          '<div class="card-head"><h2>' + ui.icon('wifi') + ui.esc(t('net.reachability')) + '</h2>' +
            '<button class="btn sm ghost" id="reachBtn">' + ui.esc(t('net.testAll')) + '</button></div>' +
          '<div class="card-sub">' + ui.esc(t('net.reachabilitySub')) + '</div>' +
          '<div id="reachOut"></div>' +
        '</div>' +
        '<div class="card c12 reveal">' +
          '<div class="card-head"><h2>' + ui.icon('clock') + ui.esc(t('net.history')) + '</h2>' +
            '<button class="btn xs ghost" id="clearLog">' + ui.icon('trash') + ui.esc(t('net.clearHistory')) + '</button></div>' +
          '<div class="card-sub">' + ui.esc(t('net.historySub')) + '</div>' +
          '<div id="netLog"></div>' +
        '</div>' +
      '</div>';

    paintGauges(null);
    paintNetInfo();
    paintLog();
    paintOffline();

    document.getElementById('speedBtn').addEventListener('click', runSpeed);
    document.getElementById('stabBtn').addEventListener('click', runStability);
    document.getElementById('reachBtn').addEventListener('click', runReachability);
    document.getElementById('ipBtn').addEventListener('click', lookupIp);
    document.getElementById('clearLog').addEventListener('click', () => {
      HC.store.clearNetLog();
      paintLog();
      ui.toast(t('common.success'), 'ok');
    });

    window.addEventListener('online', paintOffline);
    window.addEventListener('offline', paintOffline);
  }

  function paintOffline() {
    const box = document.getElementById('netOffline');
    if (!box) return;
    box.innerHTML = navigator.onLine ? '' : '<div class="alert warn">' + ui.icon('alert') + '<div>' + ui.esc(t('net.offline')) + '</div></div>';
  }

  function paintGauges(res) {
    const d = document.getElementById('gaugeDown');
    const u = document.getElementById('gaugeUp');
    const p = document.getElementById('gaugePing');
    const j = document.getElementById('gaugeJitter');
    if (!d) return;
    const has = res && typeof res.download === 'number';
    HC.charts.gauge(d, { value: has ? res.download : 0, max: has ? Math.max(50, Math.ceil(res.download / 50) * 50) : 100, unit: t('net.mbps'), text: has ? res.download.toFixed(1) : '—' });
    HC.charts.gauge(u, { value: has && typeof res.upload === 'number' ? res.upload : 0, max: has && res.upload ? Math.max(20, Math.ceil(res.upload / 20) * 20) : 50, unit: t('net.mbps'), text: has && typeof res.upload === 'number' ? res.upload.toFixed(1) : '—' });
    HC.charts.gauge(p, { value: has ? res.ping : 0, max: has ? Math.max(100, Math.ceil(res.ping / 100) * 100) : 200, unit: t('net.ms'), text: has ? res.ping.toFixed(0) : '—' });
    HC.charts.gauge(j, { value: has ? res.jitter : 0, max: has ? Math.max(50, Math.ceil(res.jitter / 50) * 50) : 100, unit: t('net.ms'), text: has ? res.jitter.toFixed(1) : '—' });
  }

  function paintNetInfo() {
    const box = document.getElementById('netInfo');
    if (!box) return;
    const conn = ui.conn();
    const rows = [];
    rows.push([t('topbar.online'), navigator.onLine ? t('common.yes') : t('common.no')]);
    if (conn) {
      if (conn.effectiveType) rows.push([t('dash.effectiveType'), conn.effectiveType.toUpperCase()]);
      if (typeof conn.downlink === 'number') rows.push([t('dash.downlink'), conn.downlink + ' Mbps']);
      if (typeof conn.rtt === 'number') rows.push([t('dash.rtt'), conn.rtt + ' ms']);
      if (typeof conn.saveData === 'boolean') rows.push([t('dash.dataSaver'), conn.saveData ? t('common.on') : t('common.off')]);
      if (conn.type) rows.push([t('common.type'), conn.type]);
    }
    if (rows.length === 1) {
      box.innerHTML = '<div class="alert">' + ui.icon('info') + '<div>' + ui.esc(t('common.notSupported')) + '</div></div>';
      return;
    }
    box.innerHTML = '<dl class="kv">' + rows.map((r) => '<dt>' + ui.esc(r[0]) + '</dt><dd class="mono">' + ui.esc(r[1]) + '</dd>').join('') + '</dl>';
  }

  async function runSpeed() {
    if (busy) return;
    if (!navigator.onLine) { ui.toast(t('net.offline'), 'warn'); return; }
    busy = true; aborted = false;
    const btn = document.getElementById('speedBtn');
    const bar = document.getElementById('speedProgress');
    const phase = document.getElementById('speedPhase');
    btn.disabled = true;
    bar.classList.remove('hidden');
    const setPhase = (txt) => { if (phase) phase.textContent = txt; };
    try {
      setPhase(t('net.phase.latency'));
      const lat = await measureLatency(6);
      HC.charts.gauge(document.getElementById('gaugePing'), { value: lat.min, max: Math.max(100, Math.ceil(lat.min / 100) * 100), unit: t('net.ms'), text: lat.min.toFixed(0) });

      setPhase(t('net.phase.download'));
      const down = await measureDownload((p) => { setPhase(t('net.phase.download') + ' ' + Math.round(p * 100) + '%'); });
      HC.charts.gauge(document.getElementById('gaugeDown'), { value: down.mbps, max: Math.max(50, Math.ceil(down.mbps / 50) * 50), unit: t('net.mbps'), text: down.mbps.toFixed(1) });

      setPhase(t('net.phase.upload'));
      const up = await measureUpload((p) => { setPhase(t('net.phase.upload') + ' ' + Math.round(p * 100) + '%'); });

      const result = {
        download: down.mbps,
        upload: up.mbps,
        ping: lat.min,
        jitter: lat.jitter
      };
      paintGauges(result);
      setPhase(t('net.phase.done'));
      HC.store.addNetResult({ kind: 'speed', download: +result.download.toFixed(2), upload: +result.upload.toFixed(2), ping: +result.ping.toFixed(1), jitter: +result.jitter.toFixed(1) });
      paintLog();
      ui.toast(t('net.phase.done'), 'ok');
    } catch (err) {
      setPhase(t('net.phase.error') + ': ' + (err && err.message ? err.message : ''));
      ui.toast(t('net.testFailed') + ': ' + (err && err.message ? err.message : ''), 'bad');
    } finally {
      busy = false;
      btn.disabled = false;
      bar.classList.add('hidden');
    }
  }

  async function runStability() {
    if (busy) return;
    if (!navigator.onLine) { ui.toast(t('net.offline'), 'warn'); return; }
    busy = true; aborted = false;
    const btn = document.getElementById('stabBtn');
    const out = document.getElementById('stabOut');
    btn.disabled = true;
    out.innerHTML = '<div class="row"><span class="spinner"></span><span class="small dim">' + ui.esc(t('common.inProgress')) + '</span></div>';
    try {
      const lat = await measureLatency(12, (i, n) => {
        out.innerHTML = '<div class="small dim">' + ui.esc(t('common.inProgress')) + ' ' + i + '/' + n + '</div>';
      });
      const stable = lat.stdev < 25;
      out.innerHTML =
        '<div class="row between" style="margin-bottom:8px">' +
          '<span class="badge ' + (stable ? 'ok' : 'warn') + '">' + ui.esc(stable ? t('net.stable') : t('net.unstable')) + '</span>' +
          '<span class="small dim">' + lat.samples.length + ' ' + ui.esc(t('net.samples')) + '</span>' +
        '</div>' +
        '<dl class="kv">' +
          '<dt>' + ui.esc(t('net.ping')) + ' min</dt><dd class="mono">' + lat.min.toFixed(1) + ' ms</dd>' +
          '<dt>' + ui.esc(t('net.ping')) + ' avg</dt><dd class="mono">' + lat.avg.toFixed(1) + ' ms</dd>' +
          '<dt>' + ui.esc(t('net.ping')) + ' max</dt><dd class="mono">' + lat.max.toFixed(1) + ' ms</dd>' +
          '<dt>' + ui.esc(t('net.jitter')) + '</dt><dd class="mono">' + lat.jitter.toFixed(1) + ' ms</dd>' +
          '<dt>σ</dt><dd class="mono">' + lat.stdev.toFixed(1) + ' ms</dd>' +
        '</dl>';
      HC.charts.line(document.getElementById('stabChart'), {
        values: lat.samples.map((v) => +v.toFixed(1)),
        labels: lat.samples.map((v, i) => String(i + 1)),
        height: 150
      });
      HC.store.addNetResult({ kind: 'stability', ping: +lat.avg.toFixed(1), jitter: +lat.jitter.toFixed(1), samples: lat.samples.length });
      paintLog();
    } catch (err) {
      out.innerHTML = '<div class="alert bad">' + ui.icon('alert') + '<div>' + ui.esc(t('net.testFailed') + ': ' + (err && err.message ? err.message : '')) + '</div></div>';
    } finally {
      busy = false;
      btn.disabled = false;
    }
  }

  async function runReachability() {
    if (busy) return;
    const btn = document.getElementById('reachBtn');
    const out = document.getElementById('reachOut');
    btn.disabled = true;
    const rows = [];
    out.innerHTML = '<div class="row"><span class="spinner"></span><span class="small dim">' + ui.esc(t('common.inProgress')) + '</span></div>';
    for (const site of REACH) {
      const t0 = performance.now();
      let ok = false;
      try {
        const ctrl = new AbortController();
        const timer = setTimeout(() => ctrl.abort(), 8000);
        await fetch(site.url, { mode: 'no-cors', cache: 'no-store', signal: ctrl.signal });
        clearTimeout(timer);
        ok = true;
      } catch (e) { ok = false; }
      rows.push({ name: site.name, ms: performance.now() - t0, ok: ok });
    }
    out.innerHTML = '<table class="data"><thead><tr><th>' + ui.esc(t('common.name')) + '</th><th class="num">' + ui.esc(t('net.ms')) + '</th><th>' + ui.esc(t('common.status')) + '</th></tr></thead><tbody>' +
      rows.map((r) => '<tr><td>' + ui.esc(r.name) + '</td><td class="num">' + r.ms.toFixed(0) + '</td><td><span class="badge ' + (r.ok ? 'ok' : 'bad') + '">' + ui.esc(r.ok ? t('net.reachable') : t('net.unreachable')) + '</span></td></tr>').join('') +
      '</tbody></table>';
    const reachable = rows.filter((r) => r.ok).length;
    HC.store.addNetResult({ kind: 'reachability', reachable: reachable, total: rows.length });
    paintLog();
    btn.disabled = false;
  }

  async function lookupIp() {
    const btn = document.getElementById('ipBtn');
    const box = document.getElementById('ipBox');
    btn.disabled = true;
    box.innerHTML = '<span class="spinner"></span>';
    try {
      const res = await fetch(IP_URL, { cache: 'no-store' });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const data = await res.json();
      box.innerHTML = '<div class="stat-value sm mono">' + ui.esc(data.ip) + '</div>' +
        '<div class="tiny faint">' + ui.esc(t('net.ipProvider')) + ': ipify.org</div>';
      HC.store.addNetResult({ kind: 'ip', ip: data.ip });
      paintLog();
    } catch (err) {
      box.innerHTML = '<div class="alert bad">' + ui.icon('alert') + '<div>' + ui.esc(t('net.testFailed') + ': ' + err.message) + '</div></div>';
    } finally {
      btn.disabled = false;
    }
  }

  function paintLog() {
    const box = document.getElementById('netLog');
    if (!box) return;
    const rows = HC.store.netlog;
    if (!rows.length) {
      box.innerHTML = '<div class="empty">' + ui.icon('clock') + '<div>' + ui.esc(t('net.noHistory')) + '</div></div>';
      return;
    }
    box.innerHTML = '<div class="table-wrap"><table class="data"><thead><tr>' +
      '<th>' + ui.esc(t('common.time')) + '</th><th>' + ui.esc(t('common.type')) + '</th>' +
      '<th class="num">' + ui.esc(t('net.download')) + '</th><th class="num">' + ui.esc(t('net.upload')) + '</th>' +
      '<th class="num">' + ui.esc(t('net.ping')) + '</th><th class="num">' + ui.esc(t('net.jitter')) + '</th></tr></thead><tbody>' +
      rows.slice(0, 30).map((r) => {
        const time = new Date(r.at).toLocaleString(HC.i18n.lang === 'ar' ? 'ar-EG' : 'en-GB', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
        let detail = '';
        if (r.kind === 'speed') {
          detail = '<td class="num">' + (r.download != null ? r.download + ' Mbps' : '—') + '</td>' +
            '<td class="num">' + (r.upload != null ? r.upload + ' Mbps' : '—') + '</td>' +
            '<td class="num">' + (r.ping != null ? r.ping + ' ms' : '—') + '</td>' +
            '<td class="num">' + (r.jitter != null ? r.jitter + ' ms' : '—') + '</td>';
        } else if (r.kind === 'stability') {
          detail = '<td class="num">—</td><td class="num">—</td><td class="num">' + r.ping + ' ms</td><td class="num">' + r.jitter + ' ms</td>';
        } else if (r.kind === 'reachability') {
          detail = '<td class="num" colspan="4">' + r.reachable + '/' + r.total + '</td>';
        } else if (r.kind === 'ip') {
          detail = '<td class="num mono" colspan="4">' + ui.esc(r.ip) + '</td>';
        }
        return '<tr><td class="mono tiny">' + ui.esc(time) + '</td><td>' + ui.esc(r.kind) + '</td>' + detail + '</tr>';
      }).join('') + '</tbody></table></div>';
  }

  function destroy() {
    aborted = true;
    busy = false;
  }

  HC.sections.internet = { render: render, destroy: destroy };
})(window.HC = window.HC || {});
