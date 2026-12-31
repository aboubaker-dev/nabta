// The living flower of the app, drawn with Three.js. It shows how your plant feels:
// many dry petals when the plant is sick, and all its colors when it is healthy.
//   const flower = startFlower(canvas, { mood: 'thirsty', life: 0.4 });
//   flower.set({ life: 1 });   it changes softly
//   flower.water();            drops fall on it
const moods = {
  //           the light behind  around     key light  from behind  petals: root, tip
  thirsty:    ['#8a3d1c', '#170806', '#ffd9b0', '#ff8a3a', '#b80a4a', '#ff5d92'],
  pest:       ['#5a2f96', '#0d061f', '#e6d4ff', '#a66bff', '#7a1bb0', '#e08bff'],
  soil_issue: ['#7d5a1c', '#150f04', '#ffe6b8', '#ffb43a', '#c23a08', '#ffa24a'],
  healthy:    ['#17734d', '#03160f', '#fff0d2', '#ffd27a', '#d81a52', '#ff7a9c'],
  xray:       ['#0f3a78', '#01040f', '#a9c6ff', '#3a7bff', '#8a0f6a', '#d46cff']
};

function startFlower(canvas, first = {}) {
  const { Color, Vector2, Vector3, Matrix3, Matrix4, Euler } = THREE;
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true }); } catch (error) {
    // no 3D on this phone: a photo takes its place
    const photo = new Image(); photo.src = 'img/dahlia.jpg'; photo.alt = ''; photo.className = canvas.className + ' no-3d'; canvas.replaceWith(photo);
    return { set() {}, jump() {}, water() {}, pause() {} };
  }
  renderer.autoClear = false;
  renderer.outputColorSpace = 'srgb-linear'; // film() makes the colors
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const mix = (a, b, t) => a + (b - a) * t, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
  let seed = 9;
  const random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

  // what the flower looks like now, and what it must become
  const usual = { mood: 'healthy', life: 1, open: 1, size: 1.05, x: 0, y: 0, turnX: 0.3, turnY: -0.35, xray: 0 };
  const goal = { ...usual, ...first }, now = { ...goal }, colorsOf = mood => moods[mood].map(one => new Color(one)), colors = colorsOf(goal.mood);
  let colorGoal = colorsOf(goal.mood), glassFrame = null;

  const points = new Uint8Array(64 * 64 * 4).map(() => random() * 255), noiseMap = new THREE.DataTexture(points, 64, 64);
  noiseMap.wrapS = noiseMap.wrapT = THREE.RepeatWrapping; noiseMap.minFilter = noiseMap.magFilter = THREE.LinearFilter; noiseMap.needsUpdate = true;
  const u = {
    uTime: { value: 0 }, uNoise: { value: noiseMap }, uKey: { value: new Color() }, uBack: { value: new Color() }, uSky: { value: new Color() }, uDeep: { value: new Color() }, uTip: { value: new Color() },
    uKeyDir: { value: new Vector3(-0.55, 0.62, 0.66).normalize() }, uBackDir: { value: new Vector3(0.6, 0.35, -0.75).normalize() }, uOpen: { value: 1 }, uTurn: { value: new Matrix3() }, uPhoneOn: { value: 0 }, uAlive: { value: 1 }, uRain: { value: 0 }, uLine: { value: 0 }
  };
  const common = `
    uniform sampler2D uNoise; uniform float uTime, uOpen, uPhoneOn, uAlive, uRain, uLine; uniform vec3 uKey, uKeyDir, uBack, uBackDir, uSky, uDeep, uTip; uniform mat3 uTurn;
    float noise(vec2 p) { vec2 i = floor(p), f = fract(p); return texture2D(uNoise, (i + f * f * (3.0 - 2.0 * f) + 0.5) / 64.0).r; }`;
  const fragmentOnly = `
    vec3 film(vec3 c) { c = (c * (2.51 * c + 0.03)) / (c * (2.43 * c + 0.59) + 0.14); return pow(clamp(c, 0.0, 1.0), vec3(0.4545)); }
    bool inPhone() { return uPhoneOn > 0.5; }`;

  // One petal. x: from one edge to the other (-1 to 1). y: from the root (0) to the tip (1). r: 0 in the heart, 1 outside
  const petalForm = `
    vec3 petal(float x, float y, float angle, float r, float rnd, float open, float life, float push) {
      float dry = 1.0 - life;
      float long1 = mix(0.3, 1.3, pow(r, 0.72)) * mix(0.8, 1.0, life) * (0.94 + rnd * 0.12);
      float wide = long1 * mix(0.33, 0.27, r) * pow(max(0.0, sin(3.14159 * pow(y * 0.95 + 0.025, 1.28))), 0.62) * mix(0.62, 1.0, life);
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
      float key = max(0.0, dot(n, uKeyDir) * 0.62 + 0.38), through = max(0.0, dot(-n, uKeyDir)) * 0.55 + max(0.0, dot(eye, uBackDir)) * 0.6 + max(0.0, dot(-n, uBackDir)) * 0.4;
      vec3 h = normalize(uKeyDir - eye);
      vec3 color = base * uKey * key * key * 0.98 + base * uSky * (0.2 + 0.14 * n.y);
      color += base * 1.15 * uBack * through * thin * 0.4;
      color += uKey * pow(max(0.0, dot(n, h)), 34.0) * 0.1;
      float edge = 1.0 - max(0.0, dot(n, -eye)); edge *= edge * edge;
      color += mix(base, uBack, 0.4) * uBack * edge * 0.26;
      return color * ao;
    }`;
  const paint = (vertexShader, fragmentShader, more = {}) => new THREE.ShaderMaterial({ ...more, uniforms: { ...u, ...(more.uniforms || {}) }, vertexShader: common + petalForm + vertexShader, fragmentShader: common + fragmentOnly + light + (more.transparent ? fragmentShader : fragmentShader.replace('void main()', 'void body()') + ' void main() { body(); gl_FragColor.rgb = film(gl_FragColor.rgb); }'), side: THREE.DoubleSide });
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(34, 1, 0.05, 80);
  const add = (shape, material, order = 0) => { const mesh = new THREE.Mesh(shape, material); mesh.frustumCulled = false; mesh.renderOrder = order; scene.add(mesh); return mesh; };

  // ---------- Behind the flower: a soft color, and lights out of focus ----------
  const wall = paint('varying vec2 v; void main() { v = uv; gl_Position = vec4(position.xy, 1.0, 1.0); }', `
    varying vec2 v; uniform vec3 uMiddle, uEdge; uniform vec2 uSpot; uniform float uWide;
    void main() { vec2 d = (v - uSpot) * vec2(uWide, 1.0) / max(uWide, 0.55); float cloud = noise(v * vec2(uWide, 1.0) * 3.0 + uTime * 0.03);
      gl_FragColor = vec4(mix(uMiddle, uEdge, smoothstep(0.0, 1.15, length(d) + (cloud - 0.5) * 0.25)), 1.0); }`,
  { depthWrite: false, uniforms: { uMiddle: { value: colors[0] }, uEdge: { value: colors[1] }, uSpot: { value: new Vector2(0.5, 0.5) }, uWide: { value: 1 } } });
  add(new THREE.PlaneGeometry(2, 2), wall, 1);
  const dots = new THREE.InstancedBufferGeometry(), DOTS = 16;
  dots.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0]), 3)); dots.setIndex([0, 1, 2, 1, 3, 2]);
  dots.setAttribute('seed', new THREE.InstancedBufferAttribute(new Float32Array(DOTS * 4).map(random), 4)); dots.instanceCount = DOTS;
  const lights = add(dots, paint('attribute vec4 seed; varying vec2 v; varying float vA; uniform float uWide; void main() { v = position.xy; vec2 at = vec2(seed.x * 2.4 - 1.2 + sin(uTime * 0.12 + seed.w * 9.0) * 0.06, fract(seed.y + uTime * 0.008 * (0.5 + seed.z)) * 2.4 - 1.2); float s = mix(0.012, 0.075, seed.z * seed.z); vA = mix(0.6, 0.2, seed.z) * (0.55 + 0.45 * sin(uTime * 0.6 + seed.w * 20.0)); gl_Position = vec4(at + position.xy * s / vec2(uWide, 1.0), 0.999, 1.0); }',
    'varying vec2 v; varying float vA; void main() { float d = length(v), k = smoothstep(1.0, 0.9, d) * (0.62 + 0.38 * smoothstep(0.55, 0.95, d)); gl_FragColor = vec4(uBack * k * vA * 0.45, 1.0); }',
    { depthWrite: false, transparent: true, blending: THREE.AdditiveBlending, uniforms: { uWide: wall.uniforms.uWide } }), 2);

  // ---------- The petals ----------
  const PETALS = 130, petalShape = (columns, rows) => { const s = new THREE.InstancedBufferGeometry(), place = [], index = []; for (let j = 0; j <= rows; j++) for (let i = 0; i <= columns; i++) place.push(i / columns * 2 - 1, j / rows, 0); for (let j = 0; j < rows; j++) for (let i = 0; i < columns; i++) { const k = j * (columns + 1) + i; index.push(k, k + 1, k + columns + 1, k + 1, k + columns + 2, k + columns + 1); } s.setAttribute('position', new THREE.BufferAttribute(new Float32Array(place), 3)); s.setIndex(index); return s; };
  const petals = Array.from({ length: PETALS }, (nothing, i) => { const r = Math.pow((i + 0.5) / PETALS, 0.62), rnd = random(); return { angle: i * 2.39996, r, rnd, last: r * 0.62 + rnd * 0.38, push: 0, speed: 0 }; });
  const big = petalShape(6, 10), info = new Float32Array(PETALS * 3), state = new THREE.InstancedBufferAttribute(new Float32Array(PETALS * 2), 2);
  petals.forEach((one, i) => info.set([one.angle, one.r, one.rnd], i * 3));
  big.setAttribute('info', new THREE.InstancedBufferAttribute(info, 3)); big.setAttribute('state', state); big.instanceCount = PETALS;
  const petalVertex = `
    attribute vec3 info; attribute vec2 state; varying vec3 vWorld, vN; varying vec2 vAt; varying float vR, vRnd, vLife;
    void main() {
      float x = position.x, y = position.y, e = 0.02; vAt = vec2(x, y); vR = info.y; vRnd = info.z; vLife = state.x;
      vec3 a = petal(x, y, info.x, info.y, info.z, uOpen, state.x, state.y), b = petal(x + e, y, info.x, info.y, info.z, uOpen, state.x, state.y), c = petal(x, y + e, info.x, info.y, info.z, uOpen, state.x, state.y);
      vWorld = uTurn * a; vN = uTurn * normalize(cross(b - a, c - a) + vec3(0.0, 0.0, 1e-7)); gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
    }`;
  const petalColor = `
      // thin lines from the root to the tip
      float lines = noise(vec2(vAt.x * 13.0 / (0.35 + vAt.y * 0.65), vAt.y * 2.2 + vRnd * 9.0)) * 0.6 + 0.2 + 0.2 * sin(vAt.x * 40.0 + vRnd * 20.0);
      float up1 = smoothstep(0.02, 0.95, vAt.y);
      vec3 fresh = mix(deep * 0.55, deep, smoothstep(0.0, 0.4, vAt.y)); fresh = mix(fresh, tip, pow(up1, 2.2) * (0.32 + 0.42 * vR));
      fresh = mix(fresh, tip * 1.1, smoothstep(0.7, 1.0, abs(vAt.x)) * 0.26); fresh *= 0.84 + lines * 0.32; fresh = mix(fresh, deep * vec3(1.1, 0.7, 0.5), smoothstep(0.2, 0.0, vR) * 0.55);`;
  const solid = add(big, paint(petalVertex, `
    varying vec3 vWorld, vN; varying vec2 vAt; varying float vR, vRnd, vLife;
    void main() {
      vec3 eye = normalize(vWorld - cameraPosition), n = normalize(vN); if (dot(n, eye) > 0.0) n = -n;
      vec3 deep = uDeep, tip = uTip; ${petalColor}
      vec3 old = mix(vec3(0.16, 0.07, 0.035), vec3(0.5, 0.3, 0.15), smoothstep(0.1, 0.9, vAt.y) * (0.5 + lines * 0.7)); old = mix(old, vec3(0.09, 0.035, 0.02), smoothstep(0.75, 1.0, vAt.y + abs(vAt.x) * 0.25 + (lines - 0.5) * 0.3));
      float mask = smoothstep(0.0, 1.0, vLife * 1.6 - vAt.y * 0.6); vec3 base = mix(old, fresh, mask);
      n = normalize(n + (lines - 0.5) * 0.35 * normalize(cross(n, uKeyDir)));
      float ao = mix(0.07, 1.0, smoothstep(0.08, 0.86, vAt.y + (1.0 - vR) * 0.1)) * mix(0.8, 1.0, vR);
      gl_FragColor = vec4(shine(base, n, eye, ao, mix(0.12, 1.0, mask)), 1.0);
    }`));
  // the same petals like glass: an x-ray photo
  const xray = add(big, paint(petalVertex, `
    varying vec3 vWorld, vN; varying vec2 vAt; varying float vR, vRnd, vLife;
    void main() {
      vec3 eye = normalize(vWorld - cameraPosition); float f = pow(1.0 - abs(dot(normalize(vN), eye)), 1.7);
      float vein = pow(0.5 + 0.5 * cos(vAt.x * 26.0 / (0.4 + vAt.y * 0.6)), 7.0) * 0.5 + smoothstep(0.09, 0.0, abs(vAt.x)) * 0.8 + smoothstep(0.9, 1.0, abs(vAt.x)) * 0.7;
      float near = exp(-abs(vWorld.y - uLine) * 5.0); vec3 tint = mix(vec3(0.42, 0.78, 1.0), vec3(1.0, 0.42, 0.14), smoothstep(0.62, 0.4, noise(vec2(vRnd * 40.0, vR * 9.0)) * 0.95));
      gl_FragColor = vec4(tint * (0.012 + f * 0.1 + vein * 0.038) * (1.0 + near * 1.8), 1.0);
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
  add(plant, paint('attribute vec3 at; varying vec3 vWorld, vN; varying vec2 vAt; varying float vKind; void main() { vAt = at.xy; vKind = at.z; vec3 p = position; p.z -= (1.0 - uAlive) * at.z * at.y * at.y * 0.5; p.x += sin(uTime * 0.8 + p.z * 2.0) * 0.012 * at.y; vWorld = uTurn * p; vN = uTurn * normal; gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0); }', green));

  // ---------- Water ----------
  const ball = new THREE.SphereGeometry(1, 10, 7), RAIN = 34, rainShape = new THREE.InstancedBufferGeometry();
  const glass = `
    vec3 drop(vec3 n, vec3 eye, vec3 behind) {
      float f = pow(1.0 - max(0.0, dot(n, -eye)), 2.6); vec3 h = normalize(uKeyDir - eye);
      vec3 color = behind * mix(1.35, 0.4, clamp(dot(n, uKeyDir) * 0.5 + 0.5, 0.0, 1.0)); // the light goes through and comes out on the other side
      return color + uKey * pow(max(0.0, dot(n, h)), 160.0) * 5.0 + uBack * pow(max(0.0, dot(-reflect(eye, n), -uBackDir)), 8.0) * 0.35 + (uKey * 0.4 + uSky) * f * 0.55;
    }`;
  rainShape.setAttribute('position', ball.attributes.position); rainShape.setIndex(ball.index);
  rainShape.setAttribute('seed', new THREE.InstancedBufferAttribute(new Float32Array(RAIN * 4).map(random), 4)); rainShape.instanceCount = RAIN;
  const rain = add(rainShape, paint(`attribute vec4 seed; varying vec3 vN, vWorld; void main() {
      float t = fract(seed.y + uTime * (0.5 + seed.z * 0.3)), s = mix(0.02, 0.06, seed.w * seed.w) * smoothstep(seed.x * 0.6, seed.x * 0.6 + 0.4, uRain);
      vec3 p = position; float tail = max(0.0, p.y); p.xz *= 1.0 - tail * 0.55; p.y *= 1.0 + tail * 1.3; vN = normalize(position + vec3(0.0, 0.2, 0.0));
      vWorld = vec3((seed.x - 0.5) * 2.9, 3.0 - t * t * 6.0, (seed.z - 0.4) * 2.4) + p * s; gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0); }`,
    glass + 'varying vec3 vN, vWorld; void main() { vec3 eye = normalize(vWorld - cameraPosition); gl_FragColor = vec4(drop(normalize(vN), eye, uSky * 0.9 + vec3(0.06, 0.16, 0.18)), 1.0); }'));

  // ---------- Size, and the quality that this phone can draw ----------
  let width = 0, height = 0, quality = Math.min(devicePixelRatio, 1.75), times = [], waiting = 15;
  function resize() { width = canvas.clientWidth || 1; height = canvas.clientHeight || 1; renderer.setPixelRatio(quality); renderer.setSize(width, height, false); }
  function watchSpeed(pause) {
    if (waiting-- > 0 || quality <= 0.8) return;
    times.push(pause); if (times.length < 30) return;
    const middle = times.sort((a, b) => a - b)[17]; times = [];
    if (middle > 0.021) { quality = Math.max(0.8, quality * 0.78); waiting = 15; resize(); }
  }
  new ResizeObserver(resize).observe(canvas); resize();

  const turn = new Euler(), m4 = new Matrix4(); let before = 0, wet = 0, hit = 0, stopped = false, asked = 0;
  function draw(ms) {
    asked = 0;
    if (!canvas.clientWidth) return ask(); // hidden: nothing to draw
    const time = ms / 1000, pause = Math.min(0.1, Math.max(0, time - before)), soft = calm ? 1 : 1 - Math.exp(-pause * 3.2); before = time; watchSpeed(pause);
    for (const key of ['life', 'open', 'size', 'x', 'y', 'turnX', 'turnY', 'xray']) now[key] += (goal[key] - now[key]) * soft;
    colors.forEach((one, i) => one.lerp(colorGoal[i], soft));
    u.uTime.value = calm ? 20 : time; u.uKey.value.copy(colors[2]).multiplyScalar(1.35); u.uBack.value.copy(colors[3]).multiplyScalar(1.25); u.uSky.value.copy(colors[0]); u.uDeep.value.copy(colors[4]); u.uTip.value.copy(colors[5]);
    u.uOpen.value = now.open * mix(0.82, 1.04, clamp(now.life)) + (calm ? 0 : Math.sin(time * 0.8) * 0.014); u.uAlive.value = clamp(now.life * 1.15 - 0.1);

    wet = Math.max(0, wet - pause); u.uRain.value = Math.min(1, wet * 1.6); rain.visible = wet > 0; hit -= pause;
    if (wet > 0.3 && hit < 0) { hit = 0.08; petals[Math.floor(random() * PETALS)].speed += 7 + random() * 5; }
    petals.forEach((one, i) => {
      one.speed -= one.push * 60 * pause; one.speed *= Math.exp(-pause * 5); one.push = clamp(one.push + one.speed * pause, -0.8, 1.6);
      state.setXY(i, smooth(one.last - 0.12, one.last + 0.12, now.life * 1.3 - 0.15), one.push); // the outside petals dry first
    });
    state.needsUpdate = true;

    const wide = width / height, room = Math.min(width, height * 0.8) / height; // size 1: the flower is as wide as the screen
    camera.aspect = wide; camera.position.set(0, 0, 1.22 / (0.3057 * room * now.size)); camera.lookAt(0, 0, 0);
    camera.setViewOffset(width, height, -now.x * width, -now.y * height, width, height); camera.updateProjectionMatrix(); camera.updateMatrixWorld();
    wall.uniforms.uWide.value = wide; wall.uniforms.uSpot.value.set(0.5 + now.x, 0.5 - now.y);
    turn.set(-now.turnX + (calm ? 0 : Math.sin(time * 0.5) * 0.04), now.turnY + (calm ? 0 : Math.sin(time * 0.33) * 0.08), calm ? 0 : time * 0.03, 'YXZ'); u.uTurn.value.setFromMatrix4(m4.makeRotationFromEuler(turn)); u.uLine.value = Math.sin(time * 1.3) * 1.3;

    renderer.setScissorTest(false); renderer.clear(); const all = now.xray > 0.5; solid.visible = !all; xray.visible = all; u.uPhoneOn.value = all ? 1 : 0; renderer.render(scene, camera);
    if (glassFrame && !all) { // the x-ray only inside the frame of the scan
      const box = glassFrame.getBoundingClientRect(), mine = canvas.getBoundingClientRect();
      solid.visible = lights.visible = false; xray.visible = true; u.uPhoneOn.value = 1; renderer.setScissor(box.left - mine.left, mine.bottom - box.bottom, box.width, box.height); renderer.setScissorTest(true); renderer.clear(); renderer.render(scene, camera); lights.visible = true;
    }
    ask();
  }
  function ask() { if (!stopped && !asked && !document.hidden) asked = requestAnimationFrame(draw); }
  document.addEventListener('visibilitychange', ask);
  ask();

  return {
    set(more) { if (more.mood) colorGoal = colorsOf(more.mood); Object.assign(goal, more); if ('frame' in more) glassFrame = more.frame; },
    // without waiting, between two plants: part goes from 0 (a) to 1 (b)
    jump(a, b, part) {
      const one = colorsOf(a.mood), two = colorsOf(b.mood); colorGoal = one.map((color, i) => color.lerp(two[i], part)); colors.forEach((color, i) => color.copy(colorGoal[i]));
      for (const key of ['life', 'turnY', 'size']) goal[key] = now[key] = mix(a[key], b[key], part);
    },
    water() { wet = 1.9; },
    pause(yes) { stopped = yes; ask(); }
  };
}
