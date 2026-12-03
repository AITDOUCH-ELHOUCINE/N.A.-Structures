/* Steps of the process drive the 3D model: which part is shown and how far the package is open. */
(() => {
  const root = document.querySelector('.tl3d');
  if (!root) return;
  const items = [...root.querySelectorAll('li')], clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const set = i => {
    items.forEach((li, k) => { li.classList.toggle('on', k === i); li.querySelector('button').setAttribute('aria-pressed', k === i); });
    
  };
  items.forEach((li, i) => li.querySelector('button').addEventListener('click', () => {
    const top = root.getBoundingClientRect().top + scrollY;
    scrollTo({ top: top + (root.offsetHeight - innerHeight) * (i + 0.5) / items.length, behavior: 'smooth' });
  }));
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const paint = () => {
    const r = root.getBoundingClientRect();
    if (r.top > innerHeight || r.bottom < 0) return;
    const run = clamp(-r.top / (root.offsetHeight - innerHeight)) * items.length, i = Math.min(items.length - 1, Math.floor(run));
    set(i); items[i].style.setProperty('--local', clamp(run - i).toFixed(3)); root.dataset.p = run.toFixed(3); finish(run > 5.5);
  };
  const final = root.querySelector('.tl3d-final'), film = final.querySelector('video');
  const finish = yes => {
    if (yes === final.classList.contains('show')) return;
    final.classList.toggle('show', yes);
    if (!yes) { film.pause(); return; }
    if (film.currentTime < 12) film.currentTime = 12;
    film.play().catch(() => {});
  };
  new IntersectionObserver((es, w) => { if (!es.some(x => x.isIntersecting)) return; w.disconnect(); document.body.append(Object.assign(document.createElement('script'), { src: root.dataset.lazy })); }, { rootMargin: '200% 0px' }).observe(root);
  let waiting = false;
  const ask = () => { if (!waiting) { waiting = true; requestAnimationFrame(() => { waiting = false; paint(); }); } };
  addEventListener('scroll', ask, { passive: true });
  addEventListener('resize', ask);
  paint();
  set(0);
})();
