/* ==========================================================================
   HAMO CONTROL - tools/convert.js
   Text encoder/decoder, Base64, JSON, HTML/CSS/JS formatters, hash generator,
   unit converter and colour picker.
   ========================================================================== */
(function (HC) {
  'use strict';
  const ui = HC.ui;
  const t = HC.t;
  const kit = HC.toolkit;

  /* ----------------------------- helpers --------------------------------- */
  function bytesToBase64(bytes) {
    let bin = '';
    const chunk = 0x8000;
    for (let i = 0; i < bytes.length; i += chunk) {
      bin += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
    }
    return btoa(bin);
  }
  function base64ToBytes(str) {
    const clean = String(str).replace(/[^A-Za-z0-9+/=]/g, '');
    const bin = atob(clean);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }
  function textToBytes(str) { return new TextEncoder().encode(str); }
  function bytesToText(bytes) { return new TextDecoder('utf-8', { fatal: false }).decode(bytes); }
  function toHex(bytes) {
    let out = '';
    for (let i = 0; i < bytes.length; i++) out += bytes[i].toString(16).padStart(2, '0');
    return out;
  }
  function fromHex(hex) {
    const clean = hex.replace(/[^0-9a-f]/gi, '');
    const out = new Uint8Array(Math.floor(clean.length / 2));
    for (let i = 0; i < out.length; i++) out[i] = parseInt(clean.substr(i * 2, 2), 16);
    return out;
  }
  function rot13(str) {
    return str.replace(/[a-zA-Z]/g, (c) => {
      const base = c <= 'Z' ? 65 : 97;
      return String.fromCharCode(((c.charCodeAt(0) - base + 13) % 26) + base);
    });
  }
  function htmlEscape(str) {
    return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function htmlUnescape(str) {
    const ta = document.createElement('textarea');
    ta.innerHTML = str;
    return ta.value;
  }

  /* --------------------------- Text encoder ------------------------------ */
  kit.register('encoder', {
    icon: 'type',
    titleKey: 'tools.encoder',
    descKey: 'tools.encoderDesc',
    render: function (host) {
      host.innerHTML =
        '<div class="card">' +
          '<div class="row between" style="margin-bottom:12px">' +
            '<div class="segmented" id="encMode">' +
              '<button data-mode="url" class="active">' + ui.esc(t('tools.encUrl')) + '</button>' +
              '<button data-mode="html">' + ui.esc(t('tools.encHtml')) + '</button>' +
              '<button data-mode="hex">' + ui.esc(t('tools.encHex')) + '</button>' +
              '<button data-mode="rot13">' + ui.esc(t('tools.encRot13')) + '</button>' +
            '</div>' +
            '<div class="segmented" id="encDir">' +
              '<button data-dir="encode" class="active">' + ui.esc(t('tools.encode')) + '</button>' +
              '<button data-dir="decode">' + ui.esc(t('tools.decode')) + '</button>' +
            '</div>' +
          '</div>' +
          '<div class="grid" style="gap:12px">' +
            '<div class="c6"><div class="field"><label>' + ui.esc(t('tools.input')) + '</label>' +
              '<textarea id="encIn" rows="8" placeholder="' + ui.esc(t('tools.enterText')) + '"></textarea></div></div>' +
            '<div class="c6"><div class="field"><label>' + ui.esc(t('tools.output')) + '</label>' +
              '<textarea id="encOut" rows="8" readonly></textarea></div></div>' +
          '</div>' +
          '<div class="row" style="margin-top:10px">' +
            '<button class="btn sm" id="encCopy">' + ui.icon('copy') + ui.esc(t('common.copy')) + '</button>' +
            '<button class="btn sm ghost" id="encSwap">' + ui.icon('refresh') + ' ↔</button>' +
            '<span id="encMsg" class="small dim"></span>' +
          '</div>' +
        '</div>';

      let mode = 'url', dir = 'encode';
      const input = host.querySelector('#encIn');
      const output = host.querySelector('#encOut');
      const msg = host.querySelector('#encMsg');

      function convert() {
        const value = input.value;
        msg.textContent = '';
        if (!value) { output.value = ''; return; }
        try {
          let res = '';
          if (mode === 'url') res = dir === 'encode' ? encodeURIComponent(value) : decodeURIComponent(value);
          else if (mode === 'html') res = dir === 'encode' ? htmlEscape(value) : htmlUnescape(value);
          else if (mode === 'hex') res = dir === 'encode' ? toHex(textToBytes(value)) : bytesToText(fromHex(value));
          else res = rot13(value);
          output.value = res;
        } catch (err) {
          output.value = '';
          msg.innerHTML = '<span class="text-danger">' + ui.esc(err.message) + '</span>';
        }
      }

      host.querySelectorAll('#encMode button').forEach((b) => {
        b.addEventListener('click', () => {
          mode = b.dataset.mode;
          host.querySelectorAll('#encMode button').forEach((x) => x.classList.toggle('active', x === b));
          convert();
        });
      });
      host.querySelectorAll('#encDir button').forEach((b) => {
        b.addEventListener('click', () => {
          dir = b.dataset.dir;
          host.querySelectorAll('#encDir button').forEach((x) => x.classList.toggle('active', x === b));
          convert();
        });
      });
      input.addEventListener('input', ui.debounce(convert, 150));
      host.querySelector('#encCopy').addEventListener('click', () => { if (output.value) ui.copyText(output.value); });
      host.querySelector('#encSwap').addEventListener('click', () => {
        const tmp = input.value;
        input.value = output.value;
        output.value = tmp;
        convert();
      });
    }
  });

  /* ------------------------------ Base64 -------------------------------- */
  kit.register('base64', {
    icon: 'code',
    titleKey: 'tools.base64',
    descKey: 'tools.base64Desc',
    render: function (host) {
      host.innerHTML =
        '<div class="grid">' +
          '<div class="card c6">' +
            '<div class="card-head"><h3>' + ui.esc(t('tools.b64Text')) + '</h3>' +
              '<div class="segmented" id="b64Dir">' +
                '<button data-dir="enc" class="active">' + ui.esc(t('tools.b64ToBase64')) + '</button>' +
                '<button data-dir="dec">' + ui.esc(t('tools.b64FromBase64')) + '</button>' +
              '</div></div>' +
            '<div class="field"><label>' + ui.esc(t('tools.input')) + '</label><textarea id="b64In" rows="6"></textarea></div>' +
            '<div class="field" style="margin-top:10px"><label>' + ui.esc(t('tools.output')) + '</label><textarea id="b64Out" rows="6" readonly></textarea></div>' +
            '<div class="row" style="margin-top:10px"><button class="btn sm" id="b64Copy">' + ui.icon('copy') + ui.esc(t('common.copy')) + '</button>' +
              '<span id="b64Msg" class="small dim"></span></div>' +
          '</div>' +
          '<div class="card c6">' +
            '<div class="card-head"><h3>' + ui.esc(t('tools.b64File')) + '</h3></div>' +
            '<div class="field"><label>' + ui.esc(t('tools.b64FileHint')) + '</label>' +
              '<input type="file" id="b64File"></div>' +
            '<div class="field" style="margin-top:10px"><label>' + ui.esc(t('tools.output')) + '</label>' +
              '<textarea id="b64FileOut" rows="7" readonly></textarea></div>' +
            '<div class="row" style="margin-top:10px">' +
              '<button class="btn sm" id="b64FileCopy">' + ui.icon('copy') + ui.esc(t('common.copy')) + '</button>' +
              '<button class="btn sm ghost" id="b64FileDl">' + ui.icon('download') + ui.esc(t('common.download')) + '</button>' +
              '<span id="b64FileMsg" class="small dim"></span>' +
            '</div>' +
          '</div>' +
        '</div>';

      let dir = 'enc';
      const input = host.querySelector('#b64In');
      const output = host.querySelector('#b64Out');
      const msg = host.querySelector('#b64Msg');

      function convert() {
        const value = input.value;
        msg.textContent = '';
        if (!value) { output.value = ''; return; }
        try {
          output.value = dir === 'enc' ? bytesToBase64(textToBytes(value)) : bytesToText(base64ToBytes(value));
        } catch (err) {
          output.value = '';
          msg.innerHTML = '<span class="text-danger">' + ui.esc(err.message) + '</span>';
        }
      }
      host.querySelectorAll('#b64Dir button').forEach((b) => {
        b.addEventListener('click', () => {
          dir = b.dataset.dir;
          host.querySelectorAll('#b64Dir button').forEach((x) => x.classList.toggle('active', x === b));
          convert();
        });
      });
      input.addEventListener('input', ui.debounce(convert, 150));
      host.querySelector('#b64Copy').addEventListener('click', () => { if (output.value) ui.copyText(output.value); });

      host.querySelector('#b64File').addEventListener('change', (e) => {
        const file = e.target.files && e.target.files[0];
        const out = host.querySelector('#b64FileOut');
        const fmsg = host.querySelector('#b64FileMsg');
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => {
          const bytes = new Uint8Array(reader.result);
          out.value = bytesToBase64(bytes);
          fmsg.innerHTML = '<span class="badge ok">' + ui.esc(file.name) + ' · ' + ui.fmtBytes(file.size) + '</span>';
        };
        reader.onerror = () => { fmsg.innerHTML = '<span class="text-danger">' + ui.esc(reader.error && reader.error.message) + '</span>'; };
        reader.readAsArrayBuffer(file);
      });
      host.querySelector('#b64FileCopy').addEventListener('click', () => {
        const out = host.querySelector('#b64FileOut');
        if (out.value) ui.copyText(out.value);
      });
      host.querySelector('#b64FileDl').addEventListener('click', () => {
        const out = host.querySelector('#b64FileOut');
        if (out.value) ui.download('base64.txt', out.value, 'text/plain');
      });
    }
  });

  /* ------------------------------- JSON --------------------------------- */
  kit.register('json', {
    icon: 'code',
    titleKey: 'tools.json',
    descKey: 'tools.jsonDesc',
    render: function (host) {
      host.innerHTML =
        '<div class="card">' +
          '<div class="row" style="margin-bottom:12px">' +
            '<button class="btn sm primary" data-act="format">' + ui.esc(t('tools.jsonFormat')) + '</button>' +
            '<button class="btn sm" data-act="minify">' + ui.esc(t('tools.jsonMinify')) + '</button>' +
            '<button class="btn sm" data-act="sort">' + ui.esc(t('tools.jsonSort')) + '</button>' +
            '<button class="btn sm ghost" data-act="copy">' + ui.icon('copy') + ui.esc(t('common.copy')) + '</button>' +
            '<span id="jsonMsg" class="small dim"></span>' +
          '</div>' +
          '<div class="grid" style="gap:12px">' +
            '<div class="c6"><div class="field"><label>' + ui.esc(t('tools.input')) + '</label>' +
              '<textarea id="jsonIn" rows="14" placeholder="{&quot;hello&quot;:&quot;world&quot;}"></textarea></div></div>' +
            '<div class="c6"><div class="field"><label>' + ui.esc(t('tools.output')) + '</label>' +
              '<textarea id="jsonOut" rows="14" readonly></textarea></div></div>' +
          '</div>' +
        '</div>';

      const input = host.querySelector('#jsonIn');
      const output = host.querySelector('#jsonOut');
      const msg = host.querySelector('#jsonMsg');

      function parse() {
        try {
          return { ok: true, value: JSON.parse(input.value) };
        } catch (err) {
          msg.innerHTML = '<span class="badge bad">' + ui.esc(t('tools.jsonInvalid')) + '</span> <span class="tiny">' + ui.esc(err.message) + '</span>';
          return { ok: false };
        }
      }
      function sortKeys(value) {
        if (Array.isArray(value)) return value.map(sortKeys);
        if (value && typeof value === 'object') {
          const out = {};
          Object.keys(value).sort().forEach((k) => { out[k] = sortKeys(value[k]); });
          return out;
        }
        return value;
      }
      host.querySelectorAll('[data-act]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const act = btn.dataset.act;
          if (act === 'copy') { if (output.value) ui.copyText(output.value); return; }
          const res = parse();
          if (!res.ok) { output.value = ''; return; }
          let value = res.value;
          if (act === 'sort') value = sortKeys(value);
          output.value = act === 'minify' ? JSON.stringify(value) : JSON.stringify(value, null, 2);
          msg.innerHTML = '<span class="badge ok">' + ui.esc(t('tools.jsonValid')) + '</span>';
        });
      });
      input.addEventListener('input', ui.debounce(() => {
        if (!input.value.trim()) { msg.textContent = ''; return; }
        parse();
      }, 300));
    }
  });

  /* --------------------- HTML / CSS / JavaScript ------------------------- */
  function formatterTool(id, icon, titleKey, descKey, libPath, fnName, sample) {
    kit.register(id, {
      icon: icon,
      titleKey: titleKey,
      descKey: descKey,
      render: function (host) {
        host.innerHTML =
          '<div class="card">' +
            '<div class="row" style="margin-bottom:12px">' +
              '<button class="btn sm primary" id="fmtRun">' + ui.icon('code') + ui.esc(t(titleKey)) + '</button>' +
              '<button class="btn sm ghost" id="fmtCopy">' + ui.icon('copy') + ui.esc(t('common.copy')) + '</button>' +
              '<span id="fmtMsg" class="small dim"></span>' +
            '</div>' +
            '<div class="grid" style="gap:12px">' +
              '<div class="c6"><div class="field"><label>' + ui.esc(t('tools.input')) + '</label>' +
                '<textarea id="fmtIn" rows="16" spellcheck="false" placeholder="' + ui.esc(sample) + '"></textarea></div></div>' +
              '<div class="c6"><div class="field"><label>' + ui.esc(t('tools.output')) + '</label>' +
                '<textarea id="fmtOut" rows="16" readonly spellcheck="false"></textarea></div></div>' +
            '</div>' +
          '</div>';
        const input = host.querySelector('#fmtIn');
        const output = host.querySelector('#fmtOut');
        const msg = host.querySelector('#fmtMsg');
        host.querySelector('#fmtRun').addEventListener('click', () => {
          if (!input.value.trim()) { msg.textContent = ''; return; }
          msg.innerHTML = '<span class="spinner"></span>';
          kit.loadScript(libPath).then(() => {
            try {
              const fn = window[fnName];
              if (typeof fn !== 'function') throw new Error('Formatter failed to load');
              output.value = fn(input.value, { indent_size: 2, preserve_newlines: true, max_preserve_newlines: 2 });
              msg.innerHTML = '<span class="badge ok">' + ui.esc(t('common.success')) + '</span>';
            } catch (err) {
              msg.innerHTML = '<span class="badge bad">' + ui.esc(err.message) + '</span>';
            }
          }).catch((err) => {
            msg.innerHTML = '<span class="badge bad">' + ui.esc(err.message) + '</span>';
          });
        });
        host.querySelector('#fmtCopy').addEventListener('click', () => { if (output.value) ui.copyText(output.value); });
      }
    });
  }

  formatterTool('html', 'code', 'tools.html', 'tools.htmlDesc', './vendor/beautify-html.min.js', 'html_beautify', '<div><p>Hello</p></div>');
  formatterTool('css', 'palette', 'tools.css', 'tools.cssDesc', './vendor/beautify-css.min.js', 'css_beautify', '.a{color:red}');
  formatterTool('js', 'code', 'tools.js', 'tools.jsDesc', './vendor/beautify.min.js', 'js_beautify', 'function a(){return 1}');

  /* -------------------------------- Hash -------------------------------- */
  kit.register('hash', {
    icon: 'lock',
    titleKey: 'tools.hash',
    descKey: 'tools.hashDesc',
    render: function (host) {
      const algos = ['SHA-1', 'SHA-256', 'SHA-384', 'SHA-512'];
      host.innerHTML =
        '<div class="grid">' +
          '<div class="card c6">' +
            '<div class="field"><label>' + ui.esc(t('tools.hashAlgo')) + '</label><select id="hashAlgo">' +
              algos.map((a) => '<option value="' + a + '"' + (a === 'SHA-256' ? ' selected' : '') + '>' + a + '</option>').join('') + '</select></div>' +
            '<div class="field" style="margin-top:10px"><label>' + ui.esc(t('tools.hashText')) + '</label>' +
              '<textarea id="hashIn" rows="6" placeholder="' + ui.esc(t('tools.enterText')) + '"></textarea></div>' +
            '<div class="field" style="margin-top:10px"><label>' + ui.esc(t('tools.hashFile')) + '</label>' +
              '<input type="file" id="hashFile"></div>' +
          '</div>' +
          '<div class="card c6">' +
            '<div class="field"><label>' + ui.esc(t('tools.output')) + '</label>' +
              '<textarea id="hashOut" rows="6" readonly class="mono"></textarea></div>' +
            '<div class="row" style="margin-top:10px">' +
              '<button class="btn sm" id="hashCopy">' + ui.icon('copy') + ui.esc(t('common.copy')) + '</button>' +
              '<span id="hashMsg" class="small dim"></span>' +
            '</div>' +
            '<p class="tiny faint" style="margin-top:12px">Computed with the browser Web Crypto API (crypto.subtle.digest). MD5 is not offered because Web Crypto does not implement it.</p>' +
          '</div>' +
        '</div>';

      const algoEl = host.querySelector('#hashAlgo');
      const input = host.querySelector('#hashIn');
      const output = host.querySelector('#hashOut');
      const msg = host.querySelector('#hashMsg');

      async function digestBuffer(buffer) {
        if (!(window.crypto && crypto.subtle)) { msg.innerHTML = '<span class="badge bad">' + ui.esc(t('common.notSupported')) + '</span>'; return; }
        try {
          const bits = await crypto.subtle.digest(algoEl.value, buffer);
          output.value = toHex(new Uint8Array(bits));
          msg.innerHTML = '<span class="badge ok">' + algoEl.value + '</span>';
        } catch (err) {
          msg.innerHTML = '<span class="badge bad">' + ui.esc(err.message) + '</span>';
        }
      }

      function hashText() {
        if (!input.value) { output.value = ''; msg.textContent = ''; return; }
        digestBuffer(textToBytes(input.value));
      }

      input.addEventListener('input', ui.debounce(hashText, 250));
      algoEl.addEventListener('change', hashText);
      host.querySelector('#hashFile').addEventListener('change', (e) => {
        const file = e.target.files && e.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => {
          msg.innerHTML = '<span class="badge accent">' + ui.esc(file.name) + '</span>';
          digestBuffer(reader.result);
        };
        reader.readAsArrayBuffer(file);
      });
      host.querySelector('#hashCopy').addEventListener('click', () => { if (output.value) ui.copyText(output.value); });
    }
  });

  /* ------------------------------- Units -------------------------------- */
  const UNITS = {
    length: { name: 'tools.unitLength', units: { m: 1, km: 1000, cm: 0.01, mm: 0.001, mi: 1609.344, yd: 0.9144, ft: 0.3048, in: 0.0254, nmi: 1852 } },
    mass: { name: 'tools.unitMass', units: { kg: 1, g: 0.001, mg: 0.000001, t: 1000, lb: 0.45359237, oz: 0.028349523125, st: 6.35029318 } },
    temp: { name: 'tools.unitTemp', units: { '°C': 1, '°F': 1, K: 1 } },
    area: { name: 'tools.unitArea', units: { 'm²': 1, 'km²': 1000000, 'cm²': 0.0001, ha: 10000, acre: 4046.8564224, 'ft²': 0.09290304, 'in²': 0.00064516, 'mi²': 2589988.110336 } },
    volume: { name: 'tools.unitVolume', units: { L: 1, mL: 0.001, 'm³': 1000, 'gal (US)': 3.785411784, 'qt (US)': 0.946352946, 'pt (US)': 0.473176473, 'cup (US)': 0.2365882365, 'fl oz (US)': 0.0295735295625 } },
    speed: { name: 'tools.unitSpeed', units: { 'm/s': 1, 'km/h': 0.2777777778, mph: 0.44704, knot: 0.5144444444, 'ft/s': 0.3048 } },
    data: { name: 'tools.unitData', units: { B: 1, KB: 1024, MB: 1048576, GB: 1073741824, TB: 1099511627776, bit: 0.125 } },
    time: { name: 'tools.unitTime', units: { s: 1, ms: 0.001, min: 60, h: 3600, day: 86400, week: 604800 } }
  };

  function convertTemp(value, from, to) {
    let c;
    if (from === '°C') c = value;
    else if (from === '°F') c = (value - 32) * 5 / 9;
    else c = value - 273.15;
    if (to === '°C') return c;
    if (to === '°F') return c * 9 / 5 + 32;
    return c + 273.15;
  }

  kit.register('units', {
    icon: 'filter',
    titleKey: 'tools.units',
    descKey: 'tools.unitsDesc',
    render: function (host) {
      const cats = Object.keys(UNITS);
      host.innerHTML =
        '<div class="card">' +
          '<div class="field"><label>' + ui.esc(t('tools.unitCategory')) + '</label><select id="unitCat">' +
            cats.map((c) => '<option value="' + c + '">' + ui.esc(t(UNITS[c].name)) + '</option>').join('') + '</select></div>' +
          '<div class="grid" style="gap:12px;margin-top:12px">' +
            '<div class="c5"><div class="field"><label>' + ui.esc(t('common.from')) + '</label>' +
              '<input type="number" id="unitVal" value="1" step="any">' +
              '<select id="unitFrom" style="margin-top:8px"></select></div></div>' +
            '<div class="c2" style="display:grid;place-items:center"><button class="btn icon-only" id="unitSwap" title="swap">' + ui.icon('refresh') + '</button></div>' +
            '<div class="c5"><div class="field"><label>' + ui.esc(t('common.to')) + '</label>' +
              '<input type="text" id="unitOut" readonly class="mono" style="font-size:1.1rem">' +
              '<select id="unitTo" style="margin-top:8px"></select></div></div>' +
          '</div>' +
        '</div>';
      const catEl = host.querySelector('#unitCat');
      const valEl = host.querySelector('#unitVal');
      const fromEl = host.querySelector('#unitFrom');
      const toEl = host.querySelector('#unitTo');
      const outEl = host.querySelector('#unitOut');

      function fillUnits() {
        const cat = catEl.value;
        const keys = Object.keys(UNITS[cat].units);
        fromEl.innerHTML = keys.map((k) => '<option value="' + ui.esc(k) + '">' + ui.esc(k) + '</option>').join('');
        toEl.innerHTML = fromEl.innerHTML;
        if (keys.length > 1) toEl.selectedIndex = 1;
        convert();
      }
      function convert() {
        const cat = catEl.value;
        const v = Number(valEl.value);
        if (!isFinite(v)) { outEl.value = '—'; return; }
        let res;
        if (cat === 'temp') {
          res = convertTemp(v, fromEl.value, toEl.value);
        } else {
          const table = UNITS[cat].units;
          const base = v * table[fromEl.value];
          res = base / table[toEl.value];
        }
        outEl.value = (Math.abs(res) >= 1e-6 && Math.abs(res) < 1e12)
          ? String(Math.round(res * 1e8) / 1e8)
          : res.toExponential(6);
      }
      catEl.addEventListener('change', fillUnits);
      valEl.addEventListener('input', convert);
      fromEl.addEventListener('change', convert);
      toEl.addEventListener('change', convert);
      host.querySelector('#unitSwap').addEventListener('click', () => {
        const a = fromEl.value;
        fromEl.value = toEl.value;
        toEl.value = a;
        convert();
      });
      fillUnits();
    }
  });

  /* ------------------------------- Colour ------------------------------- */
  function hexToRgb(hex) {
    const h = hex.replace('#', '');
    const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
    const n = parseInt(full, 16);
    return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
  }
  function rgbToHex(r, g, b) {
    return '#' + [r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
  }
  function rgbToHsl(r, g, b) {
    r /= 255; g /= 255; b /= 255;
    const max = Math.max(r, g, b), min = Math.min(r, g, b);
    let h = 0, s = 0;
    const l = (max + min) / 2;
    if (max !== min) {
      const d = max - min;
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) / 6;
      else if (max === g) h = ((b - r) / d + 2) / 6;
      else h = ((r - g) / d + 4) / 6;
    }
    return { h: Math.round(h * 360), s: Math.round(s * 100), l: Math.round(l * 100) };
  }
  function rgbToHsv(r, g, b) {
    r /= 255; g /= 255; b /= 255;
    const max = Math.max(r, g, b), min = Math.min(r, g, b);
    const d = max - min;
    let h = 0;
    if (d !== 0) {
      if (max === r) h = ((g - b) / d) % 6;
      else if (max === g) h = (b - r) / d + 2;
      else h = (r - g) / d + 4;
      h = Math.round(h * 60);
      if (h < 0) h += 360;
    }
    return { h: h, s: Math.round((max === 0 ? 0 : d / max) * 100), v: Math.round(max * 100) };
  }

  kit.register('color', {
    icon: 'palette',
    titleKey: 'tools.color',
    descKey: 'tools.colorDesc',
    render: function (host) {
      host.innerHTML =
        '<div class="grid">' +
          '<div class="card c6">' +
            '<div class="field"><label>' + ui.esc(t('tools.colorPick')) + '</label>' +
              '<div class="row"><input type="color" id="colPick" value="#38bdf8" style="width:64px;height:52px">' +
              '<input type="text" id="colHex" value="#38bdf8" class="mono grow"></div></div>' +
            '<div class="col" style="margin-top:14px">' +
              ['hex', 'rgb', 'hsl', 'hsv'].map((k) =>
                '<div class="row between" style="border-bottom:1px solid var(--border);padding:8px 0">' +
                  '<span class="small dim">' + ui.esc(t('tools.color' + k.charAt(0).toUpperCase() + k.slice(1))) + '</span>' +
                  '<span class="row tight"><code id="col-' + k + '" class="mono">—</code>' +
                  '<button class="btn xs ghost" data-copy="col-' + k + '">' + ui.icon('copy') + '</button></span>' +
                '</div>'
              ).join('') +
            '</div>' +
          '</div>' +
          '<div class="card c6">' +
            '<div class="card-head"><h3>' + ui.esc(t('tools.colorShades')) + '</h3></div>' +
            '<div id="colShades" class="row" style="gap:6px"></div>' +
            '<div id="colPreview" style="height:120px;border-radius:14px;margin-top:14px;border:1px solid var(--border)"></div>' +
          '</div>' +
        '</div>';

      const pick = host.querySelector('#colPick');
      const hexEl = host.querySelector('#colHex');

      function paint(hex) {
        if (!/^#[0-9a-f]{6}$/i.test(hex)) return;
        const rgb = hexToRgb(hex);
        const hsl = rgbToHsl(rgb.r, rgb.g, rgb.b);
        const hsv = rgbToHsv(rgb.r, rgb.g, rgb.b);
        host.querySelector('#col-hex').textContent = hex.toUpperCase();
        host.querySelector('#col-rgb').textContent = 'rgb(' + rgb.r + ', ' + rgb.g + ', ' + rgb.b + ')';
        host.querySelector('#col-hsl').textContent = 'hsl(' + hsl.h + ', ' + hsl.s + '%, ' + hsl.l + '%)';
        host.querySelector('#col-hsv').textContent = 'hsv(' + hsv.h + ', ' + hsv.s + '%, ' + hsv.v + '%)';
        host.querySelector('#colPreview').style.background = hex;
        const shades = host.querySelector('#colShades');
        shades.innerHTML = '';
        for (let i = 1; i <= 9; i++) {
          const ratio = i / 10;
          const mix = ratio < 0.5
            ? { r: rgb.r + (255 - rgb.r) * (0.5 - ratio) * 2, g: rgb.g + (255 - rgb.g) * (0.5 - ratio) * 2, b: rgb.b + (255 - rgb.b) * (0.5 - ratio) * 2 }
            : { r: rgb.r * (1 - (ratio - 0.5) * 2 * 0.85), g: rgb.g * (1 - (ratio - 0.5) * 2 * 0.85), b: rgb.b * (1 - (ratio - 0.5) * 2 * 0.85) };
          const sHex = rgbToHex(mix.r, mix.g, mix.b);
          const sw = document.createElement('button');
          sw.className = 'btn xs';
          sw.style.background = sHex;
          sw.style.width = '34px';
          sw.style.height = '34px';
          sw.style.border = '1px solid var(--border)';
          sw.title = sHex;
          sw.addEventListener('click', () => {
            pick.value = sHex;
            hexEl.value = sHex;
            paint(sHex);
          });
          shades.appendChild(sw);
        }
      }

      pick.addEventListener('input', () => { hexEl.value = pick.value; paint(pick.value); });
      hexEl.addEventListener('input', () => {
        let v = hexEl.value.trim();
        if (!v.startsWith('#')) v = '#' + v;
        if (/^#[0-9a-f]{6}$/i.test(v)) { pick.value = v; paint(v); }
      });
      host.querySelectorAll('[data-copy]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const target = host.querySelector('#' + btn.dataset.copy);
          if (target && target.textContent) ui.copyText(target.textContent);
        });
      });
      paint('#38bdf8');
    }
  });

  HC.toolkit.convert = { bytesToBase64: bytesToBase64, base64ToBytes: base64ToBytes, toHex: toHex };
})(window.HC = window.HC || {});
