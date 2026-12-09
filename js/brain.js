/*
 * Neon connectome brain.
 * Procedurally generated fibre tracts, coloured by local direction using the
 * diffusion-MRI convention: red = left-right, green = front-back, blue = up-down.
 * Axes: x = left/right, y = up/down, z = front/back.
 * Classic script that loads Three.js with a dynamic import, so the page also
 * works when index.html is opened straight from disk.
 */
(async function () {
  const canvas = document.getElementById('brain');
  if (!canvas) return;

  let THREE;
  try {
    THREE = await import('https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js');
  } catch (e) {
    console.warn('Three.js could not load; the page works without the 3D brain.', e);
    return;
  }

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- seeded random ---------- */
  let seed = 349;
  const rand = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
  const rr = (a, b) => a + (b - a) * rand();
  const jit = (s) => (rand() - 0.5) * 2 * s;

  /* ---------- brain shape: ellipsoid per hemisphere ---------- */
  const R = { x: 0.74, y: 0.6, z: 1.0 };
  function onSurface(dx, dy, dz, k) {
    // flatten the base a little, like a real brain
    if (dy < 0) dy *= 0.8;
    const len = Math.hypot(dx, dy, dz) || 1;
    dx /= len; dy /= len; dz /= len;
    const s = 1 / Math.sqrt((dx / R.x) ** 2 + (dy / R.y) ** 2 + (dz / R.z) ** 2);
    return [dx * s * k, dy * s * k, dz * s * k];
  }
  function keepInside(p) {
    const v = (p[0] / R.x) ** 2 + (p[1] / R.y) ** 2 + (p[2] / R.z) ** 2;
    if (v > 0.98 && p[1] > -0.55) {
      const f = Math.sqrt(0.98 / v);
      p[0] *= f; p[1] *= f; p[2] *= f;
    }
    // keep a gap between hemispheres except for crossing (callosal) fibres
    return p;
  }

  /* ---------- geometry buffers ---------- */
  const pos = [], col = [], tt = [];

  function cubic(a, b, c, d, t) {
    const u = 1 - t;
    return [0, 1, 2].map(i => u*u*u*a[i] + 3*u*u*t*b[i] + 3*u*t*t*c[i] + t*t*t*d[i]);
  }

  function addFibre(P0, C1, C2, P3, segs, growth, bright, noise, clampIn) {
    const pts = [];
    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const p = cubic(P0, C1, C2, P3, t);
      const w = Math.sin(Math.PI * t) * noise;
      p[0] += jit(w); p[1] += jit(w); p[2] += jit(w);
      pts.push(clampIn ? keepInside(p) : p);
    }
    for (let i = 0; i < segs; i++) {
      const a = pts[i], b = pts[i + 1];
      let dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2];
      const l = Math.hypot(dx, dy, dz) || 1;
      // direction -> colour: x red, z (front-back) green, y (up-down) blue
      let r = Math.abs(dx / l), g = Math.abs(dz / l), bl = Math.abs(dy / l);
      const m = Math.max(r, g, bl);
      r = Math.pow(r / m, 1.7); g = Math.pow(g / m, 1.7); bl = Math.pow(bl / m, 1.7);
      // push blues toward violet, as in connectome renders
      const vr = r + bl * 0.28;
      for (let k = 0; k < 2; k++) {
        const p = k ? b : a;
        pos.push(p[0], p[1], p[2]);
        col.push(vr * bright, g * bright, bl * bright);
        tt.push(growth((i + k) / segs));
      }
    }
  }
  const fromCentre = t => Math.abs(2 * t - 1);
  const fromStart = t => t;

  // 1. Callosal fibres: cross the midline, arch out to both cortices (mostly red)
  for (let n = 0; n < 800; n++) {
    const z = rr(-0.72, 0.62);
    const arch = 0.04 + 0.1 * (1 - (z / 0.8) ** 2);
    const L = onSurface(-rr(0.35, 1), rr(0.05, 1), z + jit(0.25), rr(0.86, 0.97));
    const Rt = onSurface(rr(0.35, 1), rr(0.05, 1), z + jit(0.25), rr(0.86, 0.97));
    addFibre(L, [-0.2, arch, z], [0.2, arch, z], Rt, 26, fromCentre, rr(0.55, 1), 0.02, true);
  }

  // 2. Projection fibres: brainstem fanning up through the internal capsule (blue/violet)
  for (let n = 0; n < 600; n++) {
    const s = rand() < 0.5 ? -1 : 1;
    const start = [s * rr(0.04, 0.12), rr(-0.82, -0.7), rr(-0.12, 0.12)];
    const cap = [s * rr(0.16, 0.24), rr(-0.32, -0.18), rr(-0.15, 0.25)];
    const end = onSurface(s * rr(0.15, 1), rr(0.1, 1), rr(-0.9, 0.8), rr(0.86, 0.97));
    const mid = [(cap[0] + end[0]) / 2 + jit(0.05), (cap[1] + end[1]) / 2 + jit(0.05), (cap[2] + end[2]) / 2 + jit(0.05)];
    addFibre(start, cap, mid, end, 26, fromStart, rr(0.55, 1), 0.02, true);
  }

  // 3. Association bundles running front to back (green)
  const bundles = [
    { x: 0.46, y: 0.22, s: 0.08, z: 0.82, n: 260 },  // superior longitudinal
    { x: 0.09, y: 0.3, s: 0.03, z: 0.78, n: 160 },   // cingulum
    { x: 0.36, y: -0.1, s: 0.06, z: 0.9, n: 220 },   // fronto-occipital
    { x: 0.5, y: -0.26, s: 0.06, z: 0.62, n: 160 },  // inferior longitudinal
  ];
  for (const b of bundles) {
    for (let n = 0; n < b.n; n++) {
      const s = rand() < 0.5 ? -1 : 1;
      const x = s * (b.x + jit(b.s)), y = b.y + jit(b.s);
      const za = -b.z * rr(0.75, 1), zb = b.z * rr(0.75, 1);
      addFibre([x + jit(0.06), y + jit(0.06), za], [x * 1.08 + jit(0.03), y + 0.12, za * 0.35],
               [x * 1.08 + jit(0.03), y + 0.12, zb * 0.35], [x + jit(0.06), y + jit(0.06), zb],
               26, fromCentre, rr(0.55, 1), 0.015, true);
    }
  }

  // 4. U-fibres: short arcs just under the cortex, giving the gyral texture
  for (let n = 0; n < 2200; n++) {
    let dx = jit(1), dy = rr(-0.5, 1), dz = jit(1);
    if (Math.abs(dx) < 0.12) dx = Math.sign(dx || 1) * 0.12;
    const a = onSurface(dx, dy, dz, rr(0.93, 0.99));
    const b = onSurface(dx + jit(0.22), dy + jit(0.22), dz + jit(0.22), rr(0.93, 0.99));
    const ca = onSurface(dx, dy, dz, 0.8), cb = onSurface(dx + (b[0] - a[0]), dy + (b[1] - a[1]), dz + (b[2] - a[2]), 0.8);
    addFibre(a, ca, cb, b, 10, fromCentre, rr(0.45, 0.95), 0.01, false);
  }

  // 5. Cortical fringe: short radial strands at the surface
  for (let n = 0; n < 2600; n++) {
    let dx = jit(1), dy = rr(-0.45, 1), dz = jit(1);
    if (Math.abs(dx) < 0.1) dx = Math.sign(dx || 1) * 0.1;
    const a = onSurface(dx, dy, dz, rr(0.84, 0.9));
    const b = onSurface(dx + jit(0.08), dy + jit(0.08), dz + jit(0.08), rr(0.98, 1.03));
    const c1 = [a[0] + (b[0] - a[0]) * 0.33 + jit(0.02), a[1] + (b[1] - a[1]) * 0.33 + jit(0.02), a[2] + (b[2] - a[2]) * 0.33];
    const c2 = [a[0] + (b[0] - a[0]) * 0.66 + jit(0.02), a[1] + (b[1] - a[1]) * 0.66, a[2] + (b[2] - a[2]) * 0.66 + jit(0.02)];
    addFibre(a, c1, c2, b, 4, fromStart, rr(0.4, 0.85), 0.0, false);
  }

  /* ---------- three.js scene ---------- */
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 50);
  camera.position.set(0, 0, 4.6);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('aColor', new THREE.Float32BufferAttribute(col, 3));
  geo.setAttribute('aT', new THREE.Float32BufferAttribute(tt, 1));

  const mat = new THREE.ShaderMaterial({
    uniforms: { uProgress: { value: reduceMotion ? 1.05 : 0 }, uOpacity: { value: 0.75 } },
    vertexShader: `
      attribute vec3 aColor; attribute float aT;
      varying vec3 vColor; varying float vT; varying float vDepth;
      void main() {
        vColor = aColor; vT = aT;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vDepth = -mv.z;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      uniform float uProgress; uniform float uOpacity;
      varying vec3 vColor; varying float vT; varying float vDepth;
      void main() {
        if (vT > uProgress) discard;
        float tip = smoothstep(uProgress, uProgress - 0.08, vT);
        float fog = smoothstep(6.2, 3.4, vDepth);
        gl_FragColor = vec4(vColor * (0.55 + 0.45 * fog), uOpacity * tip * 0.26);
      }`,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  const brain = new THREE.LineSegments(geo, mat);
  const rig = new THREE.Group();   // position / scale per section
  const spin = new THREE.Group();  // continuous rotation
  spin.add(brain);
  rig.add(spin);
  scene.add(rig);

  /* ---------- poses per section (-1 = hero) ---------- */
  // x, y: fraction of the visible half-width / half-height; s: scale; o: opacity; tilt: x rotation
  const poses = {
    '-1': { x: 0.02, y: 0.02, s: 1.0, o: 0.9, tilt: 0.42 },
    '0': { x: 0.52, y: -0.05, s: 0.82, o: 0.55, tilt: 0.3 },
    '1': { x: 0.0, y: 0.62, s: 0.62, o: 0.18, tilt: 0.9 },
    '2': { x: 0.62, y: 0.3, s: 0.55, o: 0.22, tilt: 0.5 },
    '3': { x: 0.55, y: 0.0, s: 0.8, o: 0.45, tilt: 0.35 },
    '4': { x: 0.0, y: 0.0, s: 1.2, o: 0.14, tilt: 1.2 },
  };
  const narrowPoses = {
    '-1': { x: 0.0, y: 0.04, s: 0.6, o: 0.9, tilt: 0.42 },
    '0': { x: 0.2, y: 0.35, s: 0.6, o: 0.3, tilt: 0.3 },
    '1': { x: 0.0, y: 0.5, s: 0.55, o: 0.2, tilt: 0.9 },
    '2': { x: 0.2, y: 0.5, s: 0.5, o: 0.16, tilt: 0.5 },
    '3': { x: 0.2, y: 0.3, s: 0.6, o: 0.22, tilt: 0.35 },
    '4': { x: 0.0, y: 0.0, s: 0.9, o: 0.12, tilt: 1.2 },
  };

  let section = window.__currentSection ?? -1;
  window.addEventListener('sectionchange', e => { section = e.detail.index; });

  const cur = { x: 0, y: 0, s: 1, o: 0.9, tilt: 0.42 };
  let halfW = 1, halfH = 1, narrow = false;

  function resize() {
    const w = window.innerWidth, h = window.innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    narrow = w < 860;
    camera.position.z = narrow ? 5.4 : 4.6;
    camera.updateProjectionMatrix();
    halfH = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.position.z;
    halfW = halfH * camera.aspect;
  }
  window.addEventListener('resize', resize);
  resize();

  const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
  window.addEventListener('pointermove', e => {
    pointer.tx = (e.clientX / window.innerWidth - 0.5) * 2;
    pointer.ty = (e.clientY / window.innerHeight - 0.5) * 2;
  }, { passive: true });

  spin.rotation.y = -0.65;
  const start = performance.now();
  let last = start;

  function frame(now) {
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;

    // the load moment: fibres grow from the core outwards over ~2.6 s
    if (!reduceMotion && mat.uniforms.uProgress.value < 1.05) {
      const p = (now - start) / 2600;
      mat.uniforms.uProgress.value = 1.05 * (1 - Math.pow(1 - Math.min(p, 1), 3));
    }

    const target = (narrow ? narrowPoses : poses)[String(section)] || poses['-1'];
    const k = reduceMotion ? 1 : 1 - Math.pow(0.02, dt);  // frame-rate independent easing
    for (const key of ['x', 'y', 's', 'o', 'tilt']) cur[key] += (target[key] - cur[key]) * k;

    rig.position.set(cur.x * halfW, cur.y * halfH, 0);
    rig.scale.setScalar(cur.s);
    mat.uniforms.uOpacity.value = cur.o;

    pointer.x += (pointer.tx - pointer.x) * 0.04;
    pointer.y += (pointer.ty - pointer.y) * 0.04;
    rig.rotation.x = cur.tilt + (reduceMotion ? 0 : pointer.y * 0.12);
    rig.rotation.z = reduceMotion ? 0 : -pointer.x * 0.05;
    if (!reduceMotion) spin.rotation.y += dt * 0.12;

    renderer.render(scene, camera);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
