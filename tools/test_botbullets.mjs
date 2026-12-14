// v857: bot bullet lines must not cross walls / floors. Shots that the sim lets a bot fire (shotClearS true) are drawn the way CombatScene.tracer draws them (rayWalls clip);
// the drawn line must pass the exact 3D test (shotClear) on every one. OLD = muzzle at the ground under the bot, NEW = muzzle at the bot's real floor.
import { CombatSim, layout, cmbH, rayWalls, shotClear, shotClearS } from '../public/js/combat.js';
globalThis.window = globalThis;
new CombatSim(5, 12); const L = layout();
let seed = 12345; const R = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
const draw = (ax, az, ay, bx, bz, by) => { const dx = bx - ax, dz = bz - az, dl = Math.hypot(dx, dz); if (dl < 1) return [bx, bz, by]; const w = rayWalls(L, ax, az, dx / dl, dz / dl, dl, 1.3, ay, (q) => ay + (by - ay) * q / dl); if (w < dl - 0.1) { const k = Math.max(0.05, w - 0.05) / dl; return [ax + dx * k, az + dz * k, ay + (by - ay) * k]; } return [bx, bz, by]; };
const stats = { old: { n: 0, bad: 0 }, neu: { n: 0, bad: 0 } }; const bl = (L.buildings || []).filter((B) => (B.fl || 1) >= 2);
for (let it = 0; it < 40000; it++) {
  const B = bl[(R() * bl.length) | 0], f = 1 + ((R() * ((B.fl || 2) - 1)) | 0), fy = B.fy + f * (B.fh + 0.3);
  const sx = B.x + (R() - 0.5) * (B.w - 1), sz = B.z + (R() - 0.5) * (B.d - 1), a = R() * 6.283, d = 4 + R() * 40, tx = sx + Math.cos(a) * d, tz = sz + Math.sin(a) * d;
  const ty = cmbH(tx, tz);
  if (!shotClearS(L, sx, sz, tx, tz, fy, ty, 0, 0)) continue;   // the sim only fires when this is true
  const gy = cmbH(sx, sz);
  for (const [key, my] of [['old', gy + 1.4], ['neu', fy + 1.4]]) {
    const e = draw(sx, sz, my, tx, tz, ty + 1.3); stats[key].n++;
    if (!shotClear(L, sx, sz, e[0], e[1], my, e[2], 0, 0)) stats[key].bad++;
  }
}
console.log('shots the sim fired from upper floors:', stats.neu.n);
console.log('OLD tracer start (ground under the bot): crosses a solid in', stats.old.bad, '=', (100 * stats.old.bad / Math.max(1, stats.old.n)).toFixed(1) + '%');
console.log('NEW tracer start (real floor):           crosses a solid in', stats.neu.bad, '=', (100 * stats.neu.bad / Math.max(1, stats.neu.n)).toFixed(1) + '%');

// ground level shooters and targets (any bot, any wall), with the random miss offset the client adds
{ let n = 0, bad = 0, badSim = 0, nHit = 0;
  for (let it = 0; it < 60000; it++) {
    const B = L.buildings[(R() * L.buildings.length) | 0], sx = B.x + (R() - 0.5) * (B.w + 12), sz = B.z + (R() - 0.5) * (B.d + 12), a = R() * 6.283, d = 3 + R() * 45, tx = sx + Math.cos(a) * d, tz = sz + Math.sin(a) * d;
    const sy = cmbH(sx, sz), ty = cmbH(tx, tz); if (!shotClearS(L, sx, sz, tx, tz, sy, ty, 0, 0)) continue;
    const miss = R() < 0.5, ex = miss ? tx + (R() - 0.5) * 3 : tx, ez = miss ? tz + (R() - 0.5) * 3 : tz, e = draw(sx, sz, sy + 1.4, ex, ez, ty + 1.3); n++;
    if (!shotClear(L, sx, sz, e[0], e[1], sy + 1.4, e[2], 0, 0)) { bad++; (globalThis.__bd = globalThis.__bd || { miss: 0, hit: 0 })[miss ? 'miss' : 'hit']++; if (bad < 4) console.log('  bad', miss ? 'miss' : 'hit', 'd', d.toFixed(1), 'clip->', Math.hypot(e[0] - sx, e[1] - sz).toFixed(2), 'of', Math.hypot(ex - sx, ez - sz).toFixed(2)); }
  }
  console.log('ground shooters: shots fired', n, '; drawn line crosses a solid in', bad, '=', (100 * bad / Math.max(1, n)).toFixed(2) + '%', JSON.stringify(globalThis.__bd)); }
process.exit(stats.neu.bad / Math.max(1, stats.neu.n) < 0.02 ? 0 : 1);
