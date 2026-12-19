// v245: the SHARED MATCH of Jang (PUBG style): when 2 or more real players are in a combat room, the SERVER runs the bots and the loot, so everybody fights the same
// bots and picks up the same guns. The phones only show what the server says (positions 10x a second) and ask it for things (shoot, take, drop).
// Solo Jang is not touched: it keeps running its own CombatSim on the phone.
import { CombatSim, CMB, LOOT_KINDS, botCount, DIFFS, GUNS, cmbH, BOT_W } from './public/js/combat.js';
const q2 = (v) => Math.round(v * 100) / 100;
export class CombatHost {
  constructor(seed, bcast, sendTo, diff, n, users) { this.sim = new CombatSim(seed | 0, n || botCount(diff, false, true), users);   /* v695: users = real players in the room: the loot grows with them */ this.sim.noRespawn = true; this.sim.setDiff(diff);   /* v378: easy 5 / medium 8 / hard 12 bots, and a dead bot stays dead (PUBG) */ this.bcast = bcast; this.sendTo = sendTo; this.tk = 0; this.cid = new Map(); }
  botsMsg() { const rb = this.sim.bots.filter((q) => !q.droid); return { t: 'cb', na: rb.filter((q) => q.alive).length, nt: rb.length, st: q2(this.sim.t), b: this.sim.bots.map((b) => [q2(b.x), q2(b.z), q2(b.yaw), Math.max(0, b.hp | 0), b.alive ? 1 : 0, +(b.speed || 0).toFixed(1), b.walk ? 1 : 0, Math.max(0, BOT_W.indexOf(b.weapon)), b.y == null ? null : q2(b.y), b.stn | 0, +(b.thr || 0).toFixed(2), b.droid ? b.dtm + 1 : 0, b.sq | 0, b.vid ? b.vid * 8 + (b.seat | 0) : 0]), ...(this.sim.sv && this.sim.sv.length ? { sv: this.sim.sv.map((v) => [v.id, v.k === 'jeep' ? 0 : 1, q2(v.x), q2(v.z), q2(v.yaw), q2(v.y), +v.sp.toFixed(1), v.seats.some(Boolean) ? 1 : 0]) } : null), ...(this.sim.animals.length ? { an: this.sim.animals.map((a) => [q2(a.x), q2(a.z), q2(a.yaw), Math.max(0, a.hp | 0), a.alive ? 1 : 0, a.st | 0, a.fl ? 1 : 0, q2(a.ph || 0)]) } : null) }; }   /* v696: + the village animals [x, z, yaw, hp, alive, state, burning, oxen phase] */
  lootItem(it) { return [it.id, it.k, q2(it.x), q2(it.z), it.spot, it.am && typeof it.am === 'object' ? [it.am.mag | 0, it.am.res | 0] : 0, it.alive ? 1 : 0, it.gold | 0, it.y === undefined ? null : q2(it.y)]; }
  addDroid(tm) { this.sim.addDroid(tm); }
  addSquad(n, sd, ally) { this.sim.addSquad(n, sd, ally); }   // v829: the AI SQUAD of Science-Daan bots
  dropDroid(tm) { for (const b of this.sim.bots) if (b.droid && b.dtm === (tm | 0) && b.alive) { b.alive = false; b.hp = 0; b.respawn = 1e9; b.dieT = 0; } }   // v720: the team is out: its INTELLIDROID goes with it   // v457: INTELLIDROID
  init(id) { this.sendTo(id, { ...this.botsMsg(), t: 'cinit', l: this.sim.loot.filter((it) => it.alive).map((it) => this.lootItem(it)) }); }
  tick(dt, players) {   // players: [{id, x, z, al}] in world coordinates
    const PL = players.map((p) => ({ id: p.id, x: p.x - CMB.x, y: p.y, z: p.z - CMB.z, hp: p.al ? 100 : 0, alive: !!p.al, mv: p.mv, stn: p.stn, tm: p.tm, dn: !!p.dn, rd: !!p.rd }));
    if (this.sim.droidBot) { const T = (this.sim.ptm = this.sim.ptm || {}); for (const p of players) T[p.id] = p.tm; }
    this.sim.tick(dt, PL.length ? PL : [{ id: 0, x: 9999, z: 9999, hp: 0, alive: false }]);
    const ev = this.sim.drain(), out = [];
    for (const e of ev) {
      if (e.k === 'lootnew') { const it = this.sim.loot.find((l) => l.id === e.id); if (it) { const o = { k: 'lootnew', i: this.lootItem(it) }; if (this.cid.has(e.id)) { const c = this.cid.get(e.id); o.cid = c.c; o.cs = c.s; this.cid.delete(e.id); }   /* v404: the temp id is only meaningful to the player who dropped it (every player counts 1,2,3..: another player's drop used to hijack MY temp item, so the item I dropped stayed on the floor after somebody picked it up) */ out.push(o); } }
      else if (e.k === 'shot') out.push({ k: 'shot', id: e.id, x: q2(e.x), z: q2(e.z), tx: q2(e.tx), tz: q2(e.tz), tp: e.tp, hit: e.hit ? 1 : 0, dmg: q2(e.dmg), zn: e.zn | 0, w: e.w });
      else if (e.k === 'kill') out.push({ k: 'kill', id: e.id, x: q2(e.x), z: q2(e.z), w: e.w, by: e.by, h: e.h ? 1 : 0, kw: typeof e.kw === 'string' ? e.kw : undefined, kb: Number.isInteger(e.kb) ? e.kb : undefined });
      else if (e.k === 'bothit') out.push({ k: 'bothit', id: e.id, x: q2(e.x), z: q2(e.z), h: e.h ? 1 : 0, by: e.by });
      else if (e.k === 'nade') out.push({ k: 'nade', id: e.id, x: q2(e.x), z: q2(e.z), lx: q2(e.lx), lz: q2(e.lz), mo: e.mo ? 1 : 0 });
      else if (e.k === 'nbang') out.push({ k: 'nbang', x: q2(e.x), z: q2(e.z), tp: e.tp, dmg: e.dmg });
      else if (e.k === 'lootgone') out.push({ k: 'lootgone', id: e.id });
      else if (e.k === 'airplane') out.push({ k: 'airplane', n: e.n, x: q2(e.x), z: q2(e.z), hd: [q2(e.hd[0]), q2(e.hd[1])] });
      else if (e.k === 'drev') { if (e.to !== undefined) this.sendTo(e.to, { t: 'jr', from: -777 }); }   /* v568: the INTELLIDROID revived him */
      else if (e.k === 'airland') out.push({ k: 'airland', n: e.n, x: q2(e.x), z: q2(e.z) });
      else if (e.k === 'supply') out.push({ k: 'supply', x: q2(e.x), z: q2(e.z), by: Number.isInteger(e.by) ? e.by : -1 });   // v828
      else if (e.k === 'flare') out.push({ k: 'flare', x: q2(e.x), z: q2(e.z), by: Number.isInteger(e.by) ? e.by : -1 });   // v727: a flare was fired: every screen shows the red flare
    }
    if (out.length) this.bcast({ t: 'ce', e: out });
    { const H = this.hist || (this.hist = []); H.push({ t: this.sim.t, p: this.sim.bots.map((b) => [b.x, b.z, b.y]) }); while (H.length > 40 || (H.length > 2 && this.sim.t - H[0].t > 1.6)) H.shift(); }   // v516: where every bot was in the last 1.5 s (lag compensation)
    if ((this.tk++ & 1) === 0) this.bcast(this.botsMsg());   // 10 times a second
  }
  // ---- what a player asks for (checked: sane numbers, close to where he really is)
  near(p, x, z, r) { return p && Number.isFinite(p.jx) && Math.hypot(p.jx - CMB.x - x, p.jz - CMB.z - z) < r; }
  /* v516 LAG COMPENSATION: a bullet is tested against the bots as the SHOOTER saw them (the server time of the snapshot on his screen), not where they are now - at 300-700 ms ping every bullet at a moving bot used to miss */
  rewound(st, fn) {
    const H = this.hist; if (!H || !H.length || !Number.isFinite(st)) return fn();
    const T = Math.max(this.sim.t - 0.9, Math.min(this.sim.t, st)); let a = H[0], b = null; for (let i = H.length - 1; i >= 0; i--) if (H[i].t <= T) { a = H[i]; b = H[i + 1] || null; break; }
    const k = b && b.t > a.t ? Math.max(0, Math.min(1, (T - a.t) / (b.t - a.t))) : 0, bots = this.sim.bots, keep = bots.map((q) => [q.x, q.z, q.y]);
    bots.forEach((q, i) => { const pa = a.p[i], pb = b ? b.p[i] : pa; if (!pa || !pb || !q.alive || q.droid) return; if (Math.hypot(pb[0] - pa[0], pb[1] - pa[1]) > 8) { q.x = pa[0]; q.z = pa[1]; } else { q.x = pa[0] + (pb[0] - pa[0]) * k; q.z = pa[1] + (pb[1] - pa[1]) * k; } });
    try { return fn(); } finally { bots.forEach((q, i) => { q.x = keep[i][0]; q.z = keep[i][1]; }); }
  }
  shoot(p, m) { const f = (v, a, b) => Number.isFinite(v) && v >= a && v <= b; if (!f(m.ox, -400, 400) || !f(m.oz, -400, 400) || !f(m.fx, -1.01, 1.01) || !f(m.fz, -1.01, 1.01) || !f(m.range, 1, 520) || !f(m.dmg, 0, 6) || !this.near(p, m.ox, m.oz, 25)) return; const sim = this.sim, wid = typeof m.w === 'string' && GUNS[m.w] ? m.w : undefined, hb = Number.isInteger(m.hb) && m.hb >= 0 && m.hb < sim.bots.length ? m.hb : -1; let r = -1, hit0 = null, pr0 = 1e9; this.rewound(m.st, () => { r = sim.shoot(m.ox, m.oz, m.fx, m.fz, m.range, m.dmg, Number.isFinite(m.y) ? m.y : undefined, p.id, 0.9, f(m.b0, -60, 300) && f(m.bs, -4, 4) && f(m.bk, 0, 60) ? { y: m.b0, sl: m.bs, k: m.bk / 1e6 } : undefined, wid); hit0 = sim.lastBest; if (hb >= 0) { const q = sim.bots[hb]; pr0 = Math.abs(-(q.x - m.ox) * m.fz + (q.z - m.oz) * m.fx); } });
    /* v560: CLAIMED HIT. The shooter's screen showed his bullet on bot hb but the server's re-trace found nobody (ping, low fps, a bot that moved): the hit counts when that bot is alive and not his own droid, is close to the bullet line (3.2 m, at the lag-compensated OR the current spot), in front of him within range, and no wall / hill stopped the bullet before it */
    if (!hit0 && hb >= 0) { const q = sim.bots[hb]; if (q && q.alive && !sim.friendly(q, p.id) && !(q.droid && q.placed === false)) { const dx = q.x - m.ox, dz = q.z - m.oz, a = dx * m.fx + dz * m.fz, pr = Math.min(pr0, Math.abs(-dx * m.fz + dz * m.fx)); if (a > 0.2 && a <= m.range + 1 && pr <= 3.2 && (r < 0 || r >= a - 0.5)) { const DF = DIFFS[sim.diff] || DIFFS.medium; const bal2 = f(m.b0, -60, 300) && f(m.bs, -4, 4) && f(m.bk, 0, 60) ? { y: m.b0, sl: m.bs, k: m.bk / 1e6 } : null, H2 = [1.8, 1.25, 0.6][q.stn | 0] || 1.8, gy2 = q.y != null ? q.y : cmbH(q.x, q.z), rel2 = bal2 ? bal2.y + bal2.sl * a - bal2.k * a * a - gy2 : undefined, head2 = rel2 !== undefined && rel2 >= H2 - 0.35 && rel2 <= H2 + 0.15 && pr <= 1.1;   /* v579: a claimed hit can be a HEAD shot too (the bullet height at the bot is checked, the line must pass within 1.1 m) - it was always counted as a body hit */
 q.lastHead = head2; sim.hurt(q, sim.bulletDmg(wid, m.dmg, a, head2, rel2, H2, DF), m.ox, m.oz, p.id, wid); } } } }
  melee(p, m) { const f = (v, a, b) => Number.isFinite(v) && v >= a && v <= b; if (!f(m.x, -400, 400) || !f(m.z, -400, 400) || !f(m.fx, -1.01, 1.01) || !f(m.fz, -1.01, 1.01) || !f(m.reach, 0, 4.5) || !f(m.dmg, 0, 60) || !this.near(p, m.x, m.z, 15)) return; this.sim.melee(m.x, m.z, m.fx, m.fz, m.reach, m.dmg, p.id); }
  /* v693: a VEHICLE hit (car, jeep, bike): the driver's phone sends the car's centre, heading and size; every bot inside that box (a little wider, the server's bots are a moment ahead of the phone's) is hurt. The old cmelee test only reached a narrow cone in front of a point 1.2 m ahead - a bike (reach 1.3 m) hardly ever connected */
  ram(p, m) { const f = (v, a, b) => Number.isFinite(v) && v >= a && v <= b; if (!f(m.x, -400, 400) || !f(m.z, -400, 400) || !f(m.fx, -1.01, 1.01) || !f(m.fz, -1.01, 1.01) || !f(m.hl, 0.4, 4.5) || !f(m.hw, 0.1, 2.5) || !f(m.dmg, 0, 110) || !this.near(p, m.x, m.z, 15)) return; this.sim.ram(m.x, m.z, m.fx, m.fz, m.hl, m.hw, m.dmg, p.id); }
  blast(p, m) { const f = (v, a, b) => Number.isFinite(v) && v >= a && v <= b; if (!f(m.x, -400, 400) || !f(m.z, -400, 400) || !f(m.r, 1, 14) || !this.near(p, m.x, m.z, 60)) return; this.sim.blast(m.x, m.z, m.r, 3.2, p.id); }
  take(p, m) { const id = m.id | 0, it = this.sim.loot.find((l) => l.id === id && l.alive); if (!it || !this.near(p, it.x, it.z, 8)) return; this.sim.take(it.x, it.z, (l) => l.id === id); }
  drop(p, m) { if (typeof m.k !== 'string' || m.k.length > 12 || !Number.isFinite(m.x) || !Number.isFinite(m.z) || !this.near(p, m.x, m.z, 12)) return; const it = this.sim.dropLoot(m.k, m.x, m.z); if (Number.isFinite(m.y) && m.y > -10 && m.y < 200) it.y = m.y; it.am = m.am && typeof m.am === 'object' ? { mag: Math.max(0, Math.min(999, m.am.mag | 0)), res: Math.max(0, Math.min(999, m.am.res | 0)) } : 0; if (m.g) { it.gold = 1; it.exp = this.sim.t + 150; } if (Number.isFinite(m.cid)) this.cid.set(it.id, { c: m.cid | 0, s: m.sid | 0 }); }
  drev(p, m) { const T = p && Number.isFinite(p.jtm) ? p.jtm | 0 : -1, D = this.sim.bots.find((q) => q.droid && q.dtm === T && !q.alive && q.placed !== false); if (D && p.jal && this.near(p, D.x, D.z, 5)) this.sim.reviveDroid(D); }   // v653: a player of the droid's team knelt beside the dead INTELLIDROID for 7 s
  fdrv(p, m) { const T = p && Number.isFinite(p.jtm) ? p.jtm | 0 : -1; if (T >= 0 && p.jdn !== 0) this.sim.forceDroid(T); }   // v780: FORCE REVIVE button
  fire(p, m) { if (Number.isFinite(m.x) && Number.isFinite(m.z) && this.near(p, m.x, m.z, 60)) this.sim.addFire(m.x, m.z, 3.4, 8, p.id); }
  /* v727 FLARE GUN: the player fired it where he stands (within 30 m of his real place); the server decides (inside the blue circle, at most 2 a match) and answers only him with cfr */
  flare(p, m) { const good = Number.isFinite(m.x) && Number.isFinite(m.z) && this.near(p, m.x, m.z, 30) && p.jal; const r = good ? this.sim.callFlare(m.x, m.z, p.id) : { ok: 0, why: 'YOU CANNOT FIRE A FLARE NOW' }; this.sendTo(p.id, { t: 'cfr', ok: r.ok ? 1 : 0, why: r.why || '' }); }
  svt(p, m) { const id = m.id | 0, v = (this.sim.sv || []).find((x) => x.id === id); if (v && p.jal && this.near(p, v.x, v.z, 10)) this.sim.sqTake(id); }   // v863: a player climbed onto an EMPTY squad bike / jeep: the server takes it out of the world (nobody else can get it, the bots stop heading for it)
  sup(p, m) { if (Number.isFinite(m.x) && Number.isFinite(m.z) && this.near(p, m.x, m.z, 30) && p.jal) this.sim.landSupply(m.x, m.z, p.id); }   // v828: a gunless player landed in an empty area: a care package next to him
  shield(p, m) { if (Number.isFinite(m.x) && Number.isFinite(m.z) && Number.isFinite(+m.ang) && this.near(p, m.x, m.z, 60)) this.sim.addShield(m.x, m.z, +m.ang, +m.y); }   // v739
  smoke(p, m) { if (Number.isFinite(m.x) && Number.isFinite(m.z) && this.near(p, m.x, m.z, 60)) this.sim.addSmoke(m.x, m.z, 6.5, 15); }
}
void LOOT_KINDS;
