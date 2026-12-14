// BATTLE MAP graphics (client only): turns the data of combat.js into a detailed, mobile-friendly landscape.
// Everything is generated in code (no downloads): textured terrain, river banks, roads with markings, a bridge, ~50 buildings with windows / doors / roofs / furniture,
// instanced forests (pines + broadleaf), bushes, boulders and swaying grass that is only created near the player, fields, fences, power lines, silos and a windmill.
// quality 0 = phones (fewer / shorter things), 1 = middle, 2 = laptops.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { propParts, propDim, kitGeo } from './props.js';
import { TW, towerWins, CMB, cmbH, cmbG, nodeH, setMeshStep, riverX, riverGap, layout, BRIDGE, ROADS, FIELDS, distRoad, onPad, inField, fbm, hillCover, grassSite, GJ_INFO } from './combat.js';
/* v657: true on a laptop whose browser uses an Intel UHD / HD / Iris (not Xe, not Arc) integrated graphics chip. Only the amount of decorative grass depends on it (own seeded random streams: the map layout, collision and loot do not change). ?igpu=1 forces it (testing). */
import { IGPU } from './gpuinfo.js';
import { GOJRA } from './mapid.js';
import { GJ } from './gojra.js';   // v633: the Gojra map's park / signs
import { av } from './assetver.js';
import { buildWallPics } from './wallpics.js';   // v686: the gold calligraphy pictures on big walls (both Jang maps)
import { VILLAGE_ON, VIL, villageGround, pondU } from './village.js';   // v696: the village (Gojra only)
import { drawVillage } from './villagedraw.js';
import { YARD_ON, yardAt } from './yard.js';
import { SCRAP_ON, scrapAt } from './scrap.js';
import { drawScrap } from './scrapdraw.js';   // v822: the scrap yard (Gojra)
import { drawYard } from './yarddraw.js';   // v731: the container yard (Gojra)
import { pubgHouse, pubgBlockProps, stoneParapet, propsFor as bkProps } from './pubgblock.js';   // v643: the PUBG-style street block (Gojra only)

const H = CMB.half, SRGB = THREE.SRGBColorSpace;
const rngS = (s) => () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };

// ---------------------------------------------------------------- procedural textures (tileable value noise painted on small canvases)
function lattice(per, seed) { const r = rngS(seed), a = new Float32Array(per * per); for (let i = 0; i < a.length; i++) a[i] = r(); return a; }
function tnoise(a, per, x, y) { const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf), m = (q) => ((q % per) + per) % per, g = (i, j) => a[m(j) * per + m(i)]; return g(xi, yi) * (1 - u) * (1 - v) + g(xi + 1, yi) * u * (1 - v) + g(xi, yi + 1) * (1 - u) * v + g(xi + 1, yi + 1) * u * v; }
function paint(size, fn, opts = {}) {
  const cv = document.createElement('canvas'); cv.width = cv.height = size; const g = cv.getContext('2d'), im = g.createImageData(size, size), d = im.data;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { const c = fn(x / size, y / size, x, y), o = (y * size + x) * 4; d[o] = c[0]; d[o + 1] = c[1]; d[o + 2] = c[2]; d[o + 3] = 255; }
  g.putImageData(im, 0, 0); const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = opts.linear ? THREE.NoColorSpace : SRGB; t.anisotropy = 4; return t;
}
function makeTextures(q) {
  const S = q === 0 ? 128 : 256, la = lattice(8, 1), lb = lattice(16, 2), lc = lattice(32, 3), ld = lattice(64, 4);
  const fb = (u, v) => 0.5 * tnoise(la, 8, u * 8, v * 8) + 0.3 * tnoise(lb, 16, u * 16, v * 16) + 0.2 * tnoise(lc, 32, u * 32, v * 32);
  const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  const T = {};
  T.grass = paint(S, (u, v, x, y) => {   // v608 (the PUBG ground picture): dry olive-yellow grass with patches of bare brown soil, pale dry blades and darker clumps; still ONE small tile, so no extra cost on any phone
    const n = fb(u, v), f = tnoise(ld, 64, u * 64, v * 64), pt = 0.6 * tnoise(lb, 16, u * 16 + 3, v * 16 + 7) + 0.4 * tnoise(lc, 32, u * 32 + 5, v * 32 + 1), soil = Math.min(1, Math.max(0, (pt - 0.56) / 0.1)),
      blade = tnoise(lc, 32, u * 32 * 1.0, v * 32 * 0.35), g0 = mix([104, 122, 52], [160, 160, 78], n), dry = Math.max(0, blade - 0.55) * 1.6, g1 = mix(g0, [190, 176, 98], dry * 0.55), sd = mix([126, 98, 64], [150, 118, 80], f), c = mix(g1, sd, soil * 0.9);
    const k = 0.84 + f * 0.34 - (soil < 0.1 && f < 0.28 ? 0.14 : 0); return [c[0] * k, c[1] * k, c[2] * k * 0.95]; });
  T.grassBump = paint(S, (u, v) => { const n = tnoise(ld, 64, u * 64, v * 64) * 255; return [n, n, n]; }, { linear: true });
  T.rock = paint(S, (u, v) => { const n = fb(u, v), r = Math.abs(tnoise(lb, 16, u * 16, v * 16) - 0.5) * 2, c = 120 + n * 70 - (r < 0.1 ? 50 : 0); return [c * 1.0, c * 0.96, c * 0.88]; });
  T.wall = paint(S, (u, v) => { const n = fb(u, v), g = tnoise(ld, 64, u * 64, v * 64), s = (v > 0.92 ? (v - 0.92) * 400 : 0) * 0.4, k = 232 - n * 26 - g * 20 - s; return [k, k * 0.985, k * 0.96]; });
  T.wood = paint(S, (u, v) => { const plank = Math.floor(u * 8), edge = Math.abs((u * 8) % 1 - 0.5) > 0.47 ? 0.5 : 1, grain = tnoise(lc, 32, u * 8 * 3, v * 32 * 0.4 + plank * 3.7), k = (170 + grain * 70) * edge; return [k, k * 0.92, k * 0.82]; });
  T.metal = paint(S, (u, v) => { const rib = 0.5 + 0.5 * Math.sin(u * Math.PI * 2 * 16), n = tnoise(lc, 32, u * 32, v * 8), k = 175 + rib * 60 - n * 36; return [k, k, k * 1.02]; });
  T.roof = paint(S, (u, v) => { const row = Math.floor(v * 8), off = (row % 2) * 0.5, tu = ((u * 8 + off) % 1), edge = tu < 0.05 || ((v * 8) % 1) < 0.1 ? 0.62 : 1, n = tnoise(lc, 32, u * 32, v * 32), k = (190 + n * 60) * edge; return [k, k * 0.97, k * 0.94]; });
  T.conc = paint(S, (u, v) => { const n = fb(u, v), g = tnoise(ld, 64, u * 64, v * 64), seam = (u * 4 % 1 < 0.01 || v * 4 % 1 < 0.01) ? 0.78 : 1, k = (186 + n * 44 - g * 26) * seam; return [k, k, k * 0.98]; });
  T.asphalt = paint(S, (u, v) => { const g = tnoise(ld, 64, u * 64, v * 64), n = fb(u, v), crack = Math.abs(tnoise(lb, 16, u * 16, v * 16) - 0.5) < 0.012 ? 0.6 : 1, k = (74 + g * 38 + n * 16) * crack; return [k, k, k * 1.04]; });
  T.dirt = paint(S, (u, v) => { const n = fb(u, v), g = tnoise(ld, 64, u * 64, v * 64), peb = g > 0.86 ? 1.25 : 1, k = (0.78 + n * 0.5) * peb; return [150 * k, 116 * k, 78 * k]; });
  return T;
}

// ---------------------------------------------------------------- merged geometry batches (chunked so that distant parts are culled)
const CH = GOJRA ? 100 : 150;   // chunk size for merged static meshes   // v634: the dense Gojra town uses 100 m chunks so the camera and the sun's shadow box skip every far block (one 150 m chunk held a whole neighbourhood and was always drawn twice)
class Batches {
  constructor(mats) { this.mats = mats; this.map = new Map(); }
  // g = a THREE geometry already positioned in map-local coordinates; col = colour (hex string or [r,g,b])
  add(mat, g, col, jitter = 0, swap = false) {
    g.computeBoundingBox(); const bb = g.boundingBox, cx = Math.floor(((bb.min.x + bb.max.x) / 2 + H) / CH), cz = Math.floor(((bb.min.z + bb.max.z) / 2 + H) / CH);
    const nrm = g.attributes.normal, pos = g.attributes.position, n = pos.count, uv = new Float32Array(n * 2), colr = new Float32Array(n * 3), c = Array.isArray(col) ? col : (_c.set(col), [_c.r * 0.8, _c.g * 0.8, _c.b * 0.8]), j = 1 + (Math.random() - 0.5) * jitter;
    const us = this.mats[mat].uvs || 2.4;
    for (let i = 0; i < n; i++) {   // world-aligned texture coordinates from the dominant normal axis
      const nx = Math.abs(nrm.getX(i)), ny = Math.abs(nrm.getY(i)), nz = Math.abs(nrm.getZ(i)), x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
      if (ny >= nx && ny >= nz) { uv[i * 2] = x / us; uv[i * 2 + 1] = z / us; } else if (nx >= nz) { uv[i * 2] = z / us; uv[i * 2 + 1] = y / us; } else { uv[i * 2] = x / us; uv[i * 2 + 1] = y / us; }
      const shade = 0.78 + 0.22 * (ny * 0.7 + 0.3) + (nx > nz ? -0.04 : 0.02); colr[i * 3] = Math.min(1, c[0] * j * shade); colr[i * 3 + 1] = Math.min(1, c[1] * j * shade); colr[i * 3 + 2] = Math.min(1, c[2] * j * shade);
    }
    if (swap) for (let i = 0; i < n; i++) { const t = uv[i * 2]; uv[i * 2] = uv[i * 2 + 1]; uv[i * 2 + 1] = t; }   // v643: turn the picture 90 degrees (roof tiles on a roof whose ridge runs along z)
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.BufferAttribute(colr, 3));
    if (g.index) g = g.toNonIndexed(); const key = cx + ',' + cz + ',' + mat; let a = this.map.get(key); if (!a) this.map.set(key, a = { cx, cz, mat, gs: [] }); a.gs.push(g);
  }
  // v263: a part of a real GLB model (already positioned in map-local coordinates); it keeps its own material (texture)
  addRaw(key, material, g) {
    g.computeBoundingBox(); const bb = g.boundingBox, cx = Math.floor(((bb.min.x + bb.max.x) / 2 + H) / CH), cz = Math.floor(((bb.min.z + bb.max.z) / 2 + H) / CH);
    if (!this.mats[key]) this.mats[key] = { m: material, uvs: 1 }; const n = g.attributes.position.count, col = new Float32Array(n * 3).fill(1); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const k2 = cx + ',' + cz + ',' + key; let a = this.map.get(k2); if (!a) this.map.set(k2, a = { cx, cz, mat: key, gs: [] }); a.gs.push(g);
  }
  // v644: a piece of the street / room kit (vertex colours baked from the real photo textures); keeps its own colours, gets the same light shading as the other batch pieces
  addKit(g, tint = 1) {
    g.computeBoundingBox(); const bb = g.boundingBox, cx = Math.floor(((bb.min.x + bb.max.x) / 2 + H) / CH), cz = Math.floor(((bb.min.z + bb.max.z) / 2 + H) / CH), n = g.attributes.position.count, col = g.attributes.color, uv = new Float32Array(n * 2);
    if (col) { const a = col.array; for (let i = 0; i < a.length; i++) a[i] = Math.min(1, a[i] * tint); } else g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).fill(0.6), 3));
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); if (g.index) g = g.toNonIndexed(); const k2 = cx + ',' + cz + ',kit'; let a = this.map.get(k2); if (!a) this.map.set(k2, a = { cx, cz, mat: 'kit', gs: [] }); a.gs.push(g);
  }
  box(mat, x0, y0, z0, x1, y1, z1, col, jitter = 0.06) { const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0); g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); this.add(mat, g, col, jitter); }
  finish(group, shadows = true) {
    const out = [];
    for (const a of this.map.values()) {
      const gs = a.gs.map((g) => { const h = g.clone(); for (const k of Object.keys(h.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(k)) h.deleteAttribute(k); return h; });
      const geo = mergeGeometries(gs, false); if (!geo) continue; const m = new THREE.Mesh(geo, this.mats[a.mat].m); m.castShadow = shadows && !this.mats[a.mat].noCast; m.receiveShadow = true; m.userData.chunk = [(a.cx + 0.5) * CH - H, (a.cz + 0.5) * CH - H]; m.matrixAutoUpdate = false; group.add(m); out.push(m);
      for (const g of gs) g.dispose();
      for (const g of a.gs) g.dispose(); a.gs.length = 0;   /* v702: the unmerged copies (toNonIndexed) stayed alive in this.map for the whole match = tens of MB for nothing on a phone */
    }
    this.map.clear();
    return out;
  }
}
const _c = new THREE.Color(), _q = new THREE.Quaternion(), _m4 = new THREE.Matrix4(), _v3 = new THREE.Vector3(), _s3 = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0);

export function buildBattleMap(quality = 1) { flags.length = 0;
  const q = quality, L = layout(), T = makeTextures(q), group = new THREE.Group(), R = rngS(99), uni = { time: { value: 0 } };
  group.position.set(CMB.x, 0, CMB.z);   // everything below is in map-local coordinates
  const std = (o) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0, ...o });
  const MATS = {
    wall: { m: std({ map: T.wall, bumpMap: T.wall, bumpScale: 1.0 }), uvs: 2.6 }, wood: { m: std({ map: T.wood, roughness: 0.85 }), uvs: 2.2 }, metal: { m: std({ map: T.metal, roughness: 0.5, metalness: 0.4 }), uvs: 2.4 },
    roof: { m: std({ map: T.roof, bumpMap: T.roof, bumpScale: 1.4, roughness: 0.8, side: THREE.DoubleSide }), uvs: 2.2 }, conc: { m: std({ map: T.conc, bumpMap: T.conc, bumpScale: 0.6 }), uvs: 3 }, trim: { m: std({ roughness: 0.7 }), uvs: 4 },
    rock: { m: std({ map: T.rock, bumpMap: T.rock, bumpScale: 2, roughness: 1 }), uvs: 3 }, kit: { m: std({ roughness: 0.82 }), uvs: 1 },
  };
  /* v643 the PUBG-style street block's real CC0 photo textures (models/pubg/*.jpg: 512 px, 256 px on Android through av()); only the Gojra map loads them. Wall colours are multiplied on top of the photo (pink / teal / ochre plaster). */
  if (GOJRA) { const pt = (n) => { const t = new THREE.TextureLoader().load(av('models/pubg/' + n + '.jpg')); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = SRGB; t.anisotropy = q === 0 ? 2 : 4; return t; };
    Object.assign(MATS, { pplaster: { m: std({ map: pt('plaster'), roughness: 0.95 }), uvs: 3.2 }, pbrick: { m: std({ map: pt('brick'), roughness: 0.9 }), uvs: 1.9 }, pstone: { m: std({ map: pt('stone'), roughness: 0.93 }), uvs: 2.6 }, pcrack: { m: std({ map: pt('crack'), roughness: 0.95 }), uvs: 2.8 }, proof: { m: std({ map: pt('roof'), roughness: 0.78, side: THREE.DoubleSide }), uvs: 6.5 },
      pconc: { m: std({ map: pt('conc'), roughness: 0.95 }), uvs: 3.4 }, pmetal: { m: std({ map: pt('metal'), roughness: 0.55, metalness: 0.25 }), uvs: 2.2 }, pground: { m: std({ map: pt('ground'), roughness: 1, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }), uvs: 4.2 } }); }
  const GLB_STAIRS = false;   // v608: true = draw the open wooden stairs.glb (v326) again instead of the solid steps + railings
  const B = new Batches(MATS), meshes = []; let vparts = null;   // v696: vparts = the village's moving parts (water wheel, ox beam)
  const placeWT = (x, y, z, ry) => {   // v578: the watch tower model with its door + stair stretched 1 m wider (every vertex right of x 0.6 moves 1 m right: the same map as MX in combat.js)
    const parts = propParts('wtower'); if (!parts) return false; _q.setFromAxisAngle(_up, ry); _m4.compose(_v3.set(x, y, z), _q, _s3.set(1, 1, 1));
    parts.forEach((pt, i) => { const g = pt.geo.clone(), p = g.attributes.position; for (let k = 0; k < p.count; k++) { const px = p.getX(k); if (px > 0.6) p.setX(k, px + 1.0); } g.applyMatrix4(_m4); B.addRaw('glb:wtower:' + i, pt.mat, g); }); return true; };
  const place = (name, x, y, z, w, h, d, ry = 0, uni = false) => {   // one copy of a GLB model scaled to a w x h x d box (origin = bottom centre)
    const parts = propParts(name), dim = propDim(name); if (!parts || !dim) return false;
    const sx = w / dim.x, sy = h / dim.y, sz = d / dim.z; _q.setFromAxisAngle(_up, ry); _m4.compose(_v3.set(x, y, z), _q, uni ? _s3.set(sy, sy, sy) : _s3.set(sx, sy, sz));
    parts.forEach((pt, i) => { const g = pt.geo.clone(); g.applyMatrix4(_m4); B.addRaw('glb:' + name + ':' + i, pt.mat, g); }); return true; };

  const placeKit = (name, x, y, z, sx, sy, sz, ry = 0) => {   // v644: one piece of kit.glb scaled by (sx, sy, sz), turned ry about y, origin bottom centre
    const g = kitGeo(name); if (!g) return false; _q.setFromAxisAngle(_up, ry); _m4.compose(_v3.set(x, y, z), _q, _s3.set(sx, sy, sz)); g.applyMatrix4(_m4); B.addKit(g); return true; };
  // ================================================================ terrain
  { const step = q === 0 ? 5 : q === 1 ? 4 : 3, half = H + 26, n = (setMeshStep(step), Math.round(2 * half / step)), vs = (n + 1) * (n + 1), pos = new Float32Array(vs * 3), col = new Float32Array(vs * 3), uv = new Float32Array(vs * 2), hh = new Float32Array(vs), cn = new Float32Array(vs);
    for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { const x = -half + i * step, z = -half + j * step, k = j * (n + 1) + i; hh[k] = nodeH(i, j); pos[k * 3] = x; pos[k * 3 + 1] = hh[k]; pos[k * 3 + 2] = z; uv[k * 2] = x / 9; uv[k * 2 + 1] = z / 9; }
    const villageDirt = new THREE.Color(), c = new THREE.Color(), grassA = new THREE.Color('#86a043'), grassB = new THREE.Color('#a3a74d'), dry = new THREE.Color('#bdae5e'), patchC = new THREE.Color('#a78458'), sand = new THREE.Color('#bba982'), rock = new THREE.Color('#8e8778'), snow = new THREE.Color('#d9dcdf'), mud = new THREE.Color('#6a5a3e'), field = new THREE.Color('#79a143'), concC = new THREE.Color('#b9b8b0');
    for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) {
      const k = j * (n + 1) + i, x = pos[k * 3], z = pos[k * 3 + 2], h = hh[k], hx = hh[j * (n + 1) + Math.min(n, i + 1)] - hh[j * (n + 1) + Math.max(0, i - 1)], hz = hh[Math.min(n, j + 1) * (n + 1) + i] - hh[Math.max(0, j - 1) * (n + 1) + i], slope = Math.hypot(hx, hz) / (2 * step);
      const f = fbm(x * 0.02 + 9, z * 0.02 + 4, 77, 3), f2 = fbm(x * 0.07, z * 0.07, 5, 2); c.copy(grassA).lerp(grassB, smooth(0.35, 0.7, f)).lerp(dry, smooth(0.55, 0.85, f2) * 0.5);
      c.lerp(mud, smooth(0.5, 0.75, fbm(x * 0.05 + 1, z * 0.05, 31, 2)) * 0.25);
      if (h > 1.4 && slope < 0.45) c.lerp(patchC, smooth(0.58, 0.74, fbm(x * 0.045 + 31, z * 0.045 - 7, 53, 3)) * 0.8);   // v608: bare-soil patches in the meadows (PUBG ground)
      if (h < 1.0) c.lerp(sand, smooth(1.0, -0.8, h) * 0.9); if (h < -1.0) c.lerp(mud, 0.6);   // river banks and the bed
      c.lerp(rock, smooth(0.42, 0.85, slope + (h > 30 ? 0.15 : 0)));   // steep hillsides are rock
      if (h > 50) c.lerp(snow, smooth(50, 62, h) * 0.8);
      const dr = distRoad(x, z); if (dr < 2.5) c.lerp(sand, 0.25 * (1 - dr / 2.5));
      const cz0 = conc(x, z); cn[k] = cz0; if (cz0 > 0) c.lerp(concC, cz0 * (h < 0.4 ? 0 : 1)); cn[k] = h < 0.4 ? 0 : cz0;
      if (VILLAGE_ON) { const vg = villageGround(x, z); if (vg > 0) { c.lerp(villageDirt.set('#a68a5f').multiplyScalar(0.92 + 0.2 * fbm(x * 0.3, z * 0.3, 14, 2)), vg * 0.92); cn[k] = Math.max(cn[k], vg * 0.9); } }   /* v696: the village is bare earth (the same flat-colour path the concrete uses, so the grass texture does not show through) */
      if (VILLAGE_ON) { const pu = pondU(x, z); if (pu < 1.75) { const wb = smooth(1.75, 1.05, pu), wi = smooth(1.05, 0.7, pu); c.lerp(villageDirt.set('#7b6746'), wb * 0.85).lerp(villageDirt.set('#3f4b3c'), wi * 0.92); cn[k] = Math.max(cn[k], wb * 0.9); } }   /* v698: the pond: wet dark earth on the banks, green-brown mud on the bed (seen through the water) */
      const sh = 0.92 + 0.16 * (fbm(x * 0.4, z * 0.4, 8, 2));   // a little speckle
      col[k * 3] = c.r * sh; col[k * 3 + 1] = c.g * sh; col[k * 3 + 2] = c.b * sh;
    }
    const idx = new Uint32Array(n * n * 6); let q6 = 0; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, b = a + 1, d = a + n + 1, e = d + 1; idx[q6++] = a; idx[q6++] = d; idx[q6++] = b; idx[q6++] = b; idx[q6++] = d; idx[q6++] = e; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('aConc', new THREE.BufferAttribute(cn, 1)); g.setIndex(new THREE.BufferAttribute(idx, 1)); g.computeVertexNormals();
    const tmat = new THREE.MeshStandardMaterial({ vertexColors: true, map: T.grass, bumpMap: T.grassBump, bumpScale: 2.2, roughness: 0.96 });
    tmat.onBeforeCompile = (sh) => { sh.vertexShader = 'attribute float aConc;\nvarying float vConc;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vConc = aConc;'); sh.fragmentShader = 'varying float vConc;\n' + sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n { float lum = dot(texture2D(map, vMapUv).rgb, vec3(0.3333)); diffuseColor.rgb = mix(diffuseColor.rgb, vColor.rgb * (0.35 + 2.2 * lum), vConc); }'); };
    const tm = new THREE.Mesh(g, tmat); tm.receiveShadow = true; tm.frustumCulled = false; group.add(tm);
    { const sh = new THREE.Shape(); sh.moveTo(-3000, -3000); sh.lineTo(3000, -3000); sh.lineTo(3000, 3000); sh.lineTo(-3000, 3000); sh.lineTo(-3000, -3000); const hole = new THREE.Path(); hole.moveTo(-half, -half); hole.lineTo(-half, half); hole.lineTo(half, half); hole.lineTo(half, -half); hole.lineTo(-half, -half); sh.holes.push(hole);
      const far = new THREE.Mesh(new THREE.ShapeGeometry(sh), new THREE.MeshStandardMaterial({ color: '#7d7766', roughness: 1, side: THREE.DoubleSide })); far.rotation.x = -Math.PI / 2; far.position.y = 44; group.add(far); }   // the high plateau beyond the mountains
  }

  // ================================================================ roads (ribbons that follow the ground), markings, bridge
  { const ribbon = (pts, w, y, colFn, uvLen) => {
      const N = pts.length, pos = new Float32Array(N * 6), col = new Float32Array(N * 6), uv = new Float32Array(N * 4), idx = []; let acc = 0;
      for (let i = 0; i < N; i++) {
        const p = pts[i], a = pts[Math.max(0, i - 1)], b = pts[Math.min(N - 1, i + 1)]; let tx = b[0] - a[0], tz = b[1] - a[1]; const tl = Math.hypot(tx, tz) || 1; tx /= tl; tz /= tl; const nx = -tz, nz = tx;
        if (i) acc += Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]);
        for (let s = 0; s < 2; s++) { const sg = s ? 1 : -1, x = p[0] + nx * sg * w / 2, z = p[1] + nz * sg * w / 2, o = (i * 2 + s); pos[o * 3] = x; pos[o * 3 + 1] = Math.max(cmbG(x, z), cmbG(x + 0.12, z), cmbG(x - 0.12, z), cmbG(x, z + 0.12), cmbG(x, z - 0.12)) + y;   /* v509: 0.12 m probes (was 0.25) - on a cross slope the road no longer floats ~0.1 m above the mesh you walk on */   /* v355: the road follows the DRAWN terrain mesh (the grid you walk on) and never dips under it */ pos[o * 3 + 2] = z; const cc = colFn(s, i); col[o * 3] = cc[0]; col[o * 3 + 1] = cc[1]; col[o * 3 + 2] = cc[2]; uv[o * 2] = s * w / uvLen; uv[o * 2 + 1] = acc / uvLen; }
        if (i < N - 1) { const o = i * 2; idx.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); }
      }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
    };
    const sample = (pts, step) => { const out = []; for (let i = 0; i + 1 < pts.length; i++) { const [ax, az] = pts[i], [bx, bz] = pts[i + 1], n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / step)); for (let k = 0; k < n; k++) out.push([ax + (bx - ax) * k / n, az + (bz - az) * k / n]); } out.push(pts[pts.length - 1]); return out; };
    // smooth the corners with a Catmull-Rom spline first
    const spline = (pts) => { if (pts.length < 3) return pts; const out = []; for (let i = 0; i + 1 < pts.length; i++) { const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)]; for (let t = 0; t < 1; t += 0.125) { const t2 = t * t, t3 = t2 * t, f = (a, b, c, d) => 0.5 * ((2 * b) + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3); out.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]); } } out.push(pts[pts.length - 1]); return out; };
    const asphalt = new THREE.MeshStandardMaterial({ vertexColors: true, map: T.asphalt, bumpMap: T.asphalt, bumpScale: 0.8, roughness: 0.85, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    const dirtM = new THREE.MeshStandardMaterial({ vertexColors: true, map: T.dirt, bumpMap: T.dirt, bumpScale: 1.5, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    const paintM = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
    const rg = [], dg = [], pg = [];
    for (const r of ROADS) {
      const pts = sample(spline(r.pts), 1);   /* v355: a station every 1 m (was 3 m) so the ribbon can follow the terrain mesh closely */
      if (r.dirt) { dg.push(ribbon(pts, r.w + 0.8, 0.03, () => [0.7, 0.62, 0.5], 4)); for (const off of [-1.1, 1.1]) { const sh = pts.map((p, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)]; let tx = b[0] - a[0], tz = b[1] - a[1]; const l = Math.hypot(tx, tz) || 1; return [p[0] - tz / l * off, p[1] + tx / l * off]; }); dg.push(ribbon(sh, 0.6, 0.05, () => [0.46, 0.4, 0.33], 6)); } }
      else {
        rg.push(ribbon(pts, r.w, 0.03, () => [1, 1, 1], 3.2));
        for (const sgn of [-1, 1]) { const sh = pts.map((p, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)]; let tx = b[0] - a[0], tz = b[1] - a[1]; const l = Math.hypot(tx, tz) || 1; return [p[0] - tz / l * sgn * (r.w / 2 - 0.35), p[1] + tx / l * sgn * (r.w / 2 - 0.35)]; }); pg.push(ribbon(sh, 0.16, 0.05, () => [0.9, 0.9, 0.85], 4)); }
        for (let i = 0; i + 8 < pts.length; i += 18) pg.push(ribbon(pts.slice(i, i + 7), 0.18, 0.06, () => [0.95, 0.85, 0.35], 4));   // the dashed centre line
      }
    }
    const add = (gs, mat) => { if (!gs.length) return; const m = new THREE.Mesh(mergeGeometries(gs), mat); m.receiveShadow = true; group.add(m); };
    add(rg, asphalt); add(dg, dirtM); add(pg, paintM);
    /* v355: the road up the military hill is named on the asphalt in Urdu (PAHARI SARAK = hill road): painted in each lane, readable when you drive / walk UP it (and the other way for the lane going down); three pairs on the climb */
    if (!GOJRA) { const sp = sample(spline(ROADS[0].pts), 3), arc = [0]; for (let i = 1; i < sp.length; i++) arc.push(arc[i - 1] + Math.hypot(sp[i][0] - sp[i - 1][0], sp[i][1] - sp[i - 1][1]));
      const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 256; const g2 = cv.getContext('2d'); g2.fillStyle = '#f4f0e0'; const urT = '\u067E\u06C1\u0627\u0691\u06CC \u0633\u0691\u06A9';   // v358: a flat NASKH face (the Nastaliq face runs diagonally downhill = the word looked tilted); horizontal baseline, big
      g2.font = '800 190px "Segoe UI","Tahoma","Arial","Noto Naskh Arabic","Noto Sans Arabic",sans-serif'; g2.textAlign = 'center'; g2.textBaseline = 'middle'; try { g2.direction = 'rtl'; } catch (e) { /* noop */ } g2.strokeStyle = '#f4f0e0'; g2.lineWidth = 9; g2.lineJoin = 'round'; g2.strokeText(urT, 512, 132, 960); g2.fillText(urT, 512, 132, 960);
      const tex = new THREE.CanvasTexture(cv); tex.anisotropy = 4; const tm = new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.95, metalness: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
      const TW0 = Math.min(6.6, ROADS[0].w * 0.92), gm = new THREE.PlaneGeometry(TW0, TW0 / 4), up = new THREE.Vector3(0, 1, 0), mx = new THREE.Matrix4(), qq = new THREE.Quaternion();
      for (const A0 of [305, 345, 382]) for (const dir of [1, -1]) { const A = A0 + (dir < 0 ? 9 : 0); let k = 1; while (k < arc.length - 2 && arc[k] < A) k++; const c = sp[k], a0 = sp[k - 1], b0 = sp[k + 1], tl = Math.hypot(b0[0] - a0[0], b0[1] - a0[1]) || 1, tx = (b0[0] - a0[0]) / tl, tz = (b0[1] - a0[1]) / tl;
        { const fx = tx * dir, fz = tz * dir, rx = -fz, rz = fx;   // forward and right (x east, z south: right = (-fz, fx))
          const cx = c[0], cz = c[1], sl = (cmbH(cx + fx, cz + fz) - cmbH(cx - fx, cz - fz)) / 2, f3 = new THREE.Vector3(fx, sl, fz).normalize(), r3 = new THREE.Vector3().crossVectors(f3, up).normalize(), n3 = new THREE.Vector3().crossVectors(r3, f3).normalize();
          mx.makeBasis(r3, f3, n3); qq.setFromRotationMatrix(mx); const m = new THREE.Mesh(gm, tm); m.position.set(cx, cmbG(cx, cz) + 0.12, cz); m.quaternion.copy(qq); m.renderOrder = 3; group.add(m); } } }
  }
  // the bridge
  if (!GOJRA) { const y = BRIDGE.y, z0 = BRIDGE.z - BRIDGE.w / 2, z1 = BRIDGE.z + BRIDGE.w / 2, xa = BRIDGE.xb, xb = BRIDGE.xa;
    B.box('conc', xa, y - 0.9, z0, xb, y - 0.05, z1, '#9a9a94', 0.02); B.box('trim', xa, y - 0.05, z0 + 0.35, xb, y, z1 - 0.35, '#444448', 0);   /* v350: the asphalt top is FLUSH with the deck height the cars drive on (it was 5 cm above: wheels sank into it) */
    for (const zz of [z0, z1 - 0.25]) { B.box('conc', xa, y, zz, xb, y + 1.1, zz + 0.25, '#b8b6ad', 0.02); }
    for (let x = xa + 2; x < xb; x += 9) { B.box('conc', x - 0.8, -3.2, BRIDGE.z - 1.0, x + 0.8, y - 0.9, BRIDGE.z + 1.0, '#8c8a82', 0.02); }
    for (let x = xa + 1; x < xb; x += 3) for (const zz of [z0 + 0.1, z1 - 0.1]) B.box('trim', x - 0.08, y + 1.1, zz - 0.08, x + 0.08, y + 1.5, zz + 0.08, '#555', 0);
    /* v306: the bridge's name painted on the road, readable from both driving directions */
    try { const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 256; const g = cv.getContext('2d'); g.clearRect(0, 0, 1024, 256);
      g.direction = 'rtl'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '700 150px "Noto Nastaliq Urdu","Jameel Noori Nastaleeq","Noto Naskh Arabic","Segoe UI","Arial",serif';
      g.lineWidth = 14; g.strokeStyle = 'rgba(20,20,20,.55)'; g.strokeText('\u0633\u064F\u06A9\u06D2 \u062F\u0631\u06CC\u0627 \u062F\u0627 \u067E\u064F\u0644', 512, 132); g.fillStyle = '#f4efe0'; g.fillText('\u0633\u064F\u06A9\u06D2 \u062F\u0631\u06CC\u0627 \u062F\u0627 \u067E\u064F\u0644', 512, 132);
      const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 4;
      const mk = (cx, yaw) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(14, 3.2), new THREE.MeshBasicMaterial({ map: tx, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); m.rotation.order = 'YXZ'; m.rotation.set(-Math.PI / 2, yaw, 0); m.position.set(cx, y + 0.08, BRIDGE.z); group.add(m); };
      mk(BRIDGE.c - 14, 0); mk(BRIDGE.c + 14, Math.PI);   /* v312: the text runs ALONG the road (its baseline follows the bridge); the second copy is turned round so it also reads from the other side */ } catch (e) { /* no canvas: skip the paint */ } }

  // ================================================================ buildings
  const WALLMAT = { house: 'wall', shop: 'wall', apart: 'wall', school: 'wall', church: 'wall', barracks: 'wall', barn: 'wood', shack: 'wood', cabin: 'wood', warehouse: 'metal', hangar: 'metal', kiosk: 'wall' };
  const roofTri = (x0, z0, x1, z1, y0, rh, ridgeAlongX, col, over = 0.55, lowK = 1) => {   // a gable roof (a triangular prism) with an overhang
    const a = x0 - over, b = x1 + over, c = z0 - over, d = z1 + over, hy = y0 + rh, my = (ridgeAlongX ? (c + d) / 2 : (a + b) / 2), p = [];
    const quad = (v) => { p.push(...v[0], ...v[1], ...v[2], ...v[0], ...v[2], ...v[3]); }, tri = (v) => p.push(...v[0], ...v[1], ...v[2]);
    if (ridgeAlongX) { quad([[a, y0, c], [b, y0, c], [b, hy, my], [a, hy, my]]); quad([[a, y0, d], [a, hy, my], [b, hy, my], [b, y0, d]]); tri([[a, y0, c], [a, hy, my], [a, y0, d]]); tri([[b, y0, c], [b, y0, d], [b, hy, my]]); }
    else { quad([[a, y0, c], [my, hy, c], [my, hy, d], [a, y0, d]]); quad([[b, y0, c], [b, y0, d], [my, hy, d], [my, hy, c]]); tri([[a, y0, c], [b, y0, c], [my, hy, c]]); tri([[a, y0, d], [my, hy, d], [b, y0, d]]); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.computeVertexNormals(); B.add('roof', g, col, 0.05);
  };
  for (const b of L.buildings) {
    const wm = b.pub ? (b.pm === 'b' ? 'pbrick' : b.pm === 's' ? 'pstone' : 'pplaster') : (WALLMAT[b.kind] || 'wall'), fy = b.fy, hx = b.w / 2, hz = b.d / 2, tri = b.top || 3;
    const wallC = b.c, trimC = b.kind === 'house' || b.kind === 'shop' || b.kind === 'apart' || b.kind === 'clinic' || b.kind === 'flat2' || b.kind === 'mall2' || b.kind === 'office2' || b.kind === 'duplex2' || b.kind === 'flat3' || b.kind === 'mosque' || b.pub ? '#f2efe6' : '#3a3530';
    /* v376: Z-FIGHT FIX. Wall / floor / roof boxes overlap at corners, T-joints and where a floor slab sliver sits inside a wall: two same-facing coplanar faces = flickery white patches on walls and floors. For every such pair one face is drawn 6 mm inside its box (collision is untouched): a floor slab yields to the wall, otherwise the later box yields. */
    const ZF = new Map(); { const T = b.solids.filter((q) => q.k === 'wall' || q.k === 'floor' || q.k === 'roof'), ov = (a0, a1, c0, c1) => Math.min(a1, c1) - Math.max(a0, c0);
      for (let i = 0; i < T.length; i++) for (let j = i + 1; j < T.length; j++) { const a = T[i], c = T[j];
        for (const [lo, hi, o1, o2] of [['x0', 'x1', ['y0', 'y1'], ['z0', 'z1']], ['y0', 'y1', ['x0', 'x1'], ['z0', 'z1']], ['z0', 'z1', ['x0', 'x1'], ['y0', 'y1']]]) {
          if (ov(a[o1[0]], a[o1[1]], c[o1[0]], c[o1[1]]) < 0.02 || ov(a[o2[0]], a[o2[1]], c[o2[0]], c[o2[1]]) < 0.02) continue;
          for (const f of [lo, hi]) if (Math.abs(a[f] - c[f]) < 0.002) { const y = a.k === 'floor' && c.k !== 'floor' ? a : c; let m = ZF.get(y); if (!m) ZF.set(y, m = {}); m[f] = f === lo ? 0.006 : -0.006; } } } }
    const zf = (q) => { const m = ZF.get(q); return m ? { k: q.k, nd: q.nd, x0: q.x0 + (m.x0 || 0), x1: q.x1 + (m.x1 || 0), y0: q.y0 + (m.y0 || 0), y1: q.y1 + (m.y1 || 0), z0: q.z0 + (m.z0 || 0), z1: q.z1 + (m.z1 || 0) } : q; };
    for (const s0 of b.solids) { const s = zf(s0);
      if (s.k === 'wall') B.box(wm, s.x0, s.y0, s.z0, s.x1, s.y1, s.z1, wallC, 0.04);
      else if (s.k === 'floor') B.box('wood', s.x0, s.y0, s.z0, s.x1, s.y1, s.z1, '#8c6b48', 0.05);
      else if (s.k === 'step' && s.nd && GLB_STAIRS && propDim('stairs')) { /* v326: drawn by the stairs.glb model below (v404: if that model did not load the plain steps below are drawn instead, so stairs never vanish) */ }
      else if (s.k === 'step' && b.vil) { B.box('pbrick', s.x0, s.y0, s.z0, s.x1, s.y1 - 0.05, s.z1, '#c58762', 0.06); B.box('pconc', s.x0 - 0.01, s.y1 - 0.07, s.z0 - 0.01, s.x1 + 0.01, s.y1, s.z1 + 0.01, '#d3c9b4', 0.03); }   /* v696: old brick stair with plastered tread edges */
      else if (s.k === 'step' && b.pub) { B.box('conc', s.x0, s.y0, s.z0, s.x1, s.y1 - 0.06, s.z1, '#cfc8ba', 0.02); B.box('wood', s.x0 - 0.01, s.y1 - 0.08, s.z0 - 0.01, s.x1 + 0.01, s.y1, s.z1 + 0.01, '#9a7048', 0.03); }   /* v647 NEW PUBG HOUSE STAIR: warm cream-painted steps with a real oak tread on each (the old one was the blue-grey block stair), white railings */
      else if (s.k === 'step') { B.box('conc', s.x0, s.y0, s.z0, s.x1, s.y1 - 0.05, s.z1, '#8993b0', 0.02); B.box('conc', s.x0 - 0.01, s.y1 - 0.07, s.z0 - 0.01, s.x1 + 0.01, s.y1, s.z1 + 0.01, '#b4bccf', 0.03); }   /* v608 (the PUBG stair picture): SOLID painted-concrete steps with a lighter tread edge (the see-through open-riser wooden model is not drawn any more: GLB_STAIRS = false) and a dark wooden handrail */   /* v264: a plaster stair body with a wooden tread on every step (the stretched all-wood blocks looked like a wall of planks) */
      else if (s.k === 'roof') { if (b.roof === 'flat') B.box('conc', s.x0, s.y0, s.z0, s.x1, s.y1, s.z1, '#8d8b84', 0.02); else B.box(wm, s.x0, s.y0, s.z0, s.x1, s.y1, s.z1, wallC, 0.02); }   /* v542: the full slab is drawn (was a thin plate inset 0.3, which left a 0.24 m see-through gap between the wall tops and the ceiling that scopes could see through while bullets were blocked by the slab) */   /* v318: pitched roofs showed a thick concrete slab UNDER the real roof = two layers; the slab stays for collision, only a thin ceiling plate inside the walls is drawn */
    }
    if (b.stairModel) { const M = b.stairModel, dm = GLB_STAIRS ? propDim('stairs') : null; if (dm) for (let f = 0; f < M.n; f++) place('stairs', b.x + M.cx, fy + f * M.R, b.z + M.cz, dm.x, dm.y * M.sy, dm.z * (M.wk || 1), Math.PI / 2); }   // v326: the user's stair model, one per storey (turned 90 degrees: the flights run north-south)
    if (b.stairModel && !(GLB_STAIRS && propDim('stairs'))) {   /* v409: railings (only for the plain-step stair: the stairs.glb model brings its own cable rails) on the U-turn stair (the model's own cable rails are almost invisible): posts + a wooden handrail + a mid bar on the open east side of the up-lane, on both sides of the middle between the two lanes, and a guard ring round the roof opening. They sit exactly where the invisible 'rail' solids of combat.js are, so what you see is what stops you. */
      const M = b.stairModel, WK = M.wk || 1, GX = 1.274, GZ = -0.6068, PT = 0.2171, RS = 0.1857, E = 1.19 * WK, sy = M.sy, R = M.R, iron = b.pub ? '#e9e7e0' : '#2a2a2e', oak = b.pub ? '#f4f2ec' : '#5b3e29', V = THREE.Vector3, up = new V(0, 0, 1);
      const bar = (x0, y0, z0, x1, y1, z1, t, col, mat) => { const d = new V(x1 - x0, y1 - y0, z1 - z0), L = d.length(); if (L < 0.02) return; const g = new THREE.BoxGeometry(t, t, L); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up, d.normalize())); g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); B.add(mat, g, col, 0); };
      const zAt = (xo) => b.z + M.cz - (xo - GX), post = (x, y, z, h) => B.box('metal', x - 0.025, y, z - 0.025, x + 0.025, y + h, z + 0.025, iron, 0);
      const line = (x, pts, postEvery) => {   // pts = [[xo, y]...] along the flight: posts, handrail 0.92 m up, thin mid bar 0.46 m up
        pts.forEach(([xo, y], i) => { if (i % postEvery === 0 || i === pts.length - 1) post(x, y, zAt(xo), 0.92); });
        for (const [h, t, col, mat] of [[0.92, 0.07, oak, 'wood'], [0.46, 0.03, iron, 'metal']]) for (let i = 1; i < pts.length; i++) bar(x, pts[i - 1][1] + h, zAt(pts[i - 1][0]), x, pts[i][1] + h, zAt(pts[i][0]), t, col, mat); };
      const xE = b.x + M.cx + E - 0.003, xM = b.x + M.cx;
      for (let f = 0; f < M.n; f++) { const base = fy + f * R, A = [], Bl = [];
        for (let i = 0; i < 8; i++) { A.push([-0.24 + PT * i + PT / 2, base + (0.17 + RS * i) * sy]); Bl.push([1.28 - PT * i + PT / 2, base + (1.80 + RS * i) * sy]); }
        const land = base + 1.66 * sy;
        line(xE, [...A, [1.56, land], [2.8, land]], 2);   // east side of the up-lane and the landing
        line(xM + 0.02, [...A, [1.56, land]], 2);   // between the lanes: the up-lane side
        line(xM - 0.02, [[1.56, land], ...Bl.slice(0, 6)], 2); }   // between the lanes: the down-lane side (it stops ~1 m before the next floor: that is where you step off)
      { const top = fy + M.n * R, zN = b.z + M.cz - 1.528, zS = b.z + M.cz + 1.514, xx = (x0, x1, z0, z1) => { const w = x1 - x0, d = z1 - z0, L = Math.max(w, d), m = Math.max(2, Math.round(L / 1.2) + 1);
          for (let i = 0; i < m; i++) { const t = i / (m - 1); post(w >= d ? x0 + w * t : (x0 + x1) / 2, top, w >= d ? (z0 + z1) / 2 : z0 + d * t, 1.0); }
          B.box('wood', x0 - 0.035, top + 0.96, z0 - 0.035, x1 + 0.035, top + 1.03, z1 + 0.035, oak, 0); B.box('metal', x0 - 0.015, top + 0.5, z0 - 0.015, x1 + 0.015, top + 0.53, z1 + 0.015, iron, 0); };
        xx(xE, xE, zN, zS); xx(xM, xM, b.z + M.cz - 0.28, zS); xx(xM, xE + 0.05, zS, zS); }   // the roof opening: east, middle and south guards
    }
    /* v343: banisters. Every straight flight gets a post on each tread-pair and a SLOPED handrail + a mid bar on its open sides; every opening in an upper floor gets a guard rail (the same boxes are 'rail' solids in combat.js, so what you see is what stops you) */
    { const iron = b.pub ? '#e9e7e0' : '#2a2a2e', oak = b.pub ? '#f4f2ec' : '#5b3e29', V = THREE.Vector3, up = new V(0, 0, 1);   /* v643: white railings on the PUBG-style houses */
      const bar = (x0, y0, z0, x1, y1, z1, t, col, mat) => { const d = new V(x1 - x0, y1 - y0, z1 - z0), L = d.length(); if (L < 0.02) return; const g = new THREE.BoxGeometry(t, t, L); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up, d.normalize())); g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); B.add(mat, g, col, 0); };
      /* v696 VILLAGE STAIR: a SOLID plastered banister wall that follows the flight (old Indian house stair: a brick wall with a sloped cap, not posts and rails). Same footprint as the 'rail' solids in village.js. */
      const solidBanister = (F, sd) => {
        const lat = sd ? F.l0 + F.sw - 0.07 : F.l0 + 0.07, nm = F.n - (F.op || 0), s0 = F.a0, s1 = F.dir > 0 ? F.a0 + nm * F.tr : F.a0 - nm * F.tr, sa = s1 >= s0 ? 1 : -1, det = F.ax === 'x' ? sa : -sa;
        const slab = (th, yLo, up, col, mat) => { const L = Math.abs(s1 - s0), g = new THREE.BoxGeometry(L, 1, th), p = g.attributes.position;
          for (let i = 0; i < p.count; i++) { const u = (p.getX(i) + L / 2) / L, a = s0 + (s1 - s0) * u, l = lat + p.getZ(i), top = fy + F.yb + F.stp * (u * nm + 0.5) + up, y = p.getY(i) > 0 ? top : yLo; if (F.ax === 'x') p.setXYZ(i, b.x + a, y, b.z + l); else p.setXYZ(i, b.x + l, y, b.z + a); }
          if (det < 0) { const ix = g.index.array; for (let i = 0; i < ix.length; i += 3) { const t = ix[i + 1]; ix[i + 1] = ix[i + 2]; ix[i + 2] = t; } }
          g.computeVertexNormals(); B.add(mat, g, col, 0.04); };
        slab(0.16, fy - 0.12, 0.88, b.c === '#d98a69' ? '#cf8a68' : '#e3d6bd', b.vil ? 'pbrick' : 'pplaster');
        slab(0.26, fy + 0.5, 0.97, '#ddd3bd', 'pconc'); };
      for (const F of b.flights || []) for (let sd = 0; sd < 2; sd++) { if (!F.sd[sd]) continue; if (F.solid) { solidBanister(F, sd); continue; }
        const lat = sd ? F.l0 + F.sw - 0.04 : F.l0 + 0.04, P = (i) => { const pa = F.dir > 0 ? F.a0 + i * F.tr : F.a0 - (i + 1) * F.tr; return pa + F.tr / 2; }, Y = (i) => fy + F.yb + (i + 1) * F.stp, pt = (a, y) => F.ax === 'x' ? [b.x + a, y, b.z + lat] : [b.x + lat, y, b.z + a];
        const nl = F.n - (F.op || 0) - 1;   /* v374: the banister stops ~1 m before the top (open exit): nl = the last railed tread */
        for (let i = 0; i <= nl; i += (i === nl - 1 ? 1 : 2)) { const [px, py, pz] = pt(P(i), Y(i)); B.box('metal', px - 0.025, py, pz - 0.025, px + 0.025, py + 0.95, pz + 0.025, iron, 0); }
        const e0 = P(0) - F.dir * F.tr * 0.5, e1 = P(nl) + F.dir * F.tr * 0.3;
        for (const [h, t, col, mat] of [[0.95, 0.07, oak, 'wood'], [0.5, 0.03, iron, 'metal']]) { const yA = Y(0) - F.stp * 0.5 + h, yB = Y(nl) + h, k = (e0 - P(0)) / (P(nl) - P(0) || 1), k1 = (e1 - P(0)) / (P(nl) - P(0) || 1);
          const ya = Y(0) + (Y(nl) - Y(0)) * k + h, yb = Y(0) + (Y(nl) - Y(0)) * k1 + h; const A = pt(e0, ya), Bp = pt(e1, yb); bar(A[0], A[1], A[2], Bp[0], Bp[1], Bp[2], t, col, mat); } }
      for (const g0 of b.guards || []) { const g = { x0: b.x + g0.x0, x1: b.x + g0.x1, z0: b.z + g0.z0, z1: b.z + g0.z1, y: g0.y }; const w = g.x1 - g.x0, d = g.z1 - g.z0, L = Math.max(w, d), m = Math.max(2, Math.round(L / 1.2) + 1);
        for (let i = 0; i < m; i++) { const t = i / (m - 1), px = w >= d ? g.x0 + w * t : (g.x0 + g.x1) / 2, pz = w >= d ? (g.z0 + g.z1) / 2 : g.z0 + d * t; B.box('metal', px - 0.03, fy + g.y, pz - 0.03, px + 0.03, fy + g.y + 1.0, pz + 0.03, iron, 0); }
        B.box('wood', g.x0 - 0.01, fy + g.y + 0.98, g.z0 - 0.01, g.x1 + 0.01, fy + g.y + 1.06, g.z1 + 0.01, oak, 0); B.box('metal', g.x0, fy + g.y + 0.5, g.z0, g.x1, fy + g.y + 0.54, g.z1, iron, 0); } }
    // the floor inside (v847: its top is 2 cm above the walkable ground, it was 7 cm: everybody stood 7 cm inside the floor of every house)
    B.box('conc', b.x - hx + 0.1, fy - 0.06, b.z - hz + 0.1, b.x + hx - 0.1, fy + 0.02, b.z + hz - 0.1, b.kind === 'warehouse' || b.kind === 'hangar' ? '#8a8a86' : b.kind === 'shack' || b.kind === 'cabin' || b.kind === 'house' ? '#a8896a' : '#b0aaa0', 0.03);
    // frames round doors and windows
    for (const o of b.openings) {
      const alongX = o.s === 'N' || o.s === 'S', sg = o.s === 'N' || o.s === 'W' ? -1 : 1, f = (alongX ? b.d : b.w) / 2 * sg, ex = alongX ? b.x + o.c : b.x + f, ez = alongX ? b.z + f : b.z + o.c, y0 = fy + o.y0, y1 = fy + o.y1, hw = o.hw, th = 0.14, pr = 0.26, off = sg * 0.2;
      const fb = (xa, ya, xb, yb, dz) => { if (alongX) B.box('trim', ex + xa, ya, ez + off - pr / 2 + dz, ex + xb, yb, ez + off + pr / 2 + dz, trimC, 0); else B.box('trim', ex + off - pr / 2 + dz, ya, ez + xa, ex + off + pr / 2 + dz, yb, ez + xb, trimC, 0); };
      fb(-hw - th, y0, -hw, y1 + th, 0); fb(hw, y0, hw + th, y1 + th, 0); fb(-hw - th, y1, hw + th, y1 + th, 0);
      if (o.k === 'win') { fb(-hw - th, y0 - th, hw + th, y0, 0.08 * sg); fb(-0.03, y0, 0.03, y1, -0.05 * sg); fb(-hw, (y0 + y1) / 2 - 0.03, hw, (y0 + y1) / 2 + 0.03, -0.05 * sg); }   // sill, and a window cross
    }
    // roofs
    const along = b.w >= b.d, rc = b.rc;
    if (b.pub && b.roof !== 'flat') pubgHouse(b, B, q);   // v643: clay tiles, plaster gable ends, plinth, floor band, barred windows, chimney (v650: also the hip roof; the flat-roof houses call it after the parapet below)
    else if (b.roof === 'gable') roofTri(b.x - hx, b.z - hz, b.x + hx, b.z + hz, fy + tri + 0.3, Math.min(b.w, b.d) * 0.33, !along ? false : true, rc);
    else if (b.roof === 'lowgable') roofTri(b.x - hx, b.z - hz, b.x + hx, b.z + hz, fy + tri + 0.3, Math.min(b.w, b.d) * 0.12 + 0.6, along, b.c === '#b5a48c' ? '#7a6a58' : '#6e7a84', 0.3);
    else if (b.roof === 'pent') { const g = new THREE.BoxGeometry(b.w + 1.0, 0.18, b.d + 1.0); g.rotateZ(-0.12); g.translate(b.x, fy + tri + 0.55, b.z); B.add('roof', g, rc, 0.05);
      /* v563: ROOF-TO-WALL GAP on the lean-to (pent) roofs: the tilted roof rises up to 0.6 m above the flat ceiling slab at its high end, which left an open wedge (daylight, a floating roof edge) between the wall tops and the roof. The wedge is now filled with a wall-coloured block that ends 1 cm under the roof's underside, so the roof sits on the walls on every side (the slab stays the ceiling and the collision) */
      { const yS = fy + tri + 0.3, Y0 = fy + tri + 0.55, th = -0.12, ub = (u) => Y0 - 0.09 * Math.cos(th) + u * Math.sin(th) - 0.012, xa = -hx - 0.3, xb = Math.min(hx + 0.3, (Y0 - 0.09 * Math.cos(th) - 0.012 - yS) / -Math.sin(th)), za = -hz - 0.3, zb = hz + 0.3;
        if (xb - xa > 0.1 && ub(xa) - yS > 0.02) { const P = (x, y, z) => [b.x + x, y, b.z + z], A0 = P(xa, yS, za), B0 = P(xb, yS, za), C0 = P(xa, ub(xa), za), A1 = P(xa, yS, zb), B1 = P(xb, yS, zb), C1 = P(xa, ub(xa), zb), T0 = P(xb, ub(xb), za), T1 = P(xb, ub(xb), zb), tri3 = (u, v, w) => [...u, ...v, ...w], q4 = (u, v, w, x) => [...tri3(u, v, w), ...tri3(u, w, x)];
          const pos = [...tri3(A0, C0, B0), ...tri3(A1, B1, C1), ...q4(A0, B0, B1, A1), ...q4(A0, A1, C1, C0), ...q4(C0, C1, B1, B0)];
          const gw = new THREE.BufferGeometry(); gw.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); gw.computeVertexNormals(); B.add('wall', gw, b.c, 0.03); } } }
    else if (b.kind !== 'clinic' && !b.noParapet) { const ph = b.roofHole ? 1.1 : 0.55, segs = [[-hx, -hz, hx, -hz + 0.3, 3, 3], [-hx, hz - 0.3, hx, hz, 3, 3], [-hx, -hz, -hx + 0.3, hz, 3, 3]];   /* v493: a roof you can reach has a 1.1 m parapet (it matches the solid) with the 4.4 m jump-down gap in the east side drawn open; other roofs keep the low decorative 0.55 m one */
      if (b.roofHole) segs.push([hx - 0.3, -hz, hx, -2.2, 3, 0], [hx - 0.3, 2.2, hx, hz, 0, 3]); else segs.push([hx - 0.3, -hz, hx, hz, 3, 3]);
      for (const [x0, z0, x1, z1, ea, eb] of segs) { const thx = (x1 - x0) < (z1 - z0); let X0 = x0 - 0.3, X1 = x1 + 0.3, Z0 = z0 - ea / 10, Z1 = z1 + eb / 10; if (thx) { if (x0 < 0) X1 = x1; else X0 = x0; } else if (z0 < 0) Z1 = z1; else Z0 = z0;   /* v496: the drawn parapet stuck 0.3 m INSIDE the solid one, so the player (who may stand against the solid) clipped into it: now the inner face is where the collision is */
        if (b.pm === 's') stoneParapet(B, 'pstone', b.x + X0, fy + tri + 0.3, b.z + Z0, b.x + X1, fy + tri + 0.3 + ph, b.z + Z1, wallC, !!b.roofHole, b.x * 3 + b.z);   /* v668: the stone houses have a broken, chipped parapet */
        else B.box('wall', b.x + X0, fy + tri + 0.3, b.z + Z0, b.x + X1, fy + tri + 0.3 + ph, b.z + Z1, wallC, 0.03); } /* v298: the grey roof box is gone */ }   // flat roof: a parapet and a roof box
    if (b.pub && b.roof === 'flat') pubgHouse(b, B, q);   // v650: coping, water tank, chajja shades, plinth, floor band, barred windows on the flat-roof PUBG houses
    if (b.kind === 'clinic') {   // Dr. Ikrma's house: cream bands between the floors, a red cross on the front, a water tank on a V-shaped roof
      /* v298: the flat concrete slab in front of the villa is gone (it showed as a raised platform and clipped the player's legs) */
      const fh = b.fh, cr = '#f4eddc', roofY = fy + tri + 0.3;
      const zf = b.z + hz, bx = b.x, capY = fy + tri + 0.85;
      // -- a copy of Dr. Ikrma's real house (the Danial Clinic photo): sandstone walls, arched windows with black iron grilles, blind arches at both ends,
      //    spiked balusters on the roof, a tall arched tower bay over the door with a white sign board, shop shutters + boards under a brown awning
      const tan = '#b88f66', cream = '#e8d3ae', dark = '#1b1a1a', iron = '#141414', zO = zf + 0.2;
      for (const [yy, ov, hh] of [[fy + fh - 0.05, 0.16, 0.34], [fy + tri, 0.34, 0.3]]) for (const [x0, z0, x1, z1] of [[-hx - ov, -hz - ov, hx + ov, -hz + 0.1], [-hx - ov, hz - 0.1, hx + ov, hz + ov], [-hx - ov, -hz - ov, -hx + 0.1, hz + ov], [hx - 0.1, -hz - ov, hx + ov, hz + ov]]) B.box('trim', b.x + x0, yy, b.z + z0, b.x + x1, yy + hh, b.z + z1, tan, 0);
      for (const sx of [-1, 1]) B.box('trim', bx + sx * (hx - 0.35) - 0.35, fy, zf - 0.02, bx + sx * (hx - 0.35) + 0.35, fy + tri + 0.3, zf + 0.22, tan, 0);   // corner pilasters
      const half = (cx, yy, r, z0, z1, col) => { const g = new THREE.CylinderGeometry(r, r, z1 - z0, 18, 1, false, Math.PI / 2, Math.PI); g.rotateX(Math.PI / 2); g.translate(cx, yy, (z0 + z1) / 2); B.add('trim', g, col, 0); };
      for (const o of b.openings) if (o.k === 'win') {
        const alongX = o.s === 'N' || o.s === 'S', sg = o.s === 'N' || o.s === 'W' ? -1 : 1, f = (alongX ? b.d : b.w) / 2 * sg, ex = alongX ? b.x + o.c : b.x + f, ez = alongX ? b.z + f : b.z + o.c, y0 = fy + o.y0, y1 = fy + o.y1, hw = o.hw, up = o.y0 > fh;
        const arch = (r, th, dz, col, yy) => { const g = new THREE.CylinderGeometry(r, r, th, 14, 1, false, Math.PI / 2, Math.PI); g.rotateX(Math.PI / 2); if (!alongX) g.rotateY(Math.PI / 2); g.translate(ex + (alongX ? 0 : sg * dz), yy, ez + (alongX ? sg * dz : 0)); B.add('trim', g, col, 0); };
        if (up) { arch(hw + 0.22, 0.2, 0.2, tan, y1); arch(hw + 0.02, 0.26, 0.2, dark, y1); }   // the arched surround and its dark fanlight
        else if (alongX) B.box('trim', ex - hw - 0.25, y1 + 0.05, ez + sg * 0.2 - 0.1, ex + hw + 0.25, y1 + 0.3, ez + sg * 0.2 + 0.1, tan, 0); else B.box('trim', ex + sg * 0.2 - 0.1, y1 + 0.05, ez - hw - 0.25, ex + sg * 0.2 + 0.1, y1 + 0.3, ez + hw + 0.25, tan, 0);
        const top = up ? y1 + hw * 0.7 : y1;
        for (let i = -3; i <= 3; i++) { const xx = i * hw / 3.2; if (alongX) B.box('trim', ex + xx - 0.02, y0, ez + sg * 0.3 - 0.02, ex + xx + 0.02, top, ez + sg * 0.3 + 0.02, iron, 0); else B.box('trim', ex + sg * 0.3 - 0.02, y0, ez + xx - 0.02, ex + sg * 0.3 + 0.02, top, ez + xx + 0.02, iron, 0); }   // black iron grille bars
        if (alongX) B.box('trim', ex - hw, (y0 + y1) / 2, ez + sg * 0.3 - 0.03, ex + hw, (y0 + y1) / 2 + 0.05, ez + sg * 0.3 + 0.03, iron, 0); else B.box('trim', ex + sg * 0.3 - 0.03, (y0 + y1) / 2, ez - hw, ex + sg * 0.3 + 0.03, (y0 + y1) / 2 + 0.05, ez + hw, iron, 0);
      }
      const plane = (w, h, x, y, z, map, alpha) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial(alpha ? { map, transparent: true, alphaTest: 0.5 } : { map })); m.position.set(x, y, z); group.add(m); return m; };
      // blind arches with the cracked stone pattern at both ends of the upper floor
      for (const sx of [-1, 1]) { const cx = bx + sx * 12.3, hw2 = 1.3, ya = fy + 3.95, sp = fy + 5.7, hh = sp - ya + hw2;
        B.box('trim', cx - hw2 - 0.15, ya - 0.1, zO, cx + hw2 + 0.15, sp, zO + 0.06, tan, 0); half(cx, sp, hw2 + 0.15, zO, zO + 0.06, tan);
        plane(hw2 * 2, hh, cx, ya + hh / 2, zO + 0.08, signTex('', '', '', 160, 188, 5), true); }
      // roof: a balustrade of spiked balusters between square posts, all round
      /* v277: this was ONE solid slab over the whole roof, 0.55 m above the terrace (it hid the stairs and swallowed your feet): now only the rail-top ring round the edge, with the jump-down gap left open in the east side */
      for (const [x0, z0, x1, z1] of [[-hx - 0.34, -hz - 0.34, hx + 0.34, -hz + 0.1], [-hx - 0.34, hz - 0.1, hx + 0.34, hz + 0.34], [-hx - 0.34, -hz - 0.34, -hx + 0.1, hz + 0.34], [hx - 0.1, -hz - 0.34, hx + 0.34, -2.2], [hx - 0.1, 2.2, hx + 0.34, hz + 0.34]]) B.box('trim', bx + x0, capY, b.z + z0, bx + x1, capY + 0.1, b.z + z1, tan, 0);
      { const sp = new THREE.OctahedronGeometry(0.2); sp.scale(0.5, 2.1, 0.5); const geos = []; const posts = [];
        for (const [x0, z0, x1, z1, al] of [[-hx, -hz, hx, -hz, 1], [-hx, hz, hx, hz, 1], [-hx, -hz, -hx, hz, 0], [hx, -hz, hx, hz, 0]]) {
          if (!(al && z0 > 0)) {   /* v725: the BACK and both SIDE walls of Sada Ghar's roof (everything except the front): the spiked balusters, the posts and the high beam (they stood at eye height and blocked the sniper scope) are replaced by a low, WIDE cream board 1.0 m high (exactly on the solid parapet) with a wider coping and small wide blocks on top (0.28 m high, a gap between each): the scope looks over them. The front keeps its look. */
            const ox = !al && x0 > 0 ? -0.4 : -0.1, oz = al ? (z0 < 0 ? -0.1 : -0.4) : 0, bw = 0.5;   // board footprint: 0.3 m wall + 0.1 m overhang on the outside
            const segs2 = al ? [[x0, x1]] : x0 > 0 ? [[z0, -2.2], [2.2, z1]] : [[z0, z1]];   /* v735 FIX: these two were b.z - 2.2 / b.z + 2.2 (a WORLD z mixed into a z RELATIVE to the building): on Gojra the east side board ran 170 m north to the map edge (the long white line) and a second inverted board crossed back */
            for (const [a, c] of segs2) { const A = a - 0.1, C = c + 0.1;
              const bx0 = al ? bx + A : bx + x0 + ox, bx1 = al ? bx + C : bx + x0 + ox + 0.4, bz0 = al ? b.z + z0 + oz : b.z + A, bz1 = al ? b.z + z0 + oz + 0.4 : b.z + C;
              /* v795: the BANISTER look of the real roof (Haris's photo): a low concrete wall, a tan coping, thin cream balusters between square pillars and a thin top rail. Highest point 1.36 m like v725, and the balusters are thin and spaced (the scope looks over / between them). The solid parapet underneath (1.1 m) is unchanged. */
              B.box('trim', bx0, roofY, bz0, bx1, roofY + 0.7, bz1, '#b4ad9c', 0);   // the low concrete wall
              B.box('trim', bx0 - (al ? 0 : 0.08), roofY + 0.7, bz0 - (al ? 0.08 : 0), bx1 + (al ? 0 : 0.08), roofY + 0.78, bz1 + (al ? 0.08 : 0), tan, 0);   // the coping
              { const cx = (bx0 + bx1) / 2, cz = (bz0 + bz1) / 2, lo = al ? bx0 : bz0, hi = al ? bx1 : bz1, L0 = al ? bx + A : b.z + A, L1 = al ? bx + C : b.z + C;
                for (let u = L0 + 0.25; u < L1 - 0.1; u += 0.32) { const g = al ? new THREE.BoxGeometry(0.05, 0.52, 0.05) : new THREE.BoxGeometry(0.05, 0.52, 0.05); g.translate(al ? u : cx, roofY + 0.78 + 0.26, al ? cz : u); geos.push(g.toNonIndexed()); }
                for (let u = L0; u <= L1 + 0.01; u += 2.4) { B.box('trim', al ? u - 0.12 : cx - 0.14, roofY + 0.78, al ? cz - 0.14 : u - 0.12, al ? u + 0.12 : cx + 0.14, roofY + 1.36, al ? cz + 0.14 : u + 0.12, cream, 0); }   // the square pillars
                if (al) B.box('trim', L0, roofY + 1.26, cz - 0.04, L1, roofY + 1.32, cz + 0.04, cream, 0); else B.box('trim', cx - 0.04, roofY + 1.26, L0, cx + 0.04, roofY + 1.32, L1, cream, 0); } }
            continue; }
          const len = al ? x1 - x0 : z1 - z0, gap = (pz0) => !al && x0 > 0 && Math.abs(pz0 - b.z) < 2.3; for (let u = 0.3; u < len; u += 0.5) { const px = al ? bx + x0 + u : bx + x0, pz = al ? b.z + z0 : b.z + z0 + u; if (gap(pz)) continue; const g = sp.clone(); g.translate(px, capY + 0.1 + 0.42, pz); geos.push(g); }
          for (let u = 0; u <= len + 0.01; u += 2.4) { const px = al ? bx + x0 + u : bx + x0, pz = al ? b.z + z0 : b.z + z0 + u; if (gap(pz) && Math.abs(pz - b.z) < 2.0) continue; B.box('trim', px - 0.11, capY + 0.1, pz - 0.11, px + 0.11, capY + 0.86, pz + 0.11, cream, 0); }
          if (al) B.box('trim', bx + x0 - 0.1, capY + 0.86, b.z + z0 - 0.1, bx + x1 + 0.1, capY + 0.96, b.z + z0 + 0.1, cream, 0); else if (x0 > 0) { B.box('trim', bx + x0 - 0.1, capY + 0.86, b.z + z0 - 0.1, bx + x0 + 0.1, capY + 0.96, b.z - 2.2, cream, 0); B.box('trim', bx + x0 - 0.1, capY + 0.86, b.z + 2.2, bx + x0 + 0.1, capY + 0.96, b.z + z1 + 0.1, cream, 0); } else B.box('trim', bx + x0 - 0.1, capY + 0.86, b.z + z0 - 0.1, bx + x0 + 0.1, capY + 0.96, b.z + z1 + 0.1, cream, 0); }
        if (geos.length) B.add('trim', mergeGeometries(geos), cream, 0); }
      // the tall arched tower bay over the door: the white sign board, a ledge, and the niche with two tall blue windows
      { const bw = 1.9, spr = fy + 9.1, bzb = zO - 0.1, bzf = zO + 0.2, yb = fy + 3.7;
        { const sh = new THREE.Shape(); sh.moveTo(-bw, 0); sh.lineTo(bw, 0); sh.lineTo(bw, spr - yb); sh.absarc(0, spr - yb, bw, 0, Math.PI, false); sh.lineTo(-bw, 0); const eg = new THREE.ExtrudeGeometry(sh, { depth: bzf - bzb, bevelEnabled: false, curveSegments: 18 }); eg.translate(bx, yb, bzb); B.add('wall', eg, b.c, 0.02); }   /* v466: ONE closed arch-shaped slab (rectangle + round top) so the back and sides are round too, not a box with a flat top */
        for (const sx of [-1, 1]) B.box('trim', bx + sx * bw - (sx > 0 ? 0 : 0.18), yb, bzf - 0.05, bx + sx * bw + (sx > 0 ? 0.18 : 0), spr, bzf + 0.12, tan, 0); half(bx, spr, bw + 0.18, bzf - 0.05, bzf + 0.12, tan);
        B.box('trim', bx - bw - 0.3, fy + 6.0, bzf - 0.05, bx + bw + 0.3, fy + 6.16, bzf + 0.4, tan, 0);   // the ledge under the niche
        B.box('trim', bx - 1.45, fy + 6.45, bzf, bx + 1.45, spr, bzf + 0.04, dark, 0); half(bx, spr, 1.45, bzf, bzf + 0.04, dark);
        for (const sx of [-1, 1]) { const x0 = sx > 0 ? 0.32 : -1.28, x1 = sx > 0 ? 1.28 : -0.32; B.box('trim', bx + x0, fy + 6.65, bzf + 0.04, bx + x1, fy + 8.6, bzf + 0.07, '#46658f', 0); half(bx + (x0 + x1) / 2, fy + 8.6, 0.48, bzf + 0.04, bzf + 0.07, '#46658f'); B.box('trim', bx + (x0 + x1) / 2 - 0.02, fy + 6.65, bzf + 0.07, bx + (x0 + x1) / 2 + 0.02, fy + 9.05, bzf + 0.09, iron, 0); }
        B.box('trim', bx - 0.3, fy + 6.45, bzf + 0.04, bx + 0.3, spr + 0.9, bzf + 0.1, cream, 0); B.box('trim', bx - 0.18, fy + 7.4, bzf + 0.1, bx + 0.18, fy + 7.8, bzf + 0.13, '#3f5d46', 0);
        B.box('trim', bx - 1.38, fy + 4.0, bzf, bx + 1.38, fy + 5.7, bzf + 0.05, tan, 0);
        plane(2.5, 1.55, bx, fy + 4.85, bzf + 0.07, signTex('ساڈا گھر', '', '', 400, 248, 3)); }
      // shop shutters + boards on the ground floor, under a brown awning
      B.box('trim', bx - hx - 0.1, fy + 3.12, zO, bx + hx + 0.1, fy + 3.26, zO + 0.95, '#8a6347', 0); B.box('trim', bx - hx - 0.1, fy + 3.02, zO + 0.9, bx + hx + 0.1, fy + 3.26, zO + 0.95, '#6d4c35', 0);
      for (const sx of [-1, 1]) {   /* v268: the CIVIC DA GARAGE shutter now sits on its own garage to the right of the brother's home */
        plane(1.7, 0.95, bx + sx * 3.05, fy + 2.0, zO + 0.04, signTex('', sx > 0 ? '#e8c040' : '#f4f0e2', '#1d1d1d', 170, 96, 2));
        B.box('trim', bx + sx * 3.05 - 0.9, fy + 1.48, zO, bx + sx * 3.05 + 0.9, fy + 2.52, zO + 0.03, tan, 0); }
      B.box('trim', bx + 6.4, fy + fh + 2.0, zf, bx + 7.5, fy + fh + 2.55, zf + 0.45, '#ecebe7', 0.01); B.box('trim', bx + 6.5, fy + fh + 2.1, zf + 0.44, bx + 7.4, fy + fh + 2.14, zf + 0.46, '#8a8a8a', 0); B.box('trim', bx + 6.5, fy + fh + 2.3, zf + 0.44, bx + 7.4, fy + fh + 2.34, zf + 0.46, '#8a8a8a', 0);
      for (const yy of [fy + fh - 1.3, fy + fh - 1.55, fy + fh + 1.6]) B.box('trim', bx - hx, yy, zf + 0.34, bx + hx, yy + 0.025, zf + 0.37, '#17171a', 0);
      /* v795: THE WATER-TANK HOUSE of the real roof (Haris's photo), on the SAME spot as the old tank (b.tank): a grey concrete room with a door on the south face, a thin slab over it, then the cream tank house with a low brown gable roof. Inside the room: a gas geyser + a red gas cylinder. The collision boxes are in combat.js (same numbers). */
      { const tk = b.tank || { x: 11.6, z: -8.3 }, X0 = b.x + tk.x - 1.4, X1 = b.x + hx - 0.3, Z0 = b.z - hz + 0.3, Z1 = b.z + tk.z + 1.4, R = roofY, w = 0.2, d0 = X0 + 0.5, d1 = X0 + 1.5, gr = '#858279', gr2 = '#a3a099', cr5 = '#ecdcb6', ro = '#b5683a', dk = '#1a1814', tan5 = '#b88f66';
        B.box('trim', X0, R, Z0, X0 + w, R + 2.5, Z1, gr, 0); B.box('trim', X0, R, Z0, X1, R + 2.5, Z0 + w, gr, 0); B.box('trim', X1 - w, R, Z0, X1, R + 2.5, Z1, gr, 0);   // west, north and east walls of the room
        B.box('trim', X0, R, Z1 - w, d0, R + 2.5, Z1, gr, 0); B.box('trim', d1, R, Z1 - w, X1, R + 2.5, Z1, gr, 0); B.box('trim', d0, R + 2.1, Z1 - w, d1, R + 2.5, Z1, gr, 0);   // the south wall with the door opening and its lintel
        B.box('trim', d0 - 0.06, R, Z1 - w - 0.02, d0, R + 2.14, Z1 + 0.04, tan5, 0); B.box('trim', d1, R, Z1 - w - 0.02, d1 + 0.06, R + 2.14, Z1 + 0.04, tan5, 0); B.box('trim', d0 - 0.06, R + 2.08, Z1 - w - 0.02, d1 + 0.06, R + 2.16, Z1 + 0.04, tan5, 0);   // the door frame
        B.box('trim', X0 - 0.1, R + 2.5, Z0, X1, R + 2.7, Z1 + 0.1, gr2, 0);   // the slab (a little proud of the front and the west side)
        for (const [dx, dz] of [[0, 0], [0.22, 0.22], [-0.22, 0.22], [0.22, -0.22], [-0.22, -0.22]]) B.box('trim', X1 - 1.0 + dx - 0.035, R + 1.3 + dz - 0.035, Z1, X1 - 1.0 + dx + 0.035, R + 1.3 + dz + 0.035, Z1 + 0.02, dk, 0);   // the five vent holes of the photo
        // inside: the geyser on the west wall, its flue, the gas cylinder + hose
        { const cyl = (r, h, x, y, z, col) => { const g = new THREE.CylinderGeometry(r, r, h, 14); g.translate(x, y + h / 2, z); B.add('trim', g, col, 0); };
          cyl(0.19, 0.78, X0 + w + 0.24, R + 1.15, Z0 + 0.8, '#e9e9e4'); cyl(0.2, 0.06, X0 + w + 0.24, R + 1.15, Z0 + 0.8, '#777'); cyl(0.2, 0.05, X0 + w + 0.24, R + 1.88, Z0 + 0.8, '#777'); cyl(0.05, 0.62, X0 + w + 0.24, R + 1.93, Z0 + 0.8, '#6a6a6a');
          B.box('trim', X0 + w + 0.2, R + 1.45, Z0 + 0.8 + 0.18, X0 + w + 0.28, R + 1.55, Z0 + 0.8 + 0.22, '#d8362a', 0);   // the red control knob
          cyl(0.17, 0.58, X0 + w + 0.3, R, Z0 + 1.55, '#c0392b'); cyl(0.07, 0.07, X0 + w + 0.3, R + 0.58, Z0 + 1.55, '#2b2b2b');
          B.box('trim', X0 + w + 0.28, R + 0.62, Z0 + 0.98, X0 + w + 0.32, R + 0.66, Z0 + 1.55, '#e0842b', 0); B.box('trim', X0 + w + 0.28, R + 0.62, Z0 + 0.98, X0 + w + 0.32, R + 1.15, Z0 + 1.02, '#e0842b', 0); }   // the hose
        // the cream tank house on top, with bands, a dark vent window and the low gable roof (ridge along x)
        const yE = R + 4.2, yR = yE + 0.6, zm = (Z0 + Z1) / 2, xe = X1 + 0.0;
        B.box('trim', X0 - 0.05, R + 2.7, Z0, xe, yE, Z1 + 0.05, cr5, 0); B.box('trim', X0 - 0.12, R + 2.7, Z0, xe, R + 2.82, Z1 + 0.12, tan5, 0); B.box('trim', X0 - 0.12, yE - 0.14, Z0, xe, yE, Z1 + 0.12, tan5, 0);
        B.box('trim', X0 - 0.07, R + 3.3, zm - 0.4, X0 - 0.05, R + 3.95, zm + 0.4, dk, 0); B.box('trim', X0 + 0.6, R + 3.3, Z1 + 0.05, X0 + 1.4, R + 3.9, Z1 + 0.07, dk, 0);
        const sl = (za, zb, yLo, yHi) => { const dy = yHi - yLo, dz = zb - za, g = new THREE.BoxGeometry(X1 - X0 + 0.45, 0.14, Math.hypot(dy, dz)); g.rotateX(-Math.atan2(dy, dz)); g.translate((X0 - 0.2 + X1) / 2, (yLo + yHi) / 2, (za + zb) / 2); B.add('roof', g, ro, 0.04); };
        sl(Z0 - 0.3, zm, yE - 0.08, yR); sl(Z1 + 0.35, zm, yE - 0.08, yR);
        for (const gx of [X0 - 0.05, X1 - 0.14]) { const sh = new THREE.Shape(); sh.moveTo(-Z0, yE); sh.lineTo(-(Z1 + 0.05), yE); sh.lineTo(-zm, yR); sh.closePath(); const eg = new THREE.ExtrudeGeometry(sh, { depth: 0.14, bevelEnabled: false }); eg.rotateY(Math.PI / 2); eg.translate(gx, 0, 0); B.add('trim', eg, cr5, 0); } }
      /* v463: ROOF like the real Sada Ghar roof (Haris's video): an ARCHED PORCH (cream arches on square pillars under a sloping roof) along the west edge, Only the roof changes: the front, the stairs, the tank, the loot spots and the jump-down gap are untouched. */
      { const rY = roofY, wx = b.x - hx + 0.35, cream3 = '#ead9b4', cream4 = '#e2cfa6', slope = (xa, xb, za, zb, yHi, yLo, col) => { const a = Math.atan2(yHi - yLo, xb - xa), L = Math.hypot(xb - xa, yHi - yLo), g = new THREE.BoxGeometry(L, 0.2, zb - za); g.rotateZ(a); g.translate((xa + xb) / 2, (yHi + yLo) / 2, (za + zb) / 2); B.add('roof', g, col, 0.04); };
        // -- the porch: 4 arched bays, depth 3.0 m, open towards the roof terrace (east)
        const pz0 = b.z - 1.5, bays = 4, bw2 = 2.5, p2 = 0.45, dep = 3.0, Hh = 3.4, sy = 1.9, r2 = (bw2 - p2) / 2, xl = wx + dep;
        const shp = new THREE.Shape(); shp.moveTo(0, 0); shp.lineTo(p2 / 2, 0); shp.lineTo(p2 / 2, sy); shp.absarc(bw2 / 2, sy, r2, Math.PI, 0, true); shp.lineTo(bw2 - p2 / 2, 0); shp.lineTo(bw2, 0); shp.lineTo(bw2, Hh); shp.lineTo(0, Hh); shp.closePath();
        const eg = new THREE.ExtrudeGeometry(shp, { depth: 0.4, bevelEnabled: false, curveSegments: 10 });
        for (let i = 0; i < bays; i++) { const g = eg.clone(); g.rotateY(-Math.PI / 2); g.translate(xl + 0.2 - 0.0, rY, pz0 + i * bw2); B.add('trim', g, cream3, 0); }
        B.box('trim', xl - 0.2, rY + Hh, pz0, xl + 0.28, rY + Hh + 0.16, pz0 + bays * bw2, cream4, 0);   // the beam over the arches
        B.box('wall', wx, rY, pz0, wx + 0.35, rY + 3.0, pz0 + bays * bw2, '#a8b890', 0.02);   // the back wall (green, like the inside in the video)
        for (const zz of [pz0 - 0.15, pz0 + bays * bw2 - 0.15]) B.box('wall', wx, rY, zz, xl + 0.2, rY + 3.0, zz + 0.3, cream3, 0.02);   // the two end walls
        slope(wx - 0.1, xl + 0.7, pz0 - 0.3, pz0 + bays * bw2 + 0.3, rY + Hh + 0.3, rY + 3.0, '#b79a72');   // the sloping roof, higher at the open side
      }
      // v247: no second roof over the tank any more; the stair hole gets a bright yellow rim (you can see where the stairs go down) and the jump-down gap in the east railing a yellow edge line
      if (b.roofHole) { const H = b.roofHole, y0 = roofY + 0.02, y1 = roofY + 0.06, w = 0.14; for (const [a, c, d, e] of [[H.x0 - w, H.z0 - w, H.x1 + w, H.z0], [H.x0 - w, H.z1, H.x1 + w, H.z1 + w], [H.x0 - w, H.z0, H.x0, H.z1], [H.x1, H.z0, H.x1 + w, H.z1]]) B.box('trim', b.x + a, y0, b.z + c, b.x + d, y1, b.z + e, '#ffd23f', 0);
        /* v264: the way DOWN must be easy to find from the roof: yellow posts with a bar over the stair opening and two big STAIRS DOWN markings on the roof (you read them from the south and from the east) */
        for (const px of [H.x0 - 0.05, H.x1 + 0.05]) B.box('trim', b.x + px - 0.07, roofY, b.z + H.z1 + 0.05, b.x + px + 0.07, roofY + 1.5, b.z + H.z1 + 0.19, '#ffd23f', 0); B.box('trim', b.x + H.x0 - 0.07, roofY + 1.4, b.z + H.z1 + 0.05, b.x + H.x1 + 0.07, roofY + 1.52, b.z + H.z1 + 0.19, '#ffd23f', 0);
        const tcx = b.x + (H.x0 + H.x1) / 2, sgA = plane(5.0, 1.15, tcx, roofY + 0.07, b.z + H.z1 + 1.2, signTex('\u25BC STAIRS DOWN \u25BC', '#f2b705', '#17171a', 640, 148, 1)); sgA.rotation.x = -Math.PI / 2;
        const sgB = plane(4.4, 1.15, b.x + H.x1 + 2.4, roofY + 0.07, b.z + (H.z0 + H.z1) / 2, signTex('\u25C0 STAIRS DOWN', '#f2b705', '#17171a', 560, 148, 1)); sgB.rotation.x = -Math.PI / 2; }
      B.box('trim', b.x + hx - 0.5, roofY + 0.02, b.z - 2.2, b.x + hx - 0.36, roofY + 0.06, b.z + 2.2, '#ffd23f', 0);
    }
    if (b.kind === 'clinic') {   /* v268: Pakistani electric meter box beside the new stair door, with wires */
      const mx = b.x + 11.6, my = b.fy + 1.55, mz = b.z + b.d / 2 + 0.2;
      B.box('metal', mx - 0.3, my - 0.4, mz - 0.04, mx + 0.3, my + 0.4, mz + 0.2, '#8a8d92', 0); B.box('trim', mx - 0.22, my - 0.08, mz + 0.2, mx + 0.22, my + 0.3, mz + 0.24, '#e8e6df', 0); B.box('trim', mx - 0.12, my + 0.05, mz + 0.24, mx + 0.12, my + 0.22, mz + 0.26, '#2a2a2a', 0);
      B.box('trim', mx - 0.2, my - 0.34, mz + 0.2, mx + 0.2, my - 0.2, mz + 0.24, '#c33', 0);
      for (const [wx, top] of [[-0.12, 2.1], [0, 2.2], [0.12, 2.3]]) { B.box('trim', mx + wx - 0.012, my + 0.4, mz + 0.05, mx + wx + 0.012, my + 0.4 + top, mz + 0.08, '#101010', 0); }
      B.box('trim', mx - 0.012, my - 0.8, mz + 0.05, mx + 0.012, my - 0.4, mz + 0.08, '#101010', 0);
      for (const yy of [2.5, 2.6, 2.7]) { B.box('trim', mx - 0.12, my + yy, mz + 0.04, mx + 4.5, my + yy + 0.03, mz + 0.07, '#101010', 0); }   /* v351: the wires run along the eave (above every door and window), not across the door view */ for (const ix of [0.9, 2.7, 4.4]) B.box('trim', mx + ix, my + 2.45, mz + 0.0, mx + ix + 0.08, my + 2.8, mz + 0.1, '#6b6b70', 0);   // insulator clips holding them to the wall   // the wires run on to the next house
    }
    if (b.home) {   /* v269: the brother's home = an exact copy of Haris's photo: brown walls, cream pilasters, a decorative arched gate on the left + the open garage, a long balcony with a white lattice railing, a corrugated awning over it, two arched windows, an AC unit, a lattice parapet on the roof with raised brown end blocks, wires */
      const zf2 = b.z + b.d / 2, bx2 = b.x, w2 = b.w / 2, cream2 = '#e9d9b8', tan2 = '#c9a070', rail = '#f4ecdd', dk = '#161412', top = fy + b.fh * 2 + 0.3;
      const lat = (() => { if (!b._lat) { const c = document.createElement('canvas'); c.width = 256; c.height = 128; const g = c.getContext('2d'); g.clearRect(0, 0, 256, 128); g.strokeStyle = '#fff'; g.fillStyle = '#fff'; g.lineWidth = 7;
          g.fillRect(0, 0, 256, 10); g.fillRect(0, 118, 256, 10); g.fillRect(0, 54, 256, 6);
          for (let k = 0; k < 4; k++) { const cx = 32 + k * 64; g.beginPath(); g.moveTo(cx, 16); g.lineTo(cx + 26, 64); g.lineTo(cx, 112); g.lineTo(cx - 26, 64); g.closePath(); g.stroke(); g.beginPath(); g.arc(cx, 64, 7, 0, 7); g.fill(); }
          for (let k = 0; k <= 4; k++) g.fillRect(k * 64 - 3, 0, 6, 128);
          const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; b._lat = t; } return b._lat; })();
      const latPlane = (len, h, x, y, z, ry) => { const t = lat.clone(); t.needsUpdate = true; t.wrapS = THREE.RepeatWrapping; t.repeat.set(Math.max(1, Math.round(len / 1.6)), 1); const m = new THREE.Mesh(new THREE.PlaneGeometry(len, h), new THREE.MeshBasicMaterial({ map: t, transparent: true, alphaTest: 0.5, side: THREE.DoubleSide, color: rail })); m.position.set(x, y, z); m.rotation.y = ry; group.add(m); return m; };
      // pilasters up both sides + the cream beam under the balcony
      for (const sx of [-1, 1]) B.box('trim', bx2 + sx * (w2 - 0.3) - 0.3, fy, zf2 - 0.02, bx2 + sx * (w2 - 0.3) + 0.3, fy + b.fh * 2 + 0.3, zf2 + 0.2, tan2, 0);
      B.box('trim', bx2 - w2, fy + b.fh - 0.12, zf2 - 0.02, bx2 + w2, fy + b.fh + 0.1, zf2 + 0.3, cream2, 0); B.box('trim', bx2 - w2, fy + b.fh - 0.3, zf2 - 0.02, bx2 + w2, fy + b.fh - 0.12, zf2 + 0.18, tan2, 0);
      // ground floor: the carved arched gate on the left (a tan panel with a dark arch), the open garage (door opening is solid-free) with a dark inside
      { const gx = bx2 - 2.65, gw = 1.6; B.box('trim', gx - gw - 0.15, fy, zf2 - 0.02, gx + gw + 0.15, fy + 2.7, zf2 + 0.12, tan2, 0);
        const g = new THREE.CylinderGeometry(gw - 0.2, gw - 0.2, 0.06, 16, 1, false, Math.PI / 2, Math.PI); g.rotateX(Math.PI / 2); g.translate(gx, fy + 1.55, zf2 + 0.15); B.add('trim', g, '#8a5a38', 0);
        B.box('trim', gx - gw + 0.2, fy + 0.15, zf2 + 0.12, gx + gw - 0.2, fy + 1.55, zf2 + 0.15, '#8a5a38', 0); B.box('trim', gx - 0.9, fy + 0.3, zf2 + 0.15, gx + 0.9, fy + 1.5, zf2 + 0.18, '#a9825a', 0); B.box('trim', gx - 0.04, fy + 0.3, zf2 + 0.18, gx + 0.04, fy + 1.5, zf2 + 0.2, dk, 0); }
      for (const sx of [-1, 1]) B.box('trim', bx2 + 1.4 + sx * 2.15 - 0.1, fy, zf2 - 0.02, bx2 + 1.4 + sx * 2.15 + 0.1, fy + 2.9, zf2 + 0.1, cream2, 0);
      B.box('trim', bx2 - 0.6, fy + 2.8, zf2 - 0.02, bx2 + 3.4, fy + 3.0, zf2 + 0.14, cream2, 0);   // lintel over the garage opening
      // the balcony: slab, a long white lattice railing round three sides
      const by = fy + b.fh + 0.18, bd = 1.3, bwid = w2 - 0.6; B.box('trim', bx2 - bwid, fy + b.fh, zf2, bx2 + bwid, by + 0.12, zf2 + bd, '#b9916a', 0);   /* v682: the slab is the solid one (0.3 m thick, top at the upstairs floor level) */
      { const dw = 1.2, dy = fy + b.fh + 0.3, dh = 2.5;   /* the door from the hall onto the balcony: a cream frame + lintel + a tan cornice, the doorway itself is open */
        for (const sx of [-1, 1]) B.box('trim', bx2 + sx * dw - (sx > 0 ? 0 : 0.2), dy, zf2 - 0.02, bx2 + sx * dw + (sx > 0 ? 0.2 : 0), dy + dh + 0.15, zf2 + 0.16, cream2, 0);
        B.box('trim', bx2 - dw - 0.24, dy + dh, zf2 - 0.02, bx2 + dw + 0.24, dy + dh + 0.18, zf2 + 0.18, cream2, 0); B.box('trim', bx2 - dw - 0.3, dy + dh + 0.18, zf2 - 0.02, bx2 + dw + 0.3, dy + dh + 0.3, zf2 + 0.24, tan2, 0);
        B.box('trim', bx2 - dw, dy - 0.01, zf2 - 0.02, bx2 + dw, dy + 0.02, zf2 + 0.2, '#8f6b47', 0); }
      latPlane(bwid * 2, 1.0, bx2, by + 0.62, zf2 + bd, 0); for (const sx of [-1, 1]) latPlane(bd, 1.0, bx2 + sx * bwid, by + 0.62, zf2 + bd / 2, Math.PI / 2);
      B.box('trim', bx2 - bwid - 0.05, by + 1.1, zf2 + bd - 0.05, bx2 + bwid + 0.05, by + 1.17, zf2 + bd + 0.05, rail, 0);
      // the corrugated awning over the middle of the balcony, sloping down and out, held by two brackets
      { const aw = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.07, 1.9), new THREE.MeshStandardMaterial({ color: '#b98f5e', roughness: 0.85 })); aw.position.set(bx2, by + 2.55, zf2 + 0.85); aw.rotation.x = 0.42; group.add(aw);
        for (let u = -2.5; u <= 2.5; u += 0.3) B.box('trim', bx2 + u - 0.02, by + 2.4, zf2 + 0.5, bx2 + u + 0.02, by + 2.74, zf2 + 1.6, '#8c6a42', 0);
        for (const sx of [-1, 1]) B.box('trim', bx2 + sx * 2.5 - 0.04, by + 2.1, zf2 + 0.0, bx2 + sx * 2.5 + 0.04, by + 2.65, zf2 + 0.06, dk, 0); }
      // arched surrounds over the two upper windows (cream arch + dark fanlight) like the villa's
      for (const o of b.openings) if (o.k === 'win' && o.s === 'S' && o.y0 > b.fh) { const ex = bx2 + o.c, y1 = fy + o.y1, hw = o.hw;
        for (const [r, th, col, dz] of [[hw + 0.2, 0.16, tan2, 0.14], [hw + 0.02, 0.2, dk, 0.16]]) { const g = new THREE.CylinderGeometry(r, r, th, 14, 1, false, Math.PI / 2, Math.PI); g.rotateX(Math.PI / 2); g.translate(ex, y1, zf2 + dz); B.add('trim', g, col, 0); }
        B.box('trim', ex - hw - 0.22, fy + o.y0 - 0.12, zf2, ex + hw + 0.22, fy + o.y0, zf2 + 0.22, cream2, 0); }
      // an AC unit on the left of the upper wall, wires
      B.box('metal', bx2 - w2 + 0.45, fy + b.fh + 1.55, zf2, bx2 - w2 + 1.5, fy + b.fh + 2.05, zf2 + 0.45, '#e9ecef', 0); B.box('trim', bx2 - w2 + 0.55, fy + b.fh + 1.65, zf2 + 0.45, bx2 - w2 + 1.4, fy + b.fh + 1.72, zf2 + 0.47, '#9aa0a6', 0);
      B.box('trim', bx2 - w2 - 4, fy + b.fh + 2.6, zf2 + 0.02, bx2 + w2, fy + b.fh + 2.63, zf2 + 0.05, dk, 0); B.box('trim', bx2 - w2 - 4, fy + b.fh + 2.3, zf2 + 0.02, bx2 + w2, fy + b.fh + 2.33, zf2 + 0.05, dk, 0);
      // v682: the big upstairs hall: two rugs (the lounge and the dining end), a darker skirting along the walls
      { const fT = fy + b.fh + 0.3, rug = (x0, z0, x1, z1, c1, c2) => { B.box('trim', bx2 + x0 - 0.12, fT, b.z + z0 - 0.12, bx2 + x1 + 0.12, fT + 0.012, b.z + z1 + 0.12, c2, 0); B.box('trim', bx2 + x0, fT, b.z + z0, bx2 + x1, fT + 0.02, b.z + z1, c1, 0); };
        rug(-0.1, -7.0, 3.9, -2.2, '#7b1e2b', '#d9b36a'); rug(-3.8, 2.9, -0.35, 6.3, '#1f4e79', '#c9a24a'); }
      // the roof: a cream coping, brown raised end blocks and the white lattice parapet between them, round three sides
      { const X0 = bx2 - w2 - 0.12, X1 = bx2 + w2 + 0.12, Z0 = b.z - b.d / 2 - 0.12, Z1 = zf2 + 0.12, cw = 0.5;   /* v341: the coping is a RING round the edge: it was ONE slab over the whole roof and covered the stair opening (a white lid over the stairs) */
        B.box('trim', X0, top - 0.2, Z0, X1, top, Z0 + cw, cream2, 0); B.box('trim', X0, top - 0.2, Z1 - cw, X1, top, Z1, cream2, 0); B.box('trim', X0, top - 0.2, Z0 + cw, X0 + cw, top, Z1 - cw, cream2, 0); B.box('trim', X1 - cw, top - 0.2, Z0 + cw, X1, top, Z1 - cw, cream2, 0); }
      for (const sx of [-1, 1]) { B.box('wall', bx2 + sx * (w2 - 0.7) - 0.7, top, zf2 - 1.2, bx2 + sx * (w2 - 0.7) + 0.7, top + 1.5, zf2 + 0.1, b.c, 0.02); B.box('trim', bx2 + sx * (w2 - 0.7) - 0.8, top + 1.5, zf2 - 1.3, bx2 + sx * (w2 - 0.7) + 0.8, top + 1.65, zf2 + 0.2, cream2, 0); }
      latPlane((w2 - 1.4) * 2, 1.0, bx2, top + 0.5, zf2 - 0.05, 0); for (const sx of [-1, 1]) { latPlane(b.d - 2, 1.0, bx2 + sx * w2, top + 0.5, b.z, Math.PI / 2); } latPlane(w2 * 2, 1.0, bx2, top + 0.5, b.z - b.d / 2, 0);
    }
    if (b.civic) {   /* v269: CIVIC DA GARAGE: the rolling shutter now runs from the floor to the top of the doorway; above it a cream upper storey with two aluminium-framed glass windows (a room) */
      const zc = b.z + b.d / 2 + 0.05, hh = 2.8, zf3 = b.z + b.d / 2, w3 = b.w / 2, cream3 = '#e2d3b2';
      const m1 = new THREE.Mesh(new THREE.PlaneGeometry(3.3, hh), new THREE.MeshBasicMaterial({ map: signTex('', '', '', 160, 170, 4) })); m1.position.set(b.x, fy + hh / 2, zc + 0.04); group.add(m1);
      const m2 = new THREE.Mesh(new THREE.PlaneGeometry(2.9, 1.05), new THREE.MeshBasicMaterial({ map: signTex('سوک دا گیراج', '', '', 320, 116, 3) })); m2.position.set(b.x, fy + 1.45, zc + 0.07); group.add(m2);
      B.box('trim', b.x - 1.8, fy, zf3 - 0.02, b.x - 1.65, fy + 3.15, zf3 + 0.1, '#9a9488', 0); B.box('trim', b.x + 1.65, fy, zf3 - 0.02, b.x + 1.8, fy + 3.15, zf3 + 0.1, '#9a9488', 0); B.box('trim', b.x - 1.8, fy + 3.1, zf3 - 0.02, b.x + 1.8, fy + 3.25, zf3 + 0.12, '#9a9488', 0);   // the frame round the shutter
      const y0 = fy + b.fh, y1 = y0 + 3.0; B.box('wall', b.x - w3 - 0.05, y0, b.z - b.d / 2 - 0.05, b.x + w3 + 0.05, y1, zf3 + 0.05, '#d8c7a2', 0.02);   // the room above (looks only)
      B.box('trim', b.x - w3 - 0.15, y0 - 0.05, b.z - b.d / 2 - 0.15, b.x + w3 + 0.15, y0 + 0.12, zf3 + 0.15, cream3, 0); B.box('trim', b.x - w3 - 0.12, y1, b.z - b.d / 2 - 0.12, b.x + w3 + 0.12, y1 + 0.18, zf3 + 0.12, cream3, 0);
      for (const sx of [-1, 1]) {   // an aluminium window: silver frame, a sill, glass with a sky reflection, a centre mullion and a sliding sash line
        const wx = b.x + sx * 1.45, ww = 1.9, wy0 = y0 + 0.6, wy1 = y0 + 2.4, fz = zf3 + 0.08, al = '#aeb4ba';
        B.box('trim', wx - ww / 2 - 0.07, wy0 - 0.07, fz - 0.03, wx + ww / 2 + 0.07, wy1 + 0.07, fz + 0.06, al, 0);
        const gl = new THREE.Mesh(new THREE.PlaneGeometry(ww, wy1 - wy0), new THREE.MeshStandardMaterial({ color: '#9fc6dc', roughness: 0.08, metalness: 0.7, transparent: true, opacity: 0.72 })); gl.position.set(wx, (wy0 + wy1) / 2, fz + 0.065); group.add(gl);
        B.box('trim', wx - 0.03, wy0, fz + 0.06, wx + 0.03, wy1, fz + 0.1, al, 0); B.box('trim', wx - ww / 2, (wy0 + wy1) / 2 - 0.03, fz + 0.06, wx + ww / 2, (wy0 + wy1) / 2 + 0.03, fz + 0.1, al, 0);
        B.box('trim', wx - ww / 2 - 0.15, wy0 - 0.15, fz, wx + ww / 2 + 0.15, wy0 - 0.07, fz + 0.2, cream3, 0); }
      b.shM = [m1, m2]; b.shFy = fy; b.shH = hh; }
    if (b.kind === 'house' || b.kind === 'cabin') B.box('conc', b.x + (along ? hx * 0.4 : 0), fy + tri + 0.3, b.z + (along ? 0 : hz * 0.4) + 0.5, b.x + (along ? hx * 0.4 : 0) + 0.7, fy + tri + 2.3 + Math.min(b.w, b.d) * 0.2, b.z + (along ? 0 : hz * 0.4) + 1.2, '#8a5a48', 0.05);   // a chimney
    if (b.kind === 'church') { const sx = b.x, sz = b.z + (b.front === 'S' ? hz - 2.4 : -hz + 2.4); B.box('wall', sx - 2.4, fy + tri, sz - 2.4, sx + 2.4, fy + tri + 7, sz + 2.4, b.c, 0.02); roofTri(sx - 2.4, sz - 2.4, sx + 2.4, sz + 2.4, fy + tri + 7, 4, true, '#5d5f66', 0.3); B.box('trim', sx - 0.1, fy + tri + 11, sz - 0.1, sx + 0.1, fy + tri + 13, sz + 0.1, '#ddd', 0); B.box('trim', sx - 0.6, fy + tri + 12.2, sz - 0.07, sx + 0.6, fy + tri + 12.4, sz + 0.07, '#ddd', 0); }
    if (b.kind === 'hangar' || b.kind === 'warehouse') { B.box('trim', b.x - hx, fy + 0.0, b.z + (b.front === 'S' ? hz : -hz) - 0.05, b.x + hx, fy + 0.5, b.z + (b.front === 'S' ? hz : -hz) + 0.05, '#555', 0); }
  }
  // props: furniture, containers, sandbags, crates, barrels, silo, tanks, windmill, towers
  const mp = { bed: (p) => { B.box('wood', p.x - p.w / 2, p.y + 0.2, p.z - p.d / 2, p.x + p.w / 2, p.y + 0.35, p.z + p.d / 2, '#7a5636', 0.04); B.box('trim', p.x - p.w / 2 + 0.05, p.y + 0.35, p.z - p.d / 2 + 0.05, p.x + p.w / 2 - 0.05, p.y + 0.55, p.z + p.d / 2 - 0.05, ['#a9b6c8', '#c8a9a9', '#a9c8b0', '#7f9a7a'][Math.floor(R() * 4)], 0.05); B.box('trim', p.x - p.w / 2 + 0.05, p.y + 0.55, p.z - p.d / 2 + 0.05, p.x - p.w / 2 + 0.45, p.y + 0.65, p.z + p.d / 2 - 0.05, '#f0f0f0', 0); },
    table: (p) => { B.box('wood', p.x - p.w / 2, p.y + 0.7, p.z - p.d / 2, p.x + p.w / 2, p.y + 0.76, p.z + p.d / 2, '#a37a4c', 0.03); for (const sx of [-1, 1]) for (const sz of [-1, 1]) B.box('wood', p.x + sx * (p.w / 2 - 0.08) - 0.04, p.y, p.z + sz * (p.d / 2 - 0.08) - 0.04, p.x + sx * (p.w / 2 - 0.08) + 0.04, p.y + 0.7, p.z + sz * (p.d / 2 - 0.08) + 0.04, '#7a5636', 0); },
    chair: (p) => { B.box('wood', p.x - 0.22, p.y + 0.42, p.z - 0.22, p.x + 0.22, p.y + 0.47, p.z + 0.22, '#7a5636', 0.03); B.box('wood', p.x - 0.22, p.y + 0.47, p.z - 0.22, p.x + 0.22, p.y + 0.95, p.z - 0.18, '#7a5636', 0.03); for (const sx of [-1, 1]) for (const sz of [-1, 1]) B.box('wood', p.x + sx * 0.18 - 0.02, p.y, p.z + sz * 0.18 - 0.02, p.x + sx * 0.18 + 0.02, p.y + 0.42, p.z + sz * 0.18 + 0.02, '#6a4a30', 0); },
    wardrobe: (p) => { B.box('wood', p.x - p.w / 2, p.y, p.z - p.d / 2, p.x + p.w / 2, p.y + p.h, p.z + p.d / 2, '#6a4a30', 0.05); B.box('trim', p.x - 0.03, p.y + 0.1, p.z + p.d / 2, p.x + 0.03, p.y + p.h - 0.1, p.z + p.d / 2 + 0.02, '#2a1c10', 0); },
    shelf: (p) => { B.box('wood', p.x - p.w / 2, p.y, p.z - p.d / 2, p.x + p.w / 2, p.y + p.h, p.z + p.d / 2, '#7a5638', 0.04); for (let i = 1; i < 4; i++) B.box('trim', p.x - p.w / 2 + 0.04, p.y + p.h * i / 4, p.z - p.d / 2 - 0.01, p.x + p.w / 2 - 0.04, p.y + p.h * i / 4 + 0.04, p.z + p.d / 2 + 0.01, '#c9c0a8', 0.1); },
  };
  const generic = (p) => {
    if (p.k === 'crate' && place('crate', p.x, p.y - 0.05, p.z, p.w, p.h, p.d, ((p.x * 31 + p.z * 17) % 1) * 0.6)) return;
    if (p.k === 'barrel' && place('barrel', p.x, p.y, p.z, 0.7, 0.95, 0.7, (p.x * 13) % 6, false)) return;
    if (p.k === 'sandbag') { const long = Math.max(p.w, p.d), thin = Math.min(p.w, p.d), alongX = p.w >= p.d; if (place('sandwall', p.x, p.y - 0.05, p.z, long, p.h, Math.max(thin, 0.55), alongX ? 0 : Math.PI / 2)) return; }
    const mat = p.k === 'container' ? 'metal' : p.k === 'pallet' || p.k === 'crate' || p.k === 'bale' || p.k === 'stall' || p.k === 'bench' || p.k === 'desk' || p.k === 'counter' ? 'wood' : p.k === 'rack' || p.k === 'barrel' ? 'metal' : p.k === 'barrier' || p.k === 'ruin' ? 'wall' : 'trim';
    B.box(mat, p.x - p.w / 2, p.y - (p.k === 'container' || p.k === 'crate' || p.k === 'sandbag' || p.k === 'ruin' || p.k === 'barrel' || p.k === 'barrier' ? 0.4 : 0), p.z - p.d / 2, p.x + p.w / 2, p.y + p.h, p.z + p.d / 2, p.c, 0.06);
    /* v342: the rebar sticks on broken walls are gone (they looked like rods fixed in the wall) */
    if (p.k === 'crate') { B.box('trim', p.x - p.w / 2 - 0.02, p.y + p.h * 0.45, p.z - p.d / 2 - 0.02, p.x + p.w / 2 + 0.02, p.y + p.h * 0.55, p.z + p.d / 2 + 0.02, '#6a4a28', 0); }
    if (p.k === 'container') { for (let i = -2; i <= 2; i++) { if (p.w > p.d) B.box('trim', p.x + i * 1.2 - 0.05, p.y, p.z - p.d / 2 - 0.05, p.x + i * 1.2 + 0.05, p.y + p.h, p.z + p.d / 2 + 0.05, p.c, 0.1); else B.box('trim', p.x - p.w / 2 - 0.05, p.y, p.z + i * 1.2 - 0.05, p.x + p.w / 2 + 0.05, p.y + p.h, p.z + i * 1.2 + 0.05, p.c, 0.1); } }
    if (p.k === 'bale') { B.box('trim', p.x - p.w / 2 - 0.02, p.y + 0.4, p.z - p.d / 2 - 0.02, p.x + p.w / 2 + 0.02, p.y + 0.46, p.z + p.d / 2 + 0.02, '#8a6a30', 0); }
  };
  const round = (p) => {
    const cyl = (r0, r1, h, seg, y, col, mat = 'metal') => { const g = new THREE.CylinderGeometry(r0, r1, h, seg); g.translate(p.x, p.y + y + h / 2, p.z); B.add(mat, g, col, 0.03); };
    if (p.t === 'silo') { cyl(p.r, p.r, p.h, 14, 0, '#b9bec4'); cyl(p.r + 0.15, p.r + 0.15, 0.3, 14, p.h - 0.3, '#9ea4ab'); }   /* v582: FLAT roof (the dome is gone): a flat slab, its top exactly at the solid box top */
    else if (p.t === 'tank') { cyl(p.r, p.r, p.h, 16, 0, '#d6d8db'); for (const yy of [2, 5.5]) cyl(p.r + 0.06, p.r + 0.06, 0.18, 16, yy, '#9a4a3a'); }
    else if (p.t === 'chimney') { cyl(p.r, p.r * 1.45, p.h, 12, 0, '#9a6a5a', 'wall'); for (const yy of [8, 16, 22]) cyl(p.r * 1.1, p.r * 1.1, 0.8, 12, yy, '#ddd'); }
    else if (p.t === 'windmill') { cyl(p.r * 0.5, p.r, p.h, 8, 0, '#e8e0d0', 'wall'); const g = new THREE.ConeGeometry(p.r * 1.1, 2.4, 8); g.translate(p.x, p.y + p.h + 1.2, p.z); B.add('roof', g, '#6a4030', 0.02); }
  };
  /* v581: Haris's photo (the beanie picture, models/props/silo-pic.jpg) as a BIG poster curved round the silo and the three big tanks, facing the middle of the island */
  if (typeof document !== 'undefined') {
    const tx = new THREE.TextureLoader().load('models/props/silo-pic.webp'); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 4;
    const pm = new THREE.MeshLambertMaterial({ map: tx, transparent: true, alphaTest: 0.03, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });   /* v582: the person is cut out (no background tile) and lit like the wall it sits on */
    for (const p of L.props) { if (p.k !== 'round' || (p.t !== 'silo' && p.t !== 'tank')) continue;
      const ph = p.t === 'silo' ? 9.6 : 6.8, pw = ph * 0.639, arc = pw / (p.r + 0.05), y0 = p.y + (p.t === 'silo' ? 1.7 : 0.6);   // aspect of the photo 480 x 751
      const face = Math.atan2(-p.x, -p.z);   // the side that looks at the island centre (CylinderGeometry theta 0 = +z, growing towards +x)
      const g = new THREE.CylinderGeometry(p.r + 0.05, p.r + 0.05, ph, 24, 1, true, face - arc / 2, arc);   // open cylinder slice
      const m = new THREE.Mesh(g, pm); m.position.set(p.x, y0 + ph / 2, p.z); m.name = 'siloPhoto'; group.add(m); }
  }
  /* v672: the selfie photo was removed on Haris's request; only the rock photo stays (east + west). v670 GOJRA MAP-EDGE PHOTOS: Haris's two photos (background removed, white sticker edge) lie ON the mountain wall that closes the map, one on each side (N selfie, E rock, S selfie, W rock = each picture twice), 56 m tall so they can be seen from the other end of the town. Each is a small grid draped over the real ground (it follows the slope, 2.4 m above it), facing the middle of the map; one draw call per picture. */
  if (GOJRA && typeof document !== 'undefined') {
    const PICS = [['models/props/edge-rock3.webp', 1000 / 734, [[1, 0], [-1, 0]]], ['models/props/shield-edge.webp', 1000 / 1180, [[0, 1], [0, -1]], true, 64, 9]];   /* v740: the soldier-with-shield poster (IKRMA) on the north and south mountain wall; no fire arch */   /* v676: the photo now keeps the BOULDER he sits on (sky, mountains and trees are cut away), so he sits on the hill instead of floating */
    for (const [file, asp, sides, noFire, len = 48, ext = 0] of PICS) {
      const tx = new THREE.TextureLoader().load(av(file)); tx.colorSpace = SRGB; tx.anisotropy = q === 0 ? 2 : 4;
      const mat = new THREE.MeshBasicMaterial({ map: tx, color: '#ececec', fog: false, alphaTest: 0.4, side: THREE.DoubleSide, depthWrite: true, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
      const pos = [], uv = [], idx = [], NU = len > 48 ? 20 : 14, NV = len > 48 ? 28 : 20, LEN = len, WID = LEN * asp, heads = [];
      for (const [ox, oz] of sides) {
        const tx0 = -oz, tz0 = ox, R0 = H - 37 - ext, rs = [R0];   // tangent (the viewer's right), radial steps that make equal arc length
        let arc = 0, r = R0; const hAt = (rr, t) => cmbH(ox * rr + tx0 * t, oz * rr + tz0 * t);
        const arcAt = [0]; while (arc < LEN && r < H - 2.5) { const r2 = r + 0.5; arc += Math.hypot(0.5, hAt(r2, 0) - hAt(r, 0)); r = r2; arcAt.push(arc); }
        const nr = arcAt.length - 1, base = pos.length / 3;
        for (let j = 0; j <= NV; j++) { const want = arcAt[nr] * j / NV; let k = 0; while (k < nr - 1 && arcAt[k + 1] < want) k++; const fr = Math.min(nr, k + (arcAt[k + 1] === arcAt[k] ? 0 : (want - arcAt[k]) / (arcAt[k + 1] - arcAt[k]))), rr = R0 + fr * 0.5;   /* v674: k stops at nr-1 (a rounding error at the top row read arcAt[nr+1] = undefined: NaN vertices) */
          for (let i = 0; i <= NU; i++) { const t = (i / NU - 0.5) * WID; pos.push(ox * rr + tx0 * t, hAt(rr, t) + 0.9 + 1.5 * Math.min(1, j / 4), oz * rr + tz0 * t); uv.push(i / NU, j / NV); } }
        for (let j = 0; j < NV; j++) for (let i = 0; i < NU; i++) { const a0 = base + j * (NU + 1) + i, b0 = a0 + 1, c0 = a0 + NU + 1, d0 = c0 + 1; idx.push(a0, b0, d0, a0, d0, c0); }
        /* v691: where his head is on the wall (u 0.545, v 0.9 of the photo; bilinear between the grid vertices) = the centre of the big fire arch */
        { const fi = 0.545 * NU, fj = 0.9 * NV, i0 = Math.min(NU - 1, Math.floor(fi)), j0 = Math.min(NV - 1, Math.floor(fj)), fa = fi - i0, fb = fj - j0, hp = [0, 0, 0];
          for (const [di, dj, w] of [[0, 0, (1 - fa) * (1 - fb)], [1, 0, fa * (1 - fb)], [0, 1, (1 - fa) * fb], [1, 1, fa * fb]]) { const o3 = (base + (j0 + dj) * (NU + 1) + i0 + di) * 3; hp[0] += pos[o3] * w; hp[1] += pos[o3 + 1] * w; hp[2] += pos[o3 + 2] * w; }
          heads.push({ p: hp, ox, oz, tx: tx0, tz: tz0 }); }
      }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
      const m = new THREE.Mesh(g, mat); m.name = 'edgePhoto'; m.frustumCulled = false; m.renderOrder = 1; group.add(m);
      /* v691 THE BIG FIRE ARCH: a constant, roaring C-shaped fire (an arch that wraps over his head and opens downwards) in front of each photo. One flat quad per side, flames drawn by a small shader (flickering tongues that rise off the ring, white-yellow root, orange body, red tips), additive, no lights, no particles = one cheap draw call each */
      if (!noFire) { const HS = 28, fm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, side: THREE.DoubleSide, uniforms: { t: { value: 0 } },
          vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
          fragmentShader: [
            'varying vec2 vUv; uniform float t;',
            'float h1(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }',
            'float nz(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h1(i), h1(i + vec2(1.0, 0.0)), f.x), mix(h1(i + vec2(0.0, 1.0)), h1(i + vec2(1.0, 1.0)), f.x), f.y); }',
            'void main(){',
            '  vec2 p = (vUv - 0.5) * 2.0; float r = length(p); float a = atan(p.x, p.y);',            // a = 0 straight up, +- pi straight down
            '  float mask = 1.0 - smoothstep(1.35, 1.85, abs(a));',
            '  float R0 = 0.50;',
            '  float tong = 0.35 + 0.65 * nz(vec2(a * 5.5 + 3.0, t * 1.7));',
            '  tong *= 0.7 + 0.5 * nz(vec2(a * 13.0, t * 3.1 + 7.0));',
            '  float H = (0.12 + 0.36 * tong) * mask;',
            '  float d = r - R0;',
            '  float up = clamp(1.0 - d / max(H, 0.001), 0.0, 1.0);',
            '  float fl = nz(vec2(a * 11.0 + sin(t * 1.3) * 2.0, d * 9.0 - t * 4.2)) * 0.7 + nz(vec2(a * 23.0, d * 17.0 - t * 7.0)) * 0.3;',
            '  float k = up * up * (0.45 + 1.1 * fl);',
            '  k *= smoothstep(-0.10, 0.015, d) * mask;',                                              // sharp-ish inner rim next to the head, tapering to nothing outside
            '  k = clamp(k, 0.0, 1.3);',
            '  vec3 col = mix(vec3(0.85, 0.12, 0.02), vec3(1.0, 0.52, 0.05), smoothstep(0.1, 0.55, k));',
            '  col = mix(col, vec3(1.0, 0.93, 0.55), smoothstep(0.65, 1.1, k));',
            '  float al = smoothstep(0.03, 0.4, k);',
            '  gl_FragColor = vec4(col * al * 1.25, al);',
            '}'].join('\n') });
        for (const h of heads) {
          const mm = new THREE.Mesh(new THREE.PlaneGeometry(HS * 2, HS * 2), fm), bs = new THREE.Matrix4().makeBasis(new THREE.Vector3(h.tx, 0, h.tz), new THREE.Vector3(0, 1, 0), new THREE.Vector3(-h.ox, 0, -h.oz));
          mm.quaternion.setFromRotationMatrix(bs); mm.position.set(h.p[0] - h.ox * 1.6, h.p[1] + 2.5, h.p[2] - h.oz * 1.6); mm.name = 'edgeFire'; mm.frustumCulled = false; mm.renderOrder = 3;
          mm.onBeforeRender = () => { fm.uniforms.t.value = (typeof performance !== 'undefined' ? performance.now() : Date.now()) / 1000; }; group.add(mm); } }
    }
  }
  /* v644: the PUBG-style houses' furniture = real CC0 models (kit.glb) scaled into the same boxes the solids use; anything the kit could not provide falls back to the plain box furniture above */
  const KD = { Sofa_01: [1.57, 0.8, 0.65], painted_wooden_table: [2.41, 0.96, 1.14], painted_wooden_chair_01: [0.43, 0.96, 0.54], painted_wooden_cabinet: [1.19, 1.18, 0.62], painted_wooden_nightstand: [0.5, 0.62, 0.51], Television_01: [0.6, 0.46, 0.47], cardboard_box_01: [0.38, 0.34, 0.51], barrel_stove: [0.59, 0.85, 0.59], propane_tank: [0.34, 0.55, 0.34] };
  const kb = (n, p, y, w, h, d, ry) => { const k = KD[n]; return placeKit(n, p.x, y, p.z, w / k[0], h / k[1], d / k[2], ry); };
  const kitDraw = (p) => {
    const ry = p.ry || 0;
    switch (p.k) {
      case 'sofa': return kb('Sofa_01', p, p.y, p.w, p.h, p.d, ry);
      case 'table': return kb('painted_wooden_table', p, p.y, p.w, p.h, p.d, ry);
      case 'chair': return placeKit('painted_wooden_chair_01', p.x, p.y, p.z, 0.92, 0.92, 0.92, ry);
      case 'cabinet': return kb('painted_wooden_cabinet', p, p.y, p.w, p.h, p.d, ry);
      case 'nstand': return kb('painted_wooden_nightstand', p, p.y, p.w, p.h, p.d, ry);
      case 'cbox': return kb('cardboard_box_01', p, p.y, p.w, p.h, p.d, (p.x * 7.3) % 6);
      case 'gas': return placeKit('propane_tank', p.x, p.y, p.z, 1, 1, 1, 0);
      case 'tvcab': { const ok = kb('painted_wooden_cabinet', p, p.y, p.w, p.h, p.d, 0); return ok && placeKit('Television_01', p.x, p.y + p.h, p.z, 0.8, 0.8, 0.8, 0); }
      case 'bstove': { const ok = placeKit('barrel_stove', p.x, p.y, p.z, 0.95, 0.95, 0.95, 0); if (ok) B.box('metal', p.x - 0.06, p.y + 0.8, p.z - 0.06, p.x + 0.06, p.y + 2.95, p.z + 0.06, '#34363a', 0.02); return ok; }
      case 'stove': { const x0 = p.x - p.w / 2, x1 = p.x + p.w / 2, z0 = p.z - p.d / 2, z1 = p.z + p.d / 2, y = p.y;
        B.box('trim', x0, y, z0, x1, y + 0.86, z1, '#e6e9eb', 0.02); B.box('trim', x0 - 0.01, y + 0.86, z0 - 0.01, x1 + 0.01, y + 0.9, z1 + 0.01, '#2b2d31', 0);
        for (const [a, b2] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) B.box('trim', p.x + a * 0.15 - 0.07, y + 0.9, p.z + b2 * 0.15 - 0.07, p.x + a * 0.15 + 0.07, y + 0.93, p.z + b2 * 0.15 + 0.07, '#111214', 0);
        B.box('trim', x0 + 0.06, y + 0.12, z1 - 0.01, x1 - 0.06, y + 0.62, z1 + 0.03, '#1e2226', 0); B.box('trim', x0 + 0.04, y + 0.7, z1 - 0.01, x1 - 0.04, y + 0.76, z1 + 0.03, '#9aa0a6', 0); return true; }
      default: return false;
    }
  };
  for (const p of L.props) { if (p.pub && kitDraw(p)) continue; if (mp[p.k]) mp[p.k](p); else if (p.k === 'round') round(p); else if (p.k === 'tower') {
    const t = L.towers.find((q) => Math.abs(q.x - p.x) < 0.1 && Math.abs(q.z - p.z) < 0.1), py = t.py, gy = p.y, X = p.x, Z = p.z, SILO = t.flag === 'silo', wc = SILO ? '#b9bec4' : '#a5a59f';   /* v827: flag 'silo' = a Gojra yard silo built as a tall tower: grey steel, no shooting windows, no flag */
    const O = TW.O, S2 = TW.S2, K = TW.K;
    // v222: a ROUND tower - a real cylinder wall with a door, a round core, and a true spiral stair (wedge-shaped steps, no corners, no landings)
    const NS = t.n, DPH = 2 * Math.PI / TW.per, ST = TW.ST, DOOR = TW.door;
    const sector = (r0, r1, ph0, ph1, y0, h, seg = 6) => {   // a ring slice (r0..r1, angle ph0..ph1 measured from the door side), as a solid
      const sh = new THREE.Shape(), a0 = ph0 - Math.PI / 2, a1 = ph1 - Math.PI / 2, full = ph1 - ph0 >= Math.PI * 2 - 1e-6;
      if (r0 <= 0.001) { sh.absarc(0, 0, r1, 0, Math.PI * 2, false); } else if (full) { sh.absarc(0, 0, r1, 0, Math.PI * 2, false); const hole = new THREE.Path(); hole.absarc(0, 0, r0, 0, Math.PI * 2, true); sh.holes.push(hole); }
      else { sh.moveTo(r1 * Math.cos(a0), r1 * Math.sin(a0)); sh.absarc(0, 0, r1, a0, a1, false); sh.lineTo(r0 * Math.cos(a1), r0 * Math.sin(a1)); sh.absarc(0, 0, r0, a1, a0, true); sh.closePath(); }
      const g = new THREE.ExtrudeGeometry(sh, { depth: h, bevelEnabled: false, curveSegments: seg }); g.rotateX(-Math.PI / 2); g.translate(X, y0, Z); return g; };
    B.add('wall', sector(S2, O, DOOR, Math.PI * 2 - DOOR, gy - 1, 3.9, 56), wc, 0.04);   // the wall below the door lintel: open at the door
    { let cur = gy + 2.9; for (const w of SILO ? [] : towerWins(gy, NS)) { B.add('wall', sector(S2, O, 0, Math.PI * 2, cur, w.y0 - cur, 56), wc, 0.04); B.add('wall', sector(S2, O, w.ph + w.hw, w.ph - w.hw + Math.PI * 2, w.y0, w.y1 - w.y0, 56), wc, 0.04); cur = w.y1; }   // v237: the wall with the shooting windows cut out
      B.add('wall', sector(S2, O, TW.ledge + TW.lhw, TW.ledge - TW.lhw + Math.PI * 2, cur, py + 1.2 - cur, 56), wc, 0.04); B.add('wall', sector(S2, O, TW.ledge - TW.lhw, TW.ledge + TW.lhw, cur, py - 0.3 - cur, 12), wc, 0.04);   // v251: the roof wall has a gap = the LEDGE to jump from
      B.add('wall', sector(O - 0.9, O + 0.02, TW.ledge - TW.lhw, TW.ledge + TW.lhw, py - 0.3 + 0.004, 0.02, 8), '#ffcc00', 0.03); B.add('wall', sector(O - 0.45, O + 0.03, TW.ledge - TW.lhw, TW.ledge + TW.lhw, py - 0.3 + 0.008, 0.02, 8), '#1c1c1c', 0.03);   /* v502: the yellow/black hazard stripes were 0.34 m thick blocks, but the real floor of the ledge (and its collision) is flush with the platform: they looked like a wall piece you sink into. Now thin paint ON the floor */ }   // yellow + black hazard edge
    for (let y = gy + 3.4; y < py; y += 3.4) { const bg = new THREE.CylinderGeometry(O + 0.06, O + 0.06, 0.22, 56, 1, true); bg.translate(X, y + 0.11, Z); B.add('trim', bg, '#8d8d87', 0); }   // bands round the shaft
    { const bg = new THREE.CylinderGeometry(O + 0.08, O + 0.08, 0.15, 56, 1, true, TW.ledge + TW.lhw, Math.PI * 2 - 2 * TW.lhw); bg.translate(X, py + 0.875, Z); B.add('trim', bg, '#8d8d87', 0); } B.box('trim', X - 1.5, gy + 2.9, Z + O - 0.05, X + 1.5, gy + 3.05, Z + O + 0.05, '#6a6a66', 0);
    /* v503 LADDERS: a floor with a hatch every ~6 m (the top one is the roof) and a ladder (ladder.glb, scaled to the segment + 1 m) through each hatch; the same 0.8 m cell floors as the collision. */
    { const R = S2 + 0.3, dm = propDim('ladder'); for (const q of t.lads) {
        const yL = q.y1, hz = q.dz, sh = new THREE.Shape(); sh.absarc(0, 0, R, 0, Math.PI * 2, false); const hp = new THREE.Path(); hp.moveTo(-0.8, -hz * 3.2); hp.lineTo(0.8, -hz * 3.2); hp.lineTo(0.8, -hz * 4.0); hp.lineTo(-0.8, -hz * 4.0); hp.closePath(); sh.holes.push(hp);
        const g = new THREE.ExtrudeGeometry(sh, { depth: 0.3, bevelEnabled: false, curveSegments: 28 }); g.rotateX(-Math.PI / 2); g.translate(X, yL - 0.3, Z); B.add('wall', g, '#94948e', 0.03);
        { const z0 = Z + Math.min(hz * 3.06, hz * 4.05), z1 = Z + Math.max(hz * 3.06, hz * 4.05), zi0 = Z + Math.min(hz * 3.06, hz * 3.2), zi1 = Z + Math.max(hz * 3.06, hz * 3.2), HH = 1.2;   // v508: a railing round the hatch (3 open sides): corner posts, a yellow top bar, a middle bar
          for (const [xa, xb, za, zb] of [[X - 0.87, X + 0.87, zi0, zi1], [X - 0.87, X - 0.8, z0, z1], [X + 0.8, X + 0.87, z0, z1]]) { B.box('metal', xa, yL + 1.1, za, xb, yL + HH, zb, '#ffcc00', 0); B.box('metal', xa, yL + 0.55, za, xb, yL + 0.62, zb, '#c9c9c4', 0); }
          for (const [px, pz] of [[X - 0.835, zi0 + 0.07], [X + 0.835, zi0 + 0.07], [X - 0.835, hz > 0 ? z1 - 0.07 : z0 + 0.07], [X + 0.835, hz > 0 ? z1 - 0.07 : z0 + 0.07], [X, zi0 + 0.07]]) B.box('metal', px - 0.04, yL, pz - 0.04, px + 0.04, yL + HH, pz + 0.04, '#b5b5b0', 0); }
        const lh = (q.y1 - q.y0) + 1.0;
        const np = Math.max(1, Math.ceil(lh / 5)), ph = lh / np; let placed = !!dm; if (dm) for (let pi = 0; pi < np; pi++) placed = place('ladder', q.x, q.y0 + ph * (pi + 0.5), q.z, 1.05, ph + 0.02, 0.28, q.phi) && placed;   /* v504: a long ladder is stacked from 5 m pieces (the rungs keep their spacing) */
        if (!placed) for (const sx of [-0.45, 0.45]) B.box('metal', q.x + sx - 0.03, q.y0, q.z - 0.03, q.x + sx + 0.03, q.y0 + lh, q.z + 0.03, '#9a9a9a', 0); } }
    if (!SILO) { B.box('metal', X + 2.0, py, Z - 2.2, X + 2.2, py + 7.5, Z - 2.0, '#cfcfcf', 0);   // the flag mast
    const fl = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 2.2, 12, 6), new THREE.MeshBasicMaterial({ map: flagTex("pk"), side: THREE.DoubleSide })); fl.position.set(X + 2.2 + 1.7, py + 6.2, Z - 2.1); fl.userData.base = fl.geometry.attributes.position.array.slice(); flags.push(fl); group.add(fl); }
    // v300: the spinning parachute pack + ring on the roof are gone (you walk off the ledge and free-fall, the parachute opens by itself)
    B.box('conc', X + TW.O - 0.1, py - 0.62, Z - 0.85, X + TW.O + 2.2, py - 0.3, Z + 0.85, '#a5a59f', 0.02); B.box('trim', X + TW.O + 2.0, py - 0.3, Z - 0.85, X + TW.O + 2.2, py - 0.24, Z + 0.85, '#ffd60a', 0);   // v300: the small LEDGE platform (yellow edge)
    // v369: the DOOR is painted so it can be found from anywhere round the tower: yellow / black hazard stripes down both sides and across the top (the door is on the south side)
    { const sy = '#ffcc00', sk = '#1c1c1c'; for (let k = 0; k < 6; k++) { const ya = gy + k * 0.5, yb = Math.min(gy + 2.9, ya + 0.5), c = k % 2 ? sk : sy; B.box('trim', X - 1.97, ya, Z + 3.75, X - 1.45, yb, Z + 4.5, c, 0); B.box('trim', X + 1.45, ya, Z + 3.75, X + 1.97, yb, Z + 4.5, c, 0); }
      for (let k = 0; k < 8; k++) { const xa = X - 1.97 + k * 0.49, c = k % 2 ? sk : sy; B.box('trim', xa, gy + 2.9, Z + 3.75, xa + 0.49, gy + 3.45, Z + 4.55, c, 0); } }
    // v388: the tallest tower (the military hill): a BIG HG monogram (cut from the logo) under the roof and HARIS GAMES in huge bold letters stacked down the whole south face, from the monogram to just above the door (windows are on the east / west sides, so nothing is covered)
    if (t.n > TW.n) { const d2r = Math.PI / 180, yTop = py - 3.0, mh = 10.8, yMon = yTop - mh, yL0 = gy + 4.2, ROW = 'HARIS GAMES'.split(''), cellH = (yMon - 0.5 - yL0) / ROW.length;
      const tx = new THREE.TextureLoader().load('img/logo-hg.jpg'); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 4; tx.repeat.set(450 / 620, 450 / 593); tx.offset.set(80 / 620, 1 - 478 / 593);   // only the round HG emblem (no small text under it)
      const mg = new THREE.CylinderGeometry(O + 0.12, O + 0.12, mh, 48, 1, true, -62 * d2r, 124 * d2r); mg.translate(X, yMon + mh / 2, Z);
      const mm = new THREE.Mesh(mg, new THREE.MeshBasicMaterial({ map: tx, toneMapped: false })); mm.name = 'hg-logo'; group.add(mm);
      const CW = 256, CH = 256, cv = document.createElement('canvas'); cv.width = CW; cv.height = CH * ROW.length; const cx = cv.getContext('2d');
      cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.lineJoin = 'round'; cx.font = '900 ' + Math.round(CH * 0.92) + 'px Impact, "Arial Black", Arial, sans-serif';
      ROW.forEach((ch, k) => { if (ch === ' ') return; const y = k * CH + CH * 0.54; cx.lineWidth = 26; cx.strokeStyle = '#161a12'; cx.strokeText(ch, CW / 2, y); cx.lineWidth = 8; cx.strokeStyle = '#b8a36a'; cx.strokeText(ch, CW / 2, y); cx.fillStyle = '#f4eed8'; cx.fillText(ch, CW / 2, y); });
      const lt = new THREE.CanvasTexture(cv); lt.colorSpace = THREE.SRGBColorSpace; lt.anisotropy = 4;
      const aw = cellH * 1.0 / (O + 0.14), lg = new THREE.CylinderGeometry(O + 0.14, O + 0.14, cellH * ROW.length, 32, 1, true, -aw / 2, aw); lg.translate(X, yL0 + cellH * ROW.length / 2, Z);
      const lm = new THREE.Mesh(lg, new THREE.MeshBasicMaterial({ map: lt, transparent: true, alphaTest: 0.35, toneMapped: false })); lm.name = 'hg-letters'; group.add(lm);
      // v484: a BIG portrait on the north face of the tallest tower (the side opposite the HG logo): one small picture (384 x 640, loaded in the background) on one curved panel = one draw call
      { const ph = 16, pt = new THREE.TextureLoader().load('img/tower-pic.jpg'); pt.colorSpace = THREE.SRGBColorSpace; pt.anisotropy = 4;
        const pg = new THREE.CylinderGeometry(O + 0.12, O + 0.12, ph, 48, 1, true, 118 * d2r, 124 * d2r); pg.translate(X, yTop - ph / 2, Z);
        const pm = new THREE.Mesh(pg, new THREE.MeshBasicMaterial({ map: pt, toneMapped: false })); pm.name = 'tower-pic'; group.add(pm); } }
    // v357: the 'JUMP HERE' parachute sign is gone: there is no parachute on the towers any more, a fall hurts by its height
    // v596: the yellow light beam / circle standing on the tower roof is gone
  } else generic(p); }
  // the base's fence: posts, two rails and a sloping barbed top; farm fences round the fields
  const postFence = (x0, z0, x1, z1, col, h, step) => { const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, z1 - z0) / step)); for (let i = 0; i <= n; i++) { const x = x0 + (x1 - x0) * i / n, z = z0 + (z1 - z0) * i / n, y = cmbH(x, z); B.box('trim', x - 0.07, y - 0.3, z - 0.07, x + 0.07, y + h, z + 0.07, col, 0.05); if (i < n) { const xn = x0 + (x1 - x0) * (i + 1) / n, zn = z0 + (z1 - z0) * (i + 1) / n, yn = cmbH(xn, zn); for (const k of [0.45, 0.92]) { const g = new THREE.BoxGeometry(Math.hypot(xn - x, zn - z), 0.06, 0.05); g.rotateZ(Math.atan2(yn - y, Math.hypot(xn - x, zn - z))); g.rotateY(-Math.atan2(zn - z, xn - x)); g.translate((x + xn) / 2, (y + yn) / 2 + h * k, (z + zn) / 2); B.add('trim', g, col, 0.04); } } } };
  for (const f of L.fences) postFence(f.x0, f.z0, f.x1, f.z1, f.col || '#6c7078', f.h || 1.15, 3);   /* v258: low fences with gates (they are solid now) */
  // the fields: draped crop rows (vertex-coloured stripes)
  { const gs = []; for (const [x0, z0, x1, z1, base] of FIELDS) {
      const nx = Math.round((x1 - x0) / 2), nz = Math.round((z1 - z0) / 4), pos = [], col = [], c0 = new THREE.Color(base);
      for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const xa = x0 + i * 2, xb = xa + 2, za = z0 + j * 4, zb = za + 4, k = (i % 2 ? 0.78 : 1) * (0.9 + 0.2 * fbm(xa * 0.1, za * 0.1, 3, 2)); for (const [x, z] of [[xa, za], [xa, zb], [xb, za], [xb, za], [xa, zb], [xb, zb]]) { pos.push(x, cmbH(x, z) + 0.07, z); col.push(c0.r * k, c0.g * k, c0.b * k); } }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals(); gs.push(g); }
    if (gs.length) { const m = new THREE.Mesh(mergeGeometries(gs), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 })); m.receiveShadow = true; group.add(m); } }
  // power poles along the highway with sagging wires
  { const hw = (GOJRA ? ROADS[3] : ROADS[0]).pts, poles = [], wireP = []; let acc = 0, next = 0; for (let i = 0; i + 1 < hw.length; i++) { const [ax, az] = hw[i], [bx, bz] = hw[i + 1], len = Math.hypot(bx - ax, bz - az), nx = -(bz - az) / len, nz = (bx - ax) / len; for (let d = next - acc; d < len; d += 42) { if (d < 0) continue; const x = ax + (bx - ax) * d / len + nx * 6, z = az + (bz - az) * d / len + nz * 6; if (cmbH(x, z) > 0.2 && !onPad(x, z, 3)) poles.push([x, z]); } acc += len; next = Math.ceil(acc / 42) * 42; }
    for (const [x, z] of poles) { const y = cmbH(x, z); B.box('wood', x - 0.13, y - 0.4, z - 0.13, x + 0.13, y + 12, z + 0.13, '#5a4630', 0.05); B.box('wood', x - 1.3, y + 11.4, z - 0.07, x + 1.3, y + 11.55, z + 0.07, '#4a3a28', 0.05); }
    for (let i = 0; i + 1 < poles.length; i++) { const [ax, az] = poles[i], [bx, bz] = poles[i + 1]; if (Math.hypot(bx - ax, bz - az) > 70) continue; for (const o of [-1.2, 0, 1.2]) { let px = ax, py = cmbH(ax, az) + 11.5 , pz = az; for (let k = 1; k <= 6; k++) { const t = k / 6, x = ax + (bx - ax) * t, z = az + (bz - az) * t, y = cmbH(ax, az) * (1 - t) + cmbH(bx, bz) * t + 11.5 - 1.4 * Math.sin(Math.PI * t);   /* v351: the lines are 11.5 m up (were 8): they no longer cross the view through doors and windows */ wireP.push(px + o, py, pz, x + o, y, z); px = x; py = y; pz = z; } } }
    if (wireP.length) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(wireP, 3)); const l = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: '#22252a' })); l.frustumCulled = false; group.add(l); } }
  /* v564 WATCH TOWERS (combat.js builds the collision: pillars, floor, sill walls, window posts, the stair): the user's model (door removed), turned by the tower's rotation; if the file did not load, the solids are drawn as plain boxes so a tower is never invisible */
  for (const t of L.wtowers || []) { for (const v of t.vis || []) B.box('wall', v[0], v[1], v[2], v[3], v[4], v[5], v[6], 0.03); const dm = propDim('wtower'); if (!(dm && placeWT(t.x, t.gy + t.dy, t.z, -t.rot * Math.PI / 2))) for (const sd of t.solids) { if (sd.rail) continue; B.box(sd.k === 'roof' ? 'metal' : sd.k === 'step' ? 'metal' : 'wall', sd.x0, sd.y0, sd.z0, sd.x1, sd.y1, sd.z1, sd.k === 'floor' ? '#6b5a4a' : '#7a6652', 0.03); } }
  /* v633 THE GOJRA MAP: the shop row's shutters + name boards, the mosque (dome, minarets, name), the police station board, the road-name boards and Jinnah Park's paths. Everything here is looks only; the collision is in combat.js */
  if (GOJRA) {
    B.place = place; B.kit = placeKit;     pubgBlockProps(B, group, GJ, cmbH, cmbG, q);
    if (SCRAP_ON) drawScrap(B, group, cmbH);   /* v822: the scrap yard (own files scrap.js + scrapdraw.js) */
    if (YARD_ON) drawYard(B, group, cmbH);   /* v731: the container yard (own files yard.js + yarddraw.js) */
    if (VILLAGE_ON) { vparts = drawVillage(B, group, cmbH, q, cmbG); bkProps(B, group, VIL.bk, 9611, cmbH, cmbG, q); }   /* v696: the village (own file): walls, arcade, shed, water wheel, props, poles */   // v643: jersey barriers, broken walls, sheds, tarps, power poles, dirt patches
    const SIGN_RY = Math.PI;   /* v634: a board whose front looks north (-z): the street side of the shops */
    const mkPlane = (tex, w, h, x, y, z, ry, dbl = true) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, side: dbl ? THREE.DoubleSide : THREE.FrontSide })); m.position.set(x, y, z); m.rotation.y = ry; group.add(m); return m; };
    { const row = GJ_INFO.row;
      if (row) { const NAMES = ['RAZA MOBILES', 'MADINA BAKERS', 'GOJRA CLOTH HOUSE', 'AL-FATIMA PHARMACY', 'NEW KHAN TAILORS', 'BISMILLAH GENERAL STORE', 'HONDA SPARES', 'CITY BOOK DEPOT', 'ALI ELECTRONICS', 'PUNJAB SWEETS', 'SHAN FOOTWEAR', 'ZAM ZAM TRADERS', 'GREEN KARYANA', 'MALIK HARDWARE', 'FAISAL OPTICS', 'AWAN TYRE SHOP', 'ROYAL BARBER', 'NOOR MEDICOSE', 'LAHORE CUTLERY', 'SADA GHAR PHOTO'], BG = ['#b3261e', '#1d6f42', '#1b4f9c', '#c77700', '#6a2c91', '#0b7285', '#a61e4d', '#2b8a3e', '#364fc7', '#d9480f'], SH = ['#7d858d', '#5f7f5f', '#7a6a58', '#6a7f96', '#8a4a40'];
        const zF = row.z - row.d / 2, y0 = row.fy;
        row.doors.filter((d) => d.s === 'N').forEach((d, i) => { const cx = row.x + d.o, sh = SH[(i * 3 + 1) % SH.length];
          B.box('metal', cx - 1.5, y0 + 2.86, zF - 0.16, cx + 1.5, y0 + 3.22, zF + 0.02, sh, 0);   // the rolled-up shutter box over the opening
          for (let k = 0; k < 6; k++) B.box('metal', cx - 1.42, y0 + 2.8 - k * 0.0, zF - 0.1 - k * 0.0, cx - 1.3, y0 + 2.86, zF + 0.0, '#555a60', 0);
          B.box('trim', cx - 1.5, y0, zF - 0.1, cx - 1.38, y0 + 2.86, zF + 0.04, '#6c6860', 0); B.box('trim', cx + 1.38, y0, zF - 0.1, cx + 1.5, y0 + 2.86, zF + 0.04, '#6c6860', 0);   // the rail guides
          /* v635: no shop name boards (user) */ });
        B.box('trim', row.x - row.w / 2 - 0.3, y0 + 3.0, zF - 2.4, row.x + row.w / 2 + 0.3, y0 + 3.4, zF - 2.34, '#e9e4d8', 0); }
    }
    for (const mq of L.buildings) {
      if (mq.mosque) { const fy = mq.fy, ry = fy + mq.fh + 0.3, gc = '#2f8f6b', cr = '#f1ecdd';
        const dome = (r, x, z, y, col) => { const g = new THREE.SphereGeometry(r, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2); g.scale(1, 0.92, 1); g.translate(x, y, z); B.add('roof', g, col, 0); };
        B.box('trim', mq.x - 8.2, ry, mq.z - 8.2, mq.x + 8.2, ry + 1.4, mq.z + 8.2, cr, 0); dome(7.4, mq.x, mq.z, ry + 1.4, gc);   // the drum and the big dome
        for (const sx of [-1, 1]) for (const sz of [-1, 1]) { B.box('trim', mq.x + sx * 8.6 - 1.2, ry, mq.z + sz * 8.6 - 1.2, mq.x + sx * 8.6 + 1.2, ry + 1.1, mq.z + sz * 8.6 + 1.2, cr, 0); dome(1.3, mq.x + sx * 8.6, mq.z + sz * 8.6, ry + 1.1, gc); }
        { const g = new THREE.CylinderGeometry(0.06, 0.06, 2.4, 6); g.translate(mq.x, ry + 1.4 + 6.8 + 1.1, mq.z); B.add('metal', g, '#d4a72c', 0); const t = new THREE.TorusGeometry(0.42, 0.07, 6, 14, Math.PI * 1.55); t.translate(mq.x, ry + 1.4 + 6.8 + 2.7, mq.z); B.add('metal', t, '#d4a72c', 0); }
        for (const [mx, mz] of mq.minarets) { const cyl = (r0, r1, h, y, col, seg = 14) => { const g = new THREE.CylinderGeometry(r0, r1, h, seg); g.translate(mx, fy + y + h / 2, mz); B.add('wall', g, col, 0.02); };
          cyl(1.4, 1.25, 8, -0.5, cr); cyl(1.3, 1.2, 8.5, 7.5, cr); cyl(1.2, 1.1, 5.5, 16, '#e9e3d3'); { const g = new THREE.CylinderGeometry(1.9, 1.9, 0.3, 16); g.translate(mx, fy + 16.4, mz); B.add('trim', g, '#cfc8b4', 0); const g2 = new THREE.CylinderGeometry(1.8, 1.8, 0.1, 16, 1, true); g2.translate(mx, fy + 17.1, mz); B.add('metal', g2, '#2a2a2e', 0); }
          for (const yy of [8, 16]) { const g = new THREE.CylinderGeometry(1.45, 1.45, 0.25, 16); g.translate(mx, fy + yy, mz); B.add('trim', g, '#2f8f6b', 0); }
          { const g = new THREE.SphereGeometry(1.25, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2); g.translate(mx, fy + 21.5, mz); B.add('roof', g, gc, 0); const f2 = new THREE.CylinderGeometry(0.05, 0.05, 2.2, 6); f2.translate(mx, fy + 22.9 + 1.0, mz); B.add('metal', f2, '#d4a72c', 0); } }
        const fz = mq.z + mq.d / 2; mkPlane(signTex('\u062C\u0627\u0645\u0639 \u0645\u0633\u062C\u062F', '', '', 360, 110, 3), 4.6, 1.4, mq.x, fy + 5.55, fz + 0.14, 0);
        B.box('wall', mq.x - 11.6, fy, mq.z + mq.d / 2 + 2.6, mq.x + 11.6, fy + 0.5, mq.z + mq.d / 2 + 2.9, '#e4dccb', 0); }
      if (mq.police) { const fz = mq.z - mq.d / 2; mkPlane(signTex('CITY POLICE STATION', '#14307a', '#ffffff', 512, 96, 1), 6.2, 1.16, mq.x, mq.fy + 5.0, fz - 0.14, 0); B.box('metal', mq.x + mq.w / 2 + 0.5, mq.fy, mq.z - mq.d / 2 - 0.1, mq.x + mq.w / 2 + 0.56, mq.fy + 9.5, mq.z - mq.d / 2 - 0.04, '#cfcfcf', 0); mkPlane(flagTex('pk'), 2.6, 1.7, mq.x + mq.w / 2 + 1.85, mq.fy + 8.6, mq.z - mq.d / 2 - 0.07, 0); }
    }
    for (const sg of GJ.signs) {   /* v634 blue road-name boards: bigger (5 x 0.95 m), higher, a board on BOTH faces so the name reads from either side of the road, text no longer squeezed */
      const tx = roadBoardTex(sg.t), y = cmbH(sg.x, sg.z), ang = (sg.ry || 0) * Math.PI / 2, cx = Math.cos(ang), cz = -Math.sin(ang), nx = Math.sin(ang), nz = Math.cos(ang);
      for (const f of [1, -1]) mkPlane(tx, 5.0, 0.95, sg.x + nx * 0.07 * f, y + 3.55, sg.z + nz * 0.07 * f, ang + (f > 0 ? 0 : Math.PI), false);
      B.box('metal', sg.x - Math.abs(cx) * 2.55 - Math.abs(nx) * 0.05, y + 3.0, sg.z - Math.abs(cz) * 2.55 - Math.abs(nz) * 0.05, sg.x + Math.abs(cx) * 2.55 + Math.abs(nx) * 0.05, y + 4.08, sg.z + Math.abs(cz) * 2.55 + Math.abs(nz) * 0.05, '#e9eef5', 0);   // white frame behind the board
      for (const o of [-2.0, 2.0]) B.box('metal', sg.x + cx * o - 0.06, y - 0.2, sg.z + cz * o - 0.06, sg.x + cx * o + 0.06, y + 3.6, sg.z + cz * o + 0.06, '#4a4f55', 0);
    }
    { const PK = GJ.park, ring = (rf, w) => { const N = 72, pos = [], idx = []; for (let i = 0; i <= N; i++) { const a = i / N * Math.PI * 2; for (const s2 of [-1, 1]) { const rr = rf + s2 * w / 2, x = PK.x + Math.cos(a) * PK.rx * rr, z = PK.z + Math.sin(a) * PK.rz * rr; pos.push(x, cmbG(x, z) + 0.07, z); } if (i < N) { const o = i * 2; idx.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); } } return [pos, idx]; };
      const line = (x0, z0, x1, z1, w) => { const n = 24, pos = [], idx = [], dx = x1 - x0, dz = z1 - z0, l = Math.hypot(dx, dz), nx = -dz / l * w / 2, nz = dx / l * w / 2; for (let i = 0; i <= n; i++) { const x = x0 + dx * i / n, z = z0 + dz * i / n; for (const s2 of [-1, 1]) pos.push(x + nx * s2, cmbG(x + nx * s2, z + nz * s2) + 0.07, z + nz * s2); if (i < n) { const o = i * 2; idx.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); } } return [pos, idx]; };
      const parts = [ring(0.72, 0.05), ring(0.45, 0.04), line(PK.x - PK.rx * 0.95, PK.z, PK.x + PK.rx * 0.95, PK.z, 2.6), line(PK.x, PK.z - PK.rz * 0.95, PK.x, PK.z + PK.rz * 0.95, 2.6)], gs = [];
      for (const [pos, idx] of parts) { const g2 = new THREE.BufferGeometry(); g2.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g2.setIndex(idx); g2.computeVertexNormals(); gs.push(g2); }
      { const PA = GJ.path; for (const [pos, idx] of [line(PA.x, PA.z0, PA.x, PA.z1, PA.w), line(PA.x, PA.z1, PA.spurX, PA.z1, PA.w)]) { const g2 = new THREE.BufferGeometry(); g2.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g2.setIndex(idx); g2.computeVertexNormals(); gs.push(g2); } }   /* v635: the straight footpath from the far-left shop's back door to the small park */
      const pm = new THREE.Mesh(mergeGeometries(gs), new THREE.MeshStandardMaterial({ color: '#cbbf9f', roughness: 1, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, side: THREE.DoubleSide })); pm.receiveShadow = true; group.add(pm); }
    /* v635 the tiled area (46 m, light tiles with grout lines) and the dirt ground of the walled yard behind the mosque: flat decals that follow the ground */
    { const Y = GJ.yard, patch = (x0, z0, x1, z1, mat) => { const nx = Math.max(2, Math.ceil((x1 - x0) / 3)), nz = Math.max(2, Math.ceil((z1 - z0) / 3)), pos = [], uv = [], idx = [];
        for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const x = x0 + (x1 - x0) * i / nx, z = z0 + (z1 - z0) * j / nz; pos.push(x, cmbG(x, z) + 0.06, z); uv.push(i / nx, j / nz); }
        for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + 1, c = a + nx + 1, d = c + 1; idx.push(a, c, b, b, c, d); }
        const g2 = new THREE.BufferGeometry(); g2.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g2.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g2.setIndex(idx); g2.computeVertexNormals(); const m = new THREE.Mesh(g2, mat); m.receiveShadow = true; group.add(m); };
      const tc = document.createElement('canvas'); tc.width = tc.height = 128; { const g = tc.getContext('2d'); g.fillStyle = '#9b9588'; g.fillRect(0, 0, 128, 128); for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) { const k = 218 + ((a * 7 + b * 13) % 5) * 5; g.fillStyle = 'rgb(' + k + ',' + (k - 6) + ',' + (k - 22) + ')'; g.fillRect(a * 32 + 1.5, b * 32 + 1.5, 29, 29); } }
      const tt = new THREE.CanvasTexture(tc); tt.wrapS = tt.wrapT = THREE.RepeatWrapping; tt.colorSpace = THREE.SRGBColorSpace; tt.anisotropy = 4; tt.repeat.set((Y.tx1 - Y.tx0) / 2.4, (Y.z1 - Y.z0) / 2.4);
      const dt = T.dirt.clone(); dt.needsUpdate = true; dt.repeat.set((Y.dx1 - Y.tx1) / 6, (Y.z1 - Y.z0) / 6);
      const dm = (map) => new THREE.MeshStandardMaterial({ map, roughness: 1, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
      patch(Y.tx0, Y.z0, Y.tx1, Y.z1, dm(tt)); patch(Y.tx1, Y.z0, Y.dx1, Y.z1, dm(dt)); }
  }
  meshes.push(...B.finish(group, true));

  // ================================================================ instanced vegetation
  const FADE = { v: new THREE.Vector2(120, 140) };
  const addFade = (m, fade, fin) => { m.onBeforeCompile = (sh) => { sh.uniforms.uFade = { value: fade }; if (fin) sh.uniforms.uFin = { value: fin }; sh.vertexShader = 'varying float vFd;\n' + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvFd = length(mvPosition.xyz);'); sh.fragmentShader = 'varying float vFd;\nuniform vec2 uFade;\n' + (fin ? 'uniform vec2 uFin;\n' : '') + sh.fragmentShader.replace('void main() {', 'void main() {\n float dt = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));\n if (vFd > uFade.x && (vFd - uFade.x) / (uFade.y - uFade.x) > dt) discard;' + (fin ? '\n if (vFd < uFin.y && (uFin.y - vFd) / (uFin.y - uFin.x) > dt) discard;' : '')); }; };   /* v613: the screen-door fade is a helper now (also used by the grass tufts and the far-grass cones: they used to pop in and out); fin = a fade-IN zone for the far cones */
  const matInst = (o, fade, fin) => { const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, ...o }); if (fade) addFade(m, fade, fin); return m; };
  const colorize = (g, fn) => { const p = g.attributes.position, c = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { const cc = fn(p.getX(i), p.getY(i), p.getZ(i)); c[i * 3] = cc[0]; c[i * 3 + 1] = cc[1]; c[i * 3 + 2] = cc[2]; } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g; };
  const lerpc = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  const part = (g, y, fn) => { g.translate(0, y, 0); return colorize(g.toNonIndexed(), fn); };
  const pineG = (() => { const gs = [], bark = [0.28, 0.2, 0.13], tr = new THREE.CylinderGeometry(0.16, 0.28, 3.2, 6, 1); gs.push(colorize(tr.translate(0, 1.6, 0).toNonIndexed(), () => bark));
    const tiers = (q === 0 ? [[2.4, 3.0, 1.8], [1.8, 2.8, 3.8], [1.2, 2.6, 5.6]] : [[2.5, 2.6, 1.6], [2.1, 2.5, 2.9], [1.7, 2.4, 4.2], [1.2, 2.3, 5.5], [0.7, 2.0, 6.6]]).filter((_, i) => !GOJRA || i % 2 === 0);   /* v638: Gojra pines carry HALF the foliage (every second tier) so roofs and streets show through from above */
    tiers.forEach(([r, h, y], i) => { const c = new THREE.ConeGeometry(r, h, q === 0 ? 6 : 8, 1, true); gs.push(colorize(c.translate(0, y + h / 2, 0).toNonIndexed(), (x, yy) => lerpc([0.04, 0.14, 0.06], [0.17, 0.37, 0.13], Math.min(1, (yy - y) / h + i * 0.05)))); }); return mergeGeometries(gs); })();
  const oakG = (() => { const gs = [], tr = new THREE.CylinderGeometry(0.2, 0.36, 3.4, 6, 1); gs.push(colorize(tr.translate(0, 1.7, 0).toNonIndexed(), (x, y) => lerpc([0.2, 0.15, 0.1], [0.37, 0.28, 0.19], y / 3.4))); const lr = rngS(5);
    /* v608 (the leafy trees of the PUBG picture): a taller trunk and a FULL round crown of squashed blobs, bright on top and shadowed underneath, every triangle a slightly different green (speckled leaves). Mobile: 4 blobs (92 triangles, was 72); desktop: 6 blobs (132, was 112) */
    for (const [x, y, z, r, sy] of [[0, 5.3, 0, 2.35, 0.9], [1.5, 4.4, 0.5, 1.7, 0.85], [-1.5, 4.5, -0.5, 1.75, 0.85], [0.3, 6.5, 0.2, 1.45, 0.9], [-0.3, 4.2, 1.6, 1.5, 0.8], [0.6, 4.3, -1.5, 1.5, 0.8]].slice(0, GOJRA ? (q === 0 ? 2 : 3) : q === 0 ? 4 : 6)) { const b = new THREE.IcosahedronGeometry(r, 0);   /* v638: Gojra oaks carry half the crown blobs */ b.scale(1, sy, 1); gs.push(colorize(b.translate(x, y, z).toNonIndexed(), (px, py) => lerpc([0.1, 0.23, 0.06], [0.4, 0.57, 0.16], Math.min(1, Math.max(0, (py - (y - r * sy)) / (2 * r * sy)) * 0.85 + lr() * 0.22)))); } return mergeGeometries(gs); })();
  const bushG = (() => { const gs = []; for (const [x, z, r] of [[0, 0, 0.55], [0.5, 0.2, 0.4], [-0.4, 0.3, 0.42]]) { const b = new THREE.IcosahedronGeometry(r, 0); gs.push(colorize(b.translate(x, r * 0.8, z).toNonIndexed(), (px, py) => lerpc([0.05, 0.12, 0.04], [0.16, 0.27, 0.08], py / (r * 1.6 + 0.2)))); } return mergeGeometries(gs); })();
  const rockG = (() => { const g = new THREE.DodecahedronGeometry(1, 0); const p = g.attributes.position, rr = rngS(17); for (let i = 0; i < p.count; i++) { const k = 0.8 + rr() * 0.35; p.setXYZ(i, p.getX(i) * k * 1.15, p.getY(i) * k * 0.8, p.getZ(i) * k); } g.computeVertexNormals(); return colorize(g.toNonIndexed(), (x, y) => lerpc([0.2, 0.19, 0.17], [0.34, 0.33, 0.3], (y + 1) / 2)); })();
  const VEG = []; const dummy = new THREE.Object3D(), tcol = new THREE.Color();
  const makeInst = (geo, mat, items, cull, cast, setCol, farGeo, farMat, farCull, cellSz) => {   // items: [{x,y,z,s,r}] -> chunked InstancedMeshes (120 m cells; v582: cellSz = smaller cells for the long river-bed grass strip, so only the tufts near you are drawn)
    const cs = cellSz || 120, cells = new Map(); for (const it of items) { const k = Math.floor((it.x + H) / cs) + ',' + Math.floor((it.z + H) / cs); let a = cells.get(k); if (!a) cells.set(k, a = []); a.push(it); }
    for (const a of cells.values()) {
      const im = new THREE.InstancedMesh(geo, mat, a.length); a.forEach((it, i) => { dummy.position.set(it.x, it.y, it.z); dummy.rotation.set(0, it.r, 0); dummy.scale.set(it.s * (it.sx || 1), it.s * (it.sy || 1), it.s * (it.sx || 1)); dummy.updateMatrix(); im.setMatrixAt(i, dummy.matrix); if (setCol) { setCol(tcol, it); im.setColorAt(i, tcol); } });
      im.instanceMatrix.needsUpdate = true; im.computeBoundingSphere(); im.castShadow = cast; im.receiveShadow = true; im.userData.c = [im.boundingSphere.center.x, im.boundingSphere.center.z]; im.userData.cull = cull + im.boundingSphere.radius; group.add(im); VEG.push(im);
      if (farGeo) { const fm = new THREE.InstancedMesh(farGeo, farMat, a.length); fm.instanceMatrix = im.instanceMatrix; if (im.instanceColor) fm.instanceColor = im.instanceColor; fm.count = a.length; fm.boundingSphere = im.boundingSphere; fm.castShadow = false; fm.receiveShadow = false; fm.frustumCulled = true; fm.userData.c = im.userData.c; fm.userData.near = cull - 20; fm.userData.cull = farCull + im.boundingSphere.radius; fm.visible = false; group.add(fm); VEG.push(fm); }
    }
  };
const farPine = (() => { const gs = [colorize(new THREE.CylinderGeometry(0.2, 0.3, 2.5, 4).translate(0, 1.25, 0).toNonIndexed(), () => [0.28, 0.2, 0.13]), colorize(new THREE.ConeGeometry(2.3, 6.5, 5, 1, true).translate(0, 5.2, 0).toNonIndexed(), (x, y) => lerpc([0.04, 0.13, 0.06], [0.13, 0.3, 0.11], (y - 2) / 6.5))]; return mergeGeometries(gs); })();
  const farOak = (() => { const gs = [colorize(new THREE.CylinderGeometry(0.25, 0.35, 3.4, 4).translate(0, 1.7, 0).toNonIndexed(), () => [0.3, 0.22, 0.15]), colorize(new THREE.IcosahedronGeometry(3.0, 0).translate(0, 5.2, 0).toNonIndexed(), (x, y) => lerpc([0.1, 0.23, 0.06], [0.36, 0.52, 0.15], (y - 2.2) / 6))]; return mergeGeometries(gs); })();
  const treeCull = q === 0 ? 140 : q === 1 ? 200 : 260, farCull = q === 0 ? 330 : q === 1 ? 430 : 520;
  FADE.v.set(treeCull - 25, treeCull);
  const farMatT = matInst({ roughness: 1 }, new THREE.Vector2(farCull - 60, farCull));
  makeInst(pineG, matInst({ flatShading: false }, FADE.v), L.trees.filter((t) => t.pine).map((t) => ({ ...t, s: t.s * 0.95, r: t.r })), treeCull, true, (c, it) => c.setScalar(0.85 + ((it.x * 12.9898 + it.z * 78.233) % 1 + 1) % 1 * 0.3), farPine, farMatT, farCull);
  makeInst(oakG, matInst({}, FADE.v), L.trees.filter((t) => !t.pine).map((t) => ({ ...t, s: t.s * 0.9 })), treeCull, true, (c, it) => { const k = ((it.x * 3.1 + it.z * 7.7) % 1 + 1) % 1; c.setRGB(0.85 + k * 0.3, 0.85 + (1 - k) * 0.25, 0.8 + k * 0.1); }, farOak, farMatT, farCull);
  // no boulders and no bushes: concrete barriers (combat.js) are the cover

  /* v564 GRASS + REEDS (the user's grass models, instanced and distance culled like the trees): tufts of long grass in the meadows (more where the ground is soft and damp-looking), tall reed clumps along the river banks; nothing grows on roads, building sites, fields, concrete or steep slopes. Own seeded random numbers: nothing else in the map moves. */
  { const gp = (n) => { const ps = propParts(n); return ps && ps[0] ? ps[0] : null; }, tuft = gp('tuft'), reed = gp('reeds');
    const mkGrass = (part, items, cull, sh, cell, colFn) => { if (!part || !items.length) return; const mat = part.mat.clone(); mat.vertexColors = false; mat.side = THREE.DoubleSide; mat.alphaTest = Math.max(mat.alphaTest || 0, 0.45); mat.roughness = 1; mat.metalness = 0; const geo = part.geo; addFade(mat, new THREE.Vector2(cull - 25, cull));   /* v613: every tuft thins out by distance (screen-door) over the last 25 m instead of a whole 120 m block appearing / vanishing at once */
      makeInst(geo, mat, items, cull, false, colFn || ((c, it) => { const k = ((it.x * 5.3 + it.z * 2.9) % 1 + 1) % 1; c.setRGB(0.82 + k * 0.4, 0.9 + (1 - k) * 0.25, 0.7 + k * 0.2); }), undefined, undefined, undefined, cell); };
    /* v627 HIDING GRASS COLOUR: the tall-grass patches are a deeper, slightly olive green (the same green the soldier's skin blends to while hiding in it, see glbactor CAMO_C) with a little variation, so a prone soldier does not stand out as a lighter or yellower shape */
    const hideCol = (c, it) => { const k = ((it.x * 5.3 + it.z * 2.9) % 1 + 1) % 1; c.setRGB(0.66 + k * 0.2, 0.8 + (1 - k) * 0.14, 0.52 + k * 0.14); };
    /* v570 MORE GRASS: laptops get 5x grass in the hiding patches and 4x everywhere else; phones / the low tier get 3x and 2.5x. The base layer is exactly the old grass (same places, same draw distance); the extra layers are drawn only closer to you (70 % of the distance), so far away the cost is the same as before and the extra tufts only exist where you can see them. */
    const weak = q === 0 || IGPU || /Android|iPhone|iPad|Mobile/i.test(typeof navigator !== 'undefined' ? navigator.userAgent || '' : ''), MP = weak ? 3 : 5, MO = weak ? 2.5 : 4;   /* v657: a laptop with Intel UHD / HD graphics gets the phone grass amount (it drew 3 million triangles in Jinnah Park: 6,000 tufts x 117 triangles in one view) */
    const pickT = (rg, out, n, maxTries) => { for (let tries = 0; tries < maxTries && out.length < n; tries++) {
      const x = (rg() * 2 - 1) * (H - 30), z = (rg() * 2 - 1) * (H - 30), y = cmbH(x, z), a1 = rg(), a2 = rg(), a3 = rg();
      if (distRoad(x, z) < 2.2 || onPad(x, z, 3) || inField(x, z, 2) || conc(x, z) > 0.2) continue; const dx = cmbH(x + 1.5, z) - y, dz = cmbH(x, z + 1.5) - y; if (Math.hypot(dx, dz) > 0.6) continue;
      if (y < 0.5 || y > 30) continue; if (fbm(x * 0.05 + 7, z * 0.05 - 2, 64, 2) < 0.42) continue;
      out.push({ x, y: y - 0.03, z, s: 0.9 + a1 * 0.6, sy: 0.55 + a2 * 0.3, r: a3 * 6.28 }); } };   /* a tuft model is 1.1 m wide and 1.0 m tall; s scales every axis, sy only the height: 0.5 - 1.2 m tall */
    const pickR = (rg, out, n, maxTries) => { for (let tries = 0; tries < maxTries && out.length < n; tries++) {   /* reed clumps: picked ALONG the river banks (a random spot on the map almost never lands in the 5 - 30 m band) */
      const z = (rg() * 2 - 1) * (H - 30), x = riverX(z) + (rg() < 0.5 ? -1 : 1) * (5 + rg() * 25), y = cmbH(x, z), a1 = rg(), a2 = rg(), a3 = rg(); if (Math.abs(x) > H - 30 || y < -0.2 || y > 1.7 || distRoad(x, z) < 2.2 || onPad(x, z, 3) || inField(x, z, 2) ) continue;
      if (Math.hypot(cmbH(x + 1.5, z) - y, cmbH(x, z + 1.5) - y) > 0.6) continue; out.push({ x, y: y - 0.05, z, s: 0.4 + a1 * 0.25, sy: 0.85 + a2 * 0.3, r: a3 * 6.28 }); } };
    /* v601 FAR GRASS: the tall grass (hiding patches + the river bed) used to stop at 60 - 95 m while a player or bot is drawn to 300 m, so far away you saw the soldier standing in bare ground. Beyond the near draw distance a cheap low-poly clump (6 triangles, every 3rd / 5th tuft, 1.3 x wider) carries on to 200 - 340 m, fading out at its limit; the real tufts take over closer than that. */
    const farGg = colorize(new THREE.ConeGeometry(0.55, 1.0, 6, 1, true).translate(0, 0.5, 0).toNonIndexed(), (x, y) => lerpc([0.3, 0.4, 0.16], [0.55, 0.66, 0.34], y));
    /* v627 GRASS CARDS: the far grass is now two crossed flat cards (4 triangles, fewer than the old 6-triangle cone) wearing the same grass picture as the real tufts, so a far clump looks like grass (blades, seed heads) from every side instead of a green pyramid. Same fade in / fade out, same every-3rd-tuft thinning, same 1.3 x width. */
    const farCard = (() => { const a = new THREE.PlaneGeometry(1.3, 1.0).translate(0, 0.5, 0).toNonIndexed(), b = new THREE.PlaneGeometry(1.3, 1.0).translate(0, 0.5, 0).rotateY(Math.PI / 2).toNonIndexed(); return mergeGeometries([a, b]); })();
    const mkFar = (items, thin, near, farC, cell, colFn) => { if (!items.length) return; const out = []; for (let i = 0; i < items.length; i += thin) { const it = items[i]; out.push({ ...it, sx: (it.sx || 1) * 1.3 }); } const n0 = VEG.length;
      const cardMat = tuft ? (() => { const m = tuft.mat.clone(); m.vertexColors = false; m.side = THREE.DoubleSide; m.alphaTest = 0.34; m.roughness = 1; m.metalness = 0; addFade(m, new THREE.Vector2(farC - 50, farC), new THREE.Vector2(near - 45, near - 20)); return m; })() : null;
      makeInst(cardMat ? farCard : farGg, cardMat || matInst({ roughness: 1, side: THREE.DoubleSide }, new THREE.Vector2(farC - 50, farC), new THREE.Vector2(near - 45, near - 20)), out, farC, false, colFn || ((c, it) => { const k = ((it.x * 5.3 + it.z * 2.9) % 1 + 1) % 1; c.setRGB(0.85 + k * 0.3, 0.9 + (1 - k) * 0.2, 0.8 + k * 0.2); }), undefined, undefined, undefined, cell);
      for (let i = n0; i < VEG.length; i++) VEG[i].userData.near = near - 45 - VEG[i].boundingSphere.radius; };   /* v613: the cones fade IN between near-45 and near-20 m (tufts fade out 25 m before their limit): a smooth swap, and the block test uses the block's radius so no part of a block pops */
    const rg = rngS(564), tIt = [], rIt = [], nT = q === 0 ? 120 : 240, nR = q === 0 ? 24 : 48;
    const SK = (arr, k) => { for (const it of arr) it.s *= k; return arr; };   /* v631: the user: 'the grass is too big, half the size': meadow tufts and reeds are 0.5 x, the hiding patches 0.6 x (a prone or crouching soldier still disappears in 0.7 - 1.1 m grass) */
    pickT(rg, tIt, nT, 9000); pickR(rg, rIt, nR, 6000); SK(tIt, 0.5); SK(rIt, 0.5);
    mkGrass(tuft, tIt, q === 0 ? 70 : 110); mkGrass(reed, rIt, q === 0 ? 110 : 160);
    { const rx = rngS(570), tX = [], rX = []; pickT(rx, tX, Math.round(nT * (MO - 1)), 45000); pickR(rx, rX, Math.round(nR * (MO - 1)), 20000); SK(tX, 0.5); SK(rX, 0.5); mkGrass(tuft, tX, (q === 0 ? 70 : 110) * 0.7); mkGrass(reed, rX, (q === 0 ? 110 : 160) * 0.7); }
    /* v684 ROADSIDE GRASS (Gojra): small dry tufts along both road edges, a few creeping onto the asphalt. ONE chunked, distance-culled instance set with the same tuft model as the meadows (nothing new to load); a weak laptop gets about half as many and a shorter draw distance, the SMOOTH tier none at all. Own random numbers: nothing else moves. */
    if (GOJRA && tuft && q !== 0) { const rr = rngS(684), rd = [], step = weak ? 9 : 5.5, bl = L.buildings || [];
      const inB = (x, z) => { for (let i = 0; i < bl.length; i++) { const B = bl[i]; if (B.w && Math.abs(x - B.x) < B.w / 2 + 1 && Math.abs(z - B.z) < B.d / 2 + 1) return true; } return false; };
      for (const r of ROADS) { const pts = r.pts || []; const hw = (r.w || 6) / 2; for (let i = 0; i + 1 < pts.length; i++) { const ax = pts[i][0], az = pts[i][1], len = Math.hypot(pts[i + 1][0] - ax, pts[i + 1][1] - az); if (len < 1) continue; const ux = (pts[i + 1][0] - ax) / len, uz = (pts[i + 1][1] - az) / len;
        for (let s = rr() * step; s < len; s += step * (0.6 + rr() * 0.8)) for (const sd of [-1, 1]) { if (rr() < 0.4) continue; const off = hw + (rr() * 1.7 - 0.5), x = ax + ux * s - uz * off * sd, z = az + uz * s + ux * off * sd; if (Math.abs(x) > H - 30 || Math.abs(z) > H - 30 || distRoad(x, z) < -0.35 || inB(x, z)) continue;
          const y = cmbH(x, z); rd.push({ x, y: y - 0.03, z, s: 0.2 + rr() * 0.2, sy: 0.7 + rr() * 0.6, r: rr() * 6.28 }); } } }
      try { window.__rgN = rd.length; } catch (e) { /* noop */ }
      mkGrass(tuft, rd, weak ? 55 : 85, undefined, undefined, (c, it) => { const k = ((it.x * 5.3 + it.z * 2.9) % 1 + 1) % 1; c.setRGB(0.78 + k * 0.3, 0.84 + (1 - k) * 0.14, 0.5 + k * 0.2); }); }
    /* v565 TALL-GRASS PATCHES (L.grass, made in combat.js): dense waist-high clumps of the same grass model, ~1 m tall so a prone or crouching player disappears in it */
    { const rp = rngS(565), pIt = [], per = q === 0 ? 125 : 215;   /* v627: +25 % tufts in the hiding patches (was 100 / 175) so a prone soldier has no gaps to be seen through */
      /* v579: the patches are 6x (dry river bed: 7x) bigger in area, so they get 3.2x (4.2x) the tufts - a little less dense than before, to keep the frame rate - and every tuft is 12 % bigger */
      for (const g of (L.grass || []).filter((o) => !o.riv)) for (let i = 0, tr = 0, nG = Math.round(per * (g.riv ? 4.2 : 3.2) * Math.min(1, (g.r / 24) ** 2)); i < nG && tr < nG * 4; tr++) {
        const a = rp() * 6.283, rr = Math.sqrt(rp()) * g.r * 0.96, x = g.x + Math.cos(a) * rr, z = g.z + Math.sin(a) * rr; if (rp() < (rr / g.r) ** 3 * 0.8 || distRoad(x, z) < 2.5 || onPad(x, z, 2) || inField(x, z, 1) || conc(x, z) > 0.6) continue;
        const y = cmbH(x, z); if (y < (g.riv ? -3.3 : 0.3)) continue; i++; pIt.push({ x, y: y - 0.05, z, s: (1.0 + rp() * 0.3) * 1.12, sx: (1.9 + rp() * 0.5) * 1.12, sy: 1.06 + rp() * 0.18, r: rp() * 6.28 }); }   /* 1.1 - 1.8 m tall (v627: a little taller), 2 - 3 m wide clumps */
      SK(pIt, 0.6); mkGrass(tuft, pIt, q === 0 ? 60 : 95, undefined, undefined, hideCol);
      mkFar(pIt, 3, q === 0 ? 60 : 95, q === 0 ? 240 : 340, 120, hideCol);
      { const rq = rngS(571), pX = [], perX = Math.round(per * (MP - 1));   /* the extra layer: the same places, 4x (laptop) / 2x (phone) more tufts, drawn up to 70 % of the distance */
        for (const g of (L.grass || []).filter((o) => !o.riv)) for (let i = 0, tr = 0, nX = Math.round(perX * (g.riv ? 4.2 : 3.2) * Math.min(1, (g.r / 24) ** 2)); i < nX && tr < nX * 4; tr++) {
          const a = rq() * 6.283, rr = Math.sqrt(rq()) * g.r * 0.98, x = g.x + Math.cos(a) * rr, z = g.z + Math.sin(a) * rr; if (rq() < (rr / g.r) ** 3 * 0.7 || distRoad(x, z) < 2.5 || onPad(x, z, 2) || inField(x, z, 1) || conc(x, z) > 0.6) continue;
          const y = cmbH(x, z); if (y < (g.riv ? -3.3 : 0.3)) continue; i++; pX.push({ x, y: y - 0.05, z, s: (0.85 + rq() * 0.25) * 1.12, sx: (1.25 + rq() * 0.6) * 1.12, sy: 0.8 + rq() * 0.2, r: rq() * 6.28 });   /* the extra tufts are a little smaller (0.8 - 1.0 m tall, 1.2 - 2 m wide): a dense carpet, but a prone camera is not walled in by one huge leaf */ }
        SK(pX, 0.6); mkGrass(tuft, pX, (q === 0 ? 60 : 95) * 0.7, undefined, undefined, hideCol); } }
    /* v582 THE WHOLE DRY RIVER BED IN TALL GRASS (the same dense grass as the patches): one strip 27 m each side of the river line along the whole map, with a few natural bald stretches (riverGap) and a clear 16 m under the bridge deck.
       Phones / weak laptops: fewer tufts per m2 and a shorter draw distance, and the strip is cut into 24 m cells so only the tufts near you are ever drawn (a long strip does not cost more than the old patches did). */
    { const rr = rngS(582), vB = [], vN = [], W = 27, dB = weak ? 0.22 : 0.35, dN = weak ? 0.16 : 0.5;
      const scatter = (out, dens, mk) => { for (let z0 = -H + 20; z0 < H - 20; z0 += 6) { const n0 = dens * 6 * 2 * W, n = Math.floor(n0) + (rr() < n0 % 1 ? 1 : 0);
        for (let i = 0; i < n; i++) { const z = z0 + rr() * 6, d = (rr() * 2 - 1) * W, e = rr(), x = riverX(z) + d; if (riverGap(z) || Math.abs(z - BRIDGE.z) < 8 || e < (Math.abs(d) / W) ** 3 * 0.75 || distRoad(x, z) < 2.5 || onPad(x, z, 2) || inField(x, z, 1) || conc(x, z) > 0.6) continue;
          const y = cmbH(x, z); if (y < -3.3) continue; out.push(mk(x, y - 0.05, z)); } } };
      scatter(vB, dB, (x, y, z) => ({ x, y, z, s: (1.0 + rr() * 0.3) * 1.12, sx: (1.9 + rr() * 0.5) * 1.12, sy: 1.0 + rr() * 0.15, r: rr() * 6.28 }));
      scatter(vN, dN, (x, y, z) => ({ x, y, z, s: (0.85 + rr() * 0.25) * 1.12, sx: (1.25 + rr() * 0.6) * 1.12, sy: 0.8 + rr() * 0.2, r: rr() * 6.28 }));
      SK(vB, 0.6); SK(vN, 0.6); mkGrass(tuft, vB, weak ? 60 : 80, null, 24, hideCol); mkGrass(tuft, vN, (weak ? 60 : 80) * 0.7, null, 24, hideCol); mkFar(vB, 5, weak ? 60 : 80, weak ? 200 : 300, 96, hideCol); } }

  // ---- grass: created cell by cell (50 m) when the player gets close, swaying in the wind
  const grassG = (() => { const gs = [], gr = rngS(3), nb = q === 0 ? 4 : 7; for (let i = 0; i < nb; i++) { const a = i / nb * Math.PI + gr() * 0.5, h = 0.22 + gr() * 0.3, w = 0.045, ox = (gr() - 0.5) * 0.4, oz = (gr() - 0.5) * 0.4, bend = (gr() - 0.5) * 0.18, ca = Math.cos(a), sa = Math.sin(a);
      const P = [[-w, 0, 0], [w, 0, 0], [bend * 0.5 - w * 0.5, h * 0.55, 0], [bend * 0.5 + w * 0.5, h * 0.55, 0], [bend, h, 0]].map(([x, y, z]) => [ox + x * ca - z * sa, y, oz + x * sa + z * ca]), t = [P[0], P[1], P[2], P[1], P[3], P[2], P[2], P[3], P[4]], pos = new Float32Array(t.length * 3), col = new Float32Array(t.length * 3);
      t.forEach((v, k) => { pos[k * 3] = v[0]; pos[k * 3 + 1] = v[1]; pos[k * 3 + 2] = v[2]; const c = lerpc([0.04, 0.09, 0.025], [0.2, 0.32, 0.07], v[1] / (h + 0.01)); col.set(c, k * 3); }); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); gs.push(g); } const m = mergeGeometries(gs); m.computeVertexNormals(); return m; })();
  const GFADE = new THREE.Vector2(40, 70), grassMat = matInst({ side: THREE.DoubleSide, roughness: 1 }, GFADE), grassFade = grassMat.onBeforeCompile;   // v613: the meadow grass cells thin out by distance too (range set below)
  grassMat.onBeforeCompile = (sh) => { grassFade(sh); sh.uniforms.uTime = uni.time; sh.vertexShader = 'uniform float uTime;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n#ifdef USE_INSTANCING\n float sw = sin(uTime * 1.7 + instanceMatrix[3].x * 0.35 + instanceMatrix[3].z * 0.27) * 0.5 + sin(uTime * 3.1 + instanceMatrix[3].z * 0.6) * 0.15;\n transformed.x += sw * 0.22 * position.y; transformed.z += sw * 0.1 * position.y;\n#endif'); };
  const GR = { cell: 50, range: q === 0 ? 52 : q === 1 ? 78 : 105, dens: q === 0 ? 0.05 : q === 1 ? 0.09 : 0.15, done: new Map(), queue: [] };
  const grassCell = (ci, cj) => {
    const x0 = -H + ci * GR.cell, z0 = -H + cj * GR.cell, gr = rngS(ci * 7919 + cj * 104729 + 1), n = Math.round(GR.cell * GR.cell * GR.dens), items = [];
    for (let i = 0; i < n; i++) { const x = x0 + gr() * GR.cell, z = z0 + gr() * GR.cell, y = cmbH(x, z); if (y < -0.1 || y > 36) continue; if (distRoad(x, z) < 1.6 || onPad(x, z, 2.5) || inField(x, z) || conc(x, z) > 0.3) continue; const dx = cmbH(x + 1.5, z) - y, dz = cmbH(x, z + 1.5) - y; if (Math.hypot(dx, dz) > 0.75) continue; const d = fbm(x * 0.04, z * 0.04, 91, 2); if (d < 0.3) continue; items.push({ x, y, z, s: 0.8 + gr() * 0.7, sy: 0.7 + d * 0.8, r: gr() * 6.28, d }); }
    if (!items.length) return null;
    const im = new THREE.InstancedMesh(grassG, grassMat, items.length); const cc = new THREE.Color();
    items.forEach((it, i) => { dummy.position.set(it.x, it.y - 0.04, it.z); dummy.rotation.set(0, it.r, 0); dummy.scale.set(it.s, it.sy, it.s); dummy.updateMatrix(); im.setMatrixAt(i, dummy.matrix); const k = fbm(it.x * 0.03 + 3, it.z * 0.03, 12, 2); cc.setRGB(0.8 + k * 0.5, 0.9 + k * 0.3, 0.6 + (1 - k) * 0.3); im.setColorAt(i, cc); });
    im.instanceMatrix.needsUpdate = true; im.computeBoundingSphere(); im.castShadow = false; im.receiveShadow = false; group.add(im); return im;
  };
  GFADE.set(GR.range - 30, GR.range);
  const NC = Math.ceil(2 * H / GR.cell);

  // ================================================================ per-frame: wind, draw-distance culling, grass streaming
  let tAcc = 0, fAcc = 0, fN = 0, ov = null, RK = 1, FOGR = 0;   // v616: FOGR = where the haze is thick: nothing behind it is drawn   // v510: RK scales the draw distance (the laptop's automatic 'ease the graphics' used to change Q.far, which this map never read)
  const stats = (dt) => { fAcc += dt; fN++; if (fAcc < 0.5) return; const r = window.__ph && window.__ph.rend, on = /[?&]stats/.test(location.search) || window.__showStats; if (on) { if (!ov) { ov = document.createElement('div'); ov.style.cssText = 'position:fixed;left:6px;top:6px;z-index:99;font:11px monospace;color:#0f0;background:#0008;padding:3px 6px;pointer-events:none;white-space:pre'; document.body.appendChild(ov); } ov.textContent = (fN / fAcc).toFixed(0) + ' fps  ' + (fAcc / fN * 1000).toFixed(1) + ' ms' + (r ? '\n' + (r.info.render.triangles / 1000).toFixed(0) + 'k tris  ' + r.info.render.calls + ' calls' : ''); } else if (ov) { ov.remove(); ov = null; } fAcc = 0; fN = 0; };
  const update = (dt, camPos) => {
    uni.time.value += dt; stats(dt); for (const ic of ICONS) { ic.rotation.y += dt * 1.3; ic.position.y = ic.userData.y0 + Math.sin(uni.time.value * 2) * 0.12; } for (const f of flags) { const p = f.geometry.attributes.position, b0 = f.userData.base, tt = uni.time.value; for (let i = 0; i < p.count; i++) { const bx = b0[i * 3], k2 = (bx + 1.7) / 3.4; p.setZ(i, Math.sin(bx * 2.6 - tt * 4.2) * 0.14 * k2); p.setY(i, b0[i * 3 + 1] - Math.sin(bx * 2.1 - tt * 3.3) * 0.04 * k2); } p.needsUpdate = true; } const cx = camPos.x - CMB.x, cz = camPos.z - CMB.z; tAcc += dt;
    for (const m of VEG) { const c = m.userData.c, d = Math.hypot(c[0] - cx, c[1] - cz); m.visible = d < (FOGR ? Math.min(m.userData.cull * RK, FOGR + 70) : m.userData.cull * RK) && d >= (m.userData.near || 0); }
    for (const m of meshes) { const c = m.userData.chunk, d = Math.hypot(c[0] - cx, c[1] - cz); m.visible = d < (FOGR ? FOGR + 25 : (q === 0 ? 300 : 460) * RK) + CH; }
    const ci0 = Math.floor((cx - GR.range + H) / GR.cell), ci1 = Math.floor((cx + GR.range + H) / GR.cell), cj0 = Math.floor((cz - GR.range + H) / GR.cell), cj1 = Math.floor((cz + GR.range + H) / GR.cell);
    for (const [k, v] of GR.done) { if (!v) continue; const [ci, cj] = k.split(',').map(Number), mx = -H + (ci + 0.5) * GR.cell, mz = -H + (cj + 0.5) * GR.cell; v.visible = Math.hypot(mx - cx, mz - cz) < GR.range + GR.cell * 0.75; }
    let made = 0;
    for (let ci = Math.max(0, ci0); ci <= Math.min(NC - 1, ci1) && made < 1; ci++) for (let cj = Math.max(0, cj0); cj <= Math.min(NC - 1, cj1) && made < 1; cj++) {
      const k = ci + ',' + cj; if (GR.done.has(k)) continue; const mx = -H + (ci + 0.5) * GR.cell, mz = -H + (cj + 0.5) * GR.cell; if (Math.hypot(mx - cx, mz - cz) > GR.range + GR.cell * 0.5) continue;
      GR.done.set(k, grassCell(ci, cj)); made++;
    }
  };
  // build the first grass cells now so the ground is not bald when the match starts
  const warm = (camPos) => { const cx = camPos.x - CMB.x, cz = camPos.z - CMB.z; for (let ci = Math.floor((cx - 60 + H) / GR.cell); ci <= Math.floor((cx + 60 + H) / GR.cell); ci++) for (let cj = Math.floor((cz - 60 + H) / GR.cell); cj <= Math.floor((cz + 60 + H) / GR.cell); cj++) { const k = ci + ',' + cj; if (ci < 0 || cj < 0 || ci >= NC || cj >= NC || GR.done.has(k)) continue; GR.done.set(k, grassCell(ci, cj)); } };
  // v485: four Punjabi lines PAINTED straight on walls (big white brush letters, no board): for every wall of every big building the largest empty patch between its doors and windows is found, and the four best patches - spread over the map - get one line each. ONE 1024 px picture and ONE mesh for all four = one draw call
  try { const TXT = ['\u0627\u0648 \u062E\u06CC\u0631\u2026!', '\u0646\u067E \u06A9\u06D2 \u0631\u06A9\u06BE \uD83D\uDC4D', '\u062C\u0627 \u0648\u06D2\u2026', '\u0627\u0650\u062F\u06BE\u0631 \u06A9\u06CC \u0648\u06CC\u06A9\u06BE \u0631\u06C1\u06CC\u0627 \u0648\u0627\u06BA'];
    const cand = [], candIn = [];
    for (const B of L.buildings) { if (B.kind === 'clinic') continue; for (const inn of [false, true]) { const Hh = inn ? B.fh : (B.fl === 1 ? B.fh : (B.top || B.fh * B.fl));
      for (const s of ['N', 'S', 'E', 'W']) { const len = s === 'N' || s === 'S' ? B.w : B.d; if (len < 12 || Hh < 5) continue;
        const ops = (B.openings || []).filter((o) => o.s === s).map((o) => ({ x0: o.c - o.hw - 0.4, x1: o.c + o.hw + 0.4, y0: o.y0 - 0.35, y1: o.y1 + 0.35 }));
        const xs = [-len / 2 + 0.6, len / 2 - 0.6, ...ops.flatMap((o) => [o.x0, o.x1])].filter((v) => v >= -len / 2 + 0.6 && v <= len / 2 - 0.6).sort((p, r) => p - r), ys = [0.7, Hh - 0.45, ...ops.flatMap((o) => [o.y0, o.y1])].filter((v) => v >= 0.7 && v <= Hh - 0.45).sort((p, r) => p - r);
        let best = null; for (let i = 0; i < xs.length; i++) for (let j = i + 1; j < xs.length; j++) for (let p = 0; p < ys.length; p++) for (let r = p + 1; r < ys.length; r++) { const x0 = xs[i], x1 = xs[j], y0 = ys[p], y1 = ys[r]; if (ops.some((o) => o.x0 < x1 - 1e-6 && o.x1 > x0 + 1e-6 && o.y0 < y1 - 1e-6 && o.y1 > y0 + 1e-6)) continue; const th = Math.min(y1 - y0, (x1 - x0) / 4); if (!best || th > best.th) best = { th, x0, x1, y0, y1 }; }
        if (best && best.th >= (inn ? 1.7 : 2.6)) (inn ? candIn : cand).push({ B, s, th: best.th, cx: (best.x0 + best.x1) / 2, cy: (best.y0 + best.y1) / 2, inn }); } } }   // (inn = the INSIDE face of the same wall, ground floor only)
    const nOut = TXT.length; { const used = new Set(), inPk = []; for (let g = candIn.length; g > 1; g--) { const j = Math.floor(Math.random() * g); [candIn[g - 1], candIn[j]] = [candIn[j], candIn[g - 1]]; } for (const P of candIn) { if (used.has(P.B) || inPk.length >= 5) continue; used.add(P.B); inPk.push(P); } var innerPicks = inPk; }   /* v486: five random rooms get a line on their INSIDE wall too */
    cand.sort((p, r) => r.th - p.th); const picks = cand.splice(0, 1);
    while (picks.length < TXT.length && cand.length) { let bi = 0, bs = -1; cand.forEach((P, i) => { const dm = Math.min(...picks.map((Q) => Math.hypot(Q.B.x - P.B.x, Q.B.z - P.B.z))); const sc = Math.min(dm, 160) * P.th; if (sc > bs) { bs = sc; bi = i; } }); picks.push(cand.splice(bi, 1)[0]); }   // big letters AND far apart
    const CW = 1024, RH = 256, cv = document.createElement('canvas'); cv.width = CW; cv.height = RH * TXT.length; const cx = cv.getContext('2d');
    const paint = () => { cx.clearRect(0, 0, cv.width, cv.height); cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.lineJoin = 'round'; try { cx.direction = 'rtl'; } catch (e) { /* old browser */ }
      TXT.forEach((t, k) => { let fs = 150; const F = (s) => '700 ' + s + 'px "Noto Nastaliq Urdu", "Jameel Noori Nastaleeq", "Noto Naskh Arabic", "Geeza Pro", Tahoma, Arial, sans-serif'; cx.font = F(fs); const wd = cx.measureText(t).width; if (wd > CW - 60) { fs = Math.floor(fs * (CW - 60) / wd); cx.font = F(fs); }
        const y = k * RH + RH * 0.47; cx.lineWidth = 16; cx.strokeStyle = 'rgba(12,14,12,.9)'; cx.strokeText(t, CW / 2, y); cx.fillStyle = '#fbf7ea'; cx.fillText(t, CW / 2, y); }); };
    paint(); const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 4;
    try { if (document.fonts && document.fonts.load) document.fonts.load('700 150px "Noto Nastaliq Urdu"', TXT.join(' ')).then(() => { paint(); tx.needsUpdate = true; }).catch(() => {}); } catch (e) { /* the system font stays */ }
    const pos = [], uv = [], idx = [];
    picks.sort((p, r) => r.th - p.th); const ROW = TXT.map((t, i) => i).sort((p, r) => TXT[r].length - TXT[p].length);   // the longest line goes on the biggest patch
    picks.forEach((P, pk) => { const k = ROW[pk], B = P.B, s = P.s, hw = P.th * 2, y0 = B.fy + P.cy - P.th / 2, y1 = y0 + P.th, o = 0.24;   /* the walls are 0.4 thick, centred on the building edge: 0.2 is the outer face */
      // (a, c) = the left and right ends as SEEN from outside; "cx" runs along the wall the same way the openings are stored (+x for N / S walls, +z for E / W walls)
      let a, c; if (s === 'S') { const z = B.z + B.d / 2 + o; a = [B.x + P.cx - hw, z]; c = [B.x + P.cx + hw, z]; } else if (s === 'N') { const z = B.z - B.d / 2 - o; a = [B.x + P.cx + hw, z]; c = [B.x + P.cx - hw, z]; } else if (s === 'E') { const x = B.x + B.w / 2 + o; a = [x, B.z + P.cx + hw]; c = [x, B.z + P.cx - hw]; } else { const x = B.x - B.w / 2 - o; a = [x, B.z + P.cx - hw]; c = [x, B.z + P.cx + hw]; }
      const n = pos.length / 3, v0 = 1 - (k + 1) / TXT.length, v1 = 1 - k / TXT.length; pos.push(a[0], y0, a[1], c[0], y0, c[1], c[0], y1, c[1], a[0], y1, a[1]); uv.push(0, v0, 1, v0, 1, v1, 0, v1); idx.push(n, n + 1, n + 2, n, n + 2, n + 3); });
    innerPicks.forEach((P) => { const k = Math.floor(Math.random() * TXT.length), B = P.B, s = P.s, hw = P.th * 2, y0 = B.fy + P.cy - P.th / 2, y1 = y0 + P.th, o = 0.24;   // the inside face: same wall, the ends swap (seen from inside) and the picture sits 0.24 INSIDE the building edge
      let a, c; if (s === 'S') { const z = B.z + B.d / 2 - o; a = [B.x + P.cx + hw, z]; c = [B.x + P.cx - hw, z]; } else if (s === 'N') { const z = B.z - B.d / 2 + o; a = [B.x + P.cx - hw, z]; c = [B.x + P.cx + hw, z]; } else if (s === 'E') { const x = B.x + B.w / 2 - o; a = [x, B.z + P.cx - hw]; c = [x, B.z + P.cx + hw]; } else { const x = B.x - B.w / 2 + o; a = [x, B.z + P.cx + hw]; c = [x, B.z + P.cx - hw]; }
      const n = pos.length / 3, v0 = 1 - (k + 1) / TXT.length, v1 = 1 - k / TXT.length; pos.push(a[0], y0, a[1], c[0], y0, c[1], c[0], y1, c[1], a[0], y1, a[1]); uv.push(0, v0, 1, v0, 1, v1, 0, v1); idx.push(n, n + 1, n + 2, n, n + 2, n + 3); });
    const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); wg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); wg.setIndex(idx);
    const wm = new THREE.Mesh(wg, new THREE.MeshBasicMaterial({ map: tx, transparent: true, alphaTest: 0.25, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })); wm.name = 'wall-text'; wm.frustumCulled = false; wm.renderOrder = 2; wm.material.side = THREE.DoubleSide; group.add(wm);
  } catch (e) { /* the wall writing is decoration only */ }
  try { const wp = buildWallPics(L, 14); group.add(wp); window.__wallPics = wp.userData.placed; } catch (e) { /* the pictures are only decoration */ }
  return { group, update, warm, village: vparts, quality: q, propsOk: !!propDim('ladder'), setRange: (k) => { RK = Math.max(0.5, Math.min(1, k)); }, setFog: (d) => { FOGR = d; } };
}
// how concrete the ground is at (x, z): 1 round the buildings and in big paved patches, 0 on open meadow
const conc = (x, z) => { if (GOJRA) return Math.max(GJ.urbanAt(x, z) * (1 - GJ.grassAt(x, z)), VILLAGE_ON ? villageGround(x, z) : 0, yardAt(x, z, 1.5), scrapAt(x, z, 1.5)); let c = onPad(x, z, 7) ? 1 : onPad(x, z, 14) ? 0.6 : 0; const f = fbm(x * 0.013 + 40, z * 0.013 - 17, 91, 3); c = Math.max(c, smooth(0.46, 0.58, f) * 0.95 * (1 - smooth(0.2, 0.55, hillCover(x, z)))); return c * (1 - grassSite(x, z)); };   /* v631: no concrete on the old school site */
const flags = [], ICONS = [];
const urduFam = '"GameUrdu","Noto Nastaliq Urdu","Jameel Noori Nastaleeq","Urdu Typesetting","Noto Naskh Arabic","Segoe UI",Tahoma,Arial,sans-serif';
const signTex = (txt, bg, fg, w, h, kind) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d');
  const tex = () => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
  if (kind === 3) {   // a white sign board with Urdu writing (right to left), redrawn once the fonts are ready
    const t = tex(), draw = () => { g.clearRect(0, 0, w, h); g.fillStyle = '#f7f4ec'; g.fillRect(0, 0, w, h); g.strokeStyle = '#1a2f73'; g.lineWidth = 7; g.strokeRect(4, 4, w - 8, h - 8); g.lineWidth = 2; g.strokeRect(16, 16, w - 32, h - 32);
      g.fillStyle = '#10256b'; g.direction = 'rtl'; g.textAlign = 'center'; g.textBaseline = 'middle'; let px = Math.round(h * 0.66); g.font = 'bold ' + px + 'px ' + urduFam; while (g.measureText(txt).width > w - 70 && px > 20) { px -= 4; g.font = 'bold ' + px + 'px ' + urduFam; }
      g.fillText(txt, w / 2, h / 2 + h * 0.03); t.needsUpdate = true; };
    draw(); if (document.fonts && document.fonts.ready) document.fonts.ready.then(draw); return t; }
  if (kind === 4) {   // grey rolling shutter
    g.fillStyle = '#8b939b'; g.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 7) { g.fillStyle = y % 14 ? '#7d858d' : '#9aa2aa'; g.fillRect(0, y, w, 3); } g.fillStyle = '#5d646b'; g.fillRect(0, h - 8, w, 8); return tex(); }
  if (kind === 5) {   // an arched panel with a cracked stone pattern (transparent outside the arch)
    const r = w / 2; g.beginPath(); g.moveTo(0, h); g.lineTo(0, r); g.arc(r, r, r, Math.PI, 0); g.lineTo(w, h); g.closePath(); g.fillStyle = '#d8bc92'; g.fill(); g.save(); g.clip();
    g.strokeStyle = '#bd9d72'; g.lineWidth = 1.5; let s = 7; const rn = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
    for (let i = 0; i < 34; i++) { g.beginPath(); let x = rn() * w, y = rn() * h; g.moveTo(x, y); for (let k = 0; k < 3; k++) { x += (rn() - 0.5) * 36; y += (rn() - 0.5) * 36; g.lineTo(x, y); } g.stroke(); }
    g.restore(); g.strokeStyle = '#b08a5c'; g.lineWidth = 5; g.beginPath(); g.moveTo(2, h); g.lineTo(2, r); g.arc(r, r, r - 2, Math.PI, 0); g.lineTo(w - 2, h); g.stroke(); return tex(); }
  g.fillStyle = bg; g.fillRect(0, 0, w, h); g.strokeStyle = kind === 1 ? '#ffffff' : '#b0a890'; g.lineWidth = 4; g.strokeRect(5, 5, w - 10, h - 10);
  g.fillStyle = fg; g.strokeStyle = fg; if (kind === 1) { g.font = '900 ' + Math.round(h * 0.5) + 'px Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, w / 2, h / 2 + 3, w - 30); }
  else { g.lineWidth = Math.max(3, h * 0.04); g.lineCap = 'round'; const rows = h > 100 ? 2 : 1; for (let r = 0; r < rows; r++) { g.beginPath(); let x = w - 30; const y = h / (rows + 1) * (r + 1); g.moveTo(x, y); while (x > 40) { const l = 14 + ((x * 7 + r * 13) % 22); g.bezierCurveTo(x - l * 0.3, y - h * 0.16, x - l * 0.7, y + h * 0.13, x - l, y + ((x * 3) % 9) - 4); x -= l; if (((x * 5) | 0) % 4 === 0) { g.moveTo(x + 4, y - h * 0.15); g.lineTo(x + 4, y - h * 0.22); g.moveTo(x - l * 0.3, y); } } g.stroke(); } }
  return tex(); };
/* v634 shop name board: two lines for long names, big white letters on a bright panel; road-name board: dark blue, big white letters */
const boardTex = (name, bg, w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.fillStyle = bg; g.fillRect(0, 0, w, h); g.strokeStyle = '#ffffff'; g.lineWidth = 8; g.strokeRect(8, 8, w - 16, h - 16);
  const words = name.split(' '); let lines = [name]; if (name.length > 11 && words.length > 1) { let best = 1e9; for (let k = 1; k < words.length; k++) { const a = words.slice(0, k).join(' '), b = words.slice(k).join(' '), d = Math.abs(a.length - b.length); if (d < best) { best = d; lines = [a, b]; } } }
  g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.textBaseline = 'middle'; let px = lines.length > 1 ? 98 : 120; const fit = () => { g.font = '900 ' + px + 'px Arial, Helvetica, sans-serif'; return Math.max(...lines.map((l) => g.measureText(l).width)); }; while (fit() > w - 50 && px > 24) px -= 4;
  lines.forEach((l, i) => g.fillText(l, w / 2, h / 2 + (i - (lines.length - 1) / 2) * px * 1.06 + px * 0.04)); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
const RBT = new Map();
const roadBoardTex = (txt) => { if (RBT.has(txt)) return RBT.get(txt); const w = 1024, h = 192, c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.fillStyle = '#0d3f8f'; g.fillRect(0, 0, w, h); g.strokeStyle = '#ffffff'; g.lineWidth = 10; g.strokeRect(9, 9, w - 18, h - 18); g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.textBaseline = 'middle'; let px = 120; const fit = () => { g.font = '900 ' + px + 'px Arial, Helvetica, sans-serif'; return g.measureText(txt).width; }; while (fit() > w - 70 && px > 28) px -= 4; g.fillText(txt, w / 2, h / 2 + 5); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; RBT.set(txt, t); return t; };
const flagTex = (k) => { const c = document.createElement('canvas'); c.width = 340; c.height = 220; const g = c.getContext('2d'), W = 340, Hh = 220;
  const star = (cx, cy, r, col) => { g.fillStyle = col; g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.4 : r; g.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); } g.fill(); };
  if (k === 'pk') { g.fillStyle = '#01411c'; g.fillRect(0, 0, W, Hh); g.fillStyle = '#fff'; g.fillRect(0, 0, W / 4, Hh); g.fillStyle = '#fff'; g.beginPath(); g.arc(W * 0.62, Hh / 2, 62, 0, 7); g.fill(); g.fillStyle = '#01411c'; g.beginPath(); g.arc(W * 0.62 + 20, Hh / 2 - 6, 52, 0, 7); g.fill(); star(W * 0.69, Hh * 0.38, 22, '#fff'); }
  else if (k === 'us') { for (let i = 0; i < 13; i++) { g.fillStyle = i % 2 ? '#fff' : '#b22234'; g.fillRect(0, i * Hh / 13, W, Hh / 13 + 1); } g.fillStyle = '#3c3b6e'; g.fillRect(0, 0, W * 0.4, Hh * 7 / 13); g.fillStyle = '#fff'; for (let r = 0; r < 5; r++) for (let q2 = 0; q2 < 6; q2++) { g.beginPath(); g.arc(14 + q2 * 21 + (r % 2) * 10, 14 + r * 20, 3.4, 0, 7); g.fill(); } }
  else { g.fillStyle = '#000'; g.fillRect(0, 0, W, Hh / 3); g.fillStyle = '#fff'; g.fillRect(0, Hh / 3, W, Hh / 3); g.fillStyle = '#007a3d'; g.fillRect(0, Hh * 2 / 3, W, Hh / 3 + 1); g.fillStyle = '#ce1126'; g.beginPath(); g.moveTo(0, 0); g.lineTo(W * 0.38, Hh / 2); g.lineTo(0, Hh); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
