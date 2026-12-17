/* ==========================================================================
   HAMO CONTROL - sections/security.js
   Local password strength analysis, strong password generation, link
   reputation lookup (with explicit consent and hostname-only requests),
   HTTPS explainer, site permissions and protection tips.
   Nothing typed here is stored or sent anywhere.
   ========================================================================== */
(function (HC) {
  'use strict';
  const ui = HC.ui;
  const t = HC.t;

  const COMMON = ['123456', 'password', '123456789', '12345678', '12345', 'qwerty', '1234567', '111111',
    '1234567890', '123123', 'abc123', 'password1', 'iloveyou', 'admin', 'welcome', 'monkey', 'letmein',
    'dragon', 'football', 'baseball', 'sunshine', 'master', 'hello', 'freedom', 'whatever', 'trustno1',
    'qwerty123', 'passw0rd', 'zaq12wsx', '1q2w3e4r', 'qazwsx', 'michael', 'superman', 'batman', 'starwars',
    '1234', '0000', '12341234', 'aaaaaaaa', 'qwertyuiop', 'asdfghjkl'];
  const ROWS = ['qwertyuiop', 'asdfghjkl', 'zxcvbnm', '1234567890', 'abcdefghijklmnopqrstuvwxyz'];

  function hasSequence(pw) {
    const lower = pw.toLowerCase();
    for (const row of ROWS) {
      for (let i = 0; i + 2 < lower.length; i++) {
        const chunk = lower.substr(i, 3);
        if (row.indexOf(chunk) !== -1) return true;
        const rev = chunk.split('').reverse().join('');
        if (row.indexOf(rev) !== -1 && /[a-z0-9]/.test(chunk[0])) return true;
      }
    }
    return false;
  }

  function charsetSize(pw) {
    let size = 0;
    if (/[a-z]/.test(pw)) size += 26;
    if (/[A-Z]/.test(pw)) size += 26;
    if (/[0-9]/.test(pw)) size += 10;
    if (/[^A-Za-z0-9]/.test(pw)) size += 33;
    return size || 1;
  }

  function analyze(pw) {
    const checks = {
      length: pw.length >= 12,
      upper: /[a-z]/.test(pw) && /[A-Z]/.test(pw),
      digit: /[0-9]/.test(pw),
      symbol: /[^A-Za-z0-9]/.test(pw),
      common: pw.length > 0 && COMMON.indexOf(pw.toLowerCase()) === -1,
      repeat: !/(.)\1{2,}/.test(pw),
      sequence: !hasSequence(pw)
    };
    let entropy = pw.length ? pw.length * Math.log2(charsetSize(pw)) : 0;
    if (COMMON.indexOf(pw.toLowerCase()) !== -1) entropy = Math.min(entropy, 8);
    if (!checks.repeat) entropy *= 0.75;
    if (!checks.sequence) entropy *= 0.8;
    if (/^\d+$/.test(pw)) entropy *= 0.8;
    entropy = Math.round(entropy);
    let score = 0;
    if (entropy >= 28) score = 1;
    if (entropy >= 40) score = 2;
    if (entropy >= 60) score = 3;
    if (entropy >= 80) score = 4;
    return { checks: checks, entropy: entropy, score: score };
  }

  function humanTime(seconds) {
    if (!isFinite(seconds)) return '∞';
    if (seconds < 1) return '< 1 s';
    const units = [
      [60, 's'], [60, 'min'], [24, 'h'], [365, 'days'], [1000, 'years']
    ];
    let value = seconds;
    let label = 's';
    if (value >= 60) { value /= 60; label = 'min'; }
    if (value >= 60) { value /= 60; label = 'h'; }
    if (value >= 24) { value /= 24; label = 'days'; }
    if (value >= 365) { value /= 365; label = 'years'; }
    if (label === 'years' && value >= 1e6) return ui.fmtNum(value / 1e6, 1) + ' M ' + label;
    if (label === 'years' && value >= 1e3) return ui.fmtNum(value / 1e3, 1) + ' K ' + label;
    return ui.fmtNum(value, value < 10 ? 1 : 0) + ' ' + label;
    void units;
  }

  const PERMISSIONS = ['geolocation', 'notifications', 'camera', 'microphone', 'clipboard-read', 'clipboard-write', 'persistent-storage', 'push', 'screen-wake-lock', 'background-sync'];

  function baseDomain(host) {
    const parts = host.split('.');
    if (parts.length <= 2) return host;
    const twoLevel = ['co', 'com', 'org', 'net', 'gov', 'ac', 'edu', 'or', 'ne'];
    if (parts.length >= 3 && twoLevel.indexOf(parts[parts.length - 2]) !== -1) return parts.slice(-3).join('.');
    return parts.slice(-2).join('.');
  }

  function render(root) {
    const secure = window.isSecureContext;
    root.innerHTML =
      '<div class="page-head"><div><h1>' + ui.esc(t('sec.title')) + '</h1><div class="sub">' + ui.esc(t('sec.sub')) + '</div></div></div>' +
      '<div class="grid">' +
        /* password strength */
        '<div class="card c7 reveal">' +
          '<div class="card-head"><h2>' + ui.icon('key') + ui.esc(t('sec.strength')) + '</h2></div>' +
          '<div class="card-sub">' + ui.esc(t('sec.strengthSub')) + '</div>' +
          '<div class="row tight">' +
            '<input type="password" id="secPw" class="grow mono" autocomplete="off" spellcheck="false" placeholder="' + ui.esc(t('sec.pwPlaceholder')) + '">' +
            '<button class="btn sm ghost" id="secShow">' + ui.icon('eye') + ui.esc(t('sec.showPw')) + '</button>' +
            '<button class="btn sm ghost" id="secGen">' + ui.icon('refresh') + ui.esc(t('sec.genStrong')) + '</button>' +
          '</div>' +
          '<div class="progress" style="margin-top:14px;height:10px"><span id="secBar" style="width:0%"></span></div>' +
          '<div class="row between" style="margin-top:8px">' +
            '<span class="badge" id="secLabel">—</span>' +
            '<span class="small dim" id="secEntropy"></span>' +
          '</div>' +
          '<div class="small dim" id="secCrack" style="margin-top:6px"></div>' +
          '<div id="secChecks" class="row" style="gap:8px;margin-top:14px"></div>' +
          '<p class="tiny faint" style="margin-top:14px">' + ui.esc(t('sec.privacyNote')) + '</p>' +
        '</div>' +
        /* link reputation */
        '<div class="card c5 reveal">' +
          '<div class="card-head"><h2>' + ui.icon('link') + ui.esc(t('sec.linkRep')) + '</h2></div>' +
          '<div class="card-sub">' + ui.esc(t('sec.linkRepSub')) + '</div>' +
          '<div class="field"><label>' + ui.esc(t('sec.checkUrl')) + '</label>' +
            '<input type="url" id="secUrl" placeholder="' + ui.esc(t('sec.urlPlaceholder')) + '" value="https://example.com"></div>' +
          '<label class="switch" style="margin-top:12px"><input type="checkbox" id="secConsent"><span class="track"></span>' +
            '<span class="small">' + ui.esc(t('sec.consentSend')) + '</span></label>' +
          '<div class="tiny faint" id="secSends" style="margin-top:8px">' + ui.esc(t('sec.sendsLabel')) + ': —</div>' +
          '<button class="btn primary wide" id="secCheck" style="margin-top:12px">' + ui.icon('shield') + ui.esc(t('sec.checkUrl')) + '</button>' +
          '<div id="secResult" style="margin-top:12px"></div>' +
        '</div>' +
        /* HTTPS */
        '<div class="card c6 reveal">' +
          '<div class="card-head"><h2>' + ui.icon('lock') + ui.esc(t('sec.httpsTitle')) + '</h2>' +
            '<span class="badge ' + (secure ? 'ok' : 'bad') + '">' + ui.esc(secure ? t('sec.secureContext') : t('sec.insecureContext')) + '</span></div>' +
          '<p class="small dim">' + ui.esc(t('sec.httpsBody')) + '</p>' +
          '<dl class="kv small">' +
            '<dt>location.protocol</dt><dd class="mono">' + ui.esc(location.protocol) + '</dd>' +
            '<dt>location.host</dt><dd class="mono">' + ui.esc(location.host || '—') + '</dd>' +
          '</dl>' +
        '</div>' +
        /* permissions */
        '<div class="card c6 reveal">' +
          '<div class="card-head"><h2>' + ui.icon('shield') + ui.esc(t('sec.permissions')) + '</h2></div>' +
          '<div class="card-sub">' + ui.esc(t('sec.permissionsSub')) + '</div>' +
          '<div id="secPerms"></div>' +
        '</div>' +
        /* tips */
        '<div class="card c12 reveal">' +
          '<div class="card-head"><h2>' + ui.icon('info') + ui.esc(t('sec.tips')) + '</h2></div>' +
          '<ul class="small dim" style="columns:2;column-gap:26px">' +
            [1, 2, 3, 4, 5, 6, 7].map((i) => '<li style="margin-bottom:8px">' + ui.esc(t('sec.tip' + i)) + '</li>').join('') +
          '</ul>' +
        '</div>' +
      '</div>';

    wirePassword(root);
    wireLinkCheck(root);
    paintPermissions();
  }

  function wirePassword(root) {
    const input = root.querySelector('#secPw');
    const bar = root.querySelector('#secBar');
    const label = root.querySelector('#secLabel');
    const entropyEl = root.querySelector('#secEntropy');
    const crack = root.querySelector('#secCrack');
    const checksBox = root.querySelector('#secChecks');
    const showBtn = root.querySelector('#secShow');

    function paint() {
      const pw = input.value;
      const res = analyze(pw);
      const colors = ['var(--danger)', 'var(--danger)', 'var(--warn)', 'var(--accent)', 'var(--ok)'];
      bar.style.width = (pw ? (res.score + 1) * 20 : 0) + '%';
      bar.style.background = colors[res.score];
      label.className = 'badge ' + (res.score >= 3 ? 'ok' : res.score >= 2 ? 'warn' : res.score >= 1 ? 'bad' : '');
      label.textContent = pw ? t('sec.strength' + res.score) : '—';
      entropyEl.textContent = pw ? t('sec.entropy') + ': ' + res.entropy + ' ' + t('tools.pwBits') : '';
      if (!pw) { crack.textContent = ''; }
      else {
        const seconds = Math.pow(2, res.entropy) / 1e10;
        crack.textContent = t('sec.crackTime') + ': ' + humanTime(seconds) + '  ·  (10 billion guesses/s, offline attack)';
      }
      const items = [
        ['checkLength', res.checks.length], ['checkUpper', res.checks.upper], ['checkDigit', res.checks.digit],
        ['checkSymbol', res.checks.symbol], ['checkCommon', res.checks.common], ['checkRepeat', res.checks.repeat],
        ['checkSequence', res.checks.sequence]
      ];
      checksBox.innerHTML = items.map((it) =>
        '<span class="badge ' + (pw ? (it[1] ? 'ok' : 'bad') : '') + '">' + (pw ? (it[1] ? '✓' : '✕') : '·') + ' ' + ui.esc(t('sec.' + it[0])) + '</span>'
      ).join('');
    }

    input.addEventListener('input', paint);
    showBtn.addEventListener('click', () => {
      const showing = input.type === 'text';
      input.type = showing ? 'password' : 'text';
      showBtn.innerHTML = ui.icon(showing ? 'eye' : 'eyeOff') + ui.esc(showing ? t('sec.showPw') : t('sec.hidePw'));
    });
    root.querySelector('#secGen').addEventListener('click', () => {
      const gen = HC.toolkit.passwordUtil.buildPassword(24, { upper: true, lower: true, digits: true, symbols: true, noAmbiguous: true });
      input.type = 'text';
      input.value = gen.password;
      paint();
    });
    paint();
  }

  function wireLinkCheck(root) {
    const urlEl = root.querySelector('#secUrl');
    const consent = root.querySelector('#secConsent');
    const btn = root.querySelector('#secCheck');
    const out = root.querySelector('#secResult');
    const sends = root.querySelector('#secSends');

    function parseHost() {
      let raw = urlEl.value.trim();
      if (!raw) return null;
      if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(raw)) raw = 'https://' + raw;
      try {
        const u = new URL(raw);
        if (!u.hostname || u.hostname.indexOf('.') === -1) return null;
        return u.hostname;
      } catch (e) { return null; }
    }

    urlEl.addEventListener('input', () => {
      const host = parseHost();
      sends.textContent = t('sec.sendsLabel') + ': ' + (host ? host + ' → security.cloudflare-dns.com, ' + baseDomain(host) + ' → rdap.org' : '—');
    });

    btn.addEventListener('click', async () => {
      const host = parseHost();
      if (!host) { ui.toast(t('sec.urlInvalid'), 'warn'); return; }
      if (!consent.checked) { ui.toast(t('sec.consentRequired'), 'warn'); return; }
      const domain = baseDomain(host);
      btn.disabled = true;
      out.innerHTML = '<div class="row"><span class="spinner"></span><span class="small dim">' + ui.esc(t('common.inProgress')) + '</span></div>';
      const result = { host: host, dns: null, rdap: null, errors: [] };

      try {
        const res = await fetch('https://security.cloudflare-dns.com/dns-query?name=' + encodeURIComponent(host) + '&type=A',
          { headers: { accept: 'application/dns-json' }, cache: 'no-store' });
        if (!res.ok) throw new Error('HTTP ' + res.status);
        const data = await res.json();
        const answers = (data.Answer || []).map((a) => a.data);
        result.dns = {
          status: data.Status,
          answers: answers,
          blocked: answers.some((a) => a === '0.0.0.0' || a === '::' || a === '::1'),
          empty: !answers.length
        };
      } catch (err) {
        result.errors.push('DNS: ' + err.message);
      }

      try {
        const res = await fetch('https://rdap.org/domain/' + encodeURIComponent(domain), { cache: 'no-store' });
        if (!res.ok) throw new Error('HTTP ' + res.status);
        const data = await res.json();
        const events = data.events || [];
        const reg = events.find((e) => e.eventAction === 'registration');
        const registrar = (data.entities || []).find((e) => (e.roles || []).indexOf('registrar') !== -1);
        let registrarName = null;
        if (registrar && registrar.vcardArray && registrar.vcardArray[1]) {
          const fn = registrar.vcardArray[1].find((row) => row[0] === 'fn');
          if (fn) registrarName = fn[3];
        }
        result.rdap = { registered: reg ? reg.eventDate : null, registrar: registrarName, status: data.status || [] };
      } catch (err) {
        result.errors.push('RDAP: ' + err.message);
      }

      paintResult(result, out);
      btn.disabled = false;
    });
  }

  function paintResult(result, out) {
    const parts = [];
    parts.push('<div class="tiny faint">' + ui.esc(t('sec.sendsLabel')) + ': <span class="mono">' + ui.esc(result.host) + '</span></div>');
    if (result.dns) {
      const d = result.dns;
      let badge = '<span class="badge">' + ui.esc(t('common.unknown')) + '</span>';
      if (d.blocked) badge = '<span class="badge bad">' + ui.esc(t('sec.dnsBlocked')) + '</span>';
      else if (d.empty) badge = '<span class="badge warn">' + ui.esc(t('sec.dnsNoAnswer')) + '</span>';
      else badge = '<span class="badge ok">' + ui.esc(t('sec.dnsClean')) + '</span>';
      parts.push('<div class="row between" style="margin-top:10px"><span class="small">' + ui.esc(t('sec.dns')) + '</span>' + badge + '</div>' +
        (d.answers.length ? '<div class="tiny faint mono" style="margin-top:4px">' + ui.esc(d.answers.join(', ')) + '</div>' : ''));
    }
    if (result.rdap) {
      const r = result.rdap;
      let age = '—';
      if (r.registered) {
        const years = (Date.now() - new Date(r.registered).getTime()) / (365.25 * 24 * 3600 * 1000);
        age = ui.fmtNum(years, 1) + ' ' + t('sec.ageYears');
      }
      parts.push('<div class="row between" style="margin-top:10px"><span class="small">' + ui.esc(t('sec.registry')) + '</span>' +
        '<span class="badge accent">' + ui.esc(age) + '</span></div>' +
        '<div class="tiny faint" style="margin-top:4px">' +
          (r.registered ? ui.esc(t('sec.domainAgeValue')) + ': ' + ui.esc(new Date(r.registered).toLocaleDateString()) : ui.esc(t('sec.domainUnknown')) +
          (r.registrar ? ' · ' + ui.esc(t('sec.registrar')) + ': ' + ui.esc(r.registrar) : '')) +
        '</div>');
    }
    if (result.errors.length) {
      parts.push('<div class="alert warn" style="margin-top:10px">' + ui.icon('alert') + '<div class="small">' + ui.esc(result.errors.join(' · ')) + '</div></div>');
    }
    parts.push('<p class="tiny faint" style="margin-top:10px">' + ui.esc(t('sec.noKeyNote')) + '</p>');
    out.innerHTML = parts.join('');
  }

  async function paintPermissions() {
    const box = document.getElementById('secPerms');
    if (!box) return;
    if (!navigator.permissions || !navigator.permissions.query) {
      box.innerHTML = '<div class="alert">' + ui.icon('info') + '<div>' + ui.esc(t('common.notSupported')) + '</div></div>';
      return;
    }
    const rows = [];
    for (const name of PERMISSIONS) {
      let state = 'unsupported';
      try {
        const res = await navigator.permissions.query({ name: name });
        state = res.state;
      } catch (e) { state = 'unsupported'; }
      rows.push({ name: name, state: state });
    }
    box.innerHTML = '<div class="table-wrap"><table class="data"><thead><tr><th>' + ui.esc(t('common.name')) + '</th><th>' + ui.esc(t('common.status')) + '</th></tr></thead><tbody>' +
      rows.map((r) => {
        const map = { granted: ['ok', 'sec.permGranted'], denied: ['bad', 'sec.permDenied'], prompt: ['warn', 'sec.permPrompt'], unsupported: ['', 'sec.permNotSupported'] };
        const m = map[r.state] || map.unsupported;
        return '<tr><td class="mono small">' + ui.esc(r.name) + '</td><td><span class="badge ' + m[0] + '">' + ui.esc(t(m[1])) + '</span></td></tr>';
      }).join('') + '</tbody></table></div>';
  }

  HC.sections.security = { render: render, destroy: function () {} };
})(window.HC = window.HC || {});
