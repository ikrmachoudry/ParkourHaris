// v681: PETROL CAN. A loot item (yellow jerry can). USE in the backpack: you pour an OIL LINE behind you while you walk (about 9 s, up to 29 m; v683: twice as long as before, as a line of small brown drops; the can is held at your hip, tilted, with a stream of oil drops), then the empty can is left standing at the end of the line.
// Any bullet that crosses the line / a molotov / a grenade / a fire next to it lights it; the fire then RUNS ALONG THE LINE (7 m/s) and when it reaches the can the CAN EXPLODES (the grenade blast + 8 s of flames). A bullet into the can itself blows it up at once. A burning line also sets off oil lines and gas cylinders next to it.
// Team up: the line is streamed to the room by the 'oil' message (k 0 = new points, k 2 = the can is put down, k 1 = lit at point i). Every screen runs the fire and the blast itself; only the player who lit it hurts the (server) bots, like the gas cylinder.
import * as THREE from 'three';
import { CMB, cmbH, cmbG } from './combat.js';

export const OIL = { MAX_OWN: 3, MAX_ALL: 9, STEP: 0.9, MAXPTS: 32, POUR_T: 9, SPEED: 7, FUSE: 0.35, FIRE_R: 1.5, FIRE_T: 6 };
const _C = {}; const G = (id, f) => _C[id] || (_C[id] = f());

/* the can: a yellow jerry can (slab body with the stamped X, a dark cap and a handle on top, spout on the +x top corner); about 0.5 m high */
export function canModel() {
  const g = new THREE.Group(), yel = G('my', () => new THREE.MeshStandardMaterial({ color: '#e2b72a', roughness: 0.55, metalness: 0.1 })), dk = G('md', () => new THREE.MeshStandardMaterial({ color: '#23262a', roughness: 0.7 })), red = G('mr', () => new THREE.MeshStandardMaterial({ color: '#b3261e', roughness: 0.6 }));
  const add = (geo, mat, x, y, z, rz) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); if (rz) m.rotation.z = rz; g.add(m); return m; };
  add(G('b', () => new THREE.BoxGeometry(0.4, 0.46, 0.17)), yel, 0, 0.25, 0);
  add(G('s', () => new THREE.BoxGeometry(0.41, 0.03, 0.175)), dk, 0, 0.1, 0);
  add(G('s2', () => new THREE.BoxGeometry(0.41, 0.03, 0.175)), dk, 0, 0.4, 0);
  add(G('x1', () => new THREE.BoxGeometry(0.46, 0.022, 0.012)), dk, 0, 0.25, 0.0905, 0.8);
  add(G('x1', () => new THREE.BoxGeometry(0.46, 0.022, 0.012)), dk, 0, 0.25, 0.0905, -0.8);
  add(G('x1', () => new THREE.BoxGeometry(0.46, 0.022, 0.012)), dk, 0, 0.25, -0.0905, 0.8);
  add(G('x1', () => new THREE.BoxGeometry(0.46, 0.022, 0.012)), dk, 0, 0.25, -0.0905, -0.8);
  add(G('h', () => new THREE.BoxGeometry(0.15, 0.1, 0.045)), yel, -0.07, 0.53, 0);
  add(G('hh', () => new THREE.BoxGeometry(0.07, 0.05, 0.05)), dk, -0.07, 0.545, 0);
  add(G('sp', () => new THREE.CylinderGeometry(0.035, 0.045, 0.12, 10)), yel, 0.15, 0.53, 0);
  add(G('cp', () => new THREE.CylinderGeometry(0.05, 0.05, 0.035, 10)), red, 0.15, 0.6, 0);
  return g;
}
const puddleTex = () => G('pt', () => {   /* v683: one strip of SMALL brown oil drops (a dotted line), not a big blob: 5 drops of different sizes along the strip + a few specks; strip = 0.95 x 0.4 m */
  const c = document.createElement('canvas'); c.width = 128; c.height = 54; const x = c.getContext('2d');
  const drop = (cx, cy, rx, ry, rot) => { x.save(); x.translate(cx, cy); x.rotate(rot); const g = x.createRadialGradient(-rx * 0.25, -ry * 0.3, 0.5, 0, 0, Math.max(rx, ry)); g.addColorStop(0, '#9a6a2c'); g.addColorStop(0.35, '#6e4516'); g.addColorStop(1, '#3d2408'); x.fillStyle = g; x.beginPath(); x.ellipse(0, 0, rx, ry, 0, 0, 6.2832); x.fill(); x.lineWidth = 1.2; x.strokeStyle = 'rgba(30,16,4,0.85)'; x.stroke(); x.fillStyle = 'rgba(255,224,160,0.55)'; x.beginPath(); x.ellipse(-rx * 0.3, -ry * 0.35, rx * 0.22, ry * 0.18, 0, 0, 6.2832); x.fill(); x.restore(); };
  /* v684: a thin wet WATER-LIKE streak joins the drops (glossy, see-through brown) and a row of tiny bubbles floats on it */
  x.lineCap = 'round'; x.beginPath(); x.moveTo(0, 27); x.bezierCurveTo(30, 22, 50, 33, 70, 27); x.bezierCurveTo(90, 21, 110, 32, 128, 27); x.strokeStyle = 'rgba(110,72,26,0.4)'; x.lineWidth = 17; x.stroke(); x.strokeStyle = 'rgba(78,48,14,0.62)'; x.lineWidth = 9; x.stroke(); x.strokeStyle = 'rgba(255,230,170,0.6)'; x.lineWidth = 1.6; x.beginPath(); x.moveTo(0, 23); x.bezierCurveTo(30, 18, 50, 29, 70, 23); x.bezierCurveTo(90, 17, 110, 28, 128, 23); x.stroke();
  drop(14, 27, 9, 7, 0.1); drop(40, 24, 7, 6, -0.2); drop(64, 29, 11, 8, 0.15); drop(92, 25, 7, 5.5, 0.3); drop(115, 28, 8, 6.5, -0.1);
  drop(27, 33, 3, 2.5, 0); drop(52, 19, 2.6, 2.2, 0); drop(78, 21, 3, 2.4, 0); drop(104, 32, 2.8, 2.4, 0); drop(125, 22, 2.2, 2, 0);
  const bub = (cx, cy, r) => { x.beginPath(); x.arc(cx, cy, r, 0, 6.2832); x.fillStyle = 'rgba(255,238,196,0.2)'; x.fill(); x.lineWidth = 1; x.strokeStyle = 'rgba(255,240,200,0.9)'; x.stroke(); x.beginPath(); x.arc(cx - r * 0.35, cy - r * 0.35, Math.max(0.6, r * 0.28), 0, 6.2832); x.fillStyle = 'rgba(255,255,255,0.95)'; x.fill(); };
  bub(6, 22, 2.4); bub(21, 31, 2.9); bub(33, 21, 2); bub(47, 32, 2.6); bub(58, 22, 2.2); bub(72, 33, 3); bub(85, 21, 2.2); bub(100, 31, 2.7); bub(110, 22, 2); bub(121, 31, 2.4);   // the bubble line
  const t = new THREE.CanvasTexture(c); t.anisotropy = 2; return t;
});
const puddleMat = () => G('pm', () => new THREE.MeshBasicMaterial({ map: puddleTex(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, fog: true }));
const UPZ = new THREE.Vector3(0, 0, 1), NV = new THREE.Vector3();
const puddleGeo = () => G('pg', () => new THREE.PlaneGeometry(0.95, 0.4));

export class OilField {
  constructor(cs) { this.cs = cs; this.m = new Map(); this.n = 0; this.pr = null; this._in = false; this.held = null; this.t = 0; }
  clear() { this.stopHeld(); for (const t of this.m.values()) this.drop(t); this.m.clear(); this.pr = null; }
  drop(t) { const g = this.cs.group; for (const p of t.pts) if (p.mesh) g.remove(p.mesh); if (t.can) g.remove(t.can.g); }
  ownCount() { let n = 0; for (const t of this.m.values()) if (t.own && !t.burn) n++; return n; }
  _flat(x, z) { const l = CMB, a = cmbH(x - l.x + 0.4, z - l.z), b = cmbH(x - l.x - 0.4, z - l.z), c = cmbH(x - l.x, z - l.z + 0.4), d = cmbH(x - l.x, z - l.z - 0.4); return [(b - a) / 0.8, (d - c) / 0.8]; }   /* the ground slope (x, z) under a puddle so it lies on a hill instead of cutting into it */
  /* one puddle of the line */
  addPt(t, x, y, z) {
    if (t.pts.length >= OIL.MAXPTS + 2 || !Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) return null;
    const m = new THREE.Mesh(puddleGeo(), puddleMat()), hi = y > cmbH(x - CMB.x, z - CMB.z) + 0.35, f = hi ? [0, 0] : this._flat(x, z);
    m.position.set(x, y + 0.04, z); m.quaternion.setFromUnitVectors(UPZ, NV.set(f[0], 1, f[1]).normalize()); { const q = t.pts[t.pts.length - 1]; m.rotateZ(q ? Math.atan2(-(z - q.z), x - q.x) : (t.id * 1.7) % 6.28); } m.scale.setScalar(0.9 + ((t.pts.length * 37) % 10) / 50);   /* v683: the strip lies ALONG the line (towards the point before it) */ m.renderOrder = 2; this.cs.group.add(m);
    const p = { x, y, z, mesh: m, lit: false }; t.pts.push(p); return p;
  }
  newTrail(id, own) { if (this.m.has(id)) return null; const t = { id, own: !!own, pts: [], can: null, burn: null, done: false }; this.m.set(id, t); return t; }
  putCan(t, x, y, z) { if (t.can || !Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) return; const g = canModel(); g.position.set(x, y, z); g.rotation.y = (t.id * 2.399) % 6.28; g.scale.setScalar(1.1); g.traverse((o) => { if (o.isMesh) o.castShadow = false; }); this.cs.group.add(g); t.can = { x, y, z, g, boomed: false }; if (t.burn) { const n = t.pts.length; t.burn.boomT = Math.max(this.t - t.burn.t0 + 0.3, Math.abs(n - t.burn.i) * OIL.STEP / OIL.SPEED + OIL.FUSE); } }   /* the can arrives after the line was lit (a line lit while it is still being poured) */

  // ---------------------------------------------------------------- MY pour
  startPour() {
    const cs = this.cs, R = cs.R, b = R.me.body, T = R.jangTeam;
    if (this.pr) return false;
    if (!b.grounded || R.drive || cs.down || cs.dropping) { R.toast && R.toast('Stand on the ground to pour the petrol', 2.2); return false; }
    if (this.ownCount() >= OIL.MAX_OWN) { R.toast && R.toast('You already have ' + OIL.MAX_OWN + ' oil lines on the ground - set one on fire first', 3); return false; }
    if (this.m.size >= OIL.MAX_ALL) { R.toast && R.toast('Too many oil lines around here already', 2.5); return false; }
    const id = ((T && T.myId) | 0) * 1000 + (++this.n), t = this.newTrail(id, true); if (!t) return false;
    this.pr = { t, el: 0, sent: 0, send: 0, lx: b.x, lz: b.z }; this.pourPt(true); this.makeHeld(); R.toast && R.toast('POURING PETROL - walk to lay a line', 2.5); return true;
  }
  pourPt(first) {
    const cs = this.cs, b = cs.R.me.body, p = this.pr, t = p.t; const x = b.x - Math.sin(b.yaw) * (first ? -0.7 : 0.5), z = b.z - Math.cos(b.yaw) * (first ? -0.7 : 0.5);
    const y = b.y > cmbH(x - CMB.x, z - CMB.z) + 0.35 ? b.y : Math.max(cmbH(x - CMB.x, z - CMB.z), cmbG(x - CMB.x, z - CMB.z)); if (this.addPt(t, x, y, z)) { p.lx = b.x; p.lz = b.z; }
  }
  endPour() {
    const p = this.pr; if (!p) return; const cs = this.cs, R = cs.R, b = R.me.body, t = p.t, T = R.jangTeam;
    this.flush(true); this.pr = null; this.stopHeld();
    let x = b.x - Math.sin(b.yaw) * 0.2, z = b.z - Math.cos(b.yaw) * 0.2; const y0 = b.y > cmbH(x - CMB.x, z - CMB.z) + 0.35 ? b.y : Math.max(cmbH(x - CMB.x, z - CMB.z), cmbG(x - CMB.x, z - CMB.z)); let y = y0;
    if (t.pts.length) { const l = t.pts[t.pts.length - 1]; x = l.x; z = l.z; y = l.y; }   /* the can stands on the last puddle */
    if (this.m.get(t.id) === t) this.putCan(t, x, y, z);   /* (a line that has already burnt out has nothing to put the can on) */
    if (cs.shared && T && T.net && this.m.get(t.id) === t) { try { T.net.send({ t: 'oil', k: 2, g: t.id, x: +x.toFixed(2), y: +y.toFixed(2), z: +z.toFixed(2) }); } catch (e) { /* noop */ } }
    R.toast && R.toast('Petrol poured - shoot the line or the can to set it on fire (stay back!)', 3.5); R.syncAct && R.syncAct();
  }
  flush(force) {   // team up: tell the room about the new puddles (up to 4 per message)
    const p = this.pr, cs = this.cs, T = cs.R.jangTeam; if (!(cs.shared && T && T.net)) { if (p) p.sent = p.t.pts.length; return; }
    const t = p ? p.t : null; if (!t) return; const n = t.pts.length; if (n <= p.sent) return; if (!force && n - p.sent < 3) return;
    const a = []; for (let i = p.sent; i < n && a.length < 12; i++) { const q = t.pts[i]; a.push(+q.x.toFixed(2), +q.y.toFixed(2), +q.z.toFixed(2)); } p.sent = Math.min(n, p.sent + a.length / 3);
    try { T.net.send({ t: 'oil', k: 0, g: t.id, p: a }); } catch (e) { /* noop */ } if (p.sent < n) this.flush(true);
  }
  makeHeld() { if (this.held) return; const o = new THREE.Group(), c = canModel(); c.position.set(-0.1, -0.25, 0); c.scale.setScalar(1.35); o.add(c); c.traverse((q) => { if (q.isMesh) q.castShadow = false; }); this.cs.group.add(o); this.held = { o, c }; }
  stopHeld() { if (this.held) { this.cs.group.remove(this.held.o); this.held = null; } }

  // ---------------------------------------------------------------- every frame: my pour, the held can, the fire fronts
  update(dt) {
    const cs = this.cs, R = cs.R, b = R.me.body; this.t += dt;
    const p = this.pr;
    if (p) {
      const bad = !cs.on || cs.hp <= 0 || cs.deadT > 0 || cs.down || cs.dropping || R.drive || cs.over;
      p.el += dt; p.send += dt;
      if (!bad && Math.hypot(b.x - p.lx, b.z - p.lz) >= OIL.STEP && b.grounded) this.pourPt(false);
      if (!bad && p.send > 0.45) { p.send = 0; this.flush(false); }
      if (bad || p.el >= OIL.POUR_T || p.t.pts.length >= OIL.MAXPTS || p.t.burn || !this.m.has(p.t.id)) this.endPour();
    }
    const h = this.held;
    if (h && this.pr) {   // the can at my right hip, tipped forward (a little more every moment), with a thin stream of oil drops falling from its spout
      const y = b.yaw, st = R.prone ? 0.35 : R.crouch ? 0.65 : 0.95, tilt = Math.min(1, this.pr.el / 0.5) * (1.45 + 0.08 * Math.sin(this.t * 7));
      h.o.position.set(b.x + Math.sin(y) * 0.5 - Math.cos(y) * 0.3, b.y + st, b.z + Math.cos(y) * 0.5 + Math.sin(y) * 0.3); h.o.rotation.y = y - Math.PI / 2; h.c.rotation.z = -tilt;
      if (tilt > 0.6 && R.particles) { h.o.updateMatrixWorld(true); const v = new THREE.Vector3(0.15, 0.6, 0); h.c.localToWorld(v); R.particles.emit(v.x, v.y, v.z, 2, { color: '#7a4f18', speed: 0.5, up: -0.4, life: 0.5, size: 0.07, gravity: 8, spread: 0.06 }); }
    }
    for (const t of this.m.values()) if (t.burn) this.burnTick(t);
  }

  // ---------------------------------------------------------------- bullets / blasts
  /* a bullet from (ox,oz) along the unit vector (dx,dz): the nearest point of an oil line (or a can) it crosses -> { t, i, a } (i = point index, pts.length = the can) */
  hitSeg(ox, oz, dx, dz, len, yAt) {
    let best = null, ba = len;
    for (const t of this.m.values()) {
      if (t.burn || t.done) continue; const n = t.pts.length;
      for (let i = 0; i <= n; i++) {
        const q = i < n ? t.pts[i] : t.can; if (!q) continue; const rx = q.x - ox, rz = q.z - oz, a = rx * dx + rz * dz; if (a < 0.15 || a > ba) continue;
        if (Math.abs(-rx * dz + rz * dx) > (i < n ? 0.6 : 0.42) + Math.min(0.25, a * 0.003)) continue;
        const yb = yAt(a); if (i < n ? !(yb > q.y - 0.5 && yb < q.y + 0.9) : !(yb > q.y - 0.25 && yb < q.y + 1.0)) continue; best = { t, i, a }; ba = a;
      }
    }
    return best;
  }
  peek(ox, oz, fx, fz, lim, y, bal) {
    if (!this.m.size || !(lim > 0.3)) return null; const fl = Math.hypot(fx, fz) || 1, dx = fx / fl, dz = fz / fl, g0 = cmbH(ox - CMB.x, oz - CMB.z);
    const slp = bal && Number.isFinite(bal.y), yy = Number.isFinite(y) ? y : g0 + 1.3;
    return this.hitSeg(ox, oz, dx, dz, lim, slp ? (a) => bal.y + bal.sl * a - bal.k * a * a : () => yy);
  }
  botShot(x0, y0, z0, x1, y1, z1, clip) {
    if (!this.m.size) return; const dx = x1 - x0, dz = z1 - z0, l = Math.hypot(dx, dz); if (l < 1) return; const ux = dx / l, uz = dz / l, len = Math.min(l * 1.25, clip === undefined ? 1e9 : clip);
    const h = this.hitSeg(x0, z0, ux, uz, len, (a) => y0 + (y1 - y0) * Math.min(1, a / l)); if (h) this.trigger(h.t, h.i);
  }
  /* I lit it: tell the team, then light it here too */
  trigger(t, i) {
    if (!t || t.burn || t.done) return; const cs = this.cs, T = cs.R.jangTeam;
    if (cs.shared && T && T.net) { try { T.net.send({ t: 'oil', k: 1, g: t.id, i: i | 0 }); } catch (e) { /* noop */ } }
    this.ignite(t, i, undefined, true);
  }
  /* the fire starts at point i (pts.length = the can) and runs both ways along the line */
  ignite(t, i, from, mine) {
    if (!t || t.burn || t.done) return; const n = t.pts.length; i = Math.max(0, Math.min(n, i | 0)); if (i === n && !t.can) i = Math.max(0, n - 1);
    t.burn = { t0: this.t, i, from, mine: !!mine, lit: 0, boomT: Infinity };
    if (t.can) t.burn.boomT = (i === n ? 0.2 : Math.abs(n - i) * OIL.STEP / OIL.SPEED + OIL.FUSE);
  }
  burnTick(t) {
    const b = t.burn, el = this.t - b.t0, n = t.pts.length, R = this.cs.R; let all = true;
    for (let k = 0; k < n; k++) { const p = t.pts[k]; if (p.lit) continue; if (Math.abs(k - b.i) * OIL.STEP / OIL.SPEED <= el) { p.lit = true; if (p.mesh) p.mesh.visible = false; this.light(t, p, k); } else all = false; }
    if (t.can && !t.can.boomed && el >= b.boomT) this.boomCan(t);
    if ((all && (!t.can || t.can.boomed)) || el > 14) { t.done = true; this.drop(t); this.m.delete(t.id); }
  }
  light(t, p, k) {
    const R = this.cs.R, b = t.burn, big = (k % 2) === 0; if (!R.oilFire) return;
    try { R.oilFire(p.x, p.y + 0.05, p.z, b.mine, b.from, big); } catch (e) { /* a broken effect must never stop the game */ }
    if (this.cs.gas) this.cs.gas.near(p.x, p.z, 2.4, b.from, b.mine);   /* a burning line sets a gas cylinder next to it off */
    this.near(p.x, p.z, 1.3, b.from, b.mine, t);   /* ...and an oil line next to it */
  }
  boomCan(t) {
    const c = t.can; if (!c || c.boomed) return; c.boomed = true; this.cs.group.remove(c.g); const b = t.burn, R = this.cs.R;
    try { R.grenadeBoom(c.x, c.y + 0.4, c.z, b.mine, b.from, false); R.fireBoom(c.x, c.y + 0.05, c.z, b.mine, false, b.from); } catch (e) { /* noop */ }
  }
  /* a blast / molotov / burning point at (x,z): the lines (and cans) within r catch fire there (`self` = the line that is doing it) */
  near(x, z, r, from, mine, self) {
    if (!this.m.size) return;
    for (const t of [...this.m.values()]) {
      if (t === self || t.burn || t.done) continue; let bi = -1, bd = r; const n = t.pts.length;
      for (let i = 0; i < n; i++) { const d = Math.hypot(t.pts[i].x - x, t.pts[i].z - z); if (d < bd) { bd = d; bi = i; } }
      if (t.can) { const d = Math.hypot(t.can.x - x, t.can.z - z); if (d < bd) { bd = d; bi = n; } }
      if (bi < 0) continue; const tt = t, ii = bi; setTimeout(() => { if (tt.burn || tt.done || !this.m.has(tt.id)) return; if (mine) this.trigger(tt, ii); else this.ignite(tt, ii, from, false); }, 80);
    }
  }
  /* the room told us (team up) */
  onNet(m) {
    const id = +m.g; if (!Number.isFinite(id)) return;
    if (m.k === 0) { let t = this.m.get(id); if (!t) { if (this.m.size >= OIL.MAX_ALL + 4) return; t = this.newTrail(id, false); } if (!t || t.can || !Array.isArray(m.p)) return; for (let i = 0; i + 2 < m.p.length && i < 12; i += 3) this.addPt(t, +m.p[i], +m.p[i + 1], +m.p[i + 2]); }
    else if (m.k === 2) { const t = this.m.get(id); if (t && !t.can) this.putCan(t, +m.x, +m.y, +m.z); }
    else if (m.k === 1) { const t = this.m.get(id); if (t) this.ignite(t, +m.i, m.id, false); }
  }
}
