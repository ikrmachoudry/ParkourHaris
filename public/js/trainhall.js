// v688 TRAINING HALL: the training room is no longer a spot on the island. It is a small closed hall (24 x 26 m, 6 m high): a long table of guns along the west wall, a long table of every other item along the east wall,
// and on the far (north) wall a row of round TARGET SIGNS to aim at and fire. Everything is map-local (x, z) like the rest of Jang; the group is shifted by CMB so it sits in the world.
// Cost: ~30 meshes, 3 canvas textures, no lights (the scene's own sun / sky light it); the collision pieces are added to the Jang solids grid (combat.js addSolids) and removed again with the hall.
import * as THREE from 'three';

export const HALL = { w: 24, d: 26, h: 6, tw: 1.4, top: 0.95, wall: 0.4 };

const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const tex = (c, rep) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep[0], rep[1]); } return t; };

// the floor: grey concrete slabs + white range lines every 5 m measured FROM THE TARGET WALL (5 / 10 / 15 / 20 m) with the distance written on them
function floorTex() {
  const PX = 32, c = canvas(HALL.w * PX, HALL.d * PX), g = c.getContext('2d');
  g.fillStyle = '#8b8e93'; g.fillRect(0, 0, c.width, c.height);
  for (let i = 0; i <= HALL.w; i += 4) { g.fillStyle = '#7a7d82'; g.fillRect(i * PX - 1, 0, 2, c.height); }
  for (let j = 0; j <= HALL.d; j += 4) { g.fillStyle = '#7a7d82'; g.fillRect(0, j * PX - 1, c.width, 2); }
  for (let k = 0; k < 900; k++) { g.fillStyle = 'rgba(' + (k % 2 ? '255,255,255' : '0,0,0') + ',0.035)'; g.fillRect(Math.random() * c.width, Math.random() * c.height, 3 + Math.random() * 14, 2 + Math.random() * 8); }
  g.font = '800 30px system-ui,sans-serif'; g.textAlign = 'center';
  for (const m of [5, 10, 15, 20]) {   // the canvas top (v = 1) is the NORTH wall, so a line m metres from it is at y = m * PX
    const y = m * PX; g.fillStyle = '#f4f4f0'; g.fillRect(HALL.w * PX * 0.12, y - 3, HALL.w * PX * 0.76, 6);
    g.fillStyle = '#ffd23f'; g.fillText(m + ' m', HALL.w * PX / 2, y - 10);
  }
  g.fillStyle = '#ffd23f'; g.fillRect(HALL.w * PX / 2 - 3, 0, 6, c.height);
  return tex(c);
}
// a round bullseye: white / black / red rings and a yellow centre. Ring i (0 = the centre) is worth 10 - i points
function boardTex() {
  const S = 256, c = canvas(S, S), g = c.getContext('2d'); g.clearRect(0, 0, S, S);
  const R = [1, 0.84, 0.68, 0.52, 0.36, 0.2], col = ['#16181c', '#f2f2ee', '#16181c', '#d8342a', '#f2f2ee', '#ffd23f'];
  for (let i = 0; i < R.length; i++) { g.beginPath(); g.arc(S / 2, S / 2, R[i] * S / 2 - 1, 0, 6.2832); g.fillStyle = col[i]; g.fill(); }
  g.beginPath(); g.arc(S / 2, S / 2, S / 2 - 2, 0, 6.2832); g.lineWidth = 4; g.strokeStyle = '#000'; g.stroke();
  return tex(c);
}
function signTex(text, bg, fg, w = 512, h = 128) {
  const c = canvas(w, h), g = c.getContext('2d'); g.fillStyle = bg; g.fillRect(0, 0, w, h); g.lineWidth = 8; g.strokeStyle = fg; g.strokeRect(6, 6, w - 12, h - 12);
  g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'; let fs = h * 0.55; g.font = '900 ' + fs + 'px system-ui,sans-serif'; while (g.measureText(text).width > w - 50 && fs > 12) { fs -= 4; g.font = '900 ' + fs + 'px system-ui,sans-serif'; }
  g.fillText(text, w / 2, h / 2 + 3); return tex(c);
}

// score by distance from the centre (fraction of the radius): inside 0.2 = 10 (bullseye), 0.36 = 8, 0.52 = 6, 0.68 = 4, 0.84 = 3, the rim = 2

// cx, cz = the middle of the hall (map-local), gy = the floor height. Returns { group, solids, boards, x0, x1, z0, z1, tables: { gun: x, item: x }, dispose() }
export function buildHall(cx, cz, gy, CMBx, CMBz) {
  const { w, d, h, tw, top, wall } = HALL, x0 = cx - w / 2, x1 = cx + w / 2, z0 = cz - 6, z1 = z0 + d, g = new THREE.Group(); g.name = 'trainHall'; g.position.set(CMBx, 0, CMBz);
  const solids = [], keep = [];
  const M = (c, o = {}) => { const m = new THREE.MeshLambertMaterial({ color: c, ...o }); keep.push(m); return m; };
  const box = (X0, Z0, X1, Z1, Y0, Y1, mat, k, cast = false) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(X1 - X0, Y1 - Y0, Z1 - Z0), mat); m.position.set((X0 + X1) / 2, (Y0 + Y1) / 2, (Z0 + Z1) / 2); m.castShadow = cast; m.receiveShadow = true; g.add(m); keep.push(m.geometry);
    if (k) solids.push({ x0: X0, z0: Z0, x1: X1, z1: Z1, y0: Y0, y1: Y1, k }); return m;
  };
  // floor (a thin slab whose top is at gy) with the textured top
  { const ft = floorTex(), f = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshLambertMaterial({ map: ft })); f.rotation.set(-Math.PI / 2, 0, Math.PI); f.position.set(cx, gy + 0.005, cz - 6 + d / 2); f.receiveShadow = true; g.add(f); keep.push(f.geometry, f.material, ft);
    box(x0 - 1, z0 - 1, x1 + 1, z1 + 1, gy - 1.2, gy - 0.02, M('#55585d')); }
  // walls: solid collision pieces (the inner face is at x0 / x1 / z0 / z1). A darker band covers the lower 1.1 m.
  const wm = M('#e4dfd2'), dm = M('#7d8a99'), T = wall, Y0 = gy - 1, Y1 = gy + h;
  box(x0 - T, z0 - T, x1 + T, z0, Y0, Y1, wm, 'wall');   // south
  box(x0 - T, z1, x1 + T, z1 + T, Y0, Y1, wm, 'wall');   // north (the target wall)
  box(x0 - T, z0, x0, z1, Y0, Y1, wm, 'wall');           // west
  box(x1, z0, x1 + T, z1, Y0, Y1, wm, 'wall');           // east
  // the same four walls again as INVISIBLE 4 m thick collision blocks (and a thick roof): a slow frame (a laptop at 10 fps) moves the player 0.7 m, more than the 0.4 m visible wall, so a thin wall could be stepped through
  { const E = 4; for (const [a, b, c, d] of [[x0 - E, z0 - E, x1 + E, z0], [x0 - E, z1, x1 + E, z1 + E], [x0 - E, z0, x0, z1], [x1, z0, x1 + E, z1]]) solids.push({ x0: a, z0: b, x1: c, z1: d, y0: Y0, y1: Y1, k: 'wall' }); solids.push({ x0: x0 - E, z0: z0 - E, x1: x1 + E, z1: z1 + E, y0: gy + h, y1: gy + h + 3, k: 'roof' }); }
  box(x0, z0 + 0.0, x1, z0 + 0.04, gy, gy + 1.1, dm); box(x0, z1 - 0.04, x1, z1, gy, gy + 1.1, dm); box(x0, z0, x0 + 0.04, z1, gy, gy + 1.1, dm); box(x1 - 0.04, z0, x1, z1, gy, gy + 1.1, dm);
  // ceiling: a roof solid (nothing can be shot / thrown through it) with long light panels
  box(x0 - T, z0 - T, x1 + T, z1 + T, gy + h, gy + h + 0.3, M('#f1efe8'), 'roof');
  { const lm = new THREE.MeshBasicMaterial({ color: '#fffbe8' }); keep.push(lm); for (const px of [x0 + 5, cx, x1 - 5]) for (const pz of [z0 + 4.5, z0 + 13, z0 + 21.5]) { const p = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.06, 0.7), lm); p.position.set(px, gy + h - 0.04, pz); g.add(p); keep.push(p.geometry); } }
  // the two tables (solid, 0.95 m): guns on the west one, every other item on the east one
  const tm = M('#7a5638'), lg = M('#3b3f46'), tz0 = z0 + 1.6, tz1 = z1 - 2.4, tgx = x0 + 2.4, tix = x1 - 2.4;
  const table = (X, kind) => { const a = X - tw / 2, b = X + tw / 2; box(a, tz0, b, tz1, gy + top - 0.07, gy + top, tm, null, true); box(a + 0.12, tz0 + 0.12, b - 0.12, tz1 - 0.12, gy, gy + top - 0.07, lg); solids.push({ x0: a, z0: tz0, x1: b, z1: tz1, y0: gy, y1: gy + top, k: 'prop' });   // a low 'prop' solid (< 1.2 m): it blocks walking, but the 3rd-person camera ignores it (a 'wall' solid pulled the camera onto the player's head beside the table)
    const sg = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 1.15), new THREE.MeshBasicMaterial({ map: signTex(kind === 'gun' ? 'WEAPONS' : 'ITEMS', kind === 'gun' ? '#8f1d1d' : '#1d4f8f', '#ffffff') })); keep.push(sg.geometry, sg.material);
    sg.position.set(kind === 'gun' ? x0 + 0.05 : x1 - 0.05, gy + 3.1, (tz0 + tz1) / 2); sg.rotation.y = kind === 'gun' ? Math.PI / 2 : -Math.PI / 2; g.add(sg); };
  table(tgx, 'gun'); table(tix, 'item');
  // the target wall: a banner and two rows of round signs
  const boards = [], bt = boardTex(), bm = new THREE.MeshBasicMaterial({ map: bt, transparent: true, alphaTest: 0.1, side: THREE.DoubleSide }); keep.push(bm, bt);
  { const bn = new THREE.Mesh(new THREE.PlaneGeometry(8, 1.2), new THREE.MeshBasicMaterial({ map: signTex('TARGET WALL  -  AIM AND FIRE', '#101216', '#ffd23f', 1024, 150) })); keep.push(bn.geometry, bn.material); bn.position.set(cx, gy + 5.2, z1 - 0.03); bn.rotation.y = Math.PI; g.add(bn); }
  const addBoard = (X, Y, r) => { const m = new THREE.Mesh(new THREE.CircleGeometry(r, 36), bm); m.position.set(X, Y, z1 - 0.04); m.rotation.y = Math.PI; g.add(m); keep.push(m.geometry);
    boards.push({ x: X, y: Y, r, m, t: 0 }); };
  for (let i = 0; i < 7; i++) addBoard(cx - 9 + i * 3, gy + 1.5, 0.55);
  for (let i = 0; i < 6; i++) addBoard(cx - 7.5 + i * 3, gy + 3.5, 0.4);
  // a door and an EXIT sign on the south wall (the way you came in)
  { const dr = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 2.3), new THREE.MeshLambertMaterial({ color: '#4a3524' })); dr.position.set(cx, gy + 1.15, z0 + 0.03); g.add(dr); keep.push(dr.geometry, dr.material);
    const ex = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.45), new THREE.MeshBasicMaterial({ map: signTex('EXIT', '#0f6a2c', '#ffffff', 256, 80) })); keep.push(ex.geometry, ex.material); ex.position.set(cx, gy + 2.75, z0 + 0.03); g.add(ex); }
  // bullet holes: a pool of 80 small dark discs placed where my bullets land on a wall
  const holes = [], hg = new THREE.CircleGeometry(0.045, 8), hm = new THREE.MeshBasicMaterial({ color: '#0b0b0b', polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }); keep.push(hg, hm);
  for (let i = 0; i < 80; i++) { const m = new THREE.Mesh(hg, hm); m.visible = false; g.add(m); holes.push(m); }
  let hi = 0;
  const api = {
    group: g, solids, boards, x0, x1, z0, z1, gy, cx, tables: { gun: tgx, item: tix, z0: tz0, z1: tz1 }, top,
    // a bullet landed at map-local (x, y, z): a hole on the wall it hit, and the score when it is on a sign (returns { pts, ring } or null)
    shot(x, y, z) {
      let wx = 0, wz = 0, X = x, Z = z, ry = 0;   // the wall normal (pointing into the hall)
      const dN = Math.abs(z - z1), dS = Math.abs(z - z0), dW = Math.abs(x - x0), dE = Math.abs(x - x1), m = Math.min(dN, dS, dW, dE); if (m > 0.6 || y > gy + h) return null;
      if (m === dN) { wz = -1; Z = z1; ry = Math.PI; } else if (m === dS) { wz = 1; Z = z0; ry = 0; } else if (m === dW) { wx = 1; X = x0; ry = Math.PI / 2; } else { wx = -1; X = x1; ry = -Math.PI / 2; }
      const hit = holes[hi++ % holes.length]; hit.visible = true; hit.position.set(X + wx * 0.05, y, Z + wz * 0.05); hit.rotation.set(0, ry, 0);
      if (m !== dN) return { pts: 0, ring: -1 };
      for (const b of boards) { const dd = Math.hypot(x - b.x, y - b.y); if (dd <= b.r) { const f = dd / b.r, pts = f <= 0.2 ? 10 : f <= 0.36 ? 8 : f <= 0.52 ? 6 : f <= 0.68 ? 4 : f <= 0.84 ? 3 : 2; b.t = 0.35; return { pts, ring: pts === 10 ? 5 : 0, board: b }; } }
      return { pts: 0, ring: -1 };
    },
    // keeps a point (world x, z or y) inside the hall: used for the player's body and the camera (a hard guarantee on top of the collision blocks)
    clampXZ(wx, wz, m) { return [Math.min(x1 + CMBx - m, Math.max(x0 + CMBx + m, wx)), Math.min(z1 + CMBz - m, Math.max(z0 + CMBz + m, wz))]; },
    clearHoles() { for (const m of holes) m.visible = false; hi = 0; },
    dispose() { g.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); for (const m of keep) if (m.dispose) m.dispose(); },
  };
  return api;
}
