// The office floor plan, in metres. Shared by the server (collisions) and the
// phones (3D models), so what you see is exactly what you hit.
// Two sizes: a normal office for one desk, a wide one when desks race and ram.
export const R = 1; // radius of the round desk
export const MAX_CREW = 5;
export const STEP = 0.5;
const TAU = Math.PI * 2;
// Each player owns an equal slice of the rim. Angles are in the desk's own frame;
// seat 0 starts at the back. `rot` moves everyone one place round.
export const slice = (n, k, rot = 0) => ({ mid: Math.PI + ((k + rot) % n) * TAU / n, half: Math.PI / n });
export const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
export const clampAim = (a, s) => (s.half > 3.14 ? wrap(a) : s.mid + Math.max(-s.half, Math.min(s.half, wrap(a - s.mid))));

const cr = (a, b, c, d, t) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
// A clear route through the furniture: progress, camera direction and rescue all use it.
const PTS = [[2, 5], [9, 5], [15, 4.8], [21, 2.9], [26, 5], [31, 7.2], [37, 6], [41.5, 7.4], [43.2, 11], [40.5, 14.8],
  [36, 16.6], [31, 17.3], [26.5, 15.2], [22, 12.8], [17, 14.2], [10.5, 15.2], [6, 17], [5, 20.5], [7.5, 24], [12, 25],
  [18, 24.2], [25, 25], [33, 26.2], [39, 26], [43, 28], [43.4, 32], [40, 35], [34, 35.6], [27, 35], [18, 35], [10, 35], [1, 35]];

// Three levels on the same route. 1 clears the floor, 3 narrows it.
export const LEVELS = [null,
  { name: 'Slow Monday', about: 'Clear floor. The boss visits once.' },
  { name: 'Busy Wednesday', about: 'More furniture, more spilled chai, and a transfer order.' },
  { name: 'Friday, 5:58 PM', about: 'Tight gaps, slippery floor, strong wind. The boss keeps coming back.' }];

function make(wide, level) {
  const LW = wide ? 14 : 10, W = 48, H = LW * 4, FINISH_X = 4.2, mid = LW / 2;
  // Plans are drawn for 10 m corridors. y() stretches only the middle, so
  // furniture keeps its size and stays against its wall.
  const y = (v) => { const l = Math.min(3, Math.floor(v / 10)), q = v - l * 10; return l * LW + (!wide || q <= 4 ? q : q >= 6 ? q + 4 : 4 + (q - 4) * 3); };
  const START = wide ? [[4, 8.4], [4, 5.6], [4, 11.2], [4, 2.8]] : [[4, 5]];
  const WALLS = [[24, -0.15, 48.6, 0.3], [24, H + 0.15, 48.6, 0.3], [-0.15, H / 2, 0.3, H], [48.15, H / 2, 0.3, H],
    [19, LW, 38, 0.3], [29, LW * 2, 38, 0.3], [19, LW * 3, 38, 0.3], [25, LW * 2 + 1, 0.3, 1.8], [25, LW * 3 - 1, 0.3, 1.8]];
  let PROPS = [
    { k: 'reception', x: 13, y: 1.4, w: 5, d: 1.3 }, { k: 'sofa', x: 12.5, y: 9.1, w: 4, d: 1.2 },
    { k: 'cubicle', x: 21, y: 7.5, w: 4, d: 4.2 }, { k: 'cubicle', x: 31, y: 2.5, w: 4, d: 4.2 },
    { k: 'plant', x: 26, y: 0.9, r: 0.5 }, { k: 'plant', x: 36.8, y: 9, r: 0.5 }, { k: 'plant', x: 47, y: 1, r: 0.5 }, { k: 'plant', x: 1, y: 9, r: 0.5 },
    { k: 'crates', x: 25.6, y: 9, w: 1.4, d: 1.4 }, { k: 'pillar', x: 38.6, y: 3.2, r: 0.45 },
    { k: 'cubicle', x: 31, y: 12.5, w: 4, d: 4.2 }, { k: 'cubicle', x: 22, y: 17.5, w: 4, d: 4.2 },
    { k: 'printer', x: 14.5, y: 11.1, w: 1.7, d: 1.3 }, { k: 'watercooler', x: 47.2, y: 14, r: 0.45 }, { k: 'plant', x: 1, y: 11, r: 0.5 },
    { k: 'crates', x: 37, y: 19, w: 1.6, d: 1.4 }, { k: 'pillar', x: 12.6, y: 18.4, r: 0.45 }, { k: 'crates', x: 26.4, y: 11.2, w: 1.4, d: 1.4 },
    { k: 'almirah', x: 14.5, y: 20.8, w: 5, d: 0.9 }, { k: 'files', x: 17.5, y: 28.2, w: 2.4, d: 2.2 }, { k: 'files', x: 33, y: 22, w: 3, d: 2.6 },
    { k: 'almirah', x: 34, y: 29.3, w: 5, d: 0.9 }, { k: 'files', x: 1.2, y: 28.6, w: 1.6, d: 1.6 }, { k: 'crates', x: 21.6, y: 21, w: 1.4, d: 1.4 }, { k: 'pillar', x: 39.4, y: 22.8, r: 0.45 },
    { k: 'table', x: 34, y: 32.2, r: 1.05 }, { k: 'table', x: 30, y: 37.8, r: 1.05 }, { k: 'table', x: 25, y: 32.4, r: 1.05 }, { k: 'plant', x: 47, y: 39, r: 0.5 },
    { k: 'chaistall', x: 21, y: 39.1, w: 6, d: 1.3 }, { k: 'cooler', x: 11.5, y: 30.8, w: 1.5, d: 1.1 }, { k: 'plant', x: 7.5, y: 39.1, r: 0.5 }, { k: 'crates', x: 13.6, y: 38.9, w: 1.4, d: 1.4 },
  ].map((p) => ({ ...p, y: y(p.y) }));
  // The wide office has room for more trouble in the middle (already in wide metres)
  if (wide) PROPS.push(
    { k: 'cone', x: 16, y: 9.6, r: 0.35 }, { k: 'pillar', x: 26, y: 3.4, r: 0.45 }, { k: 'files', x: 35.6, y: 6.6, w: 1.6, d: 1.6 }, { k: 'cone', x: 41, y: 4, r: 0.35 }, { k: 'cone', x: 44.6, y: 8.6, r: 0.35 },
    { k: 'pillar', x: 42.6, y: 25.4, r: 0.45 }, { k: 'cone', x: 34.6, y: 20.6, r: 0.35 }, { k: 'table', x: 16.8, y: 23.4, r: 1.05 }, { k: 'crates', x: 9.6, y: 16.6, w: 1.5, d: 1.5 },
    { k: 'pillar', x: 13, y: 39, r: 0.45 }, { k: 'files', x: 3.4, y: 36, w: 1.6, d: 1.6 }, { k: 'cone', x: 20.6, y: 37.4, r: 0.35 }, { k: 'pillar', x: 30, y: 31.4, r: 0.45 }, { k: 'crates', x: 38, y: 40.9, w: 1.4, d: 1.2 },
    { k: 'pillar', x: 37.4, y: 46.8, r: 0.45 }, { k: 'table', x: 13.4, y: 44.8, r: 1.05 }, { k: 'cone', x: 22, y: 51.8, r: 0.35 }, { k: 'pillar', x: 8, y: 52.2, r: 0.45 });
  if (level === 1) PROPS = PROPS.filter((p) => !['crates', 'pillar', 'cone'].includes(p.k));
  let CHAIRS = [[17.4, 6.6], [26.5, 7.4], [35.2, 3], [27, 14], [17.6, 17], [10.5, 13.2], [29, 23.4], [37, 33.4], [21, 36.6], [8.8, 27]].map(([a, b]) => [a, y(b)]);
  if (wide) CHAIRS.push([9.5, 10], [33.8, 8.8], [24.6, 20], [7, 34]);
  let PUDDLES = [[25.8, 4.6, 1.2], [26.6, 15.4, 1.3], [39.4, 25.6, 1.3], [21.8, 35.6, 1.4], [12, 14.6, 1]].map(([a, b, r]) => [a, y(b), wide ? r * 1.3 : r]);
  const WIND = { x0: 9.6, x1: 13.4, y0: y(30), y1: H, fy: [0, 0.8, 1.5, 2.2][level] }; // the desert cooler blows across the corridor
  // Things that move on a timetable: same formula on server and phones.
  const v = [0, 0.7, 1, 1.25][level]; // how fast they go
  let MOVERS = [
    { k: 'gate', hw: 0.14, hd: wide ? 1.7 : 0.8, at: (t) => [25, y(25) + (wide ? 3.2 : 2.2) * Math.sin(t * 0.7 * v)] },
    { k: 'trolley', hw: 0.5, hd: 0.8, at: (t) => [16.5, y(34.8) + (wide ? 4 : 2.6) * Math.sin(t * 0.6 * v + 1)] },
    { k: 'peon', hw: 0.3, hd: 0.3, at: (t) => [wide ? 18.6 : 37, wide ? y(5) + 3.6 * Math.sin(t * 0.55 * v) : y(5.4) + 2.4 * Math.sin(t * 0.55 * v)] },
    { k: 'peon', hw: 0.3, hd: 0.3, at: (t) => [9, y(15) + (wide ? 4.2 : 2.6) * Math.sin(t * 0.6 * v + 2)] },
  ];
  if (level === 1) { CHAIRS = CHAIRS.slice(0, 4); PUDDLES = PUDDLES.slice(0, 2); MOVERS = MOVERS.slice(0, 2); }
  if (level === 3) MOVERS.push({ k: 'peon', hw: 0.3, hd: 0.3, at: (t) => [36.5, y(25.5) + (wide ? 3.6 : 2.2) * Math.sin(t * 0.7 + 1)] });
  const pts = PTS.map(([a, b]) => [a, y(b)]), PATH = [], P = (i) => pts[Math.max(0, Math.min(pts.length - 1, i))];
  let acc = 0, last = pts[0]; PATH.push(last);
  for (let i = 0; i < pts.length - 1; i++) for (let j = 0; j < 40; j++) {
    const t = j / 40, [a, b, c, d] = [P(i - 1), P(i), P(i + 1), P(i + 2)], p = [cr(a[0], b[0], c[0], d[0], t), cr(a[1], b[1], c[1], d[1], t)];
    acc += Math.hypot(p[0] - last[0], p[1] - last[1]); last = p; if (acc >= STEP) { PATH.push(p); acc -= STEP; }
  }
  const at = (s) => { const f = Math.max(0, Math.min(PATH.length - 1.001, s / STEP)), i = f | 0, u = f - i; return [PATH[i][0] + (PATH[i + 1][0] - PATH[i][0]) * u, PATH[i][1] + (PATH[i + 1][1] - PATH[i][1]) * u]; };
  const heading = (s, back = 0.5, fwd = 1) => { const a = at(s - back), b = at(s + fwd); return Math.atan2(b[1] - a[1], b[0] - a[0]); };
  // Nearest point on the route, only looking near where the desk already was.
  const project = (x, yy, s) => {
    let best = 1e9, bi = 0; const a = Math.max(0, Math.floor((s - 8) / STEP)), b = Math.min(PATH.length - 1, Math.ceil((s + 8) / STEP));
    for (let i = a; i <= b; i++) { const d = (PATH[i][0] - x) ** 2 + (PATH[i][1] - yy) ** 2; if (d < best) { best = d; bi = i; } }
    // Slide along the two pieces next to it, so progress (and the camera) never moves in steps.
    let out = bi * STEP; best = 1e9;
    for (const i of [bi - 1, bi]) { const p = PATH[i], q = PATH[i + 1]; if (!p || !q) continue; const dx = q[0] - p[0], dy = q[1] - p[1], u = Math.max(0, Math.min(1, ((x - p[0]) * dx + (yy - p[1]) * dy) / (dx * dx + dy * dy))), d = (p[0] + dx * u - x) ** 2 + (p[1] + dy * u - yy) ** 2; if (d < best) { best = d; out = (i + u) * STEP; } }
    return out;
  };
  if (level === 3) { // a slalom: things standing close beside the route, left and right in turn
    const off = wide ? 2.1 : 1.8, KIND = [{ k: 'cone', r: 0.35 }, { k: 'pillar', r: 0.45 }, { k: 'crates', w: 1.2, d: 1.2 }], size = (p) => p.r ?? Math.hypot(p.w, p.d) / 2;
    let n = 0; for (let s = 20; s < PATH.length * STEP - 16; s += 6) {
      const h = heading(s), [px, py] = at(s), p = { ...KIND[n % 3] }, q = off + size(p) - 0.35, e = n % 2 ? 1 : -1; p.x = px - Math.sin(h) * q * e; p.y = py + Math.cos(h) * q * e;
      const near = (o) => { const w = o.r ? o.r * 2 : o.w, d = o.r ? o.r * 2 : o.d; return Math.hypot(Math.max(0, Math.abs(p.x - o.x) - w / 2), Math.max(0, Math.abs(p.y - o.y) - d / 2)) < size(p) + 0.1; };
      const clear = !PROPS.some(near) && !WALLS.some(([x, yy, w, d]) => near({ x, y: yy, w, d })) && !MOVERS.some((m) => Math.abs(m.at(0)[0] - p.x) < 1.4) && PATH.every(([a, b]) => Math.hypot(a - p.x, b - p.y) > size(p) + 1.4);
      if (clear) PROPS.push(p); n++;
    }
    for (let s = 27; s < PATH.length * STEP - 12; s += 26) PUDDLES.push([...at(s), wide ? 1.7 : 1.3]);
    for (let s = 34; s < PATH.length * STEP - 12; s += 40) { const h = heading(s), [px, py] = at(s); CHAIRS.push([px - Math.sin(h) * 1.4, py + Math.cos(h) * 1.4]); }
  }
  let i = PATH.length - 1; while (PATH[i - 1][0] < FINISH_X) i--;
  return { wide, level, LW, W, H, mid, y, FINISH_X, START, WALLS, PROPS, CHAIRS, PUDDLES, WIND, MOVERS, PATH, at, heading, project, LENGTH: i * STEP };
}
const made = {};
export const office = (wide, level = 2) => made[(wide ? 'w' : 's') + level] ??= make(!!wide, level);
export const SMALL = office(false), WIDE = office(true);

export const CREWS = [
  ['Team Chai', '#d8432f'], ['Team Samosa', '#2f6fc4'], ['Team Laddu', '#e0a010'], ['Team Dosa', '#2e9e62'],
  ['Team Jalebi', '#8b4fb8'], ['Team Pakoda', '#e07628'], ['Team Lassi', '#38506b'], ['Team Kulfi', '#d44a86'],
  ['Team Idli', '#1f9aa0'], ['Team Barfi', '#8a5a34'], ['Team Paratha', '#7da32b'], ['Team Bhel', '#5a5f6b'],
];
export const PLAYER_COLORS = ['#ffb81c', '#2ec4e6', '#ff5a4f', '#5fd068', '#c58bff'];
