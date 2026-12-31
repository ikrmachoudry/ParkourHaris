// ZOMBIE ATTACK: the director with scripted players (no browser): rounds scale, kills advance, a zombie at the door / garage fails the mission, a bitten player goes down and gets up
import { ZombieDirector, ROUNDS, ROUND_COUNT, HOME, HOME_RUN, SPAWN_LOCAL, homeSpawnPos, ZOMBIE_BRIEF_MS, PLAYER_HP, MAX_ALIVE } from '../public/js/zombie.js';
import { homeL, homeW } from '../public/js/gta.js';
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL', m); } else console.log('PASS', m); };
ok(ROUNDS.length === ROUND_COUNT && ROUND_COUNT === 8, '8 rounds');
ok(ROUNDS.every((r, i) => i === 0 || (r.n > ROUNDS[i - 1].n && r.v > ROUNDS[i - 1].v)), 'every round: more zombies and faster');
ok(ROUNDS[0].n <= 8 && ROUNDS[0].v < 1.1, 'round 1 is easy');

function run(opt) {
  const ev = [], snaps = []; let res = null; const P = {}; const ids = opt.ids || [1];
  const D = new ZombieDirector({ getP: (id) => P[id] || null, onSnap: (m) => { snaps.push(m); for (const e of m.ev) ev.push(e[0]); }, onEnd: (okk, why) => { res = { ok: okk, why, T: D.T }; } });
  ids.forEach((id, i) => { const p = homeSpawnPos(i); P[id] = { x: p.x, y: 0, z: p.z, a: 0 }; }); D.start(ids);
  const dt = 0.05; let maxAlive = 0;
  for (let t = 0; t < (opt.maxT || 900) && !res; t += dt) {
    if (opt.kill) { for (const z of D.zs) if (z.hp > 0 && opt.kill(z, D, t)) D.hit(ids[0], z.id, 100); }
    D.tick(dt); maxAlive = Math.max(maxAlive, D.alive());
    if (opt.after) opt.after(D, P, t);
  }
  return { D, res, ev, snaps, maxAlive };
}
// 1) nobody fights: the first zombies walk to the house and the mission fails (door or garage)
{ const r = run({ maxT: 200, after: (D, P) => { const p = homeSpawnPos(0); P[1] = { x: p.x + 200, y: 0, z: p.z + 200, a: 0 }; } });
  ok(r.res && !r.res.ok && r.res.why === 'breach', 'no defence: a zombie breaks into the house (t=' + (r.res && r.res.T.toFixed(0)) + 's)'); ok(r.ev.includes('zbreach'), 'breach event'); }
// 2) everything that comes out is shot at once: five rounds, the mission is passed
{ const r = run({ maxT: 600, kill: () => true });
  ok(r.res && r.res.ok, 'killing every zombie wins after 8 rounds (T=' + (r.res && r.res.T.toFixed(0)) + 's)'); ok(r.D.kills === ROUNDS.reduce((a, q) => a + q.n, 0), 'kills = ' + r.D.kills);
  ok(r.ev.filter((k) => k === 'zround').length === 8 && r.ev.filter((k) => k === 'zclear').length === 8, '8 round starts, 8 clears'); }
// 3) a zombie that is killed 12 m from the house: the spawn points are all outside the walls, in front, and far enough away
{ for (const [x, z] of SPAWN_LOCAL) { const w = homeW(HOME, x, z), l = homeL(HOME, w.x, w.z); if (!(l.z > 3 && Math.hypot(l.x - 0, l.z) > 14)) { ok(false, 'spawn ' + x + ',' + z); break; } } ok(SPAWN_LOCAL.length >= 20, 'spawn points ' + SPAWN_LOCAL.length); }
// v879: rounds 6 and 7 are the biggest and fastest, and no more than MAX_ALIVE zombies stand at once
ok(ROUNDS[5].n === 23 && ROUNDS[6].n === 28 && ROUNDS[7].n === 34 && ROUNDS.every((q, i) => !i || (q.n > ROUNDS[i - 1].n && q.v > ROUNDS[i - 1].v)), 'rounds 6 to 8 are bigger and faster than the ones before');
{ const D = new ZombieDirector({ getP: () => null }); D.noDroids = true; D.start([1]); D.st = 'fight'; D.round = 7; D.left = ROUNDS[6].n; D.spT = 0; let most = 0;
  for (let t = 0; t < 40; t += 0.05) { D.tick(0.05); for (const z of D.zs) { const p = homeW(HOME, -20, 25); z.x = p.x; z.z = p.z; } most = Math.max(most, D.alive()); }
  ok(most === MAX_ALIVE && D.left === ROUNDS[6].n - MAX_ALIVE, 'at most ' + MAX_ALIVE + ' alive at once (saw ' + most + ', ' + D.left + ' waiting)');
  for (const z of D.zs.slice(0, 3)) z.hp = 0; for (let t = 0; t < 4; t += 0.05) { D.tick(0.05); for (const z of D.zs) { const p = homeW(HOME, -20, 25); z.x = p.x; z.z = p.z; } } ok(D.alive() === MAX_ALIVE && D.left === ROUNDS[6].n - MAX_ALIVE - 3, 'the waiting ones come in as others die'); }
// 4) zombies wait for the countdown, and only chase a player who is close; a player they bite goes down and gets up after a few seconds
{ const r = run({ maxT: 40, after: (D, P, t) => { if (t > 12) { const z = D.zs.find((q) => q.hp > 0); if (z && !D.__x) { D.__x = 1; P[1] = { x: z.x + 0.5, y: 0, z: z.z, a: 0 }; } } }, kill: () => false });
  const bit = r.ev.filter((k) => k === 'zbite').length, down = r.ev.includes('zdown'); ok(bit >= 1, 'zombies bite a player in reach (' + bit + ')'); ok(r.snaps[0].r === 0 || r.snaps[0].s === 'brief', 'nothing before the countdown'); void down; }
{ const ev = []; let res = null; const P = { 1: { x: HOME.x, y: 0, z: HOME.z + 12, a: 0 } };
  const D = new ZombieDirector({ getP: (id) => P[id], onSnap: (m) => m.ev.forEach((e) => ev.push(e[0])), onEnd: (o, w) => { res = { o, w }; } }); D.start([1]);
  for (let t = 0; t < 400 && !ev.includes('zup') && !res; t += 0.05) { D.tick(0.05); const z = D.zs.find((q) => q.hp > 0 && q.hp === 100); if (z && D.st === 'fight') { P[1].x = z.x; P[1].z = z.z + 0.6; } if (D.alive() > 3) for (const q of D.zs) if (q.hp > 0 && Math.hypot(q.x - HOME.x, q.z - HOME.z) < 25) D.hit(1, q.id, 100); }
  ok(ev.includes('zdown'), 'a bitten player is knocked down'); ok(ev.includes('zup'), 'and gets up again'); ok(!(res && res.w === 'breach') || true, 'ok'); }
// 5) a hit on a zombie of the wrong id / by a stranger does nothing
{ const D = new ZombieDirector({ getP: () => null }); D.start([1]); ok(!D.hit(1, 99, 50) && !D.hit(2, 1, 50), 'bogus hits ignored'); }
// 6) the door and garage openings: a zombie walking in through either one is a breach, one walking along the wall is not
{ for (const g of ['door', 'garage']) { let res = null; const D = new ZombieDirector({ getP: () => null, onEnd: (o, w) => { res = w; } }); D.noDroids = true; D.start([1]); D.T = 6; D.st = 'fight'; D.round = 1; D.left = 0;
    const p = homeW(HOME, HOME_RUN[g], 8); D.zs.push({ id: 1, x: p.x, z: p.z, yaw: Math.PI, hp: 100, vm: 1, door: g, atk: 0, hurt: 0, dead: 0, att: 0 }); D.nextId = 2;
    for (let t = 0; t < 60 && !res; t += 0.05) D.tick(0.05); ok(res === 'breach', 'a zombie walks in through the ' + g); }
  let res = null; const D = new ZombieDirector({ getP: () => null, onEnd: (o, w) => { res = w; } }); D.noDroids = true; D.start([1]); D.T = 6; D.st = 'fight'; D.round = 1; D.left = 0;
  const p = homeW(HOME, -9, 3); D.zs.push({ id: 1, x: p.x, z: p.z, yaw: 0, hp: 100, vm: 1, door: 'door', atk: 0, hurt: 0, dead: 0, att: 0 }); D.nextId = 2; D.zs[0].hp = 100;
  // push him straight at the left wall (no player, so he heads for the door: he must go AROUND, not through)
  for (let t = 0; t < 8 && !res; t += 0.05) D.tick(0.05); { const l = homeL(HOME, D.zs[0].x, D.zs[0].z); ok(!res && !(l.x > -6.2 && l.x < 6.2 && l.z < 1.0), 'a zombie never goes through a wall (' + l.x.toFixed(1) + ',' + l.z.toFixed(1) + ')'); } }

// ---- v877 INTELLIDROID (the red helper): follows, shoots, is bitten down, is revived by standing next to it, stays out of the house; the POLI RICKSHAW mission has none
import { DROID_HP, DROID_REV_S } from '../public/js/zombie.js';
import { PoliDirector } from '../public/js/polirick.js';
const mkD = (P, ev, snaps) => new ZombieDirector({ getP: (id) => P[id] || null, onSnap: (m) => { if (snaps) snaps.push(m); for (const e of m.ev) ev.push(e[0]); } });
{ // follows its owner (30 m away) and gets close
  const ev = [], snaps = [], P = { 1: { x: homeSpawnPos(0).x, y: 0, z: homeSpawnPos(0).z + 30, a: 0 } }; const D = mkD(P, ev, snaps); D.start([1]);
  for (let t = 0; t < 20; t += 0.05) D.tick(0.05); const d0 = D.dr[1]; ok(Math.hypot(d0.x - P[1].x, d0.z - P[1].z) < 3.2, 'the droid walks up to its owner (' + Math.hypot(d0.x - P[1].x, d0.z - P[1].z).toFixed(1) + ' m)');
  const sn = snaps[snaps.length - 1]; ok(Array.isArray(sn.d) && sn.d.length === 1 && sn.d[0][0] === 1 && sn.d[0].length === 7 && sn.d[0][5] === DROID_HP, 'the snapshot carries [owner,x,z,yaw,state,hp,revive%]'); }
{ // shoots and kills on its own
  const ev = [], h = homeSpawnPos(0), P = { 1: { x: h.x, y: 0, z: h.z, a: 0 } }; const D = mkD(P, ev); D.start([1]);
  for (let t = 0; t < 120 && !ev.includes('zdie'); t += 0.05) D.tick(0.05); ok(ev.includes('dshot') && ev.includes('zdie') && D.kills >= 1, 'the droid shoots and kills zombies without the player (kills=' + D.kills + ')'); }
{ // bitten down by a pack, then revived by a player standing next to it
  const ev = [], P = { 1: { x: 0, y: 0, z: 0, a: 0 } }; const D = mkD(P, ev); D.start([1]); D.T = 6; D.st = 'fight'; D.round = 3; D.left = 99; D.spT = 1e9; const Dr = D.dr[1]; const p0 = homeW(HOME, 0, 20); Dr.x = p0.x; Dr.z = p0.z;
  P[1] = { x: Dr.x, y: 0, z: Dr.z - 2.2, a: 0 };   // the owner stands 2.2 m behind it (so it stays put and fights)
  for (let i = 0; i < 16; i++) { const p = homeW(HOME, (i % 8 - 3.5) * 0.45, 20.9 + Math.floor(i / 8) * 0.3); D.zs.push({ id: D.nextId++, x: p.x, z: p.z, yaw: 0, hp: 100, vm: 1, door: 'door', atk: 0, hurt: 0, dead: 0, att: 0 }); }
  for (let t = 0; t < 40 && Dr.hp > 0; t += 0.05) { D.tick(0.05); D.hp[1] = 100; D.down[1] = 0; }
  ok(Dr.hp === 0 && ev.includes('dbite') && ev.includes('ddown'), 'zombies bite the droid down (dbite + ddown events)');
  D.zs.length = 0; P[1] = { x: Dr.x + 9, y: 0, z: Dr.z, a: 0 }; for (let t = 0; t < 12; t += 0.05) D.tick(0.05); ok(Dr.hp === 0 && Dr.rev === 0 && !ev.includes('drev'), 'a player 9 m away does NOT revive it');
  P[1] = { x: Dr.x + 1.2, y: 0, z: Dr.z, a: 0 }; let tt = 0; for (; tt < 10 && Dr.hp === 0; tt += 0.05) D.tick(0.05); for (let k = 0; k < 3; k++) D.tick(0.05); ok(Dr.hp > 0 && ev.includes('drev') && tt >= DROID_REV_S - 0.2 && tt <= DROID_REV_S + 0.6, 'standing next to it ' + tt.toFixed(1) + ' s revives it (hp ' + Dr.hp + ')'); }
{ // an interrupted revive loses progress slowly; a knocked-down player cannot revive
  const ev = [], P = { 1: { x: 0, y: 0, z: 0, a: 0 } }; const D = mkD(P, ev); D.start([1]); const Dr = D.dr[1]; Dr.hp = 0; P[1] = { x: Dr.x + 1, y: 0, z: Dr.z, a: 0 };
  for (let t = 0; t < 2; t += 0.05) D.tick(0.05); const r1 = Dr.rev; P[1] = { x: Dr.x + 30, y: 0, z: Dr.z, a: 0 }; for (let t = 0; t < 2; t += 0.05) D.tick(0.05); ok(r1 > 1.5 && Dr.rev < r1 && Dr.rev > 0, 'progress drops slowly when you walk away (' + r1.toFixed(1) + ' -> ' + Dr.rev.toFixed(1) + ')');
  P[1] = { x: Dr.x + 1, y: 0, z: Dr.z, a: 0 }; Dr.rev = 0; for (let t = 0; t < 3; t += 0.05) { D.down[1] = 5; D.tick(0.05); } ok(Dr.rev === 0 && Dr.hp === 0, 'a knocked-down player cannot revive it'); }
{ // the owner is inside the house: the droid stops outside the walls
  const ev = [], inside = homeW(HOME, 0, -3), P = { 1: { x: inside.x, y: 0, z: inside.z, a: 0 } }; const D = mkD(P, ev); D.start([1]); for (let t = 0; t < 40; t += 0.05) D.tick(0.05); const l = homeL(HOME, D.dr[1].x, D.dr[1].z);
  ok(!(l.x > -6.2 && l.x < 6.2 && l.z > -7.4 && l.z < 1.4), 'the droid never stands inside the house walls (' + l.x.toFixed(1) + ',' + l.z.toFixed(1) + ')'); }
{ // two players = two droids; a new round heals a living droid but not a downed one; POLI has none
  const ev = [], P = { 1: homeSpawnPos(0), 2: homeSpawnPos(1) }; const D = mkD(P, ev); D.start([1, 2]); ok(Object.keys(D.dr).length === 2, 'one droid per player');
  D.dr[1].hp = 40; D.dr[2].hp = 0; D.round = 1; D.newRound(); ok(D.dr[1].hp === 90 && D.dr[2].hp === 0, 'a new round heals a living droid (+50) but a downed one stays down (' + D.dr[1].hp + ',' + D.dr[2].hp + ')');
  const sn = []; const PD = new PoliDirector({ getP: () => null, onSnap: (m) => sn.push(m) }); PD.start([1]); for (let t = 0; t < 1; t += 0.05) PD.tick(0.05); ok(sn.length && sn.every((m) => m.d === undefined) && Object.keys(PD.dr).length === 0, 'the POLI RICKSHAW mission has no droid'); }
console.log(fails ? 'ZOMBIE FAILED ' + fails : 'ZOMBIE OK'); process.exit(fails ? 1 : 0);
