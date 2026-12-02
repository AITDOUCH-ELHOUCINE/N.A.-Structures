/* The cinematic scene around the house: sky, lake with reflections, shore, forest, light and camera. */
window.NAWorld = (THREE, canvas, tags, still) => {
  const clamp = (t, a = 0, b = 1) => Math.min(b, Math.max(a, t));
  const mix = (a, b, t) => a + (b - a) * t;
  const smooth = t => t * t * (3 - 2 * t);
  const small = matchMedia('(max-width: 900px)').matches;

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, small ? 1.3 : 1.6));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.5, 600);
  const model = window.NAHouse(THREE, renderer.capabilities.getMaxAnisotropy());
  const { paint, speckle, rnd } = model;

  /* ---------- moods, one per stage of the story ---------- */
  const hex = h => new THREE.Color(h);
  const mood = (top, mid, low, sun, sunPower, fill, exposure, az, el) => ({ top: hex(top), mid: hex(mid), low: hex(low), sun: hex(sun), sunPower, fill, exposure, az, el });
  const moods = [
    mood(0x46627f, 0x9c9fb3, 0xe8bfb0, 0xffc59a, 2.6, 0.9, 1.0, -55, 12),   // dusk over the lake
    mood(0x02070f, 0x061827, 0x0f3047, 0x7fc4ff, 0.5, 0.35, 1.0, -40, 30),  // the model
    mood(0x6f879c, 0xaab8c4, 0xd9dcda, 0xfff0dc, 2.7, 1.05, 0.95, -35, 34), // clear morning
    mood(0x5c81aa, 0xc6bbad, 0xf6d3a2, 0xffd096, 3.9, 1.35, 1.14, -38, 27),   // golden hour
    mood(0x3f74ad, 0x91b4d4, 0xdbe4e8, 0xfff6e8, 3.2, 1.0, 0.92, 28, 44),   // midday
    mood(0x0c1830, 0x2b3d63, 0xc07f6c, 0x8fa6ff, 0.55, 0.45, 1.12, -68, 8)  // blue hour, lights on
  ];
  const now_ = { top: hex(0), mid: hex(0), low: hex(0), sun: hex(0), sunDir: new THREE.Vector3() };

  /* ---------- sky ---------- */
  const skyUniforms = { top: { value: now_.top }, mid: { value: now_.mid }, low: { value: now_.low }, sun: { value: now_.sun }, sunDir: { value: now_.sunDir }, time: { value: 0 } };
  const noise = `
    float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
    float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
    float fbm(vec2 p){float v=0.,a=.5;for(int i=0;i<5;i++){v+=a*noise(p);p*=2.03;a*=.5;}return v;}`;
  const skyMaterial = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms: skyUniforms,
    vertexShader: 'varying vec3 d; void main(){ d = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
    fragmentShader: `uniform vec3 top, mid, low, sun, sunDir; uniform float time; varying vec3 d; ${noise}
      void main(){
        float h = max(d.y, 0.);
        vec3 c = mix(low, mid, smoothstep(0., .13, h));
        c = mix(c, top, smoothstep(.1, .55, h));
        float s = max(dot(normalize(d), normalize(sunDir)), 0.);
        c += sun * (pow(s, 600.) * 1.4 + pow(s, 12.) * .22);
        vec2 uv = d.xz / (h + .18);
        float cloud = smoothstep(.46, .82, fbm(uv * vec2(.9, 2.4) + vec2(time * .008, 0.)));
        c = mix(c, mix(low, vec3(1.), .28), cloud * smoothstep(.01, .12, h) * (1. - smoothstep(.35, .8, h)) * .75);
        gl_FragColor = vec4(c, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(400, 48, 24), skyMaterial);
  scene.add(sky);
  scene.fog = new THREE.Fog(0xcccccc, 48, 190);

  /* ---------- reflections for metal and glass, taken from the sky itself ---------- */
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  envScene.add(new THREE.Mesh(new THREE.SphereGeometry(50, 32, 16), skyMaterial));
  const envFloor = new THREE.Mesh(new THREE.CircleGeometry(49, 32), new THREE.MeshBasicMaterial({ color: 0x2a251f }));
  envFloor.rotation.x = -Math.PI / 2;
  envFloor.position.y = -2;
  envScene.add(envFloor);
  let envTarget = null, envKey = -1;
  const relight = key => {
    if (key === envKey) return;
    envKey = key;
    const next = pmrem.fromScene(envScene, 0.02);
    scene.environment = next.texture;
    if (envTarget) envTarget.dispose();
    envTarget = next;
  };

  /* ---------- light ---------- */
  const hemi = new THREE.HemisphereLight(0xffffff, 0x4a3b2c, 1);
  const sun = new THREE.DirectionalLight(0xffffff, 3);
  sun.castShadow = true;
  sun.shadow.mapSize.set(small ? 1024 : 2048, small ? 1024 : 2048);
  Object.assign(sun.shadow.camera, { left: -24, right: 24, top: 24, bottom: -24, near: 5, far: 110 });
  sun.shadow.bias = -0.0003;
  sun.shadow.normalBias = 0.035;
  const glow = [-9, 0, 9].map(x => {
    const l = new THREE.PointLight(0xffa04a, 0, 16, 1.6);
    l.position.set(x, 5.2, 1.4);
    return l;
  });
  scene.add(hemi, sun, ...glow);

  /* ---------- shore: sand that slips into the lake ---------- */
  const sandMap = paint(1024, (g, s) => {
    g.fillStyle = '#8d7355';
    g.fillRect(0, 0, s, s);
    for (let i = 0; i < 260; i++) {
      const x = rnd() * s, y = rnd() * s, r = 20 + rnd() * 90;
      const blot = g.createRadialGradient(x, y, 0, x, y, r);
      blot.addColorStop(0, rnd() > 0.5 ? 'rgba(70,52,34,.4)' : 'rgba(190,164,128,.35)');
      blot.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = blot;
      g.fillRect(x - r, y - r, r * 2, r * 2);
    }
    speckle(g, s, 26000, ['#4a3a29', '#c9b092', '#6d563b', '#a08a6c'], 3.2);
  }, [7, 5]);
  const land = new THREE.PlaneGeometry(220, 90, 160, 90);
  land.rotateX(-Math.PI / 2);
  const p = land.attributes.position;
  const shore = x => 9.2 + Math.sin(x * 0.19) * 0.8 + Math.sin(x * 0.57) * 0.35;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i) - 33;
    const edge = z - shore(x);
    const rough = (Math.sin(x * 2.1 + z * 1.3) + Math.sin(x * 0.8 - z * 2.7)) * 0.025;
    const rise = Math.max(0, -z - 12) * 0.075 + Math.max(0, Math.abs(x) - 22) * 0.035;
    p.setXYZ(i, x, edge > 0 ? -edge * 0.28 : Math.min(0.09, -edge * 0.09) + rough + rise, z);
  }
  land.computeVertexNormals();
  const ground = new THREE.Mesh(land, new THREE.MeshLambertMaterial({ map: sandMap }));
  ground.receiveShadow = true;
  scene.add(ground);
  const pebble = new THREE.IcosahedronGeometry(1, 0);
  const stones = new THREE.InstancedMesh(pebble, new THREE.MeshStandardMaterial({ color: 0x8b857b, roughness: 0.9, flatShading: true }), 420);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < 420; i++) {
    const x = -46 + rnd() * 92, z = shore(x) - 0.9 + rnd() * 1.3;
    dummy.position.set(x, 0.02, z);
    dummy.rotation.set(rnd() * 3, rnd() * 3, rnd() * 3);
    const k = 0.05 + rnd() * rnd() * 0.32;
    dummy.scale.set(k * 1.3, k * 0.7, k);
    dummy.updateMatrix();
    stones.setMatrixAt(i, dummy.matrix);
  }
  stones.castShadow = stones.receiveShadow = true;
  scene.add(stones);

  /* ---------- forest: painted pines, birches and autumn crowns ---------- */
  const tree = kind => paint(512, (g, s) => {
    const leaf = (x, y, r, color) => { g.fillStyle = color; g.beginPath(); g.ellipse(x, y, r, r * 0.62, rnd() * 3, 0, 7); g.fill(); };
    if (kind === 'pine') {
      g.fillStyle = '#2c2118';
      g.fillRect(s / 2 - 6, s * 0.1, 12, s * 0.9);
      for (let i = 0; i < 2600; i++) {
        const t = Math.pow(rnd(), 0.75), y = s * 0.03 + t * s * 0.87;
        const half = (t * s * 0.25 + 5) * (0.72 + 0.28 * Math.abs(Math.sin(t * 38)));
        const x = s / 2 + (rnd() * 2 - 1) * half;
        leaf(x, y + Math.abs(x - s / 2) * 0.16, 3 + rnd() * 9, `hsl(${105 + rnd() * 40} ${22 + rnd() * 22}% ${9 + rnd() * 17}%)`);
      }
    } else {
      g.strokeStyle = kind === 'birch' ? '#d8d2c4' : '#3a2a1c';
      g.lineCap = 'round';
      const branch = (x, y, a, len, w) => {
        const nx = x + Math.cos(a) * len, ny = y + Math.sin(a) * len;
        g.lineWidth = w;
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(nx, ny);
        g.stroke();
        if (w > 1.4) for (let i = 0; i < 3; i++) branch(nx, ny, a + (rnd() - 0.5) * 1.5, len * (0.62 + rnd() * 0.2), w * 0.58);
      };
      branch(s / 2, s, -Math.PI / 2, s * 0.27, 13);
      const count = kind === 'birch' ? 380 : 2100;
      for (let i = 0; i < count; i++) {
        const a = rnd() * Math.PI * 2, r = Math.sqrt(rnd());
        const x = s / 2 + Math.cos(a) * r * s * 0.34, y = s * 0.36 + Math.sin(a) * r * s * 0.31;
        leaf(x, y, 3 + rnd() * 8, `hsl(${16 + rnd() * 34} ${45 + rnd() * 35}% ${20 + rnd() * 24}%)`);
      }
    }
  });
  const plane = new THREE.PlaneGeometry(1, 1);
  plane.translate(0, 0.5, 0);
  [['pine', 340], ['maple', 150], ['birch', 90]].forEach(([kind, count]) => {
    const material = new THREE.MeshLambertMaterial({ map: tree(kind), alphaTest: 0.42, side: THREE.DoubleSide });
    [0, Math.PI / 2].forEach((turn, pass) => {
      const wall = new THREE.InstancedMesh(plane, material, count);
      wall.userData.turn = turn;
      let seed = count * 13 + 3;
      const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
      for (let i = 0; i < count; i++) {
        let x = (r() * 2 - 1) * 72, z = -13 - r() * 46;
        if (r() < 0.22) { x = (r() < 0.5 ? -1 : 1) * (22 + r() * 40); z = -12 + r() * 17; }
        const h = (kind === 'pine' ? 5.5 : 4.6) + r() * 4.2;
        const rise = Math.max(0, -z - 12) * 0.075 + Math.max(0, Math.abs(x) - 22) * 0.035;
        dummy.position.set(x, rise - 0.15, z);
        dummy.rotation.set(0, turn + (r() - 0.5) * 0.9, 0);
        dummy.scale.set(h * (kind === 'pine' ? 0.72 : 0.9), h, 1);
        dummy.updateMatrix();
        wall.setMatrixAt(i, dummy.matrix);
      }
      wall.receiveShadow = pass === 0;
      scene.add(wall);
    });
  });

  /* ---------- lake: a mirror broken by ripples ---------- */
  const mirror = new THREE.WebGLRenderTarget(1024, 576, { type: THREE.HalfFloatType });
  const mirrorCamera = new THREE.PerspectiveCamera();
  const mirrorMatrix = new THREE.Matrix4();
  const waterUniforms = {
    reflection: { value: mirror.texture }, matrix: { value: mirrorMatrix }, time: { value: 0 }, eye: { value: new THREE.Vector3() },
    deep: { value: new THREE.Color() }, haze: { value: now_.low }, sun: { value: now_.sun }, sunDir: { value: now_.sunDir }, blueprint: { value: 0 }
  };
  const water = new THREE.Mesh(new THREE.PlaneGeometry(800, 400), new THREE.ShaderMaterial({
    uniforms: waterUniforms, transparent: true, fog: false,
    vertexShader: 'uniform mat4 matrix; varying vec4 mirrored; varying vec3 world; void main(){ vec4 w = modelMatrix * vec4(position,1.); world = w.xyz; mirrored = matrix * w; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `uniform sampler2D reflection; uniform float time, blueprint; uniform vec3 eye, deep, haze, sun, sunDir; varying vec4 mirrored; varying vec3 world; ${noise}
      void main(){
        vec2 q = world.xz;
        vec2 slope = vec2(noise(q * vec2(.5, 1.7) + vec2(time * .22, time * .1)) - .5, noise(q * vec2(.9, 2.6) - vec2(time * .16, -time * .2)) - .5);
        slope += .5 * vec2(noise(q * 4.1 + time * .5) - .5, noise(q * 5.3 - time * .4) - .5);
        float dist = length(eye - world);
        vec2 uv = mirrored.xy / mirrored.w + slope * vec2(.012, .03) / (1. + dist * .012);
        vec3 refl = texture2D(reflection, uv).rgb;
        vec3 view = normalize(eye - world);
        vec3 normal = normalize(vec3(slope.x * .09, 1., slope.y * .09));
        float fresnel = .18 + .82 * pow(1. - max(dot(view, normal), 0.), 3.);
        vec3 color = mix(deep, refl, clamp(fresnel + .12, 0., 1.));
        color += sun * pow(max(dot(reflect(-view, normal), normalize(sunDir)), 0.), 220.) * 1.3;
        color = mix(color, haze, smoothstep(60., 230., dist));
        float shallow = smoothstep(0., 3.2, world.z - 8.4);
        gl_FragColor = vec4(color, mix(.35, 1., shallow));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  }));
  water.rotation.x = -Math.PI / 2;
  water.position.set(0, 0, 7.6 + 200);
  scene.add(water);

  /* ---------- the model stage: a drawing table instead of a landscape ---------- */
  const grid = new THREE.GridHelper(80, 80, 0x3f9fd8, 0x1c5d84);
  grid.position.y = 0.12;
  grid.material.transparent = true;
  grid.material.depthWrite = false;
  grid.material.fog = false;
  scene.add(grid, model.house, model.lines);
  const nature = scene.children.filter(o => o === ground || o === stones || o.isInstancedMesh);

  // mist drifting in front of the forest
  const puff = paint(256, (g, s) => {
    const r = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    r.addColorStop(0, 'rgba(255,255,255,.75)');
    r.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = r;
    g.fillRect(0, 0, s, s);
  });
  const mist = Array.from({ length: 14 }, (_, i) => {
    const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: puff, transparent: true, depthWrite: false, opacity: 0.2 }));
    m.position.set(-55 + i * 8.5, 1.2 + (i % 3) * 0.8, -13 - (i % 4) * 5);
    m.scale.set(22, 4.4, 1);
    scene.add(m);
    return m;
  });

  /* ---------- camera: [azimuth, elevation, distance, look height] per stage ---------- */
  const shots = [[17, 5.5, 58, 4.6], [-28, 22, 47, 3.8], [-44, 10, 40, 4.4], [9, 11, 38, 3.6], [38, 27, 45, 4.6], [-17, 6, 46, 4.4]];
  const LAST = shots.length - 1;

  let width = 0, height = 0, shadowAt = -9;
  const resize = () => {
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    mirror.setSize(Math.round(Math.min(width, 1600) * 0.42), Math.round(Math.min(height, 1000) * 0.42));
    shadowAt = -9;
  };
  resize();
  addEventListener('resize', resize);

  const at = new THREE.Vector3(), anchor = new THREE.Vector3();
  // slow graphics cards get a lower resolution instead of a stuttering page
  let frame = 0, mirrored = -9, last = 0, spent = 0, counted = 0;
  const adapt = now => {
    const dt = now - last;
    last = now;
    if (dt <= 0 || dt > 250) return;
    spent += dt;
    if (++counted < 45) return;
    const ratio = renderer.getPixelRatio();
    if (spent / counted > 36 && ratio > 0.7) {
      renderer.setPixelRatio(Math.max(0.7, ratio - 0.15));
      resize();
    }
    spent = counted = 0;
  };
  const loadPos = new THREE.Vector3();
  const draw = (current, now, mx, my, drag, born, zoom = 1) => {
    const i = Math.min(Math.floor(current), LAST - 1), f = smooth(clamp((current - i - 0.18) / 0.64));
    const a = moods[i], b = moods[i + 1];
    ['top', 'mid', 'low', 'sun'].forEach(k => now_[k].copy(a[k]).lerp(b[k], f));
    const sa = THREE.MathUtils.degToRad(mix(a.az, b.az, f)), se = THREE.MathUtils.degToRad(mix(a.el, b.el, f));
    now_.sunDir.set(Math.sin(sa) * Math.cos(se), Math.sin(se), Math.cos(sa) * Math.cos(se));
    skyUniforms.time.value = waterUniforms.time.value = still ? 0 : now / 1000;
    sun.color.copy(now_.sun);
    sun.intensity = mix(a.sunPower, b.sunPower, f);
    sun.position.copy(now_.sunDir).multiplyScalar(55);
    // keep the key light on the camera side so the lake facade is never flat black
    sun.position.z = Math.abs(sun.position.z) + 6;
    hemi.color.copy(now_.mid).lerp(now_.low, 0.5);
    hemi.intensity = mix(a.fill, b.fill, f);
    renderer.toneMappingExposure = mix(a.exposure, b.exposure, f);
    scene.fog.color.copy(now_.low).lerp(now_.mid, 0.35);
    waterUniforms.deep.value.copy(now_.top).multiplyScalar(0.28);
    relight(Math.round((i + f) * 5));

    // hero shows the finished house; it then comes apart into the model and is built again
    const build = current <= 0.4 ? 5 : current < 1 ? mix(5, 0.9, smooth((current - 0.4) / 0.6)) : current;
    const drawing = clamp((current - 0.45) * 2.4) * (1 - clamp((current - 1.1) / 0.65));
    model.update(build, now);
    const intro = still ? 1 : clamp((current - 0.4) * 1.7);
    model.lines.geometry.setDrawRange(0, Math.floor((model.lineCount * smooth(intro)) / 2) * 2);
    model.lines.material.opacity = drawing * 0.5;
    model.lines.visible = drawing > 0.01;
    grid.material.opacity = 0.55 * drawing;
    grid.visible = drawing > 0.01;
    const paper = clamp((current - 0.55) * 3) * (1 - clamp((current - 1.12) * 3.2));
    water.visible = paper < 0.98;
    nature.forEach(o => { o.visible = paper < 0.55; });
    mist.forEach((m, k) => {
      m.material.color.copy(scene.fog.color);
      m.material.opacity = (0.2 + 0.12 * (k % 2)) * (1 - paper) * (current > 3.5 && current < 4.5 ? 0.5 : 1);
      if (!still) m.position.x = -55 + ((k * 8.5 + now / 2400) % 119);
    });

    const night = clamp((current - 4.35) * 2) + clamp((0.45 - current) * 4) * 0.55;
    model.glass.emissiveIntensity = 1.15 * night;
    model.glass.opacity = mix(0.5, 0.82, night);
    glow.forEach(l => { l.intensity = 34 * night; });

    const [az, el, dist, look] = shots[i].map((v, k) => mix(v, shots[i + 1][k], f));
    const lead = clamp(current);               // hero is centred, later stages leave room for the text
    const portrait = width <= 900;
    const wide = portrait ? clamp(1.1 / camera.aspect, 1, 1.9) : Math.max(1, 1.5 / camera.aspect);
    const sway = still ? 0 : Math.sin(now / 6800) * 2.4 * (1 - lead);
    const yaw = THREE.MathUtils.degToRad(az + sway + drag + mx * 6), pitch = THREE.MathUtils.degToRad(Math.max(2.5, el - my * 3)), d = dist * wide * zoom;
    at.set(0, look, 0);
    scene.fog.near = Math.max(48, d * 0.92);
    scene.fog.far = Math.max(190, d * 2.9);
    camera.position.set(Math.sin(yaw) * Math.cos(pitch) * d, look + Math.sin(pitch) * d, Math.cos(yaw) * Math.cos(pitch) * d);
    camera.lookAt(at);
    if (portrait) camera.setViewOffset(width, height, 0, height * mix(-0.2, 0.17, lead), width, height);
    else camera.setViewOffset(width, height, -width * 0.19 * lead, -height * 0.23 * (1 - lead), width, height);
    camera.updateMatrixWorld();

    // shadows only need redrawing when the house or the light moves
    if (Math.abs(current - shadowAt) > 0.004) { renderer.shadowMap.needsUpdate = true; shadowAt = current; }

    adapt(now);
    if (water.visible && (frame++ % 2 === 0 || Math.abs(current - mirrored) > 0.02)) {
      mirrored = current;
      mirrorCamera.position.set(camera.position.x, -camera.position.y, camera.position.z);
      mirrorCamera.up.set(0, 1, 0);
      mirrorCamera.lookAt(at.x, -at.y, at.z);
      mirrorCamera.updateMatrixWorld();
      mirrorCamera.projectionMatrix.copy(camera.projectionMatrix);
      mirrorCamera.projectionMatrixInverse.copy(camera.projectionMatrixInverse);
      mirrorMatrix.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(mirrorCamera.projectionMatrix).multiply(mirrorCamera.matrixWorldInverse);
      waterUniforms.eye.value.copy(camera.position);
      water.visible = false;
      // the mirrored view must stay linear: tone mapping happens once, on the water
      const tone = renderer.toneMapping;
      renderer.toneMapping = THREE.NoToneMapping;
      renderer.setRenderTarget(mirror);
      renderer.render(scene, mirrorCamera);
      renderer.setRenderTarget(null);
      renderer.toneMapping = tone;
      water.visible = true;
    }
    renderer.render(scene, camera);

    for (const tag of tags) {
      const follow = tag.dataset.follow === 'load';
      const show = (follow ? model.crane.visible && current > 1.35 && current < 4.2 : Math.abs(current - Number(tag.dataset.step)) < 0.3) && !portrait;
      tag.classList.toggle('on', show);
      if (!show) continue;
      if (follow) { model.load.getWorldPosition(loadPos); anchor.copy(loadPos).project(camera); }
      else { const [x, y, z] = tag.dataset.at.split(',').map(Number); anchor.set(x, y, z).project(camera); }
      tag.style.transform = `translate(${((anchor.x + 1) / 2) * width}px, ${((1 - anchor.y) / 2) * height}px)`;
    }
  };
  return { draw };
};
