/* Set pieces: a different, physically detailed 3D object for each part of the film.
   The residence (world3d.js) owns the hero and the anatomy. This module draws the other acts:
   the idea (a steel-to-glulam joint), the four systems (floor, wall, roof, portal bay) and the
   method (model → shop → truck → site). Real shadow maps, screen-space ambient occlusion,
   image-based lighting, bevelled geometry and procedural PBR textures keep it from looking like boxes. */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

const stage = document.querySelector('.cine-world');
if (stage && !/[?&]pieces=0/.test(location.search)) boot();

function boot() {
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const mix = (a, b, t) => a + (b - a) * t;
  const smooth = t => t * t * (3 - 2 * t);
  const ease = t => 1 - Math.pow(1 - t, 3);

  const canvas = document.createElement('canvas');
  canvas.id = 'piece-canvas';
  canvas.setAttribute('aria-hidden', 'true');
  stage.appendChild(canvas);
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' }); }
  catch (_) { return; }
  const PR = Math.min(devicePixelRatio, 1.25);
  renderer.setPixelRatio(PR);
  renderer.setClearColor(0x000000, 0);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.02;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.5, 220);
  {
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.03).texture;
    pmrem.dispose();
  }
  scene.add(new THREE.HemisphereLight(0xf4f6ff, 0xc2b8a4, 0.55));
  const sun = new THREE.DirectionalLight(0xfff0dc, 2.7);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1536, 1536);
  Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 80 });
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.03;
  sun.shadow.radius = 4;
  scene.add(sun, sun.target);
  const fillL = new THREE.DirectionalLight(0xcfe0ff, 0.5);
  fillL.position.set(14, 5, -8);
  scene.add(fillL);
  const rimL = new THREE.DirectionalLight(0xdff5c0, 0.35);
  rimL.position.set(0, 9, -14);
  scene.add(rimL);

  /* ---------- procedural PBR textures ---------- */
  let seed = 3;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
  const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
  const tex = (c, srgb = true) => {
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 8;
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };
  const mkCanvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const hex = h => [(h >> 16) & 255, (h >> 8) & 255, h & 255];

  /* flat-sawn timber: growth rings, late-wood bands, knots, fine fibres. u runs along the board. */
  function woodMaps({ base = 0xd9b27c, dark = 0x9a6a3a, rings = 14, lam = 0, knots = 2, w = 768, h = 192 }) {
    const col = mkCanvas(w, h), bmp = mkCanvas(w, h);
    const cg = col.getContext('2d'), bg = bmp.getContext('2d');
    const ci = cg.createImageData(w, h), bi = bg.createImageData(w, h);
    const b = hex(base), d = hex(dark);
    const ph = rnd() * 6.28, ph2 = rnd() * 6.28;
    const kn = Array.from({ length: knots }, () => ({ x: rnd() * w, y: rnd() * h, s: 6 + rnd() * 10 }));
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      let t = y / h * rings + 0.1 * Math.sin(x / w * 6.283 + ph) + 0.03 * Math.sin(x / w * 31 + ph2) + (hash(x * 0.05, y * 0.4) - 0.5) * 0.25;
      kn.forEach(k => { const dx = (x - k.x) / (k.s * 3.2), dy = (y - k.y) / k.s; t += 4 * Math.exp(-(dx * dx + dy * dy)); });
      const f = t - Math.floor(t);
      const late = sstep(0.5, 0.9, f) * (1 - sstep(0.94, 1, f));
      const fibre = (hash(x * 0.9, y * 2.3) - 0.5) * 0.10 + (hash(x * 0.07, y * 0.9) - 0.5) * 0.06;
      let m = 1 - late * 0.26 + fibre;
      let kd = 0; kn.forEach(k => { const dx = (x - k.x) / (k.s * 1.1), dy = (y - k.y) / (k.s * 0.45); kd = Math.max(kd, Math.exp(-(dx * dx + dy * dy) * 1.6)); });
      m *= 1 - kd * 0.35;
      if (lam) { const l = y / h * lam, lf = l - Math.floor(l); m *= 0.93 + 0.1 * hash(Math.floor(l), 3); if (lf < 0.035 || lf > 0.965) m *= 0.72; }
      const mx = clamp(late * 0.7 + kd * 0.5);
      const i = (y * w + x) * 4;
      ci.data[i] = (b[0] * (1 - mx) + d[0] * mx) * m;
      ci.data[i + 1] = (b[1] * (1 - mx) + d[1] * mx) * m;
      ci.data[i + 2] = (b[2] * (1 - mx) + d[2] * mx) * m;
      ci.data[i + 3] = 255;
      const g = clamp(255 * (0.78 - late * 0.4 - kd * 0.2 + fibre * 1.5), 0, 255);
      bi.data[i] = bi.data[i + 1] = bi.data[i + 2] = g; bi.data[i + 3] = 255;
    }
    cg.putImageData(ci, 0, 0); bg.putImageData(bi, 0, 0);
    return { map: tex(col), bump: tex(bmp, false) };
  }
  function strandMaps(w = 512) {
    const col = mkCanvas(w, w), bmp = mkCanvas(w, w);
    const cg = col.getContext('2d'), bg = bmp.getContext('2d');
    cg.fillStyle = '#b98f55'; cg.fillRect(0, 0, w, w); bg.fillStyle = '#777'; bg.fillRect(0, 0, w, w);
    const tones = ['#a47a42', '#d2ab6e', '#8c6733', '#e0bd84', '#b58b4f', '#c99f62'];
    for (let i = 0; i < 2600; i++) {
      const x = rnd() * w, y = rnd() * w, l = 16 + rnd() * 44, th = 4 + rnd() * 7, a = rnd() * 3.14;
      [cg, bg].forEach((g, k) => {
        g.save(); g.translate(x, y); g.rotate(a);
        g.fillStyle = k ? 'rgb(' + (90 + rnd() * 120 | 0) + ',' + (90 + rnd() * 120 | 0) + ',' + (90 + rnd() * 120 | 0) + ')' : tones[(rnd() * tones.length) | 0];
        g.globalAlpha = 0.9; g.fillRect(-l / 2, -th / 2, l, th); g.restore();
      });
    }
    return { map: tex(col), bump: tex(bmp, false) };
  }
  function noiseMap(w, size, fine) {
    const c = mkCanvas(w, w), g = c.getContext('2d'), im = g.createImageData(w, w);
    for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) {
      const v = 128 + (hash(x / size, y / size) - 0.5) * 70 + (hash(x * 1.3, y * 1.7) - 0.5) * fine;
      const i = (y * w + x) * 4; im.data[i] = im.data[i + 1] = im.data[i + 2] = clamp(v, 0, 255); im.data[i + 3] = 255;
    }
    g.putImageData(im, 0, 0);
    return tex(c, false);
  }
  function concreteMap() {
    const c = mkCanvas(512, 512), g = c.getContext('2d');
    g.fillStyle = '#8b8a84'; g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 5000; i++) { g.fillStyle = 'rgba(' + (rnd() > 0.5 ? '40,40,36' : '200,198,190') + ',' + (0.06 + rnd() * 0.18) + ')'; g.fillRect(rnd() * 512, rnd() * 512, 1 + rnd() * 3, 1 + rnd() * 3); }
    return tex(c);
  }
  function teethMap() {
    const c = mkCanvas(128, 128), g = c.getContext('2d');
    g.fillStyle = '#9aa3aa'; g.fillRect(0, 0, 128, 128);
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { g.fillStyle = '#5d666d'; g.beginPath(); g.arc(4 + x * 8, 4 + y * 8, 1.7, 0, 6.28); g.fill(); }
    return tex(c);
  }

  const woodVariants = [
    woodMaps({ base: 0xdab482, dark: 0x9c6a38, rings: 13, knots: 1 }),
    woodMaps({ base: 0xd3a874, dark: 0x93602f, rings: 17, knots: 1 }),
    woodMaps({ base: 0xe0bd8c, dark: 0xa87740, rings: 11, knots: 1 }),
    woodMaps({ base: 0xcfa06a, dark: 0x8d5a2b, rings: 15, knots: 2 })
  ];
  const glulamMaps = woodMaps({ base: 0xe3c391, dark: 0xb98a52, rings: 6, lam: 9, knots: 0, h: 256 });
  const lvlMaps = woodMaps({ base: 0xe6c999, dark: 0xb89256, rings: 4, lam: 16, knots: 0, h: 256 });
  const treatedMaps = woodMaps({ base: 0x95a878, dark: 0x5f7448, rings: 13, knots: 1 });
  const osbMaps = strandMaps();
  const millScale = noiseMap(256, 3, 34);
  const std = o => new THREE.MeshStandardMaterial(Object.assign({ envMapIntensity: 0.85 }, o));
  const phys = o => new THREE.MeshPhysicalMaterial(Object.assign({ envMapIntensity: 0.9 }, o));
  const woodMat = v => std({ map: v.map, bumpMap: v.bump, bumpScale: 1.1, roughness: 0.72, metalness: 0 });
  const MAT = {
    fir: woodVariants.map(woodMat),
    glulam: woodMat(glulamMaps),
    lvl: woodMat(lvlMaps),
    treated: woodMat(treatedMaps),
    osb: std({ map: osbMaps.map, bumpMap: osbMaps.bump, bumpScale: 1.4, roughness: 0.88 }),
    steel: phys({ color: 0x424d57, metalness: 0.6, roughness: 0.46, bumpMap: millScale, bumpScale: 0.35, clearcoat: 0.25, clearcoatRoughness: 0.6 }),
    steelDark: phys({ color: 0x2b333a, metalness: 0.55, roughness: 0.5, bumpMap: millScale, bumpScale: 0.35 }),
    galv: phys({ color: 0xb3bbc2, metalness: 0.92, roughness: 0.34, bumpMap: millScale, bumpScale: 0.25 }),
    teeth: std({ map: teethMap(), metalness: 0.85, roughness: 0.4 }),
    bolt: phys({ color: 0xc9ced3, metalness: 1, roughness: 0.26 }),
    weld: std({ color: 0x7f868c, metalness: 0.8, roughness: 0.55 }),
    copper: std({ color: 0xc27a3d, metalness: 0.95, roughness: 0.28 }),
    duct: std({ color: 0xb4bbbf, metalness: 0.85, roughness: 0.38 }),
    pexR: std({ color: 0xc23a2e, roughness: 0.4 }),
    pexB: std({ color: 0x2f62b8, roughness: 0.4 }),
    concrete: std({ map: concreteMap(), roughness: 0.96 }),
    grout: std({ color: 0xa9a8a2, roughness: 0.95 }),
    gasket: std({ color: 0x6f8f4a, roughness: 0.9 }),
    wrap: std({ color: 0xf2f3ef, roughness: 0.85, transparent: true, opacity: 0.88, side: THREE.DoubleSide }),
    roofing: phys({ color: 0x2c343a, metalness: 0.7, roughness: 0.38 }),
    green: std({ color: 0x94c953, roughness: 0.45 }),
    rubber: std({ color: 0x1c1f21, roughness: 0.85 }),
    paint: std({ color: 0x7ea848, roughness: 0.55 })
  };
  const firAt = i => MAT.fir[((i % 4) + 4) % 4];

  /* ---------- geometry helpers ---------- */
  const shadows = m => { m.castShadow = true; m.receiveShadow = true; return m; };
  /* map UVs along the longest axis so the grain follows the board */
  function grainUV(geo, sx, sy, sz, k = 0.30) {
    const pos = geo.attributes.position, uv = geo.attributes.uv;
    const L = [sx, sy, sz].indexOf(Math.max(sx, sy, sz)), o1 = (L + 1) % 3, o2 = (L + 2) % 3;
    for (let i = 0; i < pos.count; i++) {
      const c = [pos.getX(i), pos.getY(i), pos.getZ(i)];
      uv.setXY(i, c[L] * k, (c[o1] + c[o2] * 1.7) * k * 1.6);
    }
    uv.needsUpdate = true;
    return geo;
  }
  function rbox(sx, sy, sz, r) {
    const rad = r != null ? r : Math.min(0.022, Math.min(sx, sy, sz) * 0.22);
    return new RoundedBoxGeometry(sx, sy, sz, 1, rad);
  }
  const lumber = (sx, sy, sz, mat) => shadows(new THREE.Mesh(grainUV(rbox(sx, sy, sz), sx, sy, sz), mat));
  const plate = (sx, sy, sz, mat = MAT.galv) => shadows(new THREE.Mesh(rbox(sx, sy, sz, Math.min(0.012, Math.min(sx, sy, sz) * 0.3)), mat));
  /* I-section extruded along local Z, then turned to run along x | y | z */
  function iBeamGeo(len, w, h, tf, tw) {
    const s = new THREE.Shape(), a = w / 2, b = h / 2;
    s.moveTo(-a, -b); s.lineTo(a, -b); s.lineTo(a, -b + tf); s.lineTo(tw / 2, -b + tf); s.lineTo(tw / 2, b - tf);
    s.lineTo(a, b - tf); s.lineTo(a, b); s.lineTo(-a, b); s.lineTo(-a, b - tf); s.lineTo(-tw / 2, b - tf);
    s.lineTo(-tw / 2, -b + tf); s.lineTo(-a, -b + tf); s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: len, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.012, bevelSegments: 1, steps: 1 });
    g.translate(0, 0, -len / 2);
    return g;
  }
  function orient(obj, axis) {
    if (axis === 'x') obj.rotation.y = Math.PI / 2;
    else if (axis === 'y') obj.rotation.x = -Math.PI / 2;
  }
  /* a bolt with washers, nut and exposed threads. Local +Y is the head side. */
  function makeBolt(len, r) {
    const g = new THREE.Group();
    const shank = shadows(new THREE.Mesh(new THREE.CylinderGeometry(r, r, len + r * 3, 12), MAT.bolt));
    shank.position.y = -r * 0.5;
    const head = shadows(new THREE.Mesh(new THREE.CylinderGeometry(r * 1.8, r * 1.8, r * 1.3, 6), MAT.bolt));
    head.position.y = len / 2 + r * 0.95;
    const w1 = shadows(new THREE.Mesh(new THREE.CylinderGeometry(r * 2.7, r * 2.7, r * 0.3, 20), MAT.galv));
    w1.position.y = len / 2 + r * 0.15;
    const w2 = w1.clone(); w2.position.y = -len / 2 - r * 0.15;
    const nut = shadows(new THREE.Mesh(new THREE.CylinderGeometry(r * 1.8, r * 1.8, r * 1.5, 6), MAT.bolt));
    nut.position.y = -len / 2 - r * 0.3 - r * 0.75;
    g.add(shank, head, w1, w2, nut);
    return g;
  }

  /* ---------- a piece is a set of parts that arrive from outside and can be pulled apart ---------- */
  function makePiece() {
    const group = new THREE.Group();
    const parts = [];
    const api = {
      group, parts, labels: [], center: new THREE.Vector3(), minY: 0,
      add(obj, opts = {}) {
        obj.userData.home = obj.position.clone();
        obj.userData.delay = opts.delay != null ? opts.delay : 0;
        obj.userData.free = !!opts.free;
        obj.userData.stage = opts.stage || 0;
        group.add(obj); parts.push(obj);
        return obj;
      },
      lum(sx, sy, sz, mat, x, y, z, opts) { const m = lumber(sx, sy, sz, mat); m.position.set(x, y, z); return api.add(m, opts); },
      plate(sx, sy, sz, x, y, z, opts, mat) { const m = plate(sx, sy, sz, mat); m.position.set(x, y, z); return api.add(m, opts); },
      mesh(geo, mat, x, y, z, opts) { const m = shadows(new THREE.Mesh(geo, mat)); m.position.set(x, y, z); return api.add(m, opts); },
      cyl(r, len, mat, x, y, z, axis = 'y', opts = {}) {
        const m = shadows(new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, opts.seg || 16), mat));
        if (axis === 'x') m.rotation.z = Math.PI / 2; else if (axis === 'z') m.rotation.x = Math.PI / 2;
        m.position.set(x, y, z); return api.add(m, opts);
      },
      bolt(x, y, z, axis = 'z', len = 0.8, r = 0.045, opts = {}) {
        const g = makeBolt(len, r);
        if (axis === 'x') g.rotation.z = -Math.PI / 2; else if (axis === 'z') g.rotation.x = Math.PI / 2;
        g.position.set(x, y, z);
        return api.add(g, Object.assign({ delay: 0.3 }, opts));
      },
      ibeam(len, w, h, tf, tw, mat, x, y, z, axis, opts) {
        const m = shadows(new THREE.Mesh(iBeamGeo(len, w, h, tf, tw), mat));
        orient(m, axis);
        m.position.set(x, y, z);
        return api.add(m, opts);
      },
      weld(x0, y0, z0, x1, y1, z1, opts) {
        const a = new THREE.Vector3(x0, y0, z0), b = new THREE.Vector3(x1, y1, z1), d = b.clone().sub(a);
        const m = shadows(new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, d.length(), 6), MAT.weld));
        m.position.copy(a).add(b).multiplyScalar(0.5);
        m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
        return api.add(m, opts);
      },
      /* many small identical items as one draw call, riding on a parent part */
      dots(parent, geo, mat, list) {
        const im = new THREE.InstancedMesh(geo, mat, list.length), o = new THREE.Object3D();
        list.forEach((q, i) => { o.position.set(q[0], q[1], q[2]); o.rotation.set(...(q[3] || [0, 0, 0])); o.updateMatrix(); im.setMatrixAt(i, o.matrix); });
        im.receiveShadow = true;
        parent.add(im);
        return im;
      },
      label(title, sub, x, y, z, at) { api.labels.push({ title, sub, pos: new THREE.Vector3(x, y, z), at }); },
      finish(radius = 3.2) {
        const box = new THREE.Box3().setFromObject(group);
        box.getCenter(api.center); api.minY = box.min.y;
        parts.forEach(p => {
          if (p.userData.free) { p.userData.dir = new THREE.Vector3(); return; }
          const d = p.userData.home.clone().sub(api.center);
          if (d.lengthSq() < 0.0001) d.set(0, 1, 0);
          p.userData.dir = d.normalize();
        });
        api.radius = radius;
        const ground = new THREE.Mesh(new THREE.PlaneGeometry(70, 70), new THREE.ShadowMaterial({ opacity: 0.22 }));
        ground.rotation.x = -Math.PI / 2; ground.position.set(api.center.x, api.minY - 0.01, api.center.z);
        ground.receiveShadow = true;
        group.add(ground);
        return api;
      }
    };
    return api;
  }

  const nailGeo = new THREE.CylinderGeometry(0.016, 0.016, 0.012, 8);

  /* ======================================================================
     0 · THE IDEA — a steel column carrying a glulam beam through bolted plates
     ====================================================================== */
  function buildJoint() {
    const p = makePiece();
    const cx = -1.3;
    p.mesh(rbox(3.2, 0.6, 2.8, 0.03), MAT.concrete, cx, -2.8, 0, { free: true });                            // footing
    p.mesh(new THREE.BoxGeometry(1.8, 0.07, 1.8), MAT.grout, cx, -2.465, 0, { delay: 0.02 });                // grout pad
    p.plate(1.7, 0.14, 1.7, cx, -2.36, 0, { delay: 0.05 }, MAT.steel);                                       // base plate
    [[-0.7, -0.7], [0.7, -0.7], [-0.7, 0.7], [0.7, 0.7]].forEach(([a, b]) => {                               // anchor rods, nut above the plate
      p.cyl(0.05, 1.5, MAT.bolt, cx + a, -2.0, b, 'y', { delay: 0.06, seg: 10 });
      p.cyl(0.095, 0.1, MAT.bolt, cx + a, -2.25, b, 'y', { delay: 0.06, seg: 6 });
      p.cyl(0.14, 0.03, MAT.galv, cx + a, -2.29, b, 'y', { delay: 0.06, seg: 18 });
    });
    p.ibeam(4.9, 1.05, 1.05, 0.12, 0.08, MAT.steel, cx, 0.1, 0, 'y', { delay: 0.1 });                        // column
    p.weld(cx - 0.52, -2.29, 0.5, cx + 0.52, -2.29, 0.5, { delay: 0.1 });
    p.weld(cx - 0.52, -2.29, -0.5, cx + 0.52, -2.29, -0.5, { delay: 0.1 });
    [0.95, 1.55].forEach(y => p.plate(0.96, 0.08, 0.8, cx, y + 0.5, 0, { delay: 0.12 }, MAT.steel));          // web stiffeners
    p.plate(0.86, 0.1, 0.9, -0.34, 1.2, 0, { delay: 0.3 }, MAT.steel);                                       // beam seat
    p.plate(0.07, 0.62, 0.9, -0.34, 0.9, 0, { delay: 0.3 }, MAT.steel);                                      // seat stiffener
    p.weld(-0.77, 1.15, 0.45, -0.77, 1.15, -0.45, { delay: 0.3 });
    p.lum(4.6, 1.0, 0.64, MAT.glulam, 1.6, 1.75, 0, { delay: 0.45 });                                         // glulam beam
    [-0.36, 0.36].forEach(z => p.plate(1.9, 1.1, 0.08, 0.38, 1.75, z, { delay: 0.6 }, MAT.galv));            // side plates
    for (let r = 0; r < 2; r++) for (let c = 0; c < 3; c++) p.bolt(-0.1 + c * 0.55, 1.4 + r * 0.7, 0, 'z', 0.98, 0.05, { delay: 0.72 });
    p.lum(0.3, 0.5, 2.2, firAt(1), 2.4, 1.4, -1.4, { delay: 0.55 });                                          // incoming joist
    p.plate(0.5, 0.56, 0.06, 2.4, 1.4, -0.35, { delay: 0.7 }, MAT.galv);                                      // face hanger
    [-0.2, 0.2].forEach(dx => p.plate(0.04, 0.5, 0.4, 2.4 + dx, 1.35, -0.55, { delay: 0.7 }, MAT.galv));
    p.label('Seat plate & stiffener', 'Load path from timber to steel', -0.5, 1.2, 0.55, 0.35);
    p.label('Through-bolted plates', 'Detailed in the same model', 0.5, 2.1, 0.45, 0.6);
    return p.finish();
  }

  /* ======================================================================
     1 · FLOORS — metal-plate-connected open-web trusses, services through the webs
     ====================================================================== */
  function buildFloor() {
    const p = makePiece();
    const W = 6.6, D = 4.8, H = 0.85, N = 6, seg = D / N;
    p.lum(W, 0.34, 0.12, firAt(0), 0, 0, -D / 2 - 0.06, { delay: 0.1 });                                      // rim boards
    p.lum(W, 0.34, 0.12, firAt(2), 0, 0, D / 2 + 0.06, { delay: 0.1 });
    const spacing = (W - 0.4) / 10;
    for (let i = 0; i <= 10; i++) {                                                                        // trusses
      const x = -W / 2 + 0.2 + i * spacing, dl = 0.15 + i * 0.025;
      p.lum(0.11, 0.22, D, firAt(i), x, H / 2, 0, { delay: dl });
      p.lum(0.11, 0.22, D, firAt(i + 1), x, -H / 2, 0, { delay: dl });
      for (let k = 0; k < N; k++) {
        const z0 = -D / 2 + k * seg, z1 = z0 + seg, up = k % 2 === 0;
        const ya = up ? -H / 2 : H / 2, yb = up ? H / 2 : -H / 2;
        const len = Math.hypot(seg, yb - ya) - 0.1, ang = Math.atan2(yb - ya, seg);
        const m = p.lum(0.11, 0.17, len, firAt(i + k), x, 0, (z0 + z1) / 2, { delay: dl });
        m.rotation.x = -ang;
      }
      for (let k = 0; k <= N; k++) {                                                                        // nail plates at every joint
        const zj = -D / 2 + k * seg, yj = (k % 2 === 0) ? -H / 2 : H / 2;
        [-1, 1].forEach(s => p.plate(0.012, 0.3, 0.42, x + s * 0.062, yj, zj, { delay: dl + 0.03 }, MAT.teeth));
      }
    }
    /* spiral duct: a tube with ribs, running through the open webs */
    const dg = new THREE.Group();
    const tube = shadows(new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, W + 0.3, 24), MAT.duct)); tube.rotation.z = Math.PI / 2;
    const ribGeo = new THREE.TorusGeometry(0.2, 0.016, 6, 24); ribGeo.rotateY(Math.PI / 2);
    const ribs = new THREE.InstancedMesh(ribGeo, MAT.duct, 48), ro = new THREE.Object3D();
    for (let i = 0; i < 48; i++) { ro.position.set(-W / 2 + i * ((W + 0.2) / 47), 0, 0); ro.updateMatrix(); ribs.setMatrixAt(i, ro.matrix); }
    ribs.castShadow = true;
    dg.add(tube, ribs); dg.position.set(0, 0.05, -0.8);
    p.add(dg, { delay: 0.5 });
    [[0.3, MAT.pexR], [0.52, MAT.pexB], [0.74, MAT.copper]].forEach(([z, m]) => p.cyl(0.045, W + 0.3, m, 0, -0.22, z, 'x', { delay: 0.55 }));
    p.ibeam(D + 0.5, 0.5, 0.52, 0.07, 0.05, MAT.steel, -W / 2 + 0.25, -H / 2 - 0.42, 0, 'z', { delay: 0.05 }); // bearing steel
    p.ibeam(D + 0.5, 0.5, 0.52, 0.07, 0.05, MAT.steel, W / 2 - 0.25, -H / 2 - 0.42, 0, 'z', { delay: 0.05 });
    [-W / 4, W / 4].forEach((px, si) => {                                                                   // subfloor panels with nail rows
      const s = p.lum(W / 2 - 0.02, 0.09, D, MAT.osb, px, H / 2 + 0.155, 0, { delay: 0.85 + si * 0.03 });
      const pts = []; for (let i = 0; i < 11; i++) for (let k = 0; k < 16; k++) pts.push([-(W / 4) + 0.2 + i * (W / 2 - 0.44) / 10, 0.047, -D / 2 + 0.2 + k * (D - 0.4) / 15]);
      p.dots(s, nailGeo, MAT.bolt, pts);
    });
    p.label('Open-web truss', 'Services run through the web', 1.0, 0.25, D / 2 + 0.1, 0.3);
    p.label('Subfloor panels', 'Laid over the trusses', -1.8, H / 2 + 0.3, 1.5, 0.7);
    return p.finish();
  }

  /* ======================================================================
     2 · WALLS — a framed panel with its rough opening, sheathing and hold-downs
     ====================================================================== */
  function buildWall() {
    const p = makePiece();
    const W = 6.4, H = 3.8, T = 0.36, y0 = -H / 2;
    p.lum(W, 0.12, T, MAT.treated, 0, y0 + 0.06, 0, { delay: 0 });                                          // sill plate
    p.mesh(new THREE.BoxGeometry(W, 0.03, T + 0.04), MAT.gasket, 0, y0 - 0.015, 0, { delay: 0 });            // sill gasket
    p.lum(W, 0.12, T, firAt(0), 0, H / 2 - 0.06, 0, { delay: 0.05 });                                        // double top plate
    p.lum(W, 0.12, T, firAt(1), 0, H / 2 - 0.18, 0, { delay: 0.08 });
    const ox0 = -1.0, ox1 = 1.0, oy0 = y0 + 1.1, oy1 = y0 + 2.7;
    const studH = H - 0.12 - 0.24 - 0.12;
    for (let x = -W / 2 + 0.1, i = 0; x <= W / 2 - 0.09; x += 0.82, i++) {
      const inOpening = x > ox0 - 0.16 && x < ox1 + 0.16, dl = 0.1 + (x + W / 2) / W * 0.3;
      if (!inOpening) p.lum(0.12, studH, T, firAt(i), x, 0.0, 0, { delay: dl });
      else {
        const hb = oy0 - (y0 + 0.12) - 0.06;
        p.lum(0.12, hb, T, firAt(i), x, y0 + 0.12 + hb / 2, 0, { delay: dl + 0.1 });
        const ht = (H / 2 - 0.36) - (oy1 + 0.3);
        p.lum(0.12, ht, T, firAt(i + 1), x, oy1 + 0.3 + ht / 2, 0, { delay: dl + 0.1 });
      }
    }
    [ox0 - 0.2, ox1 + 0.2].forEach((x, i) => {                                                              // jack + king studs
      p.lum(0.12, oy1 - y0 - 0.12, T, firAt(2), x + (i ? -0.12 : 0.12), y0 + 0.12 + (oy1 - y0 - 0.12) / 2, 0, { delay: 0.4 });
      p.lum(0.12, studH, T, firAt(3), x, 0, 0, { delay: 0.4 });
    });
    p.lum(ox1 - ox0 + 0.8, 0.32, T, MAT.lvl, 0, oy1 + 0.16, 0, { delay: 0.5 });                              // LVL header
    p.lum(ox1 - ox0 + 0.1, 0.1, T, firAt(0), 0, oy0 - 0.05, 0, { delay: 0.5 });                              // rough sill
    [-W / 2 + 0.45, W / 2 - 0.45].forEach(x => {                                                            // hold-downs + threaded rod
      p.plate(0.09, 1.0, 0.34, x, y0 + 0.7, T / 2 + 0.06, { delay: 0.7 }, MAT.galv);
      p.bolt(x, y0 + 0.42, T / 2 + 0.2, 'z', 0.55, 0.045, { delay: 0.78 });
      p.bolt(x, y0 + 0.82, T / 2 + 0.2, 'z', 0.55, 0.045, { delay: 0.78 });
      p.cyl(0.04, 0.8, MAT.bolt, x, y0 - 0.28, 0.0, 'y', { delay: 0.05, seg: 10 });
    });
    const shape = new THREE.Shape();                                                                        // OSB with the opening cut out
    shape.moveTo(-W / 2, y0 + 0.12); shape.lineTo(W / 2, y0 + 0.12); shape.lineTo(W / 2, H / 2 - 0.36); shape.lineTo(-W / 2, H / 2 - 0.36); shape.closePath();
    const hole = new THREE.Path();
    hole.moveTo(ox0 - 0.03, oy0); hole.lineTo(ox0 - 0.03, oy1); hole.lineTo(ox1 + 0.03, oy1); hole.lineTo(ox1 + 0.03, oy0); hole.closePath();
    shape.holes.push(hole);
    const sg = new THREE.ExtrudeGeometry(shape, { depth: 0.09, bevelEnabled: true, bevelSize: 0.01, bevelThickness: 0.01, bevelSegments: 1 });
    const suv = sg.attributes.uv, spos = sg.attributes.position;
    for (let i = 0; i < spos.count; i++) suv.setXY(i, spos.getX(i) * 0.22, spos.getY(i) * 0.22);
    const sheath = p.mesh(sg, MAT.osb, 0, 0, T / 2 + 0.2, { delay: 0.9 });
    const nails = [];
    for (let x = -W / 2 + 0.1; x < W / 2; x += 0.82) for (let y = y0 + 0.3; y < H / 2 - 0.4; y += 0.5) {
      if (x > ox0 - 0.2 && x < ox1 + 0.2 && y > oy0 - 0.2 && y < oy1 + 0.2) continue;
      nails.push([x, y, 0.1, [Math.PI / 2, 0, 0]]);
    }
    p.dots(sheath, nailGeo, MAT.bolt, nails);
    p.mesh(new THREE.PlaneGeometry(W * 0.5, H * 0.62), MAT.wrap, -W * 0.25, H * 0.1, T / 2 + 0.37, { delay: 1.0 }); // housewrap lapped over part
    p.label('Rough opening', 'LVL header, jack studs and sill', ox1 + 0.2, oy1 - 0.1, 0.3, 0.3);
    p.label('Hold-down', 'Uplift path to the foundation', W / 2 - 0.45, y0 + 0.9, 0.5, 0.62);
    return p.finish();
  }

  /* ======================================================================
     3 · ROOFS — curved steel ribs, curved rafters, decking, a lapped metal sheet
     ====================================================================== */
  function arcBand(R, thick, a0, a1, depth, mat, z) {
    const s = new THREE.Shape();
    s.absarc(0, 0, R + thick / 2, a0, a1, false);
    s.absarc(0, 0, R - thick / 2, a1, a0, true);
    const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelSize: Math.min(0.012, thick * 0.2), bevelThickness: 0.01, bevelSegments: 1, curveSegments: 48 });
    g.translate(0, 0, -depth / 2);
    const uv = g.attributes.uv, pos = g.attributes.position;
    for (let i = 0; i < pos.count; i++) uv.setXY(i, Math.atan2(pos.getY(i), pos.getX(i)) * R * 0.3, pos.getZ(i) * 0.5);
    const m = shadows(new THREE.Mesh(g, mat));
    m.position.z = z;
    return m;
  }
  function buildRoof() {
    const p = makePiece();
    const half = 3.3, rise = 1.8, R = (half * half + rise * rise) / (2 * rise);
    const th = 2 * Math.asin(half / R), a0 = Math.PI / 2 - th / 2, a1 = Math.PI / 2 + th / 2;
    const cy = rise - R - 0.2;
    const put = (m, delay) => { m.position.y = cy; return p.add(m, { delay }); };
    const ribZ = [-2.2, -1.1, 0, 1.1, 2.2];
    ribZ.forEach((z, i) => put(arcBand(R, 0.3, a0, a1, 0.2, MAT.steel, z), 0.05 + i * 0.05));                // steel ribs
    [-1.65, -0.55, 0.55, 1.65].forEach((z, i) => put(arcBand(R + 0.3, 0.15, a0 + 0.015, a1 - 0.015, 0.12, firAt(i), z), 0.4 + i * 0.05)); // rafters
    for (let k = 0; k < 5; k++) {                                                                           // tie plates where rafters cross the ribs
      const ang = a0 + 0.1 + (a1 - a0 - 0.2) * (k / 4);
      ribZ.forEach(z => {
        const m = p.plate(0.18, 0.04, 0.3, Math.cos(ang) * (R + 0.16), cy + Math.sin(ang) * (R + 0.16), z, { delay: 0.35 }, MAT.galv);
        m.rotation.z = ang - Math.PI / 2;
      });
    }
    const boards = 14;
    for (let i = 0; i < boards; i++) {                                                                      // tongue-and-groove decking
      const bz = -2.45 + (i + 0.5) * (4.9 / boards);
      put(arcBand(R + 0.43, 0.08, a0 + 0.015, a1 - 0.015, 4.9 / boards - 0.012, firAt(i), bz), 0.8 + (i % 4) * 0.02);
    }
    put(arcBand(R + 0.5, 0.035, a0 + 0.02, a1 - 0.02, 2.6, MAT.roofing, 1.1), 0.95);                        // metal sheet lapped over part of it
    [-half, half].forEach(x => {                                                                            // posts + bearing beams
      p.ibeam(2.2, 0.38, 0.38, 0.06, 0.045, MAT.steel, x, -1.05, 0, 'y', { delay: 0.02 });
      p.ibeam(5.0, 0.34, 0.3, 0.06, 0.045, MAT.steelDark, x, 0.02, 0, 'z', { delay: 0.05 });
      p.plate(0.5, 0.05, 0.5, x, -2.18, 0, { delay: 0.02 }, MAT.steel);
    });
    p.label('Curved steel rib', 'Carries the roof curve', 0, rise - 0.15, 2.2, 0.3);
    p.label('Rafters on the ribs', 'Bearing and ties detailed', -2.3, 0.9, 1.65, 0.6);
    return p.finish();
  }

  /* ======================================================================
     4 · STEEL & LUMBER — a portal bay with glulam joists hung from the beam
     ====================================================================== */
  function buildBay() {
    const p = makePiece();
    const sp = 2.7, h = 3.2;
    [-sp, sp].forEach(x => {
      p.mesh(rbox(1.5, 0.22, 1.5, 0.02), MAT.concrete, x, -h / 2 - 0.24, 0, { free: true });
      p.plate(1.05, 0.1, 1.05, x, -h / 2 - 0.08, 0, { delay: 0 }, MAT.steel);
      [[-0.38, -0.38], [0.38, -0.38], [-0.38, 0.38], [0.38, 0.38]].forEach(([a, b]) => {
        p.cyl(0.035, 0.55, MAT.bolt, x + a, -h / 2 + 0.14, b, 'y', { delay: 0.05, seg: 10 });
        p.cyl(0.07, 0.07, MAT.bolt, x + a, -h / 2 + 0.03, b, 'y', { delay: 0.05, seg: 6 });
      });
      p.ibeam(h + 0.1, 0.55, 0.55, 0.07, 0.05, MAT.steel, x, 0, 0, 'y', { delay: 0.05 });                   // columns
    });
    p.ibeam(2 * sp + 0.2, 0.42, 0.6, 0.06, 0.05, MAT.steel, 0, h / 2 + 0.1, 0, 'x', { delay: 0.2 });          // beam
    [-sp, sp].forEach(x => {
      const s = Math.sign(x);
      p.plate(0.08, 0.7, 0.55, x - s * 0.34, h / 2 + 0.1, 0, { delay: 0.25 }, MAT.steel);                     // end plates
      for (let r = 0; r < 2; r++) for (let c = 0; c < 2; c++) p.bolt(x - s * 0.4, h / 2 - 0.0 + r * 0.3, -0.15 + c * 0.3, 'x', 0.28, 0.035, { delay: 0.3 });
    });
    for (let i = 0; i < 7; i++) {                                                                           // glulam joists + face hangers
      const z = -1.6 + i * 0.53;
      p.lum(2 * sp - 0.7, 0.42, 0.17, MAT.glulam, 0, h / 2 - 0.4, z, { delay: 0.5 + i * 0.04 });
      [-1, 1].forEach(s => p.plate(0.03, 0.34, 0.24, s * (sp - 0.35 - 0.02), h / 2 - 0.08, z, { delay: 0.52 + i * 0.04 }, MAT.galv));
    }
    [[-sp, 1], [sp, -1]].forEach(([x, s]) => {                                                              // knee braces + gussets
      const m = p.mesh(new THREE.BoxGeometry(0.14, 1.7, 0.2), MAT.steel, x + s * 0.7, h / 2 - 0.95, 0, { delay: 0.35 });
      m.rotation.z = -s * 0.72;
      p.plate(0.5, 0.5, 0.06, x + s * 0.34, h / 2 - 0.38, 0, { delay: 0.35 }, MAT.steel);
    });
    const deck = p.lum(2 * sp - 0.7, 0.1, 3.4, MAT.osb, 0, h / 2 - 0.14, 0, { delay: 0.88 });
    const pts = []; for (let i = 0; i <= 14; i++) for (let k = 0; k < 7; k++) pts.push([-(2 * sp - 0.7) / 2 + 0.25 + i * (2 * sp - 1.2) / 14, 0.052, -1.6 + k * 0.53]);
    p.dots(deck, nailGeo, MAT.bolt, pts);
    p.label('Steel beam & hangers', 'Timber lands on the steel', -1.2, h / 2 + 0.45, 0.8, 0.3);
    p.label('Knee brace & gusset', 'Stiffens the frame', sp - 0.7, h / 2 - 0.95, 0.2, 0.6);
    return p.finish();
  }

  /* ======================================================================
     5 · METHOD — model → shop → panel → truck → erect → done, laid out along a rail
     ====================================================================== */
  function buildPipeline() {
    const p = makePiece();
    const GAP = 6.2, item = i => (i - 2.5) * GAP;
    {   /* 0 · the model: a lit wireframe bay */
      const x = item(0);
      const lat = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(2.8, 1.8, 1.8)), new THREE.LineBasicMaterial({ color: 0x4d7a24 }));
      lat.position.set(x, 1.0, 0); p.add(lat, { free: true });
      for (let a = 0; a < 3; a++) for (let b = 0; b < 2; b++) {
        p.mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.8, 8), MAT.green, x - 1.4 + a * 1.4, 1.0, -0.9 + b * 1.8, { free: true });
        const m = p.mesh(new THREE.CylinderGeometry(0.03, 0.03, 2.8, 8), MAT.green, x, 0.1 + 1.8 * b, -0.9 + b * 1.8, { free: true }); m.rotation.z = Math.PI / 2;
      }
      [-1.4, 0, 1.4].forEach(dx => [0.1, 1.9].forEach(y => [-0.9, 0.9].forEach(z => p.mesh(new THREE.SphereGeometry(0.07, 12, 8), MAT.green, x + dx, y, z, { free: true }))));
      const fl = p.mesh(new THREE.PlaneGeometry(2.8, 1.8), new THREE.MeshBasicMaterial({ color: 0x94c953, transparent: true, opacity: 0.2, side: THREE.DoubleSide }), x, 1.0, 0, { free: true });
      fl.rotation.x = -Math.PI / 2; fl.castShadow = false; fl.receiveShadow = false;
    }
    {   /* 1 · the shop: bundled lumber and a steel beam on dunnage */
      const x = item(1);
      for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) p.lum(2.8, 0.24, 0.34, firAt(r * 4 + c), x, 0.42 + r * 0.26, -0.6 + c * 0.38, { free: true });
      [-0.9, 0.9].forEach(dx => p.plate(0.05, 0.9, 1.55, x + dx, 0.62, 0.0, { free: true }, MAT.rubber));
      [-1.2, 1.2].forEach(dx => p.lum(0.3, 0.14, 1.7, firAt(2), x + dx, 0.07, 0, { free: true }));
      p.ibeam(3.0, 0.34, 0.38, 0.05, 0.04, MAT.steel, x, 1.4, 0.2, 'x', { free: true });
    }
    {   /* 2 · a prefab wall panel on stands */
      const x = item(2);
      p.lum(3.0, 0.1, 2.0, MAT.osb, x, 0.82, 0, { free: true });
      for (let i = 0; i < 8; i++) p.lum(0.12, 0.34, 1.86, firAt(i), x - 1.3 + i * 0.37, 0.6, 0, { free: true });
      [-1.1, 1.1].forEach(dx => p.lum(0.16, 0.5, 2.2, firAt(1), x + dx, 0.25, 0, { free: true }));
    }
    {   /* 3 · flatbed carrying panels */
      const x = item(3);
      p.plate(4.0, 0.14, 1.7, x, 0.5, 0, { free: true }, MAT.steelDark);
      p.plate(0.8, 1.0, 1.55, x + 1.7, 1.05, 0, { free: true }, MAT.paint);
      for (let w = 0; w < 3; w++) [-0.9, 0.9].forEach(z => { p.cyl(0.3, 0.26, MAT.rubber, x - 1.3 + w * 1.2, 0.3, z, 'z', { free: true, seg: 24 }); p.cyl(0.14, 0.3, MAT.galv, x - 1.3 + w * 1.2, 0.3, z, 'z', { free: true }); });
      for (let s = 0; s < 3; s++) p.lum(2.6, 0.12, 1.3, MAT.osb, x - 0.4, 0.66 + s * 0.2, 0, { free: true });
    }
    {   /* 4 · erecting a frame */
      const x = item(4);
      [-1, 1].forEach(s => p.ibeam(2.4, 0.32, 0.32, 0.045, 0.035, MAT.steel, x + s * 1.1, 1.2, 0, 'y', { free: true }));
      p.ibeam(2.6, 0.28, 0.4, 0.05, 0.035, MAT.steel, x, 2.45, 0, 'x', { free: true });
      for (let i = 0; i < 4; i++) p.lum(0.14, 0.32, 1.7, MAT.glulam, x - 0.85 + i * 0.57, 2.1, 0, { free: true });
      p.cyl(0.02, 1.3, MAT.galv, x, 3.2, 0, 'y', { free: true, seg: 6 });
      p.mesh(new THREE.TorusGeometry(0.1, 0.025, 8, 16), MAT.galv, x, 2.5, 0, { free: true });
    }
    {   /* 5 · done */
      const x = item(5);
      p.mesh(rbox(3.0, 0.16, 2.0, 0.02), MAT.concrete, x, 0.08, 0, { free: true });
      [-1.2, 1.2].forEach(dx => [-0.8, 0.8].forEach(dz => p.ibeam(1.9, 0.16, 0.16, 0.025, 0.02, MAT.steel, x + dx, 1.1, dz, 'y', { free: true })));
      p.lum(2.9, 0.12, 2.0, MAT.osb, x, 2.1, 0, { free: true });
      p.lum(2.8, 0.55, 0.08, firAt(2), x, 1.7, 0.84, { free: true });
      p.lum(2.8, 0.55, 0.08, firAt(1), x, 1.7, -0.84, { free: true });
    }
    p.plate(6 * GAP, 0.05, 0.14, 0, 0.03, 1.5, { free: true }, MAT.green);
    p.finish();
    p.pipeline = { gap: GAP, n: 6 };
    return p;
  }


  /* ======================================================================
     H · THE HOME — one bay of a residence, built in front of you as you scroll:
     foundation → steel frame → floor → walls → roof → finishing
     ====================================================================== */
  function buildHome() {
    const p = makePiece();
    const st = (stage, delay = 0) => ({ stage, delay });
    const xs = [-4, 4], zs = [-2.55, 0, 2.55];
    /* 0 · foundation */
    p.mesh(rbox(9.8, 0.4, 6.6, 0.04), MAT.concrete, 0, -0.2, 0, st(0, 0));
    [-2.55, 2.55].forEach((z, i) => p.mesh(rbox(8.8, 0.9, 0.5, 0.03), MAT.concrete, 0, 0.45, z, st(0, 0.1 + i * 0.1)));
    [-4.15, 4.15].forEach((x, i) => p.mesh(rbox(0.5, 0.9, 5.6, 0.03), MAT.concrete, x, 0.45, 0, st(0, 0.25 + i * 0.1)));
    [-2.55, 2.55].forEach(z => p.lum(8.8, 0.12, 0.42, MAT.treated, 0, 0.96, z, st(0, 0.5)));
    [-4.15, 4.15].forEach(x => p.lum(0.42, 0.12, 5.6, MAT.treated, x, 0.96, 0, st(0, 0.55)));
    for (let x = -3.2; x <= 3.2; x += 1.6) [-2.55, 2.55].forEach(z => p.cyl(0.035, 0.5, MAT.bolt, x, 1.12, z, 'y', Object.assign({ seg: 10 }, st(0, 0.7))));
    /* 1 · steel frame */
    xs.forEach(x => zs.forEach((z, i) => {
      p.plate(0.95, 0.1, 0.95, x, 1.03, z, st(1, i * 0.08), MAT.steel);
      [[-0.33, -0.33], [0.33, -0.33], [-0.33, 0.33], [0.33, 0.33]].forEach(([a, b]) => p.cyl(0.03, 0.2, MAT.bolt, x + a, 1.13, z + b, 'y', Object.assign({ seg: 8 }, st(1, i * 0.08 + 0.1))));
      p.ibeam(3.7, 0.55, 0.55, 0.07, 0.05, MAT.steel, x, 2.9, z, 'y', st(1, 0.1 + i * 0.08));
    }));
    xs.forEach((x, i) => p.ibeam(6.0, 0.4, 0.5, 0.06, 0.045, MAT.steel, x, 4.82, 0, 'z', st(1, 0.55 + i * 0.1)));
    p.ibeam(8.0, 0.4, 0.5, 0.06, 0.045, MAT.steel, 0, 4.82, 0, 'x', st(1, 0.7));
    /* 2 · floor: open-web trusses + subfloor */
    {
      const L = 7.4, Hh = 0.7, N = 8, seg = L / N, yb = 1.12, yt = yb + Hh;
      for (let i = 0; i < 10; i++) {
        const z = -2.25 + i * 0.5, dl = 0.05 + i * 0.04;
        p.lum(L, 0.22, 0.11, firAt(i), 0, yt, z, st(2, dl));
        p.lum(L, 0.22, 0.11, firAt(i + 1), 0, yb, z, st(2, dl));
        for (let k = 0; k < N; k++) {
          const x0 = -L / 2 + k * seg, x1 = x0 + seg, up = k % 2 === 0;
          const ya = up ? yb : yt, yc = up ? yt : yb;
          const len = Math.hypot(seg, yc - ya) - 0.1, ang = Math.atan2(yc - ya, seg);
          const m = p.lum(len, 0.17, 0.11, firAt(i + k), (x0 + x1) / 2, (yb + yt) / 2, z, st(2, dl));
          m.rotation.z = ang;
        }
        for (let k = 0; k <= N; k += 2) [-1, 1].forEach(sd => p.plate(0.42, 0.3, 0.012, -L / 2 + k * seg, k % 2 === 0 ? yb : yt, z + sd * 0.062, st(2, dl + 0.03), MAT.teeth));
      }
      [-1.4, 1.4].forEach((z, i) => {
        const d = p.lum(7.6, 0.09, 2.7, MAT.osb, 0, yt + 0.16, z, st(2, 0.55 + i * 0.1));
        const pts = []; for (let a = 0; a < 12; a++) for (let b = 0; b < 6; b++) pts.push([-3.4 + a * 0.62, 0.047, -1.2 + b * 0.48]);
        p.dots(d, nailGeo, MAT.bolt, pts);
      });
    }
    /* 3 · walls: back wall with window, two end walls left as open framing */
    {
      const oy0 = 2.95, oy1 = 4.0, ox = 1.2;
      p.lum(7.4, 0.12, 0.36, MAT.treated, 0, 2.09, -2.0, st(3, 0));
      p.lum(7.4, 0.12, 0.36, firAt(0), 0, 4.49, -2.0, st(3, 0.3));
      p.lum(7.4, 0.12, 0.36, firAt(1), 0, 4.37, -2.0, st(3, 0.32));
      for (let x = -3.6, i = 0; x <= 3.61; x += 0.8, i++) {
        const dl = 0.05 + i * 0.03, inO = x > -ox && x < ox;
        if (!inO) p.lum(0.12, 2.1, 0.36, firAt(i), x, 3.23, -2.0, st(3, dl));
        else p.lum(0.12, oy0 - 2.15, 0.36, firAt(i), x, 2.15 + (oy0 - 2.15) / 2, -2.0, st(3, dl));
      }
      [-ox, ox].forEach((x, i) => { p.lum(0.12, 2.1, 0.36, firAt(2), x, 3.23, -2.0, st(3, 0.2)); p.lum(0.12, oy1 - 2.15, 0.36, firAt(3), x + (i ? -0.13 : 0.13), 2.15 + (oy1 - 2.15) / 2, -2.0, st(3, 0.22)); });
      p.lum(2 * ox + 0.5, 0.3, 0.36, MAT.lvl, 0, oy1 + 0.15, -2.0, st(3, 0.28));
      p.lum(2 * ox, 0.1, 0.36, firAt(0), 0, oy0 - 0.05, -2.0, st(3, 0.28));
      [-3.55, 3.55].forEach((x, wi) => {
        p.lum(0.36, 0.12, 4.4, MAT.treated, x, 2.09, 0, st(3, 0.1 + wi * 0.05));
        p.lum(0.36, 0.12, 4.4, firAt(wi), x, 4.49, 0, st(3, 0.4));
        p.lum(0.36, 0.12, 4.4, firAt(wi + 1), x, 4.37, 0, st(3, 0.42));
        [-2.1, -1.4, -0.7, 0.7, 1.4, 2.1].forEach((z, i) => p.lum(0.36, 2.1, 0.12, firAt(i + wi), x, 3.23, z, st(3, 0.12 + i * 0.04 + wi * 0.05)));
      });
      const shp = new THREE.Shape();
      shp.moveTo(-3.7, 2.15); shp.lineTo(3.7, 2.15); shp.lineTo(3.7, 4.31); shp.lineTo(-3.7, 4.31); shp.closePath();
      const hole = new THREE.Path(); hole.moveTo(-ox - 0.03, oy0); hole.lineTo(-ox - 0.03, oy1); hole.lineTo(ox + 0.03, oy1); hole.lineTo(ox + 0.03, oy0); hole.closePath(); shp.holes.push(hole);
      const sg = new THREE.ExtrudeGeometry(shp, { depth: 0.09, bevelEnabled: true, bevelSize: 0.01, bevelThickness: 0.01, bevelSegments: 1 });
      const su = sg.attributes.uv, sp = sg.attributes.position;
      for (let i = 0; i < sp.count; i++) su.setXY(i, sp.getX(i) * 0.22, sp.getY(i) * 0.22);
      const sheath = p.mesh(sg, MAT.osb, 0, 0, -2.28, st(3, 0.7));
      const nls = []; for (let x = -3.6; x <= 3.61; x += 0.8) for (let y = 2.4; y < 4.3; y += 0.5) { if (x > -ox - 0.2 && x < ox + 0.2 && y > oy0 - 0.2 && y < oy1 + 0.2) continue; nls.push([x, y, 0.1, [Math.PI / 2, 0, 0]]); }
      p.dots(sheath, nailGeo, MAT.bolt, nls);
    }
    /* 4 · roof: curved steel ribs, rafters, decking, metal sheet */
    {
      const half = 4.0, rise = 1.5, R = (half * half + rise * rise) / (2 * rise);
      const th = 2 * Math.asin(half / R), a0 = Math.PI / 2 - th / 2, a1 = Math.PI / 2 + th / 2, cy = 5.07 + rise - R;
      const put = (m, delay) => { m.position.y = cy; return p.add(m, st(4, delay)); };
      [-2.4, -1.2, 0, 1.2, 2.4].forEach((z, i) => put(arcBand(R, 0.3, a0, a1, 0.2, MAT.steel, z), 0.05 + i * 0.06));
      [-1.8, -0.6, 0.6, 1.8].forEach((z, i) => put(arcBand(R + 0.3, 0.15, a0 + 0.015, a1 - 0.015, 0.12, firAt(i), z), 0.35 + i * 0.05));
      for (let i = 0; i < 12; i++) put(arcBand(R + 0.43, 0.08, a0 + 0.015, a1 - 0.015, 5.6 / 12 - 0.012, firAt(i), -2.8 + (i + 0.5) * (5.6 / 12)), 0.6 + (i % 4) * 0.03);
      put(arcBand(R + 0.5, 0.035, a0 + 0.02, a1 - 0.02, 2.4, MAT.roofing, 1.5), 0.85);
    }
    /* 5 · finishing: glazing, cladding, second roof sheet */
    {
      p.mesh(new THREE.PlaneGeometry(2.4, 1.05), phys({ color: 0xa8c7d0, metalness: 0.1, roughness: 0.04, transparent: true, opacity: 0.28, side: THREE.DoubleSide, envMapIntensity: 1.4 }), 0, 3.47, -2.0, st(5, 0));
      [[0, 4.0, 2.5, 0.06], [0, 2.95, 2.5, 0.06]].forEach(([x, y, w, h], i) => p.plate(w, h, 0.1, x, y, -2.0, st(5, 0.1 + i * 0.05), MAT.steelDark));
      [-1.2, 1.2].forEach((x, i) => p.plate(0.06, 1.08, 0.1, x, 3.47, -2.0, st(5, 0.1 + i * 0.05), MAT.steelDark));
      for (let i = 0; i < 4; i++) p.lum(7.4, 0.2, 0.05, firAt(i + 2), 0, 2.2 + i * 0.2, -2.34, st(5, 0.2 + i * 0.06));
      const half = 4.0, rise = 1.5, R = (half * half + rise * rise) / (2 * rise), th = 2 * Math.asin(half / R), a0 = Math.PI / 2 - th / 2, a1 = Math.PI / 2 + th / 2, cy = 5.07 + rise - R;
      const sheet = arcBand(R + 0.5, 0.035, a0 + 0.02, a1 - 0.02, 2.4, MAT.roofing, -1.5); sheet.position.y = cy; p.add(sheet, st(5, 0.5));
    }
    p.label('Foundation & anchors', 'Located from the model', -4.3, 1.0, 2.55, 0.95);
    p.label('Steel frame', 'Columns, beams and base plates', 4.0, 4.9, 2.55, 1.9);
    p.label('Open-web floor trusses', 'Services run through the web', 0, 1.6, 2.3, 2.95);
    p.label('Framed walls', 'Rough opening, header and sheathing', 1.2, 3.8, -2.0, 3.95);
    p.label('Curved roof', 'Ribs, rafters and decking', 0, 6.3, 0, 4.95);
    p.label('Ready for site', 'Fabricated off-site, erected in sequence', 0, 3.4, -2.0, 5.5);
    return p.finish();
  }

  const PIECES = { home: buildHome(), joint: buildJoint(), floor: buildFloor(), wall: buildWall(), roof: buildRoof(), bay: buildBay(), pipe: buildPipeline() };
  const SYS = ['floor', 'wall', 'roof', 'bay'];
  const state = {};
  Object.keys(PIECES).forEach(k => { state[k] = 0; PIECES[k].group.visible = false; scene.add(PIECES[k].group); });

  /* ---------- labels (reuse the film's callout look) ---------- */
  let host = document.querySelector('.sys-callouts');
  if (!host) { host = document.createElement('div'); host.className = 'sys-callouts'; host.setAttribute('aria-hidden', 'true'); (document.querySelector('.cine') || document.body).appendChild(host); }
  Object.values(PIECES).forEach(piece => piece.labels.forEach(l => {
    const el = document.createElement('div');
    el.className = 'sys-call';
    el.innerHTML = '<i></i><p><b>' + l.title + '</b><span>' + l.sub + '</span></p>';
    host.appendChild(el); l.el = el;
  }));

  /* ---------- post: ambient occlusion keeps joints and contacts grounded ---------- */
  let composer = null;
  if (/[?&]ao=1/.test(location.search)) try {
    composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }));
    composer.addPass(new RenderPass(scene, camera));
    const gtao = new GTAOPass(scene, camera, 4, 4);
    gtao.output = GTAOPass.OUTPUT.Default;
    gtao.updateGtaoMaterial({ radius: 0.7, distanceExponent: 1.4, thickness: 1.2, scale: 1.2, samples: 12, distanceFallOff: 1, screenSpaceRadius: false });
    gtao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, radiusExponent: 1, rings: 2, samples: 12 });
    composer.addPass(gtao);
    composer.addPass(new OutputPass());
  } catch (e) { composer = null; }

  let W = 1, H = 1;
  function resize() {
    W = stage.clientWidth || innerWidth; H = stage.clientHeight || innerHeight;
    renderer.setSize(W, H, false);
    if (composer) { composer.setPixelRatio(PR); composer.setSize(W, H); }
    camera.aspect = W / H;
    camera.updateProjectionMatrix();
  }
  addEventListener('resize', resize);
  resize();

  function want(film) {
    const none = { key: null, a: 0, ex: 0 };
    if (!film) return none;
    const act = film.act | 0;
    if (act <= 1) { const hp = smooth(clamp(film.hp || 0)); return { key: 'home', a: 1, ex: 0, hp, story: still ? 5.5 : mix(1.15, 5.5, hp) }; }
    if (act === 2) return { key: 'joint', a: clamp(0.15 + (film.ip || 0) * 1.1), ex: 0.3 + 0.5 * Math.sin(clamp(film.ip || 0) * Math.PI) };
    if (act === 4) {
      const si = clamp(film.sys | 0, 0, 3), local = clamp((film.sp || 0) * 4 - si);
      return { key: SYS[si], a: clamp(local / 0.5), ex: Math.sin(clamp((local - 0.35) / 0.65) * Math.PI) };
    }
    if (act === 5) return { key: 'pipe', a: 1, ex: 0, mp: film.mp || 0 };
    return none;
  }

  const pointer = () => (window.NA && NA.pointer) || { x: 0, y: 0 };
  const startAz = { home: 0.9, pipe: 0.5, roof: 0.9, wall: Math.PI + 0.8, bay: 0.7, floor: 0.55, joint: 0.6 };
  let az = 0.6, lastT = 0, activeKey = null, lastSig = '';
  const tmp = new THREE.Vector3(), look = new THREE.Vector3();

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - lastT) / 1000 || 0.016); lastT = now;
    const w = want(window.NAFilm);
    let others = 0;
    Object.keys(PIECES).forEach(k => { if (k !== w.key) others = Math.max(others, state[k]); });
    let any = 0;
    Object.keys(PIECES).forEach(k => {
      const target = k === w.key ? (others > 0.3 ? 0 : 1) : 0;
      state[k] += (target - state[k]) * (still ? 1 : Math.min(1, dt * 5.5));
      if (Math.abs(target - state[k]) < 0.004) state[k] = target;
      PIECES[k].group.visible = state[k] > 0.01;
      if (state[k] > any) any = state[k];
    });
    canvas.style.opacity = any.toFixed(3);
    if (any < 0.01) { activeKey = null; return; }
    if (w.key && w.key !== activeKey) { activeKey = w.key; az = startAz[w.key] || 0.6; }

    Object.keys(PIECES).forEach(k => {
      const piece = PIECES[k], g = piece.group;
      if (!g.visible) return;
      const live = k === w.key, presence = state[k];
      const asm = live ? w.a : 1, ex = live ? w.ex : 0;
      if (k === 'home') {
        const story = live ? w.story : 5.5;
        piece.parts.forEach(part => {
          const u = part.userData;
          const t = ease(clamp((story - u.stage + 0.9 - u.delay * 0.7) / 0.8));
          part.position.set(u.home.x, u.home.y + (1 - t) * 5, u.home.z);
          part.visible = t > 0.01;
        });
        g.scale.setScalar(mix(0.92, 1, ease(presence)));
        return;
      }
      piece.parts.forEach(part => {
        const u = part.userData;
        const t = ease(clamp((asm * 1.5 - u.delay * 1.1) / 0.6));
        const away = (1 - t) * 2.6 + ex * 0.6 * (1 - Math.min(1, u.delay * 0.3));
        part.position.copy(u.home).addScaledVector(u.dir, away);
        part.visible = t > 0.01 || still;
      });
      g.scale.setScalar(mix(0.88, 1, ease(presence)));
    });

    const key = w.key || activeKey, piece = PIECES[key];
    if (!piece) return;
    const ptr = pointer(), wide = W / H;
    let dist = 16, el = 0.3 + ptr.y * -0.05, heading = az + (still ? 0 : Math.sin(now * 0.00035) * 0.55) + ptr.x * 0.12;
    look.copy(piece.center);
    if (key === 'pipe') {
      const mp = clamp(w.mp || 0), idx = clamp(mp * 6 - 0.0001, 0, 5.999), cur = Math.floor(idx), f = smooth(idx - cur);
      look.set(((cur + f) - 2.5) * piece.pipeline.gap, 1.1, 0);
      dist = 14.5; heading = 0.55 + Math.sin(now * 0.0004) * 0.25 + ptr.x * 0.1; el = 0.22;
      piece.group.scale.setScalar(1);
    } else if (key === 'home') {
      const hp = w.hp != null ? w.hp : 1;
      look.y += 0.4;
      dist = 27; el = mix(0.3, 0.2, hp) + ptr.y * -0.04;
      heading = mix(0.95, 0.4, hp) + (still ? 0 : Math.sin(now * 0.0003) * 0.08) + ptr.x * 0.1;
    } else dist = { joint: 19.5, floor: 17.5, wall: 16.5, roof: 16.5, bay: 17.5 }[key] || 16;
    dist *= wide >= 0.8 ? Math.max(1, 1.45 / wide) : 1.75;
    camera.fov = wide < 0.8 ? 40 : 30;
    camera.updateProjectionMatrix();
    camera.position.set(look.x + Math.sin(heading) * Math.cos(el) * dist, look.y + Math.sin(el) * dist, look.z + Math.cos(heading) * Math.cos(el) * dist);
    camera.lookAt(look);
    const shift = key === 'pipe' ? (wide > 1.15 ? -0.26 : 0) : key === 'home' ? (wide > 1.15 ? -0.17 : 0) : (wide > 1.15 ? -0.15 : 0);
    camera.setViewOffset(W, H, shift * W, key === 'pipe' && wide > 1.15 ? -0.27 * H : key === 'home' && wide > 1.15 ? 0.1 * H : 0, W, H);

    /* the sun follows what we are looking at, so shadows stay sharp on every piece */
    sun.position.set(look.x - 9, look.y + 15, look.z + 11);
    sun.target.position.copy(look);
    sun.target.updateMatrixWorld();

    const sig = key + ':' + (w.a * 60 | 0) + ':' + (w.ex * 60 | 0) + ':' + (state[key] * 20 | 0) + ':' + (key === 'pipe' ? ((w.mp || 0) * 40 | 0) : 0) + ':' + ((w.story || 0) * 30 | 0);
    if (sig !== lastSig) { lastSig = sig; renderer.shadowMap.needsUpdate = true; }
    try { if (composer) composer.render(); else renderer.render(scene, camera); }
    catch (e) { composer = null; renderer.render(scene, camera); }

    Object.keys(PIECES).forEach(k => {
      const pc = PIECES[k], live = k === w.key && state[k] > 0.6;
      pc.labels.forEach(l => {
        const on = k === 'home' ? (live && Math.abs((w.story || 0) - l.at) < 0.3) : (live && k !== 'pipe' && ((w.a >= l.at && w.ex > 0.12) || still));
        if (!on) { l.el.classList.remove('on'); l.el.style.opacity = '0'; return; }
        tmp.copy(l.pos).applyMatrix4(pc.group.matrixWorld).project(camera);
        const x = (tmp.x + 1) / 2 * W, y = (1 - tmp.y) / 2 * H;
        const vis = tmp.z > -1 && tmp.z < 1 && x > 40 && x < W - 40 && y > 90 && y < H - 90;
        l.el.classList.add('on');
        l.el.style.opacity = vis ? '1' : '0';
        l.el.classList.toggle('flip', x > W * 0.62);
        l.el.style.transform = 'translate(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px)';
      });
    });
  }
  requestAnimationFrame(frame);
  window.NAPieces = { PIECES };
}
