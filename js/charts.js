/* ==========================================================================
   HAMO CONTROL - charts.js
   Small hand-written SVG chart helpers (no chart library, keeps the app light).
   ========================================================================== */
(function (HC) {
  'use strict';

  const NS = 'http://www.w3.org/2000/svg';

  function svgEl(tag, attrs) {
    const node = document.createElementNS(NS, tag);
    if (attrs) Object.keys(attrs).forEach((k) => node.setAttribute(k, attrs[k]));
    return node;
  }

  function niceMax(max) {
    if (!isFinite(max) || max <= 0) return 1;
    const pow = Math.pow(10, Math.floor(Math.log10(max)));
    const n = max / pow;
    const step = n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10;
    return step * pow;
  }

  function emptyNote(container, text) {
    container.innerHTML = '<div class="empty">' + HC.icon('chart') + '<div>' + HC.esc(text) + '</div></div>';
  }

  /**
   * Line / area chart.
   * opts: { values: number[], labels: string[], height, unit, digits }
   */
  function line(container, opts) {
    const o = opts || {};
    const values = (o.values || []).map((v) => Number(v) || 0);
    if (!values.length) { emptyNote(container, o.emptyText || HC.t('dash.noData')); return; }
    const height = o.height || 180;
    const width = 640;
    const pad = { l: 34, r: 10, t: 12, b: 24 };
    const maxV = niceMax(Math.max.apply(null, values.concat([1])));
    const innerW = width - pad.l - pad.r;
    const innerH = height - pad.t - pad.b;
    const stepX = values.length > 1 ? innerW / (values.length - 1) : 0;
    const y = (v) => pad.t + innerH - (v / maxV) * innerH;
    const x = (i) => pad.l + i * stepX;

    const svg = svgEl('svg', { class: 'chart', viewBox: '0 0 ' + width + ' ' + height, preserveAspectRatio: 'none', role: 'img' });
    const defs = svgEl('defs');
    const grad = svgEl('linearGradient', { id: 'areaGrad-' + Math.random().toString(36).slice(2), x1: '0', y1: '0', x2: '0', y2: '1' });
    const gid = grad.getAttribute('id');
    const stop1 = svgEl('stop', { offset: '0%', 'stop-color': 'var(--accent)', 'stop-opacity': '0.55' });
    const stop2 = svgEl('stop', { offset: '100%', 'stop-color': 'var(--accent)', 'stop-opacity': '0.02' });
    grad.appendChild(stop1); grad.appendChild(stop2);
    defs.appendChild(grad);
    svg.appendChild(defs);

    for (let i = 0; i <= 4; i++) {
      const val = (maxV / 4) * i;
      const yy = y(val);
      svg.appendChild(svgEl('line', { class: 'grid-line', x1: pad.l, x2: width - pad.r, y1: yy, y2: yy }));
      const label = svgEl('text', { class: 'axis-label', x: pad.l - 6, y: yy + 3.5, 'text-anchor': 'end' });
      label.textContent = val >= 1000 ? (val / 1000).toFixed(1) + 'k' : String(Math.round(val * 100) / 100);
      svg.appendChild(label);
    }

    const pts = values.map((v, i) => [x(i), y(v)]);
    const linePath = pts.map((p, i) => (i === 0 ? 'M' : 'L') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' ');
    const areaPath = linePath + ' L' + pts[pts.length - 1][0].toFixed(1) + ' ' + (pad.t + innerH) + ' L' + pts[0][0].toFixed(1) + ' ' + (pad.t + innerH) + ' Z';

    if (o.area !== false) {
      const area = svgEl('path', { class: 'series-area', d: areaPath, fill: 'url(#' + gid + ')' });
      svg.appendChild(area);
    }
    svg.appendChild(svgEl('path', { class: 'series-line', d: linePath }));
    pts.forEach((p) => svg.appendChild(svgEl('circle', { class: 'dot', cx: p[0], cy: p[1], r: 2.6 })));

    (o.labels || []).forEach((label, i) => {
      if (values.length > 7 && i % 2 !== 0 && i !== values.length - 1) return;
      const t = svgEl('text', { class: 'axis-label', x: x(i), y: height - 6, 'text-anchor': 'middle' });
      t.textContent = label;
      svg.appendChild(t);
    });

    container.innerHTML = '';
    container.appendChild(svg);
  }

  /** Bar chart. opts: { values, labels, height, unit } */
  function bars(container, opts) {
    const o = opts || {};
    const values = (o.values || []).map((v) => Number(v) || 0);
    if (!values.length) { emptyNote(container, o.emptyText || HC.t('dash.noData')); return; }
    const height = o.height || 180;
    const width = 640;
    const pad = { l: 34, r: 10, t: 12, b: 26 };
    const maxV = niceMax(Math.max.apply(null, values.concat([1])));
    const innerW = width - pad.l - pad.r;
    const innerH = height - pad.t - pad.b;
    const slot = innerW / values.length;
    const barW = Math.min(46, slot * 0.58);

    const svg = svgEl('svg', { class: 'chart', viewBox: '0 0 ' + width + ' ' + height, preserveAspectRatio: 'none', role: 'img' });
    for (let i = 0; i <= 4; i++) {
      const val = (maxV / 4) * i;
      const yy = pad.t + innerH - (val / maxV) * innerH;
      svg.appendChild(svgEl('line', { class: 'grid-line', x1: pad.l, x2: width - pad.r, y1: yy, y2: yy }));
      const label = svgEl('text', { class: 'axis-label', x: pad.l - 6, y: yy + 3.5, 'text-anchor': 'end' });
      label.textContent = String(Math.round(val));
      svg.appendChild(label);
    }
    values.forEach((v, i) => {
      const h = maxV ? (v / maxV) * innerH : 0;
      const bx = pad.l + i * slot + (slot - barW) / 2;
      const rect = svgEl('rect', {
        class: 'bar', x: bx, y: pad.t + innerH - h, width: barW, height: Math.max(h, v > 0 ? 2 : 0), rx: 5
      });
      const title = svgEl('title');
      title.textContent = (o.labels && o.labels[i] ? o.labels[i] + ': ' : '') + v + (o.unit ? ' ' + o.unit : '');
      rect.appendChild(title);
      svg.appendChild(rect);
      if (o.labels && o.labels[i]) {
        const t = svgEl('text', { class: 'axis-label', x: pad.l + i * slot + slot / 2, y: height - 8, 'text-anchor': 'middle' });
        t.textContent = o.labels[i];
        svg.appendChild(t);
      }
    });
    container.innerHTML = '';
    container.appendChild(svg);
  }

  /** Radial gauge. opts: { value, max, unit, label, digits } */
  function gauge(container, opts) {
    const o = opts || {};
    const max = o.max || 100;
    const value = Math.max(0, Math.min(Number(o.value) || 0, max));
    const size = 180, r = 70, cx = size / 2, cy = size / 2;
    const circumference = 2 * Math.PI * r * 0.75;
    const svg = svgEl('svg', { viewBox: '0 0 ' + size + ' ' + size, style: 'width:100%;height:auto;display:block' });
    const track = svgEl('circle', {
      class: 'gauge-track', cx: cx, cy: cy, r: r,
      'stroke-dasharray': circumference + ' ' + (2 * Math.PI * r),
      'stroke-dashoffset': 0, transform: 'rotate(135 ' + cx + ' ' + cy + ')'
    });
    const fill = svgEl('circle', {
      class: 'gauge-fill', cx: cx, cy: cy, r: r,
      'stroke-dasharray': circumference + ' ' + (2 * Math.PI * r),
      'stroke-dashoffset': circumference - (value / max) * circumference,
      transform: 'rotate(135 ' + cx + ' ' + cy + ')'
    });
    if (o.color) fill.setAttribute('stroke', o.color);
    svg.appendChild(track);
    svg.appendChild(fill);
    const wrap = document.createElement('div');
    wrap.className = 'gauge';
    wrap.appendChild(svg);
    const valBox = document.createElement('div');
    valBox.className = 'gauge-val';
    valBox.innerHTML = '<div><strong>' + HC.esc(o.text != null ? o.text : (Math.round(value * 10) / 10)) + '</strong><small>' + HC.esc(o.unit || '') + '</small></div>';
    wrap.appendChild(valBox);
    container.innerHTML = '';
    container.appendChild(wrap);
  }

  /** Donut used/free. opts: { used, total, label } */
  function donut(container, opts) {
    const o = opts || {};
    const total = Number(o.total) || 0;
    const used = Math.max(0, Number(o.used) || 0);
    const ratio = total > 0 ? Math.min(used / total, 1) : 0;
    const size = 180, r = 70, cx = size / 2, cy = size / 2;
    const c = 2 * Math.PI * r;
    const svg = svgEl('svg', { viewBox: '0 0 ' + size + ' ' + size, style: 'width:100%;height:auto;display:block' });
    svg.appendChild(svgEl('circle', { fill: 'none', stroke: 'rgba(148,163,184,.18)', 'stroke-width': 14, cx: cx, cy: cy, r: r }));
    svg.appendChild(svgEl('circle', {
      fill: 'none', stroke: 'var(--accent)', 'stroke-width': 14, 'stroke-linecap': 'round',
      cx: cx, cy: cy, r: r, 'stroke-dasharray': (ratio * c) + ' ' + c,
      transform: 'rotate(-90 ' + cx + ' ' + cy + ')'
    }));
    const wrap = document.createElement('div');
    wrap.className = 'gauge';
    wrap.appendChild(svg);
    const box = document.createElement('div');
    box.className = 'gauge-val';
    box.innerHTML = '<div><strong>' + HC.esc(o.text != null ? o.text : Math.round(ratio * 100) + '%') + '</strong><small>' + HC.esc(o.label || '') + '</small></div>';
    wrap.appendChild(box);
    container.innerHTML = '';
    container.appendChild(wrap);
  }

  HC.charts = { line: line, bars: bars, gauge: gauge, donut: donut };
})(window.HC = window.HC || {});
