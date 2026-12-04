/* v696 THE VILLAGE (Gojra map only). ONE self-contained module: pure data + logic, no THREE and no import of combat.js, so it can be removed or moved to another map.
   REMOVE IT: set VILLAGE_ON = false below (the map goes back to 600 x 600 m and nothing of the village is built, drawn or simulated).
   MOVE IT TO ANOTHER MAP: the layout is written as local numbers around the entrance (see the constants); only gojra-specific bits are the road that joins Tehsil Office Road (VIL.roads[0..1]) and the ground height.
   Files: village.js (this: layout, houses, solids, animal logic), villagedraw.js (all drawing, THREE), villageanimals.js (animal models + animation, THREE).
   Layout (map-local metres, game x = east, z = south): Tehsil Office Road runs on west from x -215 to x -289, then a small road turns 90 degrees NORTH (towards the top of the minimap) and ends in the village (x -286.5, z -222 .. -304).
   Inside: the main lane (x -286.5), two lanes along x (z -250 and z -286), old brick houses with an OUTSIDE stair and a solid banister up to the flat roof (the user's old-stairs photo), painted compound walls, the arched wall + gate compound with the big tree,
   the water wheel with two oxen walking in a circle, a cattle shed, straw heaps, cots, hand pumps, poles with wires and shade trees along the roads. */
import { GOJRA } from './mapid.js';

const NOVIL_TEST = typeof process !== 'undefined' && !!(process.versions && process.versions.node && process.env && process.env.PH_NOVILLAGE);   // (node tests only: compare the map with and without the village)
export const VILLAGE_ON = GOJRA && !NOVIL_TEST && true;   // <<< THE ONE SWITCH: change the final 'true' to 'false' to remove the village + the map growth
export const VIL_HALF = VILLAGE_ON ? 380 : 300;   // the Gojra map grows from 600 to 760 m so the village has room

const seeded = (s) => () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
const ZC = -160;                                   // z of Tehsil Office Road
const MX = -286.5, ZE = -222, L1 = -250, L2 = -286, XA = -336, XB = -238, ZN = -304;   // main lane x, entrance z, the two cross lanes, west / east end, north end
const LH = 2.1;                                    // half width of a village lane
const YARD = 3.6, WALLOFF = 3.5;                   // yard depth in front of a house, wall distance from the lane centre line

// ---------------------------------------------------------------- special sites
const DERA = { x0: -334, z0: -246, x1: -300, z1: -224, gz0: -237, gz1: -233, h: 2.3, arc: { x0: -334, x1: -327.4, z0: -243.4, z1: -226.6, n: 8, ph: 3.2 }, tree: [-314, -235.5], door: { z0: -234.8, z1: -233.1, h: 2.15, bay: 4 } };   /* v697: the BACK DOOR in the west wall behind the arcade (the blue board of that bay is left out) */
const WHEEL = { x: -262, z: -233.5, R: 1.95, hy: 2.55, chan: [-259.4, -234.0, -245.5, -233.0], gx: -254.5, gz: -239.5, gr: 3.6, eng: [-266.8, -231.2] };
const SHED = { x0: -264, z0: -267, x1: -246, z1: -258.5, roofZ: -262.5, h: 2.7, gate: [-257.5, -253.5] };
const SITES = [   // rectangles nothing else may stand in [x0, z0, x1, z1]
  [DERA.x0 - 1, DERA.z0 - 1, DERA.x1 + 2, DERA.z1 + 1], [-283, -247, -240, -223.5], [SHED.x0 - 1.5, SHED.z0 - 1, SHED.x1 + 1.5, SHED.z1 + 1.2],
];

// ---------------------------------------------------------------- roads (same format as gojra.js: { w, pts, dirt })
export const VIL_ROADS = [
  { w: 8, dirt: true, pts: [[-215, ZC], [-289, ZC]] },           // Tehsil Office Road goes on to the west (v714: a DIRT road now, like the village lanes, not asphalt)
  { w: 5, dirt: true, pts: [[MX, ZC - 4], [MX, ZE]] },           // v714: dirt too                       // the small road: a 90 degree turn to the north
  { w: 4.6, dirt: true, pts: [[MX, ZE], [MX, ZN]] },             // the village main lane
  { w: 4.2, dirt: true, pts: [[XA, L1], [XB, L1]] },
  { w: 4.2, dirt: true, pts: [[XA, L2], [XB, L2]] },
];
const ROADLIST = [[MX, ZC - 4, MX, ZE, 5], [MX, ZE, MX, ZN, 4.6], [XA, L1, XB, L1, 4.2], [XA, L2, XB, L2, 4.2], [-215, ZC, -289, ZC, 8]];
const roadGap = (x, z) => { let best = 1e9; for (const [ax, az, bx, bz, w] of ROADLIST) { const px = Math.max(Math.min(ax, bx), Math.min(Math.max(ax, bx), x)), pz = Math.max(Math.min(az, bz), Math.min(Math.max(az, bz), z)); best = Math.min(best, Math.hypot(x - px, z - pz) - w / 2); } return best; };

// ---------------------------------------------------------------- houses: old brick homes along the lanes
const RN = seeded(9601);
const TINTS = ['#e8b4a8', '#9fcfc3', '#e6c88f', '#efe2c8', '#d98a69', '#b7d0e0', '#e2a9a0', '#cfd9a8'];   // faded pink, teal, ochre, cream, bare red brick, pale blue, rose, sage
const RC = ['#d8c0a8', '#cdb7a0', '#e0cdb8'];
const ROWS = [{ lane: L1, side: -1, front: 'S' }, { lane: L2, side: 1, front: 'N' }, { lane: L2, side: -1, front: 'S' }];
const houses = []; let hIdx = 0;
for (const row of ROWS) {
  let x = XA + 3.5;
  while (x < XB - 8) {
    const w = Math.round((8.6 + RN() * 2.2) * 2) / 2, d = Math.round((7.6 + RN() * 1.4) * 2) / 2, gap = 3.3 + RN() * 1.6, skip = (hIdx++ % 9) === 7;
    const cx = x + w / 2, cz = row.lane + row.side * (WALLOFF + YARD + d / 2), pick = RN(), tint = TINTS[Math.floor(RN() * TINTS.length)], rc = RC[Math.floor(RN() * RC.length)], door = Math.round((RN() - 0.5) * (w - 5.2) * 2) / 2, flSide = RN() < 0.5 ? 1 : -1, tank = RN() < 0.4;
    x += w + gap;
    const hit = (a) => cx + w / 2 + 3 > a[0] && cx - w / 2 - 3 < a[2] && cz + d / 2 + 2 > a[1] && cz - d / 2 - 2 < a[3];
    if (skip || Math.abs(cx - MX) < w / 2 + LH + 4.2 || SITES.some(hit)) continue;
    houses.push({ x: cx, z: cz, w, d, front: row.front, lane: row.lane, side: row.side, c: tint, rc, door, flSide, tank, pick, wallC: Math.floor(pick * 3) });
  }
}
for (let i = 0; i < houses.length; i++) {   // the stair goes on the side with the wider gap (>= 3.1 m to the neighbour), else none
  const h = houses[i], same = houses.filter((q) => q !== h && q.lane === h.lane && q.side === h.side), gapTo = (s) => { let g = 1e9; for (const q of same) { const dd = s > 0 ? q.x - q.w / 2 - (h.x + h.w / 2) : h.x - h.w / 2 - (q.x + q.w / 2); if (dd > -0.5) g = Math.min(g, dd); } for (const a of SITES) { const e = s > 0 ? a[0] - (h.x + h.w / 2) : h.x - h.w / 2 - a[2]; if (e > -0.5 && h.z + h.d / 2 > a[1] && h.z - h.d / 2 < a[3]) g = Math.min(g, e); } if (Math.abs(MX - h.x) - h.w / 2 < 6 && (MX - h.x) * s > 0) g = Math.min(g, Math.abs(MX - h.x) - h.w / 2 - 2.25); return g; };
  const gs = [gapTo(h.flSide), gapTo(-h.flSide)]; h.fl = gs[0] >= 3.1 ? h.flSide : gs[1] >= 3.1 ? -h.flSide : 0;
}
export const VIL_HOUSES = houses;

// ---------------------------------------------------------------- painted compound walls in front of the houses (red / yellow / teal / blue panels with pillars, as in the lane photo) [x0, z0, x1, z1, h, colour set]
const WALLH = 1.5;
const walls = [];
for (const h of houses) {
  const wz = h.lane + h.side * WALLOFF, x0 = h.x - h.w / 2 - 0.9, x1 = h.x + h.w / 2 + 0.9, g0 = h.x + h.door - 1.4, g1 = h.x + h.door + 1.4, T = 0.18;
  h.wallZ = wz; h.gate = [g0, g1];
  if (g0 - x0 > 0.6) walls.push([x0, wz - T, g0, wz + T, WALLH, h.wallC % 3]);
  if (x1 - g1 > 0.6) walls.push([g1, wz - T, x1, wz + T, WALLH, h.wallC % 3]);
}
// the long arched-wall compound ("dera") with the gate: the lane side wall is painted like the lane photo
const dw = [], T2 = 0.2, D = DERA;
dw.push([D.x0, D.z0 - T2, D.x1, D.z0 + T2, D.h, 3], [D.x0, D.z1 - T2, D.x1, D.z1 + T2, D.h, 4], [D.x0 - T2, D.z0, D.x0 + T2, D.door.z0, D.h, 4], [D.x0 - T2, D.door.z1, D.x0 + T2, D.z1, D.h, 4], [D.x1 - T2, D.z0, D.x1 + T2, D.gz0 - 0.55, D.h, 4], [D.x1 - T2, D.gz1 + 0.55, D.x1 + T2, D.z1, D.h, 4]);
export const VIL_DWALLS = dw;
// the cattle shed: back + side walls (2.7 m) and a low front wall with a gate gap
const sw = [], S = SHED;
sw.push([S.x0, S.z0 - 0.2, S.x1, S.z0 + 0.2, S.h, 5], [S.x0 - 0.2, S.z0, S.x0 + 0.2, S.roofZ, S.h, 5], [S.x1 - 0.2, S.z0, S.x1 + 0.2, S.roofZ, S.h, 5], [S.x0 - 0.2, S.roofZ, S.x0 + 0.2, S.z1, 1.1, 5], [S.x1 - 0.2, S.roofZ, S.x1 + 0.2, S.z1, 1.1, 5], [S.x0, S.z1 - 0.2, S.gate[0], S.z1 + 0.2, 1.1, 5], [S.gate[1], S.z1 - 0.2, S.x1, S.z1 + 0.2, 1.1, 5]);
export const VIL_SWALLS = sw;
export const VIL_WALLS = walls;

// ---------------------------------------------------------------- small props (yards, lanes)
const RP = seeded(9611), props = { hay: [], cots: [], wood: [], pumps: [], troughs: [] }, trees = [], manual = [];
const inHouse = (x, z, m) => houses.some((h) => Math.abs(x - h.x) < h.w / 2 + m && Math.abs(z - h.z) < h.d / 2 + m);
const inSite = (x, z, m) => SITES.some((a) => x > a[0] - m && x < a[2] + m && z > a[1] - m && z < a[3] + m);
const free = (x, z, m = 1.5) => !inHouse(x, z, m + 0.8) && !inSite(x, z, m) && roadGap(x, z) > m && x > XA - 4 && x < XB + 6 && z > ZN - 6 && z < ZE + 3 + 6;
for (const h of houses) {   // front yard of every house: straw heap, cot, wood, a tree (kept off the gate line)
  const yz = h.z - h.side * (h.d / 2 + YARD / 2 + 0.1), yL = h.x - h.w / 2 + 1.0, yR = h.x + h.w / 2 - 1.0, doorX = h.x + h.door, r = RP();
  const spot = (a, b) => { for (let k = 0; k < 8; k++) { const x = a + RP() * (b - a); if (Math.abs(x - doorX) > 2.0) return x; } return null; };
  if (r < 0.45) { const x = spot(yL, yR); if (x !== null && free(x, yz, 0.2)) props.hay.push([x, yz, 0.9 + RP() * 0.4, 1.2 + RP() * 0.5]); }
  else if (r < 0.8) { const x = spot(yL + 0.6, yR - 0.6); if (x !== null && free(x, yz, 0.2)) props.cots.push([x, yz, RP() < 0.5 ? 0 : Math.PI / 2]); }
  if (RP() < 0.35) { const x = spot(yL, yR); if (x !== null && free(x, yz + h.side * 0.0, 0.2)) props.wood.push([x, yz - h.side * 0.5, RP() * 3]); }
  if (RP() < 0.18) { const x = h.x + (h.fl ? -h.fl : 1) * (h.w / 2 + 1.2); if (free(x, yz, 0.2)) props.pumps.push([x, yz]); }
  if (RP() < 0.5) { const bx = h.x + (RP() < 0.5 ? -1 : 1) * (h.w / 2 + 2.6), bz = h.z + h.side * (h.d / 2 + 2.4); if (free(bx, bz, 1.0) && Math.abs(bz - h.lane) > 5.2) trees.push([bx, bz, 2.0 + RP() * 0.9, false]); }
}
for (let i = 0; i < 6; i++) { const x = XA + 6 + RP() * (XB - XA - 12), z = RP() < 0.5 ? L1 + 3.4 : L2 - 3.4; if (free(x, z, 1.4) && Math.abs(x - MX) > 5) props.hay.push([x, z, 1.1 + RP() * 0.5, 1.4 + RP() * 0.5]); }
props.hay.push([-243.2, -262.4, 1.7, 1.9], [-342, -286, 1.4, 1.5]);
props.hay.length = 0;   /* v698: the round straw domes are GONE (the random numbers above are still drawn, so every other prop stays where it was) */
props.troughs.push([-262, -266.5, -250, -265.7, 0.55], [-262, -259.7, -250.5, -259.4, 0.45]);
props.cots.push([-249.4, -264.2, 1.57]);
props.pumps.push([-268, -230.2], [-295.4, -228]);
// shade trees along the small road and the lanes (big neem / shisham, as in the road photos)
for (let z = ZC - 14; z > ZE + 3; z -= 6.5 + RP() * 3) for (const s of [-1, 1]) if (RP() < 0.85) trees.push([MX + s * (4.3 + RP() * 1.6), z + (RP() - 0.5) * 2, 2.2 + RP() * 0.9, false]);
for (let x = -215 - 12; x > -289 + 6; x -= 8 + RP() * 4) for (const s of [-1, 1]) if (RP() < 0.7) trees.push([x, ZC + s * (6.2 + RP() * 1.6), 2.0 + RP() * 0.8, false]);   // a few along the road west of the town
for (let z = ZE - 5; z > ZN + 2; z -= 11 + RP() * 4) for (const s of [-1, 1]) { const x = MX + s * 3.9; if (free(x, z, 1.5) && !walls.some((w) => x > w[0] - 1.4 && x < w[2] + 1.4 && z > w[1] - 1.4 && z < w[3] + 1.4)) trees.push([x, z, 2.1 + RP() * 0.7, false]); }
manual.push([DERA.tree[0], DERA.tree[1], 3.1, false], [-302.2, -226.4, 2.2, false], [-331, -245, 2.3, false], [-331, -224.8, 2.2, false]);   // the big tree of the courtyard + two shade trees
manual.push([-244.2, -255, 2.3, false], [-258, -222.4, 2.2, false], [-275, -222.6, 2.3, false], [-343, -252, 2.2, false], [-340, -296, 2.4, false], [-300, -306.5, 2.4, false], [-272, -306, 2.3, false], [-246, -304, 2.2, false]);
const treeOK = (t) => { const [x, z] = t; return !houses.some((h) => Math.abs(x - h.x) < h.w / 2 + 2.6 && Math.abs(z - h.z) < h.d / 2 + 2.6) && roadGap(x, z) > 1.8 && !inSite(x, z, 0) && !(x > WHEEL.x - 3.4 && x < WHEEL.x + 3.4 && z > WHEEL.z - 3 && z < WHEEL.z + 3) && Math.hypot(x - WHEEL.gx, z - WHEEL.gz) > WHEEL.gr + 2.4; };
export const VIL_TREES = trees.filter(treeOK).concat(manual);
export const VIL_PROPS = props;
/* v698 THE POND (the big deep well at the end of the wheel's ditch): an irregular oval bowl in the ground, 19 m x 15 m (about 6 x the old 3 x 3 m pool), water 0.7 m below the banks and about 3.3 m deep in the middle.
   pondU(x, z) = distance from the centre in "pond radii" (1 = the water's edge, 0 = the middle); pondDrop(x, z) = how many metres the ground is dug down there (combat.js rawH subtracts it; battlemap / villagedraw / physics all read the same numbers). */
export const POND = { x: -229, z: -233.5, a: 9.6, b: 7.6, surf: 2.35, D: 4.0, rim: 1.35 };
export const pondEdge = (t, k = 1) => { const r = (1 + 0.1 * Math.sin(3 * t + 1) + 0.06 * Math.sin(5 * t + 2)) * k; return [POND.x + Math.cos(t) * POND.a * r, POND.z + Math.sin(t) * POND.b * r]; };   // a point on the water's edge at angle t (k = 1 exactly on it, < 1 inside, > 1 outside)
export const pondU = (x, z) => { const dx = (x - POND.x) / POND.a, dz = (z - POND.z) / POND.b, d = Math.hypot(dx, dz); if (d < 1e-6) return 0; const t = Math.atan2(dz, dx); return d / (1 + 0.1 * Math.sin(3 * t + 1) + 0.06 * Math.sin(5 * t + 2)); };
export const pondDrop = (x, z) => { if (!VILLAGE_ON || x < POND.x - 18 || x > POND.x + 18 || z < POND.z - 15 || z > POND.z + 15) return 0; const u = pondU(x, z); if (u >= POND.rim) return 0; const t = (POND.rim - u) / POND.rim; return POND.D * t * t * (3 - 2 * t); };
export const inPond = (x, z, m = 0) => VILLAGE_ON && pondU(x, z) < 1 + m / 8;   // (m metres of margin, roughly)
export const VIL_GRASS = [{ x: -224, z: -262, r: 15 }, { x: -262, z: -318, r: 13 }];   // maize / cane field patches: tall grass to hide in (both outside the lanes)
const POLES = []; for (let z = ZC - 6; z > ZN; z -= 26) POLES.push([MX - 3.7, z]);
const VBK = { clutter: [['barrel', -268.6, -231.8], ['barrel', -269.3, -231.2], ['crate', -246.6, -228.2, 0.3], ['barrel', -281, -226], ['crate', -243.6, -256.6, 0.2]], barriers: [], walls: [], sheds: [], poles: POLES, tarps: [], patches: [] };
export const VIL_BK = VBK;

export const VIL = {
  on: VILLAGE_ON, pond: POND, half: VIL_HALF, roads: VIL_ROADS, houses, walls, dwalls: dw, swalls: sw, dera: DERA, wheel: WHEEL, shed: SHED, props, trees: VIL_TREES, grass: VIL_GRASS, bk: VBK,
  rect: [XA - 2, ZN - 2, XB + 4, ZE + 2], MX, ZE, L1, L2, XA, XB, ZN, ZC, WALLH, LH,
};
/* how much of the ground at (x, z) is village dirt (0..1): the whole village is bare earth with a soft edge */
export const villageGround = (x, z) => { if (!VILLAGE_ON) return 0; const dx = Math.max(XA - 3 - x, 0, x - (XB + 6)), dz = Math.max(ZN - 4 - z, 0, z - (ZE + 4)), d = Math.hypot(dx, dz); return d >= 9 ? 0 : 1 - d / 9; };
export const inVillage = (x, z) => x > XA - 4 && x < XB + 6 && z > ZN - 5 && z < ZE + 4;

// ---------------------------------------------------------------- THE HOUSES (called by combat.js once): one-storey brick homes with an outside flight + solid banister to a flat roof with a parapet
export function buildVillageHouses(api) {
  const { mk, SL, TH, rawH, padRect } = api, out = [];
  const fy0 = Math.round(rawH(MX, -262) * 10) / 10;
  padRect(XA - 6, ZN - 8, XB + 8, ZE + 8, fy0);   // the whole village lies on one flat level (the ground is about level there anyway)
  VIL.fy = fy0;
  for (const h of houses) {
    const fl = h.fl, bb = mk('stonef', h.x, h.z, h.w, h.d, h.front, { fy: fy0, c: h.c, rc: h.rc, doors: [{ s: h.front, o: h.door, w: 1.9, h: 2.3 }], roofAcc: null, win: { ww: 1.2, y0: 1.0, y1: 2.15, gap: 3.6 }, ...(h.pick < 0.5 ? {} : {}) });
    bb.pub = 1; bb.pm = 'b'; bb.noParapet = true; bb.vil = true;   // pm 'b' = the brick photo texture (old brick homes), tinted by the wall colour
    const hx = h.w / 2, hz = h.d / 2, fy = bb.fy, ry = fy + bb.fh + SL, Sx = (x0, z0, x1, z1, y0, y1, k, ex) => { const q = { x0, z0, x1, z1, y0, y1, k, ...(ex || {}) }; bb.solids.push(q); return q; };
    // ---- the roof parapet (0.85 m, you can vault it) with a gap where the stair arrives
    const T = 0.3, PH = 0.85, par = [], dirF = h.front === 'S' ? -1 : 1, zF = h.front === 'S' ? hz : -hz, sToZ = (s) => zF + dirF * s;
    par.push([-hx, -hz, hx, -hz + T], [-hx, hz - T, hx, hz]);   // north / south edges
    if (fl === -1) { const a = sToZ(4.7), b = sToZ(2.3), lo = Math.min(a, b), hi = Math.max(a, b); par.push([-hx, -hz, -hx + T, lo], [-hx, hi, -hx + T, hz]); } else par.push([-hx, -hz, -hx + T, hz]);
    if (fl === 1) { const a = sToZ(4.7), b = sToZ(2.3), lo = Math.min(a, b), hi = Math.max(a, b); par.push([hx - T, -hz, hx, lo], [hx - T, hi, hx, hz]); } else par.push([hx - T, -hz, hx, hz]);
    bb.vpar = par.map(([a, b, c, d]) => [bb.x + a, bb.z + b, bb.x + c, bb.z + d]);
    for (const [a, b, c, d] of par) Sx(bb.x + a, bb.z + b, bb.x + c, bb.z + d, ry, ry + PH, 'wall', { vault: 1 });
    // ---- the OUTSIDE FLIGHT with solid banisters (same numbers as the shop row stair: 0.27 riser, 0.3 tread)
    if (fl) {
      const rise = bb.fh + SL, nn = Math.ceil(rise / 0.27), st = rise / nn, tr = 0.3, sw2 = 1.2, lx0 = fl > 0 ? hx + 0.25 : -hx - 0.25 - sw2, a0 = h.front === 'S' ? hz - 0.1 : -hz + 0.1, dir = h.front === 'S' ? -1 : 1;
      for (let i = 0; i < nn; i++) { const pa = dir > 0 ? a0 + i * tr : a0 - (i + 1) * tr; Sx(bb.x + lx0, bb.z + pa, bb.x + lx0 + sw2, bb.z + pa + tr, fy - 0.1, fy + (i + 1) * st, 'step'); }
      const op = Math.min(nn - 1, Math.ceil(1.0 / tr)), rx = fl > 0 ? bb.x + lx0 + sw2 - 0.12 : bb.x + lx0;
      for (let i = 0; i < nn - op; i++) { const pa = dir > 0 ? a0 + i * tr : a0 - (i + 1) * tr; Sx(rx, bb.z + pa, rx + 0.12, bb.z + pa + tr, fy + i * st - 0.05, fy + (i + 1) * st + 0.95, 'rail', { vault: 1, drop: 1 }); }
      bb.flights.push({ ax: 'z', a0, tr, n: nn, dir, l0: lx0, sw: sw2, yb: 0, stp: st, sd: fl > 0 ? [false, true] : [true, false], op, solid: true });
    }
    // ---- a water tank on a brick stand in the back corner away from the stair
    if (h.tank) { const sx = fl ? -fl : (h.x % 2 ? 1 : -1), tz = h.front === 'S' ? -1 : 1, tx = bb.x + sx * (hx - 2.2), tzz = bb.z + tz * (hz - 2.2); bb.tankAt = { x: tx, z: tzz }; Sx(tx - 0.9, tzz - 0.9, tx + 0.9, tzz + 0.9, ry, ry + 2.2, 'prop'); }
    out.push(bb);
  }
  void TH; VIL.houseList = out;
  return out;
}

// ---------------------------------------------------------------- COLLISION of everything that is not a house: calls S(x0, z0, x1, z1, y0, y1, vault, kind) with absolute heights
export function villageSolids(S, gh) {
  const wallS = (w) => { const g = gh((w[0] + w[2]) / 2, (w[1] + w[3]) / 2); S(w[0], w[1], w[2], w[3], g - 0.5, g + w[4], w[4] <= 1.3, 'prop'); };
  for (const w of VIL_WALLS) wallS(w); for (const w of VIL_DWALLS) wallS(w); for (const w of VIL_SWALLS) wallS(w);
  const D = DERA, a = D.arc, g0 = gh(D.x1, D.gz0);
  { const dr = D.door, gd = gh(D.x0, (dr.z0 + dr.z1) / 2); S(D.x0 - 0.2, dr.z0, D.x0 + 0.2, dr.z1, gd + dr.h, gd + D.h, false, 'prop'); }   // v697: the lintel over the back door (walk-through below it)
  for (const zz of [D.gz0 - 0.3, D.gz1 + 0.3]) S(D.x1 - 0.6, zz - 0.6, D.x1 + 0.6, zz + 0.6, g0 - 0.5, g0 + 3.2, false, 'prop');   // the two brick gate pillars
  { const pitch = (a.z1 - a.z0) / a.n, gy = gh((a.x0 + a.x1) / 2, (a.z0 + a.z1) / 2);   // the arcade: a pillar between every two arches and a roof slab on top
    for (let i = 0; i <= a.n; i++) { const pz = a.z0 + i * pitch; S(a.x1 - 0.7, pz - 0.35, a.x1, pz + 0.35, gy - 0.5, gy + a.ph, false, 'prop'); }
    S(a.x0, a.z0 - 0.3, a.x1 + 0.4, a.z1 + 0.3, gy + a.ph, gy + a.ph + 0.3, false, 'roof'); }
  { const S0 = SHED, gy = gh((S0.x0 + S0.x1) / 2, S0.z0); for (let x = S0.x0 + 1.5; x < S0.x1; x += 4.5) S(x - 0.17, S0.roofZ - 0.17, x + 0.17, S0.roofZ + 0.17, gy - 0.5, gy + S0.h, false, 'prop');   // roof posts
    S(S0.x0 - 0.5, S0.z0 - 0.5, S0.x1 + 0.5, S0.roofZ + 0.3, gy + S0.h, gy + S0.h + 0.25, false, 'roof'); }
  { const W = WHEEL, gy = gh(W.x, W.z);
    S(W.x - 2.3, W.z - 0.45, W.x + 2.3, W.z + 0.45, gy - 0.5, gy + 4.6, false, 'prop');   // the wheel
    for (const dz of [-1.15, 1.15]) S(W.x - 0.3, W.z + dz - 0.3, W.x + 0.3, W.z + dz + 0.3, gy - 0.5, gy + W.hy + 0.5, false, 'prop');   // its two brick supports
    S(W.chan[0], W.chan[1] + 0.1, W.chan[2], W.chan[3] - 0.1, gy - 0.5, gy + 0.62, true, 'prop');   // the brick channel
    S(W.eng[0] - 0.6, W.eng[1] - 0.45, W.eng[0] + 0.6, W.eng[1] + 0.45, gy - 0.5, gy + 1.1, false, 'prop');   // the diesel engine
    S(W.gx - 0.35, W.gz - 0.35, W.gx + 0.35, W.gz + 0.35, gy - 0.5, gy + 1.5, false, 'prop'); }   // the gear post the oxen turn
  for (const [x, z, r, h] of props.hay) { const g = gh(x, z); S(x - r * 0.8, z - r * 0.8, x + r * 0.8, z + r * 0.8, g - 0.5, g + h * 0.9, false, 'prop'); }
  for (const [x, z, ry] of props.cots) { const g = gh(x, z), al = Math.abs(Math.sin(ry)) < 0.5; S(x - (al ? 0.95 : 0.5), z - (al ? 0.5 : 0.95), x + (al ? 0.95 : 0.5), z + (al ? 0.5 : 0.95), g - 0.5, g + 0.55, true, 'prop'); }
  for (const [x, z] of props.wood) { const g = gh(x, z); S(x - 0.7, z - 0.5, x + 0.7, z + 0.5, g - 0.5, g + 0.6, true, 'prop'); }
  for (const [x, z] of props.pumps) { const g = gh(x, z); S(x - 0.25, z - 0.25, x + 0.25, z + 0.25, g - 0.5, g + 1.2, false, 'prop'); }
  for (const [x0, z0, x1, z1, h] of props.troughs) { const g = gh((x0 + x1) / 2, (z0 + z1) / 2); S(x0, z0, x1, z1, g - 0.5, g + h, true, 'prop'); }
}

// ================================================================ ANIMALS (cows, oxen, hens): pure logic, driven by CombatSim (solo + the server of a team match)
export const ANIMAL = { cow: { hp: 150, r: 0.8, H: 1.5, walk: 0.7, run: 3.6, fire: 24 }, hen: { hp: 18, r: 0.22, H: 0.5, walk: 0.55, run: 3.4, fire: 24 } };
const BEAM_HALF = WHEEL.gr + 0.25;   // half the length of the ox beam (villagedraw.js L = gr * 2 + 0.5)
export const OX_LEAD = Math.atan(0.38 / WHEEL.gr);   // v697: an ox is yoked at the SHOULDER, 0.38 m ahead of its body centre: its centre trails the beam end by this angle
const ox = (i) => { const a = i * Math.PI, c = a - OX_LEAD; return { k: 'cow', ox: 1, mode: 'circle', cx: WHEEL.gx, cz: WHEEL.gz, cr: WHEEL.gr, ph: a, x: WHEEL.gx + Math.cos(c) * WHEEL.gr, z: WHEEL.gz + Math.sin(c) * WHEEL.gr, hx: WHEEL.gx, hz: WHEEL.gz, roam: 9 }; };
const wd = (k, x, z, roam, b) => ({ k, mode: 'wander', x, z, hx: x, hz: z, roam, b });
const SB = [SHED.x0 + 1.4, SHED.z0 + 1.2, SHED.x1 - 1.4, SHED.z1 - 0.9], VB = [XA + 4, ZN + 2, XB - 3, ZE - 6];
const AN_SPEC = [ox(0), ox(1),
  wd('cow', -259, -264.2, 3, SB), wd('cow', -255, -262, 3, SB), wd('cow', -251, -264.5, 3, SB), wd('cow', -253.5, -260.6, 3, SB),   // four in the cattle shed
  wd('cow', -300, -270, 15, VB), wd('cow', -270, -282, 14, VB), wd('cow', -318, -300, 13, VB),
  wd('hen', -320, -264.5, 6, VB), wd('hen', -318.5, -266, 6, VB), wd('hen', -317, -263.5, 6, VB), wd('hen', -308, -292, 7, VB), wd('hen', -306.5, -293.5, 7, VB), wd('hen', -264, -290, 6, VB), wd('hen', -262, -291.5, 6, VB), wd('hen', -296, -280, 7, VB), wd('hen', -326, -299, 6, VB), wd('hen', -283, -262, 6, VB),
];
export function makeAnimals(seed) {
  if (!VILLAGE_ON) return [];
  const R = seeded((seed | 0) * 7 + 9631);
  return AN_SPEC.map((s, i) => { const K = ANIMAL[s.k]; return { id: i, k: s.k, ox: s.ox || 0, mode: s.mode, x: s.x, z: s.z, yaw: R() * 6.28, hp: K.hp, alive: true, hx: s.hx, hz: s.hz, roam: s.roam, b: s.b || VB, cx: s.cx, cz: s.cz, cr: s.cr, ph: s.ph || 0, st: 0, t: R() * 4, tx: s.x, tz: s.z, tt: 0, px: s.x, pz: s.z, pt: 0, fd: 0, hurtT: 0, tone: Math.floor(R() * 4), fl: 0 }; });
}
const wrap = (a) => { while (a > Math.PI) a -= 6.2832; while (a < -Math.PI) a += 6.2832; return a; };
/* ctx: { rnd, fires, step(o, dx, dz, r), free(x, z, r) }; one animal per call is cheap: 17 animals */
export function stepAnimals(list, dt, ctx) {
  let halt = false;
  if (ctx.actors && ctx.actors.length) for (const a of list) if (a.alive && a.mode === 'circle') { const K = ANIMAL[a.k], p2 = a.ph + K.walk * 0.8 / a.cr * dt - OX_LEAD; if (blockedBy(ctx.actors, a.cx + Math.cos(p2) * a.cr - Math.sin(p2) * 0.9, a.cz + Math.sin(p2) * a.cr + Math.cos(p2) * 0.9, K.r * 0.9)) halt = true; }
  /* v701 THE BEAM: the long timber at head height (1.5 m) sweeps round the gear post; nobody can be walked through by it any more: while a player or bot is under an arm of the beam (within 0.5 m either side of it, up to 0.45 m ahead of it) or at the hub, the oxen wait and the wheel stops; it starts again when he steps clear */
  if (!halt && ctx.actors && ctx.actors.length) { const arms = []; for (const o of list) if (o.alive && o.mode === 'circle') arms.push(o); if (arms.length) { const c = arms[0]; outer: for (const q of ctx.actors) { const dx = q.x - c.cx, dz = q.z - c.cz, r = Math.hypot(dx, dz); if (r > BEAM_HALF + 0.4) continue; if (r < 0.9) { halt = true; break; } const ang = Math.atan2(dz, dx), w = Math.min(1.2, 0.5 / r), lead = Math.min(1.2, 0.45 / r); for (const o of arms) { const d = wrap(ang - o.ph); if (d > -w && d < w + lead) { halt = true; break outer; } } } } }
  for (const a of list) {
    if (!a.alive) continue; const K = ANIMAL[a.k]; if (a.hurtT > 0) a.hurtT -= dt;
    // fire: an animal in or near a burning patch panics and runs away from it; standing IN the fire hurts (see CombatSim)
    let fx = 0, fz = 0, hot = 0; if (ctx.fires) for (const f of ctx.fires) { const dx = a.x - f.x, dz = a.z - f.z, d = Math.hypot(dx, dz); if (f.t > 0 && d < f.r + 4.5) { hot++; fx += dx / (d + 0.3); fz += dz / (d + 0.3); } }
    if (hot || a.hurtT > 0) {
      if (hot) { a.flee = 1.6; a.fx = fx; a.fz = fz; } else if (a.hurtT > 0 && !a.flee) { a.flee = 1.2; a.fx = Math.sin(a.yaw); a.fz = Math.cos(a.yaw); }
      if (a.mode === 'circle') { a.mode = 'wander'; a.hx = a.cx; a.hz = a.cz; a.roam = 9; }
    }
    if (a.flee > 0) {   // panic run
      a.flee -= dt; const l = Math.hypot(a.fx, a.fz) || 1, ty = Math.atan2(a.fx / l, a.fz / l); a.yaw += wrap(ty - a.yaw) * Math.min(1, dt * 6); a.st = 3;
      const sp = K.run * dt, nx = a.x, nz = a.z; ctx.step(a, Math.sin(a.yaw) * sp, Math.cos(a.yaw) * sp, K.r);
      if (Math.hypot(a.x - nx, a.z - nz) < sp * 0.3) { a.fx = -a.fx + (ctx.rnd() - 0.5); a.fz = -a.fz + (ctx.rnd() - 0.5); }
      clampTo(a, VB); continue;
    }
    if (a.mode === 'circle') {   // the oxen walk round the gear post turning the wheel
      const w = K.walk * 0.8 / a.cr, p2 = a.ph + w * dt - OX_LEAD, nx = a.cx + Math.cos(p2) * a.cr, nz = a.cz + Math.sin(p2) * a.cr;
      if (halt) { a.st = 0; continue; }   // v697: somebody stands in the way of an ox: BOTH oxen wait (the wheel stops) instead of walking through him
      a.ph += w * dt; a.yaw = Math.atan2(-Math.sin(p2), Math.cos(p2)); a.x = nx; a.z = nz; a.st = 1; continue;
    }
    // wander: stand / graze for a while, then walk to a nearby spot of the village (never leaves it)
    a.t -= dt;
    if (a.st === 1) {
      const dx = a.tx - a.x, dz = a.tz - a.z, d = Math.hypot(dx, dz);
      if (d < 0.5 || (a.tt -= dt) <= 0) { a.st = 0; a.t = 2 + ctx.rnd() * 6; }
      else { const ty = Math.atan2(dx, dz); a.yaw += wrap(ty - a.yaw) * Math.min(1, dt * 2.4); const sp = K.walk * dt, ox2 = a.x, oz2 = a.z; ctx.step(a, Math.sin(a.yaw) * sp, Math.cos(a.yaw) * sp, K.r); a.pt += dt; if (a.pt > 1.2) { if (Math.hypot(a.x - a.px, a.z - a.pz) < 0.35) { a.st = 0; a.t = 1 + ctx.rnd() * 2; } a.px = a.x; a.pz = a.z; a.pt = 0; } void ox2; void oz2; }
    } else if (a.t <= 0) {
      if (ctx.rnd() < 0.45) { a.st = a.st === 2 ? 0 : 2; a.t = a.st === 2 ? 4 + ctx.rnd() * 6 : 1.5 + ctx.rnd() * 3; }
      else { const ang = ctx.rnd() * 6.2832, dd = 2 + ctx.rnd() * a.roam, tx = a.hx + Math.cos(ang) * dd, tz = a.hz + Math.sin(ang) * dd, b = a.b; if (tx > b[0] && tx < b[2] && tz > b[1] && tz < b[3] && ctx.free(tx, tz, K.r)) { a.tx = tx; a.tz = tz; a.st = 1; a.tt = 14; a.pt = 0; a.px = a.x; a.pz = a.z; } else a.t = 0.6; }
    }
    clampTo(a, a.b);
  }
}
const blockedBy = (actors, x, z, r) => { for (const q of actors) if ((q.x - x) ** 2 + (q.z - z) ** 2 < (r + 0.4) ** 2) return true; return false; };
/* v697: nobody clips into anybody: an animal is pushed out of every player / bot that touches it (through the walls' collision), and out of the other animals; the oxen are on rails and only wait */
export function separateAnimals(list, actors, ctx) {
  for (const a of list) {
    if (!a.alive || a.mode === 'circle') continue; const K = ANIMAL[a.k];
    if (actors) for (const q of actors) { const dx = a.x - q.x, dz = a.z - q.z, d = Math.hypot(dx, dz), m = K.r * 0.85 + 0.4; if (d < m) { const push = Math.min(0.6, m - d + 0.02), l = d || 1; ctx.step(a, (d ? dx / l : 1) * push, (d ? dz / l : 0) * push, K.r * 0.85); } }
    for (const b of list) { if (b === a || !b.alive) continue; const dx = a.x - b.x, dz = a.z - b.z, d = Math.hypot(dx, dz), m = K.r * 0.85 + ANIMAL[b.k].r * 0.85; if (d < m) { const push = Math.min(0.3, (m - d) * (b.mode === 'circle' ? 1 : 0.5) + 0.01), l = d || 1; ctx.step(a, (d ? dx / l : 1) * push, (d ? dz / l : 0) * push, K.r * 0.85); } }
    clampTo(a, a.b);
  }
}
function clampTo(a, b) { if (a.x < b[0]) a.x = b[0]; else if (a.x > b[2]) a.x = b[2]; if (a.z < b[1]) a.z = b[1]; else if (a.z > b[3]) a.z = b[3]; }
