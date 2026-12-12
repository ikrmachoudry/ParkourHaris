/* v822 THE SCRAP YARD: everything that is DRAWN of it (scrap.js has the layout and the collision). Static: everything goes into the map's merged batches B. Remove: scrap.js SCRAP_ON = false. */
import * as THREE from 'three';
import { SCRAP, PARTS, HANGAR, WHITE, HUTS, HUT_STAIR, SHED, CRANE, JET, CONTAINERS, DUMPSTERS, TANK, BARRELS, TYRES, CARS, CUBES, POLES, DOCK, DOCK_TOP, SPARE_CRATES, PLATES, PIPES, CABINETS } from './scrap.js';

const shade = (hex, k) => { const c = new THREE.Color(hex); c.multiplyScalar(k); return '#' + c.getHexString(); };
const _Y = new THREE.Vector3(0, 1, 0);

export function drawScrap(B, group, cmbH) {
  void group;
  const gy = cmbH(SCRAP.x, SCRAP.z), W = (u, v) => [SCRAP.x + u, SCRAP.z + v];
  const box = (m, x0, y0, z0, x1, y1, z1, c, j = 0.03) => B.box(m, Math.min(x0, x1), y0, Math.min(z0, z1), Math.max(x0, x1), y1, Math.max(z0, z1), c, j);
  const slab = (m, g, c, j = 0.03) => B.add(m, g, c, j);
  // a thin beam between two map-local points (cables, braces, the jib)
  const beam = (a, b, w, m, c, j = 0.02) => { const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), l = d.length(); if (l < 0.01) return; const g = new THREE.BoxGeometry(w, l, w); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(_Y, d.clone().normalize())); g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); slab(m, g, c, j); };

  // ---------------------------------------------------------------- the gravel ground (grey-brown, with dark oil / dirt patches and tyre tracks)
  { const [x0, z0] = W(-SCRAP.hu, -SCRAP.hv), [x1, z1] = W(SCRAP.hu, SCRAP.hv);
    box('pconc', x0, gy + 0.005, z0, x1, gy + 0.06, z1, '#8f8a80', 0.06);
    for (const [u, v, w, d, c] of [[-4, 14, 10, 5, '#6c665c'], [20, 0, 6, 9, '#756e61'], [-24, -1, 8, 6, '#6a6358'], [12, 19, 7, 4, '#5f5a52'], [-14, 4, 5, 4, '#57534c'], [27, 12, 5, 6, '#756e61'], [0, -13, 6, 4, '#6c665c']]) { const [cx, cz] = W(u, v); box('pground', cx - w / 2, gy + 0.062, cz - d / 2, cx + w / 2, gy + 0.075, cz + d / 2, c, 0.08); }
    for (const [u0, v0, u1, v1] of [[-7, 25, -7, 5], [7, 25, 7, 5], [-7, 5, 24, 5], [-34, 12, -7, 12]]) { const [ax, az] = W(Math.min(u0, u1), Math.min(v0, v1)), [bx2, bz] = W(Math.max(u0, u1), Math.max(v0, v1)); box('pground', ax - (u0 === u1 ? 0.35 : 0), gy + 0.066, az - (v0 === v1 ? 0.35 : 0), bx2 + (u0 === u1 ? 0.35 : 0), gy + 0.072, bz + (v0 === v1 ? 0.35 : 0), '#6a6358', 0.05); }   // the dark tyre tracks from the gate
  }

  // ---------------------------------------------------------------- every wall / floor / prop box of scrap.js (the invisible-collision ones have m = null)
  for (const p of PARTS) {
    if (!p.m) continue;
    if (p.y0 === HANGAR.h && p.k === 'roof') continue;                      // the hangar gets a real gable roof below
    if (p.y0 === SHED.h && p.k === 'roof') continue;                        // the shed gets a sloped roof below
    const [x0, z0] = W(p.u0, p.v0), [x1, z1] = W(p.u1, p.v1);
    box(p.m, x0, gy + p.y0, z0, x1, gy + p.y1, z1, p.c, p.m === 'pmetal' ? 0.045 : 0.03);
  }

  // ---------------------------------------------------------------- THE HANGAR: gable roof (ridge along the north-south axis), triangle gables, a window band, a roller beam over the open front, door frames
  { const H = HANGAR, uc = (H.u0 + H.u1) / 2, half = (H.u1 - H.u0) / 2 + 0.6, rise = H.peak - H.h, len = Math.hypot(half, rise), ang = Math.atan2(rise, half), [, zA] = W(0, H.v0 - 0.6), [, zB] = W(0, H.v1 + 0.6), dz = zB - zA;
    for (const s of [-1, 1]) { const g = new THREE.BoxGeometry(len, 0.22, dz); g.rotateZ(s * -ang); const [cx, cz] = W(uc + s * (half / 2), (H.v0 + H.v1) / 2); g.translate(cx, gy + H.h + rise / 2 + 0.08, cz); slab('pmetal', g, '#a8aeb2', 0.04); }
    // the ridge cap
    { const [cx, cz] = W(uc, (H.v0 + H.v1) / 2); box('pmetal', cx - 0.25, gy + H.peak - 0.02, cz - dz / 2, cx + 0.25, gy + H.peak + 0.2, cz + dz / 2, '#7a7f84', 0.02); }
    // the two gable triangles (front and back)
    for (const v of [H.v0, H.v1]) { const sh = new THREE.Shape(); const a = H.u0 - 0.0, b = H.u1 + 0.0; sh.moveTo(a, H.h); sh.lineTo(b, H.h); sh.lineTo(uc, H.peak); sh.closePath(); const g = new THREE.ExtrudeGeometry(sh, { depth: 0.3, bevelEnabled: false }); const [wx, wz] = W(0, v); g.translate(SCRAP.x, gy, wz - 0.15); void wx; slab('pmetal', g, '#bdb7a4', 0.03); }
    // the window band on the long sides: a dark glass strip with a frame (the walls have holes only at the windows, so the strip is the glass behind them)
    for (const [u, vv0, vv1] of [[H.u0, -16, -11], [H.u1, -22, -8]]) { void vv0; void vv1; const [cx, cz] = W(u, (H.v0 + H.v1) / 2); void cz; void cx; }
    for (const [fu, a0, a1, y0, y1] of [[H.u0, -14, -12, 1.8, 3.0], [H.u1, -20, -18, 1.8, 3.0], [H.u1, -14, -11.8, 0, 2.5], [H.u0, -14, -12, 1.8, 3.0]]) { const [x, z0] = W(fu, a0), [, z1] = W(fu, a1); box('trim', x - 0.22, gy + y0 - 0.06, z0 - 0.06, x + 0.22, gy + y0, z1 + 0.06, '#40454a', 0.01); box('trim', x - 0.22, gy + y1, z0 - 0.06, x + 0.22, gy + y1 + 0.06, z1 + 0.06, '#40454a', 0.01); }
    // the doorway: a steel beam across the top of the opening, two posts, a dark interior floor
    { const [x0, z] = W(H.door[0], H.v1), [x1] = W(H.door[1], H.v1); box('trim', x0 - 0.2, gy + H.door[2] - 0.05, z - 0.28, x1 + 0.2, gy + H.door[2] + 0.4, z + 0.28, '#4d5358', 0.01); box('trim', x0 - 0.22, gy, z - 0.26, x0 + 0.1, gy + H.door[2], z + 0.26, '#4d5358', 0.01); box('trim', x1 - 0.1, gy, z - 0.26, x1 + 0.22, gy + H.door[2], z + 0.26, '#4d5358', 0.01); }
    { const [x0, z0] = W(H.u0 + 0.2, H.v0 + 0.2), [x1, z1] = W(H.u1 - 0.2, H.v1 + 0.2); box('pconc', x0, gy + 0.06, z0, x1, gy + 0.1, z1, '#6f6b63', 0.04); }   // the dark concrete floor inside
    // roof beams inside (steel trusses every 4 m)
    for (let v = H.v0 + 2; v < H.v1; v += 4) { const [, z] = W(0, v); beam([SCRAP.x + H.u0 + 0.3, gy + H.h - 0.1, z], [SCRAP.x + uc, gy + H.peak - 0.3, z], 0.16, 'trim', '#4d5358'); beam([SCRAP.x + H.u1 - 0.3, gy + H.h - 0.1, z], [SCRAP.x + uc, gy + H.peak - 0.3, z], 0.16, 'trim', '#4d5358'); box('trim', SCRAP.x + H.u0, gy + H.h - 0.2, z - 0.08, SCRAP.x + H.u1, gy + H.h - 0.08, z + 0.08, '#4d5358', 0.01); }
    // a rusty stain on the front gable + a pair of pipes on the side wall
    { const [x0, z] = W(H.u0 + 2, H.v1 + 0.17); box('pmetal', x0, gy + 6.3, z, x0 + 3, gy + 7.6, z + 0.02, '#7a5236', 0.03); }
  }

  // ---------------------------------------------------------------- THE WHITE HOUSE: parapet, blue plinth line, window frames, the stair's handrail, a door and the water tank on the roof
  { const Wb = WHITE, h2 = Wb.h2;
    const [x0, z0] = W(Wb.u0 - 0.4, Wb.v0 - 0.4), [x1, z1] = W(Wb.u1 + 0.4, Wb.v1 + 0.4);
    box('pmetal', x0, gy + h2 + 0.25, z0, x1, gy + h2 + 0.95, z0 + 0.22, '#ffffff', 0.03); box('pmetal', x0, gy + h2 + 0.25, z1 - 0.22, x1, gy + h2 + 0.95, z1, '#ffffff', 0.03); box('pmetal', x0, gy + h2 + 0.25, z0, x0 + 0.22, gy + h2 + 0.95, z1, '#ffffff', 0.03); box('pmetal', x1 - 0.22, gy + h2 + 0.25, z0, x1, gy + h2 + 0.95, z1, '#ffffff', 0.03);
    // the blue band between the floors
    { const [a0, b0] = W(Wb.u0 - 0.05, Wb.v0 - 0.05), [a1, b1] = W(Wb.u1 + 0.05, Wb.v1 + 0.05); box('pmetal', a0, gy + Wb.h1 - 0.1, b0, a1, gy + Wb.h1 + 0.28, b1, '#3e6fb5', 0.03); }
    // the roof water tank + a small stair hut-vent
    { const [cx, cz] = W(25, -10); const g = new THREE.CylinderGeometry(1.0, 1.0, 1.5, 16); g.translate(cx, gy + h2 + 0.25 + 0.75, cz); slab('pmetal', g, '#2f5d8a', 0.03); box('trim', cx - 1.0, gy + h2 + 0.25, cz - 1.0, cx - 0.8, gy + h2 + 0.5, cz + 1.0, '#555', 0.01); }
    // the stair's rail along the outer edge and a landing post
    { const s = Wb.stair, rise = Wb.h1 / s.n, tr = (s.u1 - s.u0) / s.n, zr = SCRAP.z + Wb.v1 + 0.16 + s.w + 0.04;
      beam([SCRAP.x + s.u1, gy + 0.9, zr], [SCRAP.x + s.u0, gy + Wb.h1 + 0.9, zr], 0.07, 'trim', '#8d9399'); for (let i = 0; i <= s.n; i += 4) { const a = s.u1 - i * tr; beam([SCRAP.x + a, gy + i * rise, zr], [SCRAP.x + a, gy + i * rise + 0.9, zr], 0.05, 'trim', '#8d9399'); }
      for (let u = Wb.u0 + 0.4; u < s.u0; u += 1.0) beam([SCRAP.x + u, gy + Wb.h1, SCRAP.z + Wb.v1 + 0.16 + s.w + 0.35], [SCRAP.x + u, gy + Wb.h1 + 1.0, SCRAP.z + Wb.v1 + 0.16 + s.w + 0.35], 0.05, 'trim', '#8d9399'); }
    // window frames (dark) on the south wall upper floor + the dark door leaves
    for (const [fu0, fu1, y0, y1] of [[26.5, 28.5, Wb.h1 + 1.1, Wb.h1 + 2.3]]) { const [xa, z] = W(fu0, Wb.v1), [xb] = W(fu1, Wb.v1); box('trim', xa, gy + y0, z - 0.2, xb, gy + y0 + 0.07, z + 0.2, '#40454a', 0.01); box('trim', xa, gy + y1 - 0.07, z - 0.2, xb, gy + y1, z + 0.2, '#40454a', 0.01); box('trim', xa, gy + y0, z - 0.02, xb, gy + y1, z + 0.02, '#1c2a3a', 0.01); }
    { const [xa, z] = W(18.2, Wb.v1), [xb] = W(20.6, Wb.v1); box('trim', xa - 0.05, gy + Wb.h1 + 2.4, z - 0.2, xb + 0.05, gy + Wb.h1 + 2.52, z + 0.2, '#40454a', 0.01); }
  }

  // ---------------------------------------------------------------- THE QUONSET HUTS: a half-buried corrugated half-pipe (a real curve) with ring ribs, end arches and dirt banked up the sides
  for (const hu of HUTS) {
    const R = hu.R, t = 0.3, len = hu.u1 - hu.u0, [x0, z] = W(hu.u0, hu.vc), y = gy - hu.bury;
    const arch = (rOut, rIn, depth, zOff) => { const sh = new THREE.Shape(), N = 28; for (let i = 0; i <= N; i++) { const a = Math.PI * i / N; sh[i ? 'lineTo' : 'moveTo'](rOut * Math.cos(a), rOut * Math.sin(a)); } for (let i = N; i >= 0; i--) { const a = Math.PI * i / N; sh.lineTo(rIn * Math.cos(a), rIn * Math.sin(a)); } sh.closePath(); const g = new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: false, curveSegments: 1 }); g.rotateY(Math.PI / 2); g.translate(x0 + zOff, y, z); return g; };   // shape x = across, y = up; extruded along z, turned onto +x
    slab('pmetal', arch(R, R - t, len, 0), '#8d9298', 0.04);
    for (let a = 0.6; a < len - 0.3; a += 0.9) slab('pmetal', arch(R + 0.07, R - t - 0.02, 0.16, a), '#6d7378', 0.02);   // ring ribs
    for (const e of [0, len - 0.25]) slab('pconc', arch(R + 0.2, R - t - 0.1, 0.25, e), '#a9a69c', 0.03);   // concrete end arches
    // dirt banks on both sides, the floor inside
    for (const s of [-1, 1]) { const v0 = z + s * (R - 0.3), v1 = z + s * (R + 1.5); box('pground', x0, y, Math.min(v0, v1), x0 + len, gy + 0.45, Math.max(v0, v1), '#7a6a52', 0.1); }
    box('pconc', x0 + 0.1, gy + 0.06, z - R + 0.4, x0 + len - 0.1, gy + 0.1, z + R - 0.4, '#77736a', 0.04);
  }
  // the hut stair's side walls + a rail on the roof deck
  { const s = HUT_STAIR, [xa, za] = W(s.u0, s.vc - s.w / 2 - 0.2), [xb, zb] = W(s.u0 + s.n * 0.5, s.vc + s.w / 2 + 0.2); void za; void zb;
    for (const sd of [-1, 1]) { const zz = SCRAP.z + s.vc + sd * (s.w / 2 + 0.1); const g = new THREE.BufferGeometry(); const top = HUTS[0].R - HUTS[0].bury, pts = [[xa, 0], [xb, 0], [xa, top]], pos = []; for (const [px, py] of pts) pos.push(px, gy + py, zz); void pos;
      beam([SCRAP.x + s.u0 + s.n * 0.5, gy + 0.5, zz], [SCRAP.x + s.u0, gy + top + 0.5, zz], 0.06, 'trim', '#8d9399'); g.dispose(); } }

  // ---------------------------------------------------------------- THE SHED: mono-pitch corrugated roof (high at the back), a rusty door frame
  { const S = SHED, [cx, cz] = W((S.u0 + S.u1) / 2, (S.v0 + S.v1) / 2), w = S.u1 - S.u0 + 0.6, d = S.v1 - S.v0 + 0.6, rise = 0.9, ang = Math.atan2(rise, d), g = new THREE.BoxGeometry(w, 0.16, Math.hypot(d, rise)); g.rotateX(-ang); g.translate(cx, gy + S.h + 0.35, cz); slab('pmetal', g, '#8a8f93', 0.04);
    const [x0, z0] = W(S.u0, S.v0), [x1, z1] = W(S.u1, S.v1); box('pmetal', x0 - 0.2, gy + S.h, z0 - 0.2, x1 + 0.2, gy + S.h + 0.9, z0 - 0.02, '#8a8f93', 0.03);
    /* v826: the shed's concrete foot is a RING round the walls (it was a solid 0.5 m block filling the shed = clipping in the floor); the door gap stays open */
    { const [da] = W(S.u0 + 2.2, 0), [db] = W(S.u0 + 4.4, 0); box('pconc', x0 - 0.1, gy, z0 - 0.1, x1 + 0.1, gy + 0.5, z0 + 0.15, '#8f8b82', 0.03); box('pconc', x0 - 0.1, gy, z0, x0 + 0.15, gy + 0.5, z1 + 0.1, '#8f8b82', 0.03); box('pconc', x1 - 0.15, gy, z0, x1 + 0.1, gy + 0.5, z1 + 0.1, '#8f8b82', 0.03); box('pconc', x0 - 0.1, gy, z1 - 0.15, da, gy + 0.5, z1 + 0.1, '#8f8b82', 0.03); box('pconc', db, gy, z1 - 0.15, x1 + 0.1, gy + 0.5, z1 + 0.1, '#8f8b82', 0.03); } }

  // ---------------------------------------------------------------- THE CRANE (red lattice mast, jib with trolley, counter-weight, cab) + the hanging JET
  { const C = CRANE, [cx, cz] = W(C.u, C.v), top = gy + C.h, post = 0.14, sp = 0.85;
    for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) box('trim', cx + dx * sp - post, gy, cz + dz * sp - post, cx + dx * sp + post, top, cz + dz * sp + post, '#b3362b', 0.01);
    for (let y = 0; y < C.h; y += 2.4) { const y1 = Math.min(C.h, y + 2.4); for (const [a, b] of [[[-1, -1], [1, -1]], [[1, -1], [1, 1]], [[1, 1], [-1, 1]], [[-1, 1], [-1, -1]]]) { box('trim', cx + Math.min(a[0], b[0]) * sp, gy + y1 - 0.06, cz + Math.min(a[1], b[1]) * sp, cx + Math.max(a[0], b[0]) * sp + (a[0] === b[0] ? 0.06 : 0), gy + y1 + 0.06, cz + Math.max(a[1], b[1]) * sp + (a[1] === b[1] ? 0.06 : 0), '#b3362b', 0.01); beam([cx + a[0] * sp, gy + y, cz + a[1] * sp], [cx + b[0] * sp, gy + y1, cz + b[1] * sp], 0.07, 'trim', '#b3362b'); } }
    box('trim', cx - 1.3, top, cz - 1.3, cx + 1.3, top + 0.4, cz + 1.3, '#4d5358', 0.01);                              // the slewing ring
    box('trim', cx - 1.0, top + 0.4, cz - 1.0, cx + 1.0, top + 2.2, cz + 0.5, '#d8a62a', 0.02);                       // the cab (yellow)
    box('trim', cx - 0.9, top + 1.1, cz + 0.5, cx + 0.9, top + 1.9, cz + 0.52, '#1c2a3a', 0.01);                      // its window
    { const [, zj] = W(0, C.jibTo); box('trim', cx - 0.3, top + 0.4, zj, cx + 0.3, top + 1.0, cz + 1.3, '#d8a62a', 0.02); beam([cx, top + 3.4, cz], [cx, top + 1.0, zj + 0.2], 0.08, 'trim', '#555'); }   // the jib (to the south), a tie-bar
    box('trim', cx - 0.3, top + 0.4, cz - 5.5, cx + 0.3, top + 1.0, cz - 1.0, '#d8a62a', 0.02); box('pconc', cx - 0.9, top + 0.4, cz - 5.6, cx + 0.9, top + 1.8, cz - 3.6, '#7d7f82', 0.02);   // the counter-jib + the concrete counter-weight
    beam([cx, top + 3.3, cz], [cx, top + 1.0, cz - 5.4], 0.07, 'trim', '#555'); box('trim', cx - 0.08, top + 2.2, cz - 0.08, cx + 0.08, top + 3.4, cz + 0.08, '#555', 0.01);   // the A-frame mast
    // the trolley, the hook block and the two cables down to the jet
    const [hx, hz] = W(C.hook[0], C.hook[1]), hy = gy + C.hookY;
    box('trim', hx - 0.5, top + 0.0, hz - 0.3, hx + 0.5, top + 0.4, hz + 0.3, '#4d5358', 0.01); beam([hx, top, hz], [hx, hy + 0.5, hz], 0.03, 'trim', '#222');
    box('trim', hx - 0.45, hy - 0.2, hz - 0.3, hx + 0.45, hy + 0.5, hz + 0.3, '#d8a62a', 0.01);
    const jy = gy + JET.y, [jx, jz] = W(JET.u, JET.v);
    for (const dz of [-2.6, 2.4]) beam([hx, hy - 0.2, hz], [jx, jy + 0.8, jz + dz], 0.035, 'trim', '#1a1a1a');   // the sling cables
  }
  { // the fighter jet (a long fuselage, nose to the south, hanging a little nose-down)
    const [jx, jz] = W(JET.u, JET.v), jy = gy + JET.y, col = '#98a2ab', dark = '#5d676f';
    const T = new THREE.Matrix4().compose(new THREE.Vector3(jx, jy, jz), new THREE.Quaternion().setFromEuler(new THREE.Euler(JET.pitch * 0.5, JET.yaw, JET.roll, 'YXZ')), new THREE.Vector3(1, 1, 1));
    const put = (g, mat, c, j = 0.02) => { g.applyMatrix4(T); slab(mat, g, c, j); };
    // fuselage: a body of revolution along z (nose at +z = south)
    { const pr = [[0.0, 7.6], [0.18, 7.3], [0.45, 6.4], [0.75, 5.0], [0.95, 3.4], [1.05, 1.5], [1.08, -1.0], [1.12, -3.0], [1.1, -5.0], [0.95, -6.6], [0.7, -7.6]].map(([r, z]) => new THREE.Vector2(r, z)); const g = new THREE.LatheGeometry(pr, 20); g.rotateX(Math.PI / 2); put(g, 'trim', col, 0.02); }
    // delta wings (a flat triangle each side) + the tailplanes
    for (const s of [-1, 1]) { const sh = new THREE.Shape(); sh.moveTo(0, 1.2); sh.lineTo(s * 5.6, -3.4); sh.lineTo(s * 5.6, -4.6); sh.lineTo(0, -4.8); sh.closePath(); const g = new THREE.ExtrudeGeometry(sh, { depth: 0.16, bevelEnabled: false }); g.rotateX(Math.PI / 2); g.translate(0, 0.1, 0); put(g, 'trim', col, 0.02);   // shape (x, y) -> (x, z), thin in y
      const sh2 = new THREE.Shape(); sh2.moveTo(0, -4.4); sh2.lineTo(s * 2.5, -6.2); sh2.lineTo(s * 2.5, -7.2); sh2.lineTo(0, -7.0); sh2.closePath(); const g2 = new THREE.ExtrudeGeometry(sh2, { depth: 0.12, bevelEnabled: false }); g2.rotateX(Math.PI / 2); g2.translate(0, 0.0, 0); put(g2, 'trim', dark, 0.02);
      // the twin tail fins, slightly splayed
      const fin = new THREE.BoxGeometry(0.12, 2.6, 1.9); fin.translate(0, 1.3, 0); fin.rotateZ(s * -0.18); fin.translate(s * 0.75, 0.7, -6.0); put(fin, 'trim', col, 0.02);
      const eng = new THREE.CylinderGeometry(0.55, 0.45, 2.2, 14); eng.rotateX(Math.PI / 2); eng.translate(s * 0.62, -0.1, -6.8); put(eng, 'trim', '#33393e', 0.02);   // the engine nozzles
      const intake = new THREE.BoxGeometry(0.7, 0.8, 2.2); intake.translate(s * 0.95, -0.35, 2.6); put(intake, 'trim', dark, 0.02); }
    // the canopy
    { const g = new THREE.SphereGeometry(0.62, 12, 8); g.scale(0.95, 0.7, 2.5); g.translate(0, 0.8, 3.6); put(g, 'trim', '#2a3d52', 0.02); }
    // the nose probe
    { const g = new THREE.CylinderGeometry(0.03, 0.06, 1.4, 6); g.rotateX(Math.PI / 2); g.translate(0, 0, 8.0); put(g, 'trim', '#333', 0.01); }
  }

  // ---------------------------------------------------------------- shipping containers (green / rust / blue; corrugated ribs; door end)
  for (const [u, v, ax, c] of CONTAINERS) {
    const l = 6.1, w = 2.44, h = 2.6, [x, z] = W(u, v), y0 = gy, dark = shade(c, 0.62), hl = l / 2, hw = w / 2;
    const cb = (m, l0, l1, t0, t1, ya, yb, cc, j = 0.02) => ax === 'x' ? box(m, x + l0, ya, z + t0, x + l1, yb, z + t1, cc, j) : box(m, x + t0, ya, z + l0, x + t1, yb, z + l1, cc, j);
    const n = Math.floor(l / 0.46); for (let i = 0; i < n; i++) { const q = -hl + 0.3 + i * (l - 0.6) / (n - 1); for (const s of [-1, 1]) cb('pmetal', q - 0.07, q + 0.07, s < 0 ? -hw - 0.045 : hw - 0.005, s < 0 ? -hw + 0.005 : hw + 0.045, y0 + 0.18, y0 + h - 0.18, dark, 0.02); }
    for (const sl of [-1, 1]) for (const st of [-1, 1]) cb('pmetal', sl > 0 ? hl - 0.17 : -hl, sl > 0 ? hl : -hl + 0.17, st > 0 ? hw - 0.17 : -hw, st > 0 ? hw : -hw + 0.17, y0, y0 + h, dark, 0.02);
    for (const t of [-0.78, -0.4, 0.4, 0.78]) cb('pmetal', hl + 0.0, hl + 0.06, t - 0.025, t + 0.025, y0 + 0.2, y0 + h - 0.2, '#5b5f63', 0.01);
  }
  // green steel dumpsters
  for (const [u, v, ax] of DUMPSTERS) { const [x, z] = W(u, v), w = ax === 'x' ? 2.6 : 1.5, d = ax === 'x' ? 1.5 : 2.6; box('pmetal', x - w / 2 - 0.04, gy + 1.45, z - d / 2 - 0.04, x + w / 2 + 0.04, gy + 1.55, z + d / 2 + 0.04, '#235239', 0.02);   // the rim
    box('pmetal', x - w / 2 + 0.12, gy + 1.55, z - d / 2 + 0.1, x + w / 2 - 0.12, gy + 1.62, z + d / 2 - 0.1, '#1d4430', 0.02);   // the lid, shut
    box('trim', x - w / 2, gy + 0.0, z - d / 2, x + w / 2, gy + 0.14, z + d / 2, '#25282b', 0.01); }
  // the rusty round tank
  { const [x, z] = W(TANK.u, TANK.v), g = new THREE.CylinderGeometry(TANK.r, TANK.r, TANK.h, 24); g.translate(x, gy + TANK.h / 2 + 0.3, z); slab('pmetal', g, '#8b4a2b', 0.05);
    for (const y of [0.9, 2.2, 3.5]) { const r = new THREE.CylinderGeometry(TANK.r + 0.06, TANK.r + 0.06, 0.14, 24); r.translate(x, gy + y + 0.3, z); slab('pmetal', r, '#5f3420', 0.03); }
    const cap = new THREE.SphereGeometry(TANK.r, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2); cap.scale(1, 0.4, 1); cap.translate(x, gy + TANK.h + 0.3, z); slab('pmetal', cap, '#7a4126', 0.04);
    for (const s of [-1, 1]) box('trim', x + s * 1.3 - 0.2, gy, z - 0.5, x + s * 1.3 + 0.2, gy + 0.35, z + 0.5, '#444', 0.01); }
  // barrels
  for (const [u, v, c] of BARRELS) { const [x, z] = W(u, v), g = new THREE.CylinderGeometry(0.29, 0.29, 0.9, 12); g.translate(x, gy + 0.45, z); slab('pmetal', g, c, 0.05); for (const y of [0.3, 0.6]) { const r = new THREE.CylinderGeometry(0.3, 0.3, 0.05, 12); r.translate(x, gy + y, z); slab('pmetal', r, shade(c, 0.7), 0.02); } }
  // THE TYRE WALL: five stacks of four tyres (each tyre a torus 0.3 m high, outer radius 0.6 = exactly the collision box)
  for (const [u, v, n] of TYRES) { const [x, z] = W(u, v); for (let i = 0; i < n; i++) { const g = new THREE.TorusGeometry(0.42, 0.18, 8, 16); g.rotateX(Math.PI / 2); g.translate(x, gy + 0.18 + i * 0.3, z); slab('kit', g, '#1d1f21', 0.05); } }
  // single wrecked cars: body, cabin with dark windows, four real wheels (the collision is the same body + cabin shape)
  for (const [u, v, yaw, c] of CARS) {
    const [x, z] = W(u, v), add = (m, w, h, d, ox, oy, oz, cc) => { const g = new THREE.BoxGeometry(w, h, d); g.translate(ox, oy, oz); g.rotateY(-yaw); g.translate(x, gy, z); slab(m, g, cc, 0.05); };
    add('pmetal', 4.2, 0.62, 1.8, 0, 0.55, 0, c); add('pmetal', 2.1, 0.6, 1.6, -0.2, 1.16, 0, shade(c, 0.9)); add('trim', 1.95, 0.3, 1.64, -0.2, 1.2, 0, '#1c2a3a'); add('pmetal', 2.1, 0.06, 1.6, -0.2, 1.46, 0, shade(c, 0.7));
    for (const [ox, oz] of [[-1.35, -0.8], [1.35, -0.8], [-1.35, 0.8], [1.35, 0.8]]) { const g = new THREE.CylinderGeometry(0.36, 0.36, 0.28, 14); g.rotateX(Math.PI / 2); g.translate(ox, 0.36, oz); g.rotateY(-yaw); g.translate(x, gy, z); slab('kit', g, '#1d1f21', 0.04); }
  }
  // compacted scrap cubes (pressed car bodies): coloured stripes
  for (const [u, v, s] of CUBES) { const [x, z] = W(u, v), y0 = gy, up = 0; box('pmetal', x - s / 2, y0, z - s / 2, x + s / 2, y0 + s, z + s / 2, '#6d5b4c', 0.08); for (let i = 0; i < 4; i++) box('pmetal', x - s / 2 - 0.01, y0 + i * s / 4 + 0.05, z - s / 2 - 0.01, x + s / 2 + 0.01, y0 + i * s / 4 + s / 8, z + s / 2 + 0.01, ['#8b4a2b', '#4a5a6b', '#9a9486', '#7a2f2a'][(i + Math.floor(u)) & 3], 0.05); }
  // v825 spare parts: wooden crates, steel plate piles, pipe bundles, a red tool cabinet
  for (const [u, v, sz] of SPARE_CRATES) { const [x, z] = W(u, v), h = sz / 2; box('wood', x - h, gy, z - h, x + h, gy + sz, z + h, '#a37f4c', 0.05); for (const t of [-1, 1]) { box('wood', x - h - 0.02, gy, z + t * (h - 0.07) - 0.07, x + h + 0.02, gy + sz, z + t * (h - 0.07) + 0.07, '#7a5c36', 0.03); box('wood', x + t * (h - 0.07) - 0.07, gy, z - h - 0.02, x + t * (h - 0.07) + 0.07, gy + sz, z + h + 0.02, '#7a5c36', 0.03); } }
  for (const [u, v, l, w, hh, ax] of PLATES) { const [x, z] = W(u, v), n = 5; for (let i = 0; i < n; i++) { const y = gy + i * hh / n, a2 = ax === 'x' ? l : w, b2 = ax === 'x' ? w : l; box('pmetal', x - a2 / 2, y, z - b2 / 2, x + a2 / 2, y + hh / n - 0.012, z + b2 / 2, i % 2 ? '#7a7f84' : '#696e73', 0.03); } }
  for (const [u, v, l, ax] of PIPES) { const [x, z] = W(u, v); for (const k of [-1, 0, 1]) { const g = new THREE.CylinderGeometry(0.3, 0.3, l, 14); if (ax === 'x') g.rotateZ(Math.PI / 2); else g.rotateX(Math.PI / 2); g.translate(x + (ax === 'x' ? 0 : k * 0.6), gy + 0.3, z + (ax === 'x' ? k * 0.6 : 0)); slab('pmetal', g, k ? '#6f757b' : '#8a5a3c', 0.04); } }
  for (const [u, v, ax] of CABINETS) { const [x, z] = W(u, v), w = ax === 'x' ? 0.6 : 0.3, d = ax === 'x' ? 0.3 : 0.6; box('pmetal', x - w, gy + 0.0, z - d, x + w, gy + 1.5, z + d, '#a32f26', 0.03); box('trim', x - w + 0.05, gy + 1.45, z - d - 0.01, x + w - 0.05, gy + 1.5, z + d + 0.01, '#40454a', 0.01); }
  // the loading dock: a darker base line, a yellow safety stripe on the top edge, bumpers, a crate and barrels on top
  { const [x0, z0] = W(DOCK.u0, DOCK.v0), [x1, z1] = W(DOCK.u1, DOCK.v1); box('pconc', x0 - 0.03, gy, z0 - 0.03, x1 + 0.03, gy + 0.18, z1 + 0.03, '#77736a', 0.03); box('pconc', x0 - 0.04, gy + DOCK.h - 0.06, z0 - 0.04, x1 + 0.04, gy + DOCK.h, z1 + 0.04, '#cfcbbf', 0.03);
    for (const [a0, a1, b0, b1] of [[x0 - 0.05, x1 + 0.05, z0 - 0.05, z0 + 0.12], [x0 - 0.05, x1 + 0.05, z1 - 0.12, z1 + 0.05], [x1 - 0.12, x1 + 0.05, z0, z1]]) box('trim', a0, gy + DOCK.h - 0.005, b0, a1, gy + DOCK.h + 0.015, b1, '#d6b72b', 0.01);
    const [cu, cv, cs] = DOCK_TOP.crate, [cx, cz] = W(cu, cv); box('wood', cx - cs / 2, gy + DOCK.h, cz - cs / 2, cx + cs / 2, gy + DOCK.h + cs, cz + cs / 2, '#a37f4c', 0.05);
    for (const [bu, bv] of DOCK_TOP.barrels) { const [bx2, bz] = W(bu, bv), g = new THREE.CylinderGeometry(0.29, 0.29, 0.9, 12); g.translate(bx2, gy + DOCK.h + 0.45, bz); slab('pmetal', g, '#8b4a2b', 0.05); } }
  // lamp poles (a steel pole with a lamp head)
  for (const [u, v] of POLES) { const [x, z] = W(u, v); box('trim', x - 0.9, gy + 7.7, z - 0.12, x + 0.9, gy + 7.9, z + 0.12, '#40454a', 0.01); box('trim', x - 0.7, gy + 7.6, z - 0.2, x - 0.2, gy + 7.7, z + 0.2, '#e8e2c2', 0.01); box('trim', x + 0.2, gy + 7.6, z - 0.2, x + 0.7, gy + 7.7, z + 0.2, '#e8e2c2', 0.01); }
}
