import * as THREE from 'three';
// v706: the jerry can model shared by the loot icon, the can left on the ground (oilcan.js) and the can held in a character's hand (hchar.js)
const _C = {}; const G = (id, f) => _C[id] || (_C[id] = f());

/* the can: a yellow jerry can (slab body with the stamped X, a dark cap and a handle on top, spout on the +x top corner); about 0.5 m high */
export function canModel() {
  const g = new THREE.Group(), yel = G('my', () => new THREE.MeshStandardMaterial({ color: '#e2b72a', roughness: 0.55, metalness: 0.1 })), dk = G('md', () => new THREE.MeshStandardMaterial({ color: '#23262a', roughness: 0.7 })), red = G('mr', () => new THREE.MeshStandardMaterial({ color: '#b3261e', roughness: 0.6 }));
  const add = (geo, mat, x, y, z, rz) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); if (rz) m.rotation.z = rz; g.add(m); return m; };
  add(G('b', () => new THREE.BoxGeometry(0.4, 0.46, 0.17)), yel, 0, 0.25, 0);
  add(G('s', () => new THREE.BoxGeometry(0.41, 0.03, 0.175)), dk, 0, 0.1, 0);
  add(G('s2', () => new THREE.BoxGeometry(0.41, 0.03, 0.175)), dk, 0, 0.4, 0);
  add(G('x1', () => new THREE.BoxGeometry(0.46, 0.022, 0.012)), dk, 0, 0.25, 0.0905, 0.8);
  add(G('x1', () => new THREE.BoxGeometry(0.46, 0.022, 0.012)), dk, 0, 0.25, 0.0905, -0.8);
  add(G('x1', () => new THREE.BoxGeometry(0.46, 0.022, 0.012)), dk, 0, 0.25, -0.0905, 0.8);
  add(G('x1', () => new THREE.BoxGeometry(0.46, 0.022, 0.012)), dk, 0, 0.25, -0.0905, -0.8);
  add(G('h', () => new THREE.BoxGeometry(0.15, 0.1, 0.045)), yel, -0.07, 0.53, 0);
  add(G('hh', () => new THREE.BoxGeometry(0.07, 0.05, 0.05)), dk, -0.07, 0.545, 0);
  add(G('sp', () => new THREE.CylinderGeometry(0.035, 0.045, 0.12, 10)), yel, 0.15, 0.53, 0);
  add(G('cp', () => new THREE.CylinderGeometry(0.05, 0.05, 0.035, 10)), red, 0.15, 0.6, 0);
  { const sp = new THREE.Object3D(); sp.name = 'spout'; sp.position.set(0.15, 0.6, 0); g.add(sp); g.userData.spout = sp; }   // the pour point (the stream of drops starts here)
  return g;
}
