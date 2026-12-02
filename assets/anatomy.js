/* Anatomy of a structure: an original steel-and-wood residence, assembled piece by piece as the page scrolls. */
(() => {
  const root = document.querySelector('.anat');
  const canvas = document.getElementById('anat-canvas');
  if (!root || !canvas || typeof THREE === 'undefined') return;
  const q = s => root.querySelector(s);
  const qa = s => [...root.querySelectorAll(s)];
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const mix = (a, b, t) => a + (b - a) * t;
  const ease = t => 1 - Math.pow(1 - t, 3);
  const smooth = t => t * t * (3 - 2 * t);
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const focus = Number(root.dataset.focus) || 0; // a product page shows one stage of the model on its own

  /* ---------- stages ---------- */
  const STAGES = [
    { step: 'The model', head: 'Structural expertise at the intersection of design and construction.', text: 'Our in-house engineering and detailing teams develop coordinated structural information for complex residential projects. We collaborate with the architect, engineer of record and contractor to address constructability and translate the agreed design into fabrication-ready information.', detail: 'BIM model · Shop drawings · Cut list', part: 'Coordinated model', href: 'our-method.html', cta: 'See our method' },
    { step: 'Foundation', head: 'Foundation interfaces', text: 'Model foundation information from supplied plans and coordinate sill plate locations against available as-built survey information.', detail: 'Foundation interface · Anchor positions · Sill plates', part: 'Sill plates and anchors', href: 'engineering.html', cta: 'See engineering' },
    { step: 'Steel', head: 'Steel and wood, engineered to work together.', text: 'Architecturally ambitious residences often benefit from combining structural materials. Our steel fabrication and wood-system capabilities allow the project team to develop an integrated framing solution around the required spans, loads, geometry and connections.', detail: 'Columns and base plates · Beams · Curved ribs · Bolted connections', part: 'Structural steel', href: 'steel-lumber.html', cta: 'See steel & lumber' },
    { step: 'Floors', head: 'Engineered floor systems that integrate structure and building services.', text: 'Our floor framing systems are developed around the project\'s spans, loads and service-routing requirements. Joists, trusses, openings and interfaces with steel are coordinated before fabrication to support efficient installation.', detail: 'Open-web floor trusses · Rim boards · Subfloor panels', part: 'Floor systems', href: 'floors.html', cta: 'See floors' },
    { step: 'Walls', head: 'Wall systems coordinated down to the critical interfaces.', text: 'Our exterior wall and interior partition framing is developed around the structural requirements, architectural openings and building systems that must fit within the assembly.', detail: 'Studs and plates · Headers and sills · Wall sheathing', part: 'Wall systems', href: 'walls.html', cta: 'See walls' },
    { step: 'Roof', head: 'Roof structures developed around the architectural vision.', text: 'From complex rooflines to demanding spans and cantilevers, our roof systems are coordinated with the geometry, loads and supporting structure of the residence.', detail: 'Curved rafters · Flat roof joists · Roof sheathing', part: 'Roof systems', href: 'roof.html', cta: 'See roofs' },
    { step: 'Finished', head: 'Let\'s discuss your next project', text: 'Whether you are developing a design or preparing for construction, share your project\'s location, scope and anticipated timeline. Our team will help determine the appropriate next step.', detail: 'Finishes by others', part: 'Finished residence', href: 'start-a-project.html', cta: 'Discuss Your Project' }
  ];
  const LAST = STAGES.length - 1;
  const own = document.getElementById('anat-stages'); // a page may tell its own story over the same build
  if (own) JSON.parse(own.textContent).forEach((text, i) => Object.assign(STAGES[i], text));

  /* ---------- renderer, light ---------- */
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true }); }
  catch (error) { // say why the model is missing instead of leaving a hole
    root.classList.add('no-3d');
    const note = document.createElement('p');
    note.className = 'anat-no3d';
    note.textContent = '3D is unavailable in this browser (WebGL is off). Restart the browser or turn on hardware acceleration.';
    root.querySelector('.anat-pin').appendChild(note);
    return;
  }
  // After a graphics reset, place the pieces and draw the shadows again.
  canvas.addEventListener('webglcontextrestored', () => setTimeout(() => { built = -1; }, 0));
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(28, 1, 0.5, 400);
  scene.add(new THREE.HemisphereLight(0xffffff, 0xb9ae98, 1.55));
  const sun = new THREE.DirectionalLight(0xfff1dc, 2.1);
  sun.position.set(-18, 30, 22);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -22, right: 22, top: 22, bottom: -22, near: 1, far: 90 });
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.03;
  scene.add(sun);
  const fill = new THREE.DirectionalLight(0xcfe0ff, 0.55);
  fill.position.set(20, 10, -14);
  scene.add(fill);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(90, 90), new THREE.ShadowMaterial({ opacity: 0.16 }));
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.32;
  ground.receiveShadow = true;
  scene.add(ground);

  /* ---------- painted textures ---------- */
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  function paint(base, draw) {
    const c = document.createElement('canvas'); c.width = c.height = 256;
    const g = c.getContext('2d'); g.fillStyle = base; g.fillRect(0, 0, 256, 256); draw(g);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = renderer.capabilities.getMaxAnisotropy();
    return t;
  }
  const grain = (base, dark, light) => paint(base, g => {
    for (let i = 0; i < 150; i++) { g.fillStyle = rnd() > 0.5 ? dark : light; g.fillRect(rnd() * 256, 0, 0.6 + rnd() * 2.4, 256); }
  });
  const flakes = (base, colours, n) => paint(base, g => {
    for (let i = 0; i < n; i++) { g.save(); g.translate(rnd() * 256, rnd() * 256); g.rotate(rnd() * 3.14); g.fillStyle = colours[(rnd() * colours.length) | 0]; g.fillRect(0, 0, 3 + rnd() * 16, 1 + rnd() * 5); g.restore(); }
  });
  const std = o => new THREE.MeshStandardMaterial(o);
  const MAT = {
    site: std({ color: 0xd9d6cc, roughness: 1 }),
    concrete: std({ map: flakes('#bdbab1', ['#aaa79e', '#cbc8c0', '#b3b0a7'], 700), roughness: 0.95 }),
    steel: std({ color: 0x35434f, metalness: 0.65, roughness: 0.38 }),
    plate: std({ color: 0x57646f, metalness: 0.7, roughness: 0.35 }),
    bolt: std({ color: 0xc9ced2, metalness: 0.9, roughness: 0.3 }),
    lumber: std({ map: grain('#d6ab72', 'rgba(140,92,40,.16)', 'rgba(255,225,180,.2)'), roughness: 0.78 }),
    sill: std({ map: grain('#93a46c', 'rgba(60,75,30,.2)', 'rgba(215,230,170,.18)'), roughness: 0.85 }),
    osb: std({ map: flakes('#c29a5f', ['#a97f45', '#d8b87f', '#8f6a38', '#e2c690'], 1500), roughness: 0.9 }),
    rafter: std({ map: grain('#b0713a', 'rgba(80,40,10,.2)', 'rgba(255,200,140,.18)'), roughness: 0.7 }),
    roofing: std({ color: 0x23292d, metalness: 0.35, roughness: 0.6 }),
    cladding: std({ map: grain('#8a5531', 'rgba(35,15,5,.32)', 'rgba(220,160,100,.16)'), roughness: 0.75 }),
    stone: std({ map: flakes('#d8d5cd', ['#c4c1b9', '#e8e5de'], 400), roughness: 0.9 }),
    frame: std({ color: 0x15191c, metalness: 0.5, roughness: 0.45 }),
    glass: std({ color: 0x9fc0c9, metalness: 0.2, roughness: 0.06, transparent: true, opacity: 0.34, depthWrite: false }),
    deck: std({ map: grain('#a98560', 'rgba(60,35,15,.25)', 'rgba(240,210,170,.15)'), roughness: 0.85 }),
    fabric: std({ color: 0xece8de, roughness: 1 }),
    trunk: std({ color: 0x5d4632, roughness: 1 }),
    leaf: std({ color: 0x55713b, roughness: 1, flatShading: true })
  };
  const GEO = { box: new THREE.BoxGeometry(1, 1, 1), cone: new THREE.ConeGeometry(0.5, 1, 9), ball: new THREE.IcosahedronGeometry(0.5, 1) };

  /* ---------- the pieces ---------- */
  const pieces = [];
  let stage = 0;
  function add(mat, name, size, pos, rot, geo) {
    pieces.push({ stage, mat, name, geo: geo || 'box', size, pos, rot: rot || [0, 0, 0] });
  }
  const box = (mat, name, sx, sy, sz, x, y, z, rx, ry, rz) => add(mat, name, [sx, sy, sz], [x, y, z], [rx || 0, ry || 0, rz || 0]);

  // Volumes (metres): a two-storey centre under a curved roof, and two single-storey wings.
  const C = { x0: -5, x1: 5, z0: -3.5, z1: 3.5 }, L = { x0: -11, x1: -5, z0: -2.5, z1: 4.5 }, R = { x0: 5, x1: 10, z0: -3.5, z1: 2.5 };
  const BASE = 0.4, DECK1 = 0.72, DECK2 = 3.9, EAVE = 6.8, RISE = 1.5, HANG = 0.85;
  const curve = x => EAVE + RISE * Math.cos(clamp((x / (C.x1 + HANG)), -1, 1) * Math.PI / 2);

  // Site (always present).
  stage = 0;
  box('site', 'Site', 25.6, 0.3, 14.2, -0.5, -0.16, 0.7);

  // 01 Foundation interface.
  stage = 1;
  [L, C, R].forEach(v => {
    const w = v.x1 - v.x0, d = v.z1 - v.z0, cx = (v.x0 + v.x1) / 2, cz = (v.z0 + v.z1) / 2;
    [v.z0, v.z1].forEach(z => box('concrete', 'Foundation wall', w + 0.3, 0.42, 0.3, cx, 0.19, z));
    [v.x0, v.x1].forEach(x => box('concrete', 'Foundation wall', 0.3, 0.42, d - 0.3, x, 0.19, cz));
    [v.z0, v.z1].forEach(z => { box('sill', 'Sill plate', w, 0.08, 0.2, cx, 0.45, z); for (let x = v.x0 + 0.5; x < v.x1; x += 1.4) box('bolt', 'Anchor bolt', 0.07, 0.18, 0.07, x, 0.53, z); });
    [v.x0, v.x1].forEach(x => { box('sill', 'Sill plate', 0.2, 0.08, d - 0.2, x, 0.45, cz); for (let z = v.z0 + 0.6; z < v.z1; z += 1.4) box('bolt', 'Anchor bolt', 0.07, 0.18, 0.07, x, 0.53, z); });
  });

  // 02 Structural steel.
  stage = 2;
  const columns = [];
  [C.z0, C.z1].forEach(z => [-5, -1.7, 1.7, 5].forEach(x => columns.push([x, z, EAVE])));
  [[-11, -2.5], [-11, 4.5], [-8, 4.5], [-5, 4.5], [-8, -2.5]].forEach(([x, z]) => columns.push([x, z, DECK2 - 0.2]));
  [[10, -3.5], [10, 2.5], [7.5, 2.5]].forEach(([x, z]) => columns.push([x, z, DECK2 - 0.2]));
  columns.forEach(([x, z, h]) => {
    box('plate', 'Base plate', 0.5, 0.05, 0.5, x, BASE + 0.12, z);
    [-0.17, 0.17].forEach(dx => [-0.17, 0.17].forEach(dz => box('bolt', 'Base plate bolt', 0.06, 0.1, 0.06, x + dx, BASE + 0.18, z + dz)));
    box('steel', 'Steel column', 0.2, h - BASE - 0.1, 0.03, x, (h + BASE + 0.1) / 2, z - 0.1);
    box('steel', 'Steel column', 0.2, h - BASE - 0.1, 0.03, x, (h + BASE + 0.1) / 2, z + 0.1);
    box('steel', 'Steel column', 0.03, h - BASE - 0.1, 0.18, x, (h + BASE + 0.1) / 2, z);
    box('plate', 'Cap plate', 0.34, 0.05, 0.34, x, h, z);
  });
  function beam(x0, z0, x1, z1, y) {
    const len = Math.hypot(x1 - x0, z1 - z0), a = Math.atan2(-(z1 - z0), x1 - x0), cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    box('steel', 'Steel beam', len, 0.035, 0.18, cx, y + 0.13, cz, 0, a, 0);
    box('steel', 'Steel beam', len, 0.24, 0.035, cx, y, cz, 0, a, 0);
    box('steel', 'Steel beam', len, 0.035, 0.18, cx, y - 0.13, cz, 0, a, 0);
    [[x0, z0], [x1, z1]].forEach(([x, z]) => box('plate', 'Bolted connection', 0.26, 0.3, 0.26, x, y, z));
  }
  [C.z0, C.z1].forEach(z => { [[-5, -1.7], [-1.7, 1.7], [1.7, 5]].forEach(([a, b]) => { beam(a, z, b, z, DECK2 - 0.35); beam(a, z, b, z, EAVE - 0.18); }); });
  [-5, 5].forEach(x => { beam(x, C.z0, x, C.z1, DECK2 - 0.35); beam(x, C.z0, x, C.z1, EAVE - 0.18); });
  beam(-11, 4.5, -5, 4.5, DECK2 - 0.33); beam(-11, -2.5, -5, -2.5, DECK2 - 0.33); beam(-11, -2.5, -11, 4.5, DECK2 - 0.33);
  beam(5, 2.5, 10, 2.5, DECK2 - 0.33); beam(10, -3.5, 10, 2.5, DECK2 - 0.33);
  function curved(mat, name, z, depth, height, steps, lift) {
    const x0 = C.x0 - HANG, x1 = C.x1 + HANG, dx = (x1 - x0) / steps;
    for (let i = 0; i < steps; i++) {
      const a = x0 + i * dx, b = a + dx, len = Math.hypot(dx, curve(b) - curve(a));
      box(mat, name, len + 0.03, height, depth, (a + b) / 2, (curve(a) + curve(b)) / 2 + lift, z, 0, 0, Math.atan2(curve(b) - curve(a), dx));
    }
  }
  [C.z0, -1.17, 1.17, C.z1].forEach(z => { curved('steel', 'Curved steel rib', z, 0.14, 0.2, 18, 0); [-5, 5].forEach(x => box('steel', 'Rib post', 0.12, curve(x) - EAVE + 0.1, 0.12, x, (curve(x) + EAVE) / 2, z)); });

  // 03 Floor systems.
  stage = 3;
  function floor(v, y, name) {
    const w = v.x1 - v.x0, d = v.z1 - v.z0, cx = (v.x0 + v.x1) / 2, cz = (v.z0 + v.z1) / 2, n = Math.round(w / 0.62);
    [v.z0 + 0.08, v.z1 - 0.08].forEach(z => box('lumber', 'Rim board', w - 0.1, 0.3, 0.07, cx, y - 0.19, z));
    for (let i = 0; i <= n; i++) {
      const x = v.x0 + 0.1 + (w - 0.2) * i / n;
      box('lumber', name, 0.07, 0.05, d - 0.2, x, y - 0.06, cz);
      box('lumber', name, 0.07, 0.05, d - 0.2, x, y - 0.31, cz);
      const webs = Math.round(d / 0.55);
      for (let k = 0; k < webs; k++) box('lumber', name + ' web', 0.04, 0.34, 0.045, x, y - 0.185, v.z0 + 0.1 + (d - 0.2) * (k + 0.5) / webs, (k % 2 ? 1 : -1) * 0.82, 0, 0);
    }
    const px = Math.round(w / 2.4), pz = Math.round(d / 1.25);
    for (let j = 0; j < pz; j++) for (let i = 0; i < px; i++) box('osb', 'Subfloor panel', w / px - 0.02, 0.035, d / pz - 0.02, v.x0 + (i + 0.5) * w / px, y, v.z0 + (j + 0.5) * d / pz);
  }
  [L, C, R].forEach(v => floor(v, DECK1 + 0.1, 'Floor truss'));
  floor(C, DECK2, 'Open-web floor truss');

  // 04 Wall systems. A wall runs along x or z; openings are [from, to, sill, head] along that axis.
  stage = 4;
  const WALLS = [];
  const wall = (axis, at, from, to, y, h, openings, out) => WALLS.push({ axis, at, from, to, y, h, openings: openings || [], out });
  const G = DECK1 + 0.12, U = DECK2 + 0.02, H1 = 2.82, H2 = 2.5;
  wall('x', C.z1, -4.85, 4.85, G, H1, [[-4.4, -2.1, 0.12, 2.5], [-1.45, 1.45, 0.04, 2.55], [2.1, 4.4, 0.12, 2.5]], 1);
  wall('x', C.z1, -4.85, 4.85, U, H2, [[-4.4, -2.1, 0.1, 2.15], [-1.45, 1.45, 0.1, 2.15], [2.1, 4.4, 0.1, 2.15]], 1);
  wall('x', C.z0, -4.85, 4.85, G, H1, [[-3.6, -2.4, 0.9, 2.2], [2.4, 3.6, 0.9, 2.2]], -1);
  wall('x', C.z0, -4.85, 4.85, U, H2, [[-3.6, -2.2, 0.8, 1.9], [-0.7, 0.7, 0.8, 1.9], [2.2, 3.6, 0.8, 1.9]], -1);
  wall('z', C.x0, -3.35, 3.35, U, H2, [[-1, 1, 0.7, 1.9]], -1);
  wall('z', C.x1, -3.35, 3.35, U, H2, [[-1, 1, 0.7, 1.9]], 1);
  wall('x', L.z1, -10.85, -5.15, G, H1, [[-10.3, -8.4, 0.5, 2.4], [-7.6, -5.7, 0.04, 2.4]], 1);
  wall('x', L.z0, -10.85, -5.15, G, H1, [[-9.2, -7.6, 1, 2.2]], -1);
  wall('z', L.x0, -2.35, 4.35, G, H1, [[-0.8, 0.8, 0.8, 2.3], [2, 3.4, 0.8, 2.3]], -1);
  wall('x', R.z1, 5.15, 9.85, G, H1, [[5.7, 9.3, 0.3, 2.4]], 1);
  wall('x', R.z0, 5.15, 9.85, G, H1, [[6.6, 8.2, 1, 2.2]], -1);
  wall('z', R.x1, -3.35, 2.35, G, H1, [[-2, -0.4, 0.9, 2.2]], 1);
  const place = (w, u, y, along, up, thick, off, mat, name) => w.axis === 'x'
    ? box(mat, name, along, up, thick, u, y, w.at + (off || 0))
    : box(mat, name, thick, up, along, w.at + (off || 0), y, u);
  // Cuts a surface into strips that stop at the openings.
  function surface(w, step, mat, name, thick, off, y0, h) {
    const n = Math.max(1, Math.round((w.to - w.from) / step)), cuts = [];
    for (let i = 0; i <= n; i++) cuts.push(w.from + (w.to - w.from) * i / n);
    w.openings.forEach(o => cuts.push(o[0], o[1]));
    cuts.sort((a, b) => a - b);
    for (let i = 0; i < cuts.length - 1; i++) {
      const a = cuts[i], b = cuts[i + 1], mid = (a + b) / 2;
      if (b - a < 0.04) continue;
      const o = w.openings.find(o => mid > o[0] && mid < o[1]);
      const spans = o ? [[y0, w.y + o[2]], [w.y + o[3], y0 + h]] : [[y0, y0 + h]];
      spans.forEach(([s, e]) => { if (e - s > 0.04) place(w, mid, (s + e) / 2, b - a - 0.012, e - s, thick, off, mat, name); });
    }
  }
  WALLS.forEach(w => {
    const len = w.to - w.from, mid = (w.from + w.to) / 2, n = Math.round(len / 0.45);
    place(w, mid, w.y + 0.04, len, 0.07, 0.16, 0, 'lumber', 'Bottom plate');
    for (let i = 0; i <= n; i++) {
      const u = w.from + len * i / n, o = w.openings.find(o => u > o[0] && u < o[1]);
      if (!o) place(w, u, w.y + w.h / 2, 0.055, w.h - 0.14, 0.14, 0, 'lumber', 'Wall stud');
      else {
        if (o[2] > 0.2) place(w, u, w.y + o[2] / 2, 0.055, o[2] - 0.08, 0.14, 0, 'lumber', 'Cripple stud');
        if (w.h - o[3] > 0.25) place(w, u, w.y + (o[3] + w.h) / 2, 0.055, w.h - o[3] - 0.14, 0.14, 0, 'lumber', 'Cripple stud');
      }
    }
    w.openings.forEach(([a, b, s, h]) => {
      [a, b].forEach(u => place(w, u, w.y + w.h / 2, 0.1, w.h - 0.14, 0.15, 0, 'lumber', 'Jack stud'));
      place(w, (a + b) / 2, w.y + h + 0.07, b - a + 0.1, 0.14, 0.17, 0, 'lumber', 'Header');
      if (s > 0.2) place(w, (a + b) / 2, w.y + s, b - a, 0.07, 0.17, 0, 'lumber', 'Sill');
    });
    place(w, mid, w.y + w.h - 0.04, len, 0.07, 0.16, 0, 'lumber', 'Top plate');
  });
  // Rear and side sheathing goes on with the walls; the open front stays readable until the finishes.
  WALLS.filter(w => !(w.axis === 'x' && w.out === 1)).forEach(w => surface(w, 1.22, 'osb', 'Wall sheathing', 0.025, w.out * 0.095, w.y, w.h));

  // 05 Roof systems.
  stage = 5;
  for (let i = 0; i <= 15; i++) curved('rafter', 'Curved rafter', C.z0 - 0.5 + (C.z1 - C.z0 + 1) * i / 15, 0.065, 0.17, 12, 0.19);
  [L, R].forEach(v => {
    const w = v.x1 - v.x0, d = v.z1 - v.z0, cx = (v.x0 + v.x1) / 2, cz = (v.z0 + v.z1) / 2, n = Math.round(d / 0.5);
    for (let i = 0; i <= n; i++) box('rafter', 'Flat roof joist', w + 0.5, 0.22, 0.07, cx, DECK2 - 0.08, v.z0 + d * i / n);
    for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) box('osb', 'Roof sheathing', (w + 0.6) / 3 - 0.02, 0.035, (d + 0.6) / 3 - 0.02, cx - (w + 0.6) / 2 + (i + 0.5) * (w + 0.6) / 3, DECK2 + 0.06, cz - (d + 0.6) / 2 + (j + 0.5) * (d + 0.6) / 3);
  });
  for (let j = 0; j < 4; j++) curved('osb', 'Roof sheathing', C.z0 - 0.55 + (C.z1 - C.z0 + 1.1) * (j + 0.5) / 4, (C.z1 - C.z0 + 1.1) / 4 - 0.025, 0.035, 12, 0.295);

  // 06 Finishes (illustration, by others).
  stage = 6;
  WALLS.forEach(w => {
    const timber = w.y > DECK1 + 1 || w.at === C.z1;
    surface(w, timber ? 0.28 : 0.95, timber ? 'cladding' : 'stone', timber ? 'Timber cladding' : 'Facade panel', 0.045, w.out * 0.14, w.y - 0.28, w.h + 0.34);
    w.openings.forEach(([a, b, s, h]) => {
      const m = (a + b) / 2, oh = h - s, y = w.y + (s + h) / 2, off = w.out * 0.15;
      place(w, m, y, b - a, oh, 0.02, off, 'glass', 'Glazing');
      [w.y + s, w.y + h].forEach(yy => place(w, m, yy, b - a + 0.08, 0.08, 0.09, off, 'frame', 'Window frame'));
      const bars = Math.max(1, Math.round((b - a) / 0.85));
      for (let i = 0; i <= bars; i++) place(w, a + (b - a) * i / bars, y, 0.06, oh, 0.09, off, 'frame', 'Window frame');
    });
  });
  // Roof finish and edges.
  for (let j = 0; j < 14; j++) curved('roofing', 'Standing seam roofing', C.z0 - 0.6 + (C.z1 - C.z0 + 1.2) * (j + 0.5) / 14, (C.z1 - C.z0 + 1.2) / 14 - 0.03, 0.05, 14, 0.35);
  [C.z0 - 0.62, C.z1 + 0.62].forEach(z => curved('frame', 'Roof fascia', z, 0.06, 0.28, 18, 0.26));
  [L, R].forEach(v => {
    const w = v.x1 - v.x0 + 0.65, d = v.z1 - v.z0 + 0.65, cx = (v.x0 + v.x1) / 2, cz = (v.z0 + v.z1) / 2;
    box('roofing', 'Flat roof membrane', w - 0.1, 0.05, d - 0.1, cx, DECK2 + 0.11, cz);
    [-d / 2, d / 2].forEach(z => box('frame', 'Roof edge', w, 0.3, 0.07, cx, DECK2 + 0.02, cz + z));
    [-w / 2, w / 2].forEach(x => box('frame', 'Roof edge', 0.07, 0.3, d, cx + x, DECK2 + 0.02, cz));
  });
  // Terrace, guard rail, furniture and planting.
  for (let i = 0; i < 34; i++) box('deck', 'Terrace boards', 0.43, 0.09, 3.4, -4.8 + i * 0.45, 0.34, 5.45);
  box('stone', 'Entrance step', 3.2, 0.16, 0.5, 0, 0.58, 3.95);
  for (let x = -5; x <= 5.01; x += 1.25) box('frame', 'Guard rail post', 0.05, 1.05, 0.05, x, DECK2 + 0.5, C.z1 + 0.7);
  box('frame', 'Guard rail', 10.1, 0.06, 0.07, 0, DECK2 + 1.04, C.z1 + 0.7);
  box('glass', 'Glass guard', 10, 0.85, 0.02, 0, DECK2 + 0.52, C.z1 + 0.7);
  box('deck', 'Balcony', 10.1, 0.12, 0.8, 0, DECK2 - 0.1, C.z1 + 0.42);
  [[-2.9, 5.4], [2.6, 5.7]].forEach(([x, z]) => {
    box('fabric', 'Lounge seat', 1.7, 0.28, 0.75, x, 0.62, z); box('fabric', 'Lounge seat', 1.7, 0.45, 0.2, x, 0.92, z - 0.35);
    box('frame', 'Side table', 0.55, 0.32, 0.55, x + 1.35, 0.55, z + 0.1);
  });
  [-5.7, 5.7, 7, 8.3].forEach((x, i) => { box('stone', 'Planter', 0.8, 0.5, 0.8, x, 0.24, 5.6); add('leaf', 'Planting', [0.95, 0.75 + (i % 2) * 0.3, 0.95], [x, 0.85, 5.6], null, 'ball'); });
  [[-12.6, -4.6, 1], [-11.2, -5.4, 1.35], [-12.8, 6.4, 0.8], [11.4, 5.8, 1], [12, -3.8, 1.25], [10.6, -5.5, 0.9], [-4, -6, 1.1], [3.6, -6.1, 0.85]].forEach(([x, z, s]) => {
    add('trunk', 'Tree', [0.28 * s, 1.4 * s, 0.28 * s], [x, 0.7 * s, z]);
    [0, 1, 2].forEach(k => add('leaf', 'Tree', [(2.2 - k * 0.55) * s, 1.7 * s, (2.2 - k * 0.55) * s], [x, (1.8 + k * 0.85) * s, z], null, 'cone'));
  });

  // On a product page: the system itself, on its foundation, with the steel frame faintly behind it.
  const all = pieces.slice();
  if (focus) {
    MAT.ghost = std({ color: 0x35434f, transparent: true, opacity: 0.16, depthWrite: false });
    pieces.length = 0;
    all.forEach(p => {
      if (p.stage <= 1 || p.stage === focus) pieces.push(p);
      else if (p.stage === 2) pieces.push(Object.assign(p, { mat: 'ghost' }));
    });
  }

  /* ---------- one instanced mesh per material and shape ---------- */
  const meshes = new Map();
  pieces.forEach(p => {
    const key = p.mat + '/' + p.geo;
    if (!meshes.has(key)) meshes.set(key, []);
    meshes.get(key).push(p);
  });
  const dummy = new THREE.Object3D(), WHITE = new THREE.Color(1, 1, 1), HOT = new THREE.Color(0.55, 1.6, 0.35), HOT_DARK = new THREE.Color(5, 18, 2); // dark metals need more to show
  const perStage = STAGES.map((_, s) => pieces.filter(p => p.stage === s));
  perStage.forEach(list => list.forEach((p, i) => { p.delay = list.length > 1 ? i / (list.length - 1) * 0.72 : 0; }));
  const list3d = [...meshes.entries()].map(([key, list]) => {
    const [mat, geo] = key.split('/');
    const mesh = new THREE.InstancedMesh(GEO[geo], MAT[mat], list.length);
    mesh.castShadow = mat !== 'glass' && mat !== 'site' && mat !== 'ghost';
    mesh.receiveShadow = mat !== 'glass' && mat !== 'ghost';
    mesh.frustumCulled = false;
    mesh.userData.list = list;
    list.forEach((p, i) => { p.mesh = mesh; p.id = i; mesh.setColorAt(i, WHITE); });
    scene.add(mesh);
    return mesh;
  });

  // Blueprint: the edges of every structural piece, strongest on the first stage.
  const edges = new THREE.EdgesGeometry(GEO.box).attributes.position, lines = [], v3 = new THREE.Vector3();
  all.filter(p => p.stage > 0 && p.stage < LAST).forEach(p => {
    dummy.position.fromArray(p.pos); dummy.rotation.set(...p.rot); dummy.scale.fromArray(p.size); dummy.updateMatrix();
    for (let i = 0; i < edges.count; i++) { v3.fromBufferAttribute(edges, i).applyMatrix4(dummy.matrix); lines.push(v3.x, v3.y, v3.z); }
  });
  const lineGeo = new THREE.BufferGeometry();
  lineGeo.setAttribute('position', new THREE.Float32BufferAttribute(lines, 3));
  const blueprint = new THREE.LineSegments(lineGeo, new THREE.LineBasicMaterial({ color: 0x2f4a1c, transparent: true, opacity: 0.3, depthWrite: false }));
  scene.add(blueprint);

  // Place every piece for a build position between 0 and LAST: stage n arrives while the position goes from n-1 to n.
  function build(pos) {
    pieces.forEach(p => {
      const t = p.stage === 0 || (focus && p.stage !== focus) ? 1 : clamp((pos - (focus ? 0 : p.stage - 1) - p.delay) / 0.28), e = ease(t);
      const drop = p.stage === 1 ? 0.8 : p.stage === LAST ? 1.2 : 2.6;
      dummy.position.set(p.pos[0], p.pos[1] + (1 - e) * drop, p.pos[2]);
      dummy.rotation.set(p.rot[0], p.rot[1], p.rot[2]);
      const k = t <= 0 ? 0 : 0.35 + 0.65 * e;
      dummy.scale.set(p.size[0] * k, p.size[1] * k, p.size[2] * k);
      dummy.updateMatrix();
      p.mesh.setMatrixAt(p.id, dummy.matrix);
    });
    list3d.forEach(m => { m.instanceMatrix.needsUpdate = true; m.boundingSphere = null; });
    blueprint.material.opacity = focus ? 0.07 : pos < 1 ? mix(0.34, 0.07, pos) : 0.07 * clamp((LAST - 0.6 - pos) / 2);
    renderer.shadowMap.needsUpdate = true;
  }

  /* ---------- camera: one view per stage, fitted into the free part of the screen ---------- */
  const VIEWS = [
    { az: 0.62, el: 0.5, box: [-11.5, 0, -4.5, 10.5, 8.6, 5.5] },
    { az: 0.5, el: 0.74, box: [-11.5, 0, -4, 10.5, 2, 5] },
    { az: 0.34, el: 0.3, box: [-11, 0, -4, 10, 8.6, 5] },
    { az: 0.72, el: 0.62, box: [-11.2, 0, -4, 8.5, 5.5, 5] },
    { az: 0.24, el: 0.25, box: [-11.2, 0, -3.5, 10, 8, 4.5] },
    { az: -0.56, el: 0.46, box: [-11.5, 0.5, -4.5, 10.5, 8.8, 5] },
    { az: 0.42, el: 0.27, box: [-12, 0, -4, 11, 8.6, 7] }
  ];
  const FOCUS = { // product pages keep the whole building in view
    2: { az: 0.34, el: 0.4, box: [-11.2, 0, -4, 10.5, 8.6, 5] },
    3: { az: 0.42, el: 0.62, box: [-11.2, 0, -4, 10.5, 5.5, 5] },
    4: { az: 0.3, el: 0.4, box: [-11.2, 0, -3.5, 10.5, 7, 4.5] },
    5: { az: -0.35, el: 0.48, box: [-11.5, 0.5, -4.5, 10.5, 8.8, 5] }
  };
  let area = null, areaAge = 0, fit = null;
  function readArea() {
    const c = canvas.getBoundingClientRect(), r = s => q(s).getBoundingClientRect(), top = r('.anat-top').bottom - c.top;
    if (root.classList.contains('explore')) area = { l: 20, r: c.width - 20, t: top + 20, b: c.height - 110 };
    else area = c.width >= 900
      ? { l: r('.anat-copy').right - c.left + 20, r: c.width - 24, t: top + 10, b: c.height - 24 }
      : { l: 6, r: c.width - 6, t: top + 16, b: r('.anat-copy').top - c.top - 8 };
  }
  const view = { az: 0, el: 0, box: [0, 0, 0, 0, 0, 0] };
  function viewAt(pos) {
    const i = Math.min(LAST - 1, Math.floor(pos)), t = smooth(clamp(pos - i)), a = VIEWS[i], b = VIEWS[i + 1];
    view.az = mix(a.az, b.az, t); view.el = mix(a.el, b.el, t);
    view.box = a.box.map((n, k) => mix(n, b.box[k], t));
  }
  const corner = new THREE.Vector3(), target = new THREE.Vector3();
  function frameBox(dist, az, el, cw, ch) {
    const b = view.box;
    camera.clearViewOffset();
    camera.position.set(target.x + dist * Math.sin(az) * Math.cos(el), target.y + dist * Math.sin(el), target.z + dist * Math.cos(az) * Math.cos(el));
    camera.lookAt(target); camera.updateMatrixWorld(true); camera.updateProjectionMatrix();
    const e = { l: 1e9, r: -1e9, t: 1e9, b: -1e9 };
    for (let i = 0; i < 8; i++) {
      corner.set(b[i & 1 ? 3 : 0], b[i & 2 ? 4 : 1], b[i & 4 ? 5 : 2]).project(camera);
      const x = (corner.x + 1) / 2 * cw, y = (1 - corner.y) / 2 * ch;
      e.l = Math.min(e.l, x); e.r = Math.max(e.r, x); e.t = Math.min(e.t, y); e.b = Math.max(e.b, y);
    }
    return e;
  }
  function placeCamera(az, el) {
    const cw = canvas.clientWidth, ch = canvas.clientHeight;
    if (!cw || !ch) return;
    if (!area || areaAge++ > 20) { readArea(); areaAge = 0; }
    if (!fit) fit = Object.assign({}, area);
    Object.keys(area).forEach(k => { fit[k] += (area[k] - fit[k]) * 0.12; });
    const b = view.box, aw = Math.max(80, fit.r - fit.l), ah = Math.max(80, fit.b - fit.t);
    target.set((b[0] + b[3]) / 2, (b[1] + b[4]) / 2, (b[2] + b[5]) / 2);
    let dist = 70;
    for (let i = 0; i < 3; i++) { const e = frameBox(dist, az, el, cw, ch); dist *= Math.max((e.r - e.l) / aw, (e.b - e.t) / ah); }
    // The box is larger than the building seen at an angle, so the camera can come a little closer.
    const e = frameBox(dist * 0.94 * zoom, az, el, cw, ch);
    camera.setViewOffset(cw, ch, (e.l + e.r) / 2 - (fit.l + fit.r) / 2, (e.t + e.b) / 2 - (fit.t + fit.b) / 2, cw, ch);
    camera.updateProjectionMatrix();
  }

  /* ---------- text, callouts ---------- */
  const CALLS = [
    [],
    [['Sill plate', 'Located from the model', [-2.5, 0.5, 3.5]], ['Anchor bolts', 'Coordinated with the foundation', [-9.6, 0.62, 4.5]]],
    [['Curved steel rib', 'Carries the roof curve', [0, 8.4, 3.5]], ['Steel column', 'Base plate and anchors', [5, 2.6, 3.5]]],
    [['Open-web floor truss', 'Services run through the web', [-1.7, 3.7, 3.3]], ['Subfloor panels', 'Laid over the trusses', [-9.4, 0.84, 4.2]]],
    [['Rough opening', 'Header, jack studs and sill', [-3.25, 3.3, 3.5]], ['Wall sheathing', 'Fitted around openings', [-11.1, 2, 0]]],
    [['Curved rafters', 'Bearing on the steel ribs', [0, 8.65, -1]], ['Flat roof joists', 'Over both wings', [-8, 4, 2]]],
    [['Finishes', 'By others', [0, 8.9, 3.5]]]
  ];
  const callBox = q('.anat-callouts'), callEls = [];
  CALLS.forEach((list, si) => list.forEach(([b, s, p]) => {
    const el = document.createElement('div'); el.className = 'anat-callout';
    el.innerHTML = '<p><b>' + b + '</b><span>' + s + '</span></p>';
    callBox.appendChild(el); callEls.push({ el, p, si });
  }));
  let stageIdx = -1;
  function showStage(i) {
    if (i === stageIdx) return;
    stageIdx = i;
    const d = STAGES[i];
    q('.anat-chapter').textContent = d.chapter || '0' + i + ' / ' + d.step.toUpperCase();
    q('.anat-h').textContent = d.head;
    q('.anat-text').textContent = d.text;
    q('.anat-detail').textContent = d.detail;
    const a = q('.anat-btn'); a.href = d.href; q('.anat-btn span').textContent = d.cta;
    if (window.gsap && !still) gsap.fromTo(qa('.anat-copy > *'), { y: 14, opacity: 0 }, { y: 0, opacity: 1, duration: 0.45, stagger: 0.05, ease: 'power3.out', overwrite: true });
  }

  /* ---------- scroll, steps ---------- */
  // Without motion the section shows the finished residence.
  let progress = still ? 1 : 0, shown = 0, built = -1, vis = false;
  function readProgress() {
    const r = root.getBoundingClientRect(), span = root.offsetHeight - innerHeight;
    if (!still && span > 0) progress = clamp(-r.top / span);
  }
  addEventListener('scroll', readProgress, { passive: true });
  function goTo(stage) {
    const top = root.getBoundingClientRect().top + scrollY, span = root.offsetHeight - innerHeight;
    scrollTo({ top: top + span * (stage / LAST) + 2, behavior: 'smooth' });
  }

  /* ---------- rotate, zoom, explore ---------- */
  let zoom = 1, zoomTarget = 1, dragX = 0, dragY = 0, azOff = 0, elOff = 0;
  const pointers = new Map(); let pinch = 0, moved = 0;
  const exploring = () => root.classList.contains('explore');
  const setZoom = z => { zoomTarget = clamp(z, exploring() ? 0.3 : 0.6, 1.5); };
  const reset = () => { zoomTarget = 1; dragX = dragY = 0; };
  canvas.addEventListener('wheel', e => { if (!e.ctrlKey && !exploring()) return; e.preventDefault(); setZoom(zoomTarget * (1 + e.deltaY * (e.ctrlKey ? 0.004 : 0.0012))); }, { passive: false });
  canvas.addEventListener('pointerdown', e => { pointers.set(e.pointerId, [e.clientX, e.clientY]); moved = 0; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', e => {
    const last = pointers.get(e.pointerId);
    if (!last) return;
    const dx = e.clientX - last[0], dy = e.clientY - last[1];
    pointers.set(e.pointerId, [e.clientX, e.clientY]); moved += Math.abs(dx) + Math.abs(dy);
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]);
      if (pinch) setZoom(zoomTarget * pinch / d);
      pinch = d;
    } else { dragX += dx * 0.007; if (exploring()) dragY = clamp(dragY + dy * 0.005, -0.5, 0.9); }
  });
  ['pointerup', 'pointercancel'].forEach(t => canvas.addEventListener(t, e => {
    if (t === 'pointerup' && exploring() && moved < 6) pick(e.clientX, e.clientY);
    pointers.delete(e.pointerId); pinch = 0;
  }));

  const ray = new THREE.Raycaster(), card = q('.anat-inspect');
  let hot = [];
  const reached = p => focus ? p.mat !== 'ghost' : p.stage <= Math.round(shown);
  function highlight(name) {
    hot.forEach(p => { p.mesh.setColorAt(p.id, WHITE); p.mesh.instanceColor.needsUpdate = true; });
    hot = name ? pieces.filter(p => p.name === name && reached(p)) : [];
    hot.forEach(p => { p.mesh.setColorAt(p.id, ['steel', 'plate', 'frame', 'roofing'].includes(p.mat) ? HOT_DARK : HOT); p.mesh.instanceColor.needsUpdate = true; });
    if (!card) return;
    card.querySelector('b').textContent = name || 'Select a part';
    card.querySelector('span').textContent = name ? hot.length + (hot.length > 1 ? ' pieces' : ' piece') + ' in this model' : 'Click the model to identify its pieces';
  }
  function pick(x, y) {
    const r = canvas.getBoundingClientRect();
    ray.setFromCamera(new THREE.Vector2((x - r.left) / r.width * 2 - 1, -((y - r.top) / r.height) * 2 + 1), camera);
    const hit = ray.intersectObjects(list3d, false).find(h => { const p = h.object.userData.list[h.instanceId]; return p.stage > 0 && reached(p); });
    highlight(hit ? hit.object.userData.list[hit.instanceId].name : null);
  }
  const toggle = q('.anat-explore');
  function explore(on) {
    root.classList.toggle('explore', on);
    if (toggle) { toggle.setAttribute('aria-pressed', on); toggle.textContent = on ? 'Close the 3D view ×' : 'Explore the 3D model'; }
    // Exploring the empty drawing shows nothing to click, so start on the finished frame.
    if (on && !still && (focus ? shown < 0.9 : Math.round(shown) === 0)) goTo(focus ? LAST : LAST - 1);
    reset(); highlight(null); area = null;
  }
  if (toggle) toggle.addEventListener('click', () => explore(!exploring()));
  addEventListener('keydown', e => { if (e.key === 'Escape' && exploring()) explore(false); });

  /* ---------- loop ---------- */
  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.updateProjectionMatrix();
    area = null; fit = null;
  }
  new ResizeObserver(resize).observe(canvas);
  new IntersectionObserver(([e]) => { vis = e.isIntersecting; if (!vis && exploring()) explore(false); }, { threshold: 0.05 }).observe(root);
  const tmp = new THREE.Vector3();
  function frame(now) {
    requestAnimationFrame(frame);
    if (!vis) return;
    shown += ((focus ? 0.14 + 0.86 * progress : progress * LAST) - shown) * (still ? 1 : 0.09);
    if (Math.abs(shown - built) > 0.002) { build(shown); built = shown; }
    const idx = focus || clamp(Math.round(shown), 0, LAST);
    if (focus) { // one view, turning slowly with the scroll
      const own = FOCUS[focus];
      view.box = own.box; view.el = own.el; view.az = own.az + (progress - 0.5) * 0.6;
    } else { showStage(idx); viewAt(shown); }
    zoom += (zoomTarget - zoom) * 0.12;
    azOff += (dragX - azOff) * 0.12; elOff += (dragY - elOff) * 0.12;
    const sway = still || exploring() ? 0 : Math.sin((now || 0) * 0.00022) * 0.09;
    placeCamera(view.az + azOff + sway, clamp(view.el + elOff, 0.06, 1.4));
    const cw = canvas.clientWidth, ch = canvas.clientHeight;
    callEls.forEach(({ el, p, si }) => {
      const on = !exploring() && si === idx && shown > (focus ? 0.7 : si - 0.12);
      el.classList.toggle('on', on);
      if (!on) return;
      tmp.fromArray(p).project(camera);
      const x = (tmp.x + 1) / 2 * cw, y = (1 - tmp.y) / 2 * ch, label = el.querySelector('p');
      el.classList.toggle('flip', x + label.offsetWidth + 50 > cw);
      el.classList.toggle('low', !!area && y < area.t + 84);
      el.style.transform = 'translate(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px)';
    });
    renderer.render(scene, camera);
  }
  readProgress(); resize(); requestAnimationFrame(frame);
})();
