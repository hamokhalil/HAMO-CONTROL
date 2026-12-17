/* ==========================================================================
   HAMO CONTROL - sections/files.js
   File manager backed by this browser's IndexedDB: upload, folders, search,
   sort, preview, download, delete, image convert/compress.
   Only files the user explicitly picks can ever be read.
   ========================================================================== */
(function (HC) {
  'use strict';
  const ui = HC.ui;
  const t = HC.t;

  let files = [];
  let folders = [];
  let currentFolder = 'all';
  let searchTerm = '';
  let sortBy = 'date';
  const urls = new Map();
  let mounted = false;

  function urlFor(record) {
    if (urls.has(record.id)) return urls.get(record.id);
    const url = URL.createObjectURL(record.blob);
    urls.set(record.id, url);
    return url;
  }
  function revokeAll() {
    urls.forEach((u) => URL.revokeObjectURL(u));
    urls.clear();
  }

  function iconFor(type) {
    if (!type) return 'file';
    if (type.startsWith('image/')) return 'image';
    if (type.startsWith('audio/')) return 'music';
    if (type.startsWith('video/')) return 'video';
    if (type.includes('pdf')) return 'file';
    return 'file';
  }

  function shortType(type) {
    if (!type) return 'file';
    const part = type.split('/')[1] || type;
    return part.toUpperCase().slice(0, 12);
  }

  function visibleFiles() {
    let list = files.slice();
    if (currentFolder === 'unfiled') list = list.filter((f) => !f.folderId);
    else if (currentFolder !== 'all') list = list.filter((f) => f.folderId === currentFolder);
    if (searchTerm) {
      const q = searchTerm.toLowerCase();
      list = list.filter((f) => f.name.toLowerCase().includes(q) || (f.type || '').toLowerCase().includes(q));
    }
    list.sort((a, b) => {
      if (sortBy === 'name') return a.name.localeCompare(b.name);
      if (sortBy === 'size') return b.size - a.size;
      if (sortBy === 'type') return String(a.type).localeCompare(String(b.type));
      return b.addedAt - a.addedAt;
    });
    return list;
  }

  function render(root) {
    mounted = true;
    root.innerHTML =
      '<div class="page-head"><div><h1>' + ui.esc(t('files.title')) + '</h1><div class="sub">' + ui.esc(t('files.sub')) + '</div></div>' +
        '<div class="row tight">' +
          '<button class="btn sm" id="newFolderBtn">' + ui.icon('folderPlus') + ui.esc(t('files.newFolder')) + '</button>' +
          '<button class="btn primary sm" id="uploadBtn">' + ui.icon('upload') + ui.esc(t('files.upload')) + '</button>' +
        '</div>' +
      '</div>' +
      '<input type="file" id="filePicker" multiple class="hidden">' +
      '<div class="grid">' +
        '<div class="card c12 reveal">' +
          '<div class="dropzone" id="dropzone">' + ui.icon('upload') +
            '<div><strong>' + ui.esc(t('files.dropHere')) + '</strong></div>' +
            '<div class="tiny faint">' + ui.esc(t('files.pickHint')) + '</div>' +
          '</div>' +
          '<div class="fm-toolbar" style="margin-top:14px">' +
            '<input type="search" id="fileSearch" class="grow" style="min-width:150px" data-i18n-ph="files.searchPh" placeholder="' + ui.esc(t('files.searchPh')) + '">' +
            '<select id="fileSort" style="max-width:170px">' +
              '<option value="date">' + ui.esc(t('files.sortDate')) + '</option>' +
              '<option value="name">' + ui.esc(t('files.sortName')) + '</option>' +
              '<option value="size">' + ui.esc(t('files.sortSize')) + '</option>' +
              '<option value="type">' + ui.esc(t('files.sortType')) + '</option>' +
            '</select>' +
          '</div>' +
          '<div class="row" id="folderChips" style="margin:14px 0"></div>' +
          '<div id="fileGrid"></div>' +
        '</div>' +
        '<div class="card c6 reveal">' +
          '<div class="card-head"><h2>' + ui.icon('image') + ui.esc(t('files.imageTools')) + '</h2></div>' +
          '<div class="card-sub">' + ui.esc(t('files.imageToolsSub')) + '</div>' +
          '<div class="col">' +
            '<div class="field"><label>' + ui.esc(t('files.pickImage')) + '</label><select id="imgSource"></select></div>' +
            '<div class="row">' +
              '<div class="field grow"><label>' + ui.esc(t('files.targetFormat')) + '</label>' +
                '<select id="imgFormat"><option value="image/jpeg">JPEG</option><option value="image/png">PNG</option><option value="image/webp">WebP</option></select></div>' +
              '<div class="field grow"><label>' + ui.esc(t('files.maxWidth')) + '</label><input type="number" id="imgWidth" value="1600" min="64" max="8000"></div>' +
            '</div>' +
            '<div class="field"><label>' + ui.esc(t('files.quality')) + ' <span id="qVal" class="mono">0.8</span></label>' +
              '<input type="range" id="imgQuality" min="0.3" max="1" step="0.05" value="0.8"></div>' +
            '<div class="row">' +
              '<button class="btn primary sm grow" id="convertBtn">' + ui.esc(t('files.convert')) + '</button>' +
              '<button class="btn sm grow" id="compressBtn">' + ui.esc(t('files.compress')) + '</button>' +
            '</div>' +
            '<div id="imgResult" class="small dim"></div>' +
          '</div>' +
        '</div>' +
        '<div class="card c6 reveal">' +
          '<div class="card-head"><h2>' + ui.icon('database') + ui.esc(t('dash.storage')) + '</h2></div>' +
          '<div id="fileStorage"></div>' +
          '<hr>' +
          '<button class="btn danger sm wide" id="wipeFiles">' + ui.icon('trash') + ui.esc(t('files.deleteAll')) + '</button>' +
          '<p class="tiny faint" style="margin-top:10px">' + ui.esc(t('sec.privacyNote')) + '</p>' +
        '</div>' +
      '</div>';

    document.getElementById('uploadBtn').addEventListener('click', () => document.getElementById('filePicker').click());
    document.getElementById('filePicker').addEventListener('change', (e) => {
      handleFiles(e.target.files);
      e.target.value = '';
    });

    const dz = document.getElementById('dropzone');
    dz.addEventListener('click', () => document.getElementById('filePicker').click());
    dz.addEventListener('dragover', (e) => { e.preventDefault(); dz.classList.add('over'); });
    dz.addEventListener('dragleave', () => dz.classList.remove('over'));
    dz.addEventListener('drop', (e) => {
      e.preventDefault();
      dz.classList.remove('over');
      if (e.dataTransfer && e.dataTransfer.files) handleFiles(e.dataTransfer.files);
    });

    document.getElementById('fileSearch').addEventListener('input', ui.debounce((e) => {
      searchTerm = e.target.value.trim();
      paintGrid();
    }, 160));
    document.getElementById('fileSort').addEventListener('change', (e) => { sortBy = e.target.value; paintGrid(); });
    document.getElementById('newFolderBtn').addEventListener('click', createFolder);
    document.getElementById('wipeFiles').addEventListener('click', wipeFiles);

    const q = document.getElementById('imgQuality');
    q.addEventListener('input', () => { document.getElementById('qVal').textContent = Number(q.value).toFixed(2); });
    document.getElementById('convertBtn').addEventListener('click', () => processImage('convert'));
    document.getElementById('compressBtn').addEventListener('click', () => processImage('compress'));

    load();
  }

  async function load() {
    try {
      files = await HC.db.listFiles();
      folders = await HC.db.listFolders();
    } catch (err) {
      const grid = document.getElementById('fileGrid');
      if (grid) grid.innerHTML = '<div class="alert bad">' + ui.icon('alert') + '<div>' + ui.esc(err.message) + '</div></div>';
      return;
    }
    if (!mounted) return;
    paintFolders();
    paintGrid();
    paintImageSource();
    paintStorage();
  }

  function paintFolders() {
    const box = document.getElementById('folderChips');
    if (!box) return;
    const chips = [];
    chips.push('<button class="folder-chip ' + (currentFolder === 'all' ? 'active' : '') + '" data-folder="all">' + ui.icon('folder') + ui.esc(t('files.all')) + '</button>');
    chips.push('<button class="folder-chip ' + (currentFolder === 'unfiled' ? 'active' : '') + '" data-folder="unfiled">' + ui.icon('file') + ui.esc(t('common.none')) + '</button>');
    folders.forEach((f) => {
      chips.push('<span class="row tight" style="gap:2px">' +
        '<button class="folder-chip ' + (currentFolder === f.id ? 'active' : '') + '" data-folder="' + ui.esc(f.id) + '">' + ui.icon('folder') + ui.esc(f.name) + '</button>' +
        '<button class="btn xs ghost" data-delfolder="' + ui.esc(f.id) + '" title="' + ui.esc(t('common.delete')) + '">' + ui.icon('x') + '</button>' +
        '</span>');
    });
    box.innerHTML = chips.join('');
    box.querySelectorAll('[data-folder]').forEach((btn) => {
      btn.addEventListener('click', () => { currentFolder = btn.dataset.folder; paintFolders(); paintGrid(); });
    });
    box.querySelectorAll('[data-delfolder]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const id = btn.dataset.delfolder;
        const ok = await ui.confirm({ title: t('common.delete'), body: t('files.folderDeleted') + '?', danger: true, okText: t('common.delete') });
        if (!ok) return;
        const affected = files.filter((f) => f.folderId === id);
        for (const f of affected) { f.folderId = null; await HC.db.putFile(f); }
        await HC.db.deleteFolder(id);
        if (currentFolder === id) currentFolder = 'all';
        ui.toast(t('files.folderDeleted'), 'ok');
        load();
      });
    });
  }

  function paintGrid() {
    const grid = document.getElementById('fileGrid');
    if (!grid) return;
    const list = visibleFiles();
    if (!files.length) {
      grid.innerHTML = '<div class="empty">' + ui.icon('folder') + '<div>' + ui.esc(t('files.empty')) + '</div></div>';
      return;
    }
    if (!list.length) {
      grid.innerHTML = '<div class="empty">' + ui.icon('search') + '<div>' + ui.esc(searchTerm ? t('files.noMatch') : t('files.emptyFolder')) + '</div></div>';
      return;
    }
    grid.innerHTML = '<div class="file-grid">' + list.map((f) => {
      const isImage = (f.type || '').startsWith('image/');
      const thumb = isImage
        ? '<img src="' + urlFor(f) + '" alt="' + ui.esc(f.name) + '" loading="lazy">'
        : ui.icon(iconFor(f.type));
      return '<div class="file-card" data-id="' + ui.esc(f.id) + '">' +
        '<div class="file-thumb">' + thumb + '</div>' +
        '<div class="file-body">' +
          '<div class="file-name" title="' + ui.esc(f.name) + '">' + ui.esc(f.name) + '</div>' +
          '<div class="file-meta"><span>' + ui.fmtBytes(f.size) + '</span><span>' + ui.esc(shortType(f.type)) + '</span></div>' +
        '</div>' +
        '<div class="file-actions">' +
          '<button class="btn xs ghost" data-act="preview" title="' + ui.esc(t('files.preview')) + '">' + ui.icon('eye') + '</button>' +
          '<button class="btn xs ghost" data-act="download" title="' + ui.esc(t('common.download')) + '">' + ui.icon('download') + '</button>' +
          '<button class="btn xs ghost" data-act="move" title="' + ui.esc(t('files.moveTo')) + '">' + ui.icon('folder') + '</button>' +
          '<button class="btn xs ghost" data-act="delete" title="' + ui.esc(t('common.delete')) + '">' + ui.icon('trash') + '</button>' +
        '</div>' +
      '</div>';
    }).join('') + '</div>';

    grid.querySelectorAll('.file-card').forEach((card) => {
      const id = card.dataset.id;
      const record = files.find((f) => f.id === id);
      card.querySelectorAll('[data-act]').forEach((btn) => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          const act = btn.dataset.act;
          if (act === 'preview') previewFile(record);
          if (act === 'download') ui.download(record.name, record.blob, record.type);
          if (act === 'move') moveFile(record);
          if (act === 'delete') deleteFile(record);
        });
      });
    });
  }

  function paintImageSource() {
    const sel = document.getElementById('imgSource');
    if (!sel) return;
    const images = files.filter((f) => (f.type || '').startsWith('image/'));
    if (!images.length) {
      sel.innerHTML = '<option value="">' + ui.esc(t('files.empty')) + '</option>';
      return;
    }
    sel.innerHTML = images.map((f) => '<option value="' + ui.esc(f.id) + '">' + ui.esc(f.name) + ' (' + ui.fmtBytes(f.size) + ')</option>').join('');
  }

  async function paintStorage() {
    const box = document.getElementById('fileStorage');
    if (!box) return;
    const est = await HC.db.usage();
    const total = files.reduce((a, f) => a + (f.size || 0), 0);
    let html = '<dl class="kv">' +
      '<dt>' + ui.esc(t('common.files')) + '</dt><dd class="mono">' + files.length + '</dd>' +
      '<dt>' + ui.esc(t('files.storageNote')) + '</dt><dd class="mono">' + ui.fmtBytes(total) + '</dd>';
    if (est && est.quota) {
      html += '<dt>' + ui.esc(t('files.quota')) + '</dt><dd class="mono">' + ui.fmtBytes(est.quota) + '</dd>';
      html += '<dt>' + ui.esc(t('dash.storageUsed')) + '</dt><dd class="mono">' + ui.fmtBytes(est.usage || 0) + '</dd>';
    }
    html += '</dl>';
    box.innerHTML = html;
  }

  async function handleFiles(fileList) {
    const arr = Array.prototype.slice.call(fileList || []);
    if (!arr.length) return;
    let added = 0;
    for (const file of arr) {
      const record = {
        id: HC.db.uid('file'),
        name: file.name,
        type: file.type || 'application/octet-stream',
        size: file.size,
        addedAt: Date.now(),
        folderId: (currentFolder === 'all' || currentFolder === 'unfiled') ? null : currentFolder,
        blob: file
      };
      try {
        await HC.db.addFile(record);
        added++;
      } catch (err) {
        ui.toast(t('common.error') + ': ' + err.message, 'bad');
      }
    }
    if (added) ui.toast(t('files.uploaded') + ' (' + added + ')', 'ok');
    await load();
  }

  async function createFolder() {
    const html = '<h3>' + ui.esc(t('files.newFolder')) + '</h3>' +
      '<div class="field"><label>' + ui.esc(t('files.folderName')) + '</label><input type="text" id="folderNameInput" maxlength="40"></div>' +
      '<div class="modal-foot"><button class="btn ghost" data-act="cancel">' + ui.esc(t('common.cancel')) + '</button>' +
      '<button class="btn primary" data-act="ok">' + ui.esc(t('common.save')) + '</button></div>';
    const modal = ui.openModal(html);
    const input = modal.root.querySelector('#folderNameInput');
    input.focus();
    modal.root.addEventListener('click', async (e) => {
      const act = e.target.closest('[data-act]');
      if (!act) return;
      if (act.dataset.act === 'cancel') { modal.close(); return; }
      const name = input.value.trim();
      if (!name) { input.focus(); return; }
      await HC.db.addFolder({ id: HC.db.uid('folder'), name: name, createdAt: Date.now() });
      modal.close();
      ui.toast(t('files.folderCreated'), 'ok');
      load();
    });
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') modal.root.querySelector('[data-act="ok"]').click(); });
  }

  async function moveFile(record) {
    const options = ['<option value="">' + ui.esc(t('common.none')) + '</option>'].concat(
      folders.map((f) => '<option value="' + ui.esc(f.id) + '"' + (record.folderId === f.id ? ' selected' : '') + '>' + ui.esc(f.name) + '</option>')
    ).join('');
    const html = '<h3>' + ui.esc(t('files.moveTo')) + '</h3>' +
      '<div class="field"><label>' + ui.esc(record.name) + '</label><select id="moveSel">' + options + '</select></div>' +
      '<div class="modal-foot"><button class="btn ghost" data-act="cancel">' + ui.esc(t('common.cancel')) + '</button>' +
      '<button class="btn primary" data-act="ok">' + ui.esc(t('common.save')) + '</button></div>';
    const modal = ui.openModal(html);
    modal.root.addEventListener('click', async (e) => {
      const act = e.target.closest('[data-act]');
      if (!act) return;
      if (act.dataset.act === 'cancel') { modal.close(); return; }
      const target = modal.root.querySelector('#moveSel').value || null;
      record.folderId = target;
      await HC.db.putFile(record);
      modal.close();
      load();
    });
  }

  async function deleteFile(record) {
    const ok = await ui.confirm({ title: t('common.delete'), body: record.name, danger: true, okText: t('common.delete') });
    if (!ok) return;
    await HC.db.deleteFile(record.id);
    const url = urls.get(record.id);
    if (url) { URL.revokeObjectURL(url); urls.delete(record.id); }
    ui.toast(t('files.deleted'), 'ok');
    load();
  }

  async function wipeFiles() {
    const ok = await ui.confirm({ title: t('files.deleteAll'), body: t('files.deleteAllConfirm'), danger: true, okText: t('common.delete') });
    if (!ok) return;
    await HC.db.wipe();
    revokeAll();
    ui.toast(t('common.success'), 'ok');
    load();
  }

  function previewFile(record) {
    if (!record) return;
    const type = record.type || '';
    let body = '';
    if (type.startsWith('image/')) {
      body = '<img src="' + urlFor(record) + '" alt="' + ui.esc(record.name) + '" style="width:100%;border-radius:12px">';
    } else if (type.startsWith('audio/')) {
      body = '<audio controls src="' + urlFor(record) + '" style="width:100%"></audio>' +
        '<p class="tiny faint">' + ui.esc(t('files.audioUnsupported')) + '</p>';
    } else if (type.startsWith('video/')) {
      body = '<video controls src="' + urlFor(record) + '" style="width:100%;border-radius:12px"></video>';
    } else if (type === 'application/pdf') {
      body = '<iframe src="' + urlFor(record) + '" style="width:100%;height:60vh;border:1px solid var(--border);border-radius:12px" title="' + ui.esc(record.name) + '"></iframe>';
    } else if (type.startsWith('text/') || type === 'application/json') {
      const reader = new FileReader();
      reader.onload = () => {
        const pre = document.getElementById('previewText');
        if (pre) pre.textContent = String(reader.result).slice(0, 200000);
      };
      reader.readAsText(record.blob);
      body = '<pre id="previewText" class="small mono" style="max-height:55vh;overflow:auto;background:rgba(0,0,0,.25);padding:12px;border-radius:12px"></pre>';
    } else {
      body = '<div class="alert">' + ui.icon('info') + '<div>' + ui.esc(t('files.unsupportedPreview')) + '</div></div>';
    }
    const html = '<h3 class="ellipsis">' + ui.esc(record.name) + '</h3>' +
      '<div class="small dim" style="margin-bottom:12px">' + ui.fmtBytes(record.size) + ' · ' + ui.esc(record.type || '—') + '</div>' +
      body +
      '<div class="modal-foot"><button class="btn ghost" data-act="close">' + ui.esc(t('common.close')) + '</button>' +
      '<button class="btn primary" data-act="dl">' + ui.icon('download') + ui.esc(t('common.download')) + '</button></div>';
    const modal = ui.openModal(html);
    modal.root.addEventListener('click', (e) => {
      const act = e.target.closest('[data-act]');
      if (!act) return;
      if (act.dataset.act === 'close') modal.close();
      if (act.dataset.act === 'dl') ui.download(record.name, record.blob, record.type);
    });
  }

  async function processImage(mode) {
    const sel = document.getElementById('imgSource');
    const out = document.getElementById('imgResult');
    const id = sel ? sel.value : '';
    if (!id) { ui.toast(t('files.empty'), 'warn'); return; }
    const record = files.find((f) => f.id === id);
    if (!record) return;
    const format = document.getElementById('imgFormat').value;
    const maxWidth = Math.max(64, Math.min(8000, Number(document.getElementById('imgWidth').value) || 1600));
    const quality = Number(document.getElementById('imgQuality').value) || 0.8;
    out.innerHTML = '<span class="spinner"></span> ' + ui.esc(t('common.inProgress'));
    try {
      const bitmap = await createImageBitmap(record.blob);
      const scale = Math.min(1, maxWidth / bitmap.width);
      const w = Math.max(1, Math.round(bitmap.width * scale));
      const h = Math.max(1, Math.round(bitmap.height * scale));
      const canvas = document.createElement('canvas');
      canvas.width = w; canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (format === 'image/jpeg') { ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, w, h); }
      ctx.drawImage(bitmap, 0, 0, w, h);
      const ext = format.split('/')[1].replace('jpeg', 'jpg');
      const blob = await new Promise((resolve) => canvas.toBlob(resolve, format, quality));
      if (!blob) throw new Error('The browser could not encode this image');
      const baseName = record.name.replace(/\.[^.]+$/, '');
      const name = baseName + (mode === 'compress' ? '-compressed' : '-converted') + '.' + ext;
      await HC.db.addFile({
        id: HC.db.uid('file'),
        name: name,
        type: format,
        size: blob.size,
        addedAt: Date.now(),
        folderId: record.folderId || null,
        blob: blob
      });
      out.innerHTML = '<div class="alert ok">' + ui.icon('check') + '<div>' + ui.esc(t('files.converted')) +
        '<div class="tiny">' + ui.esc(name) + ' · ' + ui.esc(t('files.resultSize')) + ': ' + ui.fmtBytes(blob.size) + '</div></div></div>';
      ui.toast(t('files.converted'), 'ok');
      await load();
    } catch (err) {
      out.innerHTML = '<div class="alert bad">' + ui.icon('alert') + '<div>' + ui.esc(err.message) + '</div></div>';
    }
  }

  function destroy() {
    mounted = false;
    revokeAll();
  }

  HC.sections.files = { render: render, destroy: destroy };
})(window.HC = window.HC || {});
