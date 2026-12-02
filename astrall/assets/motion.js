/* Scroll reveals, hero entrance and number counters. Content stays visible if this file fails. */
(() => {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)) return;

  const css = document.createElement('style');
  css.textContent = `
.na-rv{opacity:0;translate:0 36px}
.na-rv.na-in{opacity:1;translate:0 0;transition:opacity .8s ease var(--na-d,0s),translate .9s cubic-bezier(.2,.7,.2,1) var(--na-d,0s)}`;
  document.head.appendChild(css);

  const kids = el => [...el.children].filter(c =>
    !['STYLE', 'SCRIPT', 'HEADER', 'BR'].includes(c.tagName) && getComputedStyle(c).position !== 'absolute');

  // Blocks of a section: skip single wrappers, then split card rows so they arrive one by one.
  const blocks = section => {
    let box = section, list = kids(box);
    while (list.length === 1 && list[0].tagName === 'DIV' && kids(list[0]).length) {
      box = list[0];
      list = kids(box);
    }
    return list.flatMap(el => {
      const layout = getComputedStyle(el).display;
      const inner = kids(el);
      const row = (layout === 'grid' || layout === 'flex') && inner.length > 1 && inner.length <= 8 &&
        !el.matches('.na-track,.na-slider,.gal,nav') && !el.querySelector('.na-track');
      return row ? inner : [el];
    });
  };

  const show = new IntersectionObserver(entries => {
    let n = 0;
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      e.target.style.setProperty('--na-d', `${Math.min(n++, 5) * 0.1}s`);
      e.target.classList.add('na-in');
      show.unobserve(e.target);
      // Drop the classes afterwards so hover effects and layout behave as designed.
      e.target.addEventListener('transitionend', function done(ev) {
        if (ev.target !== e.target || ev.propertyName !== 'translate') return;
        e.target.classList.remove('na-rv', 'na-in');
        e.target.removeEventListener('transitionend', done);
      });
    }
  }, { rootMargin: '0px 0px -8% 0px' });

  document.querySelectorAll('section').forEach(section => {
    blocks(section).forEach(el => {
      el.classList.add('na-rv');
      show.observe(el);
    });
  });

  // Counters: figures such as 130,000, 15,000, 30,000 or 10.
  const figure = /^(\d{1,3}(?:,\d{3})+|[1-9]\d{1,2})( sq ft| lb| months)?$/;
  const count = new IntersectionObserver(entries => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      count.unobserve(e.target);
      const el = e.target, end = Number(el.dataset.naEnd), suffix = el.dataset.naSuffix;
      // Reserve the final width so the surrounding line does not jump while counting.
      const shown = el.textContent;
      el.textContent = el.dataset.naText;
      el.style.minWidth = `${el.getBoundingClientRect().width}px`;
      el.style.display = el.style.display || 'inline-block';
      el.textContent = shown;
      const start = performance.now() + 250;
      const step = now => {
        const p = Math.min(Math.max((now - start) / 1800, 0), 1);
        el.textContent = Math.round(end * (1 - Math.pow(1 - p, 3))).toLocaleString('en-US') + suffix;
        if (p < 1) requestAnimationFrame(step);
        else el.style.minWidth = '';
      };
      requestAnimationFrame(step);
    }
  }, { threshold: 0.6 });

  const arm = (el, number, suffix) => {
    el.dataset.naEnd = number.replace(/,/g, '');
    el.dataset.naSuffix = suffix;
    el.dataset.naText = number + suffix;
    el.style.fontVariantNumeric = 'tabular-nums';
    el.textContent = '0' + suffix;
    count.observe(el);
  };

  // Figures written inside headlines, e.g. "130,000 lb of steel ... delivered 10 months early."
  const inline = /(\d{1,3}(?:,\d{3})+|\b10(?= months))/;
  document.querySelectorAll('section h2, section h3').forEach(heading => {
    if (!inline.test(heading.textContent)) return;
    heading.setAttribute('aria-label', heading.textContent.replace(/\s+/g, ' ').trim());
    const walker = document.createTreeWalker(heading, NodeFilter.SHOW_TEXT);
    const nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    nodes.forEach(node => {
      const parts = node.textContent.split(new RegExp(inline, 'g'));
      if (parts.length < 2) return;
      const spans = [];
      node.replaceWith(...parts.map((part, i) => {
        if (i % 2 === 0) return document.createTextNode(part);
        const span = document.createElement('span');
        span.textContent = part;
        spans.push(span);
        return span;
      }));
      spans.forEach(span => arm(span, span.textContent, ''));
    });
  });

  // Standalone figures.
  document.querySelectorAll('section *').forEach(el => {
    if (el.children.length || el.dataset.naEnd) return;
    const m = el.textContent.trim().match(figure);
    if (!m) return;
    el.setAttribute('aria-label', el.textContent.trim());
    arm(el, m[1], m[2] || '');
  });
})();
