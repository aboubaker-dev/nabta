// The living field of the computer page, drawn with Three.js.
// field.draw(p): p goes from 0 to 5, one number for each part of the page.
function startField(canvas, code, word) {
  const { Color, Vector2, Vector3, Vector4 } = THREE;
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, powerPreference: 'high-performance' }); } catch (error) { return null; }
  renderer.autoClear = false;
  renderer.outputColorSpace = 'srgb-linear'; // the last pass does the colors itself

  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const side = document.documentElement.dir === 'rtl' ? -1 : 1;
  const mix = (a, b, t) => a + (b - a) * t;
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
  let seed = 11;
  const random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

  // ---------- What changes in each part ----------
  //            0 dry field    1 night scan   2 rain         3 flowers      4 code          5 garden
  const story = {
    top:       ['#6b3215',     '#020817',     '#1d3340',     '#0d5cc0',     '#fff3e6',   '#2b3f9a'],
    horizon:   ['#ee9a4c',     '#0f3550',     '#7f9da6',     '#f2a56c',     '#ffd9cb',   '#ffb09c'],
    sunColor:  ['#ffb765',     '#8fc4ff',     '#9fb8c0',     '#ffd9a0',     '#fff0dc',   '#ffe0cc'],
    sunPower:  [1.9,           0.6,           0.55,          1.75,          1.2,   1.5],
    sunSize:   [1,             0.5,           0,             1,             0.25,   1],
    sunHeight: [0.11,          0.3,           0.4,           0.13,          0.24,   0.1],
    sunSide:   [0.5,           -0.16,         0.2,           0.42,          0.4,   -0.3],
    ambient:   [0.5,           0.2,           0.62,          0.62,          1.1,   0.62],
    haze:      [0.02,          0.02,          0.032,         0.0045,        0.018,   0.008],
    light:     [0.9,           1,             1,             0.9,           1.22,   0.95],
    stars:     [0,             1,             0,             0,             0,   0.25],
    clouds:    [0.35,          0.1,           1,             0.55,          0.15,   0.45],
    wind:      [0.75,          0.35,          1.5,           0.6,           0.8,   0.4],
    camera:    [[0, 1.3, 8.6], [1.1 * side, 1.25, 3.2], [0, 2.3, -2], [-1.2 * side, 1.62, -7], [0, 1.9, -11],   [0, 1.75, -11]],
    look:      [[0, 2.05, 0],  [0.6 * side, 1.15, -6],  [0, 1.5, -14], [0.6 * side, 1.2, -15], [0, 4.9, -24],   [0, 1.32, -20]]
  };
  function value(name, p) {
    const list = story[name], i = Math.min(4, Math.floor(p)), t = smooth(0.1, 0.9, p - i), a = list[i], b = list[i + 1];
    if (typeof a === 'string') return new Color(a).lerp(new Color(b), t);
    if (Array.isArray(a)) return a.map((number, k) => mix(number, b[k], t));
    return mix(a, b, t);
  }

  // ---------- The map of life: where the mouse has passed, the field is alive ----------
  const AREA = 64, CELLS = 192, life = new Float32Array(CELLS * CELLS);
  const lifeMap = new THREE.DataTexture(life, CELLS, CELLS, THREE.RedFormat, THREE.FloatType);
  lifeMap.minFilter = lifeMap.magFilter = THREE.LinearFilter;
  lifeMap.needsUpdate = true;
  const canFilter = renderer.extensions.has('OES_texture_float_linear');
  if (!canFilter) lifeMap.minFilter = lifeMap.magFilter = 1003;
  const cellOf = x => (x / AREA + 0.5) * CELLS;

  function giveLife(x, z, radius, power) {
    const r = radius / AREA * CELLS, cx = cellOf(x), cz = cellOf(z);
    for (let j = Math.max(0, Math.floor(cz - r)); j < Math.min(CELLS, cz + r); j++) {
      for (let i = Math.max(0, Math.floor(cx - r)); i < Math.min(CELLS, cx + r); i++) {
        const d = Math.hypot(i + 0.5 - cx, j + 0.5 - cz) / r;
        if (d < 1) { const n = j * CELLS + i; life[n] = Math.min(1, life[n] + power * (1 - d * d)); }
      }
    }
    lifeMap.needsUpdate = true;
  }
  let won = 0; // when more than 55 out of 100 is alive, all the field wakes up
  // how much of the field in front of us is alive, out of 100
  function countLife() {
    let sum = 0, all = 0;
    for (let j = Math.floor(cellOf(-9)); j < cellOf(5); j++) for (let i = Math.floor(cellOf(-7)); i < cellOf(7); i++) { sum += life[j * CELLS + i] > 0.5 ? 1 : 0; all++; }
    const part = Math.round(sum / all * 100);
    if (part >= 55 && !won) won = performance.now() / 1000;
    return won ? Math.max(part, Math.round(mix(part, 100, smooth(0, 3, performance.now() / 1000 - won)))) : part;
  }

  // ---------- Shared by all the drawings ----------
  const u = {
    uTime: { value: 0 }, uWind: { value: 1 }, uLife: { value: lifeMap }, uWave: { value: -9 }, uScan: { value: 0 }, uRing: { value: 0 }, uRainy: { value: 0 }, uGarden: { value: 0 },
    uTop: { value: new Color() }, uHorizon: { value: new Color() }, uSunColor: { value: new Color() }, uSun: { value: new Vector3() }, uSunSize: { value: 1 },
    uAmbient: { value: 1 }, uHaze: { value: 0.02 }, uStars: { value: 0 }, uClouds: { value: 0 },
    uOrb: { value: new Vector3() }, uOrbPower: { value: 1 }, uPhone: { value: new Vector4(-9, -9, 0, 0) }, uScreen: { value: new Vector2(1, 1) },
    uFocus: { value: new Vector3() }
  };

  const common = `
    uniform float uTime, uWind, uWave, uScan, uRing, uRainy, uGarden, uSunSize, uAmbient, uHaze, uStars, uClouds, uOrbPower;
    uniform sampler2D uLife; uniform vec3 uTop, uHorizon, uSunColor, uSun, uOrb, uFocus; uniform vec4 uPhone; uniform vec2 uScreen;
    float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
    float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
      return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
    float cloud(vec2 p) { float s = 0.0, a = 0.5; for (int i = 0; i < 4; i++) { s += a * noise(p); p = p * 2.03 + 17.1; a *= 0.5; } return s; }
    // the ground: flat where the camera goes, hills on the sides, mountains far away
    float ground(vec2 p) {
      float sides = smoothstep(3.0, 16.0, abs(p.x));
      float far = smoothstep(34.0, 100.0, length(p - vec2(0.0, -8.0)));
      return sides * (sin(p.x * 0.13 + 1.0) * cos(p.y * 0.1) * 1.0 + 0.5) + sin(p.x * 0.5 + p.y * 0.4) * 0.06 + (far > 0.0 ? far * far * (cloud(p * 0.035 + 3.0) * 34.0 - 5.0) : 0.0);
    }
    // 0: dead, 1: alive. The mouse gives life, then the rain gives it to all the field
    float alive(vec2 p) {
      float hand = texture2D(uLife, p / ${AREA.toFixed(1)} + 0.5).r;
      float d = length(p - vec2(0.0, -6.0)) + (noise(p * 0.7) - 0.5) * 5.0;
      return max(hand, smoothstep(uWave, uWave - 5.0, d));
    }
    vec2 breeze(vec2 p) {
      float gust = noise(p * 0.13 + vec2(-uTime * 0.55, uTime * 0.22));
      float small = noise(p * 0.8 + vec2(uTime * 1.1, -uTime * 0.6)) - 0.5;
      return vec2(0.85, 0.3) * (gust * gust * 1.25 + small * 0.28) * uWind;
    }
    vec3 sky(vec3 d) {
      float h = max(d.y, 0.0), s = max(dot(d, uSun), 0.0);
      vec3 color = mix(uHorizon, uTop, pow(smoothstep(0.0, 0.5, h), 0.66));
      color += uSunColor * (pow(s, 9.0) * 0.1 + pow(s, 60.0) * 0.22) * min(1.0, uSunSize + 0.25);
      return color;
    }`;
  const light = `
    varying vec3 vWorld;
    vec3 finish(vec3 color, vec3 world, float life, float high) {
      vec3 toEye = world - cameraPosition; float far = length(toEye);
      // the little light that follows the mouse
      float d = length(world - uOrb);
      color += color * vec3(1.9, 2.6, 1.1) * uOrbPower / (0.35 + d * d * 1.6);
      // the wave of the scan, on the ground
      if (uScan < 0.01 && uPhone.z < 0.001) { float mist = 1.0 - exp(-far * uHaze - max(0.0, far - 26.0) * uHaze * 0.7); return mix(color, sky(toEye / far), clamp(mist, 0.0, 1.0)); }
      float r = length(world.xz - uFocus.xz);
      float ring = exp(-pow((r - uRing) * 1.5, 2.0)) + 0.22 * smoothstep(-7.0, 0.0, r - uRing) * step(r, uRing);
      vec3 sick = vec3(1.0, 0.34, 0.06), good = vec3(0.16, 1.0, 0.42);
      vec3 found = mix(sick, good, smoothstep(0.25, 0.75, max(life, noise(world.xz * 0.55 + 7.0) * 1.35 - 0.35)));
      color += found * ring * uScan * (0.04 + high * high * 0.36) * exp(-far * 0.05);
      // inside the phone: what Nabta sees
      vec2 at = abs(gl_FragCoord.xy / uScreen - uPhone.xy);
      if (at.x < uPhone.z && at.y < uPhone.w) {
        float lines = 0.5 + 0.5 * step(0.5, fract(world.y * 9.0 - uTime * 0.5));
        color = found * (0.02 + high * high * high * 1.7 * lines + ring * high * 0.8) * exp(-far * 0.075) + vec3(0.0, 0.014, 0.008);
        return color;
      }
      float fog = 1.0 - exp(-far * uHaze - max(0.0, far - 26.0) * uHaze * 0.7);
      return mix(color, sky(toEye / far), clamp(fog, 0.0, 1.0));
    }`;
  const paint = (vertexShader, fragmentShader, more = {}) => new THREE.ShaderMaterial({ uniforms: { ...u, ...(more.uniforms || {}) }, vertexShader: common + vertexShader, fragmentShader: common + light + fragmentShader, side: THREE.DoubleSide, ...Object.fromEntries(Object.entries(more).filter(([name]) => name !== 'uniforms')) });

  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(42, 1, 0.08, 400);
  const add = (shape, material, order = 0) => { const mesh = new THREE.Mesh(shape, material); mesh.frustumCulled = false; mesh.renderOrder = order; scene.add(mesh); return mesh; };

  // ---------- Sky ----------
  add(new THREE.SphereGeometry(300, 48, 32), paint(`varying vec3 vWorld; void main() { vWorld = position; gl_Position = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0); gl_Position.z = gl_Position.w * 0.99999; }`, `
    void main() {
      vec3 d = normalize(vWorld), color = sky(d);
      float s = max(dot(d, uSun), 0.0);
      vec2 p = d.xz / (max(d.y, 0.0) + 0.16);
      float c = cloud(p * 1.15 + vec2(uTime * 0.012, 0.0)), c2 = cloud(p * 1.15 + uSun.xz * 0.12 + vec2(uTime * 0.012, 0.0));
      float cover = smoothstep(0.66 - uClouds * 0.34, 0.86 - uClouds * 0.1, c) * smoothstep(0.0, 0.14, d.y);
      vec3 body = mix(uHorizon * 1.06, uTop * 0.75 + uHorizon * 0.22, smoothstep(0.35, 0.8, c2)) + uSunColor * pow(s, 5.0) * 0.45 * (1.0 - c2);
      color = mix(color, body, cover * 0.82);
      color += uSunColor * smoothstep(0.9988, 0.9993, s) * 9.0 * uSunSize * (1.0 - cover * 0.7);
      vec2 grid = vec2(atan(d.x, d.z), d.y) * 95.0; vec2 cell = floor(grid);
      float star = step(0.965, hash(cell)) * smoothstep(0.32, 0.0, length(fract(grid) - 0.5)) * (0.5 + 0.5 * sin(uTime * 2.0 + hash(cell + 3.0) * 40.0));
      color += vec3(0.8, 0.9, 1.0) * star * uStars * smoothstep(0.04, 0.3, d.y) * 1.7;
      vec2 at = abs(gl_FragCoord.xy / uScreen - uPhone.xy);
      if (at.x < uPhone.z && at.y < uPhone.w) color = vec3(0.0, 0.016, 0.01);
      gl_FragColor = vec4(color, 1.0);
    }`, { side: THREE.BackSide, depthWrite: false }), -2);

  // ---------- Ground and mountains ----------
  const land = new THREE.PlaneGeometry(260, 260, 200, 200);
  land.rotateX(-Math.PI / 2);
  add(land, paint(`varying vec3 vWorld; void main() { vec3 p = position; p.z -= 30.0; p.y = ground(p.xz); vWorld = p; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }`, `
    void main() {
      vec3 n = normalize(cross(dFdx(vWorld), dFdy(vWorld))); if (n.y < 0.0) n = -n;
      float a = alive(vWorld.xz), g = cloud(vWorld.xz * 1.7);
      vec3 color = mix(mix(vec3(0.16, 0.085, 0.035), vec3(0.42, 0.26, 0.11), g), mix(vec3(0.012, 0.035, 0.008), vec3(0.06, 0.15, 0.02), g), a);
      color = mix(color, color * 2.2, smoothstep(16.0, 40.0, length(vWorld - cameraPosition)));
      color *= uAmbient * 0.7 + uSunColor * max(0.0, dot(n, uSun)) * 0.9;
      gl_FragColor = vec4(finish(color, vWorld, a, 0.12), 1.0);
    }`));

  // ---------- Grass: two carpets that follow the camera ----------
  function carpet(count, size, wide, tall, rows, ahead) {
    const shape = new THREE.InstancedBufferGeometry(), place = [], index = [];
    for (let i = 0; i <= rows; i++) { const y = i / rows; place.push(-1, y, 0, 1, y, 0); if (i < rows) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); }
    shape.setAttribute('position', new THREE.BufferAttribute(new Float32Array(place), 3));
    shape.setIndex(index);
    const seeds = new Float32Array(count * 4);
    for (let i = 0; i < seeds.length; i++) seeds[i] = random();
    shape.setAttribute('seed', new THREE.InstancedBufferAttribute(seeds, 4));
    shape.instanceCount = count;
    const mesh = add(shape, paint(`
      attribute vec4 seed; uniform float uSize, uWide, uTall, uAhead; varying vec3 vWorld, vNormal2; varying float vHigh, vAlive, vTint;
      void main() {
        vec3 front = normalize(vec3(-viewMatrix[0][2], 0.0, -viewMatrix[2][2]));
        vec2 middle = cameraPosition.xz + front.xz * uAhead;
        vec2 p = seed.xy * uSize; p = middle + mod(p - middle + uSize * 0.5, uSize) - uSize * 0.5;
        float a = alive(p); vAlive = a;
        float edge = smoothstep(uSize * 0.5, uSize * 0.38, length(p - middle));
        float patchy = noise(p * 0.45);
        float tall = uTall * (0.5 + seed.z * 0.75) * mix(0.62, 1.0 + patchy * 0.35, a) * edge;
        float turn = seed.w * 6.2832; vec2 way = vec2(cos(turn), sin(turn));
        // dry grass is bent, alive grass stands up
        vec2 bend = way * mix(0.75, 0.32, a) * (0.4 + seed.z) + breeze(p) * mix(0.8, 1.0, a);
        vec2 push = p - uOrb.xz; bend += push / (0.3 + dot(push, push) * 2.2) * 0.35 * uOrbPower;
        float y = position.y, power = length(bend);
        vec3 at = vec3(p.x, ground(p), p.y);
        at.xz += bend * y * y * tall; at.y += tall * y * (1.0 - 0.32 * min(1.4, power * power) * y);
        vec3 across = normalize(vec3(-way.y, 0.0, way.x) + vec3(viewMatrix[0][0], 0.0, viewMatrix[2][0]) * 0.9);
        float thin = uWide * (1.0 - y * y) * (0.7 + seed.z * 0.6);
        at += across * position.x * thin;
        vNormal2 = normalize(vec3(bend.x, 0.7, bend.y) + across * position.x * 0.55);
        vHigh = y; vTint = seed.w * 0.6 + patchy * 0.4; vWorld = at;
        gl_Position = projectionMatrix * viewMatrix * vec4(at, 1.0);
      }`, `
      varying vec3 vNormal2; varying float vHigh, vAlive, vTint;
      void main() {
        vec3 dry = mix(vec3(0.13, 0.06, 0.02), mix(vec3(0.72, 0.42, 0.15), vec3(0.9, 0.64, 0.3), vTint), vHigh);
        vec3 fresh = mix(vec3(0.008, 0.035, 0.006), mix(vec3(0.03, 0.25, 0.035), vec3(0.17, 0.46, 0.06), vTint), vHigh);
        vec3 base = mix(dry, fresh, smoothstep(0.1, 0.8, vAlive + (vTint - 0.5) * 0.3));
        vec3 eye = normalize(vWorld - cameraPosition), n = normalize(vNormal2);
        float through = pow(max(dot(eye, uSun), 0.0), 3.0) * vHigh; // the sun behind the grass
        vec3 color = base * (mix(uHorizon, uTop, 0.35) * uAmbient * (0.25 + vHigh * 0.75) + uSunColor * (max(dot(n, uSun), 0.0) * 0.6 * vHigh + through * mix(2.1, 1.55, vAlive)));
        color += uSunColor * pow(max(dot(reflect(eye, n), uSun), 0.0), 22.0) * vHigh * (0.12 + uRainy * 0.55);
        gl_FragColor = vec4(finish(color, vWorld, vAlive, vHigh), 1.0);
      }`, { uniforms: { uSize: { value: size }, uWide: { value: wide }, uTall: { value: tall }, uAhead: { value: ahead } } }));
    mesh.count = count;
    return mesh;
  }
  const carpets = [carpet(34000, 16, 0.0175, 0.62, 4, 5.8), carpet(32000, 70, 0.07, 0.72, 2, 28)];

  // ---------- Dahlias ----------
  // one shape: petals (part 0), stem (part 1) and leaves (part 2). The graphics card opens and bends them
  function dahlias(petals, list, rows, named = false) {
    const shape = new THREE.InstancedBufferGeometry(), place = [], info = [], index = [];
    const strip = (part, a, b, lines) => {
      const start = place.length / 3;
      for (let i = 0; i <= lines; i++) for (const x of [-1, 0, 1]) { place.push(x, i / lines, 0); info.push(part, a, b); }
      for (let i = 0; i < lines; i++) for (const k of [0, 1]) { const n = start + i * 3 + k; index.push(n, n + 1, n + 3, n + 1, n + 4, n + 3); }
    };
    for (let i = 0; i < petals; i++) strip(0, i * 2.39996, Math.pow((i + 0.5) / petals, 0.6), rows);
    strip(1, 0, 0, 5);
    for (let i = 0; i < 5; i++) strip(2, i * 2.4, 0.2 + i * 0.13, 3);
    shape.setAttribute('position', new THREE.BufferAttribute(new Float32Array(place), 3));
    shape.setAttribute('info', new THREE.BufferAttribute(new Float32Array(info), 3));
    shape.setIndex(index);
    shape.setAttribute('spot', new THREE.InstancedBufferAttribute(new Float32Array(list.flat()), 4));
    shape.instanceCount = list.length;
    if (named) shape.setAttribute('mine', new THREE.InstancedBufferAttribute(new Float32Array(list.length * 4), 4)); // color, and how much it has grown
    return add(shape, paint(`
      ${named ? '#define NAMED\n attribute vec4 mine; varying vec3 vMine;' : ''}
      #define WIDE ${petals < 60 ? '0.52' : '0.27'}
      attribute vec3 info; attribute vec4 spot; varying vec3 vWorld, vNormal2; varying vec2 vUv2; varying float vAlive, vPart, vR, vKind;
      mat3 toward(vec3 d) { vec3 x = normalize(cross(vec3(0.0, 0.0, 1.0), d) + vec3(1e-4, 0.0, 0.0)); return mat3(x, d, cross(x, d)); }
      void main() {
        vec2 p = spot.xy; float a = smoothstep(0.15, 1.0, alive(p)), rise = 1.0;
        #ifdef NAMED
          a = smoothstep(0.35, 1.0, mine.w); rise = 1.0 - pow(1.0 - min(1.0, mine.w * 1.6), 3.0); vMine = mine.rgb;
        #endif
        vAlive = a; vKind = spot.w; vPart = info.x; vR = info.z; vUv2 = vec2(position.x, position.y);
        float big = 0.75 + spot.z * 0.5, tall = (0.62 + spot.z * 0.62) * mix(0.72, 1.0, a);
        #ifdef NAMED
          big = 1.75 * rise; tall = spot.z * rise;
        #else
          // the wild flowers leave the place for the flowers of the visitors
          float keep = 1.0 - uGarden * smoothstep(9.0, 7.0, abs(p.x)) * smoothstep(-11.0, -12.0, p.y) * smoothstep(-27.0, -24.0, p.y);
          big *= keep; tall *= mix(0.3, 1.0, keep);
        #endif
        float turn = spot.w * 40.0; vec2 way = vec2(cos(turn), sin(turn));
        vec2 bend = way * mix(0.55, 0.14, a) + breeze(p) * 0.55;
        vec2 push = p - uOrb.xz; bend += push / (0.4 + dot(push, push) * 2.0) * 0.2 * uOrbPower;
        #ifdef NAMED
          bend *= 0.35;
        #endif
        vec3 root = vec3(p.x, ground(p), p.y);
        #define STEM(k) (root + vec3(bend.x * (k) * (k), (k) * (1.0 - 0.25 * min(1.5, dot(bend, bend)) * (k)), bend.y * (k) * (k)) * tall)
        vec3 at, n;
        if (info.x < 0.5) {
          vec3 end = STEM(1.0);
          // the head looks at us and at the sun, and falls when it is dry
          vec3 face = normalize(mix(vec3(way.x * 0.8, -0.75, way.y * 0.8), vec3(way.x * 0.35 + bend.x, 0.85, 0.62 + way.y * 0.3 + bend.y), a));
          #ifdef NAMED
            face = normalize(mix(vec3(0.0, 1.0, 0.1), vec3(way.x * 0.25 + bend.x, 0.42, 1.0), a));
          #endif
          float r = info.z, open = mix(0.34, 1.0, a), angle = info.y + spot.w * 20.0;
          float lift = mix(0.1, 1.78, r) * open + (1.0 - a) * r * 0.5;
          float size = 0.205 * big * mix(0.32, 1.0, pow(r, 0.8)) * mix(0.62, 1.0, a);
          vec3 out3 = vec3(cos(angle), 0.0, sin(angle)), across = vec3(-sin(angle), 0.0, cos(angle));
          float y = position.y, half2 = pow(max(0.0, sin(3.1416 * pow(y * 0.92 + 0.04, 1.25))), 0.7) * WIDE;
          float curl = lift + y * mix(0.35, 0.95, 1.0 - a);
          vec3 dir = out3 * sin(curl) + vec3(0.0, cos(curl), 0.0), up2 = vec3(0.0, sin(curl), 0.0) - out3 * cos(curl);
          vec3 local = out3 * r * 0.03 * big + dir * y * size + across * position.x * half2 * size + up2 * position.x * position.x * half2 * size * 0.55;
          mat3 m = toward(face);
          at = end + m * local; n = m * normalize(up2 - across * position.x * 0.7);
        } else if (info.x < 1.5) {
          at = STEM(position.y); vec3 across = normalize(vec3(viewMatrix[0][0], 0.0, viewMatrix[2][0]));
          at += across * position.x * 0.012 * big; n = normalize(across * position.x + vec3(0.0, 0.3, 0.5));
        } else {
          vec3 from = STEM(info.z); float angle = info.y + turn, y = position.y;
          vec3 out3 = vec3(cos(angle), 0.0, sin(angle)), across = vec3(-sin(angle), 0.0, cos(angle));
          float size = 0.34 * big * (1.1 - info.z), fall = mix(1.6, 0.35, a);
          at = from + (out3 * (y - fall * 0.2 * y * y) + vec3(0.0, 0.5 * y - fall * y * y, 0.0)) * size + across * position.x * sin(3.1416 * pow(y, 0.7)) * size * 0.24;
          n = normalize(vec3(0.0, 1.0, 0.0) + across * position.x * 0.5);
        }
        vNormal2 = n; vWorld = at; gl_Position = projectionMatrix * viewMatrix * vec4(at, 1.0);
      }`, `
      ${named ? '#define NAMED\n varying vec3 vMine;' : ''}
      varying vec3 vNormal2; varying vec2 vUv2; varying float vAlive, vPart, vR, vKind;
      void main() {
        vec3 base; float high = 0.75;
        if (vPart < 0.5) {
          vec3 deep = vKind < 0.34 ? vec3(0.62, 0.01, 0.13) : vKind < 0.56 ? vec3(0.86, 0.11, 0.03) : vKind < 0.74 ? vec3(0.8, 0.3, 0.42) : vKind < 0.88 ? vec3(0.24, 0.0, 0.05) : vec3(0.92, 0.42, 0.03);
          vec3 tip = vKind < 0.34 ? vec3(1.0, 0.13, 0.36) : vKind < 0.56 ? vec3(1.0, 0.36, 0.16) : vKind < 0.74 ? vec3(1.0, 0.8, 0.84) : vKind < 0.88 ? vec3(0.62, 0.02, 0.14) : vec3(1.0, 0.72, 0.16);
          #ifdef NAMED
            deep = vMine * mix(0.25, 0.75, vR); tip = mix(vMine, vec3(1.0), 0.1);
          #endif
          base = mix(deep * 0.35, mix(deep, tip, vUv2.y), smoothstep(0.0, 0.6, vUv2.y) * (0.45 + vR * 0.55));
          base *= 0.86 + 0.14 * cos(vUv2.x * 9.0);
          base = mix(mix(vec3(0.12, 0.05, 0.02), vec3(0.36, 0.2, 0.09), vUv2.y), base, smoothstep(0.2, 0.75, vAlive));
          high = vUv2.y;
        } else {
          base = mix(vec3(0.3, 0.19, 0.06), vec3(0.045, 0.17, 0.02), vAlive) * (vPart > 1.5 ? 1.25 : 1.0);
        }
        vec3 eye = normalize(vWorld - cameraPosition), n = normalize(vNormal2); if (dot(n, eye) > 0.0) n = -n;
        float through = pow(max(dot(eye, uSun), 0.0), 2.5);
        vec3 color = base * (mix(uHorizon, uTop, 0.3) * uAmbient * (0.7 + 0.3 * n.y) + uSunColor * (max(dot(n, uSun), 0.0) * 0.5 + through * 1.05));
        color += uSunColor * pow(1.0 - abs(dot(n, eye)), 3.0) * 0.12 * vPart * 0.0;
        gl_FragColor = vec4(finish(color, vWorld, vAlive, high), 1.0);
      }`));
  }
  // no flower where the camera passes
  const path = [];
  for (let p = 0; p <= 4; p += 0.05) path.push(value('camera', p));
  const near = [], far = [];
  while (near.length < 230) {
    const x = (random() - 0.5) * 17, z = 6.5 - random() * 26;
    if (path.some(([a, , b]) => Math.hypot(x - a, z - b) < 1.75) || random() > 0.35 + 0.65 * Math.sin(x * 0.9 + z * 0.6) ** 2) continue;
    near.push([x, z, random(), random()]);
  }
  while (far.length < 1300) { const z = 4 - Math.pow(random(), 0.8) * 62, x = (random() - 0.5) * (18 - z * 1.25); if ((Math.abs(x) > 8.5 || z < -19)) far.push([x, z, 0.35 + random() * 0.65, random()]); }
  dahlias(84, near, 3);
  dahlias(22, far, 2);

  // ---------- The flowers of the visitors: planted from a phone, saved in the database ----------
  const tints = { pink: '#ff2a92', red: '#d4100f', orange: '#ff7a08', yellow: '#ffbe05', white: '#fff1ec', purple: '#7a2cf0' };
  // the places in the field: the first ones are in the middle, in front of us
  const spots = [];
  for (const [z, tall, places] of [[-16.6, 1.35, 5], [-18.6, 1.75, 6], [-20.8, 2.15, 7], [-23.2, 2.6, 6]]) {
    const row = Array.from({ length: places }, (nothing, i) => [(i - (places - 1) / 2) * (1.42 + (-16 - z) * 0.09) + (random() - 0.5) * 0.35, z + (random() - 0.5) * 0.5, tall + (random() - 0.5) * 0.25, random()]);
    spots.push(...row.sort((one, two) => Math.abs(one[0]) - Math.abs(two[0])));
  }
  const visitors = dahlias(130, spots, 3, true), mine = visitors.geometry.attributes.mine;
  const garden = spots.map(([x, z, tall]) => ({ x, z, tall, id: null, born: 0, name: '' }));
  let newest = null;
  // list: the last flowers of the database. Gives back true when there is a new one
  function setFlowers(list, first) {
    let isNew = false;
    garden.forEach(place => { if (place.id && !list.some(one => one.id === place.id)) { place.id = null; } });
    list.forEach(one => {
      if (garden.some(place => place.id === one.id)) return;
      const place = garden.find(place => !place.id);
      if (!place) return;
      Object.assign(place, { id: one.id, name: one.name, born: first ? -1 : 0 });
      const tint = new Color(tints[one.color] || tints.pink), i = garden.indexOf(place);
      mine.setXYZW(i, tint.r, tint.g, tint.b, 0);
      if (!first) { newest = place; isNew = true; }
    });
    return isNew;
  }
  const head = new Vector3();
  function growFlowers(p, time) {
    visitors.visible = p > 4.15;
    if (!visitors.visible) return [];
    const labels = garden.map((place, i) => {
      if (!place.id) { mine.setW(i, 0); return null; }
      if (place.born === 0 && p > 4.8) place.born = time; // it waits until we look at the garden
      const grown = place.born < 0 || calm ? (place.born ? 1 : 0) : place.born ? clamp((time - place.born) / 3.2) : 0;
      mine.setW(i, grown);
      head.set(place.x, place.tall + 0.36, place.z).project(camera);
      return { id: place.id, name: place.name, x: (head.x + 1) / 2 * width, y: (1 - head.y) / 2 * height, size: clamp(7.6 / (camera.position.z - place.z), 0.62, 1.2), show: smooth(0.7, 1, grown) * smooth(4.6, 4.9, p), z: Math.round(-place.z * 10) };
    });
    mine.needsUpdate = true;
    return labels.filter(Boolean);
  }

  // ---------- The big word, standing in the field ----------
  const board = document.createElement('canvas'), pen = board.getContext('2d');
  board.width = 2048; board.height = 900;
  const letters = new THREE.CanvasTexture(board);
  function drawWord() {
    pen.clearRect(0, 0, 2048, 900);
    pen.fillStyle = '#fff'; pen.textAlign = 'center'; pen.textBaseline = 'alphabetic';
    let size = 800;
    do { size -= 10; pen.font = `800 ${size}px Gabarito`; } while (pen.measureText(word).width > 1960);
    pen.fillText(word, 1024, 690);
    letters.needsUpdate = true;
  }
  drawWord();
  document.fonts.load('800 100px Gabarito', word).then(drawWord);
  const wordPaint = paint(`varying vec2 vUv2; varying vec3 vWorld; void main() { vUv2 = uv; vWorld = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0); }`, `
    varying vec2 vUv2; uniform sampler2D uLetters; uniform float uShow;
    void main() {
      float a = texture2D(uLetters, vUv2).a * uShow; if (a < 0.02) discard;
      vec3 color = mix(vec3(0.62, 0.3, 0.1), vec3(1.0, 0.95, 0.88) * 1.45, smoothstep(-0.2, 2.1, vWorld.y));
      gl_FragColor = vec4(color, a);
    }`, { uniforms: { uLetters: { value: letters }, uShow: { value: 1 } }, transparent: true, depthWrite: false });
  const sign = add(new THREE.PlaneGeometry(1, 1), wordPaint, -1);

  // ---------- Small things in the air: dust, fireflies, pollen ----------
  const bits = new THREE.BufferGeometry(), bitSeeds = new Float32Array(900 * 3).map(random);
  bits.setAttribute('position', new THREE.BufferAttribute(bitSeeds, 3));
  const airPaint = paint(`
    varying float vGlow; varying vec3 vWorld; uniform float uNight, uPixels;
    void main() {
      vec3 box = vec3(18.0, 5.0, 18.0), middle = cameraPosition + vec3(-viewMatrix[0][2], 0.0, -viewMatrix[2][2]) * 7.0;
      vec3 p = position * box + vec3(uTime * 0.25 * uWind + sin(uTime * 0.5 + position.y * 30.0) * 0.4, sin(uTime * 0.4 + position.x * 40.0) * 0.3, cos(uTime * 0.35 + position.z * 30.0) * 0.4);
      p.xz = middle.xz + mod(p.xz - middle.xz + box.xz * 0.5, box.xz) - box.xz * 0.5; p.y = mod(p.y, box.y) * mix(1.0, 0.45, uNight) + 0.15;
      float blink = mix(1.0, smoothstep(0.2, 1.0, sin(uTime * (0.6 + position.x) + position.z * 50.0)) * step(position.y, 0.42) * 7.0, uNight);
      vGlow = blink * (1.0 - uRainy); vWorld = p;
      vec4 at = viewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * at;
      gl_PointSize = uPixels * mix(0.016, 0.045, uNight) * (0.5 + position.y) / max(0.4, -at.z);
    }`, `
    varying float vGlow; uniform float uNight;
    void main() { float a = smoothstep(0.5, 0.0, length(gl_PointCoord - 0.5)); gl_FragColor = vec4(mix(uSunColor * 0.8, vec3(0.75, 1.0, 0.25), uNight) * a * a * vGlow, 1.0); }`,
  { uniforms: { uNight: { value: 0 }, uPixels: { value: 900 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  const air = new THREE.Points(bits, airPaint);
  air.frustumCulled = false; air.renderOrder = 4;
  scene.add(air);

  // ---------- Rain ----------
  const drop = new THREE.InstancedBufferGeometry();
  drop.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, -1, 1, 0, 1, 1, 0]), 3));
  drop.setIndex([0, 1, 2, 1, 3, 2]);
  drop.setAttribute('seed', new THREE.InstancedBufferAttribute(new Float32Array(2600 * 3).map(random), 3));
  drop.instanceCount = 2600;
  const rain = add(drop, paint(`
    attribute vec3 seed; varying float vA; varying vec3 vWorld;
    void main() {
      vec3 box = vec3(16.0, 9.0, 16.0), middle = cameraPosition + vec3(-viewMatrix[0][2], 0.0, -viewMatrix[2][2]) * 7.0;
      vec3 p = seed * box; p.y = mod(p.y - uTime * (11.0 + seed.x * 4.0), box.y); p.x += p.y * 0.14 * uWind;
      p.xz = middle.xz + mod(p.xz - middle.xz + box.xz * 0.5, box.xz) - box.xz * 0.5;
      float show = step(fract(seed.x * 7.0 + seed.z * 3.0), uRainy);
      p += vec3(0.14 * uWind, 1.0, 0.0) * position.y * (0.28 + seed.z * 0.3) * show + vec3(viewMatrix[0][0], 0.0, viewMatrix[2][0]) * position.x * 0.0042;
      vA = show * position.y; vWorld = p; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
    }`, `varying float vA; void main() { gl_FragColor = vec4(vec3(0.62, 0.78, 0.86) * vA * 0.42, 1.0); }`, { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }), 5);

  // ---------- Petals: they fly over the field, then they make the QR code ----------
  const cells = [];
  let n = 1;
  if (code) {
    n = code.getModuleCount();
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (code.isDark(y, x)) cells.push([(x + 0.5) / n, (y + 0.5) / n]);
    cells.sort(() => random() - 0.5);
  }
  const FLY = Math.max(1900, cells.length), petal = new THREE.InstancedBufferGeometry(), pp = [], pi = [];
  for (let i = 0; i <= 3; i++) for (const x of [-1, 0, 1]) pp.push(x, i / 3, 0);
  for (let i = 0; i < 3; i++) for (const k of [0, 1]) { const m = i * 3 + k; pi.push(m, m + 1, m + 3, m + 1, m + 4, m + 3); }
  petal.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pp), 3));
  petal.setIndex(pi);
  petal.setAttribute('seed', new THREE.InstancedBufferAttribute(new Float32Array(FLY * 4).map(random), 4));
  petal.setAttribute('cell', new THREE.InstancedBufferAttribute(new Float32Array(Array.from({ length: FLY }, (nothing, i) => cells[i] ? [...cells[i], 1] : [0, 0, 0]).flat()), 3));
  petal.instanceCount = FLY;
  const flyPaint = paint(`
    attribute vec4 seed; attribute vec3 cell; uniform float uStorm, uCode, uCell; uniform vec3 uCorner, uRight, uDown;
    varying vec3 vWorld, vNormal2; varying float vY, vKind, vFlat;
    mat3 spin(vec3 a) { vec3 s = sin(a), c = cos(a); return mat3(c.y*c.z, c.y*s.z, -s.y, s.x*s.y*c.z-c.x*s.z, s.x*s.y*s.z+c.x*c.z, s.x*c.y, c.x*s.y*c.z+s.x*s.z, c.x*s.y*s.z-s.x*c.z, c.x*c.y); }
    void main() {
      // the start: a flower of the field. Then a big wind that turns and climbs
      float wait = seed.x * 0.45, t = smoothstep(wait, wait + 0.55, uStorm);
      vec3 home = vec3((seed.y - 0.5) * 22.0, 0.75 + seed.z * 0.3, -13.0 - seed.w * 20.0);
      float angle = seed.y * 6.2832 + uTime * (0.32 + seed.z * 0.4) + t * 5.0, r = 2.0 + seed.w * 9.5;
      vec3 storm = vec3(cos(angle) * r, 1.2 + seed.z * 9.5 + sin(uTime * 0.7 + seed.x * 20.0) * 0.5, -24.0 + sin(angle) * r);
      vec3 at = mix(home, storm, t);
      float c = cell.z * smoothstep(seed.w * 0.4, seed.w * 0.4 + 0.6, uCode); vFlat = smoothstep(0.62, 1.0, c);
      vec3 goal = uCorner + uRight * cell.x + uDown * cell.y;
      at = mix(at, goal, c) + vec3(sin(c * 9.0 + seed.x * 6.0), cos(c * 7.0 + seed.y * 6.0), 0.5) * sin(c * 3.1416) * 0.9;
      float size = 0.16 * (0.6 + seed.z * 0.7) * smoothstep(0.0, 0.12, t) * mix(1.0 - smoothstep(0.35, 0.8, uCode), 1.0, cell.z);
      float y = position.y, half2 = pow(max(0.0, sin(3.1416 * pow(y * 0.92 + 0.04, 1.25))), 0.7) * 0.3;
      vec3 leaf = vec3(position.x * half2, y - 0.5, position.x * position.x * 0.12 + y * y * 0.2);
      mat3 m = spin(seed.xyz * 6.28 + uTime * (seed.wxy + 0.4) * 1.6);
      vec3 x = normalize(uRight), d = normalize(uDown);
      vec3 loose = m * leaf * size, square = (x * position.x * 0.5 + d * (y - 0.5)) * uCell * 1.03;
      at += mix(loose, square, vFlat);
      vNormal2 = m * vec3(0.0, 0.0, 1.0); vY = y; vKind = seed.w; vWorld = at;
      gl_Position = projectionMatrix * viewMatrix * vec4(at, 1.0);
    }`, `
    varying vec3 vNormal2; varying float vY, vKind, vFlat;
    void main() {
      vec3 base = vKind < 0.5 ? mix(vec3(0.6, 0.01, 0.12), vec3(1.0, 0.13, 0.36), vY) : vKind < 0.75 ? mix(vec3(0.85, 0.12, 0.03), vec3(1.0, 0.4, 0.18), vY) : mix(vec3(0.85, 0.35, 0.45), vec3(1.0, 0.82, 0.85), vY);
      vec3 eye = normalize(vWorld - cameraPosition);
      vec3 color = base * (uHorizon * uAmbient * 0.8 + uSunColor * (abs(dot(normalize(vNormal2), uSun)) * 0.55 + pow(max(dot(eye, uSun), 0.0), 3.0) * 0.7));
      gl_FragColor = vec4(mix(color, vec3(0.004, 0.022, 0.011), vFlat), 1.0);
    }`, { uniforms: { uStorm: { value: 0 }, uCode: { value: 0 }, uCell: { value: 0 }, uCorner: { value: new Vector3() }, uRight: { value: new Vector3(1, 0, 0) }, uDown: { value: new Vector3(0, -1, 0) } } });
  const flying = add(petal, flyPaint, 3);

  // ---------- The light of the mouse ----------
  const orbPaint = paint(`varying vec2 vUv2; varying vec3 vWorld; void main() { vUv2 = position.xy * 2.0; vec4 at = viewMatrix * vec4(uOrb, 1.0); at.xy += position.xy * 1.5; vWorld = uOrb; gl_Position = projectionMatrix * at; }`,
    `varying vec2 vUv2; void main() { float d = length(vUv2); gl_FragColor = vec4(vec3(0.85, 1.0, 0.35) * (smoothstep(0.075, 0.02, d) * 8.0 + pow(max(0.0, 1.0 - d), 4.0) * 0.55) * uOrbPower, 1.0); }`,
    { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  add(new THREE.PlaneGeometry(1, 1), orbPaint, 6);

  // ---------- The camera lens: glow, rays of the sun, film colors ----------
  const flatScene = new THREE.Scene(), flatCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); sheet.frustumCulled = false; flatScene.add(sheet);
  const pass = (fragmentShader, uniforms) => new THREE.ShaderMaterial({ uniforms, depthTest: false, depthWrite: false, fragmentShader, vertexShader: 'varying vec2 v; void main() { v = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }' });
  const picture = { value: null }, other = { value: null }, step1 = { value: new Vector2() };
  const down = pass(`varying vec2 v; uniform sampler2D a; uniform vec2 s; uniform float first;
    vec3 g(vec2 o) { vec3 c = min(texture2D(a, v + o * s).rgb, 12.0); return first > 0.5 ? c * smoothstep(1.0, 2.4, max(c.r, max(c.g, c.b))) : c; }
    void main() { gl_FragColor = vec4((g(vec2(0)) * 4.0 + g(vec2(1, 1)) + g(vec2(-1, 1)) + g(vec2(1, -1)) + g(vec2(-1, -1))) / 8.0, 1.0); }`, { a: picture, s: step1, first: { value: 0 } });
  const upPass = pass(`varying vec2 v; uniform sampler2D a, b; uniform vec2 s;
    vec3 g(float x, float y) { return texture2D(a, v + vec2(x, y) * s).rgb; }
    void main() { gl_FragColor = vec4(texture2D(b, v).rgb + 0.85 * (g(-2., 0.) + g(2., 0.) + g(0., 2.) + g(0., -2.) + 2. * (g(-1., 1.) + g(1., 1.) + g(1., -1.) + g(-1., -1.))) / 12.0, 1.0); }`, { a: picture, b: other, s: step1 });
  const last = pass(`varying vec2 v; uniform sampler2D a, b; uniform vec2 sun; uniform float rays, time, shade, low, light, clean, fade, aspect; uniform float dir;
    float h(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    void main() {
      vec2 c = v - 0.5; float edge = dot(c, c);
      vec2 split = c * edge * 0.007 * (1.0 - clean);
      vec3 color = vec3(texture2D(a, v + split).r, texture2D(a, v).g, texture2D(a, v - split).b);
      if (!(color.r + color.g + color.b < 90.0)) color = min(texture2D(a, v + 0.004).rgb, 9.0); // a broken point takes the color of its neighbour
      color += texture2D(b, v).rgb * 0.085;
      vec3 ray = vec3(0.0); vec2 p = v, go = (sun - v) / 16.0; p += go * h(v + time) ; float w = 1.0;
      for (int i = 0; i < 16; i++) { ray += texture2D(b, p).rgb * w; p += go; w *= 0.91; }
      color += ray * rays / 16.0;
      // darker behind the text
      float x = dir > 0.0 ? v.x : 1.0 - v.x;
      color *= 1.0 - shade * smoothstep(0.8, 0.0, x) * smoothstep(1.0, 0.1, v.y) * 0.74;
      color *= 1.0 - low * smoothstep(0.42, 0.0, v.y) * 0.62;
      color *= 1.0 - edge * 0.75 * (1.0 - clean);
      color *= light; float grey = dot(color, vec3(0.21, 0.72, 0.07)); color = max(vec3(0.0), mix(vec3(grey), color, 1.0 + 0.1 * (1.0 - clean)));
      color = (color * (2.51 * color + 0.03)) / (color * (2.43 * color + 0.59) + 0.14); // film
      color = pow(clamp(color, 0.0, 1.0), vec3(1.0 / 2.2));
      color += (h(v * 917.0 + time) - 0.5) * 0.028 * (1.0 - clean);
      gl_FragColor = vec4(color * fade, 1.0);
    }`, { a: { value: null }, b: other, sun: { value: new Vector2() }, rays: { value: 1 }, time: u.uTime, shade: { value: 0 }, low: { value: 0 }, light: { value: 1 }, clean: { value: 0 }, fade: { value: 0 }, aspect: { value: 1 }, dir: { value: side } });
  function draw2d(material, target) { sheet.material = material; renderer.setRenderTarget(target); renderer.render(flatScene, flatCamera); }

  let width = 0, height = 0, quality = Math.min(devicePixelRatio, 1.15), film = null, glow = [];
  function resize() {
    width = innerWidth; height = innerHeight;
    renderer.setPixelRatio(quality);
    renderer.setSize(width, height, false);
    const w = canvas.width, h = canvas.height, half = { type: THREE.HalfFloatType, depthBuffer: false };
    [film, ...glow].forEach(target => target && target.dispose());
    film = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: 2 });
    glow = [4, 8, 16, 32, 64].map(k => new THREE.WebGLRenderTarget(Math.max(2, w / k | 0), Math.max(2, h / k | 0), half));
    u.uScreen.value.set(w, h);
    airPaint.uniforms.uPixels.value = h * 1.3;
  }
  resize();
  addEventListener('resize', resize);

  // a slow computer gets a lighter picture, by itself
  let slow = 0, frames = 0, drawn = 0;
  function watchSpeed(pause) {
    if (++frames < 25 || pause > 0.4) return;
    slow = slow * 0.92 + pause * 0.08;
    if (++drawn < 40) return;
    if (slow > 0.0215 && (quality > 0.6 || carpets[0].geometry.instanceCount > 12000)) {
      if (quality > 0.6) { quality = Math.max(0.6, quality * 0.82); resize(); }
      else carpets.forEach(one => { one.geometry.instanceCount = Math.floor(one.geometry.instanceCount * 0.7); });
      drawn = 0; slow = 0.016;
    }
  }

  // ---------- The mouse ----------
  const mouse = { x: 0, y: 0, last: -99, moved: false }, orb = new Vector3(1.5, 0.8, 3), wish = new Vector3(), ray = new Vector3();
  addEventListener('pointermove', event => { mouse.x = event.clientX / innerWidth * 2 - 1; mouse.y = 1 - event.clientY / innerHeight * 2; mouse.last = performance.now() / 1000; mouse.moved = true; });
  let leanX = 0, leanY = 0, before = 0, began = 0;
  function moveOrb(p, time, pause) {
    if (newest && newest.born > 0 && !newest.lit) newest.lit = time;
    if (mouse.moved && time - mouse.last < 4 && !(newest && time - newest.lit < 5)) {
      ray.set(mouse.x, Math.min(mouse.y, 0.12), 0.5).unproject(camera).sub(camera.position).normalize();
      const far = clamp((0.7 - camera.position.y) / Math.min(ray.y, -0.03), 2.2, 13);
      wish.copy(camera.position).addScaledVector(ray, far);
      wish.y = Math.max(0.55, wish.y);
    } else if (newest && newest.born > 0 && p > 4.5 && time - newest.lit < 5) {
      wish.set(newest.x + Math.sin(time * 2.4) * 0.5, newest.tall * 0.8 + Math.sin(time * 1.6) * 0.3, newest.z + 0.5);
    } else {
      // nobody touches the mouse: the light walks alone
      const t = time * 0.42;
      wish.set(camera.position.x + Math.sin(t) * 3.1 + Math.sin(t * 2.3) * 0.8, 0.72 + Math.sin(t * 1.7) * 0.22, camera.position.z - 5.6 + Math.cos(t * 1.4) * 2.1);
    }
    orb.lerp(wish, 1 - Math.exp(-pause * 5));
    u.uOrb.value.copy(orb);
    if (p < 1.6) giveLife(orb.x, orb.z, 1.75, pause * 3.4);
  }

  const corner = new Vector3(), right = new Vector3(), downWay = new Vector3(), front = new Vector3();
  return {
    setFlowers,
    // phone: the screen of the phone. box: the place of the code. Both in pixels
    draw(p, time, phone, box) {
      const pause = Math.min(0.1, Math.max(0, time - before)); before = time; began += pause;
      watchSpeed(pause);
      if (calm) time = 20;
      const narrow = width < 900;
      const [cx, cy, cz] = value('camera', p), [lx, ly, lz] = value('look', p);
      leanX += ((mouse.x || 0) - leanX) * 0.04; leanY += ((mouse.y || 0) - leanY) * 0.04;
      const come = 1 - Math.pow(1 - clamp(began / 3.2), 3); // the first seconds: the camera goes down into the field
      camera.position.set(cx + leanX * 0.35 + (calm ? 0 : Math.sin(time * 0.25) * 0.06), cy + leanY * 0.12 + (1 - come) * 2.2, cz + (1 - come) * 3);
      camera.lookAt(lx + leanX * 0.25, ly + (narrow ? smooth(3.2, 4, p) * (1 - smooth(4.1, 4.8, p)) * 5 : 0), lz);
      camera.fov = narrow ? 56 : 42; camera.aspect = width / height;
      camera.updateProjectionMatrix(); camera.updateMatrixWorld();

      u.uTime.value = time; u.uWind.value = calm ? 0.3 : value('wind', p);
      u.uTop.value.copy(value('top', p)); u.uHorizon.value.copy(value('horizon', p));
      u.uSunColor.value.copy(value('sunColor', p)).multiplyScalar(value('sunPower', p));
      const high = value('sunHeight', p);
      u.uSun.value.set(value('sunSide', p) * side, high, -1).normalize();
      u.uSunSize.value = value('sunSize', p); u.uAmbient.value = value('ambient', p); u.uHaze.value = value('haze', p); u.uStars.value = value('stars', p); u.uClouds.value = value('clouds', p);
      u.uRainy.value = smooth(1.5, 1.85, p) * (1 - smooth(2.35, 2.7, p));
      u.uWave.value = Math.max(-9 + smooth(1.75, 2.75, p) * 95, won ? -9 + smooth(0, 6, performance.now() / 1000 - won) * 95 : -9);
      u.uGarden.value = smooth(4.1, 4.7, p);
      u.uScan.value = smooth(0.55, 0.85, p) * (1 - smooth(1.3, 1.6, p));
      u.uRing.value = calm ? 9 : (time * 5.5) % 30;
      u.uFocus.value.set(camera.position.x + 1.6 * side, 0, camera.position.z - 3);
      u.uOrbPower.value = (1 - smooth(1.4, 1.8, p) * 0.75) * (1 - smooth(3.1, 3.5, p) + smooth(4.4, 4.8, p) * 0.8) * come;
      airPaint.uniforms.uNight.value = u.uStars.value;
      moveOrb(p, performance.now() / 1000, pause);

      wordPaint.uniforms.uShow.value = 1 - smooth(0.25, 0.6, p);
      sign.visible = p < 0.6;
      const wide = narrow ? 5.6 : 12.4;
      sign.scale.set(wide, wide * 900 / 2048, 1); sign.position.set(0, (narrow ? 1.5 : 2.4) + (side < 0 ? wide * 0.045 : 0), -3.4);
      rain.visible = u.uRainy.value > 0.01;

      const labels = growFlowers(p, time);

      if (phone) u.uPhone.value.set((phone.x + phone.w / 2) / width, 1 - (phone.y + phone.h / 2) / height, phone.w / 2 / width, phone.h / 2 / height);
      else u.uPhone.value.set(-9, -9, 0, 0);

      const code5 = smooth(3.52, 3.97, p) * (1 - smooth(4.04, 4.5, p));
      flyPaint.uniforms.uStorm.value = smooth(2.75, 3.7, p) * (1 - smooth(4.5, 5, p) * 0.45); flyPaint.uniforms.uCode.value = code5; flying.visible = p > 2.7;
      if (flying.visible) {
        camera.getWorldDirection(front);
        const world = (x, y, into) => { into.set(x / width * 2 - 1, 1 - y / height * 2, 0.5).unproject(camera).sub(camera.position).normalize(); return into.multiplyScalar(9 / into.dot(front)).add(camera.position); };
        world(box.x - box.size / 2, box.y - box.size / 2, corner); world(box.x + box.size / 2, box.y - box.size / 2, right).sub(corner); world(box.x - box.size / 2, box.y + box.size / 2, downWay).sub(corner);
        flyPaint.uniforms.uCorner.value.copy(corner); flyPaint.uniforms.uRight.value.copy(right); flyPaint.uniforms.uDown.value.copy(downWay); flyPaint.uniforms.uCell.value = right.length() / n;
      }

      renderer.setRenderTarget(film); renderer.clear(); renderer.render(scene, camera);
      picture.value = film.texture; step1.value.set(1 / film.width, 1 / film.height); down.uniforms.first.value = 1;
      glow.forEach((target, i) => { draw2d(down, target); picture.value = target.texture; step1.value.set(1 / target.width, 1 / target.height); down.uniforms.first.value = 0; });
      // go back up. Two small pictures are kept to never read and write the same one
      for (let i = glow.length - 2; i >= 0; i--) {
        if (!glow[i].up) { glow[i].up = new THREE.WebGLRenderTarget(glow[i].width, glow[i].height, { type: THREE.HalfFloatType, depthBuffer: false }); const old = glow[i], extra = old.up; old.addEventListener('dispose', () => extra.dispose()); }
        const low = i === glow.length - 2 ? glow[i + 1] : glow[i + 1].up;
        picture.value = low.texture; other.value = glow[i].texture; step1.value.set(1 / low.width, 1 / low.height);
        draw2d(upPass, glow[i].up);
      }
      other.value = glow[0].up.texture;
      ray.copy(camera.position).addScaledVector(u.uSun.value, 100).project(camera);
      last.uniforms.a.value = film.texture; last.uniforms.sun.value.set(ray.x * 0.5 + 0.5, ray.y * 0.5 + 0.5);
      last.uniforms.rays.value = [0.3, 0.12, 0, 0.16, 0.02, 0.16][Math.round(p)] * u.uSunSize.value;
      last.uniforms.shade.value = narrow ? 0.4 : mix(0.75, 1, smooth(0, 1, p)) * (1 - smooth(3.2, 3.7, p) + smooth(4.3, 4.8, p) * 0.7);
      last.uniforms.light.value = value('light', p); last.uniforms.low.value = narrow ? 0.8 : 1 - smooth(0.3, 1, p); last.uniforms.clean.value = smooth(3.4, 3.9, p) * (1 - smooth(4.2, 4.6, p)); last.uniforms.fade.value = calm ? 1 : clamp(began / 1.6);
      draw2d(last, null);
      return { code: code5, light: smooth(3.35, 3.7, p) * (1 - smooth(4.2, 4.5, p)), life: countLife(), names: labels };
    }
  };
}
