/* v696 THE VILLAGE: everything that is DRAWN of it except the animals (villageanimals.js) and the houses themselves (battlemap.js draws those like every other building; this file adds the roof caps).
   Static things go into the map's merged batches B (so they cost almost nothing); the water wheel with its yellow buckets and the ox beam are the only moving meshes and are returned in `parts`.
   Remove the village: village.js VILLAGE_ON = false (battlemap.js then never calls drawVillage). Another map: call drawVillage with that map's batches. */
import * as THREE from 'three';
import { VIL } from './village.js';

// painted wall sets: panel colour + pillar colour (the lane photo: red / yellow / teal panels between cream pillars)
const SETS = [
  { panel: '#c4553b', pillar: '#eadfc6', band: '#7d3a2a' }, { panel: '#e6bd47', pillar: '#efe6cf', band: '#8c7430' }, { panel: '#40a091', pillar: '#eadfc6', band: '#276a5f' },
  { panel: '#ece4d0', pillar: '#cdb99a', band: '#9a8a70' }, { panel: '#e6dcc3', pillar: '#d6c7a8', band: '#9a8a70' }, { panel: '#c98660', pillar: '#b97550', band: '#8a5a40', brick: true },
];

export function drawVillage(B, group, cmbH, q) {
  const parts = { wheel: null, buckets: [], beam: null, wx: VIL.wheel.x, wz: VIL.wheel.z };
  const box = (m, x0, y0, z0, x1, y1, z1, c, j = 0.03) => B.box(m, x0, y0, z0, x1, y1, z1, c, j);

  // ---------------------------------------------------------------- walls (painted compound walls, the dera walls, the shed walls)
  const wallPiece = (w) => {
    const [x0, z0, x1, z1, h, k] = w, S = SETS[k] || SETS[3], alX = (x1 - x0) >= (z1 - z0), L = alX ? x1 - x0 : z1 - z0, gy = cmbH((x0 + x1) / 2, (z0 + z1) / 2), mat = S.brick ? 'pbrick' : 'pplaster';
    box(mat, x0, gy - 0.3, z0, x1, gy + h, z1, S.panel, 0.05);
    const px = (t) => alX ? [x0 + t, z0 - 0.07, x0 + t + 0.4, z1 + 0.07] : [x0 - 0.07, z0 + t, x1 + 0.07, z0 + t + 0.4];
    box('pconc', alX ? x0 - 0.05 : x0 - 0.1, gy + h, alX ? z0 - 0.1 : z0 - 0.05, alX ? x1 + 0.05 : x1 + 0.1, gy + h + 0.09, alX ? z1 + 0.1 : z1 + 0.05, S.pillar, 0.02);   // the cap
    if (h < 2.0) { const lo = alX ? [x0 - 0.01, gy - 0.3, z0 - 0.025, x1 + 0.01, gy + 0.32, z1 + 0.025] : [x0 - 0.025, gy - 0.3, z0 - 0.01, x1 + 0.025, gy + 0.32, z1 + 0.01]; box(mat, ...lo, S.band, 0.04); }   // the darker skirting of the lane photo
    const n = Math.max(1, Math.round(L / 3.0));
    for (let i = 0; i <= n; i++) { const t = Math.min(L - 0.4, Math.max(0, L * i / n - 0.2)); const [a, b, c, d] = px(t); box('pconc', a, gy - 0.3, b, c, gy + h + 0.12, d, S.pillar, 0.03); }
  };
  for (const w of VIL.walls) wallPiece(w); for (const w of VIL.dwalls) wallPiece(w); for (const w of VIL.swalls) wallPiece(w);

  // ---------------------------------------------------------------- the dera: arched arcade along the west wall, brick courtyard floor, the gate pillars with a lintel
  { const D = VIL.dera, a = D.arc, gy = cmbH((D.x0 + D.x1) / 2, (D.z0 + D.z1) / 2);
    box('pbrick', D.x0 + 0.25, gy - 0.02, D.z0 + 0.25, D.x1 - 0.25, gy + 0.03, D.z1 - 0.25, '#b7845f', 0.05);   // courtyard paving
    const pitch = (a.z1 - a.z0) / a.n, ph = a.ph, open = 1.45;
    box('pplaster', a.x0 + 0.12, gy + 0.0, a.z0 - 0.35, a.x1 + 0.4, gy + 0.22, a.z1 + 0.35, '#d9cdb0', 0.03);   // the plinth
    box('pplaster', a.x0, gy + ph, a.z0 - 0.45, a.x1 + 0.5, gy + ph + 0.34, a.z1 + 0.45, '#e8dec6', 0.03);   // the arcade roof slab + its fascia
    for (let i = 0; i <= a.n; i++) { const pz = a.z0 + i * pitch; box('pplaster', a.x1 - 0.72, gy + 0.2, pz - 0.36, a.x1 + 0.02, gy + ph, pz + 0.36, '#eadfc6', 0.03); box('pconc', a.x1 - 0.8, gy + ph - 0.18, pz - 0.44, a.x1 + 0.1, gy + ph, pz + 0.44, '#d8ccb0', 0.02); }
    for (let i = 0; i < a.n; i++) {   // the arch infill: a plaster piece with a half-round hole, plus the blue board on the wall behind each bay
      const zc = a.z0 + (i + 0.5) * pitch, sh = new THREE.Shape(), hw = open / 2, top = ph - 0.18, spring = top - hw - 0.12;
      sh.moveTo(-pitch / 2 + 0.36, spring - 0.05); sh.lineTo(pitch / 2 - 0.36, spring - 0.05); sh.lineTo(pitch / 2 - 0.36, top); sh.lineTo(-pitch / 2 + 0.36, top); sh.lineTo(-pitch / 2 + 0.36, spring - 0.05);
      const hole = new THREE.Path(); hole.moveTo(-hw, spring - 0.05); hole.lineTo(hw, spring - 0.05); hole.absarc(0, spring - 0.05, hw, 0, Math.PI, false); hole.lineTo(-hw, spring - 0.05); sh.holes.push(hole);
      const g = new THREE.ExtrudeGeometry(sh, { depth: 0.5, bevelEnabled: false, curveSegments: q === 0 ? 5 : 8 }); g.rotateY(-Math.PI / 2); g.translate(a.x1 - 0.1, gy, zc);   // shape x -> z, extrude -> x
      B.add('pplaster', g, '#eadfc6', 0.03);
      if (i !== D.door.bay) { box('trim', a.x0 + 0.2, gy + 1.1, zc - 0.6, a.x0 + 0.32, gy + 2.5, zc + 0.6, '#2f6fae', 0.04);   // the blue board
        box('trim', a.x0 + 0.2, gy + 0.22, zc - 0.7, a.x0 + 0.34, gy + 1.08, zc + 0.7, '#e9e1cc', 0.03); } }
    { const dr = D.door;   // v697 THE BACK DOOR (open doorway) in the west wall: a lintel over it, a white frame and a step outside
      box('pplaster', D.x0 - 0.3, gy + dr.h, dr.z0 - 0.1, D.x0 + 0.3, gy + D.h + 0.02, dr.z1 + 0.1, '#e8dec6', 0.02);
      box('pconc', D.x0 - 0.3, gy - 0.3, dr.z0 - 0.12, D.x0 + 0.3, gy + dr.h, dr.z0 + 0.03, '#efe8d6', 0.02); box('pconc', D.x0 - 0.3, gy - 0.3, dr.z1 - 0.03, D.x0 + 0.3, gy + dr.h, dr.z1 + 0.12, '#efe8d6', 0.02);
      box('pconc', D.x0 - 1.2, gy - 0.2, dr.z0 - 0.1, D.x0 - 0.2, gy + 0.1, dr.z1 + 0.1, '#cfc7b3', 0.02); }
    // the gate: two brick pillars with caps and a plastered lintel with a little pediment over the opening
    for (const zz of [D.gz0 - 0.3, D.gz1 + 0.3]) { box('pbrick', D.x1 - 0.6, gy - 0.3, zz - 0.6, D.x1 + 0.6, gy + 3.15, zz + 0.6, '#c78a64', 0.05); box('pconc', D.x1 - 0.72, gy + 3.15, zz - 0.72, D.x1 + 0.72, gy + 3.3, zz + 0.72, '#e2d9c3', 0.02); box('pconc', D.x1 - 0.5, gy + 3.3, zz - 0.5, D.x1 + 0.5, gy + 3.45, zz + 0.5, '#d8cfb8', 0.02); }
    box('pplaster', D.x1 - 0.4, gy + 3.0, D.gz0 - 0.2, D.x1 + 0.4, gy + 3.4, D.gz1 + 0.2, '#e8dcc2', 0.03);
    { const sh = new THREE.Shape(), hw = (D.gz1 - D.gz0) / 2 + 0.2; sh.moveTo(-hw, 0); sh.lineTo(hw, 0); sh.lineTo(0, 0.75); sh.lineTo(-hw, 0);
      const g = new THREE.ExtrudeGeometry(sh, { depth: 0.8, bevelEnabled: false }); g.rotateY(-Math.PI / 2); g.translate(D.x1 + 0.4, gy + 3.4, (D.gz0 + D.gz1) / 2); B.add('pplaster', g, '#e8dcc2', 0.03); }
    box('pconc', D.x1 - 0.4, gy + 3.2, D.gz0 - 0.1, D.x1 - 0.3, gy + 3.9, D.gz1 + 0.1, '#2f6fae', 0.02);   // a blue sign board on the pediment
  }

  // ---------------------------------------------------------------- the cattle shed: posts, a thatched / sheet roof over the back strip, brick troughs, mud floor
  { const S = VIL.shed, gy = cmbH((S.x0 + S.x1) / 2, S.z0);
    for (let x = S.x0 + 1.5; x < S.x1; x += 4.5) box('wood', x - 0.17, gy - 0.3, S.roofZ - 0.17, x + 0.17, gy + S.h, S.roofZ + 0.17, '#5e4529', 0.06);
    box('pmetal', S.x0 - 0.5, gy + S.h, S.z0 - 0.5, S.x1 + 0.5, gy + S.h + 0.18, S.roofZ + 0.3, '#9c8460', 0.06);   // the roof (straw-brown sheet)
    box('wood', S.x0 - 0.5, gy + S.h - 0.14, S.roofZ - 0.1, S.x1 + 0.5, gy + S.h, S.roofZ + 0.1, '#4f3a22', 0.05);   // the beam under its front edge
    box('pground', S.x0 + 0.2, gy - 0.02, S.z0 + 0.2, S.x1 - 0.2, gy + 0.03, S.z1 - 0.2, '#7a6246', 0.06);   // trodden mud floor
    for (const [x0, z0, x1, z1, h] of VIL.props.troughs) { const g = cmbH((x0 + x1) / 2, (z0 + z1) / 2); box('pbrick', x0, g - 0.2, z0, x1, g + h, z1, '#bd7d58', 0.05); box('trim', x0 + 0.1, g + h - 0.03, z0 + 0.1, x1 - 0.1, g + h + 0.005, z1 - 0.1, '#55747b', 0.02); } }

  // ---------------------------------------------------------------- the water wheel: brick supports + channel + diesel engine (static), the wheel and buckets (moving)
  { const W = VIL.wheel, gy = cmbH(W.x, W.z), hy = gy + W.hy;
    for (const dz of [-1.15, 1.15]) { box('pbrick', W.x - 0.35, gy - 0.3, W.z + dz - 0.3, W.x + 0.35, hy + 0.3, W.z + dz + 0.3, '#c07f5a', 0.05); box('pconc', W.x - 0.42, hy + 0.3, W.z + dz - 0.37, W.x + 0.42, hy + 0.4, W.z + dz + 0.37, '#d8cdb4', 0.02); }
    const c = W.chan;   // [x0, z0, x1, z1] the channel carries the water away: floor + two walls, water inside
    box('pbrick', c[0], gy - 0.2, c[1], c[2], gy + 0.18, c[3], '#bd7d58', 0.05); box('pbrick', c[0], gy, c[1], c[2], gy + 0.62, c[1] + 0.16, '#c58660', 0.05); box('pbrick', c[0], gy, c[3] - 0.16, c[2], gy + 0.62, c[3], '#c58660', 0.05);
    box('trim', c[0] + 0.02, gy + 0.2, c[1] + 0.16, c[2] - 0.02, gy + 0.43, c[3] - 0.16, '#5b8e9b', 0.02);
    box('pbrick', c[0] - 0.1, gy + 0.6, c[1] - 0.02, c[2] + 0.1, gy + 0.68, c[1] + 0.2, '#d8cdb4', 0.02); box('pbrick', c[0] - 0.1, gy + 0.6, c[3] - 0.2, c[2] + 0.1, gy + 0.68, c[3] + 0.02, '#d8cdb4', 0.02);

    // ---- v697 WATER: the buckets tip at the top of the wheel, the water falls into the channel head, runs down the channel and a plain earth ditch into a crop field (the flow only moves while the oxen turn the wheel)
    { const wt = makeWaterTex(), wmt = new THREE.MeshBasicMaterial({ map: wt, color: '#9ccbd9' }); parts.waterTex = wt;
      const plane = (x0, z0, x1, z1, y, k = 2) => { const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0); g.rotateX(-Math.PI / 2); g.translate((x0 + x1) / 2, y, (z0 + z1) / 2); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * (x1 - x0) / k); const m = new THREE.Mesh(g, wmt); m.renderOrder = 1; group.add(m); return m; };
      plane(c[0] + 0.04, c[1] + 0.17, c[2] - 0.02, c[3] - 0.17, gy + 0.44);                    // the water in the brick channel
      const zc = (c[1] + c[3]) / 2, xD = -222, gyD = cmbH(xD, zc);
      for (const sz of [-1, 1]) box('pground', c[2] - 0.05, gy - 0.05, zc + sz * 0.42 - 0.13, xD, gy + 0.2, zc + sz * 0.42 + 0.13, '#8a6f4d', 0.05);   // the two earth banks of the ditch (low: you step over them)
      plane(c[2] - 0.05, zc - 0.32, xD, zc + 0.32, gy + 0.05);                                  // the water in the ditch
      // the crop field the ditch feeds: dark wet soil, green rows, a pool where the ditch enters
      const fx0 = xD, fx1 = -197, fz0 = -245, fz1 = -222, fg = cmbH((fx0 + fx1) / 2, (fz0 + fz1) / 2);
      box('pground', fx0, fg - 0.05, fz0, fx1, fg + 0.03, fz1, '#5b4631', 0.05);
      for (let z = fz0 + 0.8; z < fz1 - 0.4; z += 1.15) box('trim', fx0 + 4.5, fg + 0.02, z - 0.28, fx1 - 0.6, fg + 0.36 + ((z * 7) % 1) * 0.08, z + 0.28, ((z * 13) % 1) < 0.5 ? '#5f9a3f' : '#6fa84a', 0.1);
      plane(xD - 0.05, zc - 1.6, xD + 3.2, zc + 1.6, fg + 0.06, 2.4);                           // the pool where the water spreads into the field
      // the falling drops (one Points object): spawned at the top bucket of the wheel, they arc into the channel head
      const N = q === 0 ? 56 : 100, pos = new Float32Array(N * 3).fill(-999), dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      const dm = new THREE.PointsMaterial({ color: '#d4edf7', size: 0.2, transparent: true, opacity: 1, depthWrite: false, sizeAttenuation: true });
      const pts = new THREE.Points(dg, dm); pts.frustumCulled = false; pts.renderOrder = 2; group.add(pts);
      parts.drops = { pts, pos, N, vx: new Float32Array(N), vy: new Float32Array(N), vz: new Float32Array(N), live: new Uint8Array(N), acc: 0, i: 0, yEnd: gy + 0.46, c0: c[0], zc: (c[1] + c[3]) / 2, R: W.R, wx: W.x, wy: hy, wz: W.z }; }
    const e = W.eng; box('pconc', e[0] - 0.75, gy - 0.1, e[1] - 0.55, e[0] + 0.75, gy + 0.25, e[1] + 0.55, '#a8a396', 0.03); box('metal', e[0] - 0.5, gy + 0.25, e[1] - 0.28, e[0] + 0.35, gy + 0.95, e[1] + 0.28, '#3f7650', 0.04);
    box('metal', e[0] + 0.35, gy + 0.3, e[1] - 0.2, e[0] + 0.58, gy + 0.78, e[1] + 0.2, '#2c2e30', 0.02); box('metal', e[0] - 0.62, gy + 0.9, e[1] - 0.05, e[0] - 0.5, gy + 1.5, e[1] + 0.05, '#2a2a2c', 0.02);
    for (const sz of [-1, 1]) { const g = new THREE.CylinderGeometry(0.46, 0.46, 0.07, 14); g.rotateX(Math.PI / 2); g.translate(e[0] + 0.7, gy + 0.62, e[1] + sz * 0.3); B.add('metal', g, '#26282b', 0); }
    // the wheel: a group turned about its horizontal axle (axis along z); every yellow bucket hangs from the rim and stays upright
    const wm = new THREE.MeshStandardMaterial({ color: '#6d5233', roughness: 0.9 }), bm = new THREE.MeshStandardMaterial({ color: '#f0c12e', roughness: 0.7 }), gm = new THREE.MeshStandardMaterial({ color: '#4b4f55', roughness: 0.7, metalness: 0.4 });
    const wg = new THREE.Group(); wg.position.set(W.x, hy, W.z); const gs = [];
    for (const zz of [-0.36, 0.36]) { const t = new THREE.TorusGeometry(W.R, 0.055, 5, q === 0 ? 20 : 28); t.translate(0, 0, zz); gs.push(t); }
    for (let i = 0; i < 6; i++) for (const zz of [-0.36, 0.36]) { const b = new THREE.BoxGeometry(0.07, W.R * 2, 0.07); b.rotateZ(i * Math.PI / 6); b.translate(0, 0, zz); gs.push(b); }
    { const hub = new THREE.CylinderGeometry(0.17, 0.17, 0.95, 10); hub.rotateX(Math.PI / 2); gs.push(hub); }
    for (let i = 0; i < 6; i++) { const b = new THREE.BoxGeometry(0.06, 0.06, 0.8); b.rotateZ(i * Math.PI / 3 + 0.2); b.translate(0, 0, 0); gs.push(b); }
    { let n = 0; for (const g of gs) n += g.attributes.position.count; void n; }
    const wheelMesh = new THREE.Mesh(mergeG(gs), wm); wheelMesh.castShadow = false; wg.add(wheelMesh);
    const bgeo = new THREE.BoxGeometry(0.34, 0.3, 0.62); bgeo.translate(0, -0.15, 0);   // an open-topped bucket hung from its top edge
    const NB = q === 0 ? 8 : 12;
    for (let i = 0; i < NB; i++) { const a = i * 2 * Math.PI / NB, m = new THREE.Mesh(bgeo, bm); m.position.set(Math.cos(a) * (W.R + 0.04), Math.sin(a) * (W.R + 0.04), 0); wg.add(m); parts.buckets.push({ m, a }); }
    // the axle + a gear on it, and the gear housing beside the wheel
    const ax = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 3.0, 8), gm); ax.rotation.x = Math.PI / 2; ax.position.set(W.x, hy, W.z); group.add(ax);
    group.add(wg); parts.wheel = wg;
    // the ox beam: a long timber turned about the gear post (the two oxen pull it round), with a crown gear on the post
    const bg = new THREE.Group(); bg.position.set(W.gx, cmbH(W.gx, W.gz), W.gz);
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.26, 1.7, 8), wm); post.position.y = 0.85; bg.add(post);
    const beamG = new THREE.Group(); const L = W.gr * 2 + 0.5;   // v697: each end rests ON the yoke of an ox (villageanimals.js puts the neck frame under it): beam centre 1.50 m, ends at the oxen's shoulders
    const bm2 = new THREE.Mesh(new THREE.BoxGeometry(L, 0.15, 0.15), wm); bm2.position.y = 1.5; beamG.add(bm2);
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.85, 0.14, 14), wm); crown.position.y = 1.0; beamG.add(crown);
    bg.add(beamG); group.add(bg); parts.beam = beamG; }

  // ---------------------------------------------------------------- yard props: straw heaps, cots (charpai), wood piles, hand pumps
  for (const [x, z, r, h] of VIL.props.hay) { const gy = cmbH(x, z), g = new THREE.SphereGeometry(1, q === 0 ? 8 : 12, q === 0 ? 5 : 7, 0, Math.PI * 2, 0, Math.PI / 2); g.scale(r, h, r); g.translate(x, gy - 0.02, z); B.add('trim', g, '#d6b25c', 0.1);
    const b = new THREE.CylinderGeometry(r * 0.98, r, 0.35, 10); b.translate(x, gy + 0.1, z); B.add('trim', b, '#c9a24f', 0.1); box('wood', x - 0.03, gy + h * 0.85, z - 0.03, x + 0.03, gy + h * 1.25, z + 0.03, '#6b5030', 0); }
  for (const [x, z, ry] of VIL.props.cots) { const gy = cmbH(x, z), al = Math.abs(Math.sin(ry)) < 0.5, L = 0.93, Wd = 0.48, X = al ? L : Wd, Z = al ? Wd : L;
    box('wood', x - X, gy + 0.3, z - Z, x + X, gy + 0.38, z + Z, '#7a5535', 0.06); box('trim', x - X + 0.06, gy + 0.33, z - Z + 0.06, x + X - 0.06, gy + 0.375, z + Z - 0.06, '#b9a373', 0.12);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) box('wood', x + sx * (X - 0.05) - 0.05, gy, z + sz * (Z - 0.05) - 0.05, x + sx * (X - 0.05) + 0.05, gy + 0.32, z + sz * (Z - 0.05) + 0.05, '#6a4a2e', 0.05); }
  for (const [x, z] of VIL.props.wood) { const gy = cmbH(x, z); for (let r = 0; r < 3; r++) for (let i = 0; i < 4 - r; i++) { const zz = z - 0.35 + r * 0.15 + i * 0.2; box('wood', x - 0.65, gy + r * 0.17, zz - 0.09, x + 0.65, gy + r * 0.17 + 0.17, zz + 0.09, i % 2 ? '#6d4e33' : '#7e5c3c', 0.1); } }
  for (const [x, z] of VIL.props.pumps) { const gy = cmbH(x, z); box('pconc', x - 0.32, gy - 0.1, z - 0.32, x + 0.32, gy + 0.18, z + 0.32, '#a9a396', 0.03); box('metal', x - 0.07, gy + 0.18, z - 0.07, x + 0.07, gy + 1.0, z + 0.07, '#2f3b46', 0.03); box('metal', x - 0.14, gy + 0.95, z - 0.1, x + 0.14, gy + 1.15, z + 0.1, '#2f3b46', 0.03); box('metal', x + 0.1, gy + 0.72, z - 0.04, x + 0.45, gy + 0.8, z + 0.04, '#2f3b46', 0.03); box('metal', x - 0.5, gy + 1.12, z - 0.03, x + 0.1, gy + 1.17, z + 0.03, '#9b3a2e', 0.03); }

  // ---------------------------------------------------------------- the house roofs: a plaster cap on the parapet (the parapet itself is the solid wall box battlemap.js already draws)
  for (const b of VIL.houseList || []) { const ry = b.fy + b.fh + 0.3; for (const [x0, z0, x1, z1] of b.vpar || []) B.box('pconc', x0 - 0.05, ry + 0.85, z0 - 0.05, x1 + 0.05, ry + 0.93, z1 + 0.05, '#d4cdbb', 0.02); }
  return parts;
}

function makeWaterTex() {   // a small tiling texture of blue water with pale streaks; the texture offset is scrolled to make it flow
  let tx = null; try { if (typeof document !== 'undefined') { const cv = document.createElement('canvas'); cv.width = 128; cv.height = 32; const c = cv.getContext('2d'); c.fillStyle = '#4a8fa8'; c.fillRect(0, 0, 128, 32);
    for (let i = 0; i < 26; i++) { const x = (i * 53) % 128, y = (i * 29) % 32, w = 14 + (i * 7) % 22; c.fillStyle = i % 3 ? 'rgba(210,238,248,0.38)' : 'rgba(30,80,110,0.28)'; c.beginPath(); c.ellipse(x, y, w / 2, 1.6, 0, 0, 6.2832); c.fill(); if (x + w / 2 > 128) { c.beginPath(); c.ellipse(x - 128, y, w / 2, 1.6, 0, 0, 6.2832); c.fill(); } }
    tx = new THREE.CanvasTexture(cv); tx.wrapS = tx.wrapT = THREE.RepeatWrapping; tx.colorSpace = THREE.SRGBColorSpace; } } catch (e) { tx = null; }
  return tx;
}

function mergeG(list) {   // merge plain geometries (position + normal + uv) into one
  let n = 0, ni = 0; for (const g of list) { n += g.attributes.position.count; ni += g.index ? g.index.count : g.attributes.position.count; }
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2), idx = new Uint32Array(ni); let o = 0, oi = 0;
  for (const g of list) { const p = g.attributes.position, c = p.count; pos.set(p.array, o * 3); nor.set(g.attributes.normal.array, o * 3); if (g.attributes.uv) uv.set(g.attributes.uv.array, o * 2); if (g.index) { for (let i = 0; i < g.index.count; i++) idx[oi++] = g.index.array[i] + o; } else for (let i = 0; i < c; i++) idx[oi++] = o + i; o += c; }
  const m = new THREE.BufferGeometry(); m.setAttribute('position', new THREE.BufferAttribute(pos, 3)); m.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); m.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); m.setIndex(new THREE.BufferAttribute(idx, 1)); return m;
}

/* every frame: turn the wheel with the oxen. ph = the phase (radians) of the first ox round the gear post (the sim only advances it while the oxen are working: scared or dead oxen stop the wheel). */
export function updateVillageParts(parts, ph, dt = 0.016) {
  if (!parts || !parts.wheel) return; const w = parts.wheel; w.rotation.z = -ph * 0.55; for (const b of parts.buckets) b.m.rotation.z = -w.rotation.z;   // hanging buckets stay upright
  if (parts.beam) parts.beam.rotation.y = -ph;
  const run = Math.abs(ph - (parts.lastPh === undefined ? ph : parts.lastPh)) > 1e-5; parts.lastPh = ph; parts.idle = run ? 0 : (parts.idle || 0) + dt;
  const flow = parts.idle < 1.5;   // the water keeps coming for a moment after the oxen stop, then it stops
  if (parts.waterTex && flow) parts.waterTex.offset.x -= dt * 0.55;
  const D = parts.drops; if (!D) return; const P = D.pos;
  if (flow && dt > 0) {   // spawn from the bucket that is highest on the wheel
    D.acc += dt * 60; let top = null, ts = -2; for (const b of parts.buckets) { const th = b.a + w.rotation.z, sn = Math.sin(th); if (sn > ts) { ts = sn; top = th; } }
    while (D.acc >= 1 && top !== null) { D.acc -= 1; const k = D.i; D.i = (D.i + 1) % D.N; const x = D.wx + Math.cos(top) * (D.R + 0.05) + (Math.random() - 0.5) * 0.1, y = D.wy + Math.sin(top) * (D.R + 0.05) - 0.2, tx = D.c0 + 0.15 + Math.random() * 0.8, T = Math.sqrt(2 * Math.max(0.2, y - D.yEnd) / 9.8);
      P[k * 3] = x; P[k * 3 + 1] = y; P[k * 3 + 2] = D.zc + (Math.random() - 0.5) * 0.45; D.vx[k] = (tx - x) / T; D.vy[k] = 0; D.vz[k] = 0; D.live[k] = 1; }
  }
  for (let k = 0; k < D.N; k++) { if (!D.live[k]) continue; D.vy[k] -= 9.8 * dt; P[k * 3] += D.vx[k] * dt; P[k * 3 + 1] += D.vy[k] * dt; P[k * 3 + 2] += D.vz[k] * dt; if (P[k * 3 + 1] < D.yEnd) { D.live[k] = 0; P[k * 3 + 1] = -999; } }
  D.pts.geometry.attributes.position.needsUpdate = true;
}
