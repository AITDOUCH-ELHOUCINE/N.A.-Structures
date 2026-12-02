/* Splash screen, from Splash.astro. */
(() => {
  const clamp = (t) => Math.min(1, Math.max(0, t));
  const smooth = (t) => t * t * (3 - 2 * t);
  const splash = document.querySelector('.splash');
  if (splash && document.documentElement.classList.contains('has-splash')) {
    const grid = splash.querySelector('.splash-grid');
    const logo = splash.querySelector('.splash-logo');
    const note = splash.querySelector('.splash-note');
    const paths = [...logo.querySelectorAll('path')];
    paths.forEach((p) => { p.setAttribute('pathLength', '1'); p.style.strokeDasharray = '1'; p.style.strokeDashoffset = '1'; });
    const TOTAL = 4300;
    const t0 = performance.now();
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      document.documentElement.classList.remove('has-splash');
      splash.remove();
      window.__splashPending = false;
      window.dispatchEvent(new Event('splash:done'));
    };
    const seg = (t, a, b) => smooth(clamp((t - a) / (b - a)));
    const tick = (now) => {
      const t = now - t0;
      // 0–1.9s: each letterform is drawn in turn
      paths.forEach((p, i) => {
        const a = 150 + i * 105;
        p.style.strokeDashoffset = String(1 - seg(t, a, a + 650));
        p.style.fillOpacity = String(seg(t, 1750 + i * 18, 2250 + i * 18));
      });
      // 2.0–3.7s: the lines spread from the logo and become the background grid
      grid.style.setProperty('--r', (seg(t, 2000, 3700) * 85).toFixed(2) + '%');
      note.style.opacity = String(1 - seg(t, 1800, 2300));
      // 3.4–4.3s: logo settles back and the splash lifts away
      const out = seg(t, 3500, TOTAL);
      logo.style.transform = `scale(${(1 - out * 0.12).toFixed(4)})`;
      logo.style.opacity = String(1 - seg(t, 3700, TOTAL));
      splash.style.opacity = String(1 - seg(t, 3750, TOTAL));
      if (t >= TOTAL) finish(); else requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
    setTimeout(finish, TOTAL + 1500);
    const skip = () => finish();
    addEventListener('keydown', skip, { once: true });
    splash.addEventListener('pointerdown', skip, { once: true });
  }
})();
