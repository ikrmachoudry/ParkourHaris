// v858: bullets must not pass through the CORNERS of buildings: rays from inside to outside that cross the footprint outline within 0.7 m of a corner
import { CombatSim, layout, cmbH, shotClear } from '../public/js/combat.js';
globalThis.window = globalThis;
new CombatSim(5, 12); const L = layout();
let seed = 777; const R = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
let n = 0, thru = 0; const ex = [], K = {};
for (const B of L.buildings) {
  if (!B.w || !B.d) continue; const hw = B.w / 2, hd = B.d / 2;
  for (let it = 0; it < 400; it++) {
    const cx = [-1, 1][(R() * 2) | 0], cz = [-1, 1][(R() * 2) | 0];
    // a point on the outline near the corner (corner = (cx*hw, cz*hd))
    const along = (R() < 0.5), off = (R() - 0.5) * 1.4, px = B.x + (along ? cx * hw + off : cx * hw), pz = B.z + (along ? cz * hd : cz * hd + off);
    // inside start: 0.5-3 m inside; outside end: 1-12 m outside, direction random roughly through the crossing
    const a = R() * 6.283, d1 = 0.6 + R() * 3, d2 = 1.5 + R() * 12, sx = px - Math.cos(a) * d1, sz = pz - Math.sin(a) * d1, tx = px + Math.cos(a) * d2, tz = pz + Math.sin(a) * d2;
    const inside = (x, z) => Math.abs(x - B.x) < hw - 0.35 && Math.abs(z - B.z) < hd - 0.35, outside = (x, z) => Math.abs(x - B.x) > hw + 0.35 || Math.abs(z - B.z) > hd + 0.35;
    if (!inside(sx, sz) || !outside(tx, tz)) continue;
    const y = B.fy !== undefined ? B.fy : cmbH(B.x, B.z);
    (K[B.kind] = K[B.kind] || [0, 0])[0]++; n++; if (shotClear(L, sx, sz, tx, tz, y, y, 1.3, 1.3, true)) {
      // exit point of the segment through the footprint outline; is it inside an opening (door / window / gate) of that side?
      let tt = 1, side = ''; const dx = tx - sx, dz = tz - sz;
      for (const [sd, v, lo, hi, ax] of [['E', B.x + hw, B.z - hd, B.z + hd, 'x'], ['W', B.x - hw, B.z - hd, B.z + hd, 'x'], ['S', B.z + hd, B.x - hw, B.x + hw, 'z'], ['N', B.z - hd, B.x - hw, B.x + hw, 'z']]) {
        const t = ax === 'x' ? (v - sx) / dx : (v - sz) / dz; if (!(t > 0 && t < 1)) continue; const c = ax === 'x' ? sz + dz * t : sx + dx * t; if (c < lo - 0.01 || c > hi + 0.01) continue; if (t < tt) { tt = t; side = sd; } }
      if (side) { const ex0 = sx + dx * tt, ez0 = sz + dz * tt, along = (side === 'E' || side === 'W') ? ez0 - B.z : ex0 - B.x, hy = 1.3; let inOp = false;
        for (const o of (B.openings || [])) { if (o.s !== side) continue; if (Math.abs(along - o.c) <= o.hw + 0.12 && hy >= o.y0 - 0.2 && hy <= o.y1 + 0.2) { inOp = true; break; } }
        for (const o of (B.doors || [])) { if (o.s !== side) continue; if (Math.abs(along - o.o) <= o.w / 2 + 0.12) { inOp = true; break; } }
        if (inOp) continue; } thru++; K[B.kind][1]++; if (ex.length < 6) ex.push([B.kind, +B.x.toFixed(1), +B.z.toFixed(1), +sx.toFixed(2), +sz.toFixed(2), +tx.toFixed(2), +tz.toFixed(2), +px.toFixed(2), +pz.toFixed(2), B.w, B.d]); }
  }
}
console.log('rays inside->outside crossing near a corner:', n, '; passed (clear):', thru, (100 * thru / Math.max(1, n)).toFixed(1) + '%');
console.log(Object.entries(K).map(([k, v]) => k + ' ' + v[1] + '/' + v[0]).join('  '));
for (const e of ex) console.log(JSON.stringify(e));
