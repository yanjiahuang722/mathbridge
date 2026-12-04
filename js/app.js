'use strict';
const menuButton = document.querySelector('.nav-toggle');
const menu = document.querySelector('.nav-links');
if (menuButton && menu) {
  menuButton.addEventListener('click', () => {
    const isOpen = menu.classList.toggle('open');
    menuButton.setAttribute('aria-expanded', String(isOpen));
    menuButton.textContent = isOpen ? 'Close' : 'Menu';
  });
  menu.addEventListener('click', event => {
    if (event.target.closest('a')) {
      menu.classList.remove('open');
      menuButton.setAttribute('aria-expanded', 'false');
      menuButton.textContent = 'Menu';
    }
  });
}

// Feedback links retain a useful page reference without copying unrelated
// query parameters, arbitrary fragments, or a visitor's local file path.
(function enhanceFeedbackLinks() {
  const pages = {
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
  };
  const sections = new Set(['home', 'learn', 'math-lab', 'practice', 'about', 'discovery', 'other']);
  const toolIds = new Set(['euclidean', 'extended', 'diophantine', 'inverse', 'binomial', 'lln', 'totient', 'modpow', 'crt', 'quadratic', 'normal', 'clt']);
  const canonicalBase = 'https://learnmathbridge.org/';

  function pageContext() {
    const current = new URL(window.location.href);
    let relative = Object.keys(pages).find(function (name) {
      return current.pathname.endsWith('/' + name);
    });
    const directoryHome = !relative && current.pathname.endsWith('/');
    if (directoryHome) relative = 'index.html';
    if (!relative) return { section: 'other', source: '' };

    const localHost = current.hostname === 'localhost' || current.hostname.endsWith('.localhost') ||
      current.hostname === '127.0.0.1' || current.hostname === '[::1]';
    let source;
    if (current.protocol === 'file:' || localHost) {
      source = new URL(relative, canonicalBase);
    } else if (current.protocol === 'https:' || current.protocol === 'http:') {
      const prefix = directoryHome ? current.pathname : current.pathname.slice(0, -relative.length);
      source = new URL(prefix + relative, current.origin);
    } else {
      return { section: pages[relative], source: '' };
    }

    if (relative === 'lesson.html') {
      const id = current.searchParams.get('id');
      if (id && id.length <= 80 && /^(nt|pr)-[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id)) {
        source.searchParams.set('id', id);
      }
    }
    if (relative === 'math-lab.html') {
      const fragment = current.hash.slice(1);
      if (toolIds.has(fragment)) source.hash = fragment;
    }
    return { section: pages[relative], source: source.href };
  }

  document.querySelectorAll('a[data-feedback-link]').forEach(function (link) {
    function updateLink() {
      try {
        const target = new URL(link.getAttribute('href'), window.location.href);
        const current = new URL(window.location.href);
        if (!target.pathname.endsWith('/feedback.html') ||
            target.protocol !== current.protocol || target.origin !== current.origin) return;
        const fallbackSection = target.searchParams.get('section');
        const context = pageContext();
        const section = context.source ? context.section : (sections.has(fallbackSection) ? fallbackSection : context.section);
        target.search = '';
        target.hash = '';
        target.searchParams.set('section', section);
        if (context.source) target.searchParams.set('source', context.source);
        const title = String(document.title || '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 160);
        if (title) target.searchParams.set('title', title);
        link.href = target.href;
      } catch (_) {
        // The original relative link remains usable if URL enhancement fails.
      }
    }
    updateLink();
    // Re-read the current title and hash at activation: lesson titles can be
    // populated after this shared script and learners can change lab anchors.
    link.addEventListener('click', updateLink);
    link.addEventListener('auxclick', updateLink);
    link.addEventListener('contextmenu', updateLink);
  });
}());
