/* NAFEER DIGITAL Admin — core: API client, DOM helpers, layout, shared widgets. No dependencies. */
(function () {
  'use strict';
  var A = window.A = { pages: {}, state: { me: null } };

  /* ---------------- DOM ---------------- */
  function h(tag, attrs) {
    var el = document.createElement(tag);
    if (attrs) for (var k in attrs) {
      var v = attrs[k];
      if (v === undefined || v === null || v === false) continue;
      if (k === 'class') el.className = v;
      else if (k === 'text') el.textContent = v;
      else if (k === 'html') throw new Error('raw html not allowed');
      else if (k.slice(0, 2) === 'on' && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
      else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
      else if (v === true) el.setAttribute(k, '');
      else el.setAttribute(k, v);
    }
    for (var i = 2; i < arguments.length; i++) append(el, arguments[i]);
    return el;
  }
  function append(el, c) {
    if (c === undefined || c === null || c === false) return;
    if (Array.isArray(c)) { c.forEach(function (x) { append(el, x); }); return; }
    el.appendChild(c.nodeType ? c : document.createTextNode(String(c)));
  }
  A.h = h;
  A.clear = function (el) { while (el.firstChild) el.removeChild(el.firstChild); return el; };
  var SVGNS = 'http://www.w3.org/2000/svg';
  A.svg = function (tag, attrs) { var el = document.createElementNS(SVGNS, tag); for (var k in attrs || {}) el.setAttribute(k, attrs[k]); for (var i = 2; i < arguments.length; i++) if (arguments[i]) el.appendChild(arguments[i]); return el; };
  var ICONS = {
    dashboard: 'M4 13h6V4H4v9Zm0 7h6v-5H4v5Zm10 0h6v-9h-6v9Zm0-16v5h6V4h-6Z', applications: 'M8 4h8l4 4v12H4V4h4Zm0 0v4h8M8 12h8M8 16h5', vacancies: 'M4 8h16v11H4V8Zm5 0V5h6v3', pages: 'M5 4h10l4 4v12H5V4Zm9 0v5h5',
    services: 'M12 3l2.5 5 5.5.8-4 3.9.9 5.5L12 15.6 7.1 18.2l.9-5.5-4-3.9 5.5-.8L12 3Z', projects: 'M3 6h18v12H3V6Zm0 4h18', articles: 'M5 4h14v16H5V4Zm3 4h8M8 12h8M8 16h5', media: 'M4 5h16v14H4V5Zm3 10 3-4 3 3 2-2 3 3M9 9.5a1.5 1.5 0 1 0 0 .01',
    seo: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14Zm9 16-4-4', analytics: 'M5 20V10m7 10V4m7 16v-7', team: 'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Zm-6 9c0-3.3 2.7-6 6-6s6 2.7 6 6m1-9a3 3 0 1 0 0-6m2 15c0-2.5-1.3-4.6-3-5.6', roles: 'M12 3 19 6v5.5c0 4.4-3 8-7 9-4-1-7-4.6-7-9V6l7-3Z',
    activity: 'M3 12h4l3-8 4 16 3-8h4', settings: 'M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6Zm8 3-2-1 .5-2.2-1.6-1.6L14.7 8 13.5 6h-3L9.3 8l-2.2-.8-1.6 1.6L6 11l-2 1 2 1-.5 2.2 1.6 1.6 2.2-.8 1.2 2h3l1.2-2 2.2.8 1.6-1.6L18 13l2-1Z',
    publish: 'M12 16V4m0 0-5 5m5-5 5 5M4 20h16', leads: 'M4 6h16v12H4V6Zm0 1 8 6 8-6', achievements: 'M8 4h8v5a4 4 0 0 1-8 0V4Zm0 2H5v1a3 3 0 0 0 3 3m8-4h3v1a3 3 0 0 1-3 3m-4 3v4m-4 3h8m-6-3h4', account: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-8 9c0-4.4 3.6-8 8-8s8 3.6 8 8', menu: 'M4 7h16M4 12h16M4 17h16', ext: 'M14 4h6v6m0-6-9 9M18 14v6H4V6h6'
  };
  A.icon = function (name) { return A.svg('svg', { viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', 'stroke-width': '1.8', 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' }, A.svg('path', { d: ICONS[name] || ICONS.pages })); };

  /* ---------------- API ---------------- */
  function cookie(name) { var m = document.cookie.match(new RegExp('(?:^|; )' + name + '=([^;]*)')); return m ? decodeURIComponent(m[1]) : ''; }
  A.url = function (path, params) {
    var p = path.replace(/\/?(\?|$)/, '/$1');
    if (params) { var q = Object.keys(params).filter(function (k) { return params[k] !== '' && params[k] !== undefined && params[k] !== null; }).map(function (k) { return encodeURIComponent(k) + '=' + encodeURIComponent(params[k]); }).join('&'); if (q) p += (p.indexOf('?') > -1 ? '&' : '?') + q; }
    return p;
  };
  A.api = function (method, path, body, opts) {
    opts = opts || {};
    var headers = { Accept: 'application/json' };
    var init = { method: method, credentials: 'same-origin', headers: headers };
    if (method !== 'GET') headers['X-CSRF-Token'] = cookie('nd_csrf');
    if (body instanceof FormData) init.body = body;
    else if (body !== undefined) { headers['Content-Type'] = 'application/json'; init.body = JSON.stringify(body); }
    return fetch(A.url(path, opts.params), init).then(function (r) {
      var ct = r.headers.get('content-type') || '';
      var p = ct.indexOf('json') > -1 ? r.json() : r.text();
      return p.then(function (data) {
        if (r.ok) return data;
        var err = new Error((data && data.error) || ('Request failed (' + r.status + ')'));
        err.status = r.status; err.data = data;
        if (r.status === 401 && !opts.noRedirect) {
          var next = encodeURIComponent(location.pathname + location.search);
          location.href = '/admin/?' + (data && data.mfa_required ? 'mfa=1&' : '') + 'next=' + next;
        }
        throw err;
      });
    });
  };
  A.csrf = function () { return A.api('GET', '/api/auth/csrf'); };

  /* ---------------- feedback ---------------- */
  var toastBox;
  A.toast = function (msg, kind) {
    if (!toastBox) { toastBox = h('div', { class: 'toasts', role: 'status', 'aria-live': 'polite' }); document.body.appendChild(toastBox); }
    var t = h('div', { class: 'toast ' + (kind || '') }, msg);
    toastBox.appendChild(t);
    setTimeout(function () { t.remove(); }, kind === 'error' ? 7000 : 3500);
  };
  A.fail = function (e) { A.toast(e && e.message ? e.message : 'Something went wrong.', 'error'); };
  A.modal = function (o) {
    var prev = document.activeElement;
    var bg = h('div', { class: 'modal-bg', role: 'presentation' });
    var close = function () { bg.remove(); document.removeEventListener('keydown', esc); if (prev && prev.focus) prev.focus(); if (o.onClose) o.onClose(); };
    var esc = function (e) { if (e.key === 'Escape') close(); };
    var foot = h('div', { class: 'modal-f' });
    (o.actions || [{ label: 'Close' }]).forEach(function (a) {
      foot.appendChild(h('button', { type: 'button', class: 'btn ' + (a.kind || ''), onclick: function () { if (a.onClick) { var r = a.onClick(close); if (r === false) return; } else close(); } }, a.label));
    });
    var box = h('div', { class: 'modal' + (o.wide ? ' wide' : ''), role: 'dialog', 'aria-modal': 'true', 'aria-label': o.title },
      h('div', { class: 'modal-h' }, h('h2', null, o.title), h('button', { type: 'button', class: 'btn btn-ghost btn-sm', 'aria-label': 'Close', onclick: close }, '✕')),
      h('div', { class: 'modal-b' }, o.body), foot);
    bg.appendChild(box);
    bg.addEventListener('mousedown', function (e) { if (e.target === bg) close(); });
    document.addEventListener('keydown', esc);
    document.body.appendChild(bg);
    var f = box.querySelector('input,select,textarea,button.btn-primary'); if (f) f.focus();
    return { close: close, el: box };
  };
  A.confirm = function (o) {
    return new Promise(function (resolve) {
      var done = false;
      A.modal({ title: o.title || 'Are you sure?', body: h('p', null, o.text || ''), onClose: function () { if (!done) resolve(false); },
        actions: [{ label: 'Cancel' }, { label: o.ok || 'Confirm', kind: o.danger ? 'btn-danger solid' : 'btn-primary', onClick: function (close) { done = true; resolve(true); close(); } }] });
    });
  };
  A.busy = function (btn, promise) {
    if (!btn) return promise;
    var label = btn.textContent; btn.disabled = true; btn.textContent = 'Working…';
    return promise.then(function (x) { btn.disabled = false; btn.textContent = label; return x; }, function (e) { btn.disabled = false; btn.textContent = label; throw e; });
  };

  /* ---------------- formatting ---------------- */
  A.can = function (p) { var me = A.state.me; return !!(me && (me.user.is_super_admin || me.permissions.indexOf(p) > -1)); };
  A.canAny = function (list) { return list.some(A.can); };
  A.date = function (s) { if (!s) return '—'; var d = new Date(s); return isNaN(d) ? s : d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }); };
  A.dateTime = function (s) { if (!s) return '—'; var d = new Date(s); return isNaN(d) ? s : d.toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }); };
  A.label = function (s) { return String(s || '').replace(/_/g, ' ').replace(/^\w/, function (c) { return c.toUpperCase(); }); };
  A.badge = function (s) { return h('span', { class: 'badge b-' + s }, A.label(s)); };
  A.qs = function () { var o = {}; new URLSearchParams(location.search).forEach(function (v, k) { o[k] = v; }); return o; };
  A.setQs = function (o, replace) { var u = new URL(location.href); Object.keys(o).forEach(function (k) { if (o[k] === '' || o[k] === null || o[k] === undefined) u.searchParams.delete(k); else u.searchParams.set(k, o[k]); }); history[replace ? 'replaceState' : 'pushState']({}, '', u); };
  A.bytes = function (n) { return n > 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB'; };

  /* ---------------- form widgets ---------------- */
  A.input = function (value, attrs) { var el = h('input', Object.assign({ type: 'text' }, attrs || {})); el.value = value === undefined || value === null ? '' : value; return el; };
  A.textarea = function (value, attrs) { var el = h('textarea', attrs || {}); el.value = value || ''; return el; };
  A.select = function (options, value, attrs) {
    var el = h('select', attrs || {});
    options.forEach(function (o) { var opt = h('option', { value: o.value }, o.label); if (String(o.value) === String(value === undefined || value === null ? '' : value)) opt.selected = true; el.appendChild(opt); });
    return el;
  };
  A.field = function (label, control, hint) {
    var id = control.id || ('f' + Math.random().toString(36).slice(2, 9)); control.id = id;
    return h('div', { class: 'field' }, h('label', { class: 'lbl', for: id }, label), control, hint ? h('div', { class: 'hint' }, hint) : null);
  };
  A.bi = function (label, en, ar, hint) {
    ar.setAttribute && ar.setAttribute('dir', 'rtl');
    ar.classList && ar.classList.add('ar');
    var idE = 'f' + Math.random().toString(36).slice(2, 9); var idA = idE + 'a';
    if (en.tagName) en.id = en.id || idE; if (ar.tagName) ar.id = ar.id || idA;
    return h('div', { class: 'field' }, h('div', { class: 'bi' },
      h('div', null, h('label', { class: 'lbl', for: en.id }, label, h('span', { class: 'lang' }, 'EN')), en),
      h('div', null, h('label', { class: 'lbl', for: ar.id }, label, h('span', { class: 'lang' }, 'AR')), ar)), hint ? h('div', { class: 'hint' }, hint) : null);
  };
  A.check = function (label, checked, attrs) { var cb = h('input', Object.assign({ type: 'checkbox' }, attrs || {})); cb.checked = !!checked; return { el: h('label', { class: 'check' }, cb, label), input: cb }; };

  /* Generic structured editor: edits any JSON value (strings, lists, objects) and returns the same shape. */
  var KEY_LABELS = { t: 'Title', d: 'Description', q: 'Question', a: 'Answer', u: 'URL', i: 'Icon', alt: 'Image alt text', altMobile: 'Mobile screenshot alt text', seoTitle: 'Short SEO title', exampleNote: 'Example note', faqs: 'FAQs', refs: 'References' };
  function keyLabel(k) { if (KEY_LABELS[k]) return KEY_LABELS[k]; return String(k).replace(/^v5/, '').replace(/([a-z])([A-Z])/g, '$1 $2').replace(/_/g, ' ').replace(/^\w/, function (c) { return c.toUpperCase(); }); }
  function blankLike(v) { if (Array.isArray(v)) return v.length && typeof v[0] !== 'object' ? v.map(function () { return ''; }) : []; if (v && typeof v === 'object') { var o = {}; Object.keys(v).forEach(function (k) { o[k] = blankLike(v[k]); }); return o; } if (typeof v === 'number') return 0; if (typeof v === 'boolean') return false; return ''; }
  A.struct = function (value, opts) {
    opts = opts || {};
    var rtl = opts.rtl; var key = opts.key || '';
    if (value === null || value === undefined) value = '';
    if (typeof value === 'string') {
      var long = key === 'body' || value.length > 90 || value.indexOf('\n') > -1 || /^(d|a|text|lead|intro|note|answer|goal|summary|bio|privacy)$/i.test(key) || /(Lead|Intro|Desc|Text|Note)$/.test(key);
      var el = long ? A.textarea(value, { rows: key === 'body' ? 18 : 3, class: key === 'body' ? 'code' : null, dir: rtl ? 'rtl' : null }) : A.input(value, { dir: rtl ? 'rtl' : null });
      return { el: el, get: function () { return el.value; } };
    }
    if (typeof value === 'number') { var n = A.input(value, { type: 'number' }); return { el: n, get: function () { return Number(n.value) || 0; } }; }
    if (typeof value === 'boolean') { var c = A.check('Yes', value); return { el: c.el, get: function () { return c.input.checked; } }; }
    if (Array.isArray(value)) {
      var tpl = value.length ? blankLike(value[0]) : (opts.itemTemplate !== undefined ? opts.itemTemplate : '');
      var box = h('div', { class: 'list-ed' }); var items = [];
      var addBtn = h('button', { type: 'button', class: 'btn btn-sm' }, '+ Add');
      function render() { A.clear(box); items.forEach(function (it, i) {
        var tools = h('div', { class: 'tools' },
          h('button', { type: 'button', class: 'btn btn-sm btn-ghost', title: 'Move up', 'aria-label': 'Move up', disabled: i === 0 ? true : null, onclick: function () { items.splice(i - 1, 0, items.splice(i, 1)[0]); render(); } }, '↑'),
          h('button', { type: 'button', class: 'btn btn-sm btn-ghost', title: 'Move down', 'aria-label': 'Move down', disabled: i === items.length - 1 ? true : null, onclick: function () { items.splice(i + 1, 0, items.splice(i, 1)[0]); render(); } }, '↓'),
          h('button', { type: 'button', class: 'btn btn-sm btn-ghost', title: 'Remove', 'aria-label': 'Remove', onclick: function () { items.splice(i, 1); render(); } }, '✕'));
        box.appendChild(h('div', { class: 'row' }, h('div', { class: typeof tpl === 'object' ? 'obj' : '' }, it.el), tools));
      }); box.appendChild(h('div', null, addBtn)); }
      value.forEach(function (v) { items.push(A.struct(v, { rtl: rtl, key: key })); });
      addBtn.addEventListener('click', function () { items.push(A.struct(JSON.parse(JSON.stringify(tpl)), { rtl: rtl, key: key })); render(); });
      render();
      return { el: box, get: function () { return items.map(function (x) { return x.get(); }); } };
    }
    var wrap = h('div'); var parts = {};
    Object.keys(value).forEach(function (k) {
      if (k.charAt(0) === '_') return;
      var ed = A.struct(value[k], { rtl: rtl, key: k }); parts[k] = ed;
      var id = 's' + Math.random().toString(36).slice(2, 9); if (ed.el.tagName === 'INPUT' || ed.el.tagName === 'TEXTAREA') ed.el.id = id;
      wrap.appendChild(h('div', { class: 'field' }, h('label', { class: 'lbl', for: id }, keyLabel(k)), ed.el));
    });
    return { el: wrap, get: function () { var o = JSON.parse(JSON.stringify(value)); Object.keys(parts).forEach(function (k) { o[k] = parts[k].get(); }); return o; } };
  };
  /* Bilingual editor for two objects with the same keys (data_en / data_ar). Keys only in EN are shared values. */
  A.biStruct = function (en, ar, opts) {
    opts = opts || {}; en = en || {}; ar = ar || {};
    var wrap = h('div'); var edE = {}; var edA = {}; var shared = {};
    Object.keys(en).forEach(function (k) {
      if (k.charAt(0) === '_') { wrap.appendChild(h('div', { class: 'notice' }, String(en[k]))); return; }
      if ((opts.skip || []).indexOf(k) > -1) return;
      if (!(k in ar) && (opts.sharedKeys || []).concat(['featured', 'count', 'vacancy']).indexOf(k) > -1) {
        var s = (opts.custom && opts.custom[k]) ? opts.custom[k](en[k]) : A.struct(en[k], { key: k }); shared[k] = s;
        wrap.appendChild(h('div', { class: 'field' }, h('label', { class: 'lbl' }, keyLabel(k) + ' (both languages)'), s.el));
        return;
      }
      var e = A.struct(en[k], { key: k }); var a = A.struct(k in ar ? ar[k] : blankLike(en[k]), { key: k, rtl: true });
      edE[k] = e; edA[k] = a;
      wrap.appendChild(h('div', { class: 'field' }, h('div', { class: 'bi' },
        h('div', null, h('div', { class: 'lbl' }, keyLabel(k), h('span', { class: 'lang' }, 'EN')), e.el),
        h('div', { dir: 'rtl', class: 'ar' }, h('div', { class: 'lbl' }, keyLabel(k), h('span', { class: 'lang' }, 'AR')), a.el))));
    });
    return { el: wrap, get: function () {
      var oe = JSON.parse(JSON.stringify(en)); var oa = JSON.parse(JSON.stringify(ar));
      Object.keys(edE).forEach(function (k) { oe[k] = edE[k].get(); oa[k] = edA[k].get(); });
      Object.keys(shared).forEach(function (k) { oe[k] = shared[k].get(); });
      return { en: oe, ar: oa };
    } };
  };

  /* Pick one image from the media library. */
  A.mediaPicker = function (current, opts) {
    opts = opts || {};
    var state = { id: current ? current.id || current : null, url: current && current.url };
    var img = h('img', { alt: '', width: '72', height: '54' }); var name = h('span', { class: 'hint' });
    function show() { if (state.url) { img.src = state.url; img.style.display = ''; name.textContent = ''; } else { img.removeAttribute('src'); img.style.display = 'none'; name.textContent = state.id ? 'Selected' : (opts.emptyText || 'No image selected'); } }
    if (state.id && !state.url) A.api('GET', '/api/admin/media', undefined, { params: { per: 200 } }).then(function (r) { var m = r.items.find(function (x) { return x.id === state.id; }); if (m) { state.url = m.url; show(); } }).catch(function () {});
    var choose = h('button', { type: 'button', class: 'btn btn-sm', onclick: function () { A.openMediaLibrary(function (m) { state.id = m.id; state.url = m.url; show(); if (opts.onPick) opts.onPick(m); }); } }, 'Choose image');
    var remove = h('button', { type: 'button', class: 'btn btn-sm btn-ghost', onclick: function () { state.id = null; state.url = null; show(); } }, 'Remove');
    show();
    return { el: h('div', { class: 'pick' }, img, name, choose, remove), get: function () { return state.id; }, url: function () { return state.url; } };
  };
  A.openMediaLibrary = function (onPick) {
    var grid = h('div', { class: 'media-grid' }, h('div', { class: 'loading' }, 'Loading…'));
    var search = A.input('', { type: 'search', placeholder: 'Search images' });
    var file = h('input', { type: 'file', accept: 'image/jpeg,image/png,image/webp,image/gif' });
    var m = A.modal({ title: 'Media library', wide: true, body: h('div', null, h('div', { class: 'filters' }, search, A.can('media.upload') ? file : null), grid), actions: [{ label: 'Cancel' }] });
    function load() {
      A.api('GET', '/api/admin/media', undefined, { params: { type: 'image', q: search.value, per: 120 } }).then(function (r) {
        A.clear(grid);
        if (!r.items.length) grid.appendChild(h('div', { class: 'empty' }, 'No images yet. Upload one above.'));
        r.items.forEach(function (it) { grid.appendChild(h('button', { type: 'button', class: 'media-item', onclick: function () { onPick(it); m.close(); } }, h('div', { class: 'media-thumb' }, h('img', { src: it.url, alt: it.alt_en || '', loading: 'lazy' })), h('div', { class: 'media-meta' }, (it.width ? it.width + '×' + it.height + ' · ' : '') + (it.title || it.path)))); });
      }).catch(A.fail);
    }
    var t; search.addEventListener('input', function () { clearTimeout(t); t = setTimeout(load, 300); });
    file.addEventListener('change', function () {
      if (!file.files[0]) return;
      var fd = new FormData(); fd.append('file', file.files[0]); fd.append('folder', '/');
      A.api('POST', '/api/admin/media', fd).then(function (r) { A.toast('Uploaded.', 'ok'); onPick(r.item); m.close(); }).catch(A.fail);
    });
    load();
  };

  /* Table + pager */
  A.table = function (columns, rows, opts) {
    opts = opts || {};
    if (!rows.length) return h('div', { class: 'table-wrap' }, h('div', { class: 'empty' }, opts.empty || 'Nothing here yet.'));
    var tb = h('tbody');
    rows.forEach(function (r) {
      var tr = h('tr', { class: opts.onRow ? 'click' : null, tabindex: opts.onRow ? '0' : null });
      if (opts.onRow) { tr.addEventListener('click', function (e) { if (e.target.closest('button,a,input,select')) return; opts.onRow(r); }); tr.addEventListener('keydown', function (e) { if (e.key === 'Enter') opts.onRow(r); }); }
      columns.forEach(function (c) { tr.appendChild(h('td', null, c.render ? c.render(r) : (r[c.key] === null || r[c.key] === undefined ? '—' : String(r[c.key])))); });
      tb.appendChild(tr);
    });
    return h('div', { class: 'table-wrap' }, h('table', null, h('thead', null, h('tr', null, columns.map(function (c) { return h('th', { scope: 'col' }, c.label); }))), tb));
  };
  A.pager = function (total, page, per, onPage) {
    var pages = Math.max(1, Math.ceil(total / per));
    return h('div', { class: 'pager' }, h('span', null, total + ' total · page ' + page + ' of ' + pages),
      h('div', { class: 'btn-row' },
        h('button', { type: 'button', class: 'btn btn-sm', disabled: page <= 1 ? true : null, onclick: function () { onPage(page - 1); } }, '← Previous'),
        h('button', { type: 'button', class: 'btn btn-sm', disabled: page >= pages ? true : null, onclick: function () { onPage(page + 1); } }, 'Next →')));
  };

  /* Simple SVG charts (no external library) */
  A.lineChart = function (points, opts) {
    opts = opts || {}; var W = 640, H = opts.height || 180, P = 28;
    var max = Math.max(1, Math.max.apply(null, points.map(function (p) { return p.v; })));
    var sx = function (i) { return P + (i * (W - P * 2)) / Math.max(1, points.length - 1); };
    var sy = function (v) { return H - P - (v / max) * (H - P * 2); };
    var svg = A.svg('svg', { viewBox: '0 0 ' + W + ' ' + H, class: 'chart', role: 'img', 'aria-label': opts.label || 'Chart' });
    var g = A.svg('g', { class: 'grid' });
    [0, .5, 1].forEach(function (f) { var y = sy(max * f); g.appendChild(A.svg('line', { x1: P, x2: W - P, y1: y, y2: y })); var t = A.svg('text', { x: 2, y: y + 3 }); t.textContent = Math.round(max * f); g.appendChild(t); });
    svg.appendChild(g);
    if (points.length) {
      var d = points.map(function (p, i) { return (i ? 'L' : 'M') + sx(i).toFixed(1) + ' ' + sy(p.v).toFixed(1); }).join(' ');
      svg.appendChild(A.svg('path', { d: d + ' L' + sx(points.length - 1) + ' ' + (H - P) + ' L' + P + ' ' + (H - P) + ' Z', fill: 'rgba(198,154,53,.15)', stroke: 'none' }));
      svg.appendChild(A.svg('path', { d: d, fill: 'none', stroke: '#6a2a39', 'stroke-width': '2' }));
      [0, Math.floor(points.length / 2), points.length - 1].forEach(function (i) { var t = A.svg('text', { x: sx(i), y: H - 8, 'text-anchor': i === 0 ? 'start' : i === points.length - 1 ? 'end' : 'middle' }); t.textContent = points[i].label; svg.appendChild(t); });
    }
    return svg;
  };
  A.bars = function (rows, opts) {
    opts = opts || {}; var max = Math.max(1, Math.max.apply(null, rows.map(function (r) { return r.value; })));
    return h('div', { class: 'bars' }, rows.map(function (r) { return h('div', { class: 'bar' }, h('span', null, r.label), h('div', { class: 'track' }, h('div', { class: 'fill' + (opts.alt ? ' alt' : ''), style: { width: (r.value / max * 100) + '%' } })), h('strong', null, String(r.value))); }));
  };

  /* ---------------- layout ---------------- */
  var NAV = [
    { group: 'Overview' }, { key: 'dashboard', label: 'Dashboard', perms: ['dashboard.view'] },
    { group: 'Sales' }, { key: 'leads', label: 'Leads', perms: ['leads.view', 'leads.manage'] },
    { group: 'Recruitment' }, { key: 'applications', label: 'Applications', perms: ['applications.view', 'applications.view_assigned'] }, { key: 'vacancies', label: 'Vacancies', perms: ['vacancies.view'] },
    { group: 'Website' }, { key: 'pages', label: 'Pages', perms: ['pages.view', 'pages.edit'] }, { key: 'services', label: 'Services', perms: ['services.view'] }, { key: 'projects', label: 'Portfolio', perms: ['projects.view'] },
    { key: 'articles', label: 'Blog', perms: ['articles.view'] }, { key: 'media', label: 'Media', perms: ['media.view'] }, { key: 'seo', label: 'SEO', perms: ['seo.edit', 'seo.view'] },
    { key: 'publish', label: 'Publish', perms: ['pages.publish', 'services.publish', 'projects.publish', 'articles.publish', 'settings.edit'] },
    { group: 'Insights' }, { key: 'analytics', label: 'Analytics', perms: ['analytics.view', 'applications.view', 'seo.view'] }, { key: 'activity', label: 'Activity log', perms: ['logs.view'] },
    { group: 'Administration' }, { key: 'team', label: 'Team', perms: ['users.view', 'users.manage'] }, { key: 'achievements', label: 'Achievements', perms: ['dashboard.view', 'achievements.view', 'achievements.manage', 'users.view', 'users.manage'] }, { key: 'roles', label: 'Roles & permissions', perms: ['roles.manage', 'users.manage'] }, { key: 'settings', label: 'Website settings', perms: ['settings.edit', 'seo.edit', 'recruitment.interview'] },
    { key: 'account', label: 'My account', perms: [] }
  ];
  A.layout = function (page) {
    var me = A.state.me;
    var nav = h('nav', { class: 'nav', 'aria-label': 'Admin' });
    var pendingGroup = null;
    NAV.forEach(function (n) {
      if (n.group) { pendingGroup = n.group; return; }
      if (n.perms.length && !A.canAny(n.perms)) return;
      if (pendingGroup) { nav.appendChild(h('div', { class: 'nav-group' }, pendingGroup)); pendingGroup = null; }
      var link = h('a', { href: '/admin/' + n.key + '/', 'aria-current': n.key === page ? 'page' : null }, A.icon(n.key), n.label);
      nav.appendChild(link);
      if (n.key === 'leads') A.leadBadge = link;
    });
    var side = h('aside', { class: 'side', id: 'side' },
      h('a', { class: 'side-brand', href: '/admin/dashboard/' }, h('img', { src: '/assets/images/brand/nafeer-emblem.webp', alt: '', width: '34', height: '34' }), h('span', null, h('strong', null, 'NAFEER'), h('small', null, 'ADMIN'))),
      nav, h('div', { class: 'side-foot' }, h('a', { href: '/', target: '_blank', rel: 'noopener' }, 'View website ↗')));
    var initials = (me.user.full_name || me.user.email).split(/[\s@.]+/).slice(0, 2).map(function (x) { return x.charAt(0).toUpperCase(); }).join('');
    var content = h('main', { class: 'content', id: 'main', tabindex: '-1' });
    var top = h('header', { class: 'top' },
      h('button', { type: 'button', class: 'btn btn-sm menu-btn', 'aria-label': 'Open menu', 'aria-controls': 'side', onclick: function () { side.classList.toggle('open'); } }, A.icon('menu')),
      h('div', { class: 'grow' }),
      A.canAny(NAV.find(function (n) { return n.key === 'publish'; }).perms) ? h('button', { type: 'button', class: 'btn btn-brass btn-sm', onclick: function (e) { A.publishNow(e.currentTarget); } }, A.icon('publish'), 'Publish to website') : null,
      h('a', { class: 'user-chip', href: '/admin/account/', title: me.user.email }, h('span', { class: 'avatar' }, initials), h('span', { class: 'name' }, me.user.full_name || me.user.email)),
      h('button', { type: 'button', class: 'btn btn-sm', onclick: function () { A.api('POST', '/api/auth/logout', {}).finally(function () { location.href = '/admin/'; }); } }, 'Sign out'));
    side.addEventListener('click', function (e) { if (e.target.closest('a') && window.innerWidth < 860) side.classList.remove('open'); });
    document.addEventListener('click', function (e) { if (side.classList.contains('open') && !side.contains(e.target) && !e.target.closest('.menu-btn')) side.classList.remove('open'); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') side.classList.remove('open'); });
    if (A.leadBadge) A.refreshLeadBadge();
    var app = document.getElementById('app'); A.clear(app); app.className = '';
    app.appendChild(h('div', { class: 'shell' }, side, h('div', { class: 'main' }, top, content)));
    return content;
  };
  /* Number of New leads next to "Leads" in the menu. */
  A.refreshLeadBadge = function (n) {
    var link = A.leadBadge; if (!link) return;
    function show(k) { var b = link.querySelector('.nav-count'); if (!k) { if (b) b.remove(); return; } if (!b) { b = h('span', { class: 'nav-count' }); link.appendChild(b); } b.textContent = String(k); b.setAttribute('aria-label', k + ' new'); }
    if (typeof n === 'number') return show(n);
    A.api('GET', '/api/admin/leads', undefined, { params: { per: 1 }, noRedirect: true }).then(function (r) { show(r.counts.new || 0); }).catch(function () {});
  };
  A.head = function (title, sub, actions, crumb) {
    return h('div', { class: 'page-head' }, h('div', null, crumb ? h('div', { class: 'crumb' }, crumb) : null, h('h1', null, title), sub ? h('p', null, sub) : null), actions ? h('div', { class: 'btn-row' }, actions) : null);
  };
  A.publishNow = function (btn) {
    A.confirm({ title: 'Publish to website?', text: 'This rebuilds the public website from the published content in the admin. It takes about 1–2 minutes. Drafts and changes awaiting approval are not published.', ok: 'Publish now' }).then(function (ok) {
      if (!ok) return;
      A.busy(btn, A.api('POST', '/api/admin/publish', { reason: 'Published from admin' })).then(function (r) { A.toast(r.message, 'ok'); }).catch(A.fail);
    });
  };

  /* ---------------- boot ---------------- */
  var PUBLIC = { login: 1, 'accept-invite': 1, 'reset-password': 1 };
  document.addEventListener('DOMContentLoaded', function () {
    var page = document.body.getAttribute('data-page') || 'login';
    if (PUBLIC[page]) { A.pages[page](); return; }
    A.api('GET', '/api/auth/me').then(function (me) {
      A.state.me = me;
      if (me.mfa_pending) { location.href = '/admin/?mfa=1&next=' + encodeURIComponent(location.pathname); return; }
      var fn = A.pages[page];
      var content = A.layout(page);
      if (!fn) { content.appendChild(h('div', { class: 'notice error' }, 'Page not found.')); return; }
      try { fn(content); } catch (e) { console.error(e); content.appendChild(h('div', { class: 'notice error' }, 'This page failed to load.')); }
    }).catch(function (e) { if (e.status !== 401) { var app = document.getElementById('app'); A.clear(app).appendChild(h('div', { class: 'notice error' }, e.message)); } });
  });
})();
