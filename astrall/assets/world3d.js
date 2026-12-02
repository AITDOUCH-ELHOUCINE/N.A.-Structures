/* Continuous cinematic 3D world: one residence scrubbed across Acts I–V. */
(() => {
  const cine = document.querySelector('.cine');
  const root = document.querySelector('.anat');
  const canvas = document.getElementById('world-canvas');
  const worldStage = document.querySelector('.cine-world');
  if (!cine || !root || !canvas || typeof THREE === 'undefined') return;
  const q = s => root.querySelector(s);
  const qa = s => [...root.querySelectorAll(s)];
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const mix = (a, b, t) => a + (b - a) * t;
  const ease = t => 1 - Math.pow(1 - t, 3);
  const smooth = t => t * t * (3 - 2 * t);
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = matchMedia('(pointer: fine)').matches;
  cine.classList.add('has-world');

  /* ---------- stages ---------- */
  const STAGES = [
    { step: 'The model', head: 'Structural expertise at the intersection of design and construction.', text: 'Our in-house engineering and detailing teams develop coordinated structural information for complex residential projects. We collaborate with the architect, engineer of record and contractor to address constructability and translate the agreed design into fabrication-ready information.', detail: 'BIM model · Shop drawings · Cut list', part: 'Coordinated model', href: 'our-method.html', cta: 'See our method' },
    { step: 'Foundation', head: 'Foundation interfaces', text: 'Model foundation information from supplied plans and coordinate sill plate locations against available as-built survey information.', detail: 'Foundation interface · Anchor positions · Sill plates', part: 'Sill plates and anchors', href: 'engineering.html', cta: 'See engineering' },
    { step: 'Steel', head: 'Steel and wood, engineered to work together.', text: 'Architecturally ambitious residences often benefit from combining structural materials. Our steel fabrication and wood-system capabilities allow the project team to develop an integrated framing solution around the required spans, loads, geometry and connections.', detail: 'Columns and base plates · Beams · Curved ribs · Bolted connections', part: 'Structural steel', href: 'steel-lumber.html', cta: 'See steel & lumber' },
    { step: 'Floors', head: 'Engineered floor systems that integrate structure and building services.', text: 'Our floor framing systems are developed around the project\'s spans, loads and service-routing requirements. Joists, trusses, openings and interfaces with steel are coordinated before fabrication to support efficient installation.', detail: 'Open-web floor trusses · Rim boards · Subfloor panels', part: 'Floor systems', href: 'floors.html', cta: 'See floors' },
    { step: 'Walls', head: 'Wall systems coordinated down to the critical interfaces.', text: 'Our exterior wall and interior partition framing is developed around the structural requirements, architectural openings and building systems that must fit within the assembly.', detail: 'Studs and plates · Headers and sills · Wall sheathing', part: 'Wall systems', href: 'walls.html', cta: 'See walls' },
    { step: 'Roof', head: 'Roof structures developed around the architectural vision.', text: 'From complex rooflines to demanding spans and cantilevers, our roof systems are coordinated with the geometry, loads and supporting structure of the residence.', detail: 'Curved rafters · Flat roof joists · Roof sheathing', part: 'Roof systems', href: 'roof.html', cta: 'See roofs' },
    { step: 'Finished', head: 'Let\'s discuss your next project', text: 'Whether you are developing a design or preparing for construction, share your project\'s location, scope and anticipated timeline. Our team will help determine the appropriate next step.', detail: 'Illustration · Finishes by others', part: 'Finished residence', href: 'start-a-project.html', cta: 'Discuss Your Project' }
  ];
  const LAST = STAGES.length - 1;

  /* ---------- renderer, light ---------- */
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' }); }
  catch (error) { root.classList.add('no-3d'); return; } // without WebGL the section is left out
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.6));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  if (THREE.SRGBColorSpace) renderer.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.5, 400);
  let fovTarget = 30, fovNow = 30;
  scene.fog = new THREE.Fog(0xeef0ec, 28, 78);
  scene.add(new THREE.HemisphereLight(0xffffff, 0xb9ae98, 1.35));
  const sun = new THREE.DirectionalLight(0xfff1dc, 2.55);
  sun.position.set(-18, 30, 22);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -22, right: 22, top: 22, bottom: -22, near: 1, far: 90 });
  sun.shadow.bias = -0.00035;
  sun.shadow.normalBias = 0.028;
  scene.add(sun);
  const fill = new THREE.DirectionalLight(0xcfe0ff, 0.62);
  fill.position.set(20, 10, -14);
  scene.add(fill);
  const rim = new THREE.DirectionalLight(0x94c953, 0.22);
  rim.position.set(6, 12, -16);
  scene.add(rim);
  /* soft studio bounce under the model — lifts steel without washing wood */
  const bounce = new THREE.DirectionalLight(0xfff6ea, 0.35);
  bounce.position.set(0, -8, 6);
  scene.add(bounce);
  /* cheap studio env so steel reads as metal, not matte plastic */
  try {
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envScene = new THREE.Scene();
    envScene.add(new THREE.Mesh(
      new THREE.SphereGeometry(12, 24, 16),
      new THREE.MeshBasicMaterial({ color: 0xdde3ea, side: THREE.BackSide })
    ));
    const floorEnv = new THREE.Mesh(
      new THREE.CircleGeometry(11, 32),
      new THREE.MeshBasicMaterial({ color: 0xb8b4aa })
    );
    floorEnv.rotation.x = -Math.PI / 2; floorEnv.position.y = -2;
    envScene.add(floorEnv);
    const env = pmrem.fromScene(envScene, 0.04);
    scene.environment = env.texture;
    scene.environmentIntensity = 0.55;
    pmrem.dispose();
  } catch (_) { /* older Three without PMREM — skip */ }
  /* Paper disc + soft contact shadow — the model sits in a drawing, not void */
  const paperMat = new THREE.MeshStandardMaterial({ color: 0xe8eae4, roughness: 1, metalness: 0 });
  const paper = new THREE.Mesh(new THREE.CircleGeometry(22, 64), paperMat);
  paper.rotation.x = -Math.PI / 2;
  paper.position.y = -0.34;
  paper.receiveShadow = true;
  scene.add(paper);
  const contact = new THREE.Mesh(
    new THREE.CircleGeometry(13.5, 64),
    new THREE.MeshBasicMaterial({ color: 0x121410, transparent: true, opacity: 0.14, depthWrite: false })
  );
  contact.rotation.x = -Math.PI / 2;
  contact.position.y = -0.325;
  contact.scale.set(1.15, 0.72, 1);
  scene.add(contact);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(90, 90), new THREE.ShadowMaterial({ opacity: 0.22 }));
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.32;
  ground.receiveShadow = true;
  scene.add(ground);

  /* Volumetric sun shafts — product-film light cutting through the frame */
  const shaftMat = new THREE.MeshBasicMaterial({
    color: 0xfff3df, transparent: true, opacity: 0.035, depthWrite: false,
    side: THREE.DoubleSide, blending: THREE.AdditiveBlending
  });
  const shafts = [-6.2, -1.4, 2.8, 7.1].map((x, i) => {
    const s = new THREE.Mesh(new THREE.PlaneGeometry(1.05 + (i % 2) * 0.35, 16), shaftMat.clone());
    s.position.set(x, 7.2, 1.2 + (i % 3) * 0.4);
    s.rotation.set(-0.42, 0.18, 0.08 + i * 0.02);
    scene.add(s);
    return s;
  });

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
    site: std({ color: 0xd6d8d2, roughness: 1, metalness: 0 }),
    concrete: std({ map: flakes('#6a6a64', ['#5a5a54', '#787870', '#626258'], 700), roughness: 0.95 }),
    steel: std({ color: 0x2c3844, metalness: 0.82, roughness: 0.28, envMapIntensity: 1.15 }),
    plate: std({ color: 0x4a5662, metalness: 0.85, roughness: 0.26, envMapIntensity: 1.1 }),
    bolt: std({ color: 0xd4d8dc, metalness: 0.95, roughness: 0.22, envMapIntensity: 1.2 }),
    hanger: std({ color: 0x8e949a, metalness: 0.78, roughness: 0.36, envMapIntensity: 0.9 }),
    lumber: std({ map: grain('#d6ab72', 'rgba(140,92,40,.16)', 'rgba(255,225,180,.2)'), roughness: 0.78 }),
    sill: std({ map: grain('#93a46c', 'rgba(60,75,30,.2)', 'rgba(215,230,170,.18)'), roughness: 0.85 }),
    osb: std({ map: flakes('#c29a5f', ['#a97f45', '#d8b87f', '#8f6a38', '#e2c690'], 1500), roughness: 0.9 }),
    rafter: std({ map: grain('#b0713a', 'rgba(80,40,10,.2)', 'rgba(255,200,140,.18)'), roughness: 0.7 }),
    roofing: std({ color: 0x23292d, metalness: 0.35, roughness: 0.6 }),
    cladding: std({ map: grain('#8a5531', 'rgba(35,15,5,.32)', 'rgba(220,160,100,.16)'), roughness: 0.75 }),
    stone: std({ map: flakes('#d8d5cd', ['#c4c1b9', '#e8e5de'], 400), roughness: 0.9 }),
    frame: std({ color: 0x15191c, metalness: 0.5, roughness: 0.45 }),
    glass: std({ color: 0x9fc0c9, metalness: 0.2, roughness: 0.06, transparent: true, opacity: 0.34, depthWrite: false }),
    copper: std({ color: 0xb87333, metalness: 0.85, roughness: 0.32, envMapIntensity: 1.05 }),
    duct: std({ color: 0x9aa19f, metalness: 0.35, roughness: 0.55 }),
    deck: std({ map: grain('#a98560', 'rgba(60,35,15,.25)', 'rgba(240,210,170,.15)'), roughness: 0.85 }),
    fabric: std({ color: 0xece8de, roughness: 1 }),
    trunk: std({ color: 0x5d4632, roughness: 1 }),
    leaf: std({ color: 0x55713b, roughness: 1, flatShading: true })
  };
  /* Real profiles — not everything is a box */
  function makeIBeam() {
    const shape = new THREE.Shape();
    /* Deep flange profile so I reads clearly when scaled */
    const W = 0.42, H = 0.55, tw = 0.055, tf = 0.09;
    shape.moveTo(-W, -H); shape.lineTo(W, -H); shape.lineTo(W, -H + tf);
    shape.lineTo(tw, -H + tf); shape.lineTo(tw, H - tf); shape.lineTo(W, H - tf);
    shape.lineTo(W, H); shape.lineTo(-W, H); shape.lineTo(-W, H - tf);
    shape.lineTo(-tw, H - tf); shape.lineTo(-tw, -H + tf); shape.lineTo(-W, -H + tf);
    shape.closePath();
    const g = new THREE.ExtrudeGeometry(shape, { depth: 1, bevelEnabled: false, steps: 1 });
    g.translate(0, 0, -0.5);
    g.computeVertexNormals();
    return g;
  }
  function makeAngle() {
    const shape = new THREE.Shape();
    const W = 0.5, T = 0.12;
    shape.moveTo(-W, -W); shape.lineTo(W, -W); shape.lineTo(W, -W + T);
    shape.lineTo(-W + T, -W + T); shape.lineTo(-W + T, W); shape.lineTo(-W, W);
    shape.closePath();
    const g = new THREE.ExtrudeGeometry(shape, { depth: 1, bevelEnabled: false, steps: 1 });
    g.translate(0, 0, -0.5);
    g.computeVertexNormals();
    return g;
  }
  function makeCChannel() {
    const shape = new THREE.Shape();
    const W = 0.5, H = 0.5, T = 0.1;
    shape.moveTo(-W, -H); shape.lineTo(W, -H); shape.lineTo(W, -H + T);
    shape.lineTo(-W + T, -H + T); shape.lineTo(-W + T, H - T); shape.lineTo(W, H - T);
    shape.lineTo(W, H); shape.lineTo(-W, H); shape.closePath();
    const g = new THREE.ExtrudeGeometry(shape, { depth: 1, bevelEnabled: false, steps: 1 });
    g.translate(0, 0, -0.5);
    g.computeVertexNormals();
    return g;
  }
  const GEO = {
    box: new THREE.BoxGeometry(1, 1, 1),
    cone: new THREE.ConeGeometry(0.5, 1, 9),
    ball: new THREE.IcosahedronGeometry(0.5, 1),
    cyl: new THREE.CylinderGeometry(0.5, 0.5, 1, 12),
    hex: new THREE.CylinderGeometry(0.5, 0.5, 1, 6),
    ibeam: makeIBeam(),
    angle: makeAngle(),
    channel: makeCChannel()
  };

  /* Dust motes in the sun — tiny atmosphere */
  const moteN = 140;
  const motePos = new Float32Array(moteN * 3);
  for (let i = 0; i < moteN; i++) {
    motePos[i * 3] = (rnd() - 0.5) * 26;
    motePos[i * 3 + 1] = rnd() * 11 + 0.5;
    motePos[i * 3 + 2] = (rnd() - 0.5) * 20;
  }
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
  const motes = new THREE.Points(moteGeo, new THREE.PointsMaterial({
    color: 0xffffff, size: 0.055, transparent: true, opacity: 0.32, depthWrite: false, sizeAttenuation: true
  }));
  scene.add(motes);

  /* Shop-drawing dimension cage — drawn around the systems focus */
  const dimPos = new Float32Array(78);
  const dimGeo = new THREE.BufferGeometry();
  dimGeo.setAttribute('position', new THREE.BufferAttribute(dimPos, 3));
  const dimLines = new THREE.LineSegments(dimGeo, new THREE.LineBasicMaterial({
    color: 0x2a3a1c, transparent: true, opacity: 0, depthWrite: false
  }));
  scene.add(dimLines);
  function setDimBox(b, t) {
    const x0 = b[0], y0 = b[1], z0 = b[2], x1 = b[3], y1 = b[4], z1 = b[5];
    const pad = 0.18 * t;
    const pts = [
      [x0 - pad, y0, z0 - pad], [x1 + pad, y0, z0 - pad],
      [x1 + pad, y0, z0 - pad], [x1 + pad, y0, z1 + pad],
      [x1 + pad, y0, z1 + pad], [x0 - pad, y0, z1 + pad],
      [x0 - pad, y0, z1 + pad], [x0 - pad, y0, z0 - pad],
      [x0 - pad, y0, z0 - pad], [x0 - pad, y1 + pad * 0.4, z0 - pad],
      [x1 + pad, y0, z1 + pad], [x1 + pad, y1 + pad * 0.4, z1 + pad],
      [x0 - pad, y1 * 0.55 + y0 * 0.45, z0 - pad], [x1 + pad, y1 * 0.55 + y0 * 0.45, z0 - pad],
      [x0 - pad * 1.6, y0, z0], [x0 - pad * 1.6, y0, z1],
      [x0 - pad * 1.6, y0, z0], [x0 - pad * 1.85, y0, z0],
      [x0 - pad * 1.6, y0, z1], [x0 - pad * 1.85, y0, z1],
      [x0, y0 - pad * 0.5, z1 + pad * 1.4], [x1, y0 - pad * 0.5, z1 + pad * 1.4],
      [x0, y0 - pad * 0.5, z1 + pad * 1.4], [x0, y0 - pad * 0.75, z1 + pad * 1.4],
      [x1, y0 - pad * 0.5, z1 + pad * 1.4], [x1, y0 - pad * 0.75, z1 + pad * 1.4]
    ];
    for (let i = 0; i < pts.length; i++) {
      dimPos[i * 3] = pts[i][0]; dimPos[i * 3 + 1] = pts[i][1]; dimPos[i * 3 + 2] = pts[i][2];
    }
    dimGeo.attributes.position.needsUpdate = true;
  }

  /* ---------- the pieces ---------- */
  const pieces = [];
  let stage = 0;
  function add(mat, name, size, pos, rot, geo) {
    pieces.push({ stage, mat, name, geo: geo || 'box', size, pos, rot: rot || [0, 0, 0] });
  }
  const box = (mat, name, sx, sy, sz, x, y, z, rx, ry, rz) => add(mat, name, [sx, sy, sz], [x, y, z], [rx || 0, ry || 0, rz || 0]);
  /* cyl: diameter × length × diameter — length along local Y, rotate to aim */
  const cyl = (mat, name, d, len, x, y, z, rx, ry, rz) => add(mat, name, [d, len, d], [x, y, z], [rx || 0, ry || 0, rz || 0], 'cyl');
  const hex = (mat, name, d, len, x, y, z, rx, ry, rz) => add(mat, name, [d, len, d], [x, y, z], [rx || 0, ry || 0, rz || 0], 'hex');
  /* ibeam unit is width×height cross-section, length along Z */
  const ibeam = (mat, name, w, h, len, x, y, z, rx, ry, rz) => add(mat, name, [w, h, len], [x, y, z], [rx || 0, ry || 0, rz || 0], 'ibeam');
  const angle = (mat, name, w, h, len, x, y, z, rx, ry, rz) => add(mat, name, [w, h, len], [x, y, z], [rx || 0, ry || 0, rz || 0], 'angle');
  const channel = (mat, name, w, h, len, x, y, z, rx, ry, rz) => add(mat, name, [w, h, len], [x, y, z], [rx || 0, ry || 0, rz || 0], 'channel');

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
    [v.z0, v.z1].forEach(z => { box('sill', 'Sill plate', w, 0.08, 0.2, cx, 0.45, z); for (let x = v.x0 + 0.5; x < v.x1; x += 1.4) { cyl('bolt', 'Anchor bolt', 0.045, 0.16, x, 0.52, z); hex('bolt', 'Anchor nut', 0.07, 0.035, x, 0.6, z); } });
    [v.x0, v.x1].forEach(x => { box('sill', 'Sill plate', 0.2, 0.08, d - 0.2, x, 0.45, cz); for (let z = v.z0 + 0.6; z < v.z1; z += 1.4) { cyl('bolt', 'Anchor bolt', 0.045, 0.16, x, 0.52, z); hex('bolt', 'Anchor nut', 0.07, 0.035, x, 0.6, z); } });
  });

  // 02 Structural steel.
  stage = 2;
  const columns = [];
  [C.z0, C.z1].forEach(z => [-5, -1.7, 1.7, 5].forEach(x => columns.push([x, z, EAVE])));
  [[-11, -2.5], [-11, 4.5], [-8, 4.5], [-5, 4.5], [-8, -2.5]].forEach(([x, z]) => columns.push([x, z, DECK2 - 0.2]));
  [[10, -3.5], [10, 2.5], [7.5, 2.5]].forEach(([x, z]) => columns.push([x, z, DECK2 - 0.2]));
  columns.forEach(([x, z, h]) => {
    box('plate', 'Base plate', 0.5, 0.05, 0.5, x, BASE + 0.12, z);
    [-0.17, 0.17].forEach(dx => [-0.17, 0.17].forEach(dz => {
      cyl('bolt', 'Base plate bolt', 0.04, 0.1, x + dx, BASE + 0.2, z + dz);
      hex('bolt', 'Base plate nut', 0.065, 0.03, x + dx, BASE + 0.26, z + dz);
    }));
    /* single I-section column — length along Z of unit geo, stand it up on Y */
    const ch = h - BASE - 0.12;
    ibeam('steel', 'Steel column', 0.2, 0.3, ch, x, (h + BASE + 0.12) / 2, z, Math.PI / 2, 0, 0);
    box('plate', 'Cap plate', 0.34, 0.05, 0.34, x, h, z);
  });
  function beam(x0, z0, x1, z1, y) {
    const len = Math.hypot(x1 - x0, z1 - z0), a = Math.atan2(-(z1 - z0), x1 - x0), cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    ibeam('steel', 'Steel beam', 0.18, 0.28, len, cx, y, cz, 0, a, 0);
    [[x0, z0], [x1, z1]].forEach(([x, z]) => {
      box('plate', 'Bolted connection', 0.26, 0.3, 0.04, x, y, z);
      [-0.08, 0.08].forEach(dy => [-0.07, 0.07].forEach(dz => hex('bolt', 'Connection bolt', 0.045, 0.04, x + 0.1, y + dy, z + dz, 0, 0, Math.PI / 2)));
    });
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
  [C.z0, -1.17, 1.17, C.z1].forEach(z => {
    curved('steel', 'Curved steel rib', z, 0.14, 0.2, 18, 0);
    [-5, 5].forEach(x => cyl('steel', 'Rib post', 0.1, Math.max(0.2, curve(x) - EAVE + 0.1), x, (curve(x) + EAVE) / 2, z));
  });
  /* Moment stiffeners, bracing, and joist seats — the connections that make the system */
  columns.forEach(([x, z]) => {
    if (Math.abs(x) > 9 || Math.abs(z) > 4.2) return;
    [-0.14, 0.14].forEach(dz => {
      box('plate', 'Stiffener plate', 0.18, 0.28, 0.02, x, DECK2 - 0.35, z + dz);
      box('plate', 'Stiffener plate', 0.18, 0.22, 0.02, x, EAVE - 0.18, z + dz);
    });
  });
  const _braceDir = new THREE.Vector3(), _braceQ = new THREE.Quaternion(), _braceE = new THREE.Euler(), _up = new THREE.Vector3(0, 1, 0);
  function brace(x0, y0, z0, x1, y1, z1) {
    _braceDir.set(x1 - x0, y1 - y0, z1 - z0);
    const len = _braceDir.length();
    _braceDir.normalize();
    _braceQ.setFromUnitVectors(_up, _braceDir);
    _braceE.setFromQuaternion(_braceQ);
    cyl('steel', 'Steel brace', 0.07, len, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, _braceE.x, _braceE.y, _braceE.z);
    box('plate', 'Brace gusset', 0.22, 0.18, 0.04, x0, y0, z0);
    box('plate', 'Brace gusset', 0.22, 0.18, 0.04, x1, y1, z1);
  }
  brace(-1.7, DECK2 + 0.2, C.z0, 1.7, EAVE - 0.6, C.z0);
  brace(1.7, DECK2 + 0.2, C.z0, -1.7, EAVE - 0.6, C.z0);
  brace(-1.7, DECK2 + 0.2, C.z1, 1.7, EAVE - 0.6, C.z1);
  brace(1.7, DECK2 + 0.2, C.z1, -1.7, EAVE - 0.6, C.z1);
  [-5, -1.7, 1.7, 5].forEach(x => {
    [C.z0, C.z1].forEach(z => {
      const sz = z + (z > 0 ? -0.22 : 0.22);
      angle('hanger', 'Joist seat', 0.16, 0.14, 0.2, x, DECK2 - 0.16, sz, 0, 0, z > 0 ? 0 : Math.PI);
      [-0.05, 0.05].forEach(dx => hex('bolt', 'Seat bolt', 0.04, 0.05, x + dx, DECK2 - 0.1, sz));
    });
  });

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
      /* Joist hangers at the steel / rim interface */
      if (i % 2 === 0) {
        channel('hanger', 'Joist hanger', 0.1, 0.2, 0.12, x, y - 0.18, v.z0 + 0.14, 0, 0, 0);
        channel('hanger', 'Joist hanger', 0.1, 0.2, 0.12, x, y - 0.18, v.z1 - 0.14, 0, Math.PI, 0);
      }
    }
    /* Bridging / strongback keeps the system stiff */
    for (let k = 1; k < 3; k++) {
      const z = v.z0 + d * k / 3;
      box('lumber', 'Bridging', w - 0.3, 0.05, 0.05, cx, y - 0.18, z);
    }
    const px = Math.round(w / 2.4), pz = Math.round(d / 1.25);
    for (let j = 0; j < pz; j++) for (let i = 0; i < px; i++) box('osb', 'Subfloor panel', w / px - 0.02, 0.035, d / pz - 0.02, v.x0 + (i + 0.5) * w / px, y, v.z0 + (j + 0.5) * d / pz);
  }
  [L, C, R].forEach(v => floor(v, DECK1 + 0.1, 'Floor truss'));
  floor(C, DECK2, 'Open-web floor truss');
  /* Coordinated services — round copper + oval ducts through the webs */
  [-3.2, -1.1, 1.1, 3.2].forEach((x, i) => {
    cyl('copper', 'Supply run', 0.055, 5.8, x, DECK2 - 0.2, 0.1, Math.PI / 2, 0, 0);
    cyl('copper', 'Return run', 0.042, 5.4, x + 0.18, DECK2 - 0.28, 0.05, Math.PI / 2, 0, 0);
    if (i % 2 === 0) cyl('duct', 'Service duct', 0.22, 4.6, x * 0.55, DECK2 - 0.22, 0.2, Math.PI / 2, 0, 0);
  });
  for (let i = 0; i < 6; i++) {
    const x = -4 + i * 1.55;
    cyl('duct', 'Branch duct', 0.12, 1.8, x, DECK2 - 0.22, 1.6, Math.PI / 2, 0.35, 0);
    /* elbow as a short torus-ish ball joint */
    add('duct', 'Duct fitting', [0.14, 0.14, 0.14], [x, DECK2 - 0.22, 0.75], null, 'ball');
  }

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
  /* Hold-downs, blocking, and double top plates at openings — wall as a system */
  WALLS.forEach(w => {
    w.openings.forEach(([a, b]) => {
      [a - 0.12, b + 0.12].forEach(u => {
        if (w.axis === 'x') {
          angle('hanger', 'Hold-down', 0.12, 0.5, 0.1, u, w.y + 0.35, w.at + w.out * 0.02, 0, 0, w.out > 0 ? 0 : Math.PI);
          hex('bolt', 'Hold-down anchor', 0.06, 0.05, u, w.y + 0.14, w.at);
        } else {
          angle('hanger', 'Hold-down', 0.12, 0.5, 0.1, w.at + w.out * 0.02, w.y + 0.35, u, 0, Math.PI / 2, w.out > 0 ? 0 : Math.PI);
          hex('bolt', 'Hold-down anchor', 0.06, 0.05, w.at, w.y + 0.14, u);
        }
      });
      place(w, (a + b) / 2, w.y + w.h - 0.22, b - a + 0.2, 0.08, 0.14, 0, 'lumber', 'Header blocking');
    });
    const len = w.to - w.from, n = Math.round(len / 1.2);
    for (let i = 1; i < n; i++) {
      const u = w.from + len * i / n;
      if (w.openings.some(o => u > o[0] && u < o[1])) continue;
      place(w, u, w.y + w.h * 0.48, 0.05, 0.05, 0.14, 0, 'lumber', 'Blocking');
    }
  });

  // 05 Roof systems.
  stage = 5;
  for (let i = 0; i <= 15; i++) curved('rafter', 'Curved rafter', C.z0 - 0.5 + (C.z1 - C.z0 + 1) * i / 15, 0.065, 0.17, 12, 0.19);
  [L, R].forEach(v => {
    const w = v.x1 - v.x0, d = v.z1 - v.z0, cx = (v.x0 + v.x1) / 2, cz = (v.z0 + v.z1) / 2, n = Math.round(d / 0.5);
    for (let i = 0; i <= n; i++) box('rafter', 'Flat roof joist', w + 0.5, 0.22, 0.07, cx, DECK2 - 0.08, v.z0 + d * i / n);
    for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) box('osb', 'Roof sheathing', (w + 0.6) / 3 - 0.02, 0.035, (d + 0.6) / 3 - 0.02, cx - (w + 0.6) / 2 + (i + 0.5) * (w + 0.6) / 3, DECK2 + 0.06, cz - (d + 0.6) / 2 + (j + 0.5) * (d + 0.6) / 3);
    /* Collar ties / blocking across flat roof joists */
    for (let k = 1; k < 3; k++) box('lumber', 'Roof blocking', w * 0.85, 0.06, 0.06, cx, DECK2 - 0.02, v.z0 + d * k / 3);
  });
  for (let j = 0; j < 4; j++) curved('osb', 'Roof sheathing', C.z0 - 0.55 + (C.z1 - C.z0 + 1.1) * (j + 0.5) / 4, (C.z1 - C.z0 + 1.1) / 4 - 0.025, 0.035, 12, 0.295);
  /* Hurricane ties where rafters seat on the steel ribs */
  for (let i = 0; i <= 8; i++) {
    const x = C.x0 + (C.x1 - C.x0) * i / 8;
    [C.z0, C.z1].forEach(z => {
      const tz = z + (z > 0 ? -0.12 : 0.12);
      angle('hanger', 'Hurricane tie', 0.1, 0.14, 0.06, x, curve(x) - 0.04, tz, 0, 0, z > 0 ? -0.4 : 0.4);
      hex('bolt', 'Tie bolt', 0.035, 0.05, x, curve(x) - 0.01, tz);
    });
  }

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
  for (let x = -5; x <= 5.01; x += 1.25) cyl('frame', 'Guard rail post', 0.045, 1.05, x, DECK2 + 0.5, C.z1 + 0.7);
  box('frame', 'Guard rail', 10.1, 0.06, 0.07, 0, DECK2 + 1.04, C.z1 + 0.7);
  box('glass', 'Glass guard', 10, 0.85, 0.02, 0, DECK2 + 0.52, C.z1 + 0.7);
  box('deck', 'Balcony', 10.1, 0.12, 0.8, 0, DECK2 - 0.1, C.z1 + 0.42);
  [[-2.9, 5.4], [2.6, 5.7]].forEach(([x, z]) => {
    box('fabric', 'Lounge seat', 1.7, 0.28, 0.75, x, 0.62, z); box('fabric', 'Lounge seat', 1.7, 0.45, 0.2, x, 0.92, z - 0.35);
    box('frame', 'Side table', 0.55, 0.32, 0.55, x + 1.35, 0.55, z + 0.1);
  });
  [-5.7, 5.7, 7, 8.3].forEach((x, i) => { box('stone', 'Planter', 0.8, 0.5, 0.8, x, 0.24, 5.6); add('leaf', 'Planting', [0.95, 0.75 + (i % 2) * 0.3, 0.95], [x, 0.85, 5.6], null, 'ball'); });
  [[-12.6, -4.6, 1], [-11.2, -5.4, 1.35], [-12.8, 6.4, 0.8], [11.4, 5.8, 1], [12, -3.8, 1.25], [10.6, -5.5, 0.9], [-4, -6, 1.1], [3.6, -6.1, 0.85]].forEach(([x, z, s]) => {
    cyl('trunk', 'Tree', 0.26 * s, 1.4 * s, x, 0.7 * s, z);
    [0, 1, 2].forEach(k => add('leaf', 'Tree', [(2.2 - k * 0.55) * s, 1.7 * s, (2.2 - k * 0.55) * s], [x, (1.8 + k * 0.85) * s, z], null, 'cone'));
  });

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
  const structuralN = pieces.filter(p => p.stage > 0 && p.stage < LAST).length;
  const introCount = document.querySelector('.anat-intro-count');
  if (introCount) introCount.textContent = structuralN.toLocaleString('en-US') + ' pieces. One coordinated system. Scroll builds it; scrolling back takes it apart.';
  const list3d = [...meshes.entries()].map(([key, list]) => {
    const [mat, geo] = key.split('/');
    const mesh = new THREE.InstancedMesh(GEO[geo], MAT[mat], list.length);
    mesh.castShadow = mat !== 'glass' && mat !== 'site';
    mesh.receiveShadow = mat !== 'glass';
    mesh.frustumCulled = false;
    mesh.userData.list = list;
    list.forEach((p, i) => { p.mesh = mesh; p.id = i; mesh.setColorAt(i, WHITE); });
    scene.add(mesh);
    return mesh;
  });

  // Blueprint: the edges of every structural piece, strongest on the first stage.
  const edges = new THREE.EdgesGeometry(GEO.box).attributes.position, lines = [], v3 = new THREE.Vector3();
  pieces.filter(p => p.stage > 0 && p.stage < LAST).forEach(p => {
    dummy.position.fromArray(p.pos); dummy.rotation.set(...p.rot); dummy.scale.fromArray(p.size); dummy.updateMatrix();
    for (let i = 0; i < edges.count; i++) { v3.fromBufferAttribute(edges, i).applyMatrix4(dummy.matrix); lines.push(v3.x, v3.y, v3.z); }
  });
  const lineGeo = new THREE.BufferGeometry();
  lineGeo.setAttribute('position', new THREE.Float32BufferAttribute(lines, 3));
  const blueprint = new THREE.LineSegments(lineGeo, new THREE.LineBasicMaterial({ color: 0x2f4a1c, transparent: true, opacity: 0.3, depthWrite: false }));
  scene.add(blueprint);

  // Place every piece for a build position between 0 and LAST: stage n arrives while the position goes from n-1 to n.
  let placed = 0, explodeAmt = 0, explodeStage = -1, punch = 0;
  const SYS_FOCUS_STAGES = [3, 4, 5, 2];
  const explodeOrigin = new THREE.Vector3();
  function build(pos) {
    placed = 0;
    const ex = ease(explodeAmt);
    pieces.forEach(p => {
      const t = p.stage === 0 ? 1 : clamp((pos - (p.stage - 1) - p.delay) / 0.28), e = ease(t);
      const drop = p.stage === 1 ? 0.8 : p.stage === LAST ? 1.2 : 2.6;
      let x = p.pos[0], y = p.pos[1] + (1 - e) * drop, z = p.pos[2];
      /* Systems: explode from the focus centroid — shop-drawing separation */
      let rx = p.rot[0], ry = p.rot[1], rz = p.rot[2];
      let k = t <= 0 ? 0 : 0.35 + 0.65 * e;
      if (explodeAmt > 0.01 && e > 0.15) {
        if (p.stage === explodeStage) {
          /* skip big sheathing panels — they turn into ugly face-planes when exploded */
          const isSlab = /panel|sheathing|membrane|Subfloor/i.test(p.name);
          const amt = isSlab ? 0.08 : 1;
          const ox = (p.pos[0] - explodeOrigin.x) * 0.16 * ex * amt;
          const oy = (p.pos[1] - explodeOrigin.y) * 0.12 * ex * amt + 0.05 * ex * amt;
          const oz = (p.pos[2] - explodeOrigin.z) * 0.14 * ex * amt;
          x += ox; y += oy; z += oz;
          if (!isSlab) {
            rx += (p.id % 5 - 2) * 0.008 * ex;
            ry += (p.id % 7 - 3) * 0.006 * ex;
          }
        } else if (p.stage > 0) {
          k *= 1 - 0.08 * ex;
          y -= 0.08 * ex;
        }
      }
      dummy.position.set(x, y, z);
      dummy.rotation.set(rx, ry, rz);
      dummy.scale.set(p.size[0] * k, p.size[1] * k, p.size[2] * k);
      dummy.updateMatrix();
      p.mesh.setMatrixAt(p.id, dummy.matrix);
      if (t > 0.95 && p.stage > 0) placed++;
    });
    list3d.forEach(m => { m.instanceMatrix.needsUpdate = true; m.boundingSphere = null; });
    renderer.shadowMap.needsUpdate = true;
  }

  /* ---------- camera: anatomy stages + film act framings ---------- */
  const VIEWS = [
    { az: 0.62, el: 0.5, box: [-11.5, 0, -4.5, 10.5, 8.6, 5.5] },
    { az: 0.5, el: 0.74, box: [-11.5, 0, -4, 10.5, 2, 5] },
    { az: 0.34, el: 0.3, box: [-11, 0, -4, 10, 8.6, 5] },
    { az: 0.72, el: 0.62, box: [-11.2, 0, -4, 8.5, 5.5, 5] },
    { az: 0.24, el: 0.25, box: [-11.2, 0, -3.5, 10, 8, 4.5] },
    { az: -0.56, el: 0.46, box: [-11.5, 0.5, -4.5, 10.5, 8.8, 5] },
    { az: 0.42, el: 0.27, box: [-12, 0, -4, 11, 8.6, 7] }
  ];
  const OPEN_A = { az: 0.98, el: 0.18, box: [-5.2, 0.1, -2.6, 9.8, 7.4, 4.6], zoom: 1.12, fov: 34 };
  const OPEN_B = { az: 0.52, el: 0.34, box: [-7.2, 0, -3.4, 10.8, 8.0, 5.4], zoom: 1.2, fov: 28 };
  const IDEA_VIEW = { az: 0.38, el: 0.24, box: [-10.8, 0, -3.8, 10.8, 8.2, 5.8], zoom: 1.08, fov: 27 };
  /* Systems peel the finishes and dolly into structure — not the clothed house */
  const SYS_BUILDS = [3.88, 4.78, 5.42, 2.48];
  /* Each system has a wide establishing beat, then a connection close-up */
  /* Floors: look along the joist web (not into an OSB billboard). Others: connection-first. */
  const SYS_VIEWS = [
    { az: 0.22, el: 0.12, box: [-2.6, 3.45, 0.4, 1.6, 3.95, 3.3], zoom: 0.78, fov: 30 },
    { az: 0.18, el: 0.14, box: [-4.4, 1.3, 2.85, -1.8, 3.5, 3.7], zoom: 0.74, fov: 31 },
    { az: -0.55, el: 0.32, box: [-2.2, 6.5, -0.6, 2.4, 8.7, 2.9], zoom: 0.72, fov: 30 },
    { az: 0.72, el: 0.12, box: [3.8, 0.5, 2.35, 5.7, 4.2, 3.7], zoom: 0.7, fov: 30 }
  ];
  const SYS_CLOSE = [
    { az: 0.55, el: 0.1, box: [-1.2, 3.5, 1.5, 0.5, 3.88, 3.1], zoom: 0.64, fov: 27 },
    { az: 0.28, el: 0.1, box: [-3.9, 1.8, 3.05, -2.3, 3.35, 3.65], zoom: 0.62, fov: 28 },
    { az: -0.35, el: 0.26, box: [-1.0, 6.9, 0.1, 1.2, 8.3, 2.0], zoom: 0.6, fov: 27 },
    { az: 0.95, el: 0.08, box: [4.4, 0.5, 2.7, 5.4, 2.2, 3.55], zoom: 0.58, fov: 27 }
  ];
  const SYS_LABELS = [
    [
      ['Open-web joist', 'Services through the web', [-0.4, 3.55, 2.6]],
      ['Subfloor', 'OSB over trusses', [0.4, 4.0, 2.2]],
      ['Service duct', 'Coordinated in the web', [-1.1, 3.65, 1.5]],
      ['Joist hanger', 'Steel-to-wood seat', [-1.7, 3.7, 3.2]]
    ],
    [
      ['Stud bay', 'Coordinated openings', [-3.1, 2.4, 3.35]],
      ['Header', 'Rough opening pack', [-3.4, 3.15, 3.5]],
      ['Hold-down', 'Uplift path to foundation', [-4.55, 1.55, 3.5]],
      ['Blocking', 'Stiffens the wall plane', [-3.0, 2.7, 3.45]]
    ],
    [
      ['Curved rib', 'Steel carries the curve', [0.2, 7.6, 0.6]],
      ['Rafter seat', 'Bearing on the rib', [-0.8, 7.1, 1.4]],
      ['Hurricane tie', 'Rafter to steel', [0.0, 7.35, 3.2]],
      ['Roof blocking', 'Locks the joist field', [-7.5, 3.85, 1.0]]
    ],
    [
      ['Column base', 'Plate and anchors', [5.0, 0.85, 3.4]],
      ['Bolted connection', 'Steel to wood interface', [4.6, 3.2, 3.2]],
      ['Stiffener plate', 'Moment continuity', [5.0, 3.55, 3.35]],
      ['Steel brace', 'Lateral system', [0.0, 5.2, 3.4]]
    ]
  ];
  const METHOD_VIEW = { az: 0.58, el: 0.3, box: [-10.2, -0.1, -4.2, 13.2, 8.6, 6.4], zoom: 1.14, fov: 25 };
  function blendView(a, b, t) {
    return {
      az: mix(a.az, b.az, t), el: mix(a.el, b.el, t),
      box: a.box.map((n, i) => mix(n, b.box[i], t)),
      zoom: mix(a.zoom, b.zoom, t), fov: mix(a.fov, b.fov, t)
    };
  }
  let area = null, areaAge = 0, fit = null, filmMode = 'open', camEase = 0.1, lastSys = -1;
  function readArea() {
    const c = canvas.getBoundingClientRect(), cw = c.width, ch = c.height;
    const r = s => { const el = q(s); return el ? el.getBoundingClientRect() : { top: 0, bottom: ch, left: 0, right: 0, height: 0 }; };
    if (filmMode === 'anatomy' || root.classList.contains('explore')) {
      const bottom = r('.anat-meta2').height ? r('.anat-meta2').top : r('.anat-bar').top;
      if (root.classList.contains('explore')) area = { l: 20, r: cw - 20, t: 150, b: bottom - c.top - 20 };
      else area = cw >= 900
        ? { l: r('.anat-copy').right - c.left + 20, r: cw - 24, t: Math.max(120, r('.anat-chips').bottom - c.top + 4), b: bottom - c.top - 4 }
        : { l: 6, r: cw - 6, t: 110, b: Math.max(180, r('.anat-copy').top - c.top - 4) };
      return;
    }
    if (filmMode === 'open') area = { l: cw * 0.44, r: cw - 28, t: ch * 0.2, b: ch * 0.84 };
    else if (filmMode === 'idea') area = { l: cw * 0.06, r: cw - 24, t: ch * 0.16, b: ch * 0.8 };
    else if (filmMode === 'systems') area = { l: cw * 0.34, r: cw - 16, t: ch * 0.1, b: ch * 0.9 };
    else if (filmMode === 'method') area = { l: cw * 0.46, r: cw - 20, t: ch * 0.14, b: ch * 0.86 };
    else area = { l: 24, r: cw - 24, t: 100, b: ch - 40 };
  }
  const view = { az: OPEN_A.az, el: OPEN_A.el, box: OPEN_A.box.slice() };
  let lastFilmMode = '';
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
    [['Illustration', 'Finishes by others', [0, 8.9, 3.5]]]
  ];
  const callBox = q('.anat-callouts'), callEls = [];
  CALLS.forEach((list, si) => list.forEach(([b, s, p]) => {
    const el = document.createElement('div'); el.className = 'anat-callout';
    el.innerHTML = '<p><b>' + b + '</b><span>' + s + '</span></p>';
    callBox.appendChild(el); callEls.push({ el, p, si });
  }));
  /* Systems shop-drawing callouts — projected onto the close-up */
  let sysCallHost = document.querySelector('.sys-callouts');
  if (!sysCallHost) {
    sysCallHost = document.createElement('div');
    sysCallHost.className = 'sys-callouts';
    sysCallHost.setAttribute('aria-hidden', 'true');
    (document.querySelector('.cine') || document.body).appendChild(sysCallHost);
  }
  const sysCallEls = SYS_LABELS.map((list, si) => list.map(([b, s, p], li) => {
    const el = document.createElement('div');
    el.className = 'sys-call';
    el.innerHTML = '<i></i><p><b>' + b + '</b><span>' + s + '</span></p>';
    sysCallHost.appendChild(el);
    return { el, p, si, li };
  })).flat();
  const hudDim = document.querySelector('.hero-hud .hud-dim') || document.querySelector('.hero-hud span:nth-child(2)');
  const MODE_DIM = {
    open: 'FRAME · STEEL + WOOD',
    idea: 'SYSTEM THINKING',
    anatomy: 'BUILD SEQUENCE',
    systems: 'SHOP DETAIL',
    method: 'DELIVERY PATH',
    out: '—'
  };
  let stageIdx = -1;
  function showStage(i) {
    if (i === stageIdx) return;
    stageIdx = i;
    const d = STAGES[i];
    q('.anat-chapter').textContent = '0' + i + ' / ' + d.step.toUpperCase();
    q('.anat-h').textContent = d.head;
    q('.anat-text').textContent = d.text;
    q('.anat-detail').textContent = d.detail;
    q('.anat-partname').textContent = d.part;
    const a = q('.anat-btn'); a.href = d.href; q('.anat-btn span').textContent = d.cta;
    qa('.anat-steps button').forEach((b, n) => b.setAttribute('aria-current', n === i ? 'step' : 'false'));
    qa('.anat-chips li').forEach((li, n) => li.classList.toggle('is-on', i >= [1, 4, LAST][n]));
    if (window.gsap && !still) gsap.fromTo(qa('.anat-copy > *'), { y: 14, opacity: 0 }, { y: 0, opacity: 1, duration: 0.45, stagger: 0.05, ease: 'power3.out', overwrite: true });
  }

  /* ---------- film timeline + anatomy scroll ---------- */
  let progress = 0, shown = 0, built = -1, vis = true, worldAlpha = 1, sysIdx = 0;
  let targetBuild = 2.15, viewBlend = null;
  function readAnatomyProgress() {
    const r = root.getBoundingClientRect(), span = root.offsetHeight - innerHeight;
    if (!still && span > 0) progress = clamp(-r.top / span);
    else if (still) progress = progress;
  }
  addEventListener('scroll', readAnatomyProgress, { passive: true });
  qa('.anat-steps button').forEach((b, n) => b.addEventListener('click', () => {
    if (still) { progress = n / LAST; targetBuild = n; return; }
    const top = root.getBoundingClientRect().top + scrollY, span = root.offsetHeight - innerHeight;
    scrollTo({ top: top + span * (n / LAST) + (n < LAST ? 2 : -2), behavior: 'smooth' });
  }));

  function applyFilm(film) {
    if (!film) return;
    const act = film.act | 0;
    worldAlpha = film.worldAlpha != null ? film.worldAlpha : (act >= 6 ? 0 : 1);
    sysIdx = film.sys | 0;
    if (worldStage) {
      worldStage.style.opacity = worldAlpha.toFixed(3);
      const interact = worldAlpha > 0.05 && ((filmMode === 'anatomy' && exploring()) || !!film.orbit);
      worldStage.style.pointerEvents = interact ? 'auto' : 'none';
      canvas.style.pointerEvents = interact ? 'auto' : 'none';
    }
    camEase = 0.1;
    explodeStage = -1;
    if (act <= 1) {
      filmMode = 'open';
      const hp = smooth(film.hp || 0);
      /* hero: assemble steel, then dolly around the frame */
      targetBuild = still ? 2.35 : mix(1.75, 2.72, hp);
      viewBlend = blendView(OPEN_A, OPEN_B, hp);
      zoomTarget = viewBlend.zoom;
      fovTarget = viewBlend.fov;
      camEase = 0.065;
    } else if (act === 2) {
      filmMode = 'idea';
      targetBuild = 2.65;
      viewBlend = IDEA_VIEW;
      zoomTarget = IDEA_VIEW.zoom;
      fovTarget = IDEA_VIEW.fov;
      camEase = 0.06;
    } else if (act === 3) {
      readAnatomyProgress();
      const ar = root.getBoundingClientRect();
      if (ar.top > innerHeight * 0.15) {
        filmMode = 'idea';
        targetBuild = 2.7;
        viewBlend = IDEA_VIEW;
        zoomTarget = IDEA_VIEW.zoom;
        fovTarget = IDEA_VIEW.fov;
      } else {
        filmMode = 'anatomy';
        targetBuild = progress * LAST;
        viewBlend = null;
        zoomTarget = 1;
        fovTarget = 28;
        camEase = 0.12;
      }
    } else if (act === 4) {
      filmMode = 'systems';
      const si = clamp(sysIdx, 0, SYS_BUILDS.length - 1);
      /* local beat inside the system: establish → explode → connection close-up */
      const local = clamp(((film.sp || 0) * 4) - si);
      const beat = smooth(clamp((local - 0.12) / 0.78));
      const sv = blendView(SYS_VIEWS[si], SYS_CLOSE[si], beat);
      targetBuild = SYS_BUILDS[si];
      viewBlend = sv;
      zoomTarget = sv.zoom;
      fovTarget = sv.fov;
      explodeStage = SYS_FOCUS_STAGES[si];
      explodeOrigin.set(
        (sv.box[0] + sv.box[3]) * 0.5,
        (sv.box[1] + sv.box[4]) * 0.5,
        (sv.box[2] + sv.box[5]) * 0.5
      );
      /* explode peaks mid-beat, then settles into the close-up */
      window.__sysBeat = beat;
      window.__sysExplode = Math.sin(clamp(local) * Math.PI);
      camEase = si !== lastSys ? 0.18 : 0.085;
      if (si !== lastSys) { lastSys = si; area = null; areaAge = 99; dragX *= 0.25; dragY *= 0.25; punch = 1.15; }
    } else if (act === 5) {
      filmMode = 'method';
      targetBuild = 5.15;
      viewBlend = METHOD_VIEW;
      zoomTarget = METHOD_VIEW.zoom;
      fovTarget = METHOD_VIEW.fov;
      camEase = 0.08;
    } else {
      filmMode = 'out';
      targetBuild = 5.15;
      viewBlend = METHOD_VIEW;
      zoomTarget = METHOD_VIEW.zoom;
      fovTarget = METHOD_VIEW.fov;
    }
    if (filmMode !== lastFilmMode) {
      lastFilmMode = filmMode;
      area = null; fit = null; areaAge = 99;
      dragX *= 0.2; dragY *= 0.2;
      punch = 1;
      if (cine) {
        cine.classList.remove('act-flash');
        void cine.offsetWidth;
        cine.classList.add('act-flash');
      }
      if (filmMode !== 'anatomy' && exploring()) explore(false);
    }
    if (still) {
      if (act <= 1) targetBuild = 2.25;
      else if (act === 2) targetBuild = 2.55;
      else if (act === 3) targetBuild = Math.round(progress * LAST);
      else if (act === 4) targetBuild = SYS_BUILDS[clamp(sysIdx, 0, 3)];
      else targetBuild = 5.15;
    }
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
    } else { dragX += dx * 0.007; if (exploring() || filmMode === 'open' || filmMode === 'systems') dragY = clamp(dragY + dy * 0.004, -0.45, 0.85); }
  });
  ['pointerup', 'pointercancel'].forEach(t => canvas.addEventListener(t, e => {
    if (t === 'pointerup' && exploring() && moved < 6) pick(e.clientX, e.clientY);
    pointers.delete(e.pointerId); pinch = 0;
  }));
  qa('.zoomctl[data-for="anat"] button').forEach(b => b.addEventListener('click', () => b.dataset.z === 'reset' ? reset() : setZoom(zoomTarget * (b.dataset.z === 'in' ? 0.8 : 1.25))));

  const ray = new THREE.Raycaster(), card = q('.anat-inspect');
  let hot = [];
  function highlight(name) {
    hot.forEach(p => { p.mesh.setColorAt(p.id, WHITE); p.mesh.instanceColor.needsUpdate = true; });
    hot = name ? pieces.filter(p => p.name === name && p.stage <= Math.round(shown)) : [];
    hot.forEach(p => { p.mesh.setColorAt(p.id, ['steel', 'plate', 'frame', 'roofing'].includes(p.mat) ? HOT_DARK : HOT); p.mesh.instanceColor.needsUpdate = true; });
    if (!card) return;
    card.querySelector('b').textContent = name || 'Select a part';
    card.querySelector('span').textContent = name ? hot.length + (hot.length > 1 ? ' pieces' : ' piece') + ' in this model' : 'Click the model to identify its pieces';
  }
  function pick(x, y) {
    const r = canvas.getBoundingClientRect();
    ray.setFromCamera(new THREE.Vector2((x - r.left) / r.width * 2 - 1, -((y - r.top) / r.height) * 2 + 1), camera);
    const hit = ray.intersectObjects(list3d, false).find(h => { const p = h.object.userData.list[h.instanceId]; return p.stage > 0 && p.stage <= Math.round(shown); });
    highlight(hit ? hit.object.userData.list[hit.instanceId].name : null);
  }
  const toggle = q('.anat-explore');
  function explore(on) {
    root.classList.toggle('explore', on);
    if (toggle) { toggle.setAttribute('aria-pressed', on); toggle.textContent = on ? 'Close the 3D view ×' : 'Explore the 3D model'; }
    if (on && Math.round(shown) === 0 && !still) { const n = qa('.anat-steps button')[LAST - 1]; if (n) n.click(); }
    reset(); highlight(null); area = null;
  }
  if (toggle) toggle.addEventListener('click', () => explore(!exploring()));
  addEventListener('keydown', e => { if (e.key === 'Escape' && exploring()) explore(false); });

  /* ---------- hero hotspots projected onto the shared world ---------- */
  const HOTSPOTS = [
    { id: 'roof', pos: [0, 7.6, 0.2] },
    { id: 'steel', pos: [5, 3.1, 3.5] },
    { id: 'floor', pos: [-0.8, 3.55, 3.1] },
    { id: 'wall', pos: [-7.8, 2.0, 4.3] },
    { id: 'all', pos: [8.6, 2.3, 0.8] }
  ];
  const hotHost = document.querySelector('.hero-hots');
  const hotNodes = {};
  if (hotHost) {
    [...hotHost.querySelectorAll('a')].forEach(a => {
      const key = [...a.classList].find(c => c.startsWith('h-'));
      if (!key) return;
      hotNodes[key.slice(2)] = a;
      a.classList.add('is-3d');
    });
  }
  function projectHotspots() {
    if (!hotHost) return;
    const show = filmMode === 'open' && worldAlpha > 0.4;
    hotHost.style.opacity = show ? '1' : '0';
    hotHost.style.pointerEvents = show ? 'auto' : 'none';
    if (!show) return;
    const cw = canvas.clientWidth, ch = canvas.clientHeight;
    HOTSPOTS.forEach(({ id, pos }) => {
      const el = hotNodes[id];
      if (!el) return;
      tmp.fromArray(pos).project(camera);
      const x = (tmp.x + 1) / 2 * cw, y = (1 - tmp.y) / 2 * ch;
      const on = tmp.z > -1 && tmp.z < 1 && x > cw * 0.3 && x < cw - 10 && y > 60 && y < ch - 60;
      el.style.left = '0'; el.style.top = '0';
      el.style.opacity = on ? '1' : '0';
      el.style.pointerEvents = on ? 'auto' : 'none';
      el.style.transform = 'translate(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px)';
    });
  }

  /* ---------- loop ---------- */
  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setPixelRatio(Math.min(devicePixelRatio, innerWidth < 900 ? 1.15 : 1.5));
    renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.updateProjectionMatrix();
    area = null; fit = null;
  }
  new ResizeObserver(resize).observe(canvas);
  new IntersectionObserver(([e]) => {
    if (!e.isIntersecting && exploring()) explore(false);
  }, { threshold: 0.05 }).observe(root);

  const tmp = new THREE.Vector3();
  let dim = 1, litStage = -1, scrollEnergy = 0, lastScrollY = scrollY;
  const MUTE = new THREE.Color(0.62, 0.64, 0.6);
  const SYS_HOT = new THREE.Color(1.42, 1.28, 0.98);
  const SYS_HOT_METAL = new THREE.Color(4.4, 4.1, 3.6);
  const SYS_HOT_SERVICE = new THREE.Color(2.4, 1.5, 0.85);
  const METAL_MATS = ['steel', 'plate', 'frame', 'roofing', 'bolt', 'hanger'];
  function clearFocus() {
    if (litStage < 0) return;
    litStage = -1;
    pieces.forEach(p => p.mesh.setColorAt(p.id, WHITE));
    list3d.forEach(m => { if (m.instanceColor) m.instanceColor.needsUpdate = true; });
  }
  function focusSystem(si) {
    if (filmMode !== 'systems') { clearFocus(); return; }
    const want = SYS_FOCUS_STAGES[clamp(si, 0, 3)];
    if (want === litStage) return;
    litStage = want;
    pieces.forEach(p => {
      let col = WHITE;
      if (p.stage === want) {
        if (METAL_MATS.includes(p.mat)) col = SYS_HOT_METAL;
        else if (p.mat === 'copper' || p.mat === 'duct') col = SYS_HOT_SERVICE;
        else col = SYS_HOT;
      } else if (p.stage > 0) col = MUTE;
      p.mesh.setColorAt(p.id, col);
    });
    list3d.forEach(m => { if (m.instanceColor) m.instanceColor.needsUpdate = true; });
  }
  let houseOffAt = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    applyFilm(window.NAFilm);
    if (worldAlpha < 0.02) return;
    /* the residence belongs to the hero and the anatomy; the other acts show their own set pieces (setpieces.js) */
    const actNow = (window.NAFilm && window.NAFilm.act) | 0;
    const houseOn = !window.NAPieces || actNow === 3;
    canvas.style.opacity = houseOn ? '1' : '0';
    if (houseOn) houseOffAt = 0; else if (!houseOffAt) houseOffAt = now || 1;
    if (!houseOn && (now || 0) - houseOffAt > 800) return;

    /* scroll energy — the film breathes with how fast you move */
    const dy = Math.abs(scrollY - lastScrollY);
    lastScrollY = scrollY;
    scrollEnergy += (Math.min(1.6, dy * 0.045) - scrollEnergy) * 0.12;

    /* explode stays subtle — shop separation, not a debris field */
    const wantExplode = filmMode === 'systems' ? (window.__sysExplode != null ? 0.2 + 0.35 * window.__sysExplode : 0.45) : 0;
    explodeAmt += (wantExplode - explodeAmt) * (still ? 1 : 0.1);

    const catchUp = still ? 1 : (filmMode === 'anatomy' ? 0.1 : filmMode === 'systems' ? 0.12 : 0.08);
    shown += (targetBuild - shown) * catchUp;
    if (Math.abs(shown - built) > 0.002 || Math.abs(wantExplode - explodeAmt) > 0.01) { build(shown); built = shown; }
    const idx = clamp(Math.round(shown), 0, LAST);
    if (filmMode === 'anatomy') showStage(idx);

    const ease = still ? 1 : camEase;
    if (viewBlend) {
      view.az += (viewBlend.az - view.az) * ease;
      view.el += (viewBlend.el - view.el) * ease;
      view.box = view.box.map((n, k) => n + (viewBlend.box[k] - n) * ease);
    } else viewAt(shown);

    /* systems: slow auto-orbit around the detail */
    if (filmMode === 'systems' && !still && !dragX && fine) view.az += 0.00055;

    zoom += (zoomTarget - zoom) * Math.max(0.1, ease);
    azOff += (dragX - azOff) * 0.14; elOff += (dragY - elOff) * 0.14;

    /* mouse parallax on look — product-film feel */
    const ptr = (window.NA && NA.pointer) || { x: 0, y: 0 };
    const mx = (filmMode === 'open' || filmMode === 'systems') ? ptr.x * 0.045 : ptr.x * 0.02;
    const my = (filmMode === 'open' || filmMode === 'systems') ? ptr.y * 0.03 : ptr.y * 0.015;

    punch *= still ? 0 : 0.88;
    const swayAmt = (filmMode === 'open' ? 0.07 : filmMode === 'idea' ? 0.035 : filmMode === 'systems' ? 0.015 : 0.045) * (1 + scrollEnergy * 0.35);
    const sway = still || exploring() ? 0 : Math.sin((now || 0) * 0.0002) * swayAmt;
    /* micro-shake on punch — film cut energy */
    const shake = still ? 0 : punch * punch * 0.012;
    const shX = shake * Math.sin((now || 0) * 0.09);
    const shY = shake * Math.cos((now || 0) * 0.11);

    fovNow += ((fovTarget + punch * 2.8 + scrollEnergy * 0.9) - fovNow) * 0.1;
    if (Math.abs(camera.fov - fovNow) > 0.02) { camera.fov = fovNow; camera.updateProjectionMatrix(); }

    placeCamera(view.az + azOff + sway + mx + shX, clamp(view.el + elOff + my + shY, 0.06, 1.4));

    const wantDim = filmMode === 'method' ? 0.42 : filmMode === 'idea' ? 0.72 : filmMode === 'systems' ? 1.12 : 1;
    dim += (wantDim - dim) * 0.07;
    /* sun drifts across the day as the film advances */
    const day = (now || 0) * 0.000015 + (filmMode === 'systems' ? 0.35 : filmMode === 'method' ? 0.55 : 0.1);
    sun.position.set(-18 + Math.sin(day) * 4, 28 + Math.cos(day) * 3, 20 + Math.cos(day) * 4);
    sun.intensity = 2.55 * dim;
    fill.intensity = 0.62 * dim;
    bounce.intensity = (filmMode === 'systems' ? 0.55 : 0.32) * dim;
    rim.intensity = (filmMode === 'systems' ? 0.55 : filmMode === 'open' ? 0.28 : 0.12) * dim;
    if (scene.environmentIntensity != null)
      scene.environmentIntensity = (filmMode === 'systems' ? 0.85 : filmMode === 'open' ? 0.6 : 0.4) * Math.min(1.1, dim);

    const fogNear = filmMode === 'systems' ? 10 : filmMode === 'open' ? 24 : 30;
    const fogFar = filmMode === 'systems' ? 42 : filmMode === 'open' ? 72 : 88;
    scene.fog.near += (fogNear - scene.fog.near) * 0.06;
    scene.fog.far += (fogFar - scene.fog.far) * 0.06;

    const bp = filmMode === 'open' ? 0.06 : filmMode === 'idea' ? 0.05 : filmMode === 'systems' ? 0.08 : 0.04;
    blueprint.material.opacity += (bp - blueprint.material.opacity) * 0.08;
    motes.material.opacity = (filmMode === 'method' ? 0.1 : filmMode === 'systems' ? 0.38 : 0.28) * dim;
    motes.rotation.y = (now || 0) * 0.00004;
    paper.material.color.setHex(filmMode === 'systems' ? 0xe4e6e0 : 0xe8eae4);
    contact.material.opacity = (filmMode === 'systems' ? 0.2 : 0.14) * Math.min(1, dim);

    /* shafts breathe with the sun and act */
    const shaftOp = (filmMode === 'open' ? 0.05 : filmMode === 'systems' ? 0.07 : filmMode === 'idea' ? 0.03 : 0.015) * dim;
    shafts.forEach((s, i) => {
      s.material.opacity += (shaftOp * (0.7 + (i % 3) * 0.15) - s.material.opacity) * 0.08;
      s.rotation.y = 0.18 + Math.sin((now || 0) * 0.00008 + i) * 0.04;
      s.visible = filmMode !== 'method' && filmMode !== 'out';
    });

    /* dimension cage tracks the systems focus box */
    const wantDimOp = filmMode === 'systems' ? 0.55 * explodeAmt : 0;
    dimLines.material.opacity += (wantDimOp - dimLines.material.opacity) * 0.1;
    if (filmMode === 'systems') setDimBox(SYS_VIEWS[clamp(sysIdx, 0, 3)].box, explodeAmt);

    /* steel pulse on systems steel beat */
    if (filmMode === 'systems' && litStage === 2) {
      const pulse = 0.5 + Math.sin((now || 0) * 0.004) * 0.5;
      MAT.steel.emissive = MAT.steel.emissive || new THREE.Color(0x000000);
      MAT.steel.emissive.setRGB(0.04 * pulse, 0.08 * pulse, 0.12 * pulse);
      MAT.plate.emissive = MAT.plate.emissive || new THREE.Color(0x000000);
      MAT.plate.emissive.setRGB(0.03 * pulse, 0.05 * pulse, 0.08 * pulse);
    } else if (MAT.steel.emissive) {
      MAT.steel.emissive.setRGB(0, 0, 0);
      if (MAT.plate.emissive) MAT.plate.emissive.setRGB(0, 0, 0);
    }

    focusSystem(sysIdx);
    if (cine) {
      cine.style.setProperty('--energy', scrollEnergy.toFixed(3));
      cine.dataset.mode = filmMode;
      cine.classList.toggle('is-systems', filmMode === 'systems');
      cine.classList.toggle('is-open', filmMode === 'open');
    }
    if (hudDim) {
      const label = filmMode === 'systems'
        ? ['FLOORS · JOISTS', 'WALLS · FRAMING', 'ROOF · RIBS', 'STEEL · CONNECTIONS'][clamp(sysIdx, 0, 3)]
        : filmMode === 'anatomy'
          ? ('STAGE 0' + idx + ' · ' + STAGES[idx].step.toUpperCase())
          : MODE_DIM[filmMode] || MODE_DIM.open;
      if (hudDim.textContent !== label) hudDim.textContent = label;
    }
    if (filmMode === 'anatomy') {
      const bar = q('.anat-bar i'); if (bar) bar.style.transform = 'scaleX(' + progress.toFixed(3) + ')';
      const count = q('.anat-count');
      if (count) count.textContent = placed.toLocaleString('en-US') + ' / ' + (pieces.length - perStage[0].length).toLocaleString('en-US') + ' pieces';
    }
    const cw = canvas.clientWidth, ch = canvas.clientHeight;
    callEls.forEach(({ el, p, si }) => {
      const on = filmMode === 'anatomy' && !exploring() && si === idx && shown > si - 0.12;
      el.classList.toggle('on', on);
      if (!on) return;
      tmp.fromArray(p).project(camera);
      const x = (tmp.x + 1) / 2 * cw, y = (1 - tmp.y) / 2 * ch, label = el.querySelector('p');
      el.classList.toggle('flip', x + label.offsetWidth + 50 > cw);
      el.classList.toggle('low', !!area && y < area.t + 84);
      el.style.transform = 'translate(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px)';
    });
    const beat = window.__sysBeat || 0;
    sysCallEls.forEach(({ el, p, si, li }) => {
      /* reveal callouts in sequence as the beat advances */
      const reveal = li < 2 ? 0.18 : 0.42 + (li - 2) * 0.16;
      const on = false && filmMode === 'systems' && si === clamp(sysIdx, 0, 3) && explodeAmt > 0.25 && beat >= reveal;
      el.classList.toggle('on', on);
      if (!on) {
        el.style.opacity = '0';
        return;
      }
      tmp.fromArray(p).project(camera);
      const x = (tmp.x + 1) / 2 * cw, y = (1 - tmp.y) / 2 * ch;
      const visible = tmp.z > -1 && tmp.z < 1 && x > 40 && x < cw - 40 && y > 80 && y < ch - 80;
      el.style.opacity = visible ? '1' : '0';
      el.classList.toggle('flip', x > cw * 0.62);
      el.style.transform = 'translate(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px)';
    });
    projectHotspots();
    areaAge++;
    renderer.render(scene, camera);
  }

  window.NAWorld = {
    setFilm: applyFilm,
    explore,
    LAST
  };
  window.NASystems3D = {
    setSystem(i) { sysIdx = i | 0; }
  };

  readAnatomyProgress();
  applyFilm(window.NAFilm || { act: 1, hp: 0, worldAlpha: 1, sys: 0 });
  resize();
  requestAnimationFrame(frame);
})();
