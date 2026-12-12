/* v731 THE CONTAINER YARD: everything that is DRAWN of it (yard.js has the layout and the collision). Static things go into the map's merged batches B (almost free); nothing moves.
   Remove: yard.js YARD_ON = false (battlemap.js then never calls drawYard). */
import * as THREE from 'three';
import { YARD, YC, WH, SCAF, BARRIERS, CRATES, DRUMS, POLES, WH_CRATES, SILOS, siloStair, yardContainers, yardFlights, yardPlanks } from './yard.js';

const CL = 12.2, CW = 2.44, CH = 2.6;
const shade = (hex, k) => { const c = new THREE.Color(hex); c.multiplyScalar(k); return '#' + c.getHexString(); };

export function drawYard(B, group, cmbH) {
  const gy = cmbH(YARD.x, YARD.z), Y = (y) => gy + y, W = (u, v) => [YARD.x + u, YARD.z + v];
  const box = (m, x0, y0, z0, x1, y1, z1, c, j = 0.03) => B.box(m, Math.min(x0, x1), y0, Math.min(z0, z1), Math.max(x0, x1), y1, Math.max(z0, z1), c, j);
  const slab = (m, g, c, j = 0.03) => B.add(m, g, c, j);
  // a long board from (x, y, z) climbing in direction d over len metres to height rise; thick = board thickness, w = width
  const board = (x, y, z, d, len, rise, w, thick, col, mat = 'wood') => {
    const ang = Math.atan2(rise, len), l = Math.hypot(len, rise), g = new THREE.BoxGeometry(l, thick, w);
    g.rotateZ(ang); g.rotateY(-Math.atan2(d[1], d[0])); g.translate(x + d[0] * len / 2, y + rise / 2, z + d[1] * len / 2); slab(mat, g, col, 0.05);
  };

  // ---------------------------------------------------------------- the concrete pad (a worn slab with darker oil patches and yellow lane lines)
  { const h = YARD.half, [x0, z0] = W(-h, -h), [x1, z1] = W(h, h);
    box('pconc', x0, gy + 0.005, z0, x1, gy + 0.06, z1, '#9c9b95', 0.05);
    for (let i = -h + 8; i < h; i += 16) { box('pconc', x0 + 0.5, gy + 0.06, YARD.z + i - 0.05, x1 - 0.5, gy + 0.075, YARD.z + i + 0.05, '#7d7a72', 0.02); box('pconc', YARD.x + i - 0.05, gy + 0.06, z0 + 0.5, YARD.x + i + 0.05, gy + 0.075, z1 - 0.5, '#7d7a72', 0.02); }   // expansion joints
    for (const [u, v, w, d] of [[-8, -3, 4, 3], [12, -12, 3, 5], [6, 14, 5, 3], [-18, 14, 3, 4], [24, 5, 4, 3]]) { const [cx, cz] = W(u, v); box('pconc', cx - w / 2, gy + 0.062, cz - d / 2, cx + w / 2, gy + 0.07, cz + d / 2, '#6f6d68', 0.04); }   // oil stains
    for (const v of [-13.5, 1.5]) { box('pconc', x0 + 2, gy + 0.062, YARD.z + v - 0.12, x1 - 2, gy + 0.072, YARD.z + v + 0.12, '#d6b72b', 0.02); }   // yellow lane lines
  }

  // ---------------------------------------------------------------- containers
  for (const c of yardContainers()) {
    const col = YC[c.c], dark = shade(col, 0.62), light = shade(col, 1.12), y0 = Y(c.y0), top = y0 + CH, hl = CL / 2, hw = CW / 2, o = c.open;
    // container-local box: l along the length (+ = the door end for open ones, mirrored for o < 0), t across
    const cb = (m, l0, l1, t0, t1, ya, yb, cc, j = 0.03) => c.ax === 'x' ? box(m, c.x + l0, ya, c.z + t0, c.x + l1, yb, c.z + t1, cc, j) : box(m, c.x + t0, ya, c.z + l0, c.x + t1, yb, c.z + l1, cc, j);
    const dirS = o ? o : 1;   // the end with the doors
    if (!o) cb('pmetal', -hl, hl, -hw, hw, y0, top, col, 0.04); else {   // an open one is a hollow box: floor, two side walls, the closed end, the roof
      cb('wood', -hl + 0.1, hl - 0.1, -hw + 0.1, hw - 0.1, y0 + 0.02, y0 + 0.1, '#7a6347', 0.05);
      cb('pmetal', -hl, hl, -hw, -hw + 0.12, y0, top, col, 0.04); cb('pmetal', -hl, hl, hw - 0.12, hw, y0, top, col, 0.04);
      cb('pmetal', dirS > 0 ? -hl : hl - 0.12, dirS > 0 ? -hl + 0.12 : hl, -hw, hw, y0, top, col, 0.04); cb('pmetal', -hl, hl, -hw, hw, top - 0.12, top, light, 0.04);
    }
    // corrugated ribs on both long sides (vertical, 4 cm proud) and the roof ribs
    const n = Math.floor(CL / 0.46);
    for (let i = 0; i < n; i++) { const l = -hl + 0.3 + i * (CL - 0.6) / (n - 1); for (const s of [-1, 1]) cb('pmetal', l - 0.07, l + 0.07, s < 0 ? -hw - 0.045 : hw - 0.005, s < 0 ? -hw + 0.005 : hw + 0.045, y0 + 0.18, top - 0.18, dark, 0.02); }
    // the frame: four corner posts, top and bottom rails along the sides
    for (const sl of [-1, 1]) for (const st of [-1, 1]) cb('pmetal', sl > 0 ? hl - 0.17 : -hl, sl > 0 ? hl : -hl + 0.17, st > 0 ? hw - 0.17 : -hw, st > 0 ? hw : -hw + 0.17, y0, top, dark, 0.02);   // corner posts
    for (const s of [-1, 1]) { cb('pmetal', -hl, hl, s < 0 ? -hw - 0.05 : hw - 0.07, s < 0 ? -hw + 0.07 : hw + 0.05, top - 0.14, top, dark, 0.02); cb('pmetal', -hl, hl, s < 0 ? -hw - 0.05 : hw - 0.07, s < 0 ? -hw + 0.07 : hw + 0.05, y0, y0 + 0.14, dark, 0.02); }
    // the door end(s): two door leaves with vertical locking rods and handles. Shut container: doors on the + end, a plain end on the other. Open container: the leaves are swung back against the side walls.
    const doorEnd = o ? dirS : 1;
    if (!o) {
      cb('pmetal', doorEnd > 0 ? hl - 0.0 : -hl - 0.06, doorEnd > 0 ? hl + 0.06 : -hl + 0.0, -hw + 0.12, hw - 0.12, y0 + 0.18, top - 0.18, shade(col, 0.88), 0.03);   // door plate
      for (const t of [-0.78, -0.4, 0.4, 0.78]) cb('pmetal', doorEnd > 0 ? hl + 0.05 : -hl - 0.09, doorEnd > 0 ? hl + 0.09 : -hl - 0.05, t - 0.025, t + 0.025, y0 + 0.2, top - 0.2, '#5b5f63', 0.02);   // locking rods
      cb('pmetal', doorEnd > 0 ? hl + 0.05 : -hl - 0.1, doorEnd > 0 ? hl + 0.1 : -hl - 0.05, -0.03, 0.03, y0 + 0.2, top - 0.2, '#25282b', 0.01);   // the seam
      for (const t of [-0.1, 0.1]) cb('pmetal', doorEnd > 0 ? hl + 0.09 : -hl - 0.14, doorEnd > 0 ? hl + 0.14 : -hl - 0.09, t - 0.03, t + 0.03, y0 + 1.0, y0 + 1.3, '#8e9296', 0.01);   // handles
    } else {
      for (const s of [-1, 1]) cb('pmetal', doorEnd > 0 ? hl - 1.2 : -hl, doorEnd > 0 ? hl : -hl + 1.2, s < 0 ? -hw - 0.1 : hw + 0.05, s < 0 ? -hw - 0.05 : hw + 0.1, y0 + 0.2, top - 0.2, shade(col, 0.9), 0.03);   // the open doors lie back against the sides
      for (const s of [-1, 1]) for (const k of [0.3, 0.6, 0.9]) cb('pmetal', (doorEnd > 0 ? hl - 1.2 : -hl) + k - 0.03, (doorEnd > 0 ? hl - 1.2 : -hl) + k + 0.03, s < 0 ? -hw - 0.13 : hw + 0.1, s < 0 ? -hw - 0.1 : hw + 0.13, y0 + 0.25, top - 0.25, '#5b5f63', 0.01);
    }
    // a white plate on the side (the box number) and a lighter stripe
    cb('pmetal', -hl + 1.1, -hl + 2.3, -hw - 0.06, -hw - 0.045, top - 0.7, top - 0.45, '#e9e6dc', 0.01); cb('pmetal', -hl + 1.1, -hl + 2.3, hw + 0.045, hw + 0.06, top - 0.7, top - 0.45, '#e9e6dc', 0.01);
    cb('pmetal', hl - 2.6, hl - 1.2, -hw - 0.06, -hw - 0.045, top - 0.62, top - 0.5, '#e9e6dc', 0.01);
  }

  // ---------------------------------------------------------------- plank ramps and stairs (visible boards; the climbing is done by the invisible steps)
  for (const f of yardFlights()) {
    const base = Y(f.y0), d = f.d, wood = '#9b7a4e', dark = '#6b5233';
    if (f.kind === 'plank') {
      board(f.x, base + 0.02, f.z, d, f.len, f.rise, f.w, 0.09, wood);
      // cross battens every 0.45 m and the two side beams
      for (let i = 0; i < f.n; i++) { const s = (i + 0.5) * 0.45, y = base + f.rise * (s / f.len) + 0.1, cx = f.x + d[0] * s, cz = f.z + d[1] * s; if (d[0]) box('wood', cx - 0.03, y - 0.01, cz - f.w / 2, cx + 0.03, y + 0.04, cz + f.w / 2, dark, 0.04); else box('wood', cx - f.w / 2, y - 0.01, cz - 0.03, cx + f.w / 2, y + 0.04, cz + 0.03, dark, 0.04); }
      for (const sd of [-1, 1]) { const ox = d[0] ? 0 : sd * (f.w / 2 - 0.05), oz = d[0] ? sd * (f.w / 2 - 0.05) : 0; board(f.x + ox, base - 0.06, f.z + oz, d, f.len, f.rise, 0.1, 0.16, dark); }
    } else {   // the scaffold stair: open steel treads on two stringers
      for (let i = 0; i < f.n; i++) { const s0 = i * 0.45, s1 = (i + 1) * 0.45, top = base + (i + 1) * f.st; if (d[0]) { const xa = f.x + d[0] * s0, xb = f.x + d[0] * s1; box('pmetal', xa, top - 0.05, f.z - f.w / 2, xb, top, f.z + f.w / 2, '#4f555b', 0.03); box('pmetal', xa, top - f.st, f.z - f.w / 2, xb, top - f.st + 0.03, f.z - f.w / 2 + 0.05, '#8d9399', 0.03); } else { const za = f.z + d[1] * s0, zb = f.z + d[1] * s1; box('pmetal', f.x - f.w / 2, top - 0.05, za, f.x + f.w / 2, top, zb, '#4f555b', 0.03); } }
      for (const sd of [-1, 1]) board(f.x + (d[0] ? 0 : sd * f.w / 2), base, f.z + (d[0] ? sd * f.w / 2 : 0), d, f.len, f.rise, 0.06, 0.2, '#8d9399', 'pmetal');
      for (const sd of [-1, 1]) board(f.x + (d[0] ? 0 : sd * f.w / 2), base + 1.0, f.z + (d[0] ? sd * f.w / 2 : 0), d, f.len, f.rise, 0.05, 0.05, '#8d9399', 'pmetal');   // handrail
    }
  }
  for (const p of yardPlanks()) { const x0 = Math.min(p.x0, p.x1), x1 = Math.max(p.x0, p.x1), z0 = Math.min(p.z0, p.z1), z1 = Math.max(p.z0, p.z1); box('wood', x0, Y(p.y) - 0.1, z0, x1, Y(p.y) + 0.02, z1, '#9b7a4e', 0.05);
    const alX = (x1 - x0) >= (z1 - z0); const n = Math.max(2, Math.round((alX ? x1 - x0 : z1 - z0) / 0.45)); for (let i = 0; i < n; i++) { const t = (i + 0.5) / n; if (alX) box('wood', x0 + t * (x1 - x0) - 0.025, Y(p.y) + 0.02, z0, x0 + t * (x1 - x0) + 0.025, Y(p.y) + 0.05, z1, '#6b5233', 0.03); else box('wood', x0, Y(p.y) + 0.02, z0 + t * (z1 - z0) - 0.025, x1, Y(p.y) + 0.05, z0 + t * (z1 - z0) + 0.025, '#6b5233', 0.03); } }

  // ---------------------------------------------------------------- the brick warehouse
  { const w = WH, [x0, z0] = W(w.u0, w.v0), [x1, z1] = W(w.u1, w.v1), t = w.t, H = Y(w.h), dz0 = YARD.x + w.door.u0, dz1 = YARD.x + w.door.u1, sv0 = YARD.z + w.side.v0, sv1 = YARD.z + w.side.v1, brick = '#b4684a', brickD = '#97543b';
    box('pbrick', x0, gy - 0.3, z0, dz0, H, z0 + t, brick, 0.06); box('pbrick', dz1, gy - 0.3, z0, x1, H, z0 + t, brick, 0.06); box('pbrick', dz0, gy + w.door.h, z0, dz1, H, z0 + t, brick, 0.06);
    box('pbrick', x0, gy - 0.3, z1 - t, x1, H, z1, brick, 0.06); box('pbrick', x0, gy - 0.3, z0, x0 + t, H, z1, brick, 0.06);
    box('pbrick', x1 - t, gy - 0.3, z0, x1, H, sv0, brick, 0.06); box('pbrick', x1 - t, gy - 0.3, sv1, x1, H, z1, brick, 0.06); box('pbrick', x1 - t, gy + w.side.h, sv0, x1, H, sv1, brick, 0.06);
    box('pconc', x0 - 0.1, gy - 0.3, z0 - 0.1, x1 + 0.1, gy + 0.35, z0, '#8f8c85', 0.03);   // plinth (north face)
    box('pconc', x0 - 0.12, H - 0.25, z0 - 0.12, x1 + 0.12, H, z1 + 0.12, '#cfc9ba', 0.03);   // the cornice band
    box('pconc', x0 - 0.05, H, z0 - 0.05, x1 + 0.05, H + 0.25, z1 + 0.05, '#7c7a75', 0.03);   // the flat roof slab
    const gap0 = YARD.z + w.roofGap.v0, gap1 = YARD.z + w.roofGap.v1;
    box('pbrick', x0, H + 0.25, z0, x1, H + 0.95, z0 + 0.3, brick, 0.05); box('pbrick', x0, H + 0.25, z1 - 0.3, x1, H + 0.95, z1, brick, 0.05); box('pbrick', x0, H + 0.25, z0, x0 + 0.3, H + 0.95, z1, brick, 0.05);
    box('pbrick', x1 - 0.3, H + 0.25, z0, x1, H + 0.95, gap0, brick, 0.05); box('pbrick', x1 - 0.3, H + 0.25, gap1, x1, H + 0.95, z1, brick, 0.05);
    for (const [a, b] of [[x0 - 0.1, z0 - 0.1], [x1 - 0.2, z0 - 0.1], [x0 - 0.1, z1 - 0.2]]) box('pconc', a, H + 0.25, b, a + 0.3, H + 1.05, b + 0.3, '#cfc9ba', 0.03);
    // roller door: raised, the rolled shutter sits above the opening; door frame
    box('pmetal', dz0 - 0.15, gy, z0 - 0.12, dz0 + 0.05, gy + w.door.h + 0.1, z0 + t + 0.04, '#4b5258', 0.03); box('pmetal', dz1 - 0.05, gy, z0 - 0.12, dz1 + 0.15, gy + w.door.h + 0.1, z0 + t + 0.04, '#4b5258', 0.03);
    box('pmetal', dz0 - 0.1, gy + w.door.h - 0.35, z0 - 0.2, dz1 + 0.1, gy + w.door.h + 0.15, z0 + 0.1, '#6c7378', 0.03);
    // side door frame + a lamp over it
    box('pmetal', x1 - t - 0.04, gy, sv0 - 0.1, x1 + 0.1, gy + w.side.h + 0.1, sv0 + 0.04, '#4b5258', 0.03); box('pmetal', x1 - t - 0.04, gy, sv1 - 0.04, x1 + 0.1, gy + w.side.h + 0.1, sv1 + 0.1, '#4b5258', 0.03);
    // high windows (dark glass) on the long walls
    for (let i = 0; i < 5; i++) { const u = x0 + 2.6 + i * 4.2; box('trim', u, gy + 3.6, z1 - t - 0.01, u + 1.6, gy + 4.5, z1 + 0.02, '#26333d', 0.01); box('pconc', u - 0.08, gy + 3.5, z1 + 0.0, u + 1.68, gy + 3.6, z1 + 0.1, '#cfc9ba', 0.01); }
    for (let i = 0; i < 3; i++) { const v = z0 + 3.4 + i * 4.8; box('trim', x0 - 0.02, gy + 3.6, v, x0 + t + 0.01, gy + 4.5, v + 1.6, '#26333d', 0.01); }
    // the floor inside and a few pallets of stock
    box('pconc', x0 + t, gy + 0.005, z0 + t, x1 - t, gy + 0.05, z1 - t, '#85837d', 0.04);
    for (const [u, v, s] of WH_CRATES) { const [cx, cz] = W(u, v); box('wood', cx - s / 2, gy, cz - s / 2, cx + s / 2, gy + s, cz + s / 2, '#a07d4c', 0.06); box('wood', cx - s / 2 - 0.02, gy + s * 0.48, cz - s / 2 - 0.02, cx + s / 2 + 0.02, gy + s * 0.52, cz + s / 2 + 0.02, '#6b5233', 0.03); }
    // the outside stair to the roof, along the east wall (open steel treads on a stringer)
    { const rise = w.h + 0.25, n = Math.round(rise / 0.26), st = rise / n, tr = 0.47, sx0 = x1 + 0.05, sz0 = gap1 - n * tr;
      for (let i = 0; i < n; i++) { const za = sz0 + i * tr, zb = za + tr, top = gy + (i + 1) * st; box('pmetal', sx0, top - 0.05, za, sx0 + 1.8, top, zb, '#4f555b', 0.03); }
      box('pmetal', sx0 + 1.78, gy, sz0, sx0 + 1.86, gy + 0.2, gap1, '#8d9399', 0.02);
      const g = new THREE.BoxGeometry(0.08, 0.06, Math.hypot(n * tr, rise)); g.rotateX(-Math.atan2(rise, n * tr)); g.translate(sx0 + 1.82, gy + rise / 2 + 1.0, sz0 + n * tr / 2); slab('pmetal', g, '#8d9399', 0.02);
      const g2 = g.clone(); g2.translate(-1.74, 0, 0); slab('pmetal', g2, '#8d9399', 0.02);
      for (let i = 0; i <= 5; i++) { const t = i / 5, px = sz0 + n * tr * t, py = gy + rise * t; box('pmetal', sx0 + 1.8, py, px - 0.03, sx0 + 1.86, py + 1.0, px + 0.03, '#8d9399', 0.02); box('pmetal', sx0 - 0.02, py, px - 0.03, sx0 + 0.04, py + 1.0, px + 0.03, '#8d9399', 0.02); } }
  }

  // ---------------------------------------------------------------- scaffolding towers: poles, ledgers, diagonal braces, steel-mesh decks, guard rails
  SCAF.forEach((s, ti) => {
    const [cx, cz] = W(s.u, s.v), hx = s.w / 2, hz = s.d / 2, topY = s.decks[s.decks.length - 1] + 1.1, steel = '#8d9399', mesh = '#43484d';
    for (const [px, pz] of [[-hx, -hz], [hx, -hz], [-hx, hz], [hx, hz]]) box('pmetal', cx + px - 0.07, gy, cz + px * 0 + pz - 0.07, cx + px + 0.07, Y(topY), cz + pz + 0.07, steel, 0.02);
    for (const y of [0.15, ...s.decks.map((d) => d - 0.1), s.decks[s.decks.length - 1] + 1.1]) { for (const pz of [-hz, hz]) box('pmetal', cx - hx, Y(y), cz + pz - 0.04, cx + hx, Y(y) + 0.08, cz + pz + 0.04, steel, 0.02); for (const px of [-hx, hx]) box('pmetal', cx + px - 0.04, Y(y), cz - hz, cx + px + 0.04, Y(y) + 0.08, cz + hz, steel, 0.02); }
    for (const px of [-hx, hx]) { const g = new THREE.BoxGeometry(0.05, 0.05, Math.hypot(s.d, s.decks[0])); g.rotateX(Math.atan2(s.decks[0], s.d)); g.translate(cx + px, gy + s.decks[0] / 2, cz); slab('pmetal', g, steel, 0.02); }   // an X brace on the two sides
    for (const pz of [-hz, hz]) { const g = new THREE.BoxGeometry(Math.hypot(s.w, s.decks[0]), 0.05, 0.05); g.rotateZ(Math.atan2(s.decks[0], s.w)); g.translate(cx, gy + s.decks[0] / 2, cz + pz); slab('pmetal', g, steel, 0.02); }
    for (const d of s.decks) {   // the steel-mesh deck: a dark plate under a grid of bars
      const full = ti === 0 && d === 5.2 ? [cx - hx, cz - hz, cx + hx, cz + 0.25] : [cx - hx, cz - hz, cx + hx, cz + hz];
      box('pmetal', full[0], Y(d) - 0.1, full[1], full[2], Y(d) - 0.05, full[3], '#2d3135', 0.02);
      for (let x = full[0] + 0.12; x < full[2]; x += 0.24) box('pmetal', x - 0.015, Y(d) - 0.05, full[1], x + 0.015, Y(d), full[3], mesh, 0.03);
      for (let z = full[1] + 0.12; z < full[3]; z += 0.24) box('pmetal', full[0], Y(d) - 0.05, z - 0.015, full[2], Y(d), z + 0.015, mesh, 0.03);
      box('pmetal', full[0] - 0.03, Y(d) - 0.12, full[1] - 0.03, full[2] + 0.03, Y(d), full[1] + 0.05, steel, 0.02);
      for (const [a, b, c2, e] of [[full[0], full[1], full[2], full[1] + 0.05], [full[2] - 0.05, full[1], full[2], full[3]]]) { box('pmetal', a, Y(d), b, c2, Y(d) + 0.07, e, steel, 0.02); box('pmetal', a, Y(d) + 0.5, b, c2, Y(d) + 0.56, e, steel, 0.02); box('pmetal', a, Y(d) + 1.05, b, c2, Y(d) + 1.12, e, steel, 0.02); }   // guard rails: toe board, mid rail, top rail (north and east)
    }
    if (ti === 0) { const n = Math.round(2.6 / 0.2), tr = (s.w - 0.4) / n, st = 2.6 / n; for (let i = 0; i < n; i++) box('pmetal', cx - hx + 0.2 + i * tr, Y(2.6) + (i + 1) * st - 0.06, cz + 0.2, cx - hx + 0.2 + (i + 1) * tr, Y(2.6) + (i + 1) * st, cz + hz - 0.15, '#4f555b', 0.03); }   // the stair inside the tall tower
  });

  // ---------------------------------------------------------------- jersey barriers, crates, oil drums, lamp poles
  for (const b of BARRIERS) { const [x, z] = W(b.u, b.v), w = b.ax === 'x' ? 3.0 : 0.6, d = b.ax === 'x' ? 0.6 : 3.0; box('pconc', x - w / 2, gy, z - d / 2, x + w / 2, gy + 0.32, z + d / 2, '#b7b4aa', 0.04);
    const w2 = b.ax === 'x' ? 3.0 : 0.34, d2 = b.ax === 'x' ? 0.34 : 3.0; box('pconc', x - w2 / 2, gy + 0.32, z - d2 / 2, x + w2 / 2, gy + 0.9, z + d2 / 2, '#b7b4aa', 0.04);
    if (b.ax === 'x') { box('pconc', x - 0.5, gy + 0.6, z - 0.175, x - 0.1, gy + 0.78, z + 0.175, '#c8402f', 0.02); } else box('pconc', x - 0.175, gy + 0.6, z - 0.5, x + 0.175, gy + 0.78, z - 0.1, '#c8402f', 0.02); }
  for (const [u, v, s] of CRATES) { const [x, z] = W(u, v); box('wood', x - s / 2, gy, z - s / 2, x + s / 2, gy + s, z + s / 2, '#a37f4c', 0.07); box('wood', x - s / 2 - 0.02, gy, z - s / 2 - 0.02, x + s / 2 + 0.02, gy + 0.1, z + s / 2 + 0.02, '#6b5233', 0.03); box('wood', x - s / 2 - 0.02, gy + s - 0.1, z - s / 2 - 0.02, x + s / 2 + 0.02, gy + s, z + s / 2 + 0.02, '#6b5233', 0.03); }
  for (const [u, v, c] of DRUMS) { const [x, z] = W(u, v), g = new THREE.CylinderGeometry(0.29, 0.29, 0.9, 12); g.translate(x, gy + 0.45, z); slab('pmetal', g, c, 0.04); const r = new THREE.CylinderGeometry(0.3, 0.3, 0.05, 12); r.translate(x, gy + 0.3, z); slab('pmetal', r, shade(c, 0.7), 0.02); const r2 = r.clone(); r2.translate(0, 0.3, 0); slab('pmetal', r2, shade(c, 0.7), 0.02); }
  for (const [u, v] of POLES) { const [x, z] = W(u, v); box('pmetal', x - 0.1, gy, z - 0.1, x + 0.1, gy + 8, z + 0.1, '#7d838a', 0.02); box('pmetal', x - 0.1, gy + 7.7, z - 0.1, x + 1.3, gy + 7.82, z + 0.1, '#7d838a', 0.02); box('trim', x + 0.9, gy + 7.55, z - 0.25, x + 1.6, gy + 7.7, z + 0.25, '#f2ecd0', 0.01); }

  // ---------------------------------------------------------------- v732 the two SILOS (the default map's silo: grey steel cylinder with a FLAT roof + the photo poster), wider and taller, with a spiral stair up the outside
  const qv = new THREE.Vector3(), q0 = new THREE.Vector3(1, 0, 0);
  const rod = (m, x0, y0, z0, x1, y1, z1, th, col) => { const dx = x1 - x0, dy = y1 - y0, dz = z1 - z0, L = Math.hypot(dx, dy, dz), g = new THREE.BoxGeometry(L, th, th); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(q0, qv.set(dx / L, dy / L, dz / L))); g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); slab(m, g, col, 0.02); };
  for (const s of SILOS) {
    const [cx, cz] = W(s.u, s.v), r = s.r, h = s.h, top = Y(h), cyl = (r0, hh, y, col, mat = 'pmetal', seg = 40) => { const g = new THREE.CylinderGeometry(r0, r0, hh, seg); g.translate(cx, y + hh / 2, cz); slab(mat, g, col, 0.03); };
    cyl(r + 6.6, 0.07, gy, '#9c9b95', 'pconc', 48);   // the concrete apron
    cyl(r, h, gy, '#b9bec4');   // the steel body
    cyl(r + 0.2, 0.5, gy, '#7d838a');   // the foot ring
    for (const y of [1.6, 5.6, 9.6, 13.6, 16.2]) cyl(r + 0.07, 0.26, gy + y, '#8e949b');   // the steel bands
    for (let k = 0; k < 24; k++) { const a = k * Math.PI / 12, g = new THREE.BoxGeometry(0.07, h - 0.9, 0.07); g.rotateY(-a + Math.PI / 2); g.translate(cx + Math.cos(a) * (r + 0.04), gy + 0.5 + (h - 0.9) / 2, cz + Math.sin(a) * (r + 0.04)); slab('pmetal', g, '#a4aab1', 0.02); }   // the seams between the steel sheets
    cyl(r + 0.16, 0.3, top - 0.3, '#9ea4ab');   // the roof rim (its top is exactly the walkable roof)
    { const st = siloStair(s), aT = st.aT, angD = (a) => Math.abs((((a - aT + Math.PI) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI) - Math.PI);
      for (let k = 0; k < 40; k++) { const a = k * Math.PI / 20.0; if (angD(a) < 0.4) continue;
        const g = new THREE.BoxGeometry(0.34, 0.95, 0.66); g.rotateY(-a); g.translate(cx + Math.cos(a) * (r - 0.12), top + 0.475, cz + Math.sin(a) * (r - 0.12)); slab('pmetal', g, '#8d9399', 0.02); }   // the parapet blocks
      box('pmetal', cx - 0.9, top, cz - 0.9, cx + 0.9, top + 0.12, cz + 0.9, '#6e747a', 0.02); box('pmetal', cx - 0.6, top + 0.12, cz - 0.6, cx + 0.6, top + 0.5, cz + 0.6, '#9aa0a6', 0.02);   // a roof hatch + vent (just a picture)
      // v825 the STRAIGHT stair: steel tread plates with a riser plate, the landings with a thick edge, columns under the landings, a hand rail with posts on both sides
      const rise = s.h / st.steps.length;
      for (const t of st.steps) { const y = Y(t.top); box('pmetal', cx + t.x0, y - 0.08, cz + t.z0, cx + t.x1, y, cz + t.z1, '#4f555b', 0.03);
        box('trim', cx + t.x0, y - rise, cz + t.z0, cx + t.x1, y - 0.08, cz + t.z1, '#2f3438', 0.02); }   // plate + a dark filled block under it (the stair looks like a real steel stair, not floating plates)
      for (const l of st.lands) { const y = Y(l.top); box('pmetal', cx + l.x0, y - 0.3, cz + l.z0, cx + l.x1, y, cz + l.z1, '#4f555b', 0.03); box('pmetal', cx + l.x0 - 0.03, y - 0.34, cz + l.z0 - 0.03, cx + l.x1 + 0.03, y - 0.25, cz + l.z1 + 0.03, '#8d9399', 0.02); }
      for (const [x, z, t] of st.cols) box('pmetal', cx + x - 0.12, gy, cz + z - 0.12, cx + x + 0.12, Y(t) - 0.3, cz + z + 0.12, '#6e747a', 0.02);
      for (const line of [st.poly.out, st.poly.inn]) { let prev = null; for (const [x, z, t] of line) { const px = cx + x, pz = cz + z, y = Y(t); box('pmetal', px - 0.025, y, pz - 0.025, px + 0.025, y + 1.0, pz + 0.025, '#8d9399', 0.02); if (prev) rod('pmetal', prev[0], prev[1] + 1.0, prev[2], px, y + 1.0, pz, 0.05, '#8d9399'); prev = [px, y, pz]; } } }
    // the photo poster of the default silo (Haris's beanie picture, cut out), curved round the steel, facing the yard
    if (typeof document !== 'undefined') {
      if (!drawYard.pm) { const tx = new THREE.TextureLoader().load('models/props/silo-pic.webp'); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 4; drawYard.pm = new THREE.MeshLambertMaterial({ map: tx, transparent: true, alphaTest: 0.03, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }); }
      const ph = 12.4, pw = ph * 0.639, arc = pw / (r + 0.05), face = Math.atan2(YARD.x - cx, YARD.z - cz), g = new THREE.CylinderGeometry(r + 0.05, r + 0.05, ph, 28, 1, true, face - arc / 2, arc);
      const m = new THREE.Mesh(g, drawYard.pm); m.position.set(cx, gy + 2.2 + ph / 2, cz); m.name = 'siloPhoto'; group.add(m);
    }
  }
}
