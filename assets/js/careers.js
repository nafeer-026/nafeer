/* NAFEER DIGITAL — careers: live seat badges and the one-page application form on each position page.
   Seats and open/closed status come from the admin (GET /api/vacancies); applications are sent with
   the CV and photo to POST /api/apply (stored privately in the admin, never auto-decrementing seats). */
(function () {
  'use strict';
  var doc = document.documentElement;
  var isAr = doc.getAttribute('lang') === 'ar';

  /* ---------- seat badges + closed positions ---------- */
  var seatHost = document.querySelector('[data-seats-msgs]');
  var seatMsgs = {};
  try { seatMsgs = JSON.parse((seatHost && seatHost.getAttribute('data-seats-msgs')) || '{}'); } catch (err) { seatMsgs = {}; }
  function fmtNum(n) { try { return new Intl.NumberFormat(isAr ? 'ar' : 'en').format(n); } catch (e) { return String(n); } }
  function seatText(v) {
    if (!v.open) return seatMsgs.closed;
    var raw = String(v.seats || '').trim();
    if (!raw) return seatMsgs.fallback;
    if (/^\d+$/.test(raw)) {
      var n = Number(raw);
      if (n === 1) return seatMsgs.one;
      if (n === 2 && seatMsgs.two) return seatMsgs.two;
      if (isAr && n >= 3 && n <= 10) return seatMsgs.few.replace('{n}', fmtNum(n));
      return seatMsgs.many.replace('{n}', fmtNum(n));
    }
    return (isAr ? seatMsgs.few : seatMsgs.many).replace('{n}', raw);
  }
  /* A closed vacancy (Admin → Vacancies → Applications: Closed) hides the form and shows "Applications closed". */
  function closeForm(slug) {
    document.querySelectorAll('[data-apply-form][data-position="' + slug + '"]').forEach(function (f) {
      f.classList.add('is-closed');
      f.hidden = true; f.setAttribute('aria-hidden', 'true');
      var btn = f.querySelector('[data-submit]'); if (btn) btn.disabled = true;
      var card = f.closest('[data-apply-card]');
      if (card) card.classList.add('is-closed');
      var note = card && card.querySelector('[data-closed-note]');
      if (note) {
        if (!note.querySelector('strong')) {
          var title = document.createElement('strong');
          title.textContent = isAr ? 'التقديم مغلق' : 'Applications closed';
          note.insertBefore(document.createTextNode(' '), note.firstChild);
          note.insertBefore(title, note.firstChild);
        }
        note.classList.add('closed-note');
        note.hidden = false;
      }
      var intro = card && card.querySelector('.form-intro'); if (intro) intro.hidden = true;
    });
  }
  var badges = document.querySelectorAll('[data-seats]');
  if (badges.length && window.fetch) {
    fetch('/api/vacancies/', { headers: { Accept: 'application/json' } }).then(function (r) { return r.ok ? r.json() : null; }).then(function (j) {
      if (!j || !j.vacancies) return;
      var bySlug = {};
      j.vacancies.forEach(function (v) { bySlug[v.slug] = v; });
      var slugs = {};
      badges.forEach(function (b) { slugs[b.getAttribute('data-seats')] = true; });
      Object.keys(slugs).forEach(function (slug) {
        // A position missing from the API (draft/archived/past deadline) is treated as closed.
        var v = bySlug[slug] || { slug: slug, open: false };
        document.querySelectorAll('[data-seats="' + slug + '"]').forEach(function (b) {
          var txt = b.querySelector('[data-seats-text]');
          if (txt) txt.textContent = seatText(v);
          b.classList.toggle('is-closed', !v.open);
          b.classList.add('is-live');
        });
        if (!v.open) closeForm(slug);
      });
    }).catch(function () { /* keep the static "4–5 Available Seats" text; the server re-checks on submit */ });
  }

  /* ---------- application form ---------- */
  document.querySelectorAll('[data-apply-form]').forEach(function (form) {
    var msgs = {};
    try { msgs = JSON.parse(form.getAttribute('data-msgs') || '{}'); } catch (err) { msgs = {}; }
    var card = form.closest('[data-apply-card]');
    var statusEl = form.querySelector('[data-form-status]');
    var progress = form.querySelector('[data-progress]');
    var progressBar = form.querySelector('[data-progress-bar]');
    var progressLabel = form.querySelector('[data-progress-label]');
    var submitBtn = form.querySelector('[data-submit]');
    var lang = form.getAttribute('data-lang') || 'en';
    var LIMITS = { cv: 3 * 1024 * 1024, photo: 2 * 1024 * 1024 };
    var MAX_TOTAL = Math.floor(4.3 * 1024 * 1024);
    var EXT = { cv: ['pdf', 'doc', 'docx'], photo: ['jpg', 'jpeg', 'png'] };
    var RE_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
    var RE_PHONE = /^\+?[0-9\s().-]{6,24}$/;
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
      if (!f || !f.size) return msgs[base];
      var ext = (f.name.split('.').pop() || '').toLowerCase();
      if (EXT[kind].indexOf(ext) === -1) return msgs[base + 'Type'];
      if (f.size > LIMITS[kind]) return msgs[base + 'Size'];
      return '';
    }

    ['cv', 'photo'].forEach(function (kind) {
      var input = form.elements[kind];
      if (!input) return;
      input.addEventListener('change', function () {
        var f = fileFor(kind);
        var drop = input.closest('[data-file-drop]');
        var nameEl = drop && drop.querySelector('[data-file-name]');
        if (nameEl) nameEl.textContent = f ? f.name : msgs.noFile;
        if (drop) drop.classList.toggle('has-file', Boolean(f));
        setError(kind, f ? checkFile(kind) : '');
      });
    });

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
      var cvErr = checkFile('cv'); if (cvErr) errs.cv = cvErr;
      var phErr = checkFile('photo'); if (phErr) errs.photo = phErr;
      if (!cvErr && !phErr && fileFor('cv').size + fileFor('photo').size > MAX_TOTAL) errs.cv = msgs.errTotal;
      var m = val('motivation');
      if (len(m) < 20) errs.motivation = msgs.errMotivation;
      else if (len(m) > 500) errs.motivation = msgs.errMotivationLong;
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
    // Server field -> form field
    var FIELD = { why: 'motivation', link: 'portfolio', linkedin: 'linkedin', phone: 'phone', cv: 'cv', photo: 'photo', consent: 'consent', email: 'email', 'Email': 'email', 'Full name': 'name', 'Phone': 'phone', 'Country': 'country', 'Additional comments': 'comments' };
    function done() { busy = false; if (submitBtn) submitBtn.disabled = false; setProgress(null); }

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (busy || form.classList.contains('is-closed')) return;
      hideStatus();
      var errs = validate();
      var keys = Object.keys(errs);
      if (keys.length) {
        showStatus('error', msgs.errSummary);
        var first = form.elements[keys[0]]; if (first && first.focus) first.focus();
        return;
      }
      var data = new FormData();
      data.append('vacancy', form.getAttribute('data-vacancy'));
      data.append('positions', form.getAttribute('data-position-title'));
      data.append('lang', lang);
      data.append('name', val('name'));
      data.append('email', val('email'));
      data.append('phone', val('phone'));
      data.append('country', val('country'));
      data.append('why', val('motivation'));
      data.append('link', val('portfolio'));
      data.append('linkedin', val('linkedin'));
      data.append('comments', val('comments'));
      data.append('consent', 'yes');
      data.append('website', val('website'));
      data.append('cv', fileFor('cv'));
      data.append('photo', fileFor('photo'));

      busy = true; if (submitBtn) submitBtn.disabled = true;
      setProgress(msgs.sending, 2);
      var xhr = new XMLHttpRequest();
      xhr.open('POST', form.getAttribute('data-api') || '/api/apply/');
      xhr.setRequestHeader('Accept', 'application/json');
      xhr.upload.onprogress = function (ev) { if (ev.lengthComputable) setProgress(msgs.sending, (ev.loaded / ev.total) * 96); };
      xhr.onload = function () {
        var j = null; try { j = JSON.parse(xhr.responseText); } catch (err) { j = null; }
        if (xhr.status >= 200 && xhr.status < 300 && j && j.ok) {
          done();
          form.hidden = true;
          var ok = card && card.querySelector('[data-apply-success]');
          if (ok) { ok.hidden = false; ok.focus(); } else showStatus('success', msgs.success);
          return;
        }
        done();
        if (xhr.status === 410) { closeForm(form.getAttribute('data-position')); if (submitBtn) submitBtn.disabled = true; return showStatus('error', msgs.errClosed); }
        if (xhr.status === 429) return showStatus('error', msgs.errRate);
        if (xhr.status === 413) { setError('cv', msgs.errTotal); return showStatus('error', msgs.errSummary); }
        if (xhr.status === 400 && j && j.error) {
          var f = FIELD[j.field];
          if (f) { setError(f, j.error); var el = form.elements[f]; if (el && el.focus) el.focus(); }
          return showStatus('error', j.error);
        }
        showStatus('error', msgs.errSend);
        if (statusEl) statusEl.appendChild(fallbackLinks());
      };
      xhr.onerror = function () { done(); showStatus('error', msgs.errSend); if (statusEl) statusEl.appendChild(fallbackLinks()); };
      xhr.timeout = 90000; xhr.ontimeout = xhr.onerror;
      xhr.send(data);
    });
  });
})();
