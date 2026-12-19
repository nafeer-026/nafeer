/* NAFEER DIGITAL Admin — recruitment: applications and vacancies. */
(function () {
  'use strict';
  var A = window.A, h = A.h;
  var STATUSES = ['new', 'under_review', 'shortlisted', 'assessment', 'interview', 'hired', 'rejected'];
  var vacCache = null, teamCache = null;
  function vacancies() { if (!vacCache) vacCache = A.can('vacancies.view') ? A.api('GET', '/api/admin/vacancies').then(function (r) { return r.items; }).catch(function () { return []; }) : Promise.resolve([]); return vacCache; }
  function team() { if (!teamCache) teamCache = A.canAny(['users.view', 'users.manage']) ? A.api('GET', '/api/admin/users').then(function (r) { return r.users.filter(function (u) { return u.status !== 'suspended'; }); }).catch(function () { return []; }) : Promise.resolve([]); return teamCache; }

  /* ---------------- applications ---------------- */
  A.pages.applications = function (root) {
    var q = A.qs();
    if (q.id) return detail(root, q.id);
    var canAll = A.can('applications.view');
    root.appendChild(A.head('Applications', canAll ? 'Every application received through the careers page.' : 'Applications assigned to you.',
      A.can('applications.export') ? [h('button', { class: 'btn', type: 'button', onclick: exportCsv }, 'Export CSV')] : null));
    var f = {
      q: A.input(q.q || '', { type: 'search', placeholder: 'Search name, email, position, country', 'aria-label': 'Search' }),
      status: A.select([{ value: '', label: 'All statuses' }].concat(STATUSES.map(function (s) { return { value: s, label: A.label(s) }; })), q.status, { 'aria-label': 'Status' }),
      vacancy: A.select([{ value: '', label: 'All vacancies' }], q.vacancy, { 'aria-label': 'Vacancy' }),
      assigned: A.select([{ value: '', label: 'Anyone' }, { value: 'me', label: 'Assigned to me' }].concat(canAll ? [{ value: 'none', label: 'Unassigned' }] : []), q.assigned, { 'aria-label': 'Assigned' }),
      from: A.input(q.from || '', { type: 'date', 'aria-label': 'From date' }), to: A.input(q.to || '', { type: 'date', 'aria-label': 'To date' }),
      archived: A.select([{ value: '', label: 'Active' }, { value: '1', label: 'Archived' }, { value: 'all', label: 'Active + archived' }], q.archived, { 'aria-label': 'Archived' })
    };
    vacancies().then(function (list) { list.forEach(function (v) { var o = h('option', { value: v.id }, v.title_en); if (v.id === q.vacancy) o.selected = true; f.vacancy.appendChild(o); }); });
    root.appendChild(A.upcomingPanel({ hideEmpty: true }));
    root.appendChild(h('div', { class: 'filters' }, f.q, f.status, f.vacancy, f.assigned, f.from, f.to, f.archived));
    var list = h('div'); root.appendChild(list);
    var page = Number(q.page || 1);
    function params() { return { q: f.q.value, status: f.status.value, vacancy: f.vacancy.value, assigned: f.assigned.value, from: f.from.value, to: f.to.value, archived: f.archived.value }; }
    function load() {
      A.clear(list).appendChild(h('div', { class: 'loading' }, h('span', { class: 'spinner' }), ' Loading…'));
      var p = Object.assign(params(), { page: page, per: 25 });
      A.setQs(Object.assign(params(), { page: page > 1 ? page : '' }), true);
      A.api('GET', '/api/admin/applications', undefined, { params: p }).then(function (r) {
        A.clear(list);
        list.appendChild(A.table([
          { label: 'Applicant', render: function (x) { return h('div', { class: 'who' }, A.avatar(x.photo_url, x.full_name, 'sm'), h('div', null, h('strong', null, x.full_name), h('div', { class: 'hint' }, x.email))); } },
          { label: 'Position', render: function (x) { return h('div', null, x.position_label || '—', h('div', { class: 'hint' }, x.vacancy_title || '')); } },
          { label: 'Country', key: 'country' },
          { label: 'Status', render: function (x) { return A.badge(x.status); } },
          { label: 'Assigned', render: function (x) { return x.assigned_name || x.assigned_email || '—'; } },
          { label: 'Files', render: function (x) { return [x.has_cv ? 'CV' : null, x.has_letter ? 'Letter' : null, x.has_photo ? 'Photo' : null].filter(Boolean).join(' · ') || '—'; } },
          { label: 'Received', render: function (x) { return A.date(x.created_at); } }
        ], r.items, { onRow: function (x) { location.href = '/admin/applications/?id=' + x.id; }, empty: 'No applications match these filters.' }));
        list.appendChild(A.pager(r.total, r.page, r.per, function (p2) { page = p2; load(); }));
      }).catch(function (e) { A.clear(list).appendChild(h('div', { class: 'notice error' }, e.message)); });
    }
    var t; f.q.addEventListener('input', function () { clearTimeout(t); t = setTimeout(function () { page = 1; load(); }, 350); });
    [f.status, f.vacancy, f.assigned, f.from, f.to, f.archived].forEach(function (el) { el.addEventListener('change', function () { page = 1; load(); }); });
    function exportCsv() { location.href = A.url('/api/admin/applications/export', params()); }
    load();
  };

  /* ---------------- files: fetched as blobs, shown inline, downloaded without new tabs ---------------- */
  function fetchFile(id, kind, download) {
    return fetch(A.url('/api/admin/applications/' + id + '/file/' + kind, { download: download ? '1' : '' }), { credentials: 'same-origin' }).then(function (r) {
      if (r.ok) return r.blob().then(function (b) { var cd = r.headers.get('content-disposition') || ''; var m = cd.match(/filename="([^"]+)"/); return { blob: b, name: m ? m[1] : kind }; });
      return r.json().catch(function () { return {}; }).then(function (j) { var e = new Error(j.error || 'Could not open the file (' + r.status + ').'); e.status = r.status; throw e; });
    });
  }
  function saveBlob(f) {
    var url = URL.createObjectURL(f.blob);
    var a = h('a', { href: url, download: f.name, style: { display: 'none' } }); document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(url); a.remove(); }, 4000);
  }
  A.downloadFile = function (id, kind, btn) { return A.busy(btn, fetchFile(id, kind, true)).then(saveBlob).catch(A.fail); };
  function viewer(id, kind, ext, box) {
    A.clear(box).appendChild(h('div', { class: 'loading' }, h('span', { class: 'spinner' }), ' Opening…'));
    return fetchFile(id, kind, false).then(function (f) {
      A.clear(box);
      if (ext === 'pdf') {
        var url = URL.createObjectURL(new Blob([f.blob], { type: 'application/pdf' }));
        box.appendChild(h('iframe', { class: 'doc-frame', src: url, title: kind === 'cv' ? 'CV' : 'Motivation letter' }));
      } else if (/^(jpg|jpeg|png|webp)$/.test(ext)) {
        box.appendChild(h('img', { class: 'doc-img', src: URL.createObjectURL(f.blob), alt: '' }));
      } else {
        box.appendChild(h('div', { class: 'notice' }, 'Word files cannot be shown inside the browser. Use Download to open it in Word or Google Docs.'));
      }
    }).catch(function (e) { A.clear(box).appendChild(h('div', { class: 'notice error' }, e.message)); });
  }
  function initials(name) { return String(name || '?').split(/\s+/).filter(Boolean).slice(0, 2).map(function (x) { return x.charAt(0).toUpperCase(); }).join(''); }
  A.avatar = function (url, name, size) {
    var cls = 'ph ph-' + (size || 'sm');
    if (url) { var img = h('img', { class: cls, src: url, alt: '', loading: 'lazy' }); img.addEventListener('error', function () { img.replaceWith(h('span', { class: cls + ' ph-i' }, initials(name))); }); return img; }
    return h('span', { class: cls + ' ph-i', 'aria-hidden': 'true' }, initials(name));
  };

  /* ---------------- interviews / assessments: shared bits ---------------- */
  var TZ_LABEL = { 'Asia/Kuala_Lumpur': 'Malaysia time' };
  function when(x) { return A.date(x.date) + ', ' + x.time + ' (' + (TZ_LABEL[x.tz] || x.tz) + ') · ' + x.duration + ' min'; }
  function joinBtn(x) { return x.meet_link ? h('a', { class: 'btn btn-sm btn-primary', href: x.meet_link, target: '_blank', rel: 'noopener noreferrer' }, 'Join Meet') : null; }
  A.upcomingPanel = function (opts) {
    opts = opts || {};
    var box = h('div', null, h('div', { class: 'loading' }, 'Loading…'));
    var el = h('section', { class: 'panel' }, h('div', { class: 'panel-head' }, h('h2', null, 'Upcoming interviews')), box);
    A.api('GET', '/api/admin/recruitment/upcoming').then(function (r) {
      A.clear(box);
      if (!r.interviews.length && !r.assessments.length) { if (opts.hideEmpty) el.style.display = 'none'; else box.appendChild(h('div', { class: 'empty' }, 'No interviews scheduled. Open an application and use “Invite to interview”.')); return; }
      if (r.interviews.length) box.appendChild(A.table([
        { label: 'When', render: function (x) { return h('div', null, h('strong', null, A.date(x.date) + ', ' + x.time), h('div', { class: 'hint' }, (TZ_LABEL[x.tz] || x.tz) + ' · ' + x.duration + ' min')); } },
        { label: 'Applicant', render: function (x) { return h('a', { href: '/admin/applications/?id=' + x.application_id }, x.applicant.name || x.applicant.email); } },
        { label: 'Position', key: 'position' },
        { label: '', render: joinBtn }
      ], r.interviews));
      if (r.assessments.length) {
        box.appendChild(h('h3', { style: { marginTop: '1rem' } }, 'Assessments awaiting work'));
        box.appendChild(A.table([
          { label: 'Deadline', render: function (x) { return A.date(x.deadline_date) + ', ' + x.deadline_time + ' (' + (TZ_LABEL[x.tz] || x.tz) + ')'; } },
          { label: 'Applicant', render: function (x) { return h('a', { href: '/admin/applications/?id=' + x.application_id }, x.applicant.name || x.applicant.email); } },
          { label: 'Type', key: 'type_label' }, { label: 'Position', key: 'position' }
        ], r.assessments));
      }
    }).catch(function (e) { if (opts.hideEmpty) el.style.display = 'none'; else A.clear(box).appendChild(h('div', { class: 'notice error' }, e.message)); });
    return el;
  };
  function googleGate(rc) {
    if (rc.google.connected) return null;
    var canConnect = A.can('settings.edit');
    return h('div', { class: 'notice warn' }, h('strong', null, rc.google.needs_reconnect ? 'Reconnect Google. ' : 'Connect Google first. '),
      rc.google.needs_reconnect ? 'The saved Google connection stopped working (Google ends test-mode connections after 7 days). ' : 'Interview invitations and assessment emails are sent from the company Google account, and Google Meet links come from its calendar. ',
      canConnect ? h('a', { href: '/admin/settings/#set-integrations' }, 'Open Website settings → Integrations') : 'Ask an administrator to connect it in Website settings → Integrations.');
  }
  /* Modal with parameters on top and the auto-written email (editable) below. */
  function emailModal(o) {
    var subject = A.input('', { maxlength: '200', 'aria-label': 'Email subject' });
    var text = A.textarea('', { rows: 14, 'aria-label': 'Email text' });
    var note = h('div', { class: 'hint' });
    var edited = false;
    subject.addEventListener('input', function () { edited = true; }); text.addEventListener('input', function () { edited = true; });
    var status = h('div', { class: 'hint' });
    function redraft(force) {
      if (edited && !force) { status.textContent = 'You edited the email. Use “Rewrite email” to start again from the template.'; return; }
      var p = o.params(true); if (!p) { status.textContent = o.waitText || 'Fill in the details above to write the email.'; return; }
      status.textContent = 'Writing…';
      A.api('POST', o.draftUrl, p).then(function (d) {
        subject.value = d.subject; text.value = d.body; edited = false;
        text.setAttribute('dir', d.lang === 'ar' ? 'rtl' : 'ltr'); subject.setAttribute('dir', d.lang === 'ar' ? 'rtl' : 'ltr');
        status.textContent = 'To: ' + (d.to.name ? d.to.name + ' <' + d.to.email + '>' : d.to.email); note.textContent = d.note || '';
      }).catch(function (e) { status.textContent = e.message; });
    }
    var gate = googleGate(o.rc);
    var body = h('div', null, gate, o.fields,
      h('div', { class: 'panel-head', style: { marginTop: '1rem' } }, h('h3', { style: { margin: 0 } }, 'Email to the applicant'), h('button', { type: 'button', class: 'btn btn-sm', onclick: function () { redraft(true); } }, 'Rewrite email')),
      status, A.field('Subject', subject), A.field('Text', text, 'Written automatically from Website settings → Email templates. Edit anything before sending.'), note, o.extra || null);
    o.watch.forEach(function (el) { el.addEventListener('change', function () { redraft(false); }); });
    var m = A.modal({ title: o.title, wide: true, body: body, actions: [{ label: 'Cancel' }, { label: o.sendLabel, kind: 'btn-primary', onClick: function (close) {
      var p = o.params(); if (!p) return false;
      if (!o.rc.google.connected) { A.toast('Connect Google first (Website settings → Integrations).', 'error'); return false; }
      var btn = m.el.querySelector('.modal-f .btn-primary');
      A.busy(btn, A.api('POST', o.sendUrl, Object.assign(p, { subject: subject.value, body: text.value }))).then(function (r) { close(); o.done(r); }).catch(A.fail);
      return false;
    } }] });
    redraft(true);
    return m;
  }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function dayIn(n) { var d = new Date(Date.now() + n * 864e5); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function tzSelect(rc) { return A.select(rc.timezones.map(function (t) { return { value: t.id, label: t.label + ' (' + t.id + ')' }; }), rc.default_tz); }
  function langSelect(rc) { return A.select([{ value: 'en', label: 'English' }, { value: 'ar', label: 'Arabic (العربية)' }], rc.lang); }

  function inviteModal(a, rc, reload) {
    var F = { date: A.input(dayIn(2), { type: 'date' }), time: A.input('10:00', { type: 'time', step: '300' }), tz: tzSelect(rc),
      duration: A.select([15, 20, 30, 45, 60, 90].map(function (n) { return { value: n, label: n + ' minutes' }; }), 30), lang: langSelect(rc) };
    var notify = A.check('Send the invitation email now (from the connected Google account)', true);
    emailModal({ rc: rc, title: 'Invite to interview', sendLabel: 'Create Meet & send', draftUrl: '/api/admin/applications/' + a.id + '/interviews/draft', sendUrl: '/api/admin/applications/' + a.id + '/interviews',
      fields: h('div', null, h('div', { class: 'grid-3' }, A.field('Date', F.date), A.field('Time', F.time), A.field('Time zone', F.tz)), h('div', { class: 'grid-3' }, A.field('Duration', F.duration), A.field('Email language', F.lang), h('div'))),
      extra: h('div', { class: 'field' }, notify.el, h('div', { class: 'hint' }, 'A Google Calendar event with a Google Meet link is created in the connected account. The applicant gets only this email (no Google calendar invitation).')),
      watch: [F.date, F.time, F.tz, F.duration, F.lang],
      params: function (quiet) { if (!F.date.value || !F.time.value) { if (!quiet) A.toast('Choose a date and time.', 'error'); return null; } return { date: F.date.value, time: F.time.value, tz: F.tz.value, duration: Number(F.duration.value), lang: F.lang.value, send_email: notify.input.checked }; },
      done: function (r) { A.toast(r.interview.email ? 'Interview scheduled and invitation sent.' : 'Interview scheduled (no email sent).', 'ok'); reload(); } });
  }
  function assessmentModal(a, rc, reload) {
    var F = { type: A.select(rc.assessment_types.map(function (t) { return { value: t.id, label: t.label }; }), 'written'), other: A.input('', { maxlength: '80', placeholder: 'e.g. Market research' }),
      task: A.textarea('', { rows: 5, placeholder: 'Describe exactly what the applicant should do and send back.' }), date: A.input(dayIn(5), { type: 'date' }), time: A.input('23:59', { type: 'time' }), tz: tzSelect(rc), lang: langSelect(rc) };
    var otherField = A.field('Type name', F.other); otherField.style.display = 'none';
    F.type.addEventListener('change', function () { otherField.style.display = F.type.value === 'other' ? '' : 'none'; });
    var t; F.task.addEventListener('input', function () { clearTimeout(t); t = setTimeout(function () { F.task.dispatchEvent(new Event('change')); }, 600); });
    emailModal({ rc: rc, title: 'Send assessment', sendLabel: 'Send assessment', draftUrl: '/api/admin/applications/' + a.id + '/assessments/draft', sendUrl: '/api/admin/applications/' + a.id + '/assessments',
      fields: h('div', null, h('div', { class: 'grid-3' }, A.field('Assessment type', F.type), otherField, A.field('Email language', F.lang)), A.field('Task', F.task),
        h('div', { class: 'grid-3' }, A.field('Deadline date', F.date), A.field('Deadline time', F.time), A.field('Time zone', F.tz))),
      watch: [F.type, F.other, F.task, F.date, F.time, F.tz, F.lang],
      waitText: 'Describe the task above and the email is written for you.',
      params: function (quiet) { if (!F.task.value.trim()) { if (!quiet) A.toast('Describe the task first.', 'error'); return null; } return { type: F.type.value, type_other: F.other.value, task: F.task.value, deadline_date: F.date.value, deadline_time: F.time.value, tz: F.tz.value, lang: F.lang.value }; },
      done: function () { A.toast('Assessment sent. Status set to Assessment.', 'ok'); reload(); } });
  }
  /* Rejection or acceptance / offer: auto-written polite email (EN/AR), editable, then status Rejected / Hired. */
  var DECISION = {
    rejection: { title: 'Send rejection', send: 'Send rejection', status: 'Rejected', check: 'Set the status to Rejected after sending', done: 'Rejection sent. Status set to Rejected.' },
    acceptance: { title: 'Send acceptance / offer', send: 'Send offer', status: 'Hired', check: 'Set the status to Hired after sending', done: 'Offer sent. Status set to Hired.' }
  };
  function decisionModal(a, rc, kind, reload) {
    var D = DECISION[kind];
    var F = { lang: langSelect(rc) };
    var setSt = A.check(D.check, true);
    emailModal({ rc: rc, title: D.title, sendLabel: D.send, draftUrl: '/api/admin/applications/' + a.id + '/decision/draft', sendUrl: '/api/admin/applications/' + a.id + '/decision',
      fields: h('div', null, h('div', { class: 'grid-3' }, A.field('Email language', F.lang), h('div'), h('div'))),
      extra: h('div', { class: 'field' }, setSt.el, h('div', { class: 'hint' }, 'Written from Website settings → Email templates (' + (kind === 'rejection' ? 'Rejection' : 'Acceptance / offer') + '). It is sent from the connected Google account and recorded in the activity log.')),
      watch: [F.lang],
      params: function () { return { kind: kind, lang: F.lang.value, set_status: setSt.input.checked }; },
      done: function (r) { A.toast(r.status ? D.done : 'Email sent.', 'ok'); reload(); } });
  }
  var EMAIL_KIND = { rejection: 'Rejection email', acceptance: 'Acceptance / offer email' };
  /* "We received your application" email: shown on the application page. */
  function receiptLine(a, canSend, reload) {
    var r = a.answers && a.answers.receipt_email;
    if (!r) return h('span', { class: 'hint' }, 'Not recorded (application received before automatic emails)');
    if (r.status === 'sent') return h('span', null, 'Sent ' + A.dateTime(r.at) + (r.from ? ' from ' + r.from : ''));
    return h('span', null, h('span', { class: 'badge b-rejected' }, r.status === 'off' ? 'Not sent (switched off)' : 'Receipt email not sent'), ' ', h('span', { class: 'hint' }, r.reason || ''),
      canSend ? h('button', { type: 'button', class: 'btn btn-sm', style: { marginLeft: '.4rem' }, onclick: function (e) { A.busy(e.currentTarget, A.api('POST', '/api/admin/applications/' + a.id + '/receipt', {})).then(function () { A.toast('Receipt email sent.', 'ok'); reload(); }).catch(A.fail); } }, 'Send receipt now') : null);
  }
  function notesEditor(x, url, done) {
    var ta = A.textarea(x.notes || '', { rows: 4 });
    A.modal({ title: 'Notes', body: A.field('Internal notes (not sent to the applicant)', ta), actions: [{ label: 'Cancel' }, { label: 'Save', kind: 'btn-primary', onClick: function (close) { A.api('PATCH', url, { notes: ta.value }).then(function () { close(); A.toast('Saved.', 'ok'); done(); }).catch(A.fail); return false; } }] });
  }
  function recruitmentPanel(a, d, reload) {
    var box = h('div', null, h('div', { class: 'loading' }, 'Loading…'));
    var panel = h('section', { class: 'panel', id: 'interviews' }, h('h2', null, 'Interviews, assessments & emails'), box);
    var rcP = A.api('GET', '/api/admin/applications/' + a.id + '/recruitment');
    rcP.then(function (rc) {
      A.clear(box);
      var canSend = rc.can_send;
      if (canSend && !rc.google.connected) box.appendChild(googleGate(rc));
      if (!rc.interviews.length && !rc.assessments.length && !(rc.emails || []).length) box.appendChild(h('p', { class: 'hint' }, 'None yet.' + (canSend ? ' Use “Invite to interview” or “Send assessment” at the top of the page.' : '')));
      (rc.emails || []).forEach(function (x) {
        box.appendChild(h('div', { class: 'rec-item' },
          h('div', { class: 'rec-top' }, h('strong', null, EMAIL_KIND[x.kind] || 'Email'), A.badge(x.kind === 'rejection' ? 'rejected' : 'hired'), h('span', { class: 'hint' }, 'Sent ' + A.dateTime(x.email.sent_at) + ' from ' + x.email.from + (x.created_by ? ' by ' + (x.created_by.name || x.created_by.email) : ''))),
          h('div', { class: 'btn-row' }, h('button', { type: 'button', class: 'btn btn-sm btn-ghost', onclick: function () { A.modal({ title: x.email.subject, wide: true, body: h('pre', { class: 'mail-view', dir: x.lang === 'ar' ? 'rtl' : 'ltr' }, x.email.body) }); } }, 'View email'))));
      });
      rc.interviews.forEach(function (x) {
        var url = '/api/admin/interviews/' + x.id;
        var set = function (st) { return function (e) { A.busy(e.currentTarget, A.api('PATCH', url, { status: st })).then(function () { A.toast('Saved.', 'ok'); reload(); }).catch(A.fail); }; };
        box.appendChild(h('div', { class: 'rec-item' },
          h('div', { class: 'rec-top' }, h('strong', null, 'Interview'), A.badge(x.status), h('span', { class: 'hint' }, when(x))),
          x.email ? h('div', { class: 'hint' }, 'Invitation sent ' + A.dateTime(x.email.sent_at) + ' from ' + x.email.from + (x.created_by ? ' by ' + (x.created_by.name || x.created_by.email) : '')) : h('div', { class: 'hint' }, 'No email was sent for this interview.'),
          x.notes ? h('div', { class: 'note-item' }, h('div', { style: { whiteSpace: 'pre-wrap' } }, x.notes)) : null,
          h('div', { class: 'btn-row' },
            x.status === 'scheduled' ? joinBtn(x) : null,
            x.email ? h('button', { type: 'button', class: 'btn btn-sm btn-ghost', onclick: function () { A.modal({ title: x.email.subject, wide: true, body: h('pre', { class: 'mail-view', dir: x.lang === 'ar' ? 'rtl' : 'ltr' }, x.email.body) }); } }, 'View email') : null,
            canSend && x.status !== 'cancelled' ? [
              x.status !== 'completed' ? h('button', { type: 'button', class: 'btn btn-sm', onclick: set('completed') }, 'Mark completed') : null,
              x.status !== 'no_show' ? h('button', { type: 'button', class: 'btn btn-sm', onclick: set('no_show') }, 'No-show') : null,
              x.status !== 'scheduled' ? h('button', { type: 'button', class: 'btn btn-sm', onclick: set('scheduled') }, 'Back to scheduled') : null,
              h('button', { type: 'button', class: 'btn btn-sm', onclick: function () { notesEditor(x, url, reload); } }, 'Notes'),
              x.status === 'scheduled' ? h('button', { type: 'button', class: 'btn btn-sm btn-danger', onclick: function (e) { var b = e.currentTarget; A.confirm({ title: 'Cancel this interview?', text: 'The Google Calendar event and its Meet link are deleted. No email is sent to the applicant; tell them yourself if needed.', ok: 'Cancel interview', danger: true }).then(function (ok) { if (ok) A.busy(b, A.api('POST', url + '/cancel', {})).then(function () { A.toast('Interview cancelled.', 'ok'); reload(); }).catch(A.fail); }); } }, 'Cancel interview') : null
            ] : null)));
      });
      rc.assessments.forEach(function (x) {
        var url = '/api/admin/assessments/' + x.id;
        var set = function (st) { return function (e) { A.busy(e.currentTarget, A.api('PATCH', url, { status: st })).then(function () { A.toast('Saved.', 'ok'); reload(); }).catch(A.fail); }; };
        box.appendChild(h('div', { class: 'rec-item' },
          h('div', { class: 'rec-top' }, h('strong', null, 'Assessment · ' + x.type_label), A.badge(x.status), h('span', { class: 'hint' }, 'Deadline ' + A.date(x.deadline_date) + ', ' + x.deadline_time + ' (' + (TZ_LABEL[x.tz] || x.tz) + ')')),
          h('div', { style: { whiteSpace: 'pre-wrap' }, dir: 'auto' }, x.task),
          h('div', { class: 'hint' }, 'Sent ' + A.dateTime(x.email.sent_at) + ' from ' + x.email.from),
          x.notes ? h('div', { class: 'note-item' }, h('div', { style: { whiteSpace: 'pre-wrap' } }, x.notes)) : null,
          h('div', { class: 'btn-row' },
            h('button', { type: 'button', class: 'btn btn-sm btn-ghost', onclick: function () { A.modal({ title: x.email.subject, wide: true, body: h('pre', { class: 'mail-view', dir: x.lang === 'ar' ? 'rtl' : 'ltr' }, x.email.body) }); } }, 'View email'),
            canSend ? ['submitted', 'passed', 'failed'].filter(function (s) { return s !== x.status; }).map(function (s) { return h('button', { type: 'button', class: 'btn btn-sm', onclick: set(s) }, s === 'submitted' ? 'Work received' : A.label(s)); }) : null,
            canSend ? h('button', { type: 'button', class: 'btn btn-sm', onclick: function () { notesEditor(x, url, reload); } }, 'Notes') : null)));
      });
    }).catch(function (e) { A.clear(box).appendChild(h('div', { class: 'notice error' }, e.message)); });
    return { el: panel, rc: rcP };
  }

  function detail(root, id) {
    root.appendChild(h('div', { class: 'loading' }, h('span', { class: 'spinner' }), ' Loading…'));
    function reload() { A.clear(root); detail(root, id); }
    A.api('GET', '/api/admin/applications/' + id).then(function (d) {
      A.clear(root);
      var a = d.application; var ap = a.applicants || {};
      var rec = recruitmentPanel(a, d, reload);
      var actions = [];
      if (d.can_interview) {
        actions.push(h('button', { class: 'btn btn-primary', type: 'button', onclick: function (e) { A.busy(e.currentTarget, rec.rc).then(function (rc) { inviteModal(a, rc, reload); }).catch(A.fail); } }, 'Invite to interview'));
        actions.push(h('button', { class: 'btn', type: 'button', onclick: function (e) { A.busy(e.currentTarget, rec.rc).then(function (rc) { assessmentModal(a, rc, reload); }).catch(A.fail); } }, 'Send assessment'));
        actions.push(h('button', { class: 'btn', type: 'button', onclick: function (e) { A.busy(e.currentTarget, rec.rc).then(function (rc) { decisionModal(a, rc, 'acceptance', reload); }).catch(A.fail); } }, 'Send offer'));
        actions.push(h('button', { class: 'btn btn-danger', type: 'button', onclick: function (e) { A.busy(e.currentTarget, rec.rc).then(function (rc) { decisionModal(a, rc, 'rejection', reload); }).catch(A.fail); } }, 'Send rejection'));
      }
      root.appendChild(h('div', { class: 'crumb' }, h('a', { href: '/admin/applications/' }, '← All applications')));
      root.appendChild(h('div', { class: 'cand-head panel' },
        A.avatar(a.photo_url, ap.full_name, 'lg'),
        h('div', { class: 'cand-main' }, h('h1', null, ap.full_name), h('div', { class: 'cand-sub' }, (a.vacancies ? a.vacancies.title_en : a.position_label || '') + ' · received ' + A.dateTime(a.created_at)),
          h('div', { class: 'btn-row', style: { marginTop: '.5rem' } }, A.badge(a.status), ap.country ? h('span', { class: 'badge' }, ap.country) : null, a.lang === 'ar' ? h('span', { class: 'badge' }, 'Applied in Arabic') : null)),
        actions.length ? h('div', { class: 'btn-row cand-actions' }, actions) : null));
      if (a.archived) root.appendChild(h('div', { class: 'notice warn' }, 'This application is archived.'));
      var rcpt = a.answers && a.answers.receipt_email;
      if (rcpt && rcpt.status === 'not_sent') root.appendChild(h('div', { class: 'notice warn' }, h('strong', null, 'Receipt email not sent. '), 'The applicant did not get the “We received your application” email (' + (rcpt.reason || 'unknown reason') + '). ', d.can_interview ? 'Use “Send receipt now” in the Applicant panel once Google is connected.' : ''));
      var left = h('div');
      var links = a.links || {};
      left.appendChild(h('section', { class: 'panel' }, h('h2', null, 'Applicant'),
        h('dl', { class: 'kv' },
          h('dt', null, 'Email'), h('dd', null, h('a', { href: 'mailto:' + ap.email }, ap.email)),
          h('dt', null, 'WhatsApp / phone'), h('dd', null, ap.phone ? h('a', { href: 'https://wa.me/' + String(ap.phone).replace(/\D/g, ''), target: '_blank', rel: 'noopener' }, ap.phone) : '—'),
          h('dt', null, 'Country'), h('dd', null, ap.country || '—'),
          h('dt', null, 'Positions'), h('dd', null, (a.positions && a.positions.length ? a.positions.join(', ') : a.position_label) || '—'),
          h('dt', null, 'Languages'), h('dd', null, (a.languages || []).join(', ') || '—'),
          h('dt', null, 'Form language'), h('dd', null, a.lang === 'ar' ? 'Arabic' : 'English'),
          h('dt', null, 'Portfolio / previous work'), h('dd', null, links.portfolio ? h('a', { href: links.portfolio, target: '_blank', rel: 'noopener noreferrer' }, links.portfolio) : '—'),
          h('dt', null, 'LinkedIn'), h('dd', null, links.linkedin ? h('a', { href: links.linkedin, target: '_blank', rel: 'noopener noreferrer' }, links.linkedin) : '—'),
          h('dt', null, 'Privacy consent'), h('dd', null, A.dateTime(a.consent_at)),
          h('dt', null, 'Receipt email'), h('dd', null, receiptLine(a, d.can_interview, reload)))));
      left.appendChild(h('section', { class: 'panel' }, h('h2', null, 'Motivation'), h('p', { style: { whiteSpace: 'pre-wrap' }, dir: 'auto' }, a.motivation || '—')));
      var answers = a.answers || {};
      if (answers.comments) left.appendChild(h('section', { class: 'panel' }, h('h2', null, 'Additional comments'), h('p', { style: { whiteSpace: 'pre-wrap' }, dir: 'auto' }, answers.comments)));

      // documents: CV shown inline, everything downloadable without leaving the admin
      var docs = h('section', { class: 'panel', id: 'documents' }, h('h2', null, 'Documents'));
      var labels = { cv: 'CV', letter: 'Motivation letter', photo: 'Photo' };
      var frame = h('div', { class: 'doc-box' });
      if (!d.can_download) docs.appendChild(h('div', { class: 'notice' }, 'You do not have permission to open applicant documents.'));
      Object.keys(labels).forEach(function (k) {
        var info = a.documents[k];
        if (!info) { docs.appendChild(h('div', { class: 'hint' }, labels[k] + ': not uploaded')); return; }
        if (!d.can_download && k !== 'photo') { docs.appendChild(h('div', null, labels[k] + ': uploaded')); return; }
        var ext = info.ext || '';
        docs.appendChild(h('div', { class: 'btn-row', style: { marginBottom: '.4rem' } }, h('strong', { style: { minWidth: '140px' } }, labels[k], ext ? h('span', { class: 'hint' }, ' (' + ext.toUpperCase() + ')') : null),
          k !== 'photo' ? h('button', { class: 'btn btn-sm', type: 'button', onclick: function () { viewer(a.id, k, ext, frame); frame.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); } }, 'Show here') : null,
          h('button', { class: 'btn btn-sm', type: 'button', onclick: function (e) { A.downloadFile(a.id, k, e.currentTarget); } }, 'Download')));
      });
      docs.appendChild(frame);
      if (d.can_download) docs.appendChild(h('div', { class: 'hint' }, 'Files open inside the admin; downloads save straight to your computer. Every view and download is recorded in the activity log.'));
      left.appendChild(docs);
      if (d.can_download && a.documents.cv) viewer(a.id, 'cv', a.documents.cv.ext || '', frame);

      var right = h('div');
      // status + assignment
      var st = A.select(STATUSES.map(function (s) { return { value: s, label: A.label(s) }; }), a.status, { disabled: d.can_edit ? null : true });
      var manage = h('section', { class: 'panel' }, h('h2', null, 'Status'), A.field('Current status', st));
      st.addEventListener('change', function () { A.api('PATCH', '/api/admin/applications/' + a.id, { status: st.value }).then(function () { A.toast('Status updated.', 'ok'); setTimeout(reload, 400); }).catch(A.fail); });
      if (d.can_assign) {
        var as = A.select([{ value: '', label: 'Unassigned' }], a.assigned_to || '');
        team().then(function (users) { users.forEach(function (u) { var o = h('option', { value: u.id }, u.full_name || u.email); if (u.id === a.assigned_to) o.selected = true; as.appendChild(o); }); });
        as.addEventListener('change', function () { A.api('PATCH', '/api/admin/applications/' + a.id, { assigned_to: as.value || null }).then(function () { A.toast('Assignment saved.', 'ok'); }).catch(A.fail); });
        manage.appendChild(A.field('Assigned to', as));
      }
      manage.appendChild(h('h3', null, 'History'));
      manage.appendChild(h('ul', { class: 'timeline' }, d.history.map(function (x) { return h('li', null, h('strong', null, A.label(x.to_status)), x.from_status ? ' (from ' + A.label(x.from_status) + ')' : ' (received)', h('div', { class: 'hint' }, A.dateTime(x.changed_at) + (x.admin_users ? ' · ' + (x.admin_users.full_name || x.admin_users.email) : ''))); })));
      right.appendChild(rec.el);
      right.appendChild(manage);
      // notes
      var notes = h('section', { class: 'panel' }, h('h2', null, 'Internal notes'));
      d.notes.forEach(function (n) { notes.appendChild(h('div', { class: 'note-item' }, h('div', { class: 'by' }, (n.admin_users ? (n.admin_users.full_name || n.admin_users.email) : 'Former member') + ' · ' + A.dateTime(n.created_at)), h('div', { style: { whiteSpace: 'pre-wrap' } }, n.body))); });
      if (!d.notes.length) notes.appendChild(h('p', { class: 'hint' }, 'No notes yet.'));
      if (d.can_edit) {
        var ta = A.textarea('', { rows: 3, placeholder: 'Add a note for the team (not visible to the applicant)', 'aria-label': 'New note' });
        notes.appendChild(ta);
        notes.appendChild(h('div', { style: { marginTop: '.5rem' } }, h('button', { class: 'btn btn-primary btn-sm', type: 'button', onclick: function (e) { if (!ta.value.trim()) return; A.busy(e.currentTarget, A.api('POST', '/api/admin/applications/' + a.id + '/notes', { body: ta.value })).then(reload).catch(A.fail); } }, 'Add note')));
      }
      right.appendChild(notes);
      if (d.can_delete) {
        right.appendChild(h('section', { class: 'panel' }, h('h2', null, 'Archive or delete'), h('div', { class: 'btn-row' },
          h('button', { class: 'btn', type: 'button', onclick: function () { A.api('PATCH', '/api/admin/applications/' + a.id, { archived: !a.archived }).then(reload).catch(A.fail); } }, a.archived ? 'Restore from archive' : 'Archive'),
          h('button', { class: 'btn btn-danger', type: 'button', onclick: function () {
            A.confirm({ title: 'Delete this application?', text: 'The application and its documents are permanently deleted. This cannot be undone.', ok: 'Delete permanently', danger: true }).then(function (ok) { if (ok) A.api('DELETE', '/api/admin/applications/' + a.id).then(function () { A.toast('Deleted.', 'ok'); location.href = '/admin/applications/'; }).catch(A.fail); });
          } }, 'Delete permanently'))));
      }
      root.appendChild(h('div', { class: 'grid-2 app-grid' }, left, right));
    }).catch(function (e) { A.clear(root).appendChild(h('div', { class: 'notice error' }, e.message)); });
  }

  /* ---------------- vacancies ---------------- */
  var TYPES = ['internship', 'full_time', 'part_time', 'contract', 'freelance'];
  var MODES = ['remote', 'hybrid', 'on_site'];
  A.pages.vacancies = function (root) {
    var q = A.qs();
    if (q.id || q.new) return editVacancy(root, q.id);
    root.appendChild(A.head('Vacancies', 'Positions shown on the careers page and accepted by the application form.', A.can('vacancies.create') ? [h('a', { class: 'btn btn-primary', href: '/admin/vacancies/?new=1' }, '+ New vacancy')] : null));
    var list = h('div', null, h('div', { class: 'loading' }, 'Loading…')); root.appendChild(list);
    A.api('GET', '/api/admin/vacancies').then(function (r) {
      A.clear(list).appendChild(A.table([
        { label: 'Title', render: function (v) { return h('div', null, h('strong', null, v.title_en), h('div', { class: 'hint', dir: 'rtl' }, v.title_ar || '')); } },
        { label: 'Applications', render: function (v) { return openToggle(v); } },
        { label: 'Type', render: function (v) { return A.label(v.employment_type) + ' · ' + A.label(v.work_mode); } },
        { label: 'Available seats', render: function (v) { return seatsEditor(v); } },
        { label: 'Deadline', render: function (v) { return v.deadline ? A.date(v.deadline) : 'Open-ended'; } },
        { label: 'Applicants', render: function (v) { return A.can('applications.view') ? h('a', { href: '/admin/applications/?vacancy=' + v.id }, String(v.applicants)) : String(v.applicants); } }
      ], r.items, { onRow: function (v) { location.href = '/admin/vacancies/?id=' + v.id; }, empty: 'No vacancies yet.' }));
    }).catch(function (e) { A.clear(list).appendChild(h('div', { class: 'notice error' }, e.message)); });
  };
  /* Open / Closed switch (published <-> closed). Drafts and archived vacancies show their status instead. */
  function openToggle(v, big) {
    if (v.status !== 'published' && v.status !== 'closed') return A.badge(v.status);
    var open = v.status === 'published';
    if (!A.can('vacancies.publish')) return h('span', { class: 'badge ' + (open ? 'b-published' : 'b-closed') }, open ? 'Open' : 'Closed');
    var btn = h('button', { type: 'button', class: 'switch' + (open ? ' on' : '') + (big ? ' big' : ''), role: 'switch', 'aria-checked': open ? 'true' : 'false', title: open ? 'Applications are open. Click to close.' : 'Applications are closed. Click to open.' },
      h('span', { class: 'knob' }), h('span', { class: 'switch-l' }, open ? 'Open' : 'Closed'));
    btn.addEventListener('click', function () {
      var next = open ? 'closed' : 'published';
      btn.disabled = true;
      A.api('PATCH', '/api/admin/vacancies/' + v.id, { status: next }).finally(function () { btn.disabled = false; }).then(function () {
        v.status = next; open = next === 'published'; btn.className = 'switch' + (open ? ' on' : '') + (big ? ' big' : ''); btn.setAttribute('aria-checked', open ? 'true' : 'false');
        btn.lastChild.textContent = open ? 'Open' : 'Closed';
        A.toast(open ? 'Applications are open again. The careers page updates within a minute.' : 'Applications closed. The careers page shows “Applications closed” within a minute and the form refuses new applications.', 'ok');
      }).catch(A.fail);
    });
    return btn;
  }
  /* Inline seats editor. Seats are only ever changed here: applications never change them. */
  function seatsEditor(v, big) {
    if (!A.can('vacancies.edit')) return v.seats || '—';
    var inp = A.input(v.seats || '', { class: 'seats-in' + (big ? ' big' : ''), maxlength: '20', placeholder: '4–5', 'aria-label': 'Available seats for ' + v.title_en });
    var last = inp.value;
    function save() {
      var val = inp.value.trim(); if (val === last) return;
      A.api('PATCH', '/api/admin/vacancies/' + v.id, { seats: val }).then(function () { last = val; v.seats = val; A.toast('Seats saved: ' + (val || 'default text') + '. The careers page updates within a minute.', 'ok'); }).catch(function (e) { inp.value = last; A.fail(e); });
    }
    inp.addEventListener('change', save);
    inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); inp.blur(); } });
    inp.addEventListener('click', function (e) { e.stopPropagation(); });
    return inp;
  }
  function editVacancy(root, id) {
    var load = id ? A.api('GET', '/api/admin/vacancies/' + id) : Promise.resolve({ vacancy: { slug: '', title_en: '', title_ar: '', summary_en: '', summary_ar: '', responsibilities_en: [], responsibilities_ar: [], requirements_en: [], requirements_ar: [], employment_type: 'internship', work_mode: 'remote', location: '', deadline: null, status: 'draft', positions: [], seats: '4–5' }, applicants: 0 });
    load.then(function (d) {
      var v = d.vacancy; var canEdit = id ? A.can('vacancies.edit') : A.can('vacancies.create');
      root.appendChild(A.head(id ? v.title_en : 'New vacancy', id ? d.applicants + ' application(s) · status: ' + A.label(v.status) : 'Saved as a draft until you publish it.', null, h('a', { href: '/admin/vacancies/' }, '← All vacancies')));
      if (id) {
        v.id = id;
        root.appendChild(h('section', { class: 'panel vac-quick' },
          h('div', null, h('div', { class: 'lbl' }, 'Applications'), openToggle(v, true), h('div', { class: 'hint' }, v.status === 'published' || v.status === 'closed' ? 'Closed = the careers form shows “Applications closed” and refuses new applications.' : 'Publish the vacancy (below) to accept applications.')),
          h('div', null, h('div', { class: 'lbl' }, 'Available seats'), seatsEditor(v, true), h('div', { class: 'hint' }, 'Shown as “<seats> Available Seats”. Saved as soon as you leave the field. Applications never change it.'))));
      }
      var F = {
        slug: A.input(v.slug, { placeholder: 'digital-marketing-internship' }), title_en: A.input(v.title_en), title_ar: A.input(v.title_ar),
        summary_en: A.textarea(v.summary_en, { rows: 3 }), summary_ar: A.textarea(v.summary_ar, { rows: 3 }),
        resp_en: A.struct(v.responsibilities_en || [], { key: 'item' }), resp_ar: A.struct(v.responsibilities_ar || [], { key: 'item', rtl: true }),
        req_en: A.struct(v.requirements_en || [], { key: 'item' }), req_ar: A.struct(v.requirements_ar || [], { key: 'item', rtl: true }),
        type: A.select(TYPES.map(function (x) { return { value: x, label: A.label(x) }; }), v.employment_type), mode: A.select(MODES.map(function (x) { return { value: x, label: A.label(x) }; }), v.work_mode),
        location: A.input(v.location), deadline: A.input(v.deadline || '', { type: 'date' }), seats: A.input(v.seats || '4–5', { placeholder: '4–5', maxlength: '20' }),
        positions: A.struct(v.positions && v.positions.length ? v.positions : [], { itemTemplate: { key: '', title_en: '', title_ar: '' } })
      };
      var form = h('div', { class: 'panel' },
        A.field('URL key (slug)', F.slug, 'Lowercase words joined by hyphens. The careers form uses it to send applications to this vacancy.'),
        A.bi('Title', F.title_en, F.title_ar), A.bi('Summary', F.summary_en, F.summary_ar),
        h('div', { class: 'field' }, h('div', { class: 'bi' }, h('div', null, h('div', { class: 'lbl' }, 'Responsibilities', h('span', { class: 'lang' }, 'EN')), F.resp_en.el), h('div', { dir: 'rtl' }, h('div', { class: 'lbl' }, 'Responsibilities', h('span', { class: 'lang' }, 'AR')), F.resp_ar.el))),
        h('div', { class: 'field' }, h('div', { class: 'bi' }, h('div', null, h('div', { class: 'lbl' }, 'Requirements', h('span', { class: 'lang' }, 'EN')), F.req_en.el), h('div', { dir: 'rtl' }, h('div', { class: 'lbl' }, 'Requirements', h('span', { class: 'lang' }, 'AR')), F.req_ar.el))),
        h('div', { class: 'grid-3' }, A.field('Type', F.type), A.field('Work mode', F.mode), A.field('Location', F.location)),
        id ? null : A.field('Available seats', F.seats, 'Shown on the careers page as "<seats> Available Seats", for example 4–5 or 3. It never changes automatically when people apply.'),
        A.field('Application deadline', F.deadline, 'Applications are refused after the end of this day (Malaysia time). Leave empty for no deadline.'),
        h('div', { class: 'field' }, h('div', { class: 'lbl' }, 'Positions applicants can choose'), F.positions.el, h('div', { class: 'hint' }, 'The position title(s) an application is filed under. For the two internship pages: one position with the same title as the vacancy.')));
      if (!canEdit) form.querySelectorAll('input,textarea,select,button').forEach(function (el) { el.disabled = true; });
      root.appendChild(form);
      function collect() { return { slug: F.slug.value.trim(), title_en: F.title_en.value, title_ar: F.title_ar.value, summary_en: F.summary_en.value, summary_ar: F.summary_ar.value, responsibilities_en: F.resp_en.get().filter(Boolean), responsibilities_ar: F.resp_ar.get().filter(Boolean), requirements_en: F.req_en.get().filter(Boolean), requirements_ar: F.req_ar.get().filter(Boolean), employment_type: F.type.value, work_mode: F.mode.value, location: F.location.value, deadline: F.deadline.value || null, seats: id ? v.seats || '' : F.seats.value.trim(), positions: F.positions.get().filter(function (p) { return p.title_en; }) }; }
      var actions = h('div', { class: 'sticky-actions' });
      if (canEdit) actions.appendChild(h('button', { class: 'btn btn-primary', type: 'button', onclick: function (e) {
        var body = collect();
        A.busy(e.currentTarget, id ? A.api('PATCH', '/api/admin/vacancies/' + id, body) : A.api('POST', '/api/admin/vacancies', body)).then(function (r) { A.toast('Saved.', 'ok'); if (!id) location.href = '/admin/vacancies/?id=' + r.id; }).catch(A.fail);
      } }, 'Save'));
      if (id && A.can('vacancies.publish')) {
        var setStatus = function (s, label) { return h('button', { class: 'btn', type: 'button', onclick: function (e) { A.busy(e.currentTarget, A.api('PATCH', '/api/admin/vacancies/' + id, { status: s })).then(function () { A.toast(label, 'ok'); setTimeout(function () { location.reload(); }, 500); }).catch(A.fail); } }, A.label(s === 'published' ? (v.status === 'closed' ? 'Reopen' : 'Publish') : s === 'closed' ? 'Close applications' : s === 'draft' ? 'Move to draft' : 'Archive')); };
        if (v.status !== 'published') actions.appendChild(setStatus('published', 'Published. Applications are open.'));
        if (v.status === 'published') actions.appendChild(setStatus('closed', 'Closed. New applications are refused.'));
        if (v.status !== 'draft' && v.status !== 'archived') actions.appendChild(setStatus('draft', 'Moved to draft.'));
        if (v.status !== 'archived') actions.appendChild(setStatus('archived', 'Archived.'));
      }
      if (id && A.can('vacancies.delete')) actions.appendChild(h('button', { class: 'btn btn-danger', type: 'button', onclick: function () {
        A.confirm({ title: 'Delete this vacancy?', text: d.applicants ? 'It has ' + d.applicants + ' application(s); they are kept but lose the link to this vacancy. Archiving is usually better.' : 'This cannot be undone.', ok: 'Delete', danger: true }).then(function (ok) {
          if (ok) A.api('DELETE', '/api/admin/vacancies/' + id + (d.applicants ? '?force=1' : '')).then(function () { location.href = '/admin/vacancies/'; }).catch(A.fail);
        });
      } }, 'Delete'));
      if (id && A.can('applications.view')) actions.appendChild(h('a', { class: 'btn btn-ghost', href: '/admin/applications/?vacancy=' + id }, 'View applicants'));
      root.appendChild(actions);
    }).catch(function (e) { root.appendChild(h('div', { class: 'notice error' }, e.message)); });
  }
})();
