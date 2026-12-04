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

// v711 ATTACHMENTS (made in code, one clear shape each, read from far away): COMPENSATOR = a steel muzzle tube with slotted ports and a bright cyan band;
// EXTENDED MAG = a long curved rifle magazine with two yellow bands (a longer magazine than the normal one) and a flared mouth.
export function compModel(icon) {
  const g = new THREE.Group(), steel = mat('#8b939c', 0.35, 0.8), dark = mat('#2d3238', 0.5, 0.6), band = flat('#2fd8ff');
  const tube = new THREE.Mesh(geo('ct', () => new THREE.CylinderGeometry(1, 1, 1, 18)), steel); tube.scale.set(0.045, 0.2, 0.045); tube.rotation.z = Math.PI / 2; tube.position.y = 0.05; g.add(tube);
  const mount = new THREE.Mesh(geo('ct', () => new THREE.CylinderGeometry(1, 1, 1, 18)), dark); mount.scale.set(0.055, 0.05, 0.055); mount.rotation.z = Math.PI / 2; mount.position.set(-0.115, 0.05, 0); g.add(mount);
  for (let i = 0; i < 3; i++) { const slot = new THREE.Mesh(geo('cs', () => new THREE.BoxGeometry(1, 1, 1)), dark); slot.scale.set(0.022, 0.012, 0.1); slot.position.set(-0.03 + i * 0.045, 0.05 + 0.044, 0); g.add(slot); const sl2 = slot.clone(); sl2.position.y = 0.05 - 0.044; g.add(sl2); }
  const bd = new THREE.Mesh(geo('ct', () => new THREE.CylinderGeometry(1, 1, 1, 18)), band); bd.scale.set(0.049, 0.03, 0.049); bd.rotation.z = Math.PI / 2; bd.position.set(0.08, 0.05, 0); g.add(bd);
  const cap = new THREE.Mesh(geo('ct', () => new THREE.CylinderGeometry(1, 1, 1, 18)), dark); cap.scale.set(0.047, 0.01, 0.047); cap.rotation.z = Math.PI / 2; cap.position.set(0.105, 0.05, 0); g.add(cap);
  g.scale.setScalar(icon ? 3.2 : 2.3); if (icon) g.rotation.set(0, 0.5, 0.35);
  return g;
}
export function extMagModel(icon) {
  const g = new THREE.Group(), body = mat('#2b2f33', 0.55, 0.3), band = flat('#ffd23a'), steel = mat('#8b939c', 0.4, 0.7);
  const seg = 8, L = 0.30, w = 0.07, d = 0.14;   // a banana: each segment is a box tilted a bit more than the one above
  let y = 0, x = 0, a = 0;
  for (let i = 0; i < seg; i++) {
    const s = new THREE.Mesh(geo('mb', () => new THREE.BoxGeometry(1, 1, 1)), i === 2 || i === 5 ? band : body); const h = L / seg;
    s.scale.set(w * (i === 0 ? 1.25 : 1), h * 1.04, d * (i === 0 ? 1.25 : 1)); a += 0.07; x += Math.sin(a) * h; y -= Math.cos(a) * h;
    s.position.set(x, 0.38 + y, 0); s.rotation.z = a; g.add(s);
  }
  const plate = new THREE.Mesh(geo('mb', () => new THREE.BoxGeometry(1, 1, 1)), steel); plate.scale.set(w * 1.15, 0.018, d * 1.1); plate.position.set(x + 0.006, 0.38 + y - 0.02, 0); plate.rotation.z = a; g.add(plate);
  g.position.y = -0.1; const wrap = new THREE.Group(); wrap.add(g); wrap.scale.setScalar(icon ? 2.0 : 1.6);
  if (icon) wrap.rotation.set(0, 0.6, 0.15); else { wrap.rotation.z = Math.PI / 2; wrap.position.y = 0.06; }
  return wrap;
}

// v712 MORE ATTACHMENTS: VERTICAL GRIP (an upright ribbed handle on a rail clamp, orange ring), TACTICAL STOCK (a buttstock with a cheek pad and a rubber butt plate, green band), 4X SCOPE (a fat tube with a big lens at each end, rail mounts and a red "4x" band).
export function gripModel(icon) {
  const g = new THREE.Group(), blk = mat('#202428', 0.6, 0.2), steel = mat('#8b939c', 0.4, 0.8), ring = flat('#ff8a2a');
  const rail = new THREE.Mesh(geo('gb', () => new THREE.BoxGeometry(1, 1, 1)), steel); rail.scale.set(0.15, 0.02, 0.06); rail.position.y = 0.2; g.add(rail);
  const clamp = new THREE.Mesh(geo('gb', () => new THREE.BoxGeometry(1, 1, 1)), blk); clamp.scale.set(0.07, 0.04, 0.07); clamp.position.y = 0.17; g.add(clamp);
  const h = new THREE.Mesh(geo('gc', () => new THREE.CylinderGeometry(1, 0.88, 1, 14)), blk); h.scale.set(0.034, 0.17, 0.034); h.position.y = 0.075; g.add(h);
  for (let i = 0; i < 4; i++) { const r = new THREE.Mesh(geo('gt', () => new THREE.TorusGeometry(1, 0.12, 6, 14)), blk); r.scale.setScalar(0.037); r.rotation.x = Math.PI / 2; r.position.y = 0.02 + i * 0.04; g.add(r); }
  const o = new THREE.Mesh(geo('gt', () => new THREE.TorusGeometry(1, 0.14, 6, 14)), ring); o.scale.setScalar(0.04); o.rotation.x = Math.PI / 2; o.position.y = 0.155; g.add(o);
  g.scale.setScalar(icon ? 2.6 : 2.0); if (icon) g.rotation.set(0.2, 0.5, 0.3); else g.position.y = 0.0;
  return g;
}
export function stockModel(icon) {
  const g = new THREE.Group(), blk = mat('#262a2e', 0.6, 0.2), tan = mat('#a08a5a', 0.65), rub = mat('#111315', 0.9), band = flat('#4ee05a');
  const body = new THREE.Mesh(geo('sb', () => new THREE.BoxGeometry(1, 1, 1)), blk); body.scale.set(0.26, 0.07, 0.05); body.position.set(0, 0.08, 0); body.rotation.z = -0.1; g.add(body);
  const cheek = new THREE.Mesh(geo('sb', () => new THREE.BoxGeometry(1, 1, 1)), tan); cheek.scale.set(0.12, 0.025, 0.052); cheek.position.set(-0.01, 0.125, 0); cheek.rotation.z = -0.1; g.add(cheek);
  const butt = new THREE.Mesh(geo('sb', () => new THREE.BoxGeometry(1, 1, 1)), rub); butt.scale.set(0.025, 0.13, 0.06); butt.position.set(-0.145, 0.06, 0); butt.rotation.z = -0.1; g.add(butt);
  const tube = new THREE.Mesh(geo('sc', () => new THREE.CylinderGeometry(1, 1, 1, 12)), mat('#8b939c', 0.4, 0.8)); tube.scale.set(0.022, 0.07, 0.022); tube.rotation.z = Math.PI / 2; tube.position.set(0.14, 0.09, 0); g.add(tube);
  const bd = new THREE.Mesh(geo('sb', () => new THREE.BoxGeometry(1, 1, 1)), band); bd.scale.set(0.03, 0.074, 0.054); bd.position.set(0.05, 0.08, 0); bd.rotation.z = -0.1; g.add(bd);
  g.scale.setScalar(icon ? 2.5 : 1.9); if (icon) g.rotation.set(0.25, -0.6, 0);
  return g;
}
export function sc4Model(icon) {
  const g = new THREE.Group(), blk = mat('#23272b', 0.45, 0.5), steel = mat('#8b939c', 0.4, 0.8), lens = new THREE.MeshStandardMaterial({ color: '#58aaff', roughness: 0.08, metalness: 0.6, emissive: '#1a4a8a', emissiveIntensity: 0.6 }), band = flat('#ff3b3b');
  const tube = new THREE.Mesh(geo('ct', () => new THREE.CylinderGeometry(1, 1, 1, 18)), blk); tube.scale.set(0.034, 0.2, 0.034); tube.rotation.z = Math.PI / 2; tube.position.y = 0.075; g.add(tube);
  for (const sx of [-1, 1]) { const flare = new THREE.Mesh(geo('cf', () => new THREE.CylinderGeometry(1.35, 1, 1, 18)), blk); flare.scale.set(0.034, 0.045, 0.034); flare.rotation.z = sx * -Math.PI / 2; flare.position.set(sx * 0.12, 0.075, 0); g.add(flare); const ln = new THREE.Mesh(geo('cl', () => new THREE.CircleGeometry(1, 18)), lens); ln.scale.setScalar(0.04); ln.rotation.y = sx * Math.PI / 2; ln.position.set(sx * 0.1455, 0.075, 0); g.add(ln); }
  const bd = new THREE.Mesh(geo('ct', () => new THREE.CylinderGeometry(1, 1, 1, 18)), band); bd.scale.set(0.0365, 0.022, 0.0365); bd.rotation.z = Math.PI / 2; bd.position.set(0.0, 0.075, 0); g.add(bd);
  for (const sx of [-0.05, 0.05]) { const m = new THREE.Mesh(geo('gb', () => new THREE.BoxGeometry(1, 1, 1)), steel); m.scale.set(0.02, 0.04, 0.05); m.position.set(sx, 0.025, 0); g.add(m); }
  g.scale.setScalar(icon ? 2.6 : 2.0); if (icon) g.rotation.set(0, 0.5, 0.25);
  return g;
}
