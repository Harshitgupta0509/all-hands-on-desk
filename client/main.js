import { io } from 'socket.io-client';
import { Office } from './scene.js';
import { SKIN } from './props.js';
import * as M from '../shared/map.js';
import { sfx, spray, unlock, tabla, isMuted, setMuted } from './audio.js';

const $ = (s) => document.querySelector(s), esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const q = new URLSearchParams(location.search), screen = q.has('screen'), sheet = $('#sheet'), panel = $('#panel'), hud = $('#hud'), stage = $('#stage');
if (screen) document.body.classList.add('screen');
const store = sessionStorage; store.aod_token ??= (crypto.randomUUID?.() ?? Math.random().toString(36).slice(2) + Date.now().toString(36));
let look = +(localStorage.aod_look ?? Math.floor(Math.random() * 6)), me = null, room = null, race = null, seat = null, joined = null, held = 0, mixSize = 4, freeze = false, tally = [0, 0, 0, 0], voted = null, lastCount = null, finished = false;
const sock = io({ autoConnect: false, transports: ['websocket', 'polling'] });
const fmt = (t) => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, '0')}`;
const buzz = (p) => { try { if (navigator.userActivation?.hasBeenActive ?? true) navigator.vibrate?.(p); } catch { /* not supported */ } };

function bust(i, shirt = '#26406f') {
  const s = SKIN[i], h = i === 3 ? '#8d8a86' : '#231a18', face = `<path d="M8 40c0-9 5-12 12-12s12 3 12 12z" fill="${shirt}"/><circle cx="20" cy="18" r="9.5" fill="${s}"/><circle cx="16.6" cy="18" r="1.3"/><circle cx="23.4" cy="18" r="1.3"/>`;
  const x = [`<path d="M10 17c-1-11 21-11 20 0-3-5-17-5-20 0z" fill="${h}"/><path d="M15 23c3-2 7-2 10 0-3 1-7 1-10 0z" fill="${h}"/>`, `<circle cx="20" cy="5.5" r="4.5" fill="${h}"/><path d="M10 20c-2-14 22-14 20 0-2-7-7-8-10-8s-8 1-10 8z" fill="${h}"/><circle cx="20" cy="13.5" r="1.2" fill="#c0321f"/><path d="M17 23q3 2 6 0" stroke="#5a2a1a" fill="none"/>`, `<path d="M9 14C8 2 32 2 31 14c-7-5-15-5-22 0z" fill="#e8742a"/><path d="M11 20c1 12 17 12 18 0-2 3-5 2-9 2s-7 1-9-2z" fill="${h}"/>`, `<path d="M10 19c-3-6 1-7 1-3zM30 19c3-6-1-7-1-3z" fill="${h}"/><g fill="none" stroke="#231a18" stroke-width="1.4"><circle cx="16" cy="18" r="3.4"/><circle cx="24" cy="18" r="3.4"/></g><path d="M16 24q4-2 8 0" stroke="${h}" stroke-width="2" fill="none"/>`, `<path d="M10 20c-2-14 22-14 20 0-2-7-7-8-10-9-3 1-8 2-10 9z" fill="${h}"/><path d="M29 17c4 5 3 14 1 20l-3-1c2-6 1-11 0-15z" fill="${h}"/><circle cx="30" cy="22" r="2" fill="#f5a31c"/><path d="M17 23q3 2 6 0" stroke="#5a2a1a" fill="none"/>`, `<path d="M10 16c0-9 20-9 20 0-4-2-16-2-20 0z" fill="${h}"/><path d="M9 12L13 4h14l4 8c-7-2-15-2-22 0z" fill="#fffdf4" stroke="#b9ac8e"/><path d="M17 23.5q3 2 6 0" stroke="#5a2a1a" fill="none"/>`][i];
  return `<svg viewBox="0 0 40 40" aria-hidden="true">${face}${x}</svg>`;
}
const LOOKS = ['Moustache', 'Bun', 'Turban', 'Glasses', 'Plait', 'White cap'];
$('#boss').innerHTML = `<svg viewBox="0 0 200 210"><path d="M12 210c0-52 38-66 88-66s88 14 88 66z" fill="#e9e2cf"/><path d="M80 146l20 26 20-26-20-8z" fill="#fff"/><path d="M93 156h14l7 54H86z" fill="#8c2b30"/><ellipse cx="100" cy="88" rx="52" ry="58" fill="#a3683f"/><path d="M48 84c-10-44 18-62 40-60 26-12 70 6 64 60-8-24-22-32-50-30-28-2-46 6-54 30z" fill="#2a211e"/><path d="M60 72l30 9M140 72l-30 9" stroke="#2a211e" stroke-width="8" stroke-linecap="round"/><g fill="#fff"><circle cx="78" cy="92" r="11"/><circle cx="122" cy="92" r="11"/></g><circle cx="75" cy="94" r="5"/><circle cx="119" cy="94" r="5"/><g fill="none" stroke="#2a211e" stroke-width="4"><circle cx="78" cy="92" r="16"/><circle cx="122" cy="92" r="16"/><path d="M94 92h12"/></g><path d="M100 112c-10-6-34 0-40 14 14 2 30 2 40-4 10 6 26 6 40 4-6-14-30-20-40-14z" fill="#2a211e"/><path d="M88 134q12-7 24 0" stroke="#5a2a1a" stroke-width="4" fill="none"/></svg>`;
const drawMute = () => { $('#mute').innerHTML = `<svg viewBox="0 0 24 24"><path d="M4 9v6h4l5 4V5L8 9z"/>${isMuted() ? '<path d="M17 9l5 6M22 9l-5 6"/>' : '<path d="M17 8.500a5 5 0 0 1 0 7M19.500 6a9 9 0 0 1 0 12"/>'}</svg>`; $('#mute').setAttribute('aria-label', isMuted() ? 'Turn sound on' : 'Turn sound off'); };
drawMute(); $('#mute').onclick = () => { unlock(); setMuted(!isMuted()); drawMute(); };

await Promise.race([Promise.all([document.fonts.load('40px "Yatra One"', 'EXIT'), document.fonts.load('40px "Yatra One"', 'बाहर')]), new Promise((r) => setTimeout(r, 2500))]).catch(() => {});
const office = new Office($('#game')); office.idle = 1;
const view = (v) => { document.body.dataset.view = v; hud.hidden = v !== 'race'; panel.hidden = v !== 'race' || screen; office.idle = v === 'race' ? 0 : 1; };

// ---- home
function home(err = '') {
  view('home'); const code = q.get('r') ?? '';
  sheet.innerHTML = `<form class="file"><div class="tab">Friday, 5:58 PM</div><h1>All Hands on Desk</h1><p class="lead">One runaway round desk. It only moves when you spray. Push it with fire extinguishers, together. Punch out before the boss finds more work.</p>
  <div class="paper"><label>Your name<input type="text" id="name" maxlength="14" autocomplete="nickname" value="${esc(localStorage.aod_name ?? '')}" placeholder="Name"></label><div class="looks" role="group" aria-label="Your character">${LOOKS.map((l, i) => `<button type="button" data-l="${i}" aria-label="${l}" aria-pressed="${i === look}">${bust(i)}</button>`).join('')}</div>
  <label>Room number<input type="text" id="code" inputmode="numeric" pattern="[0-9]*" maxlength="4" autocomplete="off" value="${esc(code)}" placeholder="4 digits"></label></div>
  <p class="err" role="alert">${esc(err)}</p><button class="btn" id="go" style="margin-top:0">Join room</button><button class="btn blue" type="button" id="new">Open a new room</button></form>`;
  sheet.querySelectorAll('[data-l]').forEach((b) => b.onclick = () => { look = +b.dataset.l; localStorage.aod_look = look; sheet.querySelectorAll('[data-l]').forEach((c) => c.setAttribute('aria-pressed', c === b)); });
  const fail = (m) => { $('.err').textContent = m; }, name = () => { const n = $('#name').value.trim(); if (!n) { fail('Write your name first.'); $('#name').focus(); } return n; };
  sheet.querySelector('form').onsubmit = (e) => { e.preventDefault(); unlock(); const n = name(), c = $('#code').value.trim(); if (!n) return; if (!/^\d{4}$/.test(c)) { fail('Enter the 4-digit room number.'); return $('#code').focus(); } join(c, n, fail); };
  $('#new').onclick = () => { unlock(); const n = name(); if (n) sock.emit('create', {}, (r) => r.err ? fail(r.err) : join(r.code, n, fail)); };
}
function join(code, name, fail) {
  sock.emit('join', { code, name, look, token: store.aod_token, screen }, (r) => {
    if (r.err) return fail(r.err); if (name) localStorage.aod_name = name; me = r.id; joined = { code, name }; store.aod_room = code; history.replaceState(null, '', `?r=${code}${screen ? '&screen=1' : ''}`);
  });
}
sock.on('connect', () => { // also runs after a dropped connection: go straight back to your seat
  if (joined) join(joined.code, joined.name, () => { joined = null; delete store.aod_room; room = race = null; home('That room has closed. Open a new one.'); });
  else if (screen && q.get('r')) join(q.get('r'), '', (m) => home(m));
  else if (screen) sock.emit('create', {}, (r) => join(r.code, '', (m) => home(m)));
  else if (store.aod_room && store.aod_room === q.get('r') && localStorage.aod_name) join(store.aod_room, localStorage.aod_name, () => { delete store.aod_room; home(); });
});
sock.on('disconnect', () => { if (joined) memo('Line disconnected', 'Reconnecting…', 60); release(); });

// ---- lobby and results
sock.on('room', (r) => { const was = room?.phase; room = r; if (r.phase === 'lobby') { race = null; lobby(); } if (r.phase === 'race') { sheet.innerHTML = ''; } if (r.phase === 'results') results(was !== 'results'); if (r.phase !== 'race') { spray(0); setFreeze(false); memo(); $('#big').innerHTML = ''; $('#board').innerHTML = ''; } if (screen) tabla(r.phase !== 'race'); });
const isHost = () => !!me && room?.host === me;
const link = () => `${location.origin}/?r=${room.code}`;
function lobby() {
  view('lobby'); const n = room.crews.reduce((a, c) => a + c.members.length, 0), T = room.crews.length, heats = Math.ceil(T / 4), mine = room.crews.find((c) => c.members.some((m) => m.id === me));
  const plan = !n ? 'Waiting for the first person to join.' : T === 1 ? (room.rivals ? '3 levels against two computer desks. Lowest total time wins.' : '3 levels against the clock.') : heats === 1 ? `${T} teams race through 3 levels. Ramming is allowed. Lowest total time wins.` : `Tournament: ${heats} heats on level 1, then the fastest teams race levels 2 and 3.`;
  const h = isHost(), top = sheet.querySelector('.crews')?.scrollTop ?? 0, old = $('#tn'), typing = old && document.activeElement === old ? [old.value, old.selectionStart] : null;
  sheet.innerHTML = `<div class="file ${T > 2 ? 'wide' : ''}" style="${sheet.querySelector('.crews') ? 'animation:none' : ''}"><div class="tab">Attendance: ${n} present</div>
  <div class="row"><div><div>Room number</div><div class="code">${room.code}</div>${screen ? `<p class="lead">Scan with your phone, or open <b>${esc(location.host)}</b></p>` : '<button class="btn quiet" id="share">Share link</button>'}</div><div class="qr"><img src="/qr/${room.code}" alt="QR code to join this room"></div></div>
  <div class="crews">${room.crews.map((c) => `<div class="crew" style="--c:${c.color}">${c === mine ? `<label class="tn"><input id="tn" maxlength="16" value="${esc(c.name)}" aria-label="Team name" autocomplete="off"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20l1-5L16 4l4 4L9 19z"/></svg></label>` : `<b>${esc(c.name)}</b>`}<ul>${c.members.map((m) => `<li class="${m.on ? '' : 'off'}">${bust(m.look, c.color)}${esc(m.name)}${m.id === me ? ' (you)' : ''}</li>`).join('')}</ul>${!screen && c !== mine ? (c.members.length < M.MAX_CREW ? `<button class="mini" data-c="${c.id}">Join this team</button>` : '<div class="full">Full (5)</div>') : ''}</div>`).join('')}${!screen && mine?.members.length > 1 ? '<button class="crew add" data-c="new">+ Start a new team</button>' : ''}</div>
  <p class="hint">${plan}</p>
  ${h ? `${n > 2 ? `<div class="opts"><span>Mix into teams of</span><span class="step"><button id="less" aria-label="Smaller teams">−</button><b>${mixSize}</b><button id="more" aria-label="Bigger teams">+</button></span><button class="btn quiet" id="mix" style="width:auto;margin:0">Mix</button></div>` : ''}${T === 1 ? `<div class="opts"><label><input type="checkbox" id="riv" ${room.rivals ? 'checked' : ''}>Race two computer desks</label></div>` : ''}<button class="btn" id="start">Start the race</button>` : `<p class="hint"><b>${esc(room.crews.flatMap((c) => c.members).find((m) => m.id === room.host)?.name ?? 'The host')}</b> starts the race.</p>`}</div>`;
  sheet.querySelector('.crews').scrollTop = top;
  if ($('#share')) $('#share').onclick = async () => { try { if (navigator.share) await navigator.share({ title: 'All Hands on Desk', text: `Join room ${room.code}`, url: link() }); else { await navigator.clipboard.writeText(link()); $('#share').textContent = 'Link copied'; } } catch { /* closed the share sheet */ } };
  sheet.querySelectorAll('[data-c]').forEach((b) => b.onclick = () => sock.emit('crew', { id: b.dataset.c === 'new' ? 'new' : +b.dataset.c }));
  const tn = $('#tn'); if (tn) { if (typing) { tn.value = typing[0]; tn.focus(); tn.setSelectionRange(typing[1], typing[1]); } const cur = mine.name; tn.onchange = () => { if (tn.value.trim() && tn.value !== cur) sock.emit('rename', { name: tn.value }); }; tn.onkeydown = (e) => { if (e.key === 'Enter') tn.blur(); }; }
  if (!h) return; const step = (d) => () => { mixSize = Math.max(2, Math.min(M.MAX_CREW, mixSize + d)); lobby(); };
  if ($('#mix')) { $('#less').onclick = step(-1); $('#more').onclick = step(1); $('#mix').onclick = () => sock.emit('set', { mix: mixSize }); } if ($('#riv')) $('#riv').onchange = (e) => sock.emit('set', { rivals: e.target.checked });
  $('#start').onclick = () => { unlock(); if (tn && document.activeElement === tn) tn.blur(); sock.emit('start'); };
}
let tick;
function results(fresh) {
  view('results'); const R = room.results; if (!R) return; const win = R.final && R.tables[0][0], solo = !R.advance && R.tables[0].length === 1, h = isHost(), nx = !R.advance && !R.final ? R.level + 1 : 0;
  if (fresh) { setTimeout(sfx.stamp, 350); if (win && !win.bot) { sfx.win(); office.idle = 0; office.confetti(4, office.map.y(35)); } }
  const mine = room.crews.find((c) => c.members.some((m) => m.id === me))?.id;
  const stamp = (r, i) => !R.advance ? (i === 0 && !solo ? [R.final ? 'PROMOTED' : 'LEADING', '#2a7a55'] : r.time === null ? ['OVERTIME', '#c0321f'] : ['PUNCHED OUT', '#26406f']) : r.through ? ['TO NEXT ROUND', '#2a7a55'] : ['HOME TIME', '#8a5a34'];
  sheet.innerHTML = `<div class="file ${R.advance || R.final ? '' : 'lv'} ${R.tables.length > 1 ? 'wide' : ''}"><div class="tab">Attendance register</div><h2>${win ? (solo ? 'All 3 levels done!' : `${esc(win.name)} wins!`) : R.advance ? `${esc(R.label)} complete` : `Level ${R.level} complete`}</h2>
  <div class="tables">${R.tables.map((t, k) => `<div class="paper plain" style="padding:6px 10px"><table>${R.tables.length > 1 ? `<caption>Heat ${k + 1}</caption>` : ''}<tr><th>Team${R.final ? '' : `<th>${R.advance ? 'Time' : `Level ${R.level}`}`}${R.advance ? '' : '<th>Total'}<th class="rk">Remark</tr>${t.map((r, i) => { const [s, c] = stamp(r, i); return `<tr${r.crew === mine ? ' style="background:#f5a31c33"' : ''}><td><span class="sw" style="--c:${r.color}"></span>${esc(r.name)}<small>${r.bot ? 'Computer' : r.members.map(esc).join(', ')}</small>${R.final ? '' : `<td class="t">${r.time !== null ? fmt(r.time) : R.advance ? r.pct + '%' : `~${fmt(r.score)}<small>${r.pct}% done</small>`}${r.pen ? `<small>+${r.pen}s boss</small>` : ''}`}${R.advance ? '' : `<td class="t">${fmt(r.total)}`}<td class="rk"><span class="stamp" style="--k:${c}">${s}</span></tr>${R.final ? `<tr class="sp"><td colspan="3">${r.splits.map((s) => `<span>Level ${s.level} <b>${s.time === null ? '~' : ''}${fmt(s.score)}</b></span>`).join('')}</tr>` : ''}`; }).join('')}</table></div>`).join('')}</div>
  ${R.best ? `<p class="hint" style="margin:0">Room record for 3 levels: <b>${fmt(R.best.time)}</b> by ${esc(R.best.name)}</p>` : ''}${R.final ? (h ? '<button class="btn" id="next">Back to the lobby</button>' : '<p class="hint">Waiting for the host to go again.</p>') : `<p class="hint">${nx ? `<b>Level ${nx}: ${esc(M.LEVELS[nx].name)}.</b> ${esc(M.LEVELS[nx].about)}<br>Starts` : 'Next round'} in <b id="cd"></b></p>${h ? `<button class="btn" id="next">${nx ? `Start level ${nx}` : 'Start it now'}</button>` : ''}`}</div>`;
  if ($('#next')) $('#next').onclick = () => sock.emit('next'); clearInterval(tick); const end = performance.now() + room.nextIn; if ($('#cd')) { const f = () => { if ($('#cd')) $('#cd').textContent = Math.max(0, Math.ceil((end - performance.now()) / 1000)) + ' s'; }; f(); tick = setInterval(f, 300); }
}

// ---- race
sock.on('race', (r) => { const again = race && room?.phase === 'race' && race.k === r.k && race.label === r.label && race.level === r.level && r.snap[0] > 0; race = r; sheet.innerHTML = ''; view('race'); finished = false; lastCount = null; held = 0; touches.clear(); keys.clear(); fingerR = null; turnBy = null; voted = null; office.load(r); findSeat(); if (!again) office.follow = seat ? seat.i : 0; $('#lvl').textContent = `Level ${r.level}`; if (r.boss) bossTimes = r.boss; memo(); wake(); });
function findSeat() {
  const was = seat && `${seat.i}/${seat.k}/${seat.n}/${race.rot}`; seat = null;
  race.desks.forEach((d, i) => { const k = d.bot ? -1 : d.seats.findIndex((x) => x.id === me); if (k >= 0) seat = { i, k, n: d.seats.length, ...M.slice(d.seats.length, k, race.rot) }; });
  office.mine = seat ? seat.i : -1; office.seat = seat ? seat.k : -1; if (seat && was !== `${seat.i}/${seat.k}/${seat.n}/${race.rot}`) { office.aim = seat.mid; sent = null; } drawPanel(); if (held) sock.emit('p', { d: 1 });
}
sock.on('seats', (m) => { if (!race?.desks[m.desk]) return; race.desks[m.desk].seats = m.seats; race.rot = m.rot; office.seats(m.desk, m.seats, m.rot); if (seat?.i === m.desk) { findSeat(); buzz(60); } });
sock.on('s', (s) => { if (race) office.push(s); });
sock.on('votes', (v) => { tally = v; if (!v.some(Boolean)) voted = null; if (!seat) drawPanel(); });
const VOTES = [['chai', 'Spill chai', 'Slippery floor'], ['chairs', 'Roll a chair', 'Into their path'], ['gust', 'Open a window', 'Sideways wind'], ['dark', 'Power cut', 'Lights out for 5 s']];
function drawPanel() {
  if (screen) return; panel.className = seat ? (seat.solo ? 'solo' : '') : 'vote';
  if (!seat) { panel.innerHTML = `<b>${race.voter ? 'What should hit the desks next?' : 'Watching the race'}</b><div class="votes">${race.voter ? VOTES.map(([k, a, b], i) => `<button type="button" data-v="${k}" aria-pressed="${voted === k}">${a}${tally[i] ? ` · ${tally[i]}` : ''}<small>${b}</small></button>`).join('') : ''}</div>`; panel.querySelectorAll('[data-v]').forEach((b) => b.onclick = () => { voted = b.dataset.v; sock.emit('vote', { kind: voted }); drawPanel(); }); return; }
  // The dial is the desk seen from above, turned to match the screen. Your part is bright.
  const pt = (a, r) => `${(-Math.sin(a) * r).toFixed(2)} ${(-Math.cos(a) * r).toFixed(2)}`, arc = (q, r) => { const h = q.half - (seat.n > 1 ? 0.05 : 0.001); return `M${pt(q.mid - h, r)}A${r} ${r} 0 ${h > Math.PI / 2 ? 1 : 0} 0 ${pt(q.mid + h, r)}`; }, col = M.PLAYER_COLORS, k = col[seat.k];
  panel.innerHTML = `<div class="aimbox" style="--k:${k}"><svg id="dial" viewBox="-68 -68 136 136" aria-label="Your place on the desk"><circle r="60" fill="#2b180d"/><circle r="34" fill="#7fae97"/><g id="dd">${Array.from({ length: seat.n }, (_, j) => `<path d="${arc(M.slice(seat.n, j, race.rot), 46)}" fill="none" stroke="${col[j]}" stroke-width="${j === seat.k ? 20 : 9}" opacity="${j === seat.k ? 1 : 0.45}"/>`).join('')}${Array.from({ length: seat.n }, (_, j) => j === seat.k ? '' : `<circle class="ot" data-j="${j}" r="5.5" fill="${col[j]}" stroke="#2b180d" stroke-width="2"/>`).join('')}<g id="kn"><path d="M-7 -20h14V6h9L0 25-16 6h9z" fill="#fff3d6" stroke="#2b180d" stroke-width="2.5" stroke-linejoin="round"/><circle cy="-46" r="13" fill="#cb2c20" stroke="#fff" stroke-width="3.5"/><path d="M-4 -58h8l3-6h-14z" fill="#fff"/></g></g></svg><div class="lr"><button type="button" data-turn="1" aria-label="Move left"><svg viewBox="0 0 24 24"><path d="M16 4v16L5 12z"/></svg></button><button type="button" data-turn="-1" aria-label="Move right"><svg viewBox="0 0 24 24"><path d="M8 4v16l11-8z"/></svg></button></div></div><div class="pads"><div class="pad" style="--k:${k}"><span>SPRAY</span></div></div>`;
}
// Left half of the wooden panel aims, right half sprays: two thumbs, no looking down.
const touches = new Map(), keys = new Set(); let fingerR = null, turnDir = 0, turnBy = null, sent = null, sentAt = 0;
function apply() { const d = seat && ([...touches.values()].includes('fire') || keys.has('Space')) ? 1 : 0; if (d !== held) { held = d; sock.emit('p', { d }); if (d) buzz(12); } panel.querySelector('.pad')?.classList.toggle('on', !!held); }
function release() { touches.clear(); keys.clear(); fingerR = null; turnBy = null; apply(); }
function finger(e) { const r = $('#dial')?.getBoundingClientRect(); if (!r) return; const x = e.clientX - r.left - r.width / 2, y = e.clientY - r.top - r.height / 2; if (Math.hypot(x, y) > 14) fingerR = Math.atan2(-x, -y); }
panel.addEventListener('pointerdown', (e) => {
  if (!seat) return; e.preventDefault(); unlock(); const r = panel.getBoundingClientRect(), tall = innerHeight <= 520 && innerWidth > innerHeight, aim = tall ? e.clientY < r.top + r.height * 0.54 : e.clientX < r.left + r.width / 2;
  try { panel.setPointerCapture(e.pointerId); } catch { /* synthetic event */ } const btn = e.target.closest?.('[data-turn]'); touches.set(e.pointerId, btn ? 'turn' : aim ? 'aim' : 'fire'); if (btn) startTurn(+btn.dataset.turn, e.pointerId); else if (aim) finger(e); apply();
});
panel.addEventListener('pointermove', (e) => { if (touches.get(e.pointerId) === 'aim') finger(e); });
for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) panel.addEventListener(n, (e) => { if (touches.get(e.pointerId) === 'aim') fingerR = null; if (turnBy === e.pointerId) turnBy = null; if (touches.delete(e.pointerId)) apply(); });
addEventListener('contextmenu', (e) => { if (race) e.preventDefault(); }); addEventListener('blur', release);
document.addEventListener('visibilitychange', () => { if (document.hidden) release(); else if (race) wake(); });
const KEY = { ArrowLeft: 1, ArrowRight: -1, KeyA: 1, KeyD: -1, Space: 0 };
// Left means left on the screen. Which way round the rim that is gets decided once per press, so it never flips under your finger.
let side = -1; // -1: your part is at the bottom of the dial, 1: at the top
function startTurn(left, by) { const d = office.desks[office.mine]; if (!d) return; const c = Math.cos((seat.n > 1 ? seat.mid : office.aim) + d.a - office.yaw); if (Math.abs(c) > (seat.n > 1 ? 0.35 : 0.05)) side = Math.sign(c); turnDir = left * side; turnBy = by; }
addEventListener('keydown', (e) => { if (!race || !seat || !(e.code in KEY)) return; e.preventDefault(); if (e.repeat) return; unlock(); keys.add(e.code); if (KEY[e.code]) startTurn(KEY[e.code], e.code); apply(); });
addEventListener('keyup', (e) => { if (keys.delete(e.code)) { if (turnBy === e.code) { turnBy = null; for (const c of keys) if (KEY[c]) startTurn(KEY[c], c); } apply(); } });
// Keep the nozzle under the finger even while the desk spins, and tell the server.
function aimStep(d, dt) {
  const turn = d.a - office.yaw; let a = office.aim;
  if (fingerR !== null) a = fingerR - turn; else if (turnBy !== null) a += turnDir * dt * 2.4;
  office.aim = M.clampAim(a, seat); const now = performance.now(); if (now - sentAt > 60 && (sent === null || Math.abs(M.wrap(office.aim - sent)) > 0.015)) { sent = office.aim; sentAt = now; sock.emit('a', { v: +sent.toFixed(3) }); }
  const deg = (v) => -v * 180 / Math.PI; $('#dd')?.setAttribute('transform', `rotate(${deg(turn).toFixed(1)})`); $('#kn')?.setAttribute('transform', `rotate(${deg(office.aim).toFixed(1)})`);
  panel.querySelectorAll('.ot').forEach((c) => { const q = d.shown[c.dataset.j] ?? 0; c.setAttribute('cx', (-Math.sin(q) * 46).toFixed(1)); c.setAttribute('cy', (-Math.cos(q) * 46).toFixed(1)); });
}
let lock; async function wake() { try { if (!lock || lock.released) lock = await navigator.wakeLock?.request('screen'); } catch { /* battery saver */ } }

let memoT; function memo(a, b, secs = 2.6) { clearTimeout(memoT); const m = $('#memo'); if (!a) return m.classList.remove('on'); m.innerHTML = `<b>${esc(a)}</b>${esc(b)}`; m.classList.add('on'); memoT = setTimeout(() => m.classList.remove('on'), secs * 1000); }
let ramT, bossTimes = null; function setFreeze(on) { if (freeze === on) return; freeze = on; stage.classList.toggle('freeze', on); if (!on) $('#boss').classList.remove('on'); }
const SURPRISE = { chai: ['Chai spill!', 'The floor ahead is slippery.', 'splash'], chairs: ['Runaway chair!', 'Dodge it, or shove it.', 'bump'], gust: ['Window left open!', 'Hold your line.', 'gust'], dark: ['Power cut!', 'Follow the desk lamp.', 'dark'] };
sock.on('ev', (e) => {
  if (!race) return; const mine = seat && e.i === seat.i, watching = mine || (!seat && e.i === office.follow), crew = race.desks[e.i];
  if (e.k === 'hit') { office.burst(e.i, 5 + e.p * 9); if (watching) { office.shake = Math.max(office.shake, e.p); sfx.bump(e.p); if (mine) buzz(20 + e.p * 50); } }
  if (e.k === 'ram') { office.burst(e.i, 9, 0xffd36b); office.burst(e.j, 9, 0xffd36b); const me2 = seat && (e.i === seat.i || e.j === seat.i); if (me2 || (!seat && (e.i === office.follow || e.j === office.follow))) { office.shake = Math.max(office.shake, 0.5 + e.p); sfx.bump(0.5 + e.p / 2); if (me2) buzz(90); if (e.p > 0.3 && !finished) { $('#big').innerHTML = `<span class="ram">${['Dhakka!', 'Dhadaam!', 'Arre!'][Math.floor(Math.random() * 3)]}</span>`; clearTimeout(ramT); ramT = setTimeout(() => { if (!finished) $('#big').innerHTML = ''; }, 650); } } }
  if (e.k === 'boss') { bossTimes = e; memo('The boss is coming!', 'Stop spraying.', 3.6); sfx.boss(); buzz([80, 60, 80]); $('#boss').classList.add('on'); }
  if (e.k === 'caught') { if (watching) { memo('Caught!', `${mine ? 'Your desk gets' : crew.name + ' gets'} 3 extra seconds.`); sfx.caught(); buzz(200); } }
  if (e.k === 'swapWarn') { memo('Transfer order!', 'Everyone is about to change places.'); sfx.bell(); }
  if (e.k === 'swap') { if (seat?.n > 1) memo('New posting', 'Your part of the desk has moved.', 2.4); sfx.stamp(); }
  if (e.k === 'surprise') { const [a, b, s] = SURPRISE[e.kind]; memo(a, b); sfx[s](1); if (e.kind === 'dark') office.dark = e.t + 5; if (e.kind === 'gust') { office.gustTo = e.t + 2.6; office.gustDir = e.dir; } }
  if (e.k === 'puddle') office.addPuddle(e.p);
  if (e.k === 'rescue' && watching) memo('Peon to the rescue', 'You are back on the route.');
  if (e.k === 'finish') { office.confetti(4, office.map.y(35)); if (mine) { finished = true; sfx.win(); buzz([60, 40, 60, 40, 160]); $('#big').innerHTML = `<span>Punched out!<small>${fmt(e.time)}. Waiting for the other desks.</small></span>`; $('#big').firstChild.style.fontSize = 'clamp(40px,13vw,80px)'; setTimeout(() => { $('#big').innerHTML = ''; }, 4000); } else memo(`${crew.name} punched out`, fmt(e.time)); }
});
let hudT = 0, wasLocked = false, barFor = null, tvAt = 0, prev = performance.now();
function loop() {
  requestAnimationFrame(loop);
  const nw = performance.now(), dt = Math.min(0.05, (nw - prev) / 1000); prev = nw; const live = race && room?.phase === 'race', t = race ? office.time() : -9, d = office.desks[office.follow];
  if (live && seat && d) aimStep(d, dt); const fireMe = held && live && !finished && t > 0 ? 1 : 0; office.spraying = fireMe && !(d?.lock >> seat?.k & 1);
  office.frame(fireMe); if (!live) return; let fc = 0; for (let f = d?.fire ?? 0; f; f >>= 1) fc += f & 1; if (seat && office.spraying && !(d.fire >> seat.k & 1)) fc++; spray(finished ? 0 : Math.min(4, fc));
  const n = t < 0 ? Math.ceil(-t) : 0; if (n !== lastCount) {
    if (n > 0) { const tip = seat ? 'Move left or right, then spray. The desk goes the opposite way.' : 'Get ready to cause trouble.'; $('#big').innerHTML = `<span>${n > 3 ? `<em>Level ${race.level}</em><small>${esc(M.LEVELS[race.level].name)}</small>` : n}<small>${esc(tip)}</small></span>`; if (n <= 3) sfx.tick(); } else if (lastCount) { $('#big').innerHTML = '<span>Go!</span>'; sfx.go(); setTimeout(() => { if (!finished) $('#big').innerHTML = ''; }, 800); } lastCount = n;
  }
  if (bossTimes) { setFreeze(t > bossTimes.from && t < bossTimes.to); if (t > bossTimes.to) { bossTimes = null; setFreeze(false); $('#boss').classList.remove('on'); } }
  const now = performance.now(); if (now - hudT < 80 || !d) return; hudT = now;
  const p = seat && panel.querySelector('.pad'); if (p) { const locked = !!(d.lock >> seat.k & 1), txt = freeze ? "DON'T<br>SPRAY" : locked ? 'EMPTY' : 'SPRAY', e = p.querySelector('span'); p.style.setProperty('--f', (d.tanks[seat.k] ?? 1).toFixed(2)); p.classList.toggle('empty', locked); if (e.dataset.t !== txt) { e.dataset.t = txt; e.innerHTML = txt; } if (locked && !wasLocked) sfx.empty(); wasLocked = locked; }
  if (!finished) $('#time').textContent = fmt(Math.max(0, t)); $('#pen').textContent = d.pen ? `+${d.pen}s` : '';
  const ord = office.desks.map((x, i) => [x.s, i]).sort((a, b) => b[0] - a[0]), pos = ord.findIndex((x) => x[1] === office.follow) + 1; $('#place').textContent = seat && office.desks.length > 1 ? ['1st', '2nd', '3rd', '4th'][pos - 1] : seat ? '' : d.name;
  if (barFor !== race) { barFor = race; $('#bar').innerHTML = office.desks.map((x, i) => `<i class="${seat && i === seat.i ? 'me' : ''}" style="--c:${x.color}"></i>`).join(''); } office.desks.forEach((x, i) => { $('#bar').children[i].style.left = Math.min(100, x.s / office.map.LENGTH * 100) + '%'; });
  if (!seat && now > tvAt) { tvAt = now + 6000; office.follow = (ord.find(([s]) => s < office.map.LENGTH - 1) ?? ord[0])[1]; if (screen && race.n > 1 && (loop.c = (loop.c ?? 0) + 1) % 3 === 0) sock.emit('watch', { k: (race.k + 1) % race.n }); }
  if (screen) $('#board').innerHTML = `<b>${race.label ? esc(race.label) + ', ' : ''}level ${race.level}${race.n > 1 ? `, heat ${race.k + 1} of ${race.n}` : ''}</b>` + ord.map(([s, i]) => `<div><span><span class="sw" style="--c:${office.desks[i].color}"></span>${esc(office.desks[i].name)}</span><span>${Math.min(100, Math.round(s / office.map.LENGTH * 100))}%</span></div>`).join('');
}
if (!screen && !(store.aod_room && store.aod_room === q.get('r'))) home(); addEventListener('pointerdown', unlock);
if (q.has('debug')) Object.assign(window, { office });
sock.connect(); loop();
