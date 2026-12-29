# All Hands on Desk

It is Friday, 5:58 PM. Up to five colleagues sit around one round desk on wheels. Nothing drives it except their fire extinguishers. They push it through reception, accounts, the record room and the canteen, and punch out before the boss finds more work.

- **Play:** https://all-hands-on-desk-production.up.railway.app
- **Big screen for an event:** open https://all-hands-on-desk-production.up.railway.app/?screen=1. It shows a QR code, the race and the standings.

## How to play

1. One person opens a room. Everyone else scans the QR code or types the 4-digit number.
2. The rim of the desk is split equally between the team. Move left or right inside your part, then hold **Spray**. The desk goes the opposite way.
3. No spray, no movement: the desk glides a little, then stops. Spray the same way together to go faster.
4. An extinguisher empties after about 5 seconds and refills when you let go, so take turns.
5. When the boss appears, stop spraying. Getting caught costs 3 seconds.

On a computer: Left and Right arrows move you, Space sprays. On a phone: the two arrow buttons (or drag the dial) and the big Spray button. Playing alone, you get the whole rim.

## Three levels

| Level | What changes |
|---|---|
| 1. Slow Monday | Clear floor. The boss visits once. |
| 2. Busy Wednesday | More furniture, more spilled chai, and a transfer order that moves everyone one place round. |
| 3. Friday, 5:58 PM | Tight gaps, slippery floor, strong wind. The boss keeps coming back. |

- **One team (1 to 5 people)** races two computer desks on all three levels. They get faster on each one. The host can switch them off.
- **Two to four teams** race each other on all three levels, with no computer desks.
- **Five or more teams** play a tournament: heats on level 1, then the finalists race levels 2 and 3.

The lowest total time wins. A desk that has not finished when the level ends gets an estimated time, marked with `~`.

## Choices

**Nobody can steer alone.** Each player only reaches their own slice, so every turn needs the right people at the right moment. The route winds back and forth, so whoever was the engine in one corridor is the brake in the next. Everyone gets a turn at every job.

**Only the players move the desk.** An earlier version rolled by itself. In play it was hard to tell your own push from the desk's, so I removed it. Now every movement is something the team did.

**Two thumbs, no explanation.** The left dial is the desk seen from above, turned to match the screen, with an arrow showing where you will push it. The right side is one big button.

**Fair for any team size.** Push per player is balanced, so teams of 1 to 5 have about the same best speed. If a phone dies, the rim is shared again between the others at once, and the seat comes back on reconnecting.

**From a small team to the whole office.** One team always has two computer desks to beat. With more teams the office gets 40% wider, up to four desks race at once, and ramming is part of the game: a good hit bends the other desk's path and spins it, so its team loses their aim. With more than four teams it becomes a tournament. All heats run at the same time, so everyone plays in round one, and it ends in one final. Rooms are capped at 120 people.

**People choose their teams.** Players can move, start a team and name it after their department. The host can also mix everyone into even teams.

**Knocked-out players stay in the game.** They vote on what happens next: a chai spill, a runaway chair, an open window or a power cut. It hits every desk equally.

**The server decides everything.** Phones only send their aim and "spray on/off". The server runs Box2D physics at 60 steps a second and sends positions 25 times a second. Phones draw a tenth of a second behind, so there is nearly always a newer position to glide towards. Your own aim and spray show instantly.

**An Indian office, drawn in code.** Terrazzo and red-oxide floors, steel almirahs, files tied in red cloth, a towel on the chair, a desert cooler, a chai trolley. There are no model or image files, so there is little to download.

**The camera follows the corridor, not the desk.** Desks get spun around a lot. A camera that spun with them would make people dizzy.

Inspired by the co-op steering in *Fart Together*. The theme, controls, tournament, ramming and audience voting are my own direction.

## Tested

- `npm test` covers steering, rim slices, ramming, teams, dropped phones, voting, the three levels and tournament brackets for every group from 1 to 120 people.
- `node scripts/tune.js` checks the route is clear and simulates players with 0.3 to 0.45 s reactions. A level takes them roughly 65 to 100 seconds.
- `node scripts/crowd.js 60` plays a whole tournament with simulated players.

## Smoothness

Two things made corners stutter, and both were found by measuring. Progress along the route moved in half-metre steps, which jerked the camera back and forth; it is now continuous and the camera turns on a spring. Rooms were also sent to the graphics chip the first time they came into view, costing 25 to 37 ms; the whole office is now drawn once during the countdown.

## Limits

- Rooms live in memory on one server, so a restart ends games in progress. That is also why it runs on Railway, as one always-on server in Singapore, and not on serverless functions.
- iPhones do not support vibration in the browser.

## Run it

```
npm install
npm run dev
```

Open http://localhost:3000. Phones on the same Wi-Fi can use the computer's IP address.

| Folder | What is in it |
|---|---|
| `shared/map.js` | Both floor plans, the levels, the route and the rim slices, used by server and phones |
| `server/sim.js` | Physics, surprises, one race |
| `server/room.js` | Players, teams, levels, tournament |
| `client/` | 3D office, sound, screens |

Built with Node.js, Socket.IO, planck.js and Three.js, with AI assistance (Claude).
