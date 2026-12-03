// v643 THE PUBG-STYLE STREET BLOCK (Gojra map only): looks. combat.js builds the houses (kind 'pub2', collision, stairs, loot) and the outdoor solids; this file only draws:
//   the clay-tile pitched roofs with plaster gable ends, a concrete plinth and a floor band round every house, white window frames with iron bars, brick chimneys,
//   jersey barriers, broken concrete yard walls, corrugated sheds, power poles with wires, blue tarps and bare dirt patches.
// Textures are real CC0 photos (models/pubg/*.jpg, see LICENSE.txt there); every piece goes into the shared merged batches (one draw call per material and 100 m chunk).
import * as THREE from 'three';

const rr = (s) => () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
const tris = (vs) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(vs.flat(), 3)); g.computeVertexNormals(); return g; };
const quad = (a, b, c, d) => [a, b, c, a, c, d];

// ---------------------------------------------------------------- v668 damage, roof props and ruins (the stone town)
const rbox = (B, mat, cx, y0, cz, w, h, d, ry, col, jit = 0.03) => { const g = new THREE.BoxGeometry(w, h, d); g.rotateY(ry); g.translate(cx, y0 + h / 2, cz); B.add(mat, g, col, jit); };
const rcyl = (B, mat, cx, y0, cz, r, h, col, seg = 10) => { const g = new THREE.CylinderGeometry(r, r, h, seg); g.translate(cx, y0 + h / 2, cz); B.add(mat, g, col, 0.03); };
/* props on a flat roof (y0 = the roof slab top): the data comes from combat.js (it also made the solids) */
function roofPropsDraw(B, list, y0) {
  for (const p of list) {
    if (p.k === 'ac') { rbox(B, 'trim', p.x, y0 + 0.12, p.z, p.w, 0.72, p.d, p.ry, '#cfd2d4'); rbox(B, 'trim', p.x, y0, p.z, p.w * 0.8, 0.12, p.d * 0.8, p.ry, '#4a4d52', 0); { const g = new THREE.CylinderGeometry(0.27, 0.27, 0.05, 12); g.translate(p.x, y0 + 0.87, p.z); B.add('trim', g, '#2b2d31', 0); } rbox(B, 'trim', p.x + Math.cos(p.ry) * p.w * 0.51, y0 + 0.5, p.z - Math.sin(p.ry) * p.w * 0.51, 0.03, 0.4, p.d * 0.7, p.ry, '#6a6e73', 0); }
    else if (p.k === 'crate') { rbox(B, 'wood', p.x, y0, p.z, p.w, p.h, p.d, p.ry, '#9a7448', 0.05); rbox(B, 'wood', p.x + 0.4, y0 + p.h, p.z - 0.2, 0.6, 0.25, 0.6, p.ry + 0.5, '#8b6a42', 0.05); }
    else if (p.k === 'drum') { rcyl(B, 'metal', p.x, y0, p.z, 0.35, 0.95, '#8a3a2a'); rcyl(B, 'metal', p.x, y0 + 0.95, p.z, 0.37, 0.04, '#5b2a20'); }
    else if (p.k === 'dish') { rbox(B, 'trim', p.x, y0, p.z, 0.4, 0.08, 0.4, 0, '#7a7d82', 0); rcyl(B, 'trim', p.x, y0 + 0.08, p.z, 0.04, 1.2, '#8b8e92', 6); { const g = new THREE.CylinderGeometry(0.5, 0.2, 0.1, 14); g.rotateX(1.15); g.rotateY(p.ry); g.translate(p.x, y0 + 1.4, p.z); B.add('trim', g, '#dcdedf', 0); } }
    else if (p.k === 'mast') { rbox(B, 'trim', p.x, y0, p.z, 0.4, 0.15, 0.4, 0, '#7a7d82', 0); rcyl(B, 'trim', p.x, y0 + 0.15, p.z, 0.035, 3.3, '#9a9da1', 6); for (const [yy, ww] of [[2.7, 1.1], [3.1, 0.8], [3.4, 0.5]]) rbox(B, 'trim', p.x, y0 + yy, p.z, ww, 0.025, 0.025, p.ry, '#9a9da1', 0); }
    else if (p.k === 'hut') { rbox(B, 'pconc', p.x, y0, p.z, p.w, p.h, p.d, 0, '#d9d5c9', 0.03); rbox(B, 'pconc', p.x, y0 + p.h, p.z, p.w + 0.3, 0.12, p.d + 0.3, 0, '#c9c5bb', 0.02); rbox(B, 'trim', p.x, y0, p.z + p.d / 2 - 0.02, 0.9, 1.9, 0.06, 0, '#2b2d31', 0); }
  }
}
/* a crack mark: a thin dark zig-zag ribbon on a wall face (origin (ox, oz), tangent (ux, uz) along the wall, outward normal (nx, nz)); pts = [t, y] pairs */
function crackRibbon(B, ox, oz, ux, uz, nx, nz, pts, w, col = '#2c2824') {
  const pos = [], P = (t, y, o) => [ox + ux * t + nx * o, y, oz + uz * t + nz * o];
  for (let i = 0; i + 1 < pts.length; i++) {
    const [t0, y0] = pts[i], [t1, y1] = pts[i + 1], dt = t1 - t0, dy = y1 - y0, L = Math.hypot(dt, dy) || 1, pt = -dy / L * w * (1 - i / (pts.length + 1) * 0.6) / 2, py = dt / L * w * (1 - i / (pts.length + 1) * 0.6) / 2;
    const a = P(t0 - pt, y0 - py, 0.018), b = P(t0 + pt, y0 + py, 0.018), c = P(t1 + pt, y1 + py, 0.018), d = P(t1 - pt, y1 - py, 0.018);
    // winding so the face looks along (nx, nz)
    const e1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], e2 = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], cx = e1[1] * e2[2] - e1[2] * e2[1], cz = e1[0] * e2[1] - e1[1] * e2[0];
    if (cx * nx + cz * nz >= 0) pos.push(...a, ...b, ...c, ...a, ...c, ...d); else pos.push(...a, ...c, ...b, ...a, ...d, ...c);
  }
  if (pos.length) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); B.add('trim', g, col, 0); }
}
/* an irregular patch of broken (cracked) stone laid on a wall face, a few cm proud of it */
function stonePatch(B, ox, oz, ux, uz, nx, nz, ct, cy, rw, rh, R) {
  const N = 7, pos = [], P = (t, y) => [ox + ux * t + nx * 0.014, y, oz + uz * t + nz * 0.014], ring = [];
  for (let i = 0; i < N; i++) { const a = i / N * Math.PI * 2, k = 0.62 + 0.38 * R(); ring.push([ct + Math.cos(a) * rw * k, cy + Math.sin(a) * rh * k]); }
  for (let i = 0; i < N; i++) { const a = P(ct, cy), b = P(...ring[i]), c = P(...ring[(i + 1) % N]); const e1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], e2 = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], cx = e1[1] * e2[2] - e1[2] * e2[1], cz = e1[0] * e2[1] - e1[1] * e2[0]; if (cx * nx + cz * nz >= 0) pos.push(...a, ...b, ...c); else pos.push(...a, ...c, ...b); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); B.add('pcrack', g, '#a9a08c', 0.03);
}
/* the stone house's damage: lighter corner stones, 3 - 5 cracks and 1 - 2 patches of broken stone, kept clear of every door / window */
function stoneDamage(b, B, R) {
  const hx = b.w / 2, hz = b.d / 2, fy = b.fy, top = fy + (b.top || 3.4);
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const ex = b.x + sx * (hx + 0.2), ez = b.z + sz * (hz + 0.2); B.box('pstone', Math.min(ex, ex + sx * -0.5) - (sx > 0 ? 0 : 0.05), fy - 0.1, Math.min(ez, ez + sz * -0.5) - (sz > 0 ? 0 : 0.05), Math.max(ex, ex + sx * -0.5) + (sx > 0 ? 0.05 : 0), top, Math.max(ez, ez + sz * -0.5) + (sz > 0 ? 0.05 : 0), '#d9d2c0', 0.02); }   // darker corner stones, 5 cm proud of the wall
  const fx = hx + 0.2, fz = hz + 0.2, SIDES = { N: [b.x, b.z - fz, 1, 0, 0, -1, b.w], S: [b.x, b.z + fz, 1, 0, 0, 1, b.w], W: [b.x - fx, b.z, 0, 1, -1, 0, b.d], E: [b.x + fx, b.z, 0, 1, 1, 0, b.d] };   // the walls are drawn 0.2 m outside the nominal box
  const free = (sd, t, r) => !b.openings.some((o) => o.s === sd && Math.abs(o.c - t) < o.hw + r);
  const ids = ['N', 'S', 'W', 'E'];
  let made = 0; const n = 5 + Math.floor(R() * 3), np = 2 + Math.floor(R() * 2);
  for (let k = 0; k < (n + np) * 2; k++) {
    if (made >= n + np) break;
    const sd = ids[Math.floor(R() * 4)], [cx, cz, ux, uz, nx, nz, len] = SIDES[sd], t = (R() * 2 - 1) * (len / 2 - 1.2), patch = made >= n;
    if (!free(sd, t, patch ? 1.2 : 0.9)) continue;
    made++;
    const y0 = fy + 0.7 + R() * Math.max(0.5, (top - fy) - 2.6);   // t is an offset from the wall centre
    if (patch) { stonePatch(B, cx, cz, ux, uz, nx, nz, t, y0 + 0.6, 0.6 + R() * 0.5, 0.45 + R() * 0.35, R); continue; }
    const pts = [[t, y0 + 1.5 + R() * 0.8]]; let tc = t, yc = pts[0][1]; const segs = 5 + Math.floor(R() * 3);
    for (let i = 0; i < segs; i++) { tc += (R() - 0.5) * 0.45; yc -= 0.3 + R() * 0.28; pts.push([tc, yc]); }
    crackRibbon(B, cx, cz, ux, uz, nx, nz, pts, 0.1);
    if (R() < 0.7) { const j = 2 + Math.floor(R() * 2), br = [pts[j]]; let bt = pts[j][0], by = pts[j][1]; const dir = R() < 0.5 ? 1 : -1; for (let i = 0; i < 3; i++) { bt += dir * (0.18 + R() * 0.25); by -= 0.08 + R() * 0.2; br.push([bt, by]); } crackRibbon(B, cx, cz, ux, uz, nx, nz, br, 0.045); }
  }
}
/* a chunk-by-chunk broken parapet for the stone houses (called from battlemap.js): a roof edge with missing and lowered pieces. solid = the edge is a real 1.1 m solid (a roof you can reach): then it only gets a few low spots */
export function stoneParapet(B, mat, x0, y0, z0, x1, y1, z1, col, solid, seed) {
  const R = rr(Math.floor(Math.abs(x0 * 13 + z0 * 7 + seed * 3) * 10) + 5), alZ = (z1 - z0) > (x1 - x0), L = alZ ? z1 - z0 : x1 - x0, n = Math.max(1, Math.round(L / 1.7)), ph = y1 - y0;
  for (let i = 0; i < n; i++) {
    const t0 = i / n, t1 = (i + 1) / n, hh = solid ? ph * (R() < 0.18 ? 0.72 : 0.9 + R() * 0.1) : ph * (R() < 0.22 ? 0 : R() < 0.35 ? 0.3 + R() * 0.25 : 0.7 + R() * 0.3);
    if (hh < 0.12) continue;
    if (alZ) B.box(mat, x0, y0, z0 + L * t0, x1, y0 + hh, z0 + L * t1 - 0.02, col, 0.04); else B.box(mat, x0 + L * t0, y0, z0, x0 + L * t1 - 0.02, y0 + hh, z1, col, 0.04);
  }
}
/* v668 the free-standing ruins (gojra.js makeRuins): stone chunks, fallen blocks, crack marks */
function ruinsDraw(B, RU, cmbH) {
  const R = rr(668668);
  for (const [x0, z0, x1, z1, h, m] of RU.chunks) { const gy = cmbH((x0 + x1) / 2, (z0 + z1) / 2); B.box(m === 'c' ? 'pcrack' : 'pstone', x0, gy - 0.4, z0, x1, gy + h, z1, m === 'c' ? '#b3ab9a' : ['#cfc6b2', '#c2b9a5', '#d6cdb9'][Math.floor(R() * 3)], 0.06); }
  for (const [x, z, s, ry] of RU.rubble) { const gy = cmbH(x, z); rbox(B, 'pstone', x, gy - 0.05, z, s * 1.3, s * 0.8, s, ry, '#c4bba7', 0.06); }
  for (const [cx, cz, nx, nz, h, sd, T] of RU.cracks) {
    const gy = cmbH(cx, cz), ux = nz !== 0 ? 1 : 0, uz = nx !== 0 ? 1 : 0, ox = cx + nx * T, oz = cz + nz * T, pts = [[(R() - 0.5) * 0.3, gy + h - 0.08]]; let tc = pts[0][0], yc = pts[0][1];
    for (let i = 0; i < 5; i++) { tc += (R() - 0.5) * 0.4; yc -= 0.25 + R() * 0.25; if (yc < gy + 0.1) break; pts.push([tc, yc]); }
    crackRibbon(B, ox, oz, ux, uz, nx, nz, pts, 0.1, '#1f1b17'); void sd;
  }
}

// ---------------------------------------------------------------- one house
export function pubgHouse(b, B, q) {
  const hx = b.w / 2, hz = b.d / 2, fy = b.fy, top = fy + (b.top || 6.4), y0 = top + 0.3, hipR = b.roof === 'hip', rh = Math.min(b.w, b.d) * (hipR ? 0.3 : 0.26), over = 0.55, hy = y0 + rh;
  const along = b.w >= b.d, stone = b.pm === 's', brick = b.pm === 'b', wallMat = stone ? 'pstone' : brick ? 'pbrick' : 'pplaster', rc = b.rc || '#ffe6d6', R = rr(Math.floor(b.x * 31 + b.z * 17) >>> 0);
  // ---- v650 the HIP (pyramid) roof: four clay-tile planes (two trapezoids and two triangles) meeting at a short ridge, fascia all round, a chimney
  if (hipR) {
    const a = b.x - hx - over, e = b.x + hx + over, c = b.z - hz - over, d = b.z + hz + over, per = Math.min(e - a, d - c) / 2, mx = b.x, mz = b.z, rx = (e - a) / 2 - per, rz = (d - c) / 2 - per;   // the ridge runs from (mx - rx, mz - rz) to (mx + rx, mz + rz); one of rx / rz is 0
    const P1 = [mx - rx, hy, mz - rz], P2 = [mx + rx, hy, mz + rz], A = [a, y0, c], Bq = [e, y0, c], C = [e, y0, d], D = [a, y0, d];
    const p = rz > 0.001 ? [A, Bq, P1, ...quad(D, A, P1, P2), ...quad(Bq, C, P2, P1), C, D, P2] : [...quad(A, Bq, P2, P1), Bq, C, P2, ...quad(C, D, P1, P2), D, A, P1];   // ridge along z: two triangles (north / south) + two trapezoids; otherwise (ridge along x or a pyramid) two trapezoids + two triangles
    B.add('proof', tris(p), rc, 0.05, false);
    for (const [x0, z0, x1, z1] of [[a, c, e, c + 0.07], [a, d - 0.07, e, d], [a, c, a + 0.07, d], [e - 0.07, c, e, d]]) B.box('trim', x0, y0 - 0.03, z0, x1, y0 + 0.12, z1, '#f2efe6', 0);
    if (rx >= rz) B.box('trim', mx - rx - 0.1, hy - 0.02, mz - 0.12, mx + rx + 0.1, hy + 0.1, mz + 0.12, '#b5603f', 0); else B.box('trim', mx - 0.12, hy - 0.02, mz - rz - 0.1, mx + 0.12, hy + 0.1, mz + rz + 0.1, '#b5603f', 0);
    if (R() < 0.6) { const cx = mx + (rx > rz ? (R() - 0.5) * rx : 0), cz = mz + (rz >= rx ? (R() - 0.5) * rz : 0); B.box('pbrick', cx - 0.45, y0 + 0.2, cz - 0.45, cx + 0.45, hy + 1.2, cz + 0.45, '#ffd2b8', 0.04); B.box('pconc', cx - 0.6, hy + 1.2, cz - 0.6, cx + 0.6, hy + 1.35, cz + 0.6, '#9a978f', 0); }
  } else if (b.roof === 'flat') {   // ---- v650 the FLAT roof (the parapet itself is drawn in battlemap.js): a concrete coping on top of it, a water tank on a brick stand where the roof is closed
    const ph = b.roofHole ? 1.1 : 0.55, ry = y0 + ph, o2 = 0.36, X0 = b.x - hx - o2, X1 = b.x + hx + o2, Z0 = b.z - hz - o2, Z1 = b.z + hz + o2, cp = (x0, z0, x1, z1) => B.box('pconc', x0, ry, z0, x1, ry + 0.1, z1, '#d9d5c9', 0.02);
    if (!stone && !b.vil) { cp(X0, Z0, X1, Z0 + 0.66); cp(X0, Z1 - 0.66, X1, Z1); cp(X0, Z0, X0 + 0.66, Z1);
      if (b.roofHole) { cp(X1 - 0.66, Z0, X1, b.z - 2.2); cp(X1 - 0.66, b.z + 2.2, X1, Z1); } else cp(X1 - 0.66, Z0, X1, Z1); }   // v668: no coping on the stone houses
    if (b.tankAt) { const t = b.tankAt, ya = y0, g = new THREE.CylinderGeometry(0.78, 0.78, 1.25, 14); g.translate(t.x, ya + 0.9 + 0.62, t.z);
      B.box('pbrick', t.x - 0.9, ya, t.z - 0.9, t.x + 0.9, ya + 0.9, t.z + 0.9, '#d9b9a0', 0.03); B.add('trim', g, '#202327', 0);
      const lid = new THREE.CylinderGeometry(0.5, 0.5, 0.12, 12); lid.translate(t.x, ya + 0.9 + 1.31, t.z); B.add('trim', lid, '#2e3238', 0);
      B.box('trim', t.x + 0.9, ya + 0.1, t.z - 0.03, t.x + 1.5, ya + 0.14, t.z + 0.03, '#6c7075', 0); }
    if (b.roofProps) roofPropsDraw(B, b.roofProps, y0);   // v668: air-conditioners, crates, a drum, a dish, an aerial mast, a stair hut
  }
  // ---- the pitched roof (two clay-tile planes with an overhang) + the two gable ends in wall material
  if (!hipR && b.roof !== 'flat') { const a = b.x - hx - over, e = b.x + hx + over, c = b.z - hz - over, d = b.z + hz + over, mx = b.x, mz = b.z;
    let p;
    if (along) p = [...quad([a, y0, c], [e, y0, c], [e, hy, mz], [a, hy, mz]), ...quad([a, y0, d], [a, hy, mz], [e, hy, mz], [e, y0, d])];
    else p = [...quad([a, y0, c], [mx, hy, c], [mx, hy, d], [a, y0, d]), ...quad([e, y0, c], [e, y0, d], [mx, hy, d], [mx, hy, c])];
    B.add('proof', tris(p), rc, 0.05, !along);   // tile columns run down the slope (swap = rotate the picture 90 degrees when the ridge runs along z)
    const wz = hz + 0.3, wx = hx + 0.3, half = along ? hz : hx, hh = rh * (1 - (half + 0.3) / (half + over));   // hh = roof height above y0 where the wall plate ends
    const gab = (xe, sg) => {   // gable end at x = xe (ridge along x) : a pentagon in the wall plane
      const pts = [[xe, y0, b.z - wz], [xe, y0, b.z + wz], [xe, y0 + hh, b.z + wz], [xe, hy, b.z], [xe, y0 + hh, b.z - wz]];
      return sg < 0 ? [pts[0], pts[1], pts[2], pts[0], pts[2], pts[3], pts[0], pts[3], pts[4]] : [pts[0], pts[2], pts[1], pts[0], pts[3], pts[2], pts[0], pts[4], pts[3]]; };
    const gabZ = (ze, sg) => {
      const pts = [[b.x - wx, y0, ze], [b.x + wx, y0, ze], [b.x + wx, y0 + hh, ze], [b.x, hy, ze], [b.x - wx, y0 + hh, ze]];
      return sg > 0 ? [pts[0], pts[1], pts[2], pts[0], pts[2], pts[3], pts[0], pts[3], pts[4]] : [pts[0], pts[2], pts[1], pts[0], pts[3], pts[2], pts[0], pts[4], pts[3]]; };
    const gs = along ? [gab(b.x - hx - 0.1, -1), gab(b.x + hx + 0.1, 1)] : [gabZ(b.z - hz - 0.1, -1), gabZ(b.z + hz + 0.1, 1)];
    for (const g of gs) B.add(wallMat, tris(g), b.c, 0.03);
    // fascia boards along the two eaves, the ridge cap
    if (along) { for (const zz of [c, d - 0.07]) B.box('trim', a, y0 - 0.03, zz, e, y0 + 0.12, zz + 0.07, '#f2efe6', 0); B.box('trim', a, hy - 0.02, mz - 0.12, e, hy + 0.1, mz + 0.12, '#b5603f', 0); }
    else { for (const xx of [a, e - 0.07]) B.box('trim', xx, y0 - 0.03, c, xx + 0.07, y0 + 0.12, d, '#f2efe6', 0); B.box('trim', mx - 0.12, hy - 0.02, c, mx + 0.12, hy + 0.1, d, '#b5603f', 0); }
    // a brick chimney on every other house, standing in the roof plane
    if (R() < 0.6) { const cx = along ? b.x + (R() - 0.5) * hx * 1.2 : b.x, cz = along ? b.z : b.z + (R() - 0.5) * hz * 1.2; B.box('pbrick', cx - 0.45, y0 + 0.2, cz - 0.45, cx + 0.45, hy + 1.3, cz + 0.45, '#ffd2b8', 0.04); B.box('pconc', cx - 0.6, hy + 1.3, cz - 0.6, cx + 0.6, hy + 1.45, cz + 0.6, '#9a978f', 0); }
  }
  // ---- v668: the 0.55 m concrete plinth that ran round every house (it showed across the doorways: 'little boundary wall ... clipping at the door') is GONE. The band between the floors is kept, but cut away wherever a door / window / balcony door crosses it, and a one-storey house has none.
  if ((b.fl || 1) >= 2) { const o = 0.26, X0 = b.x - hx - o, X1 = b.x + hx + o, Z0 = b.z - hz - o, Z1 = b.z + hz + o, ya = fy + b.fh - 0.12, yb = fy + b.fh + 0.42, col = stone ? '#d8d2c4' : '#f2efe6';
    for (const sd of ['N', 'S', 'W', 'E']) {
      const alongX = sd === 'N' || sd === 'S', c0 = alongX ? X0 : Z0, c1 = alongX ? X1 : Z1, mid = alongX ? b.x : b.z, cuts = b.openings.filter((q) => q.s === sd && q.y1 + 0.2 > b.fh - 0.12 && q.y0 - 0.2 < b.fh + 0.42).map((q) => [mid + q.c - q.hw - 0.3, mid + q.c + q.hw + 0.3]).sort((u, v) => u[0] - v[0]);
      let cur = c0; const seg = (u, v) => { if (v - u < 0.25) return; if (sd === 'N') B.box('pconc', u, ya, Z0 - 0.05, v, yb, Z0 + 0.12, col, 0.02); else if (sd === 'S') B.box('pconc', u, ya, Z1 - 0.12, v, yb, Z1 + 0.05, col, 0.02); else if (sd === 'W') B.box('pconc', X0 - 0.05, ya, u, X0 + 0.12, yb, v, col, 0.02); else B.box('pconc', X1 - 0.12, ya, u, X1 + 0.05, yb, v, col, 0.02); };
      for (const [u, v] of cuts) { seg(cur, Math.min(u, c1)); cur = Math.max(cur, v); } seg(cur, c1); }
  }
  if (stone) stoneDamage(b, B, R);   // v668: corner stones, cracks and patches of broken stone
  // ---- barred windows: white frame + sill, iron bars (3 on phones)
  const iron = '#202226', nb = q === 0 || stone ? 3 : 5;
  for (const o of b.openings) {
    if (o.k !== 'win') continue;
    const alongX = o.s === 'N' || o.s === 'S', sg = o.s === 'N' || o.s === 'W' ? -1 : 1, f = (alongX ? b.d : b.w) / 2 * sg, ex = alongX ? b.x + o.c : b.x + f, ez = alongX ? b.z + f : b.z + o.c, ya = fy + o.y0, yb = fy + o.y1, hw = o.hw, zo = sg * 0.36;
    const box = (xa, ya_, za, xb, yb_, zb, col) => { if (alongX) B.box('trim', ex + xa, ya_, ez + zo + za, ex + xb, yb_, ez + zo + zb, col, 0); else B.box('trim', ex + zo + za, ya_, ez + xa, ex + zo + zb, yb_, ez + xb, col, 0); };
    if (o.wide) {   // v669 wide glass window: a slim aluminium frame, one centre mullion and a transom, no iron bars
      const al = '#5d6166'; box(-hw, ya, -0.03, -hw + 0.07, yb, 0.03, al); box(hw - 0.07, ya, -0.03, hw, yb, 0.03, al); box(-hw, yb - 0.07, -0.03, hw, yb, 0.03, al); box(-0.035, ya, -0.03, 0.035, yb, 0.03, al); box(-hw, yb - 0.55, -0.02, hw, yb - 0.5, 0.02, al);
      box(-hw - 0.12, ya - 0.08, -0.06 * sg - 0.02, hw + 0.12, ya, 0.16 * sg, '#f2efe6'); continue;
    }
    for (let i = 0; i < nb; i++) { const xx = -hw + 0.08 + (2 * hw - 0.16) * i / (nb - 1); box(xx - 0.018, ya, -0.018, xx + 0.018, yb, 0.018, iron); }
    box(-hw, (ya + yb) / 2 - 0.02, -0.02, hw, (ya + yb) / 2 + 0.02, 0.02, iron);
    box(-hw - 0.22, ya - 0.1, -0.06 * sg - 0.02, hw + 0.22, ya, 0.2 * sg, '#f2efe6');   // sill
  }
  // ---- v650 flat-roof houses: a concrete chajja (sun shade) over every window and door
  if (b.roof === 'flat') for (const o of b.openings) {
    const alongX = o.s === 'N' || o.s === 'S', sg = o.s === 'N' || o.s === 'W' ? -1 : 1, f = (alongX ? b.d : b.w) / 2 * sg, ex = alongX ? b.x + o.c : b.x + f, ez = alongX ? b.z + f : b.z + o.c, yb = fy + o.y1 + 0.08, hw = o.hw + 0.3, pr = 0.85;
    if (alongX) B.box('trim', ex - hw, yb, Math.min(ez, ez + sg * pr), ex + hw, yb + 0.1, Math.max(ez, ez + sg * pr), '#ebe7dc', 0); else B.box('trim', Math.min(ex, ex + sg * pr), yb, ez - hw, Math.max(ex, ex + sg * pr), yb + 0.1, ez + hw, '#ebe7dc', 0);
  }
}

// ---------------------------------------------------------------- the street's props, ground patches, wires
export function pubgBlockProps(B, group, GJ, cmbH, cmbG, q) { if (GJ.ruins) ruinsDraw(B, GJ.ruins, cmbH); propsFor(B, group, GJ.block, 6431, cmbH, cmbG, q); propsFor(B, group, GJ.cine, 7919, cmbH, cmbG, q); if (GJ.street) propsFor(B, group, GJ.street, 8231, cmbH, cmbG, q); }   // v652: + the street obstacles   // v650: the street block AND Cinema Road
export function propsFor(B, group, BK, seed, cmbH, cmbG, q) {
  const R = rr(seed);
  // jersey barriers (trapezoid profile, 3 m long)
  { const prof = new THREE.Shape(); [[-0.3, 0], [0.3, 0], [0.3, 0.22], [0.13, 0.72], [0.13, 0.85], [-0.13, 0.85], [-0.13, 0.72], [-0.3, 0.22]].forEach(([u, v], i) => (i ? prof.lineTo(u, v) : prof.moveTo(u, v)));
    for (const [x, z, al] of BK.barriers) { const g = new THREE.ExtrudeGeometry(prof, { depth: 3.0, bevelEnabled: false }); g.translate(0, 0, -1.5); if (al === 'x') g.rotateY(Math.PI / 2); g.translate(x, cmbH(x, z) - 0.02, z); B.add('pconc', g, '#c9c5bb', 0.1); } }
  // v644: crates, barrels, gas bottles and cardboard boxes (the map's own crate / barrel models, the kit's propane tank and box)
  for (const [k, x, z, ry = 0] of BK.clutter) { const gy = cmbH(x, z);
    if (k === 'crate') { if (!B.place('crate', x, gy - 0.05, z, 1.0, 0.9, 1.0, ry)) B.box('wood', x - 0.5, gy, z - 0.5, x + 0.5, gy + 0.9, z + 0.5, '#9a7448', 0.05); }
    else if (k === 'barrel') { if (!B.place('barrel', x, gy, z, 0.7, 0.95, 0.7, (x * 13) % 6, false)) B.box('metal', x - 0.35, gy, z - 0.35, x + 0.35, gy + 0.95, z + 0.35, '#8a3a2a', 0.05); }
    else if (k === 'gas') B.kit('propane_tank', x, gy, z, 1, 1, 1, 0);
    else if (k === 'cbox') B.kit('cardboard_box_01', x, gy, z, 1.2, 1.2, 1.2, ry); }
  // broken concrete yard walls: cut into chunks of slightly different height, the top chunk of some corners knocked off
  for (const [x0, z0, x1, z1, h] of BK.walls) { const alZ = (z1 - z0) > (x1 - x0), L = alZ ? z1 - z0 : x1 - x0, n = Math.max(1, Math.round(L / 2.4)); for (let i = 0; i < n; i++) { const t0 = i / n, t1 = (i + 1) / n, hh = h * (i === 0 || i === n - 1 ? 0.8 + R() * 0.2 : 0.94 + R() * 0.06), gy = cmbH((x0 + x1) / 2, (z0 + z1) / 2);
      if (alZ) B.box('pconc', x0, gy - 0.3, z0 + L * t0, x1, gy + hh, z0 + L * t1 - 0.02, '#b9b5ab', 0.08); else B.box('pconc', x0 + L * t0, gy - 0.3, z0, x0 + L * t1 - 0.02, gy + hh, z1, '#b9b5ab', 0.08); } }
  // corrugated sheds (one open side, dark inside)
  for (const [x, z, w, d, , h] of BK.sheds) { const gy = cmbH(x, z), col = ['#8fb2c8', '#c9a58a', '#9fb592'][Math.floor(R() * 3)];
    B.box('pmetal', x - w / 2, gy - 0.2, z - d / 2, x + w / 2, gy + h, z + d / 2, col, 0.05);
    B.box('pmetal', x - w / 2 - 0.25, gy + h, z - d / 2 - 0.25, x + w / 2 + 0.25, gy + h + 0.1, z + d / 2 + 0.25, '#b7b2a8', 0.05);
    B.box('trim', x - w * 0.3, gy, z + d / 2 - 0.02, x + w * 0.1, gy + h * 0.82, z + d / 2 + 0.06, '#1d1f22', 0); }
  // blue tarps on four posts, a little sag
  for (const [x, z, w, d] of BK.tarps) { const gy = cmbH(x, z), y = gy + 2.6;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) B.box('wood', x + sx * (w / 2 - 0.1) - 0.05, gy - 0.2, z + sz * (d / 2 - 0.1) - 0.05, x + sx * (w / 2 - 0.1) + 0.05, y + 0.05, z + sz * (d / 2 - 0.1) + 0.05, '#6a5238', 0.04);
    const g = new THREE.BoxGeometry(w, 0.05, d, 4, 1, 3), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const u = p.getX(i) / (w / 2), v = p.getZ(i) / (d / 2); p.setY(i, p.getY(i) - 0.22 * (1 - u * u) * (1 - v * v) + 0.12 * v); }
    g.computeVertexNormals(); g.translate(x, y - 0.05, z); B.add('trim', g, '#3b7de0', 0.05); }
  // power poles + three wires between them and on to the lines of Cinema Road
  { const poles = BK.poles, wireP = [];
    for (const [x, z] of poles) { const y = cmbH(x, z); B.box('wood', x - 0.13, y - 0.4, z - 0.13, x + 0.13, y + 10.6, z + 0.13, '#5a4630', 0.05); B.box('wood', x - 0.07, y + 9.7, z - 1.3, x + 0.07, y + 9.85, z + 1.3, '#4a3a28', 0.05); B.box('wood', x - 0.07, y + 8.6, z - 0.9, x + 0.07, y + 8.72, z + 0.9, '#4a3a28', 0.05); }
    for (let i = 0; i + 1 < poles.length; i++) { const [ax, az] = poles[i], [bx, bz] = poles[i + 1], ya = cmbH(ax, az), yb = cmbH(bx, bz);
      for (const [o, hy] of [[-1.2, 9.85], [0, 9.85], [1.2, 9.85], [-0.8, 8.72], [0.8, 8.72]]) { let px = ax, py = ya + hy, pz = az + o; for (let k = 1; k <= 6; k++) { const t = k / 6, x = ax + (bx - ax) * t, z = az + o + (bz - az) * t, y = ya * (1 - t) + yb * t + hy - 1.1 * Math.sin(Math.PI * t); wireP.push(px, py, pz, x, y, z); px = x; py = y; pz = z; } } }
    if (wireP.length) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(wireP, 3)); const l = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: '#1c1e22' })); l.frustumCulled = false; group.add(l); } }
  // bare dirt patches (the real ground photo), a little above the grass; edges wobble so they are not ovals
  for (const [cx, cz, rx, rz] of BK.patches) { const N = 22, pos = [], idx = [], seed = R() * 9; const rad = (a) => 1 + 0.18 * Math.sin(a * 3 + seed) + 0.1 * Math.sin(a * 5 + seed * 2);
    pos.push(cx, cmbG(cx, cz) + 0.06, cz); for (let ring = 1; ring <= 2; ring++) for (let i = 0; i < N; i++) { const a = i / N * Math.PI * 2, k = rad(a) * ring / 2, x = cx + Math.cos(a) * rx * k, z = cz + Math.sin(a) * rz * k; pos.push(x, cmbG(x, z) + 0.06, z); }
    for (let i = 0; i < N; i++) { const i1 = (i + 1) % N; idx.push(0, 1 + i1, 1 + i); idx.push(1 + i, 1 + i1, 1 + N + i1); idx.push(1 + i, 1 + N + i1, 1 + N + i); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); B.add('pground', g, '#e9dcc4', 0.04); }
}
