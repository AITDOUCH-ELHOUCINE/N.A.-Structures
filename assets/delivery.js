/* Delivery in sequence: numbered components leave the truck one by one and take their place in the frame. */
(() => {
  const root = document.querySelector('.dlv');
  const canvas = document.getElementById('dlv-canvas');
  if (!root || !canvas || typeof THREE === 'undefined') return;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const smooth = t => t * t * (3 - 2 * t);
  const mix = (a, b, t) => a + (b - a) * t;

  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true }); }
  catch (error) { root.classList.add('no-3d'); return; }
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, 1, 0.5, 300);
  scene.add(new THREE.HemisphereLight(0xeaf5ff, 0x39492f, 2.1));
  const sun = new THREE.DirectionalLight(0xfff0d8, 2.8);
  sun.position.set(-12, 24, 16); sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -20, right: 20, top: 20, bottom: -20, near: 1, far: 70 });
  sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.03;
  scene.add(sun);

  const BOX = new THREE.BoxGeometry(1, 1, 1), EDGES = new THREE.EdgesGeometry(BOX);
  const paint = (color, extra) => new THREE.MeshStandardMaterial(Object.assign({ color, roughness: 0.7, metalness: 0.12 }, extra));
  const M = {
    ground: paint(0x16201a, { roughness: 1 }), deck: paint(0xc89c60), wood: paint(0xdfae6c), sheath: paint(0xb98d52),
    wrap: paint(0x4f9a46), steel: paint(0x8fa6b8, { metalness: 0.55, roughness: 0.4 }), dark: paint(0x20282b, { metalness: 0.4 }),
    cab: paint(0x94c953), crane: paint(0xe8b93c, { metalness: 0.3 }), rubber: paint(0x111416, { roughness: 1 }), concrete: paint(0x8c9188, { roughness: 1 })
  };
  const line = new THREE.LineBasicMaterial({ color: 0x0c120c, transparent: true, opacity: 0.45 });
  function box(parent, material, sx, sy, sz, x, y, z, edges) {
    const m = new THREE.Mesh(BOX, material);
    m.scale.set(sx, sy, sz); m.position.set(x, y, z);
    m.castShadow = m.receiveShadow = true;
    if (edges !== false) m.add(new THREE.LineSegments(EDGES, line));
    parent.add(m);
    return m;
  }

  // ground, slab and deck of the building being assembled
  box(scene, M.ground, 44, 0.2, 26, 0, -0.1, 0, false);
  const grid = new THREE.GridHelper(44, 44, 0x35512a, 0x22331f); grid.position.y = 0.02; scene.add(grid);
  box(scene, M.concrete, 9.4, 0.4, 6.4, 5, 0.2, 0);
  box(scene, M.deck, 9, 0.12, 6, 5, 0.46, 0);

  /* six components, in the order they are lifted */
  const parts = [];
  function component(build, size, to, turn) {
    const group = new THREE.Group();
    build(group, size);
    scene.add(group);
    // where the component ends up, and the outline that waits for it
    const ghost = new THREE.LineSegments(EDGES, new THREE.LineDashedMaterial({ color: 0x94c953, dashSize: 0.06, gapSize: 0.045, transparent: true, opacity: 0.75 }));
    ghost.scale.set(size[0], size[1], size[2]); ghost.position.set(to[0], to[1], to[2]); ghost.rotation.y = turn; ghost.computeLineDistances();
    scene.add(ghost);
    parts.push({ group, size, to: new THREE.Vector3(...to), turn, ghost });
  }
  const wall = (g, [w, h, d]) => {
    box(g, M.wood, w, 0.12, d, 0, -h / 2 + 0.06, 0); box(g, M.wood, w, 0.12, d, 0, h / 2 - 0.06, 0);
    for (let i = 0; i <= 8; i++) box(g, M.wood, 0.08, h - 0.2, d * 0.8, -w / 2 + 0.05 + i * (w - 0.1) / 8, 0, 0);
    box(g, M.wrap, w * 0.42, h - 0.06, 0.05, -w * 0.28, 0, d / 2); box(g, M.wrap, w * 0.28, h - 0.06, 0.05, w * 0.35, 0, d / 2);
  };
  const beam = (g, [w, h, d]) => { box(g, M.steel, w, 0.07, d, 0, h / 2 - 0.035, 0); box(g, M.steel, w, 0.07, d, 0, -h / 2 + 0.035, 0); box(g, M.steel, w, h - 0.1, 0.07, 0, 0, 0); };
  const floor = (g, [w, h, d]) => {
    for (let i = 0; i <= 12; i++) { const x = -w / 2 + 0.05 + i * (w - 0.1) / 12; box(g, M.wood, 0.08, 0.07, d, x, h / 2 - 0.04, 0, false); box(g, M.wood, 0.08, 0.07, d, x, -h / 2 + 0.04, 0, false); for (let k = 0; k < 7; k++) box(g, M.wood, 0.05, h - 0.08, 0.05, x, 0, -d / 2 + 0.35 + k * (d - 0.7) / 6, false).rotation.x = (k % 2 ? 1 : -1) * 0.7; }
    [-d / 2, d / 2].forEach(z => box(g, M.wood, w, h, 0.08, 0, 0, z));
  };
  const H = 2.9, base = 0.52;
  component(wall, [8.8, H, 0.28], [5, base + H / 2, -2.75], 0);
  component(wall, [5.2, H, 0.28], [0.75, base + H / 2, 0], Math.PI / 2);
  component(wall, [5.2, H, 0.28], [9.25, base + H / 2, 0], Math.PI / 2);
  component(beam, [8.8, 0.46, 0.34], [5, base + H - 0.24, 2.7], 0);
  component(floor, [8.8, 0.46, 5.7], [5, base + H + 0.25, 0], 0);
  component(wall, [8.8, 1.5, 0.28], [5, base + H + 1.24, -2.75], 0);
  // posts carry the beam
  [0.9, 5, 9.1].forEach(x => box(scene, M.steel, 0.2, H - 0.45, 0.2, x, base + (H - 0.45) / 2, 2.7));

  /* flatbed truck, loaded so that the first component lies on top */
  const truck = new THREE.Group(); truck.position.set(-9.2, 0, 1.4); scene.add(truck);
  box(truck, M.dark, 10, 0.3, 3.4, 0, 1.05, 0);
  box(truck, M.cab, 2.3, 2.3, 3.2, -6.4, 1.85, 0); box(truck, M.dark, 0.06, 0.9, 2.7, -7.58, 2.35, 0);
  [-6.4, -3.4, 1.8, 3.6].forEach(x => [-1.55, 1.55].forEach(z => { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.45, 22), M.rubber); w.rotation.x = Math.PI / 2; w.position.set(x, 0.62, z); w.castShadow = true; truck.add(w); }));
  let level = 1.2;
  for (let i = parts.length - 1; i >= 0; i--) {
    const p = parts[i], flat = p.size[1] > 0.6; // walls travel lying down
    const thickness = flat ? p.size[2] + 0.1 : p.size[1];
    p.from = new THREE.Vector3(-9.2 + (p.size[0] > 6 ? 0 : -0.6), level + thickness / 2 + 0.02, 1.4);
    p.fromRot = new THREE.Euler(flat ? -Math.PI / 2 : 0, 0, 0);
    p.toRot = new THREE.Euler(0, p.turn, 0);
    // lying panels are narrower than the load bed when their height runs across it
    p.fromScale = p.size[0] > 8 ? 0.98 : 1;
    if (i === 4) p.fromScale = 0.62;
    level += thickness * (i === 4 ? 0.62 : 1) + 0.04;
  }

  /* crane: mast, jib, trolley, cable and hook */
  const HIGH = 11.5, mast = new THREE.Vector3(-1.6, 0, -6.4);
  for (let y = 0; y < HIGH; y += 1) {
    [-0.4, 0.4].forEach(dx => [-0.4, 0.4].forEach(dz => box(scene, M.crane, 0.1, 1, 0.1, mast.x + dx, y + 0.5, mast.z + dz, false)));
    box(scene, M.crane, 1.0, 0.06, 0.06, mast.x, y + 0.5, mast.z + 0.4, false).rotation.z = (y % 2 ? 1 : -1) * 0.7;
    box(scene, M.crane, 0.06, 0.06, 1.0, mast.x + 0.4, y + 0.5, mast.z, false).rotation.x = (y % 2 ? 1 : -1) * 0.7;
  }
  const jib = new THREE.Group(); jib.position.set(mast.x, HIGH, mast.z); scene.add(jib);
  box(jib, M.crane, 16, 0.28, 0.4, 5.6, 0.15, 0); box(jib, M.concrete, 1.6, 0.9, 0.9, -2.6, 0, 0); box(jib, M.cab, 1.1, 1, 1.1, 0, -0.5, 0.3);
  const trolley = box(jib, M.dark, 0.6, 0.25, 0.55, 6, -0.1, 0);
  const cable = box(scene, M.dark, 0.04, 1, 0.04, 0, 0, 0, false);
  const hook = box(scene, M.crane, 0.3, 0.24, 0.3, 0, 0, 0);

  /* tags */
  const tagBox = root.querySelector('.dlv-tags');
  const tags = parts.map((_, i) => { const t = document.createElement('b'); t.textContent = '0' + (i + 1); tagBox.appendChild(t); return t; });
  const dots = [...root.querySelectorAll('.dlv-seq li')];

  /* ---------- scroll ---------- */
  let progress = 0, shown = 0, visible = false;
  const read = () => { if (!still) progress = clamp(-root.getBoundingClientRect().top / (root.offsetHeight - innerHeight)); };
  addEventListener('scroll', read, { passive: true });
  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    if (w >= 900) camera.setViewOffset(w, h, -w * 0.18, -h * 0.05, w, h); else camera.setViewOffset(w, h, 0, h * 0.17, w, h);
    camera.updateProjectionMatrix();
  }
  new ResizeObserver(resize).observe(canvas);
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; }, { threshold: 0.02 }).observe(root);

  const at = new THREE.Vector3(), tmp = new THREE.Vector3(), rest = new THREE.Vector3(-9.2, 8, 1.4);
  const qa = new THREE.Quaternion(), qb = new THREE.Quaternion();
  function frame() {
    requestAnimationFrame(frame);
    if (!visible) return;
    shown += (progress - shown) * (still ? 1 : 0.09);
    const position = clamp((shown - 0.04) / 0.9) * parts.length;
    at.copy(rest);
    let lifting = -1, hold = 0;
    parts.forEach((p, i) => {
      const t = clamp(position - i);
      // up from the truck, across, then down into place
      const up = smooth(clamp(t / 0.3)), across = smooth(clamp((t - 0.25) / 0.45)), down = smooth(clamp((t - 0.68) / 0.32));
      const high = Math.max(p.to.y, 5.6) + 1.4;
      p.group.position.set(mix(p.from.x, p.to.x, across), mix(mix(p.from.y, high, up), p.to.y, down), mix(p.from.z, p.to.z, across));
      qa.setFromEuler(p.fromRot); qb.setFromEuler(p.toRot);
      p.group.quaternion.slerpQuaternions(qa, qb, across);
      p.group.scale.setScalar(mix(p.fromScale, 1, across));
      p.ghost.visible = t < 0.98;
      if (t > 0 && t < 1) { lifting = i; hold = t; at.set(p.group.position.x, p.group.position.y + mix(0.2, p.size[1] / 2 + 0.3, across), p.group.position.z); }
      const done = t >= 0.99;
      tags[i].className = done ? 'done' : t > 0 ? 'now' : '';
      if (dots[i]) dots[i].className = tags[i].className;
    });
    if (lifting < 0) { const next = parts[Math.min(parts.length - 1, Math.floor(position))]; at.set(next.from.x, 8, next.from.z); if (position >= parts.length) at.set(2, 8.6, 0); }
    // the jib turns to the load and the trolley runs out to it
    const dx = at.x - mast.x, dz = at.z - mast.z;
    jib.rotation.y = Math.atan2(-dz, dx); trolley.position.x = Math.hypot(dx, dz);
    const length = Math.max(0.2, HIGH - 0.2 - at.y);
    cable.scale.y = length; cable.position.set(at.x, at.y + length / 2, at.z); hook.position.copy(at);

    const narrow = Math.max(1, 1.2 / camera.aspect), turn = 0.36 - shown * 0.62;
    camera.position.set(-1.2 + Math.sin(turn) * 31 * narrow, 14.5 * narrow, Math.cos(turn) * 31 * narrow);
    camera.lookAt(-1.4, 3.4, 0);
    renderer.render(scene, camera);
    const cw = canvas.clientWidth, ch = canvas.clientHeight;
    parts.forEach((p, i) => {
      tmp.copy(p.group.position); tmp.y += position - i >= 1 ? 0 : 0.25; tmp.project(camera);
      tags[i].style.transform = `translate(${((tmp.x + 1) / 2 * cw).toFixed(1)}px,${((1 - tmp.y) / 2 * ch).toFixed(1)}px)`;
      // on the truck only the next component is numbered, so the tags do not pile up
      tags[i].hidden = position <= i && i > Math.floor(position);
    });
    root.style.setProperty('--done', clamp(shown).toFixed(3));
  }
  if (still) progress = 1; else read();
  resize(); requestAnimationFrame(frame);
})();
