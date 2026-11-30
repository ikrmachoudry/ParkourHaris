// v682: the JET FUEL canister (jetpack refill): a short BLUE steel drum with chrome ribs, an orange lid with a carry handle and a pressure gauge, a white rocket label and an orange / black hazard band. Clearly different from the red propane bottle (tall, round, dented, a ring on top) and from the yellow petrol jerry can (flat slab with a stamped X).
import * as THREE from 'three';

const _C = {}; const G = (id, f) => _C[id] || (_C[id] = f());
const canvasTex = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
const labelTex = () => G('lt', () => canvasTex(256, 192, (g, w, h) => {
  g.fillStyle = '#f4f1e8'; g.fillRect(0, 0, w, h); g.fillStyle = '#16418f'; g.fillRect(0, 0, w, 14); g.fillRect(0, h - 14, w, 14);
  // the rocket (pointing up-right)
  g.save(); g.translate(78, 98); g.rotate(-0.6); g.fillStyle = '#16418f'; g.beginPath(); g.moveTo(0, -58); g.quadraticCurveTo(22, -26, 16, 28); g.lineTo(-16, 28); g.quadraticCurveTo(-22, -26, 0, -58); g.fill();
  g.fillStyle = '#f4f1e8'; g.beginPath(); g.arc(0, -16, 8, 0, 7); g.fill(); g.fillStyle = '#ff7a1a'; g.beginPath(); g.moveTo(-16, 10); g.lineTo(-30, 36); g.lineTo(-16, 28); g.fill(); g.beginPath(); g.moveTo(16, 10); g.lineTo(30, 36); g.lineTo(16, 28); g.fill();
  g.fillStyle = '#ff9a2e'; g.beginPath(); g.moveTo(-9, 30); g.quadraticCurveTo(0, 74, 9, 30); g.fill(); g.restore();
  g.fillStyle = '#16418f'; g.font = '900 54px system-ui, Arial'; g.textAlign = 'left'; g.fillText('JET', 128, 90); g.fillStyle = '#ff7a1a'; g.font = '900 34px system-ui, Arial'; g.fillText('FUEL', 130, 128);
}));
const hazardTex = () => G('ht', () => { const t = canvasTex(128, 16, (g, w, h) => { g.fillStyle = '#f2a31b'; g.fillRect(0, 0, w, h); g.fillStyle = '#17181a'; for (let x = -16; x < w + 16; x += 32) { g.beginPath(); g.moveTo(x, h); g.lineTo(x + 16, h); g.lineTo(x + 32, 0); g.lineTo(x + 16, 0); g.fill(); } }); t.wrapS = THREE.RepeatWrapping; t.repeat.set(2, 1); return t; });

/* about 0.52 m high, 0.36 m wide; origin = bottom centre */
export function jetCanModel() {
  const g = new THREE.Group(), blue = G('b', () => new THREE.MeshStandardMaterial({ color: '#1d63d8', roughness: 0.42, metalness: 0.45 })), steel = G('s', () => new THREE.MeshStandardMaterial({ color: '#c3ccd6', roughness: 0.3, metalness: 0.85 })),
    org = G('o', () => new THREE.MeshStandardMaterial({ color: '#ff7a1a', roughness: 0.5, metalness: 0.2 })), dk = G('d', () => new THREE.MeshStandardMaterial({ color: '#202327', roughness: 0.6 })),
    glow = G('g', () => new THREE.MeshBasicMaterial({ color: '#4fe3ff' })), white = G('w', () => new THREE.MeshStandardMaterial({ color: '#f2f2ee', roughness: 0.5 }));
  const add = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); g.add(m); return m; };
  add(G('body', () => new THREE.CylinderGeometry(0.17, 0.17, 0.36, 24)), blue, 0, 0.26, 0);
  add(G('bot', () => new THREE.CylinderGeometry(0.15, 0.175, 0.05, 24)), dk, 0, 0.045, 0);
  add(G('sh', () => new THREE.CylinderGeometry(0.13, 0.17, 0.07, 24)), blue, 0, 0.465, 0);
  for (const y of [0.115, 0.405]) { const r = add(G('rib', () => new THREE.TorusGeometry(0.172, 0.012, 6, 28)), steel, 0, y, 0); r.rotation.x = Math.PI / 2; }
  { const r = add(G('rib2', () => new THREE.TorusGeometry(0.172, 0.009, 6, 28)), steel, 0, 0.26 + 0.0, 0); r.visible = false; }
  add(G('lid', () => new THREE.CylinderGeometry(0.125, 0.13, 0.03, 24)), org, 0, 0.515, 0);
  add(G('cap', () => new THREE.CylinderGeometry(0.045, 0.05, 0.04, 12)), steel, 0.05, 0.545, 0.0);
  add(G('capb', () => new THREE.BoxGeometry(0.1, 0.02, 0.02)), dk, 0.05, 0.568, 0);
  { const h = add(G('hd', () => new THREE.TorusGeometry(0.1, 0.011, 6, 16, Math.PI)), steel, -0.0, 0.53, 0); h.rotation.set(0, Math.PI / 2, 0); h.position.z = 0; h.rotation.z = 0; h.scale.set(1, 0.7, 1); h.position.set(-0.03, 0.53, 0); }
  { const ga = add(G('ga', () => new THREE.CylinderGeometry(0.035, 0.035, 0.02, 14)), white, -0.07, 0.535, 0.07); ga.rotation.x = -0.5; const nd = add(G('nd', () => new THREE.BoxGeometry(0.004, 0.003, 0.028)), org, -0.07, 0.549, 0.074); nd.rotation.set(-0.5, 0.5, 0); }
  { const gl = add(G('gl', () => new THREE.TorusGeometry(0.15, 0.007, 6, 28)), glow, 0, 0.495, 0); gl.rotation.x = Math.PI / 2; }
  // the label (front) and the hazard band (round the foot): thin curved shells slightly proud of the body
  { const lab = new THREE.Mesh(G('labg', () => new THREE.CylinderGeometry(0.1725, 0.1725, 0.2, 20, 1, true, -0.9, 1.8)), G('labm', () => new THREE.MeshStandardMaterial({ map: labelTex(), roughness: 0.55, metalness: 0.1 }))); lab.position.set(0, 0.27, 0); g.add(lab); }
  { const hz = new THREE.Mesh(G('hzg', () => new THREE.CylinderGeometry(0.1715, 0.1715, 0.05, 28, 1, true)), G('hzm', () => new THREE.MeshStandardMaterial({ map: hazardTex(), roughness: 0.6 }))); hz.position.y = 0.155; g.add(hz); }
  return g;
}
