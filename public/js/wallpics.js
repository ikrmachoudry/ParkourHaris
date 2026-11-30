// v686: Haris's gold Urdu calligraphy ("نہیں ہے") painted on the wall of some big buildings, in BOTH Jang maps (Gojra and the default one).
// Each picture sits flat on the outer face of a wall, only in a clear patch (never over a window, a door or a balcony), facing a free street side.
// The picture is used EXACTLY as the original (square, black background, the two words stacked as in the calligraphy): nothing re-typed or re-ordered. All quads = ONE merged mesh = one draw call.
import * as THREE from 'three';

const TH = 0.4, SL = 0.3, OFF = 0.07;   // the same wall thickness / slab as combat.js; the picture floats 7 cm off the outer face
const SIDES = { N: [true, -1], S: [true, 1], W: [false, -1], E: [false, 1] };
const KINDS = new Set(['pubf3', 'warehouse', 'hangar', 'mall2', 'apart', 'office2', 'office', 'depot', 'factory']);   // big ones only (no homes, clinic, mosque)
const TEX = {};
const tex = (f) => { if (!TEX[f]) { const t = new THREE.TextureLoader().load(f); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; TEX[f] = t; } return TEX[f]; };

// the best clear spot on one side of a building: { w, h, c (along the wall), y (centre, relative to fy), wide }
function spot(b, s) {
  const [alongX] = SIDES[s], len = alongX ? b.w : b.d, tot = b.fl * (b.fh + SL) - 0.6, blk = [];
  for (const o of b.openings || []) if (o.s === s) blk.push([o.c - o.hw - 0.3, o.c + o.hw + 0.3, o.y0 - 0.2, o.y1 + 0.2]);
  for (const o of b.balc || []) if (o.s === s) blk.push([o.c - o.w / 2 - 0.4, o.c + o.w / 2 + 0.4, -9, 99]);
  for (const o of b.udoors || []) if (o.s === s) blk.push([(o.o || 0) - o.w / 2 - 0.4, (o.o || 0) + o.w / 2 + 0.4, -9, 99]);
  const lo = -len / 2 + 0.7, hi = len / 2 - 0.7;
  for (const H of [6, 5.2, 4.4, 3.6, 3, 2.5, 2.1, 1.8]) for (const wide of [false]) {
    const W = wide ? H * 2 : H; if (W > hi - lo) continue;
    for (let yb = 0.25; yb + H <= tot; yb += 0.25) {
      const iv = blk.filter((k) => k[3] > yb && k[2] < yb + H).map((k) => [k[0], k[1]]).sort((p, q) => p[0] - q[0]); let x = lo;
      for (const [a, z] of iv.concat([[hi, hi]])) { if (a - x >= W) return { w: W, h: H, c: x + (a - x) / 2, y: yb + H / 2, wide }; x = Math.max(x, z); }
    }
  }
  return null;
}

// L = layout(); returns the group of picture meshes (map-local coordinates, add it to the map group); max = how many buildings.
export function buildWallPics(L, max = 14) {
  const B = L.buildings || [], wide = [], sq = [], cand = [];
  B.forEach((b) => { if (KINDS.has(b.kind) && !b.home) cand.push(b); });
  cand.sort((p, q) => q.w * q.d * q.fl - p.w * p.d * p.fl);
  const taken = [], placed = [];
  const inB = (x, z, self) => B.some((o) => o !== self && Math.abs(x - o.x) < o.w / 2 + 1 && Math.abs(z - o.z) < o.d / 2 + 1);
  for (const b of cand) {
    if (placed.length >= max) break;
    if (taken.some((t) => Math.hypot(t.x - b.x, t.z - b.z) < 32)) continue;
    let best = null;
    for (const s of ['N', 'S', 'W', 'E']) {
      const sp = spot(b, s); if (!sp) continue;
      const [alongX, sg] = SIDES[s], nx = alongX ? 0 : sg, nz = alongX ? sg : 0;
      const px = b.x + (alongX ? sp.c : sg * (b.w / 2 + TH / 2 + OFF)), pz = b.z + (alongX ? sg * (b.d / 2 + TH / 2 + OFF) : sp.c);
      if (inB(px + nx * 3, pz + nz * 3, b) || inB(px + nx * 7, pz + nz * 7, b)) continue;   // a neighbour right in front hides it
      const face = (-b.x * nx - b.z * nz) > 0 ? 1.15 : 1;   // the side that looks at the middle of the map is seen more
      const score = sp.w * sp.h * face; if (!best || score > best.score) best = { ...sp, s, px, pz, nx, nz, score };
    }
    if (!best) continue;
    taken.push(b); placed.push({ b, ...best });
    // quad: centre p, right = up × n, height h
    const rx = best.nz, rz = -best.nx, y = b.fy + best.y, hw = best.w / 2, hh = best.h / 2, arr = sq;
    arr.push([best.px - rx * hw, y - hh, best.pz - rz * hw, best.px + rx * hw, y - hh, best.pz + rz * hw, best.px + rx * hw, y + hh, best.pz + rz * hw, best.px - rx * hw, y + hh, best.pz - rz * hw]);
  }
  const g = new THREE.Group(); g.name = 'wallPics'; g.userData.placed = placed.map((p) => ({ x: p.b.x, z: p.b.z, k: p.b.kind, s: p.s, w: +p.w.toFixed(1), h: +p.h.toFixed(1), y: +(p.b.fy + p.y).toFixed(1), wide: p.wide }));
  for (const [list, file] of [[sq, 'img/wall-hai-nahi-sq.webp']]) {
    if (!list.length) continue;
    const pos = [], uv = [], idx = [];
    list.forEach((v, q) => { pos.push(...v); uv.push(0, 0, 1, 0, 1, 1, 0, 1); idx.push(q * 4, q * 4 + 1, q * 4 + 2, q * 4, q * 4 + 2, q * 4 + 3); });
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeBoundingSphere();
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: tex(file), color: '#ececec', polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }));
    m.name = 'wallPic'; m.frustumCulled = false; g.add(m);
  }
  return g;
}
