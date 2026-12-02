/* Engineering: menu button, entrances, the hero lens, tilting tiles, the before/after board and the document fan. */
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

  /* before / after board: works with or without motion */
  const practice = $('.en-practice'), board = $('.en-board'), range = $('.en-board input');
  const items = $$('.en-say li'), figures = $$('.en-board figure');
  let current = 0, held = false;
  const cut = value => { board.style.setProperty('--cut', `${value}%`); range.value = value; };
  const show = i => {
    if (i === current) return;
    current = i; held = false;
    items.forEach((li, k) => { li.classList.toggle('on', k === i); li.querySelector('button').setAttribute('aria-pressed', k === i); });
    figures.forEach((f, k) => f.classList.toggle('on', k === i));
  };
  range.addEventListener('input', () => { held = true; cut(range.value); });
  items.forEach((li, i) => li.querySelector('button').addEventListener('click', () => {
    if (still || innerWidth <= 0) return show(i);
    const top = practice.getBoundingClientRect().top + scrollY;
    scrollTo({ top: top + (practice.offsetHeight - innerHeight) * (i + 0.5) / items.length, behavior: 'smooth' });
  }));
  if (still) return;

  if ('IntersectionObserver' in window) {
    document.documentElement.classList.add('en-js');
    const seen = new IntersectionObserver(entries => entries.forEach(e => {
      if (e.isIntersecting) { e.target.classList.add('in'); seen.unobserve(e.target); }
    }), { threshold: 0.2 });
    requestAnimationFrame(() => $$('[data-in]').forEach(el => seen.observe(el)));
  }

  /* hero lens: follows the pointer, and wanders on its own otherwise */
  const lens = $('.en-lens');
  let at = { x: 0.6, y: 0.56 }, aim = { x: 0.6, y: 0.56 }, last = -1e9, onScreen = true;
  lens.addEventListener('pointermove', e => {
    const r = lens.getBoundingClientRect();
    aim = { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height };
    last = performance.now();
  });
  new IntersectionObserver(([e]) => { onScreen = e.isIntersecting; }).observe(lens);
  const drift = now => {
    requestAnimationFrame(drift);
    if (!onScreen) return;
    if (now - last > 2200) aim = { x: 0.5 + 0.3 * Math.sin(now * 0.00055), y: 0.55 + 0.24 * Math.sin(now * 0.00083) };
    at = { x: at.x + (aim.x - at.x) * 0.08, y: at.y + (aim.y - at.y) * 0.08 };
    const d = Math.min(lens.clientWidth, lens.clientHeight) * 0.46;
    lens.style.setProperty('--x', `${(at.x * 100).toFixed(2)}%`);
    lens.style.setProperty('--y', `${(at.y * 100).toFixed(2)}%`);
    lens.style.setProperty('--d', `${d.toFixed(0)}px`);
    lens.querySelector('.en-built').style.clipPath = `circle(${(d / 2).toFixed(0)}px at ${(at.x * 100).toFixed(2)}% ${(at.y * 100).toFixed(2)}%)`;
  };
  requestAnimationFrame(drift);

  /* tiles tilt towards the pointer */
  $$('.en-tile').forEach(tile => {
    tile.addEventListener('pointermove', e => {
      if (e.pointerType !== 'mouse') return;
      const r = tile.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
      tile.style.setProperty('--rx', `${((0.5 - y) * 9).toFixed(2)}deg`); tile.style.setProperty('--ry', `${((x - 0.5) * 11).toFixed(2)}deg`);
      tile.style.setProperty('--mx', `${(x * 100).toFixed(0)}%`); tile.style.setProperty('--my', `${(y * 100).toFixed(0)}%`);
    });
    tile.addEventListener('pointerleave', () => { tile.style.removeProperty('--rx'); tile.style.removeProperty('--ry'); });
  });

  /* scroll: the board sweeps from conflict to coordinated, the sheets fan out */
  const docs = $('.en-docs'), folder = $('.en-folder');
  const paint = () => {
    const run = clamp(-practice.getBoundingClientRect().top / (practice.offsetHeight - innerHeight)) * items.length;
    const i = Math.min(items.length - 1, Math.floor(run)), local = clamp(run - i);
    show(i);
    items[i].style.setProperty('--local', local.toFixed(3));
    // the divider starts on the left (the conflict) and travels right, uncovering the coordinated detail
    if (!held) cut(Math.round(5 + clamp((local - 0.2) / 0.62) * 90));
    const r = docs.getBoundingClientRect();
    folder.style.setProperty('--open', clamp((innerHeight * 0.55 - r.top) / (innerHeight * 1.1)).toFixed(3));
  };
  let waiting = false;
  const ask = () => { if (!waiting) { waiting = true; requestAnimationFrame(() => { waiting = false; paint(); }); } };
  addEventListener('scroll', ask, { passive: true });
  addEventListener('resize', ask);
  paint();
})();
