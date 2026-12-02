/* Menu button, word-by-word titles, entrances, parallax and the stage progress line. */
(() => {
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const bar = $('.wow-head header > .wrap') || $('.wow-head header');
  const burger = Object.assign(document.createElement('button'), { type: 'button', className: 'burger', textContent: 'Menu' });
  burger.setAttribute('aria-expanded', 'false');
  burger.addEventListener('click', () => {
    const open = $('.wow-head').classList.toggle('menu-open');
    burger.setAttribute('aria-expanded', open);
    burger.textContent = open ? 'Close' : 'Menu';
  });
  bar.append(burger);
  if (still) { const v = $('.pr-hero video'); v.removeAttribute('autoplay'); v.pause(); return; }

  $$('[data-words]').forEach(el => {
    let n = 0;
    el.setAttribute('aria-label', el.textContent);
    const walk = node => [...node.childNodes].forEach(child => {
      if (child.nodeType === 1) return walk(child);
      const words = child.textContent.split(/(\s+)/).filter(Boolean).map(word => {
        if (!word.trim()) return document.createTextNode(word);
        const outer = document.createElement('span'), inner = document.createElement('span');
        outer.className = 'w'; inner.textContent = word; inner.style.transitionDelay = `${n++ * 60}ms`;
        outer.append(inner);
        return outer;
      });
      child.replaceWith(...words);
    });
    walk(el);
  });
  if ('IntersectionObserver' in window) {
    document.documentElement.classList.add('pr-js');
    const show = new IntersectionObserver(entries => entries.forEach(e => {
      if (e.isIntersecting) { e.target.classList.add('in'); show.unobserve(e.target); }
    }), { threshold: 0.15 });
    requestAnimationFrame(() => $$('[data-in], [data-words]').forEach(el => show.observe(el)));
    // a fully clipped element never counts as visible, so the picture's section is watched instead
    $$('[data-wipe]').forEach(el => new IntersectionObserver(([e], w) => { if (e.isIntersecting) { el.classList.add('in'); w.disconnect(); } }, { threshold: 0.2 }).observe(el.parentElement));
  }

  const hero = $('.pr-hero'), steps = $('.pr-steps'), progress = $('.pr-progress');
  const pictures = $$('[data-parallax]'), ghost = $('[data-drift]');
  const clamp = v => Math.min(1, Math.max(0, v));
  const paint = () => {
    const past = clamp(scrollY / hero.offsetHeight);
    hero.style.setProperty('--zoom', (1.04 + past * 0.16).toFixed(3));
    hero.style.setProperty('--lift', `${(past * 90).toFixed(0)}px`);
    if (steps) progress.style.setProperty('--done', clamp(-steps.getBoundingClientRect().top / (steps.offsetHeight - innerHeight)).toFixed(3));
    pictures.forEach(picture => {
      const p = picture.parentElement.getBoundingClientRect();
      picture.style.translate = `0 ${((clamp((innerHeight - p.top) / (innerHeight + p.height)) - 0.5) * -p.height * 0.14).toFixed(1)}px`;
    });
    const g = ghost.parentElement.getBoundingClientRect();
    ghost.style.setProperty('--drift', `${(-30 * clamp(1 - (innerHeight - g.top) / (innerHeight + g.height))).toFixed(2)}%`);
  };
  let waiting = false;
  const ask = () => { if (!waiting) { waiting = true; requestAnimationFrame(() => { waiting = false; paint(); }); } };
  addEventListener('scroll', ask, { passive: true });
  addEventListener('resize', ask);
  paint();
})();
