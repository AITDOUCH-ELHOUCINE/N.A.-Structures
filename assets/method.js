/* Our Method: menu button, entrances, and the scroll positions behind each section's animation. */
(() => {
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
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
  if (still) { const v = $('.mt-hero video'); v.removeAttribute('autoplay'); v.pause(); v.controls = true; return; }

  if ('IntersectionObserver' in window) {
    document.documentElement.classList.add('mt-js');
    const show = new IntersectionObserver(entries => entries.forEach(e => {
      if (e.isIntersecting) { e.target.classList.add('in'); show.unobserve(e.target); }
    }), { threshold: 0.15 });
    requestAnimationFrame(() => $$('[data-in]').forEach(el => show.observe(el)));
  }

  const hero = $('.mt-hero'), model = $('.mt-model'), films = $$('.mt-film');
  const screens = $$('.mt-screens figure'), tools = $$('.mt-tools li'), names = $$('.mt-bar span'), viewer = $('.mt-model-pin');
  const web = $('.mt-web'), factors = $$('.mt-web li');
  // 0 while the section's top is at the top of the screen, 1 when its pinned part is over
  const through = el => clamp(-el.getBoundingClientRect().top / Math.max(1, el.offsetHeight - innerHeight));
  const smooth = t => t * t * (3 - 2 * t);
  const paint = () => {
    hero.style.setProperty('--open', clamp(scrollY / (innerHeight * 0.7)).toFixed(3));
    // one tool at a time; inside each, the view closes in on its detail
    const m = through(model) * screens.length, index = Math.min(screens.length - 1, Math.floor(m)), local = clamp((m - index) / 0.85);
    screens.forEach((el, i) => {
      el.classList.toggle('on', i === index); el.classList.toggle('seen', i < index);
      el.style.setProperty('--local', (i === index ? local : i < index ? 1 : 0).toFixed(3));
    });
    tools.forEach((el, i) => { el.classList.toggle('on', i === index); el.style.setProperty('--local', local.toFixed(3)); });
    names.forEach((el, i) => el.classList.toggle('on', i === index));
    films.forEach(film => {
      const top = film.getBoundingClientRect().top;
      film.style.setProperty('--in', smooth(clamp(1 - top / innerHeight)).toFixed(3));
      film.style.setProperty('--stay', clamp(-top / innerHeight).toFixed(3));
    });
    const r = web.getBoundingClientRect(), lit = clamp((innerHeight * 0.9 - r.top) / (innerHeight * 0.75));
    web.style.setProperty('--lit', lit.toFixed(3));
    factors.forEach((li, i) => li.classList.toggle('on', lit * 7 > i + 0.85));
  };
  tools.forEach((li, i) => li.querySelector('button').addEventListener('click', () => {
    const top = model.getBoundingClientRect().top + scrollY;
    scrollTo({ top: top + (model.offsetHeight - innerHeight) * (i + 0.7) / screens.length, behavior: 'smooth' });
  }));
  let waiting = false;
  const ask = () => { if (!waiting) { waiting = true; requestAnimationFrame(() => { waiting = false; paint(); }); } };
  addEventListener('scroll', ask, { passive: true });
  addEventListener('resize', ask);
  paint();
})();
