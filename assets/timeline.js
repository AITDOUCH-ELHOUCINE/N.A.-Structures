/* The line fills as the page scrolls; each step lights up when the line reaches it. */
(() => {
  const wrap = document.querySelector('.tl-wrap');
  if (!wrap) return;
  const steps = [...wrap.querySelectorAll('.tl-step')];
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) { steps.forEach(s => s.classList.add('on')); wrap.style.setProperty('--fill', 1); return; }
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const paint = () => {
    const r = wrap.getBoundingClientRect(), mark = innerHeight * 0.55;
    const fill = clamp((mark - r.top) / r.height);
    wrap.style.setProperty('--fill', fill.toFixed(4));
    steps.forEach(step => { const b = step.getBoundingClientRect(); step.classList.toggle('on', b.top + b.height / 2 < mark + 40); });
  };
  let waiting = false;
  const ask = () => { if (!waiting) { waiting = true; requestAnimationFrame(() => { waiting = false; paint(); }); } };
  addEventListener('scroll', ask, { passive: true });
  addEventListener('resize', ask);
  paint();
})();
