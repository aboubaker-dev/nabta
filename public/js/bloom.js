// The giant flower of the computer page, drawn with Three.js.
// bloom.draw(p): p goes from 0 to 5, one number for each part of the page.
function startBloom(canvas, code) {
  const { Color, Vector2, Vector3, Vector4, Quaternion, Euler, Matrix3 } = THREE;
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, powerPreference: 'high-performance' }); } catch (error) { return null; }
  renderer.autoClear = false;
  renderer.outputColorSpace = 'srgb-linear'; // the last pass does the colors itself

  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const side = document.documentElement.dir === 'rtl' ? -1 : 1;
  const mix = (a, b, t) => a + (b - a) * t;
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
  let seed = 9;
  const random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

  // ---------- What changes in each part ----------
  //           0 dry        1 x-ray      2 water      3 flower     4 code       5 garden
  const story = {
    middle:   ['#8a3d1c',   '#12356b',   '#1d6f78',   '#ff9d86',   '#fff6ea',   '#2c7a54'],
    edge:     ['#160806',   '#02050f',   '#03181f',   '#7a1446',   '#ffe2d0',   '#041a14'],
    key:      ['#ffd9b0',   '#a9c6ff',   '#d8f3ff',   '#fff0dc',   '#fff3e6',   '#fff0d2'],
    keyPower: [1.55,        0.75,        1.25,        1.75,        1.5,         1.6],
    back:     ['#ff8a3a',   '#3a7bff',   '#59e0d8',   '#ff7a9c',   '#ffb99a',   '#ffd27a'],
    backPower:[1.5,         1.3,         1.4,         1.5,         0.8,         1.5],
    deep:     ['#b80a4a',   '#8a0f6a',   '#c20a4e',   '#e0102a',   '#d81a52',   '#d81a52'],
    tip:      ['#ff5d92',   '#d46cff',   '#ff6f9f',   '#ff9a4a',   '#ff7a9c',   '#ff7a9c'],
    open:     [0.8,         0.72,        0.84,        1.07,        1.05,        1.05],
    turnX:    [0.26,        0.62,        0.95,        0.06,        0.5,         0.5],
    turnY:    [-0.42,       -0.7,        0.35,        0.12,        0.2,         0.2],
    far:      [4.1,         6.6,         6.3,         3.35,        7,           7],
    right:    [0.2,         0.22,        0.23,        0.2,         0.2,         0],
    low:      [0.02,        -0.05,       -0.08,       0,           0.02,        0],
    stars:    [0.7,         0.5,         1,           0.9,         0.25,        1]
  };
  function value(name, p) {
    const list = story[name], i = Math.min(4, Math.floor(p)), t = smooth(0.1, 0.9, p - i), a = list[i], b = list[i + 1];
    if (typeof a === 'string') return new Color(a).lerp(new Color(b), t);
    return mix(a, b, t);
  }

  // ---------- Shared by all the drawings ----------
  const u = {
    uTime: { value: 0 }, uKey: { value: new Color() }, uKeyDir: { value: new Vector3() }, uBack: { value: new Color() }, uBackDir: { value: new Vector3() }, uSky: { value: new Color() },
    uDeep: { value: new Color() }, uTip: { value: new Color() }, uOpen: { value: 1 }, uTurn: { value: new Matrix3() }, uPhone: { value: new Vector4(-9, -9, 0, 0) }, uScreen: { value: new Vector2(1, 1) },
    uTouch: { value: new Vector3(0, 0, 9) }, uTouchPower: { value: 0 }, uBare: { value: 0 }, uWet: { value: 0 }, uLine: { value: 0 }
  };
  const common = `
    uniform float uTime, uOpen, uTouchPower, uBare, uWet, uLine; uniform vec3 uKey, uKeyDir, uBack, uBackDir, uSky, uDeep, uTip, uTouch; uniform vec4 uPhone; uniform vec2 uScreen; uniform mat3 uTurn;
    float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
    float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
    bool inPhone() { vec2 at = abs(gl_FragCoord.xy / uScreen - uPhone.xy); return at.x < uPhone.z && at.y < uPhone.w; }`.replace(/bool inPhone[^}]*}/, '');
  const fragmentOnly = `
    bool inPhone() { vec2 at = abs(gl_FragCoord.xy / uScreen - uPhone.xy); return at.x < uPhone.z && at.y < uPhone.w; }`;

  // One petal. x: from one edge to the other (-1 to 1). y: from the root (0) to the tip (1). r: 0 in the heart, 1 outside
  const petalForm = `
    vec3 petal(float x, float y, float angle, float r, float rnd, float open, float life, float push) {
      float dry = 1.0 - life;
      float long1 = mix(0.3, 1.3, pow(r, 0.72)) * mix(0.8, 1.0, life) * (0.94 + rnd * 0.12);
      float wide = long1 * mix(0.3, 0.235, r) * pow(max(0.0, sin(3.14159 * pow(y * 0.95 + 0.025, 1.28))), 0.62) * mix(0.62, 1.0, life);
      // the angle of the petal, and how it bends: the heart is closed, the outside falls back
      float a0 = mix(0.02, 1.36, pow(r, 0.85)) * open + push * 0.32 + dry * r * 0.34;
      float bend = mix(-0.5, 0.62, smoothstep(0.1, 0.95, r)) * open + dry * (0.35 + rnd * 1.1) + push * 0.25 + sin(uTime * 0.9 + angle * 2.0 + r * 5.0) * 0.025;
      if (abs(bend) < 0.02) bend = 0.02;
      float a1 = a0 + bend * y;
      vec2 line = vec2(cos(a0) - cos(a1), sin(a1) - sin(a0)) / bend * long1; // out, and up
      vec2 face = vec2(-cos(a1), sin(a1)); // the direction that looks at the heart
      float cup = mix(1.0, 0.62, r) * (1.0 + dry * 1.1) * mix(1.0, 0.45, y);
      float edge = x * x * wide * cup + sin(y * 15.0 + rnd * 30.0 + x * 2.0) * x * x * 0.012 * (1.0 + dry * 3.0) - (1.0 - abs(x)) * (1.0 - abs(x)) * wide * 0.1;
      float across = x * wide * mix(1.0, 0.82, cup * 0.5);
      vec2 dir = vec2(cos(angle), sin(angle)), aside = vec2(-dir.y, dir.x);
      vec2 body = line + face * edge + vec2(0.05 + r * 0.17, -r * 0.3);
      return vec3(dir * body.x + aside * across, body.y);
    }`;
  const light = `
    vec3 shine(vec3 base, vec3 n, vec3 eye, float ao, float thin) {
      float key = max(0.0, dot(n, uKeyDir) * 0.62 + 0.38), through = max(0.0, dot(-n, uKeyDir)) * 0.55 + pow(max(0.0, dot(eye, uBackDir)), 1.5) * 0.65 + max(0.0, dot(-n, uBackDir)) * 0.4;
      vec3 h = normalize(uKeyDir - eye);
      vec3 color = base * uKey * key * key * 0.98 + base * uSky * (0.2 + 0.14 * n.y);
      color += pow(base, vec3(0.8)) * uBack * through * thin * 0.4;
      color += uKey * pow(max(0.0, dot(n, h)), 34.0) * 0.1;
      float edge = pow(1.0 - max(0.0, dot(n, -eye)), 3.0);
      color += mix(base, uBack, 0.4) * uBack * edge * 0.26;
      return color * ao;
    }`;
  const paint = (vertexShader, fragmentShader, more = {}) => new THREE.ShaderMaterial({ ...more, uniforms: { ...u, ...(more.uniforms || {}) }, vertexShader: common + petalForm + vertexShader, fragmentShader: common + fragmentOnly + light + fragmentShader, side: THREE.DoubleSide });

  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(34, 1, 0.05, 60);
  const add = (shape, material, order = 0) => { const mesh = new THREE.Mesh(shape, material); mesh.frustumCulled = false; mesh.renderOrder = order; scene.add(mesh); return mesh; };

  // ---------- Background: a soft color, and lights out of focus like in a macro photo ----------
  const wall = paint('varying vec2 v; void main() { v = uv; gl_Position = vec4(position.xy, 1.0, 1.0); }', `
    varying vec2 v; uniform vec3 uMiddle, uEdge; uniform vec2 uSpot; uniform float uWide;
    void main() {
      if (inPhone()) { vec2 q = gl_FragCoord.xy / uScreen; gl_FragColor = vec4(vec3(0.0, 0.012, 0.04) + vec3(0.0, 0.03, 0.09) * smoothstep(0.6, 0.0, length((q - uPhone.xy) * vec2(uWide, 1.0))), 1.0); return; }
      vec2 d = (v - uSpot) * vec2(uWide, 1.0); float cloud = noise(v * vec2(uWide, 1.0) * 2.2 + uTime * 0.03) * 0.6 + noise(v * 4.0 - uTime * 0.04) * 0.4;
      gl_FragColor = vec4(mix(uMiddle, uEdge, smoothstep(0.0, 1.12, length(d) + (cloud - 0.5) * 0.35)), 1.0);
    }`, { depthTest: false, depthWrite: false, uniforms: { uMiddle: { value: new Color() }, uEdge: { value: new Color() }, uSpot: { value: new Vector2(0.5, 0.5) }, uWide: { value: 1 } } });
  add(new THREE.PlaneGeometry(2, 2), wall, -9);
  const dots = new THREE.InstancedBufferGeometry(), DOTS = 70;
  dots.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0]), 3)); dots.setIndex([0, 1, 2, 1, 3, 2]);
  dots.setAttribute('seed', new THREE.InstancedBufferAttribute(new Float32Array(DOTS * 4).map(random), 4)); dots.instanceCount = DOTS;
  const dotPaint = paint(`attribute vec4 seed; varying vec2 v; varying float vA, vK; uniform float uWide; void main() { v = position.xy; vec2 at = vec2(seed.x * 2.4 - 1.2 + sin(uTime * 0.12 + seed.w * 9.0) * 0.06, fract(seed.y + uTime * 0.006 * (0.5 + seed.z)) * 2.4 - 1.2); float s = mix(0.02, 0.17, seed.z * seed.z); vA = mix(0.55, 0.16, seed.z) * (0.55 + 0.45 * sin(uTime * 0.6 + seed.w * 20.0)); vK = seed.w; gl_Position = vec4(at + position.xy * s / vec2(uWide, 1.0), 0.999, 1.0); }`,
    `varying vec2 v; varying float vA, vK; uniform float uShow; void main() { if (inPhone()) discard; float d = length(v), k = smoothstep(1.0, 0.9, d) * (0.62 + 0.38 * smoothstep(0.55, 0.95, d)); gl_FragColor = vec4(mix(uBack, uTip, vK * 0.6) * k * vA * uShow * 0.36, 1.0); }`,
    { depthTest: false, depthWrite: false, transparent: true, blending: THREE.AdditiveBlending, uniforms: { uWide: wall.uniforms.uWide, uShow: { value: 1 } } });
  add(dots, dotPaint, -8);

  // ---------- The big flower ----------
  const PETALS = 210, petalShape = (columns, rows) => { const s = new THREE.InstancedBufferGeometry(), place = [], index = []; for (let j = 0; j <= rows; j++) for (let i = 0; i <= columns; i++) place.push(i / columns * 2 - 1, j / rows, 0); for (let j = 0; j < rows; j++) for (let i = 0; i < columns; i++) { const k = j * (columns + 1) + i; index.push(k, k + 1, k + columns + 1, k + 1, k + columns + 2, k + columns + 1); } s.setAttribute('position', new THREE.BufferAttribute(new Float32Array(place), 3)); s.setIndex(index); return s; };
  const petals = Array.from({ length: PETALS }, (nothing, i) => { const r = Math.pow((i + 0.5) / PETALS, 0.62), angle = i * 2.39996; return { r, angle, rnd: random(), life: 0, push: 0, speed: 0, x: Math.cos(angle) * mix(0.05, 1.05, r), y: Math.sin(angle) * mix(0.05, 1.05, r) }; });
  const big = petalShape(10, 18), info = new Float32Array(PETALS * 3), state = new THREE.InstancedBufferAttribute(new Float32Array(PETALS * 2), 2);
  petals.forEach((one, i) => info.set([one.angle, one.r, one.rnd], i * 3));
  big.setAttribute('info', new THREE.InstancedBufferAttribute(info, 3)); big.setAttribute('state', state); big.instanceCount = PETALS;
  const petalVertex = (many = false) => `
    attribute vec3 info; attribute vec2 state; ${many ? 'attribute float head; uniform vec4 uHeads[24]; uniform vec3 uTints[24]; uniform vec2 uGrow[24]; varying vec3 vTint;' : ''}
    varying vec3 vWorld, vN; varying vec2 vAt; varying float vR, vRnd, vLife;
    void main() {
      float x = position.x, y = position.y, life = state.x, push = state.y, open = uOpen; vAt = vec2(x, y); vR = info.y; vRnd = info.z;
      ${many ? 'int h = int(head + 0.5); vec4 place = uHeads[h]; vTint = uTints[h]; life = 1.0; open = 1.0 * uGrow[h].y; push = sin(uTime * 1.1 + float(h) * 1.7) * 0.05;' : ''}
      vLife = life;
      float e = 0.02;
      vec3 a = petal(x, y, info.x, info.y, info.z, open, life, push), b = petal(x + e, y, info.x, info.y, info.z, open, life, push), c = petal(x, y + e, info.x, info.y, info.z, open, life, push);
      vec3 n = normalize(cross(b - a, c - a) + vec3(0.0, 0.0, 1e-7));
      ${many ? `float s = place.w * uGrow[h].x; float t = sin(uTime * 0.8 + float(h) * 2.3) * 0.08, lean = -0.12 - 0.1 * sin(float(h) * 5.0); mat3 m = mat3(cos(t), 0.0, -sin(t), 0.0, 1.0, 0.0, sin(t), 0.0, cos(t)) * mat3(1.0, 0.0, 0.0, 0.0, cos(lean), sin(lean), 0.0, -sin(lean), cos(lean)); vWorld = m * a * s + place.xyz; vN = m * n;` : 'vWorld = uTurn * (a * (1.0 - uBare)); vN = uTurn * n;'}
      gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
    }`;
  const petalColor = `
      // thin lines from the root to the tip
      float lines = noise(vec2(vAt.x * 13.0 / (0.35 + vAt.y * 0.65), vAt.y * 2.2 + vRnd * 9.0)) * 0.6 + noise(vec2(vAt.x * 32.0, vAt.y * 4.0 + vRnd * 5.0)) * 0.4;
      float up1 = smoothstep(0.02, 0.95, vAt.y);
      vec3 fresh = mix(deep * 0.55, deep, smoothstep(0.0, 0.4, vAt.y)); fresh = mix(fresh, tip, pow(up1, 2.2) * (0.32 + 0.42 * vR));
      fresh = mix(fresh, tip * 1.1, smoothstep(0.7, 1.0, abs(vAt.x)) * 0.26); fresh *= 0.84 + lines * 0.32; fresh = mix(fresh, deep * vec3(1.1, 0.7, 0.5), smoothstep(0.2, 0.0, vR) * 0.55);`;
  const flowerPaint = paint(petalVertex(), `
    varying vec3 vWorld, vN; varying vec2 vAt; varying float vR, vRnd, vLife;
    void main() {
      if (inPhone()) discard;
      vec3 eye = normalize(vWorld - cameraPosition), n = normalize(vN); if (dot(n, eye) > 0.0) n = -n;
      vec3 deep = uDeep, tip = uTip; ${petalColor}
      vec3 old = mix(vec3(0.16, 0.07, 0.035), vec3(0.5, 0.3, 0.15), smoothstep(0.1, 0.9, vAt.y) * (0.5 + lines * 0.7)); old = mix(old, vec3(0.09, 0.035, 0.02), smoothstep(0.75, 1.0, vAt.y + abs(vAt.x) * 0.25 + (lines - 0.5) * 0.3));
      float mask = smoothstep(0.0, 1.0, vLife * 1.6 - (1.0 - vAt.y) * 0.0 - vAt.y * 0.6);
      vec3 base = mix(old, fresh, mask);
      n = normalize(n + (lines - 0.5) * 0.35 * normalize(cross(n, uKeyDir)));
      float ao = mix(0.07, 1.0, smoothstep(0.08, 0.86, vAt.y + (1.0 - vR) * 0.1)) * mix(0.8, 1.0, vR);
      vec3 color = shine(base, n, eye, ao, mix(0.45, 1.0, mask));
      color += tip * smoothstep(0.35, 0.0, abs(mask - 0.5)) * step(0.02, mask) * step(mask, 0.98) * 0.35;
      float d = length(vWorld - uTouch); color += (base + 0.06) * vec3(1.0, 0.95, 0.7) * uTouchPower * 0.42 / (0.14 + d * d * 5.0);
      gl_FragColor = vec4(color, 1.0);
    }`);
  const flower = add(big, flowerPaint);
  // the same petals like glass, only inside the phone: an x-ray photo
  const xray = add(big, paint(petalVertex(), `
    varying vec3 vWorld, vN; varying vec2 vAt; varying float vR, vRnd, vLife;
    void main() {
      if (!inPhone()) discard;
      vec3 eye = normalize(vWorld - cameraPosition); float f = pow(1.0 - abs(dot(normalize(vN), eye)), 1.7);
      float vein = pow(0.5 + 0.5 * cos(vAt.x * 26.0 / (0.4 + vAt.y * 0.6)), 7.0) * 0.5 + smoothstep(0.09, 0.0, abs(vAt.x)) * 0.8 + smoothstep(0.9, 1.0, abs(vAt.x)) * 0.7;
      float sick = smoothstep(0.62, 0.4, max(vLife * 0.9, noise(vec2(vRnd * 40.0, vR * 9.0)) * 0.95)), near = exp(-abs(vWorld.y - uLine) * 6.0);
      vec3 tint = mix(vec3(0.42, 0.78, 1.0), vec3(1.0, 0.42, 0.14), sick);
      gl_FragColor = vec4(tint * (0.005 + f * 0.066 + vein * 0.02) * (1.0 + near * 1.6), 1.0);
    }`, { transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending }), 5);

  // ---------- Stem and leaves ----------
  const green = `
    varying vec3 vWorld, vN; varying vec2 vAt; varying float vKind;
    void main() {
      vec3 eye = normalize(vWorld - cameraPosition), n = normalize(vN); if (dot(n, eye) > 0.0) n = -n;
      float middle = smoothstep(0.05, 0.0, abs(vAt.x)), veins = pow(0.5 + 0.5 * cos((vAt.y * 15.0 - abs(vAt.x) * 5.0) * 3.1416), 14.0) * smoothstep(1.0, 0.7, abs(vAt.x)), spots = noise(vAt * vec2(9.0, 22.0));
      if (inPhone()) { float f = pow(1.0 - abs(dot(n, eye)), 1.5); gl_FragColor = vec4(vec3(0.4, 0.8, 1.0) * (0.04 + f * 0.35 + (middle * 0.5 + veins * 0.35) * vKind), 1.0); return; }
      vec3 fresh = mix(vec3(0.02, 0.13, 0.03), vec3(0.1, 0.34, 0.06), spots * 0.6 + 0.2), old = mix(vec3(0.2, 0.12, 0.04), vec3(0.42, 0.3, 0.1), spots);
      vec3 base = mix(old, fresh, uAlive) * (vKind > 0.5 ? 1.0 : 0.8); base = mix(base, base * 1.9 + 0.02, (middle + veins * 0.6) * vKind);
      gl_FragColor = vec4(shine(base, n, eye, 1.0, 0.9 * vKind), 1.0);
    }`;
  const plant = new THREE.BufferGeometry(), gp = [], gn = [], ga = [], gi = [];
  const stemAt = t => new Vector3(Math.sin(t * 1.5) * 0.35, -t * 0.55 * t, -0.32 - t * 2.9 + t * t * 0.5);
  function patch(columns, rows, form, kind) {
    const start = gp.length / 3, a = new Vector3(), b = new Vector3(), c = new Vector3();
    for (let j = 0; j <= rows; j++) for (let i = 0; i <= columns; i++) {
      const x = i / columns * 2 - 1, y = j / rows; form(x, y, a); form(x + 0.01, y, b).sub(a); form(x, y + 0.01, c).sub(a); b.cross(c).normalize();
      gp.push(a.x, a.y, a.z); gn.push(b.x, b.y, b.z); ga.push(x, y, kind);
      if (i < columns && j < rows) { const k = start + j * (columns + 1) + i; gi.push(k, k + 1, k + columns + 1, k + 1, k + columns + 2, k + columns + 1); }
    }
  }
  patch(12, 24, (x, y, into) => { const m = stemAt(y), a = x * Math.PI, w = 0.05 + 0.05 * smooth(0.12, 0, y); return into.set(m.x + Math.cos(a) * w, m.y + Math.sin(a) * w, m.z); }, 0);
  // small green leaves behind the head, then big leaves on the stem
  for (let k = 0; k < 8; k++) { const a = k / 8 * 6.283; patch(4, 8, (x, y, into) => { const w = Math.sin(Math.PI * Math.pow(y * 0.95 + 0.03, 0.8)) * 0.11, r = 0.08 + y * 0.46, z = -0.36 + y * y * 0.05 - x * x * w * 0.4; return into.set(Math.cos(a) * r - Math.sin(a) * x * w, Math.sin(a) * r + Math.cos(a) * x * w, z); }, 1); }
  for (const [t, a, size] of [[0.42, 0.4, 1.35], [0.52, 3.3, 1.5], [0.72, 1.6, 1.6], [0.86, 4.6, 1.5]]) {
    const m = stemAt(t);
    patch(12, 24, (x, y, into) => { const teeth = 1 + 0.07 * Math.abs(((y * 8) % 1) - 0.5) * Math.abs(x), w = Math.pow(Math.sin(Math.PI * Math.pow(clamp(y * 0.97 + 0.015), 0.75)), 0.85) * 0.3 * size * teeth, r = y * size, z = 0.35 * y * size - 0.62 * y * y * size + Math.abs(x) * w * 0.4 + Math.sin(y * 16) * 0.012 * Math.abs(x); return into.set(m.x + Math.cos(a) * r - Math.sin(a) * x * w, m.y + Math.sin(a) * r + Math.cos(a) * x * w, m.z + z); }, 1);
  }
  plant.setAttribute('position', new THREE.BufferAttribute(new Float32Array(gp), 3)); plant.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(gn), 3)); plant.setAttribute('at', new THREE.BufferAttribute(new Float32Array(ga), 3)); plant.setIndex(gi);
  const plantPaint = paint(`attribute vec3 at; varying vec3 vWorld, vN; varying vec2 vAt; varying float vKind; uniform float uAlive; void main() { vAt = at.xy; vKind = at.z; vec3 p = position; p.z -= (1.0 - uAlive) * at.z * at.y * at.y * 0.5; p.x += sin(uTime * 0.8 + p.z * 2.0) * 0.012 * at.y; vWorld = uTurn * p - vec3(0.0, uBare * uBare * 6.0, 0.0); vN = uTurn * normal; gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0); }`, 'uniform float uAlive;' + green, { uniforms: { uAlive: { value: 0 } } });
  const greens = add(plant, plantPaint);

  // ---------- Dew: drops that stay on the petals ----------
  const DEW = 190, dewShape = new THREE.InstancedBufferGeometry(), ball = new THREE.SphereGeometry(1, 14, 10);
  dewShape.setAttribute('position', ball.attributes.position); dewShape.setIndex(ball.index);
  const dewInfo = new Float32Array(DEW * 3), dewAt = new Float32Array(DEW * 4), dewState = new THREE.InstancedBufferAttribute(new Float32Array(DEW * 2), 2), dewPetal = [];
  for (let i = 0; i < DEW; i++) { const k = Math.floor(mix(PETALS * 0.12, PETALS - 1, Math.pow(random(), 0.8))); dewPetal.push(k); dewInfo.set([petals[k].angle, petals[k].r, petals[k].rnd], i * 3); dewAt.set([(random() - 0.5) * 1.1, 0.55 + random() * 0.4, Math.pow(random(), 2.4), random()], i * 4); }
  dewShape.setAttribute('info', new THREE.InstancedBufferAttribute(dewInfo, 3)); dewShape.setAttribute('spot', new THREE.InstancedBufferAttribute(dewAt, 4)); dewShape.setAttribute('state', dewState); dewShape.instanceCount = DEW;
  const glass = `
    vec3 drop(vec3 n, vec3 eye, vec3 behind) {
      float f = pow(1.0 - max(0.0, dot(n, -eye)), 2.6); vec3 h = normalize(uKeyDir - eye);
      vec3 color = behind * mix(1.35, 0.4, clamp(dot(n, uKeyDir) * 0.5 + 0.5, 0.0, 1.0)); // the light goes through and comes out on the other side
      return color + uKey * pow(max(0.0, dot(n, h)), 160.0) * 5.0 + uBack * pow(max(0.0, dot(-reflect(eye, n), -uBackDir)), 8.0) * 0.35 + (uKey * 0.4 + uSky) * f * 0.55;
    }`;
  const dew = add(dewShape, paint(`attribute vec3 info; attribute vec4 spot; attribute vec2 state; varying vec3 vN, vWorld; varying float vR; void main() {
      float e = 0.03; vec3 a = petal(spot.x, spot.y, info.x, info.y, info.z, uOpen, state.x, state.y), b = petal(spot.x + e, spot.y, info.x, info.y, info.z, uOpen, state.x, state.y), c = petal(spot.x, spot.y + e, info.x, info.y, info.z, uOpen, state.x, state.y);
      vec3 n = normalize(cross(b - a, c - a)); if (n.z < 0.0) n = -n;
      float s = mix(0.007, 0.034, spot.z) * smoothstep(spot.w * 0.7, spot.w * 0.7 + 0.3, uWet) * (1.0 - uBare);
      vec3 p = position; p -= n * dot(p, n) * 0.35; vR = info.y; vN = uTurn * normalize(position); vWorld = uTurn * (a + n * s * 0.35 + p * s); gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0); }`,
    glass + 'varying vec3 vN, vWorld; varying float vR; void main() { if (inPhone()) discard; vec3 eye = normalize(vWorld - cameraPosition); gl_FragColor = vec4(drop(normalize(vN), eye, mix(uDeep, uTip, 0.25 + vR * 0.4) * 0.8), 1.0); }'), 1);

  // ---------- Water that falls ----------
  const RAIN = 46, rainShape = new THREE.InstancedBufferGeometry();
  rainShape.setAttribute('position', ball.attributes.position); rainShape.setIndex(ball.index);
  rainShape.setAttribute('seed', new THREE.InstancedBufferAttribute(new Float32Array(RAIN * 4).map(random), 4)); rainShape.instanceCount = RAIN;
  const rainPaint = paint(`attribute vec4 seed; uniform float uRain; varying vec3 vN, vWorld; void main() {
      float t = fract(seed.y + uTime * (0.32 + seed.z * 0.2)), s = mix(0.016, 0.055, seed.w * seed.w) * smoothstep(seed.x * 0.6, seed.x * 0.6 + 0.4, uRain);
      vec3 p = position; float tail = max(0.0, p.y); p.xz *= 1.0 - tail * 0.55; p.y *= 1.0 + tail * 1.3 ; vN = normalize(position + vec3(0.0, 0.2, 0.0));
      vWorld = vec3((seed.x - 0.5) * 4.6, 3.0 - t * t * 6.4, (seed.z - 0.45) * 2.6) + p * s; gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0); }`,
    glass + 'varying vec3 vN, vWorld; void main() { if (inPhone()) discard; vec3 eye = normalize(vWorld - cameraPosition); gl_FragColor = vec4(drop(normalize(vN), eye, uSky * 0.9 + vec3(0.06, 0.16, 0.18)), 1.0); }', { uniforms: { uRain: { value: 0 } } });
  const rain = add(rainShape, rainPaint, 2);

  // ---------- The garden: the flowers of the visitors ----------
  const HEADS = 24, SMALL = 84, manyShape = petalShape(4, 8), mInfo = new Float32Array(HEADS * SMALL * 3), mHead = new Float32Array(HEADS * SMALL);
  for (let h = 0; h < HEADS; h++) for (let i = 0; i < SMALL; i++) { const k = h * SMALL + i; mInfo.set([i * 2.39996 + h, Math.pow((i + 0.5) / SMALL, 0.62), random()], k * 3); mHead[k] = h; }
  manyShape.setAttribute('info', new THREE.InstancedBufferAttribute(mInfo, 3)); manyShape.setAttribute('head', new THREE.InstancedBufferAttribute(mHead, 1)); manyShape.setAttribute('state', new THREE.InstancedBufferAttribute(new Float32Array(HEADS * SMALL * 2), 2)); manyShape.instanceCount = HEADS * SMALL;
  // the places: the first ones are in front, in the middle
  const spots = [];
  for (const [count, gap, y, z, size] of [[5, 1.25, 0.24, 0, 0.4], [6, 1.24, 1.24, -1.1, 0.43], [7, 1.26, 2.06, -2.3, 0.45], [6, 1.6, 2.85, -3.7, 0.5]]) {
    const row = Array.from({ length: count }, (nothing, i) => [(i - (count - 1) / 2) * gap + (random() - 0.5) * 0.24, y + (random() - 0.5) * 0.26, z + (random() - 0.5) * 0.3, size * (0.92 + random() * 0.16)]);
    spots.push(...row.sort((one, two) => Math.abs(one[0]) - Math.abs(two[0])));
  }
  const heads = spots.map(spot => new Vector4(...spot)), tintList = spots.map(() => new Color(1, 1, 1)), grow = spots.map(() => new Vector2());
  const manyUniforms = { uHeads: { value: heads }, uTints: { value: tintList }, uGrow: { value: grow } };
  const gardenPetals = add(manyShape, paint(petalVertex(true), `
    varying vec3 vWorld, vN, vTint; varying vec2 vAt; varying float vR, vRnd, vLife;
    void main() {
      vec3 eye = normalize(vWorld - cameraPosition), n = normalize(vN); if (dot(n, eye) > 0.0) n = -n;
      vec3 deep = vTint * mix(vTint, vec3(1.0), 0.25) * 0.72, tip = mix(vTint, vec3(1.0), 0.2); ${petalColor}
      float ao = mix(0.2, 1.0, smoothstep(0.02, 0.75, vAt.y + (1.0 - vR) * 0.1));
      vec3 color = shine(fresh, n, eye, ao, 0.8); float d = length(vWorld - uTouch); color += fresh * uTouchPower * 0.5 / (0.15 + d * d * 4.0);
      gl_FragColor = vec4(mix(color, uSky * 0.5, smoothstep(-1.0, -7.0, vWorld.z) * 0.35), 1.0);
    }`, { uniforms: manyUniforms }));
  // their stems, and leaves between them
  const stalk = new THREE.InstancedBufferGeometry(), sp = [], si = [];
  for (let j = 0; j <= 10; j++) for (let i = 0; i <= 6; i++) { sp.push(i / 6 * 2 - 1, j / 10, 0); if (i < 6 && j < 10) { const k = j * 7 + i; si.push(k, k + 1, k + 7, k + 1, k + 8, k + 7); } }
  stalk.setAttribute('position', new THREE.BufferAttribute(new Float32Array(sp), 3)); stalk.setIndex(si);
  const LEAVES = 150, sInfo = [];
  for (let h = 0; h < HEADS; h++) sInfo.push(h, 0, 0, 0);
  for (let i = 0; i < LEAVES; i++) sInfo.push(random(), 1, random(), random());
  stalk.setAttribute('info', new THREE.InstancedBufferAttribute(new Float32Array(sInfo), 4)); stalk.instanceCount = HEADS + LEAVES;
  const bushPaint = paint(`
    attribute vec4 info; uniform vec4 uHeads[24]; uniform vec2 uGrow[24]; uniform float uUp; varying vec3 vWorld, vN; varying vec2 vAt; varying float vKind;
    void main() { float x = position.x, y = position.y; vAt = vec2(x, y); vKind = info.y; vec3 p, n;
      if (info.y < 0.5) { int h = int(info.x + 0.5); vec4 head = uHeads[h]; float a = x * 3.1416, g = uGrow[h].x; vec3 top = head.xyz - vec3(0.0, 0.05, 0.16) * head.w, low = vec3(head.x * 0.82, -3.4, head.z - 0.3); vec3 m = mix(low, top, y); m.x += sin(y * 3.0 + float(h)) * 0.06 * (1.0 - y); p = m + vec3(cos(a), 0.0, sin(a)) * 0.028 * g; n = vec3(cos(a), 0.0, sin(a)); if (g < 0.01) p = vec3(0.0, -9.0, 0.0); }
      else { float a = (info.w - 0.5) * 2.6 + sin(uTime * 0.6 + info.x * 20.0) * 0.05, size = 0.8 + info.z * 0.9, w = pow(max(0.0, sin(3.1416 * pow(y * 0.96 + 0.02, 0.75))), 0.85) * 0.24 * size;
        float deepz = info.z * 5.0; vec3 root = vec3((info.x - 0.5) * (7.4 + deepz * 1.5), -2.0 + deepz * 0.62 + info.w * 0.35, 0.35 - deepz); vec3 dir = vec3(sin(a), cos(a), 0.0), across = vec3(cos(a), -sin(a), 0.0);
        p = root + dir * y * size * uUp + across * x * w + vec3(0.0, 0.0, 1.0) * (0.45 * y * y * size + abs(x) * w * 0.45) - vec3(0.0, y * y * 0.3 * size, 0.0); n = normalize(vec3(-sin(a) * 0.4, 0.35 - y * 0.6, 1.0) - across * x * 0.6); }
      vWorld = p; vN = n; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }`, 'uniform float uAlive;' + green, { uniforms: { ...manyUniforms, uUp: { value: 0 }, uAlive: { value: 1 } } });
  const bush = add(stalk, bushPaint);
  const tints = { pink: '#ff1f78', red: '#d80a12', orange: '#ff6a00', yellow: '#ffb700', white: '#ffe9e4', purple: '#7420f0' };
  const garden = spots.map(() => ({ id: null, name: '', born: 0, lit: 0 }));
  let newest = null;
  // list: the last flowers of the database. Gives back true when there is a new one
  function setFlowers(list, first) {
    let isNew = false;
    garden.forEach(place => { if (place.id && !list.some(one => one.id === place.id)) place.id = null; });
    list.forEach(one => {
      if (garden.some(place => place.id === one.id)) return;
      const place = garden.find(place => !place.id);
      if (!place) return;
      Object.assign(place, { id: one.id, name: one.name, born: first ? -1 : 0, lit: 0 });
      tintList[garden.indexOf(place)].set(tints[one.color] || tints.pink);
      if (!first) { newest = place; isNew = true; }
    });
    return isNew;
  }
  const point = new Vector3();
  function growGarden(p, time) {
    const show = smooth(4.2, 4.8, p); gardenPetals.visible = bush.visible = show > 0; bushPaint.uniforms.uUp.value = show;
    if (!show) return [];
    return garden.map((place, i) => {
      if (place.id && place.born === 0 && p > 4.8) place.born = time; // it waits until we look at the garden
      const t = !place.id || !place.born ? 0 : place.born < 0 || calm ? 1 : clamp((time - place.born) / 3), spot = spots[i];
      grow[i].set(smooth(0, 0.6, t) * show, mix(0.12, 1.02, smooth(0.35, 1, t)));
      heads[i].y = spot[1] - (1 - smooth(0, 0.55, t)) * 1.8 + (calm ? 0 : Math.sin(time * 0.9 + i) * 0.02);
      if (!place.id) return null;
      point.set(heads[i].x, heads[i].y - spot[3] * 0.98, heads[i].z + 0.3).project(camera);
      return { id: place.id, name: place.name, x: (point.x + 1) / 2 * width, y: (1 - point.y) / 2 * height + 26, size: clamp(1.12 + spot[2] * 0.12, 0.62, 1.12), show: smooth(0.7, 1, t) * smooth(4.6, 4.9, p), z: Math.round(20 - spot[2] * 10) };
    }).filter(Boolean);
  }

  // ---------- Butterflies ----------
  const wings = new THREE.InstancedBufferGeometry(), wp = [], wi = [];
  for (const s of [-1, 1]) for (let j = 0; j <= 10; j++) for (let i = 0; i <= 6; i++) { wp.push(s, i / 6, j / 10); if (i < 6 && j < 10) { const k = (s > 0 ? 77 : 0) + j * 7 + i; wi.push(k, k + 1, k + 7, k + 1, k + 8, k + 7); } }
  wings.setAttribute('position', new THREE.BufferAttribute(new Float32Array(wp), 3)); wings.setIndex(wi); wings.setAttribute('seed', new THREE.InstancedBufferAttribute(new Float32Array(5 * 4).map(random), 4)); wings.instanceCount = 5;
  const flyers = add(wings, paint(`attribute vec4 seed; uniform float uFly; varying vec2 vAt; varying vec3 vN, vWorld; varying float vK;
    void main() { float s = position.x, out1 = position.y, v = position.z, k = seed.x * 30.0, t = uTime * (0.35 + seed.y * 0.2) + k; vAt = vec2(out1, v); vK = seed.w;
      // two rounded wings on each side: a big one in front, a small one behind
      bool fore = v < 0.55; float q = fore ? v / 0.55 : (v - 0.55) / 0.45, turn = fore ? mix(1.25, 0.02, q) : mix(-0.02, -1.3, q);
      float reach = fore ? 0.135 * pow(sin(3.1416 * mix(0.1, 0.93, q)), 0.42) * mix(1.0, 0.84, q) : 0.097 * pow(sin(3.1416 * mix(0.08, 0.92, q)), 0.45);
      float flap = mix(0.2, 1.25, 0.5 + 0.5 * sin(uTime * (8.0 + seed.y * 5.0) + k)), w = cos(turn) * reach * out1, l = sin(turn) * reach * out1;
      vec3 p = vec3(s * w * cos(flap), w * sin(flap), l); float a = t * 1.3 + sin(t) * 0.8; mat3 m = mat3(cos(a), 0.0, -sin(a), 0.0, 1.0, 0.0, sin(a), 0.0, cos(a)); mat3 tilt = mat3(1.0, 0.0, 0.0, 0.0, 0.5, 0.86, 0.0, -0.86, 0.5);
      vN = tilt * m * vec3(-s * sin(flap), cos(flap), 0.0); vWorld = tilt * m * p * (0.9 + seed.z * 0.7) * uFly + vec3(sin(t) * (1.5 + seed.y) + sin(t * 2.3) * 0.3, sin(t * 1.7 + k) * 0.75 + 0.35, cos(t * 0.8) * 0.5 + 0.9);
      gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0); }`, `varying vec2 vAt; varying vec3 vN, vWorld; varying float vK; void main() { if (inPhone()) discard; vec3 a = vK < 0.5 ? vec3(1.0, 0.42, 0.04) : vec3(0.12, 0.42, 1.0); float dark = smoothstep(0.8, 0.94, vAt.x) + smoothstep(0.82, 1.0, abs(sin(vAt.y * 16.0 + vAt.x * 3.0))) * smoothstep(0.2, 0.5, vAt.x) * 0.8 + smoothstep(0.1, 0.03, vAt.x); float spot = smoothstep(0.045, 0.03, length(vec2(vAt.x - 0.88, fract(vAt.y * 8.0) * 0.12 - 0.06)));
      vec3 base = mix(mix(a, vec3(1.0, 0.85, 0.5), smoothstep(0.6, 0.2, vAt.x) * 0.5), vec3(0.015), clamp(dark, 0.0, 1.0)) + spot; vec3 n = normalize(vN); gl_FragColor = vec4(base * (uKey * (0.35 + 0.5 * abs(dot(n, uKeyDir))) + uSky * 0.4), 1.0); }`, { uniforms: { uFly: { value: 0 } } }), 2);

  // ---------- Petals: they leave the flower and make the QR code ----------
  const squares = []; let n = 1;
  if (code) { n = code.getModuleCount(); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (code.isDark(y, x)) squares.push([(x + 0.5) / n, (y + 0.5) / n]); squares.sort(() => random() - 0.5); }
  const FLY = Math.max(1200, squares.length), fly = petalShape(2, 4);
  fly.setAttribute('seed', new THREE.InstancedBufferAttribute(new Float32Array(FLY * 4).map(random), 4));
  fly.setAttribute('cell', new THREE.InstancedBufferAttribute(new Float32Array(Array.from({ length: FLY }, (nothing, i) => squares[i] ? [...squares[i], 1] : [0, 0, 0]).flat()), 3)); fly.instanceCount = FLY;
  const flyPaint = paint(`
    attribute vec4 seed; attribute vec3 cell; uniform float uStorm, uCode, uCell; uniform vec3 uCorner, uRight, uDown; varying vec3 vWorld, vN; varying float vY, vKind, vFlat;
    mat3 spin(vec3 a) { vec3 s = sin(a), c = cos(a); return mat3(c.y*c.z, c.y*s.z, -s.y, s.x*s.y*c.z-c.x*s.z, s.x*s.y*s.z+c.x*c.z, s.x*c.y, c.x*s.y*c.z+s.x*s.z, c.x*s.y*s.z-s.x*c.z, c.x*c.y); }
    void main() {
      float wait = seed.x * 0.5, t = smoothstep(wait, wait + 0.5, uStorm), a = seed.y * 6.2832; vec3 home = uTurn * vec3(cos(a) * seed.w * 1.0, sin(a) * seed.w * 1.0, 0.35);
      float b = a + t * 3.2 + uTime * 0.16 * (0.4 + seed.z); vec3 cloud = vec3(cos(b) * (0.9 + seed.w * 2.9), sin(b * 1.0 + seed.z * 3.0) * (0.7 + seed.z * 1.5), 0.4 + sin(b) * 1.3 * seed.x); vec3 at = mix(home, cloud, t);
      float c = cell.z * smoothstep(seed.w * 0.4, seed.w * 0.4 + 0.6, uCode); vFlat = smoothstep(0.62, 1.0, c); vec3 goal = uCorner + uRight * cell.x + uDown * cell.y;
      at = mix(at, goal, c) + vec3(sin(c * 8.0 + seed.x * 6.0), cos(c * 6.0 + seed.y * 6.0), 0.8) * sin(c * 3.1416) * 0.45;
      float size = 0.2 * (0.45 + seed.z * 0.75) * smoothstep(0.0, 0.25, t) * mix(1.0 - smoothstep(0.3, 0.75, uCode), 1.0, cell.z), y = position.y, w = pow(max(0.0, sin(3.1416 * pow(y * 0.95 + 0.025, 1.28))), 0.62) * 0.27;
      mat3 m = spin(seed.xyz * 6.28 + uTime * (seed.wxy + 0.3) * 1.2); vec3 loose = m * vec3(position.x * w, y - 0.5, position.x * position.x * 0.12 + y * y * 0.3) * size, square = (normalize(uRight) * position.x * 0.5 + normalize(uDown) * (y - 0.5)) * uCell * 1.03;
      vWorld = at + mix(loose, square, vFlat); vN = m * normalize(vec3(-position.x * 0.5, -y * 0.5, 1.0)); vY = y; vKind = seed.w; gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0); }`, `
    varying vec3 vWorld, vN; varying float vY, vKind, vFlat; void main() { vec3 eye = normalize(vWorld - cameraPosition), n = normalize(vN); if (dot(n, eye) > 0.0) n = -n; vec3 color = shine(mix(uDeep, uTip, vY * 0.8 + vKind * 0.2), n, eye, 1.0, 1.0); gl_FragColor = vec4(mix(color, vec3(0.003, 0.018, 0.009), vFlat), 1.0); }`,
    { uniforms: { uStorm: { value: 0 }, uCode: { value: 0 }, uCell: { value: 0 }, uCorner: { value: new Vector3() }, uRight: { value: new Vector3(1, 0, 0) }, uDown: { value: new Vector3(0, -1, 0) } } });
  const flying = add(fly, flyPaint, 3);

  // ---------- The light of the mouse, and pollen ----------
  const spark = paint('varying vec2 v; uniform float uSize; void main() { v = position.xy * 2.0; vec4 at = viewMatrix * vec4(uTouch, 1.0); at.xy += position.xy * uSize; gl_Position = projectionMatrix * at; }', 'varying vec2 v; void main() { float d = length(v); gl_FragColor = vec4(vec3(1.0, 0.92, 0.6) * (smoothstep(0.07, 0.02, d) * 5.0 + pow(max(0.0, 1.0 - d), 4.0) * 0.3) * uTouchPower, 1.0); }', { transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, uniforms: { uSize: { value: 0.9 } } });
  add(new THREE.PlaneGeometry(1, 1), spark, 6);
  const dust = new THREE.BufferGeometry(); dust.setAttribute('position', new THREE.BufferAttribute(new Float32Array(260 * 3).map(random), 3));
  const dustPaint = paint('uniform float uPixels; varying float vA; void main() { vec3 p = (position - 0.5) * vec3(7.0, 5.0, 3.5); p += vec3(sin(uTime * 0.3 + position.y * 30.0) * 0.3, mod(uTime * 0.07 * (0.4 + position.x) + position.y * 5.0, 5.0) - position.y * 5.0, 0.8 + cos(uTime * 0.25 + position.x * 40.0) * 0.3); vA = 0.4 + 0.6 * sin(uTime + position.z * 50.0); vec4 at = viewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * at; gl_PointSize = uPixels * (0.008 + position.z * 0.012) / max(0.5, -at.z); }',
    'varying float vA; uniform float uShow; void main() { if (inPhone()) discard; float a = smoothstep(0.5, 0.0, length(gl_PointCoord - 0.5)); gl_FragColor = vec4(uBack * a * a * vA * 1.3 * uShow, 1.0); }', { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uPixels: { value: 900 }, uShow: { value: 1 } } });
  const dusts = new THREE.Points(dust, dustPaint); dusts.frustumCulled = false; dusts.renderOrder = 4; scene.add(dusts);

  // ---------- The camera lens: glow and film colors ----------
  const flatScene = new THREE.Scene(), flatCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), sheet = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); sheet.frustumCulled = false; flatScene.add(sheet);
  const pass = (fragmentShader, uniforms) => new THREE.ShaderMaterial({ uniforms, depthTest: false, depthWrite: false, fragmentShader, vertexShader: 'varying vec2 v; void main() { v = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }' });
  const picture = { value: null }, other = { value: null }, step1 = { value: new Vector2() };
  const down = pass(`varying vec2 v; uniform sampler2D a; uniform vec2 s; uniform float first; vec3 g(vec2 o) { vec3 c = min(texture2D(a, v + o * s).rgb, 8.0); return first > 0.5 ? c * smoothstep(0.7, 1.6, max(c.r, max(c.g, c.b))) : c; }
    void main() { gl_FragColor = vec4((g(vec2(0)) * 4.0 + g(vec2(1, 1)) + g(vec2(-1, 1)) + g(vec2(1, -1)) + g(vec2(-1, -1))) / 8.0, 1.0); }`, { a: picture, s: step1, first: { value: 0 } });
  const upPass = pass(`varying vec2 v; uniform sampler2D a, b; uniform vec2 s; vec3 g(float x, float y) { return texture2D(a, v + vec2(x, y) * s).rgb; }
    void main() { gl_FragColor = vec4(texture2D(b, v).rgb + 0.85 * (g(-2., 0.) + g(2., 0.) + g(0., 2.) + g(0., -2.) + 2. * (g(-1., 1.) + g(1., 1.) + g(1., -1.) + g(-1., -1.))) / 12.0, 1.0); }`, { a: picture, b: other, s: step1 });
  const last = pass(`varying vec2 v; uniform sampler2D a, b; uniform float time, clean, fade, shade, dir; float h(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    void main() { vec2 c = v - 0.5; float edge = dot(c, c); vec2 split = c * edge * 0.004 * (1.0 - clean);
      vec3 color = vec3(texture2D(a, v + split).r, texture2D(a, v).g, texture2D(a, v - split).b) + texture2D(b, v).rgb * 0.13;
      float x = dir > 0.0 ? v.x : 1.0 - v.x; color *= 1.0 - shade * smoothstep(0.72, 0.0, x) * smoothstep(1.1, 0.1, v.y) * 0.62; color *= 1.0 - edge * 0.7 * (1.0 - clean);
      color *= 1.0 + clean * 0.45; color = (color * (2.51 * color + 0.03)) / (color * (2.43 * color + 0.59) + 0.14); color = pow(clamp(color, 0.0, 1.0), vec3(1.0 / 2.2)); color += (h(v * 917.0 + time) - 0.5) * 0.018 * (1.0 - clean); gl_FragColor = vec4(color * fade, 1.0); }`,
    { a: { value: null }, b: other, time: u.uTime, clean: { value: 0 }, fade: { value: 0 }, shade: { value: 1 }, dir: { value: side } });
  function draw2d(material, target) { sheet.material = material; renderer.setRenderTarget(target); renderer.render(flatScene, flatCamera); }

  let width = 0, height = 0, quality = Math.min(devicePixelRatio, 1.35), film = null, glow = [], glowUp = [];
  function resize() {
    width = innerWidth; height = innerHeight; renderer.setPixelRatio(quality); renderer.setSize(width, height, false);
    const w = canvas.width, h = canvas.height, soft = () => ({ type: THREE.HalfFloatType, depthBuffer: false });
    [film, ...glow, ...glowUp].forEach(target => target && target.dispose());
    film = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: 4 });
    glow = [4, 8, 16, 32].map(k => new THREE.WebGLRenderTarget(Math.max(2, w / k | 0), Math.max(2, h / k | 0), soft())); glowUp = [4, 8, 16].map(k => new THREE.WebGLRenderTarget(Math.max(2, w / k | 0), Math.max(2, h / k | 0), soft()));
    u.uScreen.value.set(w, h); dustPaint.uniforms.uPixels.value = h * 1.6;
  }
  resize(); addEventListener('resize', resize);
  // a slow computer gets a lighter picture, by itself
  let slow = 0, frames = 0, drawn = 0;
  function watchSpeed(pause) {
    if (++frames < 25) return;
    slow = slow * 0.92 + pause * 0.08;
    if (++drawn < 45 || slow < 0.0225 || quality <= 0.65) return;
    quality = Math.max(0.65, quality * 0.82); resize(); drawn = 0; slow = 0.016;
  }

  // ---------- The mouse: the petals feel it, and come back to life ----------
  const mouse = { x: 0, y: 0, last: -99 }, touch = new Vector3(0.4, 0.3, 0.8), wish = new Vector3(), ray = new Vector3(), local = new Vector3(), turnBack = new Matrix3(), front = new Vector3(), before2 = new Vector2();
  addEventListener('pointermove', event => { mouse.x = event.clientX / innerWidth * 2 - 1; mouse.y = 1 - event.clientY / innerHeight * 2; mouse.last = performance.now() / 1000; });
  let won = 0, hit = 0;
  function feel(p, now, pause) {
    front.set(0, 0, 1).applyMatrix3(u.uTurn.value);
    if (now - mouse.last < 3.5) {
      ray.set(mouse.x, mouse.y, 0.5).unproject(camera).sub(camera.position).normalize();
      const garden1 = p > 4.4, d = garden1 ? (0.5 - camera.position.z) / ray.z : (0.34 - camera.position.dot(front)) / (ray.dot(front) || -1);
      wish.copy(camera.position).addScaledVector(ray, clamp(d, 0.5, 12));
    } else { const t = now * 0.55; wish.set(Math.cos(t) * (0.55 + 0.4 * Math.sin(t * 0.7)), Math.sin(t * 1.25) * 0.75, 0.42).applyMatrix3(u.uTurn.value); }
    if (newest && newest.born > 0 && p > 4.5) { newest.lit = newest.lit || now; const h = heads[garden.indexOf(newest)]; if (now - newest.lit < 4.5) wish.set(h.x + Math.sin(now * 3) * 0.3, h.y + Math.cos(now * 3) * 0.3, h.z + 0.6); }
    touch.lerp(wish, 1 - Math.exp(-pause * 8)); u.uTouch.value.copy(touch).addScaledVector(front, 0.12);
    u.uTouchPower.value = (1 - smooth(1.35, 1.7, p) * 0.75) * (1 - smooth(3.2, 3.5, p)) + smooth(4.5, 4.9, p) * 0.7;
    local.copy(touch).applyMatrix3(turnBack.copy(u.uTurn.value).transpose());
    const speed = Math.min(1, Math.hypot(local.x - before2.x, local.y - before2.y) / Math.max(0.001, pause) * 0.35); before2.set(local.x, local.y);
    // in the rain, the drops touch the petals too
    const rainy = rainPaint.uniforms.uRain.value; hit -= pause;
    if (rainy > 0.4 && hit < 0) { hit = 0.12; petals[Math.floor(random() * PETALS)].speed += 5 + random() * 4; }
    const all = Math.max(smooth(1.75, 2.75, p), won ? smooth(0, 4, now - won) : 0);
    let sum = 0;
    petals.forEach((one, i) => {
      const dx = one.x - local.x, dy = one.y - local.y, d = Math.hypot(dx, dy), near = Math.max(0, 1 - d / 0.55);
      if (p < 1.6 && near > 0) one.life = Math.min(1, one.life + near * pause * (now - mouse.last < 3.5 ? 2.4 : 0.6));
      const full = clamp(all * 1.7 - one.r * 0.7); // the life starts in the heart and goes to the outside
      one.speed += (near * near * (0.5 + speed * 1.6) * (p < 3.4 ? 1 : 0) - one.push) * 60 * pause; one.speed *= Math.exp(-pause * 5); one.push = clamp(one.push + one.speed * pause, -0.8, 1.6);
      const life = Math.max(one.life, full); state.setXY(i, life, one.push); if (life > 0.5) sum++;
    });
    state.needsUpdate = true;
    dewPetal.forEach((k, i) => dewState.setXY(i, state.getX(k), state.getY(k))); dewState.needsUpdate = true;
    const part = Math.round(sum / PETALS * 100); if (part >= 65 && !won && p < 1) won = now;
    plantPaint.uniforms.uAlive.value = Math.max(all, part / 100);
    return part;
  }

  const turnQ = new Quaternion(), turnE = new Euler(), corner = new Vector3(), right = new Vector3(), downWay = new Vector3(), look = new Vector3(), m4 = new THREE.Matrix4();
  let before = 0, began = 0, leanX = 0, leanY = 0;
  return {
    setFlowers,
    // phone: the screen of the phone. box: the place of the code. Both in pixels
    draw(p, time, phone, box) {
      const pause = Math.min(0.1, Math.max(0, time - before)), now = performance.now() / 1000; before = time; began += pause; watchSpeed(pause); if (calm) time = 20;
      const narrow = width < 900, come = 1 - Math.pow(1 - clamp(began / 2.8), 3);
      leanX += (mouse.x - leanX) * 0.04; leanY += (mouse.y - leanY) * 0.04;
      u.uTime.value = time;
      const inGarden = smooth(4.15, 4.6, p), far = mix(value('far', p) * (narrow ? 1.5 : Math.max(1, 1.5 / (width / height))) + (1 - come) * 2.5, narrow ? 8.4 : 6.1 * Math.max(1, 1.65 / (width / height)), inGarden);
      camera.position.set(leanX * 0.18, leanY * 0.12, far); camera.lookAt(0, 0, 0); camera.aspect = width / height;
      const shiftX = narrow ? 0 : value('right', p) * side * (1 - inGarden), shiftY = mix(value('low', p) + (narrow ? -0.12 : 0), narrow ? -0.05 : 0.0, inGarden);
      camera.setViewOffset(width, height, -shiftX * width, -shiftY * height, width, height); camera.updateProjectionMatrix(); camera.updateMatrixWorld();
      turnE.set(-value('turnX', p) + leanY * 0.12 + (calm ? 0 : Math.sin(time * 0.5) * 0.03), (value('turnY', p) + (calm ? 0 : Math.sin(time * 0.33) * 0.06)) * side + leanX * 0.16, time * 0.03 * (calm ? 0 : 1), 'YXZ');
      u.uTurn.value.setFromMatrix4(m4.makeRotationFromQuaternion(turnQ.setFromEuler(turnE)));

      const alive1 = u.uOpen; alive1.value = value('open', p) + (calm ? 0 : Math.sin(time * 0.8) * 0.012);
      u.uKey.value.copy(value('key', p)).multiplyScalar(value('keyPower', p)); u.uBack.value.copy(value('back', p)).multiplyScalar(value('backPower', p)); u.uSky.value.copy(value('middle', p));
      u.uKeyDir.value.set(-0.55 * side, 0.62, 0.66).normalize(); u.uBackDir.value.set(0.6 * side, 0.35, -0.75).normalize();
      u.uDeep.value.copy(value('deep', p)); u.uTip.value.copy(value('tip', p));
      wall.uniforms.uMiddle.value.copy(value('middle', p)); wall.uniforms.uEdge.value.copy(value('edge', p)); wall.uniforms.uSpot.value.set(0.5 + shiftX, 0.5 - clamp(shiftY, -0.2, 0.3)); wall.uniforms.uWide.value = width / height;
      dotPaint.uniforms.uShow.value = value('stars', p); dustPaint.uniforms.uShow.value = value('stars', p) * (1 - smooth(1.5, 1.9, p) + smooth(2.5, 2.9, p));
      u.uWet.value = smooth(1.7, 2.5, p); rainPaint.uniforms.uRain.value = smooth(1.45, 1.85, p) * (1 - smooth(2.3, 2.7, p)); rain.visible = rainPaint.uniforms.uRain.value > 0.01;
      u.uBare.value = smooth(3.3, 3.8, p); flower.visible = greens.visible = dew.visible = p < 4.1; dew.visible = dew.visible && u.uWet.value > 0;
      flyers.material.uniforms.uFly.value = smooth(2.6, 3, p) * (1 - smooth(3.4, 3.7, p)) + smooth(4.6, 5, p) * 1.25; flyers.visible = flyers.material.uniforms.uFly.value > 0.01;
      if (phone) u.uPhone.value.set((phone.x + phone.w / 2) / width, 1 - (phone.y + phone.h / 2) / height, phone.w / 2 / width, phone.h / 2 / height); else u.uPhone.value.set(-9, -9, 0, 0);
      xray.visible = !!phone; u.uLine.value = Math.sin(time * 1.3) * 1.5;
      const part = feel(p, now, pause), labels = growGarden(p, time);

      const code5 = smooth(3.52, 3.97, p) * (1 - smooth(4.04, 4.5, p)); flyPaint.uniforms.uStorm.value = smooth(3.15, 3.7, p) * (1 - smooth(4.3, 4.9, p)); flyPaint.uniforms.uCode.value = code5; flying.visible = p > 3.15 && p < 4.9;
      if (flying.visible) {
        camera.getWorldDirection(look);
        const put = (x, y, into) => { into.set(x / width * 2 - 1, 1 - y / height * 2, 0.5).unproject(camera).sub(camera.position).normalize(); return into.multiplyScalar(4.4 / into.dot(look)).add(camera.position); };
        put(box.x - box.size / 2, box.y - box.size / 2, corner); put(box.x + box.size / 2, box.y - box.size / 2, right).sub(corner); put(box.x - box.size / 2, box.y + box.size / 2, downWay).sub(corner);
        const f = flyPaint.uniforms; f.uCorner.value.copy(corner); f.uRight.value.copy(right); f.uDown.value.copy(downWay); f.uCell.value = right.length() / n;
      }

      renderer.setRenderTarget(film); renderer.clear(); renderer.render(scene, camera);
      picture.value = film.texture; step1.value.set(1 / film.width, 1 / film.height); down.uniforms.first.value = 1;
      glow.forEach(target => { draw2d(down, target); picture.value = target.texture; step1.value.set(1 / target.width, 1 / target.height); down.uniforms.first.value = 0; });
      for (let i = glow.length - 2; i >= 0; i--) { const low = i === glow.length - 2 ? glow[i + 1] : glowUp[i + 1]; picture.value = low.texture; other.value = glow[i].texture; step1.value.set(1 / low.width, 1 / low.height); draw2d(upPass, glowUp[i]); }
      other.value = glowUp[0].texture; last.uniforms.a.value = film.texture; last.uniforms.clean.value = smooth(3.4, 3.9, p) * (1 - smooth(4.2, 4.6, p)); last.uniforms.shade.value = 1 - smooth(3.2, 3.7, p) + smooth(4.3, 4.8, p) * 0.8; last.uniforms.fade.value = calm ? 1 : clamp(began / 1.4);
      draw2d(last, null);
      return { code: code5, light: smooth(3.35, 3.7, p) * (1 - smooth(4.2, 4.5, p)), life: part, names: labels };
    }
  };
}
