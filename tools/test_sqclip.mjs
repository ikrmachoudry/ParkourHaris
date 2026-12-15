// v858: squad vehicles must not drive INTO anything: nose / middle / tail of every moving squad bike / jeep tested against the solids with a thin probe every tick;
// plus how many pairs still reach the player (get off within 45 m) before giving up.
import { CombatSim, hitsSolid, cmbH } from '../public/js/combat.js';
globalThis.window = globalThis;
let viol = 0, ticks = 0, reached = 0, total = 0, gaveUp = 0;
for (let seed = 1; seed <= 10; seed++) {
  const sim = new CombatSim(500 + seed, 12); sim.addSquad(8, 'hard'); const P = { x: 0, z: 0, alive: true, id: 1, hp: 100 }; const why = new Map();
  for (let i = 0; i < 60 * 90; i++) { sim.tick(1 / 60, [P]);
    for (const v of sim.sv) { if (v.sp < 0.5 || !v.seats.some(Boolean)) continue; const sy = Math.sin(v.yaw), cy = Math.cos(v.yaw), D = v.k === 'bike' ? [1.0, 0, -1.0] : [1.75, 0, -1.75], R = v.k === 'bike' ? 0.25 : 0.7; ticks++;
      let bad = false; for (const d of D) if (hitsSolid(sim.L, v.x + sy * d, v.z + cy * d, R, cmbH(v.x, v.z) + 0.5)) bad = true; if (bad) viol++; }
    for (const v of sim.sv) if (!v.seats.some(Boolean) && !why.has(v.id)) why.set(v.id, v.why); }
  for (const w of why.values()) { total++; if (w === 'near' || w === 'hit') reached++; else gaveUp++; }
}
console.log('moving squad-vehicle ticks', ticks, '; body inside a solid in', viol, '(' + (100 * viol / Math.max(1, ticks)).toFixed(2) + '%)');
console.log('vehicles', total, '; got off near the player / when hit', reached, '; gave up stuck', gaveUp);
