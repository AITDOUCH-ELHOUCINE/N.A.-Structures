/* Galleries advance on their own and loop without an end. Pauses while hovered or focused. */
(() => {
  const DELAY = 3500;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

  document.querySelectorAll('.gal').forEach(gal => {
    const slides = [...gal.children];
    const n = slides.length;
    if (n < 2) return;
    const section = gal.closest('section') || gal.parentElement;

    // A copy of the set on each side lets the position jump back unnoticed.
    const copy = slide => {
      const c = slide.cloneNode(true);
      c.setAttribute('aria-hidden', 'true');
      c.querySelectorAll('video').forEach(v => { v.muted = true; v.removeAttribute('aria-label'); });
      return c;
    };
    gal.prepend(...slides.map(copy));
    gal.append(...slides.map(copy));
    gal.querySelectorAll('video').forEach(v => v.play().catch(() => {}));

    const step = () => gal.children[1].offsetLeft - gal.children[0].offsetLeft;
    const index = () => Math.round(gal.scrollLeft / step());

    const jump = left => {
      gal.style.scrollBehavior = 'auto';
      gal.style.scrollSnapType = 'none';
      gal.scrollLeft = left;
      gal.offsetWidth; // apply before smooth scrolling and snapping come back
      gal.style.scrollBehavior = 'smooth';
      gal.style.scrollSnapType = 'x mandatory';
    };

    // Keep the position inside the middle set.
    const wrap = () => {
      const i = index();
      if (i < n) jump(gal.scrollLeft + n * step());
      else if (i >= 2 * n) jump(gal.scrollLeft - n * step());
    };

    const move = direction => {
      wrap();
      gal.scrollTo({ left: (index() + direction) * step(), behavior: 'smooth' });
    };

    jump(n * step());
    let settle;
    gal.addEventListener('scroll', () => { clearTimeout(settle); settle = setTimeout(wrap, 180); }, { passive: true });
    addEventListener('resize', () => jump((n + (index() % n)) * step()));

    let timer = 0, hovered = false, visible = false;
    const run = () => {
      clearInterval(timer);
      if (still || hovered || !visible) return;
      timer = setInterval(() => { if (!document.hidden) move(1); }, DELAY);
    };

    section.querySelectorAll('button[aria-label="Previous"],button[aria-label="Next"]').forEach(button => {
      const direction = button.getAttribute('aria-label') === 'Next' ? 1 : -1;
      button.removeAttribute('onclick');
      button.addEventListener('click', () => { move(direction); run(); });
    });

    // Mouse only: a touch screen has no "leave", so it must not stop the loop.
    gal.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') { hovered = true; run(); } });
    gal.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') { hovered = false; run(); } });
    section.addEventListener('focusin', e => { if (e.target.matches(':focus-visible')) { hovered = true; run(); } });
    section.addEventListener('focusout', () => { hovered = false; run(); });

    new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; run(); }, { threshold: 0.25 }).observe(gal);
  });
})();
