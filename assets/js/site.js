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

  /* ---------- Careers: live seat badges (GET /api/positions; static text stays as fallback) ---------- */
  var seatBadges = document.querySelectorAll('[data-seats]');
  var seatHost = document.querySelector('[data-seats-msgs]');
  if (seatBadges.length && seatHost && window.fetch) {
    var seatMsgs = {};
    try { seatMsgs = JSON.parse(seatHost.getAttribute('data-seats-msgs') || '{}'); } catch (err) { seatMsgs = {}; }
    var isAr = doc.getAttribute('lang') === 'ar';
    var fmtNum = function (n) { try { return new Intl.NumberFormat(isAr ? 'ar' : 'en').format(n); } catch (e) { return String(n); } };
    var seatText = function (p) {
      if (!p.open) return seatMsgs.closed;
      var n = p.seats;
      if (n === 1) return seatMsgs.one;
      if (n === 2 && seatMsgs.two) return seatMsgs.two;
      if (isAr && n >= 3 && n <= 10) return seatMsgs.few.replace('{n}', fmtNum(n));
      return seatMsgs.many.replace('{n}', fmtNum(n));
    };
    fetch('/api/positions/', { headers: { Accept: 'application/json' } }).then(function (r) { return r.ok ? r.json() : null; }).then(function (j) {
      if (!j || !j.positions) return;
      j.positions.forEach(function (p) {
        document.querySelectorAll('[data-seats="' + p.slug + '"]').forEach(function (b) {
          var txt = b.querySelector('[data-seats-text]');
          if (txt) txt.textContent = seatText(p);
          b.classList.toggle('is-closed', !p.open);
          b.classList.add('is-live');
        });
        if (!p.open) {
          document.querySelectorAll('[data-apply-form][data-position="' + p.slug + '"]').forEach(function (f) {
            f.classList.add('is-closed');
            var btn = f.querySelector('[data-submit]'); if (btn) btn.disabled = true;
            var note = f.parentNode.querySelector('[data-closed-note]'); if (note) note.hidden = false;
          });
        }
      });
    }).catch(function () { /* keep the static "4–5 seats" text */ });
  }

  /* ---------- Careers: application form (uploads to /api/upload, submits to /api/apply) ---------- */
  document.querySelectorAll('[data-apply-form]').forEach(function (form) {
    var msgs = {};
    try { msgs = JSON.parse(form.getAttribute('data-msgs') || '{}'); } catch (err) { msgs = {}; }
    var card = form.closest('[data-apply-card]');
    var statusEl = form.querySelector('[data-form-status]');
    var progress = form.querySelector('[data-progress]');
    var progressBar = form.querySelector('[data-progress-bar]');
    var progressLabel = form.querySelector('[data-progress-label]');
    var submitBtn = form.querySelector('[data-submit]');
    var position = form.getAttribute('data-position');
    var lang = form.getAttribute('data-lang') || 'en';
    var LIMITS = { cv: 4 * 1024 * 1024, photo: 3 * 1024 * 1024 };
    var EXT = { cv: ['pdf', 'doc', 'docx'], photo: ['jpg', 'jpeg', 'png'] };
    var RE_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
    var RE_PHONE = /^\+?[0-9\s().-]{6,24}$/;
    var tokens = { cv: null, photo: null };
    var busy = false;

    function val(n) { var el = form.elements[n]; return el && typeof el.value === 'string' ? el.value.trim() : ''; }
    function len(s) { return Array.from ? Array.from(s).length : s.length; }
    function setError(n, m) {
      var out = form.querySelector('[data-error-for="' + n + '"]');
      var el = form.elements[n];
      if (el && el.setAttribute) el.setAttribute('aria-invalid', m ? 'true' : 'false');
      var drop = el && el.closest ? el.closest('[data-file-drop]') : null;
      if (drop) drop.classList.toggle('is-invalid', Boolean(m));
      if (out) out.textContent = m || '';
    }
    function showStatus(kind, text) { if (!statusEl) return; statusEl.hidden = false; statusEl.className = 'form-status ' + (kind === 'error' ? 'is-error' : 'is-success'); statusEl.textContent = text; }
    function hideStatus() { if (statusEl) { statusEl.hidden = true; statusEl.textContent = ''; } }
    function setProgress(label, pct) {
      if (!progress) return;
      progress.hidden = label === null;
      if (label !== null) { progressLabel.textContent = label; progressBar.style.width = Math.max(4, Math.min(100, pct)) + '%'; }
    }
    function fileFor(kind) { var el = form.elements[kind]; return el && el.files && el.files[0] ? el.files[0] : null; }
    function checkFile(kind) {
      var f = fileFor(kind);
      var base = kind === 'cv' ? 'errCv' : 'errPhoto';
      if (!f) return msgs[base];
      var ext = (f.name.split('.').pop() || '').toLowerCase();
      if (EXT[kind].indexOf(ext) === -1) return msgs[base + 'Type'];
      if (f.size > LIMITS[kind]) return msgs[base + 'Size'];
      if (!f.size) return msgs[base];
      return '';
    }

    // File pickers: show the chosen file name, reset its upload token
    ['cv', 'photo'].forEach(function (kind) {
      var input = form.elements[kind];
      if (!input) return;
      input.addEventListener('change', function () {
        tokens[kind] = null;
        var f = fileFor(kind);
        var drop = input.closest('[data-file-drop]');
        var nameEl = drop && drop.querySelector('[data-file-name]');
        if (nameEl) nameEl.textContent = f ? f.name : msgs.noFile;
        if (drop) drop.classList.toggle('has-file', Boolean(f));
        setError(kind, f ? checkFile(kind) : '');
      });
    });

    // Live character counter for the motivation statement
    var motivation = form.elements.motivation;
    var counter = form.querySelector('[data-counter]');
    if (motivation && counter) {
      var updateCount = function () { var n = len(motivation.value); counter.textContent = msgs.counter.replace('{n}', String(n)); counter.classList.toggle('is-over', n > 500); };
      motivation.addEventListener('input', updateCount); updateCount();
    }

    function validate() {
      var errs = {};
      if (len(val('name')) < 2) errs.name = msgs.errName;
      if (!RE_EMAIL.test(val('email'))) errs.email = msgs.errEmail;
      if (!RE_PHONE.test(val('phone')) || val('phone').replace(/\D/g, '').length < 6) errs.phone = msgs.errPhone;
      var cvErr = tokens.cv ? '' : checkFile('cv'); if (cvErr) errs.cv = cvErr;
      var phErr = tokens.photo ? '' : checkFile('photo'); if (phErr) errs.photo = phErr;
      if (!val('motivation')) errs.motivation = msgs.errMotivation;
      else if (len(val('motivation')) > 500) errs.motivation = msgs.errMotivationLong;
      ['linkedin', 'portfolio'].forEach(function (n) {
        var v = val(n); if (!v) return;
        try { var u = new URL(/^https?:\/\//i.test(v) ? v : 'https://' + v); if (!/^https?:$/.test(u.protocol) || u.hostname.indexOf('.') === -1) throw 0; } catch (e) { errs[n] = msgs.errUrl; }
      });
      if (len(val('comments')) > 1000) errs.comments = msgs.errComments;
      if (!form.elements.consent.checked) errs.consent = msgs.errConsent;
      ['name', 'email', 'phone', 'cv', 'photo', 'motivation', 'linkedin', 'portfolio', 'comments', 'consent'].forEach(function (n) { setError(n, errs[n] || ''); });
      return errs;
    }
    ['name', 'email', 'phone', 'motivation', 'linkedin', 'portfolio', 'comments'].forEach(function (n) {
      var el = form.elements[n];
      if (el) el.addEventListener('blur', function () { if (el.getAttribute('aria-invalid') === 'true') validate(); });
    });
    if (form.elements.consent) form.elements.consent.addEventListener('change', function () { if (form.elements.consent.checked) setError('consent', ''); });

    function upload(kind, label) {
      return new Promise(function (resolve, reject) {
        var f = fileFor(kind);
        var xhr = new XMLHttpRequest();
        xhr.open('POST', '/api/upload/?kind=' + kind);
        xhr.setRequestHeader('Content-Type', f.type || 'application/octet-stream');
        xhr.setRequestHeader('X-File-Name', encodeURIComponent(f.name));
        xhr.upload.onprogress = function (e) { if (e.lengthComputable) setProgress(label, (e.loaded / e.total) * 100); };
        xhr.onload = function () {
          var j = null; try { j = JSON.parse(xhr.responseText); } catch (e) { j = null; }
          if (xhr.status === 200 && j && j.ok && j.token) return resolve(j.token);
          var err = new Error((j && j.error) || 'upload_failed'); err.status = xhr.status; err.field = kind; reject(err);
        };
        xhr.onerror = function () { var err = new Error('network'); err.status = 0; reject(err); };
        xhr.timeout = 90000; xhr.ontimeout = xhr.onerror;
        setProgress(label, 2);
        xhr.send(f);
      });
    }

    function fallbackLinks() {
      var p = document.createElement('p');
      p.className = 'form-fallback';
      var wa = document.createElement('a');
      wa.href = 'https://wa.me/' + form.getAttribute('data-wa-number') + '?text=' + encodeURIComponent(msgs.subject + ': ' + msgs.positionTitle);
      wa.target = '_blank'; wa.rel = 'noopener'; wa.textContent = 'WhatsApp';
      var mail = document.createElement('a');
      var email = form.getAttribute('data-email');
      mail.href = 'mailto:' + email + '?subject=' + encodeURIComponent(msgs.subject + ' — ' + msgs.positionTitle);
      mail.textContent = email; mail.dir = 'ltr';
      p.appendChild(wa); p.appendChild(document.createTextNode(' · ')); p.appendChild(mail);
      return p;
    }
    function fail(code, fields) {
      busy = false; if (submitBtn) submitBtn.disabled = false; setProgress(null);
      if (code === 'validation' && fields) {
        var map = { name: msgs.errName, email: msgs.errEmail, phone: msgs.errPhone, motivation: msgs.errMotivation, linkedin: msgs.errUrl, portfolio: msgs.errUrl, comments: msgs.errComments, consent: msgs.errConsent, cv: msgs.errCv, photo: msgs.errPhoto };
        var expired = false;
        Object.keys(fields).forEach(function (k) {
          if ((k === 'cv' || k === 'photo') && fields[k] === 'expired') { tokens[k] = null; expired = true; }
          if (k === 'motivation' && fields[k] === 'too_long') return setError(k, msgs.errMotivationLong);
          if (map[k]) setError(k, map[k]);
        });
        return showStatus('error', expired ? msgs.errExpired : msgs.errSummary);
      }
      if (code === 'invalid_cv_type') { setError('cv', msgs.errCvType); return showStatus('error', msgs.errSummary); }
      if (code === 'invalid_photo_type') { setError('photo', msgs.errPhotoType); return showStatus('error', msgs.errSummary); }
      if (code === 'file_too_large') { return showStatus('error', msgs.errSummary); }
      if (code === 'position_closed') { var note = card && card.querySelector('[data-closed-note]'); if (note) note.hidden = false; if (submitBtn) submitBtn.disabled = true; return showStatus('error', msgs.errClosed); }
      if (code === 'rate_limited') return showStatus('error', msgs.errRate);
      showStatus('error', msgs.errSend);
      statusEl.appendChild(fallbackLinks());
    }
    // When the server could not email the team (Resend not configured), send a short notice
    // through the site's existing Web3Forms inbox. Fire and forget: the application is already stored.
    function notifyFallback(res, data) {
      var key = form.getAttribute('data-w3f');
      if (!key || !window.fetch) return;
      try {
        fetch('https://api.web3forms.com/submit', {
          method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify({
            access_key: key, subject: 'New internship application: ' + msgs.positionEn + ' — ' + data.name,
            from_name: 'NAFEER DIGITAL Careers', replyto: data.email, botcheck: '',
            position: msgs.positionEn, name: data.name, email: data.email, whatsapp: data.phone, country: data.country,
            message: data.motivation, cv_download: res.cvUrl || '', photo_view: res.photoUrl || '', admin: res.adminUrl || '', note: 'CV and photo links open directly (valid 90 days, no password needed).'
          })
        }).catch(function () {});
      } catch (e) { /* ignore */ }
    }

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (busy) return;
      hideStatus();
      var errs = validate();
      var keys = Object.keys(errs);
      if (keys.length) {
        showStatus('error', msgs.errSummary);
        var first = form.elements[keys[0]]; if (first && first.focus) first.focus();
        return;
      }
      busy = true; if (submitBtn) submitBtn.disabled = true;
      var chain = Promise.resolve();
      if (!tokens.cv) chain = chain.then(function () { return upload('cv', msgs.uploadingCv).then(function (t) { tokens.cv = t; }); });
      if (!tokens.photo) chain = chain.then(function () { return upload('photo', msgs.uploadingPhoto).then(function (t) { tokens.photo = t; }); });
      var data = { position: position, lang: lang, name: val('name'), email: val('email'), phone: val('phone'), motivation: val('motivation'), country: val('country'), linkedin: val('linkedin'), portfolio: val('portfolio'), comments: val('comments'), consent: form.elements.consent.checked, website: val('website') };
      chain.then(function () {
        setProgress(msgs.sending, 100);
        data.cvToken = tokens.cv; data.photoToken = tokens.photo;
        return fetch('/api/apply/', { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(data) })
          .then(function (r) { return r.json().catch(function () { return { ok: false, error: 'server_error' }; }).then(function (j) { j.status = r.status; return j; }); });
      }).then(function (j) {
        if (!j || !j.ok) return fail(j && j.error, j && j.fields);
        if (j.notified === false) notifyFallback(j, data);
        busy = false; setProgress(null);
        form.hidden = true;
        var ok = card && card.querySelector('[data-apply-success]');
        if (ok) { ok.hidden = false; ok.focus(); }
        else showStatus('success', msgs.success);
      }).catch(function (err) {
        if (err && err.field && (err.message === 'invalid_cv_type' || err.message === 'invalid_photo_type' || err.message === 'file_too_large' || err.message === 'empty_file')) {
          if (err.message === 'file_too_large') setError(err.field, err.field === 'cv' ? msgs.errCvSize : msgs.errPhotoSize);
          else setError(err.field, err.field === 'cv' ? msgs.errCvType : msgs.errPhotoType);
          busy = false; if (submitBtn) submitBtn.disabled = false; setProgress(null);
          return showStatus('error', msgs.errSummary);
        }
        fail(err && err.message);
      });
    });
  });
})();
