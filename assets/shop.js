/* The production line: engineering, steel fabrication, wood production and quality control under one roof. */
(() => {
  const root = document.querySelector('.pk-shop');
  const canvas = document.getElementById('shop-canvas');
  if (!root || !canvas || typeof THREE === 'undefined') return;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const smooth = t => t * t * (3 - 2 * t);
  const mix = (a, b, t) => a + (b - a) * t;
  const V = (x, y, z) => new THREE.Vector3(x, y, z);

  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true }); }
  catch (error) { root.classList.add('no-3d'); return; }
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); root.classList.add('no-3d'); });
  canvas.addEventListener('webglcontextrestored', () => root.classList.remove('no-3d'));
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.25));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x151b16);
  scene.fog = new THREE.Fog(0x151b16, 26, 62);
  const camera = new THREE.PerspectiveCamera(34, 1, 0.3, 160);

  (() => {
    const room = new THREE.Scene();
    room.add(new THREE.Mesh(new THREE.BoxGeometry(20, 12, 20), new THREE.MeshBasicMaterial({ color: 0x5c6259, side: THREE.BackSide })));
    [[3, 10, -5, 5.5, 0, 3.4], [3, 10, 5, 5.5, 0, 2.8], [10, 4, 0, 2, -9, 1.6]].forEach(([w, h, x, y, z, p]) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(p, p, p * 0.97), side: THREE.DoubleSide }));
      m.position.set(x, y, z); m.lookAt(0, 0, 0); room.add(m);
    });
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(room, 0.03).texture;
    pmrem.dispose();
  })();
  scene.add(new THREE.HemisphereLight(0xeaf2ff, 0x4c4436, 0.75));
  const sun = new THREE.DirectionalLight(0xfff1dc, 2.1);
  sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -13, right: 13, top: 12, bottom: -9, near: 1, far: 45 });
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.025;
  scene.add(sun, sun.target);

  /* ---------- materials ---------- */
  let seed = 31;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  function texture(base, draw, rx = 1, ry = rx) {
    const c = document.createElement('canvas'); c.width = c.height = 512;
    const g = c.getContext('2d'); g.fillStyle = base; g.fillRect(0, 0, 512, 512); draw(g);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry);
    t.anisotropy = renderer.capabilities.getMaxAnisotropy();
    return t;
  }
  const grain = (base, dark, light) => texture(base, g => {
    for (let i = 0; i < 140; i++) { const y = rnd() * 512, ph = rnd() * 6.3; g.strokeStyle = rnd() > 0.45 ? dark : light; g.lineWidth = 0.5 + rnd() * 2.6; g.beginPath(); g.moveTo(0, y); for (let x = 32; x <= 512; x += 32) g.lineTo(x, y + Math.sin(x / 90 + ph) * 7); g.stroke(); }
  });
  const speckle = (base, colours, n, size, rx, ry) => texture(base, g => {
    for (let i = 0; i < n; i++) { g.save(); g.translate(rnd() * 512, rnd() * 512); g.rotate(rnd() * 3.15); g.fillStyle = colours[(rnd() * colours.length) | 0]; g.fillRect(0, 0, size * (0.4 + rnd()), size * 0.35 * (0.3 + rnd())); g.restore(); }
  }, rx, ry);
  const std = o => new THREE.MeshStandardMaterial(o);
  const MAT = {
    floor: std({ map: speckle('#8c8f88', ['#7f827b', '#999c94', '#74776f', '#a5a79f'], 5200, 8, 22, 9), roughness: 0.55, metalness: 0.08 }),
    lumber: std({ map: grain('#dcb47c', 'rgba(146,98,45,.28)', 'rgba(255,229,184,.34)'), roughness: 0.72 }),
    osb: std({ map: speckle('#ba9056', ['#9c733d', '#d6b072', '#7f5b2d', '#e3c48d'], 3200, 28, 1.5, 1.5), roughness: 0.88 }),
    steel: std({ map: speckle('#7b8892', ['#72808a', '#86939c', '#6a767f'], 1600, 14, 1, 1), color: 0xd5dfe6, metalness: 0.82, roughness: 0.4 }),
    structure: std({ color: 0x3f4a44, metalness: 0.6, roughness: 0.55 }),
    frame: std({ color: 0x2a3136, metalness: 0.65, roughness: 0.45 }),
    roller: std({ color: 0xcfd5d8, metalness: 0.95, roughness: 0.28 }),
    machine: std({ color: 0x4f8f2c, metalness: 0.35, roughness: 0.42 }),
    yellow: std({ color: 0xe3b23a, metalness: 0.3, roughness: 0.45 }),
    white: std({ color: 0xe9ebe6, roughness: 0.7 }),
    black: std({ color: 0x14171a, roughness: 0.5, metalness: 0.35 }),
    glass: std({ color: 0xbfe3ec, transparent: true, opacity: 0.18, roughness: 0.05, metalness: 0.3, depthWrite: false }),
    lamp: new THREE.MeshBasicMaterial({ color: 0xfff6dd }),
    line: new THREE.MeshBasicMaterial({ color: 0xe9bb2e }),
    laser: new THREE.MeshBasicMaterial({ color: 0x8dff4a, transparent: true, opacity: 0.35, side: THREE.DoubleSide, depthWrite: false }),
    ok: new THREE.MeshBasicMaterial({ color: 0x8be04a })
  };
  const geometries = new Map();
  function geometry(sx, sy, sz) {
    const key = [sx, sy, sz].map(n => n.toFixed(3)).join();
    if (!geometries.has(key)) {
      const g = new THREE.BoxGeometry(sx, sy, sz), uv = g.attributes.uv, p = g.attributes.position, n = g.attributes.normal;
      const long = sx >= sy && sx >= sz ? 0 : sy >= sz ? 1 : 2;
      for (let i = 0; i < p.count; i++) {
        const at = [p.getX(i), p.getY(i), p.getZ(i)], face = Math.abs(n.getX(i)) > 0.5 ? 0 : Math.abs(n.getY(i)) > 0.5 ? 1 : 2;
        const axes = [0, 1, 2].filter(a => a !== face), u = axes.includes(long) ? long : axes[0], v = axes.find(a => a !== u);
        uv.setXY(i, at[u] * 0.55 + (sx + sz) * 0.37, at[v] * 1.1 + sy * 0.21);
      }
      geometries.set(key, g);
    }
    return geometries.get(key);
  }
  function mesh(parent, g, material, x = 0, y = 0, z = 0, shadow = true) {
    const m = new THREE.Mesh(g, MAT[material] || material); m.position.set(x, y, z); m.castShadow = shadow; m.receiveShadow = shadow; parent.add(m); return m;
  }
  const box = (parent, material, sx, sy, sz, x, y, z, shadow) => mesh(parent, geometry(sx, sy, sz), material, x, y, z, shadow);
  const cyl = (parent, material, r, len, x, y, z, axis, sides = 20) => { const m = mesh(parent, new THREE.CylinderGeometry(r, r, len, sides), material, x, y, z); if (axis === 'x') m.rotation.z = Math.PI / 2; if (axis === 'z') m.rotation.x = Math.PI / 2; return m; };
  const section = (w, h, tf, tw) => { const s = new THREE.Shape(); [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, -h / 2 + tf], [tw / 2, -h / 2 + tf], [tw / 2, h / 2 - tf], [w / 2, h / 2 - tf], [w / 2, h / 2], [-w / 2, h / 2], [-w / 2, h / 2 - tf], [-tw / 2, h / 2 - tf], [-tw / 2, -h / 2 + tf], [-w / 2, -h / 2 + tf]].forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y))); return s; };
  function girder(parent, material, w, h, length, x, y, z) {
    const m = mesh(parent, new THREE.ExtrudeGeometry(section(w, h, h * 0.11, w * 0.1), { depth: length, bevelEnabled: false }), material, x - length / 2, y, z);
    m.rotation.y = Math.PI / 2; return m;
  }

  /* ---------- the building ---------- */
  const floor = mesh(scene, new THREE.PlaneGeometry(90, 36), 'floor', 6, 0, 0); floor.rotation.x = -Math.PI / 2; floor.castShadow = false;
  [-2.6, 2.6].forEach(z => box(scene, 'line', 52, 0.012, 0.12, 6, 0.008, z, false));
  [-14, -6, 2, 10, 18, 26, 34].forEach(x => {
    [-7.5, 8].forEach(z => { const c = mesh(scene, new THREE.ExtrudeGeometry(section(0.45, 0.45, 0.07, 0.05), { depth: 8, bevelEnabled: false }), 'structure', x, 0, z); c.rotation.x = -Math.PI / 2; box(scene, 'yellow', 0.7, 1.0, 0.7, x, 0.5, z); });
    const rafter = girder(scene, 'structure', 0.3, 0.5, 15.5, x, 7.9, 0.25); rafter.rotation.y = 0; rafter.position.set(x, 7.9, -7.5);
    for (let z = -5; z <= 5; z += 5) { box(scene, 'black', 0.04, 1.1, 0.04, x + 4, 6.75, z, false); cyl(scene, 'black', 0.42, 0.18, x + 4, 6.2, z, 'y'); cyl(scene, 'lamp', 0.34, 0.03, x + 4, 6.1, z, 'y'); }
  });
  [-7.5, 8].forEach(z => girder(scene, 'structure', 0.25, 0.4, 52, 10, 7.55, z));
  box(scene, std({ color: 0x273027, roughness: 0.95 }), 56, 8.5, 0.2, 10, 4.2, -9.4);
  for (let x = -13; x < 36; x += 4) box(scene, std({ color: 0x9db7b4, emissive: 0x56706c, roughness: 0.3 }), 2.6, 1.4, 0.06, x, 5.2, -9.28, false);

  /* ---------- engineering: a glazed bay with screens showing the real model and drawing ---------- */
  const loader = new THREE.TextureLoader();
  const screen = (src, w, h, x, y, z, turn) => {
    const map = loader.load(src); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
    const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = turn; scene.add(g);
    box(g, 'black', w + 0.08, h + 0.08, 0.07, 0, 0, 0);
    mesh(g, new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map, toneMapped: false }), 0, 0, 0.04, false);
    box(g, 'black', 0.07, 0.3, 0.07, 0, -h / 2 - 0.18, -0.02); box(g, 'black', 0.5, 0.03, 0.28, 0, -h / 2 - 0.33, 0);
  };
  const EX = -8;
  [[-1.55, 0], [1.55, 0]].forEach(([dx], i) => {
    box(scene, 'white', 2.6, 0.08, 1.2, EX + dx, 0.92, 0.15);
    [-1.2, 1.2].forEach(lx => [-0.5, 0.5].forEach(lz => box(scene, 'frame', 0.08, 0.9, 0.08, EX + dx + lx, 0.45, 0.15 + lz)));
    box(scene, 'black', 0.95, 0.04, 0.32, EX + dx - 0.2, 0.98, 0.45);
    cyl(scene, 'black', 0.06, 0.55, EX + dx, 0.32, 1.35, 'y'); box(scene, 'machine', 0.62, 0.1, 0.6, EX + dx, 0.62, 1.35); box(scene, 'machine', 0.6, 0.75, 0.09, EX + dx, 1.08, 1.66);
    screen(i ? 'assets/1ee8a7a33f41.webp' : 'assets/fa41406c450f.jpg', 1.9, 1.2, EX + dx, 1.95, -0.15, i ? -0.12 : 0.12);
  });
  screen('assets/0caa11ce2e63.webp', 3.4, 2.0, EX, 3.7, -2.3, 0);
  [-3.3, 3.3].forEach(dx => { box(scene, 'frame', 0.1, 3.2, 0.1, EX + dx, 1.6, -2.4); box(scene, 'frame', 0.1, 3.2, 0.1, EX + dx, 1.6, 2.2); box(scene, 'glass', 0.04, 3.0, 4.5, EX + dx, 1.6, -0.1, false); });
  box(scene, 'frame', 6.7, 0.1, 0.1, EX, 3.18, 2.2);

  /* ---------- roller conveyor ---------- */
  const rollers = [];
  const rollerGeometry = new THREE.CylinderGeometry(0.09, 0.09, 1.9, 18);
  rollerGeometry.rotateX(Math.PI / 2);
  for (let x = -3.6; x <= 27; x += 0.46) rollers.push(mesh(scene, rollerGeometry, 'roller', x, 0.72, 0));
  [-1.05, 1.05].forEach(z => { box(scene, 'machine', 31, 0.2, 0.12, 11.7, 0.66, z); for (let x = -3.4; x <= 27; x += 2.2) box(scene, 'frame', 0.12, 0.62, 0.12, x, 0.31, z); });

  /* components travelling down the line: steel beams and framed wall panels */
  function beamPiece() {
    const g = new THREE.Group(); girder(g, 'steel', 0.5, 0.5, 3.1, 0, 1.07, 0);
    [-1.55, 1.55].forEach(x => { box(g, 'frame', 0.05, 0.62, 0.62, x, 1.07, 0); [-0.2, 0.2].forEach(y => [-0.2, 0.2].forEach(z => cyl(g, 'roller', 0.035, 0.08, x, 1.07 + y, z, 'x', 6))); });
    return g;
  }
  function panelPiece() {
    const g = new THREE.Group();
    [-0.8, 0.8].forEach(z => box(g, 'lumber', 3.1, 0.14, 0.08, 0, 0.89, z));
    for (let i = 0; i <= 7; i++) box(g, 'lumber', 0.07, 0.14, 1.52, -1.515 + i * 0.433, 0.89, 0);
    box(g, 'osb', 1.5, 0.03, 1.68, -0.8, 0.975, 0); box(g, 'lumber', 0.9, 0.12, 0.09, 0.65, 0.9, 0.18);
    return g;
  }
  const tags = [];
  const items = Array.from({ length: 8 }, (_, i) => {
    const g = i % 2 ? panelPiece() : beamPiece(); scene.add(g);
    const tag = mesh(g, new THREE.CircleGeometry(0.16, 24), 'ok', 0.9, i % 2 ? 1.02 : 1.345, 0.12, false); tag.rotation.x = -Math.PI / 2; tags.push(tag);
    return { g, at: -2 + i * 3.8 };
  });
  const FROM = -1.9, SPAN = 30.4;

  /* ---------- steel fabrication: drill gantry, welding arm and sparks, stock rack ---------- */
  const SX = 3.5;
  [-1.65, 1.65].forEach(z => box(scene, 'yellow', 0.34, 2.7, 0.34, SX, 1.35, z));
  box(scene, 'yellow', 0.5, 0.42, 3.9, SX, 2.82, 0);
  const drill = new THREE.Group(); drill.position.set(SX, 2.5, 0); scene.add(drill);
  box(drill, 'machine', 0.62, 0.5, 0.62, 0, 0, 0); cyl(drill, 'frame', 0.14, 0.5, 0, -0.45, 0, 'y'); cyl(drill, 'roller', 0.05, 0.42, 0, -0.85, 0, 'y');
  const arm = new THREE.Group(); arm.position.set(SX + 2.1, 0, -1.9); scene.add(arm);
  cyl(arm, 'frame', 0.38, 0.5, 0, 0.25, 0, 'y');
  const upper = new THREE.Group(); upper.position.y = 0.55; arm.add(upper);
  box(upper, 'yellow', 0.26, 1.5, 0.26, 0, 0.7, 0);
  const fore = new THREE.Group(); fore.position.y = 1.45; upper.add(fore);
  box(fore, 'yellow', 0.22, 0.22, 1.75, 0, 0, 0.85); box(fore, 'frame', 0.09, 0.62, 0.09, 0, -0.3, 1.68);
  cyl(arm, 'black', 0.2, 0.34, 0, 2.0, 0, 'x');
  const sparkCount = 150, sparkPositions = new Float32Array(sparkCount * 3), sparks = [];
  const sparkGeometry = new THREE.BufferGeometry(); sparkGeometry.setAttribute('position', new THREE.BufferAttribute(sparkPositions, 3));
  const sparkPoints = new THREE.Points(sparkGeometry, new THREE.PointsMaterial({ color: 0xffb347, size: 0.075, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  sparkPoints.frustumCulled = false; scene.add(sparkPoints);
  const arcLight = new THREE.PointLight(0xffc27a, 0, 7, 2); scene.add(arcLight);
  const flash = mesh(scene, new THREE.SphereGeometry(0.09, 16, 12), new THREE.MeshBasicMaterial({ color: 0xfff1c9 }), SX + 2.1, 1.38, -0.2, false);
  for (let i = 0; i < sparkCount; i++) sparks.push({ life: Math.random(), v: V(0, 0, 0), p: V(0, -5, 0) });
  for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) girder(scene, 'steel', 0.34, 0.34, 4.2 - r * 0.2, SX + 0.2, 0.35 + r * 0.42, -5.6 + c * 0.55);
  [-1.9, 2.3].forEach(dx => box(scene, 'frame', 0.2, 0.18, 2.4, SX + dx, 0.09, -4.8));

  /* ---------- wood production: nailing bridge over the line, saw and lumber stacks ---------- */
  const WX = 12.5;
  const bridge = new THREE.Group(); scene.add(bridge);
  [-1.5, 1.5].forEach(z => { box(bridge, 'machine', 0.3, 1.5, 0.3, 0, 0.95, z); box(bridge, 'black', 0.55, 0.14, 0.5, 0, 0.14, z); });
  box(bridge, 'machine', 0.55, 0.36, 3.3, 0, 1.82, 0);
  const head = new THREE.Group(); head.position.y = 1.55; bridge.add(head);
  box(head, 'white', 0.5, 0.34, 0.42, 0, 0, 0); box(head, 'black', 0.12, 0.4, 0.12, 0, -0.32, 0); cyl(head, 'roller', 0.03, 0.2, 0, -0.55, 0, 'y');
  [-0.5, 3.6].forEach((dx, k) => [0, 1, 2, 3].forEach(r => { for (let c = 0; c < 7; c++) box(scene, 'lumber', 3.3, 0.14, 0.27, WX + dx - 1.2 + (rnd() - 0.5) * 0.05, 0.26 + r * 0.16, -6 + c * 0.3 + k * 0.1); }));
  box(scene, 'frame', 2.2, 0.8, 1.1, WX + 3.2, 0.4, -3.1); box(scene, 'machine', 2.3, 0.1, 1.2, WX + 3.2, 0.86, -3.1);
  const blade = new THREE.Group(); blade.position.set(WX + 3.2, 1.05, -3.1); scene.add(blade);
  cyl(blade, 'roller', 0.4, 0.025, 0, 0, 0, 'z', 40); for (let i = 0; i < 20; i++) { const t = box(blade, 'roller', 0.07, 0.07, 0.03, Math.cos(i / 20 * 6.283) * 0.41, Math.sin(i / 20 * 6.283) * 0.41, 0); t.rotation.z = i / 20 * 6.283; }
  box(scene, 'yellow', 0.95, 0.16, 0.12, WX + 3.2, 1.55, -3.1); box(scene, 'yellow', 0.12, 0.7, 0.12, WX + 3.65, 1.2, -3.1);

  /* ---------- quality control: a scanning gate that approves each component ---------- */
  const QX = 21.5;
  [-1.6, 1.6].forEach(z => box(scene, 'white', 0.5, 2.9, 0.34, QX, 1.45, z));
  box(scene, 'white', 0.6, 0.4, 3.55, QX, 3.0, 0);
  [-1.41, 1.41].forEach(z => box(scene, 'ok', 0.08, 2.4, 0.03, QX, 1.45, z, false));
  const laser = mesh(scene, new THREE.PlaneGeometry(0.035, 2.8), 'laser', QX, 1.7, 0, false); laser.rotation.x = Math.PI / 2;
  const fan = mesh(scene, new THREE.PlaneGeometry(2.7, 1.9), new THREE.MeshBasicMaterial({ color: 0x8dff4a, transparent: true, opacity: 0.1, side: THREE.DoubleSide, depthWrite: false }), QX, 1.85, 0, false); fan.rotation.y = Math.PI / 2;

  /* ---------- camera and loop ---------- */
  const VIEWS = [
    { look: V(EX + 0.4, 1.7, -0.4), az: 0.34, el: 0.24, far: 11 },
    { look: V(SX + 0.9, 1.3, -0.8), az: 0.5, el: 0.33, far: 11.5 },
    { look: V(WX + 0.9, 1.1, -0.8), az: 0.62, el: 0.42, far: 11.5 },
    { look: V(QX - 0.3, 1.3, 0), az: -0.72, el: 0.3, far: 10 }
  ];
  const list = [...root.querySelectorAll('.pk-stages li')], buttons = list.map(li => li.querySelector('button'));
  let progress = 0, shown = 0, visible = false, drag = 0, dragTo = 0, held = null, current = -1;
  const span = () => root.offsetHeight - innerHeight;
  const read = () => { progress = still ? progress : clamp(-root.getBoundingClientRect().top / span()); };
  addEventListener('scroll', read, { passive: true });
  buttons.forEach((b, i) => b.addEventListener('click', () => {
    if (still) { progress = (i + 0.5) / VIEWS.length; return; }
    scrollTo({ top: root.getBoundingClientRect().top + scrollY + span() * (i + 0.55) / VIEWS.length, behavior: 'smooth' });
  }));
  canvas.addEventListener('pointerdown', e => { held = e.clientX; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', e => { if (held === null) return; dragTo = clamp(dragTo + (e.clientX - held) * 0.005, -0.7, 0.7); held = e.clientX; });
  ['pointerup', 'pointercancel'].forEach(t => canvas.addEventListener(t, () => { held = null; }));
  let narrow = 1;
  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false); camera.aspect = w / h;
    if (w >= 900) camera.setViewOffset(w, h, -w * 0.16, -h * 0.03, w, h); else camera.setViewOffset(w, h, 0, h * 0.17, w, h);
    camera.updateProjectionMatrix();
    narrow = Math.max(1, 1.15 / camera.aspect);
  }
  new ResizeObserver(resize).observe(canvas);
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; }, { threshold: 0.02 }).observe(root);

  const look = V(0, 0, 0), lookNow = V(0, 0, 0), orbit = { az: 0.4, el: 0.3, far: 12 };
  let first = true, clock = 0, before = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - before) / 1000 || 0.016); before = now;
    if (!visible) return;
    if (!still) clock += dt;
    shown += (progress - shown) * (still ? 1 : 0.07);
    const m = clamp(shown) * VIEWS.length, i = Math.min(VIEWS.length - 1, Math.floor(m)), local = clamp(m - i);
    if (i !== current) { current = i; dragTo = 0; list.forEach((li, k) => { li.classList.toggle('on', k === i); buttons[k].setAttribute('aria-pressed', k === i); }); }
    list[i].style.setProperty('--local', local.toFixed(3));
    const a = VIEWS[i], b = VIEWS[Math.min(VIEWS.length - 1, i + 1)], t = smooth(clamp((local - 0.68) / 0.32));
    look.copy(a.look).lerp(b.look, t);
    const k = first || still ? 1 : 0.07; first = false;
    lookNow.lerp(look, k);
    orbit.az = mix(orbit.az, mix(a.az, b.az, t) + (local - 0.5) * 0.22, k); orbit.el = mix(orbit.el, mix(a.el, b.el, t), k); orbit.far = mix(orbit.far, mix(a.far, b.far, t) * narrow, k);
    drag += (dragTo - drag) * 0.12;
    const az = orbit.az + drag;
    camera.position.set(lookNow.x + Math.sin(az) * Math.cos(orbit.el) * orbit.far, lookNow.y + Math.sin(orbit.el) * orbit.far, lookNow.z + Math.cos(az) * Math.cos(orbit.el) * orbit.far);
    camera.lookAt(lookNow);
    sun.target.position.copy(lookNow); sun.position.set(lookNow.x - 6, 14, lookNow.z + 9);

    // the line runs: components advance, and are marked once they have passed the scanner
    items.forEach((item, n) => {
      const x = FROM + ((item.at - FROM + clock * 0.85) % SPAN + SPAN) % SPAN;
      item.g.position.x = x; tags[n].visible = x > QX + 0.2;
    });
    rollers.forEach(r => { r.rotation.z = -clock * 9; });
    drill.position.z = Math.sin(clock * 1.3) * 0.7; drill.position.y = 2.5 - Math.max(0, Math.sin(clock * 2.6)) * 0.2;
    upper.rotation.z = Math.sin(clock * 0.9) * 0.05; upper.rotation.x = 0.1 + Math.sin(clock * 1.1) * 0.04; fore.rotation.x = Math.sin(clock * 1.7) * 0.03;
    bridge.position.x = WX + Math.sin(clock * 0.8) * 1.5; head.position.z = Math.sin(clock * 2.4) * 0.9; head.position.y = 1.5 - Math.abs(Math.sin(clock * 7)) * 0.07;
    blade.rotation.z = -clock * 14;
    laser.position.y = 1.7; laser.position.x = QX + Math.sin(clock * 2.2) * 0.5; fan.position.x = laser.position.x;
    // welding sparks fly from the tip of the arm while it works
    arm.updateMatrixWorld(true);
    const tip = V(0, -0.62, 1.68).applyMatrix4(fore.matrixWorld);
    const welding = Math.sin(clock * 1.6) > -0.45 && !still;
    flash.position.copy(tip); flash.visible = welding; flash.scale.setScalar(0.7 + Math.random() * 0.8);
    arcLight.position.copy(tip); arcLight.intensity = welding ? 5 + Math.random() * 9 : 0;
    sparks.forEach((s, n) => {
      s.life -= dt * 1.8;
      if (s.life <= 0) { if (welding) { s.life = 0.3 + Math.random() * 0.7; s.p.copy(tip); s.v.set((Math.random() - 0.5) * 3.6, Math.random() * 2.4, (Math.random() - 0.3) * 2.6); } else s.p.set(0, -9, 0); }
      else { s.v.y -= 9 * dt; s.p.addScaledVector(s.v, dt); }
      sparkPositions.set([s.p.x, s.p.y, s.p.z], n * 3);
    });
    sparkGeometry.attributes.position.needsUpdate = true;
    renderer.render(scene, camera);
  }
  if (still) progress = 0.375; else read();
  resize(); requestAnimationFrame(frame);
})();
