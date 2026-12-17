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

  /* Rough dictionary of the words attackers try first. A password containing
     one of these is worth far less than its raw character count suggests. */
  const WORDS = ['password', 'passwd', 'admin', 'welcome', 'letmein', 'qwerty', 'iloveyou',
    'monkey', 'dragon', 'football', 'baseball', 'sunshine', 'master', 'shadow', 'superman',
    'batman', 'trustno', 'whatever', 'freedom', 'hello', 'summer', 'winter', 'spring',
    'autumn', 'mohamed', 'mohammed', 'ahmed', 'hamo', 'egypt', 'cairo', 'computer',
    'internet', 'secret', 'login', 'google', 'facebook', 'instagram', 'tiktok', 'snapchat',
    'youtube', 'netflix', 'samsung', 'iphone', 'android', 'windows', 'linux', 'github'];

  function analyse(pw) {
    const lower = pw.toLowerCase();
    const checks = {
      length: pw.length >= 12,
      upper: /[a-z]/.test(pw) && /[A-Z]/.test(pw),
      digit: /[0-9]/.test(pw),
      symbol: /[^A-Za-z0-9]/.test(pw),
      common: pw.length > 0 && COMMON.indexOf(lower) === -1,
      repeat: !/(.)\1{2,}/.test(pw),
      sequence: !hasSequence(pw)
    };

    const unique = new Set(pw.split('')).size;
    const wordHits = WORDS.filter((w) => lower.indexOf(w) !== -1);
    const hasYear = /(19|20)\d{2}/.test(pw);
    const onlyDigits = /^[0-9]+$/.test(pw);
    const onlyLetters = /^[A-Za-z]+$/.test(pw);

    /* Base estimate: length x log2(alphabet), the standard rough model. */
    let entropy = pw.length ? pw.length * Math.log2(charsetSize(pw)) : 0;

    /* Penalties for structure a real attacker exploits. */
    if (COMMON.indexOf(lower) !== -1) entropy = Math.min(entropy, 8);
    if (wordHits.length) entropy -= 12 + (wordHits.length - 1) * 4;
    if (!checks.repeat) entropy *= 0.72;
    if (!checks.sequence) entropy *= 0.78;
    if (hasYear) entropy -= 6;
    if (onlyDigits) entropy *= 0.72;
    if (onlyLetters) entropy *= 0.85;
    if (pw.length && unique <= 4) entropy *= 0.55;
    else if (pw.length >= 8 && unique / pw.length < 0.5) entropy *= 0.85;
    if (!checks.length) entropy *= 0.9;
    if (pw.length < 8) entropy *= 0.7;
    entropy = Math.max(0, Math.round(entropy));

    let score = 0;
    if (entropy >= 30) score = 1;
    if (entropy >= 45) score = 2;
    if (entropy >= 65) score = 3;
    if (entropy >= 85 && checks.length && checks.sequence && checks.repeat && !wordHits.length) score = 4;
    if (!checks.common) score = 0;

    return {
      checks: checks,
      entropy: entropy,
      score: score,
      wordHits: wordHits,
      hasYear: hasYear,
      unique: unique
    };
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

  /* Multi-label public suffixes. This is not the full Public Suffix List
     (that file is ~250 KB); it covers the suffixes ordinary links use, plus
     hosting suffixes where every customer gets a subdomain. Anything unknown
     falls back to the ccTLD rule underneath. */
  const MULTI_SUFFIXES = new Set([
    'co.uk', 'org.uk', 'ac.uk', 'gov.uk', 'net.uk', 'sch.uk', 'me.uk', 'ltd.uk', 'plc.uk',
    'com.au', 'net.au', 'org.au', 'edu.au', 'gov.au', 'id.au', 'asn.au',
    'co.nz', 'net.nz', 'org.nz', 'govt.nz', 'ac.nz', 'geek.nz', 'school.nz',
    'co.za', 'org.za', 'net.za', 'gov.za', 'ac.za', 'web.za',
    'co.jp', 'ne.jp', 'or.jp', 'ac.jp', 'go.jp', 'ed.jp', 'gr.jp', 'lg.jp',
    'co.in', 'net.in', 'org.in', 'firm.in', 'gen.in', 'ind.in', 'ac.in', 'edu.in', 'gov.in', 'res.in',
    'com.br', 'net.br', 'org.br', 'gov.br', 'edu.br', 'art.br', 'blog.br',
    'com.mx', 'net.mx', 'org.mx', 'gob.mx', 'edu.mx',
    'com.ar', 'net.ar', 'org.ar', 'gov.ar', 'edu.ar',
    'com.co', 'net.co', 'org.co', 'gov.co', 'edu.co',
    'com.pe', 'net.pe', 'org.pe', 'gob.pe', 'edu.pe',
    'com.ve', 'com.uy', 'com.ec', 'com.bo', 'com.py', 'com.do', 'com.gt', 'com.sv', 'com.hn', 'com.ni', 'com.pa', 'com.cr',
    'com.tr', 'net.tr', 'org.tr', 'gov.tr', 'edu.tr', 'gen.tr', 'web.tr',
    'com.sa', 'net.sa', 'org.sa', 'gov.sa', 'edu.sa', 'med.sa', 'sch.sa',
    'com.eg', 'net.eg', 'org.eg', 'gov.eg', 'edu.eg', 'sci.eg',
    'co.ke', 'or.ke', 'ne.ke', 'go.ke', 'ac.ke', 'sc.ke',
    'com.ng', 'net.ng', 'org.ng', 'gov.ng', 'edu.ng', 'sch.ng',
    'co.il', 'org.il', 'net.il', 'ac.il', 'gov.il', 'muni.il',
    'com.qa', 'com.kw', 'com.bh', 'com.om', 'com.jo', 'com.lb', 'com.sy', 'com.iq', 'com.ye',
    'com.pk', 'net.pk', 'org.pk', 'gov.pk', 'edu.pk', 'gob.pk', 'web.pk',
    'com.bd', 'net.bd', 'org.bd', 'gov.bd', 'edu.bd', 'ac.bd',
    'com.my', 'net.my', 'org.my', 'gov.my', 'edu.my', 'mil.my',
    'com.sg', 'net.sg', 'org.sg', 'gov.sg', 'edu.sg', 'per.sg',
    'com.hk', 'net.hk', 'org.hk', 'gov.hk', 'edu.hk', 'idv.hk',
    'com.tw', 'net.tw', 'org.tw', 'gov.tw', 'edu.tw', 'idv.tw',
    'com.cn', 'net.cn', 'org.cn', 'gov.cn', 'edu.cn', 'ac.cn', 'bj.cn', 'sh.cn',
    'com.ru', 'net.ru', 'org.ru', 'msk.ru', 'spb.ru',
    'com.ua', 'net.ua', 'org.ua', 'gov.ua', 'edu.ua', 'kiev.ua',
    'com.pl', 'net.pl', 'org.pl', 'gov.pl', 'edu.pl', 'waw.pl',
    'com.gr', 'net.gr', 'org.gr', 'gov.gr', 'edu.gr',
    'com.pt', 'com.es', 'com.it', 'com.de', 'com.fr',
    'co.id', 'or.id', 'ac.id', 'go.id', 'web.id', 'net.id', 'sch.id', 'mil.id',
    'co.th', 'in.th', 'ac.th', 'go.th', 'or.th', 'net.th',
    'com.vn', 'net.vn', 'org.vn', 'gov.vn', 'edu.vn',
    'com.ph', 'net.ph', 'org.ph', 'gov.ph', 'edu.ph',
    'com.lk', 'com.np', 'com.kh', 'com.mm', 'com.la', 'com.bn',
    'co.kr', 'or.kr', 'ne.kr', 'go.kr', 'ac.kr', 're.kr',
    'gov.tz', 'co.tz', 'or.tz', 'ac.tz', 'go.tz', 'sc.tz',
    'co.ug', 'or.ug', 'ac.ug', 'go.ug', 'sc.ug',
    'co.zw', 'org.zw', 'gov.zw', 'ac.zw',
    'com.gh', 'org.gh', 'gov.gh', 'edu.gh', 'mil.gh',
    'co.mz', 'org.mz', 'gov.mz', 'ac.mz',
    'com.et', 'gov.et', 'org.et', 'edu.et',
    'co.ao', 'com.dz', 'gov.dz', 'edu.dz',
    'gov.ma', 'com.ma', 'net.ma', 'org.ma', 'ac.ma',
    'gov.tn', 'com.tn', 'net.tn', 'org.tn',
    'com.ly', 'net.ly', 'org.ly', 'gov.ly', 'edu.ly',
    'com.sd', 'gov.sd', 'org.sd', 'edu.sd',
    'co.ir', 'net.ir', 'org.ir', 'ac.ir', 'gov.ir',
    'com.af', 'com.al', 'com.am', 'com.az', 'com.ba', 'com.by', 'com.cy', 'com.ee',
    'com.ge', 'com.hr', 'com.kz', 'com.lt', 'com.lv', 'com.md', 'com.mk', 'com.mt',
    'com.ro', 'com.rs', 'com.si', 'com.sk', 'com.uz', 'com.kg', 'com.tj', 'com.tm'
  ]);
  /* Hosting suffixes: every customer gets their own subdomain, so the
     registrable unit is one label deeper than usual. */
  const PRIVATE_SUFFIXES = new Set([
    'github.io', 'gitlab.io', 'blogspot.com', 'wordpress.com', 'netlify.app', 'vercel.app',
    'herokuapp.com', 'azurewebsites.net', 'appspot.com', 'pages.dev', 'web.app',
    'firebaseapp.com', 'surge.sh', 'onrender.com', 'repl.co', 'glitch.me', 'neocities.org',
    'wixsite.com', 'myshopify.com', 'substack.com', 'medium.com', 'tumblr.com',
    'notion.site', 'carrd.co', 'weebly.com', 'blogger.com', 'fly.dev'
  ]);
  const GENERIC_SLDS = new Set(['co', 'com', 'net', 'org', 'gov', 'edu', 'ac', 'or', 'ne',
    'go', 'mil', 'sch', 'ltd', 'plc', 'me', 'info', 'biz', 'id', 'web', 'gen', 'firm', 'nom']);

  function isIpAddress(host) {
    return /^\d{1,3}(\.\d{1,3}){3}$/.test(host) || host.indexOf(':') !== -1 || host.charAt(0) === '[';
  }

  function baseDomain(host) {
    const h = String(host || '').toLowerCase().replace(/\.$/, '');
    if (!h || isIpAddress(h)) return h;
    const labels = h.split('.').filter(Boolean);
    if (labels.length <= 2) return labels.join('.');

    /* Private (hosting) suffix: keep one extra label. */
    for (let i = 0; i < labels.length - 1; i++) {
      const candidate = labels.slice(i).join('.');
      if (PRIVATE_SUFFIXES.has(candidate) && i >= 1) return labels.slice(i - 1).join('.');
    }
    /* Known multi-label public suffix: keep one extra label. */
    for (let i = 1; i < labels.length; i++) {
      const candidate = labels.slice(i).join('.');
      if (MULTI_SUFFIXES.has(candidate)) return labels.slice(i - 1).join('.');
    }
    /* Unknown ccTLD with a common second level (e.g. xx.co.xx). */
    const tld = labels[labels.length - 1];
    const sld = labels[labels.length - 2];
    if (tld.length === 2 && GENERIC_SLDS.has(sld)) return labels.slice(-3).join('.');
    return labels.slice(-2).join('.');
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
      const res = analyse(pw);
      const colors = ['var(--danger)', 'var(--danger)', 'var(--warn)', 'var(--accent)', 'var(--ok)'];
      bar.style.width = (pw ? (res.score + 1) * 20 : 0) + '%';
      bar.style.background = colors[res.score];
      label.className = 'badge ' + (res.score >= 3 ? 'ok' : res.score >= 2 ? 'warn' : res.score >= 1 ? 'bad' : '');
      label.textContent = pw ? t('sec.strength' + res.score) : '—';
      entropyEl.textContent = pw ? t('sec.entropy') + ': ' + res.entropy + ' ' + t('tools.pwBits') : '';
      entropyEl.title = t('sec.entropyNote');
      if (!pw) { crack.innerHTML = ''; }
      else {
        /* Average case: half the keyspace, at 10 billion guesses per second. */
        const seconds = Math.pow(2, res.entropy) / (2 * 1e10);
        crack.innerHTML = '<div>' + ui.esc(t('sec.crackEstimate')) + ': <span class="mono">≈ ' + ui.esc(humanTime(seconds)) + '</span></div>' +
          '<div class="tiny faint" style="margin-top:4px">' + ui.esc(t('sec.crackNote')) + '</div>';
      }
      const items = [
        ['checkLength', res.checks.length], ['checkUpper', res.checks.upper], ['checkDigit', res.checks.digit],
        ['checkSymbol', res.checks.symbol], ['checkCommon', res.checks.common], ['checkWord', res.wordHits.length === 0],
        ['checkRepeat', res.checks.repeat], ['checkSequence', res.checks.sequence]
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

  /* Every external call in this panel is bounded and its failure is typed, so
     the UI can say which resolver failed and why instead of spinning forever. */
  function fetchJsonWithTimeout(url, opts, ms) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => { try { ctrl.abort(); } catch (e) { /* ignore */ } }, ms);
    const started = performance.now();
    const done = (payload) => {
      payload.ms = Math.round(performance.now() - started);
      return payload;
    };
    return fetch(url, Object.assign({ cache: 'no-store', signal: ctrl.signal }, opts || {}))
      .then((res) => res.text().then((text) => {
        if (!res.ok) return done({ ok: false, reason: 'http', status: res.status });
        try {
          return done({ ok: true, data: JSON.parse(text) });
        } catch (e) {
          return done({ ok: false, reason: 'invalid' });
        }
      }))
      .catch((err) => done({
        ok: false,
        reason: (err && err.name === 'AbortError') ? 'timeout' : 'network',
        message: err && err.message
      }))
      .finally(() => clearTimeout(timer));
  }

  function reasonText(attempt, kind) {
    if (!attempt) return '';
    if (attempt.reason === 'timeout') return t('sec.dnsTimeout');
    if (attempt.reason === 'network') return t('sec.dnsNetwork');
    if (attempt.reason === 'http') return t('sec.dnsHttp') + ' (HTTP ' + attempt.status + ')';
    /* The two services answer in different formats, so name the right one. */
    if (attempt.reason === 'invalid') return t(kind === 'rdap' ? 'sec.rdapInvalid' : 'sec.dnsInvalid');
    return t('common.unknown');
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

    /* Keep the "exactly this is sent" line current, including when the value
       is set programmatically, so the request can never differ from the label. */
    function updateSends() {
      const host = parseHost();
      sends.textContent = t('sec.sendsLabel') + ': ' + (host
        ? host + ' → security.cloudflare-dns.com, ' + baseDomain(host) + ' → rdap.org'
        : '—');
    }

    urlEl.addEventListener('input', updateSends);
    updateSends();

    btn.addEventListener('click', async () => {
      updateSends();
      const host = parseHost();
      if (!host) { ui.toast(t('sec.urlInvalid'), 'warn'); return; }
      if (!consent.checked) { ui.toast(t('sec.consentRequired'), 'warn'); return; }
      const domain = baseDomain(host);
      btn.disabled = true;
      out.innerHTML = '<div class="row"><span class="spinner"></span><span class="small dim">' + ui.esc(t('common.inProgress')) + '</span></div>';
      const result = { host: host, dns: null, rdap: null, errors: [], attempts: [], scheme: /^http:/i.test(urlEl.value.trim()) ? 'http' : 'https' };

      try {
        /* Primary: Cloudflare's blocking resolver, the only one of the two
           that carries a malware/phishing blocklist. 8s ceiling. */
        const primary = await fetchJsonWithTimeout(
          'https://security.cloudflare-dns.com/dns-query?name=' + encodeURIComponent(host) + '&type=A',
          { headers: { accept: 'application/dns-json' } }, 8000);

        if (primary.ok) {
          const answers = (primary.data.Answer || []).map((a) => a.data);
          result.dns = {
            source: 'cloudflare',
            answers: answers,
            blocked: answers.some((a) => a === '0.0.0.0' || a === '::' || a === '::1'),
            empty: !answers.length
          };
        } else {
          result.attempts.push({ source: 'Cloudflare', reason: primary.reason, status: primary.status, ms: primary.ms });
          /* Secondary: Google Public DNS resolves the name but carries no
             blocklist, so its answer can only ever be reported as unknown. */
          const secondary = await fetchJsonWithTimeout(
            'https://dns.google/resolve?name=' + encodeURIComponent(host) + '&type=A', {}, 8000);
          if (secondary.ok) {
            const answers = (secondary.data.Answer || []).filter((a) => a.type === 1).map((a) => a.data);
            result.dns = { source: 'google', answers: answers, blocked: null, empty: !answers.length };
          } else {
            result.attempts.push({ source: 'Google DNS', reason: secondary.reason, status: secondary.status, ms: secondary.ms });
          }
        }

        /* Domain record. 10s ceiling, invalid JSON is its own case. */
        const rdap = await fetchJsonWithTimeout('https://rdap.org/domain/' + encodeURIComponent(domain), {}, 10000);
        if (!rdap.ok) {
          if (rdap.reason === 'http' && rdap.status === 404) {
            result.rdap = { registered: null, registrar: null, notFound: true };
          } else {
            result.errors.push('RDAP: ' + reasonText(rdap, 'rdap'));
          }
        } else {
          const data = rdap.data;
          const events = data.events || [];
          const reg = events.find((e) => e.eventAction === 'registration');
          const registrar = (data.entities || []).find((e) => (e.roles || []).indexOf('registrar') !== -1);
          let registrarName = null;
          if (registrar && registrar.vcardArray && registrar.vcardArray[1]) {
            const fn = registrar.vcardArray[1].find((row) => row[0] === 'fn');
            if (fn) registrarName = fn[3];
          }
          result.rdap = { registered: reg ? reg.eventDate : null, registrar: registrarName, status: data.status || [] };
        }
      } catch (err) {
        /* Nothing above should throw, but if it does the panel still reports. */
        result.errors.push(t('common.error') + ': ' + (err && err.message ? err.message : String(err)));
      } finally {
        btn.disabled = false;
      }

      paintResult(result, out);
      btn.disabled = false;
    });
  }

  function paintResult(result, out) {
    const parts = [];

    parts.push('<div class="tiny faint">' + ui.esc(t('sec.sendsLabel')) + ': <span class="mono">' + ui.esc(result.host) + '</span></div>');
    if (result.scheme === 'http') {
      parts.push('<div class="alert warn" style="margin-top:8px">' + ui.icon('alert') + '<div class="small">' + ui.esc(t('sec.httpsWarn')) + '</div></div>');
    }

    if (result.dns) {
      const d = result.dns;
      let badge;
      let extra = '';
      if (d.source === 'cloudflare') {
        if (d.blocked) badge = '<span class="badge bad">' + ui.esc(t('sec.dnsBlocked')) + '</span>';
        else if (d.empty) badge = '<span class="badge warn">' + ui.esc(t('sec.dnsNoAnswer')) + '</span>';
        else badge = '<span class="badge accent">' + ui.esc(t('sec.dnsClean')) + '</span>';
      } else {
        /* Resolved by the non-blocking resolver: unknown, never clean. */
        badge = '<span class="badge warn">' + ui.esc(t('sec.dnsNotChecked')) + '</span>';
        extra = '<div class="tiny faint" style="margin-top:4px">' + ui.esc(t('sec.dnsFallbackNote')) + '</div>';
      }
      parts.push('<div class="row between" style="margin-top:10px"><span class="small">' + ui.esc(t('sec.dns')) + '</span>' + badge + '</div>' +
        (d.answers.length ? '<div class="tiny faint mono" style="margin-top:4px">' + ui.esc(d.answers.join(', ')) + '</div>' : '') + extra);
    }

    if (result.rdap) {
      const r = result.rdap;
      let age = '—';
      if (r.registered) {
        const years = (Date.now() - new Date(r.registered).getTime()) / (365.25 * 24 * 3600 * 1000);
        age = ui.fmtNum(years, 1) + ' ' + t('sec.ageYears');
      }
      /* Build the detail line as a list. The earlier version nested the
         registrar inside the wrong branch of a ternary, so the name only
         appeared when the registration date was missing. */
      const detail = [];
      if (r.registered) detail.push(t('sec.registeredOn') + ': ' + new Date(r.registered).toLocaleDateString(HC.fmtLocale()));
      else detail.push(t('sec.domainUnknown'));
      if (r.registrar) detail.push(t('sec.registrarLine') + ': ' + r.registrar);

      parts.push('<div class="row between" style="margin-top:10px"><span class="small">' + ui.esc(t('sec.registry')) + '</span>' +
        '<span class="badge accent">' + ui.esc(age) + '</span></div>' +
        '<div class="tiny faint" style="margin-top:4px">' + ui.esc(detail.join(' · ')) + '</div>');
    }

    if (!result.dns) {
      /* No resolver answered at all: say the check did not happen. */
      parts.push('<div class="alert bad" style="margin-top:10px">' + ui.icon('alert') + '<div class="small">' +
        '<strong>' + ui.esc(t('sec.dnsNotChecked')) + '</strong>' +
        '<div style="margin-top:4px">' + ui.esc(t('sec.dnsNone')) + '</div></div></div>');
    }

    if (result.attempts && result.attempts.length) {
      parts.push('<div class="tiny faint" style="margin-top:8px">' + ui.esc(t('sec.attempts')) + ': ' +
        result.attempts.map((a) => ui.esc(a.source + ' — ' + reasonText(a, 'dns') + ' (' + a.ms + ' ms)')).join(' · ') + '</div>');
    }

    if (result.errors.length) {
      parts.push('<div class="alert warn" style="margin-top:10px">' + ui.icon('alert') + '<div class="small">' + ui.esc(result.errors.join(' · ')) + '</div></div>');
    }

    parts.push('<div class="alert" style="margin-top:12px">' + ui.icon('info') + '<div class="small">' +
      '<strong>' + ui.esc(t('sec.limitsTitle')) + '</strong>' +
      '<div style="margin-top:4px">' + ui.esc(t('sec.limitsBody')) + '</div></div></div>');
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
