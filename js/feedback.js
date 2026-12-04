(function () {
  'use strict';
  const U = window.MathBridgeFeedbackTools;
  const form = document.getElementById('feedback-form');
  if (!U || !form) return;

  const KEY = 'mathbridge.feedback.draft.v1';
  const $ = function (id) { return document.getElementById(id); };
  const FIELDS = { section: 'fb-section', kind: 'fb-kind', location: 'fb-location', source: 'fb-source', title: 'fb-page-title', message: 'fb-message', email: 'fb-email' };
  const base = window.location.href;
  const endpoint = U.validateEndpoint((window.MathBridgeFeedbackConfig || {}).formspreeEndpoint);
  let sending = false;
  let attempted = false;
  let storageAvailable = true;
  let saveTimer = null;

  function status(message, error) {
    $('fb-form-status').textContent = message;
    $('fb-form-status').classList.toggle('is-error', Boolean(error));
  }
  function readFields() {
    const raw = {};
    Object.keys(FIELDS).forEach(function (key) { raw[key] = $(FIELDS[key]).value; });
    return U.normalizeDraft(raw, base);
  }
  function hasWriting(draft) {
    return Boolean(draft.message || draft.location || draft.kind || draft.email);
  }
  function applyFields(draft) {
    Object.keys(FIELDS).forEach(function (key) { $(FIELDS[key]).value = draft[key] || ''; });
    renderCount();
    renderSource();
  }
  function renderCount() {
    $('fb-count').textContent = number($('fb-message').value.length) + ' / 4,000 characters';
  }
  function number(value) { return value.toLocaleString('en-US'); }
  function renderSource() {
    const title = $('fb-page-title').value;
    const source = U.sanitizeSource($('fb-source').value, base);
    $('fb-source-caption').hidden = !source;
    $('fb-source-caption').textContent = source ? 'Attached page: ' + (title || source) : '';
  }
  function draftStatus() {
    $('fb-draft-status').textContent = !storageAvailable
      ? 'This browser cannot keep a draft. Copy or download your note before leaving. A copy is not a delivery receipt.'
      : attempted
        ? 'A copy is kept in this tab. Check the feedback service’s result before sending this note again.'
        : 'Your draft is kept in this tab. Copying or downloading it does not send it to MathBridge. Use Clear draft to remove it.';
  }
  function persist() {
    window.clearTimeout(saveTimer);
    try {
      window.sessionStorage.setItem(KEY, JSON.stringify({ version: 1, data: readFields(), attempted: attempted }));
      storageAvailable = true;
    } catch (_) {
      storageAvailable = false;
    }
    draftStatus();
    return storageAvailable;
  }
  function saveSoon() {
    window.clearTimeout(saveTimer);
    saveTimer = window.setTimeout(persist, 250);
  }
  function loadDraft() {
    try {
      const raw = window.sessionStorage.getItem(KEY);
      if (!raw) return null;
      const envelope = JSON.parse(raw);
      if (!envelope || envelope.version !== 1 || !envelope.data || typeof envelope.data !== 'object') return null;
      attempted = envelope.attempted === true;
      return U.normalizeDraft(envelope.data, base);
    } catch (_) {
      // A damaged draft and blocked storage both leave the form usable.
      return null;
    }
  }
  function incomingContext() {
    const query = new URL(base).searchParams;
    const source = U.sanitizeSource(query.get('source'), base);
    const value = query.get('section');
    const section = source ? U.sectionForSource(source) : (Object.prototype.hasOwnProperty.call(U.SECTION_LABELS, value) ? value : '');
    const title = source ? U.cleanText(query.get('title'), 160).replace(/\s+/g, ' ').trim() : '';
    return { section: section, source: source, title: title };
  }
  const incoming = incomingContext();
  const blank = U.normalizeDraft({}, base);
  function freshDraft() {
    return Object.assign({}, blank, incoming);
  }
  const restored = loadDraft();
  if (restored && hasWriting(restored)) {
    applyFields(restored);
    if (incoming.source && incoming.source !== restored.source) {
      $('fb-context-choice').hidden = false;
      $('fb-context-description').textContent = 'Your earlier draft is still here. You opened Feedback from ' + (incoming.title || incoming.source) + '.';
    }
  } else {
    attempted = false;
    applyFields(Object.assign({}, restored || blank, incoming));
  }

  function clearDraft(useIncoming) {
    if (hasWriting(readFields()) && !window.confirm('Clear this feedback draft? Copy or download anything you want to keep first. Your other MathBridge progress will stay unchanged.')) return;
    window.clearTimeout(saveTimer);
    attempted = false;
    sending = false;
    applyFields(useIncoming ? freshDraft() : Object.assign({}, blank));
    $('fb-website').value = '';
    $('fb-context-choice').hidden = true;
    $('fb-manual-copy').hidden = true;
    $('fb-copy-text').value = '';
    $('fb-copy-status').textContent = '';
    Object.keys(FIELDS).forEach(function (key) {
      $(FIELDS[key]).removeAttribute('aria-invalid');
      $(FIELDS[key]).setCustomValidity('');
    });
    try { window.sessionStorage.removeItem(KEY); storageAvailable = true; }
    catch (_) { storageAvailable = false; }
    draftStatus();
    $('fb-send').disabled = !endpoint;
    $('fb-send').textContent = 'Send feedback';
    status('Draft cleared from this tab. This does not send or retract feedback.');
  }
  $('fb-clear').addEventListener('click', function () { clearDraft(true); });
  $('fb-use-incoming').addEventListener('click', function () { clearDraft(true); });

  Object.keys(FIELDS).filter(function (key) { return key !== 'title'; }).forEach(function (key) {
    const field = $(FIELDS[key]);
    function changed() {
      attempted = false;
      field.removeAttribute('aria-invalid');
      field.setCustomValidity('');
      if (key === 'source') {
        $('fb-page-title').value = '';
        renderSource();
      }
      renderCount();
      status('');
      saveSoon();
    }
    field.addEventListener('input', changed);
    field.addEventListener('change', changed);
  });
  $('fb-source').addEventListener('blur', function () {
    const clean = U.sanitizeSource(this.value, base);
    if (clean) {
      this.value = clean;
      if (!$('fb-section').value) $('fb-section').value = U.sectionForSource(clean);
      renderSource();
      persist();
    }
  });

  function invalid(field, explanation) {
    field.setAttribute('aria-invalid', 'true');
    status(explanation, true);
    field.focus();
    return false;
  }
  function validate() {
    if (!$('fb-section').value) return invalid($('fb-section'), 'Choose the part of MathBridge your note is about.');
    if (!$('fb-kind').value) return invalid($('fb-kind'), 'Choose the type of feedback you want to share.');
    if (!$('fb-message').value.trim()) return invalid($('fb-message'), 'Write a short description of what you noticed.');
    if ($('fb-message').value.length > 4000) return invalid($('fb-message'), 'Keep the description within 4,000 characters.');
    if ($('fb-source').value.trim() && !U.sanitizeSource($('fb-source').value, base)) {
      return invalid($('fb-source'), 'Use a MathBridge page address, or leave the page address empty.');
    }
    $('fb-email').value = $('fb-email').value.trim();
    if (!$('fb-email').checkValidity()) return invalid($('fb-email'), 'Enter a valid email address, or leave it blank if you do not need a reply.');
    if ($('fb-website').value) { status('The feedback could not be prepared. Reload the page and try again.', true); return false; }
    return true;
  }

  form.addEventListener('submit', function (event) {
    if (sending) { event.preventDefault(); return; }
    if (!endpoint) {
      event.preventDefault();
      status('Online sending is not available yet. You can copy or download your note below; neither action sends it.', true);
      return;
    }
    if (!validate()) { event.preventDefault(); return; }
    const draft = readFields();
    applyFields(draft);
    $('fb-subject').value = 'MathBridge feedback: ' + U.KIND_LABELS[draft.kind];
    form.action = endpoint;
    form.method = 'post';
    // Keep the fields enabled: native HTML submission omits disabled controls.
    sending = true;
    attempted = true;
    persist();
    $('fb-send').disabled = true;
    $('fb-send').textContent = 'Opening the feedback service…';
    status('Opening Formspree to submit your note. Its confirmation page will tell you whether the feedback was accepted.');
    // Allow the browser's native POST. Formspree handles CAPTCHA and the result.
  });
  window.addEventListener('pageshow', function () {
    sending = false;
    $('fb-send').disabled = !endpoint;
    $('fb-send').textContent = 'Send feedback';
    if (attempted) status('Your note is still here. If Formspree confirmed it, you do not need to send it again. If it showed an error, check that result before retrying.');
    draftStatus();
  });
  window.addEventListener('pagehide', persist);

  function noteText() {
    persist();
    return U.toTextRecord(readFields());
  }
  $('fb-copy').addEventListener('click', async function () {
    const content = noteText();
    try {
      if (!navigator.clipboard || !navigator.clipboard.writeText) throw new Error('Clipboard unavailable');
      await navigator.clipboard.writeText(content);
      $('fb-manual-copy').hidden = true;
      $('fb-copy-status').textContent = 'Copied to your clipboard. Copying does not send feedback.';
    } catch (_) {
      $('fb-manual-copy').hidden = false;
      $('fb-copy-text').value = content;
      $('fb-copy-text').focus();
      $('fb-copy-text').select();
      $('fb-copy-status').textContent = 'Automatic copying is unavailable. Copy the selected text below. Copying does not send feedback.';
    }
  });
  $('fb-download').addEventListener('click', function () {
    const blob = new Blob([noteText()], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'mathbridge-feedback-note-' + new Date().toISOString().slice(0, 10) + '.txt';
    document.body.append(link);
    link.click();
    link.remove();
    window.setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    $('fb-copy-status').textContent = 'Download requested. Check your downloads. This saves a copy; it does not send feedback.';
  });

  if (endpoint) {
    form.action = endpoint;
    $('fb-connection').dataset.state = 'ready';
    $('fb-connection-title').textContent = 'Send your note through Formspree.';
    $('fb-connection-detail').textContent = 'Selecting Send feedback opens the feedback service. Follow its prompts and check its confirmation to know whether your note was accepted.';
    $('fb-send-hint').textContent = 'No MathBridge account required.';
  }
  $('fb-fields').disabled = false;
  $('fb-send').disabled = !endpoint;
  ['fb-copy', 'fb-download', 'fb-clear'].forEach(function (id) { $(id).disabled = false; });
  persist();
}());
