// v687 SUPPRESSORS: one correctly shaped suppressor for each gun (pistol, revolver, SMG, M4, AK-47 / AK-49, shotgun, sniper), screwed on the muzzle of whatever gun the soldier holds.
// Gun frame everywhere: +z = the barrel, +y = up, origin = the grip. The suppressor is ONE lathe mesh (vertex colours: steel mount ring, black tube, grey front cap), so a gun with one costs 1 extra draw call.
import * as THREE from 'three';

// per gun: length (m), radius (m), how many cooling grooves, front taper (1 = straight tube), mount ring radius
const SPEC = {
  pistol: { len: 0.16, r: 0.0175, gr: 2, tp: 1, mr: 0.55 },
  revolver: { len: 0.165, r: 0.0185, gr: 2, tp: 1, mr: 0.55 },
  smg: { len: 0.2, r: 0.021, gr: 3, tp: 0.96, mr: 0.55 },
  m4: { len: 0.235, r: 0.0235, gr: 3, tp: 0.94, mr: 0.52 },
  ak: { len: 0.26, r: 0.0245, gr: 4, tp: 0.92, mr: 0.5 },
  shotgun: { len: 0.24, r: 0.03, gr: 2, tp: 1, mr: 0.55 },
  sniper: { len: 0.37, r: 0.0265, gr: 5, tp: 0.8, mr: 0.5 },
};
const kindOf = (k) => (k === 'ak49' ? 'ak' : k);
const STEEL = new THREE.Color('#8a919c'), TUBE = new THREE.Color('#2b2e34'), CAP = new THREE.Color('#5b606a'), GROOVE = new THREE.Color('#121316');
let MAT = null;
const mat = () => MAT || (MAT = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.55 }));
const CACHE = {};

// the suppressor of a gun kind: a Group (origin = the rear end where it screws on, +z = out of the muzzle)
export function silencerModel(kind = 'm4') {
  const k = kindOf(kind), S = SPEC[k] || SPEC.m4, L = S.len, R = S.r, g = new THREE.Group();
  if (!CACHE[k]) {
    // profile (radius, distance along the axis): mount ring -> shoulder -> tube with grooves -> tapered front cap with the bore hole inside
    const P = [[0.0001, 0], [R * S.mr, 0], [R * S.mr, L * 0.07], [R * 0.9, L * 0.07], [R, L * 0.1]];
    const gx = []; for (let i = 1; i <= S.gr; i++) gx.push(0.1 + (0.8 * i) / (S.gr + 1));
    for (const f of gx) { const a = L * (f - 0.012), b = L * (f + 0.012); P.push([R, a], [R * 0.9, a + 0.002 * L], [R * 0.9, b - 0.002 * L], [R, b]); }
    P.push([R, L * 0.9], [R * S.tp, L * 0.985], [R * S.tp * 0.9, L], [R * 0.3, L], [R * 0.3, L * 0.93], [0.0001, L * 0.93]);
    const geo = new THREE.LatheGeometry(P.map(([r, y]) => new THREE.Vector2(r, y)), 18); geo.rotateX(Math.PI / 2);
    const pos = geo.attributes.position, col = new Float32Array(pos.count * 3), c = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const z = pos.getZ(i) / L; c.copy(TUBE);
      if (z < 0.1) c.copy(STEEL); else if (z > 0.97) c.copy(CAP); else for (const f of gx) if (Math.abs(z - f) < 0.014) c.copy(GROOVE);
      col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.computeVertexNormals(); CACHE[k] = geo;
  }
  const m = new THREE.Mesh(CACHE[k], mat()); m.name = 'SILMESH'; m.frustumCulled = false; m.castShadow = false; g.add(m); g.name = 'SIL'; g.userData.len = L;
  return g;
}

// where the barrel ends in each gun's own frame (x is always the centre line): measured on the real gun models with the preview harness, so a gun needs no scanning of its mesh (the M4 file is a skinned model: its raw vertices are not in the gun frame).
const TIP = { pistol: { y: 0.051, z: 0.172 }, revolver: { y: 0.058, z: 0.225 }, smg: { y: 0.038, z: 0.265 }, m4: { y: 0.06, z: 0.57 }, ak: { y: 0.062, z: 0.63 }, shotgun: { y: 0.068, z: 0.73 }, sniper: { y: 0.001, z: 0.913 } };

// q = the gunMesh group (userData.gunKind). on = true fits the suppressor on its muzzle, false takes it off. Safe to call at any time: a gun that is still loading is fitted when it arrives (see weaponmodels.js).
export function setGunSil(q, on) {
  if (!q || !q.userData) return; q.userData.sil = !!on;
  const old = q.getObjectByName('SIL'); if (old) q.remove(old);
  if (!on || !q.userData.loaded) return;   // (a gun that is still loading is fitted by gunMesh when it arrives)
  const kind = q.userData.gunKind, t = TIP[kindOf(kind)]; if (!t) return;
  const s = silencerModel(kind); s.position.set(0, t.y, t.z - 0.012); q.add(s);
}
