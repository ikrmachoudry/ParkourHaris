// v708 PUBG-STYLE AMMO BOXES (made in code). One clear picture per caliber, readable from far away BEFORE you pick it up:
//   a flat cardboard-style box in the caliber's colour, a bright colour stripe on the lid with a big bullet drawn on it, and the real round(s) standing in
//   an open tray in front of the box (so you see the actual size of the bullet: tiny brass 9mm, slim green-tip 5.56, long orange-tip 7.62, red 12-gauge
//   shells, long purple-tip .300).
import * as THREE from 'three';

export const AMMO_STYLE = {
  am9:   { col: '#e8b923', dark: '#8a6a0c', name: '9MM',    kind: 'pistol', len: 0.075, rad: 0.0105, tip: '#d9a05a', case: '#d9b24a', n: 12 },
  am556: { col: '#4ea53a', dark: '#2a5f1e', name: '5.56',   kind: 'rifle',  len: 0.145, rad: 0.0085, tip: '#58c23c', case: '#d9b24a', n: 10 },
  am762: { col: '#e8731c', dark: '#8a3f08', name: '7.62',   kind: 'rifle',  len: 0.165, rad: 0.0115, tip: '#e8731c', case: '#d9b24a', n: 8 },
  am12:  { col: '#d93a3a', dark: '#7c1717', name: '12 GA',  kind: 'shell',  len: 0.14,  rad: 0.0200, tip: '#d93a3a', case: '#d9b24a', n: 5 },
  am300: { col: '#9a5fe8', dark: '#4c2488', name: '.300',   kind: 'rifle',  len: 0.20,  rad: 0.0125, tip: '#b78cff', case: '#cfd3d8', n: 6 },
  ammo:  { col: '#e8c74a', dark: '#7a6620', name: 'AMMO',   kind: 'rifle',  len: 0.12,  rad: 0.0100, tip: '#c9a24a', case: '#d9b24a', n: 8 },
};
const _g = {}, _m = {};
const geo = (k, f) => _g[k] || (_g[k] = f());
const mat = (c, r = 0.55, m = 0) => { const k = c + r + m; return _m[k] || (_m[k] = new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m })); };
const flat = (c) => { const k = 'f' + c; return _m[k] || (_m[k] = new THREE.MeshBasicMaterial({ color: c })); };
function labelTex(st) {
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 128; const g = cv.getContext('2d');
  g.fillStyle = st.col; g.fillRect(0, 0, 256, 128); g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(0, 0, 256, 14); g.fillRect(0, 114, 256, 14);
  // a big bullet silhouette on the left, the caliber on the right
  g.save(); g.translate(30, 64); g.fillStyle = '#f4efe2'; g.beginPath(); g.moveTo(0, -14); g.lineTo(54, -14); g.lineTo(76, -6); g.lineTo(76, 6); g.lineTo(54, 14); g.lineTo(0, 14); g.closePath(); g.fill();
  g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(0, -14, 10, 28); g.restore();
  g.fillStyle = '#fff'; g.font = '900 54px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = 8; g.strokeStyle = 'rgba(0,0,0,.6)'; g.strokeText(st.name, 178, 66); g.fillText(st.name, 178, 66);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
const _lt = {};
function round(st) {   // one real round (casing + bullet), lying along +x, centred on its own middle
  const g = new THREE.Group(), r = st.rad, L = st.len;
  if (st.kind === 'shell') {   // 12-gauge: a fat red plastic hull with a short brass base
    const hull = new THREE.Mesh(geo('shh', () => new THREE.CylinderGeometry(1, 1, 1, 14)), mat(st.col, 0.5)); hull.scale.set(r, L * 0.72, r); hull.rotation.z = Math.PI / 2; hull.position.x = L * 0.14; g.add(hull);
    const base = new THREE.Mesh(geo('shb', () => new THREE.CylinderGeometry(1, 1, 1, 14)), mat('#d9b24a', 0.3, 0.7)); base.scale.set(r * 1.04, L * 0.28, r * 1.04); base.rotation.z = Math.PI / 2; base.position.x = -L * 0.36; g.add(base);
    return g;
  }
  const cs = new THREE.Mesh(geo('rc', () => new THREE.CylinderGeometry(1, 1, 1, 12)), mat(st.case, 0.28, 0.75)); cs.scale.set(r, L * 0.62, r); cs.rotation.z = Math.PI / 2; cs.position.x = -L * 0.19; g.add(cs);
  const bl = new THREE.Mesh(geo('rb', () => { const p = []; for (let i = 0; i <= 6; i++) { const t = i / 6; p.push(new THREE.Vector2(Math.max(0.001, Math.cos(t * Math.PI / 2) * 0.92 + 0.02), t)); } return new THREE.LatheGeometry(p, 12); }), mat(st.tip, 0.35, 0.3));
  bl.scale.set(r * 0.95, L * 0.4, r * 0.95); bl.rotation.z = -Math.PI / 2; bl.position.x = L * 0.12; g.add(bl);
  return g;
}
// icon = true: for the backpack picture (a bit bigger, tilted toward the camera)
export function ammoBox(k, icon) {
  const st = AMMO_STYLE[k] || AMMO_STYLE.ammo, g = new THREE.Group(), W = 0.36, D = 0.22, H = 0.12;
  const body = new THREE.Mesh(geo('ab', () => new THREE.BoxGeometry(1, 1, 1)), mat(st.dark, 0.7)); body.scale.set(W, H, D); body.position.y = H / 2; g.add(body);
  const lid = new THREE.Mesh(geo('ab', () => new THREE.BoxGeometry(1, 1, 1)), mat(st.col, 0.55)); lid.scale.set(W * 1.02, 0.025, D * 1.02); lid.position.y = H + 0.0125; g.add(lid);
  const tex = _lt[k] || (_lt[k] = labelTex(st)), lab = new THREE.Mesh(geo('pl', () => new THREE.PlaneGeometry(1, 1)), new THREE.MeshBasicMaterial({ map: tex })); lab.scale.set(W * 0.9, D * 0.9 / 2 * 1.0, 1); lab.rotation.x = -Math.PI / 2; lab.position.y = H + 0.027; lab.scale.set(W * 0.92, D * 0.86, 1); g.add(lab);
  // the real rounds in a row on top of the lid's front edge (standing up, tips toward the sky) so you see the real size from above AND from the side
  const n = Math.min(st.n, 8), row = new THREE.Group();
  for (let i = 0; i < n; i++) { const r = round(st); r.rotation.z = Math.PI / 2; r.position.set(-W * 0.4 + (i + 0.5) * (W * 0.8 / n), H + 0.03 + st.len * 0.5 - (st.kind === 'shell' ? 0.0 : 0.0), D * 0.5 + st.rad * 1.4); row.add(r); }
  // rounds stand at the front, leaning on the box: tilt the whole row back a little
  row.rotation.x = 0; g.add(row);
  g.userData.ammoCol = st.col;
  if (icon) { g.rotation.set(0.5, -0.7, 0); g.scale.setScalar(2.0); }
  return g;
}

// v785 ATTACHMENTS, REDONE: each one is a small, believable gun part (real proportions, lathe / swept / extruded shapes, polymer + steel materials) with ONE coloured accent band so the kind still reads from far away
// (the colours match the loot beams: compensator cyan, extended mag yellow, vertical grip orange, tactical stock green, 4x scope red). All real sizes are in metres and then scaled up to be seen on the ground / in the bag.
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
const POLY = () => mat('#1f2226', 0.62, 0.15), STEEL = () => mat('#9aa3ad', 0.3, 0.85), DARKM = () => mat('#2c3036', 0.4, 0.75), RUB = () => mat('#101113', 0.92, 0), SCR = () => mat('#6b727b', 0.35, 0.9);
const lathe = (pts, seg = 28) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(Math.max(0.0001, r), y)), seg);
const put = (g, geom, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { const me = new THREE.Mesh(geom, m); me.position.set(x, y, z); me.rotation.set(rx, ry, rz); g.add(me); return me; };
const rbox = (w, h, d, r = 0.004) => new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.2, h / 2.2, d / 2.2));
const cyl = (r0, r1, h, seg = 20) => new THREE.CylinderGeometry(r0, r1, h, seg);

// COMPENSATOR (muzzle brake): a threaded collar, a ported steel body (slots across the top and both sides, closed underneath), a chamfered muzzle with the bore hole, a cyan ring. Lies along +x (x = the muzzle end).
export function compModel(icon) {
  const g = new THREE.Group(), a = new THREE.Group(), R = 0.0235, L = 0.11;
  const body = lathe([[0.0, -L / 2], [R * 0.72, -L / 2], [R * 0.72, -L / 2 + 0.012], [R * 0.88, -L / 2 + 0.014], [R * 0.88, -L / 2 + 0.024], [R, -L / 2 + 0.028], [R, L / 2 - 0.012], [R * 0.9, L / 2 - 0.004], [R * 0.7, L / 2], [R * 0.34, L / 2], [R * 0.34, L / 2 - 0.05], [0.0, L / 2 - 0.05]]);
  put(a, body, STEEL(), 0, 0, 0);   // along y for now: turned to x at the end
  for (let i = 0; i < 3; i++) for (const [px, pz] of [[-1, 0], [0, 1], [0, -1]]) {   // the gas ports: three slots across the top and both sides (nothing underneath), dark insets with a steel lip
    const y = -0.004 + i * 0.022, lip = put(a, rbox(0.0042, 0.0095, 0.019, 0.0012), STEEL(), px * (R + 0.0003), y, pz * (R + 0.0003)); lip.rotation.y = px ? 0 : Math.PI / 2;
    const dk = put(a, rbox(0.0046, 0.0062, 0.0155, 0.001), mat('#08090b', 0.9, 0.1), px * (R + 0.0011), y, pz * (R + 0.0011)); dk.rotation.y = px ? 0 : Math.PI / 2; }
  put(a, cyl(R * 1.025, R * 1.025, 0.006, 28), mat('#2fd8ff', 0.35, 0.3), 0, -L / 2 + 0.036, 0);   // identification ring (cyan)
  put(a, new THREE.TorusGeometry(R * 0.36, 0.0016, 8, 20), DARKM(), 0, L / 2, 0).rotation.x = Math.PI / 2;   // the bore lip
  a.rotation.z = -Math.PI / 2; g.add(a);   // the muzzle (+y of the lathe) now points to +x
  g.scale.setScalar(icon ? 5.6 : 4.0); if (icon) g.rotation.set(0.2, 0.55, 0.3); else g.position.y = 0.05;
  return g;
}

// EXTENDED MAG: a long banana rifle magazine (5.56 STANAG shape) swept along an arc: ribbed sides, a front spine, steel feed lips on top and a bulged yellow-banded base plate that makes it longer than the normal one.
export function extMagModel(icon) {
  const g = new THREE.Group(), body = new THREE.Group(), N = 30, W = 0.042, D = 0.064, LEN = 0.23, CURV = 0.75;   // CURV = total bend (radians)
  const sec = (t, k = 1) => { const a = CURV * t, R = LEN / CURV; return { x: R * (1 - Math.cos(a)), y: -R * Math.sin(a), a, w: W * (1 + 0.06 * t) * k, d: D * (1 + 0.02 * t) * k }; };
  const pos = [], idx = [], ring = 8;   // each section = a rounded rectangle (8 points) in the (z, tangent-normal) plane
  const prof = [[-1, -1], [0, -1.06], [1, -1], [1.04, 0], [1, 1], [0, 1.02], [-1, 1], [-1.04, 0]];
  for (let i = 0; i <= N; i++) { const q = sec(i / N); for (const [pz, pn] of prof) { const nx = Math.cos(q.a), ny = -Math.sin(q.a); pos.push(q.x + nx * pn * q.d / 2, q.y + ny * pn * q.d / 2, pz * q.w / 2); } }
  for (let i = 0; i < N; i++) for (let j = 0; j < ring; j++) { const a = i * ring + j, b = i * ring + (j + 1) % ring, c = (i + 1) * ring + j, d = (i + 1) * ring + (j + 1) % ring; idx.push(a, b, c, b, d, c); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx); geo.computeVertexNormals();
  put(body, geo, mat('#2a2d32', 0.5, 0.45), 0, 0, 0);
  const cap = (t, flip) => { const q = sec(t), c = put(body, rbox(q.d * 1.02, 0.006, q.w * 1.02, 0.002), mat('#2a2d32', 0.5, 0.45), q.x, q.y, 0); void flip; c.rotation.z = -q.a; };
  for (let i = 1; i < 14; i++) { const t = 0.07 + i * 0.062, q = sec(t); const rb = put(body, rbox(q.d * 1.03, 0.0035, q.w * 1.03, 0.0012), mat('#15171a', 0.7, 0.3), q.x, q.y, 0); rb.rotation.z = -q.a; }   // the horizontal ribs
  { const q = sec(0.0); put(body, rbox(D * 1.0, 0.012, W * 1.04, 0.003), STEEL(), q.x, q.y + 0.004, 0); put(body, rbox(0.014, 0.008, W * 0.9, 0.002), STEEL(), q.x - 0.014, q.y + 0.012, 0); put(body, rbox(0.014, 0.008, W * 0.9, 0.002), STEEL(), q.x + 0.014, q.y + 0.012, 0); }   // feed lips
  { const q = sec(1.0), bp = put(body, rbox(q.d * 1.28, 0.02, q.w * 1.3, 0.006), mat('#ffd23a', 0.45, 0.25), q.x + 0.004, q.y - 0.01, 0); bp.rotation.z = -q.a; }   // the yellow base plate
  cap(0.0);
  body.position.set(-0.02, 0.115, 0); g.add(body); const wrap = new THREE.Group(); wrap.add(g);
  wrap.scale.setScalar(icon ? 2.2 : 1.7); if (icon) wrap.rotation.set(0, 0.6, 0.15); else { wrap.rotation.z = Math.PI / 2; wrap.position.y = 0.06; }
  return wrap;
}

// VERTICAL GRIP: a picatinny clamp (two screws), a tapered ribbed rubber handle with finger grooves and a flared base, an orange ring. Stands upright (y).
export function gripModel(icon) {
  const g = new THREE.Group();
  const handle = lathe([[0.0, -0.09], [0.0165, -0.09], [0.0185, -0.083], [0.0172, -0.07], [0.0158, -0.062], [0.0172, -0.054], [0.0158, -0.046], [0.0172, -0.038], [0.0158, -0.03], [0.0172, -0.022], [0.0158, -0.014], [0.0172, -0.006], [0.0158, 0.002], [0.0185, 0.014], [0.0205, 0.024], [0.0, 0.024]], 22);
  put(g, handle, RUB(), 0, 0, 0);
  put(g, new THREE.TorusGeometry(0.0192, 0.0022, 8, 22), mat('#ff8a2a', 0.5, 0.2), 0, 0.012, 0).rotation.x = Math.PI / 2;
  put(g, cyl(0.0225, 0.0225, 0.014, 22), POLY(), 0, 0.031, 0);   // the neck
  put(g, rbox(0.05, 0.012, 0.045, 0.003), DARKM(), 0, 0.044, 0);   // clamp top
  put(g, rbox(0.044, 0.01, 0.052, 0.003), DARKM(), 0, 0.057, 0);   // the rail block
  for (const sx of [-0.017, 0.017]) { put(g, rbox(0.012, 0.012, 0.012, 0.003), DARKM(), sx, 0.05, 0.03); put(g, cyl(0.0042, 0.0042, 0.012, 12), SCR(), sx, 0.05, 0.036).rotation.x = Math.PI / 2; }   // the clamp screws
  for (let i = -2; i <= 2; i++) put(g, rbox(0.052, 0.0022, 0.0035, 0.001), mat('#14161a', 0.6, 0.5), 0, 0.0625, i * 0.0075);   // the rail slots it sits on
  g.position.y = 0.03; const wrap = new THREE.Group(); wrap.add(g); wrap.scale.setScalar(icon ? 5.6 : 4.2); if (icon) wrap.rotation.set(0.2, 0.5, 0.25);
  return wrap;
}

// TACTICAL STOCK: a collapsible buttstock on a notched buffer tube: the extruded side profile (cheek riser on top, a hooked heel), a ribbed rubber butt pad, a green release button and a sling loop. Lies along x (the buffer tube points to +x).
export function stockModel(icon) {
  const g = new THREE.Group();
  const sh = new THREE.Shape(); sh.moveTo(-0.115, 0.034); sh.lineTo(-0.1, 0.044); sh.lineTo(-0.02, 0.044); sh.lineTo(0.0, 0.036); sh.lineTo(0.05, 0.03); sh.lineTo(0.05, -0.012); sh.lineTo(-0.02, -0.014); sh.lineTo(-0.08, -0.036); sh.lineTo(-0.108, -0.056); sh.lineTo(-0.124, -0.05); sh.lineTo(-0.122, 0.0); sh.closePath();
  const ext = new THREE.ExtrudeGeometry(sh, { depth: 0.036, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.004, bevelSegments: 2, curveSegments: 6 }); ext.translate(0, 0, -0.018);
  put(g, ext, POLY(), 0, 0, 0);
  put(g, rbox(0.074, 0.012, 0.03, 0.004), mat('#a08a5a', 0.7, 0), -0.056, 0.05, 0);   // the cheek-weld pad
  { const pad = new THREE.Shape(); pad.moveTo(-0.128, 0.034); pad.lineTo(-0.134, 0.0); pad.lineTo(-0.133, -0.05); pad.lineTo(-0.125, -0.062); pad.lineTo(-0.12, -0.05); pad.lineTo(-0.121, 0.0); pad.lineTo(-0.122, 0.034); pad.closePath(); put(g, new THREE.ExtrudeGeometry(pad, { depth: 0.04, bevelEnabled: true, bevelThickness: 0.002, bevelSize: 0.002, bevelSegments: 1 }), RUB(), 0, 0, -0.02); for (let i = 0; i < 6; i++) put(g, rbox(0.003, 0.0035, 0.044, 0.001), mat('#25272a', 0.9, 0), -0.1345, 0.024 - i * 0.013, 0); }
  put(g, cyl(0.0165, 0.0165, 0.17, 22), STEEL(), 0.085 + 0.0, 0.0, 0).rotation.z = Math.PI / 2;   // the buffer tube
  for (let i = 0; i < 6; i++) put(g, rbox(0.0035, 0.0035, 0.012, 0.001), mat('#15171a', 0.6, 0.5), 0.02 + i * 0.012, -0.0172, 0);   // the notches underneath
  put(g, cyl(0.0185, 0.0185, 0.012, 22), DARKM(), 0.165, 0.0, 0).rotation.z = Math.PI / 2;   // the castle nut
  put(g, rbox(0.016, 0.006, 0.012, 0.002), mat('#4ee05a', 0.5, 0.2), -0.02, -0.021, 0.019);   // the green release button
  put(g, new THREE.TorusGeometry(0.0085, 0.0018, 8, 16), SCR(), -0.095, -0.016, 0.026);   // the sling loop
  g.scale.setScalar(icon ? 2.3 : 1.7); if (icon) g.rotation.set(0.25, -0.6, 0); else g.position.y = 0.03;
  return g;
}

// 4X SCOPE (ACOG style): rear eyepiece, a fat central tube with the turrets (top = elevation, side = windage), a flared objective bell with a blue coated lens, a red ring, and a picatinny mount with two clamp screws. Lies along x (the objective points to +x).
export function sc4Model(icon) {
  const g = new THREE.Group(), a = new THREE.Group(), L = 0.17;
  const tube = lathe([[0.0, -L / 2], [0.0185, -L / 2], [0.0205, -L / 2 + 0.008], [0.0165, -L / 2 + 0.018], [0.017, -L / 2 + 0.05], [0.021, -L / 2 + 0.07], [0.0215, L / 2 - 0.05], [0.0235, L / 2 - 0.036], [0.031, L / 2 - 0.012], [0.0335, L / 2], [0.0, L / 2]], 32);
  put(a, tube, mat('#202428', 0.42, 0.6), 0, 0, 0);
  put(a, new THREE.CircleGeometry(0.0305, 28), new THREE.MeshStandardMaterial({ color: '#4d8fe0', roughness: 0.06, metalness: 0.7, emissive: '#143a78', emissiveIntensity: 0.7 }), 0, L / 2 - 0.0015, 0).rotation.x = -Math.PI / 2;   // the objective lens
  put(a, new THREE.CircleGeometry(0.0165, 24), new THREE.MeshStandardMaterial({ color: '#3a6fb8', roughness: 0.08, metalness: 0.6, emissive: '#0e2a58', emissiveIntensity: 0.5 }), 0, -L / 2 + 0.0005, 0).rotation.x = Math.PI / 2;   // the eyepiece lens
  put(a, cyl(0.0225, 0.0225, 0.007, 30), mat('#ff3b3b', 0.4, 0.3), 0, 0.012, 0);   // the red identification ring
  put(a, cyl(0.0095, 0.0095, 0.02, 20), DARKM(), 0.0, 0.005, 0.0295).rotation.x = Math.PI / 2;   // windage turret (side)
  put(a, cyl(0.0105, 0.0105, 0.006, 20), STEEL(), 0.0, 0.005, 0.0405).rotation.x = Math.PI / 2;
  a.rotation.z = -Math.PI / 2; g.add(a);   // axis (the lathe's +y) -> +x
  put(g, cyl(0.0095, 0.0095, 0.02, 20), DARKM(), 0.005, 0.0295, 0);   // elevation turret (top)
  put(g, cyl(0.0105, 0.0105, 0.006, 20), STEEL(), 0.005, 0.0405, 0);
  put(g, rbox(0.085, 0.008, 0.05, 0.003), DARKM(), -0.01, -0.0235, 0);   // the mount plate
  for (const sx of [-0.04, 0.02]) { put(g, rbox(0.02, 0.016, 0.054, 0.003), DARKM(), sx, -0.032, 0); put(g, cyl(0.004, 0.004, 0.012, 12), SCR(), sx, -0.036, 0.03).rotation.x = Math.PI / 2; }
  for (let i = 0; i < 4; i++) put(g, rbox(0.0035, 0.004, 0.056, 0.001), mat('#14161a', 0.6, 0.5), -0.05 + i * 0.022, -0.04, 0);
  g.scale.setScalar(icon ? 4.2 : 3.0); if (icon) g.rotation.set(0, 0.5, 0.22); else g.position.y = 0.09;
  return g;
}

/* v814 ENERGY DRINK CAN (PUBG's third boost item: +40 boost, 4 s), made in code: a blue aluminium can with a white band, a yellow lightning bolt printed on a canvas wrap, a silver top rim with a ring pull and a silver base. Standing upright, bottom at y = 0; about 0.13 m tall like a real can. */
let _drinkTex = null;
function drinkTex() {
  if (_drinkTex) return _drinkTex;
  const c = document.createElement('canvas'); c.width = 256; c.height = 128; const x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, 0, 128); g.addColorStop(0, '#0a3a96'); g.addColorStop(1, '#1d7cff'); x.fillStyle = g; x.fillRect(0, 0, 256, 128);
  x.fillStyle = '#ffffff'; x.fillRect(0, 14, 256, 7); x.fillRect(0, 107, 256, 7);
  for (const cx of [64, 192]) {   /* the wrap repeats once round the can: a bolt on each half so it is seen from every side */
    x.fillStyle = '#ffd400'; x.beginPath(); x.moveTo(cx + 10, 22); x.lineTo(cx - 20, 68); x.lineTo(cx - 3, 68); x.lineTo(cx - 12, 106); x.lineTo(cx + 22, 56); x.lineTo(cx + 3, 56); x.closePath(); x.fill();
    x.lineWidth = 3; x.strokeStyle = '#7a5a00'; x.stroke();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; _drinkTex = t; return t;
}
export function drinkModel(icon) {
  const g = new THREE.Group(), H = 0.13, R = 0.033;
  const sil = new THREE.MeshStandardMaterial({ color: '#d6dae0', metalness: 0.85, roughness: 0.3 });
  const body = new THREE.Mesh(new THREE.CylinderGeometry(R, R, H * 0.84, 28, 1, true), new THREE.MeshStandardMaterial({ map: drinkTex(), metalness: 0.55, roughness: 0.38 })); body.position.y = H * 0.5; g.add(body);
  const top = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.8, R, H * 0.08, 28), sil); top.position.y = H * 0.5 + H * 0.46; g.add(top);   /* shoulder */
  const lid = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.8, R * 0.8, H * 0.02, 28), sil); lid.position.y = H * 0.5 + H * 0.51; g.add(lid);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(R * 0.8, R * 0.07, 8, 28), sil); rim.rotation.x = Math.PI / 2; rim.position.y = H * 0.5 + H * 0.52; g.add(rim);
  const pull = new THREE.Mesh(new THREE.TorusGeometry(R * 0.22, R * 0.05, 6, 14), sil); pull.rotation.x = Math.PI / 2; pull.position.set(R * 0.2, H * 0.5 + H * 0.53, 0); g.add(pull);
  const base = new THREE.Mesh(new THREE.CylinderGeometry(R, R * 0.8, H * 0.08, 28), sil); base.position.y = H * 0.04; g.add(base);
  g.scale.setScalar(icon ? 7 : 3.2); if (icon) { g.position.y = -0.45; g.rotation.set(0.12, -0.5, 0.18); }
  return g;
}

/* v866: 2X SCOPE: the same ACOG-style body as the 4x, a little shorter, with an ORANGE identification ring */
export function sc2Model(icon) {
  const g = sc4Model(icon);
  g.traverse((o) => { if (o.isMesh && o.material && o.material.color && o.material.color.getHexString() === 'ff3b3b') { o.material = o.material.clone(); o.material.color.set('#ffa11f'); } });
  g.scale.multiplyScalar(0.82); return g;
}
