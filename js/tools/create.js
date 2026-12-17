/* ==========================================================================
   HAMO CONTROL - tools/create.js
   QR generator, barcode generator, password generator.
   ========================================================================== */
(function (HC) {
  'use strict';
  const ui = HC.ui;
  const t = HC.t;
  const kit = HC.toolkit;

  /* --------------------------------- QR ---------------------------------- */
  kit.register('qr', {
    icon: 'qr',
    titleKey: 'tools.qr',
    descKey: 'tools.qrDesc',
    render: function (host) {
      host.innerHTML =
        '<div class="grid">' +
          '<div class="card c6">' +
            '<div class="field"><label>' + ui.esc(t('tools.qrContent')) + '</label>' +
              '<textarea id="qrText" rows="4" placeholder="https://example.com">https://example.com</textarea></div>' +
            '<div class="row" style="margin-top:12px">' +
              '<div class="field grow"><label>' + ui.esc(t('tools.qrSize')) + ' <span id="qrSizeVal" class="mono">320</span></label>' +
                '<input type="range" id="qrSize" min="128" max="1024" step="32" value="320"></div>' +
              '<div class="field"><label>' + ui.esc(t('tools.qrDark')) + '</label><input type="color" id="qrDark" value="#05070a"></div>' +
              '<div class="field"><label>' + ui.esc(t('tools.qrLight')) + '</label><input type="color" id="qrLight" value="#ffffff"></div>' +
            '</div>' +
            '<div id="qrMsg" class="small dim" style="margin-top:10px"></div>' +
          '</div>' +
          '<div class="card c6" style="display:flex;flex-direction:column;align-items:center;gap:12px">' +
            '<div id="qrOut" style="display:grid;place-items:center;width:100%"></div>' +
            '<button class="btn primary sm" id="qrDownload">' + ui.icon('download') + ui.esc(t('common.download')) + ' PNG</button>' +
          '</div>' +
        '</div>';

      const textEl = host.querySelector('#qrText');
      const sizeEl = host.querySelector('#qrSize');
      const darkEl = host.querySelector('#qrDark');
      const lightEl = host.querySelector('#qrLight');
      const out = host.querySelector('#qrOut');
      const msg = host.querySelector('#qrMsg');
      let canvas = null;

      function draw() {
        const text = textEl.value;
        if (!text) {
          out.innerHTML = '<div class="empty">' + ui.esc(t('tools.qrEmpty')) + '</div>';
          msg.textContent = '';
          canvas = null;
          return;
        }
        kit.loadScript('./vendor/qrcode.min.js').then(() => {
          try {
            if (window.qrcode && qrcode.stringToBytesFuncs && qrcode.stringToBytesFuncs['UTF-8']) {
              qrcode.stringToBytes = qrcode.stringToBytesFuncs['UTF-8'];
            }
            const qr = window.qrcode(0, 'M');
            qr.addData(text);
            qr.make();
            const count = qr.getModuleCount();
            const size = Number(sizeEl.value);
            const quiet = 4;
            const total = count + quiet * 2;
            const scale = Math.max(1, Math.floor(size / total));
            const px = total * scale;
            const c = document.createElement('canvas');
            c.width = px; c.height = px;
            const ctx = c.getContext('2d');
            ctx.fillStyle = lightEl.value;
            ctx.fillRect(0, 0, px, px);
            ctx.fillStyle = darkEl.value;
            for (let r = 0; r < count; r++) {
              for (let col = 0; col < count; col++) {
                if (qr.isDark(r, col)) ctx.fillRect((col + quiet) * scale, (r + quiet) * scale, scale, scale);
              }
            }
            canvas = c;
            out.innerHTML = '';
            c.style.width = 'min(100%, ' + Math.min(px, 320) + 'px)';
            c.style.height = 'auto';
            c.style.borderRadius = '10px';
            out.appendChild(c);
            msg.innerHTML = '<span class="badge ok">' + count + ' × ' + count + ' modules</span> <span class="badge">' + px + ' px</span>';
          } catch (err) {
            msg.innerHTML = '<div class="alert bad">' + ui.icon('alert') + '<div>' + ui.esc(err.message) + '</div></div>';
          }
        }).catch((err) => {
          msg.innerHTML = '<div class="alert bad">' + ui.icon('alert') + '<div>' + ui.esc(err.message) + '</div></div>';
        });
      }

      const debounced = ui.debounce(draw, 220);
      textEl.addEventListener('input', debounced);
      sizeEl.addEventListener('input', () => {
        host.querySelector('#qrSizeVal').textContent = sizeEl.value;
        debounced();
      });
      darkEl.addEventListener('input', debounced);
      lightEl.addEventListener('input', debounced);
      host.querySelector('#qrDownload').addEventListener('click', () => {
        if (!canvas) { ui.toast(t('tools.qrEmpty'), 'warn'); return; }
        canvas.toBlob((blob) => { if (blob) ui.download('qr-code.png', blob, 'image/png'); }, 'image/png');
      });
      draw();
    }
  });

  /* ------------------------------- Barcode -------------------------------- */
  kit.register('barcode', {
    icon: 'hash',
    titleKey: 'tools.barcode',
    descKey: 'tools.barcodeDesc',
    render: function (host) {
      const formats = ['CODE128', 'CODE39', 'EAN13', 'EAN8', 'UPC', 'ITF14', 'MSI', 'pharmacode', 'codabar', 'CODE93'];
      host.innerHTML =
        '<div class="grid">' +
          '<div class="card c6">' +
            '<div class="field"><label>' + ui.esc(t('tools.barcodeFormat')) + '</label><select id="bcFormat">' +
              formats.map((f) => '<option value="' + f + '">' + f + '</option>').join('') + '</select></div>' +
            '<div class="field" style="margin-top:10px"><label>' + ui.esc(t('tools.barcodeValue')) + '</label>' +
              '<input type="text" id="bcValue" value="HAMO-CONTROL-2026"></div>' +
            '<div id="bcMsg" class="small dim" style="margin-top:10px"></div>' +
            '<p class="tiny faint">CODE128 accepts any ASCII text. EAN13 needs 12 or 13 digits, UPC 11 or 12, EAN8 7 or 8, ITF14 13 or 14, pharmacode 3 to 131070.</p>' +
          '</div>' +
          '<div class="card c6" style="display:flex;flex-direction:column;align-items:center;gap:12px">' +
            '<div id="bcOut" style="width:100%;display:grid;place-items:center;background:#fff;border-radius:12px;padding:10px;min-height:120px">' +
              '<svg id="bcSvg"></svg></div>' +
            '<button class="btn primary sm" id="bcDownload">' + ui.icon('download') + ui.esc(t('common.download')) + ' SVG</button>' +
          '</div>' +
        '</div>';

      const fmtEl = host.querySelector('#bcFormat');
      const valEl = host.querySelector('#bcValue');
      const msg = host.querySelector('#bcMsg');
      const svg = host.querySelector('#bcSvg');

      function draw() {
        kit.loadScript('./vendor/JsBarcode.all.min.js').then(() => {
          const value = valEl.value.trim();
          if (!value) { svg.innerHTML = ''; msg.textContent = ''; return; }
          try {
            window.JsBarcode(svg, value, {
              format: fmtEl.value,
              width: 2.2,
              height: 84,
              displayValue: true,
              margin: 8,
              background: '#ffffff',
              lineColor: '#05070a',
              font: 'monospace',
              fontSize: 15
            });
            msg.innerHTML = '<span class="badge ok">' + fmtEl.value + '</span>';
          } catch (err) {
            svg.innerHTML = '';
            msg.innerHTML = '<div class="alert warn">' + ui.icon('alert') + '<div>' + ui.esc(t('tools.barcodeInvalid')) + '</div></div>';
          }
        }).catch((err) => {
          msg.innerHTML = '<div class="alert bad">' + ui.icon('alert') + '<div>' + ui.esc(err.message) + '</div></div>';
        });
      }

      const debounced = ui.debounce(draw, 200);
      fmtEl.addEventListener('change', draw);
      valEl.addEventListener('input', debounced);
      host.querySelector('#bcDownload').addEventListener('click', () => {
        const markup = svg.outerHTML;
        if (!markup || markup.indexOf('<rect') === -1) { ui.toast(t('tools.barcodeInvalid'), 'warn'); return; }
        ui.download('barcode.svg', '<?xml version="1.0" encoding="UTF-8"?>\n' + markup, 'image/svg+xml');
      });
      draw();
    }
  });

  /* ------------------------------- Password ------------------------------- */
  const SETS = {
    upper: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
    lower: 'abcdefghijklmnopqrstuvwxyz',
    digits: '0123456789',
    symbols: '!@#%^&*()-_=+[]{};:,.?/'
  };
  const AMBIGUOUS = 'Il1O0o';

  function randomInt(max) {
    if (window.crypto && crypto.getRandomValues) {
      const buf = new Uint32Array(1);
      const limit = Math.floor(0xffffffff / max) * max;
      let v;
      do { crypto.getRandomValues(buf); v = buf[0]; } while (v >= limit);
      return v % max;
    }
    return Math.floor(Math.random() * max);
  }

  function buildPassword(len, opts) {
    let pool = '';
    const groups = [];
    if (opts.upper) { let s = SETS.upper; if (opts.noAmbiguous) s = s.split('').filter((c) => AMBIGUOUS.indexOf(c) === -1).join(''); pool += s; groups.push(s); }
    if (opts.lower) { let s = SETS.lower; if (opts.noAmbiguous) s = s.split('').filter((c) => AMBIGUOUS.indexOf(c) === -1).join(''); pool += s; groups.push(s); }
    if (opts.digits) { let s = SETS.digits; if (opts.noAmbiguous) s = s.split('').filter((c) => AMBIGUOUS.indexOf(c) === -1).join(''); pool += s; groups.push(s); }
    if (opts.symbols) { pool += SETS.symbols; groups.push(SETS.symbols); }
    if (!pool) return { password: '', entropy: 0 };
    const chars = [];
    groups.forEach((g) => chars.push(g[randomInt(g.length)]));
    for (let i = chars.length; i < len; i++) chars.push(pool[randomInt(pool.length)]);
    for (let i = chars.length - 1; i > 0; i--) {
      const j = randomInt(i + 1);
      const tmp = chars[i]; chars[i] = chars[j]; chars[j] = tmp;
    }
    return { password: chars.slice(0, len).join(''), entropy: Math.round(len * Math.log2(pool.length)) };
  }

  kit.register('password', {
    icon: 'key',
    titleKey: 'tools.password',
    descKey: 'tools.passwordDesc',
    render: function (host) {
      host.innerHTML =
        '<div class="grid">' +
          '<div class="card c6">' +
            '<div class="field"><label>' + ui.esc(t('tools.pwLength')) + ' <span id="pwLenVal" class="mono">20</span></label>' +
              '<input type="range" id="pwLen" min="8" max="64" step="1" value="20"></div>' +
            '<div class="col" style="margin-top:14px">' +
              '<label class="switch"><input type="checkbox" id="pwUpper" checked><span class="track"></span><span>' + ui.esc(t('tools.pwUpper')) + '</span></label>' +
              '<label class="switch"><input type="checkbox" id="pwLower" checked><span class="track"></span><span>' + ui.esc(t('tools.pwLower')) + '</span></label>' +
              '<label class="switch"><input type="checkbox" id="pwDigits" checked><span class="track"></span><span>' + ui.esc(t('tools.pwDigits')) + '</span></label>' +
              '<label class="switch"><input type="checkbox" id="pwSymbols" checked><span class="track"></span><span>' + ui.esc(t('tools.pwSymbols')) + '</span></label>' +
              '<label class="switch"><input type="checkbox" id="pwNoAmb" checked><span class="track"></span><span>' + ui.esc(t('tools.pwNoAmbiguous')) + '</span></label>' +
            '</div>' +
            '<button class="btn primary wide" id="pwGen" style="margin-top:14px">' + ui.icon('refresh') + ui.esc(t('common.generate')) + '</button>' +
          '</div>' +
          '<div class="card c6">' +
            '<div class="field"><label>' + ui.esc(t('tools.output')) + '</label>' +
              '<input type="text" id="pwOut" readonly class="mono" style="font-size:1rem"></div>' +
            '<div class="row" style="margin-top:12px">' +
              '<button class="btn sm" id="pwCopy">' + ui.icon('copy') + ui.esc(t('common.copy')) + '</button>' +
              '<span class="badge accent" id="pwEntropy">—</span>' +
            '</div>' +
            '<div class="progress" style="margin-top:14px"><span id="pwBar" style="width:0%"></span></div>' +
            '<p class="tiny faint" style="margin-top:14px">' + ui.esc(t('sec.privacyNote')) + '</p>' +
          '</div>' +
        '</div>';

      const lenEl = host.querySelector('#pwLen');
      const out = host.querySelector('#pwOut');
      const entropyEl = host.querySelector('#pwEntropy');
      const bar = host.querySelector('#pwBar');

      function opts() {
        return {
          upper: host.querySelector('#pwUpper').checked,
          lower: host.querySelector('#pwLower').checked,
          digits: host.querySelector('#pwDigits').checked,
          symbols: host.querySelector('#pwSymbols').checked,
          noAmbiguous: host.querySelector('#pwNoAmb').checked
        };
      }

      function generate() {
        const o = opts();
        if (!o.upper && !o.lower && !o.digits && !o.symbols) {
          ui.toast(t('tools.pwNeedOne'), 'warn');
          return;
        }
        const res = buildPassword(Number(lenEl.value), o);
        out.value = res.password;
        entropyEl.textContent = t('tools.pwEntropy') + ': ' + res.entropy + ' ' + t('tools.pwBits');
        const pct = Math.min(100, Math.round((res.entropy / 128) * 100));
        bar.style.width = pct + '%';
        bar.style.background = res.entropy >= 100 ? 'var(--ok)' : res.entropy >= 70 ? 'var(--accent)' : 'var(--warn)';
      }

      lenEl.addEventListener('input', () => {
        host.querySelector('#pwLenVal').textContent = lenEl.value;
        generate();
      });
      host.querySelectorAll('input[type="checkbox"]').forEach((cb) => cb.addEventListener('change', generate));
      host.querySelector('#pwGen').addEventListener('click', generate);
      host.querySelector('#pwCopy').addEventListener('click', () => { if (out.value) ui.copyText(out.value); });
      generate();
    }
  });

  HC.toolkit.passwordUtil = { buildPassword: buildPassword };
})(window.HC = window.HC || {});
