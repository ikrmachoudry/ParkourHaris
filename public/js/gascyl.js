// v680: GAS CYLINDER. A loot item (red LPG bottle). USE in the backpack puts it on the ground 2-3 m in front of you; ANY bullet (yours, a bot's, a teammate's), a grenade, a molotov or another exploding cylinder close to it sets it off: a big blast (the grenade blast, felt by everybody) plus flames on the ground for 8 s.
// Team up: the cylinder is shared with the room by the 'gas' message (k 0 = placed, k 1 = exploded); the player whose bullet hit it announces the blast, EVERY screen plays it and judges its own player; only the one who caused it hurts the (server) bots, so nobody takes double damage.
import * as THREE from 'three';
import { CMB, cmbH } from './combat.js';
import { kitGeo } from './props.js';

const _C = {};
const G = (id, f) => _C[id] || (_C[id] = f());
export const GAS = { MAX_OWN: 4, MAX_ALL: 14, CHAIN_R: 6.5 };

/* the bottle: red body with a cream label band, dome top, collar, valve and a foot ring; about 0.95 m high at scale 1 */
/* v682: the bottle is the REAL propane tank of the kitchens (kit.glb 'propane_tank': dented steel, carry ring, foot ring, valve), scaled up to a 1 m LPG cylinder; the procedural bottle below is only the fallback while the kit is not loaded */
export function gasModel() {
  if (!_C.tg && kitGeo) { const g0 = kitGeo('propane_tank'); if (g0) _C.tg = g0; }
  if (_C.tg) { const m = new THREE.Mesh(_C.tg, G('tm', () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.3 }))); m.scale.setScalar(1.8); const w = new THREE.Group(); w.add(m); gasBand(w); return w; }
  return gasModelFallback();
}
/* v684: the usable cylinder wears a yellow-and-black EXPLOSIVE band and a yellow safety collar on top, so it is never mistaken for the plain propane tank that stands in the kitchens as decoration */
function gasBand(w) {
  const bb = _C.tg.boundingBox || (_C.tg.computeBoundingBox(), _C.tg.boundingBox), S = 1.8, cx = (bb.min.x + bb.max.x) / 2 * S, cz = (bb.min.z + bb.max.z) / 2 * S, r = Math.max(bb.max.x - bb.min.x, bb.max.z - bb.min.z) / 2 * S, h = (bb.max.y - bb.min.y) * S, y0 = bb.min.y * S;
  const tex = G('bt', () => { const c = document.createElement('canvas'); c.width = 512; c.height = 96; const x = c.getContext('2d'); x.fillStyle = '#f4c20d'; x.fillRect(0, 0, 512, 96); x.fillStyle = '#16181a'; for (let i = -2; i < 40; i++) { x.beginPath(); x.moveTo(i * 28, 0); x.lineTo(i * 28 + 14, 0); x.lineTo(i * 28 - 2, 14); x.lineTo(i * 28 - 16, 14); x.fill(); x.beginPath(); x.moveTo(i * 28, 96); x.lineTo(i * 28 + 14, 96); x.lineTo(i * 28 - 2, 82); x.lineTo(i * 28 - 16, 82); x.fill(); }
    x.fillStyle = '#16181a'; x.font = 'bold 44px Arial Black, Arial, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('EXPLOSIVE', 128, 50); x.fillText('EXPLOSIVE', 384, 50); const t = new THREE.CanvasTexture(c); t.anisotropy = 2; return t; });
  const band = new THREE.Mesh(G('bg', () => new THREE.CylinderGeometry(1, 1, 1, 28, 1, true)), G('bm', () => new THREE.MeshStandardMaterial({ map: tex, roughness: 0.6, metalness: 0.1, side: THREE.DoubleSide })));
  band.scale.set(r * 1.045, h * 0.2, r * 1.045); band.position.set(cx, y0 + h * 0.46, cz); w.add(band);
  const col = new THREE.Mesh(G('cg', () => new THREE.TorusGeometry(1, 0.1, 6, 20)), G('cm', () => new THREE.MeshStandardMaterial({ color: '#f4c20d', roughness: 0.5 })));
  col.rotation.x = Math.PI / 2; col.scale.set(r * 0.62, r * 0.62, r * 0.62); col.position.set(cx, y0 + h * 0.9, cz); w.add(col);
}
function gasModelFallback() {
  const g = new THREE.Group(), red = G('mr', () => new THREE.MeshStandardMaterial({ color: '#c8321f', roughness: 0.5, metalness: 0.15 })), cream = G('mc', () => new THREE.MeshStandardMaterial({ color: '#efe6cc', roughness: 0.6 })),
    dark = G('md', () => new THREE.MeshStandardMaterial({ color: '#2b2f33', roughness: 0.7 })), brass = G('mb', () => new THREE.MeshStandardMaterial({ color: '#d9a93a', roughness: 0.4, metalness: 0.5 }));
  const add = (geo, mat, y) => { const m = new THREE.Mesh(geo, mat); m.position.y = y; g.add(m); return m; };
  add(G('gb', () => new THREE.CylinderGeometry(0.17, 0.17, 0.58, 16)), red, 0.4);
  add(G('gl', () => new THREE.CylinderGeometry(0.1725, 0.1725, 0.13, 16)), cream, 0.42);
  add(G('gd', () => new THREE.SphereGeometry(0.17, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2)), red, 0.69);
  add(G('gf', () => new THREE.CylinderGeometry(0.15, 0.17, 0.08, 16)), dark, 0.07);
  add(G('gc', () => new THREE.CylinderGeometry(0.085, 0.1, 0.07, 12)), dark, 0.87);
  add(G('gv', () => new THREE.CylinderGeometry(0.03, 0.03, 0.12, 8)), brass, 0.95);
  add(G('gh', () => new THREE.BoxGeometry(0.16, 0.025, 0.03)), brass, 1.0);
  return g;
}

export class GasField {
  constructor(cs) { this.cs = cs; this.m = new Map(); this.n = 0; this._in = false; }
  clear() { for (const t of this.m.values()) this.cs.group.remove(t.g); this.m.clear(); }
  ownCount() { let n = 0; for (const t of this.m.values()) if (t.own && t.alive) n++; return n; }
  add(id, wx, y, wz, own) {
    if (this.m.has(id) || !Number.isFinite(wx) || !Number.isFinite(wz) || !Number.isFinite(y)) return null;
    const g = gasModel(); g.position.set(wx, y, wz); g.rotation.y = (id * 2.399) % 6.28; g.scale.setScalar(1.0); g.traverse((o) => { if (o.isMesh) o.castShadow = false; }); this.cs.group.add(g);
    const t = { id, x: wx, z: wz, y, g, own: !!own, alive: true }; this.m.set(id, t); return t;
  }
  /* a straight segment (a bullet) from (ox,oz) along the unit vector (dx,dz): the nearest cylinder it passes through; yAt(a) = the bullet's height after a metres */
  hitSeg(ox, oz, dx, dz, len, yAt) {
    let best = null, ba = len;
    for (const t of this.m.values()) {
      if (!t.alive) continue; const rx = t.x - ox, rz = t.z - oz, a = rx * dx + rz * dz; if (a < 0.15 || a > ba) continue;
      if (Math.abs(-rx * dz + rz * dx) > 0.38 + Math.min(0.25, a * 0.003)) continue;   /* a small target: 0.38 m, a little wider far away (the picture of a far bullet is a little late) */
      const yb = yAt(a); if (!(yb > t.y - 0.25 && yb < t.y + 1.4)) continue;   /* the bottle is about 1.1 m tall; a little generous up and down (a bullet's line is only as exact as the crosshair) */ best = t; ba = a;
    }
    return best ? { t: best, a: ba } : null;
  }
  /* MY bullet (called from cs.shoot BEFORE the bullet is flown): the nearest cylinder on the line, {t, a} or null; it is only set off if nothing else stops the bullet first */
  peek(ox, oz, fx, fz, lim, y, bal) {
    if (!this.m.size || !(lim > 0.3)) return null; const fl = Math.hypot(fx, fz) || 1, dx = fx / fl, dz = fz / fl, g0 = cmbH(ox - CMB.x, oz - CMB.z);
    const slp = bal && Number.isFinite(bal.y), yy = Number.isFinite(y) ? y : g0 + 1.3;   /* a flat bullet keeps the height it left the gun at */
    return this.hitSeg(ox, oz, dx, dz, lim, slp ? (a) => bal.y + bal.sl * a - bal.k * a * a : () => yy);
  }
  /* a BOT's bullet at me (world coordinates, from height y0 to y1): only the player it is aimed at judges it (so one screen decides) */
  botShot(x0, y0, z0, x1, y1, z1, clip) {
    if (!this.m.size) return; const dx = x1 - x0, dz = z1 - z0, l = Math.hypot(dx, dz); if (l < 1) return; const ux = dx / l, uz = dz / l, len = Math.min(l * 1.25, clip === undefined ? 1e9 : clip);
    const h = this.hitSeg(x0, z0, ux, uz, len, (a) => y0 + (y1 - y0) * Math.min(1, a / l)); if (h) this.trigger(h.t);
  }
  /* I caused it: tell the team, then blow it up here too */
  trigger(t) {
    if (!t || !t.alive) return; const cs = this.cs, T = cs.R.jangTeam;
    if (cs.shared && T && T.net) { try { T.net.send({ t: 'gas', k: 1, g: t.id }); } catch (e) { /* noop */ } }
    this.boom(t, undefined, true);
  }
  /* the blast itself (every screen): the grenade blast (fireball, glass, knock-back, damage to me / to the bots), flames on the ground, and the cylinders next to it go off a moment later */
  boom(t, from, mine) {
    if (!t || !t.alive) return; t.alive = false; this.cs.group.remove(t.g); this.m.delete(t.id);
    const R = this.cs.R, y = t.y + 0.55; this._in = true;
    try { R.grenadeBoom(t.x, y, t.z, mine, from, false); R.fireBoom(t.x, t.y + 0.05, t.z, mine, false, from); } catch (e) { /* a broken effect must never stop the game */ }
    this._in = false;
    for (const o of [...this.m.values()]) { const d = Math.hypot(o.x - t.x, o.z - t.z); if (o.alive && d < GAS.CHAIN_R) this.later(o, from, mine, 140 + d * 45); }
  }
  /* a neighbour goes off after a short delay; the screen that caused it tells the team (so the server's list stays right), the others do it by themselves */
  later(o, from, mine, ms) { setTimeout(() => { if (!o.alive) return; if (mine) this.trigger(o); else this.boom(o, from, false); }, ms); }
  /* a grenade / molotov / another blast went off at (x,z): cylinders within r go off too (every screen sees the same blast, so every screen does this itself) */
  near(x, z, r, from, mine) {
    if (this._in || !this.m.size) return;
    for (const o of [...this.m.values()]) { const d = Math.hypot(o.x - x, o.z - z); if (o.alive && d < r) this.later(o, from, mine, 120 + d * 40); }
  }
  /* the room told us (team up) */
  onNet(m) {
    const id = +m.g; if (!Number.isFinite(id)) return;
    if (m.k === 0) { if (this.m.size < GAS.MAX_ALL + 6) this.add(id, +m.x, +m.y, +m.z, false); }
    else if (m.k === 1) { const t = this.m.get(id); if (t) this.boom(t, m.id, false); }
  }
}
