/* NAFEER DIGITAL Admin — leads: enquiries from the contact / quote forms on the website. */
(function () {
  'use strict';
  var A = window.A, h = A.h;
  var STATUSES = ['new', 'contacted', 'qualified', 'won', 'lost'];
  var staffCache = null;
  function staff() { if (!staffCache) staffCache = A.api('GET', '/api/admin/leads/staff').then(function (r) { return r.staff; }).catch(function () { return []; }); return staffCache; }
  function waLink(x) { return x.whatsapp ? h('a', { class: 'btn btn-sm', href: x.whatsapp, target: '_blank', rel: 'noopener noreferrer', title: 'Open a WhatsApp chat with ' + (x.phone || '') }, 'WhatsApp') : null; }
  function mailLink(x, subject) { return x.email ? h('a', { class: 'btn btn-sm', href: 'mailto:' + x.email + '?subject=' + encodeURIComponent(subject || 'Your enquiry to NAFEER DIGITAL'), title: 'Email ' + x.email }, 'Email') : null; }
  function source(x) {
    var u = x.utm || {};
    var bits = [];
    if (u.utm_source) bits.push(u.utm_source + (u.utm_medium ? ' / ' + u.utm_medium : ''));
    if (u.utm_campaign) bits.push(u.utm_campaign);
    return bits.join(' · ');
  }
  function pagePath(p) { if (!p) return ''; try { var u = new URL(p, location.origin); return u.pathname + (u.search || ''); } catch (e) { return p; } }

  A.pages.leads = function (root) {
    var q = A.qs();
    if (q.id) return detail(root, q.id);
    var canManage = A.can('leads.manage');
    root.appendChild(A.head('Leads', 'Every enquiry sent through the contact and quote forms on the website (English and Arabic). Visitors still go on to WhatsApp or email as before; the enquiry is saved here first.',
      [h('button', { class: 'btn', type: 'button', onclick: function () { location.href = A.url('/api/admin/leads/export', params()); } }, 'Export CSV')]));
    var f = {
      q: A.input(q.q || '', { type: 'search', placeholder: 'Search name, email, phone, company, message', 'aria-label': 'Search leads' }),
      service: A.select([{ value: '', label: 'All services' }, { value: '__none', label: 'No service chosen' }], q.service, { 'aria-label': 'Service' }),
      assigned: A.select([{ value: '', label: 'Anyone' }, { value: 'me', label: 'Assigned to me' }, { value: 'none', label: 'Unassigned' }], q.assigned, { 'aria-label': 'Assigned' }),
      from: A.input(q.from || '', { type: 'date', 'aria-label': 'From' }), to: A.input(q.to || '', { type: 'date', 'aria-label': 'To' })
    };
    var status = q.status || '';
    var tabs = h('div', { class: 'status-tabs', role: 'group', 'aria-label': 'Status' });
    root.appendChild(tabs);
    root.appendChild(h('div', { class: 'filters' }, f.q, f.service, f.assigned, f.from, f.to));
    var list = h('div', null, h('div', { class: 'loading' }, 'Loading…'));
    root.appendChild(list);
    var page = Number(q.page || 1);
    var servicesLoaded = false;
    function params() { return { q: f.q.value, status: status, service: f.service.value, assigned: f.assigned.value, from: f.from.value, to: f.to.value }; }
    function drawTabs(counts) {
      A.clear(tabs);
      var total = STATUSES.reduce(function (s, k) { return s + (counts[k] || 0); }, 0);
      [{ v: '', l: 'All (' + total + ')' }].concat(STATUSES.map(function (s) { return { v: s, l: A.label(s) + ' (' + (counts[s] || 0) + ')' }; })).forEach(function (t) {
        tabs.appendChild(h('button', { type: 'button', class: 'btn btn-sm', 'aria-pressed': status === t.v ? 'true' : 'false', onclick: function () { status = t.v; page = 1; load(); } }, t.l));
      });
    }
    function load() {
      var p = params(); p.page = page; p.per = 25;
      A.setQs(Object.assign({}, p, { per: null, page: page > 1 ? page : null }), true);
      A.api('GET', '/api/admin/leads', undefined, { params: p }).then(function (r) {
        drawTabs(r.counts);
        A.refreshLeadBadge(r.counts.new || 0);
        if (!servicesLoaded) { servicesLoaded = true; r.services.forEach(function (s) { var o = h('option', { value: s }, s); if (s === q.service) o.selected = true; f.service.appendChild(o); }); }
        A.clear(list);
        if (r.storage === 'settings' && A.can('settings.edit')) list.appendChild(h('div', { class: 'hint', style: { marginBottom: '.5rem' } }, 'Leads are kept in website settings until database migration 0008 is applied (see docs/DEPLOYMENT.md). Everything works the same.'));
        list.appendChild(A.table([
          { label: 'Contact', render: function (x) { return h('div', null, h('strong', null, x.name), h('div', { class: 'hint' }, [x.email, x.phone].filter(Boolean).join(' · ')), x.company ? h('div', { class: 'hint' }, x.company) : null); } },
          { label: 'Service', render: function (x) { return h('div', null, x.service || '—', x.budget ? h('div', { class: 'hint' }, 'Budget: ' + x.budget) : null); } },
          { label: 'Message', render: function (x) { return h('div', { class: 'hint', dir: 'auto', style: { maxWidth: '320px' } }, x.message || '—'); } },
          { label: 'Status', render: function (x) { return A.badge(x.status); } },
          { label: 'Assigned', render: function (x) { return x.assigned_name || '—'; } },
          { label: 'Source', render: function (x) { return h('div', null, h('span', { class: 'badge' }, x.lang === 'ar' ? 'AR' : 'EN'), ' ', h('span', { class: 'hint' }, source(x) || pagePath(x.page_url) || '—')); } },
          { label: 'Received', render: function (x) { return A.dateTime(x.created_at); } },
          { label: '', render: function (x) { return h('div', { class: 'btn-row' }, waLink(x), mailLink(x, x.service ? 'Your enquiry: ' + x.service : null)); } }
        ], r.items, { onRow: function (x) { location.href = '/admin/leads/?id=' + x.id; }, empty: status || f.q.value ? 'No leads match these filters.' : 'No enquiries yet. They appear here as soon as someone sends the contact form on the website.' }));
        list.appendChild(A.pager(r.total, r.page, r.per, function (p2) { page = p2; load(); }));
        if (!canManage) list.appendChild(h('p', { class: 'hint' }, 'You can view and export leads. Ask an administrator for “leads.manage” to change status, assign or add notes.'));
      }).catch(function (e) { A.clear(list).appendChild(h('div', { class: 'notice error' }, e.message)); });
    }
    var t; f.q.addEventListener('input', function () { clearTimeout(t); t = setTimeout(function () { page = 1; load(); }, 350); });
    [f.service, f.assigned, f.from, f.to].forEach(function (el) { el.addEventListener('change', function () { page = 1; load(); }); });
    load();
  };

  function detail(root, id) {
    root.appendChild(h('div', { class: 'loading' }, h('span', { class: 'spinner' }), ' Loading…'));
    function reload() { A.clear(root); detail(root, id); }
    A.api('GET', '/api/admin/leads/' + id).then(function (d) {
      A.clear(root);
      var x = d.lead; var can = d.can_manage;
      root.appendChild(h('div', { class: 'crumb' }, h('a', { href: '/admin/leads/' }, '← All leads')));
      root.appendChild(h('div', { class: 'cand-head panel' },
        h('div', { class: 'cand-main' }, h('h1', null, x.name), h('div', { class: 'cand-sub' }, (x.service || 'General enquiry') + ' · received ' + A.dateTime(x.created_at)),
          h('div', { class: 'btn-row', style: { marginTop: '.5rem' } }, A.badge(x.status), h('span', { class: 'badge' }, x.lang === 'ar' ? 'Sent in Arabic' : 'Sent in English'), x.company ? h('span', { class: 'badge' }, x.company) : null)),
        h('div', { class: 'btn-row cand-actions' }, waLink(x), mailLink(x, x.service ? 'Your enquiry: ' + x.service : null))));
      var left = h('div');
      var u = x.utm || {};
      left.appendChild(h('section', { class: 'panel' }, h('h2', null, 'Contact'),
        h('dl', { class: 'kv' },
          h('dt', null, 'Email'), h('dd', null, x.email ? h('a', { href: 'mailto:' + x.email }, x.email) : '—'),
          h('dt', null, 'WhatsApp / phone'), h('dd', null, x.phone ? (x.whatsapp ? h('a', { href: x.whatsapp, target: '_blank', rel: 'noopener noreferrer' }, x.phone) : x.phone) : '—'),
          h('dt', null, 'Company'), h('dd', null, x.company || '—'),
          h('dt', null, 'Service of interest'), h('dd', null, x.service || '—'),
          h('dt', null, 'Budget'), h('dd', null, x.budget || '—'),
          h('dt', null, 'Then opened'), h('dd', null, x.method === 'whatsapp' ? 'WhatsApp' : x.method === 'email' ? 'Email' : '—'))));
      left.appendChild(h('section', { class: 'panel' }, h('h2', null, 'Message'), h('div', { class: 'lead-msg', dir: 'auto' }, x.message || '—')));
      left.appendChild(h('section', { class: 'panel' }, h('h2', null, 'Where it came from'),
        h('dl', { class: 'kv' },
          h('dt', null, 'Page'), h('dd', null, x.page_url ? h('a', { href: x.page_url, target: '_blank', rel: 'noopener noreferrer' }, pagePath(x.page_url)) : '—'),
          h('dt', null, 'Form'), h('dd', null, x.form ? A.label(x.form.replace(/-/g, ' ')) : '—'),
          h('dt', null, 'Referrer'), h('dd', null, x.referrer || '—'),
          h('dt', null, 'Campaign (UTM)'), h('dd', null, ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content'].filter(function (k) { return u[k]; }).map(function (k) { return k.replace('utm_', '') + ': ' + u[k]; }).join(' · ') || '—'),
          h('dt', null, 'Language'), h('dd', null, x.lang === 'ar' ? 'Arabic' : 'English'))));

      var right = h('div');
      var st = A.select(d.statuses.map(function (s) { return { value: s, label: A.label(s) }; }), x.status, { disabled: can ? null : true });
      var as = A.select([{ value: '', label: 'Unassigned' }], x.assigned_to || '', { disabled: can ? null : true });
      if (x.assigned_to) as.appendChild(h('option', { value: x.assigned_to, selected: true }, x.assigned_name || 'Team member'));
      staff().then(function (list) { list.forEach(function (m) { if (m.id === x.assigned_to) return; as.appendChild(h('option', { value: m.id }, m.name)); }); });
      function patch(body, msg) { return A.api('PATCH', '/api/admin/leads/' + x.id, body).then(function () { A.toast(msg, 'ok'); setTimeout(reload, 300); }).catch(function (e) { A.fail(e); reload(); }); }
      st.addEventListener('change', function () { patch({ status: st.value }, 'Status updated.'); });
      as.addEventListener('change', function () { patch({ assigned_to: as.value || null }, 'Assignment saved.'); });
      right.appendChild(h('section', { class: 'panel' }, h('h2', null, 'Status'), A.field('Current status', st, 'New → Contacted → Qualified → Won or Lost.'), A.field('Assigned to', as)));

      var tl = h('section', { class: 'panel' }, h('h2', null, 'Notes & timeline'));
      if (can) {
        var ta = A.textarea('', { rows: 3, placeholder: 'Add a note: call summary, quote sent, next step…', 'aria-label': 'New note' });
        tl.appendChild(ta);
        tl.appendChild(h('div', { style: { margin: '.5rem 0 1rem' } }, h('button', { class: 'btn btn-primary btn-sm', type: 'button', onclick: function (e) { if (!ta.value.trim()) return; A.busy(e.currentTarget, A.api('POST', '/api/admin/leads/' + x.id + '/notes', { body: ta.value })).then(reload).catch(A.fail); } }, 'Add note')));
      }
      var items = (x.timeline || []).slice().reverse();
      tl.appendChild(h('ul', { class: 'timeline' }, items.map(function (t) {
        var by = t.by ? (t.by.name || t.by.email) : 'Website';
        var what = t.kind === 'note' ? h('div', { class: 't-note', dir: 'auto' }, t.text)
          : t.kind === 'status' ? h('strong', null, 'Status: ' + A.label(t.from) + ' → ' + A.label(t.to))
          : t.kind === 'assign' ? h('strong', null, t.text || 'Assignment changed')
          : h('strong', null, t.text || 'Enquiry received');
        return h('li', null, t.kind === 'note' ? h('strong', null, 'Note') : null, what, h('div', { class: 'hint' }, A.dateTime(t.at) + ' · ' + by));
      })));
      right.appendChild(tl);
      if (can) right.appendChild(h('section', { class: 'panel' }, h('h2', null, 'Delete'), h('p', { class: 'hint' }, 'Only for spam or test enquiries. Use “Lost” for real enquiries that did not work out.'),
        h('button', { class: 'btn btn-danger', type: 'button', onclick: function () {
          A.confirm({ title: 'Delete this lead?', text: 'The enquiry and its notes are permanently deleted. This cannot be undone.', ok: 'Delete permanently', danger: true }).then(function (ok) { if (ok) A.api('DELETE', '/api/admin/leads/' + x.id).then(function () { A.toast('Deleted.', 'ok'); location.href = '/admin/leads/'; }).catch(A.fail); });
        } }, 'Delete permanently')));
      root.appendChild(h('div', { class: 'grid-2 app-grid' }, left, right));
    }).catch(function (e) { A.clear(root).appendChild(h('div', { class: 'notice error' }, e.message)); });
  }
})();
