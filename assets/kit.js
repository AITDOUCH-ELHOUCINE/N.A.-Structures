/* Shared behaviour of the redesigned pages: menu button, entrances, parallax, hover pictures, panels and stories. */
(() => {
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const bar = $('.wow-head header > .wrap') || $('.wow-head header');
  const burger = Object.assign(document.createElement('button'), { type: 'button', className: 'burger', textContent: 'Menu' });
  burger.setAttribute('aria-expanded', 'false');
  burger.addEventListener('click', () => {
    const open = $('.wow-head').classList.toggle('menu-open');
    burger.setAttribute('aria-expanded', open);
    burger.textContent = open ? 'Close' : 'Menu';
  });
  bar.append(burger);

  // heavy scripts (the 3D model) start when their section is near
  $$('[data-lazy]').forEach(el => new IntersectionObserver(([entry], watcher) => {
    if (!entry.isIntersecting) return;
    watcher.disconnect();
    document.body.append(Object.assign(document.createElement('script'), { src: el.dataset.lazy }));
  }, { rootMargin: '90% 0px' }).observe(el));

  // panels: one open at a time, by pointer or focus; stories and flips work without motion
  $$('.kt-panel-row').forEach(row => {
    const panels = $$('.kt-panel', row), open = p => panels.forEach(x => x.classList.toggle('on', x === p));
    panels.forEach(p => { p.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') open(p); }); p.addEventListener('focus', () => open(p)); });
  });
  $$('.kt-flips li').forEach(li => li.addEventListener('click', () => li.classList.toggle('flipped')));

  const stories = $$('.kt-story');
  const stage = (story, i) => {
    const sets = $$('.kt-set', story), items = $$('.kt-story li', story);
    sets.forEach((set, k) => { set.classList.toggle('on', k === i); set.classList.toggle('past', k < i); });
    items.forEach((li, k) => { li.classList.toggle('on', k === i); li.querySelector('button').setAttribute('aria-pressed', k === i); });
  };
  const goTo = (section, at) => scrollTo({ top: section.getBoundingClientRect().top + scrollY + (section.offsetHeight - innerHeight) * at, behavior: still ? 'auto' : 'smooth' });
  stories.forEach(story => $$('.kt-story li', story).forEach((li, i, all) => li.querySelector('button').addEventListener('click', () => (still ? stage(story, i) : goTo(story, (i + 0.5) / all.length)))));
  if (still) return;

  if ('IntersectionObserver' in window) {
    document.documentElement.classList.add('kt-js');
    // word-by-word headlines
    $$('[data-words]').forEach(el => {
      let n = 0;
      el.setAttribute('aria-label', el.textContent);
      const walk = node => [...node.childNodes].forEach(child => {
        if (child.nodeType === 1) return walk(child);
        const words = child.textContent.split(/(\s+)/).filter(Boolean).map(word => {
          if (!word.trim()) return document.createTextNode(word);
          const outer = document.createElement('span'), inner = document.createElement('span');
          outer.className = 'w'; inner.textContent = word; inner.style.transitionDelay = `${n++ * 60}ms`; outer.append(inner);
          return outer;
        });
        child.replaceWith(...words);
      });
      walk(el);
    });
    const seen = new IntersectionObserver(entries => entries.forEach(e => {
      if (e.isIntersecting) { e.target.classList.add('in'); seen.unobserve(e.target); }
    }), { threshold: 0.15 });
    requestAnimationFrame(() => {
      $$('[data-in], [data-words]').forEach(el => seen.observe(el));
      // a clipped element never counts as visible, so its container is watched instead
      $$('[data-wipe]').forEach(el => new IntersectionObserver(([e], w) => { if (e.isIntersecting) { el.classList.add('in'); w.disconnect(); } }, { threshold: 0.2 }).observe(el.parentElement));
    });
  }

  // a picture follows the pointer over the rows of an index
  $$('.kt-index').forEach(section => {
    const peek = $('.kt-peek', section);
    let x = 0, y = 0, tx = 0, ty = 0, over = false;
    $$('li', section).forEach(li => {
      li.addEventListener('pointerenter', e => { if (e.pointerType !== 'mouse') return; peek.innerHTML = li.querySelector('figure').innerHTML; peek.classList.add('on'); over = true; });
      li.addEventListener('pointerleave', () => { peek.classList.remove('on'); over = false; });
    });
    section.addEventListener('pointermove', e => { tx = e.clientX + 30; ty = e.clientY - 90; });
    const move = () => { requestAnimationFrame(move); if (!over) return; x += (tx - x) * 0.14; y += (ty - y) * 0.14; peek.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; };
    requestAnimationFrame(move);
  });

  const opens = $$('[data-open-scroll]'), smooth = t => t * t * (3 - 2 * t);
  const zooms = $$('[data-zoom]'), pars = $$('[data-par]'), drifts = $$('[data-drift]');
  const paint = () => {
    zooms.forEach(el => { const r = el.parentElement.getBoundingClientRect(); el.style.setProperty('--z', (1.04 + clamp(-r.top / r.height) * 0.16).toFixed(3)); });
    pars.forEach(el => {
      const r = el.getBoundingClientRect(), t = clamp((innerHeight - r.top) / (innerHeight + r.height));
      el.style.translate = `0 ${((t - 0.5) * Number(el.dataset.par)).toFixed(1)}px`;
    });
    drifts.forEach(el => {
      const r = el.parentElement.getBoundingClientRect();
      el.style.setProperty('--drift', `${(-30 * clamp(1 - (innerHeight - r.top) / (innerHeight + r.height))).toFixed(2)}%`);
    });
    opens.forEach(el => { const r = el.getBoundingClientRect(), t = clamp(-r.top / Math.max(1, el.offsetHeight - innerHeight)); el.dataset.open = smooth(clamp(t / 0.45)).toFixed(3); });
    stories.forEach(story => {
      const r = story.getBoundingClientRect(), items = $$('.kt-story li', story);
      if (r.top > innerHeight || r.bottom < 0) return;
      const run = clamp(-r.top / (story.offsetHeight - innerHeight)) * items.length, i = Math.min(items.length - 1, Math.floor(run)), local = clamp(run - i).toFixed(3);
      stage(story, i);
      items[i].style.setProperty('--local', local); $$('.kt-set', story)[i]?.style.setProperty('--local', local);
    });
  };
  let waiting = false;
  const ask = () => { if (!waiting) { waiting = true; requestAnimationFrame(() => { waiting = false; paint(); }); } };
  addEventListener('scroll', ask, { passive: true });
  addEventListener('resize', ask);
  paint();
})();
