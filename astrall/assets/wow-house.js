/* A lakefront steel-and-timber residence after the real site: three pavilions, curved central roof.
   Each part knows when it arrives (in build progress 1..5) and from where. */
window.NAHouse = (THREE, aniso = 4) => {
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const rnd = (() => { let s = 7; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();

  /* ---------- procedural surfaces ---------- */
  const paint = (size, draw, repeat = [1, 1], srgb = true) => {
    const c = document.createElement('canvas');
    c.width = c.height = size;
    draw(c.getContext('2d'), size);
    const t = new THREE.CanvasTexture(c);
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(...repeat);
    t.anisotropy = aniso;
    return t;
  };
  const speckle = (g, s, n, colors, max = 2.4) => {
    for (let i = 0; i < n; i++) {
      g.fillStyle = colors[(rnd() * colors.length) | 0];
      g.globalAlpha = 0.15 + rnd() * 0.5;
      g.fillRect(rnd() * s, rnd() * s, 0.6 + rnd() * max, 0.6 + rnd() * max);
    }
    g.globalAlpha = 1;
  };
  const timber = (base, dark, light) => paint(512, (g, s) => {
    g.fillStyle = base;
    g.fillRect(0, 0, s, s);
    for (let i = 0; i < 240; i++) {
      g.strokeStyle = rnd() > 0.35 ? dark : light;
      g.globalAlpha = 0.08 + rnd() * 0.32;
      g.lineWidth = 0.5 + rnd() * 3.5;
      const y = rnd() * s, w = rnd() * 14 - 7;
      g.beginPath();
      g.moveTo(0, y);
      g.bezierCurveTo(s * 0.3, y + w, s * 0.65, y - w, s, y);
      g.stroke();
    }
    for (let i = 0; i < 7; i++) {
      g.fillStyle = dark;
      g.globalAlpha = 0.45;
      g.beginPath();
      g.ellipse(rnd() * s, rnd() * s, 5 + rnd() * 10, 2 + rnd() * 3, 0, 0, 7);
      g.fill();
    }
    g.globalAlpha = 1;
    speckle(g, s, 2500, [dark, light], 1.5);
  });
  const boards = paint(512, (g, s) => {
    for (let x = 0; x < s; x += 26) {
      g.fillStyle = `hsl(${22 + rnd() * 8} ${38 + rnd() * 14}% ${22 + rnd() * 13}%)`;
      g.fillRect(x, 0, 26, s);
      g.fillStyle = 'rgba(0,0,0,.55)';
      g.fillRect(x, 0, 2, s);
    }
    speckle(g, s, 5000, ['#2a1608', '#a36b3c'], 1.6);
  }, [3, 1]);
  const seams = paint(512, (g, s) => {
    g.fillStyle = '#7d8488';
    g.fillRect(0, 0, s, s);
    speckle(g, s, 3000, ['#5c6266', '#a2a9ad'], 2);
    for (let x = 0; x < s; x += 64) {
      g.fillStyle = '#c3c9cc';
      g.fillRect(x, 0, 3, s);
      g.fillStyle = '#34393c';
      g.fillRect(x + 3, 0, 3, s);
    }
  }, [1, 1]);
  const cast = paint(512, (g, s) => {
    g.fillStyle = '#9d9a92';
    g.fillRect(0, 0, s, s);
    speckle(g, s, 9000, ['#6f6c66', '#bdbab0', '#85827a'], 3);
  }, [2, 1]);

  const std = o => new THREE.MeshStandardMaterial(o);
  const wood = timber('#c08a4e', '#6e431c', '#e6bd84');
  const pale = timber('#d6ac70', '#8a5c28', '#f0d3a0');
  const mats = {
    wood: std({ map: wood, bumpMap: wood, bumpScale: 0.6, roughness: 0.72, envMapIntensity: 0.55 }),
    lumber: std({ map: pale, bumpMap: pale, bumpScale: 0.5, roughness: 0.78, envMapIntensity: 0.5 }),
    steel: std({ color: 0x2d3338, metalness: 0.85, roughness: 0.34, envMapIntensity: 1.1 }),
    concrete: std({ map: cast, bumpMap: cast, bumpScale: 1.2, roughness: 0.92, envMapIntensity: 0.4 }),
    cedar: std({ map: boards, bumpMap: boards, bumpScale: 1, roughness: 0.68, envMapIntensity: 0.5 }),
    roof: std({ map: seams, color: 0x55595c, bumpMap: seams, bumpScale: 1.4, metalness: 0.65, roughness: 0.42, envMapIntensity: 1 }),
    fascia: std({ map: wood, color: 0xb87a45, roughness: 0.6 }),
    frame: std({ color: 0x15181a, metalness: 0.6, roughness: 0.45 }),
    glass: new THREE.MeshPhysicalMaterial({ color: 0x1e3038, metalness: 0.1, roughness: 0.03, transparent: true, opacity: 0.5, envMapIntensity: 2.2, emissive: 0xffa54e, emissiveIntensity: 0 }),
    crane: std({ color: 0xb4271c, metalness: 0.35, roughness: 0.5 }),
    cable: std({ color: 0x222222, roughness: 0.8 })
  };

  const house = new THREE.Group();
  const parts = [];
  const unit = new THREE.BoxGeometry(1, 1, 1);

  const part = (object, when, from = V(0, 3, 0)) => {
    object.userData = Object.assign(object.userData, { when, from, home: object.position.clone(), scale: object.scale.clone() });
    house.add(object);
    parts.push(object);
    return object;
  };
  const mesh = (geometry, material) => {
    const m = new THREE.Mesh(geometry, material);
    m.castShadow = m.receiveShadow = true;
    return m;
  };
  const box = (sx, sy, sz, x, y, z, material) => {
    const m = mesh(unit, material);
    m.scale.set(sx, sy, sz);
    m.position.set(x, y, z);
    return m;
  };
  const beam = (a, b, w, h, material) => {
    const m = mesh(unit, material);
    m.scale.set(w, h, a.distanceTo(b));
    m.position.copy(a).add(b).multiplyScalar(0.5);
    m.lookAt(b);
    return m;
  };
  const span = (stage, i, n, length = 0.32) => {
    const [a, b] = stage;
    const start = a + (b - a - length) * (n > 1 ? i / (n - 1) : 0);
    return [start, start + length];
  };
  const SLAB = [1.05, 1.45], STEEL = [1.3, 2.05], FLOOR = [2.05, 2.65], WALL = [2.4, 3.0], ROOF = [3.1, 4.0], SKIN = [4.05, 5.0];

  const DECK = 3.35, FRONT = 4.2, BACK = -4.2;
  // roof underside height along each pavilion
  const roofs = [
    { x0: -12.4, x1: -6.0, y: x => 6.35 + (x + 12.4) * 0.09 },
    { x0: -5.6, x1: 5.6, y: x => 7.35 + 1.55 * (1 - (x / 5.6) ** 2) },
    { x0: 6.0, x1: 12.4, y: x => 7.0 - (x - 6.0) * 0.1 }
  ];
  const roofY = x => (roofs.find(r => x >= r.x0 - 0.45 && x <= r.x1 + 0.45) || roofs[1]).y(x);

  /* ---------- foundation and rear basement walls ---------- */
  [[-9.1, 6.4], [0, 11.4], [9.1, 6.4]].forEach(([x, w], i) => part(box(w, 0.4, 9.4, x, 0.28, 0, mats.concrete), span(SLAB, i, 3, 0.25), V(0, -1.6, 0)));
  part(box(15, 2.75, 0.35, -2, 1.85, BACK + 0.1, mats.concrete), [1.25, 1.55], V(0, -3, 0));
  [[-9.5, BACK + 1.9], [5.5, BACK + 1.9]].forEach(([x, z]) => part(box(0.35, 2.75, 3.6, x, 1.85, z, mats.concrete), [1.3, 1.6], V(0, -3, 0)));

  /* ---------- structural steel ---------- */
  const steel = [];
  const columns = [-12.2, -9.2, -6.2, -5.3, -1.8, 1.8, 5.3, 6.2, 9.2, 12.2];
  columns.forEach(x => [FRONT - 0.2, BACK + 0.35].forEach(z => {
    const top = roofY(x) - 0.12;
    steel.push([box(0.18, top - 0.45, 0.18, x, (top + 0.45) / 2, z, mats.steel), V(0, 9, 0)]);
  }));
  [FRONT - 0.2, BACK + 0.35].forEach(z => {
    steel.push([beam(V(-12.3, DECK - 0.14, z), V(12.3, DECK - 0.14, z), 0.18, 0.34, mats.steel), V(0, 4, z)]);
    [[-12.3, -6.1], [6.1, 12.3]].forEach(([a, b]) => steel.push([beam(V(a, roofY(a) - 0.28, z), V(b, roofY(b) - 0.28, z), 0.14, 0.24, mats.steel), V(0, 5, z)]));
  });
  columns.forEach(x => {
    steel.push([beam(V(x, DECK - 0.14, FRONT - 0.2), V(x, DECK - 0.14, BACK + 0.35), 0.14, 0.28, mats.steel), V(x * 0.4, 5, 0)]);
    steel.push([beam(V(x, roofY(x) - 0.3, FRONT - 0.2), V(x, roofY(x) - 0.3, BACK + 0.35), 0.12, 0.22, mats.steel), V(x * 0.4, 6, 0)]);
  });
  // curved ribs of the central roof, front, back and middle frames
  [FRONT - 0.2, 0.6, BACK + 0.35].forEach(z => {
    for (let k = 0; k < 16; k++) {
      const a = -5.6 + k * 0.7, b = a + 0.7;
      steel.push([beam(V(a, roofY(a) - 0.2, z), V(b, roofY(b) - 0.2, z), 0.17, 0.26, mats.steel), V(0, 6, 0)]);
    }
  });
  [[-12.2, -9.2], [9.2, 12.2], [-5.3, -1.8]].forEach(([a, b]) => {
    steel.push([beam(V(a, 0.5, BACK + 0.4), V(b, DECK - 0.3, BACK + 0.4), 0.06, 0.06, mats.steel), V(0, 0, -4)]);
    steel.push([beam(V(b, 0.5, BACK + 0.4), V(a, DECK - 0.3, BACK + 0.4), 0.06, 0.06, mats.steel), V(0, 0, -4)]);
  });
  steel.forEach(([m, from], i) => part(m, span(STEEL, i, steel.length, 0.24), from));

  /* ---------- open-web floor trusses and decking ---------- */
  const truss = [];
  for (let x = -12; x <= 12.01; x += 0.6) {
    const g = new THREE.Group();
    g.add(beam(V(0, 0.1, BACK + 0.4), V(0, 0.1, FRONT - 0.25), 0.1, 0.07, mats.lumber), beam(V(0, -0.34, BACK + 0.4), V(0, -0.34, FRONT - 0.25), 0.1, 0.07, mats.lumber));
    for (let k = 0; k < 12; k++) {
      const z = BACK + 0.4 + k * 0.64, up = k % 2 === 0;
      g.add(beam(V(0, up ? -0.34 : 0.1, z), V(0, up ? 0.1 : -0.34, z + 0.64), 0.07, 0.05, mats.lumber));
    }
    g.position.set(x, DECK - 0.05, 0);
    truss.push(g);
  }
  truss.forEach((g, i) => part(g, span(FLOOR, i, truss.length, 0.2), V(0, 2.5, i % 2 ? 6 : -6)));
  [[-9.1, 6.3], [-3.7, 4.2], [0.5, 4.2], [4.5, 3.6], [9.3, 6.0]].forEach(([x, w], i) =>
    part(box(w, 0.1, FRONT - BACK + 0.5, x, DECK + 0.14, 0.2, mats.lumber), [2.45 + i * 0.05, 2.7 + i * 0.05], V(0, 3, 0)));

  /* ---------- stud walls with rough openings, framed flat then tilted up ---------- */
  const walls = [
    // [x, z, rotation, length, base, height, openings]
    [-9.2, BACK + 0.55, Math.PI, 5.8, DECK + 0.2, 2.65, [[0.8, 2.6, 0.7, 2.1], [3.6, 5.0, 0.7, 2.1]]],
    [0, BACK + 0.55, Math.PI, 10.2, DECK + 0.2, 3.5, [[1.0, 3.4, 0.5, 2.5], [6.6, 9.2, 0.5, 2.5]]],
    [9.2, BACK + 0.55, Math.PI, 5.8, DECK + 0.2, 2.7, [[1.2, 4.4, 0.7, 2.1]]],
    [-12.2, 0, -Math.PI / 2, 7.4, DECK + 0.2, 2.6, [[2.0, 5.4, 0.7, 2.0]]],
    [12.2, 0, Math.PI / 2, 7.4, DECK + 0.2, 2.65, [[1.4, 6.0, 0.5, 2.1]]],
    [-5.7, -1.1, Math.PI / 2, 5.4, DECK + 0.2, 3.0, [[3.4, 4.6, 0, 2.3]]],
    [5.7, -1.1, -Math.PI / 2, 5.4, DECK + 0.2, 3.0, [[0.8, 2.0, 0, 2.3]]]
  ];
  walls.forEach(([x, z, angle, length, base, height, openings], w) => {
    const hinge = new THREE.Group();
    hinge.position.set(x, base, z);
    hinge.rotation.y = angle;
    const leaf = new THREE.Group();
    hinge.add(leaf);
    hinge.userData.leaf = leaf;
    const x0 = -length / 2;
    const stud = (sx, y0, y1) => { if (y1 - y0 > 0.05) leaf.add(box(0.065, y1 - y0, 0.14, sx, (y0 + y1) / 2, 0, mats.wood)); };
    leaf.add(box(length, 0.08, 0.15, 0, 0.04, 0, mats.wood), box(length, 0.1, 0.15, 0, height - 0.05, 0, mats.wood));
    for (let s = 0; s <= length + 0.01; s += 0.44) {
      const o = openings.find(([a, b]) => s > a - 0.02 && s < b + 0.02);
      if (!o) stud(x0 + s, 0.08, height - 0.1);
      else {
        stud(x0 + s, 0.08, o[2]);
        stud(x0 + s, o[3] + 0.2, height - 0.1);
      }
    }
    openings.forEach(([a, b, sill, head]) => {
      stud(x0 + a, 0.08, height - 0.1);
      stud(x0 + b, 0.08, height - 0.1);
      leaf.add(box(b - a, 0.22, 0.16, x0 + (a + b) / 2, head + 0.1, 0, mats.lumber));
      if (sill > 0.1) leaf.add(box(b - a, 0.07, 0.15, x0 + (a + b) / 2, sill, 0, mats.wood));
    });
    part(hinge, span(WALL, w, walls.length, 0.22), V(0, 0, 0));

    /* cedar cladding and windows outside the studs */
    const skin = new THREE.Group();
    skin.position.set(x, base, z);
    skin.rotation.y = angle;
    const panel = (a, b, y0, y1, material, depth, offset) => {
      if (b - a > 0.04 && y1 - y0 > 0.04) skin.add(box(b - a, y1 - y0, depth, x0 + (a + b) / 2, (y0 + y1) / 2, offset, material));
    };
    let at = 0;
    openings.forEach(([a, b, sill, head]) => {
      panel(at, a, -0.1, height, mats.cedar, 0.07, 0.12);
      panel(a, b, -0.1, sill, mats.cedar, 0.07, 0.12);
      panel(a, b, head, height, mats.cedar, 0.07, 0.12);
      panel(a + 0.05, b - 0.05, sill + 0.05, head - 0.05, mats.glass, 0.03, 0.08);
      [a, (a + b) / 2, b].forEach(m => panel(m - 0.03, m + 0.03, sill, head, mats.frame, 0.1, 0.1));
      at = b;
    });
    panel(at, length, -0.1, height, mats.cedar, 0.07, 0.12);
    part(skin, span(SKIN, w, walls.length + 6, 0.26), V(Math.sin(angle), 0.1, Math.cos(angle)).multiplyScalar(2));
  });

  /* ---------- lake-side curtain glazing, bay by bay ---------- */
  const bays = [];
  for (let i = 0; i < columns.length - 1; i++) {
    const a = columns[i] + 0.1, b = columns[i + 1] - 0.1;
    if (b - a < 1) continue;
    [[DECK + 0.22, null, FRONT - 0.75], [0.5, DECK - 0.55, FRONT - 1.7]].forEach(([y0, y1, z], level) => {
      const g = new THREE.Group();
      const n = Math.max(1, Math.round((b - a) / 1.15));
      for (let k = 0; k < n; k++) {
        const l = a + ((b - a) * k) / n, r = a + ((b - a) * (k + 1)) / n, m = (l + r) / 2;
        const top = y1 ?? roofY(m) - 0.45;
        g.add(box(r - l - 0.06, top - y0, 0.04, m, (y0 + top) / 2, z, mats.glass), box(0.07, top - y0, 0.09, l, (y0 + top) / 2, z, mats.frame));
        g.add(box(r - l, 0.08, 0.09, m, top, z, mats.frame), box(r - l, 0.06, 0.09, m, y0 + (top - y0) * 0.68, z, mats.frame));
      }
      g.add(box(0.07, (y1 ?? roofY(b) - 0.45) - y0, 0.09, b, (y0 + (y1 ?? roofY(b) - 0.45)) / 2, z, mats.frame));
      bays.push([g, level]);
    });
  }
  bays.forEach(([g], i) => part(g, span([4.2, 4.92], i, bays.length, 0.22), V(0, 0, 1.8)));

  /* ---------- timber roof framing ---------- */
  const joists = [];
  roofs.forEach((r, which) => {
    if (which === 1) {
      for (let x = r.x0 - 0.2; x <= r.x1 + 0.21; x += 0.5) joists.push(beam(V(x, roofY(x), BACK - 0.5), V(x, roofY(x), FRONT + 1.05), 0.13, 0.17, mats.wood));
    } else {
      for (let x = r.x0; x <= r.x1 + 0.01; x += 0.55) joists.push(beam(V(x, roofY(x), BACK - 0.4), V(x, roofY(x), FRONT + 0.9), 0.09, 0.2, mats.wood));
    }
  });
  joists.forEach((g, i) => part(g, span(ROOF, i, joists.length + 6, 0.2), V(0, 4.5, 0)));

  // fascia, soffit decking and standing-seam metal, laid strip by strip
  const strips = [];
  roofs.forEach((r, which) => {
    const n = which === 1 ? 16 : 6, left = r.x0 - 0.35, step = (r.x1 + 0.35 - left) / n;
    for (let k = 0; k < n; k++) {
      const a = left + k * step, b = a + step, ya = roofY(a), yb = roofY(b);
      const g = new THREE.Group();
      const len = BACK - 0.65, far = FRONT + (which === 1 ? 1.25 : 1.05);
      g.add(beam(V(a, ya + 0.15, (len + far) / 2), V(b + 0.02, yb + 0.15, (len + far) / 2), far - len, 0.07, mats.lumber));
      g.add(beam(V(a, ya + 0.24, (len + far) / 2), V(b + 0.02, yb + 0.24, (len + far) / 2), far - len + 0.1, 0.09, mats.roof));
      g.add(beam(V(a, ya + 0.1, far), V(b + 0.02, yb + 0.1, far), 0.1, 0.34, mats.fascia));
      g.add(beam(V(a, ya + 0.1, len), V(b + 0.02, yb + 0.1, len), 0.1, 0.34, mats.fascia));
      strips.push(g);
    }
  });
  strips.forEach((g, i) => part(g, span([3.72, 4.6], i, strips.length, 0.16), V(0, 1.1, 0)));

  /* ---------- deck rail on the lake side ---------- */
  for (let x = -12.3; x <= 12.31; x += 0.82) part(box(0.08, 1.0, 0.08, x, DECK + 0.7, FRONT + 0.42, mats.lumber), span([2.7, 3.0], (x + 12.3) / 0.82, 31, 0.1), V(0, 1.5, 1));
  [1.18, 0.75].forEach((h, i) => part(beam(V(-12.35, DECK + h, FRONT + 0.42), V(12.35, DECK + h, FRONT + 0.42), 0.1, 0.08, mats.lumber), [2.82 + i * 0.05, 3.05 + i * 0.05], V(0, 0, 3)));

  /* ---------- tower crane with a bundle that rides the build ---------- */
  const crane = new THREE.Group();
  const mast = (a, b, t = 0.12) => crane.add(beam(a, b, t, t, mats.crane));
  const H = 17;
  [[-0.35, -0.35], [0.35, -0.35], [0.35, 0.35], [-0.35, 0.35]].forEach(([x, z]) => mast(V(x, 0, z), V(x, H, z)));
  for (let y = 0; y < H; y += 1.1) {
    mast(V(-0.35, y, 0.35), V(0.35, y + 1.1, 0.35), 0.05);
    mast(V(0.35, y, -0.35), V(0.35, y + 1.1, 0.35), 0.05);
    mast(V(-0.35, y, 0.35), V(-0.35, y + 1.1, -0.35), 0.05);
  }
  mast(V(0, H, 0), V(-15, H, 0), 0.16);
  mast(V(0, H + 0.9, 0), V(-15, H, 0), 0.05);
  mast(V(0, H, 0), V(0, H + 1.8, 0), 0.18);
  mast(V(0, H + 1.8, 0), V(-9, H, 0), 0.04);
  mast(V(0, H, 0), V(4, H, 0), 0.18);
  mast(V(0, H + 1.8, 0), V(4, H, 0), 0.04);
  crane.add(box(1.2, 0.8, 0.9, 3.6, H - 0.35, 0, mats.concrete));
  for (let x = 0; x > -15; x -= 1.2) mast(V(x, H, 0), V(x - 0.6, H + 0.45 * (1 + x / 15), 0), 0.04);
  const cable = beam(V(0, 0, 0), V(0, 0, 1), 0.025, 0.025, mats.cable);
  const load = new THREE.Group();
  for (let i = 0; i < 4; i++) load.add(box(3.2, 0.1, 0.22, 0, i * 0.12, (i % 2) * 0.16, mats.wood));
  crane.add(cable, load);
  crane.position.set(14.2, 0, -6.5);
  crane.rotation.y = -0.45;
  house.add(crane);

  /* ---------- drawing lines: the edges of the structure, shown while it is still a model ---------- */
  house.updateMatrixWorld(true);
  const segments = [];
  const edges = new THREE.EdgesGeometry(unit).attributes.position.array;
  parts.forEach(object => {
    if (object.userData.when[0] >= ROOF[1]) return;
    object.traverse(node => {
      if (!node.isMesh || node.material === mats.glass || node.material === mats.cedar || node.material === mats.roof) return;
      for (let i = 0; i < edges.length; i += 6) {
        const a = V(edges[i], edges[i + 1], edges[i + 2]).applyMatrix4(node.matrixWorld);
        const b = V(edges[i + 3], edges[i + 4], edges[i + 5]).applyMatrix4(node.matrixWorld);
        segments.push({ a, b, key: a.y + b.y + (a.x + b.x) * 0.08 });
      }
    });
  });
  segments.sort((p, q) => p.key - q.key);
  const points = new Float32Array(segments.length * 6);
  segments.forEach((s, i) => points.set([s.a.x, s.a.y, s.a.z, s.b.x, s.b.y, s.b.z], i * 6));
  const lineGeometry = new THREE.BufferGeometry();
  lineGeometry.setAttribute('position', new THREE.BufferAttribute(points, 3));
  const lines = new THREE.LineSegments(lineGeometry, new THREE.LineBasicMaterial({ color: 0xa8e6ff, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));

  const clamp = t => Math.min(1, Math.max(0, t));
  const ease = t => 1 - Math.pow(1 - t, 3);
  const settle = t => 1 + 2.2 * Math.pow(t - 1, 3) + 1.2 * Math.pow(t - 1, 2);

  const update = (build, now = 0) => {
    for (const o of parts) {
      const { when, from, home, scale, leaf } = o.userData;
      const t = clamp((build - when[0]) / (when[1] - when[0]));
      o.visible = t > 0;
      if (!o.visible) continue;
      o.position.copy(home).addScaledVector(from, 1 - ease(t));
      const grow = leaf ? 1 : 0.55 + 0.45 * ease(t);
      o.scale.copy(scale).multiplyScalar(grow);
      if (leaf) leaf.rotation.x = (Math.PI / 2) * (1 - settle(t));
    }
    // the crane leaves once the envelope is closed
    crane.visible = build > 1.15 && build < 4.45;
    const reach = -6 - 5 * Math.sin(build * 2.3), hang = 6.2 + 2.2 * Math.sin(build * 5.2) + Math.sin(now / 1400) * 0.12;
    load.position.set(reach, H - hang, 0);
    load.rotation.y = Math.sin(now / 2600) * 0.35;
    cable.position.set(reach, H - hang / 2, 0);
    cable.rotation.set(Math.PI / 2, 0, 0);
    cable.scale.set(0.025, 0.025, hang);
  };

  return { house, lines, lineCount: segments.length * 2, update, load, crane, glass: mats.glass, paint, speckle, rnd };
};
