// v245: the SHARED MATCH on the phone: the same API as CombatSim (bots, loot, shoot, take...) but the bots and the loot are driven by the SERVER's snapshots, so every player of the room
// fights the same bots and picks up the same guns. Hits are predicted here (instant hit marker) and sent to the server, which decides.
import { CombatSim, BOT_W } from './combat.js';
export class NetSim extends CombatSim {
  constructor(seed, net, myId) {
    super(seed, 8); this.net = net; this.myId = myId; this.ready = false; this.tgt = this.bots.map(() => null); this.tmpN = 0; this.tmpMap = new Map(); this.sid = 1 + Math.floor(Math.random() * 2e9);
    this.loot = []; this.used = new Set(); this.hello();
  }
  hello() { this.net.send({ t: 'chello' }); this.helloT = 0; }
  // ---- from the server
  onInit(m) { while (this.bots.length < (m.b || []).length) { this.bots.push(this.newBot(this.bots.length)); this.tgt.push(null); } if ((m.b || []).length) { this.bots.length = m.b.length; this.tgt.length = m.b.length; }   // v378: the server decides how many bots (by difficulty)
    this.applyBots(m.b, true); this.applySv(m.sv, true); this.applyAnimals(m.an, true); this.loot = []; for (const a of m.l || []) this.addLoot(a); this.ready = true; }
  addLoot(a) { const [id, k, x, z, spot, am, al, gold, yy] = a; let it = this.loot.find((l) => l.id === id); if (!it) { it = { id }; this.loot.push(it); } Object.assign(it, { k, x, z, y: yy === null || yy === undefined ? undefined : yy, spot: -1, am: Array.isArray(am) ? { mag: am[0], res: am[1] } : undefined, alive: !!al, gold: gold | 0 }); return it; }
  applyBots(arr, snap) {
    while (this.bots.length < arr.length) { this.bots.push(this.newBot(this.bots.length)); this.tgt.push(null); }   /* v771: if the first full list (cinit) was missed, the bots still grow to the server's count (the HUD showed 8/8) */
    this.lastBotsAt = this.t;
    for (let i = 0; i < arr.length && i < this.bots.length; i++) { const a = arr[i], b = this.bots[i], was = b.alive;
      b.hp = a[3]; b.alive = !!a[4]; b.speed = a[5]; b.walk = !!a[6]; b.weapon = BOT_W[a[7] | 0] || 'pistol'; b.sq = a[12] | 0; b.vid = a[13] ? a[13] >> 3 : 0; b.seat = a[13] ? a[13] & 7 : 0; b.id = i; b.y = a[8] == null ? null : a[8]; b.stn = a[9] | 0; b.thr = a[10] || 0; b.droid = a[11] ? 1 : 0; b.dtm = (a[11] | 0) - 1;   /* v457 INTELLIDROID */
      if (was && !b.alive) b.dieT = 0; { const pg = this.tgt[i]; let vx = 0, vz = 0; if (!snap && was && b.alive && pg && pg.at !== undefined) { const dtp = this.t - pg.at; if (dtp > 0.03 && dtp < 0.6) { vx = (a[0] - pg.rx) / dtp; vz = (a[1] - pg.rz) / dtp; if (vx * vx + vz * vz > 64) vx = vz = 0; else { vx = (pg.vx || 0) * 0.4 + vx * 0.6; vz = (pg.vz || 0) * 0.4 + vz * 0.6; } } } this.tgt[i] = { x: a[0], z: a[1], yaw: a[2], rx: a[0], rz: a[1], at: this.t, vx, vz, ex: 0 }; }   /* v512: remember the speed too: between two snapshots (10 / s) the bot keeps moving at it, so it does not step */
      if (snap || !was || Math.hypot(a[0] - b.x, a[1] - b.z) > 8) { b.x = a[0]; b.z = a[1]; b.yaw = a[2]; } }
  }
  /* v854 SQUAD VEHICLES from the server: [id, 0 jeep / 1 bike, x, z, yaw, y, speed]; they glide to the last snapshot */
  applySv(arr, snap) {
    if (!arr) { if (this.sv && this.sv.length && snap) this.sv = []; return; } const old = new Map((this.sv || []).map((v) => [v.id, v])), out = [];
    for (const q of arr) { let v = old.get(q[0]); if (!v) { v = { id: q[0], k: q[1] ? 'bike' : 'jeep', x: q[2], z: q[3], yaw: q[4], y: q[5], sp: q[6] }; } v.tx = q[2]; v.tz = q[3]; v.tyaw = q[4]; v.ty = q[5]; v.sp = q[6]; v.occ = q[7] | 0; if (snap || Math.hypot(q[2] - v.x, q[3] - v.z) > 12) { v.x = q[2]; v.z = q[3]; v.yaw = q[4]; v.y = q[5]; } out.push(v); }
    this.sv = out;
  }
  /* v863: climb onto an EMPTY squad vehicle in an online match: it goes out of my list at once and the server is told to take it out of the world for everybody */
  sqTake(id) { const i = (this.sv || []).findIndex((v) => v.id === id); if (i < 0) return null; const v = this.sv[i]; if (v.occ) return null; this.sv.splice(i, 1); try { this.net.send({ t: 'csvt', sid: this.sid, id }); } catch (e) { /* noop */ } return { k: v.k, x: v.x, z: v.z, y: v.y, yaw: v.yaw }; }
  /* v696 the village animals: the server runs them (fires, bullets, wandering); here they only glide to the last snapshot */
  applyAnimals(arr, snap) {
    if (!arr) return; this.aTgt = this.aTgt || [];
    for (let i = 0; i < arr.length && i < this.animals.length; i++) { const q = arr[i], a = this.animals[i], was = a.alive;
      a.hp = q[3]; a.alive = !!q[4]; a.st = q[5]; a.fl = q[6]; a.ph = q[7]; if (was && !a.alive) a.dieT = 0;
      this.aTgt[i] = { x: q[0], z: q[1], yaw: q[2] }; if (snap || !was || Math.hypot(q[0] - a.x, q[1] - a.z) > 6) { a.x = q[0]; a.z = q[1]; a.yaw = q[2]; } }
  }
  onEvents(list, myId) {
    for (const e of list) {
      if (e.k === 'lootnew') { const [id] = e.i; if (e.cid !== undefined && e.cs === this.sid && this.tmpMap.has(e.cid)) { const t = this.tmpMap.get(e.cid); this.tmpMap.delete(e.cid); t.id = id; } else this.addLoot(e.i); }
      else if (e.k === 'lootgone') { const it = this.loot.find((l) => l.id === e.id); if (it) it.alive = false; }
      else this.events.push({ ...e, hit: !!e.hit });   // shot / kill / bothit: the scene shows them (a kill only counts for the one who made it: e.by)
    }
  }
  // ---- the scene calls these every frame / on actions (same names as CombatSim)
  tick(dt) {
    this.t += dt; this.helloT += dt;
    if (!this.ready && this.helloT > 2.5) this.hello();   /* v809 NO LOOT / NO BOTS ON A SLOW PHONE: the server sends the full bot + loot list (cinit) ONCE, when this phone says hello. A phone that was still loading (an Android) missed it and never asked again: it saw no weapons and no bots for the whole match (the helloT clock was counted but never used). Now it asks again every 2.5 s until the list has arrived. */
    if (this.sv) { const fv = Math.min(1, dt * 9); for (const v of this.sv) { if (v.tx === undefined) continue; v.x += (v.tx - v.x) * fv; v.z += (v.tz - v.z) * fv; v.y += (v.ty - v.y) * fv; v.yaw += Math.atan2(Math.sin(v.tyaw - v.yaw), Math.cos(v.tyaw - v.yaw)) * fv; } }   // v854
    { const f2 = Math.min(1, dt * 9); for (let i = 0; i < this.animals.length; i++) { const a = this.animals[i], g = this.aTgt && this.aTgt[i]; if (!a.alive) { a.dieT += dt; continue; } if (!g) continue; a.x += (g.x - a.x) * f2; a.z += (g.z - a.z) * f2; a.yaw += Math.atan2(Math.sin(g.yaw - a.yaw), Math.cos(g.yaw - a.yaw)) * f2; } }   // v696 if (!this.ready && this.helloT > 2) this.hello();
    const f = Math.min(1, dt * 12);
    for (let i = 0; i < this.bots.length; i++) { const b = this.bots[i], g = this.tgt[i]; if (!b.alive) { b.dieT += dt; } if (b.flash > 0) b.flash -= dt; if (!g) continue; if ((g.vx || g.vz) && g.ex < 0.3) { g.ex += dt; g.x += g.vx * dt; g.z += g.vz * dt; } b.x += (g.x - b.x) * f; b.z += (g.z - b.z) * f; b.yaw += Math.atan2(Math.sin(g.yaw - b.yaw), Math.cos(g.yaw - b.yaw)) * f; }
  }
  hurt(b, d) { if (!b.alive) return; b.flash = 0.15; }
  hurtAnimal() { }   // v696: animal hp and deaths come from the server too   // only a hit marker here: hp and kills come from the server
  take(px, pz, can) {
    for (const it of this.loot) { if (!it.alive || (it.nt && it.nt > this.t)) continue; if ((it.x - px) ** 2 + (it.z - pz) ** 2 < 1.8 * 1.8) { if (can && !can(it)) continue; it.alive = false; if (it.id > 0) this.net.send({ t: 'ctake', id: it.id }); return it; } }
    return null;
  }
  dropLoot(k, x, z, gold) {
    const it = { k, x, z, spot: -1, alive: true, nt: this.t + 1.5, id: -(++this.tmpN), gold: gold ? 1 : 0 }; this.loot.push(it); const cid = this.tmpN; this.tmpMap.set(cid, it);
    Promise.resolve().then(() => this.net.send({ t: 'cdrop', sid: this.sid, k, x: +x.toFixed(2), z: +z.toFixed(2), am: it.am && typeof it.am === 'object' ? { mag: it.am.mag | 0, res: it.am.res | 0 } : 0, cid, g: gold ? 1 : 0, y: Number.isFinite(it.y) ? +it.y.toFixed(2) : undefined }));   // (the caller sets it.am right after this call)
    return it;
  }
  shoot(ox, oz, fx, fz, range, dmg, y, by, slack, bal, wid) { const r = super.shoot(ox, oz, fx, fz, range, dmg, y, undefined, undefined, bal, wid);   /* v563 FIX: the signature had 'bal' as the 8th argument but the caller passes it as the 10th, so ONLINE every shot lost its bullet slope / height: a flat bullet that hills blocked and that ignored the bot's height = bots on slopes took no damage online */ this.net.send({ t: 'cshoot', st: this.srvT + Math.max(0, Math.min(0.3, this.t - (this.lastBotsAt || this.t))), ...(bal ? { b0: +bal.y.toFixed(2), bs: +bal.sl.toFixed(4), bk: +(bal.k * 1e6).toFixed(2) } : null), ox: +ox.toFixed(2), oz: +oz.toFixed(2), fx: +fx.toFixed(3), fz: +fz.toFixed(3), range: Math.min(500, range), dmg, w: typeof wid === 'string' ? wid.slice(0, 11) : undefined, y: Number.isFinite(y) ? +y.toFixed(2) : undefined, hb: this.lastBest ? this.lastBest.id : undefined }); return r; }   /* v560: also tell the server WHICH bot my screen showed me hitting: at 300 ms ping and 14 fps the server's own re-trace misses a moving bot (checked by the server: range, walls, distance from the line) */
  melee(x, z, fx, fz, reach, dmg) { const r = super.melee(x, z, fx, fz, reach, dmg); this.net.send({ t: 'cmelee', x: +x.toFixed(2), z: +z.toFixed(2), fx: +fx.toFixed(3), fz: +fz.toFixed(3), reach, dmg }); return r; }
  blast(x, z, r, dmg) { super.blast(x, z, r, dmg); this.net.send({ t: 'cblast', x: +x.toFixed(2), z: +z.toFixed(2), r }); }
  addShield(x, z, ang, y) { this.net.send({ t: 'cshield', x: +x.toFixed(2), z: +z.toFixed(2), ang: +ang.toFixed(2), y: +y.toFixed(2) }); }   // v739
  addSmoke(x, z) { this.net.send({ t: 'csmoke', x: +x.toFixed(2), z: +z.toFixed(2) }); }
  reviveDroid(b) { if (!b || !b.droid || b.alive) return false; this.net.send({ t: 'cdrev' }); return true; }   // v653: the server revives the dead droid of my team
  forceDroid() { this.net.send({ t: 'cfdrv' }); return true; }   // v780: FORCE REVIVE: the server orders the droid of my team to me
  callFlare(x, z) { this.net.send({ t: 'cflare', x: +x.toFixed(2), z: +z.toFixed(2) }); return { ok: 2, why: '' }; }   // v727: the SERVER decides (circle, 2 a match) and answers cfr; ok 2 = asked, waiting
  landSupply(x, z) { this.net.send({ t: 'csup', x: +x.toFixed(2), z: +z.toFixed(2) }); return 1; }   // v828: the SERVER decides (no weapon within 50 m, 2 a player) and sends the loot + a 'supply' event
  addFire(x, z) { this.net.send({ t: 'cfire', x: +x.toFixed(2), z: +z.toFixed(2) }); }
}
