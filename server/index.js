import http from 'node:http'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import express from 'express'; import { Server } from 'socket.io'; import QR from 'qrcode'; import compression from 'compression';
import { Room } from './room.js'; import { DT } from './sim.js';

const app = express(), srv = http.createServer(app), io = new Server(srv, { maxHttpBufferSize: 4096 });
const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'public');
const rooms = new Map();
app.set('trust proxy', 1); app.disable('x-powered-by'); app.use(compression());
app.get('/health', (_, res) => res.json({ ok: true, rooms: rooms.size }));
app.get('/qr/:code', async (req, res) => {
  if (!/^\d{4}$/.test(req.params.code)) return res.sendStatus(404);
  res.type('svg').send(await QR.toString(`${req.protocol}://${req.get('host')}/?r=${req.params.code}`, { type: 'svg', margin: 1, color: { dark: '#2b2118', light: '#fffaf0' } }));
});
app.use(express.static(dir, { setHeaders: (res, f) => { if (f.endsWith('.woff2')) res.set('Cache-Control', 'public,max-age=31536000'); } }));

const clean = (s, n = 14) => String(s ?? '').replace(/[\p{C}<>]/gu, '').trim().slice(0, n);
function create() {
  if (rooms.size >= 200) return null;
  let c; do c = String(1000 + Math.floor(Math.random() * 9000)); while (rooms.has(c));
  const r = new Room(c, io); rooms.set(c, r); return r;
}
io.on('connection', (s) => {
  let room = null, token = null, budget = 60;
  const timer = setInterval(() => { budget = 60; }, 1000);
  // Every handler: rate limited, and bad input can never crash the server.
  const on = (ev, fn) => s.on(ev, (a, cb) => {
    if (--budget < 0) return; if (typeof a === 'function') [a, cb] = [{}, a];
    try { fn(a && typeof a === 'object' ? a : {}, typeof cb === 'function' ? cb : () => {}); } catch (e) { console.error(ev, e); }
  });
  on('create', (_, cb) => { const r = create(); cb(r ? { code: r.code } : { err: 'The office is full. Try again in a minute.' }); });
  on('join', (a, cb) => {
    const r = rooms.get(String(a.code)); if (!r) return cb({ err: 'No room with that number. Check the code.' });
    if (room && room !== r) return cb({ err: 'Reload the page to change rooms.' });
    if (!a.screen) {
      token = String(a.token ?? '').slice(0, 40); if (token.length < 8) return cb({ err: 'Please reload the page.' });
      const p = r.join(token, s.id, clean(a.name), a.look); if (!p) return cb({ err: 'This room is full (120 people).' });
      s.data.token = token; cb({ ok: 1, id: p.id });
    } else cb({ ok: 1 });
    room = r; s.join(r.ch); r.push(); r.watch(s);
  });
  const host = (fn) => (a) => { if (room && token && room.host === token) fn(a); };
  on('start', host(() => room.start())); on('next', host(() => room.next())); on('set', host((a) => room.set(a)));
  on('p', (a) => room?.input(token, a.d)); on('a', (a) => room?.aim(token, a.v));
  on('crew', (a) => room?.move(token, a.id)); on('rename', (a) => room?.rename(token, clean(a.name, 16))); on('vote', (a) => room?.vote(token, a.kind)); on('watch', (a) => room?.watch(s, a.k | 0));
  s.on('disconnect', () => { clearInterval(timer); room?.leave(token, s.id); });
});

// One fixed-step clock for every race. Catches up after a hiccup, but never spirals.
let last = performance.now(), acc = 0;
setInterval(() => {
  const now = performance.now(); acc = Math.min(acc + (now - last) / 1000, 0.2); last = now;
  while (acc >= DT) { acc -= DT; for (const r of rooms.values()) { try { r.tick(); } catch (e) { console.error('room', r.code, e); rooms.delete(r.code); } } }
}, 8);
setInterval(() => {
  for (const [c, r] of rooms) {
    if (r.sweep()) r.push();
    if (!io.sockets.adapter.rooms.get(r.ch)?.size && Date.now() - r.touched > 120000) rooms.delete(c);
  }
}, 5000);
const port = process.env.PORT || 3000;
srv.listen(port, () => console.log(`All Hands on Desk: http://localhost:${port}`));
