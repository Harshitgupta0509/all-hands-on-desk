import * as THREE from 'three';
import * as M from '../shared/map.js';
import { C, Kit, buildProps, buildWalls, buildChair, buildMover, buildDesk, buildRider, person, floors, textTex, rangoli } from './props.js';

const lerp = (a, b, t) => a + (b - a) * t, lerp2 = (a, b, t) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * t, wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

export class Office {
  constructor(el) {
    this.el = el; const r = this.r = new THREE.WebGLRenderer({ canvas: el, antialias: true, powerPreference: 'high-performance' });
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; this.ratio = Math.min(devicePixelRatio || 1, 2);
    const s = this.s = new THREE.Scene(); s.background = new THREE.Color('#d9e6cf');
    this.cam = new THREE.PerspectiveCamera(50, 1, 0.5, 90);
    this.hemi = new THREE.HemisphereLight('#fff6e0', '#b99a78', 2.1); s.add(this.hemi);
    this.sun = new THREE.DirectionalLight('#ffdfae', 2.3); const sh = this.sun.shadow; this.sun.castShadow = true; sh.mapSize.set(1024, 1024); sh.camera.left = sh.camera.bottom = -13; sh.camera.right = sh.camera.top = 13; sh.camera.far = 50; sh.bias = -0.0006; sh.normalBias = 0.03; s.add(this.sun, this.sun.target);
    this.lamp = new THREE.PointLight('#ffd58a', 0, 9, 1.2); s.add(this.lamp); this.aim = 0;
    this.desks = []; this.snaps = []; this.off = null; this.look = new THREE.Vector3(); this.yaw = 0; this.shake = 0; this.follow = 0; this.mine = -1; this.dark = this.gustTo = -99; this.wind = 0; this.idle = 0; this.puddles = new Map(); this.seat = -1; this.slow = 0; this.frames = 0;
    this.use(false); this.effects(); this.last = performance.now(); addEventListener('resize', () => this.size()); this.size();
    new ResizeObserver(() => this.size()).observe(el);
  }
  size() { const w = this.el.clientWidth, h = this.el.clientHeight; if (!w || !h) return; this.r.setPixelRatio(this.ratio); this.r.setSize(w, h, false); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); this.dist = Math.max(11.5, Math.min(20, (this.map?.wide ? 11.2 : 9.8) / (0.933 * w / h))); }
  decal(tex, x, y, w, h, rot = 0, o = {}) { // flat on the floor; "up" in the picture points along rot
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshLambertMaterial({ map: tex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, ...o }));
    m.rotation.set(-Math.PI / 2, 0, rot - Math.PI / 2); m.position.set(x, 0.012, -y); m.receiveShadow = true; m.renderOrder = 1; this.g.add(m); return m;
  }
  poster(tex, x, y, h, w, t, ry) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, t), new THREE.MeshLambertMaterial({ map: tex })); m.position.set(x, h, -y); m.rotation.y = ry; this.g.add(m); return m; }
  // One office at a time: each size and level is built when needed and the old one is freed.
  use(wide, level = 1) {
    const map = M.office(wide, level); if (this.map === map) return; this.map = map; this.setPuddles([]);
    if (this.g) { this.s.remove(this.g); this.g.traverse((o) => { o.geometry?.dispose(); if (o.material?.map) { o.material.map.dispose(); o.material.dispose(); } }); }
    this.g = new THREE.Group(); this.s.add(this.g); this.building(map); this.setPuddles(this.map.PUDDLES.map(([x, y, r], id) => ({ id, x, y, r, until: 1e9 }))); this.size();
  }
  building(M) {
    const s = this.g, Y = M.y, L = M.LW; ['terrazzo', 'mosaic', 'oxide', 'checker'].forEach((n, i) => {
      const t = floors[n](); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(16, L / 3);
      const m = new THREE.Mesh(new THREE.PlaneGeometry(48, L), new THREE.MeshLambertMaterial({ map: t })); m.rotation.x = -Math.PI / 2; m.position.set(24, 0, -(L / 2 + i * L)); m.receiveShadow = true; s.add(m);
    });
    s.add(buildWalls(M.WALLS, M.H), buildProps(M.PROPS));
    const P = Math.PI, floorText = (l, x, y, rot, fg = 'rgba(70,45,30,.62)') => this.decal(textTex(l, { fg }), x, Y(y), 6.4, 2, rot);
    floorText(['RECEPTION', 'स्वागत'], 13.2, 5, 0); floorText(['ACCOUNTS', 'लेखा विभाग'], 36, 15.6, P); floorText(['RECORD ROOM', 'अभिलेख कक्ष'], 10.6, 25, 0, 'rgba(255,232,190,.7)'); floorText(['CANTEEN', 'जलपान गृह'], 37.8, 35.2, P);
    this.decal(rangoli(), 7.6, Y(5), 3.6, 3.6);
    const arrow = new THREE.Shape([[0, 0.55], [0.7, -0.1], [0.7, -0.5], [0, 0.12], [-0.7, -0.5], [-0.7, -0.1]].map((p) => new THREE.Vector2(...p))), am = new THREE.MeshLambertMaterial({ color: C.marigold, transparent: true, opacity: 0.85, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), spots = [];
    for (let d = 18; d < M.LENGTH - 6; d += 7) spots.push(d); const ar = new THREE.InstancedMesh(new THREE.ShapeGeometry(arrow), am, spots.length), mt = new THREE.Matrix4();
    spots.forEach((d, i) => { const [x, y] = M.at(d); mt.makeRotationFromEuler(new THREE.Euler(-P / 2, 0, M.heading(d, 1, 2) - P / 2)).setPosition(x, 0.014, -y); ar.setMatrixAt(i, mt); }); ar.renderOrder = 1; s.add(ar);
    // Start and finish arches with marigold garlands
    const k = new Kit(); const line = (x, y0, y1) => { for (let i = 0; i < (y1 - y0) * 2; i++) for (let j = 0; j < 2; j++) k.at(x + j * 0.35, y0 + i * 0.5 + 0.25).box(0.35, 0.012, 0.5, (i + j) % 2 ? C.dark : C.white); };
    line(5.6, 0.1, L - 0.1); line(3.4, L * 3 + 0.2, L * 4 - 0.2);
    const half = L / 2 - 0.3, nb = Math.round(half * 10); for (const [x, y] of [[5.8, Y(5)], [3.6, Y(35)]]) { k.at(x, y); for (const q of [-half, half]) k.box(0.3, 3.3, 0.3, C.teak, 0, 0, q); k.box(0.24, 0.3, half * 2 + 0.3, C.teakDk, 0, 3.2); for (let i = 0; i <= nb; i++) { const z = 0.1 - half + i * 0.2, sag = Math.abs(Math.sin(i * P / 7.67)) * 0.42; k.ball(0.115, i % 2 ? C.marigold : C.saffron, 0, 3.12 - sag, z); } }
    // Punch-out machine beside the exit
    k.at(3.1, Y(31.1)).box(0.7, 1.2, 0.5, C.almirah, 0, 0, 0, 0, 0.05).box(0.6, 0.6, 0.4, C.ink, 0, 1.2, 0, 0, 0.05).box(0.03, 0.3, 0.28, '#7ff0b0', 0.3, 1.35);
    for (const [x, y] of [[10, 0.35], [34, 0.35], [44, 39.7]]) k.at(x, Y(y)).box(1.2, 0.08, 0.1, C.white, 0, 2.0); s.add(k.areas());
    this.poster(textTex(['EXIT · बाहर'], { bg: '#c43a2c', fg: '#fff6dc', h: 220, size: 150 }), 3.74, Y(35), 3.75, 4.4, 0.95, P / 2);
    this.poster(textTex(['GOOD MORNING · सुप्रभात'], { bg: '#26406f', fg: '#ffd36b', h: 200, size: 108 }), 5.66, Y(5), 3.72, 4.6, 0.9, -P / 2);
    const po = (l, o, ...a) => this.poster(textTex(l, { border: o.fg, ...o }), ...a);
    po(['SILENCE PLEASE', 'कृपया शांति बनाए रखें'], { bg: '#fdf8ea', fg: '#b3261e' }, 47.97, Y(6), 1.55, 3.4, 1.06, -P / 2); po(['WORK IS WORSHIP', 'कर्म ही पूजा है'], { bg: '#26406f', fg: '#ffd36b' }, 47.97, Y(26), 1.55, 3.4, 1.06, -P / 2);
    po(['FILES MUST NOT RUN', 'neither should you'], { bg: '#ffd36b', fg: '#6b2a1a' }, 0.03, Y(16), 1.55, 3.4, 1.06, P / 2); po(['SAVE ELECTRICITY', 'बिजली बचाइए'], { bg: '#2e7d5b', fg: '#fff6dc' }, 0.03, Y(24), 1.55, 3.2, 1, P / 2);
    po(['LUNCH 1:00 TO 1:30', 'means 1:00 to 2:45'], { bg: '#fdf8ea', fg: '#26406f' }, 40, L * 4 - 0.03, 1.55, 3.2, 1, 0); po(['PUNCTUALITY PAYS', 'समय का पालन करें'], { bg: '#fdf8ea', fg: '#2e7d5b' }, 21, 0.03, 1.55, 3.2, 1, P);
    // Evening light through the windows, and ceiling-fan shadows turning on the floor
    const lm = new THREE.MeshBasicMaterial({ color: '#ffcf70', transparent: true, opacity: 0.17, depthWrite: false }), lg = new THREE.ShapeGeometry(new THREE.Shape([[0, 0], [1.3, 0], [3.1, 3.2], [1.8, 3.2]].map((p) => new THREE.Vector2(...p))));
    for (const x of [7, 16.5, 27, 36, 42]) for (const d of [0, 1.6]) { const m = new THREE.Mesh(lg, lm); m.rotation.x = -P / 2; m.position.set(x + d, 0.016, -0.2); m.renderOrder = 2; s.add(m); } this.sunPatch = lm;
    const f = []; for (let i = 0; i < 3; i++) { const b = new THREE.Shape(), a = i * 2.094, c = Math.cos(a), n = Math.sin(a), q = (r, w) => new THREE.Vector2(c * r - n * w, n * r + c * w); b.moveTo(...q(0.1, -0.1).toArray()); for (const v of [q(1.7, -0.2), q(1.7, 0.2), q(0.1, 0.1)]) b.lineTo(v.x, v.y); f.push(b); }
    const fm = new THREE.MeshBasicMaterial({ color: '#2a1c14', transparent: true, opacity: 0.13, depthWrite: false }), fg = new THREE.ShapeGeometry(f); this.fanMat = fm;
    this.fans = [[10, 5], [26, 5.5], [40, 5], [34, 15.5], [24, 14.5], [10, 15], [14, 25], [30, 25.5], [41, 25], [36, 35], [27, 35.4], [14, 35.5]].map(([x, y]) => { const m = new THREE.Mesh(fg, fm); m.rotation.x = -P / 2; m.position.set(x, 0.02, -Y(y)); m.renderOrder = 2; s.add(m); return m; });
    this.movers = M.MOVERS.map((m) => { const g = buildMover(m.k); if (m.k === 'peon') g.scale.setScalar(1.45); if (m.k === 'gate') g.scale.z = m.hd / 1.05; s.add(g); return g; });
    const wk = new Kit(); person(wk, 5, '#c9b48a', 0, 0, 0.95, P / 2); const w = wk.mesh(); w.scale.setScalar(1.35); w.position.y = 0.05; this.movers[1].add(w);
    const ch = buildChair(); this.chairs = M.CHAIRS.map(([x, y], i) => { const c = i ? ch.clone() : ch; c.position.set(x, 0, -y); s.add(c); return c; });
    const pts = []; for (let i = 0; i < 40; i++) { const a = i / 40 * P * 2, r = 1 + 0.1 * Math.sin(a * 3) + 0.07 * Math.sin(a * 5 + 1); pts.push(new THREE.Vector2(Math.cos(a) * r, Math.sin(a) * r)); }
    this.pg = new THREE.ShapeGeometry(new THREE.Shape(pts)); this.pm = [['#a35f2c', 0.92, 1], ['#c98449', 0.75, 0.82], ['#f0cda0', 0.5, 0.2]].map(([color, opacity]) => new THREE.MeshLambertMaterial({ color, transparent: true, opacity, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 }));
  }
  effects() {
    const N = this.N = 520; this.pt = Array.from({ length: N }, () => ({ life: 0 })); this.pn = 0;
    const g = this.pgeo = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3)); g.setAttribute('a', new THREE.BufferAttribute(new Float32Array(N * 2), 2)); g.setAttribute('c', new THREE.BufferAttribute(new Float32Array(N * 3), 3));
    this.pmat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { px: { value: 1 } }, vertexShader: 'attribute vec2 a;attribute vec3 c;uniform float px;varying float v;varying vec3 k;void main(){v=a.y;k=c;vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;gl_PointSize=a.x*px/-p.z;}', fragmentShader: 'varying float v;varying vec3 k;void main(){vec2 q=gl_PointCoord-.5;float d=length(q);float s=smoothstep(.5,.18,d);gl_FragColor=vec4(k*(.9+.1*smoothstep(.3,-.4,q.y)),v*s);\n#include <colorspace_fragment>\n}' });
    const p = new THREE.Points(g, this.pmat); p.frustumCulled = false; p.renderOrder = 5; this.s.add(p);
    const Q = this.Q = 700; this.qn = 0; const sg = this.sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(Q * 18), 3)); const sk = new THREE.Mesh(sg, new THREE.MeshBasicMaterial({ color: '#3a2417', transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide })); sk.frustumCulled = false; sk.renderOrder = 3; this.s.add(sk);
    const flat = (pts, col, op) => { const g = new THREE.ShapeGeometry(new THREE.Shape(pts.map((p) => new THREE.Vector2(...p)))); g.rotateX(-Math.PI / 2); const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: op, depthWrite: false })); m.renderOrder = 4; m.visible = false; this.s.add(m); return m; };
    this.pushArrow = flat([[1.25, -0.16], [2, -0.16], [2, -0.42], [2.75, 0], [2, 0.42], [2, 0.16], [1.25, 0.16]], '#fff', 0.95); // where your spray sends the desk
    this.rollArrow = flat([[1.35, -0.5], [1.8, 0], [1.35, 0.5], [1.6, 0.5], [2.05, 0], [1.6, -0.5]], '#ffffff', 0.75); // where the desk is rolling
  }
  puff(x, y, h, vx, vy, size, life, col = 0xffffff, al = 0.8, up = 0.5) { const p = this.pt[this.pn = (this.pn + 1) % this.N]; Object.assign(p, { x, y, h, vx, vy, up, size, life, max: life, al, r: (col >> 16 & 255) / 255, g: (col >> 8 & 255) / 255, b: (col & 255) / 255 }); }
  burst(i, n = 14, col = 0xf2dfb8) { const d = this.desks[i]; if (d) for (let j = 0; j < n; j++) { const a = Math.random() * 6.28, v = 1 + Math.random() * 3; this.puff(d.x + Math.cos(a), d.y + Math.sin(a) * 0.7, 0.4, Math.cos(a) * v, Math.sin(a) * v, 0.35, 0.55, col, 0.85, 1.2); } }
  confetti(x, y) { for (let j = 0; j < 130; j++) { const a = Math.random() * 6.28, v = Math.random() * 4; this.puff(x, y, 2.5, Math.cos(a) * v, Math.sin(a) * v, 0.22, 2.2, [0xf5a31c, 0xe8742a, 0xffd36b, 0xe23f6d][j % 4], 1, 2.5 * Math.random()); } }
  setPuddles(l) { for (const g of this.puddles.values()) this.s.remove(g); this.puddles.clear(); l.forEach((p) => this.addPuddle(p)); }
  addPuddle(p) { if (this.puddles.has(p.id)) return; const g = new THREE.Group(); this.pm.forEach((m, i) => { const q = new THREE.Mesh(this.pg, m); q.scale.setScalar([1, 0.86, 0.17][i]); q.position.set(i === 2 ? -0.4 : 0, i === 2 ? 0.36 : 0, 0); q.renderOrder = 2; q.receiveShadow = true; g.add(q); }); g.rotation.set(-Math.PI / 2, 0, p.id * 1.7); g.position.set(p.x, 0.017, -p.y); g.userData = { ...p, grow: this.now ?? 0 }; g.scale.setScalar(p.until > 1e8 ? p.r : 0.01); this.s.add(g); this.puddles.set(p.id, g); }
  // ---- race
  load(race) {
    for (const d of this.desks) { this.s.remove(d.g); d.body.geometry.dispose(); d.riders.forEach((r) => r.geometry.dispose()); d.tag.material.map.dispose(); }
    this.use(race.wide, race.level); this.off = null; this.snaps = []; this.setPuddles(race.puddles); this.dark = this.gustTo = -99; this.idle = 0; this.sg.attributes.position.array.fill(0); this.sg.attributes.position.needsUpdate = true;
    this.desks = race.desks.map((c, i) => { const d = { ...c, rot: race.rot, x: this.map.START[i][0], y: this.map.START[i][1], a: 0, s: 2, fire: 0, lock: 0, aims: [], tanks: [], tilt: 0, roll: 0, vx: 0, vy: 0 }; this.model(d); return d; });
    this.push(race.snap); this.snapCam = true; this.warm();
  }
  // Draw the whole office once during the countdown. Otherwise each room is sent to
  // the graphics chip the first time it comes into view, which stutters at the corners.
  warm() {
    const all = []; this.s.traverse((o) => { if (o.frustumCulled) { all.push(o); o.frustumCulled = false; } });
    this.r.render(this.s, this.cam); for (const o of all) o.frustumCulled = true;
  }
  model(d) {
    if (d.bot) d.seats = [0, 4, 3, 1].map((look) => ({ look }));
    if (d.g) { this.s.remove(d.g); d.body.geometry.dispose(); d.riders.forEach((r) => r.geometry.dispose()); d.tag.material.map.dispose(); }
    d.g = new THREE.Group(); d.body = new THREE.Group(); d.body.geometry = { dispose() {} }; d.body.add(buildDesk(d.color, d.seats.length, d.rot)); d.riders = d.seats.map((s, i) => { const r = buildRider(s.look, M.PLAYER_COLORS[i]); d.body.add(r); return r; }); d.g.add(d.body);
    d.aims = d.seats.map((_, i) => M.slice(d.seats.length, i, d.rot).mid); d.shown = [...d.aims];
    const t = new THREE.Sprite(new THREE.SpriteMaterial({ map: textTex([d.name], { w: 512, h: 128, bg: d.color, fg: '#fff', size: 70, border: '#fff' }), depthTest: false, transparent: true })); t.scale.set(2.1, 0.525, 1); t.position.y = 2.7; t.renderOrder = 7; d.tag = t; d.g.add(t); this.s.add(d.g);
  }
  seats(i, seats, rot) { const d = this.desks[i]; if (d) { d.seats = seats; d.rot = rot; this.model(d); } }
  push(s) { const now = performance.now() / 1000, o = now - s[0]; if (this.off === null || Math.abs(o - this.off) > 0.6) { this.off = o; this.snaps = []; } else this.off += (o - this.off) * (o < this.off ? 0.12 : 0.02); if (this.snaps.length && s[0] <= this.snaps.at(-1)[0]) return; this.snaps.push(s); if (this.snaps.length > 30) this.snaps.shift(); }
  // Server time as this phone sees it, a tenth of a second behind so there is
  // always a newer snapshot to glide towards.
  time() { return this.off === null ? 0 : performance.now() / 1000 - this.off - 0.1; }
  sample(t) {
    const S = this.snaps; if (!S.length) return; let i = S.length - 1; while (i > 0 && S[i][0] > t) i--;
    const a = S[i], b = S[i + 1] ?? a, u = b === a ? 0 : Math.max(0, Math.min(1, (t - a[0]) / (b[0] - a[0])));
    this.desks.forEach((d, k) => { const p = a[1][k], q = b[1][k]; if (!p) return; const v = Math.hypot(q[0] - p[0], q[1] - p[1]) > 1.6 ? 1 : u; d.x = lerp(p[0], q[0], v); d.y = lerp(p[1], q[1], v); d.a = lerp(p[2], q[2], v); d.s = lerp(p[3], q[3], v); d.pen = q[4]; d.wet = p[5]; d.fire = d.lock = 0; if (p[6].length !== d.seats.length) return; p[6].forEach((n, j) => { d.fire |= (n & 1) << j; d.lock |= (n >> 1 & 1) << j; d.tanks[j] = (n >> 2 & 31) / 31; d.aims[j] = (n >> 7) / 1024 * Math.PI * 2; }); });
    this.chairs.forEach((c, k) => { const p = a[2][k], q = b[2][k]; if (!p) return; const v = Math.hypot(q[0] - p[0], q[1] - p[1]) > 1.2 ? 1 : u; c.position.set(lerp(p[0], q[0], v), 0, -lerp(p[1], q[1], v)); c.rotation.y = lerp(p[2], q[2], v); });
  }
  frame(myFire = 0) {
    const n = performance.now(), dt = Math.min(0.05, (n - this.last) / 1000), raw = n - this.last; this.last = n; const now = this.now = n / 1000;
    // Keep it smooth on slower phones: drop resolution, never frame rate.
    if (raw < 250 && document.visibilityState === 'visible') { this.slow += raw; if (++this.frames === 60) { const avg = this.slow / 60, full = this.full ??= this.ratio;
      if (this.tried && avg > this.tried * 0.9) { this.ratio = full; this.fixed = true; this.size(); } // no faster (battery saver caps the frame rate), so keep it sharp
      this.tried = 0; if (!this.fixed && avg > 21 && this.ratio > 1) { this.tried = avg; this.ratio = Math.max(1, this.ratio * 0.75); this.size(); } this.slow = this.frames = 0; } }
    const t = this.desks.length ? this.time() : now; if (this.desks.length) this.sample(t);
    this.movers.forEach((m, i) => { const q = this.map.MOVERS[i], [x, y] = q.at(Math.max(0, t)); if (q.k === 'peon') { const dy = q.at(t + 0.1)[1] - y; m.rotation.y = dy > 0 ? Math.PI / 2 : -Math.PI / 2; m.position.y = Math.abs(Math.sin(now * 8)) * 0.05; } m.position.x = x; m.position.z = -y; }); this.fans.forEach((f, i) => { f.rotation.z = now * (this.isDark ? 0.8 : 4.2) + i; });
    for (const [id, g] of this.puddles) { const u = g.userData; if (t > u.until) { this.s.remove(g); this.puddles.delete(id); continue; } const q = u.until > 1e8 ? 1 : Math.min(1, (now - u.grow) * 2.4) * Math.min(1, Math.max(0.01, (u.until - t) * 1.5)); g.scale.setScalar(u.r * q); }
    this.desks.forEach((d, i) => {
      const fire = i === this.mine && this.seat >= 0 ? (d.fire & ~(1 << this.seat)) | (myFire && !(d.lock >> this.seat & 1) ? 1 << this.seat : 0) : d.fire, c = Math.cos(d.a), s = Math.sin(d.a);
      const vx = (d.x - (d.px ?? d.x)) / Math.max(dt, 0.001), vy = (d.y - (d.py ?? d.y)) / Math.max(dt, 0.001), sp = Math.hypot(vx, vy);
      const kf = 1 - Math.exp(-7 * dt), fwd = vx * c + vy * s, side = -vx * s + vy * c; d.vf = lerp(d.vf ?? 0, fwd, kf); d.vs = lerp(d.vs ?? 0, side, kf); d.speed = Math.hypot(d.vf, d.vs);
      d.tilt = lerp(d.tilt, Math.max(-0.09, Math.min(0.09, (fwd - d.vf) * 0.045)), kf); d.roll = lerp(d.roll, Math.max(-0.1, Math.min(0.1, d.vs * 0.03)), kf);
      d.g.position.set(d.x, 0, -d.y); d.g.rotation.y = d.a; d.body.rotation.set(d.roll, 0, d.tilt); d.body.position.y = sp > 1 && !d.wet ? Math.abs(Math.sin(now * 19 + i)) * 0.012 * Math.min(1, sp / 5) : 0; d.tag.visible = i !== this.mine;
      d.riders.forEach((r, j) => { const want = i === this.mine && j === this.seat ? this.aim : d.aims[j]; d.shown[j] += wrap(want - d.shown[j]) * (1 - Math.exp(-22 * dt)); r.rotation.y = d.shown[j]; const on = fire >> j & 1; r.position.set(on ? -0.05 * Math.cos(d.shown[j]) : 0, 0, on ? 0.05 * Math.sin(d.shown[j]) : 0); });
      d.acc = (d.acc ?? 0) + dt * 36; const em = Math.floor(d.acc); d.acc -= em;
      for (let k = 0; k < d.riders.length; k++) if (fire >> k & 1) { const w = d.a + d.shown[k], wc = Math.cos(w), ws = Math.sin(w); for (let j = 0; j < em; j++) { const q = (Math.random() - 0.5) * 0.4, v = 4 + Math.random() * 1.8; this.puff(d.x + wc * 1.5, d.y + ws * 1.5, 1.05, vx * 0.45 + (wc - ws * q) * v, vy * 0.45 + (ws + wc * q) * v, 0.44, 0.62 + Math.random() * 0.2, 0xffffff, 0.62, -0.5); } }
      if (d.wet && sp > 1 && Math.random() < dt * 30) this.puff(d.x, d.y, 0.1, vx * 0.3 + Math.random() * 2 - 1, vy * 0.3 + Math.random() * 2 - 1, 0.16, 0.4, 0xb8713a, 0.9, 1.4);
      d.trail = (d.trail ?? 0) + sp * dt; if (sp < 14 && d.trail > 0.16 && (sp > 3.4 || d.wet)) { d.trail = 0; const q = Math.atan2(vy, vx), qc = Math.cos(q), qs = Math.sin(q); for (const w of [-0.5, 0.5]) this.skid(d.x - 0.6 * qc - w * qs, d.y - 0.6 * qs + w * qc, q, 0.2); }
      d.px = d.x; d.py = d.y;
    });
    const Z = this.map.WIND; if (Math.random() < dt * 14) this.puff(Z.x0 + Math.random() * 3.6, Z.y0 + 1.5, 0.4 + Math.random(), 0, 7, 0.12, 1.1, 0xffffff, 0.75, 0);
    if (this.gustTo > t && this.desks[this.follow]) { const d = this.desks[this.follow], h = this.map.heading(d.s), q = this.gustDir; for (let i = 0; i < 2; i++) { const f = Math.random() * 12 - 4; this.puff(d.x + Math.cos(h) * f + Math.sin(h) * 4 * q, d.y + Math.sin(h) * f - Math.cos(h) * 4 * q, 0.3 + Math.random(), -Math.sin(h) * 9 * q, Math.cos(h) * 9 * q, 0.14, 0.8, 0xffffff, 0.8, 0); } }
    this.particles(dt); this.camera(dt, now, t); this.r.render(this.s, this.cam);
  }
  skid(x, y, a, l) { const c = Math.cos(a) * l, s = Math.sin(a) * l, w = 0.035, nx = -Math.sin(a) * w, ny = Math.cos(a) * w, h = 0.018, A = [x - c + nx, y - s + ny], B = [x - c - nx, y - s - ny], D = [x + nx, y + ny], E = [x - nx, y - ny], at = this.sg.attributes.position; at.array.set([A, B, D, D, B, E].flatMap((p) => [p[0], h, -p[1]]), this.qn * 18); this.qn = (this.qn + 1) % this.Q; at.needsUpdate = true; }
  particles(dt) {
    const P = this.pgeo.attributes, a = P.position.array, b = P.a.array, c = P.c.array;
    this.pt.forEach((p, i) => { if (p.life <= 0) { b[i * 2 + 1] = 0; b[i * 2] = 0; return; } p.life -= dt; const k = Math.exp(-2.6 * dt); p.vx *= k; p.vy *= k; p.x += p.vx * dt; p.y += p.vy * dt; p.h = Math.max(0.06, p.h + p.up * dt); if (p.up > 0.9) p.up -= 5 * dt; const u = 1 - p.life / p.max; a[i * 3] = p.x; a[i * 3 + 1] = p.h; a[i * 3 + 2] = -p.y; b[i * 2] = p.size * (p.al < 0.7 ? 1 + u * 2.6 : 1); b[i * 2 + 1] = p.al * (1 - u * u); c[i * 3] = p.r; c[i * 3 + 1] = p.g; c[i * 3 + 2] = p.b; });
    P.position.needsUpdate = P.a.needsUpdate = P.c.needsUpdate = true; this.pmat.uniforms.px.value = this.el.height / (2 * Math.tan(this.cam.fov * Math.PI / 360));
  }
  camera(dt, now, t) {
    const d = this.desks[this.follow]; let x, y, h, dist = this.dist, el = 0.93;
    if (d && !this.idle) { [x, y] = [d.x, d.y]; const a = this.map.at(d.s - 1), b = this.map.at(d.s + 7); h = Math.atan2(b[1] - a[1], b[0] - a[0]); if (d.s > this.map.LENGTH - 6) h = Math.PI; }
    else { const s = 6 + (now * 1.6) % (this.map.LENGTH - 14);[x, y] = this.map.at(s); const a = this.map.at(s - 2), b = this.map.at(s + 8); h = Math.atan2(b[1] - a[1], b[0] - a[0]); el = 0.8; } // menu: a slow stroll through the office
    // The camera follows the corridor, not the desk's spin, so nobody gets dizzy.
    const kp = this.snapCam ? 1 : 1 - Math.exp(-9 * dt); 
    // Turns like a real camera on a spring: it eases in and out of every corner.
    if (this.snapCam) { this.yaw = h; this.yawV = 0; } else { const w = 4.6; this.yawV = (this.yawV ?? 0) + (w * w * wrap(h - this.yaw) - 2 * w * (this.yawV ?? 0)) * dt; this.yaw += this.yawV * dt; } this.snapCam = false;
    const ahead = d && !this.idle ? 2.3 : 1, tx = x + Math.cos(this.yaw) * ahead, ty = y + Math.sin(this.yaw) * ahead; this.look.x = lerp(this.look.x, tx, kp); this.look.z = lerp(this.look.z, -ty, kp);
    this.shake *= Math.exp(-8 * dt); const q = calm ? 0 : this.shake * 0.28, r = Math.cos(el) * dist; this.cam.position.set(this.look.x - Math.cos(this.yaw) * r + Math.sin(now * 71) * q, Math.sin(el) * dist + Math.sin(now * 83) * q, this.look.z + Math.sin(this.yaw) * r); this.cam.lookAt(this.look);
    this.sun.position.set(this.look.x - 7, 17, this.look.z + 9); this.sun.target.position.copy(this.look);
    this.isDark = this.dark > t; const L = lerp(this.lv ?? 1, this.isDark ? 0.05 : 1, 1 - Math.exp(-(this.isDark ? 14 : 5) * dt)); this.lv = L; this.hemi.intensity = 2.1 * L + 0.12; this.sun.intensity = 2.3 * L; this.lamp.intensity = (1 - L) * 26; this.s.background.setRGB(0.68 * L + 0.01, 0.78 * L + 0.015, 0.62 * L + 0.04); this.fanMat.opacity = 0.13 * L; this.sunPatch.opacity = 0.17 * L; if (d) this.lamp.position.set(d.x, 2.6, -d.y);
    const show = !!d && this.mine >= 0 && this.seat >= 0 && !this.idle; this.pushArrow.visible = show; this.rollArrow.visible = show && d.speed > 0.4;
    if (show) { const w = d.a + d.shown[this.seat] + Math.PI; this.pushArrow.position.set(d.x, 0.06, -d.y); this.pushArrow.rotation.y = w; this.pushArrow.material.color.set(M.PLAYER_COLORS[this.seat]); this.pushArrow.material.opacity = this.spraying ? 1 : 0.6; this.pushArrow.scale.setScalar(this.spraying ? 1.12 + 0.05 * Math.sin(now * 20) : 1); this.rollArrow.position.set(d.x, 0.05, -d.y); this.rollAt = lerp2(this.rollAt ?? 0, Math.atan2((d.vf ?? 0) * Math.sin(d.a) + (d.vs ?? 0) * Math.cos(d.a), (d.vf ?? 0) * Math.cos(d.a) - (d.vs ?? 0) * Math.sin(d.a)), 1 - Math.exp(-10 * dt)); this.rollArrow.rotation.y = this.rollAt; }
  }
}
