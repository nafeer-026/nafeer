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

  /* ---------- Enquiry forms (WhatsApp / email, no backend) ---------- */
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

  /* ---------- Internship application (WhatsApp / email, no backend) ---------- */
  document.querySelectorAll('[data-apply]').forEach(function (form) {
    var msgs = {};
    try { msgs = JSON.parse(form.getAttribute('data-msgs') || '{}'); } catch (err) { msgs = {}; }
    var statusEl = form.querySelector('[data-form-status]');
    var waNumber = form.getAttribute('data-wa-number');
    var email = form.getAttribute('data-email');
    var RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
    function val(n) { var el = form.elements[n]; return el && el.value ? String(el.value).trim() : ''; }
    function picked(n) { return Array.prototype.slice.call(form.querySelectorAll('input[name="' + n + '"]:checked')).map(function (x) { return x.value; }); }
    function setError(n, m) { var out = form.querySelector('[data-error-for="' + n + '"]'); var el = form.elements[n]; if (el && el.setAttribute) el.setAttribute('aria-invalid', m ? 'true' : 'false'); if (out) out.textContent = m || ''; }
    function showStatus(kind, text) { if (!statusEl) return; statusEl.hidden = false; statusEl.className = 'form-status ' + (kind === 'error' ? 'is-error' : 'is-success'); statusEl.textContent = text; }
    if (/[?&]sent=1/.test(window.location.search)) showStatus('success', msgs.okSent);
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var ok = true, first = null;
      if (!val('name')) { setError('name', msgs.errName); ok = false; first = first || form.elements.name; } else setError('name', '');
      if (!RE.test(val('email'))) { setError('email', msgs.errEmail); ok = false; first = first || form.elements.email; } else setError('email', '');
      var pos = picked('positions');
      if (!pos.length) { setError('positions', msgs.errPos); ok = false; first = first || form.querySelector('input[name="positions"]'); } else setError('positions', '');
      if (val('why').length < 20) { setError('why', msgs.errWhy); ok = false; first = first || form.elements.why; } else setError('why', '');
      if (!ok) { showStatus('error', msgs.errSummary); if (first) first.focus(); return; }
      var lines = [msgs.hello, ''];
      lines.push(msgs.lName + ': ' + val('name'));
      lines.push(msgs.lEmail + ': ' + val('email'));
      if (val('phone')) lines.push(msgs.lPhone + ': ' + val('phone'));
      if (val('country')) lines.push(msgs.lCountry + ': ' + val('country'));
      var langs = picked('langs'); if (langs.length) lines.push(msgs.lLangs + ': ' + langs.join(', '));
      lines.push(msgs.lPos + ': ' + pos.join(', '));
      if (val('link')) lines.push(msgs.lLink + ': ' + val('link'));
      lines.push('', msgs.lWhy, val('why'));
      var text = lines.join('\n');
      var method = (form.querySelector('input[name="method"]:checked') || {}).value || 'whatsapp';
      if (method === 'email') {
        var subj = msgs.subject + ' — ' + val('name');
        var gm = 'https://mail.google.com/mail/?view=cm&fs=1&to=' + encodeURIComponent(email) + '&su=' + encodeURIComponent(subj) + '&body=' + encodeURIComponent(text);
        var btn = form.querySelector('button[type="submit"]');
        var fallback = function () {
          if (btn) btn.disabled = false;
          showStatus('error', msgs.errSend || '');
          var p = document.createElement('p');
          var a1 = document.createElement('a'); a1.href = gm; a1.target = '_blank'; a1.rel = 'noopener'; a1.textContent = msgs.gmail; p.appendChild(a1);
          p.appendChild(document.createTextNode(' · ' + (msgs.gmailTo || '') + ' '));
          var m = document.createElement('a'); m.href = 'mailto:' + email + '?subject=' + encodeURIComponent(subj) + '&body=' + encodeURIComponent(text); m.textContent = email; m.dir = 'ltr';
          p.appendChild(m);
          statusEl.appendChild(p);
        };
        if (btn) btn.disabled = true;
        showStatus('success', msgs.sending || '');
        var done = false;
        var timer = setTimeout(function () { if (!done) { done = true; fallback(); } }, 20000);
        fetch('https://api.web3forms.com/submit', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
          body: JSON.stringify({
            access_key: form.getAttribute('data-w3f'), subject: subj, from_name: 'NAFEER DIGITAL Careers', replyto: val('email'), botcheck: '',
            name: val('name'), email: val('email'), whatsapp: val('phone'), country: val('country'),
            languages: langs.join(', '), positions: pos.join(', '), link: val('link'), message: val('why')
          })
        }).then(function (r) { return r.json(); }).then(function (j) {
          if (done) return; done = true; clearTimeout(timer);
          if (j && j.success) { if (btn) btn.disabled = false; showStatus('success', msgs.okSent); form.reset(); }
          else fallback();
        }).catch(function () { if (done) return; done = true; clearTimeout(timer); fallback(); });
      } else {
        var href = 'https://wa.me/' + waNumber + '?text=' + encodeURIComponent(text);
        var win = window.open(href, '_blank');
        if (win) { try { win.opener = null; } catch (err) { /* ignore */ } } else { window.location.href = href; }
        showStatus('success', msgs.okWa);
      }
    });
  });
})();
