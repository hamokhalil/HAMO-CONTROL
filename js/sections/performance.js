/* ==========================================================================
   HAMO CONTROL - sections/performance.js
   Real benchmarks run in this tab: JavaScript execution, rendering,
   animation frames, main-thread task delay, resource timing. Stored history
   and a downloadable HTML report.
   ========================================================================== */
(function (HC) {
  'use strict';
  const ui = HC.ui;
  const t = HC.t;

  let running = false;
  let mounted = false;

  function avg(arr) { return arr.reduce((a, b) => a + b, 0) / (arr.length || 1); }

  function benchJS() {
    const t0 = performance.now();
    let sum = 0;
    for (let i = 0; i < 3000000; i++) sum += i % 7;
    let str = '';
    for (let i = 0; i < 20000; i++) str += 'x' + i;
    const arr = new Array(60000);
    for (let i = 0; i < arr.length; i++) arr[i] = Math.random();
    arr.sort((a, b) => a - b);
    let m = 0;
    for (let i = 0; i < 100000; i++) m += Math.sqrt(i) * Math.sin(i);
    const ms = performance.now() - t0;
    const ops = 3000000 + 20000 + 60000 + 100000;
    return { ms: ms, opsPerSec: Math.round(ops / (ms / 1000)), checksum: Math.round(sum + str.length + arr[0] + m) };
  }

  function benchRender() {
    const wrap = document.createElement('div');
    wrap.style.cssText = 'position:absolute;left:-10000px;top:0;width:820px;font-size:10px';
    const t0 = performance.now();
    for (let i = 0; i < 2500; i++) {
      const row = document.createElement('div');
      row.textContent = 'row ' + i;
      row.style.cssText = 'height:9px;line-height:9px;border-bottom:1px solid rgba(255,255,255,.08)';
      wrap.appendChild(row);
    }
    document.body.appendChild(wrap);
    const height = wrap.offsetHeight; /* forces style + layout */
    const ms = performance.now() - t0;
    wrap.remove();
    return { ms: ms, nodes: 2500, height: height };
  }

  function benchAnimation() {
    return new Promise((resolve) => {
      const el = document.createElement('div');
      el.style.cssText = 'position:fixed;left:0;top:0;width:44px;height:44px;border-radius:50%;' +
        'background:var(--accent);z-index:9999;pointer-events:none;will-change:transform;opacity:.9';
      document.body.appendChild(el);
      let frames = 0;
      const start = performance.now();
      const duration = 2000;
      function step(now) {
        frames++;
        const p = Math.min(1, (now - start) / duration);
        const x = p * Math.max(40, window.innerWidth - 60);
        const y = Math.sin(p * 12) * 60 + 120;
        el.style.transform = 'translate(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px)';
        if (p < 1) {
          requestAnimationFrame(step);
        } else {
          const elapsed = performance.now() - start;
          el.remove();
          resolve({ fps: Math.round((frames / (elapsed / 1000)) * 10) / 10, frames: frames, ms: elapsed });
        }
      }
      requestAnimationFrame(step);
    });
  }

  async function benchInteraction() {
    const samples = [];
    for (let i = 0; i < 10; i++) {
      const t0 = performance.now();
      await new Promise((r) => setTimeout(r, 0));
      samples.push(performance.now() - t0);
    }
    return { ms: avg(samples), samples: samples.length };
  }

  function scoreFrom(js, render, anim, interaction) {
    const jsScore = Math.max(0, Math.min(100, (380 / Math.max(js.ms, 1)) * 100));
    const renderScore = Math.max(0, Math.min(100, (120 / Math.max(render.ms, 1)) * 100));
    const animScore = Math.max(0, Math.min(100, (anim.fps / 60) * 100));
    const intScore = Math.max(0, Math.min(100, (25 / Math.max(interaction.ms, 0.6)) * 100));
    const overall = Math.round((jsScore + renderScore + animScore + intScore) / 4);
    return { overall: overall, js: Math.round(jsScore), render: Math.round(renderScore), anim: Math.round(animScore), interaction: Math.round(intScore) };
  }

  function resourceRows() {
    let entries = [];
    try { entries = performance.getEntriesByType('resource'); } catch (e) { entries = []; }
    return entries
      .map((e) => ({ name: e.name.split('/').pop() || e.name, type: e.initiatorType, duration: e.duration, size: e.transferSize || 0 }))
      .sort((a, b) => b.duration - a.duration)
      .slice(0, 25);
  }

  function navTiming() {
    try {
      const nav = performance.getEntriesByType('navigation')[0];
      if (!nav) return null;
      return {
        ttfb: nav.responseStart,
        domReady: nav.domContentLoadedEventEnd,
        load: nav.loadEventEnd,
        transfer: nav.transferSize || 0
      };
    } catch (e) { return null; }
  }

  function render(root) {
    mounted = true;
    root.innerHTML =
      '<div class="page-head"><div><h1>' + ui.esc(t('perf.title')) + '</h1><div class="sub">' + ui.esc(t('perf.sub')) + '</div></div>' +
        '<div class="row tight">' +
          '<button class="btn ghost sm" id="perfReport">' + ui.icon('download') + ui.esc(t('perf.report')) + '</button>' +
          '<button class="btn primary sm" id="perfRun">' + ui.icon('play') + ui.esc(t('perf.runAll')) + '</button>' +
        '</div>' +
      '</div>' +
      '<div id="perfStatus"></div>' +
      '<div class="grid">' +
        '<div class="card c3 reveal"><div class="stat-label">' + ui.icon('activity') + ui.esc(t('perf.score')) + '</div><div class="stat-value" id="pScore">—</div><div class="stat-hint" id="pScoreHint">0–100</div></div>' +
        '<div class="card c3 reveal"><div class="stat-label">' + ui.icon('code') + ui.esc(t('perf.jsTest')) + '</div><div class="stat-value" id="pJs">—</div><div class="stat-hint" id="pJsHint"></div></div>' +
        '<div class="card c3 reveal"><div class="stat-label">' + ui.icon('monitor') + ui.esc(t('perf.renderTest')) + '</div><div class="stat-value" id="pRender">—</div><div class="stat-hint">' + ui.esc(t('perf.nodesHint')) + '</div></div>' +
        '<div class="card c3 reveal"><div class="stat-label">' + ui.icon('zap') + ui.esc(t('perf.animTest')) + '</div><div class="stat-value" id="pAnim">—</div><div class="stat-hint" id="pAnimHint"></div></div>' +
        '<div class="card c6 reveal"><div class="card-head"><h2>' + ui.icon('clock') + ui.esc(t('perf.interactionTest')) + '</h2></div>' +
          '<div class="card-sub">' + ui.esc(t('perf.interactionTestSub')) + '</div>' +
          '<div class="stat-value sm" id="pInter">—</div>' +
          '<div class="tiny faint" style="margin-top:6px">' + ui.esc(t('perf.hardwareNote')) + '</div></div>' +
        '<div class="card c6 reveal"><div class="card-head"><h2>' + ui.icon('activity') + ui.esc(t('perf.history')) + '</h2></div>' +
          '<div id="perfHistory"></div>' +
          '<div id="perfCompare" class="small dim" style="margin-top:10px"></div></div>' +
        '<div class="card c7 reveal"><div class="card-head"><h2>' + ui.icon('server') + ui.esc(t('perf.resourceTiming')) + '</h2></div>' +
          '<div class="card-sub">' + ui.esc(t('perf.resourceTimingSub')) + '</div>' +
          '<div id="perfResources"></div></div>' +
        '<div class="card c5 reveal"><div class="card-head"><h2>' + ui.icon('clock') + ui.esc(t('perf.navTiming')) + '</h2></div>' +
          '<div id="perfNav"></div>' +
          '<p class="tiny faint" style="margin-top:12px">' + ui.esc(t('perf.reportHint')) + '</p></div>' +
      '</div>';

    document.getElementById('perfRun').addEventListener('click', runAll);
    document.getElementById('perfReport').addEventListener('click', downloadReport);
    paintResources();
    paintNav();
    paintHistory();
  }

  async function runAll() {
    if (running) return;
    running = true;
    const btn = document.getElementById('perfRun');
    const status = document.getElementById('perfStatus');
    btn.disabled = true;
    status.innerHTML = '<div class="alert info">' + ui.icon('activity') + '<div>' + ui.esc(t('perf.running')) + '</div></div>';
    try {
      const js = benchJS();
      document.getElementById('pJs').textContent = js.ms.toFixed(1) + ' ms';
      document.getElementById('pJsHint').textContent = ui.fmtNum(js.opsPerSec, 0) + ' ' + t('perf.opsPerSec');
      await ui.sleep(60);

      const renderRes = benchRender();
      document.getElementById('pRender').textContent = renderRes.ms.toFixed(1) + ' ms';
      await ui.sleep(60);

      const anim = await benchAnimation();
      document.getElementById('pAnim').textContent = anim.fps.toFixed(1);
      document.getElementById('pAnimHint').textContent = t('perf.fps') + ' · ' + anim.frames + ' frames';
      await ui.sleep(60);

      const inter = await benchInteraction();
      document.getElementById('pInter').textContent = inter.ms.toFixed(1) + ' ' + t('perf.ms') + ' (avg of ' + inter.samples + ')';

      const score = scoreFrom(js, renderRes, anim, inter);
      document.getElementById('pScore').textContent = score.overall;
      document.getElementById('pScoreHint').textContent = 'JS ' + score.js + ' · Render ' + score.render + ' · Anim ' + score.anim + ' · UI ' + score.interaction;

      const run = {
        at: Date.now(),
        js: { ms: +js.ms.toFixed(2), opsPerSec: js.opsPerSec },
        render: { ms: +renderRes.ms.toFixed(2), nodes: renderRes.nodes },
        anim: { fps: anim.fps, frames: anim.frames },
        interaction: { ms: +inter.ms.toFixed(2) },
        score: score,
        device: {
          browser: ui.detect.browser.name + ' ' + ui.detect.browser.version,
          os: ui.detect.os,
          cores: navigator.hardwareConcurrency || null,
          memory: navigator.deviceMemory || null
        }
      };
      HC.store.addPerfRun(run);
      paintHistory();
      status.innerHTML = '<div class="alert ok">' + ui.icon('check') + '<div>' + ui.esc(t('common.success')) + '</div></div>';
      setTimeout(() => { if (status && document.body.contains(status)) status.innerHTML = ''; }, 2600);
    } catch (err) {
      status.innerHTML = '<div class="alert bad">' + ui.icon('alert') + '<div>' + ui.esc(err.message) + '</div></div>';
    } finally {
      running = false;
      btn.disabled = false;
    }
  }

  function paintHistory() {
    const box = document.getElementById('perfHistory');
    const cmp = document.getElementById('perfCompare');
    if (!box) return;
    const runs = HC.store.perfRuns;
    if (!runs.length) {
      box.innerHTML = '<div class="empty">' + ui.icon('activity') + '<div>' + ui.esc(t('perf.noRuns')) + '</div></div>';
      if (cmp) cmp.textContent = '';
      return;
    }
    const recent = runs.slice(0, 8).reverse();
    HC.charts.bars(box, {
      values: recent.map((r) => r.score.overall),
      labels: recent.map((r) => new Date(r.at).toLocaleTimeString(HC.fmtLocale(), { hour: '2-digit', minute: '2-digit' })),
      height: 160,
      unit: t('perf.score')
    });
    if (cmp) {
      if (runs.length < 2) {
        cmp.textContent = t('perf.firstRun');
      } else {
        const last = runs[0], prev = runs[1];
        const diff = last.score.overall - prev.score.overall;
        const dir = diff >= 0 ? t('perf.faster') : t('perf.slower');
        cmp.innerHTML = '<span class="badge ' + (diff >= 0 ? 'ok' : 'warn') + '">' + (diff >= 0 ? '+' : '') + diff + ' ' + t('perf.score') + '</span> ' +
          '<span>' + ui.esc(dir) + ' ' + ui.esc(t('perf.compare')) + '</span>' +
          '<div class="tiny faint" style="margin-top:6px">' + ui.esc(new Date(prev.at).toLocaleString(HC.fmtLocale())) + ' → ' + ui.esc(new Date(last.at).toLocaleString(HC.fmtLocale())) + '</div>';
      }
    }
  }

  function paintResources() {
    const box = document.getElementById('perfResources');
    if (!box) return;
    const rows = resourceRows();
    if (!rows.length) { box.innerHTML = '<div class="empty">' + ui.esc(t('perf.noResources')) + '</div>'; return; }
    box.innerHTML = '<div class="table-wrap"><table class="data"><thead><tr>' +
      '<th>' + ui.esc(t('common.name')) + '</th><th>' + ui.esc(t('common.type')) + '</th>' +
      '<th class="num">' + ui.esc(t('perf.duration')) + '</th><th class="num">' + ui.esc(t('perf.transferSize')) + '</th></tr></thead><tbody>' +
      rows.map((r) => '<tr><td class="ellipsis" style="max-width:220px">' + ui.esc(r.name) + '</td><td>' + ui.esc(r.type) + '</td>' +
        '<td class="num">' + r.duration.toFixed(1) + ' ms</td><td class="num">' + ui.fmtBytes(r.size) + '</td></tr>').join('') +
      '</tbody></table></div>';
  }

  function paintNav() {
    const box = document.getElementById('perfNav');
    if (!box) return;
    const nav = navTiming();
    if (!nav) { box.innerHTML = '<div class="empty">' + ui.esc(t('common.notSupported')) + '</div>'; return; }
    box.innerHTML = '<dl class="kv">' +
      '<dt>' + ui.esc(t('perf.ttfb')) + '</dt><dd class="mono">' + nav.ttfb.toFixed(1) + ' ms</dd>' +
      '<dt>' + ui.esc(t('perf.domReady')) + '</dt><dd class="mono">' + nav.domReady.toFixed(1) + ' ms</dd>' +
      '<dt>' + ui.esc(t('perf.loadEvent')) + '</dt><dd class="mono">' + nav.load.toFixed(1) + ' ms</dd>' +
      '<dt>' + ui.esc(t('perf.transferSize')) + '</dt><dd class="mono">' + ui.fmtBytes(nav.transfer) + '</dd>' +
      '</dl>';
  }

  function downloadReport() {
    const runs = HC.store.perfRuns;
    const nav = navTiming();
    const res = resourceRows();
    const rows = runs.map((r) => '<tr><td>' + new Date(r.at).toLocaleString(HC.fmtLocale()) + '</td>' +
      '<td>' + r.score.overall + '</td><td>' + r.js.ms + ' ms</td><td>' + r.js.opsPerSec + '</td>' +
      '<td>' + r.render.ms + ' ms</td><td>' + r.anim.fps + '</td><td>' + r.interaction.ms + ' ms</td></tr>').join('');
    const resRows = res.map((r) => '<tr><td>' + ui.esc(r.name) + '</td><td>' + ui.esc(r.type) + '</td><td>' + r.duration.toFixed(1) + ' ms</td><td>' + ui.fmtBytes(r.size) + '</td></tr>').join('');
    const L = HC.i18n.lang;
    const html = '<!DOCTYPE html><html lang="' + L + '" dir="' + (L === 'ar' ? 'rtl' : 'ltr') + '"><head><meta charset="utf-8"><title>' + ui.esc(t('perf.reportTitle')) + '</title>' +
      '<style>body{font-family:system-ui,sans-serif;background:#0b0f16;color:#e8eef7;padding:28px;line-height:1.5}' +
      'h1{font-size:1.4rem}table{border-collapse:collapse;width:100%;margin:14px 0;font-size:.86rem}' +
      'th,td{border-bottom:1px solid #22303f;padding:7px 9px;text-align:start}th{color:#8fa2b8}' +
      'code{background:#141c26;padding:1px 5px;border-radius:4px}</style></head><body>' +
      '<h1>' + ui.esc(t('perf.reportTitle')) + '</h1>' +
      '<p>' + ui.esc(t('perf.reportGenerated')) + ': ' + new Date().toLocaleString(HC.fmtLocale()) + '</p>' +
      '<p>' + ui.esc(t('dev.browserName')) + ': <code>' + ui.esc(ui.detect.browser.name + ' ' + ui.detect.browser.version) + '</code> · ' +
      ui.esc(t('dev.os')) + ': <code>' + ui.esc(ui.detect.os) + '</code> · ' + ui.esc(t('dev.cores')) + ': <code>' + (navigator.hardwareConcurrency || '—') + '</code></p>' +
      (nav ? '<p>' + ui.esc(t('perf.navTiming')) + ': ' + ui.esc(t('perf.ttfb')) + ' ' + nav.ttfb.toFixed(1) + ' ms · ' + ui.esc(t('perf.domReady')) + ' ' + nav.domReady.toFixed(1) + ' ms · ' + ui.esc(t('perf.loadEvent')) + ' ' + nav.load.toFixed(1) + ' ms</p>' : '') +
      '<h2>' + ui.esc(t('perf.history')) + '</h2>' +
      (runs.length ? '<table><thead><tr><th>' + ui.esc(t('perf.reportWhen')) + '</th><th>' + ui.esc(t('perf.score')) + '</th><th>JS</th><th>ops/s</th><th>' + ui.esc(t('perf.renderTest')) + '</th><th>FPS</th><th>' + ui.esc(t('perf.interactionTest')) + '</th></tr></thead><tbody>' + rows + '</tbody></table>' : '<p>' + ui.esc(t('perf.reportNoRuns')) + '</p>') +
      '<h2>' + ui.esc(t('perf.resources')) + '</h2>' +
      (res.length ? '<table><thead><tr><th>' + ui.esc(t('common.name')) + '</th><th>' + ui.esc(t('common.type')) + '</th><th>' + ui.esc(t('perf.duration')) + '</th><th>' + ui.esc(t('perf.transferSize')) + '</th></tr></thead><tbody>' + resRows + '</tbody></table>' : '<p>' + ui.esc(t('perf.noResources')) + '</p>') +
      '<p style="color:#8fa2b8;font-size:.8rem">' + ui.esc(t('perf.reportNote')) + '</p>' +
      '</body></html>';
    ui.download('hamo-control-performance-report.html', html, 'text/html');
  }

  function destroy() { mounted = false; void mounted; }

  HC.sections.performance = { render: render, destroy: destroy };
})(window.HC = window.HC || {});
