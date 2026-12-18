/* NAFEER DIGITAL Admin — administration: team, roles & permissions, activity log, website settings, analytics. */
(function () {
  'use strict';
  var A = window.A, h = A.h;
  function loading() { return h('div', { class: 'loading' }, h('span', { class: 'spinner' }), ' Loading…'); }
  function errorBox(el, e) { A.clear(el).appendChild(h('div', { class: 'notice error' }, e.message)); }
  var MODULE_LABELS = { dashboard: 'Dashboard', recruitment: 'Recruitment', content: 'Website content', media: 'Media', seo: 'SEO', analytics: 'Analytics', settings: 'Settings', team: 'Team', security: 'Security' };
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

  /* ================= ROLES & PERMISSIONS ================= */
  A.pages.roles = function (root) {
    var canManage = A.can('roles.manage'); var me = A.state.me;
    root.appendChild(A.head('Roles & permissions', 'A role is a named set of permissions. Members get the combined permissions of their roles.',
      canManage ? [h('button', { class: 'btn btn-primary', type: 'button', onclick: function () { editor(null); } }, '+ New role')] : null));
    if (!canManage) root.appendChild(h('div', { class: 'notice' }, 'You can view roles. Only members with “Create roles and change permissions” can change them.'));
    var body = h('div', null, loading()); root.appendChild(body);
    var perms = [];
    function load() {
      Promise.all([A.api('GET', '/api/admin/roles'), A.api('GET', '/api/admin/permissions')]).then(function (res) {
        perms = res[1].permissions; A.clear(body);
        body.appendChild(A.table([
          { label: 'Role', render: function (r) { return h('div', null, h('strong', null, r.name), ' ', r.is_system ? h('span', { class: 'badge' }, 'Default') : h('span', { class: 'badge b-new' }, 'Custom'), h('div', { class: 'hint' }, r.description || '')); } },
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
        var all = readOnly ? null : h('button', { type: 'button', class: 'btn btn-sm btn-ghost', onclick: function () { var on = local.some(function (x) { return !x.c.input.checked && !x.c.input.disabled; }); local.forEach(function (x) { if (!x.c.input.disabled) x.c.input.checked = on; }); } }, 'Toggle all');
        return h('fieldset', null, h('legend', null, MODULE_LABELS[mod] || A.label(mod)), all, h('div', { class: 'checks' }, local.map(function (x) { return h('div', null, x.c.el, h('div', { class: 'hint mono' }, x.p.key)); })));
      });
      if (readOnly) { name.disabled = true; desc.disabled = true; }
      A.modal({ title: role ? (readOnly ? role.name : 'Edit role') : 'New role', wide: true,
        body: h('div', null, h('div', { class: 'grid-2' }, A.field('Role name', name), A.field('Description', desc)),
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
  A.pages.settings = function (root) {
    root.appendChild(A.head('Website settings', 'Brand, contact details, footer, social links and site-wide defaults. Changes go live on the next publish.'));
    var body = h('div', null, loading()); root.appendChild(body);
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
      panel('analytics', 'Tracking', 'Adds the Google Analytics 4 tag to every public page on the next publish. Reports inside the admin need the server credentials described on the Analytics page.',
        h('div', null, A.field('GA4 measurement ID', gaId), h('div', { class: 'field' }, vwa.el)),
        function () { return { ga4_measurement_id: gaId.value.trim(), vercel_web_analytics: vwa.input.checked }; });

      body.appendChild(h('section', { class: 'panel' }, h('h2', null, 'Languages'), h('p', null, 'The website is published in English (default, at /) and Arabic (right-to-left, at /ar/). Every page exists in both languages, so both stay enabled.')));
    }).catch(function (e) { errorBox(body, e); });
  };

  /* ================= ANALYTICS ================= */
  var STATUS_ORDER = ['new', 'under_review', 'shortlisted', 'interview', 'hired', 'rejected'];
  A.pages.analytics = function (root) {
    var q = A.qs(); var days = Number(q.days || 90);
    var range = A.select([30, 90, 180, 365].map(function (d) { return { value: d, label: 'Last ' + d + ' days' }; }), days, { 'aria-label': 'Period' });
    root.appendChild(A.head('Analytics', 'Real figures only: recruitment from the database, website traffic from Google Analytics when connected.', [range]));
    var body = h('div', null, loading()); root.appendChild(body);
    range.addEventListener('change', function () { days = Number(range.value); A.setQs({ days: days }, true); load(); });
    function load() {
      A.clear(body).appendChild(loading());
      A.api('GET', '/api/admin/analytics', undefined, { params: { days: days } }).then(function (d) {
        A.clear(body);
        if (d.web) body.appendChild(webPanel(d.web));
        if (d.recruitment) {
          var rc = d.recruitment; var inRange = rc.trend.reduce(function (s, t) { return s + t.total; }, 0);
          body.appendChild(h('div', { class: 'cards' },
            stat('Applications, last ' + d.days + ' days', inRange), stat('All time', rc.total_all_time),
            stat('Shortlisted or further', (rc.funnel[2] || {}).count || 0), stat('Hired', (rc.funnel[4] || {}).count || 0)));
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
})();
