/* Hero + systems: procedural Three.js objects and linked technical graphs.
   Same light material language as anatomy.js — no video, no photo plates. */
(() => {
  if (typeof THREE === 'undefined') return;
  const NA = window.NA;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = matchMedia('(pointer: fine)').matches;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const mix = (a, b, t) => a + (b - a) * t;

  /* ---------- shared materials / textures (anatomy-adjacent) ---------- */
  let seed = 11;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  function paint(base, draw, size = 256) {
    const c = document.createElement('canvas'); c.width = c.height = size;
    const g = c.getContext('2d'); g.fillStyle = base; g.fillRect(0, 0, size, size); draw(g, size);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }
  const grain = (base, dark, light) => paint(base, g => {
    for (let i = 0; i < 160; i++) {
      g.fillStyle = rnd() > 0.5 ? dark : light;
      g.fillRect(rnd() * 256, 0, 0.6 + rnd() * 2.4, 256);
    }
  });
  const flakes = (base, colours, n) => paint(base, g => {
    for (let i = 0; i < n; i++) {
      g.save();
      g.translate(rnd() * 256, rnd() * 256);
      g.rotate(rnd() * 3.14);
      g.fillStyle = colours[(rnd() * colours.length) | 0];
      g.fillRect(0, 0, 3 + rnd() * 16, 1 + rnd() * 5);
      g.restore();
    }
  });
  const std = o => new THREE.MeshStandardMaterial(o);
  /* One material set per WebGL context — shared mats go blank across renderers. */
  function makeMats(renderer) {
    seed = 11;
    const aniso = renderer ? renderer.capabilities.getMaxAnisotropy() : 4;
    const attach = t => { t.anisotropy = aniso; return t; };
    return {
      steel: std({ color: 0x35434f, metalness: 0.65, roughness: 0.38 }),
      plate: std({ color: 0x57646f, metalness: 0.7, roughness: 0.35 }),
      bolt: std({ color: 0xc9ced2, metalness: 0.9, roughness: 0.3 }),
      lumber: std({ map: attach(grain('#d6ab72', 'rgba(140,92,40,.16)', 'rgba(255,225,180,.2)')), roughness: 0.78 }),
      osb: std({ map: attach(flakes('#c29a5f', ['#a97f45', '#d8b87f', '#8f6a38', '#e2c690'], 1400)), roughness: 0.9 }),
      rafter: std({ map: attach(grain('#b0713a', 'rgba(80,40,10,.2)', 'rgba(255,200,140,.18)')), roughness: 0.7 }),
      sill: std({ map: attach(grain('#93a46c', 'rgba(60,75,30,.2)', 'rgba(215,230,170,.18)')), roughness: 0.85 }),
      roofing: std({ color: 0x23292d, metalness: 0.35, roughness: 0.6 }),
      paper: std({ color: 0xe8eae4, roughness: 1 }),
      ink: std({ color: 0x1a1d18, roughness: 0.85 })
    };
  }

  function lightRig(scene, soft = true) {
    scene.add(new THREE.HemisphereLight(0xffffff, 0xb9ae98, 1.45));
    const sun = new THREE.DirectionalLight(0xfff1dc, soft ? 1.85 : 2.15);
    sun.position.set(-12, 18, 14);
    if (soft) {
      sun.castShadow = true;
      sun.shadow.mapSize.set(1024, 1024);
      Object.assign(sun.shadow.camera, { left: -10, right: 10, top: 10, bottom: -10, near: 1, far: 50 });
      sun.shadow.bias = -0.0004;
      sun.shadow.normalBias = 0.03;
    }
    scene.add(sun);
    const fill = new THREE.DirectionalLight(0xcfe0ff, 0.5);
    fill.position.set(14, 8, -10);
    scene.add(fill);
  }

  function makeRenderer(canvas) {
    try {
      const r = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
      r.setPixelRatio(Math.min(devicePixelRatio, 1.5));
      r.setClearColor(0x000000, 0);
      r.shadowMap.enabled = true;
      r.shadowMap.type = THREE.PCFSoftShadowMap;
      return r;
    } catch (_) {
      return null;
    }
  }

  function makeKit(renderer) {
    const MAT = makeMats(renderer);
    const BOX = new THREE.BoxGeometry(1, 1, 1);
    const mesh = (mat, sx, sy, sz, x, y, z, rx = 0, ry = 0, rz = 0) => {
      const m = new THREE.Mesh(BOX, MAT[mat] || MAT.steel);
      m.scale.set(sx, sy, sz);
      m.position.set(x, y, z);
      m.rotation.set(rx, ry, rz);
      m.castShadow = mat !== 'paper';
      m.receiveShadow = true;
      return m;
    };
    const ground = (scene, y = -0.02) => {
      const g = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.ShadowMaterial({ opacity: 0.14 }));
      g.rotation.x = -Math.PI / 2;
      g.position.y = y;
      g.receiveShadow = true;
      scene.add(g);
    };
    return { MAT, BOX, mesh, ground };
  }

  /* ---------- hero residence frame (steel + floors + walls skeleton) ---------- */
  function buildHeroFrame(mesh) {
    const root = new THREE.Group();
    const C = { x0: -4.2, x1: 4.2, z0: -2.8, z1: 2.8 };
    const L = { x0: -8.8, x1: -4.2, z0: -2, z1: 3.6 };
    const R = { x0: 4.2, x1: 8.2, z0: -2.8, z1: 2 };
    const BASE = 0.35, DECK1 = 0.62, DECK2 = 3.35, EAVE = 5.9, RISE = 1.15, HANG = 0.7;
    const curve = x => EAVE + RISE * Math.cos(clamp(x / (C.x1 + HANG), -1, 1) * Math.PI / 2);

    root.add(mesh('paper', 22, 0.08, 12, -0.3, -0.04, 0.4));

    // foundation sill line
    [L, C, R].forEach(v => {
      const w = v.x1 - v.x0, d = v.z1 - v.z0, cx = (v.x0 + v.x1) / 2, cz = (v.z0 + v.z1) / 2;
      [v.z0, v.z1].forEach(z => root.add(mesh('sill', w, 0.07, 0.16, cx, 0.38, z)));
      [v.x0, v.x1].forEach(x => root.add(mesh('sill', 0.16, 0.07, d - 0.16, x, 0.38, cz)));
    });

    const columns = [];
    [C.z0, C.z1].forEach(z => [-4.2, -1.4, 1.4, 4.2].forEach(x => columns.push([x, z, EAVE])));
    [[-8.8, -2], [-8.8, 3.6], [-6.5, 3.6], [-4.2, 3.6]].forEach(([x, z]) => columns.push([x, z, DECK2 - 0.15]));
    [[8.2, -2.8], [8.2, 2], [6.2, 2]].forEach(([x, z]) => columns.push([x, z, DECK2 - 0.15]));
    columns.forEach(([x, z, h]) => {
      root.add(mesh('plate', 0.42, 0.04, 0.42, x, BASE + 0.1, z));
      root.add(mesh('steel', 0.16, h - BASE - 0.08, 0.025, x, (h + BASE + 0.08) / 2, z - 0.08));
      root.add(mesh('steel', 0.16, h - BASE - 0.08, 0.025, x, (h + BASE + 0.08) / 2, z + 0.08));
      root.add(mesh('steel', 0.025, h - BASE - 0.08, 0.14, x, (h + BASE + 0.08) / 2, z));
      root.add(mesh('plate', 0.3, 0.04, 0.3, x, h, z));
    });

    function beam(x0, z0, x1, z1, y) {
      const len = Math.hypot(x1 - x0, z1 - z0), a = Math.atan2(-(z1 - z0), x1 - x0);
      const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
      root.add(mesh('steel', len, 0.03, 0.15, cx, y + 0.11, cz, 0, a, 0));
      root.add(mesh('steel', len, 0.2, 0.03, cx, y, cz, 0, a, 0));
      root.add(mesh('steel', len, 0.03, 0.15, cx, y - 0.11, cz, 0, a, 0));
    }
    [C.z0, C.z1].forEach(z => {
      [[-4.2, -1.4], [-1.4, 1.4], [1.4, 4.2]].forEach(([a, b]) => {
        beam(a, z, b, z, DECK2 - 0.3);
        beam(a, z, b, z, EAVE - 0.16);
      });
    });
    [-4.2, 4.2].forEach(x => {
      beam(x, C.z0, x, C.z1, DECK2 - 0.3);
      beam(x, C.z0, x, C.z1, EAVE - 0.16);
    });
    beam(-8.8, 3.6, -4.2, 3.6, DECK2 - 0.28);
    beam(-8.8, -2, -4.2, -2, DECK2 - 0.28);
    beam(4.2, 2, 8.2, 2, DECK2 - 0.28);

    function floorDeck(v, y) {
      const w = v.x1 - v.x0, d = v.z1 - v.z0, cx = (v.x0 + v.x1) / 2, cz = (v.z0 + v.z1) / 2;
      const n = Math.round(w / 0.7);
      for (let i = 0; i <= n; i++) {
        const x = v.x0 + 0.08 + (w - 0.16) * i / n;
        root.add(mesh('lumber', 0.06, 0.04, d - 0.18, x, y - 0.05, cz));
        root.add(mesh('lumber', 0.06, 0.04, d - 0.18, x, y - 0.26, cz));
        const webs = Math.round(d / 0.6);
        for (let k = 0; k < webs; k++) {
          root.add(mesh('lumber', 0.035, 0.28, 0.04, x, y - 0.155, v.z0 + 0.1 + (d - 0.2) * (k + 0.5) / webs, (k % 2 ? 1 : -1) * 0.8, 0, 0));
        }
      }
      root.add(mesh('osb', w - 0.1, 0.03, d - 0.1, cx, y, cz));
    }
    [L, C, R].forEach(v => floorDeck(v, DECK1 + 0.08));
    floorDeck(C, DECK2);

    // open front wall lines + rear sheathing suggestion
    const G = DECK1 + 0.1, H1 = 2.5;
    for (let x = C.x0 + 0.25; x < C.x1; x += 0.55) {
      root.add(mesh('lumber', 0.05, H1, 0.05, x, G + H1 / 2, C.z1));
    }
    root.add(mesh('lumber', C.x1 - C.x0 - 0.2, 0.08, 0.08, 0, G + H1 - 0.04, C.z1));
    root.add(mesh('osb', C.x1 - C.x0 - 0.15, H1 - 0.15, 0.02, 0, G + H1 / 2, C.z0 - 0.02));

    // curved steel ribs
    function curvedRib(z) {
      const x0 = C.x0 - HANG, x1 = C.x1 + HANG, steps = 14, dx = (x1 - x0) / steps;
      for (let i = 0; i < steps; i++) {
        const a = x0 + i * dx, b = a + dx;
        const len = Math.hypot(dx, curve(b) - curve(a));
        root.add(mesh('steel', len + 0.02, 0.16, 0.12, (a + b) / 2, (curve(a) + curve(b)) / 2, z, 0, 0, Math.atan2(curve(b) - curve(a), dx)));
      }
    }
    [C.z0, 0, C.z1].forEach(curvedRib);

    // sparse rafters on the ribs
    for (let i = 0; i < 9; i++) {
      const t = i / 8, x = mix(C.x0 - HANG, C.x1 + HANG, t);
      const y = curve(x) + 0.12;
      root.add(mesh('rafter', 0.08, 0.18, C.z1 - C.z0 + 0.9, x, y, 0));
    }

    /* Bias the frame into the right half so copy can live in the left wash */
    root.position.set(1.8, -0.15, 0.2);
    root.userData.hotspots = [
      { id: 'roof', href: 'roof.html', pos: [1.8, 6.95, 0.2] },
      { id: 'steel', href: 'steel-lumber.html', pos: [6.0, 3.05, 3.0] },
      { id: 'floor', href: 'floors.html', pos: [0.6, 3.2, 2.6] },
      { id: 'wall', href: 'walls.html', pos: [-4.6, 1.75, 3.7] },
      { id: 'all', href: 'engineering.html', pos: [9.2, 2.25, 0.6] }
    ];
    return root;
  }

  /* ---------- system detail models ---------- */
  function buildFloorDetail(mesh, MAT) {
    const g = new THREE.Group();
    const span = 4.8, n = 5;
    // rim boards
    g.add(mesh('lumber', span + 0.15, 0.36, 0.08, 0, 0.18, -1.55));
    g.add(mesh('lumber', span + 0.15, 0.36, 0.08, 0, 0.18, 1.55));
    for (let i = 0; i < n; i++) {
      const z = mix(-1.35, 1.35, i / (n - 1));
      g.add(mesh('lumber', span, 0.06, 0.07, 0, 0.33, z));
      g.add(mesh('lumber', span, 0.06, 0.07, 0, 0.03, z));
      for (let k = 0; k < 9; k++) {
        const x = mix(-span / 2 + 0.28, span / 2 - 0.28, (k + 0.5) / 9);
        g.add(mesh('lumber', 0.045, 0.34, 0.05, x, 0.18, z, 0, 0, (k % 2 ? 1 : -1) * 0.92));
      }
    }
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 3.2, 16), MAT.plate);
    pipe.rotation.z = Math.PI / 2;
    pipe.position.set(0.15, 0.18, 0);
    pipe.castShadow = true;
    g.add(pipe);
    // partial subfloor so the open web stays readable
    g.add(mesh('osb', span * 0.42, 0.03, 3.2, -span * 0.28, 0.38, 0));
    g.rotation.set(0.18, -0.72, 0.06);
    g.position.set(0.15, -0.05, 0);
    return g;
  }

  function buildWallDetail(mesh) {
    const g = new THREE.Group();
    const h = 2.7, w = 3.6;
    // plates
    g.add(mesh('lumber', w, 0.08, 0.14, 0, 0.04, 0));
    g.add(mesh('lumber', w, 0.08, 0.14, 0, h - 0.04, 0));
    // studs with rough opening
    const openL = -0.55, openR = 0.75, sill = 0.35, head = 2.15;
    for (let x = -w / 2 + 0.12; x <= w / 2 - 0.12; x += 0.406) {
      if (x > openL - 0.05 && x < openR + 0.05) continue;
      g.add(mesh('lumber', 0.05, h - 0.16, 0.12, x, h / 2, 0));
    }
    g.add(mesh('lumber', 0.05, head - sill, 0.12, openL, (head + sill) / 2, 0));
    g.add(mesh('lumber', 0.05, head - sill, 0.12, openR, (head + sill) / 2, 0));
    g.add(mesh('lumber', openR - openL + 0.1, 0.12, 0.14, (openL + openR) / 2, head + 0.06, 0));
    g.add(mesh('lumber', openR - openL + 0.1, 0.08, 0.14, (openL + openR) / 2, sill - 0.04, 0));
    // jack / king
    g.add(mesh('lumber', 0.05, head - 0.08, 0.12, openL - 0.08, head / 2, 0));
    g.add(mesh('lumber', 0.05, head - 0.08, 0.12, openR + 0.08, head / 2, 0));
    // sheathing left/right of opening
    g.add(mesh('osb', openL + w / 2 - 0.15, h - 0.2, 0.02, (-w / 2 + openL) / 2, h / 2, -0.09));
    g.add(mesh('osb', w / 2 - openR - 0.15, h - 0.2, 0.02, (w / 2 + openR) / 2, h / 2, -0.09));
    g.add(mesh('osb', openR - openL + 0.2, sill - 0.12, 0.02, (openL + openR) / 2, sill / 2, -0.09));
    g.add(mesh('osb', openR - openL + 0.2, h - head - 0.15, 0.02, (openL + openR) / 2, (h + head) / 2, -0.09));
    g.rotation.set(0.08, 0.55, 0);
    g.position.set(0, -1.2, 0);
    return g;
  }

  function buildRoofDetail(mesh) {
    const g = new THREE.Group();
    const span = 6.5, rise = 1.05, eave = 0.4;
    const curve = x => eave + rise * Math.cos(clamp(x / (span / 2), -1, 1) * Math.PI / 2);
    // steel rib
    const steps = 18, dx = span / steps;
    for (let i = 0; i < steps; i++) {
      const a = -span / 2 + i * dx, b = a + dx;
      const len = Math.hypot(dx, curve(b) - curve(a));
      g.add(mesh('steel', len + 0.02, 0.18, 0.14, (a + b) / 2, (curve(a) + curve(b)) / 2, 0, 0, 0, Math.atan2(curve(b) - curve(a), dx)));
    }
    // posts
    [-2.1, 2.1].forEach(x => g.add(mesh('steel', 0.1, curve(x) - 0.05, 0.1, x, curve(x) / 2, 0)));
    // timber rafters bearing on rib
    for (let i = 0; i < 7; i++) {
      const z = mix(-1.5, 1.5, i / 6);
      for (let k = 0; k < 10; k++) {
        const a = -span / 2 + k * (span / 10), b = a + span / 10;
        const len = Math.hypot(span / 10, curve(b) - curve(a));
        g.add(mesh('rafter', len + 0.01, 0.14, 0.07, (a + b) / 2, (curve(a) + curve(b)) / 2 + 0.14, z, 0, 0, Math.atan2(curve(b) - curve(a), span / 10)));
      }
    }
    // standing-seam hint
    for (let i = 0; i < 5; i++) {
      const z = mix(-1.35, 1.35, i / 4);
      for (let k = 0; k < 8; k++) {
        const a = -span / 2 + 0.2 + k * ((span - 0.4) / 8), b = a + (span - 0.4) / 8;
        const len = Math.hypot((span - 0.4) / 8, curve(b) - curve(a));
        g.add(mesh('roofing', len, 0.03, 0.55, (a + b) / 2, (curve(a) + curve(b)) / 2 + 0.26, z, 0, 0, Math.atan2(curve(b) - curve(a), (span - 0.4) / 8)));
      }
    }
    g.rotation.set(0.25, -0.55, 0);
    g.position.set(0, -1.1, 0);
    return g;
  }

  function buildSteelDetail(mesh) {
    const g = new THREE.Group();
    // column
    g.add(mesh('plate', 0.55, 0.05, 0.55, 0, 0.02, 0));
    [[-0.18, -0.18], [-0.18, 0.18], [0.18, -0.18], [0.18, 0.18]].forEach(([dx, dz]) => {
      g.add(mesh('bolt', 0.07, 0.1, 0.07, dx, 0.1, dz));
    });
    g.add(mesh('steel', 0.22, 2.6, 0.035, 0, 1.35, -0.1));
    g.add(mesh('steel', 0.22, 2.6, 0.035, 0, 1.35, 0.1));
    g.add(mesh('steel', 0.035, 2.6, 0.2, 0, 1.35, 0));
    g.add(mesh('plate', 0.38, 0.05, 0.38, 0, 2.68, 0));
    // beam into column
    g.add(mesh('steel', 2.4, 0.035, 0.2, 1.25, 2.55, 0));
    g.add(mesh('steel', 2.4, 0.28, 0.035, 1.25, 2.42, 0));
    g.add(mesh('steel', 2.4, 0.035, 0.2, 1.25, 2.29, 0));
    // connection plate + bolts
    g.add(mesh('plate', 0.08, 0.42, 0.32, 0.22, 2.42, 0));
    for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) {
      g.add(mesh('bolt', 0.055, 0.055, 0.12, 0.22, 2.28 + i * 0.14, -0.1 + j * 0.2));
    }
    // wood ledger hung from steel
    g.add(mesh('lumber', 2.1, 0.2, 0.1, 1.35, 2.05, 0.18));
    for (let i = 0; i < 4; i++) g.add(mesh('bolt', 0.04, 0.04, 0.14, 0.55 + i * 0.5, 2.05, 0.12));
    g.add(mesh('lumber', 0.08, 0.08, 1.6, 1.8, 1.95, 0.9));
    g.add(mesh('lumber', 0.08, 0.08, 1.6, 2.4, 1.95, 0.9));
    g.rotation.set(0.15, -0.7, 0);
    g.position.set(-0.6, -1.2, 0);
    return g;
  }

  /* ---------- viewer factory ---------- */
  function mountViewer(canvas, buildModel, opts = {}) {
    if (!canvas) return null;
    const renderer = makeRenderer(canvas);
    if (!renderer) {
      canvas.parentElement && canvas.parentElement.classList.add('no-3d');
      return null;
    }
    const kit = makeKit(renderer);
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(opts.fov || 32, 1, 0.2, 120);
    lightRig(scene, opts.shadow !== false);
    if (opts.ground !== false) kit.ground(scene, opts.groundY ?? -0.02);
    const model = buildModel(kit.mesh, kit.MAT);
    scene.add(model);

    let vis = false, w = 0, h = 0;
    let az = opts.az ?? 0.55, el = opts.el ?? 0.38, dist = opts.dist ?? 16;
    let azT = az, elT = el, drag = false, lx = 0, ly = 0;
    const target = new THREE.Vector3(opts.lookX ?? 0, opts.lookY ?? 2.2, opts.lookZ ?? 0);
    if (model.userData.hotspots) {
      // keep for API
    }

    const resize = () => {
      w = canvas.clientWidth; h = canvas.clientHeight;
      if (!w || !h) return;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };
    new ResizeObserver(resize).observe(canvas);
    new IntersectionObserver(([e]) => { vis = e.isIntersecting; }, { threshold: 0.08 }).observe(canvas);

    if (opts.orbit !== false && fine && !still) {
      canvas.addEventListener('pointerdown', e => {
        drag = true; lx = e.clientX; ly = e.clientY;
        canvas.setPointerCapture(e.pointerId);
      });
      canvas.addEventListener('pointermove', e => {
        if (!drag) return;
        azT += (e.clientX - lx) * 0.005;
        elT = clamp(elT + (e.clientY - ly) * 0.004, 0.12, 1.15);
        lx = e.clientX; ly = e.clientY;
      });
      ['pointerup', 'pointercancel'].forEach(t => canvas.addEventListener(t, () => { drag = false; }));
    }

    const projectHotspots = (nodes, map) => {
      if (!nodes || !map) return;
      const tmp = new THREE.Vector3();
      map.forEach(({ id, pos }) => {
        const el = nodes[id];
        if (!el) return;
        tmp.set(pos[0], pos[1], pos[2]).project(camera);
        const x = (tmp.x + 1) / 2 * w, y = (1 - tmp.y) / 2 * h;
        const on = tmp.z > -1 && tmp.z < 1 && x > w * 0.28 && x < w - 12 && y > 48 && y < h - 56;
        el.style.left = '0';
        el.style.top = '0';
        el.style.opacity = on ? '1' : '0';
        el.style.pointerEvents = on ? 'auto' : 'none';
        el.style.transform = 'translate(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px)';
      });
    };

    let hotNodes = null, hotMap = null;
    const api = {
      setHotspots(nodes, map) { hotNodes = nodes; hotMap = map; },
      setLook(y) { target.y = y; },
      setOrbit(a, e, d) { if (a != null) azT = a; if (e != null) elT = e; if (d != null) dist = d; },
      swap(fn) {
        scene.remove(api._model);
        const next = fn(kit.mesh, kit.MAT);
        scene.add(next);
        api._model = next;
      },
      _model: model
    };

    const tick = now => {
      requestAnimationFrame(tick);
      if (!vis) return;
      if (!still && !drag && opts.auto !== false) azT += 0.0012;
      az += (azT - az) * 0.08;
      el += (elT - el) * 0.08;
      const sway = still ? 0 : Math.sin((now || 0) * 0.0003) * 0.04;
      camera.position.set(
        target.x + dist * Math.sin(az + sway) * Math.cos(el),
        target.y + dist * Math.sin(el),
        target.z + dist * Math.cos(az + sway) * Math.cos(el)
      );
      camera.lookAt(target);
      if (hotNodes && hotMap) projectHotspots(hotNodes, hotMap.length ? hotMap : (api._model.userData.hotspots || []));
      renderer.render(scene, camera);
    };
    resize();
    requestAnimationFrame(tick);
    return api;
  }

  /* ---------- systems scene switcher (one canvas, four models) ---------- */
  function mountSystems(canvas) {
    if (!canvas) return null;
    const renderer = makeRenderer(canvas);
    if (!renderer) {
      canvas.parentElement && canvas.parentElement.classList.add('no-3d');
      return null;
    }
    const kit = makeKit(renderer);
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(34, 1, 0.2, 80);
    lightRig(scene, true);
    kit.ground(scene, -1.55);

    const makers = [
      () => buildFloorDetail(kit.mesh, kit.MAT),
      () => buildWallDetail(kit.mesh),
      () => buildRoofDetail(kit.mesh),
      () => buildSteelDetail(kit.mesh)
    ];
    const looks = [
      { az: 0.62, el: 0.48, dist: 5.2, y: 0.15 },
      { az: 0.52, el: 0.2, dist: 5.1, y: 0.1 },
      { az: -0.62, el: 0.3, dist: 6.4, y: 0.65 },
      { az: -0.88, el: 0.26, dist: 5.4, y: 0.65 }
    ];
    let current = -1, group = new THREE.Group();
    scene.add(group);

    let vis = false, w = 0, h = 0;
    let az = 0.8, el = 0.4, dist = 7, azT = az, elT = el, drag = false, lx = 0, ly = 0;
    const target = new THREE.Vector3(0, 0.2, 0);

    const resize = () => {
      w = canvas.clientWidth; h = canvas.clientHeight;
      if (!w || !h) return;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };
    new ResizeObserver(resize).observe(canvas);
    new IntersectionObserver(([e]) => { vis = e.isIntersecting; }, { threshold: 0.08 }).observe(canvas.parentElement || canvas);

    if (fine && !still) {
      canvas.addEventListener('pointerdown', e => {
        drag = true; lx = e.clientX; ly = e.clientY;
        canvas.setPointerCapture(e.pointerId);
      });
      canvas.addEventListener('pointermove', e => {
        if (!drag) return;
        azT += (e.clientX - lx) * 0.006;
        elT = clamp(elT + (e.clientY - ly) * 0.004, 0.08, 1.1);
        lx = e.clientX; ly = e.clientY;
      });
      ['pointerup', 'pointercancel'].forEach(t => canvas.addEventListener(t, () => { drag = false; }));
    }

    const show = i => {
      const idx = clamp(i | 0, 0, makers.length - 1);
      if (idx === current) return;
      current = idx;
      while (group.children.length) group.remove(group.children[0]);
      group.add(makers[idx]());
      const L = looks[idx];
      azT = L.az; elT = L.el; dist = L.dist; target.y = L.y;
      if (still) { az = azT; el = elT; }
    };

    const tick = now => {
      requestAnimationFrame(tick);
      if (!vis) return;
      if (!still && !drag) azT += 0.001;
      az += (azT - az) * 0.1;
      el += (elT - el) * 0.1;
      const sway = still ? 0 : Math.sin((now || 0) * 0.00025) * 0.03;
      camera.position.set(
        target.x + dist * Math.sin(az + sway) * Math.cos(el),
        target.y + dist * Math.sin(el),
        target.z + dist * Math.cos(az + sway) * Math.cos(el)
      );
      camera.lookAt(target);
      renderer.render(scene, camera);
    };

    show(0);
    resize();
    requestAnimationFrame(tick);
    return { show };
  }

  /* ---------- boot ---------- */
  const heroCanvas = document.getElementById('hero-canvas');
  const sysCanvas = document.getElementById('sys-canvas');
  let heroApi = null, sysApi = null;

  if (heroCanvas) {
    heroApi = mountViewer(heroCanvas, buildHeroFrame, {
      /* Frame sits in the right of the viewport; left wash holds the copy */
      fov: 34, az: 0.7, el: 0.3, dist: 18.5, lookX: 2.4, lookY: 3.0, auto: true
    });
    if (heroApi) {
      const host = document.querySelector('.hero-hots');
      if (host) {
        const nodes = {};
        [...host.querySelectorAll('a')].forEach(a => {
          const key = [...a.classList].find(c => c.startsWith('h-'));
          if (!key) return;
          nodes[key.slice(2)] = a;
          a.classList.add('is-3d');
        });
        heroApi.setHotspots(nodes, heroApi._model.userData.hotspots || []);
      }
    }
  }

  if (sysCanvas) sysApi = mountSystems(sysCanvas);

  window.NASystems3D = {
    setSystem(i) { if (sysApi) sysApi.show(i); }
  };

  // pointer depth already in engine; optional subtle canvas parallax via NA
  if (NA && heroCanvas) {
    NA.onFrame((_dt, p) => {
      if (!heroApi || still) return;
      // gentle follow without fighting drag orbit
    });
  }
})();
