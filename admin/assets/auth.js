/* NAFEER DIGITAL Admin — sign-in, invitation, password reset, account (2FA), dashboard. */
(function () {
  'use strict';
  var A = window.A, h = A.h;

  function authShell(title, body) {
    var app = document.getElementById('app'); A.clear(app); app.className = '';
    app.appendChild(h('div', { class: 'auth' }, h('div', { class: 'auth-card' },
      h('div', { class: 'auth-brand' }, h('img', { src: '/assets/images/brand/nafeer-emblem.webp', alt: '', width: '42', height: '42' }), h('div', null, h('strong', null, 'NAFEER DIGITAL'), h('small', null, 'ADMIN'))),
      h('h1', null, title), body)));
  }
  function safeNext() { var n = A.qs().next || ''; return /^\/admin\/[a-z0-9\-/?=&%._]*$/i.test(n) && n.indexOf('//') === -1 ? n : '/admin/dashboard/'; }
  function status(el, msg, kind) { A.clear(el); if (msg) el.appendChild(h('div', { class: 'notice ' + (kind || 'error'), role: 'alert' }, msg)); }

  /* ---------- login + 2FA step + forgot password ---------- */
  A.pages.login = function () {
    A.csrf().catch(function () {});
    if (A.qs().mfa) return mfaStep();
    var msg = h('div'); var email = A.input('', { type: 'email', autocomplete: 'username', required: true }); var pw = A.input('', { type: 'password', autocomplete: 'current-password', required: true });
    var btn = h('button', { class: 'btn btn-primary', type: 'submit' }, 'Sign in');
    var form = h('form', { novalidate: true }, msg, A.field('Email', email), A.field('Password', pw), btn,
      h('div', { class: 'auth-links' }, h('a', { href: '#', onclick: function (e) { e.preventDefault(); forgot(email.value); } }, 'Forgot your password?')));
    form.addEventListener('submit', function (e) {
      e.preventDefault(); status(msg);
      if (!email.value || !pw.value) return status(msg, 'Enter your email and password.');
      A.busy(btn, A.csrf().then(function () { return A.api('POST', '/api/auth/login', { email: email.value, password: pw.value }, { noRedirect: true }); }))
        .then(function (r) { if (r.mfa_required) mfaStep(); else location.href = safeNext(); })
        .catch(function (err) { status(msg, err.message); pw.value = ''; pw.focus(); });
    });
    authShell('Sign in', form);
    email.focus();
  };
  function mfaStep() {
    var msg = h('div'); var code = A.input('', { inputmode: 'numeric', autocomplete: 'one-time-code', maxlength: '6', pattern: '[0-9]*' });
    var btn = h('button', { class: 'btn btn-primary', type: 'submit' }, 'Verify');
    var form = h('form', { novalidate: true }, h('p', null, 'Enter the 6-digit code from your authenticator app.'), msg, A.field('Verification code', code), btn,
      h('div', { class: 'auth-links' }, h('a', { href: '#', onclick: function (e) { e.preventDefault(); A.api('POST', '/api/auth/logout', {}, { noRedirect: true }).finally(function () { location.href = '/admin/'; }); } }, 'Use a different account')));
    form.addEventListener('submit', function (e) {
      e.preventDefault(); status(msg);
      A.busy(btn, A.api('GET', '/api/auth/me', undefined, { noRedirect: true }).then(function (me) {
        var f = (me.factors || []).find(function (x) { return x.status === 'verified'; });
        if (!f) throw new Error('No authenticator is set up for this account.');
        return A.api('POST', '/api/auth/mfa/verify', { factor_id: f.id, code: code.value.trim() }, { noRedirect: true });
      })).then(function () { location.href = safeNext(); }).catch(function (err) { if (err.status === 401 && !(err.data && err.data.mfa_required)) location.href = '/admin/'; status(msg, err.message); code.value = ''; code.focus(); });
    });
    authShell('Two-step verification', form); code.focus();
  }
  function forgot(prefill) {
    var msg = h('div'); var email = A.input(prefill || '', { type: 'email', autocomplete: 'username' });
    var btn = h('button', { class: 'btn btn-primary', type: 'submit' }, 'Send reset link');
    var form = h('form', { novalidate: true }, h('p', null, 'We will email you a link to choose a new password.'), msg, A.field('Email', email), btn,
      h('div', { class: 'auth-links' }, h('a', { href: '/admin/' }, 'Back to sign in')));
    form.addEventListener('submit', function (e) {
      e.preventDefault(); status(msg);
      A.busy(btn, A.csrf().then(function () { return A.api('POST', '/api/auth/recover', { email: email.value }, { noRedirect: true }); }))
        .then(function (r) { status(msg, r.message, 'ok'); }).catch(function (err) { status(msg, err.message); });
    });
    authShell('Reset your password', form);
  }

  /* ---------- tokens from emailed links (#access_token=... or ?token_hash=...) ---------- */
  function linkToken() {
    var hash = new URLSearchParams(location.hash.replace(/^#/, ''));
    var q = A.qs();
    if (hash.get('error_description')) return { error: hash.get('error_description') };
    if (hash.get('access_token')) return { access_token: hash.get('access_token') };
    if (q.token_hash) return { token_hash: q.token_hash };
    return null;
  }
  function passwordForm(o) {
    var tok = linkToken();
    history.replaceState(null, '', location.pathname); // do not leave tokens in the address bar
    var msg = h('div');
    if (!tok || tok.error) { authShell(o.title, h('div', null, h('div', { class: 'notice error' }, (tok && tok.error) || 'This link is invalid or has expired. Ask for a new one.'), h('div', { class: 'auth-links' }, h('a', { href: '/admin/' }, 'Go to sign in')))); return; }
    var name = o.name ? A.input('', { autocomplete: 'name' }) : null;
    var pw = A.input('', { type: 'password', autocomplete: 'new-password' }); var pw2 = A.input('', { type: 'password', autocomplete: 'new-password' });
    var btn = h('button', { class: 'btn btn-primary', type: 'submit' }, o.button);
    var form = h('form', { novalidate: true }, o.intro ? h('p', null, o.intro) : null, msg, name ? A.field('Your full name', name) : null,
      A.field('New password', pw, 'At least 12 characters, with letters and numbers.'), A.field('Repeat password', pw2), btn);
    form.addEventListener('submit', function (e) {
      e.preventDefault(); status(msg);
      if (pw.value !== pw2.value) return status(msg, 'The passwords do not match.');
      var body = Object.assign({ password: pw.value }, tok); if (name) body.full_name = name.value;
      A.busy(btn, A.csrf().then(function () { return A.api('POST', o.endpoint, body, { noRedirect: true }); }))
        .then(function (r) { if (o.done) o.done(r, msg); }).catch(function (err) { status(msg, err.message); });
    });
    authShell(o.title, form);
  }
  A.pages['accept-invite'] = function () {
    passwordForm({ title: 'Welcome to the NAFEER team', intro: 'Choose a password to activate your admin account.', name: true, button: 'Activate my account', endpoint: '/api/auth/accept-invite',
      done: function () { location.href = '/admin/dashboard/'; } });
  };
  A.pages['reset-password'] = function () {
    passwordForm({ title: 'Choose a new password', button: 'Save new password', endpoint: '/api/auth/reset',
      done: function (r, msg) { status(msg, r.message, 'ok'); setTimeout(function () { location.href = '/admin/'; }, 1800); } });
  };

  /* ---------- account: profile, password, 2FA ---------- */
  A.pages.account = function (root) {
    var me = A.state.me;
    root.appendChild(A.head('My account', me.user.email));
    var name = A.input(me.user.full_name || '');
    root.appendChild(h('div', { class: 'grid-2' },
      h('section', { class: 'panel' }, h('h2', null, 'Profile'),
        h('dl', { class: 'kv' }, h('dt', null, 'Email'), h('dd', null, me.user.email), h('dt', null, 'Roles'), h('dd', null, me.user.is_super_admin ? 'Super Admin' : (me.roles.map(function (r) { return r.name; }).join(', ') || 'None')),
          h('dt', null, 'Session ends'), h('dd', null, A.dateTime(me.session.expires_at) + ' (or after ' + me.session.idle_minutes + ' minutes of inactivity)')),
        A.can('users.manage') ? h('div', { style: { marginTop: '1rem' } }, A.field('Full name', name), h('button', { class: 'btn btn-primary', type: 'button', onclick: function (e) { A.busy(e.currentTarget, A.api('PATCH', '/api/admin/users/' + me.user.id, { full_name: name.value })).then(function () { A.toast('Saved.', 'ok'); }).catch(A.fail); } }, 'Save name')) : null),
      passwordPanel()));
    root.appendChild(mfaPanel(me));
  };
  function passwordPanel() {
    var cur = A.input('', { type: 'password', autocomplete: 'current-password' }); var pw = A.input('', { type: 'password', autocomplete: 'new-password' }); var pw2 = A.input('', { type: 'password', autocomplete: 'new-password' });
    return h('section', { class: 'panel' }, h('h2', null, 'Change password'), A.field('Current password', cur), A.field('New password', pw, 'At least 12 characters, with letters and numbers.'), A.field('Repeat new password', pw2),
      h('button', { class: 'btn btn-primary', type: 'button', onclick: function (e) {
        if (pw.value !== pw2.value) return A.toast('The new passwords do not match.', 'error');
        A.busy(e.currentTarget, A.api('POST', '/api/auth/password', { current_password: cur.value, password: pw.value })).then(function () { cur.value = pw.value = pw2.value = ''; A.toast('Password changed. Other sessions were signed out.', 'ok'); }).catch(A.fail);
      } }, 'Change password'));
  }
  function mfaPanel(me) {
    var box = h('section', { class: 'panel' }, h('h2', null, 'Two-factor authentication'));
    var verified = (me.factors || []).filter(function (f) { return f.status === 'verified'; });
    if (verified.length) {
      box.appendChild(h('div', { class: 'notice ok' }, 'Two-factor authentication is on. You will be asked for a code from your authenticator app when you sign in.'));
      verified.forEach(function (f) {
        box.appendChild(h('div', { class: 'btn-row' }, h('span', null, f.friendly_name + ' · added ' + A.date(f.created_at)), h('button', { class: 'btn btn-sm btn-danger', type: 'button', onclick: function () {
          A.confirm({ title: 'Turn off two-factor authentication?', text: 'Your account will be protected by your password only.', ok: 'Turn off', danger: true }).then(function (ok) { if (ok) A.api('POST', '/api/auth/mfa/unenroll', { factor_id: f.id }).then(function () { location.reload(); }).catch(A.fail); });
        } }, 'Remove')));
      });
      return box;
    }
    box.appendChild(h('p', null, 'Protect your account with a 6-digit code from an authenticator app (Google Authenticator, Microsoft Authenticator, 1Password…). Strongly recommended for everyone who can see applicant data.'));
    var area = h('div');
    box.appendChild(area);
    area.appendChild(h('button', { class: 'btn btn-primary', type: 'button', onclick: function (e) {
      A.busy(e.currentTarget, A.api('POST', '/api/auth/mfa/enroll', {})).then(function (r) {
        A.clear(area);
        var code = A.input('', { inputmode: 'numeric', maxlength: '6', autocomplete: 'one-time-code' });
        area.appendChild(h('div', { class: 'grid-2' },
          h('div', null, h('p', null, '1. Scan this QR code with your authenticator app.'), r.qr_code ? h('img', { src: r.qr_code, alt: 'QR code for your authenticator app', width: '200', height: '200', style: { background: '#fff', padding: '8px', border: '1px solid #e6e0dc', borderRadius: '8px' } }) : null,
            h('p', { class: 'hint' }, 'Or enter this key manually: ', h('span', { class: 'mono' }, r.secret || ''))),
          h('div', null, h('p', null, '2. Enter the 6-digit code it shows.'), A.field('Code', code), h('button', { class: 'btn btn-primary', type: 'button', onclick: function (ev) {
            A.busy(ev.currentTarget, A.api('POST', '/api/auth/mfa/verify', { factor_id: r.factor_id, code: code.value.trim() })).then(function () { A.toast('Two-factor authentication is on.', 'ok'); setTimeout(function () { location.reload(); }, 800); }).catch(A.fail);
          } }, 'Verify and turn on'))));
      }).catch(A.fail);
    } }, 'Set up two-factor authentication'));
    return box;
  }

  /* ---------- dashboard ---------- */
  var STATUS_ORDER = ['new', 'under_review', 'shortlisted', 'assessment', 'interview', 'hired', 'rejected'];
  A.pages.dashboard = function (root) {
    var me = A.state.me;
    root.appendChild(A.head('Welcome' + (me.user.full_name ? ', ' + me.user.full_name.split(' ')[0] : ''), 'Overview of recruitment and website content.'));
    var body = h('div', null, h('div', { class: 'loading' }, h('span', { class: 'spinner' }), ' Loading…'));
    root.appendChild(body);
    if (!A.can('dashboard.view')) { A.clear(body).appendChild(h('div', { class: 'notice' }, 'You have no dashboard access. Use the menu to open the sections you can work on.')); return; }
    A.api('GET', '/api/admin/dashboard').then(function (d) {
      A.clear(body);
      var c = d.cards; var cards = h('div', { class: 'cards' });
      if (c.applications_by_status) {
        var s = c.applications_by_status; var total = Object.keys(s).reduce(function (a, k) { return a + s[k]; }, 0);
        cards.appendChild(card(c.assigned_only ? 'My assigned applications' : 'Active applications', total, (s.new || 0) + ' new', '/admin/applications/'));
        if (c.applications_7d !== undefined) cards.appendChild(card('Applications, last 7 days', c.applications_7d, null, '/admin/applications/'));
        cards.appendChild(card('Shortlisted / assessment / interview', (s.shortlisted || 0) + (s.assessment || 0) + (s.interview || 0), (s.hired || 0) + ' hired', '/admin/applications/?status=shortlisted'));
      }
      if (c.leads) {
        var lc = card('New leads', c.leads.new, c.leads.new ? c.leads.new + ' waiting for a reply · ' + c.leads.last_7d + ' in the last 7 days' : c.leads.total + ' in total · ' + c.leads.last_7d + ' in the last 7 days', '/admin/leads/?status=new');
        if (c.leads.new) lc.classList.add('has-new');
        cards.insertBefore(lc, cards.firstChild);
        if (A.refreshLeadBadge) A.refreshLeadBadge(c.leads.new || 0);
      }
      if (c.active_vacancies !== undefined) cards.appendChild(card('Open vacancies', c.active_vacancies, null, '/admin/vacancies/'));
      if (c.content) {
        cards.appendChild(card('Published articles', c.content.article.published, c.content.article.draft + ' drafts · ' + c.content.article.scheduled + ' scheduled', '/admin/articles/'));
        cards.appendChild(card('Published projects', c.content.project.published, c.content.service.published + ' services live', '/admin/projects/'));
      }
      if (c.awaiting_approval) cards.appendChild(card('Changes awaiting approval', c.awaiting_approval, 'Review and approve before publishing', '/admin/publish/'));
      body.appendChild(cards);
      if (c.applications_by_status && A.upcomingPanel) body.appendChild(A.upcomingPanel({ hideEmpty: !A.can('recruitment.interview') }));
      var row = h('div', { class: 'grid-2' });
      if (d.trend) row.appendChild(h('section', { class: 'panel' }, h('div', { class: 'panel-head' }, h('h2', null, 'Applications, last 30 days')), A.lineChart(d.trend.map(function (t) { return { v: Number(t.total), label: A.date(t.day).replace(/ \d{4}$/, '') }; }), { label: 'Applications per day' })));
      if (c.applications_by_status) row.appendChild(h('section', { class: 'panel' }, h('div', { class: 'panel-head' }, h('h2', null, 'Applications by status')), A.bars(STATUS_ORDER.map(function (k) { return { label: A.label(k), value: c.applications_by_status[k] || 0 }; }))));
      if (row.childNodes.length) body.appendChild(row);
      body.appendChild(h('section', { class: 'panel' }, h('div', { class: 'panel-head' }, h('h2', null, d.activity_scope === 'mine' ? 'My recent activity' : 'Recent activity'), A.can('logs.view') ? h('a', { href: '/admin/activity/' }, 'View all') : null),
        d.recent_activity && d.recent_activity.length ? h('ul', { class: 'activity' }, d.recent_activity.map(function (a) { return h('li', null, h('span', null, h('strong', null, a.actor_email || 'Website visitor'), ' · ', A.label(a.action.replace('.', ' · '))), h('span', { class: 'hint' }, A.dateTime(a.created_at))); })) : h('div', { class: 'empty' }, 'No activity yet.')));
    }).catch(function (e) { A.clear(body).appendChild(h('div', { class: 'notice error' }, e.message)); });
  };
  function card(k, v, s, href) { var c = h(href ? 'a' : 'div', { class: 'card', href: href, style: { textDecoration: 'none', color: 'inherit' } }, h('div', { class: 'k' }, k), h('div', { class: 'v' }, String(v)), s ? h('div', { class: 's' }, s) : null); return c; }
})();
