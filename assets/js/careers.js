/* NAFEER DIGITAL — careers application form: online submission with CV upload (to /api/apply) or WhatsApp. */
(function () {
  'use strict';
  var form = document.querySelector('[data-apply-online]');
  if (!form) return;
  var msgs = {};
  try { msgs = JSON.parse(form.getAttribute('data-msgs') || '{}'); } catch (err) { msgs = {}; }
  var statusEl = form.querySelector('[data-form-status]');
  var online = form.querySelector('[data-online-only]');
  var btn = form.querySelector('button[type="submit"]');
  var RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  var MAX_TOTAL = 4 * 1024 * 1024;
  var DOC = /\.(pdf|docx?)$/i, IMG = /\.(jpe?g|png|webp)$/i;
  var vacancyOpen = true;

  function val(n) { var el = form.elements[n]; return el && el.value ? String(el.value).trim() : ''; }
  function picked(n) { return Array.prototype.slice.call(form.querySelectorAll('input[name="' + n + '"]:checked')).map(function (x) { return x.value; }); }
  function setError(n, m) { var out = form.querySelector('[data-error-for="' + n + '"]'); var el = form.elements[n]; if (el && el.setAttribute) el.setAttribute('aria-invalid', m ? 'true' : 'false'); if (out) out.textContent = m || ''; }
  function showStatus(kind, text) { if (!statusEl) return; statusEl.hidden = false; statusEl.className = 'form-status ' + (kind === 'error' ? 'is-error' : 'is-success'); statusEl.textContent = text; }
  function method() { return (form.querySelector('input[name="method"]:checked') || {}).value || 'online'; }
  function syncMethod() { if (online) online.hidden = method() !== 'online'; }
  form.addEventListener('change', function (e) { if (e.target.name === 'method') syncMethod(); });
  syncMethod();

  // Is the vacancy still open? (published + before deadline). If not, keep WhatsApp only.
  if (window.fetch) {
    fetch('/api/vacancies/', { headers: { Accept: 'application/json' } }).then(function (r) { return r.ok ? r.json() : null; }).then(function (j) {
      if (!j || !j.vacancies) return;
      var slug = form.getAttribute('data-vacancy');
      vacancyOpen = j.vacancies.some(function (x) { return x.slug === slug && x.open; });
      if (!vacancyOpen) {
        var onlineRadio = form.querySelector('input[name="method"][value="online"]');
        var wa = form.querySelector('input[name="method"][value="whatsapp"]');
        if (onlineRadio) { onlineRadio.disabled = true; onlineRadio.checked = false; }
        if (wa) wa.checked = true;
        syncMethod();
        showStatus('error', msgs.closed);
      }
    }).catch(function () { /* keep the form usable; the server re-checks */ });
  }

  function checkFile(name, required) {
    var el = form.elements[name]; var f = el && el.files && el.files[0];
    if (!f) { if (required) { setError(name, msgs.errCv); return false; } setError(name, ''); return true; }
    var max = Number(el.getAttribute('data-max')) || 0;
    var okType = el.getAttribute('data-kind') === 'img' ? IMG.test(f.name) : DOC.test(f.name);
    if (!okType || (max && f.size > max)) { setError(name, msgs.errFile); return false; }
    setError(name, ''); return true;
  }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var ok = true, first = null;
    function bad(el) { ok = false; first = first || el; }
    if (!val('name')) { setError('name', msgs.errName); bad(form.elements.name); } else setError('name', '');
    if (!RE.test(val('email'))) { setError('email', msgs.errEmail); bad(form.elements.email); } else setError('email', '');
    var pos = picked('positions');
    if (!pos.length) { setError('positions', msgs.errPos); bad(form.querySelector('input[name="positions"]')); } else setError('positions', '');
    if (val('why').length < 20) { setError('why', msgs.errWhy); bad(form.elements.why); } else setError('why', '');
    var m = method();
    if (m === 'online') {
      if (!checkFile('cv', true)) bad(form.elements.cv);
      if (!checkFile('letter', false)) bad(form.elements.letter);
      if (!checkFile('photo', false)) bad(form.elements.photo);
      var total = ['cv', 'letter', 'photo'].reduce(function (s, n) { var f = form.elements[n].files[0]; return s + (f ? f.size : 0); }, 0);
      if (total > MAX_TOTAL) { setError('cv', msgs.errTotal); bad(form.elements.cv); }
      if (!form.elements.consent.checked) { setError('consent', msgs.errConsent); bad(form.elements.consent); } else setError('consent', '');
    }
    if (!ok) { showStatus('error', msgs.errSummary); if (first) first.focus(); return; }

    if (m === 'whatsapp') {
      var lines = [msgs.hello, ''];
      lines.push(msgs.lName + ': ' + val('name'));
      lines.push(msgs.lEmail + ': ' + val('email'));
      if (val('phone')) lines.push(msgs.lPhone + ': ' + val('phone'));
      if (val('country')) lines.push(msgs.lCountry + ': ' + val('country'));
      var langs = picked('langs'); if (langs.length) lines.push(msgs.lLangs + ': ' + langs.join(', '));
      lines.push(msgs.lPos + ': ' + pos.join(', '));
      if (val('link')) lines.push(msgs.lLink + ': ' + val('link'));
      lines.push('', msgs.lWhy, val('why'));
      var href = 'https://wa.me/' + form.getAttribute('data-wa-number') + '?text=' + encodeURIComponent(lines.join('\n'));
      var win = window.open(href, '_blank');
      if (win) { try { win.opener = null; } catch (err) { /* ignore */ } } else { window.location.href = href; }
      showStatus('success', msgs.okWa);
      return;
    }

    var data = new FormData(form);
    data.delete('method');
    data.append('vacancy', form.getAttribute('data-vacancy'));
    data.append('lang', form.getAttribute('data-lang'));
    ['cv', 'letter', 'photo'].forEach(function (n) { var f = form.elements[n].files[0]; if (!f) data.delete(n); });
    if (btn) btn.disabled = true;
    showStatus('success', msgs.sending);
    fetch(form.getAttribute('data-api'), { method: 'POST', body: data, credentials: 'same-origin', headers: { Accept: 'application/json' } })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { return { ok: r.ok, status: r.status, j: j }; }); })
      .then(function (res) {
        if (btn) btn.disabled = false;
        if (res.ok) { form.reset(); syncMethod(); showStatus('success', (res.j && res.j.message) || msgs.okOnline); statusEl.focus && statusEl.setAttribute('tabindex', '-1'); return; }
        if (res.j && res.j.field) setError(res.j.field, res.j.error);
        showStatus('error', (res.j && res.j.error) || msgs.errNet);
      })
      .catch(function () { if (btn) btn.disabled = false; showStatus('error', msgs.errNet); });
  });
})();
