/* NAFEER DIGITAL Admin — administration: team, roles & permissions, activity log, website settings, analytics. */
(function () {
  'use strict';
  var A = window.A, h = A.h;
  function loading() { return h('div', { class: 'loading' }, h('span', { class: 'spinner' }), ' Loading…'); }
  function errorBox(el, e) { A.clear(el).appendChild(h('div', { class: 'notice error' }, e.message)); }
  var MODULE_LABELS = { dashboard: 'Dashboard', recruitment: 'Recruitment', content: 'Website content', media: 'Media', seo: 'SEO', analytics: 'Analytics', settings: 'Settings', team: 'Team', security: 'Security', leads: 'Leads (website enquiries)' };
  var PRIVILEGED = ['users.manage', 'roles.manage'];

  /* role checkboxes used by invite + edit member */
  function roleChecks(roles, selected) {
    var me = A.state.me; var boxes = [];
    var wrap = h('div', { class: 'checks' }, roles.map(function (r) {
      var privileged = r.permissions.some(function (p) { return PRIVILEGED.indexOf(p) > -1; });
      var c = A.check(r.name, selected.indexOf(r.id) > -1, { value: r.id, disabled: privileged && !me.user.is_super_admin ? true : null });
      boxes.push(c.input);
      return h('div', null, c.el, h('div', { class: 'hint' }, (r.description || '') + (privileged ? ' · manages team/roles' : '')));
    }));
    return { el: wrap, get: function () { return boxes.filter(function (b) { return b.checked; }).map(function (b) { return b.value; }); } };
  }

  /* ================= TEAM ================= */
  A.pages.team = function (root) {
    var canManage = A.can('users.manage'); var me = A.state.me;
    var rolesP = A.api('GET', '/api/admin/roles').then(function (r) { return r.roles; });
    root.appendChild(A.head('Team', 'Everyone who can sign in to the admin, their roles and status.',
      canManage ? [h('button', { class: 'btn btn-primary', type: 'button', onclick: function () { rolesP.then(invite).catch(A.fail); } }, '+ Invite member')] : null));
    var body = h('div', null, loading()); root.appendChild(body);

    function load() {
      A.api('GET', '/api/admin/users').then(function (r) {
        A.clear(body);
        body.appendChild(A.table([
          { label: 'Member', render: function (u) { return h('div', null, h('strong', null, u.full_name || '—'), h('div', { class: 'hint' }, u.email)); } },
          { label: 'Roles', render: function (u) { return u.is_super_admin ? h('span', { class: 'badge b-published' }, 'Super Admin') : (u.roles.map(function (x) { return x.name; }).join(', ') || h('span', { class: 'hint' }, 'No role')); } },
          { label: 'Can access', render: function (u) { if (u.is_super_admin) return h('span', { class: 'hint' }, 'Everything'); var ps = u.permissions || [].concat.apply([], (u.roles || []).map(function (x) { return x.permissions || []; })); return ps.length ? h('span', { class: 'hint' }, A.accessSummary(ps).join(' · ')) : h('span', { class: 'hint' }, '—'); } },
          { label: 'Status', render: function (u) { return A.badge(u.status); } },
          { label: 'Last sign-in', render: function (u) { return A.dateTime(u.last_login_at); } },
          { label: 'Added', render: function (u) { return A.date(u.created_at); } },
          { label: '', render: function (u) { return canManage && !u.is_super_admin && u.id !== me.user.id ? actions(u) : null; } }
        ], r.users, { empty: 'No team members yet.' }));
      }).catch(function (e) { errorBox(body, e); });
    }
    function act(btn, method, path, body, msg) { return A.busy(btn, A.api(method, path, body)).then(function (r) { A.toast(msg, 'ok'); load(); return r; }).catch(A.fail); }
    function actions(u) {
      var base = '/api/admin/users/' + u.id;
      return h('div', { class: 'btn-row' },
        h('button', { class: 'btn btn-sm', type: 'button', onclick: function () { rolesP.then(function (roles) { edit(u, roles); }).catch(A.fail); } }, 'Edit'),
        u.status === 'invited' ? h('button', { class: 'btn btn-sm', type: 'button', onclick: function (e) { act(e.currentTarget, 'POST', base + '/resend-invite', {}, 'Invitation sent again.').then(function (r) { if (r && r.invite_link) showLink(r.invite_link, r.note); }); } }, 'Resend invite') : null,
        u.status === 'suspended'
          ? h('button', { class: 'btn btn-sm', type: 'button', onclick: function (e) { act(e.currentTarget, 'POST', base + '/reactivate', {}, 'Member reactivated.'); } }, 'Reactivate')
          : h('button', { class: 'btn btn-sm', type: 'button', onclick: function (e) { var b = e.currentTarget; A.confirm({ title: 'Suspend ' + (u.full_name || u.email) + '?', text: 'They are signed out everywhere immediately and cannot sign in until reactivated.', ok: 'Suspend', danger: true }).then(function (ok) { if (ok) act(b, 'POST', base + '/suspend', {}, 'Member suspended.'); }); } }, 'Suspend'),
        me.user.is_super_admin ? h('button', { class: 'btn btn-sm', type: 'button', onclick: function (e) { var b = e.currentTarget; A.confirm({ title: 'Reset two-factor authentication?', text: 'Removes every authenticator from ' + u.email + ' and signs them out. Use this when someone lost their phone.', ok: 'Reset 2FA', danger: true }).then(function (ok) { if (ok) act(b, 'POST', base + '/reset-mfa', {}, 'Two-factor authentication reset.'); }); } }, 'Reset 2FA') : null,
        h('button', { class: 'btn btn-sm btn-danger', type: 'button', onclick: function (e) { var b = e.currentTarget; A.confirm({ title: 'Remove ' + (u.full_name || u.email) + '?', text: 'Their admin account is deleted. Activity history is kept. This cannot be undone.', ok: 'Remove', danger: true }).then(function (ok) { if (ok) act(b, 'DELETE', base, undefined, 'Member removed.'); }); } }, 'Remove'));
    }
    function showLink(link, note) {
      var inp = A.input(link, { readonly: true, class: 'mono' });
      A.modal({ title: 'Invitation link', body: h('div', null, h('p', null, note || 'Share this one-time link privately with the new member. It opens the page where they choose their password.'), inp),
        actions: [{ label: 'Copy link', kind: 'btn-primary', onClick: function () { inp.select(); (navigator.clipboard ? navigator.clipboard.writeText(link) : Promise.reject()).then(function () { A.toast('Copied.', 'ok'); }, function () { document.execCommand('copy'); }); return false; } }, { label: 'Done' }] });
    }
    function invite(roles) {
      var email = A.input('', { type: 'email', autocomplete: 'off' }); var name = A.input('');
      var rc = roleChecks(roles, []);
      A.modal({ title: 'Invite a team member', wide: true,
        body: h('div', null, h('div', { class: 'grid-2' }, A.field('Email', email), A.field('Full name', name)), h('div', { class: 'lbl' }, 'Roles'), rc.el,
          h('p', { class: 'hint' }, 'They receive an email to choose a password. Permissions come only from their roles.')),
        actions: [{ label: 'Cancel' }, { label: 'Send invitation', kind: 'btn-primary', onClick: function (close) {
          A.api('POST', '/api/admin/users/invite', { email: email.value, full_name: name.value, role_ids: rc.get() }).then(function (r) {
            close(); load(); A.toast(r.delivery === 'email' ? 'Invitation sent.' : 'Member added.', 'ok');
            if (r.invite_link) showLink(r.invite_link, r.note);
          }).catch(A.fail);
          return false;
        } }] });
    }
    function edit(u, roles) {
      var name = A.input(u.full_name || '');
      var rc = roleChecks(roles, u.roles.map(function (x) { return x.id; }));
      A.modal({ title: 'Edit ' + u.email, wide: true,
        body: h('div', null, A.field('Full name', name), h('div', { class: 'lbl' }, 'Roles'), rc.el, h('p', { class: 'hint' }, 'Changes apply on their next click. Removing every role leaves them signed in with no access.')),
        actions: [{ label: 'Cancel' }, { label: 'Save', kind: 'btn-primary', onClick: function (close) {
          A.api('PATCH', '/api/admin/users/' + u.id, { full_name: name.value })
            .then(function () { return A.api('PUT', '/api/admin/users/' + u.id + '/roles', { role_ids: rc.get() }); })
            .then(function () { close(); A.toast('Saved.', 'ok'); load(); }).catch(A.fail);
          return false;
        } }] });
    }
    load();
  };

  /* ================= PLAIN-LANGUAGE ACCESS SUMMARY ================= */
  var ACCESS_LINES = [
    { any: ['applications.view'], text: 'See every job application (profile, motivation, status)' },
    { any: ['applications.view_assigned'], not: ['applications.view'], text: 'See only the applications assigned to them' },
    { any: ['applications.download'], text: 'Open and download CVs, letters and photos' },
    { any: ['applications.edit'], text: 'Change application status and add notes' },
    { any: ['recruitment.interview'], text: 'Invite applicants to Google Meet interviews and send assessment, rejection and offer emails' },
    { any: ['leads.manage'], text: 'Work on website enquiries (leads): status, assignment, notes, CSV export' },
    { any: ['leads.view'], not: ['leads.manage'], text: 'See website enquiries (leads) and export them (read only)' },
    { any: ['applications.export'], text: 'Export applicants to CSV' },
    { any: ['applications.delete'], text: 'Archive or delete applications' },
    { any: ['vacancies.edit', 'vacancies.create', 'vacancies.publish'], text: 'Create and edit vacancies, open/close applications, change seats' },
    { any: ['vacancies.view'], not: ['vacancies.edit', 'vacancies.create', 'vacancies.publish'], text: 'See vacancies (read only)' },
    { any: ['analytics.view'], text: 'See Analytics: Microsoft Clarity, Google Search rankings, recruitment reports, CSV/PDF export' },
    { any: ['seo.edit'], text: 'Edit SEO titles and descriptions' },
    { any: ['seo.view'], not: ['seo.edit'], text: 'See the SEO overview and Google rankings (read only)' },
    { any: ['pages.edit', 'services.edit', 'projects.edit', 'articles.edit'], text: 'Edit website content (pages, services, portfolio, blog)' },
    { any: ['pages.publish', 'services.publish', 'projects.publish', 'articles.publish'], text: 'Publish website content' },
    { any: ['media.upload'], text: 'Upload images to the media library' },
    { any: ['settings.edit'], text: 'Change website settings, connect Google, edit email templates' },
    { any: ['achievements.view', 'achievements.manage'], text: 'See (or record) team achievements' },
    { any: ['users.view', 'users.manage'], text: 'See (or manage) the team' },
    { any: ['roles.manage'], text: 'Create roles and change permissions' },
    { any: ['logs.view'], text: 'Read the activity log' }
  ];
  A.accessSummary = function (perms) {
    var has = function (k) { return perms.indexOf(k) > -1; };
    var lines = ACCESS_LINES.filter(function (l) { return l.any.some(has) && !(l.not || []).some(has); }).map(function (l) { return l.text; });
    return lines.length ? lines : ['Only their own account page'];
  };
  function accessGuide() {
    return h('section', { class: 'panel' }, h('h2', null, 'Giving someone access'),
      h('ol', null,
        h('li', null, 'Pick a role below that matches what they should see. Ready-made: ', h('strong', null, 'Analytics Viewer'), ' (analytics + SEO, read only), ', h('strong', null, 'Applications Viewer'), ' (all applications and CVs, read only), ', h('strong', null, 'Interviewer'), ' (applications assigned to them, interviews and assessments), ', h('strong', null, 'Leads Manager'), ' (website enquiries), plus HR Manager, Co-Founder and the others.'),
        h('li', null, 'Go to ', h('a', { href: '/admin/team/' }, 'Team'), ' → “Invite member” (or “Edit” on an existing member) and tick that role. They get an email to set their password and two-factor sign-in.'),
        h('li', null, 'Need something else? Use “+ New role” here, tick the boxes, and check the plain-language summary before saving.')),
      h('p', { class: 'hint' }, 'Access applies on their next click. Remove a role (or suspend the member) to take access away immediately.'));
  }

  /* ================= ROLES & PERMISSIONS ================= */
  A.pages.roles = function (root) {
    var canManage = A.can('roles.manage'); var me = A.state.me;
    root.appendChild(A.head('Roles & permissions', 'A role is a named set of permissions. Members get the combined permissions of their roles.',
      canManage ? [h('button', { class: 'btn btn-primary', type: 'button', onclick: function () { editor(null); } }, '+ New role')] : null));
    if (!canManage) root.appendChild(h('div', { class: 'notice' }, 'You can view roles. Only members with “Create roles and change permissions” can change them.'));
    root.appendChild(accessGuide());
    var body = h('div', null, loading()); root.appendChild(body);
    var perms = [];
    function load() {
      Promise.all([A.api('GET', '/api/admin/roles'), A.api('GET', '/api/admin/permissions')]).then(function (res) {
        perms = res[1].permissions; A.clear(body);
        body.appendChild(A.table([
          { label: 'Role', render: function (r) { return h('div', null, h('strong', null, r.name), ' ', r.is_system ? h('span', { class: 'badge' }, 'Default') : h('span', { class: 'badge b-new' }, 'Custom'), h('div', { class: 'hint' }, r.description || '')); } },
          { label: 'What they can do', render: function (r) { return h('ul', { class: 'access-list' }, A.accessSummary(r.permissions).map(function (t) { return h('li', null, t); })); } },
          { label: 'Permissions', render: function (r) { return r.permissions.length + ' of ' + perms.length; } },
          { label: 'Members', render: function (r) { return String(r.members); } },
          { label: '', render: function (r) { return canManage ? h('div', { class: 'btn-row' },
            h('button', { class: 'btn btn-sm', type: 'button', onclick: function () { editor(r); } }, 'Edit'),
            r.is_system ? null : h('button', { class: 'btn btn-sm btn-danger', type: 'button', onclick: function (e) { var b = e.currentTarget; A.confirm({ title: 'Delete role “' + r.name + '”?', text: r.members ? r.members + ' member(s) lose the permissions of this role immediately.' : 'Nobody has this role.', ok: 'Delete', danger: true }).then(function (ok) { if (ok) A.busy(b, A.api('DELETE', '/api/admin/roles/' + r.id)).then(function () { A.toast('Role deleted.', 'ok'); load(); }).catch(A.fail); }); } }, 'Delete'))
            : h('button', { class: 'btn btn-sm', type: 'button', onclick: function () { editor(r, true); } }, 'View'); } }
        ], res[0].roles, { empty: 'No roles yet.' }));
      }).catch(function (e) { errorBox(body, e); });
    }
    function editor(role, readOnly) {
      var name = A.input(role ? role.name : '', { maxlength: '60' }); var desc = A.input(role ? role.description || '' : '', { maxlength: '300' });
      var current = role ? role.permissions : []; var boxes = [];
      var held = role && me.roles.some(function (x) { return x.id === role.id; });
      var groups = {}; perms.forEach(function (p) { (groups[p.module] = groups[p.module] || []).push(p); });
      var sets = Object.keys(groups).map(function (mod) {
        var local = groups[mod].map(function (p) {
          var lock = readOnly || (!me.user.is_super_admin && (PRIVILEGED.indexOf(p.key) > -1 || held));
          var c = A.check(p.description, current.indexOf(p.key) > -1, { value: p.key, disabled: lock ? true : null });
          boxes.push(c.input); return { c: c, p: p };
        });
        var all = readOnly ? null : h('button', { type: 'button', class: 'btn btn-sm btn-ghost', onclick: function () { var on = local.some(function (x) { return !x.c.input.checked && !x.c.input.disabled; }); local.forEach(function (x) { if (!x.c.input.disabled) x.c.input.checked = on; }); refreshSummary(); } }, 'Toggle all');
        return h('fieldset', null, h('legend', null, MODULE_LABELS[mod] || A.label(mod)), all, h('div', { class: 'checks' }, local.map(function (x) { return h('div', null, x.c.el, h('div', { class: 'hint mono' }, x.p.key)); })));
      });
      if (readOnly) { name.disabled = true; desc.disabled = true; }
      var summary = h('ul', { class: 'access-list' });
      function refreshSummary() { A.clear(summary); A.accessSummary(boxes.filter(function (b) { return b.checked; }).map(function (b) { return b.value; })).forEach(function (t) { summary.appendChild(h('li', null, t)); }); }
      boxes.forEach(function (b) { b.addEventListener('change', refreshSummary); }); refreshSummary();
      A.modal({ title: role ? (readOnly ? role.name : 'Edit role') : 'New role', wide: true,
        body: h('div', null, h('div', { class: 'grid-2' }, A.field('Role name', name), A.field('Description', desc)),
          h('div', { class: 'notice' }, h('strong', null, 'In plain words, members with this role can:'), summary),
          held && !me.user.is_super_admin ? h('div', { class: 'notice warn' }, 'You hold this role, so you cannot change its permissions.') : null,
          !me.user.is_super_admin && !readOnly ? h('div', { class: 'hint' }, 'Only the Super Admin can grant team and role management.') : null, sets),
        actions: readOnly ? [{ label: 'Close' }] : [{ label: 'Cancel' }, { label: role ? 'Save role' : 'Create role', kind: 'btn-primary', onClick: function (close) {
          var body = { name: name.value, description: desc.value };
          if (!held || me.user.is_super_admin) body.permissions = boxes.filter(function (b) { return b.checked; }).map(function (b) { return b.value; });
          A.api(role ? 'PATCH' : 'POST', '/api/admin/roles' + (role ? '/' + role.id : ''), body).then(function () { close(); A.toast(role ? 'Role saved. Members get the new permissions on their next click.' : 'Role created.', 'ok'); load(); }).catch(A.fail);
          return false;
        } }] });
    }
    load();
  };

  /* ================= ACTIVITY LOG ================= */
  A.pages.activity = function (root) {
    var q = A.qs();
    root.appendChild(A.head('Activity log', 'Sign-ins, changes and downloads. Entries cannot be edited or deleted.'));
    var f = {
      user: A.select([{ value: '', label: 'Everyone' }], q.user, { 'aria-label': 'Team member' }),
      action: A.select([{ value: '', label: 'All actions' }].concat(['auth', 'team', 'role', 'application', 'vacancy', 'entry', 'block', 'media', 'settings', 'site', 'logs'].map(function (x) { return { value: x, label: A.label(x) }; })), q.action, { 'aria-label': 'Action type' }),
      from: A.input(q.from || '', { type: 'date', 'aria-label': 'From date' }), to: A.input(q.to || '', { type: 'date', 'aria-label': 'To date' })
    };
    var usersP = A.canAny(['users.view', 'users.manage']) ? A.api('GET', '/api/admin/users').then(function (r) { r.users.forEach(function (u) { var o = h('option', { value: u.id }, u.full_name ? u.full_name + ' (' + u.email + ')' : u.email); if (u.id === q.user) o.selected = true; f.user.appendChild(o); }); }).catch(function () {}) : Promise.resolve();
    if (!A.canAny(['users.view', 'users.manage'])) f.user.style.display = 'none';
    root.appendChild(h('div', { class: 'filters' }, f.user, f.action, f.from, f.to));
    var list = h('div'); root.appendChild(list);
    var page = Number(q.page || 1);
    function params() { return { user: f.user.value, action: f.action.value, from: f.from.value, to: f.to.value }; }
    function ctxView(c) {
      var keys = c ? Object.keys(c) : []; if (!keys.length) return '—';
      var short = keys.slice(0, 3).map(function (k) { var v = c[k]; return k + ': ' + (typeof v === 'object' ? JSON.stringify(v) : String(v)); }).join(' · ');
      return h('details', null, h('summary', null, short.length > 70 ? short.slice(0, 70) + '…' : short), h('pre', { class: 'json mono' }, JSON.stringify(c, null, 2)));
    }
    function load() {
      A.clear(list).appendChild(loading());
      A.setQs(Object.assign(params(), { page: page > 1 ? page : '' }), true);
      A.api('GET', '/api/admin/activity', undefined, { params: Object.assign(params(), { page: page, per: 50 }) }).then(function (r) {
        A.clear(list);
        list.appendChild(A.table([
          { label: 'When', render: function (x) { return h('span', { style: { whiteSpace: 'nowrap' } }, A.dateTime(x.created_at)); } },
          { label: 'Who', render: function (x) { return x.actor_email || h('span', { class: 'hint' }, 'Website visitor / system'); } },
          { label: 'Action', render: function (x) { return h('span', { class: 'mono' }, x.action); } },
          { label: 'Target', render: function (x) { return x.target_type ? h('span', null, x.target_type, x.target_id ? h('div', { class: 'hint mono' }, x.target_id.length > 40 ? x.target_id.slice(0, 40) + '…' : x.target_id) : null) : '—'; } },
          { label: 'Details', render: function (x) { return ctxView(x.context); } }
        ], r.items, { empty: 'No activity matches these filters.' }));
        list.appendChild(A.pager(r.total, r.page, r.per, function (p) { page = p; load(); }));
      }).catch(function (e) { errorBox(list, e); });
    }
    [f.user, f.action, f.from, f.to].forEach(function (el) { el.addEventListener('change', function () { page = 1; load(); }); });
    usersP.then(load);
  };

  /* ================= WEBSITE SETTINGS ================= */
  var GOOGLE_ERRORS = {
    state: 'The connection took too long or the link was reused. Press “Connect Google” again.',
    session: 'Finish the Google sign-in in the same browser where you pressed “Connect Google”, then try again.',
    denied: 'Google access was not allowed. Press “Connect Google” and choose Allow.',
    forbidden: 'Only members who can change website settings can connect Google.',
    exchange: 'Google did not accept the sign-in. Try again; if it repeats, check the OAuth client in Google Cloud.',
    scopes: 'Tick both permissions on Google’s screen (send email and manage calendar events), then try again.',
    no_refresh: 'Google did not return a lasting connection. Remove NAFEER from myaccount.google.com → Security → Third-party access, then connect again.',
    code: 'Google returned without a sign-in code. Try again.', google: 'Google reported an error. Try again.'
  };
  function integrationsPanel() {
    var box = h('div', null, loading());
    var el = h('section', { class: 'panel', id: 'set-integrations' }, h('div', { class: 'panel-head' }, h('div', null, h('h2', null, 'Integrations · Google account'), h('div', { class: 'hint' }, 'Sends interview invitations and assessments from Gmail and creates Google Meet links in Google Calendar.'))), box);
    var q = A.qs();
    if (q.google === 'connected') { A.toast('Google connected.', 'ok'); A.setQs({ google: '' }, true); }
    if (q.google_error) { A.setQs({ google_error: '', detail: '' }, true); }
    function load() {
      A.clear(box).appendChild(loading());
      A.api('GET', '/api/admin/google/status').then(function (s) {
        A.clear(box);
        if (q.google_error) { box.appendChild(h('div', { class: 'notice error' }, GOOGLE_ERRORS[q.google_error] || ('Google connection failed (' + q.google_error + ').'))); q.google_error = null; }
        if (!s.configured) { box.appendChild(h('div', { class: 'notice warn' }, 'The Google sign-in keys are missing on the server (GOOGLE_OAUTH_CLIENT_ID / GOOGLE_OAUTH_CLIENT_SECRET in Vercel).')); return; }
        var connectBtn = h('button', { type: 'button', class: 'btn btn-primary', onclick: function (e) { A.busy(e.currentTarget, A.api('GET', '/api/admin/google/connect')).then(function (r) { location.href = r.url; }).catch(A.fail); } }, s.needs_reconnect ? 'Reconnect Google' : s.connected ? 'Switch account' : 'Connect Google');
        var disc = h('button', { type: 'button', class: 'btn btn-danger', onclick: function (e) { var b = e.currentTarget; A.confirm({ title: 'Disconnect Google?', text: 'Interview invitations and assessment emails stop until Google is connected again. Scheduled interviews stay in the calendar.', ok: 'Disconnect', danger: true }).then(function (ok) { if (ok) A.busy(b, A.api('POST', '/api/admin/google/disconnect', {})).then(function () { A.toast('Google disconnected.', 'ok'); load(); }).catch(A.fail); }); } }, 'Disconnect');
        if (s.connected) {
          box.appendChild(h('div', { class: 'notice ok' }, h('strong', null, 'Connected: ' + (s.email || 'Google account')), ' · since ' + A.dateTime(s.connected_at) + (s.connected_by ? ' by ' + s.connected_by : '')));
        } else if (s.needs_reconnect) {
          box.appendChild(h('div', { class: 'notice warn' }, h('strong', null, 'Reconnect Google. '), s.problem || '', s.email ? ' (was ' + s.email + ')' : ''));
        } else {
          box.appendChild(h('div', { class: 'notice' }, 'Not connected. Press “Connect Google”, sign in as nafeerdigital@gmail.com and allow both permissions. You come straight back here.'));
        }
        if (s.can_manage) box.appendChild(h('div', { class: 'btn-row' }, connectBtn, s.connected || s.needs_reconnect ? disc : null));
        else box.appendChild(h('p', { class: 'hint' }, 'Only members who can change website settings can connect or disconnect Google.'));
        box.appendChild(h('p', { class: 'hint' }, 'While the Google app is in testing mode Google ends the connection after 7 days; this page then shows “Reconnect Google”. Publishing the app in Google Cloud (OAuth consent screen → Publish) removes that limit.'));
      }).catch(function (e) { errorBox(box, e); });
    }
    load();
    return el;
  }
  var TPL_LABELS = { receipt_en: 'Application received (automatic) · English', receipt_ar: 'Application received (automatic) · Arabic', interview_en: 'Interview invitation · English', interview_ar: 'Interview invitation · Arabic', assessment_en: 'Assessment · English', assessment_ar: 'Assessment · Arabic', rejection_en: 'Rejection · English', rejection_ar: 'Rejection · Arabic', acceptance_en: 'Acceptance / offer · English', acceptance_ar: 'Acceptance / offer · Arabic' };
  function templatesPanel() {
    var box = h('div', null, loading());
    var el = h('section', { class: 'panel', id: 'set-email-templates' }, h('div', { class: 'panel-head' }, h('div', null, h('h2', null, 'Email templates'), h('div', { class: 'hint' }, 'Used to write applicant emails automatically: the “application received” email (sent on its own after every application), interview invitations, assessments, rejections and offers. Staff can edit each email before sending.'))), box);
    A.api('GET', '/api/admin/email-templates').then(function (r) {
      A.clear(box);
      var settings = r.settings || { receipt_email: true };
      var rc = A.check('Send the “We received your application” email automatically after every application', settings.receipt_email);
      rc.input.addEventListener('change', function () {
        var want = rc.input.checked; rc.input.disabled = true;
        A.api('PUT', '/api/admin/recruitment/settings', { receipt_email: want }).then(function () { A.toast(want ? 'Automatic receipt emails are on.' : 'Automatic receipt emails are off.', 'ok'); }).catch(function (e) { rc.input.checked = !want; A.fail(e); }).finally(function () { rc.input.disabled = false; });
      });
      box.appendChild(h('div', { class: 'field', id: 'set-receipt-email' }, rc.el, h('div', { class: 'hint' }, 'Sent from the connected Google account in the language the applicant used. If Google is not connected or sending fails, the application is still saved and its page shows “Receipt email not sent” with a button to send it later.')));
      box.appendChild(h('p', { class: 'hint' }, 'Placeholders: ', r.placeholders.map(function (p) { return h('code', { class: 'ph-tag' }, '{' + p + '}'); }), ' — {name} and {position} work in every email; {meet_link} is required in interview emails; {type}, {task} and {deadline} are for assessments.'));
      var eds = {};
      Object.keys(TPL_LABELS).forEach(function (k) {
        var rtl = /_ar$/.test(k);
        var t = r.templates[k];
        var subj = A.input(t.subject, { maxlength: '200', dir: rtl ? 'rtl' : null }); var body = A.textarea(t.body, { rows: 12, dir: rtl ? 'rtl' : null });
        eds[k] = { subject: subj, body: body };
        box.appendChild(h('details', { class: 'tpl', open: k === 'receipt_en' ? true : null }, h('summary', null, TPL_LABELS[k], t.customised ? h('span', { class: 'badge b-new', style: { marginLeft: '.5rem' } }, 'Customised') : h('span', { class: 'badge', style: { marginLeft: '.5rem' } }, 'Default')),
          A.field('Subject', subj), A.field('Text', body),
          h('button', { type: 'button', class: 'btn btn-sm btn-ghost', onclick: function () { subj.value = r.defaults[k].subject; body.value = r.defaults[k].body; } }, 'Reset to default')));
      });
      box.appendChild(h('div', { class: 'btn-row' }, h('button', { type: 'button', class: 'btn btn-primary', onclick: function (e) {
        var out = {}; Object.keys(eds).forEach(function (k) { out[k] = { subject: eds[k].subject.value, body: eds[k].body.value }; });
        A.busy(e.currentTarget, A.api('PUT', '/api/admin/email-templates', { templates: out })).then(function () { A.toast('Email templates saved.', 'ok'); }).catch(A.fail);
      } }, 'Save templates')));
    }).catch(function (e) { errorBox(box, e); });
    return el;
  }

  A.pages.settings = function (root) {
    root.appendChild(A.head('Website settings', 'Brand, contact details, footer, social links, integrations and email templates. Website changes go live on the next publish.'));
    if (A.canAny(['settings.edit', 'recruitment.interview'])) root.appendChild(integrationsPanel());
    if (A.canAny(['settings.edit', 'recruitment.interview'])) root.appendChild(templatesPanel());
    if (location.hash) setTimeout(function () { var t = document.querySelector(location.hash); if (t) t.scrollIntoView(); }, 600);
    var body = h('div', null, loading()); root.appendChild(body);
    if (!A.canAny(['settings.edit', 'seo.edit'])) { A.clear(body); return; }
    A.api('GET', '/api/admin/settings').then(function (r) {
      A.clear(body);
      var S = r.settings;
      function panel(key, title, hint, fields, collect) {
        var allowed = r.can[key];
        var meta = r.meta[key];
        var save = h('button', { class: 'btn btn-primary', type: 'button', onclick: function (e) {
          var value; try { value = collect(); } catch (err) { return A.toast(err.message, 'error'); }
          A.busy(e.currentTarget, A.api('PUT', '/api/admin/settings/' + key, { value: value })).then(function () { A.toast('Saved. Publish the website to apply it.', 'ok'); }).catch(A.fail);
        } }, 'Save');
        var p = h('section', { class: 'panel', id: 'set-' + key }, h('div', { class: 'panel-head' }, h('div', null, h('h2', null, title), hint ? h('div', { class: 'hint' }, hint) : null), meta ? h('span', { class: 'hint' }, 'Changed ' + A.dateTime(meta.updated_at)) : h('span', { class: 'hint' }, 'Default')),
          fields, allowed ? save : h('div', { class: 'hint' }, 'You cannot change this section.'));
        if (!allowed) p.querySelectorAll('input,textarea,select,button.btn-sm').forEach(function (el) { el.disabled = true; });
        body.appendChild(p);
      }
      function inp(v, a) { return A.input(v, a); }

      var s = S.site || {};
      var site = { name_en: inp(s.name_en), name_ar: inp(s.name_ar), logo: inp(s.logo), logo_width: inp(s.logo_width, { type: 'number' }), logo_height: inp(s.logo_height, { type: 'number' }), emblem: inp(s.emblem), favicon: inp(s.favicon), theme_color: inp(s.theme_color, { type: 'text', placeholder: '#32131B' }) };
      panel('site', 'Brand', 'Site name, logo and colours. Use paths like /assets/images/brand/nafeer-logo.webp or a media library URL.',
        h('div', null, A.bi('Site name', site.name_en, site.name_ar), h('div', { class: 'grid-3' }, A.field('Logo', site.logo), A.field('Logo width (px)', site.logo_width), A.field('Logo height (px)', site.logo_height)),
          h('div', { class: 'grid-3' }, A.field('Header emblem', site.emblem), A.field('Favicon', site.favicon), A.field('Theme colour', site.theme_color, 'Hex, e.g. #32131B'))),
        function () { return { name_en: site.name_en.value, name_ar: site.name_ar.value, logo: site.logo.value, logo_width: Number(site.logo_width.value) || null, logo_height: Number(site.logo_height.value) || null, emblem: site.emblem.value, favicon: site.favicon.value, theme_color: site.theme_color.value.trim() }; });

      var c = S.contact || {};
      var contact = { email: inp(c.email, { type: 'email' }), phone_display: inp(c.phone_display), whatsapp_number: inp(c.whatsapp_number, { inputmode: 'numeric' }), location_en: inp(c.location_en), location_ar: inp(c.location_ar), languages_en: inp(c.languages_en), languages_ar: inp(c.languages_ar) };
      panel('contact', 'Contact details', 'Shown in the footer, contact page and structured data.',
        h('div', null, h('div', { class: 'grid-3' }, A.field('Email', contact.email), A.field('Phone (as displayed)', contact.phone_display), A.field('WhatsApp number', contact.whatsapp_number, 'Digits only, with country code, e.g. 601170066150')),
          A.bi('Location', contact.location_en, contact.location_ar), A.bi('Languages', contact.languages_en, contact.languages_ar)),
        function () { var o = {}; Object.keys(contact).forEach(function (k) { o[k] = contact[k].value; }); return o; });

      var social = A.struct((S.social && S.social.links) || [], { itemTemplate: { label: '', label_ar: '', url: '' } });
      panel('social', 'Social links', 'Profiles linked from the footer and the organisation schema. Full https:// URLs.', social.el,
        function () { return { links: social.get().filter(function (x) { return x.label || x.url; }) }; });

      var ft = S.footer || {};
      var footer = { tagline_en: A.textarea(ft.tagline_en, { rows: 2 }), tagline_ar: A.textarea(ft.tagline_ar, { rows: 2 }), rights_en: inp(ft.rights_en), rights_ar: inp(ft.rights_ar) };
      var svcBoxes = (r.services || []).map(function (x) { return A.check(x.title_en + (x.status !== 'published' ? ' (' + x.status + ')' : ''), (ft.services || []).indexOf(x.slug) > -1, { value: x.slug }); });
      panel('footer', 'Footer', null,
        h('div', null, A.bi('Footer text', footer.tagline_en, footer.tagline_ar), A.bi('Rights line', footer.rights_en, footer.rights_ar),
          h('div', { class: 'field' }, h('div', { class: 'lbl' }, 'Services listed in the footer'), h('div', { class: 'checks' }, svcBoxes.map(function (b) { return b.el; })))),
        function () { return { tagline_en: footer.tagline_en.value, tagline_ar: footer.tagline_ar.value, rights_en: footer.rights_en.value, rights_ar: footer.rights_ar.value, services: svcBoxes.filter(function (b) { return b.input.checked; }).map(function (b) { return b.input.value; }) }; });

      var sd = S.seo_defaults || {};
      var seo = { og_image_en: inp(sd.og_image_en), og_image_ar: inp(sd.og_image_ar), google_site_verification: inp(sd.google_site_verification), author_name_en: inp(sd.author_name_en), author_name_ar: inp(sd.author_name_ar) };
      panel('seo_defaults', 'SEO defaults', 'Used by every page without its own override (edit per-page SEO under SEO).',
        h('div', null, A.bi('Default share image', seo.og_image_en, seo.og_image_ar, '1200×630 JPG. Path or media URL.'), A.bi('Article author name', seo.author_name_en, seo.author_name_ar), A.field('Google Search Console verification code', seo.google_site_verification, 'Only the content value of the google-site-verification meta tag.')),
        function () { var o = {}; Object.keys(seo).forEach(function (k) { o[k] = seo[k].value; }); return o; });

      var an = S.announcement || {};
      var annOn = A.check('Show the announcement bar', an.enabled);
      var ann = { text_en: inp(an.text_en), text_ar: inp(an.text_ar), link_en: inp(an.link_en), link_ar: inp(an.link_ar) };
      panel('announcement', 'Announcement bar', 'A short message at the top of every page, e.g. “We are hiring”.',
        h('div', null, h('div', { class: 'field' }, annOn.el), A.bi('Text', ann.text_en, ann.text_ar), A.bi('Link', ann.link_en, ann.link_ar, 'Optional. A site path like /en/careers/ or a full URL.')),
        function () { return { enabled: annOn.input.checked, text_en: ann.text_en.value, text_ar: ann.text_ar.value, link_en: ann.link_en.value, link_ar: ann.link_ar.value }; });

      var ga = S.analytics || {};
      var gaId = inp(ga.ga4_measurement_id, { placeholder: 'G-XXXXXXXXXX' }); var vwa = A.check('Vercel Web Analytics is enabled for this project', ga.vercel_web_analytics);
      var envClarity = (r.env && r.env.clarity_project_id) || '';
      var clId = inp(ga.clarity_project_id, { placeholder: envClarity || 'e.g. zv9qxe5dwp' });
      panel('analytics', 'Tracking', 'Adds the Google Analytics 4 tag and the Microsoft Clarity tag to every public page (never the admin) on the next publish. Reports inside the admin need the server credentials described on the Analytics page.',
        h('div', null, A.field('GA4 measurement ID', gaId), A.field('Microsoft Clarity project ID', clId, envClarity ? 'Leave empty to use the server default (' + envClarity + '). Find it in Clarity → Settings → Overview.' : 'The short code from Clarity → Settings → Overview. Empty = no Clarity tag.'), h('div', { class: 'field' }, vwa.el)),
        function () { return { ga4_measurement_id: gaId.value.trim(), clarity_project_id: clId.value.trim(), vercel_web_analytics: vwa.input.checked }; });

      body.appendChild(h('section', { class: 'panel' }, h('h2', null, 'Languages'), h('p', null, 'The website is published in English (default, at /) and Arabic (right-to-left, at /ar/). Every page exists in both languages, so both stay enabled.')));
    }).catch(function (e) { errorBox(body, e); });
  };

  /* ================= ANALYTICS ================= */
  var STATUS_ORDER = ['new', 'under_review', 'shortlisted', 'assessment', 'interview', 'hired', 'rejected'];
  var LAST = { analytics: null, clarity: null, gsc: null };
  function csvCell(v) { v = v === null || v === undefined ? '' : String(v); return /[",\n\r]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }
  A.analyticsCsv = function (last) {
    var rows = [['Section', 'Item', 'Metric', 'Value']];
    var add = function (sec, item, metric, val) { rows.push([sec, item, metric, val]); };
    var d = last.analytics;
    if (d && d.recruitment) {
      var rc = d.recruitment;
      add('Recruitment', 'All time', 'Applications', rc.total_all_time);
      STATUS_ORDER.forEach(function (k) { add('Recruitment', 'Current status', A.label(k), rc.by_status[k] || 0); });
      rc.funnel.forEach(function (f) { add('Recruitment', 'Funnel', f.stage, f.count); });
      rc.by_vacancy.forEach(function (v) { add('Recruitment', v.title, 'Applications', v.total); add('Recruitment', v.title, 'Shortlisted or further', v.shortlisted); add('Recruitment', v.title, 'Hired', v.hired); });
      rc.trend.forEach(function (t) { add('Recruitment', t.day, 'Applications per day', t.total); });
    }
    var c = last.clarity && last.clarity.data;
    if (c) {
      add('Microsoft Clarity (last 3 days)', 'Totals', 'Sessions', c.sessions); add('Microsoft Clarity (last 3 days)', 'Totals', 'Users', c.users);
      add('Microsoft Clarity (last 3 days)', 'Totals', 'Pages per session', c.pages_per_session); add('Microsoft Clarity (last 3 days)', 'Totals', 'Scroll depth %', c.scroll_depth);
      if (c.dead_clicks) add('Microsoft Clarity (last 3 days)', 'Totals', 'Dead-click sessions', c.dead_clicks.sessions);
      if (c.rage_clicks) add('Microsoft Clarity (last 3 days)', 'Totals', 'Rage-click sessions', c.rage_clicks.sessions);
      (c.top_pages || []).forEach(function (x) { add('Microsoft Clarity (last 3 days)', x.label, 'Page sessions', x.value); });
      (c.referrers || []).forEach(function (x) { add('Microsoft Clarity (last 3 days)', x.label, 'Referrer sessions', x.value); });
    }
    var g = last.gsc && last.gsc.data;
    if (g) {
      var sec = 'Google Search (' + g.range.start + ' to ' + g.range.end + ')';
      ['clicks', 'impressions', 'ctr', 'position'].forEach(function (k) { add(sec, 'Totals', k === 'ctr' ? 'CTR %' : A.label(k), g.totals[k]); });
      (g.queries || []).forEach(function (x) { add(sec, x.query, 'Clicks', x.clicks); add(sec, x.query, 'Impressions', x.impressions); add(sec, x.query, 'Position', x.position); });
      (g.pages || []).forEach(function (x) { add(sec, x.page, 'Clicks', x.clicks); add(sec, x.page, 'Impressions', x.impressions); add(sec, x.page, 'Position', x.position); });
    }
    return rows.map(function (r) { return r.map(csvCell).join(','); }).join('\r\n');
  };
  function downloadCsv() {
    var csv = '\ufeff' + A.analyticsCsv(LAST);
    var url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    var d = new Date(); var name = 'nafeer-analytics-' + d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2) + '.csv';
    var a = h('a', { href: url, download: name, style: { display: 'none' } }); document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(url); a.remove(); }, 4000);
  }
  A.pages.analytics = function (root) {
    var q = A.qs(); var days = Number(q.days || 90);
    var range = A.select([30, 90, 180, 365].map(function (d) { return { value: d, label: 'Last ' + d + ' days' }; }), days, { 'aria-label': 'Period' });
    var csvBtn = h('button', { type: 'button', class: 'btn no-print', onclick: downloadCsv }, 'Download CSV');
    var pdfBtn = h('button', { type: 'button', class: 'btn no-print', onclick: function () { window.print(); } }, 'Save as PDF');
    root.appendChild(A.head('Analytics', 'Real figures only: recruitment from the database, website behaviour from Microsoft Clarity, search rankings from Google Search Console and traffic from Google Analytics when connected.', [range, csvBtn, pdfBtn]));
    root.appendChild(h('div', { class: 'print-only print-head' }, 'NAFEER DIGITAL · Analytics report · ' + new Date().toLocaleString('en-GB')));
    if (A.can('analytics.view')) root.appendChild(A.claritySection());
    if (A.canAny(['analytics.view', 'seo.view'])) root.appendChild(A.gscSection());
    var body = h('div', null, loading()); root.appendChild(body);
    range.addEventListener('change', function () { days = Number(range.value); A.setQs({ days: days }, true); load(); });
    function load() {
      if (!A.canAny(['analytics.view', 'applications.view'])) { A.clear(body); return; }
      A.clear(body).appendChild(loading());
      A.api('GET', '/api/admin/analytics', undefined, { params: { days: days } }).then(function (d) {
        LAST.analytics = d;
        A.clear(body);
        if (d.web) body.appendChild(webPanel(d.web));
        if (d.recruitment) {
          var rc = d.recruitment; var inRange = rc.trend.reduce(function (s, t) { return s + t.total; }, 0);
          body.appendChild(h('div', { class: 'cards' },
            stat('Applications, last ' + d.days + ' days', inRange), stat('All time', rc.total_all_time),
            stat('Shortlisted or further', (rc.funnel[2] || {}).count || 0), stat('Hired', (rc.funnel[rc.funnel.length - 1] || {}).count || 0)));
          body.appendChild(h('section', { class: 'panel' }, h('div', { class: 'panel-head' }, h('h2', null, 'Applications per day')),
            inRange ? A.lineChart(rc.trend.map(function (t) { return { v: t.total, label: A.date(t.day).replace(/ \d{4}$/, '') }; }), { label: 'Applications per day' }) : h('div', { class: 'empty' }, 'No applications in this period yet.')));
          body.appendChild(h('div', { class: 'grid-2' },
            h('section', { class: 'panel' }, h('h2', null, 'Hiring funnel'), h('p', { class: 'hint' }, 'Active (not archived) applications by the furthest stage reached.'), A.bars(rc.funnel.map(function (f) { return { label: f.stage, value: f.count }; }), { alt: true })),
            h('section', { class: 'panel' }, h('h2', null, 'Current status'), A.bars(STATUS_ORDER.map(function (k) { return { label: A.label(k), value: rc.by_status[k] || 0 }; })))));
          body.appendChild(h('section', { class: 'panel' }, h('h2', null, 'By vacancy'), A.table([
            { label: 'Vacancy', render: function (v) { return v.title; } }, { label: 'Status', render: function (v) { return A.badge(v.status); } },
            { label: 'Applications', render: function (v) { return String(v.total); } }, { label: 'Shortlisted+', render: function (v) { return String(v.shortlisted); } }, { label: 'Hired', render: function (v) { return String(v.hired); } }
          ], rc.by_vacancy, { empty: 'No vacancies yet.' })));
        }
        if (d.content) {
          var c = d.content;
          body.appendChild(h('section', { class: 'panel' }, h('h2', null, 'Website content'), A.table([
            { label: 'Type', key: 'type' }, { label: 'Published', key: 'published' }, { label: 'Drafts', key: 'draft' }, { label: 'Scheduled', key: 'scheduled' }
          ], [['Services', c.service], ['Portfolio projects', c.project], ['Blog articles', c.article]].map(function (x) { return { type: x[0], published: String(x[1].published), draft: String(x[1].draft), scheduled: String(x[1].scheduled) }; }))));
        }
      }).catch(function (e) { errorBox(body, e); });
    }
    function stat(k, v) { return h('div', { class: 'card' }, h('div', { class: 'k' }, k), h('div', { class: 'v' }, String(v))); }
    function webPanel(w) {
      var p = h('section', { class: 'panel' }, h('div', { class: 'panel-head' }, h('h2', null, 'Website traffic'), w.ga4_configured ? h('span', { class: 'badge b-active' }, 'Google Analytics connected') : h('span', { class: 'badge' }, 'Not connected')));
      if (!w.ga4_configured) {
        p.appendChild(h('div', { class: 'notice' }, h('strong', null, 'Connect Google Analytics 4 to see visitors here. '), 'No traffic numbers are shown until real data is available.'));
        p.appendChild(h('ol', null,
          h('li', null, 'In Website settings → Tracking, add the GA4 measurement ID (G-…) and publish, so the site starts collecting data.'),
          h('li', null, 'In Google Cloud, create a service account and enable the “Google Analytics Data API”. Create a JSON key.'),
          h('li', null, 'In Google Analytics → Admin → Property access management, add the service account email with the Viewer role.'),
          h('li', null, 'In Vercel → Project → Settings → Environment Variables, set GA4_PROPERTY_ID (numeric property ID), GA4_CLIENT_EMAIL and GA4_PRIVATE_KEY from the JSON key, then redeploy.')));
        if (w.vercel_web_analytics) p.appendChild(h('p', { class: 'hint' }, 'Vercel Web Analytics is on: open the Vercel dashboard → Analytics for page views.'));
        return p;
      }
      if (w.ga4_error) { p.appendChild(h('div', { class: 'notice error' }, w.ga4_error)); return p; }
      var g = w.ga4;
      var users = g.daily.reduce(function (s, x) { return s + x.users; }, 0); var views = g.daily.reduce(function (s, x) { return s + x.views; }, 0);
      p.appendChild(h('div', { class: 'cards' }, stat('Page views', views), stat('Users (sum of daily)', users)));
      p.appendChild(A.lineChart(g.daily.map(function (x) { return { v: x.views, label: A.date(x.day).replace(/ \d{4}$/, '') }; }), { label: 'Page views per day' }));
      p.appendChild(h('div', { class: 'grid-2' },
        h('div', null, h('h3', null, 'Top pages'), A.bars(g.top_pages.map(function (x) { return { label: x.path, value: x.views }; }))),
        h('div', null, h('h3', null, 'Traffic sources'), A.bars(g.channels.map(function (x) { return { label: x.channel, value: x.sessions }; }), { alt: true }))));
      return p;
    }
    load();
  };

  /* ================= MICROSOFT CLARITY + GOOGLE SEARCH CONSOLE (shared by Analytics and SEO) ================= */
  function fmt(n) { return n === null || n === undefined ? '—' : Number(n).toLocaleString('en-GB'); }
  function kpi(k, v, sub) { return h('div', { class: 'card' }, h('div', { class: 'k' }, k), h('div', { class: 'v' }, v), sub ? h('div', { class: 'hint' }, sub) : null); }
  function delta(cur, prev, lowerIsBetter) {
    if (prev === null || prev === undefined || cur === null || cur === undefined || !prev) return null;
    var d = (cur - prev) / prev * 100; var good = lowerIsBetter ? d < 0 : d > 0;
    return (d > 0 ? '▲ ' : d < 0 ? '▼ ' : '') + Math.abs(d).toFixed(1) + '% vs previous 28 days' + (Math.abs(d) >= 0.05 ? (good ? ' (better)' : ' (worse)') : '');
  }
  function updatedLine(r, label) {
    return h('p', { class: 'hint' }, (r.fetched_at ? 'Updated ' + A.dateTime(r.fetched_at) : 'Not fetched yet') + ' · saved for ' + (r.cache_hours || 6) + ' h' + (label ? ' · ' + label : ''));
  }
  function section(title, loader) {
    var badge = h('span', { class: 'badge' }, '…');
    var refresh = h('button', { type: 'button', class: 'btn btn-sm', onclick: function () { load(true); } }, 'Refresh');
    var box = h('div', null, loading());
    var el = h('section', { class: 'panel' }, h('div', { class: 'panel-head' }, h('h2', null, title), h('div', { class: 'btn-row' }, badge, refresh)), box);
    function load(force) { A.clear(box).appendChild(loading()); refresh.disabled = true; loader(force, box, badge).catch(function (e) { errorBox(box, e); }).finally(function () { refresh.disabled = false; }); }
    load(false);
    return el;
  }
  function setBadge(b, ok, text) { b.className = 'badge' + (ok ? ' b-active' : ''); b.textContent = text; }

  A.claritySection = function () {
    return section('Microsoft Clarity · last 3 days', function (force, box, badge) {
      return A.api('GET', '/api/admin/insights/clarity', undefined, { params: { refresh: force ? 1 : '' } }).then(function (r) {
        LAST.clarity = r;
        A.clear(box);
        var open = h('a', { class: 'btn btn-sm', href: r.dashboard_url, target: '_blank', rel: 'noopener' }, 'Open Clarity ↗');
        if (!r.connected) {
          setBadge(badge, false, r.tracking ? 'Tracking on · reports not connected' : 'Not connected');
          box.appendChild(h('div', { class: 'notice' }, h('strong', null, r.tracking ? 'The Clarity tag is on the website (project ' + r.project_id + '). ' : 'Clarity is not set up. '), 'Numbers appear here once the Data Export token is configured. Recordings and heatmaps are always available in Clarity itself.'));
          box.appendChild(h('ol', null,
            r.tracking ? null : h('li', null, 'Website settings → Tracking: enter the Clarity project ID, then Publish.'),
            h('li', null, 'In Clarity → Settings → Data Export → Generate new API token (project admins only).'),
            h('li', null, 'In Vercel → Project → Settings → Environment Variables, add CLARITY_API_TOKEN (Production) and redeploy.')));
          box.appendChild(h('div', { class: 'btn-row' }, open));
          return;
        }
        setBadge(badge, !r.error || r.data, r.error && !r.data ? 'Error' : 'Connected');
        if (r.error) box.appendChild(h('div', { class: 'notice ' + (r.data ? 'warn' : 'error') }, r.error + (r.data ? ' Showing the last saved figures.' : '')));
        if (r.note) box.appendChild(h('div', { class: 'notice' }, r.note));
        var d = r.data;
        if (!d) { box.appendChild(h('div', { class: 'btn-row' }, open)); return; }
        var clickLine = function (c) { return c ? fmt(c.sessions) + ' sessions' + (c.percent !== null ? ' (' + c.percent + '%)' : '') : '—'; };
        box.appendChild(h('div', { class: 'cards' },
          kpi('Sessions', fmt(d.sessions), d.bot_sessions ? fmt(d.bot_sessions) + ' bot sessions excluded' : null),
          kpi('Users', fmt(d.users)),
          kpi('Pages per session', d.pages_per_session === null ? '—' : String(d.pages_per_session)),
          kpi('Scroll depth', d.scroll_depth === null ? '—' : d.scroll_depth + '%', 'Average'),
          kpi('Dead clicks', clickLine(d.dead_clicks), d.dead_clicks && d.dead_clicks.total !== null ? fmt(d.dead_clicks.total) + ' clicks' : null),
          kpi('Rage clicks', clickLine(d.rage_clicks), d.rage_clicks && d.rage_clicks.total !== null ? fmt(d.rage_clicks.total) + ' clicks' : null)));
        if (d.engagement) box.appendChild(h('p', { class: 'hint' }, 'Engagement time: ' + fmt(d.engagement.active_seconds) + ' s active of ' + fmt(d.engagement.total_seconds) + ' s total (per Clarity).'));
        var share = function (list) { var tot = list.reduce(function (s, x) { return s + (Number(x.value) || 0); }, 0); return function (x) { return tot ? (Math.round(x.value / tot * 1000) / 10) + '%' : '—'; }; };
        var pShare = share(d.top_pages), rShare = share(d.referrers);
        box.appendChild(h('div', { class: 'grid-2' },
          h('div', null, h('h3', null, 'Top pages'), A.table([
            { label: 'Page', render: function (x) { return x.label.replace(/^https?:\/\/[^/]+/, '') || '/'; } }, { label: 'Sessions', render: function (x) { return fmt(x.value); } }, { label: 'Share', render: pShare }
          ], d.top_pages, { empty: 'No page data yet.' })),
          h('div', null, h('h3', null, 'Referrers'), A.table([
            { label: 'Source', render: function (x) { return x.label || 'Direct'; } }, { label: 'Sessions', render: function (x) { return fmt(x.value); } }, { label: 'Share', render: rShare }
          ], d.referrers, { empty: 'No referrer data yet.' }))));
        box.appendChild(updatedLine(r, 'Clarity API requests today: ' + r.calls_today + ' of ' + r.daily_budget));
        box.appendChild(h('div', { class: 'btn-row' }, open));
      });
    });
  };

  A.gscSection = function () {
    return section('Google Search rankings · last 28 days', function (force, box, badge) {
      return A.api('GET', '/api/admin/insights/search-console', undefined, { params: { refresh: force ? 1 : '' } }).then(function (r) {
        LAST.gsc = r;
        A.clear(box);
        var open = h('a', { class: 'btn btn-sm', href: r.console_url, target: '_blank', rel: 'noopener' }, 'Open Search Console ↗');
        if (!r.connected) {
          setBadge(badge, false, 'Not connected');
          box.appendChild(h('div', { class: 'notice' }, h('strong', null, r.key_invalid ? 'The service-account key in GSC_SERVICE_ACCOUNT_JSON could not be read. ' : 'Connect Google Search Console to see clicks, impressions and positions here. '), 'No numbers are shown until real data is available.'));
          box.appendChild(h('ol', null,
            h('li', null, 'Google Cloud console: create (or reuse) a service account, enable the “Google Search Console API”, and create a JSON key.'),
            h('li', null, 'Search Console → Settings → Users and permissions → Add user: the service account email, permission Restricted.'),
            h('li', null, 'Vercel → Environment Variables: GSC_SERVICE_ACCOUNT_JSON = the whole JSON key (or its base64), and GSC_SITE_URL = ' + r.site_url + ' (or https://www.nafeerdigital.com/ for a URL-prefix property). Redeploy.')));
          box.appendChild(h('div', { class: 'btn-row' }, open));
          return;
        }
        setBadge(badge, !r.error || r.data, r.error && !r.data ? 'Error' : 'Connected');
        if (r.error) box.appendChild(h('div', { class: 'notice ' + (r.data ? 'warn' : 'error') }, r.error + (r.data ? ' Showing the last saved figures.' : '')));
        var d = r.data;
        if (!d) { box.appendChild(h('p', { class: 'hint' }, 'Service account: ' + r.service_account_email)); box.appendChild(h('div', { class: 'btn-row' }, open)); return; }
        var t = d.totals, p = d.previous || {};
        box.appendChild(h('div', { class: 'cards' },
          kpi('Clicks', fmt(t.clicks), delta(t.clicks, p.clicks)),
          kpi('Impressions', fmt(t.impressions), delta(t.impressions, p.impressions)),
          kpi('CTR', (t.ctr || 0) + '%', delta(t.ctr, p.ctr)),
          kpi('Average position', t.position === null || t.position === undefined ? '—' : String(t.position), delta(t.position, p.position, true))));
        if (d.daily.length) box.appendChild(A.lineChart(d.daily.map(function (x) { return { v: x.clicks, label: A.date(x.day).replace(/ \d{4}$/, '') }; }), { label: 'Clicks per day', height: 150 }));
        var pos = function (x) { return h('strong', null, String(x.position)); };
        box.appendChild(h('div', { class: 'grid-2' },
          h('div', null, h('h3', null, 'Top queries'), A.table([
            { label: 'Query', key: 'query' }, { label: 'Position', render: pos }, { label: 'Clicks', render: function (x) { return fmt(x.clicks); } }, { label: 'Impr.', render: function (x) { return fmt(x.impressions); } }, { label: 'CTR', render: function (x) { return x.ctr + '%'; } }
          ], d.queries, { empty: 'No queries in this period yet.' })),
          h('div', null, h('h3', null, 'Top pages'), A.table([
            { label: 'Page', render: function (x) { return h('a', { href: x.page, target: '_blank', rel: 'noopener' }, x.page.replace(/^https?:\/\/[^/]+/, '') || '/'); } }, { label: 'Position', render: pos }, { label: 'Clicks', render: function (x) { return fmt(x.clicks); } }, { label: 'Impr.', render: function (x) { return fmt(x.impressions); } }
          ], d.pages, { empty: 'No pages in this period yet.' }))));
        box.appendChild(updatedLine(r, d.range.start + ' to ' + d.range.end + ' · ' + r.site_url));
        box.appendChild(h('div', { class: 'btn-row' }, open));
      });
    });
  };

  /* ================= ACHIEVEMENTS ================= */
  A.pages.achievements = function (root) {
    var q = A.qs(); var state = { data: null };
    var userSel = A.select([{ value: '', label: 'All team members' }], q.user || '', { 'aria-label': 'Team member' });
    var monthIn = A.input(q.month || '', { type: 'month', 'aria-label': 'Month' });
    var catSel = A.select([{ value: '', label: 'All categories' }], q.category || '', { 'aria-label': 'Category' });
    var addBtn = h('button', { type: 'button', class: 'btn btn-primary', style: { display: 'none' }, onclick: function () { edit(null); } }, '+ Add achievement');
    root.appendChild(A.head('Achievements', 'Wins, content, leads, certifications and milestones by each team member.', [addBtn]));
    var filters = h('div', { class: 'filters' }, userSel, monthIn, catSel, h('button', { type: 'button', class: 'btn btn-sm btn-ghost', onclick: function () { userSel.value = ''; monthIn.value = ''; catSel.value = ''; changed(); } }, 'Clear'));
    root.appendChild(filters);
    var body = h('div', null, loading()); root.appendChild(body);
    [userSel, monthIn, catSel].forEach(function (el) { el.addEventListener('change', changed); });
    function changed() { A.setQs({ user: userSel.value, month: monthIn.value, category: catSel.value }, true); load(); }
    function catLabel(k) { var c = (state.data ? state.data.categories : []).find(function (x) { return x.value === k; }); return c ? c.label : A.label(k); }
    function fillSelect(sel, opts, keep) { var v = keep; A.clear(sel); opts.forEach(function (o) { var op = h('option', { value: o.value }, o.label); if (String(o.value) === String(v)) op.selected = true; sel.appendChild(op); }); }
    function load() {
      A.clear(body).appendChild(loading());
      A.api('GET', '/api/admin/achievements', undefined, { params: { user: userSel.value, month: monthIn.value, category: catSel.value } }).then(function (d) {
        state.data = d; A.clear(body);
        addBtn.style.display = d.can.manage ? '' : 'none';
        if (d.scope === 'all') fillSelect(userSel, [{ value: '', label: 'All team members' }].concat(d.members.map(function (m) { return { value: m.id, label: m.name + (m.status !== 'active' ? ' (' + m.status + ')' : '') }; })), userSel.value);
        else userSel.style.display = 'none';
        fillSelect(catSel, [{ value: '', label: 'All categories' }].concat(d.categories), catSel.value);
        if (d.scope === 'mine') body.appendChild(h('div', { class: 'notice' }, 'You are seeing your own achievements. Managers record them for the team.'));
        var pts = d.items.reduce(function (s, x) { return s + (x.points || 0); }, 0);
        body.appendChild(h('div', { class: 'cards' }, kpi('Achievements', fmt(d.items.length), monthIn.value ? 'In ' + monthIn.value : 'All time'), kpi('Points', fmt(pts)), kpi('Team members with achievements', fmt(d.summary.length))));
        body.appendChild(h('section', { class: 'panel' }, h('h2', null, d.scope === 'all' ? 'Leaderboard' : 'My summary'), h('p', { class: 'hint' }, 'Ranked by points, then number of achievements, for the filters above.'), A.table([
          { label: '#', render: function (s) { return String(s.rank); } },
          { label: 'Team member', render: function (s) { return h('button', { type: 'button', class: 'btn btn-ghost btn-sm', onclick: function () { if (d.scope === 'all') { userSel.value = s.user_id; changed(); } } }, s.name); } },
          { label: 'Achievements', render: function (s) { return fmt(s.count); } }, { label: 'Points', render: function (s) { return fmt(s.points); } },
          { label: 'By category', render: function (s) { return h('span', { class: 'hint' }, Object.keys(s.by_category).map(function (k) { return catLabel(k) + ' ' + s.by_category[k]; }).join(' · ')); } },
          { label: 'Latest', render: function (s) { return A.date(s.latest); } }
        ], d.summary, { empty: 'No achievements recorded for these filters yet.' })));
        body.appendChild(h('section', { class: 'panel' }, h('h2', null, 'Achievements'), A.table([
          { label: 'Date', render: function (x) { return A.date(x.achieved_on); } },
          { label: 'Team member', key: 'user_name' },
          { label: 'Achievement', render: function (x) { return h('div', null, h('strong', null, x.title), x.description ? h('div', { class: 'hint' }, x.description) : null, x.link ? h('a', { href: x.link, target: '_blank', rel: 'noopener noreferrer' }, 'Open link ↗') : null); } },
          { label: 'Category', render: function (x) { return h('span', { class: 'badge' }, catLabel(x.category)); } },
          { label: 'Points', render: function (x) { return x.points === null ? '—' : String(x.points); } },
          { label: '', render: function (x) { return d.can.manage ? h('div', { class: 'btn-row' }, h('button', { type: 'button', class: 'btn btn-sm', onclick: function () { edit(x); } }, 'Edit'), h('button', { type: 'button', class: 'btn btn-sm btn-danger', onclick: function () { remove(x); } }, 'Delete')) : ''; } }
        ], d.items, { empty: d.can.manage ? 'Nothing yet. Use “Add achievement” to record the first one.' : 'No achievements recorded yet.' })));
      }).catch(function (e) { errorBox(body, e); });
    }
    function edit(x) {
      var d = state.data; x = x || {};
      var who = A.select([{ value: '', label: 'Choose a team member' }].concat(d.members.filter(function (m) { return m.status === 'active' || m.id === x.user_id; }).map(function (m) { return { value: m.id, label: m.name }; })), x.user_id || userSel.value || '');
      var title = A.input(x.title, { maxlength: '160' });
      var desc = A.textarea(x.description, { rows: 3, maxlength: '2000' });
      var date = A.input(x.achieved_on || new Date().toISOString().slice(0, 10), { type: 'date' });
      var cat = A.select(d.categories, x.category || 'client_win');
      var link = A.input(x.link, { type: 'url', placeholder: 'https://… (optional)' });
      var points = A.input(x.points === null || x.points === undefined ? '' : x.points, { type: 'number', min: '0', max: '1000', placeholder: 'Optional' });
      A.modal({ title: x.id ? 'Edit achievement' : 'Add achievement', body: h('div', null,
        A.field('Team member', who), A.field('Title', title, 'For example: “Signed Al Noor Clinic (SEO retainer)”.'), A.field('Description', desc),
        h('div', { class: 'grid-2' }, A.field('Date', date), A.field('Category', cat)), h('div', { class: 'grid-2' }, A.field('Link', link), A.field('Points', points, '0–1000, optional. Used for the leaderboard.'))),
        actions: [{ label: 'Cancel' }, { label: x.id ? 'Save changes' : 'Add achievement', kind: 'btn-primary', onClick: function (close) {
          var payload = { user_id: who.value, title: title.value, description: desc.value, achieved_on: date.value, category: cat.value, link: link.value.trim(), points: points.value === '' ? null : Number(points.value) };
          (x.id ? A.api('PATCH', '/api/admin/achievements/' + x.id, payload) : A.api('POST', '/api/admin/achievements', payload)).then(function () { A.toast(x.id ? 'Saved.' : 'Achievement added.', 'ok'); close(); load(); }).catch(A.fail);
          return false;
        } }] });
    }
    function remove(x) {
      A.confirm({ title: 'Delete this achievement?', text: '“' + x.title + '” for ' + x.user_name + ' will be removed. This is recorded in the activity log.', ok: 'Delete', danger: true }).then(function (ok) {
        if (!ok) return;
        A.api('DELETE', '/api/admin/achievements/' + x.id).then(function () { A.toast('Deleted.', 'ok'); load(); }).catch(A.fail);
      });
    }
    load();
  };
})();
