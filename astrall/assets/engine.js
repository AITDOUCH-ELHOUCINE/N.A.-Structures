/* engine.js — one clock and one damped pointer for every moving layer.
   scroll values stay demand-driven in cinema.js; this only owns what needs a frame. */
(window.NA = window.NA || (() => {
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const smooth = t => t * t * (3 - 2 * t);
  const damp = (a, b, lambda, dt) => lerp(a, b, 1 - Math.exp(-lambda * dt));
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = matchMedia('(pointer: fine)').matches;

  const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
  const subs = new Set();
  let last = performance.now();

  const frame = now => {
    const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
    last = now;
    pointer.x = damp(pointer.x, pointer.tx, 5, dt);
    pointer.y = damp(pointer.y, pointer.ty, 5, dt);
    if (Math.abs(pointer.x - pointer.tx) < 0.0008) pointer.x = pointer.tx;
    if (Math.abs(pointer.y - pointer.ty) < 0.0008) pointer.y = pointer.ty;
    subs.forEach(fn => fn(dt, pointer));
    requestAnimationFrame(frame);
  };

  if (!still) {
    requestAnimationFrame(frame);
    if (fine) {
      addEventListener('pointermove', e => {
        pointer.tx = (e.clientX / innerWidth) * 2 - 1;
        pointer.ty = (e.clientY / innerHeight) * 2 - 1;
      }, { passive: true });
      addEventListener('blur', () => { pointer.tx = 0; pointer.ty = 0; });
    }
  }

  return {
    clamp, lerp, smooth, damp, still, pointer,
    onFrame: fn => { subs.add(fn); return () => subs.delete(fn); }
  };
})());
