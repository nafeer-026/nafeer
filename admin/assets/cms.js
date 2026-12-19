/* NAFEER DIGITAL Admin — website content: pages, services, portfolio, blog, media, SEO, publishing. */
(function () {
  'use strict';
  var A = window.A, h = A.h;
  var ICON_NAMES = ['search', 'gauge', 'pin', 'pen', 'chat', 'mail', 'layout', 'diamond', 'target', 'cursor', 'handshake', 'compass', 'chart', 'spark', 'eye', 'shield', 'lang', 'globe', 'user', 'calendar', 'clock', 'check'];
  var PAGE_LABELS = { home: 'Homepage', about: 'About page', careers: 'Careers page', contact: 'Contact page', services_hub: 'Services overview', blog_hub: 'Blog overview', work_hub: 'Portfolio overview', service_template: 'Service page labels', case_study: 'Case study labels', not_found: '404 page' };
  var BLOCK_HELP = { 'home/hero': 'Main heading area at the top of the homepage.', 'home/services': '"Featured" lists the service slugs shown on the homepage.', 'home/insights': '"Count" = how many latest articles are shown.', 'careers/form': '"Vacancy" = slug of the vacancy that receives applications.' };
  function preview(params) { window.open(A.url('/api/admin/preview', params), '_blank', 'noopener'); }
  function pendingBar(item, base, onDone) {
    if (!item.pending) return null;
    var canApprove = base.indexOf('blocks') > -1 ? A.can('pages.publish') : A.can({ service: 'services', project: 'projects', article: 'articles' }[item.kind] + '.publish');
    return h('div', { class: 'notice warn' }, h('strong', null, 'Changes awaiting approval. '), 'Someone without publish permission edited this live content. ', h('span', { class: 'hint' }, 'Fields: ' + Object.keys(item.pending).join(', ')), ' ',
      canApprove ? h('button', { class: 'btn btn-sm btn-primary', type: 'button', onclick: function (e) { A.busy(e.currentTarget, A.api('POST', base + '/apply-pending', {})).then(function () { A.toast('Changes approved. Publish the website to make them live.', 'ok'); onDone(); }).catch(A.fail); } }, 'Approve changes') : null, ' ',
      h('button', { class: 'btn btn-sm', type: 'button', onclick: function (e) { A.busy(e.currentTarget, A.api('POST', base + '/discard-pending', {})).then(function () { A.toast('Pending changes discarded.'); onDone(); }).catch(A.fail); } }, 'Discard'));
  }

  /* ================= PAGES (content blocks) ================= */
  A.pages.pages = function (root) {
    var q = A.qs();
    root.appendChild(A.head('Pages', 'Text and sections of the homepage, About, Careers, Contact and the overview pages.', [h('button', { class: 'btn', type: 'button', onclick: function () { preview({ page: q.page || 'home', lang: 'en' }); } }, 'Preview'), h('button', { class: 'btn', type: 'button', onclick: function () { preview({ page: q.page || 'home', lang: 'ar' }); } }, 'Preview Arabic')]));
    var body = h('div', null, h('div', { class: 'loading' }, 'Loading…')); root.appendChild(body);
    A.api('GET', '/api/admin/pages').then(function (r) {
      A.clear(body);
      var pages = {}; r.blocks.forEach(function (b) { (pages[b.page] = pages[b.page] || []).push(b); });
      var current = q.page && pages[q.page] ? q.page : 'home';
      var tabs = h('div', { class: 'filters' }, A.select(Object.keys(PAGE_LABELS).filter(function (k) { return pages[k]; }).map(function (k) { return { value: k, label: PAGE_LABELS[k] }; }), current, { 'aria-label': 'Page' }));
      tabs.firstChild.addEventListener('change', function (e) { location.href = '/admin/pages/?page=' + e.target.value; });
      body.appendChild(tabs);
      var blocks = pages[current].slice().sort(function (a, b) { return a.sort_order - b.sort_order; });
      if (current === 'about' && !blocks.some(function (b) { return b.block_key === 'intro' && b.published; })) body.appendChild(h('div', { class: 'notice' }, 'The About page is not on the website yet. Fill in the sections and show the "Intro" section to create /en/about/ and /ar/about/ on the next publish.'));
      var orderable = (current === 'home' || current === 'about') && r.can.publish;
      var visible = blocks.filter(function (b) { return b.block_key !== 'seo'; });
      visible.forEach(function (b, i) {
        var ed = A.biStruct(b.data_en, b.data_ar, { custom: { featured: function (v) { return slugList(v, 'service'); } } });
        var canEdit = b.block_key === 'seo' ? r.can.seo || r.can.edit : r.can.edit;
        var head = h('div', { class: 'panel-head' }, h('div', null, h('h2', null, A.label(b.block_key)), BLOCK_HELP[current + '/' + b.block_key] ? h('div', { class: 'hint' }, BLOCK_HELP[current + '/' + b.block_key]) : null),
          h('div', { class: 'btn-row' },
            (current === 'home' || current === 'about') ? (b.published ? A.badge('published') : h('span', { class: 'badge b-draft' }, 'Hidden')) : null,
            orderable && b.sort_order >= 0 ? h('button', { class: 'btn btn-sm btn-ghost', type: 'button', title: 'Move up', 'aria-label': 'Move up', disabled: i === 0 ? true : null, onclick: function () { move(i, -1); } }, '↑') : null,
            orderable && b.sort_order >= 0 ? h('button', { class: 'btn btn-sm btn-ghost', type: 'button', title: 'Move down', 'aria-label': 'Move down', disabled: i === visible.length - 1 ? true : null, onclick: function () { move(i, 1); } }, '↓') : null,
            (current === 'home' || current === 'about') && r.can.publish && !(current === 'home' && b.block_key === 'hero') ? h('button', { class: 'btn btn-sm', type: 'button', onclick: function (e) { A.busy(e.currentTarget, A.api('PATCH', '/api/admin/blocks/' + b.id, { published: !b.published })).then(function () { A.toast(b.published ? 'Section hidden.' : 'Section shown.', 'ok'); location.reload(); }).catch(A.fail); } }, b.published ? 'Hide' : 'Show') : null));
        var panel = h('section', { class: 'panel' }, head, pendingBar(b, '/api/admin/blocks/' + b.id, function () { location.reload(); }), h('details', { open: i === 0 ? true : null }, h('summary', null, 'Edit content'), ed.el,
          canEdit ? h('button', { class: 'btn btn-primary', type: 'button', onclick: function (e) { var v = ed.get(); A.busy(e.currentTarget, A.api('PATCH', '/api/admin/blocks/' + b.id, { data_en: v.en, data_ar: v.ar })).then(function (res) { A.toast(res.message, 'ok'); }).catch(A.fail); } }, 'Save section') : null));
        if (!canEdit) panel.querySelectorAll('input,textarea,select').forEach(function (el) { el.disabled = true; });
        body.appendChild(panel);
      });
      function move(i, dir) {
        var keys = visible.map(function (b) { return b.block_key; }); var k = keys.splice(i, 1)[0]; keys.splice(i + dir, 0, k);
        A.api('POST', '/api/admin/pages/' + current + '/reorder', { order: keys }).then(function () { location.reload(); }).catch(A.fail);
      }
      var seo = blocks.find(function (b) { return b.block_key === 'seo'; });
      if (seo) body.appendChild(h('div', { class: 'notice' }, 'Page title and description for search engines are edited under ', h('a', { href: '/admin/seo/' }, 'SEO'), '.'));
    }).catch(function (e) { A.clear(body).appendChild(h('div', { class: 'notice error' }, e.message)); });
  };

  /* list of entry slugs chosen from a multi-select */
  var entryCache = {};
  function entriesOf(kind) { if (!entryCache[kind]) entryCache[kind] = A.api('GET', '/api/admin/entries', undefined, { params: { kind: kind, per: 200 } }).then(function (r) { return r.items; }).catch(function () { return []; }); return entryCache[kind]; }
  function slugList(value, kind) {
    var box = h('div', { class: 'checks' }, h('span', { class: 'hint' }, 'Loading…')); var chosen = (value || []).slice();
    entriesOf(kind).then(function (items) {
      A.clear(box);
      var order = chosen.concat(items.map(function (x) { return x.slug; }).filter(function (s) { return chosen.indexOf(s) === -1; }));
      order.forEach(function (slug) { var it = items.find(function (x) { return x.slug === slug; }); var c = A.check((it ? it.title_en : slug) + (it && it.status !== 'published' ? ' (' + it.status + ')' : ''), chosen.indexOf(slug) > -1); c.input.addEventListener('change', function () { if (c.input.checked) { if (chosen.indexOf(slug) === -1) chosen.push(slug); } else chosen = chosen.filter(function (s) { return s !== slug; }); }); box.appendChild(c.el); });
    });
    return { el: box, get: function () { return chosen.slice(); } };
  }

  /* ================= ENTRIES (services / projects / articles) ================= */
  var KIND = {
    service: { page: 'services', title: 'Services', one: 'service', perm: 'services', dir: 'services' },
    project: { page: 'projects', title: 'Portfolio', one: 'project', perm: 'projects', dir: 'work' },
    article: { page: 'articles', title: 'Blog', one: 'article', perm: 'articles', dir: 'blog' }
  };
  var TEMPLATES = {
    service: { what: ['', ''], problems: [''], deliver: [{ t: '', d: '' }], benefits: [{ t: '', d: '' }], process: [{ t: '', d: '' }], exampleNote: '', faqs: [{ q: '', a: '' }] },
    project: { category: '', goal: '', solution: [''], alt: '', altMobile: '' },
    article: { answer: '', takeaways: [''], body: '<h2>First section</h2>\n<p></p>', faqs: [{ q: '', a: '' }], refs: [], alt: '' }
  };
  ['service', 'project', 'article'].forEach(function (kind) { A.pages[KIND[kind].page] = function (root) { var q = A.qs(); if (q.id || q.new) editEntry(root, kind, q.id); else listEntries(root, kind); }; });

  function listEntries(root, kind) {
    var K = KIND[kind]; var q = A.qs();
    root.appendChild(A.head(K.title, kind === 'article' ? 'Articles in English and Arabic. Drafts stay private until published.' : kind === 'service' ? 'The service pages and their order on the site.' : 'Case studies shown under Our work.',
      A.can(K.perm + '.edit') ? [h('a', { class: 'btn btn-primary', href: '/admin/' + K.page + '/?new=1' }, '+ New ' + K.one)] : null));
    var f = { q: A.input(q.q || '', { type: 'search', placeholder: 'Search title or slug', 'aria-label': 'Search' }), status: A.select([{ value: '', label: 'All statuses' }, { value: 'published', label: 'Published' }, { value: 'draft', label: 'Draft' }, { value: 'scheduled', label: 'Scheduled' }, { value: 'archived', label: 'Archived' }], q.status, { 'aria-label': 'Status' }) };
    root.appendChild(h('div', { class: 'filters' }, f.q, f.status));
    var list = h('div'); root.appendChild(list);
    function load() {
      A.api('GET', '/api/admin/entries', undefined, { params: { kind: kind, q: f.q.value, status: f.status.value, per: 200 } }).then(function (r) {
        A.clear(list);
        var canOrder = r.can.publish && !f.q.value && !f.status.value;
        list.appendChild(A.table([
          { label: '#', render: function (x) { return String(x.sort_order + 1); } },
          { label: 'Title', render: function (x) { return h('div', null, h('strong', null, x.title_en), x.featured ? h('span', { class: 'badge b-pending', style: { marginInlineStart: '.4rem' } }, 'Featured') : null, h('div', { class: 'hint', dir: 'rtl' }, x.title_ar || '')); } },
          { label: 'Slug', render: function (x) { return h('span', { class: 'mono' }, x.slug); } },
          { label: 'Status', render: function (x) { return h('span', null, A.badge(x.status), x.has_pending ? h('span', { class: 'badge b-pending', style: { marginInlineStart: '.3rem' } }, 'Awaiting approval') : null, x.status === 'scheduled' ? h('div', { class: 'hint' }, A.dateTime(x.publish_at)) : null); } },
          { label: 'Updated', render: function (x) { return A.date(x.updated_at); } },
          { label: '', render: function (x, i) { return canOrder ? h('span', { class: 'btn-row' }, h('button', { class: 'btn btn-sm btn-ghost', type: 'button', 'aria-label': 'Move up', onclick: function () { reorder(r.items, x, -1); } }, '↑'), h('button', { class: 'btn btn-sm btn-ghost', type: 'button', 'aria-label': 'Move down', onclick: function () { reorder(r.items, x, 1); } }, '↓')) : null; } }
        ], r.items, { onRow: function (x) { location.href = '/admin/' + K.page + '/?id=' + x.id; }, empty: 'Nothing yet.' }));
      }).catch(function (e) { A.clear(list).appendChild(h('div', { class: 'notice error' }, e.message)); });
    }
    function reorder(items, x, dir) {
      var ids = items.map(function (i) { return i.id; }); var i = ids.indexOf(x.id); var j = i + dir; if (j < 0 || j >= ids.length) return;
      ids.splice(j, 0, ids.splice(i, 1)[0]);
      A.api('POST', '/api/admin/entries/reorder', { kind: kind, ids: ids }).then(load).catch(A.fail);
    }
    var t; f.q.addEventListener('input', function () { clearTimeout(t); t = setTimeout(load, 300); }); f.status.addEventListener('change', load);
    load();
  }

  function editEntry(root, kind, id) {
    var K = KIND[kind];
    Promise.all([id ? A.api('GET', '/api/admin/entries/' + id) : Promise.resolve(null), A.api('GET', '/api/admin/categories', undefined, { params: { kind: kind } }), kind === 'article' ? A.api('GET', '/api/admin/tags') : Promise.resolve({ items: [] })]).then(function (res) {
      var d = res[0]; var cats = res[1].items; var tags = res[2].items;
      var e = d ? d.entry : { kind: kind, slug: '', title_en: '', title_ar: '', excerpt_en: '', excerpt_ar: '', body_en: TEMPLATES[kind], body_ar: TEMPLATES[kind], links: {}, seo: { en: {}, ar: {} }, status: 'draft', tags: [] };
      var can = d ? d.can : { edit: A.can(K.perm + '.edit'), publish: A.can(K.perm + '.publish'), delete: false, seo: A.can('seo.edit') };
      // show pending edits in the form so the editor keeps working on them
      var view = Object.assign({}, e, e.pending || {});
      var links = view.links || {};
      root.appendChild(A.head(id ? view.title_en : 'New ' + K.one, id ? 'Status: ' + A.label(e.status) + (e.status === 'scheduled' ? ' for ' + A.dateTime(e.publish_at) : '') + (e.legacy_source ? ' · imported from the original site' : '') : 'Saved as a draft.', id ? [
        h('button', { class: 'btn', type: 'button', onclick: function () { preview({ entry: id, lang: 'en' }); } }, 'Preview'), h('button', { class: 'btn', type: 'button', onclick: function () { preview({ entry: id, lang: 'ar' }); } }, 'Preview Arabic'),
        e.status === 'published' ? h('a', { class: 'btn btn-ghost', href: '/en/' + K.dir + '/' + e.slug + '/', target: '_blank', rel: 'noopener' }, 'View live ↗') : null] : null, h('a', { href: '/admin/' + K.page + '/' }, '← All ' + K.title.toLowerCase())));
      if (e.pending) root.appendChild(pendingBar(e, '/api/admin/entries/' + id, function () { location.reload(); }));
      var F = {
        slug: A.input(view.slug, { placeholder: 'my-page-url' }), title_en: A.input(view.title_en), title_ar: A.input(view.title_ar),
        excerpt_en: A.textarea(view.excerpt_en, { rows: 2 }), excerpt_ar: A.textarea(view.excerpt_ar, { rows: 2 }),
        category: A.select([{ value: '', label: '— choose —' }].concat(cats.map(function (c) { return { value: c.id, label: c.name_en }; })), view.category_id || ''),
        image: A.mediaPicker(view.image_id, { emptyText: kind === 'article' && links.legacy_image ? 'Using the original cover image' : 'No image' }),
        featured: A.check('Featured (shown first on the blog page)', view.featured),
        body: A.biStruct(Object.assign({}, TEMPLATES[kind], view.body_en || {}), Object.assign({}, TEMPLATES[kind], view.body_ar || {}))
      };
      var main = h('section', { class: 'panel' }, h('h2', null, 'Content'),
        A.field('URL slug', F.slug, 'Changing the slug of a published page changes its address; old links will stop working.'),
        A.bi(kind === 'service' ? 'Service name' : 'Title', F.title_en, F.title_ar), A.bi(kind === 'project' ? 'Summary' : kind === 'service' ? 'Short description' : 'Excerpt', F.excerpt_en, F.excerpt_ar),
        cats.length ? A.field('Category', F.category) : null,
        h('div', { class: 'field' }, h('div', { class: 'lbl' }, kind === 'article' ? 'Featured image' : kind === 'service' ? 'Image (optional, replaces the icon artwork)' : 'Main image'), F.image.el, kind === 'article' ? h('div', { class: 'hint' }, 'Alt text comes from the article fields below, or from the image in the media library.') : null),
        kind === 'article' ? F.featured.el : null);
      root.appendChild(main);
      // kind-specific links
      var L = {};
      var linkPanel = h('section', { class: 'panel' }, h('h2', null, kind === 'article' ? 'Details' : 'Connections'));
      if (kind === 'service') {
        L.icon = A.select(ICON_NAMES.map(function (n) { return { value: n, label: n }; }), links.icon || 'spark');
        L.related = slugList(links.related, 'service'); L.articles = slugList(links.articles, 'article');
        L.work = A.select([{ value: '', label: 'None' }], links.work || '');
        entriesOf('project').then(function (ps) { ps.forEach(function (p) { var o = h('option', { value: p.slug }, p.title_en); if (p.slug === links.work) o.selected = true; L.work.appendChild(o); }); });
        linkPanel.appendChild(h('div', { class: 'grid-2' }, A.field('Icon', L.icon), A.field('Example project', L.work)));
        linkPanel.appendChild(A.field('Related services', L.related.el)); linkPanel.appendChild(A.field('Related articles', L.articles.el));
      } else if (kind === 'project') {
        L.client = A.input(links.client || ''); L.domain = A.input(links.domain || ''); L.liveUrl = A.input(links.liveUrl || '', { type: 'url' }); L.services = slugList(links.services, 'service');
        linkPanel.appendChild(h('div', { class: 'grid-3' }, A.field('Client', L.client), A.field('Domain shown', L.domain), A.field('Live page URL', L.liveUrl)));
        linkPanel.appendChild(A.field('Services involved', L.services.el));
        if (!links.legacy_images) {
          var im = links.images || {};
          L.hero = A.mediaPicker(im.hero); L.desktop = A.mediaPicker(im.desktop); L.mobile = A.mediaPicker(im.mobile);
          linkPanel.appendChild(h('div', { class: 'grid-3' }, A.field('Card image', L.hero.el), A.field('Desktop screenshot', L.desktop.el), A.field('Mobile screenshot', L.mobile.el)));
        } else linkPanel.appendChild(h('div', { class: 'hint' }, 'Screenshots: the original files in /assets/images/work/ are used for this project.'));
      } else {
        L.services = slugList(links.services, 'service');
        L.published = A.input(links.published || '', { type: 'date' }); L.modified = A.input(links.modified || '', { type: 'date' });
        linkPanel.appendChild(h('div', { class: 'grid-2' }, A.field('Published date', L.published), A.field('Updated date', L.modified, 'Set automatically when a publisher saves changes.')));
        linkPanel.appendChild(A.field('Related services', L.services.el));
        if (tags.length) { L.tags = h('div', { class: 'checks' }); var chosen = (view.tags || []).slice(); tags.forEach(function (t) { var c = A.check(t.name_en, chosen.indexOf(t.id) > -1); c.input.value = t.id; L.tags.appendChild(c.el); }); linkPanel.appendChild(A.field('Tags', L.tags)); }
        linkPanel.appendChild(h('div', { class: 'hint' }, 'Link tokens you can use in the article body: {{s:service-slug}}, {{a:article-slug}}, {{w:project-slug}}, {{contact}}. Allowed HTML: headings, paragraphs, lists, links, bold/italic, tables, blockquotes.'));
      }
      root.appendChild(linkPanel);
      root.appendChild(h('section', { class: 'panel' }, h('h2', null, kind === 'article' ? 'Article body' : 'Page sections'), F.body.el));
      // SEO
      var seo = view.seo || { en: {}, ar: {} }; var seoEd = seoEditor(seo, !(can.seo || can.publish));
      root.appendChild(h('section', { class: 'panel' }, h('h2', null, 'SEO'), seoEd.el));

      function collect() {
        var b = F.body.get();
        var out = { slug: F.slug.value.trim(), title_en: F.title_en.value, title_ar: F.title_ar.value, excerpt_en: F.excerpt_en.value, excerpt_ar: F.excerpt_ar.value, body_en: b.en, body_ar: b.ar, image_id: F.image.get() || null };
        if (cats.length) out.category_id = F.category.value || null;
        var nl = Object.assign({}, links);
        if (kind === 'service') { nl.icon = L.icon.value; nl.related = L.related.get(); nl.articles = L.articles.get(); nl.work = L.work.value || null; var c = cats.find(function (x) { return x.id === F.category.value; }); if (c) nl.group = c.slug; }
        if (kind === 'project') { nl.client = L.client.value; nl.domain = L.domain.value; nl.liveUrl = L.liveUrl.value; nl.services = L.services.get(); if (L.hero) nl.images = { hero: L.hero.get(), desktop: L.desktop.get(), mobile: L.mobile.get() }; }
        if (kind === 'article') { nl.services = L.services.get(); if (L.published.value) nl.published = L.published.value; if (L.modified.value) nl.modified = L.modified.value; var ca = cats.find(function (x) { return x.id === F.category.value; }); if (ca) nl.cat = ca.slug; out.featured = F.featured.input.checked; if (L.tags) out.tags = Array.prototype.slice.call(L.tags.querySelectorAll('input:checked')).map(function (i) { return i.value; }); }
        out.links = nl;
        if (can.seo || can.publish) out.seo = seoEd.get();
        return out;
      }
      var actions = h('div', { class: 'sticky-actions' });
      if (can.edit) actions.appendChild(h('button', { class: 'btn btn-primary', type: 'button', onclick: function (ev) {
        var body = collect(); if (!id) body.kind = kind;
        A.busy(ev.currentTarget, id ? A.api('PATCH', '/api/admin/entries/' + id, body) : A.api('POST', '/api/admin/entries', body)).then(function (r) { A.toast(r.message || 'Saved.', r.pending ? '' : 'ok'); if (!id) location.href = '/admin/' + K.page + '/?id=' + r.id; else if (r.pending) setTimeout(function () { location.reload(); }, 900); }).catch(A.fail);
      } }, 'Save'));
      if (id && can.publish) {
        if (e.status !== 'published') actions.appendChild(h('button', { class: 'btn btn-brass', type: 'button', onclick: function (ev) {
          var body = collect(); body.status = 'published';
          A.busy(ev.currentTarget, A.api('PATCH', '/api/admin/entries/' + id, body)).then(function () { A.toast('Marked as published. Use "Publish to website" to put it live.', 'ok'); setTimeout(function () { location.reload(); }, 900); }).catch(A.fail);
        } }, 'Mark as published'));
        actions.appendChild(h('button', { class: 'btn', type: 'button', onclick: function () {
          var when = A.input('', { type: 'datetime-local' });
          A.modal({ title: 'Schedule publishing', body: h('div', null, A.field('Publish on (your local time)', when, 'The website is rebuilt automatically once a day (08:00 Malaysia time) to publish scheduled content, or whenever someone publishes.')), actions: [{ label: 'Cancel' }, { label: 'Schedule', kind: 'btn-primary', onClick: function (close) {
            if (!when.value) { A.toast('Choose a date and time.', 'error'); return false; }
            var body = collect(); body.status = 'scheduled'; body.publish_at = new Date(when.value).toISOString();
            A.api('PATCH', '/api/admin/entries/' + id, body).then(function () { close(); A.toast('Scheduled.', 'ok'); setTimeout(function () { location.reload(); }, 700); }).catch(A.fail);
            return false;
          } }] });
        } }, 'Schedule…'));
        if (e.status === 'published' || e.status === 'scheduled') actions.appendChild(h('button', { class: 'btn', type: 'button', onclick: function (ev) { A.busy(ev.currentTarget, A.api('PATCH', '/api/admin/entries/' + id, { status: 'draft' })).then(function () { A.toast('Unpublished. It disappears from the website on the next publish.', 'ok'); setTimeout(function () { location.reload(); }, 900); }).catch(A.fail); } }, 'Unpublish'));
      }
      if (id && can.delete) actions.appendChild(h('button', { class: 'btn btn-danger', type: 'button', onclick: function () {
        A.confirm({ title: 'Delete "' + e.title_en + '"?', text: 'This permanently removes it from the admin. It disappears from the website on the next publish. Unpublishing is reversible; deleting is not.', ok: 'Delete', danger: true }).then(function (ok) { if (ok) A.api('DELETE', '/api/admin/entries/' + id).then(function () { location.href = '/admin/' + K.page + '/'; }).catch(A.fail); });
      } }, 'Delete'));
      if (!can.edit) root.querySelectorAll('.panel input,.panel textarea,.panel select').forEach(function (el) { el.disabled = true; });
      if (!can.publish && id && e.status === 'published') actions.appendChild(h('span', { class: 'hint' }, 'This is live content: your saved changes go to a publisher for approval.'));
      root.appendChild(actions);
    }).catch(function (err) { root.appendChild(h('div', { class: 'notice error' }, err.message)); });
  }

  function seoEditor(seo, readonly) {
    seo = seo || {}; var en = seo.en || {}, ar = seo.ar || {};
    var F = {};
    [['title', 'SEO title', 'Shown in Google and the browser tab. Aim for under 65 characters.'], ['description', 'Meta description', 'Aim for 120–160 characters.'], ['canonical', 'Canonical URL', 'Leave empty to use the page’s own address.'], ['og_title', 'Social share title'], ['og_description', 'Social share description'], ['og_image', 'Social share image URL', '1200×630 recommended. Leave empty for the default.'], ['og_image_alt', 'Social share image alt text']].forEach(function (x) {
      var long = x[0] === 'description' || x[0] === 'og_description';
      F[x[0]] = { en: long ? A.textarea(en[x[0]] || '', { rows: 2 }) : A.input(en[x[0]] || ''), ar: long ? A.textarea(ar[x[0]] || '', { rows: 2 }) : A.input(ar[x[0]] || '') };
      F[x[0]].hint = x[2]; F[x[0]].label = x[1];
    });
    var noEn = A.check('Hide the English page from search engines (noindex)', en.noindex); var noAr = A.check('Hide the Arabic page from search engines (noindex)', ar.noindex);
    var wrap = h('div');
    Object.keys(F).forEach(function (k) {
      var counter = function (el) { if (k !== 'title' && k !== 'description') return null; var c = h('span', { class: 'hint' }); var up = function () { c.textContent = el.value.length + ' characters'; }; el.addEventListener('input', up); up(); return c; };
      var row = A.bi(F[k].label, F[k].en, F[k].ar, F[k].hint);
      var ce = counter(F[k].en), ca = counter(F[k].ar); if (ce) { F[k].en.parentNode.appendChild(ce); F[k].ar.parentNode.appendChild(ca); }
      wrap.appendChild(row);
    });
    wrap.appendChild(h('div', { class: 'btn-row' }, noEn.el, noAr.el));
    if (readonly) wrap.querySelectorAll('input,textarea').forEach(function (el) { el.disabled = true; });
    return { el: wrap, get: function () { var o = { en: {}, ar: {} }; Object.keys(F).forEach(function (k) { if (F[k].en.value.trim()) o.en[k] = F[k].en.value.trim(); if (F[k].ar.value.trim()) o.ar[k] = F[k].ar.value.trim(); }); if (noEn.input.checked) o.en.noindex = true; if (noAr.input.checked) o.ar.noindex = true; return o; } };
  }
  A.seoEditor = seoEditor;

  /* ================= MEDIA ================= */
  A.pages.media = function (root) {
    var q = A.qs();
    root.appendChild(A.head('Media library', 'Images and PDFs for the website. Files are public once uploaded.'));
    var f = { q: A.input(q.q || '', { type: 'search', placeholder: 'Search file name or alt text', 'aria-label': 'Search' }), folder: A.select([{ value: '', label: 'All folders' }], q.folder || '', { 'aria-label': 'Folder' }), type: A.select([{ value: '', label: 'All types' }, { value: 'image', label: 'Images' }, { value: 'pdf', label: 'PDFs' }], q.type || '', { 'aria-label': 'Type' }) };
    var upFolder = A.input('', { placeholder: 'folder (optional), e.g. blog', 'aria-label': 'Upload folder' });
    var file = h('input', { type: 'file', accept: 'image/jpeg,image/png,image/webp,image/gif,application/pdf', multiple: true, 'aria-label': 'Choose files' });
    var up = h('div', { class: 'panel' }, h('h2', null, 'Upload'), h('div', { class: 'filters' }, file, upFolder, h('button', { class: 'btn btn-primary', type: 'button', onclick: function (e) {
      var files = Array.prototype.slice.call(file.files); if (!files.length) return A.toast('Choose one or more files.', 'error');
      var btn = e.currentTarget; var chain = Promise.resolve(); var ok = 0;
      files.forEach(function (fl) { chain = chain.then(function () { var fd = new FormData(); fd.append('file', fl); fd.append('folder', upFolder.value || '/'); return A.api('POST', '/api/admin/media', fd).then(function () { ok++; }, function (err) { A.toast(fl.name + ': ' + err.message, 'error'); }); }); });
      A.busy(btn, chain).then(function () { if (ok) A.toast(ok + ' file(s) uploaded.', 'ok'); file.value = ''; load(); });
    } }, 'Upload')), h('div', { class: 'hint' }, 'JPG, PNG, WEBP, GIF or PDF, up to 4 MB each. Add alt text after uploading.'));
    if (A.can('media.upload')) root.appendChild(up);
    root.appendChild(h('div', { class: 'filters' }, f.q, f.folder, f.type));
    var grid = h('div', { class: 'media-grid' }); root.appendChild(grid);
    var pager = h('div'); root.appendChild(pager);
    var page = 1;
    function load() {
      A.api('GET', '/api/admin/media', undefined, { params: { q: f.q.value, folder: f.folder.value, type: f.type.value, page: page, per: 48 } }).then(function (r) {
        if (f.folder.options.length === 1) r.folders.forEach(function (fo) { f.folder.appendChild(h('option', { value: fo }, fo)); });
        A.clear(grid);
        if (!r.items.length) grid.appendChild(h('div', { class: 'empty' }, 'No files yet.'));
        r.items.forEach(function (m) { grid.appendChild(h('button', { type: 'button', class: 'media-item', onclick: function () { details(m, r.can); } }, h('div', { class: 'media-thumb' }, m.mime_type.indexOf('image/') === 0 ? h('img', { src: m.url, alt: m.alt_en || '', loading: 'lazy' }) : h('strong', null, 'PDF')), h('div', { class: 'media-meta' }, (m.title || m.path) + ' · ' + A.bytes(m.size_bytes)))); });
        A.clear(pager).appendChild(A.pager(r.total, r.page, r.per, function (p) { page = p; load(); }));
      }).catch(A.fail);
    }
    function details(m, can) {
      var alt_en = A.input(m.alt_en || ''), alt_ar = A.input(m.alt_ar || ''), title = A.input(m.title || ''), folder = A.input(m.folder || '/');
      var usage = h('div', { class: 'hint' }, 'Checking where it is used…');
      A.api('GET', '/api/admin/media/' + m.id + '/usage').then(function (r) { A.clear(usage).appendChild(document.createTextNode(r.usage.length ? 'Used in: ' + r.usage.map(function (u) { return u.label; }).join(', ') : 'Not used in any content.')); }).catch(function () { usage.textContent = ''; });
      var replace = h('input', { type: 'file', accept: m.mime_type.indexOf('image/') === 0 ? 'image/jpeg,image/png,image/webp,image/gif' : 'application/pdf', 'aria-label': 'Replace file' });
      var body = h('div', { class: 'grid-2' },
        h('div', null, m.mime_type.indexOf('image/') === 0 ? h('img', { src: m.url, alt: m.alt_en || '', style: { maxWidth: '100%', borderRadius: '8px', border: '1px solid #e6e0dc' } }) : h('a', { href: m.url, target: '_blank', rel: 'noopener' }, 'Open PDF'),
          h('dl', { class: 'kv', style: { marginTop: '.6rem' } }, h('dt', null, 'Size'), h('dd', null, A.bytes(m.size_bytes) + (m.width ? ' · ' + m.width + '×' + m.height : '')), h('dt', null, 'Uploaded'), h('dd', null, A.dateTime(m.created_at)), h('dt', null, 'URL'), h('dd', null, h('input', { type: 'text', readonly: true, value: m.url, onclick: function (e) { e.target.select(); } })))),
        h('div', null, A.field('Title', title), A.field('Alt text (English)', alt_en, 'Describe the image for people who cannot see it.'), A.field('Alt text (Arabic)', alt_ar), A.field('Folder', folder), usage,
          can.upload ? A.field('Replace file (keeps the same link)', replace) : null));
      if (alt_ar.setAttribute) alt_ar.setAttribute('dir', 'rtl');
      var actions = [{ label: 'Close' }];
      if (can.delete) actions.unshift({ label: 'Delete', kind: 'btn-danger', onClick: function (close) {
        A.confirm({ title: 'Delete this file?', text: 'If it is used on the website, those images will break.', ok: 'Delete', danger: true }).then(function (ok) {
          if (!ok) return;
          A.api('DELETE', '/api/admin/media/' + m.id).catch(function (err) { if (err.status === 409) return A.confirm({ title: 'This file is in use', text: err.message + ' Delete anyway?', ok: 'Delete anyway', danger: true }).then(function (y) { if (y) return A.api('DELETE', '/api/admin/media/' + m.id + '?force=1'); throw new Error('Cancelled'); }); throw err; })
            .then(function () { close(); A.toast('Deleted.', 'ok'); load(); }).catch(function (err) { if (err.message !== 'Cancelled') A.fail(err); });
        });
        return false;
      } });
      if (can.upload) actions.push({ label: 'Save', kind: 'btn-primary', onClick: function (close) {
        var p = A.api('PATCH', '/api/admin/media/' + m.id, { alt_en: alt_en.value, alt_ar: alt_ar.value, title: title.value, folder: folder.value });
        if (replace.files && replace.files[0]) p = p.then(function () { var fd = new FormData(); fd.append('file', replace.files[0]); return A.api('POST', '/api/admin/media/' + m.id + '/replace', fd); });
        p.then(function () { close(); A.toast('Saved.', 'ok'); load(); }).catch(A.fail);
        return false;
      } });
      A.modal({ title: m.title || 'File', wide: true, body: body, actions: actions });
    }
    var t; f.q.addEventListener('input', function () { clearTimeout(t); t = setTimeout(function () { page = 1; load(); }, 300); });
    f.folder.addEventListener('change', function () { page = 1; load(); }); f.type.addEventListener('change', function () { page = 1; load(); });
    load();
  };

  /* ================= SEO overview ================= */
  A.pages.seo = function (root) {
    root.appendChild(A.head('SEO', 'Titles, descriptions, canonical URLs, social sharing and indexing for every page. Changes go live on the next publish.'));
    if (A.gscSection) root.appendChild(A.gscSection());
    var body = h('div', null, h('div', { class: 'loading' }, 'Loading…')); root.appendChild(body);
    A.api('GET', '/api/admin/seo').then(function (r) {
      A.clear(body);
      var rows = r.pages.concat(r.entries);
      var warnCount = rows.filter(function (x) { return x.warnings.length; }).length;
      body.appendChild(h('div', { class: 'notice ' + (warnCount ? 'warn' : 'ok') }, warnCount ? warnCount + ' page(s) have suggestions.' : 'No issues found.', ' ', r.defaults_note));
      var canEditSeo = A.can('seo.edit');
      if (!canEditSeo) body.appendChild(h('div', { class: 'notice' }, 'Read-only view: you can see titles, descriptions and Google rankings. Ask someone with “Edit SEO settings” to change them.'));
      body.appendChild(A.table([
        { label: 'Page', render: function (x) { return h('div', null, h('strong', null, x.type === 'page' ? (PAGE_LABELS[x.slug] || x.slug) : x.label), h('div', { class: 'hint' }, x.type + (x.status ? ' · ' + x.status : ''))); } },
        { label: 'Title (EN)', render: function (x) { return x.en.title || '—'; } },
        { label: 'Description (EN)', render: function (x) { return h('span', { class: 'hint' }, (x.en.description || '—').slice(0, 110)); } },
        { label: 'Index', render: function (x) { return x.en.noindex || x.ar.noindex ? h('span', { class: 'badge b-closed' }, 'noindex') : 'Yes'; } },
        { label: 'Suggestions', render: function (x) { return x.warnings.length ? h('span', { class: 'hint' }, x.warnings.join('; ')) : '✓'; } }
      ], rows, { onRow: canEditSeo ? function (x) { if (x.type === 'page') editPageSeo(x); else location.href = '/admin/' + KIND[x.type].page + '/?id=' + x.id; } : null }));
    }).catch(function (e) { A.clear(body).appendChild(h('div', { class: 'notice error' }, e.message)); });
    function editPageSeo(x) {
      var title = { en: A.input(x.en.title || ''), ar: A.input(x.ar.title || '') }; var desc = { en: A.textarea(x.en.description || '', { rows: 3 }), ar: A.textarea(x.ar.description || '', { rows: 3 }) };
      var extra = seoEditor({ en: Object.assign({}, x.en, { title: undefined, description: undefined }), ar: Object.assign({}, x.ar, { title: undefined, description: undefined }) });
      extra.el.querySelectorAll('.field')[0].style.display = 'none'; extra.el.querySelectorAll('.field')[1].style.display = 'none';
      A.modal({ title: 'SEO: ' + (PAGE_LABELS[x.slug] || x.slug), wide: true, body: h('div', null, A.bi('Page title', title.en, title.ar), A.bi('Meta description', desc.en, desc.ar), extra.el), actions: [{ label: 'Cancel' }, { label: 'Save', kind: 'btn-primary', onClick: function (close) {
        var ex = extra.get(); delete ex.en.title; delete ex.en.description; delete ex.ar.title; delete ex.ar.description;
        var de = {}; var da = {}; ['canonical', 'og_title', 'og_description', 'og_image', 'og_image_alt', 'noindex'].forEach(function (k) { de[k] = ex.en[k] || null; da[k] = ex.ar[k] || null; });
        de[x.keys.title] = title.en.value; de[x.keys.description] = desc.en.value; da[x.keys.title] = title.ar.value; da[x.keys.description] = desc.ar.value;
        Object.keys(de).forEach(function (k) { if (de[k] === null) delete de[k]; }); Object.keys(da).forEach(function (k) { if (da[k] === null) delete da[k]; });
        A.api('PATCH', '/api/admin/blocks/' + x.id, { data_en: de, data_ar: da }).then(function () { close(); A.toast('Saved.', 'ok'); location.reload(); }).catch(A.fail);
        return false;
      } }] });
    }
  };

  /* ================= PUBLISH ================= */
  A.pages.publish = function (root) {
    root.appendChild(A.head('Publish to website', 'The public website is a fast static site. Publishing rebuilds it from the published content here.'));
    var body = h('div', null, h('div', { class: 'loading' }, 'Loading…')); root.appendChild(body);
    A.api('GET', '/api/admin/publish').then(function (r) {
      A.clear(body);
      if (!r.configured) body.appendChild(h('div', { class: 'notice warn' }, 'Publishing is not connected yet. The site owner needs to add a Vercel Deploy Hook (VERCEL_DEPLOY_HOOK_URL). See docs/DEPLOYMENT.md.'));
      body.appendChild(h('div', { class: 'cards' },
        h('div', { class: 'card' }, h('div', { class: 'k' }, 'Changes since last publish'), h('div', { class: 'v' }, String(r.unpublished_changes))),
        h('div', { class: 'card' }, h('div', { class: 'k' }, 'Awaiting approval'), h('div', { class: 'v' }, String(r.awaiting_approval)), h('div', { class: 's' }, 'Approve them on the item before publishing')),
        h('div', { class: 'card' }, h('div', { class: 'k' }, 'Last published'), h('div', { class: 'v', style: { fontSize: '1.05rem' } }, r.last_published_at ? A.dateTime(r.last_published_at) : 'Never'))));
      body.appendChild(h('div', { class: 'btn-row', style: { marginBottom: '1rem' } }, h('button', { class: 'btn btn-brass', type: 'button', onclick: function (e) { A.publishNow(e.currentTarget); } }, 'Publish now'), h('button', { class: 'btn', type: 'button', onclick: function () { preview({ page: 'home', lang: 'en' }); } }, 'Preview homepage')));
      body.appendChild(h('h2', null, 'History'));
      body.appendChild(A.table([{ label: 'When', render: function (j) { return A.dateTime(j.created_at); } }, { label: 'By', render: function (j) { return j.admin_users ? (j.admin_users.full_name || j.admin_users.email) : 'Schedule'; } }, { label: 'Note', key: 'reason' }, { label: 'Result', render: function (j) { return h('span', null, A.badge(j.status), h('div', { class: 'hint' }, j.detail || '')); } }], r.jobs, { empty: 'Nothing published from the admin yet.' }));
    }).catch(function (e) { A.clear(body).appendChild(h('div', { class: 'notice error' }, e.message)); });
  };
})();
