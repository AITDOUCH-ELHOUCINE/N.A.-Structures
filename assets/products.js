/* Manufactured Products: menu button, entrances, the opening package, the turning ring and the round button. */
(() => {
  // The 3D model is heavy for a graphics card, so it starts only when its section is getting close.
  const version = (document.currentScript?.src.split('?')[1]) || '';
  [['.pk-package', 'assets/pack.js']].forEach(([section, file]) => {
    const target = document.querySelector(section);
    if (!target) return;
    new IntersectionObserver(([entry], watcher) => {
      if (!entry.isIntersecting) return;
      watcher.disconnect();
      document.body.append(Object.assign(document.createElement('script'), { src: `${file}?${version}` }));
    }, { rootMargin: '90% 0px' }).observe(target);
  });
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const smooth = t => t * t * (3 - 2 * t);
  const bar = $('.wow-head header > .wrap') || $('.wow-head header');
  const burger = Object.assign(document.createElement('button'), { type: 'button', className: 'burger', textContent: 'Menu' });
  burger.setAttribute('aria-expanded', 'false');
  burger.addEventListener('click', () => {
    const open = $('.wow-head').classList.toggle('menu-open');
    burger.setAttribute('aria-expanded', open);
    burger.textContent = open ? 'Close' : 'Menu';
  });
  bar.append(burger);

  const pack = $('.pk-package'), iso = $('.pk-iso'), items = $$('.pk-say li'), layers = $$('.pk-layer');
  const systems = $('.pk-systems'), ring = $('.pk-ring'), cards = $$('.pk-card'), names = $$('.pk-names button');
  const select = part => {
    pack.dataset.part = part;
    iso.classList.toggle('focus', part >= 0);
    items.forEach((li, i) => li.classList.toggle('on', i === part));
    layers.forEach(g => g.classList.toggle('on', Number(g.dataset.part) === part));
  };
  const goTo = (section, at) => scrollTo({ top: section.getBoundingClientRect().top + scrollY + (section.offsetHeight - innerHeight) * at, behavior: still ? 'auto' : 'smooth' });
  items.forEach((li, i) => li.querySelector('button').addEventListener('click', () => (still ? select(i) : goTo(pack, 0.28 + (i + 0.5) / items.length * 0.72))));
  names.forEach((b, i) => b.addEventListener('click', () => goTo(systems, (i + 0.02) / (cards.length - 1) * 0.9 + 0.05)));
  // a card reached with the keyboard turns to the front
  cards.forEach((card, i) => card.querySelector('a').addEventListener('focus', () => { if (!still && innerWidth > 900) goTo(systems, i / (cards.length - 1) * 0.9 + 0.05); }));
  const shop = $('.pk-shop'), sets = $$('.pk-set'), stages = $$('.pk-stages li'), views = $('.pk-views');
  const stage = i => {
    sets.forEach((set, k) => { set.classList.toggle('on', k === i); set.classList.toggle('past', k < i); });
    sets.forEach((set, k) => set.querySelectorAll('video').forEach(v => (k === i && !still ? v.play().catch(() => {}) : v.pause())));
    stages.forEach((li, k) => { li.classList.toggle('on', k === i); li.querySelector('button').setAttribute('aria-pressed', k === i); });
    views.classList.toggle('checking', i === stages.length - 1);
  };
  stages.forEach((li, i) => li.querySelector('button').addEventListener('click', () => (still ? stage(i) : goTo(shop, (i + 0.5) / stages.length))));
  if (still) return;

  if ('IntersectionObserver' in window) {
    document.documentElement.classList.add('pk-js');
    const seen = new IntersectionObserver(entries => entries.forEach(e => {
      if (e.isIntersecting) { e.target.classList.add('in'); seen.unobserve(e.target); }
    }), { threshold: 0.2 });
    requestAnimationFrame(() => $$('[data-in]').forEach(el => seen.observe(el)));
  }
  const through = el => clamp(-el.getBoundingClientRect().top / Math.max(1, el.offsetHeight - innerHeight));
  const hero = $('.pk-strips');
  const paint = () => {
    hero.style.setProperty('--split', clamp(scrollY / (innerHeight * 0.8)).toFixed(3));
    // first the package opens, then each part is picked out in turn
    const p = through(pack);
    pack.dataset.open = smooth(clamp(p / 0.24)).toFixed(3);
    iso.style.setProperty('--open', pack.dataset.open);
    select(p < 0.28 ? -1 : Math.min(items.length - 1, Math.floor((p - 0.28) / 0.72 * items.length)));
    // the ring rests on each card for a moment before turning to the next
    const s = clamp((through(systems) - 0.05) / 0.9) * (cards.length - 1), base = Math.floor(s);
    const turn = base + smooth(clamp((s - base - 0.22) / 0.56));
    ring.style.setProperty('--turn', turn.toFixed(3));
    ring.style.setProperty('--radius', `${Math.round(ring.clientWidth * 1.45)}px`);
    cards.forEach((c, i) => c.classList.toggle('on', i === Math.round(turn)));
    names.forEach((b, i) => b.classList.toggle('on', i === Math.round(turn)));
  };
  let shown = -1;
  const paintShop = () => {
    const run = through(shop) * stages.length, i = Math.min(stages.length - 1, Math.floor(run)), local = clamp(run - i).toFixed(3);
    if (i !== shown && shop.getBoundingClientRect().top < innerHeight) { shown = i; stage(i); }
    stages[i].style.setProperty('--local', local); sets[i].style.setProperty('--local', local);
  };
  let waiting = false;
  const ask = () => { if (!waiting) { waiting = true; requestAnimationFrame(() => { waiting = false; paint(); paintShop(); }); } };
  addEventListener('scroll', ask, { passive: true });
  addEventListener('resize', ask);
  paint(); paintShop();
})();
