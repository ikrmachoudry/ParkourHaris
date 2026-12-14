// v855: Science-Daan go in PAIRS, each pair on its own bike, each pair comes at the player from its own side
import { CombatSim } from '../public/js/combat.js';
globalThis.window = globalThis;
let fail = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fail++; };
for (const n of [2, 4, 8]) {
  const sim = new CombatSim(777 + n, 12); sim.addSquad(n, 'hard');
  const gs = new Map(); for (const b of sim.sqs) gs.set(b.sqg, (gs.get(b.sqg) || 0) + 1);
  ok([...gs.values()].every((c) => c === 2) && gs.size === n / 2, n + ' squad bots = ' + gs.size + ' pairs of 2');
  ok(sim.sv.length === n / 2 && sim.sv.every((v) => v.k === 'bike' && v.seats.filter(Boolean).length === 2), 'each pair on its own bike (2 seats)');
  if (n > 2) { let md = 1e9; for (let i = 0; i < sim.sv.length; i++) for (let j = i + 1; j < sim.sv.length; j++) md = Math.min(md, Math.hypot(sim.sv[i].x - sim.sv[j].x, sim.sv[i].z - sim.sv[j].z)); ok(md > 40, 'pairs start apart (closest ' + md.toFixed(0) + ' m)'); }
}
// approach sides: 4 pairs, player in the middle of the map; at the moment each pair gets off, measure its bearing round the player
const res = []; for (let seed = 1; seed <= 6; seed++) {
  const sim = new CombatSim(900 + seed, 12); sim.addSquad(8, 'hard'); const P = { x: 0, z: 0, alive: true, id: 1, hp: 100 }; const first = new Map();
  for (let i = 0; i < 60 * 120; i++) { sim.tick(1 / 60, [P]); for (const v of sim.sv) if (!first.has(v.g) && !v.seats.some(Boolean)) first.set(v.g, Math.atan2(v.x - P.x, v.z - P.z)); }
  const a = [...first.values()].sort((x, y) => x - y); let gap = 0; for (let i = 0; i < a.length; i++) { const d = (i + 1 < a.length ? a[i + 1] : a[0] + 6.283) - a[i]; gap = Math.max(gap, d); }
  res.push([first.size, +(gap * 57.3).toFixed(0)]);
}
console.log('pairs that got off / biggest empty arc (deg) per seed', JSON.stringify(res));
ok(res.every((r) => r[0] >= 3), 'at least 3 of 4 pairs got off in every seed');
console.log(fail ? 'FAILED' : 'ALL OK'); process.exit(fail ? 1 : 0);
