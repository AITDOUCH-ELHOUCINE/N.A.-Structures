/* From drawings to the jobsite: a residence that is drawn, modelled, prefabricated, delivered and raised, driven by scroll. */
(() => {
  if (window.__jobsite) return; window.__jobsite = 1;
  const root = document.querySelector('.tl3d'), canvas = document.getElementById('jobsite');
  if (!root || !canvas || typeof THREE === 'undefined') return;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const mix = (a, b, t) => a + (b - a) * t;
  const ease = t => 1 - Math.pow(1 - t, 3);
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  let seed = 11;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true }); } catch (error) { return; }
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0xcfdbe2, 55, 150);

  /* ---------- textures ---------- */
  const paint = (size, draw, repeat) => {
    const c = document.createElement('canvas'); c.width = c.height = size;
    draw(c.getContext('2d'), size);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
    if (repeat) t.repeat.set(repeat, repeat);
    return t;
  };
  const speckle = (g, s, base, tones, n, w, h) => {
    g.fillStyle = base; g.fillRect(0, 0, s, s);
    for (let i = 0; i < n; i++) { g.fillStyle = tones[i % tones.length]; g.globalAlpha = 0.25 + rnd() * 0.5; g.fillRect(rnd() * s, rnd() * s, 1 + rnd() * w, 1 + rnd() * h); }
    g.globalAlpha = 1;
  };
  const woodTex = paint(256, (g, s) => speckle(g, s, '#d9b377', ['#b98d50', '#e9c993', '#a87b42', '#f0d6a6'], 900, 60, 2));
  const sheetTex = paint(256, (g, s) => {
    speckle(g, s, '#1f6b37', ['#175a2c', '#2b7d45', '#12491f'], 2200, 4, 4);
    g.strokeStyle = 'rgba(220,240,215,.38)'; g.lineWidth = 2; g.strokeRect(1, 1, s - 2, s - 2);
    g.fillStyle = 'rgba(235,245,230,.55)'; g.font = '700 17px Arial';
    for (let y = 52; y < s; y += 96) g.fillText('N.A. STRUCTURES', 54, y);
  });
  const concreteTex = paint(256, (g, s) => speckle(g, s, '#a9a8a2', ['#8f8e88', '#c1c0b9', '#7d7c77'], 2600, 4, 4));
  const gravelTex = paint(512, (g, s) => speckle(g, s, '#9b8b72', ['#6f624f', '#c0b095', '#857560', '#d5c8ad'], 9000, 5, 5), 7);
  const grassTex = paint(512, (g, s) => speckle(g, s, '#5d7a38', ['#486428', '#779549', '#39531f', '#8fa65a'], 11000, 3, 6), 26);

  const std = (o) => new THREE.MeshStandardMaterial(o);
  const MAT = {
    wood: std({ map: woodTex, roughness: 0.75 }),
    glulam: std({ map: woodTex, color: 0xc9975a, roughness: 0.6 }),
    sheet: std({ map: sheetTex, roughness: 0.7 }),
    roofdeck: std({ map: woodTex, color: 0xe6c58c, roughness: 0.85 }),
    concrete: std({ map: concreteTex, roughness: 0.95 }),
    steel: std({ color: 0x2b3033, metalness: 0.75, roughness: 0.42 }),
    dark: std({ color: 0x15181a, roughness: 0.6 }),
    white: std({ color: 0xe9ecea, roughness: 0.45, metalness: 0.2 }),
    yellow: std({ color: 0xf0b21c, roughness: 0.5, metalness: 0.3 }),
    glass: std({ color: 0x9fc3d6, roughness: 0.08, metalness: 0.6, transparent: true, opacity: 0.55 })
  };

  // one cluster of leaves on a transparent card: many of these make a believable crown
  const leafTex = paint(256, (g, s) => {
    for (let i = 0; i < 420; i++) {
      const a = rnd() * 6.283, r = Math.sqrt(rnd()) * s * 0.44, x = s / 2 + Math.cos(a) * r, y = s / 2 + Math.sin(a) * r;
      g.save(); g.translate(x, y); g.rotate(rnd() * 6.283);
      g.fillStyle = `hsl(${78 + rnd() * 34},${38 + rnd() * 24}%,${34 + rnd() * 34}%)`;
      g.beginPath(); g.ellipse(0, 0, 7 + rnd() * 6, 3 + rnd() * 3, 0, 0, 6.283); g.fill(); g.restore();
    }
  });
  // the drawing laid on the ground: walls, rooms, dimensions and title block (20 m x 12 m, centred on z = 0.5)
  const planTex = (() => {
    const c = document.createElement('canvas'); c.width = 2000; c.height = 1200;
    const g = c.getContext('2d'), X = x => (x + 10) * 100, Z = z => (z + 5.5) * 100;
    g.fillStyle = '#f4f2ea'; g.fillRect(0, 0, 2000, 1200);
    g.strokeStyle = 'rgba(40,90,140,.16)'; g.lineWidth = 2;
    for (let i = 0; i <= 2000; i += 50) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 1200); g.stroke(); }
    for (let i = 0; i <= 1200; i += 50) { g.beginPath(); g.moveTo(0, i); g.lineTo(2000, i); g.stroke(); }
    const rooms = [[-3.6, -3.1, 7.2, 5.4], [-8, -2, 4.2, 5.2], [3.7, -2.9, 4, 6.2], [-0.5, 2.3, 3, 2.2]];
    rooms.forEach(([x, z, w, d]) => {
      g.strokeStyle = '#1c3550'; g.lineWidth = 9; g.strokeRect(X(x), Z(z), w * 100, d * 100);
      g.lineWidth = 3; g.strokeRect(X(x) + 18, Z(z) + 18, w * 100 - 36, d * 100 - 36);
      g.beginPath(); g.moveTo(X(x + w * 0.55), Z(z)); g.lineTo(X(x + w * 0.55), Z(z + d * 0.6)); g.moveTo(X(x), Z(z + d * 0.6)); g.lineTo(X(x + w), Z(z + d * 0.6)); g.stroke();
    });
    g.strokeStyle = '#37620f'; g.fillStyle = '#37620f'; g.lineWidth = 3; g.font = '500 30px Arial'; g.textAlign = 'center';
    [[-8, 7.7, -4.5], [-3.6, 3.6, -4.5], [3.7, 7.7, -4.5]].forEach(([a, b, z]) => {
      g.beginPath(); g.moveTo(X(a), Z(z)); g.lineTo(X(b), Z(z)); g.stroke();
      [a, b].forEach(v => { g.beginPath(); g.moveTo(X(v), Z(z) - 16); g.lineTo(X(v), Z(z) + 16); g.stroke(); });
      g.fillText((b - a).toFixed(2) + ' m', X((a + b) / 2), Z(z) - 14);
    });
    g.fillStyle = '#1c3550'; g.textAlign = 'right'; g.font = '700 40px Arial'; g.fillText('N.A. STRUCTURES', 1950, 1120);
    g.font = '400 28px Arial'; g.fillText('Structural framing plan', 1950, 1165);
    g.strokeStyle = '#1c3550'; g.lineWidth = 5; g.strokeRect(14, 14, 1972, 1172);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
  })();

  /* ---------- sky and light ---------- */
  scene.background = (() => {
    const c = document.createElement('canvas'); c.width = 4; c.height = 256;
    const g = c.getContext('2d'), grad = g.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, '#c9d1de'); grad.addColorStop(0.5, '#e2e5ea'); grad.addColorStop(1, '#f1f2ee');
    g.fillStyle = grad; g.fillRect(0, 0, 4, 256);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  })();
  scene.fog.color.set(0xdde2e2); scene.fog.near = 60; scene.fog.far = 190;
  scene.add(new THREE.HemisphereLight(0xeef3ff, 0x7a7258, 1.8));
  const sun = new THREE.DirectionalLight(0xfff0d4, 2.5);
  sun.position.set(-18, 26, 20); sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03;
  Object.assign(sun.shadow.camera, { left: -22, right: 22, top: 22, bottom: -22, near: 1, far: 80 });
  scene.add(sun);

  /* ---------- site ---------- */
  const flat = (geo, mat, y) => { const m = new THREE.Mesh(geo, mat); m.rotation.x = -Math.PI / 2; m.position.y = y; m.receiveShadow = true; scene.add(m); return m; };
  flat(new THREE.CircleGeometry(140, 64), std({ map: grassTex, roughness: 1 }), -0.02);
  flat(new THREE.CircleGeometry(15.5, 48), std({ map: gravelTex, roughness: 1 }), 0);
  // trees: crowns made of leaf cards around trunks, in a belt behind and beside the site, plus shrubs at its edge
  const dummy = new THREE.Object3D(), tint = new THREE.Color();
  const treeN = 120, leaves = 64, shrubs = 150, tufts = 2600;
  const leafMat = std({ map: leafTex, alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.9, emissive: 0x1d2b10, emissiveMap: leafTex });
  const card = new THREE.PlaneGeometry(1.5, 1.5);
  const trunk = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.11, 0.2, 2.6, 6), std({ color: 0x57452f, roughness: 1 }), treeN);
  const crown = new THREE.InstancedMesh(card, leafMat, treeN * leaves + shrubs * 8 + tufts);
  let n = 0;
  const leaf = (x, y, z, s, light, rx, ry) => {
    dummy.position.set(x, y, z); dummy.scale.setScalar(s); dummy.rotation.set(rx, ry, rnd() * 6.283); dummy.updateMatrix();
    crown.setMatrixAt(n, dummy.matrix); crown.setColorAt(n++, tint.setHSL(0.22 + rnd() * 0.08, 0.35, light));
  };
  for (let i = 0; i < treeN; i++) {
    const a = (i / treeN) * Math.PI * 2 + rnd() * 0.08, far = Math.sin(a) > 0.15 ? 40 : 21, r = far + rnd() * 22, x = Math.cos(a) * r, z = Math.sin(a) * r, s = 1 + rnd() * 1.1;
    dummy.position.set(x, 1.3 * s, z); dummy.scale.setScalar(s); dummy.rotation.set(0, 0, 0); dummy.updateMatrix(); trunk.setMatrixAt(i, dummy.matrix);
    const hue = 0.52 + rnd() * 0.3;
    for (let k = 0; k < leaves; k++) {
      const u = rnd() * 6.283, v = rnd() * 2 - 1, rr = Math.cbrt(rnd()) * Math.sqrt(1 - v * v);
      leaf(x + Math.cos(u) * rr * 1.7 * s, (3.4 + v * 1.9) * s, z + Math.sin(u) * rr * 1.7 * s, s * (0.55 + rnd() * 0.45), hue + v * 0.2, (rnd() - 0.5) * 1.6, rnd() * 6.283);
    }
  }
  for (let i = 0; i < shrubs; i++) {
    const a = rnd() * 6.283, r = 15.4 + rnd() * 4.5 * (Math.sin(a) > 0.5 ? 0.3 : 1), x = Math.cos(a) * r, z = Math.sin(a) * r, s = 0.45 + rnd() * 0.5;
    for (let k = 0; k < 8; k++) leaf(x + (rnd() - 0.5) * s, 0.15 + rnd() * s * 0.7, z + (rnd() - 0.5) * s, s * 0.8, 0.55 + rnd() * 0.3, (rnd() - 0.5), rnd() * 6.283);
  }
  for (let i = 0; i < tufts; i++) {
    const a = rnd() * 6.283, r = 14.2 + Math.pow(rnd(), 1.6) * 12;
    leaf(Math.cos(a) * r, 0.09, Math.sin(a) * r, 0.18 + rnd() * 0.22, 0.6 + rnd() * 0.35, (rnd() - 0.5) * 0.4, rnd() * 6.283);
  }
  trunk.castShadow = crown.castShadow = true;
  crown.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: leafTex, alphaTest: 0.45 });
  crown.frustumCulled = trunk.frustumCulled = false;
  scene.add(trunk, crown);
  // wooded hills on the horizon
  const ridge = (radius, height, color, shift) => {
    const g = new THREE.CylinderGeometry(radius, radius, 1, 180, 1, true), pos = g.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const a = Math.atan2(pos.getZ(i), pos.getX(i));
      const h = height * (0.55 + 0.25 * Math.sin(a * 3 + shift) + 0.14 * Math.sin(a * 7 + shift * 2) + 0.07 * Math.sin(a * 17));
      pos.setY(i, pos.getY(i) > 0 ? h : -1);
    }
    scene.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color, side: THREE.BackSide })));
  };
  ridge(92, 17, 0x7f9a74, 1.2);
  ridge(125, 34, 0xa3b6a8, 4.0);

  /* ---------- the residence: every part has the moment (0..6) at which it is set in place ---------- */
  const parts = {}; // material name -> list of {p, q, s, t}
  const part = (mat, sx, sy, sz, x, y, z, t, rx = 0, ry = 0, rz = 0) =>
    (parts[mat] = parts[mat] || []).push({ p: V(x, y, z), q: new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), s: V(sx, sy, sz), t });
  // a member from a to b
  const beam = (mat, a, b, w, h, t) => {
    const d = b.clone().sub(a), q = new THREE.Quaternion().setFromUnitVectors(V(1, 0, 0), d.clone().normalize());
    (parts[mat] = parts[mat] || []).push({ p: a.clone().add(b).multiplyScalar(0.5), q, s: V(d.length(), h, w), t });
  };
  const outlines = [];
  // wall along local x, from a to b, with openings [from, to, sill, head] in metres along the wall
  const wall = (ax, az, bx, bz, y, h, holes, t0) => {
    const len = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / len, uz = (bz - az) / len, ry = -Math.atan2(uz, ux);
    const nx = -uz, nz = ux;
    const at = (d, yy, off) => V(ax + ux * d + nx * (off || 0), yy, az + uz * d + nz * (off || 0));
    beam('wood', at(0, y + 0.05), at(len, y + 0.05), 0.18, 0.1, t0);
    for (let d = 0.05, i = 0; d <= len; d += 0.45, i++) {
      const hole = holes.find(o => d > o[0] && d < o[1]);
      const t = t0 + 0.05 + (d / len) * 0.35;
      if (!hole) part('wood', 0.07, h - 0.2, 0.15, at(d, 0).x, y + h / 2, at(d, 0).z, t, 0, ry);
      else {
        if (hole[2] > 0.2) part('wood', 0.07, hole[2] - 0.1, 0.15, at(d, 0).x, y + hole[2] / 2, at(d, 0).z, t, 0, ry);
        part('wood', 0.07, h - hole[3] - 0.15, 0.15, at(d, 0).x, y + hole[3] + (h - hole[3]) / 2, at(d, 0).z, t, 0, ry);
      }
    }
    holes.forEach(o => {
      beam('glulam', at(o[0], y + o[3]), at(o[1], y + o[3]), 0.19, 0.22, t0 + 0.25);
      if (o[2] > 0.2) beam('wood', at(o[0], y + o[2]), at(o[1], y + o[2]), 0.17, 0.08, t0 + 0.25);
      [o[0], o[1]].forEach(d => part('wood', 0.1, h - 0.1, 0.16, at(d, 0).x, y + h / 2, at(d, 0).z, t0 + 0.2, 0, ry));
    });
    beam('wood', at(0, y + h - 0.05), at(len, y + h - 0.05), 0.18, 0.12, t0 + 0.42);
    // sheathing panels on the outer face, cut around the openings
    const cuts = [...new Set([0, len, ...holes.flatMap(o => [o[0], o[1]])])].sort((p, q) => p - q);
    for (let i = 0; i < cuts.length - 1; i++) {
      const hole = holes.find(o => cuts[i] >= o[0] - 1e-6 && cuts[i + 1] <= o[1] + 1e-6);
      const bands = hole ? [[0, hole[2]], [hole[3], h]] : [[0, h]];
      const n = Math.max(1, Math.round((cuts[i + 1] - cuts[i]) / 1.2)), step = (cuts[i + 1] - cuts[i]) / n;
      for (let k = 0; k < n; k++) bands.forEach(([lo, hi]) => {
        if (hi - lo < 0.12) return;
        const d = cuts[i] + step * (k + 0.5), c = at(d, y + (lo + hi) / 2, 0.1);
        part('sheet', step - 0.015, hi - lo - 0.01, 0.04, c.x, c.y, c.z, t0 + 0.55 + (d / len) * 0.3, 0, ry);
      });
    }
  };
  // gable roof of trusses; ridge along x when axis is 'x'
  const roof = (cx, cz, along, span, y, rise, axis, t0, deck) => {
    const P = (u, v, w) => axis === 'x' ? V(cx + u, y + v, cz + w) : V(cx + w, y + v, cz + u);
    const half = span / 2 + 0.35, n = Math.round(along / 0.55);
    for (let i = 0; i <= n; i++) {
      const u = -along / 2 + (along * i) / n, t = t0 + (i / n) * 0.55;
      beam('wood', P(u, 0.06, -half), P(u, 0.06, half), 0.07, 0.12, t);
      beam('wood', P(u, 0.06, -half), P(u, rise, 0), 0.07, 0.13, t);
      beam('wood', P(u, 0.06, half), P(u, rise, 0), 0.07, 0.13, t);
      beam('wood', P(u, 0.06, 0), P(u, rise, 0), 0.06, 0.08, t);
      [-1, 1].forEach(sg => {
        beam('wood', P(u, 0.06, sg * half * 0.34), P(u, rise * 0.66, sg * half * 0.34), 0.05, 0.07, t);
        beam('wood', P(u, 0.06, 0), P(u, rise * 0.5, sg * half * 0.5), 0.05, 0.07, t);
      });
    }
    beam('glulam', P(-along / 2, rise + 0.03, 0), P(along / 2, rise + 0.03, 0), 0.12, 0.2, t0 + 0.6);
    for (let k = 1; k < 5; k++) [-1, 1].forEach(sg => beam('wood', P(-along / 2, rise * (1 - k / 5) + 0.12, sg * half * k / 5), P(along / 2, rise * (1 - k / 5) + 0.12, sg * half * k / 5), 0.07, 0.05, t0 + 0.62));
    if (deck) {
      const slope = Math.atan2(rise, half), l = Math.hypot(rise, half), cols = Math.round(along / 1.2);
      for (let i = 0; i < cols; i++) for (let k = 0; k < 2; k++) {
        const u = -along / 2 + (along / cols) * (i + 0.5), f = (k + 0.5) / 2, c = P(u, rise * (1 - f) + 0.2, -half * f);
        const w = along / cols - 0.02, d = l / 2 - 0.02;
        if (axis === 'x') part('roofdeck', w, 0.04, d, c.x, c.y, c.z, t0 + 0.7 + (i / cols) * 0.2, -slope, 0, 0);
        else part('roofdeck', d, 0.04, w, c.x, c.y, c.z, t0 + 0.7 + (i / cols) * 0.2, 0, 0, slope);
      }
    }
    outlines.push([P(-along / 2, 0, -half), P(-along / 2, rise, 0)], [P(-along / 2, rise, 0), P(-along / 2, 0, half)], [P(along / 2, 0, -half), P(along / 2, rise, 0)], [P(along / 2, rise, 0), P(along / 2, 0, half)], [P(-along / 2, rise, 0), P(along / 2, rise, 0)]);
  };
  // gable end infill, sheathed in stepped strips
  const gable = (cx, cz, span, y, rise, axis, t) => {
    const n = 6;
    for (let k = 0; k < n; k++) {
      const h = rise / n, w = span * (1 - (k + 0.55) / n);
      if (axis === 'z') part('sheet', w, h, 0.05, cx, y + h * (k + 0.5), cz, t + k * 0.04);
      else part('sheet', 0.05, h, w, cx, y + h * (k + 0.5), cz, t + k * 0.04);
    }
  };
  const wing = ({ x, z, w, d, base, floors, rise, axis, t, holes = {}, deck, ends = [] }) => {
    const x0 = x - w / 2, x1 = x + w / 2, z0 = z - d / 2, z1 = z + d / 2;
    // foundation and floor
    [[x, z1, w, 0.28], [x, z0, w, 0.28], [x0, z, 0.28, d], [x1, z, 0.28, d]].forEach(([px, pz, sx, sz], i) => part('concrete', sx, base, sz, px, base / 2, pz, 1.9 + i * 0.07 + t * 0.2));
    for (let px = x0 + 0.3; px < x1; px += 0.6) part('wood', 0.07, 0.24, d - 0.3, px, base + 0.12, z, 3.9 + t * 0.5);
    part('roofdeck', w, 0.06, d, x, base + 0.27, z, 4.05 + t * 0.5);
    let y = base + 0.3;
    for (let f = 0; f < floors; f++) {
      const start = 4.15 + f * 0.45 + t * 0.4;
      const auto = len => { const out = [], n = Math.floor(len / 2.1); for (let i = 0; i < n; i++) { const c = (len / n) * (i + 0.5); out.push([c - 0.55, c + 0.55, 0.75, 2.05]); } return out; };
      wall(x0, z1, x1, z1, y, 2.55, holes.front || auto(w), start);
      wall(x1, z1, x1, z0, y, 2.55, holes.right || auto(d), start + 0.06);
      wall(x1, z0, x0, z0, y, 2.55, auto(w), start + 0.1);
      wall(x0, z0, x0, z1, y, 2.55, auto(d), start + 0.14);
      y += 2.55;
      if (f < floors - 1) { for (let px = x0 + 0.3; px < x1; px += 0.55) part('glulam', 0.07, 0.22, d, px, y + 0.11, z, start + 0.4); y += 0.24; }
    }
    [[x0, z0], [x1, z0], [x1, z1], [x0, z1]].forEach(([px, pz], i, all) => {
      const nx = all[(i + 1) % 4];
      outlines.push([V(px, base, pz), V(px, y, pz)], [V(px, base, pz), V(nx[0], base, nx[1])], [V(px, y, pz), V(nx[0], y, nx[1])]);
    });
    const span = axis === 'x' ? d : w, along = axis === 'x' ? w : d;
    roof(x, z, along, span, y, rise, axis, 4.75 + t * 0.35, deck);
    ends.forEach(side => {
      if (axis === 'z') gable(x, side > 0 ? z1 + 0.1 : z0 - 0.1, w, y, rise, 'z', 5.4);
      else gable(side > 0 ? x1 + 0.1 : x0 - 0.1, z, d, y, rise, 'x', 5.4);
    });
  };
  wing({ x: 0, z: -0.4, w: 7.2, d: 5.4, base: 1.15, floors: 2, rise: 2.1, axis: 'x', t: 0, ends: [-1, 1] });
  wing({ x: -5.9, z: 0.6, w: 4.2, d: 5.2, base: 0.55, floors: 1, rise: 2.0, axis: 'z', t: 0.15, ends: [1, -1], holes: { front: [[0.8, 3.4, 0.6, 2.15]] } });
  wing({ x: 5.7, z: 0.2, w: 4.0, d: 6.2, base: 0.9, floors: 1, rise: 1.9, axis: 'z', t: 0.3, ends: [1], deck: true });
  wing({ x: 1.0, z: 3.4, w: 3.0, d: 2.2, base: 1.15, floors: 1, rise: 1.45, axis: 'z', t: 0.4, ends: [1], holes: { front: [[0.45, 2.55, 0.35, 2.15]] } });
  // chimney, steel posts and beam of the porch
  for (let i = 0; i < 9; i++) part('sheet', 0.9, 0.86, 0.9, -2.5, 1.45 + i * 0.86, -1.2, 4.5 + i * 0.1);
  part('concrete', 1.05, 0.12, 1.05, -2.5, 9.2, -1.2, 5.6);
  [-3.4, -1.7].forEach(px => part('steel', 0.14, 3.7, 0.14, px, 1.85, 3.9, 4.35));
  part('steel', 3.0, 0.24, 0.16, -2.2, 3.75, 3.9, 4.55);
  for (let px = -3.4; px <= -0.8; px += 0.45) beam('wood', V(px, 3.95, 2.3), V(px, 3.9, 4.2), 0.07, 0.18, 4.7 + (px + 3.4) * 0.05);
  [-2.1, 2.1].forEach(px => part('steel', 0.16, 5.2, 0.16, px, 3.8, 2.28, 4.3));
  part('steel', 7.3, 0.26, 0.18, 0, 3.98, 2.28, 4.45);

  // long timber porch with its own truss roof on posts, and the garage openings in the foundation
  [3.5, 5.0, 6.5, 8.0].forEach((px, i) => part('glulam', 0.16, 2.9, 0.16, px, 1.45, 5.35, 4.55 + i * 0.04));
  beam('glulam', V(3.4, 2.95, 5.35), V(8.1, 2.95, 5.35), 0.18, 0.2, 4.75);
  for (let px = 3.45; px <= 8.1; px += 0.46) {
    const t = 5.0 + (px - 3.45) * 0.08;
    beam('wood', V(px, 3.0, 3.35), V(px, 3.0, 5.6), 0.06, 0.1, t);
    beam('wood', V(px, 3.7, 3.35), V(px, 3.03, 5.6), 0.06, 0.1, t);
    beam('wood', V(px, 3.0, 4.2), V(px, 3.45, 4.2), 0.05, 0.06, t);
  }
  [[-6.9, 3.25, 1.2], [4.8, 3.35, 1.4], [6.8, 3.35, 1.4]].forEach(([x, z, w]) => part('dark', w, 0.46, 0.04, x, 0.27, z + 0.02, 2.4));

  // instanced meshes
  const unit = new THREE.BoxGeometry(1, 1, 1);
  const meshes = Object.entries(parts).map(([name, list]) => {
    const m = new THREE.InstancedMesh(unit, MAT[name], list.length);
    m.castShadow = m.receiveShadow = true; m.frustumCulled = false;
    scene.add(m);
    return { m, list };
  });
  const place = p => meshes.forEach(({ m, list }) => {
    list.forEach((o, i) => {
      const k = clamp((p - o.t) / 0.28), e = ease(k);
      dummy.position.set(o.p.x, o.p.y + (1 - e) * 2.4, o.p.z);
      dummy.quaternion.copy(o.q);
      dummy.scale.copy(o.s).multiplyScalar(k <= 0 ? 0 : 0.6 + 0.4 * e);
      dummy.updateMatrix(); m.setMatrixAt(i, dummy.matrix);
    });
    m.instanceMatrix.needsUpdate = true;
  });

  /* ---------- drawings, then the coordination model ---------- */
  const lines = (segments, color) => {
    const g = new THREE.BufferGeometry().setFromPoints(segments.flat());
    const l = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color, transparent: true, depthWrite: false }));
    scene.add(l); return l;
  };
  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(20, 12), new THREE.MeshBasicMaterial({ map: planTex, transparent: true, toneMapped: false }));
  sheet.rotation.x = -Math.PI / 2; sheet.position.set(0, 0.03, 0.5); scene.add(sheet);
  const foot = outlines.filter(([a, b]) => Math.abs(a.y - b.y) < 0.01 && a.y < 1.2).map(([a, b]) => [V(a.x, 0.08, a.z), V(b.x, 0.08, b.z)]);
  const footprint = lines(foot, 0x4f8a15);
  const model = lines(outlines, 0x1c4f8f), modelCount = outlines.length * 2;
  const ghost = new THREE.Group();
  [[0, 3.9, -0.4, 7.2, 5.4, 5.4], [-5.9, 1.95, 0.6, 4.2, 2.8, 5.2], [5.7, 2.3, 0.2, 4, 2.8, 6.2], [1, 2.6, 3.4, 3, 2.9, 2.2]].forEach(([x, y, z, w, h, d]) => {
    const m = new THREE.Mesh(unit, new THREE.MeshBasicMaterial({ color: 0x78c24a, transparent: true, opacity: 0, depthWrite: false }));
    m.position.set(x, y, z); m.scale.set(w, h, d); ghost.add(m);
  });
  scene.add(ghost);

  /* ---------- prefabricated bundles, the truck and the crane ---------- */
  const box = (group, mat, sx, sy, sz, x, y, z) => { const m = new THREE.Mesh(unit, MAT[mat]); m.scale.set(sx, sy, sz); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; group.add(m); return m; };
  const bundles = new THREE.Group(); scene.add(bundles);
  [[-7.5, 7.2], [-3.2, 8.2], [1.4, 8.4]].forEach(([x, z], n) => {
    [-1.2, 1.2].forEach(dx => box(bundles, 'dark', 0.15, 0.12, 1.8, x + dx, 0.06, z));
    if (n < 2) for (let i = 0; i < 5; i++) { box(bundles, 'sheet', 3.1, 0.1, 1.7, x, 0.2 + i * 0.2, z); box(bundles, 'wood', 3.14, 0.09, 1.74, x, 0.3 + i * 0.2, z); }
    else for (let i = 0; i < 7; i++) { const y = 0.2 + i * 0.1; box(bundles, 'wood', 3.4, 0.08, 0.1, x, y, z - 0.75); [-1, 1].forEach(s => { const m = box(bundles, 'wood', 1.85, 0.08, 0.1, x + s * 0.85, y, z - 0.25); m.rotation.y = s * 0.55; }); }
  });
  const truck = new THREE.Group(); scene.add(truck);
  box(truck, 'steel', 6.4, 0.2, 1.7, 0, 0.85, 0);
  box(truck, 'white', 1.5, 1.6, 1.85, 4.0, 1.5, 0);
  box(truck, 'glass', 0.06, 0.7, 1.6, 4.77, 1.85, 0);
  for (let i = 0; i < 4; i++) { box(truck, 'sheet', 5.4, 0.16, 1.55, -0.3, 1.05 + i * 0.27, 0); box(truck, 'wood', 5.45, 0.09, 1.6, -0.3, 1.18 + i * 0.27, 0); }
  [-2.4, -1.3, 2.4, 4.1].forEach(x => [-0.95, 0.95].forEach(z => { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.35, 18), MAT.dark); w.rotation.x = Math.PI / 2; w.position.set(x, 0.5, z); w.castShadow = true; truck.add(w); }));
  const crane = new THREE.Group(); crane.position.set(11.8, 0, -5.4); scene.add(crane);
  box(crane, 'yellow', 2.4, 0.7, 1.6, 0, 0.75, 0);
  [-0.9, 0.9].forEach(x => box(crane, 'dark', 0.7, 0.4, 2.2, x, 0.2, 0));
  const jib = new THREE.Group(); jib.position.y = 1.3; crane.add(jib);
  const boom = box(jib, 'yellow', 10.4, 0.3, 0.3, -3.7, 3.8, 0); boom.rotation.z = -0.8;
  const cable = box(jib, 'dark', 0.04, 3.4, 0.04, -7.3, 5.8, 0);
  const load = new THREE.Group(); jib.add(load); load.position.set(-7.3, 4.0, 0);
  box(load, 'wood', 3.2, 0.1, 0.1, 0, 0, 0); [-1, 1].forEach(s => { const m = box(load, 'wood', 1.85, 0.1, 0.1, s * 0.8, 0.45, 0); m.rotation.z = -s * 0.53; });

  /* ---------- camera and loop ---------- */
  const VIEWS = [ // one per step: angle, height, distance, target height
    [0.05, 1.02, 31, 0.6], [0.55, 0.42, 29, 3.0], [-0.45, 0.34, 28, 3.0],
    [0.22, 0.4, 28, 1.4], [-0.6, 0.32, 31, 2.4], [0.3, 0.32, 29, 3.0], [0.55, 0.3, 30, 3.0]
  ];
  let drag = 0, held = null, p = 0.35, last = -1, visible = true;
  canvas.addEventListener('pointerdown', e => { held = e.clientX; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', e => { if (held === null) return; drag = clamp(drag - (e.clientX - held) * 0.006, -2.2, 2.2); held = e.clientX; });
  ['pointerup', 'pointercancel'].forEach(n => canvas.addEventListener(n, () => { held = null; }));
  new IntersectionObserver(es => { visible = es[es.length - 1].isIntersecting; }).observe(root);
  let W = 0, H = 0, clock = 0;
  const fade = (o, v) => { o.material.opacity = v; o.visible = v > 0.01; };
  function frame() {
    requestAnimationFrame(frame);
    if (!visible) return;
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    if (w !== W || h !== H) { W = w; H = h; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }
    const want = still ? 6 : clamp(+root.dataset.p || 0, 0, 6);
    p += (Math.max(0.35, want) - p) * 0.09;
    clock += 0.016;
    if (Math.abs(p - last) > 0.002) { place(p); last = p; renderer.shadowMap.needsUpdate = true; }
    // 0-1 drawings, 1-3 coordination model
    const paper = clamp(2.3 - p);
    fade(sheet, paper); fade(footprint, paper);
    model.geometry.setDrawRange(0, Math.floor(modelCount * clamp((p - 0.75) / 0.9) / 2) * 2);
    fade(model, p > 0.75 ? clamp((5.2 - p) / 1.2) : 0);
    ghost.children.forEach((m, i) => fade(m, clamp((p - 1.6 - i * 0.12) / 0.5) * clamp((4.2 - p) / 0.4) * 0.22));
    // 3: the components come out of the shop; 4: the truck brings them; they leave the ground as they are raised
    const made = clamp((p - 2.95) / 0.5) * clamp((5.4 - p) / 0.5);
    bundles.visible = made > 0.01; bundles.scale.set(1, Math.max(0.01, made), 1);
    truck.visible = p > 3.7;
    truck.position.set(mix(-34, 3.4, ease(clamp((p - 3.7) / 0.8))), 0, 10.6);
    const lift = ease(clamp((p - 4.2) / 0.5));
    crane.visible = p > 4.2; crane.scale.setScalar(Math.max(0.01, lift));
    jib.rotation.y = -0.5 + Math.sin(clock * 0.45) * 0.12;
    load.visible = cable.visible = p < 5.85;
    load.position.y = 4.0 + Math.sin(clock * 0.9) * 0.15;
    // camera follows the step
    const i = Math.min(5, Math.floor(p)), f = clamp(p - i), t = f * f * (3 - 2 * f), a = VIEWS[i], b = VIEWS[i + 1];
    const az = mix(a[0], b[0], t) + drag, el = mix(a[1], b[1], t), far = mix(a[2], b[2], t) * Math.max(1, 1.2 / camera.aspect), ty = mix(a[3], b[3], t);
    camera.position.set(Math.sin(az) * Math.cos(el) * far, ty + Math.sin(el) * far, Math.cos(az) * Math.cos(el) * far);
    camera.lookAt(0, ty, 0.6);
    renderer.render(scene, camera);
  }
  const camera = new THREE.PerspectiveCamera(32, 1, 0.5, 400);
  window.__jobsiteDraw = frame;
  requestAnimationFrame(frame);
})();
