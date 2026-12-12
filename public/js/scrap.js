/* v822 THE SCRAP YARD (Gojra map only), built after the COD Mobile "Scrapyard" picture the player sent: a corrugated-metal HANGAR with a big open front (left), a white corrugated
   two-storey house with a blue base and an outside stair (right), two half-buried QUONSET huts (the long metal tunnels) with a stair up to the roof of the first, a small shed with a sloped roof,
   a tall CRANE with a FIGHTER JET hanging from it above the huts, rusty tank, dumpsters, shipping containers, tyres, barrels, crushed cars and a corrugated fence round the gravel ground.
   It lies directly SOUTH of the container yard (yard.js), in open grass; checked flat (3.0 m +- 0.05) with no building, tree, prop, loot spot or lane inside.
   ONE self-contained module: pure data + collision, no THREE (scrapdraw.js draws it). REMOVE IT: set SCRAP_ON = false (nothing is built, drawn or seeded).
   Coordinates: local (u east, v south) in metres from the scrap-yard centre; the map-local position is SCRAP.x + u, SCRAP.z + v. */
import { GOJRA } from './mapid.js';

export const SCRAP_ON = GOJRA && true;   // <<< THE ONE SWITCH
export const SCRAP = { x: -209, z: 47, hu: 34, hv: 25 };   // the gravel ground is 68 x 50 m (north edge touches the container yard's south edge)

export const scrapAt = (x, z, m = 0) => (SCRAP_ON && Math.abs(x - SCRAP.x) < SCRAP.hu + m && Math.abs(z - SCRAP.z) < SCRAP.hv + m ? 1 : 0);

// ---------------------------------------------------------------- every box of the yard: drawn with material m and colour c; k (a collision kind) = it is also a solid; vault = 1: it can be jumped over
// { m, u0, v0, u1, v1, y0, y1 (above the ground), c, k?, vault? }
export const PARTS = [];
const bx = (m, u0, v0, u1, v1, y0, y1, c, k, vault = 0) => { PARTS.push({ m, u0: Math.min(u0, u1), v0: Math.min(v0, v1), u1: Math.max(u0, u1), v1: Math.max(v0, v1), y0, y1, c, k, vault }); };
// a wall with holes. axis 'u': the wall runs along u at v = f (centre), thickness t; axis 'v': runs along v at u = f. holes: [a0, a1, hy0, hy1] along the run
function wall(axis, f, a0, a1, t, y0, y1, holes, m, c, k = 'wall') {
  const put = (s0, s1, ya, yb) => { if (s1 - s0 < 0.02 || yb - ya < 0.02) return; if (axis === 'u') bx(m, s0, f - t / 2, s1, f + t / 2, ya, yb, c, k); else bx(m, f - t / 2, s0, f + t / 2, s1, ya, yb, c, k); };
  let cur = a0; for (const [h0, h1, hy0, hy1] of [...holes].sort((p, q) => p[0] - q[0])) { put(cur, h0, y0, y1); put(h0, h1, y0, hy0); put(h0, h1, hy1, y1); cur = h1; } put(cur, a1, y0, y1);
}
const D = 0.32;   // wall thickness

// ---------------------------------------------------------------- 1. THE HANGAR (west): 18 x 16 m, walls 5.6 m, gable roof (ridge along v, peak 8.6 m), the front (south) is a big open doorway
export const HANGAR = { u0: -31, u1: -13, v0: -23, v1: -7, h: 5.6, peak: 8.6, door: [-26.5, -17.5, 4.7] };
{ const H = HANGAR, wc = '#bdb7a4', base = '#8f8b82';
  wall('u', H.v1, H.u0, H.u1, D, 0, H.h, [[H.door[0], H.door[1], 0, H.door[2]]], 'pmetal', wc);           // south front: the big doorway, a beam + the window band above it
  wall('u', H.v0, H.u0, H.u1, D, 0, H.h, [[-24, -21.8, 0, 2.6]], 'pmetal', wc);                              // north (rear) wall + a rear door
  wall('v', H.u0, H.v0, H.v1, D, 0, H.h, [[-14, -12, 1.8, 3.0]], 'pmetal', wc);                              // west wall + a window
  wall('v', H.u1, H.v0, H.v1, D, 0, H.h, [[-14, -11.8, 0, 2.5], [-20, -18, 1.8, 3.0]], 'pmetal', wc);        // east wall: a side door + a window
  bx('pconc', H.u0 - 0.04, H.v0 - 0.04, H.u1 + 0.04, H.v1 + 0.04, 0, 1.15, base);                           // the concrete block plinth (drawn on the outside)
  bx('proof', H.u0 - 0.5, H.v0 - 0.5, H.u1 + 0.5, H.v1 + 0.5, H.h, H.h + 0.25, '#8c8f93', 'roof');        // the roof (flat for the collision; the drawing adds the gable)
}
export const HANGAR_CRATES = [[-29, -20.5, 1.2], [-29, -19.2, 1.2], [-27.8, -20.5, 1.2], [-15, -21, 1.1], [-15, -19.8, 1.1], [-16.2, -21, 1.1], [-29, -9, 1.1]];
for (const [u, v, s] of HANGAR_CRATES) bx('wood', u - s / 2, v - s / 2, u + s / 2, v + s / 2, 0, s, '#a37f4c', 'prop', s <= 1.1 ? 1 : 0);
bx('wood', -22, -14.5, -17.6, -13.2, 0, 0.95, '#6e5a3e', 'prop', 1);   // a workbench

// ---------------------------------------------------------------- 2. THE WHITE HOUSE (east): two storeys of 3.3 m, blue corrugated base, an outside stair along its south wall up to a balcony and the upper door
export const WHITE = { u0: 17, u1: 31, v0: -17, v1: -3, h1: 3.3, h2: 6.6, stair: { u0: 22.4, u1: 30, w: 1.8, n: 17 } };
{ const Wb = WHITE, wc = '#ffffff', bl = '#3e6fb5';
  const h1 = Wb.h1, h2 = Wb.h2, tr = (Wb.stair.u1 - Wb.stair.u0) / Wb.stair.n, rise = h1 / Wb.stair.n;
  // ground floor (blue lower part drawn by the plinth below): doors west + south, a window east
  wall('u', Wb.v1, Wb.u0, Wb.u1, D, 0, h1, [[18.2, 20.6, 0, 2.2]], 'pmetal', wc);   // the south door is under the balcony (the stair covers the east half of the wall)
  wall('u', Wb.v0, Wb.u0, Wb.u1, D, 0, h1, [[21, 23, 1.1, 2.3]], 'pmetal', wc);
  wall('v', Wb.u0, Wb.v0, Wb.v1, D, 0, h1, [[-11, -8.8, 0, 2.4]], 'pmetal', wc);
  wall('v', Wb.u1, Wb.v0, Wb.v1, D, 0, h1, [[-12, -9, 1.1, 2.3]], 'pmetal', wc);
  bx('pmetal', Wb.u0 - 0.05, Wb.v0 - 0.05, Wb.u1 + 0.05, Wb.v1 + 0.05, 0, 1.35, bl);   // the blue corrugated base (drawn over the wall's lower part)
  bx('pconc', Wb.u0 - 0.1, Wb.v0 - 0.1, Wb.u1 + 0.1, Wb.v1 + 0.1, h1 - 0.25, h1, '#bdb9ac', 'floor');   // the first floor slab (also the ceiling)
  // upper floor: a door on the south wall (onto the balcony), windows east / west / north
  wall('u', Wb.v1, Wb.u0, Wb.u1, D, h1, h2, [[18.2, 20.6, h1, h1 + 2.4], [26.5, 28.5, h1 + 1.1, h1 + 2.3]], 'pmetal', wc);
  wall('u', Wb.v0, Wb.u0, Wb.u1, D, h1, h2, [[22, 25, h1 + 1.1, h1 + 2.3]], 'pmetal', wc);
  wall('v', Wb.u0, Wb.v0, Wb.v1, D, h1, h2, [[-12.5, -9.5, h1 + 1.1, h1 + 2.3]], 'pmetal', wc);
  wall('v', Wb.u1, Wb.v0, Wb.v1, D, h1, h2, [[-13, -10, h1 + 1.1, h1 + 2.3]], 'pmetal', wc);
  bx('proof', Wb.u0 - 0.4, Wb.v0 - 0.4, Wb.u1 + 0.4, Wb.v1 + 0.4, h2, h2 + 0.25, '#b4b2aa', 'roof');
  // the outside stair along the south wall (rises towards -u), 17 steps, then the balcony in front of the upper door
  const sv0 = Wb.v1 + 0.16, sv1 = sv0 + Wb.stair.w;
  for (let i = 0; i < Wb.stair.n; i++) { const a = Wb.stair.u1 - i * tr; bx('pmetal', a - tr, sv0, a, sv1, 0, (i + 1) * rise, '#5a6067', 'step'); }
  bx('pmetal', Wb.u0 + 0.4, sv0, Wb.stair.u0, sv1 + 0.4, h1 - 0.2, h1, '#5a6067', 'floor');   // the balcony (from the stair top to the west end of the door)
  for (const [a0, a1, b0, b1] of [[Wb.u0 + 0.4, Wb.stair.u0, sv1 + 0.3, sv1 + 0.4], [Wb.u0 + 0.4, Wb.u0 + 0.5, sv0, sv1 + 0.4]]) bx('pmetal', a0, b0, a1, b1, h1, h1 + 1.0, '#8d9399', 'rail', 1);
  bx('pmetal', Wb.stair.u0, sv1 - 0.1, Wb.stair.u1, sv1, 0, 0.3, '#8d9399', null);   // the stair stringer (drawing only)
}
// ---------------------------------------------------------------- 3. TWO QUONSET HUTS: half-buried corrugated half-pipes (radius 3.3, the hut is 14 m long) - open at both ends, hollow inside
export const HUTS = [{ u0: -6, u1: 8, vc: -6, R: 3.3, bury: 0.5 }, { u0: -8, u1: 6, vc: 3.2, R: 3.3, bury: 0.5 }];
export const HUT_STAIR = { u0: 8.2, vc: -6, w: 2.0, n: 14 };   // a concrete stair at the east end of hut 1, up to the roof deck (2.8 m)
export const hutCells = (h) => {   // the arch as 16 boxes [v0, v1, y0, y1] across (relative to vc / the ground): a shell 0.3 m thick (+ the flat deck on top)
  const out = [], N = 16, R = h.R, t = 0.3;
  for (let k = 0; k < N; k++) { const a0 = k * Math.PI / N, a1 = (k + 1) * Math.PI / N, p = (a, r) => [r * Math.cos(a), r * Math.sin(a) - h.bury]; const q = [p(a0, R), p(a1, R), p(a0, R - t), p(a1, R - t)];
    const v0 = Math.min(...q.map((s) => s[0])), v1 = Math.max(...q.map((s) => s[0])), y0 = Math.max(0, Math.min(...q.map((s) => s[1]))), y1 = Math.max(...q.map((s) => s[1])); if (y1 > 0.05) out.push([v0, v1, y0, y1]); }
  return out;
};
for (const h of HUTS) for (const [v0, v1, y0, y1] of hutCells(h)) bx(null, h.u0, h.vc + v0, h.u1, h.vc + v1, y0, y1, '#8d9298', 'prop');   // m = null: collision only (scrapdraw draws the curved shell)
{ const s = HUT_STAIR, rise = HUTS[0].R - HUTS[0].bury, tr = 0.5; for (let i = 0; i < s.n; i++) bx('pconc', s.u0 + (s.n - 1 - i) * tr, s.vc - s.w / 2, s.u0 + (s.n - i) * tr, s.vc + s.w / 2, 0, (i + 1) * rise / s.n, '#a9a69c', 'step'); }

// ---------------------------------------------------------------- 4. THE SHED (north centre-east): 7 x 5 m, 3 m high, a mono-pitch roof, the door on the south
export const SHED = { u0: 6, u1: 13, v0: -23, v1: -18, h: 3.0 };
{ const S = SHED, wc = '#9b5a3c';
  wall('u', S.v1, S.u0, S.u1, 0.25, 0, S.h, [[8.2, 10.4, 0, 2.3]], 'pmetal', wc); wall('u', S.v0, S.u0, S.u1, 0.25, 0, S.h, [], 'pmetal', wc);
  wall('v', S.u0, S.v0, S.v1, 0.25, 0, S.h, [[-21.5, -20, 1.2, 2.1]], 'pmetal', wc); wall('v', S.u1, S.v0, S.v1, 0.25, 0, S.h, [], 'pmetal', wc);
  bx('proof', S.u0 - 0.3, S.v0 - 0.3, S.u1 + 0.3, S.v1 + 0.3, S.h, S.h + 0.2, '#7d7f82', 'roof'); }

// ---------------------------------------------------------------- 5. THE CRANE (the mast is a solid; the jib, cables and the JET are far above anyone's head and are only drawn)
export const CRANE = { u: -3, v: -22, h: 17, jibTo: -5.5, hook: [-3, -8.2], hookY: 14.2 };
bx('pmetal', CRANE.u - 0.9, CRANE.v - 0.9, CRANE.u + 0.9, CRANE.v + 0.9, 0, CRANE.h, '#b3362b', 'prop');
export const JET = { u: -3, v: -8.2, y: 10.4, yaw: 0.0, pitch: -0.34, roll: 0.07 };

// ---------------------------------------------------------------- 6. props: shipping containers, dumpsters, tank, barrels, tyres, crushed cars, scrap cubes, barriers, lamp poles
export const CONTAINERS = [[-17, 17.5, 'x', '#2f6b4a', 1], [22, 10, 'x', '#8f4a2c', 1], [22, 10, 'x', '#2f5fa6', 2], [-3, 21.5, 'x', '#8f4a2c', 1]];   // [u, v, along, colour, tier]
for (const [u, v, ax, c, tier] of CONTAINERS) { const l = 6.1, w = 2.44, h = 2.6; bx('pmetal', u - (ax === 'x' ? l : w) / 2, v - (ax === 'x' ? w : l) / 2, u + (ax === 'x' ? l : w) / 2, v + (ax === 'x' ? w : l) / 2, (tier - 1) * h, tier * h, c, 'prop'); }
export const DUMPSTERS = [[-10.5, 8, 'x'], [-7.8, 8.4, 'x'], [-27, 5, 'z'], [30, 20, 'z']];   // green steel dumpsters (2.6 x 1.5, lid)
for (const [u, v, ax] of DUMPSTERS) { const w = ax === 'x' ? 2.6 : 1.5, d = ax === 'x' ? 1.5 : 2.6; bx('pmetal', u - w / 2, v - d / 2, u + w / 2, v + d / 2, 0, 1.45, '#2f6b4a', 'prop', 0); }
export const TANK = { u: 27, v: -21, r: 1.9, h: 4.2 };   // the rusty cylindrical tank at the back (east)
bx('pmetal', TANK.u - TANK.r * 0.8, TANK.v - TANK.r * 0.8, TANK.u + TANK.r * 0.8, TANK.v + TANK.r * 0.8, 0, TANK.h, '#8b4a2b', 'prop');
export const BARRELS = [[-33, 12, '#8b4a2b'], [-32.2, 12.8, '#3f5f7a'], [-32.7, 11, '#9a2f26'], [-12, -3, '#8b4a2b'], [-11.2, -2.4, '#6e3b22'], [14, 16, '#3f5f7a'], [14.9, 16.6, '#8b4a2b'], [14.2, 17.6, '#9a2f26'], [-24, 21, '#6e3b22'], [-23.2, 21.8, '#8b4a2b'], [32, -1, '#3f5f7a'], [11, 3, '#9a2f26']];
for (const [u, v] of BARRELS) bx(null, u - 0.3, v - 0.3, u + 0.3, v + 0.3, 0, 0.9, '#8b4a2b', 'prop', 1);
export const TYRES = [[-20, 10, 4], [-18.9, 10.8, 3], [10, 20, 5], [11.1, 19.2, 3], [-30, -2, 4], [3, 8, 3], [31, 4, 4], [24, 22, 3]];   // [u, v, count in the pile]
for (const [u, v, n] of TYRES) bx(null, u - 0.55, v - 0.55, u + 0.55, v + 0.55, 0, 0.3 * n, '#222426', 'prop', 1);
export const CARS = [[24, 16, 0.0, '#7a2f2a', 1], [24, 16, 0.12, '#3d5a73', 2], [24, 16, -0.08, '#a8a393', 3], [-2, 12.5, 1.57, '#6b6f3a', 1], [3.4, 13.6, 1.45, '#8a7f61', 1], [-24, 13, 0.3, '#52585e', 1], [31, -10, 1.57, '#6b2f2f', 1]];   // wrecks [u, v, yaw, colour, tier (stacked)]
for (const [u, v, yaw, , tier] of CARS) { const rot = Math.abs(Math.sin(yaw)) > 0.7, a = rot ? 0.95 : 2.1, b = rot ? 2.1 : 0.95; bx(null, u - a, v - b, u + a, v + b, (tier - 1) * 1.35, tier * 1.35 + 0.35, '#6b6f3a', 'prop'); }
export const CUBES = [[28, 8, 1.3], [29.5, 8, 1.3], [28.7, 8, 1.3, 1], [-4, 17, 1.3], [-2.6, 17, 1.3]];   // compacted scrap cubes [u, v, size, on top?]
for (const [u, v, s, up] of CUBES) bx('pmetal', u - s / 2, v - s / 2, u + s / 2, v + s / 2, up ? s : 0, up ? 2 * s : s, '#6d5b4c', 'prop', up ? 0 : 1);
export const BARRIERS = [[-8, -9.5, 'x'], [6.5, 2, 'z'], [17, 4, 'x'], [-2, 6, 'x'], [14, 8, 'z'], [-19, 1, 'x'], [-24, -4, 'z']];
for (const [u, v, ax] of BARRIERS) bx('pconc', u - (ax === 'x' ? 1.5 : 0.3), v - (ax === 'x' ? 0.3 : 1.5), u + (ax === 'x' ? 1.5 : 0.3), v + (ax === 'x' ? 0.3 : 1.5), 0, 0.9, '#b7b4aa', 'prop', 1);
export const POLES = [[-12, 2], [14, -4], [0, 23]];
for (const [u, v] of POLES) bx('pmetal', u - 0.15, v - 0.15, u + 0.15, v + 0.15, 0, 8, '#7d838a', 'prop');

// ---------------------------------------------------------------- 7. the corrugated fence round the ground (2.4 m): gaps = the gates (south u -7..7, east v 6..16) and a few broken panels
const FC = ['#8b4a2b', '#6d7077', '#9a9486', '#3e6fb5', '#7a3f2a', '#8a8f78'];
export const FENCE = [];   // [axis, fixed, a0, a1, colour]
{ const run = (axis, f, a0, a1, gaps) => { let cur = a0, i = 0; const pieces = [...gaps].sort((p, q) => p[0] - q[0]); const emit = (s0, s1) => { for (let a = s0; a < s1 - 0.01; a += 3) { const b = Math.min(s1, a + 3); FENCE.push([axis, f, a, b, FC[(i++ + Math.floor(Math.abs(f) + a)) % FC.length]]); } };
    for (const [g0, g1] of pieces) { emit(cur, g0); cur = g1; } emit(cur, a1); };
  run('v', -34, -25, 25, [[-8, -5], [14, 20]]);                      // west side (two breaks)
  run('v', 34, -25, 25, [[6, 16], [-12, -9]]);                       // east side: the gate towards the lane, a break
  run('u', 25, -34, 34, [[-7, 7], [-26, -22], [18, 21]]);            // south side: the main gate + two breaks
  run('u', -25, -34, -32, []); run('u', -25, 32, 34, []);            // the north corners (the middle is open towards the container yard)
  for (const [ax, f, a0, a1] of FENCE) if (ax === 'u') bx('pmetal', a0, f - 0.07, a1, f + 0.07, 0, 2.4, FENCE.find((q) => q[0] === ax && q[1] === f && q[2] === a0)[4], 'wall'); else bx('pmetal', f - 0.07, a0, f + 0.07, a1, 0, 2.4, FENCE.find((q) => q[0] === ax && q[1] === f && q[2] === a0)[4], 'wall'); }

// ---------------------------------------------------------------- loot: forced items (they stay until somebody takes them): the hangar, the white house's upper floor, the huts, the shed [kind, u, v, height above the ground]
export const SCRAP_LOOT = [['ak', -28, -9.6, 0], ['vest', -15.2, -9.5, 0], ['sscope', -23.5, -21.4, 0], ['m4', 20, -13, 3.3], ['helmet', 28, -6, 3.3], ['sc4', 25, -15, 3.3], ['ak49', 0, -6, 0], ['helmet', -1, 3.2, 0], ['vest', 9.5, -21, 0]];
export const scrapLootSpots = (h) => { const gy = h ? h(SCRAP.x, SCRAP.z) : 0; return SCRAP_LOOT.map(([k, u, v, y]) => ({ x: SCRAP.x + u, z: SCRAP.z + v, y: y ? gy + y : undefined, force: k })); };

/* The collision. add(x0, z0, x1, z1, y0, y1, vault, kind). */
export function scrapSolids(add, h) {
  const gy = h(SCRAP.x, SCRAP.z);
  for (const p of PARTS) { if (!p.k) continue; add(SCRAP.x + p.u0, SCRAP.z + p.v0, SCRAP.x + p.u1, SCRAP.z + p.v1, gy + p.y0 - (p.y0 === 0 ? 0.1 : 0), gy + p.y1, p.vault, p.k); }
  // the flat deck on top of hut 1 (the walkable part of the roof, reached by the concrete stair)
  { const t = HUTS[0]; add(SCRAP.x + t.u0, SCRAP.z + t.vc - 0.9, SCRAP.x + HUT_STAIR.u0 + 0.5, SCRAP.z + t.vc + 0.9, gy + t.R - t.bury - 0.3, gy + t.R - t.bury, 0, 'floor'); }
}
