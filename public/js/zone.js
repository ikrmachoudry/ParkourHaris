// v243: the SAFE ZONE of the Jang island (PUBG style): a circle that shrinks in steps; outside it you take damage that gets stronger every step.
// Everything comes from the room seed + the match clock, so all players of a match see the same circle (nothing is sent over the network).
import { CMB, rawH, riverX } from './combat.js';
// [wait before it shrinks (s), shrink time (s), radius at the end, damage per second outside]
// v251: the first circle shows up only after 7 minutes, the end circle stays big enough to fight in (r 38) and the damage is HALF of before
// v448: the first closing now starts after 200 s (was 420 s) and the red bombing circle lasts 58 s (was 115 s)
// v440: the FIRST circle (circle 0) now covers the whole 600 x 600 m map (before it was a circle INSIDE the map square: players near the map corners / edge props took damage from minute 0). The first closing is gentle (r 270, a bit inside the map edge), then the same steps as before.
// v734 (Dr. Ikrma): the wall moves SLOWLY like PUBG: the closing times are 80-90 % longer (180 / 125 / 105 / 90 / 80 s; were 100 / 70 / 60 / 50 / 45) and the wall moves at one steady speed (no fast middle part), so you can always outrun it
/* v808 (Dr. Ikrma): a team-up match goes on until ONE player is left standing, so the wall does not stop at r 38: three more closings squeeze it down to 5 m (damage 8 / 12 / 18 per second outside) - the last opponents are forced to meet and fight. (A solo match ends after 15 min, before these steps start.) */
const STEPS = [[200, 180, 246, 0.75], [60, 125, 170, 1.5], [45, 105, 105, 2.5], [35, 90, 62, 4], [25, 80, 38, 6], [20, 70, 20, 8], [15, 60, 10, 12], [10, 50, 5, 18]];
export const BOMB_T = [330, 600], BOMB_LEN = 58, BOMB_R = 55;   // v251: the red BOMBING circle (independent of the blue one) shows up twice, 115 s each
export const AIR_T = [200, 470, 740];                           // v251: an airdrop plane crosses the island at these match seconds
export const AIR = { v: 62, back: 460, alt: 170, fall: 7 };   // airdrop plane speed (m/s), how far before the drop point it starts, the height it drops from, the crate's fall speed under its parachute
export const airLand = (q) => q.t0 + AIR.back / AIR.v + AIR.alt / AIR.fall;
export function makeZone(seed) {
  const K = CMB.half / 300;   /* v697: the circle sizes were made for a 600 m map: on a bigger map (Gojra, 760 m) they grow with it, so the whole village is no longer outside the first circle */
  const R0 = CMB.half * 1.5, RM = CMB.half - 6;   // R0: whole map inside; RM: the old island radius (bombs stay on the island)
  let s = (seed | 0) || 1; const rnd = () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  /* v355 PUBG: the circles can end ANYWHERE on dry, playable ground (the hill, the east fields, the river banks), not always near the middle: the FIRST circle may sit well off-centre (it may even overlap the mountain rim a little), every next one is inside the one before, and the end circle must be on land (not in the river, not on the mountain rim, not too steep): up to 12 tries from the same seed, so every phone gets the same circles */
  const okEnd = (q) => { const h = rawH(q.x, q.z); return h > 1.2 && h < 48 && Math.abs(q.x - riverX(q.z)) > 34 && Math.max(Math.abs(q.x), Math.abs(q.z)) < CMB.half - 70 && Math.abs(rawH(q.x + 12, q.z) - rawH(q.x - 12, q.z)) < 14 && Math.abs(rawH(q.x, q.z + 12) - rawH(q.x, q.z - 12)) < 14; };
  let P = null;
  /* v705 PLAN: the LAST circle can be ANYWHERE: the four map corners, the four edges, the village, the middle, or a random open spot, and every next closing is built BACKWARDS from it.
     (Before, circle 1 sat within ~64 m of the map centre and every next circle lay inside it, so the final circle was always near the middle: corners, edges and the village could never be the end.)
     1) pick the final spot F from a list of anchors (valid dry ground only); 2) build circle 4, 3, 2, 1 back from F: each one CONTAINS the next and is almost TANGENT to it (the offset is 70-100% of the slack), pointing mostly toward the map centre, so
     the blue wall stays put on the side of F and closes in from the other sides (three sides for a corner) instead of shrinking equally from all around; 3) circle 1 may sit up to 0.62 x half off-centre. */
  /* v706 WEIGHTS (set by Dr. Ikrma): the last circle is the MIDDLE 35 %, OPEN ground 25 %, the VILLAGE 20 %, an EDGE 10 %, a CORNER 10 % (on a map without a village its 20 % goes to open ground). Every pick is jittered and checked with okEnd; if the spot is invalid the next kind in the list is tried. */
  const cd = CMB.half - 92, VIL_ON = CMB.half > 340, VP = { x: -286, z: -263 };
  const openSpot = () => { for (let i = 0; i < 24; i++) { const q = { x: (rnd() * 2 - 1) * (cd - 60), z: (rnd() * 2 - 1) * (cd - 60) }; if (Math.hypot(q.x, q.z) > 110 && (!VIL_ON || Math.hypot(q.x - VP.x, q.z - VP.z) > 120)) return q; } return { x: 120, z: 150 }; };
  const kinds = [['middle', 35, () => ({ x: 0, z: 0 }), 40], ['open', VIL_ON ? 25 : 45, openSpot, 0], ['village', VIL_ON ? 20 : 0, () => VP, 14],
    ['edge', 10, () => { const e = [[0, -1], [0, 1], [-1, 0], [1, 0]][Math.floor(rnd() * 4)]; return { x: e[0] * cd, z: e[1] * cd }; }, 40],
    ['corner', 10, () => { let c; do { c = [Math.floor(rnd() * 2) * 2 - 1, Math.floor(rnd() * 2) * 2 - 1]; } while (VIL_ON && c[0] < 0 && c[1] < 0); return { x: c[0] * cd, z: c[1] * cd }; }, 26]].filter((k) => k[1] > 0);
  const totW = kinds.reduce((u, k) => u + k[1], 0); let pw = rnd() * totW, k0 = 0; while (k0 < kinds.length - 1 && pw >= kinds[k0][1]) pw -= kinds[k0++][1];
  const rr = STEPS.map(([, , r0]) => r0 * K), maxC1 = Math.min(R0 - rr[0] - 4, CMB.half * 0.62);
  let F = null;
  for (let tr = 0; tr < 48 && !F; tr++) { const K2 = kinds[(k0 + Math.floor(tr / 6)) % kinds.length], q = K2[2](), j = K2[3], c = { x: q.x + (tr % 6 ? (rnd() * 2 - 1) * j : 0), z: q.z + (tr % 6 ? (rnd() * 2 - 1) * j : 0) }; if (okEnd(c)) F = c; }
  if (F) {
    for (let at = 0; at < 30 && !P; at++) {
      const N = STEPS.length, C = new Array(N + 1).fill(null); C[N] = F; let cur = F, bad = false;
      for (let i = N - 1; i >= 1; i--) {
        const slack = rr[i - 1] - rr[i], toC = Math.atan2(-cur.z, -cur.x), far = Math.hypot(cur.x, cur.z) > 40, ang = far && at < 24 ? toC + (rnd() * 2 - 1) * (at < 12 ? 1.0 : 0.5) : at < 29 ? rnd() * 6.2832 : toC, d = slack * (at === 29 ? 1 : 0.7 + 0.3 * rnd());
        cur = { x: cur.x + Math.cos(ang) * d, z: cur.z + Math.sin(ang) * d }; C[i] = cur;
      }
      if (Math.hypot(C[1].x, C[1].z) > maxC1 || bad) continue;
      P = [{ x: 0, z: 0, r: R0 }]; for (let i = 1; i <= N; i++) P.push({ x: C[i].x, z: C[i].z, r: rr[i - 1] });
    }
  }
  if (!P) for (let tr = 0; tr < 12; tr++) {   // fallback (no valid anchor): the old nearly-central chain
    P = [{ x: 0, z: 0, r: R0 }];
    for (const [, , r0] of STEPS) { const r = r0 * K, p = P[P.length - 1], a = rnd() * 6.2832, first = P.length === 1, d = Math.sqrt(rnd()) * Math.max(0, first ? Math.min(CMB.half - r - 4, p.r - r * 0.6) : p.r - r); P.push({ x: p.x + Math.cos(a) * d, z: p.z + Math.sin(a) * d, r }); }
    if (okEnd(P[P.length - 1])) break;
  }
  const T = []; let t = 0; for (const [w, sh, , dps] of STEPS) { T.push({ t0: t + w, t1: t + w + sh, dps }); t += w + sh; }
  const B = BOMB_T.map((t0) => { const r = BOMB_R, a = rnd() * 6.2832, d = Math.sqrt(rnd()) * (RM - r - 20); return { t0, t1: t0 + BOMB_LEN, x: Math.cos(a) * d, z: Math.sin(a) * d, r }; });
  const AD = AIR_T.map((t0) => ({ t0, a: rnd() * 6.2832, k: rnd(), id: 0 }));   // the drop point itself is picked inside the blue circle of that moment (airPoint)
  return { P, T, B, AD };
}
// the red circle at match time t (or null) and, for it, the bomb number k (one every 0.8 s) with its spot: the same on every phone
export function bombAt(Z, t) { for (const b of Z.B) if (t >= b.t0 - 12 && t < b.t1) return { ...b, warn: t < b.t0, left: b.t1 - t, tl: b.t0 - t }; return null; }
export function bombSpot(Z, b, k) { let h = ((k + 1) * 2654435761 + Math.round(b.t0) * 40503) >>> 0; const r1 = ((h = Math.imul(h ^ (h >>> 15), 2246822519)) >>> 0) / 4294967296, r2 = ((h = Math.imul(h ^ (h >>> 13), 3266489917)) >>> 0) / 4294967296; const a = r1 * 6.2832, d = Math.sqrt(r2) * b.r; return { x: b.x + Math.cos(a) * d, z: b.z + Math.sin(a) * d }; }
// where airdrop n lands: a random point inside the blue circle at the time it is dropped
export function airPoint(Z, n) { const q = Z.AD[n], z = zoneAt(Z, q.t0 + 20), a = q.a, d = Math.sqrt(q.k) * Math.min(z.r, CMB.half - 6) * 0.7; const lim = CMB.half - 28; return { x: Math.max(-lim, Math.min(lim, z.x + Math.cos(a) * d)), z: Math.max(-lim, Math.min(lim, z.z + Math.sin(a) * d)), hd: [Math.sin(q.a + 1.3), Math.cos(q.a + 1.3)] }; }
// where the circle is at match time t: the one you stand in now (x, z, r) and the next one (nx, nz, nr), seconds to the next event, the damage per second outside
export function zoneAt(Z, t) {
  let i = 0; while (i < Z.T.length && t >= Z.T[i].t1) i++;
  if (i >= Z.T.length) { const p = Z.P[Z.P.length - 1]; return { x: p.x, z: p.z, r: p.r, nx: p.x, nz: p.z, nr: p.r, i, shrinking: false, left: 0, dps: Z.T[Z.T.length - 1].dps, last: true }; }
  const a = Z.P[i], b = Z.P[i + 1], st = Z.T[i], k = t <= st.t0 ? 0 : (t - st.t0) / (st.t1 - st.t0), e = k;   // v734: linear (was smoothstep: 1.5x faster in the middle)
  return { x: a.x + (b.x - a.x) * e, z: a.z + (b.z - a.z) * e, r: a.r + (b.r - a.r) * e, nx: b.x, nz: b.z, nr: b.r, i, shrinking: k > 0, left: k > 0 ? st.t1 - t : st.t0 - t, dps: st.dps, last: false };
}
