// COMBAT MISSION: the BATTLE MAP far outside the city (no road leads there) and the bots that fight on it.
// This file has NO three.js and no DOM: terrain, towns, roads, buildings (with windows, doors, stairs and furniture), forests and loot spots are plain data and maths,
// so they can be unit tested in node, the server builds the same collision, and battlemap.js (client only) turns the data into graphics.
export const TW = { ST: 0.3, n: 144, a: 2.65, K: 1.3, S2: 3.85, O: 4.4, per: 24, door: 0.34, open: 195 * Math.PI / 180, ledge: Math.PI / 2, lhw: 0.24, LS: 6, LR: 3.7, LF: 3.05, LE: 2.0, LT: 2.7 };   /* v503: LS target ladder length (m); LR ladder radius from the tower axis, LF where you stand at its foot, LE where you step out at the top, LT where the top hatch edge is */   // v222: ROUND towers with a true spiral stair (24 steps a turn, 4 turns). K = core radius, S2 = inner wall radius, O = outer radius, door = half angle of the door gap, open = where the roof opening starts (angle from the door, going up)   // the three parachute towers: 96 steps x 0.3 m = 29 m
// v237: shooting windows in the tower wall: one a turn, alternating east / west, 0.9 m above the step you stand on, 1.3 m high, so you can look out, peek and shoot (and be shot)
export const towerWins = (gy, nSt = TW.n) => { const o = [], dph = 2 * Math.PI / TW.per; for (let t = 0; t * TW.per + 18 < nSt; t++) { const ph = t % 2 ? 1.5 * Math.PI : 0.5 * Math.PI, i = t * TW.per + Math.round(ph / dph), fy = gy + (i + 1) * TW.ST; o.push({ ph, hw: 0.12, y0: fy + 0.9, y1: fy + 2.2 }); } return o; };
export const CMB = { x: 1500, z: 1500, half: GOJRA ? VIL_HALF : 300 };   /* v696: the Gojra map is 760 x 760 m when the village is on (village.js VILLAGE_ON), every other map stays 600 x 600 m */   // map centre (the server accepts positions up to 2000) and half size: 600 x 600 m
export const COMBAT_MS = 900000;                        // a match lasts 15 minutes
export const cmbInside = (x, z) => Math.abs(x - CMB.x) < CMB.half + 14 && Math.abs(z - CMB.z) < CMB.half + 14;
const H = CMB.half;
import { makeZone, zoneAt, airPoint, airLand, AIR } from './zone.js';
import { GOJRA } from './mapid.js';
import { SCRAP_ON, scrapSolids, scrapLootSpots } from './scrap.js';   // v822: the scrap yard (Gojra)
import { YARD, SILOS, YARD_ON, yardSolids, yardLootSpots, yardRuinSpots } from './yard.js';   // v731: the container yard (Gojra)
import { VILLAGE_ON, VIL_HALF, VIL, POND, pondDrop, inPond, buildVillageHouses, villageSolids, makeAnimals, stepAnimals, separateAnimals, ANIMAL } from './village.js';   /* v696: the village (own files: village.js + villagedraw.js + villageanimals.js) */
import { GJ, makeStreet, makeRuins } from './gojra.js';   /* v633: the Gojra map's data (roads, park, trees, lots, signs); only used when GOJRA */

const seeded = (s) => () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const hash2 = (x, z, s) => { let h = (Math.imul(x | 0, 374761393) + Math.imul(z | 0, 668265263) + Math.imul(s | 0, 1274126177)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
export const vnoise = (x, z, s) => { const xi = Math.floor(x), zi = Math.floor(z), xf = x - xi, zf = z - zi, u = xf * xf * (3 - 2 * xf), v = zf * zf * (3 - 2 * zf); const a = hash2(xi, zi, s), b = hash2(xi + 1, zi, s), c = hash2(xi, zi + 1, s), d = hash2(xi + 1, zi + 1, s); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; };
export const fbm = (x, z, s, o = 4) => { let a = 0.5, f = 1, t = 0, n = 0; for (let i = 0; i < o; i++) { t += a * vnoise(x * f, z * f, s + i * 7); n += a; a *= 0.5; f *= 2; } return t / n; };

// ---------------------------------------------------------------- terrain (map-local metres; x east, z south)
const VB_BIKE = [[1.0, 0.4], [0, 0.4], [-1.0, 0.4]], VB_JEEP = [[1.75, 0.95], [0, 0.95], [-1.75, 0.95]];
const SQ_JEEP_SEAT = [[0.45, 0.35], [-0.45, 0.35], [0.45, -0.85], [-0.45, -0.85]], SQ_BIKE_SEAT = [[0, 0.1], [0, -0.55]];   // v854: [right, forward] of each seat from the vehicle centre
export const SEA_Y = -1.2;   // the sea / river water level of the whole game (gta.js GT.SEA)
export const riverX = (z) => GOJRA ? -99999 : -90 + 50 * Math.sin(z * 0.011 + 0.6) + 18 * Math.sin(z * 0.037 + 2);
/* v582: THE WHOLE DRY RIVER BED IS TALL GRASS (drawn in battlemap.js, a strip 27 m each side of the river line along the whole map) except a few natural bald stretches (riverGap) and the 16 m under the bridge deck; a crouching / prone player in it is hidden like in the land patches (grassHide) */
export const riverGap = (z) => fbm(z * 0.034 + 11, 3.3, 582, 2) < 0.31;
export const inRiverGrass = (x, z) => Math.abs(x - riverX(z)) < 27 && Math.abs(z) < CMB.half - 20 && !riverGap(z) && Math.abs(z - BRIDGE.z) >= 8;
/* v622 NEW HILLS [x, z, height m, sigma m]: free sites found by scanning the map (searched so that no hand-placed building, tower or crop field sees more than ~3.5 m of extra relief; small cabins and shacks that stood on a hill are simply not built). The last one is a broad LOW MOUND under the south-west town: that corner was at sea level (-1.1 m: a swamp). */
export const HILLS = GOJRA ? [] : [[30, -50, 18, 28], [-60, -210, 18, 28], [-110, 130, 18, 28], [-190, 205, 6, 62]];
export function rawH(x, z) {
  if (GOJRA) { const r0 = Math.max(Math.abs(x), Math.abs(z)); return 3 + (fbm(x * 0.004, z * 0.004, 11, 2) - 0.5) * 0.5 + 55 * Math.pow(smooth(H - 40, H - 4, r0), 1.4); }   /* v633: Gojra is flat farmland round a town: level ground (+-0.25 m), the mountain ring only at the very edge so nobody walks off the map */
  let h = 6 + (fbm(x * 0.0055, z * 0.0055, 11, 4) - 0.5) * 28 + (fbm(x * 0.03, z * 0.03, 21, 3) - 0.5) * 3.2;
  h += 36 * Math.exp(-(((x - 170) ** 2 + (z + 150) ** 2) / (2 * 62 * 62)));   // the military hill (north east)
  h += 13 * Math.exp(-(((x + 190) ** 2 + (z + 170) ** 2) / (2 * 45 * 45)));   // a knoll in the north west
  for (let i = 0; i < HILLS.length; i++) { const q = HILLS[i]; h += q[2] * Math.exp(-(((x - q[0]) ** 2 + (z - q[1]) ** 2) / (2 * q[3] * q[3]))); }   // v622: the new hills (and the broad low mound the south-west town stands on)
  const d = Math.abs(x - riverX(z)), k = smooth(26, 6, d); h = h * (1 - k) + (-2.9) * k;   // the river valley: deep enough to swim
  const r = Math.max(Math.abs(x), Math.abs(z)); h += 55 * Math.pow(smooth(H - 55, H - 6, r), 1.4);   // the mountains round the edge
  return h;
}
const PADS = [];   // flat building sites {x0,z0,x1,z1,y}: the ground is levelled under every building and blended into the hillside over 9 m
let BR = null;   // v306: set once BRIDGE exists
// v306: a gentle EMBANKMENT (about 7 degrees) leads up to each end of the bridge: the low east end used to drop 4 m in 9 m and the jeep ploughed its nose into the slope
function embank(x, z, h) {
  const B = BR; if (!B) return h; const dz = Math.abs(z - B.z); if (dz > 14 || x < B.xb - 60 || x > B.xa + 60) return h;
  const s = x > B.c ? x - (B.xa + 6) : (B.xb - 4) - x; if (s < 0) return h;
  const ramp = B.y - 0.12 * s; if (ramp <= h) return h;
  for (const q of PADS) if (x >= q.x0 && x <= q.x1 && z >= q.z0 && z <= q.z1) return h;   // v368: a flat building site is never raised by the bridge embankment (the shop beside the bridge had the ground 0.75 m up inside its walls)
  return h + (ramp - h) * (1 - smooth(6, 14, dz)); }
let FLATH = null;   // v688: the TRAINING HALL stands on a perfectly flat floor: while it is set, the whole map is flat at this height
export const setFlat = (h) => { FLATH = h; GH = null; };   /* v847: the remembered ground corners (nodeH, what the player WALKS on) are thrown away when the flat training floor is switched on or off: before, the player walked on the real hill (up to 0.5 m off) under the flat visible floor of the hall */
export const isFlat = () => FLATH !== null;   // v698: the training hall is on (the village pond is not there)
export function cmbH(x, z) { return FLATH !== null ? FLATH : embank(x, z, cmbH0(x, z)); }
// v355 ROAD BED: a road is cut / filled so that its cross-section is LEVEL (the hillside used to slope across it: one edge sank into the ground and the other floated) and its grade follows the smoothed hill along the centre line; it blends into the hillside over 6 m
let BEDS = null, BGRID = null; const BGC = 16, NOBED = [];
function bedSegs() {
  let RD; try { RD = ROADS; } catch (e) { return null; }   // (the module is still being built)
  const spl = (pts) => { if (pts.length < 3) return pts; const out = []; for (let i = 0; i + 1 < pts.length; i++) { const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)]; for (let t = 0; t < 1; t += 0.125) { const t2 = t * t, t3 = t2 * t, f = (a, b, c, d) => 0.5 * ((2 * b) + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3); out.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]); } } out.push(pts[pts.length - 1]); return out; };   // the same Catmull-Rom curve the road is DRAWN with
  const segs = [];
  for (const r of RD) {
    const sp = spl(r.pts), pts = []; for (let i = 0; i + 1 < sp.length; i++) { const [ax, az] = sp[i], [bx, bz] = sp[i + 1], n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / 3)); for (let k = 0; k < n; k++) pts.push([ax + (bx - ax) * k / n, az + (bz - az) * k / n]); } pts.push(sp[sp.length - 1]);
    const h0 = pts.map((q) => rawH(q[0], q[1])), h = h0.map((_, i) => { let t = 0, n = 0; for (let k = -4; k <= 4; k++) { const j = i + k; if (j >= 0 && j < h0.length) { t += h0[j]; n++; } } return t / n; });   // smoothed along the road (about 24 m)
    for (let i = 0; i + 1 < pts.length; i++) segs.push([pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], r.w, h[i], h[i + 1]]);
  }
  return segs;
}
function roadBed(x, z, h) {
  if (!BEDS) { BEDS = bedSegs(); if (!BEDS) return h; }
  if (BR && Math.abs(z - BR.z) < 16 && x > BR.xb - 62 && x < BR.xa + 62) return h;   // the bridge and its embankments keep their own heights
  let bd = 1e9, bh = 0, bw = 0;
  if (!BGRID) { BGRID = new Map(); for (let i = 0; i < BEDS.length; i++) { const [ax, az, bx, bz, w] = BEDS[i], m = w + 7, c0 = Math.floor((Math.min(ax, bx) - m) / BGC), c1 = Math.floor((Math.max(ax, bx) + m) / BGC), r0 = Math.floor((Math.min(az, bz) - m) / BGC), r1 = Math.floor((Math.max(az, bz) + m) / BGC); for (let cx = c0; cx <= c1; cx++) for (let cz = r0; cz <= r1; cz++) { const k = (cx + 4096) * 8192 + (cz + 4096); let a = BGRID.get(k); if (!a) BGRID.set(k, a = []); a.push(i); } } }   /* v472: a spatial grid: the ground height asked for ~millions of times (map, minimap, bots) scanned ALL road pieces each time (33 s of a 76 s start on a laptop = minutes on a phone); now only the few pieces near the point are looked at (same result, same order) */
  const cl = BGRID.get((Math.floor(x / BGC) + 4096) * 8192 + (Math.floor(z / BGC) + 4096)) || NOBED;   /* v620: indexed loops, no array destructuring and no for-of (each one made a throw-away iterator / array: this is called millions of times and the garbage collector froze the game for a moment about once a second) */
  for (let q = 0; q < cl.length; q++) {
    const sg = BEDS[cl[q]], ax = sg[0], az = sg[1], bx = sg[2], bz = sg[3], w = sg[4], ha = sg[5], hb = sg[6];
    if (x < Math.min(ax, bx) - w - 7 || x > Math.max(ax, bx) + w + 7 || z < Math.min(az, bz) - w - 7 || z > Math.max(az, bz) + w + 7) continue;
    const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz, t = l2 ? Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2)) : 0, d = Math.hypot(x - (ax + t * dx), z - (az + t * dz));
    if (d < bd) { bd = d; bh = ha + (hb - ha) * t; bw = w; }
  }
  if (bd > bw / 2 + 6.2) return h;
  const k = smooth(bw / 2 + 0.6, bw / 2 + 6, bd); return bh * (1 - k) + h * k;
}
function cmbH0(x, z) { return cmbH00(x, z) - pondDrop(x, z); }   /* v698: the village POND is dug into the (levelled) village ground AFTER the building pads, so the bowl is the same everywhere (village.js pondDrop; 0 outside it and on every other map) */
function cmbH00(x, z) {
  const raw = roadBed(x, z, rawH(x, z)); let ws = 0, wy = 0, wm = 0;
  for (let pi = 0; pi < PADS.length; pi++) { const p = PADS[pi];   // v620: indexed (no throw-away iterator)
    if (x < p.x0 - 9 || x > p.x1 + 9 || z < p.z0 - 9 || z > p.z1 + 9) continue;
    const d = Math.hypot(Math.max(p.x0 - x, 0, x - p.x1), Math.max(p.z0 - z, 0, z - p.z1)); if (d >= 9) continue;
    if (d === 0) return p.y;   // inside a building site: exactly level
    const w = 1 - smooth(0, 9, d); ws += w; wy += w * p.y; if (w > wm) wm = w;
  }
  return ws > 0 ? raw + (wy / ws - raw) * wm : raw;   // near several sites: blend towards their average level
}

// v275: the ground you WALK on is the very triangle mesh that is DRAWN (same grid, same diagonal), so you can never sink into a lump of the terrain or float over a dip
let MSTEP = 3, GHS = 0, GHK = -1, GH = null, GHN = 0; export function setMeshStep(st) { MSTEP = st; }
// v477: the ground height at the mesh corners is remembered (same numbers as cmbH, computed once): the map build, the minimap and every step you walk used to recompute the same 4 corners again and again
export function nodeH(i, j) {
  const half = H + 26, key = PADS.length + (BR ? 1e6 : 0);
  if (GH === null || GHS !== MSTEP || GHK !== key) { GHS = MSTEP; GHK = key; GHN = Math.round(2 * half / MSTEP) + 2; GH = new Float64Array(GHN * GHN).fill(NaN); }
  if (i < 0 || j < 0 || i >= GHN || j >= GHN) return cmbH(-half + i * MSTEP, -half + j * MSTEP);
  const k = j * GHN + i; let v = GH[k]; if (v !== v) v = GH[k] = cmbH(-half + i * MSTEP, -half + j * MSTEP); return v;
}
export function cmbG(x, z) {
  const half = H + 26, s = MSTEP; if (x < -half || z < -half || x >= half - s || z >= half - s) return cmbH(x, z);
  const i = Math.floor((x + half) / s), j = Math.floor((z + half) / s), x0 = -half + i * s, z0 = -half + j * s, u = (x - x0) / s, v = (z - z0) / s;
  const a = nodeH(i, j), b = nodeH(i + 1, j), d = nodeH(i, j + 1);
  if (u + v <= 1) return a + (b - a) * u + (d - a) * v;
  const e = nodeH(i + 1, j + 1);
  return e + (b - e) * (1 - v) + (d - e) * (1 - u);
}

// ---------------------------------------------------------------- buildings
const SL = 0.3, BASE = -1.2, TH = 0.4;   /* v368: walls reach 1.2 m below the floor (was 0.6): on a slope the ground beside a wall can sit lower than the floor, and a floating house showed daylight under it */   // floor slab thickness, how far walls reach below the floor, wall thickness
const WALLS = ['#e6d9bd', '#d8c7a0', '#cfd8d4', '#e0b9a2', '#d9d3c4', '#c9b79a', '#bfcfd6', '#e8d9a8'];
const ROOFS = ['#9b4b36', '#7a3f2e', '#5d5f66', '#8c5a3a', '#6b4a3a'];
const KIND = {
  house: { fh: 3.0, win: { ww: 1.4, y0: 0.95, y1: 2.2, gap: 4.2 }, fur: 'home', roof: 'gable' },
  shop: { fh: 3.4, win: { ww: 3.0, y0: 0.8, y1: 2.5, gap: 5.2 }, fur: 'shop', roof: 'flat' },
  apart: { fh: 3.1, fl: 2, win: { ww: 1.4, y0: 0.95, y1: 2.2, gap: 3.8 }, fur: 'home', roof: 'flat' },
  school: { fh: 3.4, fl: 2, win: { ww: 1.8, y0: 0.95, y1: 2.4, gap: 4.6 }, fur: 'school', roof: 'flat' },
  church: { fh: 6.5, win: { ww: 1.0, y0: 2.4, y1: 5.0, gap: 4.4 }, fur: 'church', roof: 'gable' },
  barn: { fh: 6.2, win: { ww: 1.0, y0: 3.6, y1: 4.6, gap: 6 }, fur: 'barn', roof: 'gable' },
  warehouse: { fh: 7, win: { ww: 2.4, y0: 4.6, y1: 6.0, gap: 6.2 }, fur: 'ware', roof: 'lowgable' },
  hangar: { fh: 9, win: { ww: 2.4, y0: 6.0, y1: 7.6, gap: 7 }, fur: 'ware', roof: 'lowgable' },
  barracks: { fh: 3.2, win: { ww: 1.2, y0: 1.0, y1: 2.2, gap: 3.6 }, fur: 'barracks', roof: 'gable' },
  shack: { fh: 2.6, win: { ww: 1.0, y0: 1.0, y1: 2.0, gap: 4 }, fur: 'shack', roof: 'pent' },
  cabin: { fh: 2.9, win: { ww: 1.1, y0: 1.0, y1: 2.1, gap: 3.8 }, fur: 'shack', roof: 'gable' },
  clinic: { fh: 3.4, fl: 2, win: { ww: 1.8, y0: 0.95, y1: 2.1, gap: 4.4, csS: [-8.5, -4.9, 4.9, 8.5] }, fur: 'clinic', roof: 'flat' },
  ghar: { fh: 3.4, fl: 2, win: { ww: 1.6, y0: 0.95, y1: 2.1, gap: 4.6 }, fur: 'ghar', roof: 'flat' },
  kiosk: { fh: 3.0, win: { ww: 2.2, y0: 0.9, y1: 2.3, gap: 3 }, fur: 'shop', roof: 'flat' },
  /* v622 THE NEW TOWN BUILDINGS: all two storeys with the user's modern_stairs02 U-stair in the NW corner (the same tested stair as the apartments, so the sim, the bots and the loot all work), a flat roof you can climb onto, and BIG windows on both floors */
  flat2: { fh: 3.2, fl: 2, win: { ww: 2.2, y0: 0.8, y1: 2.5, gap: 4.4 }, fur: 'home', roof: 'flat' },
  mall2: { fh: 3.5, fl: 2, win: { ww: 3.4, y0: 0.5, y1: 2.8, gap: 5.6 }, fur: 'shop', roof: 'flat' },
  office2: { fh: 3.4, fl: 2, win: { ww: 2.8, y0: 0.7, y1: 2.7, gap: 4.8 }, fur: 'school', roof: 'flat' },
  duplex2: { fh: 3.1, fl: 2, win: { ww: 2.0, y0: 0.8, y1: 2.4, gap: 4.2 }, fur: 'home', roof: 'flat' },
  /* v633 GOJRA: a three-storey block of flats (the same tested U-stair goes up all three floors) and the mosque (one tall hall) */
  flat3: { fh: 3.1, fl: 3, win: { ww: 2.0, y0: 0.8, y1: 2.4, gap: 4.2 }, fur: 'home', roof: 'flat' },
  mosque: { fh: 6.4, win: { ww: 1.4, y0: 2.0, y1: 5.2, gap: 4.6 }, fur: null, roof: 'flat' },
  /* v643 PUBG-STYLE HOUSE (the Gojra street block): two storeys with the same tested U-stair, a pitched clay-tile roof (walkable solid bands, you slide off), barred windows (drawn in pubgblock.js) */
  pub2: { fh: 3.1, fl: 2, win: { ww: 1.5, y0: 0.9, y1: 2.3, gap: 3.8 }, fur: 'home', roof: 'gable' },
  /* v650 CINEMA ROAD: more PUBG-style home designs. pubf = flat-roof two-storey house (parapet, chajja shades, roof terrace or water tank), pubf3 = three-storey block, pubh = HIP (pyramid) tile roof */
  pubf: { fh: 3.1, fl: 2, win: { ww: 1.7, y0: 0.9, y1: 2.3, gap: 3.9 }, fur: 'home', roof: 'flat' },
  pubf3: { fh: 3.1, fl: 3, win: { ww: 1.6, y0: 0.9, y1: 2.3, gap: 3.8 }, fur: 'home', roof: 'flat' },
  pubh: { fh: 3.1, fl: 2, win: { ww: 1.5, y0: 0.9, y1: 2.3, gap: 3.8 }, fur: 'home', roof: 'hip' },
  /* v668 STONE ROOMS (Gojra): the plain houses of the town are one-storey STONE rooms in the PUBG style: stoneh = clay-tile pitched roof, stonef = flat roof with props on it */
  stoneh: { fh: 3.0, win: { ww: 1.3, y0: 1.0, y1: 2.2, gap: 4.0 }, fur: 'home', roof: 'gable' },
  stonef: { fh: 3.0, win: { ww: 1.3, y0: 1.0, y1: 2.2, gap: 4.0 }, fur: 'home', roof: 'flat' },
};
const SIDES = { N: [true, -1], S: [true, 1], W: [false, -1], E: [false, 1] };
const OPP = { N: 'S', S: 'N', W: 'E', E: 'W' };

// one building: wall solids (with door and window openings), floors + a staircase for two storeys, a roof slab.  Everything map-local; y is absolute.
function buildSolids(o) {
  const nfl = o.fl || 1, fh = o.fh, top = nfl * fh + (nfl - 1) * SL, fy = o.fy, out = [], hx = o.w / 2, hz = o.d / 2, openings = [];
  const wall = (x0, z0, x1, z1, y0, y1, k = 'wall') => out.push({ x0: o.x + x0, z0: o.z + z0, x1: o.x + x1, z1: o.z + z1, y0: fy + y0, y1: fy + y1, k });
  let W = o.win || {};
  if (o.wide && W.ww && !o.civic) W = { ...W, ww: 2.6, y0: 0.2, y1: Math.min(fh - 0.45, 2.5), gap: Math.max(W.gap, 5.6) };   /* v669 WIDE GLASS WINDOWS: a 2.6 m window with a 0.2 m sill (0.55 m upstairs): shoot the glass out, then walk or jump through */
  /* v343 STAIRS (building-code numbers: flight flush against its wall, a banister on every OPEN side, a guard round the opening in the floor above). 'rail' solids are body-only blockers (bullets / camera ignore them). o.flights / o.guards tell battlemap.js what to draw. */
  const RT = 0.08, RH = 1.2, GH = 1.1; o.flights = []; o.guards = [];
  const flightRail = (ax, a0, tr, n, dir, l0, sw, yb, stp, flushLo, flushHi) => {   // steps run along ax from a0 (dir > 0: step i = a0 + i*tr, dir < 0: a0 - (i+1)*tr), lane l0..l0+sw, tread i top = yb + (i+1)*stp
    const sd = [!flushLo, !flushHi], op = Math.min(n - 1, Math.ceil(1.0 / tr)); o.flights.push({ ax, a0, tr, n, dir, l0, sw, yb, stp, sd, op });   /* v374: the top ~1 m of every flight has NO side banister (you step off the flight sideways onto the floor: the rail used to run to the last tread and trapped you in the doorway) */
    for (let i = 0; i < n - op; i++) { const pa = dir > 0 ? a0 + i * tr : a0 - (i + 1) * tr, yt = yb + (i + 1) * stp;
      for (let s = 0; s < 2; s++) { if (!sd[s]) continue; const la = s ? l0 + sw - RT : l0; if (ax === 'x') wall(pa, la, pa + tr, la + RT, yt - stp - 0.05, yt + RH, 'rail'); else wall(la, pa, la + RT, pa + tr, yt - stp - 0.05, yt + RH, 'rail'); const q = out[out.length - 1]; q.vault = 1; q.drop = 1; } }   // v347: JUMP vaults over a banister (the landing is the floor beside / below the flight: a high drop hurts)
  };
  const guard = (x0, z0, x1, z1, y) => { wall(x0, z0, x1, z1, y, y + GH, 'rail'); out[out.length - 1].vault = 1; out[out.length - 1].drop = 1; o.guards.push({ x0, z0, x1, z1, y }); };
  const holeGuard = (h, ax, dir, flushLo, flushHi, y, tr = 0.5) => {   // the opening in the floor: guarded at the low end (the foot of the flight, a 3 m drop) and along every side that is not a wall; v374: the side guards stop ~1 m short of the arrival end (open top, same length as flightRail's op)
    const op = Math.ceil(1.0 / tr) * tr;
    if (ax === 'x') { const xa = dir < 0 ? h.x0 + op : h.x0 - RT, xb = dir > 0 ? h.x1 - op : h.x1 + RT; if (dir > 0) guard(h.x0 - RT, h.z0, h.x0, h.z1, y); else guard(h.x1, h.z0, h.x1 + RT, h.z1, y); if (!flushLo) guard(xa, h.z0 - RT, xb, h.z0, y); if (!flushHi) guard(xa, h.z1, xb, h.z1 + RT, y); }
    else { const za = dir < 0 ? h.z0 + op : h.z0 - RT, zb = dir > 0 ? h.z1 - op : h.z1 + RT; if (dir > 0) guard(h.x0, h.z0 - RT, h.x1, h.z0, y); else guard(h.x0, h.z1, h.x1, h.z1 + RT, y); if (!flushLo) guard(h.x0 - RT, za, h.x0, zb, y); if (!flushHi) guard(h.x1, za, h.x1 + RT, zb, y); }
  };
  for (const s of ['N', 'S', 'W', 'E']) {
    const [alongX, sg] = SIDES[s], len = alongX ? o.w : o.d, fixed = sg * (alongX ? hz : hx), cols = [];
    for (const d of (o.doors || []).filter((q) => q.s === s)) { const hw = (d.w || 3.4) / 2, h = d.h || 2.5; cols.push({ c: d.o, hw, holes: [[0, h]] }); openings.push({ s, c: d.o, hw, y0: 0, y1: h, k: 'door' }); }
    for (const d of (o.udoors || []).filter((q) => q.s === s)) { const hw = (d.w || 2.2) / 2, h = d.h || 2.4, y0 = (d.f || 1) * (fh + SL); cols.push({ c: d.o, hw, holes: [[y0, y0 + h]] }); openings.push({ s, c: d.o, hw, y0, y1: y0 + h, k: 'door' }); }   /* v633: an upper-floor door (onto a balcony) */
    if (W.ww && !(o.noWin || []).includes(s)) {
      const cs = s === 'S' && W.csS, n = cs ? cs.length : Math.floor((len - 3.2) / W.gap) + 1;
      for (let i = 0; i < n; i++) {
        const c = cs ? cs[i] : -(n - 1) * W.gap / 2 + i * W.gap; if (cols.some((q) => Math.abs(q.c - c) < q.hw + W.ww / 2 + 0.7)) continue;
        const holes = []; for (let f = 0; f < nfl; f++) holes.push([f * (fh + SL) + ((o.wide || o.upG) && f > 0 ? 0.55 : W.y0), f * (fh + SL) + W.y1, f]);   /* v729: o.upG (30% of the town's two / three-storey houses): the 2nd and 3rd floor windows are GLASS ONLY like the wide ones (no iron bars, 0.55 m sill): shoot the pane out and the window is an open hole to jump / jetpack through */
        cols.push({ c, hw: W.ww / 2, holes }); for (const [a, b, f] of holes) openings.push({ s, c, hw: W.ww / 2, y0: a, y1: b, k: 'win', ...(o.wide || (o.upG && f > 0) ? { wide: 1 } : {}) });
      }
    }
    cols.sort((a, b) => a.c - b.c);
    const seg = (p, q, y0, y1) => { if (q - p < 0.04 || y1 - y0 < 0.04) return; if (alongX) wall(p, fixed - TH / 2, q, fixed + TH / 2, y0, y1); else wall(fixed - TH / 2, p, fixed + TH / 2, q, y0, y1); };
    /* v682: cut the wall at EVERY opening edge and, between two edges, leave out the holes of all openings that cover it, so a ground door and an upstairs door may sit above each other (the garage door's lintel wall used to close the new balcony door) */
    const lo = -len / 2 - (alongX ? TH / 2 : 0), hi = len / 2 + (alongX ? TH / 2 : 0), pts = [lo, hi];
    for (const c of cols) for (const e of [c.c - c.hw, c.c + c.hw]) if (e > lo && e < hi) pts.push(e);
    pts.sort((p, q) => p - q);
    for (let i = 0; i + 1 < pts.length; i++) {
      const p = pts[i], q = pts[i + 1], mid = (p + q) / 2, hs = []; for (const c of cols) if (mid > c.c - c.hw && mid < c.c + c.hw) hs.push(...c.holes);
      hs.sort((m, n) => m[0] - n[0]); let y = BASE; for (const [h0, h1] of hs) { seg(p, q, y, h0); y = Math.max(y, h1); }
      seg(p, q, y, top);
    }
  }
  for (const bc of (o.balc || [])) {   /* v633 BALCONIES / GALLERIES: a concrete slab sticking out of the wall at floor f with a 1.1 m guard rail on its three outer sides (jump over it to drop to the street, shoot down on the road from behind it) and, for a gallery, posts down to the ground. The door onto it is o.udoors. */
    const [aX, sg] = SIDES[bc.s], dp = bc.dp || 1.6, fl = bc.f || 1, y1 = fl * (fh + SL), y0 = y1 - SL, h2 = bc.w / 2, fx = sg * (aX ? hz : hx), face = sg > 0 ? fx + TH / 2 : fx - TH / 2;
    const n0 = sg > 0 ? fx - TH / 2 : face - dp, n1 = sg > 0 ? face + dp : fx + TH / 2, edge = sg > 0 ? n1 : n0;
    const sl = (a0, a1, b0, b1, ya, yb, k) => { if (aX) wall(a0, b0, a1, b1, ya, yb, k); else wall(b0, a0, b1, a1, ya, yb, k); };
    const gd = (a0, a1, b0, b1) => { if (aX) guard(a0, b0, a1, b1, y1); else guard(b0, a0, b1, a1, y1); };
    sl(bc.c - h2, bc.c + h2, n0, n1, y0, y1, 'roof');
    gd(bc.c - h2, bc.c + h2, sg > 0 ? edge - RT : edge, sg > 0 ? edge : edge + RT);
    gd(bc.c - h2, bc.c - h2 + RT, Math.min(face, edge), Math.max(face, edge)); gd(bc.c + h2 - RT, bc.c + h2, Math.min(face, edge), Math.max(face, edge));
    if (bc.posts) { const np = Math.max(2, Math.round(bc.w / 3.6) + 1); for (let i = 0; i < np; i++) { const pa = bc.c - h2 + 0.2 + (bc.w - 0.4) * i / (np - 1); sl(pa - 0.15, pa + 0.15, sg > 0 ? edge - 0.35 : edge + 0.05, sg > 0 ? edge - 0.05 : edge + 0.35, 0, y0, 'wall'); } }
  }
  if (o.part) {   // an inner wall with a doorway on the ground floor
    const p = o.part, len = p.ax === 'x' ? o.w : o.d, dw = 3.4; let a = -len / 2 + TH / 2;
    const seg = (s, e, y0, y1) => { if (e - s < 0.05) return; if (p.ax === 'x') wall(s, p.pos - TH / 2, e, p.pos + TH / 2, y0, y1); else wall(p.pos - TH / 2, s, p.pos + TH / 2, e, y0, y1); };
    seg(a, p.gap - dw / 2, 0, fh); seg(p.gap - dw / 2, p.gap + dw / 2, 2.5, fh); seg(p.gap + dw / 2, len / 2 - TH / 2, 0, fh);
    o.partDoor = { ax: p.ax, pos: p.pos, gap: p.gap, w: dw };
  }
  let hole = null, hole2 = null;
  let zf = null;   /* v324: a REAL staircase (IRC/building-code numbers: riser <= 19 cm, tread 28 cm, 1.1 m wide, 1.2 m landings, 2 m headroom): a stacked U-shaped (switchback) stair in the north-west corner. Flight a climbs from the ground to a half landing, flight b turns back and arrives on floor 2; above it the same two flights go on from floor 2 to the roof. */
  if ((nfl > 1 || o.roofAcc) && !o.stair2 && !o.roofStair && !o.stairAlong) { const R0 = fh + SL; if (o.d >= 8 && o.w >= 8 && R0 < 6) zf = { R: R0 }; }
  if ((nfl > 1 || o.roofAcc) && zf) {   /* v326: the user's own stair model (public/models/props/stairs.glb, 'modern_stairs02': a U-turn stair with floating treads and cable rails, 3.3 m per storey) in the NW corner of every ordinary 2-storey building. The collision below follows its treads exactly (original-model numbers: 8 treads per flight, pitch 0.217, riser 0.186, tread top 0.17 + 0.186 i, landing top 1.66, lane A x -0.58..0.58, lane B x -1.79..-0.63, flights run along the model's x and the whole thing is turned 90 degrees so the flights run north-south: lane A (east) climbs north from the south end, the landing is at the north wall, lane B (west, against the west wall) comes back south and arrives on the next floor next to where the next flight starts). Heights are stretched by R / 3.32. */
    const R = zf.R, NF = o.roof === 'gable' || o.roof === 'hip' ? nfl - 1 : nfl, sy = R / 3.32, GX = 1.274, GZ = -0.6068, PT = 0.2171, RS = 0.1857, WK = 1.4, E = 1.19 * WK;   /* v353: the U-stair is 1.4 x WIDER across (lanes 1.62 m instead of 1.16 m: two people can pass, it no longer feels like a ladder) */
    const cxB = -hx + TH / 2 + 0.05 + E, czB = -hz + TH / 2 + 0.05 + 1.528, xW = cxB - E, xE = cxB + E, zN = czB - 1.528, zS = czB + 1.514;
    const Q = (zo0, zo1, xo0, xo1, y0, y1, k) => { wall(cxB + (zo0 - GZ) * WK, czB - (xo1 - GX), cxB + (zo1 - GZ) * WK, czB - (xo0 - GX), y0, y1, k); const q = out[out.length - 1]; if (k === 'step') { q.fine = 1; q.nd = 1; } };   // a box given in the ORIGINAL model frame (z across, x along the flight)
    for (let f = 0; f < NF; f++) {   /* v647: a house with a PITCHED roof has no roof terrace: its stair stops at the upper floor (the second flight used to climb into the roof: you walked up it and could not go on, or fell out of the house) */
      const base = f * R, low = f === 0 ? -0.1 : base;
      for (let i = 0; i < 8; i++) {   // lane A: climbs from the south end to the landing
        const x0 = -0.24 + PT * i, x1 = i === 7 ? 1.56 : x0 + PT, top = base + (0.17 + RS * i) * sy; Q(-0.58, 0.58, x0, x1, top - 0.15, top, 'step');
        const xb0 = 1.28 - PT * i, xb1 = i === 0 ? 1.56 : xb0 + PT, tb = base + (1.80 + RS * i) * sy; Q(-1.79, -0.63, xb0 - (i === 7 ? 0 : 0), i === 7 ? xb0 + PT : xb1, tb - (f === 0 && tb < 2.4 * sy ? tb - low : 0.15), tb, 'step');   // lane B: back from the landing (on the ground floor the low treads are solid down to the floor: nobody walks under them with his head in the tread)
      }
      Q(-1.8, 0.58, 1.56, 2.8, f === 0 ? low : base + 1.66 * sy - 0.2, base + 1.66 * sy, 'step');   // the landing (ground floor: solid down to the floor)
      const rl = f === 0 ? -0.1 : base;   // cable rails: solid for the player's body (k 'rail': not drawn, the camera ignores them), the full storey high so nobody steps off a high tread
      wall(cxB + E - 0.053, zN, cxB + E + 0.047, zS, rl, base + R, 'wall'); wall(cxB - 0.048, czB - 0.28, cxB + 0.052, zS, rl, base + R, 'wall');   /* v783: the east side of the up-lane and the middle between the lanes are SOLID plastered walls (they were see-through rails: from the upper floor you looked down the stair and saw / shot the bots below through them). Same footprint as the rails, so the body, the bots' stair path and the steps do not change; now they also block sight and bullets and are drawn */
    }
    for (let f = 1; f < nfl; f++) {   // floor f: a slab with the stair opening in it
      const yb = f * R - SL, yt = f * R, X0 = -hx, X1 = hx, Z0 = -hz, Z1 = hz;
      wall(X0, Z0, X1, zN, yb, yt, 'floor'); wall(X0, zN, xW, zS, yb, yt, 'floor'); wall(xE, zN, X1, zS, yb, yt, 'floor'); wall(X0, zS, X1, Z1, yb, yt, 'floor'); for (let q = 1; q <= 4; q++) out[out.length - q].fine = 1;   // the slab edge sits one tread after the last stair tread: its 0.4 m rise must not count as a wall for the body
    }
    wall(cxB + E - 0.053, zN, cxB + E + 0.047, zS, NF * R, NF * R + 1.0, 'rail'); wall(cxB - 0.048, czB - 0.28, cxB + 0.052, zS, NF * R, NF * R + 1.0, 'rail'); wall(cxB, zS - 0.05, xE + 0.05, zS + 0.05, NF * R, NF * R + 1.0, 'rail');   // roof: rails round lane A (the roof opening) - lane B is where you step out
    hole = { x0: xW, x1: xE, z0: zN, z1: zS }; if (NF === nfl) o.roofZ = { ...hole }; o.stairRect = { x0: xW, x1: xE, z0: zN, z1: zS + 1.2 }; o.stairRect2 = null;
    o.stairModel = { cx: cxB, cz: czB, sy, n: NF, R, wk: WK };
    o.stairs = { ax: 'U', x0: cxB + 0.027 * WK, xb0: cxB - 1.183 * WK, cw: 1.16 * WK, rise: R, zN, zS0: czB - 1.0, zE: zS + 0.2, sw: 1.16 * WK };
  } else if (nfl > 1) {   // the staircase (runs along x against the north wall) and the upper floor with a hole over it
    const st = { ...(o.stair || { x0: -hx + 1.6, z0: -hz + TH / 2 + 0.45, dir: 1 }) }, rise = fh + SL, n = Math.ceil(rise / 0.27), step = rise / n, tread = 0.5, sw = 2.0, flN = st.z0 < 0; st.z0 = flN ? -hz + TH / 2 : hz - TH / 2 - sw;   /* v343: the flight sits FLUSH against its wall (no gap to fall into); the open side gets a banister */
    if (GOJRA && o.fy - cmbH(o.x + (st.dir > 0 ? st.x0 - 0.25 : st.x0 + 0.25), o.z + st.z0 + sw / 2) > 0.06) { const xp = st.dir > 0 ? st.x0 - tread : st.x0; wall(xp, st.z0, xp + tread, st.z0 + sw, -0.1, 0.14, 'step'); }   /* v650: the ground can lie 0.1 m lower than the floor level at the foot of the flight (fy is rounded from the centre): a 0.14 m pre-step so the first tread is never higher than a body can step */
    for (let i = 0; i < n; i++) { const xa = st.dir > 0 ? st.x0 + i * tread : st.x0 - (i + 1) * tread; wall(xa, st.z0, xa + tread, st.z0 + sw, -0.1, (i + 1) * step, 'step'); }
    flightRail('x', st.x0, tread, n, st.dir, st.z0, sw, 0, step, flN, !flN);
    const hx0 = st.dir > 0 ? st.x0 : st.x0 - (n - 1) * tread, hx1 = hx0 + (n - 1) * tread; hole = { x0: hx0, x1: hx1, z0: st.z0, z1: st.z0 + sw }; o.stairs = { ...st, n, tread, sw, rise, step }; o.stairRect = { ...hole };
    if (o.stair2) {   /* v264/v268: a SECOND staircase (the new door beside the garage). ax 'z' = a straight flight going away from the door (dir -1 rises towards -z), ax 'x' = along the wall */
      const t2 = { tr: 0.5, ...o.stair2 }, tr2 = t2.tr, n2 = Math.ceil(rise / 0.27);
      if (t2.ax === 'z') {
        for (let i = 0; i < n2; i++) { const za = t2.dir < 0 ? t2.z0 - (i + 1) * tr2 : t2.z0 + i * tr2; wall(t2.x0, za, t2.x0 + sw, za + tr2, -0.1, (i + 1) * (rise / n2), 'step'); }
        const gz0 = t2.dir < 0 ? t2.z0 - (n2 - 1) * tr2 : t2.z0; hole2 = { x0: t2.x0, x1: t2.x0 + sw, z0: gz0, z1: gz0 + (n2 - 1) * tr2 }; flightRail('z', t2.z0, tr2, n2, t2.dir, t2.x0, sw, 0, rise / n2, false, false); o.stairs2 = { ...t2, n: n2, tread: tr2, sw, rise, step: rise / n2 };
      } else {
        t2.z0 += 0.5;
        for (let i = 0; i < n2; i++) { const xa = t2.dir > 0 ? t2.x0 + i * tr2 : t2.x0 - (i + 1) * tr2; wall(xa, t2.z0, xa + tr2, t2.z0 + sw, -0.1, (i + 1) * (rise / n2), 'step'); }
        const gx0 = t2.dir > 0 ? t2.x0 : t2.x0 - (n2 - 1) * tr2; hole2 = { x0: gx0, x1: gx0 + (n2 - 1) * tr2, z0: t2.z0, z1: t2.z0 + sw }; flightRail('x', t2.x0, tr2, n2, t2.dir, t2.z0, sw, 0, rise / n2, false, false); o.stairs2 = { ...t2, n: n2, tread: tr2, sw, rise, step: rise / n2 };
      }
    }
    const holes = [hole].concat(hole2 ? [hole2] : []).sort((u, v) => u.z0 - v.z0);
    for (let f = 1; f < nfl; f++) {
      const yb = f * (fh + SL) - SL, yt = f * (fh + SL), X0 = -hx, X1 = hx, Z0 = -hz, Z1 = hz; let zc = Z0;
      for (const h of holes) { if (h.z0 - zc > 0.02) wall(X0, zc, X1, h.z0, yb, yt, 'floor'); wall(X0, h.z0, h.x0, h.z1, yb, yt, 'floor'); wall(h.x1, h.z0, X1, h.z1, yb, yt, 'floor'); zc = h.z1; }
      if (f === 1) { const st1 = o.stairs; holeGuard(hole, 'x', st1.dir, st1.z0 < 0, st1.z0 > 0, yt, st1.tread); if (hole2) { const t2 = o.stairs2; holeGuard(hole2, t2.ax === 'z' ? 'z' : 'x', t2.dir, false, false, yt, t2.tread); } }
      if (Z1 - zc > 0.02) wall(X0, zc, X1, Z1, yb, yt, 'floor');
    }
  }
  for (const q of (o.inner || [])) {   // inner partitions with doorways, per floor (hospital below, home above)
    const y0 = q.f * (fh + SL), run = (p, r, lo, hi) => { if (r - p < 0.04) return; if (q.ax === 'z') wall(q.pos - 0.15, p, q.pos + 0.15, r, lo, hi); else wall(p, q.pos - 0.15, r, q.pos + 0.15, lo, hi); };
    let cur = q.a; for (const [c, w] of (q.gaps || []).slice().sort((u, v) => u[0] - v[0])) { run(cur, c - w / 2, y0, y0 + fh); run(c - w / 2, c + w / 2, y0 + 2.5, y0 + fh); cur = c + w / 2; } run(cur, q.b, y0, y0 + fh);
  }
  if (o.roofStair) {   // a second flight up to the roof terrace; the roof slab has a hole over it and a parapet round the edge
    const st = { ...o.roofStair }, rise = fh + SL, n = Math.ceil(rise / 0.25), step = rise / n, tread = 0.3, sw = 2.0; st.z0 = -hz + TH / 2;   /* v343: the roof flight starts one landing (1.2 m) beyond the head of the first flight, in the same lane flush against the north wall (it used to start INSIDE the first flight's top steps: no landing, wrong joint) */
    for (let i = 0; i < n; i++) { const xa = st.x0 + i * tread; wall(xa, st.z0, xa + tread, st.z0 + sw, rise - 0.1, rise + (i + 1) * step, 'step'); }
    flightRail('x', st.x0, tread, n, 1, st.z0, sw, rise, step, true, false);
    const h0 = st.x0, h1 = st.x0 + (n - 1) * tread, X0 = -hx - 0.3, X1 = hx + 0.3, Z0 = -hz - 0.3, Z1 = hz + 0.3;
    wall(X0, Z0, X1, st.z0, top, top + SL, 'roof'); wall(X0, st.z0 + sw, X1, Z1, top, top + SL, 'roof'); wall(X0, st.z0, h0, st.z0 + sw, top, top + SL, 'roof'); wall(h1, st.z0, X1, st.z0 + sw, top, top + SL, 'roof');
    o.roofHole = { x0: h0, x1: h1, z0: st.z0, z1: st.z0 + sw }; holeGuard(o.roofHole, 'x', 1, true, false, top + SL, 0.3);
    for (const [a0, b0, c0, d0] of [[-hx, -hz, hx, -hz + 0.3], [-hx, hz - 0.3, hx, hz], [-hx, -hz, -hx + 0.3, hz], [hx - 0.3, -hz, hx, -2.2], [hx - 0.3, 2.2, hx, hz]]) { wall(a0, b0, c0, d0, top + SL, top + SL + 1.1, 'wall'); out[out.length - 1].vault = 1; out[out.length - 1].drop = 1; }   // v247: a 4.4 m gap in the east parapet = jump down from the roof (PUBG: roofs have edges you can drop over)
    if (o.tank) { const t = o.tank, R = top + SL, X0 = t.x - 1.4, X1 = hx - 0.3, Z0 = -hz + 0.3, Z1 = t.z + 1.4, w = 0.2, d0 = X0 + 0.5, d1 = X0 + 1.5;   /* v795: the water-tank house (same spot as the old tank, battlemap.js draws it with the same numbers): a walk-in room (door in the south wall, 1.0 m wide, 2.1 m high), a slab, and the cream tank house above (solid up to the ridge, 4.8 m) */
      wall(X0, Z0, X0 + w, Z1, R, R + 2.5, 'prop'); wall(X0, Z0, X1, Z0 + w, R, R + 2.5, 'prop'); wall(X1 - w, Z0, X1, Z1, R, R + 2.5, 'prop');
      wall(X0, Z1 - w, d0, Z1, R, R + 2.5, 'prop'); wall(d1, Z1 - w, X1, Z1, R, R + 2.5, 'prop'); wall(d0, Z1 - w, d1, Z1, R + 2.1, R + 2.5, 'prop');
      wall(X0 - 0.1, Z0, X1, Z1 + 0.1, R + 2.5, R + 4.8, 'prop'); }
    if (o.tank) { wall(-hx + 0.35, -1.65, -hx + 0.7, 8.65, top + SL, top + SL + 3.0, 'prop'); wall(-hx + 0.35, -1.65, -hx + 3.55, -1.35, top + SL, top + SL + 3.0, 'prop'); wall(-hx + 0.35, 8.35, -hx + 3.55, 8.65, top + SL, top + SL + 3.0, 'prop'); }   // v463: the porch's back and end walls (you can walk inside the porch)
  } else if (o.roofZ) {   // v317: roof terrace reached by the second straight flight: slab with a hole over it, a parapet with a 4.4 m jump-down gap in the east side
    const H = o.roofZ, X0 = -hx - 0.3, X1 = hx + 0.3, Z0 = -hz - 0.3, Z1 = hz + 0.3;
    wall(X0, Z0, X1, H.z0, top, top + SL, 'roof'); wall(X0, H.z1, X1, Z1, top, top + SL, 'roof'); wall(X0, H.z0, H.x0, H.z1, top, top + SL, 'roof'); wall(H.x1, H.z0, X1, H.z1, top, top + SL, 'roof'); if (o.stairModel) for (let q = 1; q <= 4; q++) out[out.length - q].fine = 1;
    o.roofHole = { x0: H.x0, x1: H.x1, z0: H.z0, z1: H.z1 }; wall(H.x1 - 0.05, H.z0, H.x1 + 0.05, H.z1, top + SL, top + SL + 1.0, 'wall');   // v324: railing round the stair opening on the roof
    for (const [a0, b0, c0, d0] of [[-hx, -hz, hx, -hz + 0.3], [-hx, hz - 0.3, hx, hz], [-hx, -hz, -hx + 0.3, hz], [hx - 0.3, -hz, hx, -2.2], [hx - 0.3, 2.2, hx, hz]]) { wall(a0, b0, c0, d0, top + SL, top + SL + 1.1, 'wall'); out[out.length - 1].vault = 1; out[out.length - 1].drop = 1; }
  } else
    { wall(-hx - 0.3, -hz - 0.3, hx + 0.3, hz + 0.3, top, top + SL, 'roof'); if (o.roof && o.roof !== 'flat') out[out.length - 1].slide = 1; }
  if (o.roof === 'gable' || o.roof === 'lowgable') {   // v358: the shingles are SOLID (PUBG): the pitched roof is a stack of thin sloped bands (every band is a step of <= 0.3 m that is walkable and slides you downhill), so nobody sinks into the roof, and shots / the camera cannot go through it
    const ax = o.w >= o.d, ov = o.roof === 'gable' ? 0.55 : 0.3, perp = (ax ? o.d : o.w) / 2 + ov, along = (ax ? o.w : o.d) / 2 + ov, rh = o.roof === 'gable' ? Math.min(o.w, o.d) * (o.kind === 'pub2' ? 0.26 : 0.33) : Math.min(o.w, o.d) * 0.12 + 0.6;
    const nb = Math.max(2, Math.ceil(rh / 0.3)), wb = perp / nb, y00 = top + SL;
    for (let i = 0; i < nb; i++) {
      const za = i * wb, zb = (i + 1) * wb, hgt = rh * (1 - (za + zb) / 2 / perp) - 0.06; if (hgt < 0.12) continue;
      for (const sg of i === 0 ? [0] : [-1, 1]) {
        const lo = sg < 0 ? -zb : sg > 0 ? za : -zb, hi = sg < 0 ? -za : zb;
        const q = ax ? { x0: o.x - along, x1: o.x + along, z0: o.z + lo, z1: o.z + hi } : { x0: o.x + lo, x1: o.x + hi, z0: o.z - along, z1: o.z + along };
        out.push({ ...q, y0: fy + y00, y1: fy + y00 + hgt, k: 'roof', slide: 1, sd: sg === 0 ? [0, 0] : ax ? [0, sg] : [sg, 0], shingle: 1 });
      }
    }
  }
  if (o.roof === 'hip') {   /* v650: a HIP (pyramid) tile roof: the same walkable stack of thin sloped bands as the gable, but every band is a RING (four strips) that shrinks towards the ridge, each strip sliding you off its own way */
    const ov = 0.55, hw = o.w / 2 + ov, hd = o.d / 2 + ov, per = Math.min(hw, hd), rh = Math.min(o.w, o.d) * 0.3, nb = Math.max(3, Math.ceil(rh / 0.3)), wb = per / nb, y00 = top + SL, X0 = o.x - hw, X1 = o.x + hw, Z0 = o.z - hd, Z1 = o.z + hd;
    for (let i = 0; i < nb; i++) {
      const hh = Math.max(rh * (i + 0.5) / nb - 0.06, 0.12), a0 = i * wb, a1 = (i + 1) * wb;
      const R = (x0, z0, x1, z1, sd) => { if (x1 - x0 > 0.02 && z1 - z0 > 0.02) out.push({ x0, x1, z0, z1, y0: fy + y00, y1: fy + y00 + hh, k: 'roof', slide: 1, sd, shingle: 1 }); };
      if (i === nb - 1) { R(X0 + a0, Z0 + a0, X1 - a0, Z1 - a0, [0, 0]); continue; }
      R(X0 + a0, Z0 + a0, X1 - a0, Z0 + a1, [0, -1]); R(X0 + a0, Z1 - a1, X1 - a0, Z1 - a0, [0, 1]); R(X0 + a0, Z0 + a1, X0 + a1, Z1 - a1, [-1, 0]); R(X1 - a1, Z0 + a1, X1 - a0, Z1 - a1, [1, 0]);
    }
  }   // v336: under a gable / pent roof this slab is only the CEILING plate: nobody can stand on it (he slides off, PUBG style)
  if (o.bay) wall(-o.bay, hz - 0.1, o.bay, hz + 0.2, top + SL, top + SL + 3.5, 'prop');   /* v466: invisible solid (it was drawn as a plain brick box that showed square corners behind the round arch; the arch plate is drawn in battlemap.js) */   // the tower bay over the front door stands on the roof
  o.openings = openings; o.top = top; o.hole = hole; o.hole2 = hole2 || null;
  return out;
}

// ---------------------------------------------------------------- the list of buildings
const BUILDINGS = [];
const BASE_Y = Math.round(rawH(170, -150) * 10) / 10;   // the whole military compound is one level plateau
const RB = seeded(4242);
// v255: the push (dx, dz, 1 m) that moves a w x d building away from the nearest road it overlaps, or null when it is clear
function roadClear(x, z, w, d) {
  let bd = 1e9, bq = null;
  for (const [ax, az, bx, bz, rw] of ROADSEGS) {
    const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz || 1;
    for (let t = 0; t <= 1.0001; t += 0.02) { const px = ax + dx * t, pz = az + dz * t, ex = Math.max(0, Math.abs(px - x) - w / 2), ez = Math.max(0, Math.abs(pz - z) - d / 2), dd = Math.hypot(ex, ez) - rw / 2 - 2.5; if (dd < bd) { bd = dd; bq = [x - px, z - pz]; } }
  }
  if (bd >= 0 || !bq) return null; const l = Math.hypot(bq[0], bq[1]) || 1; return [bq[0] / l * 1.5, bq[1] / l * 1.5];
}
const ROOF_ACC_KINDS = ['house', 'cabin', 'shop', 'warehouse', 'barracks', 'shack'];
let RA_N = 0;
function mk(kind, x, z, w, d, front, ov = {}) {
  if (ov.fy === undefined) { for (let k = 0; k < 30; k++) { const q = roadClear(x, z, w, d); if (!q) break; x += q[0]; z += q[1]; x = Math.round(x * 2) / 2; z = Math.round(z * 2) / 2; } }   /* v255: a road never runs through a room: a building that sits on a road is moved sideways until it is clear (rect to road centre line >= half road + 2.5 m) */
  const K = KIND[kind], rr = RB, fy = ov.fy !== undefined ? ov.fy : Math.round(rawH(x, z) * 10) / 10;
  const o = { kind, x, z, w, d, front, fy, fh: ov.fh || K.fh, fl: K.fl || 1, win: ov.win === null ? null : (ov.win || K.win), roof: K.roof, fur: K.fur, c: ov.c || WALLS[Math.floor(rr() * WALLS.length)], rc: ov.rc || ROOFS[Math.floor(rr() * ROOFS.length)], noWin: ov.noWin || [], wide: ov.wide, upG: ov.upG };
  if ((K.fl || 1) === 1 && !ov.stair && !ov.stair2 && !ov.roofStair && !ov.stairAlong && !ov.inner && !ov.tank && !ov.bay && ov.roofAcc !== null && w >= 8 && d >= 8 && o.fh + SL < 6 && ROOF_ACC_KINDS.includes(kind)) {   /* v493: about half of the ordinary one-storey buildings get the tested U-stair up to a flat roof terrace with a parapet: you can climb up and shoot from the roof (four of every five houses; shops and barracks always) */
    const always = kind === 'shop' || kind === 'barracks' || kind === 'warehouse' || kind === 'school' || kind === 'church';
    if (ov.roofAcc || always || (RA_N++ % 5 !== 4)) { o.roofAcc = true; o.roof = 'flat'; }
  }
  const alongX = front === 'N' || front === 'S', len = alongX ? w : d, big = kind === 'warehouse' || kind === 'hangar' || kind === 'barn';
  const dh = big ? 4.6 : 2.5, dwid = kind === 'hangar' ? 12 : big ? 5 : 3.4;
  o.doors = ov.doors || [{ s: front, o: big ? 0 : Math.round((rr() - 0.5) * len * 0.4 * 2) / 2, w: dwid, h: dh }];
  if (!ov.doors && !ov.noBack && len >= 8) o.doors.push({ s: OPP[front], o: big ? 0 : Math.round((rr() - 0.5) * (alongX ? w : d) * 0.4), w: big ? 3.4 : 3.4, h: 2.5 });
  if (!ov.doors && (big || kind === 'school') && (alongX ? d : w) >= 12) o.doors.push({ s: alongX ? 'W' : 'N', o: 0, w: 3.4, h: 2.5 });
  if ((kind === 'house' || kind === 'cabin' || kind === 'stoneh' || kind === 'stonef') && w >= 10 && ov.part !== null) o.part = { ax: 'z', pos: Math.round((rr() - 0.5) * w * 0.3), gap: Math.round((rr() - 0.5) * 3) };
  if (kind === 'apart' || kind === 'barracks' || kind === 'school') o.part = o.part || undefined;
  if (kind === 'barracks') o.part = { ax: 'z', pos: 0, gap: 0 };
  if (ov.stair) o.stair = ov.stair;
  if (((K.fl || 1) > 1 || o.roofAcc) && !ov.inner) {   /* v255: no door opens onto the foot of the staircase: a door on the stair wall slides to the free part of that wall (or goes when there is no room) */
    const nwU = !ov.stair2 && !ov.roofStair && !ov.stairAlong && d >= 8 && w >= 8 && ((K.fh || 3) + SL) < 6;   /* v324: the stairwell is the NW corner (2.4 m wide, 4 m deep): no N / W door on it */
    if (nwU) o.doors = o.doors.filter((q) => { const hw = (q.w || 3.4) / 2; if (q.s === 'N') { if (q.o - hw > -w / 2 + 4.3) return true; q.o = Math.round((-w / 2 + 4.4 + hw + 0.5) * 2) / 2; return q.o + hw < w / 2 - 1.6; } if (q.s === 'W') { if (q.o - hw > -d / 2 + 5.0) return true; q.o = Math.round((-d / 2 + 5.1 + hw) * 2) / 2; return q.o + hw < d / 2 - 1.2; } return true; });
    const S0 = nwU ? { x0: -w / 2 - 20, z0: 99 } : (o.stair || { x0: -w / 2 + 1.6, z0: -d / 2 }), sx0 = S0.x0 - 0.8, sx1 = S0.x0 + 7.4 + 0.8, sideS = S0.z0 < 0 ? 'N' : 'S', hx_ = w / 2, hz_ = d / 2;
    if (sideS === 'N' || sideS === 'S') o.doors = o.doors.filter((q) => { if (q.s !== sideS) return true; const hw = (q.w || 3.4) / 2; if (q.o + hw < sx0 || q.o - hw > sx1) return true;
      const fr0 = sx1 + hw + 0.2, fr1 = hx_ - 1.6 - hw, fl0 = -hx_ + 1.6 + hw, fl1 = sx0 - hw - 0.2;
      if (fr1 >= fr0) { q.o = Math.round((fr0 + fr1) / 2 * 2) / 2; return true; } if (fl1 >= fl0) { q.o = Math.round((fl0 + fl1) / 2 * 2) / 2; return true; }
      return q.s === front && o.doors.length < 2; });
  }
  if (o.part && o.part.ax === 'z') {   /* v258: the inner wall must never end at a door / window / the stairs of the outside wall: slide it to the nearest clean spot (or leave it out) */
    const bad = (pp) => { for (const q of o.doors) if ((q.s === 'N' || q.s === 'S') && Math.abs(pp - q.o) < (q.w || 3.4) / 2 + 1.0) return true;
      if (o.win && o.win.ww) for (const sd of ['N', 'S']) { if ((o.noWin || []).includes(sd)) continue; const cs2 = sd === 'S' && o.win.csS, n2 = cs2 ? cs2.length : Math.floor((w - 3.2) / o.win.gap) + 1; for (let i = 0; i < n2; i++) { const c = cs2 ? cs2[i] : -(n2 - 1) * o.win.gap / 2 + i * o.win.gap; if (Math.abs(pp - c) < o.win.ww / 2 + 0.9) return true; } }
      if (o.stair && Math.abs(pp - (o.stair.x0 + 3.5)) < 5.5) return true; if (o.roofAcc && pp < -w / 2 + 5.4) return true; return false; };
    let best = null; for (let dlt = 0; dlt <= w * 0.4; dlt += 0.5) for (const sg of [1, -1]) { const pp = o.part.pos + sg * dlt; if (best === null && Math.abs(pp) < w / 2 - 2.5 && !bad(pp)) best = pp; }
    if (best === null) o.part = undefined; else o.part.pos = best;
  }
  if (ov.balc) o.balc = ov.balc; if (ov.udoors) o.udoors = ov.udoors; if (ov.stairAlong) o.stairAlong = true;
  if (ov.stair2) o.stair2 = ov.stair2; if (ov.inner) o.inner = ov.inner; if (ov.roofStair) o.roofStair = ov.roofStair; if (ov.tank) o.tank = ov.tank; if (ov.bay) o.bay = ov.bay;
  o.solids = buildSolids(o);
  PADS.push({ x0: x - w / 2 - 2.6, x1: x + w / 2 + 2.6, z0: z - d / 2 - 2.6, z1: z + d / 2 + 2.6, y: fy, bld: 1 });
  BUILDINGS.push(o); return o;
}
// extra pads (the base compound square, bridge ends)
const padRect = (x0, z0, x1, z1, y) => PADS.push({ x0, z0, x1, z1, y });

// the river bridge on the road to the farm
export const BRIDGE = GOJRA ? { z: 99999, c: -99999, xa: -99990, xb: -100010, y: 0, w: 8.4 } : (() => { const z = 62, c = riverX(z), xa = c + 30, xb = c - 30; return { z, c, xa, xb, y: Math.round(Math.max(rawH(xa, z), rawH(xb, z)) * 10) / 10 + 0.4, w: 8.4 }; })();
/* v313 BULLET DROP + height: a shot carries the line through the crosshair (y at the muzzle, slope per metre) and gravity k = g / (2 v^2): the bullet FALLS k*a^2 below it. It only hits a target when it arrives between his feet and head: aim up for far targets (Kar98 760 m/s drops ~0.7 m at 300 m) and a shot over a head misses. */
export const BULLET_V = { pistol: 350, revolver: 400, smg: 400, shotgun: 400, ak: 715, ak49: 715, m4: 880, sniper: 760 };
export const bulletK = (w) => (w === 'sniper' ? 0.3 : 1) * 4.9 / ((BULLET_V[w] || 600) ** 2);   /* v505: the sniper has no bullet-drop dial: its drop is a third of the real one (1.4 m at 420 m made a chest shot at long range fly under the bot's feet) */
export const ballOK = (bal, a, gy) => { const y = bal.y + bal.sl * a - bal.k * a * a; return y > gy - 0.3 && y < gy + 2.1; };
export const onDeck = (x, z) => x > BRIDGE.xb && x < BRIDGE.xa && Math.abs(z - BRIDGE.z) < BRIDGE.w / 2 - 0.15;   // v301: inside the deck footprint (map-local): a jeep drives ON the bridge, not under it
if (!GOJRA) { BR = BRIDGE; padRect(BRIDGE.xa - 4, BRIDGE.z - 5, BRIDGE.xa + 6, BRIDGE.z + 5, BRIDGE.y); padRect(BRIDGE.xb - 6, BRIDGE.z - 5, BRIDGE.xb + 4, BRIDGE.z + 5, BRIDGE.y); }

// ---------------------------------------------------------------- roads (polylines: [x, z] points; w = width; dirt = a track)
export const ROADS = GOJRA ? (VILLAGE_ON ? GJ.roads.concat(VIL.roads) : GJ.roads) : [
  { w: 7, pts: [[62, 238], [60, 200], [50, 172], [48, 120], [48, 95], [50, 50], [58, 12], [85, -50], [120, -92], [150, -112], [166, -108]] },
  { w: 6, pts: [[-24, 95], [48, 95], [135, 95], [168, 112], [176, 140], [178, 168]] },
  { w: 6, pts: [[49, 66], [10, 64], [BRIDGE.xa, BRIDGE.z]] },
  { w: 6, pts: [[BRIDGE.xb, BRIDGE.z], [-100, 58], [-128, 40], [-146, 30]] },
  { w: 6, pts: [[166, -108], [165, -132], [165, -168]] },
  { w: 4.5, dirt: 1, pts: [[58, 12], [10, -22], [-30, -60], [-52, -100], [-60, -150]] },
  { w: 4.5, dirt: 1, pts: [[85, -50], [140, -40], [200, -38], [232, -42]] },
  { w: 4.5, dirt: 1, pts: [[-130, 40], [-170, 20], [-200, -40], [-212, -90], [-170, -146]] },
  { w: 4.5, dirt: 1, pts: [[48, 170], [10, 200], [-26, 222]] },
  { w: 4.5, dirt: 1, pts: [[135, 95], [190, 80], [224, 70]] },
  { w: 4.5, dirt: 1, pts: [[58, -150], [66, -204]] },
  /* v622: the roads of the three new towns */
  { w: 6, pts: [[-146, 30], [-152, 80], [-160, 120], [-176, 150], [-190, 160], [-190, 242]] },   // west bank: from the bridge road down to the south-west town
  { w: 6, pts: [[-170, -146], [-196, -152], [-207, -162], [-207, -242]] },   // from the west dirt road up to the north-west town
  { w: 6, pts: [[205, -42], [205, -10], [205, 30], [205, 76]] },   // the east town street, joining the two dirt roads
];
const segsOf = () => { const a = []; for (const r of ROADS) for (let i = 0; i + 1 < r.pts.length; i++) a.push([r.pts[i][0], r.pts[i][1], r.pts[i + 1][0], r.pts[i + 1][1], r.w]); return a; };
const ROADSEGS = segsOf();
/* v621 MEADOW GRASS COVER: the swaying meadow grass that is drawn all over the map (battlemap.js grassCell: not on roads, building sites, fields, concrete or steep slopes, thicker and taller where fbm 'd' is high) used to give NO cover, so a prone player in it stayed visible at any distance while the patches and the river bed hid him. Same ground test as the drawing (d >= 0.42 = the taller half), answered per 1 m square and remembered. PRONE only: crouching in 0.3 - 0.5 m blades hides nothing. Same answer for bots, other players and the picture, whatever the GPU managed to draw. */
const MG = new Map();
export const grassSite = (x, z) => { if (GOJRA) return GJ.grassAt(x, z); const d = Math.hypot(x - 96, z - 46); return d < 12 ? 1 : d < 22 ? 1 - (d - 12) / 10 : 0; };   /* v631: the old school site (96, 46) is green ground, no concrete (battlemap.js + here) */
const concG = (x, z) => { if (GOJRA) return GJ.urbanAt(x, z) * (1 - GJ.grassAt(x, z)); const c = onPad(x, z, 7) ? 1 : onPad(x, z, 14) ? 0.6 : 0; return Math.max(c, smooth(0.46, 0.58, fbm(x * 0.013 + 40, z * 0.013 - 17, 91, 3)) * 0.95 * (1 - smooth(0.2, 0.55, hillCover(x, z)))) * (1 - grassSite(x, z)); };
/* v622: 0..1 how much a spot belongs to one of the new hills (1 = the summit): the pale 'concrete country' ground is not painted on them, they are grass and rock */
export function hillCover(x, z) { let v = 0; for (let i = 0; i < HILLS.length; i++) { const q = HILLS[i]; if (q[2] < 10) continue; const e = Math.exp(-(((x - q[0]) ** 2 + (z - q[1]) ** 2) / (2 * (q[3] * 1.3) ** 2))); if (e > v) v = e; } return v; }
export function meadowGrass(x, z) {
  const cx = Math.floor(x), cz = Math.floor(z), k = (cx + 2048) * 4096 + (cz + 2048); let v = MG.get(k);
  if (v === undefined) {
    if (MG.size > 8000) MG.clear(); const px = cx + 0.5, pz = cz + 0.5, y = cmbH(px, pz);
    v = y >= -0.1 && y <= 36 && !inPond(px, pz, 3) && Math.abs(px) < CMB.half - 8 && Math.abs(pz) < CMB.half - 8 && distRoad(px, pz) >= 1.6 && !onPad(px, pz, 2.5) && !inField(px, pz) && concG(px, pz) <= 0.3 && Math.hypot(cmbH(px + 1.5, pz) - y, cmbH(px, pz + 1.5) - y) <= 0.75 && fbm(px * 0.04, pz * 0.04, 91, 2) >= 0.42; MG.set(k, v); }
  return v;
}
export function distRoad(x, z) {
  let best = 1e9;
  for (let i = 0; i < ROADSEGS.length; i++) {
    const sg = ROADSEGS[i], ax = sg[0], az = sg[1], bx = sg[2], bz = sg[3], w = sg[4];
    const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz, t = l2 ? Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2)) : 0, d = Math.hypot(x - (ax + t * dx), z - (az + t * dz)) - w / 2;
    if (d < best) best = d;
  }
  return best;   // metres from the road edge (negative = on the road)
}
// ---- Haris Town (centre east): two streets, houses, shops, apartments, a church and the school
if (!GOJRA) {   /* v633: everything from here to the end of the cabins is the DEFAULT map only */
for (const x of [6, 22]) { mk('house', x, 79, 10 + (x === 22 ? 1 : 0), 9, 'S'); mk('house', x, 111, 10 + (x === 22 ? 1 : 0), 9, 'N'); }
for (const x of [84, 100, 116]) { mk('house', x, 79, 10, 9, 'S'); if (x > 84) mk('house', x, 111, 10, 9, 'N'); }
mk('shop', 66, 78, 14, 10, 'S'); mk('apart', 68, 114, 18, 12, 'N', { stair: { x0: -6, z0: -6 + TH / 2 + 0.45, dir: 1 } });
mk('shop', 30, 50, 12, 9, 'S'); mk('church', 12, 40, 10, 18, 'S', { win: { ww: 1.0, y0: 2.4, y1: 5.0, gap: 4.4 } });
/* v631: the school (96, 46) across the street from Sada Ghar is gone (user): a patch of grass grows on its site (see the grass patches below) */
mk('house', 30, 142, 11, 9, 'N'); mk('apart', 72, 146, 18, 12, 'N', { stair: { x0: -6, z0: -6 + TH / 2 + 0.45, dir: 1 } }); mk('house', 100, 142, 10, 9, 'N'); mk('shop', 122, 146, 12, 10, 'W');
mk('kiosk', 62, 192, 8, 6, 'W');   // the petrol station on the highway
// ---- the military base on the hill (north east): barracks, HQ, hangar, sheds
for (const z of [-176, -158, -140]) mk('barracks', 148, z, 24, 9, 'E', { fy: BASE_Y });
mk('apart', 198, -150, 14, 12, 'W', { fy: BASE_Y, c: '#9aa38a', stair: { x0: -4, z0: -6 + TH / 2 + 0.45, dir: 1 } }); mk('hangar', 186, -112, 32, 20, 'S', { fy: BASE_Y, c: '#8f9a8a' });
mk('shack', 124, -128, 6, 5, 'E', { fy: BASE_Y, c: '#8f9a8a' }); mk('shack', 214, -176, 6, 5, 'W', { fy: BASE_Y, c: '#8f9a8a' });
// ---- the industrial yard (south east)
mk('warehouse', 160, 160, 26, 22, 'N', { c: '#a8b0b3' }); mk('warehouse', 196, 160, 26, 22, 'N', { c: '#b5a48c' }); mk('warehouse', 196, 196, 36, 18, 'W', { c: '#9aa6b0' });
mk('shack', 150, 196, 6, 5, 'E', { c: '#b0a890' });
// ---- the farm west of the river
mk('house', -150, 20, 11, 9, 'E'); mk('barn', -178, 58, 22, 14, 'N', { c: '#a14b3a', rc: '#3f3f44' }); mk('shack', -148, 52, 8, 6, 'N');
// ---- the river village (east bank) and cabins in the forests
const nearHill = (x, z) => HILLS.some((q) => q[2] > 10 && Math.hypot(x - q[0], z - q[1]) < q[3] * 1.6);   // v622: a small cabin / shack is not built on a new hill
for (let i = 0; i < 6; i++) { const z = -150 + i * 22, x = Math.round(riverX(z) + 40 + ((i % 2) * 8)); if (nearHill(x, z)) continue; mk(i % 3 === 2 ? 'cabin' : 'shack', x, z, i % 3 === 2 ? 8 : 6, i % 3 === 2 ? 7 : 5, 'E'); }
for (const [x, z, f] of [[-170, -150, 'S'], [-215, -90, 'E'], [-100, -225, 'S'], [-10, -205, 'S'], [70, -205, 'W'], [235, -40, 'W'], [225, 70, 'W'], [-30, 225, 'N'], [-140, 120, 'E'], [-120, 150, 'E']]) { if (!nearHill(x, z)) mk('cabin', x, z, 8, 7, f); }
}

export const FIELDS = GOJRA ? [] : [[-236, -44, -186, 22, '#c9b45a'], [-240, 30, -212, 100, '#79a143'], [-236, 110, -190, 150, '#d8c070']];   // crop fields on the farm (visual only; nothing grows or stands on them)
export const inField = (x, z, m = 2) => FIELDS.some((f) => x > f[0] - m && x < f[2] + m && z > f[1] - m && z < f[3] + m);
export const onPad = (x, z, m = 0) => { for (const o of BUILDINGS) if (x > o.x - o.w / 2 - m && x < o.x + o.w / 2 + m && z > o.z - o.d / 2 - m && z < o.z + o.d / 2 + m) return true; for (const t of WTPOS) { const dx = x - t.x, dz = z - t.z, lx = dx * t.c + dz * t.s, lz = -dx * t.s + dz * t.c; if (lx > -2.4 - m && lx < 2.4 + m && lz > -2.2 - m && lz < 8.3 + m) return true; } return false; };   // v564: the watch towers count as building sites (no trees / blocks in them)
const WTPOS = [];
// ---- Dr. Ikrma's house: hospital on the ground floor (reception, admission rooms, operation theatre, wards), the family home upstairs (a big lobby with five bedrooms round it), a roof terrace with a water tank
{ const CL = { w: 28, d: 20 }, cand = []; for (let x = -200; x <= 230; x += 8) for (let z = -190; z <= 220; z += 8) cand.push([x, z]); cand.sort((p, q) => Math.hypot(p[0] - 50, p[1] - 30) - Math.hypot(q[0] - 50, q[1] - 30));
  const free = (x, z) => { for (const [dx, dz] of [[0, 0], [-1, -1], [1, -1], [-1, 1], [1, 1], [2, -1], [2, 1], [2, 0]]) if (Math.abs(rawH(x + dx * 14, z + dz * 10) - rawH(x, z)) > 1.6) return false; return rawH(x, z) > 2.5 && rawH(x, z) < 20 && Math.abs(x - riverX(z)) > 40 && distRoad(x, z) > 24 && !inField(x, z, 20) && !(x > 100 && x < 240 && z > -205 && z < -84) && !BUILDINGS.concat([{ x: 96, z: 46, w: 30, d: 12 }]).some((o) => Math.abs(o.x - (x + 16)) < (o.w + 60) / 2 + 12 && Math.abs(o.z - z) < (o.d + 20) / 2 + 12); };   /* v631: the removed school (96, 46) still counts here, so Sada Ghar (and the tower / zip line / shop / apartment that follow it) stay exactly where they were */
  const pick = GOJRA ? GJ.clinic : (cand.find(([x, z]) => free(x, z)) || [60, 40]);   /* v633: on the Gojra map Sada Ghar stands where Rahila Clinic is (gojra.js) */
  const hs = CL.d / 2 - TH / 2 - 0.2 - 0.0;
  mk('clinic', pick[0], pick[1], CL.w, CL.d, 'S', { c: '#ead0aa', bay: 1.9, doors: [{ s: 'S', o: 0, w: 3.8, h: 2.9 }, { s: 'S', o: 9, w: 2.0, h: 2.5 }, { s: 'W', o: 5, w: 2.2, h: 2.5 }], stair: { x0: -8.4, z0: -CL.d / 2 + TH / 2 + 0.45, dir: 1 }, stair2: { ax: 'z', x0: 8.0, z0: 8.0, dir: -1, tr: 0.32 }, roofStair: { x0: 0.3 }, tank: { x: 11.6, z: -8.3 },
    inner: [
      { f: 0, ax: 'z', pos: -6, a: -3.2, b: 9.8, gaps: [[0, 1.8], [6.4, 1.8]] }, { f: 0, ax: 'z', pos: 6, a: -9.8, b: 3.4, gaps: [[-4.8, 2.4]] },
      { f: 0, ax: 'x', pos: -3.2, a: -13.8, b: -6 }, { f: 0, ax: 'x', pos: 3.2, a: -13.8, b: -6 }, { f: 0, ax: 'x', pos: 0, a: 6, b: 13.8 },
      // v264 UPSTAIRS = the family floor from the video: a big HALL in the west, the lobby with the two flights in the middle, a long AISLE along the south (the new stair from the door beside the garage arrives in it), a bedroom and HARIS'S GAME ROOM in the east
      { f: 1, ax: 'z', pos: -6, a: -7.5, b: 9.8, gaps: [[-2, 2.4], [6.6, 3.0]] }, { f: 1, ax: 'x', pos: 3.4, a: -6, b: 13.8, gaps: [[0, 2.4], [9, 2.4]] },
      { f: 1, ax: 'z', pos: 6.8, a: -9.8, b: 3.4, gaps: [[-6.4, 1.8]] }, { f: 1, ax: 'x', pos: -3.2, a: 6.8, b: 13.8 }] });
  /* v268: Haris's brother's home built on to the east side of the villa: an open GARAGE below (empty, the Mehran comes later), rooms above; and the CIVIC DA GARAGE moves on to the right of it */
  { const fy0 = Math.round(rawH(pick[0], pick[1]) * 10) / 10; padRect(pick[0] - 24, pick[1] + 6, pick[0] + 43, pick[1] + 32, fy0); /* v270: a flat, plain yard in front of the villa and the two new houses (no ditches, no bumps) */ const hx2 = pick[0] + 14 + 4.5, h0 = mk('apart', hx2, pick[1], 9, 20, 'S', { fy: fy0, fh: 3.4, c: '#b5683a', doors: [{ s: 'S', o: 1.4, w: 4.0, h: 2.8 }, { s: 'N', o: 0, w: 2.0, h: 2.5 }], stair: { x0: -3.6, z0: -20 / 2 + TH / 2 + 0.45, dir: 1 },
    udoors: [{ s: 'S', o: 0, w: 2.4, h: 2.5, f: 1 }], balc: [{ s: 'S', c: 0, w: 7.8, dp: 1.3, f: 1 }] /* v682: a door from the big upstairs hall onto the balcony, and the balcony is REAL now (a walkable slab with a 1.1 m rail round its three outer sides) */ }); const bb = BUILDINGS[BUILDINGS.length - 1]; bb.home = true; bb.noLoot = true; bb.fur = 'hall'; bb.hallFur = true;
    mk('shop', pick[0] + 14 + 9 + 3.2, pick[1] + 5, 6, 10, 'S', { fy: fy0, fh: 3.4, c: '#d9c9a3', doors: [{ s: 'S', o: 0, w: 3.3, h: 3.1 }] }); /* v310: the garage's back door is walled up (front shutter only) */ const cb = BUILDINGS[BUILDINGS.length - 1]; cb.civic = true; cb.noLoot = true; cb.fur = null;
    cb.shutter = { x0: cb.x - 1.65, x1: cb.x + 1.65, z0: cb.z + cb.d / 2 - TH, z1: cb.z + cb.d / 2, y0: cb.fy, y1: cb.fy + 3.1, k: 'shutter', open: false }; cb.solids.push(cb.shutter); }
}
/* v622 THREE NEW TOWNS (24 two-storey buildings, mixed kinds and sizes, doors to the street): SOUTH-WEST (a street along x = -190), NORTH-WEST (x = -207) and EAST (x = 205), each two columns of four with a ~24 m street between and 4-8 m alleys. */
export const TOWNS = GOJRA ? [] : [{ n: 'sw', x0: -240, z0: 150, x1: -140, z1: 246 }, { n: 'nw', x0: -244, z0: -246, x1: -165, z1: -140 }, { n: 'e', x0: 170, z0: -32, x1: 246, z1: 66 }];
if (!GOJRA) { const KS = [['flat2', 16, 12], ['mall2', 18, 13], ['office2', 16, 12], ['duplex2', 14, 11], ['office2', 17, 12], ['flat2', 16, 12], ['duplex2', 15, 11], ['mall2', 18, 13]];
  const TC = ['#d9d4c7', '#c3ced4', '#e3d3b8', '#b4c0b6', '#dcc1b0', '#cfd3c6', '#c9b8a6', '#d6dde0'], TR = ['#5d5f66', '#7a3f2e', '#4c5560', '#6b4a3a'];   /* a modern pastel palette so no two neighbours look alike */
  const col = (cx, zs, front, k0) => zs.forEach((z, i) => { const [kind, w, d] = KS[(k0 + i) % KS.length]; mk(kind, cx, z, w, d, front, { c: TC[(k0 * 3 + i * 5 + (cx < 0 ? 1 : 0)) % TC.length], rc: TR[(k0 + i) % TR.length] }); });
  col(-215, [161, 185, 209, 233], 'E', 0); col(-165, [161, 185, 209, 233], 'W', 3);   // south-west
  col(-225, [-232, -208, -184, -160], 'E', 1); col(-189, [-232, -208, -184, -160], 'W', 5);   // north-west
  col(184, [-18, 6, 30, 54], 'E', 2); col(226, [-18, 6, 30, 54], 'W', 6);   // east
}
/* v633 THE GOJRA MAP: Sada Ghar (the clinic trio) is built above at GJ.clinic; here come the 20 shops with ONE roof across the street from it, the mosque, the police station and ~160 houses / flats / bazaar blocks along the streets (gojra.js decides where; this only builds them). */
export const GJ_INFO = { row: null, mosque: null, police: null, lots: 0 };
function buildGojra() {
  const RG = seeded(6331), OPPS = { N: 'S', S: 'N', E: 'W', W: 'E' };
  // ---- the 20 shops: one building 68 x 9 m, 20 shutter openings to the street (north), partitions between the shops, one flat roof that also runs 2.4 m out over the pavement on posts
  { const S0 = GJ.shops, n = S0.n, pitch = S0.w / n, doors = [], inner = [];
    for (let i = 0; i < n; i++) doors.push({ s: 'N', o: -S0.w / 2 + pitch * (i + 0.5), w: 2.8, h: 2.8 });
    doors.push({ s: 'S', o: GJ.path.x - S0.x, w: 1.8, h: 2.5 });   /* v635: a door in the back wall of the far-left shop: the straight footpath behind the grounds starts here */
    for (let i = 1; i < n; i++) inner.push({ f: 0, ax: 'z', pos: -S0.w / 2 + pitch * i, a: -S0.d / 2 + TH / 2, b: S0.d / 2 - TH / 2, gaps: [] });
    const row = mk('shop', S0.x, S0.z, S0.w, S0.d, 'N', { c: '#d9c9a3', rc: '#6b6b70', fh: 3.4, win: null, roofAcc: null, doors, inner });
    row.fur = null; row.shopRow = n; row.noParapet = true; row.noLoot = false;
    const fy = row.fy, top = fy + row.fh, zF = row.z - S0.d / 2, zB = row.z + S0.d / 2, x0 = row.x - S0.w / 2 - 0.3, x1 = row.x + S0.w / 2 + 0.3, S = (a0, b0, a1, b1, y0, y1, k, ex) => { const q = { x0: a0, z0: b0, x1: a1, z1: b1, y0, y1, k, ...(ex || {}) }; row.solids.push(q); return q; };
    S(x0, zF - 2.4, x1, zF - 0.3, top, top + SL, 'roof');   // the common roof reaches out over the pavement
    for (let i = 0; i <= n; i++) { const px = row.x - S0.w / 2 + pitch * i; S(px - 0.16, zF - 2.3, px + 0.16, zF - 2.0, fy - 0.3, top, 'wall'); }   // the posts of the canopy (between the shutters)
    const pr = (a0, b0, a1, b1) => S(a0, b0, a1, b1, top + SL, top + SL + 1.1, 'wall', { vault: 1 });
    pr(x0, zF - 2.4, x1, zF - 2.1); pr(x0, zB + 0.0, x1, zB + 0.3);   // the roof parapet: front edge of the canopy and the back
    pr(x0, zF - 2.4, x0 + 0.3, zF + 2.0); pr(x0, zB - 2.2, x0 + 0.3, zB + 0.3); pr(x1 - 0.3, zF - 2.4, x1, zF + 2.0); pr(x1 - 0.3, zB - 2.2, x1, zB + 0.3);   // the ends keep a 6 m gap where the outside stair arrives
    const flight = (side) => {   // an outside flight up to the common roof at one end of the row: rises towards the back (+z), beside the end wall; 0.27 m risers
      const rise = row.fh + SL, nn = Math.ceil(rise / 0.27), st = rise / nn, tr = 0.45, sw = 1.8, lx0 = side > 0 ? S0.w / 2 + 0.3 : -S0.w / 2 - 0.3 - sw, z0 = zF + 0.4;
      for (let i = 0; i < nn; i++) S(row.x + lx0, z0 + i * tr, row.x + lx0 + sw, z0 + (i + 1) * tr, fy - 0.1, fy + (i + 1) * st, 'step');
      const op = Math.min(nn - 1, Math.ceil(1.0 / tr)), rx = side > 0 ? row.x + lx0 + sw - 0.08 : row.x + lx0;
      for (let i = 0; i < nn - op; i++) S(rx, z0 + i * tr, rx + 0.08, z0 + (i + 1) * tr, fy + i * st - 0.05, fy + (i + 1) * st + 1.2, 'rail', { vault: 1, drop: 1 });
      row.flights.push({ ax: 'z', a0: z0 - row.z, tr, n: nn, dir: 1, l0: lx0, sw, yb: 0, stp: st, sd: side > 0 ? [false, true] : [true, false], op });
    };
    flight(1); flight(-1);
    GJ_INFO.row = row;
  }
  // ---- the mosque (a tall hall, a dome and two minarets are drawn in battlemap.js) and the City Police Station
  { const M = GJ.mosque, mq = mk('mosque', M.x, M.z, M.w, M.d, 'S', { c: '#efe9d8', rc: '#2d6a4f', doors: [{ s: 'S', o: 0, w: 3.8, h: 3.6 }, { s: 'E', o: 0, w: 3.2, h: 3.0 }, { s: 'W', o: 0, w: 3.2, h: 3.0 }, { s: 'N', o: 0, w: 3.2, h: 3.0 }] });
    mq.mosque = true; mq.noLoot = false; mq.minarets = [[M.x - M.w / 2 - 2.2, M.z + M.d / 2 + 0.6], [M.x + M.w / 2 + 2.2, M.z + M.d / 2 + 0.6]];
    for (const [mx, mz] of mq.minarets) mq.solids.push({ x0: mx - 1.4, z0: mz - 1.4, x1: mx + 1.4, z1: mz + 1.4, y0: mq.fy - 1, y1: mq.fy + 24, k: 'prop' });
    /* v674: the roof drum, the big dome and the four small corner domes are SOLID (a player on the roof / with the jetpack walked into the dome and saw its inside). The dome is a stack of thin slabs, each a few strips wide, that follow the sphere (r 7.4, 0.92 high) so nothing invisible sticks out far */
    { const ry = mq.fy + mq.fh + 0.3, P = (x0, z0, x1, z1, y0, y1) => mq.solids.push({ x0, z0, x1, z1, y0, y1, k: 'prop' });
      P(M.x - 8.2, M.z - 8.2, M.x + 8.2, M.z + 8.2, ry, ry + 1.4);
      const R0 = 7.4, HD = 7.4 * 0.92, DH = 0.75, NS = 5; for (let h = 0; h < HD; h += DH) { const r = R0 * Math.sqrt(Math.max(0, 1 - (h / HD) * (h / HD))), y0 = ry + 1.4 + h, y1 = Math.min(ry + 1.4 + HD, y0 + DH); if (r < 0.4) break;
        for (let i = 0; i < NS; i++) { const xa = -r + 2 * r * i / NS, xb = -r + 2 * r * (i + 1) / NS, nx = Math.min(Math.abs(xa), Math.abs(xb)), spans = xa < 0 && xb > 0, zh = Math.sqrt(Math.max(0, r * r - (spans ? 0 : nx * nx))); P(M.x + xa, M.z - zh, M.x + xb, M.z + zh, y0, y1); } }
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const cx = M.x + sx * 8.6, cz = M.z + sz * 8.6; P(cx - 1.2, cz - 1.2, cx + 1.2, cz + 1.2, ry, ry + 1.1); P(cx - 1.0, cz - 1.0, cx + 1.0, cz + 1.0, ry + 1.1, ry + 2.3); } }
    GJ_INFO.mosque = mq; }
  { const Pq = GJ.police, pq = mk('office2', Pq.x, Pq.z, Pq.w, Pq.d, 'N', { c: '#e4e0cf', rc: '#4c5560' }); pq.police = true; GJ_INFO.police = pq; }
  // ---- the houses, flats and bazaar blocks along the streets
  const doLot = (l) => {
    const K = KIND[l.kind], two = (K.fl || 1) >= 2, alongX = l.front === 'N' || l.front === 'S', F = alongX ? l.w : l.d, ov = { c: l.c, rc: l.rc };
    /* v634 a back door only where the ground behind the building is open (3 m): no more doors that open onto a neighbour's wall */
    const bk = OPPS[l.front], bx0 = bk === 'W' ? l.x - l.w / 2 - 3 : bk === 'E' ? l.x + l.w / 2 : l.x - l.w / 2, bx1 = bk === 'E' ? l.x + l.w / 2 + 3 : bk === 'W' ? l.x - l.w / 2 : l.x + l.w / 2, bz0 = bk === 'N' ? l.z - l.d / 2 - 3 : bk === 'S' ? l.z + l.d / 2 : l.z - l.d / 2, bz1 = bk === 'S' ? l.z + l.d / 2 + 3 : bk === 'N' ? l.z - l.d / 2 : l.z + l.d / 2;
    const backBlocked = BUILDINGS.some((q) => bx1 > q.x - q.w / 2 && bx0 < q.x + q.w / 2 && bz1 > q.z - q.d / 2 && bz0 < q.z + q.d / 2) || GJ.lots.some((q) => q !== l && bx1 > q.x - q.w / 2 && bx0 < q.x + q.w / 2 && bz1 > q.z - q.d / 2 && bz0 < q.z + q.d / 2); if (backBlocked) ov.noBack = true;
    if (two) {
      const va = l.kind === 'flat3' || l.kind === 'pubf3' ? 0 : Math.floor(RG() * 5), hxx = l.w / 2, hzz = l.d / 2;
      // the stair: 0,1 = the tested U-stair in the NW corner; 2,3,4 = a straight flight along the back wall (3 runs towards x-, 4 along a side wall), the sides / ends differ so no two blocks feel alike
      let sideS = null, dirW = 1;
      if (va >= 2 && l.w >= 10.5) { dirW = ((va + Math.floor(l.x)) & 1) && l.w >= 11.5 ? -1 : 1;   /* v650: straight flights also in 10.5 m houses and in BOTH directions (the NW-corner U-stair was in almost every house) */ sideS = alongX ? OPPS[l.front] : (RG() < 0.5 ? 'N' : 'S'); ov.stairAlong = true; ov.stair = { x0: dirW > 0 ? -hxx + 1.6 : hxx - 1.6, z0: sideS === 'N' ? -hzz + TH / 2 + 0.45 : hzz - TH / 2 - 0.45, dir: dirW }; }
      const range = (side) => {   // where a door may sit on this wall (local coordinate along the wall) without standing in front of a stair
        const len = (side === 'N' || side === 'S') ? l.w : l.d; let A = -len / 2 + 1.6, B = len / 2 - 1.6;
        if (!ov.stairAlong) { if (side === 'N') A = Math.max(A, -l.w / 2 + 4.9); if (side === 'W') A = Math.max(A, -l.d / 2 + 5.6); }
        else if (side === 'E' || side === 'W') { if (sideS === 'N') A = Math.max(A, -l.d / 2 + 5.0); else B = Math.min(B, l.d / 2 - 5.0); }
        return [A, B]; };
      const [A, B] = range(l.front), U = B - A, doors = [{ s: l.front, o: Math.round((A + RG() * (B - A)) * 2) / 2, w: 3.2, h: 2.6 }], bal = [], ud = [];
      const wantB = RG() < 0.72, gallery = RG() < 0.24 && F >= 12, sign = RG() < 0.5 ? 1 : -1;
      if ((wantB || gallery) && U >= 6.4) {
        const uD = sign > 0 ? A : B, dd = Math.round((sign > 0 ? A + 0.2 : B - 0.2) * 2) / 2; doors[0].o = dd;
        if (gallery) {
          const c = Math.round(((A + B) / 2) * 2) / 2, cu = sign > 0 ? B - 0.4 : A + 0.4;
          bal.push({ s: l.front, c, w: Math.min(F - 1.2, U + 1.6), dp: 1.9, f: 1, posts: true }); ud.push({ s: l.front, o: Math.round(cu * 2) / 2, w: 2.2, h: 2.4, f: 1 });
          if (U >= 9.5) ud.push({ s: l.front, o: Math.round(((A + B) / 2 + (sign > 0 ? 0.5 : -0.5)) * 2) / 2, w: 2.0, h: 2.4, f: 1 });
        } else {
          const bw = Math.round(Math.min(U - 3.4, 3.2 + RG() * 3.2) * 2) / 2, c = Math.round((sign > 0 ? B - bw / 2 + 0.2 : A + bw / 2 - 0.2) * 2) / 2;
          if (bw >= 3 && Math.abs(c - dd) >= 3.2) { bal.push({ s: l.front, c, w: bw, dp: 1.5, f: 1, posts: false }); ud.push({ s: l.front, o: c, w: 2.2, h: 2.4, f: 1 }); }
        }
        void uD;
      }
      // a gallery's door-over-door check: the street door and the upper doors never share a wall column
      if (ud.some((q) => Math.abs(q.o - doors[0].o) < 1.1 + 1.6 + 0.3)) { bal.length = 0; ud.length = 0; }
      if (!(ov.stairAlong && alongX) && !backBlocked) { const [A2, B2] = range(OPPS[l.front]); if (B2 - A2 >= 0) doors.push({ s: OPPS[l.front], o: Math.round((A2 + RG() * (B2 - A2)) * 2) / 2, w: 3.0, h: 2.5 }); }
      ov.doors = doors; if (bal.length) { ov.balc = bal; ov.udoors = ud; }
      ov.fh = K.fh + [0, 0.2, 0.4, -0.1][Math.floor(RG() * 4)];
    } else if (l.kind === 'house' || l.kind === 'stoneh' || l.kind === 'stonef') { ov.part = RG() < 0.6 ? undefined : null; }
    if (l.wide) ov.wide = 1;
    if (two && l.pm && Math.abs(Math.floor(l.x * 11.3 + l.z * 7.9)) % 100 < 40) ov.upG = 1;   // v729: 30% of the town's multi-storey houses get glass-only (no bars) upper windows
    const bb = mk(l.kind, l.x, l.z, l.w, l.d, l.front, ov); if (l.pm) { bb.pub = 1; bb.pm = l.pm; }
    if ((l.kind === 'pubf' || l.kind === 'pubf3' || l.kind === 'stonef') && !bb.roofHole) {   /* v650: a flat roof nobody climbs to by stairs carries a water tank on a brick stand in one back corner (solid, so a jetpack landing cannot sink into it) */
      const sx = Math.floor(l.x) % 2 ? 1 : -1, tz = OPPS[l.front] === 'N' ? -1 : OPPS[l.front] === 'S' ? 1 : (Math.floor(l.z) % 2 ? 1 : -1), tx = bb.x + sx * (bb.w / 2 - 2.4), tzz = bb.z + tz * (bb.d / 2 - 2.4), ry = bb.fy + bb.top + SL;
      bb.tankAt = { x: tx, z: tzz }; bb.solids.push({ x0: tx - 0.9, x1: tx + 0.9, z0: tzz - 0.9, z1: tzz + 0.9, y0: ry, y1: ry + 2.2, k: 'prop' }); }
    GJ_INFO.lots++;
  };
  /* v668 THE STONE TOWN: every plain house / duplex / flat / apartment block of the town (108 of the 120 lots) is replaced, on the same footprint, by a PUBG-style stone building with a clay or a flat roof and props on the roof; Sada Ghar (the clinic), the 20 shops, the shop / mall lots, the mosque and the police station stay as they were */
  const GRP_C = ['#f6d3a6', '#efae86', '#c8dca4', '#eaa896', '#aecde6', '#f2d466']   /* v684: richer tints (sandstone, terracotta, sage, rose, sky, ochre) - the stone photo is grey, so the old near-white tints all read as cement */, STONE_C = ['#ffffff', '#fff4e0', '#f5e8d0', '#ece1cc', '#fbeacf', '#f0e3d3', '#e9e4da'], STONE_RC = ['#ffe6d6', '#f3cdb8', '#e9d2c6', '#ffe9dc', '#f0c9b0'];
  const stoneLot = (l) => {
    if (l.kind === 'shop' || l.kind === 'mall2') return l;
    const h = Math.abs(Math.floor(l.x * 7.3 + l.z * 13.1)), small = l.kind === 'house';
    const kind = small ? (h % 5 < 3 ? 'stoneh' : 'stonef') : l.kind === 'flat3' ? 'pubf3' : (h % 6 === 0 ? 'pubh' : h % 6 === 1 ? 'pub2' : 'pubf');
    /* v674: COLOUR GROUPS: every 45 m block of streets has its own gentle tint (the next block another one, never the same as its neighbour), plus a tiny per-house shade, so the stone town is not one flat colour but still looks like one town */
    const gx = Math.floor((l.x + 600) / 45), gz = Math.floor((l.z + 600) / 45), grp = (gx * 2 + gz * 3) % GRP_C.length, sh = 0.95 + (h % 5) * 0.0125, base = GRP_C[grp], tint = '#' + [1, 3, 5].map((i) => Math.min(255, Math.round(parseInt(base.slice(i, i + 2), 16) * sh)).toString(16).padStart(2, '0')).join('');
    return { ...l, kind, pm: 's', wide: Math.abs(Math.floor(l.x * 3.7 + l.z * 5.3)) % 5 < 2, c: tint, rc: STONE_RC[(grp + (h % 2)) % STONE_RC.length] };   // v669: 2 homes in 5 get the wide glass windows
  };
  /* v668 PROPS ON THE FLAT ROOFS: two or three of air-conditioner / crates / drum / dish / aerial mast / stair hut, in spots that are not the stair opening, not the water tank and not the edge. Every one is a small solid (a jetpack landing cannot sink into it; a prop of 1.1 m or lower can be vaulted); pubgblock.js draws them from b.roofProps */
  const roofProps = (bb, l) => {
    const R = seeded(Math.floor(Math.abs(l.x) * 31 + Math.abs(l.z) * 17) + 668), ry = bb.fy + bb.top + SL, hx = bb.w / 2, hz = bb.d / 2, want = bb.w * bb.d > 150 ? 3 : 2, list = [], TYPES = [['ac', 1.0, 0.7, 0.95, 1], ['ac', 1.0, 0.7, 0.95, 1], ['crate', 1.0, 1.0, 0.95, 1], ['drum', 0.7, 0.7, 0.95, 1], ['dish', 0.5, 0.5, 1.6, 0], ['mast', 0.3, 0.3, 3.4, 0], ['hut', 2.2, 2.2, 2.3, 0]];
    const H = bb.roofHole, T = bb.tankAt;
    for (let tries = 0; tries < 40 && list.length < want; tries++) {
      const ty = TYPES[Math.floor(R() * TYPES.length)], [k, w, d, h, vt] = ty; if (k === 'hut' && (bb.roofHole || list.some((q) => q.k === 'hut') || bb.w < 9.5 || bb.d < 8.5)) continue;
      const lx = (R() * 2 - 1) * (hx - 1.7 - w / 2), lz = (R() * 2 - 1) * (hz - 1.7 - d / 2), x = bb.x + lx, z = bb.z + lz;
      if (H && lx > H.x0 - 2.4 - w / 2 && lx < H.x1 + 2.4 + w / 2 && lz > H.z0 - 2.4 - d / 2 && lz < H.z1 + 2.4 + d / 2) continue;
      if (T && Math.abs(x - T.x) < 2.3 + w / 2 && Math.abs(z - T.z) < 2.3 + d / 2) continue;
      if (list.some((q) => Math.abs(q.x - x) < 2.3 + (q.w + w) / 4 && Math.abs(q.z - z) < 2.3 + (q.d + d) / 4)) continue;
      const ry2 = k === 'hut' ? 0 : Math.floor(R() * 4) * Math.PI / 2 + (R() - 0.5) * 0.5; list.push({ k, x, z, w, d, h, ry: ry2 });
      bb.solids.push({ x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2, y0: ry, y1: ry + h, k: 'prop', vault: vt && h <= 1.1 ? 1 : 0 });
    }
    bb.roofProps = list;
  };
  for (const l of GJ.lots) { const sl = stoneLot(l); doLot(sl); if (sl !== l) { const bb = BUILDINGS[BUILDINGS.length - 1]; if (bb.roof === 'flat') roofProps(bb, l); } }
  /* v643 the PUBG-style street block: eight two-storey houses built exactly like the town's lots (gojra.js has the data) */
  for (const [x, z, w, d, front, c, pm, rc] of GJ.block.houses) doLot({ kind: 'pub2', x, z, w, d, front, c, rc, pm, i: -1 });
  /* v650 CINEMA ROAD: houses with different exteriors all along the road (gable / gable end to the road / hip roof / flat roof / three storeys), built after everything else so no earlier random number moves */
  for (const [x, z, w, d, front, c, pm, rc, kind] of GJ.cine.houses) doLot({ kind, x, z, w, d, front, c, rc, pm, i: -1 });
}
if (GOJRA) buildGojra();
if (VILLAGE_ON) buildVillageHouses({ mk, SL, TH, rawH, padRect });   /* v696: the village houses (own roads + lanes), built after the whole town so the town's random numbers are untouched */
export const FIXED_BUILDINGS = BUILDINGS.length;   // v622: how many buildings are hand-placed (the random scatter below comes after them)
// ---- more town: houses, shops, flats and sheds scattered over the open ground, mostly beside the roads (concrete country, not meadows)
if (!GOJRA) { const RX = seeded(777), kinds = [['house', 10, 9], ['house', 11, 9], ['shop', 12, 9], ['apart', 16, 12], ['warehouse', 22, 18], ['cabin', 8, 7], ['shack', 6, 5], ['house', 10, 9], ['shop', 14, 10]], fr = ['N', 'S', 'E', 'W'];
  for (let tries = 0, n = 0; n < 34 && tries < 6000; tries++) {   // v622: 48 -> 34 scattered buildings (the 24 new town buildings replace them: the map does not get heavier)
    const [kind, w, d] = kinds[Math.floor(RX() * kinds.length)], x = Math.round((RX() * 2 - 1) * (H - 50)), z = Math.round((RX() * 2 - 1) * (H - 50)), m = 7;
    const dr = distRoad(x, z); if (dr < Math.max(w, d) / 2 + 3 || dr > 38 || Math.abs(x - riverX(z)) < 24 || inField(x, z, 12)) continue;
    if (HILLS.some((q) => Math.hypot(x - q[0], z - q[1]) < q[3] * 1.3 && q[2] > 10) || TOWNS.some((q) => x > q.x0 - 10 && x < q.x1 + 10 && z > q.z0 - 10 && z < q.z1 + 10)) continue;   /* v622: no scattered houses on a new hill or inside a new town */
    if (x > 100 && x < 240 && z > -205 && z < -84) continue; if (x > BRIDGE.xb - 14 && x < BRIDGE.xa + 14 && Math.abs(z - BRIDGE.z) < 16) continue;
    if (BUILDINGS.some((o) => Math.abs(o.x - x) < (o.w + w) / 2 + m && Math.abs(o.z - z) < (o.d + d) / 2 + m)) continue;
    const h0 = rawH(x, z); if (h0 < 1.5 || h0 > 24) continue; let flat = true; for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) if (Math.abs(rawH(x + sx * w / 2, z + sz * d / 2) - h0) > 1.1) flat = false; if (!flat) continue;
    mk(kind, x, z, w, d, fr[Math.floor(RX() * 4)], kind === 'apart' ? { stair: { x0: -w / 2 + 2, z0: -d / 2 + TH / 2 + 0.45, dir: 1 } } : {}); n++;
  } }

// ---------------------------------------------------------------- the world: solids, trees, rocks, props, loot spots, spawns, nav grid
function build() {
  const R = seeded(2024), solids = [], trees = [], rocks = [], props = [], fences = [], bucket = new Map(), B = 8;
  const addS = (s) => { solids.push(s); for (let i = Math.floor((s.x0 - 1) / B); i <= Math.floor((s.x1 + 1) / B); i++) for (let j = Math.floor((s.z0 - 1) / B); j <= Math.floor((s.z1 + 1) / B); j++) { const k = i * 4099 + j; let a = bucket.get(k); if (!a) bucket.set(k, a = []); a.push(s); } return s; };
  const box = (x0, z0, x1, z1, y0, y1, k) => addS({ x0, z0, x1, z1, y0, y1, k });
  for (const b of BUILDINGS) for (const s of b.solids) addS(s);
  /* v358 CAMERA PANES: every window opening gets an invisible sheet that only the third-person CAMERA collides with (the player / bullets / grenades still pass the opening as before). Standing at a wall with your back to a window used to put the camera THROUGH the window = you saw the inside of the room (PUBG: the camera never leaves the outside through a window) */
  const cbucket = new Map();
  for (const b of BUILDINGS) for (const op of b.openings || []) { if (op.k !== 'win') continue; const [aX, sg] = SIDES[op.s], fx = sg * (aX ? b.d / 2 : b.w / 2), T2 = TH / 2 + 0.05, s = aX ? { x0: b.x + op.c - op.hw - 0.05, x1: b.x + op.c + op.hw + 0.05, z0: b.z + fx - T2, z1: b.z + fx + T2 } : { x0: b.x + fx - T2, x1: b.x + fx + T2, z0: b.z + op.c - op.hw - 0.05, z1: b.z + op.c + op.hw + 0.05 }; s.y0 = b.fy + op.y0 - 0.05; s.y1 = b.fy + op.y1 + 0.05; s.k = 'wall'; s.pane = 1;
    if (op.wide) { s.k = 'glass'; s.y0 = b.fy + op.y0; s.y1 = b.fy + op.y1; s.oy0 = s.y0; s.oy1 = s.y1; op.glass = s; addS(s); }   /* v669: an unbroken wide pane stops the BODY (not bullets, see rayWalls); Glass.shatter() opens it */

    for (let i = Math.floor((s.x0 - 1) / B); i <= Math.floor((s.x1 + 1) / B); i++) for (let j = Math.floor((s.z0 - 1) / B); j <= Math.floor((s.z1 + 1) / B); j++) { const k = i * 4099 + j; let a = cbucket.get(k); if (!a) cbucket.set(k, a = []); a.push(s); } }
  // furniture inside the rooms (bigger things are solid cover; the loot spots keep away from all of it)
  const furn = (b) => {
    const hx = b.w / 2 - TH - 0.1, hz = b.d / 2 - TH - 0.1, fy = b.fy, put = (x, z, w, d, h, c, k, solid = true, ry = 0, fl = 0) => {
      if (k === 'counter' || k === 'crate' || k === 'desk' || k === 'screen') return;   /* v410: the plain wooden desk blocks (school, offices) and the screens that stood on them are gone from the whole map (user) */ // v318: the plain wooden block counters are gone (user); v391: the wooden crates are gone from the whole map (user)
      if (k === 'bench' || k === 'rack' || (k === 'shelf' && c === '#9a9a9a') || c === '#111418') return;   // v325: the grey wood-textured block props are gone (user)
      if (b.hole2 && x + w / 2 > b.hole2.x0 - 0.8 && x - w / 2 < b.hole2.x1 + 0.8 && z + d / 2 > b.hole2.z0 - 0.8 && z - d / 2 < b.hole2.z1 + 0.8) return;
      if (b.hole && x + w / 2 > b.hole.x0 - 0.8 && x - w / 2 < b.hole.x1 + 0.8 && z + d / 2 > b.hole.z0 - 0.8 && z - d / 2 < b.hole.z1 + 0.8) return;
      if (b.stairRect2 && x + w / 2 > b.stairRect2.x0 - 0.8 && x - w / 2 < b.stairRect2.x1 + 0.8 && z + d / 2 > b.stairRect2.z0 - 0.8 && z - d / 2 < b.stairRect2.z1 + 0.8) return;
      if (b.stairRect && x + w / 2 > b.stairRect.x0 - 0.8 && x - w / 2 < b.stairRect.x1 + 0.8 && z + d / 2 > b.stairRect.z0 - 0.8 && z - d / 2 < b.stairRect.z1 + 0.8) return;
      if (GOJRA && b.stairs && !b.stairs.ax && b.stairs.tread) {   /* v647: nothing stands at the FOOT of a straight flight (ground floor) or in front of its TOP step (upper floor): a nightstand at the top step blocked the way off the stairs */
        const st = b.stairs, sg = st.dir > 0 ? 1 : -1, a0 = st.dir > 0 ? st.x0 : st.x0 - (st.n - 1) * st.tread, a1 = a0 + (st.n - 1) * st.tread, zA = st.z0 - 0.7, zB = st.z0 + st.sw + 0.7;
        const xa = fl > 0 ? (sg > 0 ? a1 - 0.5 : a0 - 2.6) : (sg > 0 ? st.x0 - 2.0 : st.x0), xb = fl > 0 ? (sg > 0 ? a1 + 2.6 : a0 + 0.5) : (sg > 0 ? st.x0 : st.x0 + 2.0);
        if (x + w / 2 > xa && x - w / 2 < xb && z + d / 2 > zA && z - d / 2 < zB) return;
      }
      if (!(b.hallFur && fl > 0)) for (const dr of b.doors) { const al = dr.s === 'N' || dr.s === 'S', sg = dr.s === 'N' || dr.s === 'W' ? -1 : 1, ex = al ? dr.o : sg * (b.w / 2 - 1.8), ez = al ? sg * (b.d / 2 - 1.8) : dr.o; if (Math.abs(x - ex) < w / 2 + 1.9 && Math.abs(z - ez) < d / 2 + 1.9) return; }
      for (const dr of b.udoors || []) { const al = dr.s === 'N' || dr.s === 'S', sg = dr.s === 'N' || dr.s === 'W' ? -1 : 1, ex = al ? dr.o : sg * (b.w / 2 - 1.8), ez = al ? sg * (b.d / 2 - 1.8) : dr.o; if (fl > 0 && Math.abs(x - ex) < w / 2 + 1.5 && Math.abs(z - ez) < d / 2 + 1.5) return; }
      if (b.partDoor) { const p = b.partDoor; if (p.ax === 'z' ? (Math.abs(x - p.pos) < w / 2 + 1.5 && Math.abs(z - p.gap) < d / 2 + 2.2) : (Math.abs(z - p.pos) < d / 2 + 1.5 && Math.abs(x - p.gap) < w / 2 + 2.2)) return; if (p.ax === 'z' && Math.abs(x - p.pos) < w / 2 + 0.3) return; }
      const it = { x: b.x + x, z: b.z + z, y: fy + fl * (b.fh + SL), w, d, h, c, k }; if (b.pub || b.hallFur) { if (b.hallFur || b.pm !== 's' || Math.abs(Math.floor(b.x * 7.3 + b.z * 13.1)) % 8 === 0) it.pub = 1; /* v668: only about one stone house in eight gets the heavy real-model furniture (sofas, TVs, beds are ~6000 triangles a house); the others get plain boxes, so 108 houses do not lag the game */ if (ry) it.ry = ry; } props.push(it); if (solid && h > 0.45) addS({ x0: it.x - w / 2, z0: it.z - d / 2, x1: it.x + w / 2, z1: it.z + d / 2, y0: it.y, y1: it.y + h, k: 'prop' });
    };
    const f = b.fur;
    if (f === 'home' && b.pub) {   /* v644 PUBG-STYLE HOUSE: a living room + kitchen downstairs, two bedrooms upstairs (real CC0 models, drawn by battlemap.js; solid like the old furniture, the loot spots keep away) */
      const S2 = hz - 0.45, N2 = -hz + 0.45;
      put(0.2, S2, 1.9, 0.9, 0.85, '#a9a08e', 'sofa', true, Math.PI); put(1.9, N2 + 0.05, 1.2, 0.55, 0.95, '#8a6a4a', 'tvcab'); put(-0.9, 0.2, 1.7, 0.95, 0.76, '#a37a4c', 'table');
      for (const [cx, cz, cr] of [[-0.9, 1.1, Math.PI], [-0.9, -0.7, 0], [-2.0, 0.2, Math.PI / 2], [0.2, 0.2, -Math.PI / 2]]) put(cx, cz, 0.45, 0.45, 0.45, '#7a5a3a', 'chair', false, cr);
      put(-hx + 0.55, S2 + 0.05, 0.62, 0.66, 0.9, '#e9ecee', 'stove'); put(-hx + 1.45, S2 + 0.1, 0.34, 0.34, 0.55, '#a8322a', 'gas'); put(hx - 0.45, N2, 0.55, 0.55, 0.85, '#6a3a22', 'bstove'); put(hx - 0.4, S2 + 0.1, 0.5, 0.4, 0.34, '#b79868', 'cbox'); put(hx - 0.9, S2 - 0.1, 0.5, 0.4, 0.34, '#b79868', 'cbox');
      put(-hx + 0.4, 0.4, 0.5, 1.5, 1.5, '#7a5638', 'shelf');
      put(-hx + 1.2, S2 - 0.2, 2.1, 1.1, 0.6, '#8a6a4a', 'bed', true, 0, 1); put(-hx + 2.75, S2 + 0.15, 0.5, 0.5, 0.62, '#8a6a4a', 'nstand', true, 0, 1); put(hx - 0.7, S2, 1.2, 0.6, 1.15, '#8a7a66', 'cabinet', true, Math.PI, 1);
      put(hx - 1.2, N2 + 0.1, 2.1, 1.1, 0.6, '#8a6a4a', 'bed', true, 0, 1); put(hx - 2.75, N2 + 0.15, 0.5, 0.5, 0.62, '#8a6a4a', 'nstand', true, 0, 1); put(0, N2 + 0.05, 1.2, 0.6, 1.15, '#8a7a66', 'cabinet', true, 0, 1); put(0.8, 0.4, 1.6, 0.9, 0.76, '#a37a4c', 'table', true, 0, 1); put(0.8, 1.4, 0.45, 0.45, 0.45, '#7a5a3a', 'chair', false, Math.PI, 1);
    }
    else if (f === 'hall') {   /* v682: the brother's home upstairs = one BIG HALL the size of the building: a lounge in the north half (TV, two sofas, coffee table), a dining table with chairs at the south end, display cabinets either side of the balcony door (real kit.glb models; the way from the balcony door to the stairs stays free) */
      const S2 = hz - 0.45, N2 = -hz + 0.45;
      put(1.6, N2 + 0.05, 1.3, 0.55, 0.95, '#8a6a4a', 'tvcab', true, 0, 1); put(3.25, N2 + 0.05, 1.2, 0.6, 1.15, '#8a7a66', 'cabinet', true, 0, 1);
      put(0.9, -3.0, 1.9, 0.9, 0.85, '#a9a08e', 'sofa', true, Math.PI, 1); put(2.95, -3.0, 1.9, 0.9, 0.85, '#a9a08e', 'sofa', true, Math.PI, 1); put(1.95, -5.2, 1.3, 0.7, 0.5, '#a37a4c', 'table', true, 0, 1);
      put(-2.1, 4.6, 2.2, 1.0, 0.76, '#8a5a38', 'table', true, 0, 1);
      for (const cx of [-2.8, -2.1, -1.4]) { put(cx, 3.65, 0.45, 0.45, 0.45, '#7a5a3a', 'chair', false, 0, 1); put(cx, 5.55, 0.45, 0.45, 0.45, '#7a5a3a', 'chair', false, Math.PI, 1); }
      put(-3.5, 4.6, 0.45, 0.45, 0.45, '#7a5a3a', 'chair', false, Math.PI / 2, 1); put(-0.7, 4.6, 0.45, 0.45, 0.45, '#7a5a3a', 'chair', false, -Math.PI / 2, 1);
      put(-3.05, S2, 1.2, 0.6, 1.15, '#8a7a66', 'cabinet', true, Math.PI, 1); put(3.05, S2, 1.2, 0.6, 1.15, '#8a7a66', 'cabinet', true, Math.PI, 1);
    }
    else if (f === 'home') { put(-hx + 1.2, -hz + 1.2, 2.1, 1.1, 0.6, '#8a6a4a', 'bed'); put(hx - 1.2, hz - 1.0, 1.4, 0.7, 2.0, '#6a4a30', 'wardrobe'); put(0.5, 0.5, 1.6, 0.9, 0.75, '#a07848', 'table'); put(hx - 0.7, -hz + 1.4, 0.45, 0.45, 0.45, '#7a5a3a', 'chair', false); put(-1.2, hz - 0.7, 1.8, 0.5, 1.6, '#7a5638', 'shelf'); }
    else if (f === 'shop') { put(0, -hz + 2.6, Math.min(6, b.w - 4), 0.8, 1.05, '#8a6a4a', 'counter'); put(-hx + 0.6, 0, 0.5, Math.min(6, b.d - 3), 1.8, '#9a9a9a', 'shelf'); put(hx - 0.6, 1, 0.5, Math.min(5, b.d - 3), 1.8, '#9a9a9a', 'shelf'); put(0, hz - 1.6, 1.2, 1.2, 0.9, '#c9a165', 'crate'); }
    else if (f === 'school') { for (const z of [-0.8, 2.0]) for (const x of [-4, 0, 4, 8]) put(x, z, 1.4, 0.7, 0.75, '#b08a58', 'desk'); put(hx - 0.5, 0, 0.4, 3, 1.0, '#2c4a3c', 'board', false); }
    else if (f === 'church') { for (const z of [-2, 1, 4]) for (const x of [-2.2, 2.2]) put(x, z, 1.8, 0.5, 0.9, '#6a4a30', 'bench'); put(0, -hz + 1.6, 2.2, 1.0, 1.0, '#8a8a82', 'altar'); }
    else if (f === 'barn') { for (const [x, z] of [[-6, -3], [-5, 2], [6, -3], [7, 2.4]]) put(x, z, 1.5, 1.5, 1.3, '#c9a64a', 'bale'); put(0, -hz + 1.2, 3, 1.2, 1.2, '#7a5638', 'stall'); }
    else if (f === 'ware') { /* v410: the broken walls INSIDE warehouse / hangar rooms are gone (user) */ /* v394/v396: no brown pallet blocks, no sandbags inside: jagged broken walls only (user) */ put(hx - 1.2, 0, 1.4, 4, 3.2, '#7a8a96', 'rack'); put(-hx + 1.2, -3, 1.4, 4, 3.2, '#7a8a96', 'rack'); }
    else if (f === 'barracks') { for (const z of [-3, -0.5, 2, 4]) { put(-hx + 1.2, z, 2.0, 0.9, 0.55, '#6a7a5a', 'bed'); put(hx - 1.2, z, 2.0, 0.9, 0.55, '#6a7a5a', 'bed'); } }
    else if (f === 'clinic') {
      const P = (fl, x, z, w, d, h, c, k, solid = true) => { if (k === 'counter' || k === 'crate' || k === 'desk' || k === 'screen' || k === 'rack' || c === '#111418' || k === 'bench' || (k === 'shelf' && c === '#9a9a9a')) return; const y = b.fy + fl * (b.fh + SL), it = { x: b.x + x, z: b.z + z, y, w, d, h, c, k }; props.push(it); if (solid && h > 0.45) addS({ x0: it.x - w / 2, z0: it.z - d / 2, x1: it.x + w / 2, z1: it.z + d / 2, y0: y, y1: y + h, k: 'prop' }); };
      P(0, -3.5, 7.2, 5, 0.9, 1.1, '#e8eef2', 'counter'); for (const x of [3.2, 4.6]) P(0, x, 8.6, 1.0, 0.5, 0.9, '#6a8fb0', 'bench');   // reception desk and waiting chairs
      P(0, -12.4, -4.2, 0.9, 0.5, 1.7, '#cfd8dc', 'shelf');   // admission room 1
      P(0, -10, 0, 2.1, 1.0, 0.6, '#f2f5f7', 'bed'); P(0, -10, 2.2, 1.4, 0.9, 0.75, '#cfd8dc', 'table');   // admission room 2
      for (const [x, z] of [[-10.6, 5.4], [-7.4, 5.4], [-10.6, 8.4], [-7.4, 8.4]]) P(0, x, z, 2.1, 1.0, 0.6, '#f2f5f7', 'bed');   // ward
      P(0, 10, -4.8, 1.1, 2.4, 0.95, '#dfe7ea', 'table'); P(0, 12.8, -8.4, 0.6, 3.4, 1.6, '#9fb4bf', 'shelf'); P(0, 8.2, -8.6, 2.6, 0.7, 1.0, '#b8c6cc', 'counter');   // operation theatre: the table, instrument shelves
      /* v351: the second ward beds are gone: the stair is open from the ward */   // second ward (v264: the new stair from the garage-side door fills its south half)
      /* v379: the two big tables on the Sada Ghar second floor are gone (lobby + hall) */ P(1, -3.6, -4, 2.6, 0.9, 0.85, '#5a6a7a', 'bench'); P(1, 3.6, -4, 2.6, 0.9, 0.85, '#5a6a7a', 'bench');   // the lobby: a sofa each side and a table
      P(1, -12.9, 0, 0.9, 3.4, 0.85, '#5a6a7a', 'bench'); P(1, -11.4, -8.2, 2.8, 0.9, 0.85, '#5a6a7a', 'bench'); P(1, -9.8, 4.0, 2.8, 0.9, 0.85, '#5a6a7a', 'bench'); P(1, -13.1, 7.6, 0.5, 2.4, 1.8, '#7a5638', 'shelf');   // the big HALL (west end)
      P(1, 10.6, -8.3, 2.1, 1.1, 0.6, '#b9835a', 'bed'); P(1, 13.2, -5.4, 0.6, 1.6, 2.0, '#6a4a30', 'wardrobe');   // the bedroom (north east)
      P(1, 10.4, -2.3, 2.6, 0.9, 0.78, '#7a5a3a', 'desk'); P(1, 10.4, -2.6, 1.0, 0.1, 0.5, '#15181c', 'screen', false); P(1, 9.0, -2.3, 0.8, 0.5, 0.5, '#111418', 'crate'); P(1, 10.4, -1.1, 0.5, 0.5, 0.5, '#2a2d33', 'chair', false); P(1, 13.0, 1.8, 1.0, 2.1, 0.6, '#b9835a', 'bed'); P(1, 7.5, 1.2, 0.5, 1.8, 1.8, '#7a5638', 'shelf');   // HARIS'S GAME ROOM (desk, monitor, PC, bed)
    }
    else if (f === 'ghar') {
      const P = (fl, x, z, w, d, h, c, k, solid = true) => { if (k === 'counter' || k === 'crate' || k === 'desk' || k === 'screen' || k === 'rack' || c === '#111418' || k === 'bench' || (k === 'shelf' && c === '#9a9a9a')) return; const y = b.fy + fl * (b.fh + SL), it = { x: b.x + x, z: b.z + z, y, w, d, h, c, k }; props.push(it); if (solid && h > 0.45) addS({ x0: it.x - w / 2, z0: it.z - d / 2, x1: it.x + w / 2, z1: it.z + d / 2, y0: y, y1: y + h, k: 'prop' }); };
      P(0, 6, -7, 3.2, 1.0, 0.8, '#7a5a3a', 'table'); P(0, 1.5, -2, 2.6, 0.9, 0.85, '#5a6a7a', 'bench'); P(0, 9.5, -2, 2.6, 0.9, 0.85, '#5a6a7a', 'bench'); P(0, 6, 5.5, 1.8, 0.7, 0.75, '#a07848', 'table'); P(0, 11.2, 7.5, 0.6, 3, 1.6, '#6a4a30', 'shelf');   // the ground floor hall
      P(1, -7.5, -2, 3.0, 1.0, 0.8, '#7a5a3a', 'table'); P(1, -10.8, 0, 0.9, 3.4, 0.85, '#5a6a7a', 'bench'); P(1, -7.5, -7.8, 2.8, 0.9, 0.85, '#5a6a7a', 'bench'); P(1, -7.5, 4.2, 2.8, 0.9, 0.85, '#5a6a7a', 'bench'); P(1, -4.4, -8.4, 0.7, 1.2, 1.9, '#6a4a30', 'wardrobe');   // the big HALL (upstairs, west end)
      P(1, -0.8, -8, 2.1, 1.1, 0.6, '#b9835a', 'bed'); P(1, 1.0, -4, 0.6, 1.6, 2.0, '#6a4a30', 'wardrobe');   // room 1
      P(1, 4.6, -8, 2.1, 1.1, 0.6, '#b9835a', 'bed'); P(1, 6.4, -4, 0.6, 1.6, 2.0, '#6a4a30', 'wardrobe');   // room 2
      P(1, 9.4, -8.6, 2.6, 0.9, 0.78, '#7a5a3a', 'desk'); P(1, 9.4, -8.9, 1.0, 0.1, 0.5, '#15181c', 'screen', false); P(1, 8.1, -8.6, 0.8, 0.5, 0.5, '#111418', 'crate'); P(1, 9.4, -7.4, 0.5, 0.5, 0.5, '#2a2d33', 'chair', false); P(1, 11.2, -2.5, 1.0, 2.1, 0.6, '#b9835a', 'bed'); P(1, 8.0, 2.0, 0.5, 1.8, 1.8, '#7a5638', 'shelf');   // the last room: HARIS'S GAME ROOM (desk, monitor, PC, bed)
    }
    else if (f === 'shack') { put(-hx + 0.9, -hz + 0.8, 1.8, 0.9, 0.55, '#8a6a4a', 'bed'); put(hx - 0.8, hz - 0.7, 0.9, 0.9, 0.9, '#a07848', 'table'); }
  };
  for (const b of BUILDINGS) furn(b);
  // the bridge: a solid deck with rails, pylons in the river
  if (!GOJRA) { const z0 = BRIDGE.z - BRIDGE.w / 2, z1 = BRIDGE.z + BRIDGE.w / 2, y = BRIDGE.y; box(BRIDGE.xb, z0, BRIDGE.xa, z1, y - 0.5, y, 'deck'); box(BRIDGE.xb, z0, BRIDGE.xa, z0 + 0.25, y, y + 1.1, 'rail'); box(BRIDGE.xb, z1 - 0.25, BRIDGE.xa, z1, y, y + 1.1, 'rail');
    /* v301: the PYLONS in the river are solid now (a jeep or a bullet no longer drives through the visible concrete), the gaps between them stay open (9 m centres, 1.6 x 2 m) */
    for (let x = BRIDGE.xb + 2; x < BRIDGE.xa; x += 9) addS({ x0: x - 0.8, z0: BRIDGE.z - 1.0, x1: x + 0.8, z1: BRIDGE.z + 1.0, y0: -3.2, y1: y - 0.9, k: 'prop' }); }
  // outdoor props: containers, sandbags, barrels, crates, stacks of pipes
  const outside = [];
  const gmin = (x, z, w, d) => Math.min(cmbH(x, z), cmbH(x - w / 2, z - d / 2), cmbH(x + w / 2, z - d / 2), cmbH(x - w / 2, z + d / 2), cmbH(x + w / 2, z + d / 2));   // v391: the lowest ground under a prop's footprint: on a slope it sinks into the hill instead of hanging in the air
  const crate = (x, z, w = 1.3, d = 1.3, h = 1.3, c = '#9a6a3a', k = 'crate', y = null, solid = true) => { if (k === 'crate') return { x, z, y: 0, w, d, h, c, k };
    if (k === 'sandbag') { const HT = [1.2, 2.1, 0.9, 1.7, 1.1, 2.3, 1.5, 0.8], al = w >= d, L = Math.max(w, d), n = Math.max(2, Math.round(L)), sd = Math.abs(Math.round(x * 3 + z)) % 8; let last = null;   /* v397: no tan blocks: every sandbag / low-wall piece becomes a run of JAGGED BROKEN WALL (no rods) */
      for (let i = 0; i < n; i++) { const o = (i - (n - 1) / 2) * 1.0, bx = al ? x + o : x, bz = al ? z : z + o; if (distRoad(bx, bz) < 3.5) continue; last = crate(bx, bz, al ? 1.0 : 0.32, al ? 0.32 : 1.0, HT[(i + sd) % 8], '#b4b3ac', 'ruin'); } return last || { x, z, y: 0, w, d, h, c, k }; }   /* v391: no wooden crates on the map (user) */ const gy = y === null ? gmin(x, z, w, d) : y; const it = { x, z, y: gy, w, d, h, c, k }; props.push(it); if (solid) addS({ x0: x - w / 2, z0: z - d / 2, x1: x + w / 2, z1: z + d / 2, y0: gy - 0.4, y1: gy + h, k: 'prop', vault: (k === 'sandbag' || (k === 'ruin' && h <= 1.3)) ? 1 : 0 }); outside.push(it); return it; };
  const container = (x, z, along = 'x', c = '#c0482e', stack = 1) => { const w = along === 'x' ? 6.1 : 2.5, d = along === 'x' ? 2.5 : 6.1, gy = gmin(x, z, w, d); for (let s = 0; s < stack; s++) { const it = { x, z, y: gy + s * 2.6, w, d, h: 2.6, c: s ? '#2f5d8a' : c, k: 'container' }; props.push(it); addS({ x0: x - w / 2, z0: z - d / 2, x1: x + w / 2, z1: z + d / 2, y0: gy + s * 2.6 - (s ? 0 : 0.4), y1: gy + (s + 1) * 2.6, k: 'prop' }); } };
  // the base: a fence round the compound with a gate on the south side, sandbags, containers
  const FB = GOJRA ? { x0: 9e5, z0: 9e5, x1: 9e5 + 1, z1: 9e5 + 1, gate: [0, 1] } : { x0: 112, z0: -192, x1: 228, z1: -96, gate: [158, 174] };
  if (!GOJRA) padRect(FB.x0 + 5, FB.z0 + 5, FB.x1 - 5, FB.z1 - 5, BASE_Y);
  const fence = (x0, z0, x1, z1, h = 1.15, col = '#6c7078') => { if (GOJRA) return; { let lo = 1e9, hi = -1e9; for (let k = 0; k <= 12; k++) { const g = cmbH(x0 + (x1 - x0) * k / 12, z0 + (z1 - z0) * k / 12); lo = Math.min(lo, g); hi = Math.max(hi, g); } if (hi - lo > 2.5) return; }   /* v302: no fence on a hillside (it climbed the slope like a staircase and bots / players got stuck on it) */ fences.push({ x0, z0, x1, z1, h, col }); const alongX = Math.abs(z1 - z0) < 0.1, n = Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 6); for (let i = 0; i < n; i++) { const t0 = i / n, t1 = (i + 1) / n, ax = x0 + (x1 - x0) * t0, az = z0 + (z1 - z0) * t0, bx = x0 + (x1 - x0) * t1, bz = z0 + (z1 - z0) * t1, gy = Math.max(cmbH(ax, az), cmbH(bx, bz)); addS({ x0: Math.min(ax, bx) - (alongX ? 0 : 0.15), x1: Math.max(ax, bx) + (alongX ? 0 : 0.15), z0: Math.min(az, bz) - (alongX ? 0.15 : 0), z1: Math.max(az, bz) + (alongX ? 0.15 : 0), y0: gy - 1.5, y1: gy + h, k: 'fence', vault: 1 }); } };   /* v258: fences are LOW (1.15 m): you cannot walk through them and must VAULT them; gates and gaps let the bots through */
  const fenceGap = (x0, z0, x1, z1, g0, g1, h, col) => { const l = Math.hypot(x1 - x0, z1 - z0), f = (d) => [x0 + (x1 - x0) * d / l, z0 + (z1 - z0) * d / l]; const p0 = f(g0), p1 = f(g1); fence(x0, z0, p0[0], p0[1], h, col); fence(p1[0], p1[1], x1, z1, h, col); };
  fenceGap(FB.x0, FB.z0, FB.x1, FB.z0, 38, 54); fenceGap(FB.x0, FB.z0, FB.x0, FB.z1, 40, 56); fenceGap(FB.x1, FB.z0, FB.x1, FB.z1, 40, 56); fence(FB.x0, FB.z1, FB.gate[0], FB.z1); fence(FB.gate[1], FB.z1, FB.x1, FB.z1);   /* gates on all four sides (bots were stuck at the fence) */
  for (const [fx0, fz0, fx1, fz1] of FIELDS) { const w = fx1 - fx0, d = fz1 - fz0; fenceGap(fx0, fz0, fx1, fz0, w / 2 - 3, w / 2 + 3, 1.15, '#8a6a4a'); fenceGap(fx0, fz1, fx1, fz1, w / 2 - 3, w / 2 + 3, 1.15, '#8a6a4a'); fenceGap(fx0, fz0, fx0, fz1, d / 2 - 3, d / 2 + 3, 1.15, '#8a6a4a'); fenceGap(fx1, fz0, fx1, fz1, d / 2 - 3, d / 2 + 3, 1.15, '#8a6a4a'); }
  if (!GOJRA) for (const [x, z, a] of [[105, -170, 'z'], [235, -90, 'x'], [176, -100, 'x'], [160, -100, 'x'], [165, -186, 'x']]) { if (Math.abs(x - 105) < 1) continue; container(x, z, a, ['#6a7a5a', '#8a6a4a', '#5a6a7a'][Math.floor(R() * 3)]); }
  if (!GOJRA) for (let i = 0; i < 6; i++) container(236 + (i % 2) * 7, 126 + Math.floor(i / 2) * 7, 'x', ['#c0482e', '#2f5d8a', '#c9a22b', '#4a7a4a'][i % 4], i % 3 === 0 ? 2 : 1);   // the container yard (south east)
  if (!GOJRA) for (const [x, z] of [[118, -108], [214, -110], [124, -178], [220, -184]]) { crate(x, z, 1.6, 0.6, 0.9, '#a89a74', 'sandbag'); crate(x + 1.8, z, 1.6, 0.6, 0.9, '#a89a74', 'sandbag'); }
  // v237: broken walls (a high piece and a lower broken piece) round the base: walls you can jump over to get across or take cover
  if (!GOJRA) for (const [x, z, r] of [[132, -150, 0], [205, -135, 0], [200, -168, 1], [168, -176, 0], [128, -124, 1]]) { crate(x, z, r ? 0.45 : 3.4, r ? 3.4 : 0.45, 1.15, '#9a978f', 'sandbag'); crate(x + (r ? 0 : 3.6), z + (r ? 3.6 : 0), r ? 0.45 : 2.2, r ? 2.2 : 0.45, 0.75, '#9a978f', 'sandbag'); }
  // three concrete towers: closed shaft, a door at the bottom, a spiral staircase inside, a flat roof with a parachute and a flag
  const tower = (x, z, flag, nSt = TW.n, yFix) => {
    const y0 = yFix !== undefined ? yFix : Math.round(rawH(x, z) * 10) / 10; padRect(x - 7, z - 7, x + 7, z + 7, y0);
    const gy = y0, ST = TW.ST, n = nSt, H2 = n * ST, py = gy + H2, a = TW.a, K = TW.K, S2 = TW.S2, O = TW.O, dph = 2 * Math.PI / TW.per;   // phi = the angle round the shaft: 0 = the door side (south), growing to the east, north, west...
    const W = (x0, z0, x1, z1, ya, yb, k = 'prop') => addS({ x0: x + x0, z0: z + z0, x1: x + x1, z1: z + z1, y0: ya, y1: yb, k });
    // the round wall: a ring of small cells (the collision is boxes, the drawing in battlemap.js is a real cylinder)
    { const wins = flag === 'silo' ? [] : towerWins(gy, n), rc = S2 + 0.3, cell = 0.3, nn = 60; for (let q = 0; q < nn; q++) { const f = q * 2 * Math.PI / nn, cx = Math.sin(f) * rc, cz = Math.cos(f) * rc, door = cz > 0 && Math.abs(cx) < 1.45; const yb = door ? gy + 2.9 : gy - 1, fa = Math.atan2(cx, cz), ws = wins.filter((w) => { let d = (fa - w.ph) % (2 * Math.PI); if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; return Math.abs(d) < w.hw + 0.05; });   // cells in front of a window are split: wall below the sill, wall above the lintel
      let cur = yb; for (const w of ws) { if (w.y0 > cur) W(cx - cell, cz - cell, cx + cell, cz + cell, cur, w.y0); cur = w.y1; } { let dl = (fa - TW.ledge) % (2 * Math.PI); if (dl > Math.PI) dl -= 2 * Math.PI; if (dl < -Math.PI) dl += 2 * Math.PI; W(cx - cell, cz - cell, cx + cell, cz + cell, cur, Math.abs(dl) < TW.lhw + 0.04 ? py - 0.3 : py + 1.2); } } }   // the door is on the south side, 2.9 m high; v251: a LEDGE on the east side of the roof: no parapet there, you walk off the edge
    W(O - 0.1, -0.85, O + 2.2, 0.85, py - 0.62, py - 0.3, 'floor');   /* v300: a small LEDGE platform sticking out of the roof wall: walk out on it and step off the end */
    /* v503 LADDERS (instead of the spiral stair): the shaft is now EMPTY. A floor (landing) every ~6 m, each with a hatch; a ladder climbs from one landing up through the hatch of the next. The ladders alternate: north wall, south wall, north wall ... so you cross each landing to reach the next ladder. The floors are the same 0.8 m cells the roof always used (a hatch is two cells wide, two deep: x -0.8..0.8 and z 2.4..4.0 on the south side, -4.0..-2.4 on the north). The last ladder comes out through a hatch in the roof. */
    const nseg = 2   /* v504: only TWO floors (ground to the middle landing, middle to the roof): two long ladders */, seg = H2 / nseg, lads = [];
    for (let k = 0; k < nseg; k++) { const phi = k % 2 === 0 ? Math.PI : 0, sn = Math.sin(phi), cs = Math.cos(phi); lads.push({ k, phi, x: x + sn * TW.LR, z: z + cs * TW.LR, fx: x + sn * TW.LF, fz: z + cs * TW.LF, ex: x + sn * TW.LE, ez: z + cs * TW.LE, tx: x + sn * TW.LT, tz: z + cs * TW.LT, dx: sn, dz: cs, y0: gy + k * seg, y1: gy + (k + 1) * seg }); }
    for (let k = 1; k <= nseg; k++) { const yL = gy + k * seg, hz = lads[k - 1].dz;   // landing k (k = nseg is the roof) has the hatch of ladder k - 1
      for (let ix = -5; ix < 5; ix++) for (let iz = -5; iz < 5; iz++) { const cx = ix * 0.8 + 0.4, cz = iz * 0.8 + 0.4, r = Math.hypot(cx, cz); if (r > S2 + 0.35) continue; if (Math.abs(cx) < 0.5 && cz * hz > 3.0) continue; W(cx - 0.4, cz - 0.4, cx + 0.4, cz + 0.4, yL - 0.3, yL, 'floor'); }
      /* v508: the hatch is SMALLER (x -0.8..0.8, z 3.2..4.0 from the centre: just the ladder) and FENCED on the three open sides by a 1.2 m solid rail, so nobody walks or runs into it: the whole rest of the landing is a safe, solid floor. You go down by standing at the rail and pressing F. */
      { const zr = (a, b) => (hz > 0 ? [a, b] : [-b, -a]); let [za, zb] = zr(3.06, 3.2); W(-0.87, za, 0.87, zb, yL, yL + 1.2, 'wall'); [za, zb] = zr(3.06, 4.05); W(-0.87, za, -0.8, zb, yL, yL + 1.2, 'wall'); W(0.8, za, 0.87, zb, yL, yL + 1.2, 'wall'); } }
    props.push({ x, z, y: gy, w: 2 * O, d: 2 * O, h: H2, c: '#a5a59f', k: 'tower', flag });
    return { x, z, gy, py, n, step: ST, flag, a, isT: 1, nseg, seg, lads };
  };
  /* v300: the Pakistani-flag tower and the 'us' tower were built INTO the military hill: the base ground (14 m higher) buried the 'us' tower and walled off the door of the flag tower, so nobody could reach their stairs. Each tower now takes the nearest FLAT, free spot (no building ground, no road, no steep slope) to where it used to stand. */
  const towerSpot = (x, z) => {
    const free = (px, pz) => { for (const p of PADS) if (px > p.x0 - 18 && px < p.x1 + 18 && pz > p.z0 - 18 && pz < p.z1 + 18) return false;
      const c0 = rawH(px, pz); if (c0 < 2 || distRoad(px, pz) < 12 || Math.abs(px) > H - 60 || Math.abs(pz) > H - 60) return false;
      for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; if (Math.abs(rawH(px + Math.cos(a) * 13, pz + Math.sin(a) * 13) - c0) > 2.2) return false; } return true; };
    if (free(x, z)) return [x, z];
    for (let r = 10; r <= 160; r += 10) for (let k = 0; k < 16; k++) { const px = Math.round(x + Math.cos(k * Math.PI / 8) * r), pz = Math.round(z + Math.sin(k * Math.PI / 8) * r); if (free(px, pz)) return [px, pz]; }
    return [x, z]; };
  const towers = GOJRA ? (YARD_ON ? SILOS.map((q) => tower(YARD.x + q.u, YARD.z + q.v, 'silo', Math.round(q.h / TW.ST))) : []) : [   /* v827: Gojra's two yard silos ARE tall towers (the default map's build: door, hollow shaft, landings, ladders, roof hatch) */ tower(...towerSpot(116, -186), 'pk'), tower(...towerSpot(212, -128), 'us'), tower(...towerSpot(0, -120), 'ps'), tower(128, -110, 'pk', 240, BASE_Y)];   // v335: the 4th tower: the TALLEST (240 steps = 72 m, ten turns) on the military hill; the zip line starts from its roof ledge
  /* v564 WATCH TOWERS (the user's watch_tower.glb): a 5.7 m tower, a cabin on four pillars, a steep stair to the doorway (the door is removed), open windows with a 1.14 m sill. You climb the stair, step in, crouch behind the sill to hide, or stand and shoot out of the windows. Placed on flat open ground away from roads, houses, fields and the river with their own seeded random numbers. Local frame: origin = the middle of the cabin at ground level, the stair runs towards +z; rot 0..3 turns it by 90 degrees (every solid stays an axis aligned box). */
  const wtowers = [], WTD = 5.67;   /* v566: the whole tower is TWICE as tall (11.3 m): the cabin + upper stair of the model are lifted by WTD, four legs with cross beams carry it, the stair goes on down to the ground (about 7.6 m long), banisters on both sides */
  WTPOS.length = 0; { const RT = seeded(5640), cabin = (x, z, rot, gy) => {
      const th = rot * Math.PI / 2, c = Math.round(Math.cos(th)), sn = Math.round(Math.sin(th)), out = [], vis = [];
      const MX = (a) => a > 0.6 ? a + 1.0 : a;   /* v578: the door and the stair are ONE METRE WIDER (2.1 m): everything on the right of x 0.6 moves 1 m right, the drawn model gets the same stretch in battlemap.js */
      const vb = (lx0, lz0, lx1, lz1, y0, y1, col) => { lx0 = MX(lx0); lx1 = MX(lx1); const xs = [lx0, lx1].flatMap((a) => [lz0, lz1].map((b) => [x + a * c - b * sn, z + a * sn + b * c])); vis.push([Math.min(...xs.map((q) => q[0])), gy + y0, Math.min(...xs.map((q) => q[1])), Math.max(...xs.map((q) => q[0])), gy + y1, Math.max(...xs.map((q) => q[1])), col]); };   // a drawn-only box (legs, beams, banister)
      const sol = (lx0, lz0, lx1, lz1, y0, y1, k, ex) => { lx0 = MX(lx0); lx1 = MX(lx1); if (k === 'step') y0 = Math.max(y0, y1 - 0.25);   /* v578: a stair tread is a thin plank (the stair is open underneath): bullets fly through the gap between the pillars under the stair */
        const xs = [lx0, lx1].flatMap((a) => [lz0, lz1].map((b) => [x + a * c - b * sn, z + a * sn + b * c])), o = { x0: Math.min(...xs.map((q) => q[0])), x1: Math.max(...xs.map((q) => q[0])), z0: Math.min(...xs.map((q) => q[1])), z1: Math.max(...xs.map((q) => q[1])), y0: gy + y0, y1: gy + y1, k, wt: 1, ...ex }; out.push(o); return o; };
      const D = WTD, HX = 1.35, HZ = 1.09, FL = 3.06 + D, SILL = 4.2 + D, LIN = 5.2 + D, TOP = 5.4 + D, T = 0.2;
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) sol(sx > 0 ? HX - T : -HX, sz > 0 ? HZ - T : -HZ, sx > 0 ? HX : -HX + T, sz > 0 ? HZ : -HZ + T, -0.6, FL - 0.2, 'wall');   // the four pillars
      sol(-HX, -HZ, HX, HZ, FL - 0.21, FL, 'floor');   // the cabin floor
      // low walls (the sill) all round, except the doorway (x 0.05 .. 1.15) in the front wall
      sol(-HX, HZ - T, 0.05, HZ, FL, SILL, 'wall'); sol(1.15, HZ - T, HX, HZ, FL, SILL, 'wall');   // front
      sol(-HX, -HZ, HX, -HZ + T, FL, SILL, 'wall'); sol(-HX, -HZ, -HX + T, HZ, FL, SILL, 'wall'); sol(HX - T, -HZ, HX, HZ, FL, SILL, 'wall');   // back and the two sides
      // window posts (sill to lintel); the windows between them are open: you see and shoot through them
      for (const [a0, a1] of [[-HX, -1.15], [-0.25, 0.05], [1.15, HX]]) { sol(a0, HZ - T, a1, HZ, SILL, LIN, 'wall'); sol(a0, -HZ, a1, -HZ + T, SILL, LIN, 'wall'); }
      for (const sx of [-1, 1]) for (const [a0, a1] of [[-HZ, -0.79], [0.81, HZ]]) sol(sx > 0 ? HX - T : -HX, a0, sx > 0 ? HX : -HX + T, a1, SILL, LIN, 'wall');
      for (const [a0, b0, a1, b1] of [[-HX, HZ - T, HX, HZ], [-HX, -HZ, HX, -HZ + T], [-HX, -HZ, -HX + T, HZ], [HX - T, -HZ, HX, HZ]]) sol(a0, b0, a1, b1, LIN, TOP, 'wall');   // the lintel band: a ring round the cabin (no solid over the open middle)
      sol(-1.61, -1.39, 1.61, 1.39, TOP, 5.67 + D, 'roof', { flat: 1 });   // the roof slab (nobody can stand on it: no way up)
      // the stair: the model's own 14 treads (rise 0.2, run 0.14, a 0.18 foot step in front) now start at height D, 28 more treads carry it down to the ground; a banister on both sides
      const zF = (i) => 1.5 - 0.1408 * i + 1.92, last = 13, RUN = 0.1408, treads = [];   // treads: [z0, z1, top] of every step, the top one first
      sol(0.01, 3.42, 1.11, 3.66, -0.4, 0.18 + D, 'step'); treads.push([3.42, 3.66, 0.18 + D]);
      for (let i = 0; i <= last; i++) { const z0 = i === last ? HZ : zF(i) - RUN, top = 0.36 + 0.2 * i + D; sol(0.01, z0, 1.11, zF(i), -0.4, top, 'step'); treads.push([z0, zF(i), top]); }
      for (let j = 1; j <= 28; j++) { const z0 = 3.66 + RUN * (j - 1), z1 = 3.66 + RUN * j, top = D + 0.18 - 0.2 * j; sol(0.01, z0, 1.11, z1, -0.4, top, 'step'); treads.push([z0, z1, top]); }
      treads.sort((a, b) => a[0] - b[0]);
      for (const [xa, xb] of [[-0.1, 0.01], [1.11, 1.22]]) for (const [z0, z1, top] of treads) sol(xa, z0, xb, z1, top - 0.15, top + 1.05, 'wall', { rail: 1 });   // banister: you cannot walk off the side of the stair
      for (const [z0, z1, top] of treads) if (top < D) { vb(0.01, z0, 1.11, z1 + 0.01, top - 0.07, top, '#7a5c3c'); vb(-0.02, z0, 0.1, z1 + 0.01, top - 0.34, top - 0.05, '#5d4630'); vb(1.02, z0, 1.13, z1 + 0.01, top - 0.34, top - 0.05, '#5d4630'); }   // the new lower treads + two side boards (the model draws the upper ones)
      for (const [xa, xb] of [[-0.1, 0], [1.12, 1.22]]) for (let i = 0; i < treads.length; i += 2) { const [z0, , top] = treads[i], [, z1, tl] = treads[Math.min(i + 1, treads.length - 1)]; vb(xa, z0, xb, z1, tl + 0.96, top + 1.06, '#8a6a46'); vb(xa, z0, xb, z1, tl + 0.48, top + 0.55, '#8a6a46'); if (i % 4 === 0) vb(xa - 0.01, z0 + 0.02, xb + 0.01, z0 + 0.12, top - 0.3, top + 1.06, '#6d5236'); }   // banister: a stepped hand rail + a mid rail, a post every 4 treads
      // the four legs and the cross beams under the cabin (the model's own legs now stand at height D)
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) vb(sx > 0 ? HX - 0.22 : -HX + 0.02, sz > 0 ? HZ - 0.22 : -HZ + 0.02, sx > 0 ? HX - 0.02 : -HX + 0.22, sz > 0 ? HZ - 0.02 : -HZ + 0.22, -0.3, D + 0.08, '#6d5236');
      for (const f of [0.34, 0.68]) { const y = D * f; vb(-HX + 0.02, HZ - 0.2, HX - 0.02, HZ - 0.05, y, y + 0.14, '#7a5c3c'); vb(-HX + 0.02, -HZ + 0.05, HX - 0.02, -HZ + 0.2, y, y + 0.14, '#7a5c3c'); vb(-HX + 0.05, -HZ + 0.02, -HX + 0.2, HZ - 0.02, y, y + 0.14, '#7a5c3c'); vb(HX - 0.2, -HZ + 0.02, HX - 0.05, HZ - 0.02, y, y + 0.14, '#7a5c3c'); }
      out.vis = vis;
      return out; };
    const sameM = (x, z) => BUILDINGS.some((o) => Math.abs(o.x - x) < o.w / 2 + 11 && Math.abs(o.z - z) < o.d / 2 + 11);
    for (let tries = 0; tries < 6000 && wtowers.length < (GOJRA ? 0 : 9); tries++) {
      const x = Math.round((RT() * 2 - 1) * (H - 70)), z = Math.round((RT() * 2 - 1) * (H - 70)), rot = Math.floor(RT() * 4), th = rot * Math.PI / 2, c = Math.round(Math.cos(th)), sn = Math.round(Math.sin(th));
      const cx = x - 3.0 * sn, cz = z + 3.0 * c;   // the middle of tower + (now longer) stair
      if (distRoad(cx, cz) < 12 || Math.abs(cx - riverX(cz)) < 34 || inField(cx, cz, 16) || sameM(cx, cz) || sameM(x - 6.5 * sn, z + 6.5 * c)) continue;
      if (cx > FB.x0 - 14 && cx < FB.x1 + 14 && cz > FB.z0 - 14 && cz < FB.z1 + 14) continue; if (cx > BRIDGE.xb - 20 && cx < BRIDGE.xa + 20 && Math.abs(cz - BRIDGE.z) < 24) continue;
      if ([[116, -186], [212, -128], [0, -120], [128, -110]].some(([tx, tz]) => Math.hypot(tx - cx, tz - cz) < 28) || wtowers.some((o) => Math.hypot(o.x - x, o.z - z) < 70)) continue;
      const h0 = rawH(x, z); if (h0 < 2 || h0 > 20) continue; let flat = true; for (const [a, b] of [[-2, -1.6], [3, -1.6], [-2, 4], [3, 4], [0, 1.2], [0, 6], [0, 8], [1, 8.2], [-1, 8.2], [2.1, 8.2]]) { const X = x + a * c - b * sn, Z = z + a * sn + b * c; if (Math.abs(rawH(X, Z) - h0) > 0.9) flat = false; } if (!flat) continue;
      const gy = Math.round(h0 * 10) / 10; { const q = [[-2.4, -2.2], [3.5, 8.3]].map(([a, b]) => [x + a * c - b * sn, z + a * sn + b * c]); padRect(Math.min(q[0][0], q[1][0]), Math.min(q[0][1], q[1][1]), Math.max(q[0][0], q[1][0]), Math.max(q[0][1], q[1][1]), gy); }
      WTPOS.push({ x, z, c, s: sn }); { const so = cabin(x, z, rot, gy); wtowers.push({ x, z, rot, gy, fy: gy + 3.06 + WTD, dy: WTD, solids: so, vis: so.vis }); } }
    for (const t of wtowers) for (const q of t.solids) addS(q); }
  /* v565 TALL-GRASS PATCHES (PUBG hiding grass): ~12 round patches of waist-high grass on gentle meadow ground; a CROUCHING or PRONE player inside one is hard to see (the grass is drawn in battlemap.js, the bots see a prone player in it only from a few metres: see grassHide).  Own random numbers. */
  const grass = []; { const RG = seeded(5641);
    /* v579: every patch is 6x BIGGER in area (radius x 2.45: 20 - 29 m) and the dry river bed gets 6 patches 7x the old size (radius 26) */
    const GK = 2.45, GSP = 6;   /* v622: none sits in the open ground between the military hill and the east town: the grass is thousands of triangles per patch and that view already holds the most */
    /* v582: the river bed is no longer 6 round patches: it is one long strip (inRiverGrass, see above) */
    for (let tries = 0; tries < 30000 && grass.length < (GOJRA ? 0 : 12); tries++) {
      const r = (8 + RG() * 4) * GK, x = Math.round((RG() * 2 - 1) * (H - 45)), z = Math.round((RG() * 2 - 1) * (H - 45)), h0 = rawH(x, z);
      if (h0 < 0.8 || h0 > 24 || (x > 90 && x < 205 && z > 15 && z < 125) || Math.hypot(x - 96, z - 46) < r + 20 || distRoad(x, z) < r * 0.5 + 4 || Math.abs(x - riverX(z)) < r + 14 || inField(x, z, r * 0.6 + 6) || onPad(x, z, r * 0.6 + 3) || (x > FB.x0 - r * 0.6 - 8 && x < FB.x1 + r * 0.6 + 8 && z > FB.z0 - r * 0.6 - 8 && z < FB.z1 + r * 0.6 + 8) || (x > BRIDGE.xb - r - 8 && x < BRIDGE.xa + r + 8 && Math.abs(z - BRIDGE.z) < r + 12)) continue;
      let flat = true; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (Math.abs(rawH(x + a * r * 0.5, z + b * r * 0.5) - h0) > 3.2) flat = false; if (!flat) continue;
      if ([[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => fbm((x + a * r * 0.5) * 0.013 + 40, (z + b * r * 0.5) * 0.013 - 17, 91, 3) > 0.45)) continue;   /* only on GREEN ground (the map paints grey concrete where this noise is high) */
      if (grass.some((o) => Math.hypot(o.x - x, o.z - z) < o.r + r + GSP)) continue; grass.push({ x, z, r }); }
  if (GOJRA) { for (const g of GJ.grass) grass.push(g); if (VILLAGE_ON) for (const g of VIL.grass) grass.push(g); } else grass.push({ x: 96, z: 46, r: 15 });   /* v696: + the village's two cane / maize patches */   /* v631: the old school site across from Sada Ghar: a small grass patch (battlemap.js scales the tuft count down for patches smaller than the usual 20 - 29 m) */
 }
  // big round things: a silo and a windmill on the farm, fuel tanks and a chimney in the yard (a solid box each; battlemap.js draws them round)
  const round = (x, z, r, h, c, t) => { const gy = cmbH(x, z); padRect(x - r - 2, z - r - 2, x + r + 2, z + r + 2, Math.round(rawH(x, z) * 10) / 10); const y = Math.round(rawH(x, z) * 10) / 10; props.push({ x, z, y, w: 2 * r, d: 2 * r, h, c, k: 'round', t, r }); addS({ x0: x - r * 0.9, z0: z - r * 0.9, x1: x + r * 0.9, z1: z + r * 0.9, y0: y - 1, y1: y + h, k: 'prop' }); };
  if (!GOJRA) { round(-198, 52, 3.2, 13, '#b8bcc2', 'silo'); round(-128, 84, 2.4, 14, '#d8d0c0', 'windmill'); }
  if (!GOJRA) { for (const [x, z] of [[140, 205], [140, 224], [121, 214]]) round(x, z, 5, 8, '#c9ccd0', 'tank'); round(222, 196, 1.6, 26, '#9a6a5a', 'chimney'); }
  /* v368 HILL CLIPPING: the DRAWN ground is a triangle mesh (5 m cells on phones, 4 / 3 m on a laptop) and a cell next to a house mixes in vertices from OUTSIDE the flat building site, so on a slope the ground beside a wall ended up up to 0.9 m too low (floating house) or 0.75 m too high (ground inside the wall and the doorway). Every flat site now grows by up to 3 m on each side (never into a neighbouring site: half the free gap) so the mesh cells touching the walls are fully flat. */
  for (const p of PADS) { if (!p.bld) continue;
    const grow = (side) => { let g = 3.0; for (const q of PADS) { if (q === p) continue;
        if (side === 'x1' && q.z0 < p.z1 && q.z1 > p.z0 && q.x0 >= p.x1 - 0.01) g = Math.min(g, (q.x0 - p.x1) / 2 - 0.1);
        else if (side === 'x0' && q.z0 < p.z1 && q.z1 > p.z0 && q.x1 <= p.x0 + 0.01) g = Math.min(g, (p.x0 - q.x1) / 2 - 0.1);
        else if (side === 'z1' && q.x0 < p.x1 && q.x1 > p.x0 && q.z0 >= p.z1 - 0.01) g = Math.min(g, (q.z0 - p.z1) / 2 - 0.1);
        else if (side === 'z0' && q.x0 < p.x1 && q.x1 > p.x0 && q.z1 <= p.z0 + 0.01) g = Math.min(g, (p.z0 - q.z1) / 2 - 0.1); }
      return Math.max(0, g); };
    p.gx1 = grow('x1'); p.gx0 = grow('x0'); p.gz1 = grow('z1'); p.gz0 = grow('z0'); }
  for (const p of PADS) if (p.bld) { p.x1 += p.gx1; p.x0 -= p.gx0; p.z1 += p.gz1; p.z0 -= p.gz0; p.bld = 0; }
  // ---- forests: jittered grid, density from noise, kept off roads, buildings and the river
  const CELL = 6; let treeN = 0, treeKeep = 0, treeKeep2 = 0;
  if (!GOJRA) for (let gx = -H + 14; gx < H - 14; gx += CELL) for (let gz = -H + 14; gz < H - 14; gz += CELL) {
    const x = gx + R() * CELL, z = gz + R() * CELL, f = fbm(x * 0.011 + 5, z * 0.011 - 3, 41, 3), dr = Math.abs(x - riverX(z));
    let p = smooth(0.40, 0.60, f) * 0.95 + 0.05 + (dr > 14 && dr < 44 ? 0.2 : 0); p *= 0.14; { let hb = 0; for (let hi = 0; hi < HILLS.length; hi++) { const q = HILLS[hi]; if (q[2] > 10) hb = Math.max(hb, Math.exp(-(((x - q[0]) ** 2 + (z - q[1]) ** 2) / (2 * (q[3] * 1.5) ** 2)))); } const rim = Math.max(Math.abs(x), Math.abs(z)); p *= 1 + hb * 0.8 + (rim > 195 ? 0.45 : 0); }   /* v622 FOREST BELTS: the new hills' flanks and the outer ring of the map get about 1.5 x the trees (cover on the way up and round the edge; kept modest so the drawn triangles do not rise) */
    if (R() > p) continue;
    if (distRoad(x, z) < 4 || onPad(x, z, 9) || inField(x, z, 4) || (x > BRIDGE.xb - 8 && x < BRIDGE.xa + 8 && Math.abs(z - BRIDGE.z) < 9)) continue;
    if (x > FB.x0 - 2 && x < FB.x1 + 2 && z > FB.z0 - 2 && z < FB.z1 + 2) continue;
    const gy = cmbH(x, z); if (gy < -0.2) continue;
    const pine = gy > 11 || f > 0.56 ? R() < 0.82 : R() < 0.3, s = (pine ? 1.5 : 1.3) + R() * 1.0;
    const rr = R() * 6.28; if (treeN++ & 1) continue; if ((treeKeep++ % 5) === 4) continue;   /* v525: 20% fewer trees (every 5th of the remaining ones; decided AFTER all random draws so nothing else moves) */ const short = (treeKeep & 1) === 0; if ((treeKeep2++ % 5) === 4) continue;   /* v748: another 20% fewer trees (drawn after every random number) */   /* v525: half of the trees are 40% shorter so they stop blocking the view */   // v291: half the trees (every second one is skipped AFTER its random numbers are drawn, so nothing else on the map moves)
    const tsl = Math.hypot(cmbH(x + 0.6, z) - cmbH(x - 0.6, z), cmbH(x, z + 0.6) - cmbH(x, z - 0.6)) / 1.2; trees.push({ x, z, s: short ? s * 0.6 : s, pine, y: gy - Math.min(0.55, tsl * 0.5), r: rr });   /* v368: on a steep slope the trunk is sunk so its downhill side does not float */ { const hw = 0.3 + 0.13 * (short ? s * 0.6 : s); addS({ x0: x - hw, z0: z - hw, x1: x + hw, z1: z + hw, y0: gy - 0.6, y1: gy + (short ? 4.2 : 7), k: 'tree' }); }   /* v448: the solid trunk grows with the tree (0.47 - 0.63 m, was a fixed 0.32): characters no longer sink into the thick trunks / low branches */
  }
  if (GOJRA) {   /* v633: Jinnah Park's trees (and an avenue round it) + the park benches */
    let gtI = 0; for (const [x, z, sc, pine] of GJ.trees) { if ((gtI++ % 5) === 4) continue; const gy = cmbH(x, z); trees.push({ x, z, s: sc, pine, y: gy, r: R() * 6.28 }); const hw = 0.3 + 0.13 * sc; addS({ x0: x - hw, z0: z - hw, x1: x + hw, z1: z + hw, y0: gy - 0.6, y1: gy + 7, k: 'tree' }); }   /* v638: the Gojra trees now have a SOLID trunk (they had none: cars, bikes, players and bots drove / walked straight through them), the same trunk the default map's trees have */
    /* v635 the walled yard behind the mosque: tiled area (46 m) then dirt ground; two big black gates, open, in the end wall facing POLICE STATION ROAD; the wall is 2.4 m (you enter by the gates or through the mosque's east door) */
    { const Y = GJ.yard, wallC = '#d9ccb0', W = (x0, z0, x1, z1, h, c, k = 'barrier', vt = 0) => { const x = (x0 + x1) / 2, z = (z0 + z1) / 2, gy = cmbH(x, z), it = { x, z, y: gy, w: x1 - x0, d: z1 - z0, h, c, k }; props.push(it); addS({ x0, z0, x1, z1, y0: gy, y1: gy + h, k: 'prop', vault: vt }); };
      /* v652: the two 94 m yard walls are BROKEN into pieces (user: 'long walls ... break them at some points so you can peek, shoot or jump'): tall 2.4 m pieces, LOW 1.0 m pieces (vault over them with JUMP, crouch and shoot over them), 1.7 m stubs (peek round / over, too high to jump) and open gaps; the two walls are cut at different places */
      const CUT = (zc, list) => { let x = Y.tx0; for (const [len, t] of list) { const x1 = Math.min(x + len, Y.dx1); if (t === 'T') W(x, zc - 0.2, x1, zc + 0.2, 2.4, wallC); else if (t === 'L') W(x, zc - 0.2, x1, zc + 0.2, 1.0, '#cfc2a6', 'barrier', 1); else if (t === 'M') W(x, zc - 0.2, x1, zc + 0.2, 1.7, '#d3c6aa'); x = x1; } };
      CUT(Y.z0, [[13, 'T'], [3.5, 'L'], [9.5, 'T'], [2.5, 'M'], [3, 'G'], [13.5, 'T'], [3.5, 'L'], [10.5, 'T'], [2.5, 'M'], [2.5, 'L'], [13, 'T'], [3.5, 'G'], [11.5, 'T'], [2, 'T']]);
      CUT(Y.z1, [[7, 'T'], [3.5, 'G'], [12.5, 'T'], [3, 'L'], [2, 'M'], [12, 'T'], [3.5, 'L'], [11.5, 'T'], [3, 'G'], [13, 'T'], [3.5, 'L'], [2.5, 'M'], [12, 'T'], [3, 'L'], [2, 'T']]);
      const gx0 = Y.dx1 - 0.25, gx1 = Y.dx1 + 0.25; let zc = Y.z0; for (const [b0, b1] of Y.bays) { W(gx0, zc, gx1, b0, 3.0, wallC); zc = b1; } W(gx0, zc, gx1, Y.z1, 3.0, wallC);
      for (const [b0, b1] of Y.bays) for (const [zz, sg] of [[b0, 1], [b1, -1]]) { W(Y.dx1 - 0.45, zz - 0.45, Y.dx1 + 0.45, zz + 0.45, 3.6, '#e4dccb', 'pillar'); W(Y.dx1 - 3.0, zz + sg * 0.62 - 0.06, Y.dx1 - 0.5, zz + sg * 0.62 + 0.06, 2.5, '#101215', 'gate'); }   // the black leaves, swung open against the pillars
      if (0) /* v748: park benches removed from the map */ for (const [bx, bz, al] of [[GJ.path.x + 3.2, -120, 0], [GJ.path.x + 3.2, -100, 0], [GJ.smallPark[0] + 10, GJ.smallPark[3] - 2, 1], [GJ.smallPark[2] - 10, GJ.smallPark[3] - 2, 1], [GJ.smallPark[0] + 10, GJ.smallPark[1] + 2, 1], [GJ.smallPark[2] - 10, GJ.smallPark[1] + 2, 1]]) { const it = { x: bx, z: bz, y: cmbH(bx, bz), w: al ? 1.8 : 0.5, d: al ? 0.5 : 1.8, h: 0.9, c: '#6a4a30', k: 'bench' }; props.push(it); addS({ x0: it.x - it.w / 2, z0: it.z - it.d / 2, x1: it.x + it.w / 2, z1: it.z + it.d / 2, y0: it.y, y1: it.y + 0.9, k: 'prop' }); } }
    /* v643 THE STREET BLOCK'S OUTDOOR PROPS (pubgblock.js draws them): jersey barriers (vault over them), broken concrete yard walls, corrugated sheds, the power poles */
    GJ.street = makeStreet((x, z, r) => solids.some((q) => q.x1 > x - r && q.x0 < x + r && q.z1 > z - r && q.z0 < z + r && q.y1 - q.y0 > 0.2), cmbH);   /* v652: a few PUBG-style obstacles on the streets (barrier chicanes, kerb blocks, crate / barrel heaps) */
    for (const BK of VILLAGE_ON ? [GJ.block, GJ.cine, GJ.street, VIL.bk] : [GJ.block, GJ.cine, GJ.street]) { const S3 = (x0, z0, x1, z1, h, vault, d0 = 0) => { const gy = cmbH((x0 + x1) / 2, (z0 + z1) / 2); addS({ x0, z0, x1, z1, y0: gy - 0.5 + d0, y1: gy + h, k: 'prop', vault: vault ? 1 : 0 }); };
      for (const [k, x, z] of BK.clutter) { const r = k === 'crate' ? 0.5 : k === 'barrel' ? 0.35 : 0; if (r) S3(x - r, z - r, x + r, z + r, k === 'crate' ? 0.9 : 0.95, k === 'crate'); }
      for (const [x, z, al] of BK.barriers) { const w = al === 'x' ? 3.0 : 0.6, d = al === 'x' ? 0.6 : 3.0; S3(x - w / 2, z - d / 2, x + w / 2, z + d / 2, 0.85, 1); }
      for (const [x0, z0, x1, z1, h] of BK.walls) S3(x0, z0, x1, z1, h, h <= 1.3);
      for (const [x, z, w, d, , h] of BK.sheds) S3(x - w / 2, z - d / 2, x + w / 2, z + d / 2, h, 0);
      for (const [x, z] of BK.poles) S3(x - 0.14, z - 0.14, x + 0.14, z + 0.14, 11, 0); }
    /* v668 BROKEN STONE WALLS: free-standing ruins of old yard walls behind some stone houses (gojra.js makeRuins; pubgblock.js draws them): every chunk is a collision box, one of 1.3 m or lower can be vaulted */
    GJ.ruins = makeRuins((x, z, r) => solids.some((q) => q.x1 > x - r && q.x0 < x + r && q.z1 > z - r && q.z0 < z + r && q.y1 - q.y0 > 0.2), cmbH, YARD_ON ? yardRuinSpots() : []);   /* v732: 1 in 5 at the doors, the rest between compounds + on the yard approaches */
    for (const [x0, z0, x1, z1, h] of GJ.ruins.chunks) { const gy = cmbH((x0 + x1) / 2, (z0 + z1) / 2); addS({ x0, z0, x1, z1, y0: gy - 0.5, y1: gy + h, k: 'prop', vault: h <= 1.3 ? 1 : 0 }); }
    if (VILLAGE_ON) {   /* v696 THE VILLAGE: shade trees (solid trunks like the park trees, no random numbers drawn) + the walls, gates, arcade, shed, water wheel, straw, cots, pumps and troughs as collision boxes */
      let vtI = 0; for (const [x, z, sc, pine] of VIL.trees) { if ((vtI++ % 5) === 4) continue; const gy = cmbH(x, z); trees.push({ x, z, s: sc, pine, y: gy, r: ((x * 7 + z * 13) % 6.28 + 6.28) % 6.28 }); const hw = 0.3 + 0.13 * sc; addS({ x0: x - hw, z0: z - hw, x1: x + hw, z1: z + hw, y0: gy - 0.6, y1: gy + 7, k: 'tree' }); }
      villageSolids((x0, z0, x1, z1, y0, y1, vault, k) => addS({ x0, z0, x1, z1, y0, y1, k: k || 'prop', vault: vault ? 1 : 0 }), cmbH);
    }
    if (SCRAP_ON) scrapSolids((x0, z0, x1, z1, y0, y1, vault, k) => addS({ x0, z0, x1, z1, y0, y1, k: k || 'prop', vault: vault ? 1 : 0 }), cmbH);   /* v822 THE SCRAP YARD (scrap.js) */
    if (YARD_ON) yardSolids((x0, z0, x1, z1, y0, y1, vault, k) => addS({ x0, z0, x1, z1, y0, y1, k: k || 'prop', vault: vault ? 1 : 0 }), cmbH);   /* v731 THE CONTAINER YARD (own file yard.js): containers, ramps, warehouse, scaffolds, barriers as collision boxes */
    const PK = GJ.park; for (let i = 0; i < 0; i++) { const a = i * 0.3927 + 0.2, bx = PK.x + Math.cos(a) * PK.rx * 0.72, bz = PK.z + Math.sin(a) * PK.rz * 0.72, al = Math.abs(Math.cos(a)) > 0.7, it = { x: bx, z: bz, y: cmbH(bx, bz), w: al ? 0.5 : 1.8, d: al ? 1.8 : 0.5, h: 0.9, c: '#6a4a30', k: 'bench' }; props.push(it); addS({ x0: it.x - it.w / 2, z0: it.z - it.d / 2, x1: it.x + it.w / 2, z1: it.z + it.d / 2, y0: it.y, y1: it.y + 0.9, k: 'prop' }); }
  }
  // concrete instead of boulders: jersey barriers, blocks and slabs in clusters (cover everywhere)
  if (!GOJRA) { const CC = ['#9d9d98', '#a8a8a2', '#8f8f8b', '#b2b1aa'];
    for (let tries = 0, n = 0; n < 230 && tries < 9000; tries++) {
      const x = (R() * 2 - 1) * (H - 24), z = (R() * 2 - 1) * (H - 24), gy = cmbH(x, z); if (gy < 0.2 || inPond(x, z, 4) || distRoad(x, z) < 3 || onPad(x, z, 5) || inField(x, z, 3) || (x > FB.x0 - 2 && x < FB.x1 + 2 && z > FB.z0 - 2 && z < FB.z1 + 2)) continue;
      const kind = R(), ang = R() < 0.5, c = CC[Math.floor(R() * 4)]; n++;
      /* v300: no more grey blocks / jersey barriers / slabs in random shades: PUBG-style BROKEN WALLS (one concrete colour, jagged tops), same number of random draws as before so the rest of the map does not move */
      const RC = '#b4b3ac', HT = [2.7, 2.6, 2.1, 1.2, 1.7, 0.8, 1.1, 2.3, 2.7, 1.5, 0.9, 2.0], o1 = Math.floor(Math.abs(x * 7.3 + z * 3.1)) % 12;
      const run = (rx, rz, m, alongX, o0) => { for (let i = 0; i < m; i++) { const bx = alongX ? rx + i * 1.0 : rx, bz = alongX ? rz : rz + i * 1.0, h = HT[(o0 + i) % 12]; if (cmbH(bx, bz) < 0.2 || distRoad(bx, bz) < 3) continue; /* v372: the jagged BROKEN WALLS are removed from the map (nothing is placed; every random number is still drawn, so the rest of the map does not move) */ void h; void RC; } };
      if (kind < 0.45) { const m = 2 + Math.floor(R() * 3); run(x, z, 4 + m * 2, ang, o1); }
      else if (kind < 0.58) { const m = 6 + Math.floor(R() * 4), o0 = Math.floor(R() * 12); run(x, z, m, ang, o0); }
      else if (kind < 0.75) { run(x, z, 5, ang, o1); const a1 = R() < 0.6, a2 = R() < 0.35; if (a1) run(ang ? x : x + 0.34, ang ? z + 0.3 : z, 4, !ang, (o1 + 5) % 12);   /* v306: the cross wall starts INSIDE the first wall's end cell: a real corner, no gap */ if (a2) run(x + 0.2, z + 3.0, 3, ang, (o1 + 8) % 12); }
      else { run(x, z, 6, ang, o1); run(ang ? x - 0.3 : x + 0.34, ang ? z + 0.3 : z - 0.3, 4, !ang, (o1 + 4) % 12); }
    } }
  // some wandering crates / barrels near the buildings and roads (cover)
  for (const b of BUILDINGS) if (R() < 0.7) { const sx = (R() < 0.5 ? -1 : 1) * (b.w / 2 + 2.4), sz = (R() - 0.5) * b.d; const inB = (x, z) => BUILDINGS.some((o) => Math.abs(x - o.x) < o.w / 2 + 1.0 && Math.abs(z - o.z) < o.d / 2 + 1.0);   /* v324: a crate beside one house landed INSIDE the next house (it stood in a stairwell) */ if (!inB(b.x + sx, b.z + sz)) crate(b.x + sx, b.z + sz); if (R() < 0.5 && !inB(b.x + sx + 1.4, b.z + sz + 0.3)) crate(b.x + sx + 1.4, b.z + sz + 0.3, 1.1, 1.1, 1.1); }
  for (let i = 0; i < 40; i++) { const x = (R() * 2 - 1) * (H - 40), z = (R() * 2 - 1) * (H - 40), gy = cmbH(x, z), dr = distRoad(x, z); if (gy < 0 || dr > 5 || dr < 1.5 || onPad(x, z, 5)) continue; crate(x, z, 0.7, 0.7, 0.95, '#6a8a9a', 'barrel'); }
  // v391: SANDBAG WALLS across the whole map (they were only in the base corner): short straight walls with a return, 3-5 m long, never on or beside a road, a field, a pad, a house or a tower (own seeded random numbers: the rest of the map stays exactly as it was)
  if (!GOJRA) { let sd = 90417; const R2 = () => { sd = (sd * 1664525 + 1013904223) >>> 0; return sd / 4294967296; }; const spots = [];
    const nearB = (x, z, m) => BUILDINGS.some((o) => Math.abs(x - o.x) < o.w / 2 + m && Math.abs(z - o.z) < o.d / 2 + m);
    for (let tries = 0; tries < 900 && spots.length < 36; tries++) { const x = (R2() * 2 - 1) * (H - 45), z = (R2() * 2 - 1) * (H - 45), gy = cmbH(x, z);
      if (gy < 0.4 || gy > 30 || distRoad(x, z) < 9 || onPad(x, z, 8) || inField(x, z) || nearB(x, z, 7)) continue;
      if (towers.some((t) => Math.hypot(t.x - x, t.z - z) < 16)) continue; if (spots.some((q) => Math.hypot(q[0] - x, q[1] - z) < 26)) continue;
      if (Math.hypot(cmbH(x + 3, z) - cmbH(x - 3, z), cmbH(x, z + 3) - cmbH(x, z - 3)) > 1.1) continue;   // not on a steep slope
      spots.push([x, z, R2() < 0.5 ? 0 : 1, R2() < 0.5 ? 1 : -1]); }
    for (const [x, z, ax, sg] of spots) { const L1 = 1.6, n3 = 2 + (R2() < 0.5 ? 1 : 0); for (let i = 0; i < n3; i++) { const o = (i - (n3 - 1) / 2) * 1.7; crate(ax ? x : x + o, ax ? z + o : z, ax ? 0.6 : L1, ax ? L1 : 0.6, 0.9, '#a89a74', 'sandbag'); }
      if (R2() < 0.6) crate(ax ? x + sg * 1.1 : x + (n3 - 1) / 2 * 1.7 + 0.5, ax ? z + (n3 - 1) / 2 * 1.7 : z + sg * 1.1, ax ? 1.4 : 0.6, ax ? 0.6 : 1.4, 0.9, '#a89a74', 'sandbag'); } }
  /* v263: PUBG-style oil drums beside the warehouses / hangars / barns and in the base */
  /* v394: the three oil drums beside every warehouse / hangar / barn door are gone (user) */
  /* v395: BROKEN WALLS (jagged tops, no rods) either side of every warehouse / hangar / barn door, 4 m out from the wall; the doorway and the road stay clear */
  { const HT = [2.1, 1.2, 1.7, 0.8, 1.1, 2.3, 1.5, 0.9], RC = '#b4b3ac';
    for (const b of BUILDINGS) if (b.kind === 'warehouse' || b.kind === 'hangar' || b.kind === 'barn') for (const q of b.doors || []) { const hw = (q.w || 3.4) / 2, ax = q.s === 'N' || q.s === 'S', sg = (q.s === 'S' || q.s === 'E') ? 1 : -1;
      for (const side of [-1, 1]) for (let i = 0; i < 4; i++) { const al = q.o + side * (hw + 2.4 + i * 1.0), out = (ax ? b.d : b.w) / 2 + 4.2, bx = ax ? b.x + al : b.x + sg * out, bz = ax ? b.z + sg * out : b.z + al;
        if (cmbH(bx, bz) < 0.2 || distRoad(bx, bz) < 4.5) continue; crate(bx, bz, ax ? 1.0 : 0.32, ax ? 0.32 : 1.0, HT[(i * 3 + (side > 0 ? 1 : 5) + Math.abs(Math.round(b.x))) % 8], RC, 'ruin'); } } }
  if (!GOJRA) for (const [x, z] of [[122, -150], [123.2, -149], [215, -142], [214, -143.3], [190, -184], [191.1, -183]]) crate(x, z, 0.7, 0.7, 0.95, '#6a8a9a', 'barrel');
  // ---- the cliff wall round the map: nobody leaves
  const W = 12; for (const [x0, z0, x1, z1] of [[-H - W, -H - W, H + W, -H + 4], [-H - W, H - 4, H + W, H + W], [-H - W, -H, -H + 4, H], [H - 4, -H, H + W, H]]) addS({ x0, z0, x1, z1, y0: -5, y1: 140, k: 'cliff' });
  const open = (x, z, m) => { if (inPond(x, z, m + 1)) return false; const gy = cmbH(x, z); const i0 = Math.floor((x - m) / B), i1 = Math.floor((x + m) / B), j0 = Math.floor((z - m) / B), j1 = Math.floor((z + m) / B); for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) { const a = bucket.get(i * 4099 + j); if (!a) continue; for (const s of a) { if (s.y1 < gy + 0.3 || s.y0 > gy + 1.6) continue; if (x > s.x0 - m && x < s.x1 + m && z > s.z0 - m && z < s.z1 + m) return false; } } return true; };
  // loot spots: inside every room, round the buildings, along the roads, in the forests (checked against everything solid: nothing is ever half inside a wall)
  const spots = [], add = (x, z, w) => { if (Math.abs(x) < H - 20 && Math.abs(z) < H - 20 && cmbH(x, z) > -0.4 && open(x, z, 1.0) && !spots.some((s) => (s.x - x) ** 2 + (s.z - z) ** 2 < 6)) spots.push(w ? { x, z, w: 1 } : { x, z }); };
  for (const b of BUILDINGS) {
    if (b.noLoot) continue;
    const ix = b.w / 2 - 1.8, iz = b.d / 2 - 1.8; for (let f = 0; f < b.fl; f++) { /* ground floor spots only: the sim has no floors */ if (f) break; for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, 0], [0.5, -0.5], [-0.5, 0.5]]) add(b.x + sx * ix, b.z + sz * iz, b.kind !== 'shack' && b.kind !== 'cabin' && (Math.floor(Math.abs(b.x * 3 + b.z * 7 + sx * 5 + sz * 11)) % 2) === 0); }   /* v264: every other room corner is a WEAPON spot: guns turn up in rooms all over the map (and because each match has its own seed, in different rooms each time) */
    for (const [sx, sz] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) add(b.x + sx * (b.w / 2 + 2.2), b.z + sz * (b.d / 2 + 2.2));
  }
  for (let i = 0; i < 1500 && spots.length < 330; i++) { const x = (R() * 2 - 1) * (H - 24), z = (R() * 2 - 1) * (H - 24), dr = distRoad(x, z); if (dr > 40 && R() < 0.6) continue; add(x, z); }
  // v258: weapons on the SECOND floors and roof terraces too (y = the floor you stand on); the clinic roof (Sada Ghar) always carries a scope, an SMG and an AK
  const openY = (x, z, m, y) => { const i0 = Math.floor((x - m) / B), i1 = Math.floor((x + m) / B), j0 = Math.floor((z - m) / B), j1 = Math.floor((z + m) / B); for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) { const a = bucket.get(i * 4099 + j); if (!a) continue; for (const q of a) { if (q.k === 'roof' || q.k === 'floor') continue; if (q.y1 < y + 0.3 || q.y0 > y + 1.6) continue; if (x > q.x0 - m && x < q.x1 + m && z > q.z0 - m && z < q.z1 + m) return false; } } return true; };
  const hasFloor = (x, z, y) => { const a = bucket.get(Math.floor(x / B) * 4099 + Math.floor(z / B)); if (!a) return false; for (const q of a) if ((q.k === 'floor' || q.k === 'roof') && Math.abs(q.y1 - y) < 0.12 && x > q.x0 + 0.2 && x < q.x1 - 0.2 && z > q.z0 + 0.2 && z < q.z1 - 0.2) return true; return false; };
  const addY = (x, z, y, o = {}) => { if (!hasFloor(x, z, y) || !openY(x, z, 0.9, y) || spots.some((q) => (q.x - x) ** 2 + (q.z - z) ** 2 < 4 && Math.abs((q.y === undefined ? 0 : q.y) - y) < 1.5)) return false; spots.push({ x, z, y, w: 1, ...o }); return true; };
  for (const b of BUILDINGS) {
    if (b.noLoot) continue;
    if ((b.fl || 1) >= 2) { const y2 = b.fy + b.fh + SL, ix = b.w / 2 - 1.8, iz = b.d / 2 - 1.8; for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, 0], [0.5, -0.5], [-0.5, 0.5], [0.5, 0.5], [-0.5, -0.5]]) { const x = b.x + sx * ix, z = b.z + sz * iz; const sr = b.stairRect; if (sr && x > b.x + sr.x0 - 2 && x < b.x + sr.x1 + 2 && z > b.z + sr.z0 - 2 && z < b.z + sr.z1 + 2) continue; const s2 = b.stairRect2; if (s2 && x > b.x + s2.x0 - 2 && x < b.x + s2.x1 + 2 && z > b.z + s2.z0 - 2 && z < b.z + s2.z1 + 2) continue; addY(x, z, y2); } }
    if (b.stairModel && (b.kind === 'office2' || b.kind === 'mall2')) { const yr = b.fy + b.fl * b.fh + (b.fl - 1) * SL + SL; for (const [sx, sz] of [[0.5, 0.55], [-0.3, 0.6]]) addY(b.x + sx * (b.w / 2 - 3), b.z + sz * (b.d / 2 - 3), yr, { roof: 1 }); }   /* v622: the roofs of the new offices and malls carry loot (the stair brings you up to them) */
    if (b.roofStair) { const yr = b.fy + b.fl * b.fh + (b.fl - 1) * SL + SL; for (const [sx, sz] of [[-0.6, 0.5], [0.6, 0.5], [0.6, -0.3], [-0.6, -0.3], [0, 0.7]]) addY(b.x + sx * (b.w / 2 - 2.5), b.z + sz * (b.d / 2 - 2.5), yr, { roof: 1 }); }
  }
  if (GOJRA && GJ_INFO.row) { const rw = GJ_INFO.row, pt = rw.w / rw.shopRow; for (let i = 0; i < rw.shopRow; i++) add(rw.x - rw.w / 2 + pt * (i + 0.5), rw.z + 0.5, 1); }   /* v633: every one of the 20 shops holds something */
  for (const t of wtowers) spots.push({ x: t.x, z: t.z, y: t.fy, w: 1 });   /* v564: every watch tower cabin holds a weapon (a rifle, a sniper...) */
  { const T4 = towers[3]; if (T4) { const rr = 2.7; [[62, 'sniper'], [90, 'sscope'], [118, 'am300']].forEach(([deg, f]) => { const ph = deg * Math.PI / 180, x = T4.x + Math.sin(ph) * rr, z = T4.z + Math.cos(ph) * rr; spots.push({ x, z, y: T4.py, force: f }); }); } }   /* v444: the TALLEST tower always has a sniper rifle, its telescope and ammo on the roof */
  { const cl = BUILDINGS.find((q) => q.kind === 'clinic'); if (cl && cl.tank) { const yr = cl.fy + cl.fl * cl.fh + (cl.fl - 1) * SL + SL, sx = cl.x + cl.tank.x + 0.1, sz = cl.z + cl.tank.z + 0.3; if (hasFloor(sx, sz, yr) && openY(sx, sz, 0.6, yr)) spots.push({ x: sx, z: sz, y: yr }); } }   /* v795: the geyser room of the tank house: one ordinary loot spot (random loot, so only sometimes something lies there) */
  { const cl = BUILDINGS.find((q) => q.kind === 'clinic'); if (cl) { const yr = cl.fy + cl.fl * cl.fh + (cl.fl - 1) * SL + SL; let n = 0; for (const [sx, sz] of [[-3.2, 3.0], [0, 3.0], [3.2, 3.0], [-3.2, 5.0], [0, 5.0], [3.2, 5.0], [-5.6, 4], [5.6, 4], [-7, 3], [7, 3], [-7, 6], [7, 6], [-1.6, 3.4], [1.6, 3.4]]) { if (n >= 4) break; const f = ['sniper', 'sscope', 'jet', 'med'][n];   /* v650: the Sada Ghar roof ALWAYS holds a sniper rifle, its telescope, a jetpack and a first aid kit */   /* v356: the Sada Ghar roof holds only a sniper rifle and a first aid kit */ if (hasFloor(cl.x + sx, cl.z + sz, yr) && openY(cl.x + sx, cl.z + sz, 0.6, yr)) { spots.push({ x: cl.x + sx, z: cl.z + sz, y: yr, force: f }); n++; } } } }
  /* v740 STEEL SHIELD: fixed finds (the rest is random loot): one on the Sada Ghar roof, one inside the mosque, two in the village (inside two houses; the 3 in the containers come from yard.js yardLootSpots) */
  if (GOJRA) {
    { const cl = BUILDINGS.find((q) => q.kind === 'clinic'); if (cl) { const yr = cl.fy + cl.fl * cl.fh + (cl.fl - 1) * SL + SL; for (const [sx, sz] of [[7, 6], [-7, 6], [7, 3], [-7, 3], [5.6, 4], [-5.6, 4]]) if (hasFloor(cl.x + sx, cl.z + sz, yr) && openY(cl.x + sx, cl.z + sz, 0.6, yr) && !spots.some((q) => (q.x - cl.x - sx) ** 2 + (q.z - cl.z - sz) ** 2 < 1.5)) { spots.push({ x: cl.x + sx, z: cl.z + sz, y: yr, force: 'shield' }); break; } } }
    { const mq = GJ_INFO.mosque; if (mq) for (const [fx, fz] of [[0.28, -0.22], [-0.28, -0.22], [0.28, 0.1], [0, -0.3]]) { const x = mq.x + mq.w * fx, z = mq.z + mq.d * fz; if (open(x, z, 0.7)) { spots.push({ x, z, force: 'shield' }); break; } } }
    if (VILLAGE_ON) { const hs = VIL.houses.filter((h) => h.w > 4 && h.d > 4); let got = 0; for (const h of [hs[1], hs[Math.floor(hs.length * 0.6)], hs[hs.length - 2], hs[3]]) { if (!h || got >= 2) continue; for (const [ox, oz] of [[0, 0], [1.2, 0], [-1.2, 0], [0, 1.2], [0, -1.2], [1.6, 1.2], [-1.6, -1.2]]) { const x = h.x + ox, z = h.z + oz; if (open(x, z, 0.7) && !spots.some((q) => (q.x - x) ** 2 + (q.z - z) ** 2 < 2)) { spots.push({ x, z, force: 'shield' }); got++; break; } } } }
  }
  if (YARD_ON) for (const sp of yardLootSpots(cmbH)) spots.push(sp);
  if (SCRAP_ON) for (const sp of scrapLootSpots(cmbH)) spots.push(sp);   /* v822: the scrap yard's fixed finds */   /* v731: the rifle / armor / scope inside the open containers + the warehouse: fixed items (forced spots, like the tall tower's sniper) */
  const spawns = []; for (let tries = 0; spawns.length < 26 && tries < 6000; tries++) { const x = (R() * 2 - 1) * (H - 30), z = (R() * 2 - 1) * (H - 30); if (!open(x, z, 2.2) || cmbH(x, z) < 0.5 || spawns.some((s) => (s.x - x) ** 2 + (s.z - z) ** 2 < 3600)) continue; spawns.push({ x, z }); }
  // the navigation grid for the bots: 2 m cells, free when nothing solid is within 0.5 m (built the first time a match needs it)
  /* v329: ZIP LINE from the end of the 'us' tower ledge down to the Sada Ghar (clinic) roof */
  let zip = null; { const tw = towers[3], cl = BUILDINGS.find((q) => q.kind === 'clinic'); if (tw && cl) { const yr = cl.fy + cl.fl * cl.fh + (cl.fl - 1) * SL + SL, ax = tw.x + TW.O + 2.0, az = tw.z, ay = tw.py - 0.3, bx = cl.x + 3.5, bz = cl.z + 4.5, H = 2.1; zip = { ax, az, ay, ah: ay + H, bx, bz, by: yr, bh: yr + H, H, len: Math.hypot(bx - ax, bz - az) }; } }
  /* v336 HEADROOM RULE (PUBG): nothing you can stand on may have a ceiling lower than 2.05 m above it. A prop / crate under a roof or a floor slab becomes a column up to the TOP of that slab (flush with it), so nobody can jump on furniture and sit between the two layers (the shelf top and the ceiling) */
  let headFix = 0; { const lids = solids.filter((q) => (q.k === 'roof' || q.k === 'floor') && q.y1 - q.y0 < 1.2);
    for (const q of solids) { if (q.k !== 'prop' && q.k !== 'crate') continue; if (q.y1 - q.y0 > 4) continue; let top = null;
      for (const l of lids) { if (l.y0 < q.y1 - 0.05 || l.y0 > q.y1 + 2.05) continue; if (Math.min(l.x1, q.x1) - Math.max(l.x0, q.x0) < 0.05 || Math.min(l.z1, q.z1) - Math.max(l.z0, q.z0) < 0.05) continue; if (top === null || l.y1 > top) top = l.y1; }
      if (top !== null) { q.y1 = top; q.cap = 1; headFix++; } } }
  let nav = null;
  const L = {
    headFix,
    wtowers,
    grass, grassHide(x, z, stn) { if (!(stn >= 1)) return Infinity; if (inRiverGrass(x, z)) return stn === 2 ? 7 : 20; for (const g of grass) { const dx = x - g.x, dz = z - g.z; if (dx * dx + dz * dz < g.r * g.r * 0.8) return stn === 2 ? 7 : 20; } if (stn === 2 && meadowGrass(x, z)) return 14; return Infinity; },   /* v621: lying in the ordinary meadow grass: a bot sees you only from 14 m */   // v565: how far a bot can see this player: Infinity = the normal range; lying / crouching in tall grass = only a few metres
    zip, ladders: towers.flatMap((t) => t.lads.map((q) => ({ ...q, tw: t }))), solids, trees, rocks, props, fences, buildings: BUILDINGS, roads: ROADS, bridge: BRIDGE, towers, spots, spawns, base: FB, bucket, cbucket, B,
    get crates() { return outside; },
    get nav() { if (nav) return nav; const CS = 2, N = Math.round(2 * H / CS), cell = (i) => -H + (i + 0.5) * CS, free = new Uint8Array(N * N); for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { const x = cell(i), z = cell(j); free[i * N + j] = cmbH(x, z) > -0.5 && open(x, z, 0.5) ? 1 : 0; }
      /* v302: a fence is thinner than a cell: the cell CENTRES either side were 'free' and A* drew paths straight through the fence, so bots ran into it for ever. Every cell the fence touches is blocked now (gates are real gaps in the fence, they stay open) */
      for (const q of solids) { if (q.k !== 'fence') continue; const i0 = Math.floor((q.x0 - 0.7 + H) / CS), i1 = Math.floor((q.x1 + 0.7 + H) / CS), j0 = Math.floor((q.z0 - 0.7 + H) / CS), j1 = Math.floor((q.z1 + 0.7 + H) / CS); for (let i = Math.max(0, i0); i <= Math.min(N - 1, i1); i++) for (let j = Math.max(0, j0); j <= Math.min(N - 1, j1); j++) free[i * N + j] = 0; }
      return (nav = { N, free, cell: CS, H }); },
  };
  return L;
}
let _L = null;
export const layout = () => _L || (_L = build());
// v688: the training hall adds its own walls / roof / tables to the collision grid, and takes them out again when the training ends
export function addSolids(list) { const L = layout(), B = L.B; for (const s of list) { L.solids.push(s); for (let i = Math.floor((s.x0 - 1) / B); i <= Math.floor((s.x1 + 1) / B); i++) for (let j = Math.floor((s.z0 - 1) / B); j <= Math.floor((s.z1 + 1) / B); j++) { const k = i * 4099 + j; let a = L.bucket.get(k); if (!a) L.bucket.set(k, a = []); a.push(s); } } }
export function removeSolids(list) { const L = layout(), B = L.B, set = new Set(list); L.solids = L.solids.filter((s) => !set.has(s)); for (const s of list) for (let i = Math.floor((s.x0 - 1) / B); i <= Math.floor((s.x1 + 1) / B); i++) for (let j = Math.floor((s.z0 - 1) / B); j <= Math.floor((s.z1 + 1) / B); j++) { const k = i * 4099 + j, a = L.bucket.get(k); if (a) { const n = a.filter((q) => q !== s); if (n.length) L.bucket.set(k, n); else L.bucket.delete(k); } } }

/* v739 STEEL SHIELD (a thrown item that unfolds into a scorched steel wall with Haris's photo and an eagle on top): a REAL solid in the same grid as the walls, so bodies, bullets, bots and grenades all stop at it. Every screen and the server place the same wall (keyed by spot, so a local match that shares this module places it once); it stands SH_TTL seconds by the wall clock. ax 1 = the long side runs along z. */
export const SH_TTL = 40, SH_W = 2.8, SH_T = 0.34, SH_H = 2.15;
const SHIELDS = [];
export const shieldHooks = { add: null, rem: null };   /* v744: the PLAYER's physics world (world.js) holds its own copy of the walls, built once: main.js hooks in here so a new steel shield is a wall for the player's body and his grenades too (before, only bullets and bots stopped at it: you walked through it) */
/* v741: ang = the wall's yaw (three.js rotation.y: its long side runs along (cos ang, -sin ang)), any angle, facing the thrower. The solid grid only knows axis-aligned boxes, so a slanted wall is a row of small overlapping boxes along its line (a staircase 0.28 m apart): bullets, bodies, grenades and bots all stop at it. */
export function placeShield(x, z, ang, y, ttl = SH_TTL) {
  for (const s of SHIELDS) if (Math.abs(s.x - x) < 0.6 && Math.abs(s.z - z) < 0.6 && s.t1 > Date.now()) return s;
  const ux = Math.cos(ang), uz = -Math.sin(ang), h = 0.2, sds = [], n = Math.ceil((SH_W - 2 * h) / 0.28);
  for (let i = 0; i <= n; i++) { const t = -SH_W / 2 + h + (SH_W - 2 * h) * i / n, cx = x + ux * t, cz = z + uz * t; sds.push({ x0: cx - h, x1: cx + h, z0: cz - h, z1: cz + h, y0: y - 0.1, y1: y + SH_H, k: 'wall', shield: 1 }); }
  addSolids(sds); if (shieldHooks.add) { try { shieldHooks.add(sds); } catch (e) { /* noop */ } } const o = { x, z, ang, y, sds, t1: Date.now() + ttl * 1000 }; SHIELDS.push(o); return o;
}
/* v782: can a steel shield stand HERE? (the throw sign shows a crosshair only on a good spot, a disabled sign anywhere else). It needs a flat, dry, free patch under the whole wall: nine points along the 2.8 m line + the two ends 0.35 m in front / behind must lie on the same surface (within 0.3 m of the aimed height and of each other: no slope, no step, no kerb, no wall side, no crate edge) and no solid (wall, fence, tree, prop) may touch the footprint. x, z, y = the aimed spot (map-local), ang = the wall yaw. */
export function shieldSpot(x, z, y, ang) {
  const L = layout(), ux = Math.cos(ang), uz = -Math.sin(ang), fx = Math.sin(ang), fz = Math.cos(ang); let lo = 1e9, hi = -1e9;
  for (let i = -4; i <= 4; i++) for (const o of (i === -4 || i === 4 ? [-0.35, 0, 0.35] : [0])) {
    const sx = x + ux * i * 0.35 + fx * o, sz = z + uz * i * 0.35 + fz * o, g = cmbH(sx, sz);
    if (g < -0.3) return { ok: false, why: 'water' };
    const h = Math.max(g, supportY(L, sx, sz, 0.3, y + 0.4)); lo = Math.min(lo, h); hi = Math.max(hi, h);
    if (Math.abs(h - y) > 0.3) return { ok: false, why: 'uneven' };
    if (hitsSolid(L, sx, sz, 0.3, h)) return { ok: false, why: 'blocked' };
  }
  return hi - lo > 0.3 ? { ok: false, why: 'uneven' } : { ok: true, why: '' };
}
export function tickShields() { if (!SHIELDS.length) return; const t = Date.now(); for (let i = SHIELDS.length - 1; i >= 0; i--) if (SHIELDS[i].t1 <= t) { removeSolids(SHIELDS[i].sds); if (shieldHooks.rem) { try { shieldHooks.rem(SHIELDS[i].sds); } catch (e) { /* noop */ } } SHIELDS.splice(i, 1); } }
export function clearShields() { for (const s of SHIELDS) { removeSolids(s.sds); if (shieldHooks.rem) { try { shieldHooks.rem(s.sds); } catch (e) { /* noop */ } } } SHIELDS.length = 0; }

// ---- geometry helpers (map-local coordinates, y is absolute height)
export function hitsSolid(L, x, z, r, gy) {
  if (gy === undefined) gy = cmbH(x, z); const B = L.B, i0 = Math.floor((x - r) / B), i1 = Math.floor((x + r) / B), j0 = Math.floor((z - r) / B), j1 = Math.floor((z + r) / B);
  for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) { const a = L.bucket.get(i * 4099 + j); if (!a) continue; for (const s of a) { if (s.y1 < gy + (s.fine ? 0.5 : 0.3) || s.y0 > gy + 1.0) continue; if (x > s.x0 - r && x < s.x1 + r && z > s.z0 - r && z < s.z1 + r) return s; } }
  return null;
}
// v448: is there a roof (a building ceiling) just above this point? (the red bombs do not hurt anyone indoors)
export function underRoof(L, x, z, y, maxUp = 14) {
  const B = L.B, i = Math.floor(x / B), j = Math.floor(z / B);
  for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) { const a = L.bucket.get((i + di) * 4099 + (j + dj)); if (!a) continue; for (const s of a) { if (s.k !== 'roof' && s.k !== 'floor' && !(s.k === 'prop' && s.x1 - s.x0 > 1.5 && s.z1 - s.z0 > 1.5 && s.y1 - s.y0 < 1.6)) continue; if (s.y0 < y + 1.2 || s.y0 > y + maxUp) continue; if (x > s.x0 - 0.3 && x < s.x1 + 0.3 && z > s.z0 - 0.3 && z < s.z1 + 0.3) return true; } }   /* v523: any roof, upper floor slab or wide canopy above you counts (was: only 'roof' pieces up to 9 m) */
  return false;
}
// the highest roof / floor / crate top under (x,z) that is at or below yTop + 0.35 (what a parachutist can land on); -1e9 when none
export function supportY(L, x, z, r, yTop) {
  const B = L.B, i0 = Math.floor((x - r) / B), i1 = Math.floor((x + r) / B), j0 = Math.floor((z - r) / B), j1 = Math.floor((z + r) / B); let best = -1e9;
  for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) { const a = L.bucket.get(i * 4099 + j); if (!a) continue; for (const s of a) { if (s.k !== 'roof' && s.k !== 'floor' && s.k !== 'prop' && s.k !== 'step') continue; if (s.y1 > yTop + 0.35 || s.y1 <= best) continue; if (x > s.x0 - r && x < s.x1 + r && z > s.z0 - r && z < s.z1 + r) best = s.y1; } }
  return best;
}
// the first distance along a ray (x,z) + t*(dx,dz), t <= len, where it enters a solid at body height (walls, trees...); len when clear
export function rayWalls(L, x, z, dx, dz, len, hy = 1.3, yAbs, yAt) {   /* v614: yAt(a) = the height of a SLOPED bullet at distance a (a shot from a tower / window / the ground at an angle): the wall test used one flat height (the muzzle's), so a bullet that was really climbing or diving passed over / under walls it truly crossed, and roofs / floors never stopped anything */
  let best = len; const y = yAbs !== undefined ? yAbs : cmbH(x, z) + hy, B = L.B, steps = Math.ceil(len / (B * 0.7)), seen = new Set();
  let rlo = y, rhi = y; if (yAt) { const m1 = yAt(0), m2 = yAt(len * 0.5), m3 = yAt(len); rlo = Math.min(m1, m2, m3) - 1; rhi = Math.max(m1, m2, m3) + 1; }
  for (let k = 0; k <= steps; k++) {
    const px = x + dx * Math.min(len, k * B * 0.7), pz = z + dz * Math.min(len, k * B * 0.7), ci = Math.floor(px / B), cj = Math.floor(pz / B);
    for (let i = ci - 1; i <= ci + 1; i++) for (let j = cj - 1; j <= cj + 1; j++) {
      const key = i * 4099 + j; if (seen.has(key)) continue; seen.add(key); const a = L.bucket.get(key); if (!a) continue;
      for (let ai = 0; ai < a.length; ai++) { const s = a[ai];
        if (s.k === 'glass') continue;   // v669: a bullet flies through window glass (client: Glass.seg shatters it); only the body is stopped
        const rf = s.k === 'roof' || s.k === 'floor';
        if (yAt) { if (!rf && (s.y1 < rlo - 0.2 || s.y0 > rhi + 0.2)) continue; } else if (rf || s.y1 < y - 0.2 || s.y0 > y + 0.2 || (s.vault && y > s.y1 - 0.3)) continue;   /* v493: a roof parapet / low rail (the 'vault' pieces, 1.1 m) is shot OVER by anyone standing or crouching behind it - before, a standing shooter (gun at 1.3 m) was blocked by the 1.1 m parapet and nobody on a rooftop could hit anything */   /* v444: 0.2 (was 0.4): a window sill (0.95 m) no longer eats the shots of a crouching player */
        let t0 = 0, t1 = best; if (Math.abs(dx) < 1e-9) { if (x < s.x0 || x > s.x1) continue; } else { let p = (s.x0 - x) / dx, q = (s.x1 - x) / dx; if (p > q) { const w = p; p = q; q = w; } t0 = Math.max(t0, p); t1 = Math.min(t1, q); }
        if (t0 > t1) continue;
        if (Math.abs(dz) < 1e-9) { if (z < s.z0 || z > s.z1) continue; } else { let p = (s.z0 - z) / dz, q = (s.z1 - z) / dz; if (p > q) { const w = p; p = q; q = w; } t0 = Math.max(t0, p); t1 = Math.min(t1, q); }
        if (t0 > t1 || t1 < 0) continue;
        if (yAt) { const ya = yAt(Math.max(0, t0)), yb = yAt(Math.min(len, t1)); if (rf) { if (!((ya > s.y1 && yb < s.y0) || (ya < s.y0 && yb > s.y1))) continue; } else { if (Math.max(ya, yb) + 0.2 < s.y0 || Math.min(ya, yb) - 0.2 > s.y1 || (s.vault && ya > s.y1 - 0.3)) continue; } }
        if (t0 < best) best = Math.max(0, t0);
      }
    }
  }
  return best;
}
// v258: can a bullet fly from the bot (ground ay) to the player (height py) without crossing ANY solid (walls, pillars, floors, roofs)? 3D: samples the sloped line every 0.5 m
// v540: a bullet can never pass through a hill / mountain / bank: from (ax,az) at height ya to (bx,bz) at height yb the ground is sampled every 2 m (the first 2.5 m and the last 1.5 m are skipped); if the ground rises above the bullet line it is stopped. Grass is not a solid (as in PUBG); trees and walls are handled by the wall test.
export function terrainBlocked(ax, az, ya, bx, bz, yb) {
  const dx = bx - ax, dz = bz - az, d = Math.hypot(dx, dz); if (d < 5) return false; const n = Math.min(60, Math.ceil(d / 2));
  for (let k = 1; k < n; k++) { const t = k / n, dd = t * d; if (dd < 2.5 || dd > d - 1.5) continue; const x = ax + dx * t, z = az + dz * t; if (cmbH(x, z) > ya + (yb - ya) * t - 0.05) return true; }
  return false;
}
/* v620: the same ground test for the DRAWING decision (is a bot hidden behind a hill?): a sample every 4 m (at most 40) and the ground must stand 0.15 m ABOVE the line, so it can only ever say 'hidden' when the hill is really in the way (a miss shows the bot, never hides one that can be seen) */
export function groundBlocks(ax, az, ya, bx, bz, yb) {
  const dx = bx - ax, dz = bz - az, d = Math.hypot(dx, dz); if (d < 12) return false; const n = Math.min(40, Math.ceil(d / 4));
  for (let k = 1; k < n; k++) { const t = k / n, dd = t * d; if (dd < 4 || dd > d - 3) continue; if (cmbH(ax + dx * t, az + dz * t) > ya + (yb - ya) * t + 0.15) return true; }
  return false;
}
// the distance at which a bullet (starting at map-local ox,oz heading fx,fz with height line y(a)) hits the ground, or Infinity
export function terrainStop(ox, oz, fx, fz, range, yAt) {
  for (let a = 2.5; a < range; a += 2) if (cmbH(ox + fx * a, oz + fz * a) > yAt(a) + 0.3) return a; return Infinity;
}
const SEEN_B = new Set();   // v620: one reusable set (shotClear used to build a new Set on every call)
export function shotClear(L, ax, az, bx, bz, ay, by, h0 = 1.3, h1 = 1.3, noGround = false) {
  /* v412: an EXACT 3D segment test against every solid on the way (it used to look at a point every 0.5 m: the 0.3 m thick roof parapets and thin walls fell between two points, so bots shot through them and bullets came through the rooftop walls). The first / last 0.45 m are ignored as before (a shooter standing right in a doorway or against a wall). */
  const dx = bx - ax, dz = bz - az, d = Math.hypot(dx, dz); if (d < 0.3) return true; const B = L.B, y0 = (ay === undefined ? cmbH(ax, az) : ay) + h0, y1 = (by === undefined ? cmbH(bx, bz) : by) + h1, dy = y1 - y0, ST = B * 0.7, n = Math.ceil(d / ST), seen = SEEN_B; seen.clear();
  if (!noGround && terrainBlocked(ax, az, y0, bx, bz, y1)) return false;
  for (let k = 0; k <= n; k++) {
    const t = Math.min(1, k * ST / d), px = ax + dx * t, pz = az + dz * t, ci = Math.floor(px / B), cj = Math.floor(pz / B);
    for (let i = ci - 1; i <= ci + 1; i++) for (let j = cj - 1; j <= cj + 1; j++) {
      const key = i * 4099 + j; if (seen.has(key)) continue; seen.add(key); const a = L.bucket.get(key); if (!a) continue;
      for (let ai = 0; ai < a.length; ai++) { const s = a[ai]; if (s.k === 'glass') continue;   // v669: window glass does not stop shots
        let t0 = 0, t1 = 1;
        if (Math.abs(dx) < 1e-9) { if (ax < s.x0 || ax > s.x1) continue; } else { let p = (s.x0 - ax) / dx, q = (s.x1 - ax) / dx; if (p > q) { const w = p; p = q; q = w; } if (p > t0) t0 = p; if (q < t1) t1 = q; }
        if (t0 > t1) continue;
        if (Math.abs(dz) < 1e-9) { if (az < s.z0 || az > s.z1) continue; } else { let p = (s.z0 - az) / dz, q = (s.z1 - az) / dz; if (p > q) { const w = p; p = q; q = w; } if (p > t0) t0 = p; if (q < t1) t1 = q; }
        if (t0 > t1) continue;
        if (Math.abs(dy) < 1e-9) { if (y0 < s.y0 - 0.05 || y0 > s.y1 + 0.05) continue; } else { let p = (s.y0 - 0.05 - y0) / dy, q = (s.y1 + 0.05 - y0) / dy; if (p > q) { const w = p; p = q; q = w; } if (p > t0) t0 = p; if (q < t1) t1 = q; }
        if (t0 > t1 || t1 * d < 0.12 || t0 * d > d - 0.12) continue;   /* v539: (also: shots shorter than 0.8 m were always 'clear' - a bot and a player on the two sides of a thin wall are less than 0.8 m apart) was 0.45 m at BOTH ends: a player standing against a wall (or a bot hugging it from outside) had the whole 0.3 m wall inside the ignored zone, so bullets passed through it */
        return false;
      }
    }
  }
  return true;
}
const EYEH = [1.3, 0.95, 0.4];   // v614: the shooter's eye / muzzle height standing / crouching / lying
/* v614: a bot's shot at a CROUCHING or LYING target: the old test always drew the line at 1.3 m, so a prone player right under a window sill (the sill is 0.95 m) was 'visible' through the window and got shot through the wall. Now the line goes to the target's real body (torso and head heights of the stance; clear if either is) and from the shooter's real eye height. Standing vs standing is exactly the old test. */
export function shotClearS(L, ax, az, bx, bz, ay, by, sStn, tStn) {
  const e = EYEH[sStn | 0] || 1.3, ts = tStn | 0; if (!ts) return shotClear(L, ax, az, bx, bz, ay, by, e, 1.3);
  const H = STH[ts] || 0.6; return shotClear(L, ax, az, bx, bz, ay, by, e, H * 0.6) || shotClear(L, ax, az, bx, bz, ay, by, e, H * 0.9);
}
/* v858: a bot's shot must have a 0.44 m wide corridor, not just a hairline between the two centres: the line is also tested 0.22 m to each side (both ends shifted, so a parallel line). A bullet can no longer graze a corner / door frame / window edge and come out the other side while the bot or the player is half behind it. A side line whose start point lies inside a wall (a bot hugging it) is skipped; the other side still counts. */
export function shotClearT(L, ax, az, bx, bz, ay, by, sStn, tStn) {
  if (!shotClearS(L, ax, az, bx, bz, ay, by, sStn, tStn)) return false;
  const dx = bx - ax, dz = bz - az, d = Math.hypot(dx, dz); if (d < 2.5) return true; const nx = -dz / d * 0.22, nz = dx / d * 0.22, gy = ay === undefined ? undefined : ay;
  for (const k of [1, -1]) { const sx = ax + nx * k, sz = az + nz * k; if (hitsSolid(L, sx, sz, 0.02, gy)) continue; if (!shotClearS(L, sx, sz, bx + nx * k, bz + nz * k, ay, by, sStn, tStn)) return false; }
  return true;
}
export function los(L, ax, az, bx, bz) { const dx = bx - ax, dz = bz - az, d = Math.hypot(dx, dz); if (d < 0.01) return true; if (d > 6 && terrainBlocked(ax, az, cmbH(ax, az) + 1.4, bx, bz, cmbH(bx, bz) + 1.4)) return false; return rayWalls(L, ax, az, dx / d, dz / d, d, 1.4) >= d - 0.05; }


// v254 VAULT (PUBG): only the low broken walls / sandbag rows can be climbed over. From (x,z) [map-local] heading (dx,dz) look up to 1.3 m ahead for such a piece; it must be crossed
// across its thin side (not along it), be between 0.35 and 1.4 m above the ground you stand on, and there must be free ground behind it. Returns where you land, or null.
export function vaultSpot(L, x, z, dx, dz, feetY) {   // v271: works at EVERY point of a fence / low wall: the side you stand on decides the way over (not the sign of your stick), angled approaches are fine, uphill / downhill ground is allowed, and you land just behind it (not off the edge)
  { /* v301: CLIMB onto the bridge from the river bank / reeds: the deck edge or its rail ahead and 0.25 - 2 m above your feet, JUMP = the same vault animation up onto the deck */
    const lc = Math.hypot(dx, dz); if (lc > 0.01 && L.bridge && !onDeck(x, z)) { const Br = L.bridge, ux = dx / lc, uz = dz / lc;
      for (let d = 0.3; d <= 1.4; d += 0.1) { const px = x + ux * d, pz = z + uz * d; if (px < Br.xb + 0.3 || px > Br.xa - 0.3 || Math.abs(pz - Br.z) > Br.w / 2 + 0.3 || Math.abs(pz - Br.z) < Br.w / 2 - 0.4) continue;
        const hgt = Br.y - feetY; if (hgt < -0.4 || hgt > 2.0) break; const sd = z < Br.z ? 1 : -1; if (uz * sd < 0.2) break;
        const tz = Br.z - sd * (Br.w / 2 - 1.3); return { tx: px, tz, top: Br.y, dx: 0, dz: sd, climb: true }; } } }
  const l = Math.hypot(dx, dz); if (l < 0.01) return null; dx /= l; dz /= l; const B = L.B;
  for (let d = 0.2; d <= 1.6; d += 0.1) {
    const px = x + dx * d, pz = z + dz * d, a = L.bucket.get(Math.floor(px / B) * 4099 + Math.floor(pz / B)); if (!a) continue;
    for (const s of a) {
      if (!s.vault || px < s.x0 - 0.25 || px > s.x1 + 0.25 || pz < s.z0 - 0.25 || pz > s.z1 + 0.25) continue;
      const hgt = s.y1 - feetY; if (hgt < 0.2 || hgt > 1.7) continue;
      const thinX = s.x1 - s.x0 < s.z1 - s.z0, nx = thinX ? (x < (s.x0 + s.x1) / 2 ? 1 : -1) : 0, nz = thinX ? 0 : (z < (s.z0 + s.z1) / 2 ? 1 : -1), dot = dx * nx + dz * nz; if (dot < 0.2) continue;
      const far = thinX ? (nx > 0 ? s.x1 : s.x0) : (nz > 0 ? s.z1 : s.z0);
      if (s.drop) { for (const off of [0.9, 1.4, 2.0]) { const tx = thinX ? far + nx * off : px, tz = thinX ? pz : far + nz * off; if (hitsSolid(L, tx, tz, 0.3, feetY)) continue; return { tx, tz, top: s.y1, dx: nx, dz: nz, drop: true }; } continue; }   // v327: back-to-back parapets: land past the second one   // v325: over a roof parapet: vault the edge and fall
      for (const off of [0.65, 0.95, 1.4]) { const tx = thinX ? far + nx * off : (x + (px - x)), tz = thinX ? pz : far + nz * off; if (hitsSolid(L, tx, tz, 0.35, cmbH(tx, tz))) continue; if (Math.abs(cmbH(tx, tz) - feetY) > 1.8) continue; return { tx, tz, top: s.y1, dx: nx, dz: nz }; }
    }
  }
  return null;
}
// A* over the 2 m grid with a binary heap: returns a list of [x, z] waypoints (map-local) or null
// v480: the same A* (same heap, same order, same paths) but on reused number arrays: the old one built thousands of small arrays / Map entries per search, and the clean-up of that garbage made phones stutter when many bots re-plan
let FP_N = 0, FP_G = null, FP_GS = null, FP_FROM = null, FP_CL = null, FP_GEN = 0; const FP_HF = [], FP_HI = [], FP_HJ = [];
export function findPath(L, ax, az, bx, bz) {
  const { N, free, cell } = L.nav, idx = (v) => Math.max(0, Math.min(N - 1, Math.floor((v + H) / cell)));
  const near = (i, j) => { if (free[i * N + j]) return [i, j]; for (let r = 1; r < 4; r++) for (let di = -r; di <= r; di++) for (let dj = -r; dj <= r; dj++) { const a = i + di, b = j + dj; if (a >= 0 && b >= 0 && a < N && b < N && free[a * N + b]) return [a, b]; } return null; };
  const s = near(idx(ax), idx(az)), g = near(idx(bx), idx(bz)); if (!s || !g) return null;
  if (FP_N !== N) { FP_N = N; FP_G = new Float64Array(N * N); FP_GS = new Uint32Array(N * N); FP_FROM = new Int32Array(N * N); FP_CL = new Uint32Array(N * N); FP_GEN = 0; }
  const gen = ++FP_GEN, G = FP_G, GS = FP_GS, FROM = FP_FROM, CL = FP_CL, hf = FP_HF, hi = FP_HI, hj = FP_HJ, g0 = g[0], g1 = g[1];
  let hn = 0, closedN = 0;
  const push = (f, a, b) => { let i = hn++; hf[i] = f; hi[i] = a; hj[i] = b; while (i > 0) { const p = (i - 1) >> 1; if (hf[p] <= hf[i]) break; const tf = hf[p], ti = hi[p], tj = hj[p]; hf[p] = hf[i]; hi[p] = hi[i]; hj[p] = hj[i]; hf[i] = tf; hi[i] = ti; hj[i] = tj; i = p; } };
  { const sk = s[0] * N + s[1]; G[sk] = 0; GS[sk] = gen; FROM[sk] = -1; push(0, s[0], s[1]); }
  while (hn > 0) {
    const i = hi[0], j = hj[0]; hn--;
    if (hn > 0) { hf[0] = hf[hn]; hi[0] = hi[hn]; hj[0] = hj[hn]; let q = 0; for (;;) { let m = q; const l = 2 * q + 1, r = l + 1; if (l < hn && hf[l] < hf[m]) m = l; if (r < hn && hf[r] < hf[m]) m = r; if (m === q) break; const tf = hf[m], ti = hi[m], tj = hj[m]; hf[m] = hf[q]; hi[m] = hi[q]; hj[m] = hj[q]; hf[q] = tf; hi[q] = ti; hj[q] = tj; q = m; } }
    const kk = i * N + j; if (CL[kk] === gen) continue; CL[kk] = gen; closedN++;
    if (i === g0 && j === g1) { const p = []; let c = kk; while (c !== -1) { const ci = Math.floor(c / N), cj = c % N; p.push([-H + (ci + 0.5) * cell, -H + (cj + 0.5) * cell]); c = FROM[c]; } return p.reverse(); }
    const gk = G[kk];
    for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) {
      if (!di && !dj) continue; const a = i + di, b = j + dj; if (a < 0 || b < 0 || a >= N || b >= N || !free[a * N + b]) continue;
      if (di && dj && (!free[(i + di) * N + j] || !free[i * N + j + dj])) continue;   // no cutting corners
      const ng = gk + (di && dj ? 1.414 : 1), nk = a * N + b; if (ng < (GS[nk] === gen ? G[nk] : 1e9)) { G[nk] = ng; GS[nk] = gen; FROM[nk] = kk; push(ng + Math.hypot(a - g0, b - g1), a, b); }
    }
    if (closedN > 30000) return null;
  }
  return null;
}

// ---- the loot
/* v604 PUBG FRAG GRENADE (patch notes, Update 14): lethal damage within 3.5 m, moderate 3.5-8.5 m, light 8.5-10 m. 100 = a full-health player dies; a vest takes 40% off, a helmet does nothing, prone takes 20% less. */
export const FRAG_REACH = 10;
export const fragDmg = (d) => (d <= 3.5 ? 100 : d <= 8.5 ? 60 - 40 * (d - 3.5) / 5 : d <= 10 ? 20 - 12 * (d - 8.5) / 1.5 : 0);
export const LOOT_KINDS = ['pistol', 'pistol', 'revolver', 'revolver', 'smg', 'smg', 'ak', 'ak', 'ak49', 'm4', 'm4', 'shotgun', 'shotgun', 'sniper', 'vest', 'vest', 'helmet', 'helmet', 'grenade', 'grenade', 'grenade', 'ammo', 'ammo', 'ammo', 'ammo', 'ammo', 'med', 'med', 'med', 'inject', 'inject', 'inject', 'drink', 'pills', 'pills', 'drink', 'smoke', 'shield', 'molotov', 'scope', 'scope', 'sscope', 'sscope', 'sscope'];   /* v543: scope loot 3 -> 5 of the table (+67%) */
export const WEAPON_KINDS = ['smg', 'ak', 'm4', 'ak49', 'shotgun', 'sniper', 'revolver', 'pistol', 'ak', 'm4', 'smg', 'ammo', 'ammo', 'med'];
/* v694 AMMO BY CALIBER + SILENCERS BY CLASS (PUBG): a box fits only the guns that shoot it, a silencer only its class of gun (the shotgun has none) */
export const AMMO_OF = { pistol: 'am9', smg: 'am9', revolver: 'am762', ak: 'am762', ak49: 'am762', m4: 'am556', shotgun: 'am12', sniper: 'am300' };
export const AMMO_KINDS = ['am9', 'am762', 'am556', 'am12', 'am300'];
export const AMMO_GUNS = { am9: ['pistol', 'smg'], am762: ['revolver', 'ak', 'ak49'], am556: ['m4'], am12: ['shotgun'], am300: ['sniper'] };
export const AMMO_CAL = { am9: '9mm', am762: '7.62', am556: '5.56', am12: '12-gauge', am300: '.300' };
export const SIL_CLASS = { pistol: 'p', revolver: 'p', smg: 'p', ak: 'r', ak49: 'r', m4: 'r', sniper: 's' };   // class letter of a gun; no entry = no silencer (shotgun)
export const SIL_KIND = { p: 'silp', r: 'silr', s: 'sils' };
export const SIL_KINDS = ['silp', 'silr', 'sils'];
const posH = (x, z, salt) => (Math.imul(Math.round(x * 10) ^ salt, 2654435761) ^ Math.imul(Math.round(z * 10) + 29, 40503)) >>> 0;
export const ammoByPos = (x, z) => { const h = posH(x, z, 0x1f3a9c7d) % 100; return h < 30 ? 'am9' : h < 63 ? 'am762' : h < 81 ? 'am556' : h < 92 ? 'am12' : 'am300'; };   // the usual mix; a position hash, so no random number is drawn
const silByPos = (x, z) => { const h = posH(x, z, 0x2b6e1a53) % 100; return h < 40 ? 'silp' : h < 80 ? 'silr' : 'sils'; };
/* v713 LOOT TIERS BY AREA (Gojra with the village only): the two risky places, the town in the MIDDLE and the VILLAGE (north-west corner), hold better loot (about 7 in 10 ordinary items become a strong one, armor leans to Lv2 / Lv3) and more bots start there. Everything is picked from positions (no random number is drawn), so the rest of the map is unchanged. */
export const HOT = (GOJRA && VILLAGE_ON) ? [{ x: 0, z: 0, r: 95 }, { x: -286, z: -263, r: 85 }] : [];
export const hotAt = (x, z) => { for (const h of HOT) if ((x - h.x) * (x - h.x) + (z - h.z) * (z - h.z) < h.r * h.r) return true; return false; };
const HOT_UP = ['m4', 'ak49', 'sniper', 'vest', 'helmet', 'helmet', 'vest', 'sscope', 'sc4', 'sc2', 'extm', 'comp', 'grip', 'stock', 'ak', 'smg', 'm4'];
const HOT_COMMON = new Set(['am9', 'am762', 'am556', 'am12', 'am300', 'ammo', 'med', 'pills', 'drink', 'inject', 'grenade', 'smoke', 'shield', 'pistol', 'revolver']);
export const LOOT_COUNT = 220, LOOT_RESPAWN = 22;   /* v629: twice the items (was 110) and every building gets some: see seedLoot() */
const LOOT_FAR = { vest: 45, helmet: 45, sniper: 70, ak49: 45, sscope: 35, scope: 35, molotov: 35 };   /* v629: the same RARE item is never closer than this (m) to another one of its kind; everything else keeps at least 12 m from its own kind */

// ---- the match: bots + loot + score (map-local coordinates; the scene adds CMB.x / CMB.z)
const BOTK = { easy: 0.2, medium: 0.27, hard: 0.45, vhard: 0.5 };   // v563: how much of a real PUBG bullet a bot's bullet is (AI difficulty); v585 hard 0.36 -> 0.45
const BOT_CD = { easy: 1, medium: 1, hard: 0.8, vhard: 0.7 };   // v585: hard bots fire 25 % faster (PUBG AKM = 10 shots a second, the bots were at 5)
export const BOT_W = ['pistol', 'ak', 'm4', 'sniper', 'smg'];   // v829: the weapon code of a bot on the wire (index)
const BOT = { pistol: { cd: 0.55, dmg: 14, acc: 0.5 }, ak: { cd: 0.17, dmg: 11, acc: 0.42 }, m4: { cd: 0.15, dmg: 10, acc: 0.45 }, smg: { cd: 0.1, dmg: 7, acc: 0.4 }, sniper: { cd: 1.9, dmg: 70, acc: 0.9 } };   /* v829: m4 / smg / sniper are only carried by the AI SQUAD (Science-Daan) */   // v331: a bot hit is 11 (AK) / 14 (pistol) hp, like a PUBG bullet through a vest
/* v331 BOT DIFFICULTY: only the SHOTS TO KILL and the SIZE of the hit zone change; every level behaves the same (hides, crouches, goes prone, throws grenades). R = body hit radius (m), bm = damage the body armor lets through, hm = the same for a headshot (head hit = 2.3x). AK (54 hp a hit): easy 2 hits, medium 3 hits (2 headshots), hard 4 hits (2 headshots) */
export const BOTS_BY_DIFF = { easy: 12, medium: 22, hard: 32, vhard: 26 };   /* v766 VERY HARD: 26 bots solo / solo + INTELLIDROID, 36 in a team-up room (BOTS_TEAM) */   // v378: how many bots a match has (solo and multiplayer)
export const BOTS_PHONE = { easy: 12, medium: 16, hard: 20, vhard: 26 };   /* v767: VERY HARD has the full 26 on phones too */
export const BOTS_TEAM = { vhard: 36 }, BOTS_TEAM_PHONE = { vhard: 36 };   // v379: phones run fewer bots on the bigger levels (32 bots cost ~2.5x the CPU of 12)
export const botCount = (d, phone, team) => (team && (phone ? BOTS_TEAM_PHONE : BOTS_TEAM)[d]) || (phone ? BOTS_PHONE : BOTS_BY_DIFF)[d] || BOTS_BY_DIFF.medium;
/* v585 PUBG ARMOUR: bm = what a bot's VEST lets through, hm = what its HELMET lets through (PUBG: level 1 = -30 %, level 2 = -40 %, level 3 = -55 %, headshots included). Easy bots wear nothing (an AK headshot still kills at once, 2 chest hits); medium = level 1 helmet + vest (AK: 3 chest hits, 2 headshots); hard = level 2 (AK: 4 chest hits, 2 headshots). */
export const DIFFS = { easy: { R: 0.56, bm: 1, hm: 1 }, medium: { R: 0.6, bm: 0.7, hm: 0.7 }, hard: { R: 0.52, bm: 0.6, hm: 0.6 }, vhard: { R: 0.48, bm: 0.5, hm: 0.5 } };   // v579: a HEAD shot is never softened by the difficulty any more (PUBG: only a helmet reduces it); only body hits are
const STH = [1.8, 1.25, 0.6];   // standing / crouching / prone: how tall the hit box is
/* v563 PUBG DAMAGE MODEL (numbers of PUBG 43.x, researched: pubgstatistics.com / PUBG wiki): base damage of ONE bullet at 0-50 m on a 100 hp body, the HEAD multiplier of the weapon class (AR 2.35, SMG / pistol 2.1, sniper 2.5, shotgun 1.5), chest 1.1, stomach 1.0, a limb 0.54 (arm / thigh) and the fall-off with distance (AKM 48 -> 45.5 at 100 m ...). fo = [[metres, multiplier], ...] */
export const GUNS = {
  pistol:  { base: 35,  head: 2.1,  limb: 0.54, fo: [[0, 1], [25, 1], [70, 0.62]] },            // P92
  revolver:{ base: 64,  head: 2.1,  limb: 0.54, fo: [[0, 1], [40, 1], [80, 0.78]] },            // R1895
  smg:     { base: 31,  head: 2.1,  limb: 0.6,  fo: [[0, 1], [30, 1], [80, 0.7]] },             // Vector
  ak:      { base: 48,  head: 2.35, limb: 0.54, fo: [[0, 1], [50, 1], [100, 0.948], [150, 0.883], [200, 0.82], [300, 0.75]] },   // AKM
  ak49:    { base: 52,  head: 2.35, limb: 0.54, fo: [[0, 1], [50, 1], [100, 0.95], [200, 0.82], [300, 0.75]] },                  // rare AK variant
  m4:      { base: 40,  head: 2.35, limb: 0.54, fo: [[0, 1], [50, 1], [100, 0.95], [150, 0.9], [200, 0.84], [300, 0.78]] },      // M416
  shotgun: { base: 250, head: 1.5,  limb: 0.6,  fo: [[0, 1], [8, 1], [12, 0.78], [18, 0.45], [25, 0.27], [35, 0.16], [50, 0.08]] },   /* v757 PUBG SHOTGUN: 9 pellets x ~21 dmg = ~190-205 point blank (S1897 / S686 / DBS); the game fires ONE ray, so base 250 stands for the whole blast and fo is the share of pellets that still hit a body (they spread): 100 % to 8 m, 78 % at 12 m (a kill without armour), 45 % at 18 m (still a kill without armour, 2 shots in a vest), 27 % at 25 m (2 shots), 16 % at 35 m (3 shots). It used to fall to 22 % at 15 m (about 6 shots to kill) */   /* v650: DOUBLE damage (it is not automatic), same far-range damage as before, so at close range it hits twice as hard */    // S12K / S686 full pellet pattern, deadly close
  sniper:  { base: 79,  head: 2.5,  limb: 0.54, fo: [[0, 1], [600, 0.95]] },                      // Kar98k
};
export const gunFo = (G, d) => { const f = G.fo; if (d <= f[0][0]) return f[0][1]; for (let i = 1; i < f.length; i++) if (d <= f[i][0]) return f[i - 1][1] + (f[i][1] - f[i - 1][1]) * (d - f[i - 1][0]) / (f[i][0] - f[i - 1][0]); return f[f.length - 1][1]; };
/* hit zone of a bullet at height rel above the target's feet (H = his height): 0 body (chest 1.1 / stomach 1.0), 1 head, 2 limb (thigh / calf) -> damage BEFORE armour */
export const zoneOf = (rel, H, headCut) => (rel === undefined ? 0 : rel >= H - (headCut === undefined ? 0.35 : headCut) ? 1 : rel < 0.45 * H ? 2 : 0);   // v579: the head + neck zone is the top 35 cm (was 30)
export const gunDamage = (w, dist, zone, rel, H) => { const G = GUNS[w]; if (!G) return 0; const z = zone === undefined ? 0 : zone; const m = z === 1 ? G.head : z === 2 ? G.limb : (rel !== undefined && rel >= 0.62 * H ? 1.1 : 1.0); return G.base * gunFo(G, dist) * m; };
export class CombatSim {
  constructor(seed = 1, nBots = 8, users = 1) {
    /* v695 MORE PLAYERS = MORE LOOT (both maps): lootF is 1 for one player and grows 30% per extra real player up to x3 (4 players x1.9, 8+ players x3). It scales the number of items (houses get more, the open ground fills up) and the jetpack cap; every kind rides along because each item picks its kind as before. */
    this.users = Math.max(1, Math.min(16, users | 0 || 1)); this.lootF = Math.min(3, 1 + 0.3 * (this.users - 1)); this.lootN = Math.round(LOOT_COUNT * this.lootF);
    this.L = layout(); this.R = seeded(seed >>> 0 || 1); this.t = 0; this.events = []; this.kills = 0; this.deaths = 0; this.nBots = nBots;
    this.diff = 'medium'; this.nades = []; this.bots = []; for (let i = 0; i < nBots; i++) this.bots.push(this.newBot(i)); for (const b of this.bots) b.skin = this.R() < 0.2; if (this.bots.length > 2 && !this.bots.some((b) => b.skin)) this.bots[this.bots.length >> 1].skin = true;   /* v580: about 1 soldier in 5 carries a MILITARY SKIN in his backpack (at least one always does) */
    this.loot = []; this.used = new Set(); this.L.spots.forEach((sp, k) => { if (sp.force) { this.used.add(k); this.loot.push({ k: sp.force, x: sp.x, z: sp.z, y: sp.y, spot: k, alive: true, id: (this._id = (this._id || 0) + 1) }); } }); this.seedLoot();   /* v629: the fixed items (tower sniper, clinic roof) first, so the random ones keep away from them */
    this.animals = makeAnimals(seed >>> 0 || 1); this.aRnd = seeded(((seed >>> 0) || 1) * 3 + 17); this.animalKills = 0;   /* v696: the village animals (empty list when the village is off / on another map) */
    for (const a of this.animals) { if (a.mode === 'circle') continue; const Kr = ANIMAL[a.k].r + 0.05; if (!hitsSolid(this.L, a.x, a.z, Kr)) continue;   /* v697: an animal that would start inside a wall / prop (it is bigger than the old collision circle) is moved to the nearest free spot */
      let done = false; for (let rr = 0.5; rr <= 9 && !done; rr += 0.5) for (let k = 0; k < 16 && !done; k++) { const an = k * 0.3927 + rr, x = a.x + Math.cos(an) * rr, z = a.z + Math.sin(an) * rr, b = a.b; if (x > b[0] && x < b[2] && z > b[1] && z < b[3] && !hitsSolid(this.L, x, z, Kr)) { a.x = a.hx = a.tx = a.px = x; a.z = a.hz = a.tz = a.pz = z; done = true; } } }
    this.Z = makeZone(seed >>> 0 || 1); this.airN = 0; this.airSent = false; this.flares = []; this.flareN = 0;   // v251: the bots follow the blue circle, the airdrop plane flies on a schedule
  }
  pick(arr) { return arr[Math.floor(this.R() * arr.length)]; }
  nearSpawn(b) { const c = this.L.spawns.filter((s) => Math.hypot(s.x - b.x, s.z - b.z) < 170 && Math.hypot(s.x - b.x, s.z - b.z) > 30); return c.length ? this.pick(c) : this.pick(this.L.spawns); }
  spawnPoint(avoid) { const L = this.L; let best = null, bd = -1; for (let i = 0; i < 6; i++) { const p = this.pick(L.spawns); const d = avoid ? Math.hypot(p.x - avoid.x, p.z - avoid.z) : (HOT.length && hotAt(p.x, p.z) ? 100 : 99); if (d > bd) { bd = d; best = p; } } return best; }   /* v713: with nobody to avoid, a spawn inside a risky place wins over the first pick (same six random draws as before) */
  newBot(i) { const p = this.spawnPoint(null), w = this.R() < 0.45 ? 'pistol' : 'ak'; return { id: i, x: p.x, z: p.z, yaw: this.R() * 6.28, hp: 100, alive: true, respawn: 0, weapon: w, path: null, pi: 0, think: 0, cool: 1, react: 0, seen: false, speed: 0, walk: false, strafe: 1, strafeT: 0, flash: 0, dieT: 0, alert: 0, y: null, cl: null, bld: null, stk: 0, unst: 0, mvT: 0, mvD: 0, rsT: 0, stn: 0, stT: 0, gr: 0, mo: 0, thw: this.diff === 'hard' || this.diff === 'vhard' || (this.diff === 'medium' && i < 5), nadeCd: 6 + this.R() * 10, hurtT: 0, hide: 0, peek: 0, coolHide: 0, cov: null, lk: null, pendN: null, thr: 0 }; }
  /* v302: a bot comes back like in PUBG: never in front of anybody. A random point INSIDE the safe circle (a different one every time, away from the last few), at least 70 m from every living player and out of every player's line of sight; if no such place exists yet it waits a second and tries again (after ~15 s it takes the best one) */
  respawnPoint(PL, zn, b) {
    const L = this.L, rec = this._rs || (this._rs = []), live = PL.filter((q) => q.alive); let best = null, bs = -1e9;
    for (let i = 0; i < 64; i++) {
      let x, z; if (zn && i >= 48) { const a = this.R() * 6.283, d = zn.r * (1.12 + this.R() * 0.4); x = zn.x + Math.cos(a) * d; z = zn.z + Math.sin(a) * d; }   // the circle is tiny and everybody sees everything: come in from just OUTSIDE it, running in like a PUBG player
      else if (zn && i % 4 !== 3) { const a = this.R() * 6.283, d = Math.sqrt(this.R()) * zn.r * 0.92; x = zn.x + Math.cos(a) * d; z = zn.z + Math.sin(a) * d; } else { const sp = this.pick(L.spawns); x = sp.x; z = sp.z; if (zn && Math.hypot(x - zn.x, z - zn.z) > zn.r * 0.95) continue; }
      if (Math.abs(x) > H - 14 || Math.abs(z) > H - 14 || cmbH(x, z) < -0.3 || hitsSolid(L, x, z, 0.9)) continue; if (!L.nav.free[Math.max(0, Math.min(L.nav.N - 1, Math.floor((x + H) / L.nav.cell))) * L.nav.N + Math.max(0, Math.min(L.nav.N - 1, Math.floor((z + H) / L.nav.cell)))]) continue;
      let dmin = 1e9, seen = false; for (const q of live) { const d = Math.hypot(q.x - x, q.z - z); if (d < dmin) dmin = d; if (d < 220 && los(L, q.x, q.z, x, z)) seen = true; }
      let rmin = 1e9; for (const r of rec) rmin = Math.min(rmin, Math.hypot(r.x - x, r.z - z));
      const sc = Math.min(dmin, 130) + Math.min(rmin, 70) * 0.8 - (seen ? 1000 : 0) - (dmin < 70 ? 500 : 0) + this.R() * 8;
      if (sc > bs) { bs = sc; best = { x, z, ok: !seen && dmin >= 70 }; }
    }
    if (!best) return (b.rsT = (b.rsT || 0) + 1) > 15 ? this.spawnPoint(PL[0]) : null;
    if (!best.ok && (b.rsT = (b.rsT || 0) + 1) <= 15) return null;   // nobody may see him appear: try again in a second
    rec.push(best); if (rec.length > 6) rec.shift(); return best;
  }
  /* v629 LOOT, EVENLY: (1) every lootable building gets items (1 for a shack, up to 5 for a big two-storey one, never all in one corner), every watch tower keeps its weapon; (2) the rest goes outside by BEST CANDIDATE (each new item takes, out of 20 random free spots, the one farthest from every item already placed), so the whole island is covered evenly, no empty quarters and no heaps; (3) the KIND of each item is drawn from the loot table but never the same kind within 12 m, and the rare ones (vest, helmet, sniper...) never within 45-90 m of their own kind, so two vests or two helmets never lie next to each other. Everything uses the match's seeded random numbers (same map for every player of a team). */
  lootGroups() {
    const L = this.L; if (L._lg) return L._lg; const bs = L.buildings.filter((b) => !b.noLoot), sp = L.spots, bi = new Int16Array(sp.length).fill(-1);
    for (let k = 0; k < sp.length; k++) { const q = sp[k]; if (q.force) continue; for (let j = 0; j < bs.length; j++) { const b = bs[j]; if (Math.abs(q.x - b.x) < b.w / 2 + 0.2 && Math.abs(q.z - b.z) < b.d / 2 + 0.2) { bi[k] = j; break; } } }
    return (L._lg = { bs, bi });
  }
  /* v637 JETPACK: a roof spot (a building with a stair up to its roof) may hold a JETPACK instead of what the table gave: about 2 roof spots in 3 (a fixed pick from the spot's own position, so it draws NO random number and every other item stays exactly where it was), never closer than 70 m to another jetpack, at most 6 on the map. */
  lootKind(s, near) {
    const k0 = this.lootKind0(s, near), k = k0 === 'ammo' ? ammoByPos(s.x, s.z) : k0; if (s.w) return (HOT.length && (k === 'pistol' || k === 'revolver' || k === 'shotgun') && hotAt(s.x, s.z) && posH(s.x, s.z, 0x35c8a1d9) % 100 < 60) ? ['m4', 'ak', 'smg', 'm4', 'ak49', 'sniper'][posH(s.x, s.z, 0x1e6b4f27) % 6] : k;   /* v713: a weak gun in a risky place becomes a rifle (about 6 in 10) */   /* weapon spots keep their guns (v694: a generic ammo box becomes one caliber, picked from the spot's position) */
    /* v642: MORE JETPACKS (every roof spot, plus 6 in 100 ordinary spots on the ground, never closer than 40 m to another one, at most 14) and JET FUEL cans (9 in 100 spots, never closer than 35 m to another can). Both pick from the spot's own position (no random number is drawn), so every other item stays where it was. */
    const hh = (salt) => (Math.imul(Math.round(s.x * 10) ^ salt, 2654435761) ^ Math.imul(Math.round(s.z * 10) + 17, 40503)) >>> 0;
    const jetOk = s.roof || hh(0x7f4a7c15) % 100 < (GOJRA ? 12 : 6) * this.lootF;   /* v695: more players, more jetpacks (ground spots x lootF, cap x lootF) */   /* v646: Gojra has 25% fewer buildings (fewer roofs): 12 in 100 ground spots hold a jetpack there, about 9% more jetpacks than before the thinning (6.4 -> 7.0 per match); the default map keeps 6 */
    if (jetOk) { let n = 0, close = false; for (const o of near) if (o.alive && o.k === 'jet') { n++; if (Math.hypot(o.x - s.x, o.z - s.z) < 40) close = true; } if (!close && n < Math.round(14 * this.lootF)) return 'jet'; }
    if (hh(0x51ed270b) % 100 < 9) { let close = false; for (const o of near) if (o.alive && o.k === 'jfuel' && Math.hypot(o.x - s.x, o.z - s.z) < 35) { close = true; break; } if (!close) return 'jfuel'; }
    if (hh(0x3b9d4c61) % 100 < 7) { let close = false; for (const o of near) if (o.alive && o.k === 'gas' && Math.hypot(o.x - s.x, o.z - s.z) < 40) { close = true; break; } if (!close) return 'gas'; }   /* v680: GAS CYLINDER (about 7 in 100 ordinary spots, never closer than 40 m to another one; picked from the spot's own position, no random number is drawn) */
    if (hh(0x2c7e91b5) % 100 < 7) { let close = false; for (const o of near) if (o.alive && o.k === 'oil' && Math.hypot(o.x - s.x, o.z - s.z) < 40) { close = true; break; } if (!close) return 'oil'; }   /* v681: PETROL CAN (about 7 in 100 ordinary spots, never closer than 40 m to another one; position-hash, no random number) */
    if (hh(0x4b7a21c9) % 100 < 3) { let n = 0, close = false; for (const o of near) if (o.alive && o.k === 'flare') { n++; if (Math.hypot(o.x - s.x, o.z - s.z) < 90) close = true; } if (!close && n < Math.max(2, Math.round(3 * this.lootF))) return 'flare'; }   /* v727: FLARE GUN (PUBG: rare, about 3 a match; 3 in 100 ordinary spots, never closer than 90 m to another, at most 3 x lootF; position hash, no random number) */
    if (hh(0x6d2b79f5) % 100 < 14) { let close = false; for (const o of near) if (o.alive && SIL_KINDS.includes(o.k) && Math.hypot(o.x - s.x, o.z - s.z) < 45) { close = true; break; } if (!close) return silByPos(s.x, s.z); }   /* v694: the class (pistol/SMG, rifle, sniper) comes from the spot's position */   /* v687: SUPPRESSOR (about 14 in 100 ordinary spots, never closer than 45 m to another one; position-hash, no random number is drawn) */
    if (hh(0x7a3c19e5) % 100 < 8) { let close = false; for (const o of near) if (o.alive && o.k === 'comp' && Math.hypot(o.x - s.x, o.z - s.z) < 40) { close = true; break; } if (!close) return 'comp'; }   /* v711: COMPENSATOR (about 8 in 100 ordinary spots, never closer than 40 m to another; position-hash, no random number) */
    if (hh(0x5c1d8a47) % 100 < 8) { let close = false; for (const o of near) if (o.alive && o.k === 'extm' && Math.hypot(o.x - s.x, o.z - s.z) < 40) { close = true; break; } if (!close) return 'extm'; }   /* v711: EXTENDED MAGAZINE (same rule) */
    if (hh(0x3d7e6b19) % 100 < 7) { let close = false; for (const o of near) if (o.alive && o.k === 'grip' && Math.hypot(o.x - s.x, o.z - s.z) < 40) { close = true; break; } if (!close) return 'grip'; }   /* v712: VERTICAL GRIP (position hash) */
    if (hh(0x62a9d4f3) % 100 < 7) { let close = false; for (const o of near) if (o.alive && o.k === 'stock' && Math.hypot(o.x - s.x, o.z - s.z) < 40) { close = true; break; } if (!close) return 'stock'; }   /* v712: TACTICAL STOCK (position hash) */
    if (hh(0x1b58c7a1) % 100 < 5) { let close = false; for (const o of near) if (o.alive && o.k === 'sc4' && Math.hypot(o.x - s.x, o.z - s.z) < 55) { close = true; break; } if (!close) return 'sc4'; }   /* v712: 4X SCOPE (rarer, 55 m apart) */
    if (hh(0x3a91f6c5) % 100 < 6) { let close = false; for (const o of near) if (o.alive && o.k === 'sc2' && Math.hypot(o.x - s.x, o.z - s.z) < 50) { close = true; break; } if (!close) return 'sc2'; }   /* v866: 2X SCOPE (a little more common than the 4x, 50 m apart) */
    if (HOT.length && hotAt(s.x, s.z) && HOT_COMMON.has(k) && hh(0x4e1f09d3) % 100 < 70) return HOT_UP[hh(0x2d6a91c7) % HOT_UP.length];   /* v713: a strong item in the risky places */
    return k;
  }
  lootKind0(s, near) {
    const tbl = s.w ? WEAPON_KINDS : LOOT_KINDS, cnt = {}; for (const k of tbl) cnt[k] = (cnt[k] || 0) + 1;
    const ks = Object.keys(cnt), w = ks.map((k) => cnt[k]), far = ks.map((k) => LOOT_FAR[k] || 12);
    for (const o of near) { if (!o.alive || o.spot < 0 || o.gold) continue; const i = ks.indexOf(o.k); if (i < 0 || w[i] === 0) continue; const d = Math.hypot(o.x - s.x, o.z - s.z); if (d < far[i]) w[i] = 0; else if (d < 40) w[i] /= 3; }
    let tot = 0; for (const x of w) tot += x; if (tot <= 0) return this.pick(tbl);
    let r = this.R() * tot; for (let i = 0; i < ks.length; i++) { r -= w[i]; if (r < 0) return ks[i]; } return ks[ks.length - 1];
  }
  seedLoot() {
    const L = this.L, sp = L.spots, { bs, bi } = this.lootGroups(), pick = [], taken = new Set(), R = this.R;
    const dmin = (x, z, list) => { let m = 1e9; for (const k of list) { const q = sp[k], d = (q.x - x) ** 2 + (q.z - z) ** 2; if (d < m) m = d; } return Math.sqrt(m); };
    // 1) the buildings
    for (let j = 0; j < bs.length; j++) {
      const b = bs[j], cand = []; for (let k = 0; k < sp.length; k++) if (bi[k] === j) cand.push(k); if (!cand.length) continue;
      const area = b.w * b.d, fl = b.fl || 1, q0 = 1 + (area > 90 ? 1 : 0) + (area > 220 ? 1 : 0) + (fl >= 2 && area > 60 ? 1 : 0), q = Math.min(cand.length, Math.max(q0, Math.round(q0 * this.lootF))), mine = [];   /* v695: more players, more items in every building */
      for (let n = 0; n < q; n++) {
        const wantUp = n === q - 1 && q >= 3 && fl >= 2 && !mine.some((k) => sp[k].y !== undefined) && cand.some((k) => !taken.has(k) && sp[k].y !== undefined);
        let best = -1, bsx = -1; for (const k of cand) { if (taken.has(k)) continue; if (wantUp && sp[k].y === undefined) continue; const sc = (mine.length ? dmin(sp[k].x, sp[k].z, mine) : 5) + R() * 1.6; if (sc > bsx) { bsx = sc; best = k; } }
        if (best < 0) break; mine.push(best); taken.add(best); pick.push(best);
      }
    }
    for (let k = 0; k < sp.length; k++) if (bi[k] < 0 && !sp[k].force && sp[k].y !== undefined && !taken.has(k)) { taken.add(k); pick.push(k); }   // 2) every watch tower cabin / roof spot that belongs to no building keeps its weapon
    // 3) outside: best candidate
    const out = []; for (let k = 0; k < sp.length; k++) if (bi[k] < 0 && !sp[k].force && sp[k].y === undefined && !taken.has(k)) out.push(k);
    while (pick.length < this.lootN && out.length) {
      let best = -1, bsx = -1; for (let t = 0; t < 20; t++) { const i = Math.floor(R() * out.length), k = out[i]; if (taken.has(k)) continue; const d = dmin(sp[k].x, sp[k].z, pick); if (d > bsx) { bsx = d; best = k; } }
      if (best < 0) break; taken.add(best); pick.push(best);
    }
    // 4) what each one is
    for (let i = pick.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); const t = pick[i]; pick[i] = pick[j]; pick[j] = t; }
    for (const k of pick) { const s = sp[k]; this.used.add(k); this.loot.push({ k: this.lootKind(s, this.loot), x: s.x, z: s.z, y: s.y, spot: k, alive: true, id: (this._id = (this._id || 0) + 1) }); }
  }
  spawnLoot(avoid) {   // v629: a new item (after a pickup) goes where it is needed most: far from other items, and into a building that has nothing left
    const L = this.L, { bi } = this.lootGroups(), bc = new Map(); for (const o of this.loot) if (o.alive && o.spot >= 0 && bi[o.spot] >= 0) bc.set(bi[o.spot], (bc.get(bi[o.spot]) || 0) + 1);
    let best = null, bsx = -1; for (let tries = 0; tries < 30; tries++) {
      const k = Math.floor(this.R() * L.spots.length); if (this.used.has(k)) continue; const s = L.spots[k]; if (s.force) continue;
      if (avoid && Math.hypot(s.x - avoid.x, s.z - avoid.z) < 8) continue;
      let md = 40; for (const o of this.loot) { if (!o.alive || o.spot < 0 || o.gold) continue; const d = Math.hypot(o.x - s.x, o.z - s.z); if (d < md) md = d; }
      const sc = md + (bi[k] >= 0 && !bc.get(bi[k]) ? 25 : 0) + this.R() * 2; if (sc > bsx) { bsx = sc; best = k; }
    }
    if (best === null) return null; const s = L.spots[best]; this.used.add(best);
    const it = { k: this.lootKind(s, this.loot), x: s.x, z: s.z, y: s.y, spot: best, alive: true, id: (this._id = (this._id || 0) + 1) }; this.loot.push(it); return it;
  }
  // v251: put an item on the ground anywhere (a dead bot's gold box, an airdrop): it vanishes after `life` seconds (0 = stays)
  /* v727 FLARE GUN (PUBG): a flare fired inside the blue circle calls a plane with a care package to that spot. At most 2 per match (the whole match, every player together), never two on top of each other. Returns { ok, why }. */
  /* v828 EMPTY-AREA SUPPLY DROP (Dr. Ikrma): a player who comes down from the plane with NO gun, on ground where no weapon lies within 50 m (an open field that later becomes the last circle), gets a care package right next to him: a rifle, 2 boxes of its ammo, 2 medkits, a grenade. At most 2 per player per match; the client asks after landing (combatscene.js), the server decides. Returns 1 if a package was dropped. */
  /* v866 CARE PACKAGES (plane drops and flare crates) always hold a SNIPER (Kar98 + its telescope + .300 ammo) AND a rifle (rotating M4 / AK / AK-49) with its ammo, plus a 4X and a 2X rifle scope and medicine / throwables; the flare crate is richer (silencers, vest, helmet). Items lie in rings round the landing spot. */
  crateKit(n, rich) {
    const rifle = ['m4', 'ak', 'ak49'][(n | 0) % 3], ar = AMMO_OF[rifle], ks = ['sniper', 'sscope', 'am300', 'am300', rifle, ar, ar, 'sc4', 'sc2', 'med', 'med', 'inject', 'grenade'];
    if (rich) ks.push('sils', 'silr', 'vest', 'helmet', 'pills', 'smoke', 'ammo'); else ks.push('vest', 'smoke');
    return ks;
  }
  crate(x, z, ks, life) {
    const sizes = [7, 10, 12], rs = [1.5, 3.0, 4.5]; let ring = 0, idx = 0;
    ks.forEach((k) => { if (idx >= sizes[ring] && ring < 2) { ring++; idx = 0; } const a = idx * (6.2832 / sizes[ring]) + ring * 0.45, ox = Math.cos(a) * rs[ring], oz = Math.sin(a) * rs[ring], ok = !hitsSolid(this.L, x + ox, z + oz, 0.2); idx++;
      this.addLootAt(k, x + (ok ? ox : 0), z + (ok ? oz : 0), { gold: 2, life, am: k === 'm4' || k === 'ak' ? { mag: 30, res: 120 } : k === 'ak49' ? { mag: 40, res: 160 } : k === 'sniper' ? { mag: 5, res: 30 } : 0 }); });
  }
  landSupply(x, z, by = 0) {
    if (!Number.isFinite(x) || !Number.isFinite(z) || !this.L) return 0;
    const S = this._sup || (this._sup = {}); if ((S[by] | 0) >= 2) return 0;
    for (const it of this.loot) if (it.alive && WEAPON_KINDS.includes(it.k) && (it.x - x) ** 2 + (it.z - z) ** 2 < 2500) return 0;
    S[by] = (S[by] | 0) + 1; const n = (this._supN = (this._supN | 0) + 1), gun = ['m4', 'ak', 'ak49'][n % 3], am = AMMO_OF[gun], ks = [gun, am, am, 'med', 'med', 'grenade'];
    ks.forEach((k, i) => { const a = i * 1.0472 + 0.4, ox = Math.cos(a) * 1.7, oz = Math.sin(a) * 1.7, ok = !hitsSolid(this.L, x + ox, z + oz, 0.2); this.addLootAt(k, x + (ok ? ox : 0), z + (ok ? oz : 0), { gold: 2, life: 600, am: k === 'm4' || k === 'ak' ? { mag: 30, res: 90 } : k === 'ak49' ? { mag: 40, res: 120 } : 0 }); });
    this.events.push({ k: 'supply', x, z, by }); return 1;
  }
  callFlare(x, z, by) {
    if (!this.Z || !Number.isFinite(x) || !Number.isFinite(z)) return { ok: 0, why: 'NO PLANE CAN COME HERE' };
    if (this.flareN >= 2) return { ok: 0, why: 'THE PLANE HAS ALREADY BROUGHT 2 FLARE CARE PACKAGES THIS MATCH' };
    const zn = this._zn || zoneAt(this.Z, this.t); if (Math.hypot(x - zn.x, z - zn.z) > zn.r - 4) return { ok: 0, why: 'OUTSIDE THE BLUE CIRCLE - the plane will not come. Fire it INSIDE the safe zone' };
    for (const f of this.flares) if (Math.hypot(f.x - x, f.z - z) < 60) return { ok: 0, why: 'A FLARE PLANE IS ALREADY COMING TO THIS SPOT' };
    const n = 100 + this.flareN++, h = (Math.imul(Math.round(x * 10) ^ n, 2654435761) ^ Math.imul(Math.round(z * 10) + 13, 40503)) >>> 0, a = (h % 6283) / 1000;
    this.flares.push({ n, x, z, hd: [Math.sin(a), Math.cos(a)], t0: this.t + 4, sent: false, by });
    this.events.push({ k: 'flare', x, z, by }); return { ok: 1, why: '' };
  }
  addLootAt(k, x, z, o = {}) { if (k === 'ammo') k = ammoByPos(x, z); const it = { k, x, z, spot: -1, alive: true, id: (this._id = (this._id || 0) + 1), nt: this.t + (o.nt || 0), gold: o.gold || 0, am: o.am || 0 }; if (o.life) it.exp = this.t + o.life; this.loot.push(it); this.events.push({ k: 'lootnew', id: it.id }); return it; }
  // a spot inside the circle (cx, cz, r) the bots can walk to: any spawn point of the island that lies in it, else the middle
  zoneSpot(cx, cz, r, near) { const c = this.L.spawns.filter((s) => Math.hypot(s.x - cx, s.z - cz) < r * 0.9 && (!near || Math.hypot(s.x - near.x, s.z - near.z) < near.d)); if (c.length) return this.pick(c);
    /* v313: the circle has no spawn point inside it any more: the old fallback picked ANY point, often in the river / on the bank / in a wall, so the bot walked to the edge of it and stood there. Now: a point on dry open ground (not water, not the river bank, not in a solid), the nearest spawn to the middle if none is found */
    for (let k = 0; k < 30; k++) { const a = this.R() * 6.28, d = Math.sqrt(this.R()) * r * (k < 20 ? 0.75 : 0.95), x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d; if (cmbH(x, z) > 0.6 && Math.abs(x - riverX(z)) > 7 && !hitsSolid(this.L, x, z, 0.7, cmbH(x, z) + 0.6)) return { x, z }; }
    let bs = null, bd = 1e9; for (const sp of this.L.spawns) { const d = Math.hypot(sp.x - cx, sp.z - cz); if (d < bd) { bd = d; bs = sp; } } return bs || { x: cx, z: cz }; }
  // the player walks over loot: returns the item (and removes it; a new one appears somewhere else after LOOT_RESPAWN seconds)
  take(px, pz, can, py) {   // can(item) = false leaves the item on the ground (backpack full, hands full...)
    for (const it of this.loot) { if (!it.alive || (it.nt && it.nt > this.t)) continue; if ((it.x - px) ** 2 + (it.z - pz) ** 2 < 1.8 * 1.8) { if (it.y !== undefined && py !== undefined && Math.abs(py - it.y) > 1.7) continue; if (can && !can(it)) continue; it.alive = false; if (it.spot >= 0) { if (this.L.spots[it.spot] && this.L.spots[it.spot].force) { /* v356: the special weapons / first aid on the roofs are ONE-TIME: they never come back (a player who died and respawned next to them kept re-looting) */ } else { this.used.delete(it.spot); (this.pend || (this.pend = [])).push(this.t + LOOT_RESPAWN); } } this.events.push({ k: 'lootgone', id: it.id }); return it; } }
    return null;
  }
  // the nearest item within reach that take() refused (for the "E - swap" prompt)
  near(px, pz, py) { let best = null, bd = 2.2 * 2.2; for (const it of this.loot) { if (!it.alive || (it.nt && it.nt > this.t)) continue; if (it.y !== undefined && py !== undefined && Math.abs(py - it.y) > 1.7) continue; const d = (it.x - px) ** 2 + (it.z - pz) ** 2; if (d < bd) { bd = d; best = it; } } return best; }
  // the player drops something: it lies on the ground (it cannot be picked up again for 1.5 s) and never respawns
  dropLoot(k, x, z, gold) { const it = { k, x, z, spot: -1, alive: true, nt: this.t + 2.5, id: (this._id = (this._id || 0) + 1), gold: gold ? 1 : 0 }; if (gold) it.exp = this.t + 150; this.loot.push(it); this.events.push({ k: 'lootnew', id: it.id }); return it; }
  // smoke clouds block the bots' sight
  /* v313 MOLOTOV: a fire patch burns the ground for 8 s; bots standing in it lose health every half second */
  addFire(x, z, r = 3.4, t = 8, by, nb) { (this.fires || (this.fires = [])).push({ x, z, r, t, by, tk: 0.5, nb }); }
  addSmoke(x, z, r = 6.5, t = 15) { (this.smokes || (this.smokes = [])).push({ x, z, r, t }); }
  addShield(x, z, ang, y) { placeShield(x, z, ang, Number.isFinite(y) ? y : cmbH(x, z)); }   // v739
  smoked(ax, az, bx, bz) { if (!this.smokes) return false; for (const s of this.smokes) { const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz || 1; let u = ((s.x - ax) * dx + (s.z - az) * dz) / l2; u = Math.max(0, Math.min(1, u)); if ((ax + dx * u - s.x) ** 2 + (az + dz * u - s.z) ** 2 < s.r * s.r) return true; } return false; }
  // a bullet from (ox,oz) along (fx,fz): the nearest bot it reaches before a wall.  returns the distance or -1
  setDiff(d) { if (DIFFS[d]) { this.diff = d; for (const b of this.bots) { if (b.sq) continue; b.thw = d === 'hard' || d === 'vhard' || (d === 'medium' && b.id < 5); if (d === 'vhard' && !b.droid) { b.gr = Math.max(b.gr, 2); b.mo = Math.max(b.mo, 1); } } } }
  /* v457 INTELLIDROID: an AI soldier that is a TEAMMATE of one real team (3 real players: 2 + 1 + the droid = 2 v 2). Hard setting: tough (150 hp), better aim, faster reactions, frag grenades; it follows its human teammate, kills the regular bots AND the other team (never its own team) and the regular bots shoot at it too. Server only (shared match). */
  /* v829 AI SQUAD (Dr. Ikrma): n (1-4 = the size of the biggest human team) SCIENCE-DAAN bots that form ONE enemy team: they move together behind a leader, hunt the nearest living player, fight the normal bots (and the normal bots them), never each other. They are ordinary bots (b.sq = 1..n) so kills, loot, the bot count and the win rules all work; only their gear, toughness and aim follow sd (easy / hard / vhard): easy = AK + pistol, no armour, no grenades; hard = M4 + AK + SMG + a SNIPER, 150 hp, 2 frags; very hard = M4 + SNIPER + M4 + AK, 220 hp, 3 frags + a fire bottle, quick reactions, good aim. No respawn. */
  addSquad(n, sd = 'hard', ally = false) {
    this.sqAlly = !!ally;   /* v836 ALLIANCE: the squad and the normal bots never shoot each other, they all hunt the players (and their droids) */
    n = Math.max(1, Math.min(8, n | 0 || 1)); if (!DIFFS[sd]) sd = 'hard'; if (sd === 'medium') sd = 'hard'; this.sqs = this.sqs || []; if (this.sqs.length) return;
    const roles = { easy: ['ak', 'pistol', 'ak', 'pistol'], hard: ['m4', 'ak', 'sniper', 'smg'], vhard: ['m4', 'sniper', 'm4', 'ak'] }[sd], hp = { easy: 100, hard: 150, vhard: 220 }[sd];
    /* v834: each squad of up to 4 starts in the QUIETEST spot of the map (60 random spawns tried, the one farthest from every bot - and from the squad placed before it - wins). Before this it spawned on a random bot spawn, among the 36 VERY HARD bots, and was shot dead 1-2 s after the match started, before the player had even landed. v835: n = TWICE the players of the biggest human team (up to 8): groups of 4, each with its own leader. */
    let c = null;
    for (let i = 0; i < n; i++) {
      if (i % 2 === 0) { c = null; let cd = -1; for (let k = 0; k < 60; k++) { const p = this.pick(this.L.spawns); let md = 1e9; for (const o of this.bots) { if (!o.alive || o.x > 9000) continue; const d = Math.hypot(o.x - p.x, o.z - p.z); if (d < md) md = d; } const ec = Math.min(md, 400 - Math.max(Math.abs(p.x), Math.abs(p.z)) * 1.0 + 100); if (ec > cd) { cd = ec; c = p; } } c = c || this.spawnPoint(null); }
      const b = this.newBot(this.bots.length); b.sq = i + 1; b.sqg = (i / 2) | 0; b.sqGrace = this.t + 90; b.sqd = sd; b.hp = hp; b.weapon = roles[i % 4]; b.thw = sd !== 'easy'; b.gr = sd === 'vhard' ? 3 : sd === 'hard' ? 2 : 0; b.mo = sd === 'vhard' ? 1 : 0; b.nadeCd = 6 + (i % 4) * 2; b.skin = false; b.x = c.x; b.z = c.z;
      for (let k = 0; k < 14 && i % 2; k++) { const a = this.R() * 6.283, r = 2 + this.R() * 3.5, x = c.x + Math.cos(a) * r, z = c.z + Math.sin(a) * r; if (!hitsSolid(this.L, x, z, 0.55) && cmbH(x, z) > -0.3) { b.x = x; b.z = z; break; } }
      this.bots.push(b); this.sqs.push(b);
    }
    this.sqPh = this.R() * 6.283; this.sqG = Math.max(1, Math.ceil(this.sqs.length / 2));   /* v855: pairs - each pair has its own approach side around the player */
    this.droidBot = this.droidBot || this.sqs[0];
    try { this.addSquadVeh(); } catch (e) { this.sv = []; }   /* v854: every squad rides in a jeep (3-4 members) or on a bike (1-2) */
  }
  /* v854 SQUAD VEHICLES (release 2): each squad group starts INSIDE a jeep (3-4 members, 4 seats) or on a dirt bike (1-2 members, 2 seats) and drives at the nearest living player over open ground (it feels its way round walls, trees, steep slopes, the sea and the bridge deck). Within 45 m of a player, or when a rider is hit, or when it is stuck for 2.5 s, everybody jumps off and fights on foot; 25 s later, with every member close and the players far away, they climb back on. Nobody shoots from the vehicle; the vehicle runs players over (event 'vram'). The vehicle itself cannot be destroyed (the riders can be shot). Only the sim moves it: clients draw it from sim.sv (solo) or from the snapshot (online). */
  addSquadVeh() {
    this.sv = []; const S = this.sqs || []; const gs = [...new Set(S.map((b) => b.sqg | 0))];
    for (const g of gs) {
      const mem = S.filter((b) => (b.sqg | 0) === g && b.alive); if (!mem.length) continue; const k = mem.length >= 3 ? 'jeep' : 'bike', n = k === 'jeep' ? 4 : 2, c = mem[0];
      let px = c.x, pz = c.z; for (let t = 0; t < 24; t++) { const a = this.R() * 6.283, r = t ? 3 + this.R() * 4 : 0, x = c.x + Math.cos(a) * r, z = c.z + Math.sin(a) * r; if (!this.vBlocked(x, z, x, z, k === 'jeep' ? 1.6 : 0.9)) { px = x; pz = z; break; } }
      const v = { id: this.sv.length + 1, g, k, x: px, z: pz, y: cmbH(px, pz), yaw: this.R() * 6.283, sp: 0, seats: new Array(n).fill(null), stuck: 0, noBoard: 0, rt: 0, ramT: 0 };
      mem.slice(0, n).forEach((b, i) => { v.seats[i] = b; b.vid = v.id; b.seat = i; b.vHp = b.hp; b.x = px; b.z = pz; b.y = null; });
      this.sv.push(v);
    }
  }
  /* v859: a player takes an EMPTY squad vehicle (nobody sits on it): it leaves the sim and the client turns it into a normal drivable vehicle (solo / solo+AI only: online matches are run by the server) */
  sqTake(id) { const i = (this.sv || []).findIndex((v) => v.id === id); if (i < 0) return null; const v = this.sv[i]; if (v.seats.some(Boolean)) return null; this.sv.splice(i, 1); for (const b of this.sqs || []) if (b.vid === v.id) b.vid = 0; return { k: v.k, x: v.x, z: v.z, y: v.y, yaw: v.yaw }; }
  vBlocked(x0, z0, x1, z1, R) {
    if (Math.abs(x1) > 380 || Math.abs(z1) > 380) return true;
    const h1 = cmbH(x1, z1); if (h1 < SEA_Y + 0.55 || onDeck(x1, z1)) return true;
    if (x0 !== x1 || z0 !== z1) { const st = Math.hypot(x1 - x0, z1 - z0); if (Math.abs(h1 - cmbH(x0, z0)) > 0.55 * st + 0.35) return true; }
    return hitsSolid(this.L, x1, z1, R, h1 + 0.5);
  }
  /* v858: the squad vehicle is blocked by its WHOLE body (nose, middle and tail), not only by one circle at its middle: a bike (2.1 m long) / jeep (3.8 m) used to drive its front wheel or its tail into walls, trees and props ('the bike clips') because only the centre point was tested */
  vBlockedB(x0, z0, x1, z1, yaw, k, self) {
    const sy = Math.sin(yaw), cy = Math.cos(yaw), P = k === 'bike' ? VB_BIKE : VB_JEEP;
    for (let i = 0; i < P.length; i++) { const d = P[i][0], r = P[i][1]; if (this.vBlocked(x0 + sy * d, z0 + cy * d, x1 + sy * d, z1 + cy * d, r)) return true; }
    if (self !== undefined) { const s1 = this.vSep(x1, z1, yaw, k, self); if (s1 < 0 && s1 < this.vSep(x0, z0, yaw, k, self) - 0.001) return true; }   /* v869: another jeep / bike (squad or map vehicle) is SOLID: never drive INTO it (a vehicle that already overlaps may still drive out) */
    return false;
  }
  /* v869: the gap (metres, negative = overlapping) between a squad vehicle body at (x, z, yaw) and every OTHER vehicle: the other squad jeeps / bikes and the map vehicles the scene feeds in (sim.extCars, sim coordinates); each body is a row of circles along its length */
  vSep(x, z, yaw, k, self) {
    let m = 1e9; const sy = Math.sin(yaw), cy = Math.cos(yaw), P = k === 'bike' ? VB_BIKE : VB_JEEP;
    const one = (ox, oz, oyaw, rows) => { if ((ox - x) ** 2 + (oz - z) ** 2 > 100) return; const osy = Math.sin(oyaw), ocy = Math.cos(oyaw); for (let i = 0; i < P.length; i++) { const px = x + sy * P[i][0], pz = z + cy * P[i][0]; for (let j = 0; j < rows.length; j++) { const qx = ox + osy * rows[j][0], qz = oz + ocy * rows[j][0], g = Math.hypot(px - qx, pz - qz) - P[i][1] - rows[j][1]; if (g < m) m = g; } } };
    for (const o of this.sv || []) { if (o === self || o.id === (self && self.id)) continue; one(o.x, o.z, o.yaw, o.k === 'bike' ? VB_BIKE : VB_JEEP); }
    for (const o of this.extCars || []) { const hw = Math.max(0.3, o.hw * 0.92), e = Math.max(0, o.hl - hw); one(o.x, o.z, o.yaw, e > 0.2 ? [[-e, hw], [0, hw], [e, hw]] : [[0, hw]]); }
    return m;
  }
  sqSeatPos(v, i) { const o = v.k === 'jeep' ? SQ_JEEP_SEAT[i] || SQ_JEEP_SEAT[0] : SQ_BIKE_SEAT[i] || SQ_BIKE_SEAT[0], sy = Math.sin(v.yaw), cy = Math.cos(v.yaw); return { x: v.x + sy * o[0] + cy * o[1], z: v.z + cy * o[0] - sy * o[1] }; }
  sqDismount(v, why) {
    v.noBoard = this.t + 25; v.why = why;
    v.seats.forEach((b, i) => { if (!b) return; b.vid = 0; b.seat = -1; b.y = null; const a0 = v.yaw + (i % 2 ? -1.57 : 1.57); let ok = false; for (let t = 0; t < 8 && !ok; t++) { const r = 2.3 + (t >> 1) * 0.9 + (i >> 1) * 0.9, a = a0 + (t % 2 ? 0.5 : -0.5) * (t >> 1), x = v.x + Math.sin(a) * r, z = v.z + Math.cos(a) * r; if (!hitsSolid(this.L, x, z, 0.55) && cmbH(x, z) > SEA_Y + 0.6 && !onDeck(x, z)) { b.x = x; b.z = z; ok = true; } } if (!ok) { b.x = v.x; b.z = v.z; } b.alert = 3; b.think = 0; b.path = null; b.hide = 0; b.cov = null; b.speed = 0; v.seats[i] = null; });
  }
  sqVehTick(dt, PL) {
    for (const v of this.sv || []) {
      for (let i = 0; i < v.seats.length; i++) { const b = v.seats[i]; if (b && (!b.alive || b.vid !== v.id)) { if (b.vid === v.id) b.vid = 0; v.seats[i] = null; } }
      if (!v.seats[0]) { const j = v.seats.findIndex(Boolean); if (j > 0) { v.seats[0] = v.seats[j]; v.seats[j] = null; v.seats[0].seat = 0; } }
      const drv = v.seats[0]; let tp = null, td = 1e9; for (const p of PL) { if (!p || !p.alive) continue; const d = Math.hypot(p.x - v.x, p.z - v.z); if (d < td) { td = d; tp = p; } }
      v.ramT -= dt;
      if (tp && !v.fd) { const fk0 = this.sqFlank(v.g, tp, 70); if (td < 50 || Math.hypot(fk0.x - v.x, fk0.z - v.z) < 14) v.fd = true; }   /* v855: my side reached (or the player is already close): now straight at him */
      if (drv) {
        let hurt = false; for (const b of v.seats) if (b) { if (b.hp < (b.vHp == null ? b.hp : b.vHp) - 2) hurt = true; b.vHp = b.hp; }
        if (tp) { const fk1 = this.sqFlank(v.g, tp, 70), ad = v.fd ? td : Math.hypot(fk1.x - v.x, fk1.z - v.z); if (v.fdp !== v.fd) { v.fdp = v.fd; v.pgD = undefined; } if (v.pgD === undefined || ad < v.pgD - 8) { v.pgD = ad; v.pgT = this.t; } else if (this.t - v.pgT > 14) v.stuck = 99; }   /* v855: progress = getting closer to MY SIDE of the player first, then to the player */   /* no real progress towards the player for 14 s (a river, a wall line): give up and walk */
        if (hurt || (tp && td < 45) || v.stuck > 4.5) { this.sqDismount(v, hurt ? 'hit' : v.stuck > 4.5 ? 'stuck' : 'near'); v.sp = 0; v.stuck = 0; v.pgD = undefined; continue; }
        if (!tp) { v.sp = Math.max(0, v.sp - 8 * dt); }
        else {
          const bike = v.k === 'bike', VM = bike ? 19 : 16, R = bike ? 0.9 : 1.6, RM = bike ? 0.6 : 1.05, fk = this.sqFlank(v.g, tp, 70); let aim = tp; if (!v.fd) { aim = fk; if (td < 110) { const av = Math.atan2(v.x - tp.x, v.z - tp.z), af = Math.atan2(fk.x - tp.x, fk.z - tp.z), dd = Math.atan2(Math.sin(af - av), Math.cos(af - av)); if (Math.abs(dd) > 0.4) { const rr = Math.max(75, td), aa = av + Math.sign(dd) * 0.6; aim = { x: tp.x + Math.sin(aa) * rr, z: tp.z + Math.cos(aa) * rr }; } } }   /* v855: near the player the bike goes ROUND him (an orbit step of 35 degrees at 75 m or more) to its own side instead of cutting through his circle */
          const want = Math.atan2(aim.x - v.x, aim.z - v.z), fr = (a, d) => { for (let q = 1.6; q <= d + 0.01; q += 1.6) if (this.vBlocked(v.x, v.z, v.x + Math.sin(a) * q, v.z + Math.cos(a) * q, R)) return false; return true; };   /* plan with a fat margin (R), move with the real body (RM) */
          if (v.rt > 0) {   /* backing out of a corner: reverse with the nose swinging round */
            v.rt -= dt; v.sp += Math.max(-14 * dt, Math.min(14 * dt, -5 - v.sp)); v.yaw += (v.rs || 1) * 1.2 * dt;
            const bx = v.x + Math.sin(v.yaw) * v.sp * dt, bz = v.z + Math.cos(v.yaw) * v.sp * dt; if (!this.vBlockedB(v.x, v.z, bx, bz, v.yaw, v.k, v)) { v.x = bx; v.z = bz; } else v.sp = 0;
          } else {
            const LA = bike ? 11 : 13; let best = want; if (!fr(want, LA)) { best = null; const sg = v.sd || (v.sd = this.R() < 0.5 ? 1 : -1); v.sdT = this.t + 2; for (const da of [0.45, 0.9, 1.4, 2.0, 2.8]) { if (fr(want + sg * da, LA)) { best = want + sg * da; break; } if (fr(want - sg * da, LA)) { best = want - sg * da; break; } } if (best === null) best = want + sg * 1.8; } else if (v.sdT && this.t > v.sdT) v.sd = 0;
            let da = best - v.yaw; da = Math.atan2(Math.sin(da), Math.cos(da)); const tr = (bike ? 2.6 : 2.0) / (1 + Math.abs(v.sp) * 0.05); v.yaw += Math.max(-tr * dt, Math.min(tr * dt, da));
            const tv = VM * (Math.abs(da) > 1.1 ? 0.3 : Math.abs(da) > 0.5 ? 0.65 : 1); v.sp += Math.max(-14 * dt, Math.min(7 * dt, tv - v.sp));
            const nx = v.x + Math.sin(v.yaw) * v.sp * dt, nz = v.z + Math.cos(v.yaw) * v.sp * dt;
            if (this.vBlockedB(v.x, v.z, nx, nz, v.yaw, v.k, v)) { v.sp = 0; v.stuck += dt; if (v.stuck > 0.7 && !(v.rt > 0)) { v.rt = 1.4; v.rs = this.R() < 0.5 ? -1 : 1; v.stuck += 0.35; } } else { v.x = nx; v.z = nz; v.stuck = Math.max(0, v.stuck - dt * 0.8); }
          }
          v.y = cmbH(v.x, v.z);
          if (v.sp > 5 && v.ramT <= 0) for (const p of PL) { if (!p || !p.alive) continue; if (Math.hypot(p.x - v.x, p.z - v.z) < (bike ? 1.5 : 2.3) && !(p.y !== undefined && Math.abs(p.y - v.y) > 2.5)) { v.ramT = 1; this.events.push({ k: 'vram', x: p.x, z: p.z, tp: p.id, dmg: Math.round(Math.min(90, (v.sp - 3) * 6)), vk: v.k }); } }
        }
      } else {
        v.sp = Math.max(0, v.sp - 12 * dt); if (v.sp > 0.2) { const nx = v.x + Math.sin(v.yaw) * v.sp * dt, nz = v.z + Math.cos(v.yaw) * v.sp * dt; if (!this.vBlockedB(v.x, v.z, nx, nz, v.yaw, v.k, v)) { v.x = nx; v.z = nz; v.y = cmbH(v.x, v.z); } else v.sp = 0; }
        if (this.t >= v.noBoard && (!tp || td > 140)) { const mem = (this.sqs || []).filter((b) => b.alive && (b.sqg | 0) === v.g && !b.vid); if (mem.length && mem.length <= v.seats.length && mem.every((b) => Math.hypot(b.x - v.x, b.z - v.z) < 14 && b.y == null && !b.cl)) { mem.forEach((b, i) => { v.seats[i] = b; b.vid = v.id; b.seat = i; b.vHp = b.hp; b.path = null; }); v.stuck = 0; v.pgD = undefined; } }
      }
      v.seats.forEach((b, i) => { if (!b) return; const q = this.sqSeatPos(v, i); b.x = q.x; b.z = q.z; b.y = null; b.yaw = v.yaw; b.speed = 0; b.walk = false; b.stn = 0; b.seen = false; b.thr = 0; });
    }
  }
  /* v855 STRATEGY: every pair of Science-Daan comes at the player from its OWN side (the sides are spread evenly round the player), so the squads scatter and close in from different directions instead of marching in one clump. Returns the flank point at radius r round the player p for group g. */
  sqFlank(g, p, r) { const G = this.sqG || 1, a0 = (this.sqPh || 0) + ((g | 0) + 0.5) / G * 6.283; for (const k of [1, 0.75, 0.5]) for (const da of [0, 0.25, -0.25, 0.5, -0.5, 0.8, -0.8]) { const a = a0 + da, x = p.x + Math.sin(a) * r * k, z = p.z + Math.cos(a) * r * k; if (!this.vBlocked(x, z, x, z, 2.2)) return { x, z }; } return { x: p.x + Math.sin(a0) * r, z: p.z + Math.cos(a0) * r }; }   /* a flank point inside a house / in the sea is moved round the player until it is on open ground */
  sqLeader(g) { const S = this.sqs || []; for (let i = 0; i < S.length; i++) if (S[i].alive && (S[i].sqg | 0) === (g | 0)) return S[i]; return null; }
  addDroid(tm) {
    const b = this.newBot(this.bots.length); b.droid = true; b.dtm = tm | 0; b.hp = 260; b.thw = true; b.gr = 2; b.mo = 0; b.weapon = 'ak'; b.nadeCd = 5; b.placed = false; b.x = b.z = 9999; this.bots.push(b);   /* waits off the map (not shot, not drawn) until its human teammate has landed */ this.droidBot = b; (this.droids = this.droids || []).push(b);   /* v507: one droid per team that asked for one */ this.ptm = this.ptm || {}; return b; }
  /* v653 YOU REVIVE THE INTELLIDROID: a dead droid (b.alive false) whose human teammate knelt beside it for 7 s gets up with 150 hp, an AK and one frag (the gold box with its old kit stays on the ground). Local sim: called directly; shared match: the server calls it for the 'cdrev' message. Returns true when it got up. */
  reviveDroid(b) {
    if (!b || !b.droid || b.alive || b.placed === false) return false;
    b.alive = true; b.hp = 150; b.respawn = 0; b.dieT = 0; b.hurtT = 0; b.retT = 0; b.alert = 0; b.flash = 0; b.path = null; b.pi = 0; b.think = 0; b.cl = null; b.stn = 0; b.speed = 0; b.walk = false; b.thr = 0; b.pendN = null; b.rv = 0; b.rvP = 0; b.rvT = 0; b.rvCd = 0; b.seen = false; b.lk = null; b.cov = null; b.hide = 0; b.peek = 0; b.stk = 0; b.unst = 0; b.weapon = 'ak'; b.gr = Math.max(b.gr | 0, 1); b.nadeCd = 5; b.cool = 1; b.react = 0;
    this.events.push({ k: 'drevd', id: b.id }); return true; }
  /* v568 INTELLIDROID REVIVES YOU: when its human teammate is DOWN (q.dn) and the droid has time (nobody within 38 m, not hit in the last seconds, not throwing, on the ground) it runs to him, kneels beside him and after 7 s he gets up (event drev). Under fire it fights first. Returns true when it took the whole tick. */
  droidRv(b, PL, dt) {
    if (b.rvCd > 0) b.rvCd -= dt;
    let M = null; for (const q of PL) if (q.dn && q.tm === b.dtm) { M = q; break; }
    if (b.fRv) {   /* v780 FORCE REVIVE: the player pressed the button - the droid drops everything, appears beside the downed player and kneels over him for 5 s (enemies near him do not stop it) */
      if (!M) { b.fRv = 0; b.fRvA = 0; b.rvP = 0; b.rv = 0; return false; }
      if (!b.fRvA) { b.fRvA = 1; b.cl = null; b.pendN = null; b.thr = 0; b.path = null; b.rvP = 0; b.y = null; b.bld = null; const dd = Math.hypot(M.x - b.x, M.z - b.z);
        if (dd > 1.9) { let ok = false; for (let k = 0; k < 48 && !ok; k++) { const a = this.R() * 6.283, r = 1.2 + this.R() * 1.0 + (k > 24 ? 1.5 : 0), x = M.x + Math.cos(a) * r, z = M.z + Math.sin(a) * r; if (!hitsSolid(this.L, x, z, 0.55) && cmbH(x, z) > -0.3) { b.x = x; b.z = z; ok = true; } } if (!ok) { b.x = M.x + 1.2; b.z = M.z; } } }
      const fx = M.x - b.x, fz = M.z - b.z; b.speed = 0; b.walk = false; b.stn = 1; b.path = null; b.yaw += Math.atan2(Math.sin(Math.atan2(fx, fz) - b.yaw), Math.cos(Math.atan2(fx, fz) - b.yaw)) * Math.min(1, dt * 8);
      b.rvP = (b.rvP || 0) + dt; b.rv = Math.min(1, b.rvP / 5);
      if (b.rvP >= 5) { b.rvP = 0; b.rv = 0; b.rvCd = 4; b.fRv = 0; b.fRvA = 0; this.events.push({ k: 'drev', to: M.id }); }
      return true;
    }
    const nearM = !!M && (M.x - b.x) ** 2 + (M.z - b.z) ** 2 < 16;   /* v718: beside him the droid keeps kneeling even when it is hit (it used to stand up and run for 8 s every time a bullet touched it, so a downed player bled out in the middle of every fight) */
    if (!M || b.y != null || b.cl || b.pendN || (!nearM && b.hp < 60 && (b.retT > 0 || b.hurtT > 0)) || (nearM && b.hp < 70)) { b.rvP = 0; b.rv = 0; b.rvT = 0; return false; }
    const kn = (b.rvP || 0) > 0.5, rAl = kn ? 5 : 9, rQ = kn ? 3 : 5;   /* v719: the droid only stops for an enemy that is right on top of it (9 m if he is alert / 5 m if he is not; 5 m / 3 m while kneeling) - fights 15-25 m away no longer keep it from you (in the town map it spent the whole 40 s bleed-out shooting bots) */
    for (const q of PL) if (q.tm !== b.dtm && q.alive && (q.x - b.x) ** 2 + (q.z - b.z) ** 2 < (kn ? 7 : 12) ** 2) { b.rvP = 0; b.rv = 0; return false; }
    for (const e of this.bots) if (e !== b && !e.droid && e.alive) { const d2 = (e.x - b.x) ** 2 + (e.z - b.z) ** 2; if (d2 < rQ * rQ || (d2 < rAl * rAl && e.alert > 0)) { b.rvP = 0; b.rv = 0; return false; } }
    const L = this.L, dx = M.x - b.x, dz = M.z - b.z, d = Math.hypot(dx, dz) || 1;
    if (b.rvCd > 0) { b.speed = 0; b.stn = 1; return true; }
    if (d > 1.6) {
      b.rvP = 0; b.rv = 0; b.stn = 0; b.walk = false; b.rvT = (b.rvT || 0) + dt;
      if (b.rvT > (d > 30 ? 4 : 9)) { b.rvT = 0; for (let k = 0; k < 40; k++) { const a = this.R() * 6.283, r = 1.4 + this.R() * (d > 30 ? 4 : 1.6), x = M.x + Math.cos(a) * r, z = M.z + Math.sin(a) * r; if (!hitsSolid(L, x, z, 0.55) && cmbH(x, z) > -0.3 && this.clearHop(b, x, z)) { b.x = x; b.z = z; b.path = null; break; } } return true; }   /* last resort: stuck for 22 s */
      b.think -= dt; if (!b.path || b.pi >= b.path.length || b.think <= 0) { b.path = findPath(L, b.x, b.z, M.x, M.z); b.pi = 0; b.think = 0.8; }
      let mx = dx / d, mz = dz / d; if (b.path && b.pi < b.path.length) { const [wx, wz] = b.path[b.pi], ex = wx - b.x, ez = wz - b.z, ed = Math.hypot(ex, ez); if (ed < 1.4) b.pi++; else { mx = ex / ed; mz = ez / ed; } }
      const sp = d > 14 ? 9 : 7, want = Math.atan2(mx, mz); b.yaw += Math.atan2(Math.sin(want - b.yaw), Math.cos(want - b.yaw)) * Math.min(1, dt * 8);
      this.step(b, mx * sp * dt, mz * sp * dt); b.speed = sp; return true;
    }
    b.speed = 0; b.walk = false; b.stn = 1; b.path = null; b.rvT = 0; b.yaw += Math.atan2(Math.sin(Math.atan2(dx, dz) - b.yaw), Math.cos(Math.atan2(dx, dz) - b.yaw)) * Math.min(1, dt * 8);
    b.rvP = (b.rvP || 0) + dt; b.rv = Math.min(1, b.rvP / 7);
    if (b.rvP >= 7) { b.rvP = 0; b.rv = 0; b.rvCd = 4; this.events.push({ k: 'drev', to: M.id }); }
    return true;
  }
  /* v780: the FORCE REVIVE button: the INTELLIDROID of team tm (alive, placed) is ordered to the downed player at once */
  /* v781 DROID STANCE: when it has no enemy in sight it copies its human mate while it is near him (he crouches / lies down = it crouches / lies down beside him) and ducks (crouch, prone when badly hurt) for a few seconds after it was hit */
  droidStn(b) { const M = b.mate; if (!M || !M.alive) return 0; if (b.hurtT > 0 && b.hp < 150) return b.hp < 80 ? 2 : 1; return (b.mateD || 99) < 8 ? Math.max(0, Math.min(2, M.stn | 0)) : 0; }
  forceDroid(tm) { const D = this.bots.find((q) => q.droid && q.dtm === tm && q.alive && q.placed !== false); if (!D || D.fRv) return false; D.fRv = 1; D.fRvA = 0; D.rvP = 0; D.rvT = 0; return true; }
  droidFollow(PL) { for (const D of this.droids || []) this.droidFollow1(PL, D); }
  droidFollow1(PL, D) {   // v458: the droid starts next to its human teammate and stays within ~10 m of him (it is teleported back to a free spot beside him only if it falls 60 m behind)
    if (!D || !D.alive) return; let q0 = null, qd = 1e18; for (const q of PL) { if (q.tm !== D.dtm || !q.alive) continue; const dd = (q.x - D.x) ** 2 + (q.z - D.z) ** 2; if (dd < qd) { qd = dd; q0 = q; } } if (!q0) { D.farMate = false; return; }
    const d = Math.sqrt(qd); D.farMate = d > 12; D.mateD = d; D.mate = q0;
    if (!D.placed || (d > 45 && !q0.rd)) for (let k = 0; k < 40; k++) {   /* v568: after YOUR respawn parachute (q0.rd) it is never teleported to you: it stays where it is and walks to you */   /* v482: 60 m (was 40) - with the faster run the jump back to you is a last resort */ const a = this.R() * 6.283, r = 3 + this.R() * (k < 16 ? 4 : 9), x = q0.x + Math.cos(a) * r, z = q0.z + Math.sin(a) * r; if (!hitsSolid(this.L, x, z, 0.55) && cmbH(x, z) > -0.3) { D.x = x; D.z = z; D.y = null; D.cl = null; D.bld = null; D.path = null; D.placed = true; D.seen = false; D.alert = 0; break; } } }
  pseudo(e) { const q = e._ps || (e._ps = { bt: e, id: -10 - e.id }); q.x = e.x; q.z = e.z; q.y = e.y == null ? undefined : e.y; q.alive = e.alive; q.hp = e.hp; q.mv = e.speed || 0; q.stn = e.stn | 0; q.tm = e.droid ? e.dtm : -1; return q; }
  candsFor(b, PL) {   // who this bot may shoot: normal bots = every player + the droid; the droid = the players of the OTHER teams + the normal bots
    const DS = this.droids || [], SQ = this.sqs || []; if (!DS.length && !SQ.length) return PL;
    if (b.sq) { const o = PL.slice(); for (const e of this.bots) if (e !== b && e.alive && !e.sq && !(e.droid && !e.placed) && !(this.sqAlly && !e.droid) && (e.x - b.x) ** 2 + (e.z - b.z) ** 2 < 100 * 100) o.push(this.pseudo(e)); return o; }   /* v829: the AI SQUAD shoots every player, every normal bot and every droid near it, never its own team */
    if (b.droid) { const M = b.mate, hot = b.retT > 0; if (M && b.mateD > 30 && !hot) return []; const near = (q) => hot ? Math.hypot(q.x - b.x, q.z - b.z) < 75 : (!M || Math.hypot(q.x - M.x, q.z - M.z) < 45); const o = PL.filter((q) => q.tm !== b.dtm && near(q)); for (const e of this.bots) if (e !== b && e.alive && (!e.droid || (e.dtm !== b.dtm && e.placed)) && near(e)) o.push(this.pseudo(e)); return o; }   /* v529: shot at = it answers anybody within 75 m of ITSELF for 8 s (before, only enemies near its human were allowed, so a far shooter killed it without an answer) */   /* v507: it also fights the droids of the OTHER teams */
    const lv = DS.filter((D) => D.alive && D.placed).concat(this.sqAlly ? [] : SQ.filter((D) => D.alive)); return lv.length ? PL.concat(lv.map((D) => this.pseudo(D))) : PL; }   /* v829: normal bots also shoot at the squad */
  friendly(b, by) { return !!(b.droid && (!b.placed || (this.soloDroid ? by === undefined : this.ptm && this.ptm[by] === b.dtm))); }   // a bullet / blast of the droid's own team never hurts it
  shoot(ox, oz, fx, fz, range, dmg, yAbs, by, slack, bal, wid) {   /* v298: slack = extra hit radius the SERVER gives remote shooters: the bot they saw was ~0.3 s old (ping), so a moving bot was a metre away from where the sniper aimed */
    let yW = yAbs; if (yAbs !== undefined) { const g0 = cmbH(ox, oz); if (yAbs < g0 + 1.05) yW = bal && Number.isFinite(bal.y) ? Math.max(yAbs, Math.min(bal.y, g0 + 1.55)) : g0 + 1.3;   /* v444: a crouching shooter's camera sees (and shoots) over a 0.95 m window sill */ }   /* v414: a PRONE / crouching shooter fires along the CAMERA line (it sees over a window sill, a low wall...): the wall test used his belly height, so the sill ate every bullet and a bot in the window could not be hit */
    const slp = bal && Number.isFinite(bal.y), yAt = slp ? (a) => bal.y + bal.sl * a - bal.k * a * a : (() => { const yy = yW !== undefined ? yW : cmbH(ox, oz) + 1.3; return () => yy; })(), wall0 = rayWalls(this.L, ox, oz, fx, fz, range, 1.3, yW, slp ? yAt : undefined), tstop = terrainStop(ox, oz, fx, fz, range, yAt), wall = Math.min(wall0, tstop);   /* v540: hills stop bullets */
    let best = null, bd = Math.min(range, wall), bhead = false, bRel, bH = 1.8; const DF = DIFFS[this.diff] || DIFFS.medium;
    for (const b of this.bots) { if (!b.alive || this.friendly(b, by)) continue; const dx = b.x - ox, dz = b.z - oz, a = dx * fx + dz * fz; if (a < 0.2 || a > bd) continue; const pr = Math.abs(-dx * fz + dz * fx); if (pr > (b.sq && DIFFS[b.sqd] ? DIFFS[b.sqd].R : DF.R) + (slack || 0)) continue;
      let head = false, rl0, H0 = 1.8; if (bal) { const gy = b.y != null ? b.y : onDeck(b.x, b.z) ? BRIDGE.y : cmbH(b.x, b.z), H = STH[b.stn | 0], rel = bal.y + bal.sl * a - bal.k * a * a - gy; if (rel < -0.1 || rel > H + 0.1) continue; head = rel >= H - 0.35 && pr < (b.sq && DIFFS[b.sqd] ? DIFFS[b.sqd].R : DF.R) * 0.9 + (slack || 0); rl0 = rel; H0 = H; }   /* v331: the bullet must pass through the bot (feet to head, lower when he crouches or lies down); the top 30 cm is the head */
      best = b; bd = a; bhead = head; bRel = rl0; bH = H0; }
    let ba = null;   /* v696: a cow or goat in the line of fire takes the bullet if it is nearer than any bot (height checked like a bot's) */
    if (this.animals.length) { let ad = Math.min(bd, wall, range), rA = 1; for (const a of this.animals) { if (!a.alive) continue; const K = ANIMAL[a.k], dx = a.x - ox, dz = a.z - oz, t = dx * fx + dz * fz; if (t < 0.2 || t > ad) continue; if (Math.abs(-dx * fz + dz * fx) > K.r + (slack || 0) * 0.5) continue; let rel = 0.8; if (bal) { rel = bal.y + bal.sl * t - bal.k * t * t - cmbH(a.x, a.z); if (rel < -0.1 || rel > K.H + 0.1) continue; } ba = a; ad = t; rA = rel; } if (ba) { best = null; bd = ad; this.lastBest = null; this.hurtAnimal(ba, this.bulletDmg(wid, dmg, ad, false, rA, ANIMAL[ba.k].H, DF), by); } }
    this.lastBest = best; if (best) { best.lastHead = bhead; this.hurt(best, this.bulletDmg(wid, dmg, bd, bhead, bRel, bH, best.sq && DIFFS[best.sqd] ? DIFFS[best.sqd] : DF), ox, oz, by, wid); } return best || ba ? bd : (wall < range ? wall : -1);
  }
  /* v597: a bot may only HOP (stuck rescue) to a spot it could walk to in a straight line: no wall between, and not into / out of a building (a stuck bot beside a wall used to jump through it and appear inside next to the window) */
  clearHop(b, x, z) { const dx = x - b.x, dz = z - b.z, d = Math.hypot(dx, dz); if (d < 0.05) return true; if (this.bldIn(x, z) !== this.bldIn(b.x, b.z)) return false; try { return rayWalls(this.L, b.x, b.z, dx / d, dz / d, d, 0.9, b.y == null ? undefined : b.y) >= d - 0.12; } catch (e) { return true; } }
  bldIn(x, z) { const a = this.L.buildings; for (let i = 0; i < a.length; i++) { const B = a[i]; if (B.w && B.kind !== 'tower' && Math.abs(x - B.x) < B.w / 2 && Math.abs(z - B.z) < B.d / 2) return i; } return -1; }   // v414: which building footprint a point is inside (-1 = outside)
  ram(x, z, fx, fz, hl, hw, dmg, by) { let n = 0; for (const b of this.bots) { if (!b.alive || this.friendly(b, by)) continue; const dx = b.x - x, dz = b.z - z, lz = dx * fx + dz * fz, lx = -dx * fz + dz * fx; if (lz < -0.8 || lz > hl + 0.9 || Math.abs(lx) > hw + 0.9) continue; this.hurt(b, dmg, x, z, by, 'car'); n++; } for (const a of this.animals) { if (!a.alive) continue; const dx = a.x - x, dz = a.z - z, lz = dx * fx + dz * fz, lx = -dx * fz + dz * fx; if (lz < -0.8 || lz > hl + 0.9 || Math.abs(lx) > hw + 0.9) continue; this.hurtAnimal(a, dmg, by); n++; } return n; }   /* v693: a vehicle hit (v696: animals too) - every bot in the car's box (see combatserver ram) */
  melee(x, z, fx, fz, reach, dmg, by) { let n = 0; for (const b of this.bots) { if (!b.alive || this.friendly(b, by)) continue; const dx = b.x - x, dz = b.z - z, d = Math.hypot(dx, dz); if (d > reach || d < 1e-3 || (dx * fx + dz * fz) / d < 0.25) continue; this.hurt(b, dmg * (DIFFS[this.diff] || DIFFS.medium).bm, x, z, by, dmg >= 50 ? 'bat' : 'fist'); n++; } for (const a of this.animals) { if (!a.alive) continue; const dx = a.x - x, dz = a.z - z, d = Math.hypot(dx, dz); if (d > reach + 0.5 || d < 1e-3 || (dx * fx + dz * fz) / d < 0.25) continue; this.hurtAnimal(a, dmg, by); n++; } return n; }
  blast(x, z, r, dmg, by) { for (const b of this.bots) { if (!b.alive || this.friendly(b, by)) continue; const d = Math.hypot(b.x - x, b.z - z); if (d > FRAG_REACH) continue; if (d > 1.5 && !los(this.L, x, z, b.x, b.z)) continue; this.hurt(b, fragDmg(d) * (b.stn === 2 ? 0.8 : 1), x, z, by, 'grenade'); }   /* v604 PUBG frag: lethal within 3.5 m, moderate to 8.5 m, light to 10 m (prone takes 20% less) */
    for (const a of this.animals) { if (!a.alive) continue; const d = Math.hypot(a.x - x, a.z - z); if (d > FRAG_REACH) continue; if (d > 1.5 && !los(this.L, x, z, a.x, a.z)) continue; this.hurtAnimal(a, fragDmg(d), by); }   /* v696: animals are hurt by blasts too */
    /* v601: the bots HEAR a blast: every living bot within 55 m that it did not hit turns alert (investigates the spot) */
    for (const b of this.bots) { if (!b.alive || b.droid || this.friendly(b, by)) continue; const d = Math.hypot(b.x - x, b.z - z); if (d > FRAG_REACH && d < 55) { b.alert = Math.max(b.alert || 0, 6); b.lk = { x, z, t: this.t }; } } }
  /* v563: HP taken by a bot from ONE bullet: PUBG base damage x distance fall-off x hit zone (head / chest / stomach / leg), then the bot's own toughness (DIFFS: a vest on the harder settings). An unknown weapon (old client) keeps the old number. */
  bulletDmg(wid, dmg, dist, head, rel, H, DF) { if (!GUNS[wid]) return dmg * 34 * (head ? 2.3 * DF.hm : DF.bm); const zone = head ? 1 : zoneOf(rel, H, 99) === 2 ? 2 : 0; return gunDamage(wid, dist, zone, rel, H) * (zone === 1 ? DF.hm : DF.bm); }
  /* v696 VILLAGE ANIMALS: a cow / goat takes damage from bullets, blasts, vehicles, melee and standing in a fire; at 0 hp it falls and stays down (the scene lays it on its side) */
  hurtAnimal(a, d, by) { if (!a.alive || !(d > 0)) return; a.hp -= d; a.hurtT = 2.5; a.hit = (a.hit | 0) + 1; if (a.hp <= 0) { a.hp = 0; a.alive = false; a.dieT = 0; this.animalKills++; } }
  hurt(b, d, fromX, fromZ, by, kw, kb) {   /* v726: kw = the weapon that did it, kb = the bot that shot (-3 = a bot / the droid): they go on the kill event for the kill feed */
    if (!b.alive) return; if (b.sq && by < 0 && by !== -2) { if (this.t < (b.sqGrace || 0)) return; d *= 0.55; }   /* v834: the first 90 s the AI SQUAD cannot be hurt by bots (zone and players still can: the plane is still in the air and the player has not landed yet), after that it takes 45 % less damage from them (one squad against 36 bots) */
    b.hp -= d; b.flash = 0.15; b.alert = 8; if (b.droid && d > 0.5) b.retT = 8; if (d > 0.5) { b.hurtT = 2.5; if (fromX !== 0 || fromZ !== 0) b.lk = { x: fromX, z: fromZ, t: this.t }; } const hd = b.lastHead ? 1 : 0; b.lastHead = false; if (b.hp <= 0) { b.alive = false; b.respawn = b.sq ? 1e9 : 7; b.dieT = 0; this.kills++; this.events.push({ k: 'kill', id: b.id, x: b.x, z: b.z, w: b.weapon, by, h: hd, kw, kb });
      const gk = [b.weapon, AMMO_OF[b.weapon] || 'am9', this.pick(['ammo', 'med', 'inject', 'pills', 'grenade', 'smoke'])]; if (b.gr > 0) gk.push('grenade'); if (b.mo > 0) gk.push('molotov'); if (b.skin) { gk.push('skin'); b.skin = false; } if (b.sq ? b.sqd !== 'easy' : (this.diff === 'medium' || this.diff === 'hard')) { gk.push('helmet'); gk.push('vest'); } if (b.sq && b.sqd === 'vhard') gk.push('inject');   /* v840: a Science-Daan sniper also drops its TELESCOPE (the sniper rifle + scope are lootable by anyone) */ if (b.sq && b.weapon === 'sniper') gk.push('sscope');   /* v586 PUBG: a bot that wore armour (medium = level 1, hard = level 2) drops its helmet + vest in the gold box; easy bots have none */ gk.forEach((k, i) => { const a = i * 2.1 + 0.5, ox = Math.cos(a) * 0.7, oz = Math.sin(a) * 0.7, ok = !hitsSolid(this.L, b.x + ox, b.z + oz, 0.2); this.addLootAt(k, b.x + (ok ? ox : 0), b.z + (ok ? oz : 0), { gold: 1, life: 150, am: k === 'ak' || k === 'm4' ? { mag: 30, res: 60 } : k === 'smg' ? { mag: 25, res: 50 } : k === 'sniper' ? { mag: 5, res: 15 } : k === 'pistol' ? { mag: 12, res: 24 } : 0 }); }); }   // v251: a dead bot leaves a GOLD box with its gun + ammo (+ one more thing) for whoever shot it
   
    else this.events.push({ k: 'bothit', id: b.id, x: b.x, z: b.z, h: hd, by });   /* v684: who hit it (so the white hit X shows only for MY bullets) */
  }
  // move a circle through the walls (slides along them)
  step(o, dx, dz, r = 0.45) {
    const L = this.L, gy = o.y == null ? undefined : o.y; let nx = o.x + dx; if (!hitsSolid(L, nx, o.z, r, gy)) o.x = nx; let nz = o.z + dz; if (!hitsSolid(L, o.x, nz, r, gy)) o.z = nz;   // v285: a bot upstairs (o.y) collides with the walls of ITS floor
  }
  // v285: bots follow you UP THE STAIRS into rooms and villas: the foot, the line and the top landing of a building's main flight
  stairInfo(B) { if (B.isT) { const l0 = B.lads[0], lN = B.lads[B.nseg - 1], rise = B.py - B.gy; return { fy: B.gy, rise, foot: { x: B.x, z: B.z + TW.S2 + 1.9 }, xb: l0.fx, zb: l0.fz, xt: lN.ex, zt: lN.ez, top: { x: lN.ex, z: lN.ez }, len: Math.max(8, rise * 1.4) }; }   /* v503: the tower has LADDERS now: a bot walks in at the door, goes to the first ladder and rises straight up the shaft (about 1.6 m/s) to the roof hatch */   /* v340: the tower's spiral: bots climb it too (one turn = 24 steps) */
    const st = B.stairs; if (!st) return null;
    if (st.ax === 'U') { const xa = B.x + st.x0 + st.cw / 2, xb = B.x + st.xb0 + st.cw / 2, zE = B.z + st.zE - 0.2, zM = B.z + st.zS0 + 0.1, len = Math.abs(zE - zM) * 2 + (xb - xa); return { fy: B.fy, rise: st.rise, xb: xa, zb: zE, mx: xa, mz: zM, mx2: xb, xt: xb, zt: zE, foot: { x: xa, z: zE + 1.3 }, top: { x: xb, z: zE + 0.5 }, len, U: 1 }; }
    const zc = B.z + st.z0 + st.sw / 2, d = st.dir > 0 ? 1 : -1, xb = B.x + st.x0 + d * 0.25, xt = B.x + st.x0 + d * ((st.n - 1) * st.tread + 0.7), fz = zc + st.sw / 2 + 0.9; return { fy: B.fy, rise: st.rise, xb, zb: zc, xt, zt: zc, foot: { x: xb, z: fz }, top: { x: xt, z: fz }, len: Math.abs(xt - xb) }; }
  upBld(P) { if (P.y === undefined || !(P.y > cmbH(P.x, P.z) + 2.4)) return null; for (const T of this.L.towers) if (Math.hypot(P.x - T.x, P.z - T.z) < TW.O + 2.6 && P.y > T.gy + 2.4 && P.y < T.py + 3) return T; for (const B of this.L.buildings) if ((B.fl | 0) > 1 && B.stairs && Math.abs(P.x - B.x) < B.w / 2 + 0.5 && Math.abs(P.z - B.z) < B.d / 2 + 0.5 && P.y < B.fy + 2 * B.fh + 1.5) return B; return null; }
  tick(dt, PA) {   // PA = { x, z, hp, alive } of the player (map-local) - v245: or a LIST of players (the shared match on the server): every bot fights the nearest one
    this.t += dt; const L = this.L, PL = Array.isArray(PA) ? PA : [PA], P0 = PL[0];
    { const M = this._pv || (this._pv = new Map()); for (const p of PL) { if (p.id === undefined || p.bt) continue; let q = M.get(p.id); if (!q) { q = { x: p.x, z: p.z, t: this.t, vx: 0, vz: 0, lc: this.t }; M.set(p.id, q); } if (p.x !== q.x || p.z !== q.z) { const w = Math.max(0.03, this.t - q.t); q.vx = Math.max(-9, Math.min(9, (p.x - q.x) / w)); q.vz = Math.max(-9, Math.min(9, (p.z - q.z) / w)); q.x = p.x; q.z = p.z; q.t = this.t; q.lc = this.t; } else if (this.t - q.lc > 0.4) { q.vx = q.vz = 0; } p.ex = p.x + q.vx * 0.3; p.ez = p.z + q.vz * 0.3; } }   /* v541: where a REMOTE player is probably standing NOW (the server only knows where he was ~0.3 s ago: ping) - a bot's bullet must also have a clear line to that spot, so you no longer take hits a moment after you slipped behind a wall */
    for (let i = this.nades.length - 1; i >= 0; i--) { const n = this.nades[i]; n.t -= dt; if (n.t <= 0) { this.nades.splice(i, 1); if (n.mo) this.addFire(n.x, n.z, 3.4, 8, undefined, true); else this.nadeBang(n, PL); } }
    if (this.smokes) { for (const sm of this.smokes) sm.t -= dt; this.smokes = this.smokes.filter((sm) => sm.t > 0); }
    tickShields();   // v739
    if (this.fires) { for (const f of this.fires) { f.t -= dt; f.tk -= dt; if (f.tk <= 0) { f.tk += 0.5; if (!f.nb) for (const b of this.bots) if (b.alive && (b.x - f.x) ** 2 + (b.z - f.z) ** 2 < (f.r + 0.4) ** 2) this.hurt(b, 5.6, f.x, f.z, f.by, 'molotov'); for (const a of this.animals) if (a.alive && (a.x - f.x) ** 2 + (a.z - f.z) ** 2 < (f.r + 0.4 + ANIMAL[a.k].r) ** 2) { this.hurtAnimal(a, ANIMAL[a.k].fire, f.by); a.burn = 3.5; a.bBy = f.by; } } } this.fires = this.fires.filter((f) => f.t > 0); }   /* v696: standing in a fire burns an animal (cow 150 hp: about 6 ticks / 3 s, goat 45 hp: 2 ticks) */
    if (this.animals.length) { const near = (q) => Math.abs(q.x + 290) < 120 && Math.abs(q.z + 265) < 110, actors = []; for (const p of PL) if (p && p.alive !== false && !(p.hp <= 0) && near(p)) actors.push(p); for (const b of this.bots) if (b.alive && near(b)) actors.push(b);   /* v697: everybody an animal could bump into */
    const actx = { rnd: this.aRnd, fires: this.fires, actors, step: (o, dx, dz, r) => this.step(o, dx, dz, r), free: (x, z, r) => !hitsSolid(L, x, z, r + 0.2) }; stepAnimals(this.animals, dt, actx); separateAnimals(this.animals, actors, actx); for (const a of this.animals) { if (!a.alive) { a.dieT += dt; a.burn = 0; a.fl = 0; continue; } if (a.burn > 0) { a.burn -= dt; a.bt = (a.bt || 0) - dt; if (a.bt <= 0) { a.bt += 0.5; this.hurtAnimal(a, 20, a.bBy); } } a.fl = a.burn > 0 ? 1 : 0; } }   /* an animal that stood in a fire keeps BURNING for 3.5 s (20 hp every half second) while it runs about: a cow does not survive it */
    const zn = this.Z ? zoneAt(this.Z, this.t) : null; this._zn = zn;
    for (const it of this.loot) if (it.alive && it.exp && this.t > it.exp) { it.alive = false; this.events.push({ k: 'lootgone', id: it.id }); }
    if (this.Z && this.airN < this.Z.AD.length) {   // v251: the airdrop: the plane appears, later the crate lands and its loot lies there for everybody
      const n = this.airN, q = this.Z.AD[n];
      if (!this.airSent && this.t >= q.t0) { this.airSent = true; const pt = airPoint(this.Z, n); this.events.push({ k: 'airplane', n, x: pt.x, z: pt.z, hd: pt.hd }); }
      if (this.airSent && this.t >= airLand(q)) { const pt = airPoint(this.Z, n); this.airSent = false; this.airN++; this.crate(pt.x, pt.z, this.crateKit(n, false), 400);
        this.events.push({ k: 'airland', n, x: pt.x, z: pt.z }); }
    }
    if (this.flares && this.flares.length) for (let i = this.flares.length - 1; i >= 0; i--) {   /* v727 FLARE GUN: a flare calls its own plane (n 100, 101): the plane comes 4 s after the shot, crosses the spot and the crate lands about 31 s after the shot; richer than the map's airdrops */
      const f = this.flares[i];
      if (!f.sent && this.t >= f.t0) { f.sent = true; this.events.push({ k: 'airplane', n: f.n, x: f.x, z: f.z, hd: f.hd, fl: 1 }); }
      if (f.sent && this.t >= f.t0 + AIR.back / AIR.v + AIR.alt / AIR.fall) {
        this.flares.splice(i, 1); this.crate(f.x, f.z, this.crateKit(f.n, true), 420);
        this.events.push({ k: 'airland', n: f.n, x: f.x, z: f.z });
      }
    }
    if (this.pendF) for (let i = this.pendF.length - 1; i >= 0; i--) if (this.t >= this.pendF[i].t) { const sp = this.L.spots[this.pendF[i].k]; this.pendF.splice(i, 1); const it = { k: sp.force, x: sp.x, z: sp.z, y: sp.y, spot: this.L.spots.indexOf(sp), alive: true, id: (this._id = (this._id || 0) + 1) }; this.loot.push(it); this.events.push({ k: 'lootnew', id: it.id }); }
    if (this.pend) for (let i = this.pend.length - 1; i >= 0; i--) if (this.t >= this.pend[i]) { this.pend.splice(i, 1); const it = this.spawnLoot(P0); if (it) this.events.push({ k: 'lootnew', id: it.id }); }
    if (this.loot.length > this.lootN + 60) this.loot = this.loot.filter((it) => it.alive);   /* v629: 225 items + the fixed ones are alive from the start, so the clean-up limit is 60 above the count (it was 6, which would have rebuilt the list every tick) */
    if (this.droidBot) this.droidFollow(PL);
    { const A = this.bots, N = A.length;   /* v534: bots no longer stack on top of each other (in the last circle they all walked to the same spot and stood in one clump): a gentle push apart, never into a wall */
      for (let i = 0; i < N; i++) { const a = A[i]; if (!a.alive || a.droid || a.y != null) continue; for (let j = i + 1; j < N; j++) { const c = A[j]; if (!c.alive || c.droid || c.y != null) continue; const dx = c.x - a.x, dz = c.z - a.z, d2 = dx * dx + dz * dz; if (d2 >= 1.0) continue; const d = Math.sqrt(d2) || 0.01, k = (1.0 - d) * 0.5, ux = d2 < 1e-4 ? 1 : dx / d, uz = d2 < 1e-4 ? 0 : dz / d, ax = a.x - ux * k * Math.min(1, dt * 8), az = a.z - uz * k * Math.min(1, dt * 8), cx = c.x + ux * k * Math.min(1, dt * 8), cz = c.z + uz * k * Math.min(1, dt * 8); if (!hitsSolid(L, ax, az, 0.3, cmbH(ax, az) + 0.6)) { a.x = ax; a.z = az; } if (!hitsSolid(L, cx, cz, 0.3, cmbH(cx, cz) + 0.6)) { c.x = cx; c.z = cz; } } } }
    if (this.sv && this.sv.length) this.sqVehTick(dt, PL);
    for (const b of this.bots) {
      if (b.droid && !b.placed) { b.speed = 0; continue; }
      if (!b.alive) { b.dieT += dt; b.respawn -= dt; if (b.respawn <= 0 && !this.noRespawn) { const w = b.weapon, p = this.respawnPoint(PL, zn, b); if (!p) { b.respawn = 1.2; continue; } Object.assign(b, this.newBot(b.id), { x: p.x, z: p.z, weapon: w }); this.events.push({ k: 'bot', id: b.id }); } continue; }
      if (b.flash > 0) b.flash -= dt; if (b.alert > 0) b.alert -= dt;
      if (b.vid) continue;   /* v854: riding a squad vehicle: the vehicle moves it (sqVehTick) */
      if (b.sq) { b.sqLed = this.sqLeader(b.sqg); b.sqLd = b.sqLed && b.sqLed !== b ? Math.hypot(b.sqLed.x - b.x, b.sqLed.z - b.z) : 0; }   /* v829: the squad leader = the first living member */
      if (b.droid && this.droidRv(b, PL, dt)) continue;   /* v568 */
      if (b.cl) {   // on the stairs: walk the flight up (or down) along its line, the height follows
        const si = this.stairInfo(b.cl.B); if (!si) { b.cl = null; } else { b.cl.t += b.cl.dir * dt * 2.3 / Math.max(1, si.len); const t = Math.max(0, Math.min(1, b.cl.t));
          if (si.sp) { const ph = t * si.ang, c = Math.cos(ph), sn = Math.sin(ph); b.x = si.sp.x + sn * si.r; b.z = si.sp.z + c * si.r; b.y = si.fy + si.rise * t; b.yaw = Math.atan2(c, -sn) + (b.cl.dir > 0 ? 0 : Math.PI); b.speed = 3.2; b.walk = false; } else
          if (si.U) { const u = t * 2; if (u < 1) { b.x = si.xb; b.z = si.zb + (si.mz - si.zb) * u; } else { b.x = si.xb + (si.xt - si.xb) * Math.min(1, (u - 1) * 6); b.z = si.mz + (si.zt - si.mz) * Math.max(0, (u - 1.1) / 0.9); } b.y = si.fy + si.rise * t; b.yaw = u < 1 ? Math.PI : 0; if (b.cl.dir < 0) b.yaw += Math.PI; } else { b.x = si.xb + (si.xt - si.xb) * t; b.z = si.zb + (si.zt - si.zb) * t; b.y = si.fy + si.rise * t; b.yaw = Math.atan2(si.xt - si.xb, si.zt - si.zb) + (b.cl.dir > 0 ? 0 : Math.PI); } b.speed = 2.3; b.walk = false;
          if (b.cl.t >= 1) { b.y = si.fy + si.rise; b.bld = b.cl.B; b.cl = null; b.path = null; b.x = si.top.x; b.z = si.top.z; } else if (b.cl.t <= 0) { b.y = null; b.bld = null; b.x = si.foot.x; b.z = si.foot.z; b.cl = null; b.path = null; } }
        continue;
      }
      if (zn && Math.hypot(b.x - zn.x, b.z - zn.z) > zn.r + 2) { b.zt = (b.zt || 0) + dt; if (b.zt >= 1) { b.zt -= 1; this.hurt(b, zn.dps * 1.4 + 1.2, 0, 0, -2, 'zone'); if (!b.alive) continue; } } else b.zt = 0;   /* v543: a bot OUTSIDE the blue circle re-plans every 2.5 s straight into it (it used to keep its old plan: up to half of them stood in the storm late in the match) */
      if (zn && !b.cl && Math.hypot(b.x - zn.x, b.z - zn.z) > zn.r + 3) { b.zo = (b.zo || 0) + dt; if (b.zo > (b.zf ? 2.5 : 0.8)) { b.zo = b.zf ? 0 : 0.81; b.zf = 1; b.think = 0; b.hide = 0; b.cov = null; b.path = null; b.peek = 0; } } else { b.zo = 0; b.zf = 0; }   /* v579: a bot in the storm turns and RUNS for the circle after 0.8 s (it used to stand and fight in it) */   // v251: bots take the blue-circle damage too
      let CL = this.droidBot ? this.candsFor(b, PL) : PL; let P = CL.length ? CL[0] : { x: b.x, z: b.z, alive: false, id: -1 }; if (CL.length > 1) { let bd = 1e18; for (const q of CL) { const dd = (q.x - b.x) ** 2 + (q.z - b.z) ** 2 + (q.alive ? 0 : 1e6); if (dd < bd) { bd = dd; P = q; } } }   // v245: the nearest living player
      const dx = P.x - b.x, dz = P.z - b.z, d = Math.hypot(dx, dz) || 1;
      const HR = b.sq ? (b.weapon === 'sniper' ? 150 : 110) : 70, SR = b.sq ? (b.weapon === 'sniper' ? 130 : 85) : 48;   /* v829: how far a bot hunts / sees (the squad's sniper sees 130-150 m) */
      if (b.sq && P.alive && d < 70) b.alert = Math.max(b.alert, 3);   /* the squad is always on the hunt */
      /* v524 DEAD-END WATCHDOG: a hunting bot that walked into a room and then stands there (more than 14 m from his target, not shooting, not on the stairs) for 8 s gets a fresh route; the second time he is put just outside the building on the side of his target - he can never sit in a room for ever */
      if (b.alert > 0 && b.y == null && P.alive && d > 14 && !(b.hide > 0) && !(b.stT > 0) && !(b.droid && b.mate)) { const bi = this.bldIn(b.x, b.z); if (bi >= 0) { if (b.wx === undefined || Math.hypot(b.x - b.wx, b.z - b.wz) > 0.8) { b.wx = b.x; b.wz = b.z; b.wt = 0; } else b.wt += dt;
          if (b.wt > 8) { b.wt = 0; b.wn = (b.wn || 0) + 1; b.path = null; b.think = 0; b.blockT = 0; b.hide = 0;
            if (b.wn >= 2) { const Bd = L.buildings[bi], sx = dx > 0 ? 1 : -1, sz = dz > 0 ? 1 : -1, cand = [[Bd.x + sx * (Bd.w / 2 + 2.5), b.z], [b.x, Bd.z + sz * (Bd.d / 2 + 2.5)], [Bd.x - sx * (Bd.w / 2 + 2.5), b.z], [b.x, Bd.z - sz * (Bd.d / 2 + 2.5)]]; for (const c of cand) if (!hitsSolid(L, c[0], c[1], 0.4)) { b.x = c[0]; b.z = c[1]; b.wn = 0; break; } } } } else { b.wt = 0; b.wx = undefined; } } else { b.wt = 0; b.wx = undefined; }
      const lv3 = b.y != null || (P.y !== undefined && P.y > cmbH(P.x, P.z) + 2.2); const gh = L.grassHide ? L.grassHide(P.x, P.z, P.stn | 0) : Infinity; let sees = P.alive && d < Math.min(b.alert > 0 ? HR : SR, b.alert > 0 && gh < 1e9 ? gh * 2 : gh) && (lv3 ? shotClearS(L, b.x, b.z, P.x, P.z, b.y == null ? undefined : b.y, P.y, b.stn, P.stn) : ((P.stn | 0) > 0 || (b.stn | 0) > 0) ? shotClearS(L, b.x, b.z, P.x, P.z, b.y == null ? undefined : b.y, P.y, b.stn, P.stn) : los(L, b.x, b.z, P.x, P.z)) && !this.smoked(b.x, b.z, P.x, P.z) && !(b.blockT > 0) && !(!lv3 && P.alive && this.bldIn(P.x, P.z) >= 0 && this.bldIn(P.x, P.z) !== this.bldIn(b.x, b.z) && d > 5);   /* v414: a bot whose shot was blocked (window sill, wall) walks round / in for 6 s instead of standing outside the window */
      if (b.blockT > 0) b.blockT -= dt;
      if (sees && b.alert <= 0) { let da = Math.atan2(dx, dz) - b.yaw; da = Math.abs(Math.atan2(Math.sin(da), Math.cos(da))); if (da > 1.9 && d > 10) sees = false; }
      if (sees) b.lastSeen = this.t; else if (b.seen && P.alive && this.t - (b.lastSeen || -9) < 0.9 && !(b.blockT > 0) && d < 40 && shotClearS(L, b.x, b.z, P.x, P.z, b.y == null ? undefined : b.y, P.y, b.stn, P.stn)) sees = true;   /* v537: in a room the line of sight flickers at door frames / furniture; every flicker restarted the 0.5-1 s reaction wait, so a bot inside a room could stand there never firing. Keep seeing for 0.9 s while a real shot line is still clear */
      if (sees && b.zf && !(b.droid && b.mate && b.mate.alive)) { sees = false; b.hide = 0; b.peek = 0; }   /* v579: in the storm it does not stop to shoot: it goes back into the circle */
      if (sees && !b.seen) { b.seen = true; b.react = b.droid ? 0.2 + this.R() * 0.15 : (this.t - (b.lostAt || -9) < 3 ? 0.12 : d < 8 ? 0.25 + this.R() * 0.2 : 0.55 + this.R() * 0.4); } else if (!sees && b.seen) { b.seen = false; b.lostAt = this.t; b.alert = Math.max(b.alert, 6); b.path = null; }
      let mx = 0, mz = 0, sp = 0;
      if (b.coolHide > 0) b.coolHide -= dt; if (b.hurtT > 0) b.hurtT -= dt; if (b.retT > 0) b.retT -= dt; if (b.nadeCd > 0) b.nadeCd -= dt; if (sees) b.lk = { x: P.x, z: P.z, t: this.t };
      if (b.thw) { b.pkT = (b.pkT || 0) - dt; if (b.pkT <= 0 && b.gr + b.mo < 3) { b.pkT = 0.4; for (const it of this.loot) { if (!it.alive || (it.nt && it.nt > this.t) || (it.k !== 'grenade' && it.k !== 'molotov') || (b.droid && it.k === 'molotov')) continue;   /* v486: the droid never carries fire bottles (the fire burns everybody, its own team too) */ if ((it.x - b.x) ** 2 + (it.z - b.z) ** 2 < 2.2 * 2.2 && (it.y === undefined || b.y != null || it.y < cmbH(it.x, it.z) + 1.5)) { it.alive = false; if (it.spot >= 0 && !(this.L.spots[it.spot] && this.L.spots[it.spot].force)) { this.used.delete(it.spot); (this.pend || (this.pend = [])).push(this.t + LOOT_RESPAWN); } this.events.push({ k: 'lootgone', id: it.id }); if (it.k === 'grenade') b.gr++; else b.mo++; break; } } } }   /* v413: bots pick up grenades / molotovs they walk over (only throwers) */
      if (b.pendN) { b.pendN.t -= dt; if (b.droid && (!P.alive || PL.some((q) => q.alive && q.tm === b.dtm && (q.x - b.pendN.x) ** 2 + (q.z - b.pendN.z) ** 2 < 9 * 9))) { if (b.pk) b.mo++; else b.gr++; b.pendN = null; b.thr = 0; b.nadeCd = 3; }   /* v486: target died / a teammate ran in while the arm was back: keep the grenade */ else if (b.pendN.t <= 0) { this.throwNade(b, b.pendN); b.pendN = null; } }
      /* v331 PUBG bots: they throw a frag at where you are (or where you hid), then dive behind cover, crouch / lie down, patch up, and peek out again */
      if (b.thw && (b.gr > 0 || b.mo > 0) && !b.pendN && b.nadeCd <= 0 && !b.cl && b.hide <= 0) {   /* v413: HARD bots all throw, MEDIUM only 5 of them, EASY none - and only what they picked up (grenades / molotovs) */ let tg = sees ? P : (b.lk && this.t - b.lk.t < 9 ? b.lk : null); if (b.droid && tg) { if (!sees || !P.alive) tg = null; else for (const q of PL) if (q.alive && q.tm === b.dtm && (q.x - tg.x) ** 2 + (q.z - tg.z) ** 2 < 11 * 11) { tg = null; break; } }   /* v486: the droid only throws at a LIVING enemy it can see (it used to bomb the last place a now-dead bot was seen), and never when a teammate is within 11 m of that spot */ if (tg) { const td = Math.hypot(tg.x - b.x, tg.z - b.z); if (td > 9 && td < 30 && (sees ? (P.mv || 0) < 2 || td > 14 : true) && this.R() < dt * (sees ? 0.2 : 0.5) * (this.diff === 'vhard' ? 1.8 : 1)) { b.pk = b.mo > 0 && (b.gr <= 0 || this.R() < 0.4) ? 1 : 0; if (b.pk) b.mo--; else b.gr--; b.nadeCd = this.diff === 'vhard' ? 8 + this.R() * 6 : 14 + this.R() * 10; b.pendN = { t: 0.9, x: tg.x, z: tg.z }; } } }
      if (b.pendN) { const want = Math.atan2(b.pendN.x - b.x, b.pendN.z - b.z); b.yaw += Math.atan2(Math.sin(want - b.yaw), Math.cos(want - b.yaw)) * Math.min(1, dt * 8); b.thr = 1 - b.pendN.t / 0.9; b.walk = false; }
      else if (b.hide > 0 && !b.cl) {   // behind cover: run to it, duck (prone when badly hurt), bandage, then peek
        b.hide -= dt; b.run = (b.run || 0) - dt; const cv = b.cov, dc = cv ? Math.hypot(cv.x - b.x, cv.z - b.z) : 0;
        if (cv && dc > 0.8 && b.run > 0) { mx = (cv.x - b.x) / dc; mz = (cv.z - b.z) / dc; sp = 4.2; b.stn = 0; b.walk = false; const want = Math.atan2(mx, mz); b.yaw += Math.atan2(Math.sin(want - b.yaw), Math.cos(want - b.yaw)) * Math.min(1, dt * 8); }
        else { b.stn = b.hp < 45 ? 2 : 1; if (b.hp < 60) b.hp = Math.min(60, b.hp + 4 * dt); const lk = b.lk; if (lk) { const want = Math.atan2(lk.x - b.x, lk.z - b.z); b.yaw += Math.atan2(Math.sin(want - b.yaw), Math.cos(want - b.yaw)) * Math.min(1, dt * 5); } }
        if (b.hide <= 0) { b.peek = 1.5 + this.R() * 1.5; b.stn = 1; b.cov = null; b.react = Math.max(b.react, 0.3); }
      } else
      if (sees) {   // fight: face the player, keep a distance, strafe, shoot
        const want = Math.atan2(dx, dz); let da = Math.atan2(Math.sin(want - b.yaw), Math.cos(want - b.yaw)); b.yaw += da * Math.min(1, dt * 7);
        b.strafeT -= dt; if (b.strafeT <= 0) { b.strafeT = 1 + this.R() * 1.6; b.strafe = this.R() < 0.5 ? -1 : 1; }
        const ux = dx / d, uz = dz / d; let f = d > 26 ? 1 : d < 12 ? -0.7 : 0.15; mx = ux * f - uz * b.strafe * 0.8; mz = uz * f + ux * b.strafe * 0.8; sp = 3.3; b.walk = false;
        if (!b.droid && (b.hurtT > 0 || b.hp < 50) && b.coolHide <= 0 && b.y == null && b.peek <= 0 && this.R() < dt * 3) this.startHide(b, P);
        if (b.peek > 0) { b.peek -= dt; mx = mz = 0; sp = 0; b.stn = 1; if (b.peek <= 0 && !b.droid && (b.hurtT > 0 || this.R() < 0.4)) this.startHide(b, P); }
        else { if (b.droid && b.hurtT > 0 && b.stn === 0) b.stT = 0; b.stT -= dt; if (b.stT <= 0) { b.stT = 1.5 + this.R() * 2.5; const rr = this.R(); b.stn = b.droid && (b.hurtT > 0 || b.hp < 130) ? (b.hp < 70 || (d > 28 && rr < 0.5) ? 2 : 1) : d > 28 && rr < 0.3 ? 2 : rr < 0.6 ? 1 : 0; /* v781: a hurt INTELLIDROID ducks (crouch, prone when badly hurt or far from the shooter) */ } if (b.stn === 1) sp = 1.8; else if (b.stn === 2) { sp = 0; mx = mz = 0; } }
        if (b.react > 0) b.react -= dt * ((b.sqd || this.diff) === 'vhard' ? 1.5 : 1); else {   /* v766: VERY HARD bots react 50 % sooner */ b.cool -= dt; if (b.cool <= 0) { const W = BOT[b.weapon]; const dfk = b.sqd || this.diff; b.cool = W.cd * (BOT_CD[dfk] || 1) * (0.85 + this.R() * 0.5); let acc = W.acc - d / (b.weapon === 'sniper' ? 900 : 160); acc *= (b.stn === 2 ? 1.3 : b.stn === 1 ? 1.15 : 1) * (sp > 0.5 ? 0.75 : 1) * ((P.mv || 0) > 4.5 ? 0.55 : (P.mv || 0) > 2 ? 0.75 : 1) * (P.stn === 2 ? 0.7 : P.stn === 1 ? 0.85 : 1); acc = Math.max(0.05, Math.min(0.8, acc)); if (!shotClearT(L, b.x, b.z, P.x, P.z, b.y == null ? undefined : b.y, P.y, b.stn, P.stn)) { b.cool = 0.25; b.seen = false; b.alert = Math.max(b.alert, 8); b.blockT = 6; b.path = null; b.think = 0; continue; } if (b.droid) acc = Math.min(0.9, acc * 1.3 + 0.05); else if (b.sq) acc = Math.min(0.85, acc * (b.sqd === 'vhard' ? 1.3 : b.sqd === 'hard' ? 1.12 : 0.95)); let hit = this.R() < acc; if (hit && P.ex !== undefined && (P.ex !== P.x || P.ez !== P.z) && !shotClearT(L, b.x, b.z, P.ex, P.ez, b.y == null ? undefined : b.y, P.y, b.stn, P.stn)) hit = false; const G = GUNS[BOT[b.weapon] ? b.weapon : 'pistol'], zr = hit ? this.R() : 1, zn = zr < (dfk === 'hard' ? 0.1 : dfk === 'easy' ? 0.04 : 0.07) ? 1 : zr < 0.3 ? 2 : 0, dT = hit ? G.base * (BOTK[dfk] || BOTK.medium) * gunFo(G, d) * (0.9 + ((zr * 97) % 1) * 0.2) * (b.droid ? 1.15 : 1) : 0, dm = dT * (zn === 1 ? G.head : zn === 2 ? G.limb : 1); /* v563: PUBG AKM 48 / P92 35 x AI difficulty x distance x zone (head 2.35, limb 0.54): armour is applied on the player's side */ if (P.bt) { if (hit) { P.bt.lastHead = zn === 1; this.hurt(P.bt, dm * (P.bt.droid ? 1.3 : 2.3) * 0.8, b.x, b.z, -3, b.weapon, b.id); }   /* v579: the teammate droid's HEAD shot now does the head multiplier on a bot too (it used the plain body number) */ this.events.push({ k: 'shot', id: b.id, x: b.x, z: b.z, tx: P.x, tz: P.z, tp: -1, hit: false, dmg: 0, w: b.weapon }); } else this.events.push({ k: 'shot', id: b.id, x: b.x, z: b.z, tx: P.x, tz: P.z, tp: P.id, hit, dmg: dm, zn, w: b.weapon }); } }
      } else {   // roam: follow a path to somewhere far, or (when alerted) go to where the player is
        b.stn = b.droid ? this.droidStn(b) : 0;   /* v781 */
        b.think -= dt;
        if (!b.path || b.pi >= b.path.length || b.think <= 0) {
          b.think = 5 + this.R() * 5; let tgt = b.alert > 0 && d < HR ? { x: P.x, z: P.z } : this.nearSpawn(b);
          if (b.thw && b.gr + b.mo === 0 && !(b.alert > 0 && d < HR) && b.y == null) { let bi = null, bd = 55 * 55; for (const it of this.loot) { if (!it.alive || (it.k !== 'grenade' && it.k !== 'molotov') || (it.y !== undefined && it.y > cmbH(it.x, it.z) + 1.5)) continue; const dd = (it.x - b.x) ** 2 + (it.z - b.z) ** 2; if (dd < bd) { bd = dd; bi = it; } } if (bi) tgt = { x: bi.x, z: bi.z }; }   /* v413: a thrower with empty hands goes to the nearest grenade / molotov lying around */
          if (b.alert > 0 && d < HR && b.y == null) { const UB = this.upBld(P), usi = UB && this.stairInfo(UB); if (usi) { tgt = usi.foot; b.think = 2; } }   /* the player is upstairs: go to the foot of the stairs */
          if (!b.droid && b.y == null && zn && (zn.last || zn.nr < 70) && P.alive && !(b.alert > 0 && d < HR)) { const a = b.id * 2.399 + (this.t * 0.02), r = 9 + (b.id % 4) * 6; tgt = { x: P.x + Math.cos(a) * r, z: P.z + Math.sin(a) * r }; b.think = 3 + this.R() * 2; }   /* v534: END GAME: in the last circle bots push toward the human from different sides instead of sitting in one clump */
          if (b.sq) { let hq = null, hd = 1e18; for (const q of PL) { if (!q.alive) continue; const dd = (q.x - b.x) ** 2 + (q.z - b.z) ** 2; if (dd < hd) { hd = dd; hq = q; } }   /* v829 AI SQUAD: a follower sticks to the leader (unless it has an enemy within 60 m); the leader hunts the nearest living player, re-aiming every few seconds */
            if (b.sqLed && b.sqLed !== b) { if (!(b.alert > 0 && d < 60)) { const lx = b.sqLed.x, lz = b.sqLed.z, hx = hq ? hq.x - lx : 0, hz = hq ? hq.z - lz : 1, hl = Math.hypot(hx, hz) || 1, sd = (b.sq % 2 ? 1 : -1) * 13; tgt = { x: lx - hz / hl * sd + (this.R() - 0.5) * 5, z: lz + hx / hl * sd + (this.R() - 0.5) * 5 }; b.think = 1.5 + this.R() * 1.5; } }   /* v855: the partner spreads 13 m to the side of the leader's line to the player (a pincer), not on top of him */
            else if (hq && !(b.alert > 0 && d < HR)) { const dh = Math.hypot(hq.x - b.x, hq.z - b.z); if (dh > 95) tgt = this.sqFlank(b.sqg, hq, 70); else tgt = { x: hq.x + (this.R() - 0.5) * 16, z: hq.z + (this.R() - 0.5) * 16 }; b.think = 3 + this.R() * 2; } }   /* v855: far away = go to my own side of the player first, then close in */
          if (b.droid && !(b.alert > 0 && d < HR)) { let q0 = null, qd = 1e18; for (const q of PL) { if (q.tm !== b.dtm || !q.alive) continue; const dd2 = (q.x - b.x) ** 2 + (q.z - b.z) ** 2; if (dd2 < qd) { qd = dd2; q0 = q; } } if (q0) { tgt = qd > 12 * 12 ? { x: q0.x, z: q0.z } : { x: q0.x + (this.R() - 0.5) * 14, z: q0.z + (this.R() - 0.5) * 14 }; b.think = 2 + this.R() * 2; if (qd > 8 * 8) { tgt = { x: q0.x, z: q0.z }; b.think = 0.6; } } }   /* v482: while it is behind, it re-aims at where you are NOW every 0.9 s */   /* the droid sticks with its human teammate */
          if (zn && !(b.droid && b.mate && b.mate.alive && !(b.alert > 0 && d < HR))) { const out = Math.hypot(b.x - zn.nx, b.z - zn.nz) > zn.nr * 0.92,   /* v482: the droid stays with its human even when he is outside the next circle (it used to run off to the circle on its own, fall 40 m behind and then pop back) */ tOut = Math.hypot(tgt.x - zn.nx, tgt.z - zn.nz) > zn.nr; if (out || tOut) { tgt = this.zoneSpot(zn.nx, zn.nz, zn.nr, out ? null : { x: b.x, z: b.z, d: 150 }); if (out) b.think = 4 + this.R() * 3; } }   /* v251: stay inside the NEXT circle: run into it as soon as it is shown */
          b.path = findPath(L, b.x, b.z, tgt.x, tgt.z); b.pi = 0;
          if (!b.path) { b.np = (b.np || 0) + 1; b.think = 1.2; if (b.np >= 3 && !b.droid) { const rp = this.respawnPoint(PL, zn, b); if (rp) { b.x = rp.x; b.z = rp.z; b.np = 0; this.events.push({ k: 'bot', id: b.id }); } } } else b.np = 0;   /* v302: no route from here (boxed in): after 3 tries he is moved to a fresh unseen spot */
        }
        let dir3 = false; { const UB = b.alert > 0 && d < HR ? this.upBld(P) : null;
          if (b.y == null && UB && !b.cl) { const usi = this.stairInfo(UB); if (usi && Math.hypot(b.x - usi.foot.x, b.z - usi.foot.z) < 2.2) { b.cl = { B: UB, t: 0, dir: 1 }; b.path = null; continue; } else if (usi && Math.hypot(b.x - usi.foot.x, b.z - usi.foot.z) < 6) { dir3 = true; const fx = usi.foot.x - b.x, fz = usi.foot.z - b.z, fl = Math.hypot(fx, fz) || 1; mx = fx / fl; mz = fz / fl; sp = 3.0; b.walk = false; b.yaw = Math.atan2(fx, fz); } }
          else if (b.y != null && !b.cl) {
            if (UB && UB === b.bld) { const l3 = Math.hypot(dx, dz) || 1; mx = dx / l3; mz = dz / l3; sp = 3.0; b.walk = false; b.path = null; const want = Math.atan2(dx, dz), da = Math.atan2(Math.sin(want - b.yaw), Math.cos(want - b.yaw)); b.yaw += da * Math.min(1, dt * 8); }
            else if (b.bld) { b.cl = { B: b.bld, t: 1, dir: -1 }; continue; }
            else { b.y = null; } } }
        if (b.y == null && !dir3 && b.path && b.pi < b.path.length) {
          const [wx, wz] = b.path[b.pi], ex = wx - b.x, ez = wz - b.z, ed = Math.hypot(ex, ez); if (ed < 1.4) b.pi++; else { mx = ex / ed; mz = ez / ed; sp = zn && Math.hypot(b.x - zn.x, b.z - zn.z) > zn.r + 3 ? 5.4 : b.alert > 0 || b.sq || b.farMate || (zn && Math.hypot(b.x - zn.nx, b.z - zn.nz) > zn.nr) ? 4.2 : 2.2; if (b.sq && b.sqLd > 10 && !(b.alert > 0 && d < 60)) sp = Math.min(6, 4.2 + (b.sqLd - 10) * 0.2); if (b.droid && (b.mateD || 0) > 8 && !(b.alert > 0 && d < HR)) sp = Math.min(8, 5 + ((b.mateD || 0) - 8) * 0.5);   /* v482: the droid RUNS to catch up (4.2 m/s was slower than your sprint: it fell 40 m behind and was then teleported = 'gone, then suddenly back') */ b.walk = b.alert <= 0; const want = Math.atan2(ex, ez); const da = Math.atan2(Math.sin(want - b.yaw), Math.cos(want - b.yaw)); b.yaw += da * Math.min(1, dt * 8); }
        }
      }
      if (b.droid && !b.cl && b.y == null) { if (b.stn === 2 && sp > 1) sp = 1; else if (b.stn === 1 && sp > 1.9) sp = 1.9; }   /* v781: a crouching droid walks, a prone one crawls (it used to slide along on its belly at a run) */
      const l = Math.hypot(mx, mz);
      if (l > 0.01 && sp > 0) {
        let ux = mx / l, uz = mz / l; if (b.unst > 0) { b.unst -= dt; const sd = b.unsD || 1, px = -uz * sd, pz = ux * sd; ux = px * 0.85 + ux * 0.15; uz = pz * 0.85 + uz * 0.15; }   // stuck: slide along the obstacle for a moment
        if (b.y == null) { const h0 = cmbH(b.x, b.z), gr = (cmbH(b.x + ux * 0.7, b.z + uz * 0.7) - h0) / 0.7, tk = gr > 0.12 ? Math.max(0.82, 1 - 0.3 * Math.min(gr - 0.12, 0.6)) : 1; b.slk = (b.slk || 1) + (tk - (b.slk || 1)) * Math.min(1, dt * 6); sp *= b.slk; }   /* v516: bots also slow down uphill */
        const ox = b.x, oz = b.z; if (this.diff === 'vhard' && !b.droid) sp *= 1.12; this.step(b, ux * sp * dt, uz * sp * dt); b.speed = sp; b.idT = 0;   /* v766: VERY HARD bots run 12 % faster */
        /* v302: STUCK WATCH - he is trying to move but 2 s later is still within ~1.2 m: re-path and slide sideways; the 2nd time hop to a free spot a few metres away; the 4th time he goes to a fresh out-of-sight spot (never gets stuck for ever on a fence / wall / prop) */
        b.mvT = (b.mvT || 0) + dt; b.mvD = (b.mvD || 0) + Math.hypot(b.x - ox, b.z - oz); if (b.mvT === dt) { b.sx = ox; b.sz = oz; }
        if (b.mvT >= 2) { const away = Math.hypot(b.x - b.sx, b.z - b.sz); if (b.mvD < sp * 2 * 0.35 || (away < 1.2 && !sees)) { b.stk = (b.stk || 0) + 1; b.unst = 1 + this.R(); b.unsD = this.R() < 0.5 ? -1 : 1; b.path = null; b.think = 0; b.seen = false;
              if (b.stk >= (b.droid ? 1 : 2)) { for (let k = 0; k < 12; k++) { const a = this.R() * 6.283, d = 2.5 + this.R() * 3; const tx = b.x + Math.cos(a) * d, tz = b.z + Math.sin(a) * d; if (!hitsSolid(L, tx, tz, 0.55) && cmbH(tx, tz) > -0.3 && this.clearHop(b, tx, tz)) { b.x = tx; b.z = tz; break; } } }
              if (b.stk >= 4 && !b.droid) { const p = this.respawnPoint(PL, zn, b); if (p) { b.x = p.x; b.z = p.z; b.stk = 0; b.path = null; this.events.push({ k: 'bot', id: b.id }); } } }
          else b.stk = Math.max(0, (b.stk || 0) - 1); b.mvT = 0; b.mvD = 0; }
        /* v542: DITHER WATCH - a bot that keeps walking but after 14 s is still within 3 m of where it started (re-planning back and forth, circling a prop) is sent to a fresh spot far away, so no bot stays in one place for ever */
        b.lwT = (b.lwT || 0) + dt; if (b.lwT === dt) { b.lwx = ox; b.lwz = oz; } if (b.lwT >= 20) { if (Math.hypot(b.x - b.lwx, b.z - b.lwz) < 10 && !sees && !(b.alert > 0) && !(b.droid && b.mate)) { b.stk = Math.max(b.stk || 0, 2); b.path = null; b.think = 0; b.hide = 0; b.cov = null; if (!b.droid) { const p = this.respawnPoint(PL, zn, b); if (p) { b.x = p.x; b.z = p.z; b.stk = 0; this.events.push({ k: 'bot', id: b.id }); } } } b.lwT = 0; }
      } else { b.speed = 0; b.idT = (b.idT || 0) + dt; if (b.idT > 0.25) { b.mvT = 0; b.mvD = 0; } }   // v482: ONE still tick (a fresh path starts with one) no longer resets the stuck watch - a bot that re-plans often could stay stuck on a prop for ever
    }
  }
  startHide(b, P) {   // v331: find a spot 4-13 m away that the player cannot see (and that he can walk to in a straight line) and run there
    const L = this.L; let best = null, bd = 1e9; for (let k = 0; k < 14; k++) { const a = this.R() * 6.283, r = 4 + this.R() * 9, x = b.x + Math.cos(a) * r, z = b.z + Math.sin(a) * r; if (hitsSolid(L, x, z, 0.55) || cmbH(x, z) < -0.3 || los(L, x, z, P.x, P.z) || !los(L, b.x, b.z, x, z)) continue; if (r < bd) { bd = r; best = { x, z }; } }
    b.coolHide = best ? 8 : 3; if (!best) return false; b.cov = best; b.hide = 3 + this.R() * 3.5 + (b.hp < 40 ? 3 : 0); b.run = 3.2; b.peek = 0; return true; }
  throwNade(b, pn) {   // v331: the frag lands near where you were / are (it stops at a wall in the way) and goes off 2.6 s after it leaves his hand
    const L = this.L; const tx = pn.x + (this.R() - 0.5) * 3.6, tz = pn.z + (this.R() - 0.5) * 3.6, dx = tx - b.x, dz = tz - b.z, td = Math.hypot(dx, dz) || 1, ux = dx / td, uz = dz / td; let dd = Math.min(td, 30); const w = rayWalls(L, b.x, b.z, ux, uz, dd, 2.2, undefined); if (w < dd) dd = Math.max(1.5, w - 0.7);
    let lx = b.x + ux * dd, lz = b.z + uz * dd; for (let k = 0; k < 6 && hitsSolid(L, lx, lz, 0.25); k++) { dd -= 0.8; lx = b.x + ux * dd; lz = b.z + uz * dd; }
    b.thr = 0; const mo = b.pk ? 1 : 0; this.nades.push({ x: lx, z: lz, t: mo ? 1.6 : 2.6, mo, dtm: b.droid ? b.dtm : undefined, bid: b.id, sq: b.sq ? 1 : 0 }); this.events.push({ k: 'nade', id: b.id, x: b.x, z: b.z, lx, lz, mo }); }
  nadeBang(n, PL) {
    const r = 6.5; for (const e of this.bots) { if (!e.alive || (e.droid && !e.placed) || (n.dtm !== undefined ? e.droid : !e.droid) || (n.sq && e.sq)) continue; const d = Math.hypot(e.x - n.x, e.z - n.z); if (d >= r || (d > 1.5 && !los(this.L, n.x, n.z, e.x, e.z))) continue; this.hurt(e, (5 + 50 * (1 - d / r) * (1 - d / r * 0.3)) * 1.7, n.x, n.z, -3, 'grenade', n.bid); }   /* v457: a droid frag hurts the normal bots, a normal frag hurts the droid */
    for (const q of PL) { if (!q.alive || (n.dtm !== undefined && q.tm === n.dtm)) continue; const d = Math.hypot(q.x - n.x, q.z - n.z); if (d >= r) continue; if (q.y !== undefined && Math.abs(q.y - cmbH(n.x, n.z)) > 3) continue; if (d > 1.5 && !los(this.L, n.x, n.z, q.x, q.z)) continue; this.events.push({ k: 'nbang', x: n.x, z: n.z, tp: q.id, dmg: Math.round(99 * Math.max(0.12, 1 - 0.88 * Math.max(0, d - 1) / Math.max(1, r - 1))) }); } }
  drain() { const e = this.events; this.events = []; return e; }
}
/* v626 SURFACE under a foot (map-local x, z): 0 grass, 1 concrete / asphalt, 2 wood, 3 metal. Inside a building the floor depends on its kind; the bridge deck is wood; roads, building pads and the grey concrete ground are concrete. One short loop over the buildings, only called when a step is heard (a few times a second). */
const WOOD_K = new Set(['house', 'cabin', 'shack', 'shop', 'kiosk', 'church', 'duplex2', 'barn']), METAL_K = new Set(['hangar', 'warehouse']);
export const inBld = (x, z) => { for (let i = 0; i < BUILDINGS.length; i++) { const o = BUILDINGS[i]; if (x > o.x - o.w / 2 && x < o.x + o.w / 2 && z > o.z - o.d / 2 && z < o.z + o.d / 2) return o; } return null; };
export const surfaceAt = (x, z) => { const o = inBld(x, z); if (o) return METAL_K.has(o.kind) ? 3 : WOOD_K.has(o.kind) ? 2 : 1; if (onDeck(x, z)) return 2; if (distRoad(x, z) < 3.4) return 1; return concG(x, z) > 0.75 ? 1 : 0; };   // (0.75: only ground that is clearly grey; the blend zones sound like grass)
// v269: the CIVIC DA GARAGE shutter: open = the solid is pushed far below the ground (nothing hits it, cars drive through); closed = it fills the doorway again
export function setShutter(b, open) { const s = b && b.shutter; if (!s) return; if (s.oy1 === undefined) { s.oy0 = s.y0; s.oy1 = s.y1; } s.open = !!open; s.y0 = open ? -9999 : s.oy0; s.y1 = open ? -9998 : s.oy1; s._cb = null; if (s._ws) s._ws.active = !open; }
