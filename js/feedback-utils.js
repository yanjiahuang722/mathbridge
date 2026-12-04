/* Pure feedback helpers. No storage, DOM access, or network requests. */
(function (root, factory) {
  'use strict';
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else if (typeof define === 'function' && define.amd) {
    define([], factory);
  } else {
    root.MathBridgeFeedbackTools = factory();
  }
}(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';

  var SECTION_LABELS = Object.freeze({
    home: 'Home',
    learn: 'Learn',
    'math-lab': 'Math Lab',
    practice: 'Practice',
    discovery: 'Probability Discovery Lab',
    about: 'About',
    other: 'Other'
  });

  var KIND_LABELS = Object.freeze({
    correction: 'Content or answer correction',
    explanation: 'Unclear explanation',
    tool: 'Math tool issue',
    website: 'Website issue',
    idea: 'Suggestion'
  });

  var FIELD_LIMITS = Object.freeze({
    location: 160,
    source: 512,
    title: 160,
    message: 4000,
    email: 254
  });

  var PAGE_SECTIONS = Object.freeze({
    'index.html': 'home',
    'learn.html': 'learn',
    'lesson.html': 'learn',
    'math-lab.html': 'math-lab',
    'practice.html': 'practice',
    'about.html': 'about',
    'probability-discovery.html': 'discovery',
    'probability-discovery-guide.html': 'discovery',
    'resources/probability-discovery-worksheet.html': 'discovery',
    'feedback.html': 'other'
  });

  var TOOL_FRAGMENTS = Object.freeze([
    'euclidean', 'extended', 'diophantine', 'inverse', 'binomial', 'lln',
    'totient', 'modpow', 'crt', 'quadratic', 'normal', 'clt'
  ]);

  var LESSON_ID = /^[a-z]{2}-[a-z0-9-]{1,60}$/;
  var URL_CONTROLS = /[\u0000-\u0020\u007f-\u009f\\]/;
  var PUBLIC_HOSTS = ['learnmathbridge.org', 'www.learnmathbridge.org'];
  var GITHUB_HOST = 'yanjiahuang722.github.io';
  var PAGE_NAMES = Object.keys(PAGE_SECTIONS).sort(function (a, b) {
    return b.length - a.length;
  });

  function owns(object, key) {
    return Object.prototype.hasOwnProperty.call(object, key);
  }

  function validateEndpoint(value) {
    if (typeof value !== 'string') return '';
    var input = value.trim();
    // Also reject empty ?/# suffixes, which URL.search/hash would hide.
    if (!input || /[?#]/.test(input) || URL_CONTROLS.test(input)) return '';
    var endpoint;
    try {
      endpoint = new URL(input);
    } catch (_) {
      return '';
    }
    if (endpoint.protocol !== 'https:' || endpoint.hostname !== 'formspree.io' ||
        endpoint.port || endpoint.username || endpoint.password) return '';
    var match = /^\/f\/([A-Za-z0-9]{6,64})$/.exec(endpoint.pathname);
    if (!match) return '';
    var id = match[1];
    if (/^(example|yourformid|placeholder|x{6,64})$/i.test(id)) return '';
    return 'https://formspree.io/f/' + id;
  }

  function parsePageBase(value) {
    if (typeof value !== 'string' || !value.trim() || URL_CONTROLS.test(value.trim())) return null;
    try {
      var base = new URL(value.trim());
      if (!/^https?:$/.test(base.protocol) || base.username || base.password ||
          /%/.test(base.pathname)) return null;
      return base;
    } catch (_) {
      return null;
    }
  }

  function projectRoot(base) {
    if (!base) return '';
    var path = base.pathname;
    // These hosts have a fixed project root, even when an invalid base is supplied.
    if (PUBLIC_HOSTS.indexOf(base.hostname) !== -1) return '/';
    if (base.hostname === GITHUB_HOST) return '/mathbridge/';
    if (path.charAt(path.length - 1) === '/') return path;
    for (var i = 0; i < PAGE_NAMES.length; i += 1) {
      var suffix = '/' + PAGE_NAMES[i];
      if (path.endsWith(suffix)) return path.slice(0, -PAGE_NAMES[i].length);
    }
    return '';
  }

  function pageWithinRoot(path, root) {
    if (!root) return '';
    if (path === root || (root !== '/' && path === root.slice(0, -1))) return 'index.html';
    if (!path.startsWith(root)) return '';
    var page = path.slice(root.length);
    return owns(PAGE_SECTIONS, page) ? page : '';
  }

  function sanitizeSource(value, pageBase) {
    if (typeof value !== 'string') return '';
    var input = value.trim();
    if (!input || input.length > 8192 || URL_CONTROLS.test(input)) return '';
    var base = parsePageBase(pageBase);
    var source;
    try {
      source = base ? new URL(input, base.href) : new URL(input);
    } catch (_) {
      return '';
    }
    if (!/^https?:$/.test(source.protocol) || source.username || source.password ||
        /%/.test(source.pathname)) return '';

    var page = '';
    if (PUBLIC_HOSTS.indexOf(source.hostname) !== -1) {
      if (source.protocol !== 'https:' || source.port) return '';
      page = pageWithinRoot(source.pathname, '/');
    } else if (source.hostname === GITHUB_HOST) {
      if (source.protocol !== 'https:' || source.port) return '';
      page = pageWithinRoot(source.pathname, '/mathbridge/');
    } else if (base && source.origin === base.origin) {
      page = pageWithinRoot(source.pathname, projectRoot(base));
    }
    if (!page) return '';

    var ids = source.searchParams.getAll('id');
    var lessonId = page === 'lesson.html' && ids.length === 1 && LESSON_ID.test(ids[0]) ? ids[0] : '';
    var fragment = source.hash.slice(1);
    var tool = page === 'math-lab.html' && TOOL_FRAGMENTS.indexOf(fragment) !== -1 ? fragment : '';
    // Keep no analytics parameters, form values, session data, or arbitrary anchors.
    source.search = '';
    source.hash = '';
    if (lessonId) source.searchParams.set('id', lessonId);
    if (tool) source.hash = tool;
    return source.href.length <= FIELD_LIMITS.source ? source.href : '';
  }

  // Categorization only: sanitizeSource is responsible for URL trust checks.
  function sectionForSource(value) {
    if (typeof value !== 'string' || !value.trim()) return 'other';
    try {
      var source = new URL(value.trim(), 'https://learnmathbridge.org/');
      if (!/^https?:$/.test(source.protocol) || source.username || source.password) return 'other';
      var path = source.pathname;
      for (var i = 0; i < PAGE_NAMES.length; i += 1) {
        if (path.endsWith('/' + PAGE_NAMES[i])) return PAGE_SECTIONS[PAGE_NAMES[i]];
      }
      return path.endsWith('/') || path === '/mathbridge' ? 'home' : 'other';
    } catch (_) {
      return 'other';
    }
  }

  function cleanText(value, max) {
    if (typeof value !== 'string') return '';
    var limit = typeof max === 'number' && Number.isFinite(max) ? Math.max(0, Math.floor(max)) : 4000;
    var text = value.replace(/\r\n?/g, '\n')
      .replace(/[\u0000-\u0009\u000b-\u001f\u007f-\u009f]/g, '').trim();
    if (text.length > limit) {
      text = text.slice(0, limit);
      // Match native maxlength (UTF-16 units) without leaving half an emoji.
      if (/[\ud800-\udbff]$/.test(text)) text = text.slice(0, -1);
    }
    return text.trim();
  }

  function singleLine(value, max) {
    // These values originate in single-line form controls.
    return cleanText(value, max).replace(/\n+/g, ' ').trim();
  }

  function safeObject(value) {
    return value && typeof value === 'object' && !Array.isArray(value) ? value : {};
  }

  function choice(value, labels) {
    var key = cleanText(value, 64);
    return owns(labels, key) ? key : '';
  }

  function normalizeDraft(raw, pageBase) {
    var draft = safeObject(raw);
    return {
      section: choice(draft.section, SECTION_LABELS),
      kind: choice(draft.kind, KIND_LABELS),
      location: singleLine(draft.location, FIELD_LIMITS.location),
      source: sanitizeSource(draft.source, pageBase),
      title: singleLine(draft.title, FIELD_LIMITS.title),
      message: cleanText(draft.message, FIELD_LIMITS.message),
      email: singleLine(draft.email, FIELD_LIMITS.email)
    };
  }

  // Format a normalized draft as text/plain. Preserve preview URLs already checked
  // by normalizeDraft with the caller's pageBase; this function never sends data.
  function toTextRecord(value) {
    var draft = safeObject(value);
    var section = choice(draft.section, SECTION_LABELS);
    var kind = choice(draft.kind, KIND_LABELS);
    return [
      'MathBridge feedback',
      'Draft — not a delivery receipt.',
      '',
      'Section: ' + (SECTION_LABELS[section] || 'Not specified'),
      'Feedback type: ' + (KIND_LABELS[kind] || 'Not specified'),
      'Chapter / tool / location: ' + (singleLine(draft.location, FIELD_LIMITS.location) || 'Not provided'),
      'Source page: ' + (singleLine(draft.source, FIELD_LIMITS.source) || 'Not provided'),
      'Title: ' + (singleLine(draft.title, FIELD_LIMITS.title) || 'Not provided'),
      'Reply email: ' + (singleLine(draft.email, FIELD_LIMITS.email) || 'Not provided'),
      '',
      'Message:',
      cleanText(draft.message, FIELD_LIMITS.message) || 'Not provided',
      ''
    ].join('\n');
  }

  return Object.freeze({
    SECTION_LABELS: SECTION_LABELS,
    KIND_LABELS: KIND_LABELS,
    FIELD_LIMITS: FIELD_LIMITS,
    TOOL_FRAGMENTS: TOOL_FRAGMENTS,
    validateEndpoint: validateEndpoint,
    sanitizeSource: sanitizeSource,
    sectionForSource: sectionForSource,
    cleanText: cleanText,
    normalizeDraft: normalizeDraft,
    toTextRecord: toTextRecord
  });
}));
