/* The structural package as a physical model: it opens into layers, and the camera visits each part. */
(() => {
  const root = document.querySelector('.pk-package');
  const canvas = document.getElementById('pk-canvas');
  if (!root || !canvas || typeof THREE === 'undefined') return;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const mix = (a, b, t) => a + (b - a) * t;
  const V = (x, y, z) => new THREE.Vector3(x, y, z);

  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true }); }
  catch (error) { return; } // the flat diagram stays in place
  root.classList.add('has-3d');
  // if the graphics card resets, the flat diagram stands in until the model returns
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); root.classList.remove('has-3d'); });
  canvas.addEventListener('webglcontextrestored', () => root.classList.add('has-3d'));
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.35));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.04;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(28, 1, 0.3, 200);

  (() => { // a painted studio for metals to reflect
    const room = new THREE.Scene();
    room.add(new THREE.Mesh(new THREE.BoxGeometry(20, 12, 20), new THREE.MeshBasicMaterial({ color: 0x7a7a70, side: THREE.BackSide })));
    [[9, 6, -6, 4.5, 6, 3.2], [12, 3, 7, 3, -4, 1.8], [8, 8, 0, 5.8, 0, 2.2], [5, 7, 9, 1, 5, 1.2]].forEach(([w, h, x, y, z, p]) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(p, p, p * 0.95), side: THREE.DoubleSide }));
      m.position.set(x, y, z); m.lookAt(0, 0, 0); room.add(m);
    });
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(room, 0.03).texture;
    pmrem.dispose();
  })();
  scene.add(new THREE.HemisphereLight(0xf5f9ff, 0x8a7a62, 0.62));
  const sun = new THREE.DirectionalLight(0xfff0d8, 2.35);
  sun.position.set(-9, 20, 11); sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -14, right: 14, top: 16, bottom: -10, near: 1, far: 55 });
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.025;
  scene.add(sun);
  const floorShadow = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), new THREE.ShadowMaterial({ opacity: 0.2 }));
  floorShadow.rotation.x = -Math.PI / 2; floorShadow.position.y = -0.32; floorShadow.receiveShadow = true; scene.add(floorShadow);

  /* ---------- materials ---------- */
  let seed = 23;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  function texture(base, draw, repeat = 1) {
    const c = document.createElement('canvas'); c.width = c.height = 512;
    const g = c.getContext('2d'); g.fillStyle = base; g.fillRect(0, 0, 512, 512); draw(g);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat, repeat);
    t.anisotropy = renderer.capabilities.getMaxAnisotropy();
    return t;
  }
  const grain = (base, dark, light, laminations) => texture(base, g => {
    for (let i = 0; i < 140; i++) {
      const y = rnd() * 512, phase = rnd() * 6.3;
      g.strokeStyle = rnd() > 0.45 ? dark : light; g.lineWidth = 0.5 + rnd() * 2.6; g.beginPath(); g.moveTo(0, y);
      for (let x = 32; x <= 512; x += 32) g.lineTo(x, y + Math.sin(x / 90 + phase) * 7);
      g.stroke();
    }
    for (let i = 0; i < 4; i++) { const x = rnd() * 512, y = rnd() * 512; for (let r = 10; r > 1; r -= 2.4) { g.strokeStyle = `rgba(90,50,16,${0.2 + (10 - r) * 0.05})`; g.lineWidth = 1.5; g.beginPath(); g.ellipse(x, y, r * 2.2, r * 0.7, 0, 0, 6.3); g.stroke(); } }
    if (laminations) for (let y = 6; y < 512; y += 48) { g.fillStyle = 'rgba(84,46,14,.55)'; g.fillRect(0, y, 512, 2.5); }
  });
  const speckle = (base, colours, n, size, repeat) => texture(base, g => {
    for (let i = 0; i < n; i++) { g.save(); g.translate(rnd() * 512, rnd() * 512); g.rotate(rnd() * 3.15); g.fillStyle = colours[(rnd() * colours.length) | 0]; g.fillRect(0, 0, size * (0.4 + rnd()), size * 0.35 * (0.3 + rnd())); g.restore(); }
  }, repeat);
  const rings = texture('#d6ac72', g => { // sawn ends of boards
    for (let r = 12; r < 700; r += 17 + rnd() * 9) { g.strokeStyle = 'rgba(128,80,32,.55)'; g.lineWidth = 3 + rnd() * 3; g.beginPath(); g.arc(150, 620, r, 0, 6.3); g.stroke(); }
  });
  const std = o => new THREE.MeshStandardMaterial(o);
  const BASE = {
    lumber: std({ map: grain('#dcb47c', 'rgba(146,98,45,.28)', 'rgba(255,229,184,.34)'), roughness: 0.72, envMapIntensity: 0.55 }),
    glulam: std({ map: grain('#d2a263', 'rgba(130,82,32,.3)', 'rgba(255,220,168,.3)', true), roughness: 0.55, envMapIntensity: 0.7 }),
    rafter: std({ map: grain('#bd8049', 'rgba(92,48,14,.3)', 'rgba(255,200,140,.25)', true), roughness: 0.58, envMapIntensity: 0.6 }),
    endgrain: std({ map: rings, roughness: 0.82 }),
    sill: std({ map: grain('#9caa74', 'rgba(70,82,34,.3)', 'rgba(222,234,178,.28)'), roughness: 0.8 }),
    osb: std({ map: speckle('#ba9056', ['#9c733d', '#d6b072', '#7f5b2d', '#e3c48d', '#a8823f'], 3200, 28, 1.5), roughness: 0.88 }),
    wrap: std({ map: speckle('#3f8f45', ['#398740', '#46974c'], 500, 18, 1), roughness: 0.66 }),
    concrete: std({ map: speckle('#c2c0b8', ['#aeaca4', '#d2d0c8', '#9d9b94'], 5200, 7, 3), roughness: 0.95, envMapIntensity: 0.3 }),
    steel: std({ map: speckle('#7b8892', ['#72808a', '#86939c', '#6a767f'], 1600, 14, 1), color: 0xd5dfe6, metalness: 0.82, roughness: 0.4 }),
    plate: std({ color: 0x48535b, metalness: 0.85, roughness: 0.36 }),
    zinc: std({ color: 0xdde3e7, metalness: 0.95, roughness: 0.26 }),
    paper: std({ color: 0xfbfbf8, roughness: 0.9, envMapIntensity: 0.25 }),
    strap: std({ color: 0x2c5a24, roughness: 0.6 }),
    dark: std({ color: 0x1c2024, roughness: 0.5, metalness: 0.4 })
  };

  /* ---------- layers: each has its own copy of the materials so it can fade alone ---------- */
  const layers = [];
  function layer() {
    const l = { group: new THREE.Group(), materials: new Map(), opacity: 1 };
    l.use = name => {
      if (!l.materials.has(name)) l.materials.set(name, BASE[name] ? BASE[name].clone() : name);
      return l.materials.get(name);
    };
    scene.add(l.group); layers.push(l);
    return l;
  }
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
  function mesh(l, g, material, x = 0, y = 0, z = 0) {
    const m = new THREE.Mesh(g, Array.isArray(material) ? material.map(n => l.use(n)) : l.use(material));
    m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; l.group.add(m);
    return m;
  }
  const box = (l, material, sx, sy, sz, x, y, z) => mesh(l, geometry(sx, sy, sz), material, x, y, z);
  function between(l, material, a, b, thickX, thickZ) { // a member running from a to b
    const d = b.clone().sub(a), m = box(l, material, thickX, d.length(), thickZ, 0, 0, 0);
    m.position.copy(a).addScaledVector(d, 0.5); m.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize());
    return m;
  }
  const bolt = (l, x, y, z, r = 0.05) => { mesh(l, new THREE.CylinderGeometry(r * 1.45, r * 1.45, 0.016, 20), 'zinc', x, y + 0.008, z); mesh(l, new THREE.CylinderGeometry(r, r, r * 1.2, 6), 'zinc', x, y + 0.016 + r * 0.6, z); };

  const W = 8, D = 5.2, X = -W / 2, Z = -D / 2;

  // the slab stays put
  const base = layer();
  box(base, 'concrete', W + 0.7, 0.3, D + 0.7, 0, -0.16, 0);

  // floor trusses with metal plates, rim boards and part of the subfloor
  const floor = layer();
  for (let i = 0; i <= 13; i++) {
    const x = X + 0.08 + i * (W - 0.16) / 13;
    box(floor, 'lumber', 0.1, 0.07, D - 0.16, x, 0.045, 0); box(floor, 'lumber', 0.1, 0.07, D - 0.16, x, 0.385, 0);
    const bays = 10, step = (D - 0.3) / bays;
    for (let k = 0; k < bays; k++) {
      const z = Z + 0.15 + k * step, up = k % 2 === 0;
      between(floor, 'lumber', V(x, up ? 0.08 : 0.35, z), V(x, up ? 0.35 : 0.08, z + step), 0.065, 0.055);
      [-0.054, 0.054].forEach(dx => box(floor, 'zinc', 0.005, 0.085, 0.14, x + dx, up ? 0.37 : 0.06, z + step));
    }
  }
  [Z + 0.04, -Z - 0.04].forEach(z => box(floor, 'glulam', W, 0.42, 0.08, 0, 0.215, z));
  for (let i = 0; i < 3; i++) box(floor, 'osb', 1.28, 0.035, D * 0.62 - 0.02, X + 0.66 + i * 1.3, 0.44, Z + D * 0.31);

  // structural steel
  const steel = layer();
  const section = (w, h, tf, tw) => { const s = new THREE.Shape(); [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, -h / 2 + tf], [tw / 2, -h / 2 + tf], [tw / 2, h / 2 - tf], [w / 2, h / 2 - tf], [w / 2, h / 2], [-w / 2, h / 2], [-w / 2, h / 2 - tf], [-tw / 2, h / 2 - tf], [-tw / 2, -h / 2 + tf], [-w / 2, -h / 2 + tf]].forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y))); return s; };
  const roll = (shape, depth) => new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.006, bevelSegments: 2 });
  const postShape = roll(section(0.22, 0.22, 0.032, 0.024), 2.42);
  [X + 0.2, 0, -X - 0.2].forEach(x => [Z + 0.2, -Z - 0.2].forEach(z => {
    const c = mesh(steel, postShape, 'steel', x, 0.46, z); c.rotation.x = -Math.PI / 2;
    box(steel, 'plate', 0.42, 0.04, 0.42, x, 0.47, z); [-0.15, 0.15].forEach(dx => [-0.15, 0.15].forEach(dz => bolt(steel, x + dx, 0.49, z + dz, 0.032)));
    box(steel, 'plate', 0.34, 0.035, 0.34, x, 2.9, z);
  }));
  const beamX = roll(section(0.18, 0.3, 0.03, 0.022), W - 0.3), beamZ = roll(section(0.18, 0.3, 0.03, 0.022), D - 0.6);
  [Z + 0.2, -Z - 0.2].forEach(z => { const b = mesh(steel, beamX, 'steel', X + 0.15, 3.07, z); b.rotation.y = Math.PI / 2; });
  [X + 0.2, 0, -X - 0.2].forEach(x => {
    mesh(steel, beamZ, 'steel', x, 3.07, Z + 0.3);
    [Z + 0.34, -Z - 0.34].forEach(z => { box(steel, 'plate', 0.03, 0.24, 0.2, x + 0.1, 3.07, z); [-0.06, 0.06].forEach(dy => { const m = mesh(steel, new THREE.CylinderGeometry(0.028, 0.028, 0.04, 6), 'zinc', x + 0.13, 3.07 + dy, z); m.rotation.z = Math.PI / 2; }); });
  });

  // exterior walls and interior partitions
  const walls = layer();
  function wall(axis, at, from, to, openings, sheathe) {
    const place = (material, along, height, thick, u, y, off = 0) => (axis === 'x'
      ? box(walls, material, along, height, thick, u, y, at + off) : box(walls, material, thick, height, along, at + off, y, u));
    const len = to - from, mid = (from + to) / 2, bottom = 0.47, top = 2.78, n = Math.round(len / 0.42);
    place('sill', len, 0.07, 0.15, mid, bottom + 0.035);
    place('lumber', len, 0.06, 0.15, mid, top - 0.09); place('lumber', len, 0.06, 0.15, mid, top - 0.02);
    for (let i = 0; i <= n; i++) {
      const u = from + 0.03 + (len - 0.06) * i / n, o = openings.find(([a, b]) => u > a - 0.05 && u < b + 0.05);
      if (!o) { place('lumber', 0.055, top - bottom - 0.18, 0.14, u, (top + bottom) / 2 - 0.05); continue; }
      if (o[2] > 0.1) place('lumber', 0.055, o[2], 0.14, u, bottom + 0.07 + o[2] / 2);
      const above = top - 0.12 - (bottom + o[3] + 0.18); if (above > 0.06) place('lumber', 0.055, above, 0.14, u, bottom + o[3] + 0.18 + above / 2);
    }
    openings.forEach(([a, b, sill, head]) => {
      [a, b].forEach(u => place('lumber', 0.09, top - bottom - 0.18, 0.15, u, (top + bottom) / 2 - 0.05));
      place('glulam', b - a, 0.18, 0.17, (a + b) / 2, bottom + head + 0.09);
      if (sill > 0.1) place('lumber', b - a, 0.06, 0.16, (a + b) / 2, bottom + sill + 0.07);
    });
    if (sheathe) { // sheathing and membrane on the bays between openings
      const edges = [from, ...openings.flatMap(o => [o[0], o[1]]), to];
      for (let i = 0; i < edges.length; i += 2) {
        const a = edges[i], b = edges[i + 1];
        if (b - a < 0.2) continue;
        place('osb', b - a - 0.03, top - bottom - 0.04, 0.03, (a + b) / 2, (top + bottom) / 2, sheathe * 0.092);
        place('wrap', b - a - 0.05, (top - bottom) * 0.46, 0.008, (a + b) / 2, bottom + (top - bottom) * 0.24, sheathe * 0.112);
      }
    }
  }
  wall('x', Z, X, -X, [[-3.2, -1.7, 0.8, 1.75], [0.4, 2.8, 0.05, 1.85]], -1);
  wall('z', X, Z + 0.08, -Z - 0.08, [[-1.2, 0.8, 0.8, 1.75]], -1);
  wall('z', -X, Z + 0.08, -Z - 0.08, [[-0.9, 1.1, 0.05, 1.85]], 1);
  wall('x', -Z, X, -X, [[-3.1, -0.9, 0.05, 1.85], [0.9, 3.1, 0.05, 1.85]], 0);
  wall('z', -1.2, Z + 0.1, 0.5, [[-1.7, -0.8, 0.0, 1.7]], 0);
  wall('x', 0.5, -1.2, 1.9, [[-0.4, 0.5, 0.0, 1.7]], 0);

  // roof: curved rafters over one half, pitched trusses over the other
  const roof = layer();
  const arch = z => 3.42 + 1.15 * Math.cos(clamp(z / (D / 2 + 0.45), -1, 1) * Math.PI / 2);
  for (let i = 0; i <= 8; i++) {
    const x = X + 0.06 + i * (W / 2 - 0.12) / 8;
    for (let k = 0; k < 18; k++) {
      const z0 = Z - 0.45 + k * (D + 0.9) / 18, z1 = z0 + (D + 0.9) / 18;
      between(roof, 'rafter', V(x, arch(z0), z0 - 0.006), V(x, arch(z1), z1 + 0.006), 0.09, 0.17);
    }
  }
  for (let i = 0; i <= 8; i++) {
    const x = 0.14 + i * (W / 2 - 0.2) / 8, eave = 3.34, peak = 4.62;
    between(roof, 'lumber', V(x, eave, Z - 0.35), V(x, eave, -Z + 0.35), 0.09, 0.1);
    between(roof, 'lumber', V(x, eave, Z - 0.45), V(x, peak, 0), 0.09, 0.11);
    between(roof, 'lumber', V(x, peak, 0), V(x, eave, -Z + 0.45), 0.09, 0.11);
    const nodes = [-2.0, -1.2, -0.45, 0.45, 1.2, 2.0], high = z => eave + (peak - eave) * (1 - Math.abs(z) / (D / 2 + 0.45));
    nodes.forEach((z, k) => { between(roof, 'lumber', V(x, eave, z), V(x, high(z), z), 0.065, 0.065); if (k < nodes.length - 1) between(roof, 'lumber', V(x, z < 0 ? eave : high(z), z), V(x, z < 0 ? high(nodes[k + 1]) : eave, nodes[k + 1]), 0.065, 0.065); });
    [-1.2, 0, 1.2].forEach(z => [-0.05, 0.05].forEach(dx => box(roof, 'zinc', 0.005, 0.13, 0.2, x + dx, z ? eave : peak - 0.08, z)));
  }
  [-1.6, 0, 1.6].forEach(z => box(roof, 'glulam', W / 2, 0.08, 0.1, X + W / 4, arch(z) + 0.13, z));

  // bundles of dimensional and engineered lumber
  const stock = layer();
  const sawn = ['lumber', 'lumber', 'lumber', 'lumber', 'endgrain', 'endgrain'], sawnX = ['endgrain', 'endgrain', 'lumber', 'lumber', 'lumber', 'lumber'];
  function bundle(x, z, cols, rows, w, h, length, faces) {
    [-length * 0.32, length * 0.32].forEach(dx => box(stock, 'dark', 0.16, 0.1, cols * w + 0.12, x + dx, -0.25, z));
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) box(stock, faces, length - rnd() * 0.07, h - 0.012, w - 0.012, x + (rnd() - 0.5) * 0.05, -0.2 + h / 2 + r * h, z - cols * w / 2 + w / 2 + c * w);
    [-length * 0.24, length * 0.24].forEach(dx => { box(stock, 'strap', 0.07, rows * h + 0.02, 0.012, x + dx, -0.2 + rows * h / 2, z + cols * w / 2 + 0.005); box(stock, 'strap', 0.07, 0.012, cols * w + 0.03, x + dx, -0.2 + rows * h + 0.006, z); });
  }
  bundle(7.1, -1.5, 7, 5, 0.19, 0.1, 3.1, sawnX);
  bundle(7.1, 0.4, 4, 3, 0.2, 0.34, 3.4, ['endgrain', 'endgrain', 'glulam', 'glulam', 'glulam', 'glulam']);
  bundle(6.8, 2.15, 6, 4, 0.17, 0.17, 2.4, sawnX);

  // assembly layouts and schedules: real drawings lying on a table, with rolled copies
  const paper = layer();
  const loader = new THREE.TextureLoader();
  box(paper, 'dark', 3.9, 0.12, 4.6, -7.1, -0.2, 0.3);
  [['assets/1ee8a7a33f41.webp', 3.4, 2.26, -7.15, -0.09, -0.65, 0.07], ['assets/0caa11ce2e63.webp', 3.2, 1.91, -6.95, -0.06, 1.35, -0.1]].forEach(([src, w, h, x, y, z, turn]) => {
    const map = loader.load(src); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = renderer.capabilities.getMaxAnisotropy();
    const material = new THREE.MeshBasicMaterial({ map, toneMapped: false });
    paper.materials.set(src, material);
    const sheet = new THREE.Group(); sheet.position.set(x, y, z); sheet.rotation.y = turn; paper.group.add(sheet);
    const back = new THREE.Mesh(new THREE.BoxGeometry(w + 0.14, 0.012, h + 0.14), paper.use('paper')); back.receiveShadow = back.castShadow = true;
    const print = new THREE.Mesh(new THREE.PlaneGeometry(w, h), material); print.rotation.x = -Math.PI / 2; print.position.y = 0.009;
    sheet.add(back, print);
  });
  [[-8.55, 0.06, 2.35, 0.5], [-8.25, 0.06, 2.05, 0.35]].forEach(([x, y, z, turn]) => { const r = mesh(paper, new THREE.CylinderGeometry(0.13, 0.13, 1.9, 24), 'paper', x, y, z); r.rotation.set(0, turn, Math.PI / 2); });

  /* ---------- state: which part, and how far the package is open ---------- */
  // layer order matches the list: steel, floor, walls, roof, lumber, layouts
  const PARTS = [steel, floor, walls, roof, stock, paper];
  const LIFT = new Map([[floor, 0], [steel, 1.15], [walls, 3.35], [roof, 5.35]]);
  const VIEW = [ // look height above the layer, distance, azimuth, elevation
    { layer: steel, look: V(0, 1.75, 0), far: 17.5, az: 0.72, el: 0.34 },
    { layer: floor, look: V(0, 0.2, 0.2), far: 14.5, az: 0.95, el: 0.5 },
    { layer: walls, look: V(0, 1.7, 0), far: 17, az: 0.42, el: 0.36 },
    { layer: roof, look: V(0, 3.9, 0), far: 16.5, az: 1.0, el: 0.26 },
    { layer: stock, look: V(7.0, 0.2, 0.35), far: 12, az: 0.78, el: 0.44 },
    { layer: paper, look: V(-7.1, -0.1, 0.5), far: 10.5, az: -0.12, el: 0.96 }
  ];
  let open = 0, drag = 0, dragTo = 0, held = null, visible = false;
  canvas.addEventListener('pointerdown', e => { held = e.clientX; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', e => { if (held === null) return; dragTo = clamp(dragTo + (e.clientX - held) * 0.007, -1.6, 1.6); held = e.clientX; });
  ['pointerup', 'pointercancel'].forEach(t => canvas.addEventListener(t, () => { held = null; }));
  let narrow = 1;
  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
    narrow = Math.max(1, 1.25 / camera.aspect);
  }
  new ResizeObserver(resize).observe(canvas);
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; }, { threshold: 0.02 }).observe(root);

  const look = V(0, 1.6, 0), target = V(0, 0, 0), orbit = { far: 22, az: 0.75, el: 0.42 };
  let last = -2, first = true;
  function frame(now) {
    requestAnimationFrame(frame);
    if (!visible) return;
    const part = Number(root.dataset.part ?? -1), wanted = still ? 1 : Number(root.dataset.open || 0);
    open += (wanted - open) * (still || first ? 1 : 0.08);
    if (part !== last) { last = part; dragTo = 0; }
    layers.forEach(l => {
      const lift = LIFT.get(l);
      if (lift !== undefined) l.group.position.y = lift * open;
      // lumber and drawings arrive from the sides as the package opens
      if (l === stock) l.group.position.x = (1 - open) * 4;
      if (l === paper) l.group.position.x = (1 - open) * -4;
      const side = l === stock || l === paper;
      const goal = part < 0 ? (side ? clamp((open - 0.25) / 0.6) : 1) : l === PARTS[part] ? 1 : l === base ? 0.35 : side ? 0 : 0.07;
      l.opacity += (goal - l.opacity) * (still || first ? 1 : 0.09);
      l.group.visible = l.opacity > 0.015;
      l.materials.forEach(m => {
        const solid = l.opacity > 0.985;
        if (m.transparent === solid) { m.transparent = !solid; m.needsUpdate = true; }
        m.opacity = l.opacity; m.depthWrite = l.opacity > 0.55;
      });
      l.group.children.forEach(c => c.traverse(o => { if (o.isMesh) o.castShadow = l.opacity > 0.4; }));
    });
    const v = part < 0 ? null : VIEW[part];
    if (v) { target.copy(v.look); target.y += (LIFT.get(v.layer) || 0) * open; }
    else target.set(0, mix(1.7, 3.9, open), 0);
    const far = (v ? v.far : mix(21, 34, open)) * narrow;
    const az = (v ? v.az : 0.72) + (still ? 0 : Math.sin((now || 0) * 0.00032) * 0.13), el = v ? v.el : 0.4;
    const k = still || first ? 1 : 0.06; first = false;
    look.lerp(target, k); orbit.far = mix(orbit.far, far, k); orbit.az = mix(orbit.az, az, k); orbit.el = mix(orbit.el, el, k);
    drag += (dragTo - drag) * 0.12;
    const a = orbit.az + drag;
    camera.position.set(look.x + Math.sin(a) * Math.cos(orbit.el) * orbit.far, look.y + Math.sin(orbit.el) * orbit.far, look.z + Math.cos(a) * Math.cos(orbit.el) * orbit.far);
    camera.lookAt(look);
    renderer.render(scene, camera);
  }
  resize(); requestAnimationFrame(frame);
})();
