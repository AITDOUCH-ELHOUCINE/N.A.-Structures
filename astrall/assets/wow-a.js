/* Home 3D: loader, the build-as-you-scroll story, and the sections after it. */
(() => {
  const root = document.documentElement;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = s => document.querySelector(s);
  const $$ = s => [...document.querySelectorAll(s)];
  const clamp = (t, a = 0, b = 1) => Math.min(b, Math.max(a, t));
  const mix = (a, b, t) => a + (b - a) * t;
  const smooth = t => t * t * (3 - 2 * t);
  root.classList.add('wow-js');
  const G = !still && window.gsap && window.ScrollTrigger ? window.gsap : null;
  if (G) { G.registerPlugin(window.ScrollTrigger); root.classList.add('has-gsap'); }
  if (still) root.classList.add('wow-still');

  /* small screens: the menu folds behind one button */
  const bar = $('.wow-head header > .wrap') || $('.wow-head header');
  const burger = document.createElement('button');
  burger.type = 'button';
  burger.className = 'burger';
  burger.textContent = 'Menu';
  burger.setAttribute('aria-expanded', 'false');
  burger.addEventListener('click', () => {
    const open = $('.wow-head').classList.toggle('menu-open');
    burger.setAttribute('aria-expanded', open);
    burger.textContent = open ? 'Close' : 'Menu';
  });
  bar.append(burger);

  /* headlines rise word by word */
  $$('[data-split]').forEach(el => {
    const walk = node => [...node.childNodes].forEach(child => {
      if (child.nodeType === 1) return walk(child);
      if (child.nodeType !== 3 || !child.textContent.trim()) return;
      const bits = child.textContent.split(/(\s+)/).filter(Boolean).map(word => {
        if (!word.trim()) return document.createTextNode(word);
        const outer = document.createElement('span'), inner = document.createElement('span');
        outer.className = 'w';
        inner.textContent = word;
        outer.append(inner);
        return outer;
      });
      child.replaceWith(...bits);
    });
    el.setAttribute('aria-label', el.textContent.replace(/\s+/g, ' ').trim());
    walk(el);
    el.querySelectorAll('.w > span').forEach((s, i) => s.style.transitionDelay = `${i * 55}ms`);
  });

  /* ------------------------------------------------ 3D story */
  const story = $('.story'), canvas = $('#scene'), steps = $$('.step'), dots = $$('.rail button'), tags = $$('.tag3d');
  const LAST = steps.length - 1;
  const real = Boolean(canvas.dataset.reel);
  let three = null, target = 0, current = still ? LAST : 0, drag = 0, zoom = 1, zoomTo = 1, mx = 0, my = 0, onScreen = true, born = 0;

  const start3d = () => {
    if (!window.THREE || !window.NAHouse || !window.NAWorld) throw new Error('3D library unavailable');
    const world = window.NAWorld(window.THREE, canvas, tags, still);
    return { draw: now => world.draw(current, now, mx, my, drag, born, (zoom += (zoomTo - zoom) * 0.12)) };
  };

  /* ------------------------------------------------ photographic story: real footage driven by the scroll */
  const startFrames = () => {
    const g = canvas.getContext('2d');
    if (!g) throw new Error('canvas unavailable');
    const counts = canvas.dataset.reel.split(',').map(Number);
    const stills = counts.map((n, s) => Array.from({ length: n }, (_, k) => {
      const image = new Image();
      image.decoding = 'async';
      image.dataset.src = `astrall/assets/seq/s${s}/f${String(k + 1).padStart(3, '0')}.webp`;
      return image;
    }));
    // the opening shot first, then the rest in story order
    const queue = stills.flat();
    let next = 0;
    const pull = () => {
      const image = queue[next++];
      if (!image) return;
      image.onload = image.onerror = pull;
      image.src = image.dataset.src;
    };
    for (let i = 0; i < 6; i++) pull();

    let width = 0, height = 0;
    const resize = () => {
      const ratio = Math.min(devicePixelRatio, 1.5);
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      g.setTransform(ratio, 0, 0, ratio, 0, 0);
      g.imageSmoothingQuality = 'high';
    };
    resize();
    addEventListener('resize', resize);

    const ready = image => image && image.complete && image.naturalWidth > 0;
    const nearest = (list, k) => {
      for (let d = 0; d < list.length; d++) {
        if (ready(list[k - d])) return list[k - d];
        if (ready(list[k + d])) return list[k + d];
      }
      return null;
    };
    const cover = (image, zoom, alpha = 1) => {
      const k = Math.max(width / image.naturalWidth, height / image.naturalHeight) * zoom * 1.03;
      const w = image.naturalWidth * k, h = image.naturalHeight * k;
      g.globalAlpha = alpha;
      g.drawImage(image, (width - w) / 2 - mx * 22, (height - h) / 2 - my * 14, w, h);
      g.globalAlpha = 1;
    };
    // one stage at position u (0..1) of its shot; neighbouring frames dissolve for smooth motion
    const shot = (s, u, zoom) => {
      const list = stills[s];
      if (list.length === 1) {
        if (ready(list[0])) cover(list[0], zoom * (1.02 + 0.22 * u));
        return;
      }
      const x = u * (list.length - 1), k = Math.floor(x), first = nearest(list, k);
      if (!first) return;
      cover(first, zoom);
      if (ready(list[k + 1])) cover(list[k + 1], zoom, x - k);
    };
    const position = (s, p) => {
      if (s === 0) return clamp(p / 0.65);
      if (s === LAST) return clamp((p - (LAST - 0.65)) / 0.65);
      return clamp((p - (s - 0.65)) / 1.3);
    };

    const draw = now => {
      const i = Math.min(Math.floor(current), LAST - 1), t = smooth(clamp((current - i - 0.32) / 0.36));
      const idle = still ? 0 : (1 - clamp(current * 5)) * (0.5 - 0.5 * Math.cos((now - born) / 5200)) * 0.5;
      const u = s => clamp(position(s, current) + (s === 0 ? Math.max(0, idle) : 0));
      g.fillStyle = '#070908';
      g.fillRect(0, 0, width, height);
      if (t < 1) shot(i, u(i), 1 + 0.14 * t);
      if (t <= 0) return;
      // the next stage sweeps across like a scan line
      const lean = height * 0.28, edge = (width + lean) * (1 - t);
      g.save();
      g.beginPath();
      g.moveTo(edge, 0);
      g.lineTo(width, 0);
      g.lineTo(width, height);
      g.lineTo(edge - lean, height);
      g.closePath();
      g.clip();
      shot(i + 1, u(i + 1), 1.2 - 0.2 * t);
      g.restore();
      if (t < 1) {
        g.save();
        g.strokeStyle = '#b6f06f';
        g.shadowColor = '#94c953';
        g.shadowBlur = 28;
        g.lineWidth = 2.5;
        g.beginPath();
        g.moveTo(edge, 0);
        g.lineTo(edge - lean, height);
        g.stroke();
        g.restore();
      }
    };
    return { draw };
  };

  const state = { p: 0 };
  const measure = () => {
    if (G) return;
    const box = story.getBoundingClientRect();
    target = still ? LAST : clamp(-box.top / innerHeight, 0, LAST);
  };

  let shownStep = -1;
  const enterStep = k => {
    const step = steps[k];
    const words = step.querySelectorAll('.w > span');
    G.fromTo(step.children, { y: 70, opacity: 0 }, { y: 0, opacity: 1, duration: 0.9, stagger: 0.09, ease: 'expo.out', overwrite: true });
    if (words.length) G.fromTo(words, { yPercent: 118, rotate: 6 }, { yPercent: 0, rotate: 0, duration: 1.2, stagger: 0.06, ease: 'expo.out', overwrite: true });
  };
  const paintStory = () => {
    const step = Math.round(current);
    if (step !== shownStep) {
      shownStep = step;
      const hud = $('.hud');
      if (hud) hud.textContent = steps[step].dataset.hud;
      steps.forEach((s, k) => s.classList.toggle('on', k === step));
      dots.forEach((d, k) => d.setAttribute('aria-current', k === step ? 'step' : 'false'));
      if (G && root.classList.contains('ready')) enterStep(step);
    }
    story.style.setProperty('--done', current / LAST);
  };

  dots.forEach((d, k) => d.addEventListener('click', () => scrollTo({ top: story.offsetTop + k * innerHeight + 2, behavior: still ? 'auto' : 'smooth' })));

  /* drag to turn the house, pointer to tilt the view */
  let grab = null;
  canvas.addEventListener('pointerdown', e => { grab = { x: e.clientX, from: drag }; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', e => { if (grab) drag = clamp(grab.from - (e.clientX - grab.x) * 0.12, -38, 38); });
  ['pointerup', 'pointercancel'].forEach(t => canvas.addEventListener(t, () => { grab = null; }));
  /* zoom: pinch, ctrl + wheel (plain wheel keeps scrolling the page) and the +/- buttons */
  const setZoom = z => { zoomTo = clamp(z, 0.55, 1.45); };
  canvas.addEventListener('wheel', e => { if (!e.ctrlKey) return; e.preventDefault(); setZoom(zoomTo * (1 + e.deltaY * 0.004)); }, { passive: false });
  const pts = new Map(); let pinch = 0;
  canvas.addEventListener('pointerdown', e => pts.set(e.pointerId, e));
  canvas.addEventListener('pointermove', e => { if (!pts.has(e.pointerId)) return; pts.set(e.pointerId, e); if (pts.size === 2) { const [a, b] = [...pts.values()], d = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY); if (pinch) setZoom(zoomTo * pinch / d); pinch = d; } });
  ['pointerup', 'pointercancel'].forEach(t => canvas.addEventListener(t, e => { pts.delete(e.pointerId); pinch = 0; }));
  document.querySelectorAll('.zoomctl[data-for="hero"] button').forEach(b => b.addEventListener('click', () => setZoom(b.dataset.z === 'reset' ? 1 : zoomTo * (b.dataset.z === 'in' ? 0.8 : 1.25))));
  if (!still) addEventListener('pointermove', e => { mx = e.clientX / innerWidth - 0.5; my = e.clientY / innerHeight - 0.5; }, { passive: true });

  /* ------------------------------------------------ sections after the story */
  const reel = $('.reel'), reelBox = $('.reel-frame'), track = $('.shelf-track'), shelf = $('.shelf'), drift = $$('[data-drift]');
  const progressOf = el => { const r = el.getBoundingClientRect(); return clamp(-r.top / Math.max(1, r.height - innerHeight)); };

  const paintSections = () => {
    if (still || G) return;
    const p = smooth(clamp(progressOf(reel) / 0.65));
    reelBox.style.clipPath = `inset(${mix(18, 0, p)}% ${mix(22, 0, p)}% round ${mix(32, 0, p)}px)`;
    reel.style.setProperty('--say', clamp((progressOf(reel) - 0.45) * 3));
    if (innerWidth > 900) {
      const travel = Math.max(0, track.scrollWidth - innerWidth);
      track.style.transform = `translateX(${-travel * progressOf(shelf)}px)`;
    } else track.style.transform = '';
    drift.forEach(el => {
      const r = el.parentElement.getBoundingClientRect();
      el.style.transform = `translateX(${(r.top - innerHeight / 2) * Number(el.dataset.drift)}px)`;
    });
  };

  const sizeShelf = () => {
    shelf.style.height = innerWidth > 900 && !still ? `${Math.max(innerHeight * 2, track.scrollWidth - innerWidth + innerHeight)}px` : 'auto';
  };

  const seen = new IntersectionObserver(entries => entries.forEach(e => {
    if (!e.isIntersecting) return;
    seen.unobserve(e.target);
    e.target.classList.add('in');
    if (!G) e.target.querySelectorAll('[data-count]').forEach(el => {
      const end = Number(el.dataset.count), began = performance.now();
      const tick = now => {
        const p = clamp((now - began) / 2000);
        el.textContent = Math.round(end * (1 - Math.pow(1 - p, 4))).toLocaleString('en-US');
        if (p < 1) requestAnimationFrame(tick);
      };
      if (!still) requestAnimationFrame(tick);
    });
  }), { threshold: 0.3 });
  $$('[data-seen]').forEach(el => seen.observe(el));

  /* product switcher */
  const picks = $$('.picker button'), slides = $$('.product'), shop = $('.products') || document.createElement('section');
  let chosen = 0, timer = 0;
  const choose = k => { if (!slides.length) return;
    chosen = (k + slides.length) % slides.length;
    slides.forEach((s, i) => { s.classList.toggle('on', i === chosen); s.inert = i !== chosen; });
    picks.forEach((b, i) => b.setAttribute('aria-pressed', i === chosen));
    shop.style.setProperty('--tone', slides[chosen].dataset.tone);
    if (!G) return;
    const slide = slides[chosen];
    G.timeline({ defaults: { overwrite: true } })
      .fromTo(slide.querySelector('figure'), { clipPath: 'inset(0% 0% 0% 100% round 28px)' }, { clipPath: 'inset(0% 0% 0% 0% round 28px)', duration: 1.1, ease: 'power4.inOut' }, 0)
      .fromTo(slide.querySelector('img'), { scale: 1.45, xPercent: 12 }, { scale: 1, xPercent: 0, duration: 1.8, ease: 'expo.out' }, 0)
      .fromTo(slide.querySelectorAll('.txt > *'), { y: 60, opacity: 0 }, { y: 0, opacity: 1, duration: 0.9, stagger: 0.08, ease: 'expo.out' }, 0.35);
  };
  const cycle = run => { clearInterval(timer); if (run && !still) timer = setInterval(() => choose(chosen + 1), 4500); };
  picks.forEach((b, i) => b.addEventListener('click', () => { choose(i); cycle(true); }));
  choose(0);
  new IntersectionObserver(([e]) => cycle(e.isIntersecting), { threshold: 0.4 }).observe(shop);

  /* films only play while visible */
  const films = new IntersectionObserver(entries => entries.forEach(e => {
    if (e.isIntersecting && !still) e.target.play().catch(() => {});
    else e.target.pause();
  }), { threshold: 0.05 });
  $$('video').forEach(v => { films.observe(v); if (still) v.controls = true; });

  /* ------------------------------------------------ GSAP: everything tied to the scroll */
  const choreograph = () => {
    G.to(state, {
      p: LAST, ease: 'none',
      scrollTrigger: {
        trigger: story, start: 'top top', end: 'bottom bottom', scrub: 0.7,
        snap: { snapTo: 1 / LAST, duration: { min: 0.35, max: 0.9 }, delay: 0.25, ease: 'power2.inOut', inertia: false }
      }
    });
    // the house fades back as the story ends
    G.to(canvas, { scale: 1.08, opacity: 0.2, ease: 'none', scrollTrigger: { trigger: story, start: 'bottom bottom', end: 'bottom 30%', scrub: true } });

    $$('[data-split]').filter(el => !el.closest('.story')).forEach(el => G.fromTo(el.querySelectorAll('.w > span'), { yPercent: 118, rotate: 6 },
      { yPercent: 0, rotate: 0, duration: 1.2, stagger: 0.05, ease: 'expo.out', scrollTrigger: { trigger: el, start: 'top 85%' } }));
    drift.forEach(el => G.fromTo(el, { xPercent: -32 }, { xPercent: 0, ease: 'none', scrollTrigger: { trigger: el.parentElement, start: 'top bottom', end: 'bottom top', scrub: 0.5 } }));
    G.from('.stat', { y: 90, opacity: 0, duration: 1, stagger: 0.15, ease: 'expo.out', scrollTrigger: { trigger: '.stats', start: 'top 85%' } });
    $$('[data-count]').forEach(el => {
      const value = { n: 0 };
      G.to(value, {
        n: Number(el.dataset.count), duration: 2.2, ease: 'power4.out', scrollTrigger: { trigger: el, start: 'top 88%' },
        onStart: () => { el.textContent = '0'; }, onUpdate: () => { el.textContent = Math.round(value.n).toLocaleString('en-US'); }
      });
    });

    G.timeline({ scrollTrigger: { trigger: reel, start: 'top top', end: 'bottom bottom', scrub: 0.6 } })
      .fromTo(reelBox, { clipPath: 'inset(18% 22% 18% 22% round 32px)' }, { clipPath: 'inset(0% 0% 0% 0% round 0px)', duration: 0.6, ease: 'power1.inOut' }, 0)
      .fromTo(reelBox.querySelector('video'), { scale: 1.35 }, { scale: 1, duration: 0.75, ease: 'none' }, 0)
      .fromTo(reel, { '--say': 0 }, { '--say': 1, duration: 0.3, ease: 'none' }, 0.5)
      .to({}, { duration: 0.2 });

    G.from('.products .picker', { y: 80, opacity: 0, duration: 0.8, ease: 'back.out(1.7)', scrollTrigger: { trigger: shop, start: 'top 55%' } });

    G.matchMedia().add('(min-width: 901px)', () => {
      const travel = () => Math.max(0, track.scrollWidth - innerWidth);
      const slide = G.to(track, { x: () => -travel(), ease: 'none', scrollTrigger: { trigger: shelf, start: 'top top', end: 'bottom bottom', scrub: 0.8, invalidateOnRefresh: true } });
      $$('.work').forEach(card => {
        G.fromTo(card.querySelector('img'), { xPercent: -9, scale: 1.2 }, { xPercent: 9, scale: 1.2, ease: 'none', scrollTrigger: { trigger: card, containerAnimation: slide, start: 'left right', end: 'right left', scrub: true } });
        G.fromTo(card.querySelector('figure'), { rotate: 5, scale: 0.86 }, { rotate: 0, scale: 1, ease: 'none', scrollTrigger: { trigger: card, containerAnimation: slide, start: 'left right', end: 'left 55%', scrub: true } });
      });
    });

    G.fromTo('.finale h2', { scale: 0.55, opacity: 0.2 }, { scale: 1, opacity: 1, ease: 'none', scrollTrigger: { trigger: '.finale', start: 'top bottom', end: 'top 25%', scrub: 0.6 } });
    // the main button leans toward the pointer
    const button = $('.finale .btn');
    const toX = G.quickTo(button, 'x', { duration: 0.5, ease: 'power3' }), toY = G.quickTo(button, 'y', { duration: 0.5, ease: 'power3' });
    $('.finale').addEventListener('pointermove', e => {
      const r = button.getBoundingClientRect(), dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
      const near = Math.hypot(dx, dy) < 220 ? 0.28 : 0;
      toX(dx * near);
      toY(dy * near);
    });
  };

  /* ------------------------------------------------ loop and loader */
  let last = 0;
  const loop = now => {
    const dt = Math.min(64, now - last || 16);
    last = now;
    measure();
    if (G) current = state.p;
    else {
      current = still ? LAST : current + (target - current) * (1 - Math.exp(-dt / 140));
      if (Math.abs(target - current) < 0.0008) current = target;
    }
    if (onScreen) { paintStory(); three && three.draw(now); }
    paintSections();
    requestAnimationFrame(loop);
  };
  new IntersectionObserver(([e]) => { onScreen = e.isIntersecting; }).observe(story);

  const loader = $('.loader'), count = $('.loader b');
  const open = () => {
    loader.classList.add('gone');
    root.classList.add('ready');
    born = performance.now();
    if (G) {
      enterStep(Math.max(0, shownStep));
      G.from('.rail button', { x: 60, opacity: 0, duration: 0.8, delay: 0.7, stagger: 0.06, ease: 'expo.out' });
    }
    setTimeout(() => loader.remove(), 1200);
  };

  const boot = () => {
    try { three = real ? startFrames() : start3d(); } catch (error) { root.classList.add('no3d'); console.warn(error.message); }
    sizeShelf();
    if (G) choreograph();
    addEventListener('resize', sizeShelf);
    addEventListener('load', () => { sizeShelf(); if (G) window.ScrollTrigger.refresh(); });
    measure();
    born = performance.now() + 1e6;
    requestAnimationFrame(loop);
    if (still) return open();
    const began = performance.now();
    // not requestAnimationFrame: the loader must finish even in a background tab
    const tick = setInterval(() => {
      const p = clamp((performance.now() - began) / 1100);
      count.textContent = String(Math.round(smooth(p) * 100)).padStart(3, '0');
      if (p === 1) { clearInterval(tick); open(); }
    }, 30);
  };
  boot();
})();
