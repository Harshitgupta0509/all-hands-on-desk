// Balance check: node scripts/tune.js. Is the route clear, and how long does a race take real-ish people?
import { Race, DT, steer, spray } from '../server/sim.js'; import * as M from '../shared/map.js';
let seed = 5; const rng = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
export function clearance(m) { // smallest gap between the route and any furniture or wall
  let w = [9]; for (let s = 2; s < m.LENGTH; s += 0.5) { const [x, y] = m.at(s);
    for (const p of [...m.PROPS, ...m.WALLS.map(([x, y, w, d]) => ({ k: 'wall', x, y, w, d }))]) { const d = p.r ? Math.hypot(x - p.x, y - p.y) - p.r : Math.hypot(Math.max(0, Math.abs(x - p.x) - p.w / 2), Math.max(0, Math.abs(y - p.y) - p.d / 2)); if (d < w[0]) w = [d, p.k, p.x, p.y, 'route ' + s]; } } return w; }
function humans(n, desks, delay, runs, level = 2) { // see late, react late, change their mind 5-8 times a second
  const out = []; let resc = 0, rams = 0;
  for (let k = 0; k < runs; k++) {
    const r = new Race(Array.from({ length: desks }, (_, id) => ({ id })), { rng, level }), hist = r.desks.map(() => []), next = r.desks.map(() => Array(n).fill(0)); r.desks.forEach((_, i) => r.setCrew(i, n)); let rot = 0;
    while (!r.done) {
      r.desks.forEach((d, i) => { const b = d.body, p = b.getPosition(), v = b.getLinearVelocity(); hist[i].push([p.x, p.y, v.x, v.y, d.s, b.getAngle(), r.boss && r.t > r.boss.from - 0.7]);
        d.seats.forEach((s, j) => { if (r.t < next[i][j]) return; next[i][j] = r.t + 0.12 + 0.1 * rng(); const o = hist[i][Math.max(0, hist[i].length - 1 - Math.round(delay * (0.8 + 0.4 * rng()) / DT))], [wx, wy] = steer(r.map, o[0], o[1], o[2], o[3], o[4], r.t - delay, 3.6), q = spray(s, o[5], wx, wy); s.aim = M.clampAim(s.aim + Math.max(-1.1, Math.min(1.1, M.wrap(q.aim + (rng() - 0.5) * 0.4 - s.aim))), s); s.on = q.on && !o[6] && Math.cos(M.wrap(q.aim - s.aim)) > 0.6 ? 1 : 0; }); });
      r.step(); for (const e of r.events) { if (e.k === 'swap') { rot++; r.desks.forEach((_, i) => r.setCrew(i, n, rot)); } if (e.k === 'ram') rams++; } r.events = [];
    }
    for (const d of r.desks) { out.push(d.fin ?? 999); resc += d.rescues; }
  }
  out.sort((a, b) => a - b); return `level ${level}: ${desks} desk(s) of ${n}, ${delay * 1000}ms: median ${out[out.length >> 1].toFixed(0)}s best ${out[0].toFixed(0)}s worst ${out.at(-1).toFixed(0)}s, unfinished ${out.filter((x) => x === 999).length}/${out.length}, rescues each ${(resc / out.length).toFixed(1)}, rams per race ${(rams / runs).toFixed(0)}`;
}
if (process.argv[1]?.endsWith('tune.js')) {
  const only = +process.argv[2]; for (const L of only ? [only] : [1, 2, 3]) {
  for (const m of [M.office(false, L), M.office(true, L)]) console.log(m.wide ? 'wide' : 'small', m.PROPS.length, 'props,', 'route', m.LENGTH, 'm, tightest gap', clearance(m).map((v) => (typeof v === 'number' ? +v.toFixed(2) : v)).join(' '));
  for (const a of [[1, 1, 0.3, 6], [4, 1, 0.3, 6], [5, 1, 0.45, 6], [4, 4, 0.3, 4], [5, 4, 0.45, 4]]) console.log(humans(...a, L));
  const times = []; let ram = 0; for (let k = 0; k < 4; k++) { const r = new Race([0, 1, 2, 3].map((id) => ({ id, bot: true, skill: [0.75, 0.5, 0.35, 0.1][id] })), { rng, level: L }); while (r.t < 170 && r.desks.some((d) => d.fin === null)) { r.done = false; r.step(); ram += r.events.filter((e) => e.k === 'ram').length; r.events = []; } times.push(r.desks.map((d) => d.fin?.toFixed(0) ?? 'DNF').join('/')); } console.log('computer desks by skill', times.join('  '), 'rams', ram);
}}
