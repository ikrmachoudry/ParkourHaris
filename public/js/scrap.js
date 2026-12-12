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
  /* v826: the concrete plinth is a RING round the walls (it used to be one solid 1.15 m block filling the whole hall = the floor you saw was 1.15 m above where you walked = 'clipping in the floor'); drawing only, with the same door / window holes as the walls */
  wall('u', H.v1, H.u0 - 0.1, H.u1 + 0.1, D + 0.1, 0, 1.15, [[H.door[0], H.door[1], 0, H.door[2]]], 'pconc', base, null);
  wall('u', H.v0, H.u0 - 0.1, H.u1 + 0.1, D + 0.1, 0, 1.15, [[-24, -21.8, 0, 2.6]], 'pconc', base, null);
  wall('v', H.u0, H.v0, H.v1, D + 0.1, 0, 1.15, [], 'pconc', base, null);
  wall('v', H.u1, H.v0, H.v1, D + 0.1, 0, 1.15, [[-14, -11.8, 0, 2.5]], 'pconc', base, null);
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
  /* v826: the blue base is a RING over the lower part of the walls (it was one solid 1.35 m block filling the whole ground floor) with the door holes cut out; 1.1 m high = under the window sills */
  wall('u', Wb.v1, Wb.u0 - 0.1, Wb.u1 + 0.1, D + 0.1, 0, 1.1, [[18.2, 20.6, 0, 2.2]], 'pmetal', bl, null);
  wall('u', Wb.v0, Wb.u0 - 0.1, Wb.u1 + 0.1, D + 0.1, 0, 1.1, [], 'pmetal', bl, null);
  wall('v', Wb.u0, Wb.v0, Wb.v1, D + 0.1, 0, 1.1, [[-11, -8.8, 0, 2.4]], 'pmetal', bl, null);
  wall('v', Wb.u1, Wb.v0, Wb.v1, D + 0.1, 0, 1.1, [], 'pmetal', bl, null);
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
for (const h of HUTS) for (const [v0, v1, y0, y1] of hutCells(h)) bx(null, h.u0, h.vc + v0, h.u1, h.vc + v1, y0, y1, '#8d9298', 'wall');   // m = null: collision only (scrapdraw draws the curved shell); v825: kind 'wall' = the third-person camera may not enter it (it used to float through the tunnel)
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
/* v826: the hanging JET is solid (bullets, the camera and anyone on a roof used to pass through it): the same body / wings / tail / fins as scrapdraw.js, sliced into small boxes, turned by the same pitch / roll the drawing uses */
{ const J = JET, pa = J.pitch * 0.5, rl = J.roll, cR = Math.cos(rl), sR = Math.sin(rl), cP = Math.cos(pa), sP = Math.sin(pa);
  const rot = (x, y, z) => { const x1 = x * cR - y * sR, y1 = x * sR + y * cR; return [x1, y1 * cP - z * sP, y1 * sP + z * cP]; };   // roll (about z) then pitch (about x); yaw is 0
  const put = (x0, x1, y0, y1, z0, z1) => { let a = [1e9, 1e9, 1e9], b = [-1e9, -1e9, -1e9]; for (const x of [x0, x1]) for (const y of [y0, y1]) for (const z of [z0, z1]) { const r = rot(x, y, z); for (let i = 0; i < 3; i++) { a[i] = Math.min(a[i], r[i]); b[i] = Math.max(b[i], r[i]); } } bx(null, J.u + a[0], J.v + a[2], J.u + b[0], J.v + b[2], J.y + a[1], J.y + b[1], '#98a2ab', 'prop'); };
  const prof = [[0.0, 7.6], [0.18, 7.3], [0.45, 6.4], [0.75, 5.0], [0.95, 3.4], [1.05, 1.5], [1.08, -1.0], [1.12, -3.0], [1.1, -5.0], [0.95, -6.6], [0.7, -7.6]], rAt = (z) => { for (let i = 0; i < prof.length - 1; i++) { const [r0, z0] = prof[i], [r1, z1] = prof[i + 1]; if (z <= z0 && z >= z1) return r1 + (r0 - r1) * (z - z1) / (z0 - z1); } return 0; };
  for (let z = -7.6; z < 7.6 - 0.01; z += 0.95) { const z1 = Math.min(7.6, z + 0.95), r = Math.max(rAt(z), rAt(z1)); if (r > 0.05) put(-r, r, -r, r, z, z1); }   // the body
  put(-1.17, -0.07, -0.65, 0.45, -7.9, -5.7); put(0.07, 1.17, -0.65, 0.45, -7.9, -5.7);   // the two engine nozzles
  put(-1.3, -0.6, -0.75, 0.05, 1.5, 3.7); put(0.6, 1.3, -0.75, 0.05, 1.5, 3.7);   // the intakes
  put(-0.6, 0.6, 0.0, 1.25, 2.05, 5.15);   // the canopy
  for (const sg of [-1, 1]) {
    for (let x = 0; x < 5.6 - 0.01; x += 0.8) { const x1 = Math.min(5.6, x + 0.8), zMax = 1.2 - (1.2 + 3.4) * x / 5.6, zMin = -4.8 + 0.2 * x1 / 5.6; put(sg > 0 ? x : -x1, sg > 0 ? x1 : -x, -0.06, 0.1, zMin, zMax); }   // the delta wing (leading edge from (0, 1.2) to (5.6, -3.4), trailing edge at -4.8..-4.6)
    for (let x = 0; x < 2.5 - 0.01; x += 0.85) { const x1 = Math.min(2.5, x + 0.85), zMax = -4.4 - 1.8 * x / 2.5, zMin = -7.0 - 0.2 * x1 / 2.5; put(sg > 0 ? x : -x1, sg > 0 ? x1 : -x, -0.12, 0.0, zMin, zMax); }   // the tailplane
    put(sg > 0 ? 0.45 : -1.1, sg > 0 ? 1.1 : -0.45, 0.7, 3.35, -6.95, -5.05);   // the tail fin
  } }

// ---------------------------------------------------------------- 6. props. v825: NOTHING is stacked any more (the piles of containers / wrecks / scrap cubes are gone) and every collision box now matches what is drawn, so bullets and the camera never meet an invisible corner
export const CONTAINERS = [[-17, 17.5, 'x', '#2f6b4a'], [22, 8.5, 'x', '#8f4a2c'], [-3, 21.5, 'x', '#8f4a2c'], [-27, 21, 'z', '#2f5fa6']];   // [u, v, along, colour] - one container each (single tier)
for (const [u, v, ax, c] of CONTAINERS) { const l = 6.1, w = 2.44, h = 2.6; bx('pmetal', u - (ax === 'x' ? l : w) / 2, v - (ax === 'x' ? w : l) / 2, u + (ax === 'x' ? l : w) / 2, v + (ax === 'x' ? w : l) / 2, 0, h, c, 'prop'); }
export const DUMPSTERS = [[-10.5, 8, 'x'], [-7.8, 8.4, 'x'], [-31, 8, 'z'], [30, 20, 'z']];   // green steel dumpsters (2.6 x 1.5, lid)
for (const [u, v, ax] of DUMPSTERS) { const w = ax === 'x' ? 2.6 : 1.5, d = ax === 'x' ? 1.5 : 2.6; bx('pmetal', u - w / 2, v - d / 2, u + w / 2, v + d / 2, 0, 1.62, '#2f6b4a', 'prop', 0); }
export const TANK = { u: 27, v: -21, r: 1.9, h: 4.2 };   // the rusty cylindrical tank at the back (east): an octagon of three boxes round the drawn cylinder
for (const [a, b] of [[1.9, 0.79], [0.79, 1.9], [1.37, 1.37]]) bx(null, TANK.u - a, TANK.v - b, TANK.u + a, TANK.v + b, 0, TANK.h + 0.3, '#8b4a2b', 'prop');
export const BARRELS = [[-33, 12, '#8b4a2b'], [-32.2, 12.8, '#3f5f7a'], [-32.7, 11, '#9a2f26'], [-12, -3, '#8b4a2b'], [-11.2, -2.4, '#6e3b22'], [14, 16, '#3f5f7a'], [14.9, 16.6, '#8b4a2b'], [14.2, 17.6, '#9a2f26'], [-23, 14, '#6e3b22'], [32, -1, '#3f5f7a'], [11, 3, '#9a2f26']];
for (const [u, v] of BARRELS) bx(null, u - 0.3, v - 0.3, u + 0.3, v + 0.3, 0, 0.9, '#8b4a2b', 'prop', 1);
// THE TYRE WALL: five stacks of four tyres in one line (1.2 m between the centres, so they touch); each stack = one box exactly the size of the drawn stack
export const TYRES = [[-27, 4.5, 4], [-25.8, 4.5, 4], [-24.6, 4.5, 4], [-23.4, 4.5, 4], [-22.2, 4.5, 4]];   // [u, v, tyres in the stack]
for (const [u, v, n] of TYRES) bx(null, u - 0.6, v - 0.6, u + 0.6, v + 0.6, 0, 0.3 * n + 0.06, '#222426', 'prop', 0);
// single wrecked cars (never stacked); always turned exactly 0 or 90 degrees so the two collision boxes (body + cabin) are exactly the drawn shape
export const CARS = [[-24, 12, 0, '#52585e'], [-2, 12.5, Math.PI / 2, '#6b6f3a'], [3.4, 13.6, Math.PI / 2, '#8a7f61'], [10, -13, Math.PI / 2, '#6b2f2f']];   // [u, v, yaw, colour]
for (const [u, v, yaw] of CARS) { const rot = Math.abs(Math.sin(yaw)) > 0.7, F = (la, lb, ta, tb) => rot ? [ta, la, tb, lb] : [la, ta, lb, tb];   // la..lb along the car, ta..tb across
  { const [a0, b0, a1, b1] = F(-2.1, 2.1, -0.9, 0.9); bx(null, u + a0, v + b0, u + a1, v + b1, 0, 0.86, '#6b6f3a', 'prop', 1); }   // the body (a jump-over height)
  { const [a0, b0, a1, b1] = F(-1.25, 0.85, -0.8, 0.8); bx(null, u + a0, v + b0, u + a1, v + b1, 0.86, 1.46, '#6b6f3a', 'prop', 0); } }   // the cabin
export const CUBES = [[28, 8, 1.3], [29.5, 8, 1.3], [-4, 17, 1.3], [-2.6, 17, 1.3]];   // compacted scrap cubes (one layer)
for (const [u, v, s] of CUBES) bx('pmetal', u - s / 2, v - s / 2, u + s / 2, v + s / 2, 0, s, '#6d5b4c', 'prop', 0);
export const BARRIERS = [[-8, -9.5, 'x'], [6.5, 2, 'z'], [-2, 9.5, 'x'], [14, 8, 'z'], [-19, 1, 'x'], [-14, -3, 'z']];
for (const [u, v, ax] of BARRIERS) bx('pconc', u - (ax === 'x' ? 1.5 : 0.3), v - (ax === 'x' ? 0.3 : 1.5), u + (ax === 'x' ? 1.5 : 0.3), v + (ax === 'x' ? 0.3 : 1.5), 0, 0.9, '#b7b4aa', 'prop', 1);
// v825 spare parts (instead of the stacked piles): wooden crates, steel plate piles, pipe bundles, a red tool cabinet - all single, all exact boxes
export const SPARE_CRATES = [[15.5, -1, 1.1], [16.8, -0.4, 1.0], [-30, -3, 1.1], [29, 3, 1.1]];
for (const [u, v, s] of SPARE_CRATES) bx(null, u - s / 2, v - s / 2, u + s / 2, v + s / 2, 0, s, '#a37f4c', 'prop', 1);
export const PLATES = [[-14, 9.5, 2.4, 1.2, 0.5, 'x'], [31, 14, 2.4, 1.2, 0.5, 'z']];   // steel plate piles [u, v, long, wide, high, along]
for (const [u, v, l, w, h, ax] of PLATES) bx(null, u - (ax === 'x' ? l : w) / 2, v - (ax === 'x' ? w : l) / 2, u + (ax === 'x' ? l : w) / 2, v + (ax === 'x' ? w : l) / 2, 0, h, '#7a7f84', 'prop', 1);
export const PIPES = [[8, 12.5, 3.0, 'x'], [-31, 15, 3.0, 'z']];   // a bundle of three steel pipes side by side (r 0.3) [u, v, length, along]
for (const [u, v, l, ax] of PIPES) bx(null, u - (ax === 'x' ? l : 1.8) / 2, v - (ax === 'x' ? 1.8 : l) / 2, u + (ax === 'x' ? l : 1.8) / 2, v + (ax === 'x' ? 1.8 : l) / 2, 0, 0.6, '#7a7f84', 'prop', 1);
export const CABINETS = [[-29, 1, 'x']];   // red tool cabinets (1.2 x 0.6 x 1.5)
for (const [u, v, ax] of CABINETS) bx('pmetal', u - (ax === 'x' ? 0.6 : 0.3), v - (ax === 'x' ? 0.3 : 0.6), u + (ax === 'x' ? 0.6 : 0.3), v + (ax === 'x' ? 0.3 : 0.6), 0, 1.5, '#a32f26', 'prop', 0);
// the LOADING DOCK: a 1.2 m concrete platform with a few steps (4 treads of 0.24 m) to climb up, a crate and barrels on top
export const DOCK = { u0: 20, u1: 27, v0: 13, v1: 17, h: 1.2, steps: 4, w: 2.0, tread: 0.45 };
bx('pconc', DOCK.u0, DOCK.v0, DOCK.u1, DOCK.v1, 0, DOCK.h, '#a9a69c', 'prop', 0);
for (let i = 0; i < DOCK.steps; i++) { const x1 = DOCK.u0 - (DOCK.steps - 1 - i) * DOCK.tread, vc = (DOCK.v0 + DOCK.v1) / 2; bx('pconc', x1 - DOCK.tread, vc - DOCK.w / 2, x1, vc + DOCK.w / 2, 0, (i + 1) * DOCK.h / (DOCK.steps + 1), '#b9b6ac', 'step'); }
export const DOCK_TOP = { crate: [25.6, 14.3, 1.0], barrels: [[23.2, 16.2], [24.0, 16.5]] };
{ const [u, v, c] = DOCK_TOP.crate; bx(null, u - c / 2, v - c / 2, u + c / 2, v + c / 2, DOCK.h, DOCK.h + c, '#a37f4c', 'prop', 1); for (const [bu, bv] of DOCK_TOP.barrels) bx(null, bu - 0.3, bv - 0.3, bu + 0.3, bv + 0.3, DOCK.h, DOCK.h + 0.9, '#8b4a2b', 'prop', 1); }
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
