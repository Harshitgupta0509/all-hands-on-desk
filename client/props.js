// Every model and texture in the office is drawn in code: no downloads, one art style.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { PLAYER_COLORS, slice } from '../shared/map.js';

export const C = { mint: '#8fc0a4', mintDk: '#5f9379', cream: '#f5e8c8', teak: '#9a5f36', teakDk: '#6b3f24', teakLt: '#bd8150', rexine: '#8c2b30', steel: '#c4ccce', steelDk: '#879294', almirah: '#7d9488', file: '#c43a2c', buff: '#e6c98c', beige: '#e2d8bd', ink: '#26406f', chai: '#b8713a', marigold: '#f5a31c', saffron: '#e8742a', leaf: '#4e8f4a', leafDk: '#356b3a', clay: '#b9603a', paper: '#fdf8ea', dark: '#33302e', white: '#ffffff' };
const seeded = (s) => () => (s = (s * 16807) % 2147483647) / 2147483647;
const rnd = seeded(91);
export const mat = new THREE.MeshLambertMaterial({ vertexColors: true });

// Collects coloured shapes and bakes them into one mesh (= one draw call).
export class Kit {
  constructor() { this.g = []; this.m = new THREE.Matrix4(); }
  at(x, y, rot = 0, h = 0) { this.m = new THREE.Matrix4().makeRotationY(rot).setPosition(x, h, -y); return this; }
  add(geo, color, x = 0, h = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    const g = geo.index ? geo.toNonIndexed() : geo; for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
    g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)).setPosition(x, h, z)).applyMatrix4(this.m);
    const c = new THREE.Color(color), n = g.attributes.position.count, a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(a, 3)); this.g.push(g); return this;
  }
  // Base of the box sits at h
  box(w, h, d, color, x = 0, y = 0, z = 0, ry = 0, r = 0) { return this.add(r ? new RoundedBoxGeometry(w, h, d, 1, r) : new THREE.BoxGeometry(w, h, d), color, x, y + h / 2, z, 0, ry); }
  cyl(rt, rb, h, color, x = 0, y = 0, z = 0, seg = 14) { return this.add(new THREE.CylinderGeometry(rt, rb, h, seg), color, x, y + h / 2, z); }
  ball(r, color, x, y, z, sy = 1) { const g = new THREE.SphereGeometry(r, r < 0.13 ? 7 : 12, r < 0.13 ? 5 : 9); g.scale(1, sy, 1); return this.add(g, color, x, y, z); }
  mesh(cast = true, receive = true) { const m = new THREE.Mesh(mergeGeometries(this.g), mat); m.castShadow = cast; m.receiveShadow = receive; return m; }
  // For a whole building: one mesh per area, so rooms out of sight cost nothing to draw
  areas(size = 8) {
    const all = this.g, by = new Map(), out = new THREE.Group(), c = new THREE.Vector3();
    for (const g of all) { g.computeBoundingBox(); g.boundingBox.getCenter(c); const k = Math.floor(c.x / size) + '/' + Math.floor(c.z / size); by.has(k) ? by.get(k).push(g) : by.set(k, [g]); }
    for (const g of by.values()) { this.g = g; out.add(this.mesh()); } this.g = all; return out;
  }
}

const chaiGlass = (k, x, y, z) => k.cyl(0.055, 0.042, 0.13, C.chai, x, y, z, 8).cyl(0.057, 0.057, 0.03, C.cream, x, y + 0.12, z, 8);
const crt = (k, x, y, z, ry = 0) => { const s = Math.sin(ry), c = Math.cos(ry); k.box(0.24, 0.05, 0.24, C.beige, x, y, z, ry).box(0.4, 0.36, 0.46, C.beige, x, y + 0.05, z, ry, 0.04).box(0.02, 0.26, 0.35, '#2d4a44', x + 0.2 * c, y + 0.1, z - 0.2 * s, ry); };
const paper = (k, x, y, z, n = 1) => { for (let i = 0; i < n; i++) k.box(0.3, 0.05, 0.22, [C.buff, C.file, C.mint, C.paper][Math.floor(rnd() * 4)], x + (rnd() - 0.5) * 0.05, y + i * 0.052, z + (rnd() - 0.5) * 0.05, (rnd() - 0.5) * 0.5); };
function chairParts(k, x, z, ry, towel) {
  const s = Math.sin(ry), c = Math.cos(ry), p = (lx, lz) => [x + lx * c + lz * s, z - lx * s + lz * c];
  k.cyl(0.04, 0.04, 0.4, C.steelDk, x, 0.08, z, 6).box(0.56, 0.05, 0.08, C.dark, x, 0.05, z, ry).box(0.08, 0.05, 0.56, C.dark, x, 0.05, z, ry).box(0.52, 0.12, 0.52, C.rexine, x, 0.46, z, ry, 0.05);
  const b = p(-0.24, 0); k.box(0.1, 0.6, 0.5, C.rexine, b[0], 0.6, b[1], ry, 0.04);
  if (towel) k.box(0.15, 0.36, 0.4, C.white, b[0], 0.87, b[1], ry, 0.03);
}
const bundle = (k, x, y, z, s) => k.box(0.72 * s, 0.4 * s, 0.56 * s, rnd() < 0.72 ? C.file : C.buff, x, y, z, rnd() * 0.5 - 0.25, 0.08).box(0.75 * s, 0.05, 0.1, C.cream, x, y + 0.18 * s, z, 0).ball(0.08 * s, '#a52d22', x, y + 0.42 * s, z);

const MODELS = {
  reception(k, p) {
    k.box(p.w, 0.95, p.d, C.teak, 0, 0, 0, 0, 0.04).box(p.w + 0.12, 0.08, p.d + 0.12, C.cream, 0, 0.95);
    for (let i = -2; i <= 2; i++) k.box(0.78, 0.62, 0.04, C.teakLt, i * 0.95, 0.16, -p.d / 2);
    crt(k, -1.6, 1.03, 0.1, Math.PI / 2); k.box(0.62, 0.06, 0.42, C.ink, 0.1, 1.03, -0.1).box(0.56, 0.02, 0.38, C.paper, 0.1, 1.09, -0.1);
    k.box(0.32, 0.12, 0.24, '#b3261e', 1.2, 1.03, 0, 0, 0.03).cyl(0.09, 0.11, 0.06, C.paper, 1.2, 1.15, 0).box(0.42, 0.06, 0.08, '#b3261e', 1.2, 1.2, 0, 0, 0.02); // rotary phone
    k.cyl(0.02, 0.1, 0.09, C.marigold, 0.7, 1.03, -0.25); for (let i = 0; i < 5; i++) k.ball(0.1, i % 2 ? C.marigold : C.saffron, 2 + Math.cos(i * 1.3) * 0.12, 1.25, Math.sin(i * 1.3) * 0.12); k.cyl(0.14, 0.1, 0.18, C.marigold, 2, 1.03, 0);
  },
  sofa(k, p) { k.box(p.w, 0.36, p.d * 0.8, C.rexine, 0, 0.14, 0.1, 0, 0.08).box(p.w, 0.6, 0.28, C.rexine, 0, 0.36, -p.d / 2 + 0.16, 0, 0.09); for (const s of [-1, 1]) k.box(0.26, 0.5, p.d * 0.85, '#762228', s * (p.w / 2 - 0.13), 0.14, 0.06, 0, 0.07); for (let i = -1; i <= 1; i++) k.box(1.02, 0.12, 0.8, '#a2383d', i * 1.12, 0.46, 0.16, 0, 0.05); },
  cubicle(k, p) {
    const { w, d } = p; k.box(w, 1.15, 0.1, C.mint).box(0.1, 1.15, d, C.mint).box(w, 0.06, 0.14, C.teakDk, 0, 1.15).box(0.14, 0.06, d, C.teakDk, 0, 1.15);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const x = sx * w / 4, z = sz * d / 4, q = rnd();
      k.box(1.86, 0.07, 0.85, C.teakLt, x, 0.7, sz * 0.5, 0, 0.02).box(0.4, 0.7, 0.7, C.almirah, sx * 0.35, 0, sz * 0.48).box(0.06, 0.7, 0.75, C.steelDk, sx * (w / 2 - 0.12), 0, sz * 0.5);
      crt(k, x + 0.1, 0.77, sz * 0.4, sz > 0 ? -Math.PI / 2 : Math.PI / 2); k.box(0.42, 0.03, 0.16, C.beige, x + 0.1, 0.77, sz * 0.78);
      paper(k, x - 0.55, 0.77, sz * 0.5, 2 + Math.floor(q * 5)); chaiGlass(k, x + 0.6, 0.77, sz * 0.7);
      k.box(0.3, 0.24, 0.02, [C.marigold, C.paper, C.buff][Math.floor(q * 3)], x - 0.3, 0.86, sz * 0.07);
      chairParts(k, x + (q - 0.5) * 0.3, z + sz * 0.42, (sz > 0 ? Math.PI / 2 : -Math.PI / 2) + (q - 0.5), q > 0.62);
    }
  },
  printer(k, p) { k.box(p.w, 0.6, p.d, C.beige, 0, 0, 0, 0, 0.06).box(p.w * 0.96, 0.38, p.d * 0.92, '#cfc6a9', 0, 0.6, 0, 0, 0.06).box(0.7, 0.04, 0.5, C.dark, 0, 0.98).box(0.5, 0.03, 0.55, C.paper, 0.1, 0.72, p.d / 2 + 0.1).box(0.26, 0.05, 0.16, '#3d8a5a', -0.55, 0.98, 0.3); },
  watercooler(k) { k.box(0.72, 1.25, 0.72, C.steel, 0, 0.1, 0, 0, 0.05).box(0.76, 0.08, 0.76, C.steelDk, 0, 1.33).cyl(0.03, 0.03, 0.14, C.ink, -0.4, 0.8, -0.14, 6).cyl(0.03, 0.03, 0.14, C.file, -0.4, 0.8, 0.14, 6).box(0.24, 0.05, 0.6, C.steelDk, -0.42, 0.52); },
  almirah(k, p) {
    const n = 4, w = p.w / n; for (let i = 0; i < n; i++) {
      const x = (i + 0.5) * w - p.w / 2, col = i % 2 ? C.almirah : '#6f877c'; k.box(w - 0.05, 1.8, p.d, col, x, 0.06, 0, 0, 0.03);
      for (const s of [-1, 1]) k.box(0.02, 1.6, 0.02, '#4f635a', x, 0.15, s * p.d / 2).box(0.05, 0.22, 0.05, C.steel, x + 0.1, 0.9, s * (p.d / 2 + 0.02)).box(0.3, 0.14, 0.02, C.paper, x - 0.25, 1.45, s * (p.d / 2 + 0.01));
      if (i % 3) bundle(k, x, 1.86, 0, 0.9); else k.box(0.8, 0.32, 0.6, '#3f6f8a', x, 1.86, 0, 0.1, 0.03);
    }
  },
  files(k, p) { for (let x = -p.w / 2 + 0.42; x <= p.w / 2 - 0.3; x += 0.78) for (let z = -p.d / 2 + 0.36; z <= p.d / 2 - 0.25; z += 0.62) { const n = 1 + Math.floor(rnd() * 3.4); for (let i = 0; i < n; i++) bundle(k, x + (rnd() - 0.5) * 0.08, i * 0.4, z, 1); } },
  table(k, p) {
    k.cyl(p.r * 0.74, p.r * 0.74, 0.07, C.steel, 0, 0.76, 0, 26).cyl(0.07, 0.07, 0.76, C.steelDk, 0, 0).cyl(0.34, 0.38, 0.05, C.steelDk, 0, 0);
    for (let i = 0; i < 4; i++) { const a = i * 1.571 + 0.5, c = Math.cos(a), s = Math.sin(a); k.cyl(0.2, 0.2, 0.07, i % 2 ? C.marigold : C.saffron, c * 0.84, 0.44, s * 0.84).cyl(0.03, 0.12, 0.44, C.steelDk, c * 0.84, 0, s * 0.84, 6); chaiGlass(k, c * 0.52, 0.83, s * 0.52); }
    k.cyl(0.25, 0.2, 0.03, C.steel, 0, 0.83, 0); for (let i = 0; i < 3; i++) k.add(new THREE.ConeGeometry(0.1, 0.14, 3), '#c98a3c', Math.cos(i * 2.1) * 0.1, 0.93, Math.sin(i * 2.1) * 0.1, 0, i, 0); // samosas
  },
  chaistall(k, p) {
    k.box(p.w, 0.9, p.d, '#3f7f8c', 0, 0, 0, 0, 0.03).box(p.w + 0.1, 0.07, p.d + 0.1, C.steel, 0, 0.9);
    for (let i = 0; i < 12; i++) k.add(new THREE.BoxGeometry(p.w / 12, 0.05, 1.1), i % 2 ? C.cream : C.saffron, (i + 0.5) * p.w / 12 - p.w / 2, 2.05, -0.05, 0.3);
    for (const s of [-1, 1]) k.cyl(0.04, 0.04, 2, C.teakDk, s * (p.w / 2 - 0.08), 0, -0.5, 6);
    k.box(0.9, 0.12, 0.6, C.dark, -1.6, 0.97).ball(0.27, C.steel, -1.6, 1.3, 0, 0.85).cyl(0.03, 0.06, 0.3, C.steel, -1.28, 1.25, 0, 6).cyl(0.05, 0.05, 0.08, C.dark, -1.6, 1.52, 0);
    for (let i = 0; i < 6; i++) chaiGlass(k, -0.7 + i * 0.18, 0.97, 0.3); for (let i = 0; i < 3; i++) k.cyl(0.16, 0.16, 0.34, [C.buff, '#c98a3c', '#8a4f2a'][i], 1 + i * 0.45, 0.97, 0).cyl(0.17, 0.17, 0.06, C.file, 1 + i * 0.45, 1.31, 0);
  },
  cooler(k, p) { k.box(p.w, 1.3, p.d, '#dfe7e4', 0, 0.12, 0, 0, 0.05).box(p.w * 0.86, 0.08, 0.05, C.ink, 0, 1.2, -p.d / 2); k.add(new THREE.CylinderGeometry(0.46, 0.46, 0.05, 20), '#3b5f8c', 0, 0.72, -p.d / 2, Math.PI / 2); for (let i = -3; i <= 3; i++) k.box(p.w * 0.72, 0.025, 0.06, C.steel, 0, 0.72 + i * 0.12, -p.d / 2 - 0.04); },
  pillar(k) { k.cyl(0.42, 0.42, 1.3, C.mint, 0, 0, 0, 20).cyl(0.42, 0.42, 1.1, C.cream, 0, 1.3, 0, 20).cyl(0.45, 0.45, 0.08, C.teakDk, 0, 1.28, 0, 20).cyl(0.45, 0.45, 0.14, '#7c3327', 0, 0, 0, 20).box(0.05, 0.4, 0.3, C.paper, -0.41, 1.5); },
  crates(k, p) { const w = p.w / 2 - 0.03; for (const [x, z, h] of [[-1, -1, 0], [1, -1, 0], [-1, 1, 0], [1, 1, 0], [-0.4, -0.2, 1]]) k.box(w, 0.58, p.d / 2 - 0.03, h ? '#cfa36a' : '#bd8f57', x * p.w / 4, h * 0.6, z * p.d / 4, h * 0.3, 0.02).box(w + 0.01, 0.6, 0.1, C.buff, x * p.w / 4, h * 0.6, z * p.d / 4, h * 0.3); },
  cone(k) { for (const s of [-1, 1]) k.add(new THREE.BoxGeometry(0.46, 0.8, 0.03), '#ffd02e', 0, 0.4, s * 0.14, s * -0.32).add(new THREE.BoxGeometry(0.2, 0.2, 0.035), C.dark, 0, 0.42, s * 0.145, s * -0.32); },
  plant(k) { k.cyl(0.34, 0.24, 0.46, C.clay).cyl(0.37, 0.37, 0.08, '#cf7449', 0, 0.42); for (let i = 0; i < 11; i++) { const a = i * 2.4, r = 0.18 + (i % 3) * 0.1, g = new THREE.SphereGeometry(0.24, 7, 5); g.scale(0.55, 1.5, 0.2); k.add(g, i % 2 ? C.leaf : C.leafDk, Math.cos(a) * r, 0.78 + (i % 4) * 0.13, Math.sin(a) * r, Math.sin(a) * 0.7, -a, -Math.cos(a) * 0.7); } },
};
export function buildProps(list) {
  const k = new Kit(); for (const p of list) { k.at(p.x, p.y, 0); MODELS[p.k](k, p); }
  return k.areas();
}
export function buildWalls(walls, H) {
  const k = new Kit();
  for (const [x, y, w, d] of walls) {
    const outer = x < 0 || y < 0 || x > 48 || y > H, h = outer ? 2.3 : 1.25, e = 0.02; k.at(x, y);
    k.box(w, h * 0.56, d, C.mint).box(w - e, h * 0.44, d - e, C.cream, 0, h * 0.56).box(w + 0.05, 0.07, d + 0.05, C.teakDk, 0, h * 0.56 - 0.03).box(w + 0.08, 0.08, d + 0.08, C.teak, 0, h).box(w + 0.05, 0.14, d + 0.05, '#7c3327');
  }
  return k.areas();
}
export const buildChair = () => { const k = new Kit(); chairParts(k, 0, 0, 0, false); return k.mesh(); };
export function buildMover(kind) {
  const k = new Kit();
  if (kind === 'gate') { // folding steel shutter
    k.box(0.14, 0.1, 2.1, C.steelDk, 0, 0.02).box(0.14, 0.1, 2.1, C.steelDk, 0, 1.4); for (let i = 0; i <= 10; i++) k.box(0.08, 1.4, 0.05, i % 5 ? C.steel : C.file, 0, 0.05, -1 + i * 0.2);
    for (let i = 0; i < 5; i++) for (const s of [-1, 1]) k.add(new THREE.BoxGeometry(0.04, 0.05, 0.56), C.steelDk, 0, 0.75, -0.8 + i * 0.4, s * 0.75); k.box(0.06, 0.34, 0.7, C.marigold, -0.08, 0.6);
  } else if (kind === 'peon') { person(k, 5, '#c9b48a', 0, 0, 0, 0); for (let i = 0; i < 4; i++) k.box(0.3, 0.09, 0.4, i % 2 ? C.file : C.buff, 0.27, 0.4 + i * 0.09, 0, i * 0.1);
  } else { // chai trolley and the man who keeps this office running
    k.box(0.86, 0.05, 1.3, C.steel, 0, 0.35).box(0.86, 0.05, 1.3, C.steel, 0, 0.85); for (const a of [-0.4, 0.4]) for (const b of [-0.6, 0.6]) k.cyl(0.025, 0.025, 0.95, C.steelDk, a, 0.05, b, 6).cyl(0.07, 0.07, 0.05, C.dark, a, 0, b, 8);
    k.ball(0.22, C.steel, 0, 1.12, -0.32).cyl(0.05, 0.05, 0.08, C.dark, 0, 1.32, -0.32); for (let i = 0; i < 8; i++) chaiGlass(k, -0.24 + (i % 3) * 0.2, 0.9, 0.02 + Math.floor(i / 3) * 0.2); for (let i = 0; i < 3; i++) k.cyl(0.14, 0.14, 0.1, C.steel, 0, 0.4 + i * 0.1, 0.2);
  }
  return k.mesh();
}
export const SKIN = ['#b97a50', '#8d5836', '#d29a6a', '#a3683f', '#c48658', '#7a4a2e'];
// Six colleagues. `k` is placed at the rider's seat; they face +x.
export function person(k, look, shirt, x = 0, y = 0, z = 0, ry = 0) {
  const s = SKIN[look], hair = look === 3 ? '#8d8a86' : '#231a18', c = Math.cos(ry), n = Math.sin(ry), p = (a, b) => [x + a * c + b * n, z - a * n + b * c];
  const put = (r, col, a, h, b, sy) => { const q = p(a, b); k.ball(r, col, q[0], y + h, q[1], sy); };
  k.cyl(0.15, 0.2, 0.42, shirt, x, y + 0.1, z).cyl(0.21, 0.22, 0.12, '#3b4256', x, y, z); put(0.155, shirt, 0, 0.5, 0, 0.6);
  put(0.075, shirt, 0.1, 0.42, 0.18); put(0.075, shirt, 0.1, 0.42, -0.18); put(0.06, s, 0.21, 0.36, 0.16); put(0.06, s, 0.21, 0.36, -0.16);
  put(0.18, s, 0, 0.74, 0, 1.08); put(0.024, '#1c1614', 0.165, 0.77, 0.065); put(0.024, '#1c1614', 0.165, 0.77, -0.065);
  if (look === 0) { put(0.187, hair, -0.03, 0.8, 0, 0.92); put(0.05, hair, 0.16, 0.67, 0.035, 0.5); put(0.05, hair, 0.16, 0.67, -0.035, 0.5); }
  if (look === 1) { put(0.188, hair, -0.035, 0.79, 0); put(0.09, hair, -0.17, 0.9, 0); put(0.018, C.file, 0.178, 0.83, 0); }
  if (look === 2) { put(0.205, '#d9612b', -0.01, 0.86, 0, 0.72); put(0.12, '#e8742a', 0.03, 0.97, 0, 0.6); put(0.12, hair, 0.07, 0.63, 0, 0.75); }
  if (look === 3) { put(0.184, hair, -0.045, 0.73, 0, 0.7); put(0.05, hair, 0.16, 0.67, 0, 0.45); for (const b of [-0.07, 0.07]) { const q = p(0.18, b); k.add(new THREE.TorusGeometry(0.045, 0.011, 5, 12), '#1c1614', q[0], y + 0.77, q[1], 0, Math.PI / 2 + ry); } }
  if (look === 4) { put(0.188, hair, -0.035, 0.79, 0); for (let i = 0; i < 4; i++) put(0.07 - i * 0.008, hair, -0.19, 0.64 - i * 0.1, 0); put(0.04, C.marigold, -0.2, 0.7, 0.02); }
  if (look === 5) { put(0.186, hair, -0.03, 0.77, 0, 0.9); const q = p(0, 0); k.box(0.34, 0.12, 0.2, C.paper, q[0], y + 0.88, q[1], ry, 0.03); }
}
// Flat slice of a ring on the table top, from angle a0 to a1 in the desk's own frame
const sector = (r0, r1, a0, a1) => { const g = new THREE.RingGeometry(r0, r1, Math.max(6, Math.round((a1 - a0) * 9)), 1, a0, a1 - a0); g.rotateX(-Math.PI / 2); return g; };
export function buildDesk(color, n, rot) {
  const k = new Kit();
  k.cyl(1, 0.97, 0.1, C.teak, 0, 0.72, 0, 40).add(sector(0.001, 0.66, 0, Math.PI * 2), '#7fae97', 0, 0.822).cyl(0.9, 0.82, 0.16, color, 0, 0.56, 0, 32).cyl(0.42, 0.5, 0.42, C.teakDk, 0, 0.16, 0, 20).cyl(0.72, 0.76, 0.06, C.teakLt, 0, 0.14, 0, 28);
  for (let i = 0; i < Math.max(1, n); i++) { const s = slice(Math.max(1, n), i, rot), gap = n > 1 ? 0.045 : 0; k.add(sector(0.68, 0.985, s.mid - s.half + gap, s.mid + s.half - gap), n ? PLAYER_COLORS[i] : C.teakLt, 0, 0.823); }
  for (let i = 0; i < 5; i++) { const a = i * 1.257 + 0.3; k.add(new THREE.CylinderGeometry(0.1, 0.1, 0.08, 12), C.dark, Math.cos(a) * 0.68, 0.1, Math.sin(a) * 0.68, Math.PI / 2, a); }
  crt(k, 0.02, 0.82, 0.05, 0.6); paper(k, -0.32, 0.82, 0.3, 3); chaiGlass(k, 0.3, 0.82, -0.32); k.box(0.24, 0.02, 0.32, C.paper, -0.22, 0.82, -0.28, 0.5);
  return k.mesh();
}
// Sits on the rim facing out (+x), extinguisher ahead.
export function buildRider(look, color) {
  const k = new Kit(); person(k, look, color, 0.74, 0.82, 0, 0);
  k.add(new THREE.CylinderGeometry(0.105, 0.105, 0.42, 12), '#cf2b22', 1.08, 1.12, 0, 0, 0, Math.PI / 2).add(new THREE.CylinderGeometry(0.11, 0.11, 0.1, 12), color, 1.06, 1.12, 0, 0, 0, Math.PI / 2).add(new THREE.ConeGeometry(0.085, 0.2, 10), C.dark, 1.36, 1.12, 0, 0, 0, Math.PI / 2);
  return k.mesh();
}

// ---- painted textures
const canvas = (w, h, fn) => { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
const chips = (g, w, h, cols, n, r) => { for (let i = 0; i < n; i++) { g.fillStyle = cols[i % cols.length]; const x = rnd() * w, y = rnd() * h, s = r * (0.4 + rnd()); g.beginPath(); for (let j = 0; j < 5; j++) { const a = j * 1.257 + rnd() * 0.7; g.lineTo(x + Math.cos(a) * s, y + Math.sin(a) * s * 0.8); } g.fill(); } };
export const floors = {
  terrazzo: () => canvas(512, 512, (g, w, h) => { g.fillStyle = '#ead9b6'; g.fillRect(0, 0, w, h); chips(g, w, h, ['#c9a77a', '#f8eed5', '#a8795a', '#8fa391', '#d8c096'], 620, 7); g.strokeStyle = '#bd9d6c'; g.lineWidth = 5; g.strokeRect(0, 0, w, h); g.beginPath(); g.moveTo(w / 2, 0); g.lineTo(w / 2, h); g.moveTo(0, h / 2); g.lineTo(w, h / 2); g.lineWidth = 3; g.stroke(); }),
  mosaic: () => canvas(512, 512, (g, w, h) => { for (let i = 0; i < 4; i++) { g.fillStyle = (i + (i >> 1)) % 2 ? '#cfd9c6' : '#bccab8'; g.fillRect(i % 2 * 256, (i >> 1) * 256, 256, 256); } chips(g, w, h, ['#93a895', '#edf1e2', '#7d927f', '#d8c9a4'], 560, 6); }),
  oxide: () => canvas(512, 512, (g, w, h) => { g.fillStyle = '#a8452f'; g.fillRect(0, 0, w, h); for (let i = 0; i < 90; i++) { const x = rnd() * w, y = rnd() * h, r = 30 + rnd() * 60, q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, i % 2 ? 'rgba(200,95,65,.16)' : 'rgba(110,38,26,.14)'); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(0, 0, w, h); } g.strokeStyle = '#8c3523'; g.lineWidth = 4; g.strokeRect(0, 0, w, h); }),
  checker: () => canvas(512, 512, (g, w, h) => { for (let i = 0; i < 16; i++) { g.fillStyle = (i + (i >> 2)) % 2 ? '#f3e7cb' : '#7fa893'; g.fillRect(i % 4 * 128, (i >> 2) * 128, 128, 128); } chips(g, w, h, ['rgba(255,255,255,.35)', 'rgba(60,80,70,.18)'], 260, 5); }),
};
export const textTex = (lines, { w = 1024, h = 320, bg, fg = '#2b2118', size = 120, font = '"Yatra One"', border } = {}) => canvas(w, h, (g) => {
  if (bg) { g.fillStyle = bg; g.fillRect(0, 0, w, h); } if (border) { g.strokeStyle = border; g.lineWidth = 12; g.strokeRect(14, 14, w - 28, h - 28); }
  g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'; lines.forEach((l, i) => { const s = i ? size * 0.62 : size; g.font = `${s}px ${font}`; g.fillText(l, w / 2, h / 2 + (i - (lines.length - 1) / 2) * size * 0.98, w - 60); });
});
export const rangoli = () => canvas(512, 512, (g) => {
  g.translate(256, 256); const ring = (n, r, len, wd, col) => { g.fillStyle = col; for (let i = 0; i < n; i++) { g.save(); g.rotate(i * Math.PI * 2 / n); g.beginPath(); g.ellipse(0, -r, wd, len, 0, 0, 7); g.fill(); g.restore(); } };
  ring(16, 205, 38, 24, '#e23f6d'); ring(16, 196, 22, 12, '#fff3d6'); ring(12, 145, 46, 26, '#f5a31c'); ring(12, 138, 26, 12, '#c43a2c'); ring(8, 78, 48, 26, '#2e9e8a'); ring(8, 74, 26, 11, '#fff3d6'); g.fillStyle = '#f5a31c'; g.beginPath(); g.arc(0, 0, 38, 0, 7); g.fill(); g.fillStyle = '#c43a2c'; g.beginPath(); g.arc(0, 0, 18, 0, 7); g.fill(); ring(32, 246, 5, 5, '#fff');
});
