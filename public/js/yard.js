/* v731 THE CONTAINER YARD (Gojra map only): a 64 x 64 m shipping yard in open grass on the west side of the town (v749), built after the PUBG container yard.
   ONE self-contained module: pure data + collision, no THREE and no import of combat.js (yarddraw.js draws it).
   REMOVE IT: set YARD_ON = false below (nothing is built, drawn or seeded; the map is exactly as before).
   What is in it: 20 shipping containers (red / yellow / blue) in two rows of four, a block of four in the south-east and singles, 3 of them stacked 2 high; 5 of the 20 (one in four) stand OPEN with a rifle / armor / scope inside;
   plank ramps and plank bridges between the roofs; a brick warehouse with a roller door, a side door and an outside stair to its flat roof; two scaffolding towers with steel-mesh floors;
   concrete barriers, crates, oil drums and two lamp poles; v732: TWO SILOS beside the east edge of the pad (the default map's silo: grey steel cylinder, flat roof, the photo poster; a bit wider and taller, a spiral stair up the outside, a parapet and a sniper perch on the roof).
   Coordinates: local (u east, v south) in metres from the yard centre; the map-local position is YARD.x + u, YARD.z + v. The ground there is flat (checked: 0.02 m over the whole pad). */
import { GOJRA } from './mapid.js';

export const YARD_ON = GOJRA && true;   // <<< THE ONE SWITCH
export const YARD = { x: -184, z: -12, half: 32 };   /* v749: moved from the far south-east corner into open grass beside the west road of the town (nearer the map centre); nothing there to remove (checked: no building, lane, tree or prop in the pad) */

export const yardAt = (x, z, m = 0) => {   // 1 on the concrete pad and on the silo aprons (no grass, concrete-coloured ground there)
  if (!YARD_ON) return 0; if (Math.abs(x - YARD.x) < YARD.half + m && Math.abs(z - YARD.z) < YARD.half + m) return 1;
  for (const s of SILOS) if (Math.hypot(x - YARD.x - s.u, z - YARD.z - s.v) < s.r + 6.6 + m) return 1; return 0; };
/* v732 THE TWO SILOS (the default map's silo, copied: steel cylinder + FLAT roof + the photo poster; here wider and taller). u, v = the centre from the yard centre, r = radius, h = height, dir = which way the outside stair winds up (+1 / -1).
   The stair: 60 open steel treads of 0.283 m rise round the outside (2.2 turns, 1.4 m wide, a rail on the outer edge), it starts on the yard side at ground level and ends in a landing level with the flat roof; the roof has a low parapet (you can vault it) except at the landing. */
export const SILOS = [{ u: 42, v: -10, r: 4.2, h: 17, dir: 1 }, { u: 42, v: 10, r: 4.2, h: 17, dir: -1 }];
/* v825: the silo stair is now STRAIGHT flights (user: "make straight stairs instead of round ones"): a square stair path round the cylinder - up the yard-side (west) face from the ground, a corner landing, along the north face, a landing, down the east face (climbing), a landing, back along the south face to a final landing that touches the roof. Every tread 1.4 m wide; rails on both sides; the landings stand on columns at their outer corners.
   siloStair(s) -> { steps: [{x0, z0, x1, z1 (from the silo centre), top, ax}], lands: [{x0, z0, x1, z1, top}], rails: [{x0, z0, x1, z1, y0, y1}], cols: [[x, z, top]], poly: { out: [[x, z, y]...], inn: [...] }, aT (the angle of the roof edge where the stair arrives) } - mirrored for dir -1 */
export const siloStair = (s) => {
  const HW = 0.7, D = s.r + 0.05 + HW, S0 = 2.0, NS = [14, 20, 20, 8], N = NS.reduce((a, b) => a + b, 0), rise = s.h / N, m = s.dir || 1;
  const legs = [{ ax: 'z', f: -D, a0: S0, a1: -D + HW, o: -1 }, { ax: 'x', f: -D, a0: -D + HW, a1: D - HW, o: -1 }, { ax: 'z', f: D, a0: -D + HW, a1: D - HW, o: 1 }, { ax: 'x', f: D, a0: D - HW, a1: HW, o: 1 }];   // o = which side is the OUTER edge (-1 = low coordinate side)
  const out = { steps: [], lands: [], rails: [], cols: [], poly: { out: [], inn: [] }, aT: m * Math.PI / 2 }, R = (x0, z0, x1, z1) => m > 0 ? { x0, z0, x1, z1 } : { x0, z0: -z1, x1, z1: -z0 }, P = (x, z, y) => [x, m * z, y];
  let k = 0;
  legs.forEach((lg, li) => {
    const sg = Math.sign(lg.a1 - lg.a0), T = Math.abs(lg.a1 - lg.a0) / NS[li];
    for (let j = 0; j < NS[li]; j++) {
      k++; const p0 = lg.a0 + sg * j * T, p1 = p0 + sg * T, lo = Math.min(p0, p1), hi = Math.max(p0, p1), top = k * rise, pm = (p0 + p1) / 2;
      const r = lg.ax === 'z' ? R(lg.f - HW, lo, lg.f + HW, hi) : R(lo, lg.f - HW, hi, lg.f + HW); out.steps.push({ ...r, top, ax: lg.ax });
      const oc = lg.f + lg.o * HW, ic = lg.f - lg.o * HW, e = 0.1;
      const strip = (c, side) => lg.ax === 'z' ? R(side < 0 ? c : c - e, lo, side < 0 ? c + e : c, hi) : R(lo, side < 0 ? c : c - e, hi, side < 0 ? c + e : c);
      out.rails.push({ ...strip(oc, lg.o), y0: top, y1: top + 1.0 }); out.rails.push({ ...strip(ic, -lg.o), y0: top, y1: top + 1.0 });
      out.poly.out.push(lg.ax === 'z' ? P(oc, pm, top) : P(pm, oc, top)); out.poly.inn.push(lg.ax === 'z' ? P(ic, pm, top) : P(pm, ic, top));
    }
    const top = k * rise;
    if (li < 3) {   // the corner landing after the leg: (±D, ±D)
      const cx = [-D, D, D][li], cz = [-D, -D, D][li]; out.lands.push({ ...R(cx - HW, cz - HW, cx + HW, cz + HW), top });
      const sx = cx < 0 ? -1 : 1, sz = cz < 0 ? -1 : 1, e = 0.1;
      if (li === 0) { out.rails.push({ ...R(cx - HW, cz - HW, cx - HW + e, cz + HW), y0: top, y1: top + 1 }, ...[R(cx - HW, cz - HW, cx + HW, cz - HW + e)].map((q) => ({ ...q, y0: top, y1: top + 1 })) ); }
      if (li === 1) { out.rails.push(...[R(cx - HW, cz - HW, cx + HW, cz - HW + e), R(cx + HW - e, cz - HW, cx + HW, cz + HW)].map((q) => ({ ...q, y0: top, y1: top + 1 }))); }
      if (li === 2) { out.rails.push(...[R(cx + HW - e, cz - HW, cx + HW, cz + HW), R(cx - HW, cz + HW - e, cx + HW, cz + HW)].map((q) => ({ ...q, y0: top, y1: top + 1 }))); }
      out.cols.push([cx + sx * (HW - 0.2), m * (cz + sz * (HW - 0.2)), top]);
      out.poly.out.push(P(cx + sx * HW, cz + sz * HW, top)); out.poly.inn.push(P(cx - sx * HW, cz - sz * HW, top));
    } else {   // the final landing touching the roof
      out.lands.push({ ...R(-HW, D - HW, HW, D + HW), top });
      out.rails.push(...[R(-HW, D - HW, -HW + 0.1, D + HW), R(-HW, D + HW - 0.1, HW, D + HW)].map((q) => ({ ...q, y0: top, y1: top + 1 })));
      out.cols.push([-HW + 0.2, m * (D + HW - 0.2), top], [HW - 0.2, m * (D + HW - 0.2), top]);
      out.poly.out.push(P(-HW, D + HW, top)); out.poly.out.push(P(-HW, D - HW, top)); out.poly.inn.push(P(HW, D - HW, top));
    }
  });
  return out;
};
const CL = 12.2, CW = 2.44, CH = 2.6;     // a 40 ft container
const TR = 0.45, RISE = 0.2;              // plank ramp / stair: tread depth and riser
export const YC = { red: '#b3362b', yellow: '#d6a42a', blue: '#2f5fa6' };

// ---------------------------------------------------------------- the containers [u, v, along, colour, tier, open (0 = shut, 1 = open at the + end, -1 = open at the - end)]
const CONT = [
  // north block: two rows of four with a 2.96 m alley between them (the rows run east - west)
  [-19.8, -25, 'x', 'blue', 1, -1], [-6.6, -25, 'x', 'red', 1, 0], [6.6, -25, 'x', 'yellow', 1, 0], [19.8, -25, 'x', 'red', 1, 1],
  [-19.8, -19.6, 'x', 'yellow', 1, 0], [-6.6, -19.6, 'x', 'blue', 1, 0], [6.6, -19.6, 'x', 'red', 1, 0], [19.8, -19.6, 'x', 'blue', 1, 1],
  [-6.6, -19.6, 'x', 'yellow', 2, 0], [6.6, -19.6, 'x', 'blue', 2, 0],   // two stacked on the middle of the south row
  // south-east block: four rows (east - west) with 2.96 m alleys; two of them open to the west
  [20, 11, 'x', 'yellow', 1, -1], [20, 16.4, 'x', 'red', 1, 0], [20, 21.8, 'x', 'blue', 1, -1], [20, 27.2, 'x', 'red', 1, 0],
  // singles in the plaza: cover, and a stack beside the tower
  [-14, 3, 'z', 'red', 1, 0], [3, -11, 'x', 'blue', 1, 0], [3, -11, 'x', 'red', 2, 0], [1, 23.5, 'x', 'yellow', 1, 0], [1, 29, 'x', 'blue', 1, 0],
];
// open containers: what lies inside (rifle / armor / scope; the same item kinds as the rest of the map)
const CONT_LOOT = { '-19.8,-25,1': ['m4', 'vest'], '19.8,-25,1': ['ak49', 'helmet'], '19.8,-19.6,1': ['ak', 'sscope'], '20,11,1': ['m4', 'sc4'], '20,21.8,1': ['vest', 'sscope'] };

// ---------------------------------------------------------------- plank ramps and stairs [u, v, dir (dx, dz), width, rise (m), n steps, kind]
// a ramp starts at ground (or deck) level at (u, v) and climbs in direction dir; the last tread ends where the next surface begins
const n13 = Math.round(2.6 / RISE);   // 13 steps of 0.2 m
const FLIGHTS = [
  { u: -24, v: -12.4, d: [0, -1], w: 1.5, y0: 0, rise: 2.6, kind: 'plank' },      // plaza -> roof of the west container of the south row
  { u: 24, v: -12.4, d: [0, -1], w: 1.5, y0: 0, rise: 2.6, kind: 'plank' },       // plaza -> roof of the east container of the south row
  { u: -18.65, v: -19.6, d: [1, 0], w: 1.5, y0: 2.6, rise: 2.6, kind: 'plank' },  // west roof -> top of the stack
  { u: 18.65, v: -19.6, d: [-1, 0], w: 1.5, y0: 2.6, rise: 2.6, kind: 'plank' },  // east roof -> top of the stack
  { u: 18, v: 3.95, d: [0, 1], w: 1.5, y0: 0, rise: 2.6, kind: 'plank' },         // plaza -> roof of the first south-east container
  { u: -14.4, v: -12.2, d: [1, 0], w: 1.8, y0: 0, rise: 2.6, kind: 'stair' },      // tower 1: ground -> first deck (arrives at its west edge, north half)
  { u: 4.6, v: 3.2, d: [1, 0], w: 1.8, y0: 0, rise: 2.6, kind: 'stair' },         // tower 2: ground -> deck (arrives at its west edge)
];
// warehouse roof stair (along the east wall) is built in WH below

// ---------------------------------------------------------------- plank bridges (flat) [u0, v0, u1, v1, y]: across the 1 m gaps and the 2.96 m alleys
const PLANKS = [
  [-13.7, -25.7, -12.7, -24.3, 2.6], [-0.5, -25.7, 0.5, -24.3, 2.6], [12.7, -25.7, 13.7, -24.3, 2.6],   // the gaps of the north row, at roof level
  [-20.5, -24.6, -19.1, -19.8, 2.6], [19.1, -24.6, 20.5, -19.8, 2.6],                                    // across the alley (both ends)
  [-0.5, -20.3, 0.5, -18.9, 5.2],                                                                         // between the two stacked containers
  [23.2, 12.3, 24.6, 15.4, 2.6], [16.4, 17.5, 17.8, 20.7, 2.6], [23.2, 22.9, 24.6, 26.0, 2.6],            // the south-east roofs (alleys)
  [-4.2, -11.6, -2.8, -10.4, 5.2],                                                                         // tower 1 top deck -> the stacked container
];

// ---------------------------------------------------------------- the brick warehouse
export const WH = { u0: -30, v0: 8, u1: -8, v1: 26, h: 5.2, t: 0.4, door: { u0: -21.5, u1: -16.5, h: 3.6 }, side: { v0: 22, v1: 23.8, h: 2.5 }, roofGap: { v0: 18.4, v1: 20.4 } };
export const WH_CRATES = [[-26, 12, 1.1], [-12.5, 12, 1.1], [-12, 23.5, 1.1], [-27, 22, 1.1]];   // inside: cover [u, v, size]
export const WH_LOOT = [['ak', -27.5, 24], ['vest', -10.5, 11], ['sscope', -18.5, 24.2]];

// ---------------------------------------------------------------- scaffolding towers [u, v, w, d, decks (y list)]
export const SCAF = [
  { u: -6.5, v: -11, w: 5, d: 5, decks: [2.6, 5.2] },
  { u: 12.5, v: 3.2, w: 5, d: 5, decks: [2.6] },
];
// the stair inside the 2-deck tower: it climbs along +u in the south half of the footprint (v > 0.1 from the centre), deck 2 is the L-shape that wraps round it
const BAR = [[-15, -8, 'x'], [-11, -6.5, 'x'], [-26, -9, 'z'], [8, -9, 'z'], [0, -2, 'x'], [-21, -1, 'x'], [25, 3, 'z'], [9, -13.5, 'x'], [-3.5, 6, 'z'], [24, -8, 'x'], [8, 8.5, 'x'], [-3, 13, 'z']];
export const BARRIERS = BAR.map(([u, v, ax]) => ({ u, v, ax }));
export const CRATES = [[-17.5, -8.4, 1.0], [-17.5, -7.2, 1.0], [-16.4, -8.4, 1.0], [14, -9, 1.0], [15.1, -9, 1.0], [6.5, 12, 1.0], [6.5, 13.1, 1.0], [-3, 3.5, 1.0], [27, -4, 1.0], [27, -2.9, 1.0]];
export const DRUMS = [[-22, 2.5, '#2f5fa6'], [-22.9, 3.3, '#b3362b'], [-21.8, 3.6, '#3d7a4a'], [18.5, -5.5, '#b3362b'], [19.4, -4.8, '#2f5fa6'], [4.5, 18, '#d6a42a'], [4.2, 19, '#3d7a4a'], [-4.5, 21, '#b3362b']];
export const POLES = [[-10.5, 0], [10, -7.5], [0.5, 15]];

// ---------------------------------------------------------------- derived data used by the solids, the loot and the drawing
const W = (u, v) => [YARD.x + u, YARD.z + v];
export function yardContainers() {
  return CONT.map(([u, v, ax, c, tier, open]) => { const [x, z] = W(u, v); return { x, z, u, v, ax, c, tier, open, y0: (tier - 1) * CH, key: u + ',' + v + ',' + tier }; });
}
export function yardFlights() {
  return FLIGHTS.map((f) => { const [x, z] = W(f.u, f.v), n = Math.round(f.rise / RISE), len = n * TR; return { ...f, x, z, n, len, rise: f.rise, st: f.rise / n }; });
}
export const yardPlanks = () => PLANKS.map(([u0, v0, u1, v1, y]) => { const [x0, z0] = W(u0, v0), [x1, z1] = W(u1, v1); return { x0, z0, x1, z1, y }; });

// where each open container's loot lies (map-local x, z) and what it is: spots for combat.js (forced items, they stay where they are until somebody takes them)
export function yardLootSpots(h) {
  const out = [], gy = h ? h(YARD.x, YARD.z) : 0;
  for (const c of yardContainers()) {
    if (!c.open) continue; const it = CONT_LOOT[c.u + ',' + c.v + ',' + c.tier]; if (!it) continue; const dir = c.open, ends = c.ax === 'x' ? [1, 0] : [0, 1];
    it.forEach((k, i) => { const l = -dir * (CL / 2 - 1.4 - i * 1.6), t = i ? 0.35 : -0.35; out.push({ x: c.x + (c.ax === 'x' ? l : t), z: c.z + (c.ax === 'x' ? t : l), force: k }); void ends; });   /* near the closed end, one beside the other */
  }
  { let n = 0; for (const c of yardContainers()) { if (!c.open || n >= 3) continue; const it = CONT_LOOT[c.u + ',' + c.v + ',' + c.tier] || [], dir = c.open, l = -dir * (CL / 2 - 1.4 - 0.8); out.push({ x: c.x + (c.ax === 'x' ? l : 0), z: c.z + (c.ax === 'x' ? 0 : l), force: 'shield' }); n++; void it; } }   /* v740: a STEEL SHIELD in three of the open containers */
  for (const [k, u, v] of WH_LOOT) { const [x, z] = W(u, v); out.push({ x, z, force: k }); }
  if (h) SILOS.forEach((s, i) => { const [cx, cz] = W(s.u, s.v); [i ? ['sscope', 'helmet'] : ['sniper', 'am300']][0].forEach((k, j) => out.push({ x: cx + (j ? 1.2 : -1.2), z: cz + (j ? 1.0 : -0.6), y: gy + s.h, force: k })); });   /* v732: a sniper perch on each silo roof: the rifle + its ammo on one, the telescope + a helmet on the other */
  return out;
}
export const yardLootCount = () => yardLootSpots().length;
// v732: where broken walls stand on the approaches of the yard (outside the pad, north and west): [x, z, alongX] (gojra.js makeRuins finds the nearest free spot)
export const yardRuinSpots = () => [[YARD.x - 18, YARD.z - YARD.half - 14, true], [YARD.x + 14, YARD.z - YARD.half - 14, true], [YARD.x - YARD.half - 14, YARD.z - 6, false], [YARD.x - YARD.half - 14, YARD.z + 20, false]];

/* The collision. add(x0, z0, x1, z1, y0, y1, vault, kind). gy = ground height at the yard (flat). Thin walls are 0.3 m (the player is 0.38 m round); the interior of an open container is left hollow (a roof slab on top, so the roof is still a floor to stand on). */
export function yardSolids(add, h) {
  const gy = h(YARD.x, YARD.z), Y = (y) => gy + y;
  for (const c of yardContainers()) {
    const hl = CL / 2, hw = CW / 2, y0 = Y(c.y0) - (c.tier === 1 ? 0.1 : 0), y1 = Y(c.y0 + CH);
    const R = (l0, l1, t0, t1, ya, yb, k, vault = 0) => c.ax === 'x' ? add(c.x + l0, c.z + t0, c.x + l1, c.z + t1, ya, yb, vault, k) : add(c.x + t0, c.z + l0, c.x + t1, c.z + l1, ya, yb, vault, k);
    if (!c.open) { R(-hl, hl, -hw, hw, y0, y1, 'prop'); continue; }
    const o = c.open; // o = +1: the door end is at + length, the closed end at - length
    const a = o > 0 ? -hl : hl - 0.3, b = o > 0 ? -hl + 0.3 : hl;   // the closed end wall
    R(-hl, hl, -hw, -hw + 0.28, y0, y1 - 0.2, 'wall'); R(-hl, hl, hw - 0.28, hw, y0, y1 - 0.2, 'wall'); R(a, b, -hw, hw, y0, y1 - 0.2, 'wall');
    R(-hl, hl, -hw, hw, y1 - 0.2, y1, 'roof');
  }
  // flights: one box per step (the same way the town's outside stairs are built: each step is solid from the ground up to its own tread)
  for (const f of yardFlights()) {
    const [dx, dz] = f.d, hw = f.w / 2, base = Y(f.y0);
    for (let i = 0; i < f.n; i++) {
      const s0 = i * TR, s1 = (i + 1) * TR, top = base + (i + 1) * f.st; let x0, z0, x1, z1;
      if (dx) { x0 = f.x + Math.min(dx * s0, dx * s1); x1 = f.x + Math.max(dx * s0, dx * s1); z0 = f.z - hw; z1 = f.z + hw; } else { z0 = f.z + Math.min(dz * s0, dz * s1); z1 = f.z + Math.max(dz * s0, dz * s1); x0 = f.x - hw; x1 = f.x + hw; }
      add(x0, z0, x1, z1, f.y0 > 0 ? base - 0.1 : gy - 0.1, top, 0, 'step');
    }
  }
  for (const p of yardPlanks()) add(Math.min(p.x0, p.x1), Math.min(p.z0, p.z1), Math.max(p.x0, p.x1), Math.max(p.z0, p.z1), Y(p.y) - 0.12, Y(p.y), 0, 'prop');
  // the brick warehouse
  { const w = WH, [x0, z0] = W(w.u0, w.v0), [x1, z1] = W(w.u1, w.v1), t = w.t, H = Y(w.h), g0 = gy - 0.3, dz0 = YARD.x + w.door.u0, dz1 = YARD.x + w.door.u1, sv0 = YARD.z + w.side.v0, sv1 = YARD.z + w.side.v1;
    add(x0, z0, dz0, z0 + t, g0, H, 0, 'wall'); add(dz1, z0, x1, z0 + t, g0, H, 0, 'wall'); add(dz0, z0, dz1, z0 + t, gy + w.door.h, H, 0, 'wall');   // north wall with the roller-door opening
    add(x0, z1 - t, x1, z1, g0, H, 0, 'wall'); add(x0, z0, x0 + t, z1, g0, H, 0, 'wall');                                                              // south and west walls
    add(x1 - t, z0, x1, sv0, g0, H, 0, 'wall'); add(x1 - t, sv1, x1, z1, g0, H, 0, 'wall'); add(x1 - t, sv0, x1, sv1, gy + w.side.h, H, 0, 'wall');   // east wall with the side door
    add(x0, z0, x1, z1, H, H + 0.25, 0, 'roof');                                                                                                          // the flat roof
    const gap0 = YARD.z + w.roofGap.v0, gap1 = YARD.z + w.roofGap.v1;   // the parapet: all round, open where the outside stair arrives
    add(x0, z0, x1, z0 + 0.3, H + 0.25, H + 0.95, 1, 'wall'); add(x0, z1 - 0.3, x1, z1, H + 0.25, H + 0.95, 1, 'wall'); add(x0, z0, x0 + 0.3, z1, H + 0.25, H + 0.95, 1, 'wall');
    add(x1 - 0.3, z0, x1, gap0, H + 0.25, H + 0.95, 1, 'wall'); add(x1 - 0.3, gap1, x1, z1, H + 0.25, H + 0.95, 1, 'wall');
    // the outside stair along the east wall: rises towards +z, 1.8 m wide, ends level with the roof next to the gap in the parapet
    const rise = w.h + 0.25, n = Math.round(rise / 0.26), st = rise / n, tr = 0.47, sx0 = x1 + 0.05, sz0 = gap1 - n * tr;
    for (let i = 0; i < n; i++) add(sx0, sz0 + i * tr, sx0 + 1.8, sz0 + (i + 1) * tr, gy - 0.1, gy + (i + 1) * st, 0, 'step');
    add(sx0 + 1.8, sz0, sx0 + 1.9, gap1, gy, gy + rise + 1.0, 1, 'rail');
    for (const [u, v, s] of WH_CRATES) { const [cx, cz] = W(u, v); add(cx - s / 2, cz - s / 2, cx + s / 2, cz + s / 2, gy, gy + s, s <= 1.1 ? 1 : 0, 'prop'); } }
  // scaffolding towers
  for (let ti = 0; ti < SCAF.length; ti++) {
    const s = SCAF[ti], [cx, cz] = W(s.u, s.v), hx = s.w / 2, hz = s.d / 2;
    for (const [px, pz] of [[-hx, -hz], [hx, -hz], [-hx, hz], [hx, hz]]) add(cx + px - 0.12, cz + pz - 0.12, cx + px + 0.12, cz + pz + 0.12, gy, Y(s.decks[s.decks.length - 1] + 1.1), 0, 'prop');
    if (ti === 0) {   // the 2-deck tower: deck 1 is a full floor; the stair to deck 2 climbs along +u over the south half; deck 2 covers the north half and the landing at the east end
      add(cx - hx, cz - hz, cx + hx, cz + hz, Y(2.6) - 0.1, Y(2.6), 0, 'floor');
      const n = Math.round(2.6 / RISE), tr = (s.w - 0.4) / n, st = 2.6 / n;
      for (let i = 0; i < n; i++) add(cx - hx + 0.2 + i * tr, cz + 0.2, cx - hx + 0.2 + (i + 1) * tr, cz + hz - 0.15, Y(2.6) - 0.05, Y(2.6) + (i + 1) * st, 0, 'step');
      add(cx - hx, cz - hz, cx + hx, cz + 0.25, Y(5.2) - 0.1, Y(5.2), 0, 'floor');   /* deck 2 = the north half (the stair tops out beside it) */
      add(cx - hx, cz - hz, cx + hx, cz - hz + 0.1, Y(5.2), Y(5.2) + 1.1, 1, 'rail'); add(cx - hx, cz - hz, cx - hx + 0.1, cz + 0.1, Y(5.2), Y(5.2) + 1.1, 1, 'rail');   // top rails (north and west)
    } else add(cx - hx, cz - hz, cx + hx, cz + hz, Y(2.6) - 0.1, Y(2.6), 0, 'floor');
    add(cx - hx, cz - hz, cx + hx, cz - hz + 0.1, Y(2.6), Y(2.6) + 1.1, 1, 'rail'); add(cx + hx - 0.1, cz - hz, cx + hx, cz + hz, Y(2.6), Y(2.6) + 1.1, ti === 0 ? 1 : 1, 'rail');
  }
  // v732 the silos: a RING of small wall cells (the drawing is a real cylinder), a disc of roof cells and the parapet; v825: the stair is STRAIGHT flights (siloStair): thin tread plates (open underneath), landings, rails on both sides, columns under the landings
  for (const s of SILOS) {
    const [cx, cz] = W(s.u, s.v), top = Y(s.h), st = siloStair(s), aT = st.aT, angD = (a) => Math.abs((((a - aT + Math.PI) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI) - Math.PI);
    for (let k = 0; k < 60; k++) { const a = k * 2 * Math.PI / 60, x = cx + Math.cos(a) * (s.r - 0.3), z = cz + Math.sin(a) * (s.r - 0.3); add(x - 0.22, z - 0.22, x + 0.22, z + 0.22, gy - 0.5, top, 0, 'wall'); }
    for (let ix = -6; ix < 6; ix++) for (let iz = -6; iz < 6; iz++) { const x = ix * 0.8 + 0.4, z = iz * 0.8 + 0.4; if (Math.hypot(x, z) > s.r - 0.1) continue; add(cx + x - 0.4, cz + z - 0.4, cx + x + 0.4, cz + z + 0.4, top - 0.3, top, 0, 'roof'); }   // the flat roof (a disc of cells)
    for (let k = 0; k < 40; k++) { const a = k * 2 * Math.PI / 40; if (angD(a) < 0.4) continue; const x = cx + Math.cos(a) * (s.r - 0.12), z = cz + Math.sin(a) * (s.r - 0.12); add(x - 0.22, z - 0.22, x + 0.22, z + 0.22, top, top + 0.95, 1, 'wall'); }   // the low parapet (vault over it), open where the stair arrives
    for (const t of st.steps) add(cx + t.x0, cz + t.z0, cx + t.x1, cz + t.z1, Y(t.top) - 0.25, Y(t.top), 0, 'step');
    for (const l of st.lands) add(cx + l.x0, cz + l.z0, cx + l.x1, cz + l.z1, Y(l.top) - 0.3, Y(l.top), 0, 'floor');
    for (const r of st.rails) add(cx + r.x0, cz + r.z0, cx + r.x1, cz + r.z1, Y(r.y0), Y(r.y1), 1, 'rail');
    for (const [x, z, t] of st.cols) add(cx + x - 0.15, cz + z - 0.15, cx + x + 0.15, cz + z + 0.15, gy - 0.3, Y(t) - 0.3, 0, 'prop');
  }
  for (const b of BARRIERS) { const [x, z] = W(b.u, b.v), w = b.ax === 'x' ? 3.0 : 0.6, d = b.ax === 'x' ? 0.6 : 3.0; add(x - w / 2, z - d / 2, x + w / 2, z + d / 2, gy, gy + 0.9, 1, 'prop'); }
  for (const [u, v, s] of CRATES) { const [x, z] = W(u, v); add(x - s / 2, z - s / 2, x + s / 2, z + s / 2, gy, gy + s, 1, 'prop'); }
  for (const [u, v] of DRUMS) { const [x, z] = W(u, v); add(x - 0.3, z - 0.3, x + 0.3, z + 0.3, gy, gy + 0.9, 1, 'prop'); }
  for (const [u, v] of POLES) { const [x, z] = W(u, v); add(x - 0.15, z - 0.15, x + 0.15, z + 0.15, gy, gy + 8, 0, 'prop'); }
}
