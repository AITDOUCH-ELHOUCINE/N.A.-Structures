/* Coordination view: four interferences, modelled with real section shapes and materials, found and then resolved.
   They are illustrations of the examples in the text, not a particular project. */
(() => {
  const root = document.querySelector('.clash');
  const canvas = document.getElementById('clash-canvas');
  if (!root || !canvas || typeof THREE === 'undefined') return;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const smooth = t => t * t * (3 - 2 * t);
  const V = (x, y, z) => new THREE.Vector3(x, y, z);

  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true }); }
  catch (error) { root.classList.add('no-3d'); return; }
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.6));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.2, 300);

  /* ---------- studio light: a painted room gives metals and glass something to reflect ---------- */
  (() => {
    const room = new THREE.Scene();
    room.add(new THREE.Mesh(new THREE.BoxGeometry(20, 12, 20), new THREE.MeshBasicMaterial({ color: 0x56605a, side: THREE.BackSide })));
    const panel = (w, h, x, y, z, power) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(power, power, power * 0.96), side: THREE.DoubleSide }));
      m.position.set(x, y, z); m.lookAt(0, 0, 0); room.add(m);
    };
    panel(9, 6, -6, 4.5, 6, 3.4); panel(12, 3, 7, 3, -4, 1.8); panel(8, 8, 0, 5.8, 0, 2.2); panel(5, 7, 9, 1, 5, 1.1);
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(room, 0.03).texture;
    pmrem.dispose();
  })();
  scene.add(new THREE.HemisphereLight(0xf2f7ff, 0x6b6253, 0.55));
  const sun = new THREE.DirectionalLight(0xfff2df, 2.3);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -7, right: 7, top: 8, bottom: -5, near: 1, far: 40 });
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.025;
  scene.add(sun, sun.target);

  /* ---------- painted materials ---------- */
  let seed = 11;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  function texture(base, draw, repeatX = 1, repeatY = 1) {
    const c = document.createElement('canvas'); c.width = c.height = 512;
    const g = c.getContext('2d'); g.fillStyle = base; g.fillRect(0, 0, 512, 512); draw(g);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeatX, repeatY);
    t.anisotropy = renderer.capabilities.getMaxAnisotropy();
    return t;
  }
  // lumber: long growth lines that bend around a few knots (the grain runs along the texture's x)
  const grain = (base, dark, light) => texture(base, g => {
    for (let i = 0; i < 130; i++) {
      const y = rnd() * 512, bend = (rnd() - 0.5) * 26, phase = rnd() * 6.3;
      g.strokeStyle = rnd() > 0.45 ? dark : light; g.lineWidth = 0.5 + rnd() * 2.6; g.beginPath(); g.moveTo(0, y);
      for (let x = 32; x <= 512; x += 32) g.lineTo(x, y + Math.sin(x / 90 + phase) * bend * 0.4);
      g.stroke();
    }
    for (let i = 0; i < 5; i++) {
      const x = rnd() * 512, y = rnd() * 512;
      for (let r = 11; r > 1; r -= 2.4) { g.strokeStyle = `rgba(88,48,16,${0.18 + (11 - r) * 0.05})`; g.lineWidth = 1.6; g.beginPath(); g.ellipse(x, y, r * 2.2, r * 0.7, 0, 0, 6.3); g.stroke(); }
    }
  });
  const speckle = (base, colours, n, size, rx, ry) => texture(base, g => {
    for (let i = 0; i < n; i++) { g.save(); g.translate(rnd() * 512, rnd() * 512); g.rotate(rnd() * 3.15); g.fillStyle = colours[(rnd() * colours.length) | 0]; g.fillRect(0, 0, size * (0.4 + rnd()), size * 0.35 * (0.3 + rnd())); g.restore(); }
  }, rx, ry);
  const std = o => new THREE.MeshStandardMaterial(o);
  const woodMap = grain('#d9b27a', 'rgba(146,98,45,.28)', 'rgba(255,228,182,.35)');
  const MAT = {
    wood: std({ map: woodMap, roughness: 0.72, envMapIntensity: 0.55 }),
    endgrain: std({ map: woodMap, color: 0xc99d68, roughness: 0.85 }),
    sill: std({ map: grain('#9ba873', 'rgba(70,80,34,.3)', 'rgba(220,232,176,.28)'), roughness: 0.8 }),
    osb: std({ map: speckle('#b98f55', ['#9c733d', '#d6b072', '#7f5b2d', '#e3c48d', '#a8823f'], 3200, 30, 1.4, 1.4), roughness: 0.88 }),
    concrete: std({ map: speckle('#b4b2aa', ['#9f9d95', '#c6c4bc', '#8f8d86', '#d0cec6'], 5200, 7, 2, 2), roughness: 0.95, envMapIntensity: 0.35 }),
    steel: std({ map: speckle('#7d8a93', ['#74818b', '#87949d', '#6c7882'], 1600, 14), color: 0xd7e0e6, metalness: 0.82, roughness: 0.4 }),
    plate: std({ color: 0x59656e, metalness: 0.85, roughness: 0.38 }),
    zinc: std({ color: 0xd4dade, metalness: 0.95, roughness: 0.28 }),
    duct: std({ map: speckle('#c3ccd2', ['#b3bdc4', '#d3dce1', '#a9b4bb', '#e0e7ea'], 900, 48), metalness: 0.75, roughness: 0.34 }),
    copper: std({ color: 0xc9774a, metalness: 0.9, roughness: 0.3 }),
    pvc: std({ color: 0x23272a, roughness: 0.42, metalness: 0.1 }),
    ceramic: std({ color: 0xf6f6f2, roughness: 0.1, metalness: 0.05, envMapIntensity: 1.1 }),
    chrome: std({ color: 0xe8ecee, metalness: 1, roughness: 0.12 }),
    drywall: std({ color: 0xe9e7e0, roughness: 0.95 }),
    frame: std({ color: 0x1d2124, metalness: 0.5, roughness: 0.42 }),
    glass: new THREE.MeshPhysicalMaterial({ color: 0xbfe3ec, metalness: 0, roughness: 0.03, transparent: true, opacity: 0.24, depthWrite: false, envMapIntensity: 2.2 }),
    wrap: std({ color: 0x3f8f45, roughness: 0.7 }),
    bench: std({ map: speckle('#d8d6cf', ['#cbc9c1', '#e4e2db', '#c2c0b8'], 3600, 6, 3, 3), roughness: 0.96, envMapIntensity: 0.3 })
  };

  /* ---------- shapes ---------- */
  const mesh = (parent, geometry, material, x = 0, y = 0, z = 0) => {
    const m = new THREE.Mesh(geometry, MAT[material]);
    m.position.set(x, y, z); m.castShadow = material !== 'glass'; m.receiveShadow = true;
    parent.add(m);
    return m;
  };
  const boxes = new Map();
  // A box whose texture runs along its longest side, at a constant scale.
  function box(parent, material, sx, sy, sz, x, y, z) {
    const key = [sx, sy, sz].map(n => n.toFixed(3)).join();
    if (!boxes.has(key)) {
      const g = new THREE.BoxGeometry(sx, sy, sz), uv = g.attributes.uv, p = g.attributes.position, n = g.attributes.normal;
      const long = sx >= sy && sx >= sz ? 0 : sy >= sz ? 1 : 2;
      for (let i = 0; i < p.count; i++) {
        const at = [p.getX(i), p.getY(i), p.getZ(i)], face = Math.abs(n.getX(i)) > 0.5 ? 0 : Math.abs(n.getY(i)) > 0.5 ? 1 : 2;
        const axes = [0, 1, 2].filter(a => a !== face), u = axes.includes(long) ? long : axes[0], v = axes.find(a => a !== u);
        uv.setXY(i, at[u] * 0.55 + (sx + sz) * 0.37, at[v] * 0.9 + sy * 0.21);
      }
      boxes.set(key, g);
    }
    return mesh(parent, boxes.get(key), material, x, y, z);
  }
  function rounded(w, h, r) {
    const s = new THREE.Shape(), x = -w / 2, y = -h / 2;
    s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + h - r);
    s.quadraticCurveTo(x + w, y + h, x + w - r, y + h); s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
    s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
    return s;
  }
  const extrude = (shape, depth, bevel = 0.008) => new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, curveSegments: 10 });
  function upright(parent, shape, material, height, x, y, z) {
    const m = mesh(parent, extrude(shape, height), material, x, y, z);
    m.rotation.x = -Math.PI / 2;
    return m;
  }
  function rod(parent, material, radius, from, to, sides = 20) {
    const d = to.clone().sub(from), m = mesh(parent, new THREE.CylinderGeometry(radius, radius, d.length(), sides), material);
    m.position.copy(from).addScaledVector(d, 0.5);
    m.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize());
    return m;
  }
  const pipe = (parent, material, radius, points) => {
    const path = new THREE.CurvePath();
    for (let i = 0; i < points.length - 1; i++) path.add(new THREE.LineCurve3(points[i], points[i + 1]));
    points.forEach((p, i) => { if (i && i < points.length - 1) mesh(parent, new THREE.SphereGeometry(radius * 1.22, 20, 14), material, p.x, p.y, p.z); });
    points.slice(0, -1).forEach((p, i) => rod(parent, material, radius, p, points[i + 1]));
    [points[0], points[points.length - 1]].forEach((p, i) => { const q = points[i ? points.length - 2 : 1], d = q.clone().sub(p).normalize(); rod(parent, material, radius * 1.25, p, p.clone().addScaledVector(d, radius * 1.4)); });
  };
  function bolt(parent, x, y, z, size = 1) {
    mesh(parent, new THREE.CylinderGeometry(0.095 * size, 0.095 * size, 0.018, 24), 'zinc', x, y + 0.009, z);
    mesh(parent, new THREE.CylinderGeometry(0.072 * size, 0.072 * size, 0.07 * size, 6), 'zinc', x, y + 0.018 + 0.035 * size, z);
    mesh(parent, new THREE.CylinderGeometry(0.034 * size, 0.034 * size, 0.24 * size, 14), 'zinc', x, y + 0.11 * size, z);
  }
  const nail = (parent, x, y, z) => { const m = mesh(parent, new THREE.CylinderGeometry(0.014, 0.014, 0.006, 10), 'plate', x, y, z); m.rotation.x = Math.PI / 2; };

  /* ---------- the four details ---------- */
  const GAP = 14;
  const details = [];
  const red = 0xff2f2f, green = 0x6fd13a;
  function overlay(parent) { // the volume where two elements occupy the same space
    const group = new THREE.Group();
    const fill = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: red, transparent: true, opacity: 0.4, depthTest: false }));
    const edge = new THREE.LineSegments(new THREE.EdgesGeometry(fill.geometry), new THREE.LineBasicMaterial({ color: red, depthTest: false, transparent: true }));
    fill.renderOrder = 5; edge.renderOrder = 6;
    group.add(fill, edge); parent.add(group);
    return { group, fill, edge };
  }
  function ghost(parent, size, at) { // where the element was before it moved
    const g = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(...size)), new THREE.LineDashedMaterial({ color: red, dashSize: 0.09, gapSize: 0.06, transparent: true, depthTest: false }));
    g.position.copy(at); g.computeLineDistances(); g.renderOrder = 4; parent.add(g);
    return g;
  }
  function detail(config, build) {
    const group = new THREE.Group();
    group.position.set((details.length % 2) * GAP, 0, Math.floor(details.length / 2) * GAP);
    scene.add(group);
    // a poured slab to stand on
    const slab = mesh(group, extrude(rounded(7.6, 5.4, 0.14), 0.26, 0.03), 'bench', 0, -0.3, 0);
    slab.rotation.x = -Math.PI / 2; slab.castShadow = false;
    const made = build(group);
    const clash = overlay(group);
    clash.group.position.copy(config.at); clash.fill.scale.set(...config.size); clash.edge.scale.set(...config.size);
    const old = ghost(group, made.ghostSize, made.ghostAt);
    const arrow = new THREE.ArrowHelper(made.move.clone().normalize(), made.arrowFrom, made.move.length(), green, 0.2, 0.13);
    [arrow.line, arrow.cone].forEach(o => { o.material.depthTest = false; o.material.transparent = true; o.renderOrder = 7; });
    group.add(arrow);
    details.push(Object.assign({ group, clash, ghost: old, arrow }, config, made));
  }

  // 1. Column base plate and anchor bolts against the sole plate of the adjoining wall.
  detail({ name: 'Base plate overlaps the wall framing', done: 'Bolt and plate clearance restored', at: V(0.62, 0.22, 0.02), size: [0.36, 0.26, 0.9], view: { az: 0.5, el: 0.4, far: 10.6, look: V(0.55, 1.05, 0) } }, g => {
    box(g, 'concrete', 2.3, 0.1, 1.9, -0.15, 0.05, 0);
    const column = new THREE.Group(); g.add(column);
    const h = new THREE.Shape();
    [[-0.27, -0.25], [0.27, -0.25], [0.27, -0.19], [0.032, -0.19], [0.032, 0.19], [0.27, 0.19], [0.27, 0.25], [-0.27, 0.25], [-0.27, 0.19], [-0.032, 0.19], [-0.032, -0.19], [-0.27, -0.19]]
      .forEach(([x, z], i) => i ? h.lineTo(x, z) : h.moveTo(x, z));
    upright(column, h, 'steel', 3.25, 0, 0.19, 0);
    box(column, 'plate', 1.5, 0.09, 1.1, 0, 0.145, 0);
    [-0.58, 0.58].forEach(x => [-0.38, 0.38].forEach(z => bolt(column, x, 0.19, z)));
    [-1, 1].forEach(s => { const weld = rod(column, 'plate', 0.022, V(-0.27, 0.2, s * 0.25), V(0.27, 0.2, s * 0.25), 8); weld.castShadow = false; });
    [1.0, 1.35, 1.7].forEach(y => [-0.1, 0.1].forEach(x => { const b = mesh(column, new THREE.CylinderGeometry(0.035, 0.035, 0.04, 6), 'zinc', x, y, 0.28); b.rotation.x = Math.PI / 2; }));
    // wall framing on the right, standing on its sole plate
    box(g, 'sill', 2.45, 0.13, 0.42, 1.78, 0.17, 0.02);
    for (let x = 0.66; x <= 2.95; x += 0.45) { box(g, 'wood', 0.1, 2.35, 0.38, x, 1.41, 0.02); nail(g, x, 0.31, 0.22); }
    box(g, 'wood', 2.45, 0.11, 0.4, 1.78, 2.64, 0.02); box(g, 'wood', 2.45, 0.11, 0.4, 1.78, 2.76, 0.02);
    return { move: V(-0.78, 0, 0), arrowFrom: V(0.62, 0.62, 0.7), ghostSize: [1.5, 0.1, 1.1], ghostAt: V(0, 0.145, 0), apply: t => { column.position.x = -0.78 * t; } };
  });

  // 2. A hollow section column standing in front of a window opening, moved into the pier.
  detail({ name: 'HSS column crosses the window opening', done: 'Column set in the pier between openings', at: V(-0.8, 1.72, 0.17), size: [0.34, 1.46, 0.4], view: { az: 0.28, el: 0.17, far: 11.6, look: V(0, 1.65, 0) } }, g => {
    const stud = x => box(g, 'wood', 0.09, 2.95, 0.3, x, 1.68, 0);
    box(g, 'sill', 6.3, 0.1, 0.32, 0, 0.155, 0);
    box(g, 'wood', 6.3, 0.1, 0.32, 0, 3.2, 0); box(g, 'wood', 6.3, 0.1, 0.32, 0, 3.31, 0);
    [-3.1, -2.75, -2.45, -0.55, -0.43, 0.43, 0.55, 2.45, 2.75, 3.1].forEach(stud);
    [-1.5, 1.5].forEach(c => {
      box(g, 'wood', 2.0, 0.17, 0.3, c, 2.62, 0); box(g, 'wood', 2.0, 0.09, 0.3, c, 0.9, 0);
      [-0.62, 0, 0.62].forEach(d => { box(g, 'wood', 0.09, 0.66, 0.3, c + d, 0.52, 0); box(g, 'wood', 0.09, 0.45, 0.3, c + d, 2.93, 0); });
      // window unit: frame, mullion and glass
      [[1.82, 0.075, 0, 2.49], [1.82, 0.075, 0, 0.985], [0.075, 1.58, -0.91, 1.737], [0.075, 1.58, 0.91, 1.737], [0.05, 1.48, 0, 1.737]]
        .forEach(([w, ht, dx, y]) => box(g, 'frame', w, ht, 0.1, c + dx, y, 0.08));
      box(g, 'glass', 1.76, 1.44, 0.02, c, 1.737, 0.08);
    });
    // sheathing and membrane on the end bays show it is an exterior wall
    [-2.93, 2.93].forEach(x => { box(g, 'osb', 0.47, 3.1, 0.04, x, 1.72, -0.17); box(g, 'wrap', 0.47, 0.5, 0.012, x, 0.5, -0.196); });
    const column = new THREE.Group(); g.add(column);
    const tubeShape = rounded(0.31, 0.31, 0.06); tubeShape.holes.push(rounded(0.23, 0.23, 0.04));
    upright(column, tubeShape, 'steel', 3.02, 0, 0.2, 0.17);
    box(column, 'plate', 0.52, 0.06, 0.46, 0, 0.23, 0.17); box(column, 'plate', 0.5, 0.06, 0.42, 0, 3.25, 0.17);
    [-0.18, 0.18].forEach(x => bolt(column, x, 0.26, 0.34, 0.55));
    column.position.x = -0.8;
    return { move: V(0.8, 0, 0), arrowFrom: V(-0.8, 2.92, 0.5), ghostSize: [0.33, 3.05, 0.33], ghostAt: V(-0.8, 1.72, 0.17), apply: t => { column.position.x = -0.8 * (1 - t); } };
  });

  // 3. A supply duct drawn through a floor truss; the layout opens a bay for it.
  detail({ name: 'Duct passes through a floor truss', done: 'Joist layout revised around the duct', at: V(0, 2.2, 2.2), size: [0.86, 0.5, 0.34], view: { az: 0.36, el: 0.2, far: 11.2, look: V(0, 1.9, 0.4) } }, g => {
    [-3.05, 3.05].forEach(x => [-1.95, 1.95].forEach(z => {
      const s = rounded(0.2, 0.2, 0.035); s.holes.push(rounded(0.14, 0.14, 0.02));
      upright(g, s, 'steel', 1.52, x, 0.0, z); box(g, 'plate', 0.4, 0.05, 0.4, x, 0.045, z); [-0.13, 0.13].forEach(d => bolt(g, x + d, 0.07, z + 0.13, 0.45));
    }));
    [-1.95, 1.95].forEach(z => { box(g, 'steel', 6.45, 0.05, 0.26, 0, 1.55, z); box(g, 'steel', 6.45, 0.19, 0.04, 0, 1.67, z); box(g, 'steel', 6.45, 0.05, 0.26, 0, 1.79, z); });
    const joists = [];
    for (let i = 0; i < 9; i++) {
      const x = -2.88 + i * 0.72, joist = new THREE.Group(); g.add(joist); joist.position.x = x;
      box(joist, 'wood', 0.13, 0.09, 4.5, 0, 1.865, 0); box(joist, 'wood', 0.13, 0.09, 4.5, 0, 2.535, 0);
      const bays = 8, step = 4.3 / bays;
      for (let k = 0; k < bays; k++) {
        const z = -2.15 + k * step, up = k % 2 === 0;
        const from = V(0, up ? 1.9 : 2.5, z), to = V(0, up ? 2.5 : 1.9, z + step), d = to.clone().sub(from);
        const web = box(joist, 'wood', 0.075, d.length(), 0.07, 0, 2.2, z + step / 2);
        web.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize());
        [-0.068, 0.068].forEach(px => box(joist, 'zinc', 0.006, 0.12, 0.2, px, up ? 2.52 : 1.88, z + step));
      }
      [-2.2, 0, 2.2].forEach(z => box(joist, 'wood', 0.13, 0.6, 0.09, 0, 2.2, z));
      joists.push({ joist, x });
    }
    // rectangular duct with joint flanges, a hanger and an end collar
    const section = (w, h, t) => { const s = rounded(w, h, 0.03); s.holes.push(rounded(w - t, h - t, 0.02)); return s; };
    mesh(g, extrude(section(0.78, 0.43, 0.05), 6.0), 'duct', 0, 2.2, -2.9);
    for (let z = -2.9; z <= 3.12; z += 1.0) mesh(g, extrude(section(0.88, 0.53, 0.14), 0.055), 'zinc', 0, 2.2, z);
    return {
      move: V(-0.5, 0, 0), arrowFrom: V(-0.2, 2.86, 2.25), ghostSize: [0.15, 0.78, 4.5], ghostAt: V(0, 2.2, 0),
      // the centre truss moves clear of the duct and its neighbour keeps the spacing
      apply: t => joists.forEach(({ joist, x }) => {
        joist.position.x = Math.abs(x) < 0.01 ? -0.55 * t : Math.abs(x + 0.72) < 0.01 ? x - 0.3 * t : x;
      })
    };
  });

  // 4. A wall-hung fixture: a stud stands where its carrier and drain belong.
  detail({ name: 'Stud conflicts with the fixture carrier and drain', done: 'Framing adjusted around the carrier', at: V(0.02, 0.92, 0), size: [0.2, 1.15, 0.46], view: { az: 0.66, el: 0.27, far: 11, look: V(0.05, 1.28, 0.1) } }, g => {
    box(g, 'sill', 5.2, 0.1, 0.4, 0, 0.155, 0);
    box(g, 'wood', 5.2, 0.1, 0.4, 0, 3.0, 0); box(g, 'wood', 5.2, 0.1, 0.4, 0, 3.11, 0);
    [-2.55, -1.95, -1.35, -0.72, 0.72, 1.35, 1.95, 2.55].forEach(x => { box(g, 'wood', 0.09, 2.75, 0.38, x, 1.58, 0); nail(g, x, 0.17, 0.205); });
    const stud = box(g, 'wood', 0.09, 2.75, 0.38, 0.02, 1.58, 0);
    // drywall on the outer bays, cut back to show the framing
    [-2.25, 2.25].forEach(x => box(g, 'drywall', 0.7, 2.7, 0.045, x, 1.56, 0.225));
    // steel carrier
    [-0.3, 0.3].forEach(x => { box(g, 'frame', 0.055, 1.35, 0.07, x, 0.88, 0.06); box(g, 'frame', 0.22, 0.04, 0.3, x, 0.225, 0.08); bolt(g, x, 0.235, 0.2, 0.4); });
    [0.62, 1.12, 1.53].forEach(y => box(g, 'frame', 0.66, 0.055, 0.07, 0, y, 0.06));
    [-0.15, 0.15].forEach(x => rod(g, 'zinc', 0.022, V(x, 0.84, 0.06), V(x, 0.84, 0.52)));
    // cistern, drain and supply
    box(g, 'ceramic', 0.46, 0.52, 0.16, 0, 1.32, -0.03);
    pipe(g, 'pvc', 0.105, [V(0, 0.72, 0.3), V(0, 0.72, -0.04), V(0, 0.32, -0.04), V(-1.9, 0.26, -0.04)]);
    pipe(g, 'pvc', 0.055, [V(0, 0.32, -0.04), V(0, 0.19, -0.04)]);
    pipe(g, 'copper', 0.032, [V(-0.18, 1.52, -0.03), V(-0.18, 2.12, -0.03), V(-1.62, 2.12, -0.03), V(-1.62, 3.3, -0.03)]);
    // the wall-hung bowl: a lathed body flattened front to back, with its seat
    const profile = [[0.001, 0], [0.12, 0.005], [0.2, 0.06], [0.285, 0.2], [0.31, 0.3], [0.325, 0.34], [0.27, 0.345], [0.23, 0.29], [0.1, 0.2], [0.001, 0.19]].map(([x, y]) => new THREE.Vector2(x, y));
    const bowl = mesh(g, new THREE.LatheGeometry(profile, 48), 'ceramic', 0, 0.56, 0.62); bowl.scale.set(0.88, 1, 1.28);
    box(g, 'ceramic', 0.48, 0.26, 0.22, 0, 0.75, 0.27);
    const seat = mesh(g, new THREE.TorusGeometry(0.285, 0.036, 14, 48), 'ceramic', 0, 0.915, 0.63); seat.rotation.x = Math.PI / 2; seat.scale.set(0.9, 1.28, 0.75);
    box(g, 'chrome', 0.3, 0.2, 0.025, 0, 1.78, 0.16); [-0.065, 0.065].forEach(x => { const b = mesh(g, new THREE.CylinderGeometry(0.05, 0.05, 0.02, 28), 'chrome', x, 1.78, 0.18); b.rotation.x = Math.PI / 2; });
    const blocking = [0.42, 1.12, 1.64].map(y => box(g, 'wood', 1.34, 0.1, 0.17, 0, y, -0.11));
    return {
      move: V(-0.38, 0, 0), arrowFrom: V(0.0, 2.45, 0.34), ghostSize: [0.1, 2.75, 0.4], ghostAt: V(0.02, 1.58, 0),
      apply: t => { stud.position.x = 0.02 - 0.39 * t; blocking.forEach(b => { b.visible = t > 0.03; b.scale.x = Math.max(0.01, t); }); }
    };
  });

  /* ---------- scroll: an overview, then one detail per step ---------- */
  const steps = [...root.querySelectorAll('.clash-step')], dots = [...root.querySelectorAll('.clash-dots button')];
  const badge = root.querySelector('.clash-badge');
  const tag = document.createElement('div'); tag.className = 'clash-tag'; tag.setAttribute('aria-hidden', 'true');
  tag.innerHTML = '<span></span>'; root.querySelector('.clash-pin').appendChild(tag);
  const COUNT = steps.length;
  let progress = 0, shown = 0, current = -1, visible = false;
  const span = () => root.offsetHeight - innerHeight;
  function read() { if (!still) progress = clamp(-root.getBoundingClientRect().top / span()); }
  addEventListener('scroll', read, { passive: true });
  dots.forEach((dot, i) => dot.addEventListener('click', () => {
    if (still) { progress = (i + 0.9) / COUNT; return; }
    scrollTo({ top: root.getBoundingClientRect().top + scrollY + span() * (i + (i ? 0.82 : 0.4)) / COUNT, behavior: 'smooth' });
  }));
  let drag = 0, dragTo = 0, held = null;
  canvas.addEventListener('pointerdown', e => { held = e.clientX; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', e => { if (held === null) return; dragTo = clamp(dragTo + (e.clientX - held) * 0.006, -1.1, 1.1); held = e.clientX; });
  ['pointerup', 'pointercancel'].forEach(t => canvas.addEventListener(t, () => { held = null; }));

  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    if (w >= 900) camera.setViewOffset(w, h, -w * 0.17, -h * 0.045, w, h); else camera.setViewOffset(w, h, 0, h * 0.17, w, h);
    camera.updateProjectionMatrix();
  }
  new ResizeObserver(resize).observe(canvas);
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; }, { threshold: 0.02 }).observe(root);

  const eye = V(0, 0, 0), look = V(0, 0, 0), eyeNow = V(0, 0, 0), lookNow = V(0, 0, 0), spot = V(0, 0, 0);
  const light = V(-5, 11, 8);
  let first = true;
  function frame(now) {
    requestAnimationFrame(frame);
    if (!visible) return;
    shown += (progress - shown) * (still ? 1 : 0.065);
    const position = clamp(shown) * COUNT, step = Math.min(COUNT - 1, Math.floor(position)), local = position - step;
    if (step !== current) {
      current = step;
      steps.forEach((el, i) => el.classList.toggle('on', i === step));
      dots.forEach((el, i) => el.setAttribute('aria-current', i === step ? 'step' : 'false'));
      dragTo = 0;
    }
    const beat = still ? 1 : 0.5 + 0.5 * Math.sin(now * 0.007);
    details.forEach((d, i) => {
      const own = i + 1; // step 0 is the overview
      const t = step > own ? 1 : step === own ? smooth(clamp((local - 0.4) / 0.4)) : 0;
      d.apply(t);
      const ok = t > 0.94, colour = ok ? green : red;
      d.clash.fill.material.color.setHex(colour); d.clash.edge.material.color.setHex(colour);
      d.clash.fill.material.opacity = ok ? 0 : (0.22 + 0.34 * beat) * (1 - t);
      d.clash.edge.material.opacity = ok ? 0 : 1 - t * 0.7;
      d.ghost.material.opacity = clamp(t * 1.4) * 0.95;
      d.ghost.visible = t > 0.04;
      d.arrow.visible = t > 0.08 && step === own;
      d.group.visible = step === 0 || own === step || lookNow.distanceTo(d.group.position) < 5;
    });
    const resolved = step > 0 && local > 0.78;
    badge.hidden = step === 0;
    badge.textContent = resolved ? 'Resolved' : 'Interference detected';
    badge.classList.toggle('ok', resolved);

    const narrow = Math.max(1, 1.12 / camera.aspect);
    if (step === 0) {
      const middle = GAP / 2, turn = (still ? 0 : Math.sin(now * 0.00016) * 0.14) + drag;
      look.set(middle, 0.6, middle);
      eye.set(middle + Math.sin(0.55 + turn) * 40 * narrow, 30 * narrow, middle + Math.cos(0.55 + turn) * 40 * narrow);
    } else {
      const d = details[step - 1], v = d.view;
      // start a little wide, close in on the conflict, then ease back as it is resolved
      const close = 1 - 0.17 * smooth(clamp(local / 0.32)) + 0.1 * smooth(clamp((local - 0.5) / 0.4));
      const turn = v.az + 0.2 - local * 0.34 + drag, far = v.far * 1.2 * close * narrow, el = v.el;
      look.copy(d.group.position).add(v.look);
      eye.set(look.x + Math.sin(turn) * Math.cos(el) * far, look.y + Math.sin(el) * far, look.z + Math.cos(turn) * Math.cos(el) * far);
    }
    drag += (dragTo - drag) * 0.12;
    const ease = first || still ? 1 : 0.055;
    eyeNow.lerp(eye, ease); lookNow.lerp(look, ease); first = false;
    camera.position.copy(eyeNow); camera.lookAt(lookNow);
    // the key light travels with the view so every detail is lit and shadowed alike
    sun.target.position.copy(lookNow); sun.position.copy(lookNow).add(light);
    const wide = step === 0 ? 17 : 7, cam = sun.shadow.camera;
    if (cam.right !== wide) { Object.assign(cam, { left: -wide, right: wide, top: wide, bottom: -wide }); cam.updateProjectionMatrix(); }
    root.style.setProperty('--done', clamp(shown).toFixed(3));
    renderer.render(scene, camera);

    // label pinned to the conflict
    const d = step > 0 ? details[step - 1] : null;
    tag.hidden = !d;
    if (d) {
      spot.copy(d.at).add(d.group.position); spot.y += d.size[1] / 2;
      spot.project(camera);
      const w = canvas.clientWidth, h = canvas.clientHeight;
      const x = clamp((spot.x + 1) / 2 * w, 20, w - 20), y = clamp((1 - spot.y) / 2 * h, 150, h - 80);
      tag.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`;
      const label = resolved ? d.done : d.name;
      if (tag.firstChild.textContent !== label) tag.firstChild.textContent = label;
      tag.classList.toggle('ok', resolved);
      const room = tag.firstChild.offsetWidth + 34;
      tag.classList.toggle('left', x + room > w && x - room > 0);
    }
  }
  // Without motion the section shows the last detail, resolved.
  if (still) progress = (COUNT - 0.1) / COUNT; else read();
  resize(); requestAnimationFrame(frame);
})();
