// v854: squad vehicles in the bot sim: a squad starts in a jeep / on a bike, drives at a far player, jumps off near him
import { CombatSim } from '../public/js/combat.js';
globalThis.window = globalThis;
for (const [n, label] of [[2, 'BIKE (2)'], [4, 'JEEP (4)'], [8, '2 JEEPS']]) {
  const sim = new CombatSim(12345, 12); sim.addSquad(n, 'hard'); const sv = sim.sv;
  const P = { x: 0, z: 0, alive: true, id: 1, hp: 100 };
  // player far from the first vehicle
  const v0 = sv[0]; P.x = Math.max(-300, Math.min(300, -v0.x)); P.z = Math.max(-300, Math.min(300, -v0.z));
  let t = 0, dm = null, dist0 = Math.hypot(P.x - v0.x, P.z - v0.z), maxSp = 0, rams = 0, why = ''; const trail = [];
  for (let i = 0; i < 60 * 150; i++) { sim.tick(1 / 60, [P]); t += 1 / 60; for (const e of sim.drain()) if (e.k === 'vram') rams++; maxSp = Math.max(maxSp, v0.sp); if (!dm && !v0.seats.some(Boolean)) { dm = t; why = v0.why; } if (i % 600 === 0) trail.push([+t.toFixed(0), +v0.x.toFixed(0), +v0.z.toFixed(0), +v0.sp.toFixed(1), v0.seats.filter(Boolean).length]); }
  console.log(label, 'vehicles', sv.map((v) => v.k + ':' + v.seats.filter(Boolean).length).join(','), '| start dist', dist0.toFixed(0), '| dismounted at', dm ? dm.toFixed(0) + 's (' + why + ')' : 'never', '| max speed', maxSp.toFixed(1), '| final dist', Math.hypot(P.x - v0.x, P.z - v0.z).toFixed(0), '| rams', rams);
  console.log('  trail', JSON.stringify(trail));
  console.log('  squad alive', sim.sqs.filter((b) => b.alive).length, '/', sim.sqs.length, 'riding', sim.sqs.filter((b) => b.vid).length);
}
