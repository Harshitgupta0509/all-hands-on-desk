// Fake colleagues for testing: node scripts/crowd.js <people> [room code] [url]
// With no code it opens its own room, plays a whole tournament and reports on it.
import { io } from 'socket.io-client'; import * as M from '../shared/map.js'; import { steer, spray } from '../server/sim.js';
const N = +process.argv[2] || 8, url = process.argv[4] || 'http://localhost:3000', names = ['Asha', 'Rohan', 'Meera', 'Imran', 'Divya', 'Karan', 'Leela', 'Joseph', 'Farah', 'Vikram'];
let code = process.argv[3], own = !code, gaps = [], bytes = 0, t0 = Date.now(), rounds = [], last = null;
const call = (s, e, a) => new Promise((r) => s.emit(e, a, r));
const bots = await Promise.all(Array.from({ length: N }, async () => { const s = io(url, { transports: ['websocket'], forceNew: true }); await new Promise((r) => s.on('connect', r)); return { s, down: 0, tick: 0 }; }));
if (own) code = (await call(bots[0].s, 'create', {})).code;
for (const [i, b] of bots.entries()) {
  const r = await call(b.s, 'join', { code, name: names[i % 10] + (i > 9 ? i : ''), look: i % 6, token: 'crowdbot-' + process.pid + '-' + i }); if (r.err) throw new Error(r.err); b.id = r.id;
  const find = () => { b.seat = null; b.race.desks.forEach((d, k) => { const j = d.seats.findIndex((x) => x.id === b.id); if (j >= 0) b.seat = { k, ...M.slice(d.seats.length, j, b.race.rot) }; }); };
  b.s.on('race', (r) => { b.race = r; b.boss = r.boss; b.down = 0; b.p = null; find(); if (r.voter) b.s.emit('vote', { kind: ['chai', 'chairs', 'gust', 'dark'][i % 4] }); });
  b.s.on('seats', (m) => { if (b.race?.desks[m.desk]) { b.race.desks[m.desk].seats = m.seats; b.race.rot = m.rot; find(); } }); b.s.on('ev', (e) => { if (e.k === 'boss') b.boss = e; });
  b.s.on('s', (s) => {
    if (i === 0) { const n = performance.now(); if (last) gaps.push(n - last); last = n; bytes += JSON.stringify(s).length; }
    if (!b.seat || s[0] < 0 || ++b.tick % 4) return; const [x, y, a, prog] = s[1][b.seat.k], p = b.p ?? [x, y, s[0] - 0.1], dt = s[0] - p[2]; b.p = [x, y, s[0]]; if (dt <= 0) return;
    const [wx, wy] = steer(M.office(b.race.wide, b.race.level), x, y, (x - p[0]) / dt, (y - p[1]) / dt, prog, s[0], 3.7), o = spray(b.seat, a, wx, wy), d = o.on && !(b.boss && s[0] > b.boss.from - 0.4 && s[0] < b.boss.to) ? 1 : 0;
    b.s.emit('a', { v: +o.aim.toFixed(2) }); if (d !== b.down) { b.down = d; b.s.emit('p', { d }); }
  });
}
console.log(`${N} people in room ${code}`);
const report = () => { last = null; gaps.sort((a, b) => a - b); if (gaps.length) console.log(`snapshots: median ${gaps[gaps.length >> 1].toFixed(0)}ms, p99 ${gaps[Math.floor(gaps.length * 0.99)].toFixed(0)}ms, max ${gaps.at(-1).toFixed(0)}ms, ${(bytes / gaps.length).toFixed(0)} bytes`); gaps = []; bytes = 0; };
bots[0].s.on('room', (r) => {
  if (r.phase !== 'results' || rounds.at(-1) === r.results.label + r.results.level) return; rounds.push(r.results.label + r.results.level); report();
  console.log(`${r.results.label} level ${r.results.level} after ${((Date.now() - t0) / 1000).toFixed(0)}s:`, r.results.tables.map((t) => t.map((x) => `${x.name} ${x.time ?? x.pct + '%'}${x.total ? ` (total ${x.total})` : ''}${x.through ? '*' : ''}`).join(', ')).join(' | '));
  if (own) setTimeout(() => r.results.final ? (console.log('DONE, champion:', r.results.tables[0][0].name), process.exit(0)) : bots[0].s.emit('next'), 300);
});
if (own) { t0 = Date.now(); bots[0].s.emit('start'); }
