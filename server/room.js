// A room: people, teams, and the tournament. One race if the crews fit in one
// heat; otherwise every heat runs at the same time, then a final.
import { Race } from './sim.js';
import { CREWS, MAX_CREW, LEVELS } from '../shared/map.js';

export const PER_HEAT = 4, MAX_PLAYERS = 120;
const VOTE_EVERY = 11, AUTO_EVERY = [0, 26, 17, 12], LAST = LEVELS.length - 1, RIVALS = [null, [0.35, 0.1], [0.5, 0.25], [0.75, 0.5]], KINDS = ['chai', 'chairs', 'gust', 'dark'];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v | 0));
const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

// How many crews go through from a round, and how heats are drawn.
export function planRound(ids) {
  const n = Math.ceil(ids.length / PER_HEAT), heats = Array.from({ length: n }, () => []);
  ids.forEach((id, i) => heats[i % n].push(id));
  return { heats, advance: n === 1 ? 0 : n <= PER_HEAT ? PER_HEAT : Math.ceil(n * 2 / PER_HEAT) * PER_HEAT };
}
// Heat winners always go through; the fastest of the rest fill the other places.
export function qualifiers(tables, advance) {
  const key = (r) => r.time ?? 1e6 - r.pct;
  const win = tables.map((t) => t[0]).filter(Boolean), rest = tables.flatMap((t) => t.slice(1)).sort((a, b) => key(a) - key(b));
  return [...win.sort((a, b) => key(a) - key(b)), ...rest].slice(0, Math.max(advance, win.length)).map((r) => r.crew);
}

export class Room {
  constructor(code, io) {
    Object.assign(this, { code, io, players: new Map(), crews: [], phase: 'lobby', round: 0, races: [], rivals: null, crewId: 0, results: null, host: null, best: null, touched: Date.now(), acc: 0 });
  }
  get ch() { return 'r' + this.code; }
  humans() { return [...this.players.values()]; }
  join(token, sid, name, look) {
    let p = this.players.get(token);
    if (!p) {
      if (this.players.size >= MAX_PLAYERS) return null;
      p = { token, id: Math.random().toString(36).slice(2, 8), crew: null, down: 0 }; this.players.set(token, p);
    }
    Object.assign(p, { sid, online: true, name: name || p.name || 'Colleague', look: clamp(look ?? p.look ?? 0, 0, 5) });
    if (!this.host || !this.players.get(this.host)?.online) this.host = token;
    if (!this.crew(p.crew)) this.place(p); // latecomers get a team for the next race
    this.seatAll(); return p;
  }
  leave(token, sid) {
    const p = this.players.get(token); if (!p || p.sid !== sid) return;
    p.online = false; p.left = Date.now(); p.down = 0; this.seatAll();
    if (this.host === token) this.host = this.humans().find((q) => q.online)?.token ?? token;
    this.push();
  }
  // ---- teams. New people fill the first team with space; anyone can move.
  crew(id) { return this.crews.find((c) => c.id === id); }
  members(id) { return this.humans().filter((p) => p.crew === id); }
  newCrew() {
    const id = this.crewId++, used = new Set(this.crews.map((c) => c.base)); this.order ??= shuffle(CREWS.map((_, i) => i));
    const k = this.order.find((i) => !used.has(CREWS[i][0])) ?? id % CREWS.length, [base, color] = CREWS[k], c = { id, base, name: used.has(base) ? `${base} ${id + 1}`.slice(0, 16) : base, color };
    this.crews.push(c); return c;
  }
  place(p) { p.crew = null; const c = this.crews.find((c) => this.members(c.id).length < MAX_CREW) ?? this.newCrew(); p.crew = c.id; }
  tidy() { this.crews = this.crews.filter((c) => this.members(c.id).length); }
  move(token, id) {
    const p = this.players.get(token); if (!p || this.phase !== 'lobby') return;
    if (id === 'new') { if (this.members(p.crew).length > 1) p.crew = this.newCrew().id; } else if (this.crew(id) && id !== p.crew && this.members(id).length < MAX_CREW) p.crew = id;
    this.tidy(); this.push();
  }
  rename(token, name) { const p = this.players.get(token), c = p && this.crew(p.crew); if (c && name && this.phase === 'lobby') { c.name = name; this.push(); } }
  // Even random teams: 6 people become 3 + 3, never 5 + 1.
  mix(size) {
    const ps = shuffle(this.humans()), n = Math.ceil(ps.length / clamp(size, 1, MAX_CREW)); this.tidy();
    while (this.crews.length < n) this.newCrew(); ps.forEach((p, i) => { p.crew = this.crews[i % n].id; }); this.tidy();
  }
  start() {
    if (this.phase !== 'lobby' || !this.players.size) return;
    for (const [k, p] of this.players) if (!p.online) this.players.delete(k);
    this.tidy(); this.round = 0; for (const p of this.humans()) p.active = true; // anyone who joins later waits for the next game this.history = []; this.champion = null;
    this.nextRound(this.crews.map((c) => c.id));
  }
  // Up to four teams race levels 1, 2 and 3; the lowest total time wins.
  // More teams: heats on level 1, then the finalists race levels 2 and 3.
  nextRound(ids) {
    this.round++; const plan = planRound(ids); this.advance = plan.advance; this.splits = new Map(); this.ids = ids; this.level = plan.advance || this.round === 1 ? 1 : 2;
    this.label = plan.advance ? `Round ${this.round}` : this.round > 1 ? 'Final' : ''; this.play(plan.heats);
  }
  play(heats) {
    this.results = null; const ids = this.ids;
    this.races = heats.map((h, k) => {
      const crews = h.map((id) => ({ id, name: this.crew(id).name, color: this.crew(id).color }));
      if (ids.length === 1 && this.withRivals()) { // one team alone can race two computer desks
        const free = CREWS.filter((c) => c[0] !== this.crew(ids[0]).base);
        crews.push({ id: -1, bot: true, name: free[0][0], color: free[0][1], skill: RIVALS[this.level][0] }, { id: -2, bot: true, name: free[1][0], color: free[1][1], skill: RIVALS[this.level][1] });
      }
      const r = new Race(crews, { level: this.level }); r.k = k; r.crews = crews; r.rot = 0; r.voteAt = VOTE_EVERY - 1; r.tick = 0; return r;
    });
    this.phase = 'race'; this.votes = new Map(); this.seatAll(); this.push();
    for (const s of this.io.sockets.adapter.rooms.get(this.ch) ?? []) this.watch(this.io.sockets.sockets.get(s));
  }
  withRivals() { return this.rivals ?? true; } // one team always has someone to beat, unless the host turns it off
  raceOf(p) { return !p.active ? -1 : this.races.findIndex((r) => r.crews.some((c) => c.id === p.crew)); }
  // Split each desk's rim between whoever is online. Runs again whenever
  // somebody drops or returns, so a dead phone never leaves a gap.
  seatAll() {
    if (this.phase !== 'race') return;
    this.races.forEach((r) => r.crews.forEach((c, i) => {
      if (c.bot) return;
      const all = this.members(c.id).filter((p) => p.active), on = all.filter((p) => p.online), key = on.map((p) => p.id) + '/' + r.rot;
      for (const p of all) if (!p.online) p.seat = null;
      if (c.key === key) return; c.key = key; c.seats = on.map((p) => ({ id: p.id, name: p.name, look: p.look }));
      r.setCrew(i, on.length, r.rot); on.forEach((p, k) => { p.seat = { race: r.k, desk: i, k }; r.press(i, k, p.down); });
      this.io.to(this.ch + ':' + r.k).emit('seats', { desk: i, seats: c.seats, rot: r.rot });
    }));
  }
  input(token, down) { const p = this.players.get(token); if (!p) return; p.down = down ? 1 : 0; if (p.seat) this.races[p.seat.race]?.press(p.seat.desk, p.seat.k, p.down); }
  aim(token, a) { const s = this.players.get(token)?.seat; if (s) this.races[s.race]?.aim(s.desk, s.k, Number(a)); }
  // Players watch their own heat; everyone else gets the first one still running.
  watch(sock, want) {
    if (!sock || this.phase !== 'race') return;
    const p = this.players.get(sock.data.token), mine = p ? this.raceOf(p) : -1;
    const k = mine >= 0 ? mine : this.races[want] ? want : Math.max(0, this.races.findIndex((r) => !r.done));
    if (sock.data.k !== undefined) sock.leave(this.ch + ':' + sock.data.k);
    sock.data.k = k; sock.join(this.ch + ':' + k);
    const r = this.races[k];
    sock.emit('race', {
      k, n: this.races.length, label: this.label, level: this.level, best: this.best, voter: mine < 0,
      desks: r.crews.map(({ id, bot, name, color, seats }) => ({ id, bot, name, color, seats: seats ?? [] })), rot: r.rot, wide: r.map.wide,
      puddles: r.puddles.map((q) => ({ ...q, until: q.until === Infinity ? 1e9 : q.until })), boss: r.boss, snap: r.snapshot(),
    });
  }
  vote(token, kind) {
    const p = this.players.get(token); if (!p || this.phase !== 'race' || this.raceOf(p) >= 0 || !KINDS.includes(kind)) return;
    this.votes.set(token, kind); this.io.to(this.ch).emit('votes', this.tally());
  }
  tally() { return KINDS.map((k) => [...this.votes.values()].filter((v) => v === k).length); }
  tick() {
    if (this.phase === 'race') {
      let voted = false;
      for (const r of this.races) {
        if (r.done) continue;
        r.step(); const ch = this.io.to(this.ch + ':' + r.k);
        if (r.t > r.voteAt) {
          const audience = this.humans().some((p) => p.online && this.raceOf(p) < 0), c = this.tally(), top = Math.max(...c);
          const pick = top ? KINDS.filter((_, i) => c[i] === top) : KINDS;
          r.surprise(pick[Math.floor(Math.random() * pick.length)]); r.voteAt += audience ? VOTE_EVERY : AUTO_EVERY[this.level]; voted ||= top > 0;
        }
        for (const e of r.events) { if (e.k === 'swap') { r.rot++; this.seatAll(); } ch.emit('ev', e); }
        r.events = [];
        if (++r.tick % 12 % 5 % 3 === 0 || r.done) ch.volatile.emit('s', r.snapshot()); // about 25 a second
      }
      if (voted) { this.votes.clear(); this.io.to(this.ch).emit('votes', this.tally()); }
      if (this.races.every((r) => r.done)) this.endRound();
    } else if (this.phase === 'results' && this.nextAt && Date.now() > this.nextAt) this.next();
  }
  endRound() {
    const tables = this.races.map((r) => r.standings());
    const row = (r, race) => ({ ...r, name: race.crews[r.i].name, color: race.crews[r.i].color, members: r.bot ? [] : this.members(r.crew).filter((p) => p.active).map((p) => p.name) });
    const through = this.advance ? qualifiers(tables, this.advance) : [];
    const final = !this.advance && this.level === LAST;
    if (!this.advance) { // add this level to each team's total, and rank by that
      for (const r of tables[0]) { const s = this.splits.get(r.crew) ?? []; s.push({ level: this.level, time: r.time, score: r.score }); this.splits.set(r.crew, s); r.splits = s; r.total = +s.reduce((a, b) => a + b.score, 0).toFixed(2); }
      tables[0].sort((a, b) => a.total - b.total);
      if (final) for (const r of tables[0]) if (!r.bot && r.splits.length === LAST && r.splits.every((s) => s.time !== null) && (!this.best || r.total < this.best.time)) this.best = { time: r.total, name: this.crew(r.crew).name };
    }
    this.through = through; this.phase = 'results'; this.nextAt = final ? 0 : Date.now() + 14000;
    this.results = { label: this.label, level: this.level, advance: !!this.advance, final, tables: tables.map((t, k) => t.map((r) => ({ ...row(r, this.races[k]), through: through.includes(r.crew) }))), best: this.best };
    for (const p of this.humans()) { p.seat = null; p.down = 0; }
    this.push();
  }
  next() {
    if (this.phase !== 'results') return; this.nextAt = 0;
    if (this.advance) return this.nextRound(this.through);
    if (this.level < LAST) { this.level++; return this.play([this.ids]); }
    this.phase = 'lobby'; this.races = []; this.results = null; this.sweep(); this.tidy(); this.push();
  }
  sweep() {
    if (this.phase !== 'lobby') return false; let gone = false;
    for (const [k, p] of this.players) if (!p.online && Date.now() - p.left > 15000) { this.players.delete(k); gone = true; }
    if (gone) { if (!this.players.has(this.host)) this.host = this.humans()[0]?.token ?? null; this.tidy(); }
    return gone;
  }
  set(o) {
    if (this.phase !== 'lobby') return;
    if (typeof o.rivals === 'boolean') this.rivals = o.rivals; if (o.mix) this.mix(o.mix); this.push();
  }
  push() {
    this.touched = Date.now();
    this.io.to(this.ch).emit('room', {
      code: this.code, phase: this.phase, rivals: this.withRivals(), label: this.label, host: this.players.get(this.host)?.id,
      crews: this.crews.map((c) => ({ id: c.id, name: c.name, color: c.color, members: this.members(c.id).map((p) => ({ id: p.id, name: p.name, look: p.look, on: p.online })) })),
      results: this.results, nextIn: this.nextAt ? Math.max(0, this.nextAt - Date.now()) : 0,
    });
  }
}
