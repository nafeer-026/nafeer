/* NAFEER DIGITAL — Careers admin (talks to /api/admin/; session is an httpOnly cookie). */
(function () {
  'use strict';
  var API = '/api/admin/';
  var app = document.querySelector('[data-admin-app]');
  if (!app) return;
  var loginForm = app.querySelector('[data-admin-login]');
  var loginStatus = app.querySelector('[data-admin-login-status]');
  var dash = app.querySelector('[data-admin-dash]');
  var warn = app.querySelector('[data-admin-warn]');
  var seatsForm = app.querySelector('[data-admin-seats]');
  var tabs = app.querySelector('[data-admin-tabs]');
  var listEl = app.querySelector('[data-admin-list]');
  var detailEl = app.querySelector('[data-admin-detail]');
  var logoutBtn = document.querySelector('[data-admin-logout]');
  var state = { positions: [], current: null, selected: null };
  var params = new URLSearchParams(location.search);

  function el(tag, attrs, children) {
    var n = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) {
      if (k === 'text') n.textContent = attrs[k];
      else if (k === 'class') n.className = attrs[k];
      else if (k.slice(0, 2) === 'on') n.addEventListener(k.slice(2), attrs[k]);
      else if (attrs[k] !== false && attrs[k] != null) n.setAttribute(k, attrs[k] === true ? '' : attrs[k]);
    });
    (children || []).forEach(function (c) { if (c) n.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); });
    return n;
  }
  function api(action, opts) {
    opts = opts || {};
    var q = API + '?action=' + action + (opts.query ? '&' + opts.query : '');
    var init = { method: opts.body ? 'POST' : (opts.method || 'GET'), credentials: 'same-origin', headers: { Accept: 'application/json', 'X-Requested-With': 'fetch' } };
    if (opts.body) { init.headers['Content-Type'] = 'application/json'; init.body = JSON.stringify(opts.body); }
    return fetch(q, init).then(function (r) {
      return r.json().catch(function () { return { ok: false, error: 'server_error' }; }).then(function (j) { j.status = r.status; return j; });
    });
  }
  function fmtDate(iso) { try { return new Date(iso).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' }); } catch (e) { return iso; } }
  function fmtSize(b) { return b > 1048576 ? (b / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(b / 1024)) + ' KB'; }
  function errText(code) {
    return ({ wrong_password: 'Incorrect password.', rate_limited: 'Too many attempts. Please wait and try again.', not_configured: 'The admin is not configured yet. Set ADMIN_PASSWORD and ADMIN_SECRET (and connect a Blob store) in Vercel.', unauthorized: 'Your session expired. Please sign in again.' })[code] || 'Something went wrong (' + (code || 'error') + ').';
  }
  function showLogin(msg) {
    dash.hidden = true; loginForm.hidden = false; if (logoutBtn) logoutBtn.hidden = true;
    if (msg) { loginStatus.hidden = false; loginStatus.className = 'form-status is-error'; loginStatus.textContent = msg; }
    var pw = loginForm.querySelector('input[type=password]'); if (pw) pw.focus();
  }
  function guard(j) { if (j.status === 401) { showLogin(errText('unauthorized')); return false; } return true; }

  /* ---------- seats ---------- */
  function renderSeats(data) {
    state.positions = data.positions;
    seatsForm.textContent = '';
    data.positions.forEach(function (p) {
      var accepting = (data.accepting || []).filter(function (a) { return a.slug === p.slug; })[0];
      seatsForm.appendChild(el('div', { class: 'admin-seat-row' }, [
        el('div', { class: 'admin-seat-name' }, [el('strong', { text: p.title }), el('span', { class: 'admin-pill ' + (accepting && accepting.open ? 'is-open' : 'is-closed'), text: accepting && accepting.open ? 'Accepting applications' : 'Closed' })]),
        el('label', { class: 'admin-seat-field' }, ['Available seats', el('input', { type: 'number', min: '0', max: '999', step: '1', name: 'seats-' + p.slug, value: String(p.seats), required: true })]),
        el('label', { class: 'admin-switch' }, [el('input', { type: 'checkbox', name: 'open-' + p.slug, checked: p.open }), el('span', { text: 'Open for applications' })])
      ]));
    });
    var status = el('span', { class: 'admin-save-status', 'aria-live': 'polite' });
    seatsForm.appendChild(el('div', { class: 'admin-seat-actions' }, [el('button', { class: 'btn btn-primary btn-sm', type: 'submit', text: 'Save seats and status' }), status,
      el('span', { class: 'admin-muted', text: data.updatedAt ? 'Last saved ' + fmtDate(data.updatedAt) : 'Using defaults (5 seats each, open) until you save.' })]));
  }
  seatsForm.addEventListener('submit', function (e) {
    e.preventDefault();
    var body = { positions: {} };
    state.positions.forEach(function (p) {
      body.positions[p.slug] = { seats: parseInt(seatsForm.elements['seats-' + p.slug].value, 10), open: seatsForm.elements['open-' + p.slug].checked };
    });
    var status = seatsForm.querySelector('.admin-save-status');
    status.textContent = 'Saving…';
    api('config', { body: body }).then(function (j) {
      if (!guard(j)) return;
      if (!j.ok) { status.textContent = j.error === 'validation' ? 'Seats must be whole numbers from 0 to 999.' : errText(j.error); return; }
      renderSeats(j);
      seatsForm.querySelector('.admin-save-status').textContent = 'Saved. Public pages update within about a minute.';
    });
  });

  /* ---------- applications ---------- */
  function renderTabs() {
    tabs.textContent = '';
    state.positions.forEach(function (p) {
      tabs.appendChild(el('button', { type: 'button', role: 'tab', class: 'admin-tab', 'aria-selected': String(p.slug === state.current), text: p.title, onclick: function () { selectPosition(p.slug); } }));
    });
  }
  function selectPosition(slug, thenId) {
    state.current = slug; renderTabs();
    listEl.textContent = ''; listEl.appendChild(el('p', { class: 'admin-muted', text: 'Loading applications…' }));
    detailEl.textContent = ''; detailEl.appendChild(el('p', { class: 'admin-empty', text: 'Select an application to see the details.' }));
    api('list', { query: 'position=' + encodeURIComponent(slug) }).then(function (j) {
      if (!guard(j)) return;
      listEl.textContent = '';
      if (!j.ok) { listEl.appendChild(el('p', { class: 'form-status is-error', text: errText(j.error) })); return; }
      listEl.appendChild(el('p', { class: 'admin-count', text: j.total + (j.total === 1 ? ' application' : ' applications') + (j.total > j.applications.length ? ' (showing newest ' + j.applications.length + ')' : '') }));
      if (!j.applications.length) { listEl.appendChild(el('p', { class: 'admin-empty', text: 'No applications yet.' })); return; }
      var ul = el('ul', { class: 'admin-apps' });
      j.applications.forEach(function (a) {
        ul.appendChild(el('li', {}, [el('button', { type: 'button', class: 'admin-app-row', 'data-id': a.id, onclick: function () { openApp(slug, a.id); } }, [
          el('strong', { text: a.name }), el('span', { text: a.email }), el('small', { text: fmtDate(a.submittedAt) + (a.country ? ' · ' + a.country : '') + (a.lang === 'ar' ? ' · Arabic form' : '') })
        ])]));
      });
      listEl.appendChild(ul);
      if (thenId) openApp(slug, thenId);
    });
  }
  function fileUrl(slug, id, kind, inline) { return API + '?action=file&position=' + encodeURIComponent(slug) + '&id=' + encodeURIComponent(id) + '&kind=' + kind + (inline ? '&inline=1' : ''); }
  function openApp(slug, id) {
    listEl.querySelectorAll('.admin-app-row').forEach(function (b) { b.classList.toggle('is-active', b.getAttribute('data-id') === id); });
    detailEl.textContent = ''; detailEl.appendChild(el('p', { class: 'admin-muted', text: 'Loading…' }));
    api('app', { query: 'position=' + encodeURIComponent(slug) + '&id=' + encodeURIComponent(id) }).then(function (j) {
      if (!guard(j)) return;
      detailEl.textContent = '';
      if (!j.ok) { detailEl.appendChild(el('p', { class: 'form-status is-error', text: j.error === 'not_found' ? 'This application no longer exists.' : errText(j.error) })); return; }
      var a = j.application;
      var rows = [['Email', a.email, 'mailto:' + a.email], ['WhatsApp / phone', a.phone, 'https://wa.me/' + a.phone.replace(/\D/g, '')], ['Country', a.country], ['LinkedIn', a.linkedin, a.linkedin], ['Portfolio', a.portfolio, a.portfolio], ['Submitted', fmtDate(a.submittedAt)], ['Form language', a.lang === 'ar' ? 'Arabic' : 'English']];
      var dl = el('dl', { class: 'admin-dl' });
      rows.forEach(function (r) {
        if (!r[1]) return;
        dl.appendChild(el('dt', { text: r[0] }));
        dl.appendChild(el('dd', {}, [r[2] ? el('a', { href: r[2], target: '_blank', rel: 'noopener noreferrer', text: r[1] }) : document.createTextNode(r[1])]));
      });
      var files = el('div', { class: 'admin-files' });
      if (a.files.cv) files.appendChild(el('a', { class: 'btn btn-primary btn-sm', href: fileUrl(slug, a.id, 'cv'), text: 'Download CV (' + fmtSize(a.files.cv.size) + ')' }));
      if (a.files.photo) files.appendChild(el('a', { class: 'btn btn-outline btn-sm', href: fileUrl(slug, a.id, 'photo'), text: 'Download photo' }));
      var head = el('div', { class: 'admin-detail-head' }, [
        a.files.photo ? el('img', { class: 'admin-photo', src: fileUrl(slug, a.id, 'photo', true), alt: 'Photo of ' + a.name, width: '96', height: '96' }) : null,
        el('div', {}, [el('h3', { text: a.name }), el('p', { class: 'admin-muted', text: (state.positions.filter(function (p) { return p.slug === slug; })[0] || {}).title || slug })])
      ]);
      var del = el('button', { type: 'button', class: 'admin-delete', text: 'Delete application', onclick: function () {
        if (!confirm('Delete this application and its files permanently?')) return;
        api('delete', { body: { position: slug, id: a.id } }).then(function (r) { if (!guard(r)) return; if (r.ok) selectPosition(slug); else alert(errText(r.error)); });
      } });
      detailEl.appendChild(head);
      detailEl.appendChild(files);
      detailEl.appendChild(dl);
      detailEl.appendChild(el('h4', { text: 'Why they want to join' }));
      detailEl.appendChild(el('p', { class: 'admin-text', text: a.motivation }));
      if (a.comments) { detailEl.appendChild(el('h4', { text: 'Additional comments' })); detailEl.appendChild(el('p', { class: 'admin-text', text: a.comments })); }
      detailEl.appendChild(del);
      if (window.history && history.replaceState) history.replaceState(null, '', '?position=' + encodeURIComponent(slug) + '&id=' + encodeURIComponent(a.id));
    });
  }

  function loadDashboard() {
    loginForm.hidden = true; dash.hidden = false; if (logoutBtn) logoutBtn.hidden = false;
    warn.hidden = !warn.textContent;
    api('config').then(function (j) {
      if (!guard(j)) return;
      if (!j.ok) { warn.hidden = false; warn.textContent = errText(j.error); return; }
      renderSeats(j);
      var wanted = params.get('position');
      var first = j.positions.filter(function (p) { return p.slug === wanted; })[0] || j.positions[0];
      selectPosition(first.slug, wanted === first.slug ? params.get('id') : null);
    });
  }

  loginForm.addEventListener('submit', function (e) {
    e.preventDefault();
    loginStatus.hidden = true;
    var btn = loginForm.querySelector('button'); btn.disabled = true;
    api('login', { body: { password: loginForm.elements.password.value } }).then(function (j) {
      btn.disabled = false;
      if (j.ok) { loginForm.reset(); loadDashboard(); } else showLogin(errText(j.error));
    }).catch(function () { btn.disabled = false; showLogin('Network error.'); });
  });
  if (logoutBtn) logoutBtn.addEventListener('click', function () { api('logout', { body: {} }).then(function () { showLogin(); }); });

  api('me').then(function (j) {
    var problems = [];
    if (j.storage === false) problems.push('Blob storage is not connected (BLOB_READ_WRITE_TOKEN), so applications cannot be stored.');
    if (j.email === false) problems.push('Email notifications are off (RESEND_API_KEY / RECRUITMENT_EMAIL not set). New applications fall back to the Web3Forms inbox.');
    if (problems.length) warn.textContent = problems.join(' ');
    if (j.authenticated) loadDashboard(); else showLogin();
  }).catch(function () { showLogin('Could not reach the admin API.'); });
})();
