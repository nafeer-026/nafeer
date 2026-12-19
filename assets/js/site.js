/* NAFEER DIGITAL — site behaviour (no dependencies, progressive enhancement) */
(function () {
  'use strict';
  var doc = document.documentElement;
  var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- Header state ---------- */
  var header = document.querySelector('[data-header]');
  function onScroll() { if (header) header.classList.toggle('is-scrolled', window.scrollY > 8); }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  /* ---------- Mobile navigation drawer ---------- */
  var toggle = document.querySelector('[data-nav-toggle]');
  var nav = document.querySelector('[data-nav]');
  function setNav(open) {
    if (!toggle || !nav) return;
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-label', open ? toggle.getAttribute('data-label-close') : toggle.getAttribute('data-label-open'));
    nav.classList.toggle('is-open', open);
    document.body.classList.toggle('nav-open', open);
    if (open) { var first = nav.querySelector('a'); if (first) first.focus({ preventScroll: true }); }
  }
  if (toggle && nav) {
    toggle.addEventListener('click', function () { setNav(toggle.getAttribute('aria-expanded') !== 'true'); });
    nav.addEventListener('click', function (e) { if (e.target.closest('a')) setNav(false); });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && toggle.getAttribute('aria-expanded') === 'true') { setNav(false); toggle.focus(); }
    });
    window.addEventListener('resize', function () { if (window.innerWidth > 1020) setNav(false); });
  }

  /* ---------- Reveal on scroll (only for items below the fold) ---------- */
  var reveals = document.querySelectorAll('.reveal');
  if (!reduceMotion && 'IntersectionObserver' in window && reveals.length) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        var el = entry.target;
        el.classList.add('is-visible');
        io.unobserve(el);
        el.addEventListener('transitionend', function done() {
          el.classList.remove('reveal-ready', 'reveal-pending', 'is-visible');
          el.removeEventListener('transitionend', done);
        });
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    var vh = window.innerHeight || 800;
    reveals.forEach(function (el) {
      if (el.getBoundingClientRect().top > vh * 0.92) {
        el.classList.add('reveal-pending');
        requestAnimationFrame(function () { el.classList.add('reveal-ready'); });
        io.observe(el);
      }
    });
  }

  /* ---------- Blog category filter ---------- */
  var filter = document.querySelector('[data-filter]');
  var grid = document.querySelector('[data-filter-grid]');
  if (filter && grid) {
    filter.hidden = false;
    var status = document.querySelector('[data-filter-status]');
    var listSection = grid.closest('.blog-list');
    var featuredCard = listSection ? listSection.querySelector('.featured-wrap .article-card') : null;
    filter.addEventListener('click', function (e) {
      var btn = e.target.closest('[data-filter-value]');
      if (!btn) return;
      var value = btn.getAttribute('data-filter-value');
      filter.querySelectorAll('[data-filter-value]').forEach(function (b) { b.setAttribute('aria-pressed', String(b === btn)); });
      var shown = 0;
      grid.querySelectorAll('[data-cat]').forEach(function (card) {
        var match = value === 'all' || card.getAttribute('data-cat') === value;
        card.classList.toggle('is-hidden', !match);
        card.classList.remove('reveal-pending', 'reveal-ready');
        if (match) shown++;
      });
      // Featured card joins the grid when filtering
      if (featuredCard) {
        var fMatch = value === 'all' || featuredCard.getAttribute('data-cat') === value;
        listSection.classList.toggle('is-filtered', value !== 'all');
        if (value !== 'all' && fMatch) {
          var clone = grid.querySelector('[data-featured-clone]');
          if (!clone) { clone = featuredCard.cloneNode(true); clone.classList.remove('article-card-featured'); clone.setAttribute('data-featured-clone', ''); clone.querySelectorAll('[fetchpriority]').forEach(function (i) { i.removeAttribute('fetchpriority'); }); grid.insertBefore(clone, grid.firstChild); }
          clone.classList.remove('is-hidden'); shown++;
        } else {
          var c = grid.querySelector('[data-featured-clone]');
          if (c) c.classList.add('is-hidden');
          if (value === 'all') shown++;
        }
      }
      if (status) status.textContent = String(shown);
    });
  }

  /* ---------- Table of contents highlight ---------- */
  var tocLinks = document.querySelectorAll('.toc a[href^="#"]');
  if (tocLinks.length && 'IntersectionObserver' in window) {
    var map = {};
    tocLinks.forEach(function (a) { map[a.getAttribute('href').slice(1)] = a; });
    var tocIO = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          tocLinks.forEach(function (a) { a.classList.remove('is-active'); });
          var link = map[entry.target.id];
          if (link) link.classList.add('is-active');
        }
      });
    }, { rootMargin: '-20% 0px -70% 0px' });
    Object.keys(map).forEach(function (id) { var h = document.getElementById(id); if (h) tocIO.observe(h); });
  }

  /* ---------- Campaign source (UTM) + external referrer, kept for this visit ---------- */
  var UTM_KEYS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content'];
  var visit = { utm: {}, referrer: '' };
  try {
    var sp = new URLSearchParams(window.location.search); var fresh = {};
    UTM_KEYS.forEach(function (k) { var val = sp.get(k); if (val) fresh[k] = val.slice(0, 150); });
    if (Object.keys(fresh).length) sessionStorage.setItem('nd_utm', JSON.stringify(fresh));
    visit.utm = Object.keys(fresh).length ? fresh : (JSON.parse(sessionStorage.getItem('nd_utm') || '{}') || {});
    var ref = document.referrer;
    if (ref && new URL(ref).host !== window.location.host) sessionStorage.setItem('nd_ref', ref.slice(0, 500));
    visit.referrer = sessionStorage.getItem('nd_ref') || '';
  } catch (err) { /* storage blocked: send what this page knows */ }

  /* Save the enquiry in the admin (Leads). Sent before WhatsApp / email opens and never blocks it:
     keepalive lets the request finish even when the page navigates to mailto:. */
  function saveLead(form, method) {
    var api = form.getAttribute('data-lead-api');
    if (!api || !window.fetch) return;
    var f = form.elements;
    var val = function (n) { return f[n] && f[n].value ? String(f[n].value).trim() : ''; };
    var payload = {
      name: val('name'), email: val('email'), phone: val('phone'), company: val('company'), service: val('service'), budget: val('budget'),
      message: val('message'), website: val('website'), method: method, lang: form.getAttribute('data-lang') || document.documentElement.lang || 'en',
      form: form.getAttribute('data-form-id') || '', page: window.location.href.slice(0, 500), referrer: visit.referrer, utm: visit.utm
    };
    var key = JSON.stringify([payload.name, payload.email, payload.phone, payload.service, payload.message]);
    if (form._leadKey === key) return; // same enquiry sent twice (e.g. WhatsApp, then email): save once
    form._leadKey = key;
    try {
      fetch(api, { method: 'POST', credentials: 'same-origin', keepalive: true, headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(payload) })
        .then(function (r) { if (!r.ok) form._leadKey = null; }, function () { form._leadKey = null; });
    } catch (err) { form._leadKey = null; }
  }

  /* ---------- Enquiry forms (saved as a lead, then sent by WhatsApp / email) ---------- */
  var EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  document.querySelectorAll('[data-enquiry]').forEach(function (form) {
    var msgs = {};
    try { msgs = JSON.parse(form.getAttribute('data-msgs') || '{}'); } catch (err) { msgs = {}; }
    var statusEl = form.querySelector('[data-form-status]');
    var waNumber = form.getAttribute('data-wa-number');
    var email = form.getAttribute('data-email');

    // Preselect service from ?service=slug
    var params = new URLSearchParams(window.location.search);
    var wanted = params.get('service');
    if (wanted) {
      var opt = form.querySelector('option[data-slug="' + wanted.replace(/[^a-z0-9-]/g, '') + '"]');
      if (opt) opt.selected = true;
    }

    function setError(name, message) {
      var field = form.elements[name];
      var out = form.querySelector('[data-error-for="' + name + '"]');
      if (field) field.setAttribute('aria-invalid', message ? 'true' : 'false');
      if (out) out.textContent = message || '';
    }
    function showStatus(kind, text) {
      if (!statusEl) return;
      statusEl.hidden = false;
      statusEl.className = 'form-status ' + (kind === 'error' ? 'is-error' : 'is-success');
      statusEl.textContent = text;
    }
    function validate() {
      var ok = true; var firstBad = null;
      var name = form.elements.name.value.trim();
      var mail = form.elements.email.value.trim();
      var message = form.elements.message.value.trim();
      if (!name) { setError('name', msgs.errName); ok = false; firstBad = firstBad || form.elements.name; } else setError('name', '');
      if (!EMAIL_RE.test(mail)) { setError('email', msgs.errEmail); ok = false; firstBad = firstBad || form.elements.email; } else setError('email', '');
      if (message.length < 10) { setError('message', msgs.errMessage); ok = false; firstBad = firstBad || form.elements.message; } else setError('message', '');
      return { ok: ok, firstBad: firstBad };
    }
    ['name', 'email', 'message'].forEach(function (n) {
      var el = form.elements[n];
      if (el) el.addEventListener('blur', function () { if (el.getAttribute('aria-invalid') === 'true') validate(); });
    });

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var v = validate();
      if (!v.ok) { showStatus('error', msgs.errSummary); if (v.firstBad) v.firstBad.focus(); return; }
      var f = form.elements;
      var lines = [msgs.hello, ''];
      lines.push(msgs.lineName + ': ' + f.name.value.trim());
      lines.push(msgs.lineEmail + ': ' + f.email.value.trim());
      if (f.phone.value.trim()) lines.push(msgs.linePhone + ': ' + f.phone.value.trim());
      if (f.company.value.trim()) lines.push(msgs.lineCompany + ': ' + f.company.value.trim());
      if (f.service.value) lines.push(msgs.lineService + ': ' + f.service.value);
      lines.push('', msgs.lineMessage + ':', f.message.value.trim());
      var text = lines.join('\n');
      var method = (form.querySelector('input[name="method"]:checked') || {}).value || 'whatsapp';
      saveLead(form, method);
      if (method === 'email') {
        var subject = msgs.subject + (f.service.value ? ' — ' + f.service.value : '');
        window.location.href = 'mailto:' + email + '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(text);
        showStatus('success', msgs.okEmail);
      } else {
        var href = 'https://wa.me/' + waNumber + '?text=' + encodeURIComponent(text);
        var win = window.open(href, '_blank');
        if (win) { try { win.opener = null; } catch (err) { /* ignore */ } } else { window.location.href = href; }
        showStatus('success', msgs.okWa);
      }
    });
  });

  /* ---------- Google Analytics 4 (only when a measurement ID is configured in the admin) ---------- */
  var ga = document.body && document.body.getAttribute('data-ga4');
  if (ga && /^G-[A-Z0-9]{4,15}$/.test(ga)) {
    window.dataLayer = window.dataLayer || [];
    window.gtag = function () { window.dataLayer.push(arguments); };
    window.gtag('js', new Date());
    window.gtag('config', ga, { anonymize_ip: true });
    var gs = document.createElement('script'); gs.async = true; gs.src = 'https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(ga);
    document.head.appendChild(gs);
  }

  /* ---------- Microsoft Clarity (only when a project ID is configured) ---------- */
  var cl = document.body && document.body.getAttribute('data-clarity');
  if (cl && /^[a-z0-9]{6,20}$/i.test(cl)) {
    window.clarity = window.clarity || function () { (window.clarity.q = window.clarity.q || []).push(arguments); };
    var cs = document.createElement('script'); cs.async = true; cs.src = 'https://www.clarity.ms/tag/' + encodeURIComponent(cl);
    document.head.appendChild(cs);
  }
})();
