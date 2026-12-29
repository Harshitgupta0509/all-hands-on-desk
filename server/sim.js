// One race: a Box2D (planck) world stepped at 60 Hz. Knows nothing about sockets.
import * as planck from 'planck';
import * as M from '../shared/map.js';
const { World, Vec2, Box, Circle } = planck;

export const DT = 1 / 60;
export const T = { // tuning
  push: 7, // a whole crew spraying the same way (m/s²). Nothing else drives the desk.
  share: [0, 1, 0.62, 0.5, 0.42, 0.38], // per player, by crew size: every crew has about the same best push
  drag: 1.35, teaDrag: 0.4, grip: 0.25, spin: 2.2, teaSpin: 0.6, // rolling resistance, dry and on spilled chai
  drain: 1 / 5, refill: 1 / 1.8, unlock: 0.35,
  countdown: 6, bossWarn: 1.7, bossStay: 2.2, bossGrace: 0.35, penalty: 3, maxTime: 180, tail: 35,
};

export class Race {
  constructor(crews, { rng = Math.random, surprises = true, level = 2, map = M.office(crews.length > 1, level) } = {}) {
    Object.assign(this, { t: -T.countdown, rng, surprises, map, events: [], done: false, firstFinish: null, puddles: [], pid: 0, gust: null, dark: 0 });
    const w = this.world = new World({ gravity: Vec2(0, 0) });
    const solid = { friction: 0.25, restitution: 0.45 };
    const st = w.createBody();
    for (const [x, y, a, b] of map.WALLS) st.createFixture(Box(a / 2, b / 2, Vec2(x, y), 0), solid);
    for (const p of map.PROPS) st.createFixture(p.r ? Circle(Vec2(p.x, p.y), p.r) : Box(p.w / 2, p.d / 2, Vec2(p.x, p.y), 0), solid);
    this.movers = map.MOVERS.map((m) => {
      const b = w.createBody({ type: 'kinematic', position: Vec2(...m.at(0)) });
      b.createFixture(Box(m.hw, m.hd), solid); return b;
    });
    this.chairs = map.CHAIRS.map(([x, y]) => this.addChair(x, y));
    for (const [x, y, r] of map.PUDDLES) this.puddles.push({ id: this.pid++, x, y, r, until: Infinity });
    this.desks = crews.map((c, i) => {
      const b = w.createBody({ type: 'dynamic', position: Vec2(...map.START[i]), allowSleep: false });
      b.createFixture(Circle(M.R), { density: 24, friction: 0.5, restitution: 0.6 });
      const d = { crew: c, body: b, seats: [], kick: 0, s: 2, best: 2, stuck: 0, pen: 0, fin: null, caught: false, bot: !!c.bot, rescues: 0, skill: c.skill ?? 0.8, wob: rng() * 9 };
      b.setUserData(d); return d;
    });
    this.desks.forEach((d, i) => { if (d.bot) this.setCrew(i, 4); });
    w.on('post-solve', (c, imp) => {
      const j = imp.normalImpulses[0]; if (j < 55) return;
      const A = c.getFixtureA().getBody().getUserData(), B = c.getFixtureB().getBody().getUserData(), p = Math.min(1, j / 300);
      const fresh = (d) => d?.crew && this.t - (d.hitT ?? -9) > 0.3;
      if (A?.crew && B?.crew) { // a ram: glancing hits also spin both desks, so crews lose their aim
        if (!fresh(A) || !fresh(B)) return; const n = c.getWorldManifold(null).normal, va = A.body.getLinearVelocity(), vb = B.body.getLinearVelocity(), slip = n.x * (va.y - vb.y) - n.y * (va.x - vb.x), off = Math.abs(slip);
        const s = -Math.sign(slip) || 1; A.kick += s * p * (1.2 + off * 0.5); B.kick += s * p * (1.2 + off * 0.5);
        A.hitT = B.hitT = this.t; this.emit('ram', { i: this.desks.indexOf(A), j: this.desks.indexOf(B), p: +p.toFixed(2) }); return;
      }
      for (const d of [A, B]) if (fresh(d)) { d.hitT = this.t; this.emit('hit', { i: this.desks.indexOf(d), p: +p.toFixed(2) }); }
    });
    const L = map.level; // visits by the boss, and transfer orders, per level
    this.bossAt = [[], [30], [16, 44, 80], [12, 32, 52, 72, 92, 112]][L].map((s) => s + rng() * (L === 3 ? 5 : 8));
    this.boss = null; this.swapAt = [[], [], [30], [24, 62]][L].map((s) => s + rng() * 6);
  }
  emit(k, d = {}) { this.events.push({ k, t: +this.t.toFixed(3), ...d }); }
  addChair(x, y) {
    const b = this.world.createBody({ type: 'dynamic', position: Vec2(x, y), linearDamping: 0.9, angularDamping: 1 });
    b.createFixture(Circle(0.36), { density: 16, friction: 0.1, restitution: 0.6 }); return b;
  }
  // Split the rim between n players
  setCrew(i, n, rot = 0) {
    const d = this.desks[i]; if (!d) return;
    d.seats = Array.from({ length: n }, (_, k) => { const s = M.slice(n, k, rot); return { ...s, aim: s.mid, on: 0, tank: d.seats[k]?.tank ?? 1, lock: 0, fire: 0 }; });
  }
  press(i, k, on) { const s = this.desks[i]?.seats[k]; if (s) s.on = on ? 1 : 0; }
  aim(i, k, a) { const s = this.desks[i]?.seats[k]; if (s && Number.isFinite(a)) s.aim = M.clampAim(a, s); }

  // ---- surprises. Each one treats every desk the same.
  surprise(kind) {
    if (this.t < 0 || this.done) return; const m = this.map, run = this.desks.filter((d) => d.fin === null), ahead = (d, n) => Math.min(m.LENGTH - 6, d.s + n);
    if (kind === 'chai') for (const d of run) this.addPuddle(m.at(ahead(d, 8)), 1.9, 11);
    if (kind === 'chairs') for (const d of run) {
      const s = ahead(d, 8), [x, y] = m.at(s), h = m.heading(s), c = this.chairs.shift(); this.chairs.push(c); // recycle the oldest chair
      c.setPosition(Vec2(x - Math.sin(h) * 1.6, y + Math.cos(h) * 1.6)); c.setLinearVelocity(Vec2(Math.sin(h) * 2, -Math.cos(h) * 2)); c.setAwake(true);
    }
    if (kind === 'gust') this.gust = { until: this.t + 2.6, dir: this.rng() < 0.5 ? 1 : -1 };
    if (kind === 'dark') this.dark = this.t + 5;
    this.emit('surprise', { kind, dir: this.gust?.dir });
  }
  addPuddle([x, y], r, ttl) { const p = { id: this.pid++, x, y, r, until: this.t + ttl }; this.puddles.push(p); this.emit('puddle', { p }); }

  step() {
    this.t += DT; const t = this.t;
    if (t < 0) return;
    this.movers.forEach((b, i) => { // steer to where the timetable says, so it shoves instead of teleporting
      const p = b.getPosition(), [x, y] = this.map.MOVERS[i].at(t); b.setLinearVelocity(Vec2((x - p.x) / DT, (y - p.y) / DT));
    });
    this.puddles = this.puddles.filter((p) => p.until > t);
    this.director(t);
    for (const d of this.desks) this.drive(d, t);
    this.world.step(DT, 6, 3);
    for (const d of this.desks) this.track(d, t);
    const ff = this.firstFinish, humans = this.desks.filter((d) => !d.bot);
    if (humans.every((d) => d.fin !== null) || t > T.maxTime || (ff !== null && t > ff + T.tail)) this.done = true;
  }
  director(t) {
    if (!this.surprises) return;
    if (!this.boss && this.bossAt.length && t > this.bossAt[0]) {
      this.bossAt.shift(); this.boss = { from: t + T.bossWarn, to: t + T.bossWarn + T.bossStay };
      for (const d of this.desks) d.caught = false;
      this.emit('boss', { from: this.boss.from, to: this.boss.to });
    }
    if (this.boss && t > this.boss.to) this.boss = null;
    if (this.swapAt.length && t > this.swapAt[0] && !this.boss) { this.swapAt.shift(); this.emit('swapWarn'); this.swapDo = t + 2.2; }
    if (this.swapDo && t > this.swapDo) { this.swapDo = 0; this.emit('swap'); }
  }
  drive(d, t) {
    const b = d.body, fin = d.fin !== null, v = b.getLinearVelocity(), sp = Math.hypot(v.x, v.y), m = b.getMass(), p = b.getPosition();
    if (d.bot && !fin) this.autopilot(d, t);
    let ax = 0, ay = 0, fired = false; const f = T.push * T.share[Math.min(5, d.seats.length)], a = b.getAngle();
    for (const s of d.seats) {
      s.fire = s.on && !s.lock && !fin ? 1 : 0;
      if (s.fire) { // spray goes out from the rim, the desk goes the other way
        ax -= Math.cos(a + s.aim) * f; ay -= Math.sin(a + s.aim) * f; fired = true;
        s.tank -= T.drain * DT * (d.seats.length === 1 ? 0.5 : 1); if (s.tank <= 0) { s.tank = 0; s.lock = 1; }
      } else { s.tank = Math.min(1, s.tank + T.refill * DT); if (s.lock && s.tank > T.unlock) s.lock = 0; }
    }
    if (this.boss && fired && !d.caught && t > this.boss.from + T.bossGrace && t < this.boss.to) {
      d.caught = true; d.pen += T.penalty; this.emit('caught', { i: this.desks.indexOf(d) });
    }
    const wet = d.wet = !fin && this.puddles.some((q) => (q.x - p.x) ** 2 + (q.y - p.y) ** 2 < q.r * q.r), c = fin ? 3 : wet ? T.teaDrag : T.drag;
    // A desk at rest stays at rest: wind only bends the path of one that is already moving.
    const z = this.map.WIND, moving = !fin && sp > 0.4; if (moving && p.x > z.x0 && p.x < z.x1 && p.y > z.y0) ay += z.fy;
    if (this.gust && t > this.gust.until) this.gust = null;
    if (moving && this.gust) { const h = this.map.heading(d.s), g = 1.7 * this.gust.dir; ax -= Math.sin(h) * g; ay += Math.cos(h) * g; }
    if (!fired && sp > 0) { const g = Math.min(T.grip, sp / DT) / sp; ax -= v.x * g; ay -= v.y * g; } // so it comes to a full stop
    if (fired) d.stuck += DT;
    b.applyForceToCenter(Vec2((ax - c * v.x) * m, (ay - c * v.y) * m), true);
    if (d.kick) { b.setAngularVelocity(b.getAngularVelocity() + d.kick); d.kick = 0; }
    b.applyTorque(-(wet ? T.teaSpin : T.spin) * b.getAngularVelocity() * b.getInertia(), true);
  }
  track(d, t) {
    if (d.fin !== null) return; const m = this.map;
    const p = d.body.getPosition(); d.s = m.project(p.x, p.y, d.s);
    if (d.s > d.best + 0.8) { d.best = d.s; d.stuck = 0; }
    if (d.s > m.LENGTH - 4 && p.x < m.FINISH_X) {
      d.fin = t; this.firstFinish ??= t; d.body.getFixtureList().setSensor(true); // parked desks don't block the exit
      this.emit('finish', { i: this.desks.indexOf(d), time: +(t + d.pen).toFixed(2) });
    } else if (d.stuck > 9) { // 9 seconds of spraying and no progress: the peon puts you back on the route
      d.stuck = 0; d.rescues++;
      const near = (s) => m.MOVERS.some((q) => { const a = m.at(s), b = q.at(t); return Math.abs(a[0] - b[0]) < 2.2 && Math.abs(a[1] - b[1]) < 6; });
      d.s = Math.max(d.s, d.best - 2); while (near(d.s) && d.s < m.LENGTH - 6) d.s += 1; // never back into the thing you were stuck on
      d.best = d.s; const [x, y] = m.at(d.s); d.body.setPosition(Vec2(x, y)); d.body.setLinearVelocity(Vec2(0, 0)); d.body.setAngularVelocity(0);
      this.emit('rescue', { i: this.desks.indexOf(d) });
    }
  }
  autopilot(d, t) {
    const b = d.body, p = b.getPosition(), v = b.getLinearVelocity(), boss = this.boss && t > this.boss.from - 0.1 && t < this.boss.to;
    const [wx, wy] = steer(this.map, p.x, p.y, v.x, v.y, d.s, t, 1.9 + 2.4 * d.skill + 0.4 * Math.sin(t * 0.8 + d.wob));
    if (Math.floor(t * 9) === d.think) return; d.think = Math.floor(t * 9);
    d.seats.forEach((s) => { const o = spray(s, b.getAngle(), wx, wy); s.aim = o.aim; s.on = !boss && o.on ? 1 : 0; });
  }
  standings() {
    return this.desks.map((d, i) => ({ i, crew: d.crew.id, bot: d.bot, time: d.fin === null ? null : +(d.fin + d.pen).toFixed(2), pen: d.pen, score: this.score(d), pct: Math.round(100 * Math.min(1, d.best / this.map.LENGTH)) }))
      .sort((a, b) => (a.time ?? 1e6 - a.pct) - (b.time ?? 1e6 - b.pct));
  }
  // Time that counts towards the total. Not there yet? The rest of the route counts at a slow but steady pace.
  score(d) { return +(d.pen + (d.fin ?? this.t + 0.9 * 100 * (1 - Math.min(1, d.best / this.map.LENGTH)))).toFixed(2); }
  // Compact numbers only: this goes to every phone 25 times a second.
  // Each seat is one integer: aim (1024 steps), tank (32 steps), lock, fire.
  snapshot() {
    const r = (n) => Math.round(n * 1000) / 1000, q = (n) => Math.round(n * 100) / 100;
    return [r(this.t),
      this.desks.map((d) => { const p = d.body.getPosition(); return [r(p.x), r(p.y), r(d.body.getAngle()), r(d.s), d.pen, d.wet ? 1 : 0, d.seats.map((s) => ((Math.round((s.aim / (Math.PI * 2)) * 1024) & 1023) << 7) | (Math.round(s.tank * 31) << 2) | (s.lock << 1) | s.fire)]; }),
      this.chairs.map((c) => { const p = c.getPosition(); return [q(p.x), q(p.y), q(c.getAngle())]; })];
  }
}
// Shared by computer desks and test players: how should the velocity change?
export function steer(m, x, y, vx, vy, s, t, speed) {
  const g = [...m.at(s + 3.4)];
  m.MOVERS.forEach((mv) => { const [mx, my] = mv.at(t + 0.8), gap = Math.abs(x - mx); if (gap < 4.5 && Math.abs(y - my) < mv.hd + 2) { const c = mv.k === 'gate' ? my > m.y(25) : my > y; g[1] = c ? my - mv.hd - 1.5 : my + mv.hd + 1.5; } });
  const a = Math.atan2(g[1] - y, g[0] - x); return [Math.cos(a) * speed - vx, Math.sin(a) * speed - vy];
}
// One player's best move: lean as far towards the ideal spot as their slice allows.
export function spray(slice, deskAngle, wx, wy) {
  const want = Math.atan2(-wy, -wx) - deskAngle, aim = M.clampAim(want, slice); return { aim, on: Math.hypot(wx, wy) > 0.7 && Math.cos(M.wrap(want - aim)) > 0.6 };
}
