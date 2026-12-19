/* NAFEER DIGITAL Admin — recruitment: applications and vacancies. */
(function () {
  'use strict';
  var A = window.A, h = A.h;
  var STATUSES = ['new', 'under_review', 'shortlisted', 'interview', 'hired', 'rejected'];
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
          { label: 'Applicant', render: function (x) { return h('div', null, h('strong', null, x.full_name), h('div', { class: 'hint' }, x.email)); } },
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

  function detail(root, id) {
    root.appendChild(h('div', { class: 'loading' }, h('span', { class: 'spinner' }), ' Loading…'));
    A.api('GET', '/api/admin/applications/' + id).then(function (d) {
      A.clear(root);
      var a = d.application; var ap = a.applicants || {};
      root.appendChild(A.head(ap.full_name, (a.vacancies ? a.vacancies.title_en + ' · ' : '') + 'received ' + A.dateTime(a.created_at), null, h('a', { href: '/admin/applications/' }, '← All applications')));
      if (a.archived) root.appendChild(h('div', { class: 'notice warn' }, 'This application is archived.'));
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
          h('dt', null, 'Privacy consent'), h('dd', null, A.dateTime(a.consent_at)))));
      left.appendChild(h('section', { class: 'panel' }, h('h2', null, 'Motivation'), h('p', { style: { whiteSpace: 'pre-wrap' }, dir: 'auto' }, a.motivation || '—')));
      var answers = a.answers || {};
      if (answers.comments) left.appendChild(h('section', { class: 'panel' }, h('h2', null, 'Additional comments'), h('p', { style: { whiteSpace: 'pre-wrap' }, dir: 'auto' }, answers.comments)));
      // documents
      var docs = h('section', { class: 'panel' }, h('h2', null, 'Documents'));
      var labels = { cv: 'CV', letter: 'Motivation letter', photo: 'Photo' };
      if (!d.can_download) docs.appendChild(h('div', { class: 'notice' }, 'You do not have permission to open applicant documents.'));
      Object.keys(labels).forEach(function (k) {
        if (!a.documents[k]) { docs.appendChild(h('div', { class: 'hint' }, labels[k] + ': not uploaded')); return; }
        if (!d.can_download) { docs.appendChild(h('div', null, labels[k] + ': uploaded')); return; }
        var open = function (download) { return function (e) {
          var w = window.open('about:blank', '_blank');
          A.busy(e.currentTarget, A.api('GET', '/api/admin/applications/' + a.id + '/documents/' + k, undefined, { params: { download: download ? '1' : '' } }))
            .then(function (r) { if (w) { w.opener = null; w.location = r.url; } else location.href = r.url; }).catch(function (err) { if (w) w.close(); A.fail(err); });
        }; };
        docs.appendChild(h('div', { class: 'btn-row', style: { marginBottom: '.4rem' } }, h('strong', { style: { minWidth: '140px' } }, labels[k]), h('button', { class: 'btn btn-sm', type: 'button', onclick: open(false) }, 'Preview'), h('button', { class: 'btn btn-sm', type: 'button', onclick: open(true) }, 'Download')));
      });
      if (d.can_download) docs.appendChild(h('div', { class: 'hint' }, 'Links are private and expire after 60 seconds. Every download is recorded in the activity log.'));
      left.appendChild(docs);

      var right = h('div');
      // status + assignment
      var st = A.select(STATUSES.map(function (s) { return { value: s, label: A.label(s) }; }), a.status, { disabled: d.can_edit ? null : true });
      var manage = h('section', { class: 'panel' }, h('h2', null, 'Status'), A.field('Current status', st));
      st.addEventListener('change', function () { A.api('PATCH', '/api/admin/applications/' + a.id, { status: st.value }).then(function () { A.toast('Status updated.', 'ok'); setTimeout(function () { location.reload(); }, 500); }).catch(A.fail); });
      if (d.can_assign) {
        var as = A.select([{ value: '', label: 'Unassigned' }], a.assigned_to || '');
        team().then(function (users) { users.forEach(function (u) { var o = h('option', { value: u.id }, u.full_name || u.email); if (u.id === a.assigned_to) o.selected = true; as.appendChild(o); }); });
        as.addEventListener('change', function () { A.api('PATCH', '/api/admin/applications/' + a.id, { assigned_to: as.value || null }).then(function () { A.toast('Assignment saved.', 'ok'); }).catch(A.fail); });
        manage.appendChild(A.field('Assigned to', as));
      }
      manage.appendChild(h('h3', null, 'History'));
      manage.appendChild(h('ul', { class: 'timeline' }, d.history.map(function (x) { return h('li', null, h('strong', null, A.label(x.to_status)), x.from_status ? ' (from ' + A.label(x.from_status) + ')' : ' (received)', h('div', { class: 'hint' }, A.dateTime(x.changed_at) + (x.admin_users ? ' · ' + (x.admin_users.full_name || x.admin_users.email) : ''))); })));
      right.appendChild(manage);
      // notes
      var notes = h('section', { class: 'panel' }, h('h2', null, 'Internal notes'));
      d.notes.forEach(function (n) { notes.appendChild(h('div', { class: 'note-item' }, h('div', { class: 'by' }, (n.admin_users ? (n.admin_users.full_name || n.admin_users.email) : 'Former member') + ' · ' + A.dateTime(n.created_at)), h('div', { style: { whiteSpace: 'pre-wrap' } }, n.body))); });
      if (!d.notes.length) notes.appendChild(h('p', { class: 'hint' }, 'No notes yet.'));
      if (d.can_edit) {
        var ta = A.textarea('', { rows: 3, placeholder: 'Add a note for the team (not visible to the applicant)', 'aria-label': 'New note' });
        notes.appendChild(ta);
        notes.appendChild(h('div', { style: { marginTop: '.5rem' } }, h('button', { class: 'btn btn-primary btn-sm', type: 'button', onclick: function (e) { if (!ta.value.trim()) return; A.busy(e.currentTarget, A.api('POST', '/api/admin/applications/' + a.id + '/notes', { body: ta.value })).then(function () { location.reload(); }).catch(A.fail); } }, 'Add note')));
      }
      right.appendChild(notes);
      if (d.can_delete) {
        right.appendChild(h('section', { class: 'panel' }, h('h2', null, 'Archive or delete'), h('div', { class: 'btn-row' },
          h('button', { class: 'btn', type: 'button', onclick: function () { A.api('PATCH', '/api/admin/applications/' + a.id, { archived: !a.archived }).then(function () { location.reload(); }).catch(A.fail); } }, a.archived ? 'Restore from archive' : 'Archive'),
          h('button', { class: 'btn btn-danger', type: 'button', onclick: function () {
            A.confirm({ title: 'Delete this application?', text: 'The application and its documents are permanently deleted. This cannot be undone.', ok: 'Delete permanently', danger: true }).then(function (ok) { if (ok) A.api('DELETE', '/api/admin/applications/' + a.id).then(function () { A.toast('Deleted.', 'ok'); location.href = '/admin/applications/'; }).catch(A.fail); });
          } }, 'Delete permanently'))));
      }
      root.appendChild(h('div', { class: 'grid-2' }, left, right));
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
        { label: 'Status', render: function (v) { return A.badge(v.status); } },
        { label: 'Type', render: function (v) { return A.label(v.employment_type) + ' · ' + A.label(v.work_mode); } },
        { label: 'Seats', render: function (v) { return v.seats || '—'; } },
        { label: 'Deadline', render: function (v) { return v.deadline ? A.date(v.deadline) : 'Open-ended'; } },
        { label: 'Applicants', render: function (v) { return A.can('applications.view') ? h('a', { href: '/admin/applications/?vacancy=' + v.id }, String(v.applicants)) : String(v.applicants); } }
      ], r.items, { onRow: function (v) { location.href = '/admin/vacancies/?id=' + v.id; }, empty: 'No vacancies yet.' }));
    }).catch(function (e) { A.clear(list).appendChild(h('div', { class: 'notice error' }, e.message)); });
  };
  function editVacancy(root, id) {
    var load = id ? A.api('GET', '/api/admin/vacancies/' + id) : Promise.resolve({ vacancy: { slug: '', title_en: '', title_ar: '', summary_en: '', summary_ar: '', responsibilities_en: [], responsibilities_ar: [], requirements_en: [], requirements_ar: [], employment_type: 'internship', work_mode: 'remote', location: '', deadline: null, status: 'draft', positions: [], seats: '4–5' }, applicants: 0 });
    load.then(function (d) {
      var v = d.vacancy; var canEdit = id ? A.can('vacancies.edit') : A.can('vacancies.create');
      root.appendChild(A.head(id ? v.title_en : 'New vacancy', id ? d.applicants + ' application(s) · status: ' + A.label(v.status) : 'Saved as a draft until you publish it.', null, h('a', { href: '/admin/vacancies/' }, '← All vacancies')));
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
        A.field('Available seats', F.seats, 'Shown on the careers page as "<seats> Available Seats", for example 4–5 or 3. It never changes automatically when people apply. To stop applications, use Close below.'),
        A.field('Application deadline', F.deadline, 'Applications are refused after the end of this day (Malaysia time). Leave empty for no deadline.'),
        h('div', { class: 'field' }, h('div', { class: 'lbl' }, 'Positions applicants can choose'), F.positions.el, h('div', { class: 'hint' }, 'The position title(s) an application is filed under. For the two internship pages: one position with the same title as the vacancy.')));
      if (!canEdit) form.querySelectorAll('input,textarea,select,button').forEach(function (el) { el.disabled = true; });
      root.appendChild(form);
      function collect() { return { slug: F.slug.value.trim(), title_en: F.title_en.value, title_ar: F.title_ar.value, summary_en: F.summary_en.value, summary_ar: F.summary_ar.value, responsibilities_en: F.resp_en.get().filter(Boolean), responsibilities_ar: F.resp_ar.get().filter(Boolean), requirements_en: F.req_en.get().filter(Boolean), requirements_ar: F.req_ar.get().filter(Boolean), employment_type: F.type.value, work_mode: F.mode.value, location: F.location.value, deadline: F.deadline.value || null, seats: F.seats.value.trim(), positions: F.positions.get().filter(function (p) { return p.title_en; }) }; }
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
