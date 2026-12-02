/* Fabrication-level model: one steel-and-wood joint seen as three tools would present it. Illustrative sizes. */
(() => {
  const root = document.querySelector('.mt-model');
  const canvas = document.getElementById('bim-canvas');
  if (!root || !canvas || typeof THREE === 'undefined') return;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const smooth = t => t * t * (3 - 2 * t);
  const mix = (a, b, t) => a + (b - a) * t;
  const V = (x, y, z) => new THREE.Vector3(x, y, z);

  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true }); }
  catch (error) { root.classList.add('no-3d'); return; }
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.6));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 120);
  (() => { // a painted studio for the metals to reflect
    const room = new THREE.Scene();
    room.add(new THREE.Mesh(new THREE.BoxGeometry(20, 12, 20), new THREE.MeshBasicMaterial({ color: 0x6a726c, side: THREE.BackSide })));
    [[9, 6, -6, 4.5, 6, 3.2], [12, 3, 7, 3, -4, 1.8], [8, 8, 0, 5.8, 0, 2.2], [5, 7, 9, 1, 5, 1.2]].forEach(([w, h, x, y, z, p]) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(p, p, p * 0.96), side: THREE.DoubleSide }));
      m.position.set(x, y, z); m.lookAt(0, 0, 0); room.add(m);
    });
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(room, 0.03).texture;
    pmrem.dispose();
  })();
  scene.add(new THREE.HemisphereLight(0xf4f8ff, 0x75695a, 0.6));
  const sun = new THREE.DirectionalLight(0xfff2df, 2.2);
  sun.position.set(-4, 9, 6); sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -5, right: 5, top: 6, bottom: -2, near: 1, far: 22 });
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.02;
  scene.add(sun);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), new THREE.ShadowMaterial({ opacity: 0.2 }));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
  const grid = new THREE.GridHelper(16, 32, 0x7d8f74, 0xb9c2b4); grid.position.y = 0.002;
  grid.material.transparent = true; grid.material.opacity = 0.55; scene.add(grid);

  /* ---------- materials ---------- */
  let seed = 5;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  function texture(base, draw) {
    const c = document.createElement('canvas'); c.width = c.height = 512;
    const g = c.getContext('2d'); g.fillStyle = base; g.fillRect(0, 0, 512, 512); draw(g);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = renderer.capabilities.getMaxAnisotropy();
    return t;
  }
  const grain = (base, dark, light, laminations) => texture(base, g => {
    for (let i = 0; i < 150; i++) {
      const y = rnd() * 512, phase = rnd() * 6.3;
      g.strokeStyle = rnd() > 0.45 ? dark : light; g.lineWidth = 0.5 + rnd() * 2.4; g.beginPath(); g.moveTo(0, y);
      for (let x = 32; x <= 512; x += 32) g.lineTo(x, y + Math.sin(x / 95 + phase) * 6);
      g.stroke();
    }
    if (laminations) for (let y = 4; y < 512; y += 51) { g.fillStyle = 'rgba(80,45,15,.5)'; g.fillRect(0, y, 512, 2.5); }
  });
  const std = o => new THREE.MeshStandardMaterial(o);
  const families = { wood: [], steel: [] };
  const make = (family, o) => { const m = std(o); families[family].push(m); return m; };
  const MAT = {
    glulam: make('wood', { map: grain('#d8ac6f', 'rgba(140,92,40,.28)', 'rgba(255,226,176,.34)', true), roughness: 0.62, envMapIntensity: 0.6 }),
    lumber: make('wood', { map: grain('#dfbc86', 'rgba(150,102,48,.24)', 'rgba(255,232,190,.34)'), roughness: 0.75, envMapIntensity: 0.5 }),
    steel: make('steel', { color: 0x66727c, metalness: 0.85, roughness: 0.4 }),
    plate: make('steel', { color: 0x2f373e, metalness: 0.8, roughness: 0.36 }),
    zinc: make('steel', { color: 0xdde3e7, metalness: 0.95, roughness: 0.26 })
  };

  /* ---------- the joint ---------- */
  const model = new THREE.Group(); scene.add(model);
  const mesh = (geometry, material, x = 0, y = 0, z = 0, parent = model) => {
    const m = new THREE.Mesh(geometry, MAT[material]); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; parent.add(m); return m;
  };
  function box(material, sx, sy, sz, x, y, z, parent) {
    const g = new THREE.BoxGeometry(sx, sy, sz), uv = g.attributes.uv, p = g.attributes.position, n = g.attributes.normal;
    const long = sx >= sy && sx >= sz ? 0 : sy >= sz ? 1 : 2;
    for (let i = 0; i < p.count; i++) {
      const at = [p.getX(i), p.getY(i), p.getZ(i)], face = Math.abs(n.getX(i)) > 0.5 ? 0 : Math.abs(n.getY(i)) > 0.5 ? 1 : 2;
      const axes = [0, 1, 2].filter(a => a !== face), u = axes.includes(long) ? long : axes[0], v = axes.find(a => a !== u);
      uv.setXY(i, at[u] * 0.8, at[v] * 1.6 + 0.3);
    }
    return mesh(g, material, x, y, z, parent);
  }
  const cyl = (material, r, len, x, y, z, axis, sides = 24, parent) => {
    const m = mesh(new THREE.CylinderGeometry(r, r, len, sides), material, x, y, z, parent);
    if (axis === 'x') m.rotation.z = Math.PI / 2; if (axis === 'z') m.rotation.x = Math.PI / 2;
    return m;
  };
  // a bolt along an axis: washer and hex head on one side, nut on the other
  function bolt(parent, x, y, z, axis, length, size = 1) {
    cyl('zinc', 0.017 * size, length, x, y, z, axis, 12, parent);
    [-1, 1].forEach(s => {
      const o = { x: [s, 0, 0], y: [0, s, 0], z: [0, 0, s] }[axis], d = length / 2;
      cyl('zinc', 0.043 * size, 0.008, x + o[0] * d, y + o[1] * d, z + o[2] * d, axis, 24, parent);
      cyl('zinc', 0.03 * size, 0.03 * size, x + o[0] * (d + 0.018), y + o[1] * (d + 0.018), z + o[2] * (d + 0.018), axis, 6, parent);
    });
  }
  function wideFlange(w, h, tf, tw) {
    const s = new THREE.Shape();
    [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, -h / 2 + tf], [tw / 2, -h / 2 + tf], [tw / 2, h / 2 - tf], [w / 2, h / 2 - tf], [w / 2, h / 2], [-w / 2, h / 2], [-w / 2, h / 2 - tf], [-tw / 2, h / 2 - tf], [-tw / 2, -h / 2 + tf], [-w / 2, -h / 2 + tf]]
      .forEach(([x, y], i) => i ? s.lineTo(x, y) : s.moveTo(x, y));
    return s;
  }
  const extrude = (shape, depth) => new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelSize: 0.005, bevelThickness: 0.005, bevelSegments: 2 });

  // column on its base plate
  const column = mesh(extrude(wideFlange(0.3, 0.3, 0.032, 0.022), 2.28), 'steel', 0, 0.05, 0); column.rotation.x = -Math.PI / 2;
  box('plate', 0.62, 0.05, 0.62, 0, 0.028, 0);
  [-0.23, 0.23].forEach(x => [-0.23, 0.23].forEach(z => bolt(model, x, 0.07, z, 'y', 0.04, 1.1)));
  box('plate', 0.46, 0.04, 0.42, 0, 2.352, 0);
  const capBolts = new THREE.Group(); model.add(capBolts);
  [-0.16, 0.16].forEach(x => [-0.13, 0.13].forEach(z => bolt(capBolts, x, 2.375, z, 'y', 0.085, 0.8)));
  // steel beam across the column
  const beam = mesh(extrude(wideFlange(0.24, 0.42, 0.034, 0.022), 4.2), 'steel', -2.1, 2.585, 0); beam.rotation.y = Math.PI / 2;
  [-0.2, 0.2].forEach(x => box('plate', 0.016, 0.352, 0.1, x, 2.585, 0.062));
  // nailer on the top flange, joists in hangers on the far side
  box('lumber', 4.2, 0.07, 0.24, 0, 2.835, 0);
  [-1.7, -1.13, -0.56, 0.01, 0.58, 1.15, 1.72].forEach(x => {
    box('lumber', 0.07, 0.3, 1.5, x, 2.66, -0.87);
    box('lumber', 0.07, 0.07, 0.16, x, 2.835, -0.2);
    [-0.045, 0.045].forEach(dx => box('zinc', 0.008, 0.24, 0.13, x + dx, 2.63, -0.185));
    box('zinc', 0.1, 0.008, 0.13, x, 2.505, -0.185);
    box('zinc', 0.1, 0.1, 0.008, x, 2.78, -0.118);
  });
  // glulam beam carried by a knife-plate saddle welded to the steel beam
  const saddle = new THREE.Group(); model.add(saddle);
  box('plate', 0.34, 0.46, 0.024, 0, 2.585, 0.132, saddle);
  [-0.128, 0.128].forEach(x => box('plate', 0.018, 0.34, 0.44, x, 2.56, 0.35, saddle));
  box('plate', 0.274, 0.022, 0.44, 0, 2.38, 0.35, saddle);
  [-0.145, 0.145].forEach(x => [2.46, 2.7].forEach(y => bolt(saddle, x, y, 0.132 + 0.014, 'z', 0.03, 0.85)));
  const throughBolts = new THREE.Group(); model.add(throughBolts);
  [2.48, 2.65].forEach(y => [0.27, 0.46].forEach(z => bolt(throughBolts, 0, y, z, 'x', 0.285)));
  box('glulam', 0.236, 0.44, 2.35, 0, 2.612, 1.33);
  // wood post under the far end
  box('lumber', 0.24, 2.35, 0.24, 0, 1.19, 2.37);
  box('plate', 0.3, 0.02, 0.3, 0, 2.38, 2.37); box('plate', 0.34, 0.04, 0.34, 0, 0.022, 2.37);

  /* ---------- dimension lines ---------- */
  const dims = new THREE.Group(); scene.add(dims);
  const dimMaterial = new THREE.LineBasicMaterial({ color: 0x1d6b0c, transparent: true, depthTest: false });
  function dimension(a, b, tick) {
    const points = [a, b, a.clone().sub(tick), a.clone().add(tick), b.clone().sub(tick), b.clone().add(tick)];
    const l = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(points), dimMaterial); l.renderOrder = 5; dims.add(l);
    return a.clone().add(b).multiplyScalar(0.5);
  }
  const measures = [
    ['2 350 mm', dimension(V(0.45, 2.93, 0.155), V(0.45, 2.93, 2.505), V(0.07, 0, 0))],
    ['440 mm', dimension(V(0.3, 2.392, 2.56), V(0.3, 2.832, 2.56), V(0.07, 0, 0))],
    ['236 mm', dimension(V(-0.118, 2.97, 2.54), V(0.118, 2.97, 2.54), V(0, 0.06, 0))],
    ['570 mm', dimension(V(0.01, 2.99, -1.5), V(0.58, 2.99, -1.5), V(0, 0.06, 0))]
  ];

  /* ---------- labels ---------- */
  const host = canvas.parentElement;
  const element = (cls, text) => { const el = document.createElement('b'); el.className = cls; el.textContent = text; host.appendChild(el); return el; };
  const dimLabels = measures.map(([text, at]) => ({ el: element('bim-dim', text), at }));
  const labels = [
    { el: element('bim-label', 'Member geometry'), at: V(0, 2.84, 1.35) },
    { el: element('bim-label', 'Connections'), at: V(0.15, 2.65, 0.4) },
    { el: element('bim-label', 'Dimensional information'), at: V(0.12, 1.75, 2.37) }
  ];

  /* ---------- three views ---------- */
  const VIEWS = [ // azimuth, elevation, distance, target, wood opacity, steel opacity, exploded, dimensions
    { az: 0.82, el: 0.33, far: 9.2, look: V(0, 1.75, 0.55), wood: 1, steel: 1, apart: 0, dim: 0 },
    { az: 1.05, el: 0.26, far: 4.1, look: V(0, 2.55, 0.3), wood: 0.16, steel: 1, apart: 1, dim: 0 },
    { az: 1.2, el: 0.42, far: 7.4, look: V(0, 2.45, 0.55), wood: 1, steel: 0.2, apart: 0, dim: 1 }
  ];
  let zoom = 1, drag = 0, dragTo = 0, held = null, shown = 0, progress = 0, visible = false;
  canvas.addEventListener('pointerdown', e => { held = e.clientX; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', e => { if (held === null) return; dragTo = clamp(dragTo + (e.clientX - held) * 0.007, -1.4, 1.4); held = e.clientX; });
  ['pointerup', 'pointercancel'].forEach(t => canvas.addEventListener(t, () => { held = null; }));
  const read = () => { progress = still ? 0 : clamp(-root.getBoundingClientRect().top / (root.offsetHeight - innerHeight)); };
  addEventListener('scroll', read, { passive: true });
  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
    zoom = Math.max(1, 1.25 / camera.aspect);
  }
  new ResizeObserver(resize).observe(canvas);
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; }, { threshold: 0.02 }).observe(root);

  const tmp = V(0, 0, 0), look = V(0, 0, 0);
  function fade(list, opacity) {
    list.forEach(m => { const solid = opacity > 0.98; if (m.transparent === solid) { m.transparent = !solid; m.needsUpdate = true; } m.opacity = opacity; m.depthWrite = opacity > 0.5; });
  }
  function frame(now) {
    requestAnimationFrame(frame);
    if (!visible) return;
    shown += (progress - shown) * (still ? 1 : 0.055);
    const m = clamp(shown) * VIEWS.length, index = Math.min(VIEWS.length - 1, Math.floor(m)), local = clamp(m - index);
    const a = VIEWS[Math.max(0, index - 1)], b = VIEWS[index], t = index ? smooth(clamp(local / 0.4)) : 1;
    const val = k => mix(a[k], b[k], t);
    fade(families.wood, val('wood')); fade(families.steel, val('steel'));
    const apart = val('apart') * smooth(clamp((local - 0.2) / 0.4));
    // the joint comes apart along the direction each bolt is installed
    capBolts.position.y = apart * 0.2; saddle.position.z = apart * 0.16; throughBolts.position.x = apart * 0.34;
    dims.visible = val('dim') > 0.05; dimMaterial.opacity = val('dim');
    look.copy(a.look).lerp(b.look, t);
    const az = val('az') + (local - 0.5) * 0.34 + drag + (still ? 0 : Math.sin((now || 0) * 0.0003) * 0.03), el = val('el'), far = val('far') * zoom;
    drag += (dragTo - drag) * 0.12;
    camera.position.set(look.x + Math.sin(az) * Math.cos(el) * far, look.y + Math.sin(el) * far, look.z + Math.cos(az) * Math.cos(el) * far);
    camera.lookAt(look);
    renderer.render(scene, camera);
    const w = canvas.clientWidth, h = canvas.clientHeight;
    const pin = (item, on) => {
      item.el.classList.toggle('on', on);
      if (!on) return;
      tmp.copy(item.at).project(camera);
      const x = clamp((tmp.x + 1) / 2 * w, 8, w - 8), y = clamp((1 - tmp.y) / 2 * h, 40, h - 12);
      item.el.classList.toggle('flip', x + item.el.offsetWidth + 40 > w);
      item.el.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`;
    };
    labels.forEach((item, i) => pin(item, i === index && local > 0.28));
    dimLabels.forEach(item => pin(item, index === 2 && local > 0.2));
  }
  read(); shown = progress; resize(); requestAnimationFrame(frame);
})();
