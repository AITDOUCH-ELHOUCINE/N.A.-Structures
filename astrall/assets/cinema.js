/* Cinema: one page, eight acts, driven by the scroll. */
(() => {
  const root = document.documentElement;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const NA = window.NA;
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const smooth = t => t * t * (3 - 2 * t);
  root.classList.add('cine-js');
  if (still) root.classList.add('cine-still');

  /* ---------- splash: the logo is traced, its lines spread into the grid, then it lifts ---------- */
  const splash = $('.splash');
  if (splash && root.classList.contains('has-splash')) {
    const page = $('.wow-page'), grid = $('.splash-grid', splash), logo = $('.splash-logo', splash);
    const TOTAL = 4300, t0 = performance.now();
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      root.classList.remove('has-splash');
      splash.remove();
      if (page) page.inert = false;
      dispatchEvent(new Event('splash:done'));
    };
    if (page) page.inert = true;
    addEventListener('keydown', finish, { once: true });
    splash.addEventListener('pointerdown', finish, { once: true });
    const draw = () => {
      const paths = $$('path', logo);
      paths.forEach(p => { p.setAttribute('pathLength', '1'); p.style.strokeDasharray = '1'; p.style.strokeDashoffset = '1'; });
      logo.style.opacity = '1';
      const seg = (t, a, b) => smooth(clamp((t - a) / (b - a)));
      const frame = now => {
        const t = now - t0;
        /* 0–2.2s: each letterform is drawn in turn */
        paths.forEach((p, i) => {
          const a = 150 + i * 105;
          p.style.strokeDashoffset = String(1 - seg(t, a, a + 650));
          p.style.fillOpacity = String(seg(t, 1750 + i * 18, 2250 + i * 18));
        });
        /* 2.0–3.7s: the lines spread from the logo and become the drafting grid */
        grid.style.setProperty('--r', (seg(t, 2000, 3700) * 85).toFixed(2) + '%');
        /* 3.5–4.3s: the logo settles back and the splash lifts away */
        const out = seg(t, 3500, TOTAL);
        logo.style.transform = 'scale(' + (1 - out * 0.12).toFixed(4) + ')';
        logo.style.opacity = String(1 - seg(t, 3700, TOTAL));
        splash.style.opacity = String(1 - seg(t, 3750, TOTAL));
        if (t >= TOTAL) finish(); else requestAnimationFrame(frame);
      };
      requestAnimationFrame(frame);
    };
    fetch('astrall/assets/5a3e94f360af.svg').then(r => r.text()).then(raw => {
      const src = [...new DOMParser().parseFromString(raw, 'image/svg+xml').querySelectorAll('path')];
      if (!src.length) return finish();
      const NS = 'http://www.w3.org/2000/svg';
      src.forEach(s => {
        const p = document.createElementNS(NS, 'path');
        p.setAttribute('d', s.getAttribute('d'));
        if ((s.getAttribute('fill') || '').toLowerCase() !== 'white') p.setAttribute('class', 'is-green');
        logo.append(p);
      });
      draw();
    }).catch(finish);
  }

  /* ---------- handover: the splash lifts, the film starts ---------- */
  let opened = false;
  const open = () => {
    if (opened) return;
    opened = true;
    root.classList.add('ready');
  };
  if (root.classList.contains('has-splash')) addEventListener('splash:done', open, { once: true });
  else open();

  /* ---------- headlines rise word by word ---------- */
  const split = (el, mask = true) => {
    const walk = node => [...node.childNodes].forEach(child => {
      if (child.nodeType === 1) return walk(child);
      if (child.nodeType !== 3 || !child.textContent.trim()) return;
      child.replaceWith(...child.textContent.split(/(\s+)/).filter(Boolean).map(word => {
        if (!word.trim()) return document.createTextNode(word);
        if (!mask) {
          const s = document.createElement('span');
          s.className = 'cw';
          s.textContent = word;
          return s;
        }
        const outer = document.createElement('span'), inner = document.createElement('span');
        outer.className = 'w';
        inner.textContent = word;
        outer.append(inner);
        return outer;
      }));
    });
    const label = el.textContent.replace(/\s+/g, ' ').trim();
    walk(el);
    el.setAttribute('aria-label', label);
  };
  $$('[data-split]').forEach(el => split(el, true));
  $$('[data-words]').forEach(el => split(el, false));
  $$('.hero-copy .w > span, .close h2 .w > span').forEach((s, i) => { s.style.transitionDelay = (i * 60) + 'ms'; });
  const closeHead = $('.close h2');
  if (closeHead) new IntersectionObserver(([e], obs) => {
    if (!e.isIntersecting) return;
    closeHead.classList.add('in');
    obs.disconnect();
  }, { threshold: 0.35 }).observe(closeHead);

  /* ---------- the anatomy stage: replay its copy on every stage change ---------- */
  const anatCopy = $('.anat-copy'), anatChapter = $('.anat-chapter');
  if (anatCopy && anatChapter) {
    let shown = anatChapter.textContent;
    new MutationObserver(() => {
      if (anatChapter.textContent === shown) return;
      shown = anatChapter.textContent;
      anatCopy.classList.remove('swap');
      void anatCopy.offsetWidth;
      anatCopy.classList.add('swap');
    }).observe(anatChapter, { childList: true, characterData: true, subtree: true });
  }

  /* ---------- the scroll instruments ---------- */
  const hero = $('.hero'), idea = $('.idea'), sys = $('.sys'), met = $('.met'), film = $('.film'), work = $('.work-sec');
  const head = $('.wow-head'), cineEl = $('.cine'), closeSec = $('.close');
  const track = $('.work-track');
  const tc = $('.hero .tc'), filmTc = $('.film-tc');
  const ideaWords = $$('.idea-line .cw');
  const sysFigures = $$('.sys-frames .sys-plate, .sys-frames figure'), sysSlides = $$('.sys-slide'), sysBtns = $$('.sys-nav button');
  const sysGraphs = $$('.sys-graph');
  const metShots = $$('.met-monitor .shot'), metSteps = $$('.met-steps li'), metCam = $('.met-cam b'), metTc = $('.met-tc');
  const metNodes = $$('.met-graph .mg-node'), metLinks = $$('.met-graph .mg-links path');
  const rail = $$('.acts button');
  const actEls = $$('[data-act]');
  const fmt = s => {
    const m = Math.floor(s / 60), r = Math.floor(s % 60);
    return '00:' + String(m).padStart(2, '0') + ':' + String(r).padStart(2, '0');
  };

  let shownSys = -1, shownMet = -1, shownAct = 0;
  window.NAFilm = { act: 1, hp: 0, ip: 0, sp: 0, mp: 0, sys: 0, worldAlpha: 1, orbit: false };
  const showSys = i => {
    if (i === shownSys) return;
    shownSys = i;
    sysFigures.forEach((f, n) => f.classList.toggle('on', n === i));
    sysGraphs.forEach((g, n) => g.classList.toggle('on', n === i));
    sysSlides.forEach((s, n) => { s.classList.toggle('on', n === i); s.inert = n !== i; });
    sysBtns.forEach((b, n) => b.setAttribute('aria-current', n === i ? 'true' : 'false'));
    window.NAFilm.sys = i;
    if (window.NASystems3D && typeof window.NASystems3D.setSystem === 'function') window.NASystems3D.setSystem(i);
  };
  const showMet = i => {
    if (i === shownMet) return;
    shownMet = i;
    metShots.forEach((m, n) => m.classList.toggle('on', n === i));
    metSteps.forEach((s, n) => s.classList.toggle('on', n === i));
    metNodes.forEach((n, idx) => n.classList.toggle('on', idx === i));
    metLinks.forEach((l, idx) => l.classList.toggle('on', idx <= i));
    if (metCam) metCam.textContent = String(i + 1).padStart(2, '0');
    if (metTc) metTc.textContent = 'STEP ' + String(i + 1).padStart(2, '0') + ' / 06';
  };

  const progressOf = el => {
    if (!el) return 0;
    const r = el.getBoundingClientRect();
    return clamp(-r.top / Math.max(1, el.offsetHeight - innerHeight));
  };

  const sizeWork = () => {
    if (!work || !track) return;
    if (innerWidth <= 900 || still) { work.style.height = 'auto'; return; }
    const travel = Math.max(0, track.scrollWidth - innerWidth);
    work.style.height = Math.max(innerHeight * 2.2, travel + innerHeight * 0.95) + 'px';
  };

  const paint = () => {
    /* the sheet: the graph grid drifts at a fraction of the scroll */
    if (cineEl) cineEl.style.setProperty('--gy', ((scrollY * 0.14) % 120).toFixed(1));

    let hpVal = 0, ipVal = 0, spVal = 0, mpVal = 0, fpVal = 0;

    /* I — the opening */
    if (hero) {
      hpVal = still ? 0 : smooth(clamp(progressOf(hero) / 0.62));
      hero.style.setProperty('--hp', hpVal.toFixed(4));
      if (tc) tc.textContent = fmt(hpVal * 96);
    }

    /* II — the idea, word by word */
    if (idea && ideaWords.length) {
      ipVal = still ? 1 : progressOf(idea);
      idea.style.setProperty('--ip', ipVal.toFixed(4));
      const n = Math.max(1, ideaWords.length - 1);
      ideaWords.forEach((w, i) => {
        const v = clamp((ipVal * 1.12 - i / n * 0.94) * 5);
        w.style.opacity = (0.14 + v * 0.86).toFixed(3);
      });
    }

    /* IV — the systems */
    if (sys) {
      spVal = still ? 0 : progressOf(sys);
      sys.style.setProperty('--sp', spVal.toFixed(4));
      showSys(still ? 0 : Math.min(3, Math.floor(spVal * 4.0001)));
    }

    /* V — the method */
    if (met) {
      mpVal = still ? 0 : progressOf(met);
      met.style.setProperty('--mp', mpVal.toFixed(4));
      showMet(still ? 0 : Math.min(5, Math.floor(mpVal * 6.0001)));
    }

    /* VI — the build */
    if (film) {
      fpVal = still ? 1 : smooth(clamp(progressOf(film) / 0.62));
      film.style.setProperty('--fp', fpVal.toFixed(4));
      if (filmTc) filmTc.textContent = '00:00:' + String(Math.round(fpVal * 84)).padStart(2, '0');
    }

    /* VII — the work slides sideways */
    if (work && track && innerWidth > 900 && !still) {
      const travel = Math.max(0, track.scrollWidth - innerWidth);
      track.style.transform = 'translateX(' + (-travel * progressOf(work)).toFixed(1) + 'px)';
    }

    /* the act rail */
    if (closeSec) {
      const r = closeSec.getBoundingClientRect();
      closeSec.style.setProperty('--cp', still ? '0' : clamp((innerHeight - r.top) / (innerHeight + r.height)).toFixed(4));
    }
    let act = 1;
    actEls.forEach(el => {
      if (el.getBoundingClientRect().top <= innerHeight * 0.45) act = Number(el.dataset.act);
    });
    /* Act III spans intertitle + anatomy sticky; treat anatomy pin as act 3 */
    const anat = $('.anat');
    if (anat) {
      const ar = anat.getBoundingClientRect();
      if (ar.top < innerHeight * 0.55 && ar.bottom > innerHeight * 0.35) act = 3;
    }
    if (act !== shownAct) {
      shownAct = act;
      rail.forEach(b => b.setAttribute('aria-current', Number(b.dataset.act) === act ? 'true' : 'false'));
    }
    if (head && !head.classList.contains('menu-open'))
      head.classList.toggle('tuck', !still && act > 1 && act < 8);

    /* continuous world film state */
    let worldAlpha = 1;
    if (act >= 6) worldAlpha = clamp(1 - fpVal * 1.35);
    window.NAFilm = {
      act, hp: hpVal, ip: ipVal, sp: spVal, mp: mpVal,
      sys: shownSys < 0 ? 0 : shownSys,
      worldAlpha,
      orbit: act === 1 || act === 4
    };
    if (cineEl) cineEl.style.setProperty('--wa', worldAlpha.toFixed(3));
  };

  let queued = false;
  const request = () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => { queued = false; paint(); });
  };

  rail.forEach(b => b.addEventListener('click', () => {
    const to = $(b.dataset.go);
    if (to) scrollTo({ top: to.getBoundingClientRect().top + scrollY, behavior: still ? 'auto' : 'smooth' });
  }));
  /* the systems list drives the same scroll as the film */
  sysBtns.forEach((b, i) => b.addEventListener('click', () => {
    if (!sys) return;
    const top = sys.getBoundingClientRect().top + scrollY;
    const span = sys.offsetHeight - innerHeight;
    scrollTo({ top: top + span * ((i + 0.1) / 4), behavior: still ? 'auto' : 'smooth' });
  }));

  addEventListener('scroll', request, { passive: true });
  addEventListener('resize', () => { sizeWork(); request(); });
  addEventListener('load', () => { sizeWork(); request(); });
  document.addEventListener('visibilitychange', request);

  /* ---------- per-frame: damped pointer depth ---------- */
  if (NA) NA.onFrame((_dt, p) => {
    if (cineEl && (Math.abs(p.x - (cineEl._mx || 0)) > 0.0008 || Math.abs(p.y - (cineEl._my || 0)) > 0.0008)) {
      cineEl._mx = p.x; cineEl._my = p.y;
      cineEl.style.setProperty('--mx', p.x.toFixed(3));
      cineEl.style.setProperty('--my', p.y.toFixed(3));
    }
  });

  sizeWork();
  paint();
  if (!still) requestAnimationFrame(() => { sizeWork(); paint(); });
  setTimeout(() => { sizeWork(); paint(); }, 400);
})();
