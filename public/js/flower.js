// A dahlia made of small points of light, drawn with WebGL.
// Each point knows two places: one in the flower, one in the QR code.

const COUNT = 90000;

// ---------- The flower ----------
function makeFlower() {
  const place = [], normal = [], color = [], seed = [];
  const add = (p, n, c) => { place.push(...p); normal.push(...n); color.push(...c); seed.push(Math.random()); };
  const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
  const dark = [0.8, 0.17, 0.04], orange = [1, 0.47, 0.2], light = [1, 0.88, 0.7];

  // petals: each one turns 137.5 degrees after the one before, like in nature
  const petals = 150;
  for (let i = 0; i < COUNT * 0.86; i++) {
    const k = Math.sqrt(Math.random()); // 0 in the center, 1 outside
    const petal = Math.floor(k * petals) / petals;
    const turn = Math.floor(k * petals) * 2.39996;
    const up = 1.45 - petal * 1.62; // the petals of the center stand, the others open
    const long = 0.16 + petal * 0.62;
    const u = Math.random(), side = Math.random() < 0.3 ? Math.sign(Math.random() - 0.5) * (1 - Math.random() * 0.08) : Math.random() * 2 - 1;
    const wide = (0.045 + petal * 0.125) * Math.sin(Math.PI * Math.min(1, u ** 1.35 * 0.86 + 0.1));
    const out = [Math.cos(turn) * Math.cos(up), Math.sin(up), Math.sin(turn) * Math.cos(up)];
    const across = [-Math.sin(turn), 0, Math.cos(turn)];
    const face = [-Math.cos(turn) * Math.sin(up), Math.cos(up), -Math.sin(turn) * Math.sin(up)];
    const cup = side * side * wide * 0.75 + u * u * 0.1 * petal; // hollow, like a spoon
    const root = 0.03 + petal * 0.16;
    const p = [0, 1, 2].map(j => out[j] * long * u + across[j] * wide * side + face[j] * cup + (j === 1 ? -petal * 0.12 : out[j] * root));
    const n = [0, 1, 2].map(j => face[j] - across[j] * side * 0.7);
    add(p, n, mix(mix(dark, orange, Math.min(1, u * 1.5 + petal * 0.25)), light, Math.abs(side) ** 4 * 0.55 + (u > 0.85 ? (u - 0.85) * 3 : 0)));
  }

  // stem and two leaves
  const curve = k => [0.10 * Math.sin(k * 2.4), -0.18 - k * 1.45, -0.12 * k];
  while (seed.length < COUNT * 0.9) {
    const k = Math.random(), a = Math.random() * 6.283, c = curve(k);
    add([c[0] + Math.cos(a) * 0.022, c[1], c[2] + Math.sin(a) * 0.022], [Math.cos(a), 0, Math.sin(a)], [0.22, 0.62, 0.38]);
  }
  while (seed.length < COUNT) {
    const one = Math.random() < 0.5 ? 1 : -1, u = Math.random(), v = Math.random() * 2 - 1;
    const c = curve(one > 0 ? 0.5 : 0.72), wide = 0.15 * Math.sin(Math.PI * u ** 0.8);
    const vein = Math.abs(v) < 0.05 || Math.abs((u * 9 + Math.abs(v) * 2) % 1) < 0.12;
    add([c[0] + one * u * 0.62, c[1] + u * 0.34 - u * u * 0.22 + Math.abs(v) * 0.03, c[2] + v * wide], [0, 1, 0.3], vein ? [0.6, 0.95, 0.7] : [0.14, 0.5, 0.29]);
  }
  return { place, normal, color, seed };
}

// ---------- The code: the points fill its dark squares ----------
function makeCode(code) {
  const places = [];
  if (!code) return new Array(COUNT * 2).fill(0);
  const size = code.getModuleCount(), squares = [];
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) if (code.isDark(y, x)) squares.push([x, y]);
  for (let i = 0; i < COUNT; i++) {
    const [x, y] = squares[i % squares.length];
    places.push(((x + Math.random()) / size - 0.5) * 2, (0.5 - (y + Math.random()) / size) * 2);
  }
  return places;
}

const VERTEX = `
  attribute vec3 place, normal, color;
  attribute vec2 square;
  attribute float seed;
  uniform float time, grow, change, ray, pixel;
  uniform vec2 center, unit, codeUnit;
  uniform mat3 turn;
  varying vec4 light;

  void main() {
    // the flower opens from its heart, and breathes
    float g = smoothstep(seed * 0.5, seed * 0.5 + 0.5, grow);
    float spin = (1.0 - g) * 5.0;
    vec3 p = place * g + normal * 0.010 * sin(time * 1.4 + seed * 6.28);
    p.xz = mat2(cos(spin), sin(spin), -sin(spin), cos(spin)) * p.xz;
    p.y -= (1.0 - g) * 0.6;
    vec3 v = turn * p;
    float near = 1.0 / (1.0 - v.z * 0.24);
    vec2 inFlower = v.xy * near;

    // from the flower to the code, in a whirl
    float m = smoothstep(seed * 0.4, seed * 0.4 + 0.6, change);
    float whirl = sin(m * 3.1416);
    vec2 inCode = square * codeUnit / unit;
    vec2 xy = mix(inFlower, inCode, m);
    float a = whirl * (1.2 + seed * 2.2);
    xy = mat2(cos(a), sin(a), -sin(a), cos(a)) * xy * (1.0 + whirl * (0.25 + seed * 0.7));

    // the ray of the scanner
    float far = xy.y - ray;
    float hit = exp(-far * far * 1400.0) * (1.0 - m) * g;
    float after = exp(-abs(far) * 5.0) * 0.45 * (1.0 - m) * g;
    xy.x += hit * sin(time * 40.0 + seed * 60.0) * 0.02;

    float shade = 0.34 + 0.95 * max(0.0, dot(normalize(turn * normal), normalize(vec3(-0.25, 0.45, 0.85))));
    shade *= 0.62 + 0.45 * smoothstep(-0.8, 0.7, v.z);
    vec3 lime = vec3(0.62, 1.0, 0.74);
    vec3 c = mix(color * shade, lime, clamp(hit + after, 0.0, 1.0));
    c = mix(c, lime, m * 0.9);
    light = vec4(c, mix(0.92, 0.9, m) * smoothstep(0.0, 0.25, g));

    gl_Position = vec4(center + xy * unit, -v.z * 0.4 * (1.0 - m), 1.0);
    gl_PointSize = pixel * (1.7 + seed * 1.1 + hit * 2.6) * mix(near, 1.25, m);
  }`;

const FRAGMENT = `
  precision mediump float;
  varying vec4 light;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    if (d > 0.5) discard;
    gl_FragColor = vec4(light.rgb, light.a);
  }`;

// The ray, the ring under the flower and the dust: a few lines more
const LINE_VERTEX = `attribute vec2 at; attribute vec4 paint; varying vec4 light; uniform float pixel;
  void main() { light = paint; gl_Position = vec4(at, 0.0, 1.0); gl_PointSize = 2.0 * pixel; }`;
const LINE_FRAGMENT = 'precision mediump float; varying vec4 light; void main() { gl_FragColor = light; }';

// ---------- Drawing ----------
function startFlower(code, words) {
  const canvas = document.getElementById('flower');
  const gl = canvas.getContext('webgl', { antialias: true, alpha: true });
  if (!gl) return null;

  function program(vertex, fragment) {
    const made = gl.createProgram();
    for (const [type, text] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, text);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(shader));
      gl.attachShader(made, shader);
    }
    gl.linkProgram(made);
    return made;
  }
  function buffer(program, name, values, size, how) {
    const place = gl.getAttribLocation(program, name), one = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, one);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(values), how || gl.STATIC_DRAW);
    return () => {
      gl.bindBuffer(gl.ARRAY_BUFFER, one);
      gl.enableVertexAttribArray(place);
      gl.vertexAttribPointer(place, size, gl.FLOAT, false, 0, 0);
      return one;
    };
  }

  const points = program(VERTEX, FRAGMENT), lines = program(LINE_VERTEX, LINE_FRAGMENT);
  const data = makeFlower();
  const buffers = [
    buffer(points, 'place', data.place, 3), buffer(points, 'normal', data.normal, 3), buffer(points, 'color', data.color, 3),
    buffer(points, 'seed', data.seed, 1), buffer(points, 'square', makeCode(code), 2)
  ];
  const lineAt = buffer(lines, 'at', [], 2, gl.DYNAMIC_DRAW), linePaint = buffer(lines, 'paint', [], 4, gl.DYNAMIC_DRAW);
  const set = {};
  for (const name of ['time', 'grow', 'change', 'ray', 'pixel', 'center', 'unit', 'codeUnit', 'turn']) set[name] = gl.getUniformLocation(points, name);
  const linePixel = gl.getUniformLocation(lines, 'pixel');

  const dust = Array.from({ length: 90 }, () => [Math.random() * 2 - 1, Math.random() * 2 - 1, 0.2 + Math.random()]);
  const mouse = { x: 0, y: 0, softX: 0, softY: 0 };
  addEventListener('mousemove', event => {
    mouse.x = event.clientX / innerWidth * 2 - 1;
    mouse.y = event.clientY / innerHeight * 2 - 1;
  });

  const begin = performance.now();
  let change = 0, goal = 0, from = 0, changeStart = 0, finish = null;
  let rayStart = begin + (calm ? 0 : 2300);

  function drawLines(list, type) { // list: [x, y, r, g, b, a]
    if (!list.length) return;
    gl.useProgram(lines);
    gl.uniform1f(linePixel, canvas.width / canvas.clientWidth);
    for (const [bind, a, b] of [[lineAt, 0, 2], [linePaint, 2, 6]]) {
      bind();
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(list.flatMap(one => one.slice(a, b))), gl.DYNAMIC_DRAW);
    }
    gl.drawArrays(type, 0, list.length);
  }

  function draw(now) {
    const page = canvas.getBoundingClientRect(); // changes when the page scrolls
    if (page.bottom < 0 && change === goal) return requestAnimationFrame(draw); // not visible: it sleeps
    const dpr = Math.min(devicePixelRatio || 1, 2);
    const w = Math.round(canvas.clientWidth * dpr), h = Math.round(canvas.clientHeight * dpr);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    gl.viewport(0, 0, w, h);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.BLEND);
    gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

    const time = calm ? 3 : (now - begin) / 1000;
    const grow = calm ? 1 : Math.min(1, time / 2.6);
    if (change !== goal) {
      const k = calm ? 1 : Math.min(1, (now - changeStart) / 1900);
      change = from + (goal - from) * (k * k * (3 - 2 * k));
      if (k === 1) { change = goal; if (finish) finish(); finish = null; }
    }

    // where the flower is: in the middle of the empty side of the page
    const box = document.getElementById('stage').getBoundingClientRect();
    const size = Math.min(box.height * 0.43, box.width * 0.37); // half of the flower, in pixels
    const cx = (box.left - page.left + box.width / 2) / page.width * 2 - 1, cy = 1 - (box.top - page.top + box.height / 2) / page.height * 2 + 0.06 * (1 - change);
    const ux = size / page.width * 2, uy = size / page.height * 2;
    const qrBox = document.querySelector('#qr svg') ? document.querySelector('#qr svg').clientWidth / 2 : size * 0.6;

    mouse.softX += (mouse.x - mouse.softX) * 0.05;
    mouse.softY += (mouse.y - mouse.softY) * 0.05;
    const y = time * 0.22 + mouse.softX * 0.5, x = 0.98 + Math.sin(time * 0.5) * 0.07 + mouse.softY * 0.25;
    const z = -0.16 + Math.sin(time * 0.37) * 0.04;
    // turn around y, lean to us (x), then a little on the side (z)
    const [cy1, sy, cx1, sx, cz, sz] = [Math.cos(y), Math.sin(y), Math.cos(x), Math.sin(x), Math.cos(z), Math.sin(z)];
    const mul = (a, b) => [0, 1, 2].map(r => [0, 1, 2].map(c => a[r][0] * b[0][c] + a[r][1] * b[1][c] + a[r][2] * b[2][c]));
    const m = mul(mul([[cz, -sz, 0], [sz, cz, 0], [0, 0, 1]], [[1, 0, 0], [0, cx1, -sx], [0, sx, cx1]]), [[cy1, 0, sy], [0, 1, 0], [-sy, 0, cy1]]);

    // the ray goes down in 3.4 s, waits, and starts again
    const turnTime = ((now - rayStart) / 1000) % 9;
    const on = !calm && now > rayStart && goal === 0 && change === 0 && turnTime < 3.4;
    const ray = on ? 0.98 - turnTime / 3.4 * 1.96 : 9;
    if (!calm && now > rayStart && goal === 0) {
      words.forEach(word => {
        const passed = on ? ray < Number(word.dataset.at) : true;
        word.classList.toggle('on', passed && turnTime < 8.5);
      });
    }

    // ---- dust and ring, behind
    gl.disable(gl.DEPTH_TEST);
    drawLines(dust.map(([a, b, speed]) => [((a + Math.sin(time * 0.2 * speed + b * 9) * 0.03 + 3) % 2) - 1, ((b + time * 0.018 * speed + 1) % 2) - 1, 0.56, 0.86, 0.65, 0.12 + 0.25 * speed * Math.abs(Math.sin(time * speed + a * 9))]), gl.POINTS);
    const ring = [], seen = 0.5 * grow * (1 - change);
    for (let i = 0; i < 120; i++) {
      const a = i / 120 * 6.2832 + time * 0.15, big = i % 10 === 0 ? 1.1 : 1.04;
      for (const r of [1, big]) ring.push([cx + Math.cos(a) * r * ux * 1.02, cy + Math.sin(a) * r * uy * 1.02, 0.56, 0.86, 0.65, seen * (i % 10 === 0 ? 0.9 : 0.35)]);
    }
    drawLines(ring, gl.LINES);

    // ---- the points
    gl.enable(gl.DEPTH_TEST);
    gl.useProgram(points);
    buffers.forEach(bind => bind());
    gl.uniform1f(set.time, time); gl.uniform1f(set.grow, grow); gl.uniform1f(set.change, change);
    gl.uniform1f(set.ray, ray); gl.uniform1f(set.pixel, dpr * size / 330);
    gl.uniform2f(set.center, cx, cy); gl.uniform2f(set.unit, ux, uy);
    gl.uniform2f(set.codeUnit, qrBox / page.width * 2, qrBox / page.height * 2);
    gl.uniformMatrix3fv(set.turn, false, [0, 1, 2].flatMap(c => [0, 1, 2].map(r => m[r][c])));
    gl.drawArrays(gl.POINTS, 0, COUNT);

    // ---- the ray, in front
    gl.disable(gl.DEPTH_TEST);
    if (on) {
      const ry = cy + ray * uy, wide = ux * 1.12, tall = uy * 0.2;
      const p = (dx, dy, a) => [cx + dx * wide, ry + dy, 0.62, 1, 0.74, a];
      drawLines([p(-1, 0, 0.3), p(1, 0, 0.3), p(-1, tall, 0), p(1, 0, 0.3), p(1, tall, 0), p(-1, tall, 0)], gl.TRIANGLES);
      drawLines([p(-1, -0.003, 1), p(1, -0.003, 1), p(-1, 0.003, 1), p(1, -0.003, 1), p(1, 0.003, 1), p(-1, 0.003, 1)], gl.TRIANGLES);
    }
    if (!calm || change !== goal) requestAnimationFrame(draw);
  }
  if (calm) words.forEach(word => word.classList.add('on'));
  requestAnimationFrame(draw);
  addEventListener('resize', () => { if (calm) requestAnimationFrame(draw); });

  return {
    change(toCode) {
      from = change; goal = toCode ? 1 : 0; changeStart = performance.now();
      if (!toCode) { rayStart = changeStart + 2600; words.forEach(word => word.classList.remove('on')); }
      if (calm) requestAnimationFrame(draw);
      return new Promise(resolve => { finish = resolve; });
    }
  };
}
