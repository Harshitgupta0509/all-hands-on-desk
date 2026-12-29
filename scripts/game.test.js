import test from 'node:test'; import assert from 'node:assert/strict';
import { Race, T } from '../server/sim.js'; import { Room, planRound, qualifiers, PER_HEAT } from '../server/room.js'; import * as M from '../shared/map.js'; import { clearance } from './tune.js';

const io = { to: () => ({ emit() {}, volatile: { emit() {} } }), sockets: { adapter: { rooms: new Map() }, sockets: new Map() } };
const roomOf = (n) => { const r = new Room('1234', io); for (let i = 0; i < n; i++) r.join('token-' + i, 's' + i, 'P' + i, i); return r; };
const one = (n, fn = () => {}, secs = 2, opt = { surprises: false }) => { const r = new Race([{ id: 0 }], opt); r.t = 0; r.setCrew(0, n); fn(r); for (let i = 0; i < secs * 60; i++) r.step(); return r.desks[0]; };

test('nobody sprays, nothing moves: at the start, in the wind and in a gust', () => { const W = M.SMALL.WIND; let windy; for (let s = 0; !windy; s += 0.5) { const [x, y] = M.SMALL.at(s); if (x > W.x0 + 1 && x < W.x1 - 1 && y > W.y0 + 1) windy = [x, y]; }
  for (const at of [null, windy]) { let p0; const d = one(4, (r) => { if (at) r.desks[0].body.setPosition({ x: at[0], y: at[1] }); r.surprises = true; r.bossAt = []; r.gust = { until: 9, dir: 1 }; const p = r.desks[0].body.getPosition(); p0 = [p.x, p.y]; }, 14), p = d.body.getPosition(); assert.ok(Math.hypot(p.x - p0[0], p.y - p0[1]) < 1e-3, 'moved'); assert.equal(d.rescues, 0); } });
test('spraying pushes the desk the opposite way', () => {
  for (const a of [0.4, 1.5, 2.6, -2, -1]) { const b = one(1, (r) => { r.desks[0].body.getFixtureList().setSensor(true); r.aim(0, 0, a); r.press(0, 0, 1); }, 0.5), c = one(1, () => {}, 0.5), p = b.body.getPosition(), q = c.body.getPosition(); const dot = (p.x - q.x) * Math.cos(a) + (p.y - q.y) * Math.sin(a); assert.ok(dot < -0.2, `aim ${a} moved ${dot}`); }
});
test('after the spray stops, the desk glides on a little and then stops completely', () => { let d1 = 0; const d = one(1, (r) => { r.desks[0].body.getFixtureList().setSensor(true); r.aim(0, 0, -Math.PI / 2); r.press(0, 0, 1); for (let i = 0; i < 60; i++) r.step(); r.press(0, 0, 0); d1 = r.desks[0].body.getPosition().y; }, 4); const v = d.body.getLinearVelocity(); assert.ok(d.body.getPosition().y > d1 + 0.5); assert.ok(Math.hypot(v.x, v.y) < 0.01); });
test('two or three spraying backwards together is faster than one', () => { const d = one(4, (r) => { for (let k = 0; k < 4; k++) { r.aim(0, k, Math.PI); if (k !== 2) r.press(0, k, 1); } }, 2), e = one(4, (r) => { r.aim(0, 0, Math.PI); r.press(0, 0, 1); }, 2); assert.ok(d.body.getLinearVelocity().x > e.body.getLinearVelocity().x * 1.5); });
test('slices cover the whole rim without overlap, for 1 to 5 players and any rotation', () => { for (let n = 1; n <= 5; n++) for (let rot = 0; rot < 6; rot++) for (let a = 0.01; a < 6.28; a += 0.1) assert.equal(Array.from({ length: n }, (_, k) => M.slice(n, k, rot)).filter((s) => Math.abs(M.wrap(a - s.mid)) < s.half + 1e-9).length, 1); });
test('nobody can aim outside their own slice, and junk input is ignored', () => { const r = new Race([{ id: 0 }]); r.setCrew(0, 4); const s = r.desks[0].seats[1]; r.aim(0, 1, s.mid + 3); assert.ok(Math.abs(M.wrap(s.aim - s.mid)) <= s.half + 1e-9); const was = s.aim; r.aim(0, 1, NaN); r.aim(0, 1, Infinity); r.aim(0, 9, 1); assert.equal(s.aim, was); });
test('ramming another desk knocks it off its line and spins it', () => {
  const r = new Race([{ id: 0 }, { id: 1 }], { surprises: false }); r.t = 0; const [a, b] = r.desks.map((d) => d.body); a.setPosition({ x: 5, y: 7.5 }); b.setPosition({ x: 8, y: 6.8 }); a.setLinearVelocity({ x: 6, y: 0 }); b.setLinearVelocity({ x: 1, y: 0 }); let ram = 0, spin = 0, hit = false;
  for (let i = 0; i < 60; i++) { r.step(); ram += r.events.filter((e) => e.k === 'ram').length; spin = Math.max(spin, Math.abs(b.getAngularVelocity())); r.events = []; const v = b.getLinearVelocity(); hit ||= Math.abs(v.y) > 0.4; } assert.ok(ram >= 1); assert.ok(spin > 0.5); assert.ok(hit);
});
test('pressing in front of the boss costs 3 seconds, once', () => { const d = one(4, (r) => { r.surprises = true; r.boss = { from: 0, to: T.bossStay }; r.press(0, 0, 1); }, 1, {}); assert.equal(d.pen, 3); });
test('the route is wide enough for a desk in both offices, on every level', () => { for (const m of [1, 2, 3].flatMap((l) => [M.office(false, l), M.office(true, l)])) { const c = clearance(m); assert.ok(c[0] > M.R + 0.3, c.join(' ')); } assert.ok(M.WIDE.LW > M.SMALL.LW); });
test('walls hold at full speed', () => { const r = new Race([0, 1, 2, 3].map((id) => ({ id, bot: true, skill: 1 }))); for (let i = 0; i < 60 * 60; i++) { r.done = false; r.step(); for (const d of r.desks) { const p = d.body.getPosition(); assert.ok(p.x > 0 && p.x < r.map.W && p.y > 0 && p.y < r.map.H); } } });
test('people fill teams of five, can move, rename and start a team', () => {
  const r = roomOf(12), sizes = () => r.crews.map((c) => r.members(c.id).length); assert.deepEqual(sizes(), [5, 5, 2]); r.move('token-0', r.crews[1].id); assert.deepEqual(sizes(), [5, 5, 2], 'full teams stay closed');
  r.move('token-0', r.crews[2].id); assert.deepEqual(sizes(), [4, 5, 3]); r.move('token-1', 'new'); assert.deepEqual(sizes(), [3, 5, 3, 1]); r.rename('token-1', 'Finance'); assert.equal(r.crews[3].name, 'Finance'); r.move('token-1', 99); assert.equal(r.crews.length, 4);
});
test('mixing gives even teams and every tournament ends in one final, 1 to 120 people', () => {
  for (let n = 1; n <= 120; n++) for (const size of [2, 4, 5]) {
    const r = roomOf(n); r.set({ mix: size }); const s = r.crews.map((c) => r.members(c.id).length); assert.ok(Math.max(...s) - Math.min(...s) <= 1 && Math.max(...s) <= size); assert.equal(s.reduce((a, b) => a + b), n);
    let ids = r.crews.map((c) => c.id), k = 0; for (;;) { const p = planRound(ids); assert.ok(p.heats.every((h) => h.length >= 1 && h.length <= PER_HEAT)); if (!p.advance) break; const q = qualifiers(p.heats.map((h) => h.map((crew, i) => ({ crew, time: 50 + i, pct: 100 }))), p.advance); assert.ok(q.length < ids.length && new Set(q).size === q.length); ids = q; assert.ok(++k < 6); } assert.ok(ids.length <= PER_HEAT);
  }
});
test('heat winners always qualify, even if slow', () => { const row = (crew, time) => ({ crew, time, pct: 100 }); assert.ok(qualifiers([[row(1, 50), row(2, 51), row(3, 52), row(4, 53)], [row(5, 99), row(6, 100)]], 4).includes(5)); });
test('when a phone drops, the rim is shared again; the seat comes back on return', () => {
  const r = roomOf(4); r.start(); const seats = () => r.races[0].desks[0].seats.length; assert.equal(seats(), 4);
  r.input('token-0', 1); r.leave('token-0', 's0'); assert.equal(seats(), 3); assert.equal(r.humans().filter((p) => p.seat).length, 3); assert.notEqual(r.host, 'token-0'); assert.ok(r.races[0].desks[0].seats.every((s) => !s.on));
  r.join('token-0', 's0b', 'P0', 0); assert.equal(seats(), 4);
});
test('someone arriving mid-race does not disturb anyone, and can vote', () => {
  const r = roomOf(4); r.start(); r.aim('token-1', r.races[0].desks[0].seats[1].mid + 0.3); const aim = r.races[0].desks[0].seats[1].aim; r.join('token-late', 'x', 'Late', 1); assert.equal(r.races[0].desks[0].seats.length, 4); assert.equal(r.races[0].desks[0].seats[1].aim, aim);
  r.vote('token-late', 'chai'); r.vote('token-1', 'dark'); r.vote('token-late', 'nonsense'); assert.deepEqual(r.tally(), [1, 0, 0, 0]);
});
const play = (r) => { for (let i = 0; i < 60 * 200 && r.phase === 'race'; i++) r.tick(); assert.equal(r.phase, 'results'); };
test('two teams play levels 1, 2, 3 without computer desks, and the lowest total wins', () => {
  const r = roomOf(6); r.start(); for (const L of [1, 2, 3]) { assert.equal(r.level, L); assert.equal(r.races.length, 1); assert.equal(r.races[0].map.level, L); assert.ok(r.races[0].crews.every((c) => !c.bot)); play(r); assert.equal(r.results.final, L === 3); const t = r.results.tables[0]; assert.equal(t.length, 2); assert.ok(t[0].total <= t[1].total); for (const x of t) { assert.equal(x.splits.length, L); assert.ok(Math.abs(x.splits.reduce((a, b) => a + b.score, 0) - x.total) < 0.02); } r.next(); }
  assert.equal(r.phase, 'lobby'); assert.equal(r.crews.length, 2); r.start(); assert.equal(r.level, 1); assert.equal(r.splits.size, 0, 'a new game starts from zero');
});
test('one person alone races two computer desks on all three levels, and they get faster', () => { const r = roomOf(1); r.start(); let was = 0; for (const L of [1, 2, 3]) { assert.equal(r.level, L); const b = r.races[0].crews.filter((c) => c.bot); assert.equal(b.length, 2); assert.ok(b[0].skill > was); was = b[0].skill; play(r); assert.equal(r.results.tables[0].length, 3); r.next(); } assert.equal(r.phase, 'lobby'); });
test('the next level starts by itself if the host is away', () => { const r = roomOf(2); r.start(); play(r); r.nextAt = Date.now() - 1; r.tick(); assert.equal(r.phase, 'race'); assert.equal(r.level, 2); });
test('more than four teams: heats on level 1, then one final over levels 2 and 3', () => { const r = roomOf(25); r.start(); assert.equal(r.crews.length, 5); assert.equal(r.races.length, 2); assert.equal(r.level, 1); play(r); assert.equal(r.results.advance, true); r.next(); for (const L of [2, 3]) { assert.equal(r.races.length, 1); assert.equal(r.races[0].crews.length, 4); assert.equal(r.level, L); play(r); r.next(); } assert.equal(r.phase, 'lobby'); });
test('arriving less far in a level never beats finishing it', () => { const r = new Race([{ id: 0 }, { id: 1 }], { level: 3 }); r.t = 80; r.desks[0].fin = 80; r.desks[1].best = r.map.LENGTH - 5; assert.ok(r.score(r.desks[1]) > r.score(r.desks[0])); });
test('one team of any size meets two computer desks; two to four teams never do', () => { for (const n of [1, 3, 5]) { const r = roomOf(n); r.start(); assert.equal(r.races[0].crews.filter((c) => c.bot).length, 2); } for (const n of [6, 15, 20]) { const r = roomOf(n); r.start(); assert.equal(r.races[0].crews.length, Math.ceil(n / 5)); assert.ok(r.races[0].crews.every((c) => !c.bot)); } });
test('progress along the route is continuous, so the camera never jerks at corners', () => { for (const m of [M.SMALL, M.WIDE]) { let s = 2; for (let q = 2; q < m.LENGTH; q += 0.05) { const [x, y] = m.at(q), n = m.project(x, y, s); assert.ok(Math.abs(n - s) < 0.12, 'jump at ' + q); s = n; } } });
