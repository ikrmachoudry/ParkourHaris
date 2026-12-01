// Standalone 3D weapon models (baseball bat, pistol, AK-47) for the shop walls. Gun frame: +z = barrel, +y = up, origin = grip.
import * as THREE from 'three';
import { av } from './assetver.js';
import { track } from './loading.js';
import { mkLoader } from './gltfload.js';
import { clone as skClone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { setGunSil } from './silencer.js';   // v687
import GUNS from './guns.json' with { type: 'json' };   // the seven real low-poly guns (Ultimate Gun Pack by Quaternius, CC0), pre-converted to flat-coloured triangles in millimetres

const M = {};
const mat = (k, o) => M[k] || (M[k] = new THREE.MeshStandardMaterial(o));
const steel = () => mat('steel', { color: '#2c2f34', roughness: 0.35, metalness: 0.85 });
const black = () => mat('black', { color: '#121214', roughness: 0.6, metalness: 0.3 });
const wood = () => mat('wood', { color: '#c4915a', roughness: 0.55, metalness: 0.02 });
const dwood = () => mat('dwood', { color: '#7a4421', roughness: 0.55, metalness: 0.02 });
const part = (g, w, h, d, x, y, z, m, rx = 0) => { const q = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); q.position.set(x, y, z); q.rotation.x = rx; g.add(q); return q; };
const cyl = (g, r0, r1, len, x, y, z, m, axis = 'z') => { const q = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, len, 10), m); if (axis === 'z') q.rotation.x = Math.PI / 2; q.position.set(x, y, z); g.add(q); return q; };

export function makeWeaponModel(kind) {
  const orig = kind; if (kind === 'ak49') kind = 'ak';
  { const gm = gunMesh(orig); if (gm) return gm; }
  const g = new THREE.Group();
  if (kind === 'pistol') {
    part(g, 0.032, 0.04, 0.2, 0, 0.074, 0.03, steel()); part(g, 0.028, 0.03, 0.14, 0, 0.044, 0.01, black()); part(g, 0.032, 0.11, 0.046, 0, 0, -0.012, black(), -0.12);
    part(g, 0.007, 0.034, 0.05, 0, 0.034, 0.05, black()); part(g, 0.01, 0.014, 0.012, 0, 0.098, 0.115, steel()); part(g, 0.014, 0.012, 0.012, 0, 0.098, -0.055, steel()); cyl(g, 0.0085, 0.0085, 0.03, 0, 0.074, 0.14, steel());
  } else if (kind === 'ak') {
    part(g, 0.045, 0.07, 0.34, 0, 0.07, 0.12, steel()); part(g, 0.04, 0.04, 0.24, 0, 0.065, 0.4, dwood()); part(g, 0.036, 0.022, 0.2, 0, 0.115, 0.38, black());
    part(g, 0.03, 0.12, 0.05, 0, -0.01, 0, dwood(), -0.2); part(g, 0.034, 0.17, 0.07, 0, -0.03, 0.2, black(), 0.35); part(g, 0.04, 0.09, 0.3, 0, 0.04, -0.26, dwood(), 0.12);
    part(g, 0.008, 0.035, 0.008, 0, 0.14, 0.52, steel()); part(g, 0.01, 0.025, 0.012, 0, 0.14, 0.14, steel()); cyl(g, 0.0085, 0.0085, 0.2, 0, 0.075, 0.62, steel());
  } else if (kind === 'sniper') {   // long barrel, scope on top, wooden stock (same gun frame as the pistol: +z = barrel)
    part(g, 0.04, 0.07, 0.4, 0, 0.07, 0.1, black()); part(g, 0.05, 0.09, 0.34, 0, 0.04, -0.3, dwood(), 0.08); part(g, 0.03, 0.12, 0.05, 0, -0.01, 0, dwood(), -0.2); part(g, 0.03, 0.12, 0.06, 0, -0.03, 0.22, black(), 0.3);
    cyl(g, 0.011, 0.011, 0.62, 0, 0.085, 0.7, steel()); cyl(g, 0.024, 0.024, 0.3, 0, 0.17, 0.1, black()); cyl(g, 0.032, 0.032, 0.05, 0, 0.17, 0.27, black()); part(g, 0.012, 0.05, 0.02, 0, 0.12, 0.05, black()); part(g, 0.012, 0.05, 0.02, 0, 0.12, 0.2, black());
  } else if (kind === 'grenade') {   // olive hand grenade with a spoon lever and a pin ring: origin = the centre of the body
    const gm = mat('nade', { color: '#4d6128', roughness: 0.6, metalness: 0.25 }), body = new THREE.Mesh(new THREE.SphereGeometry(0.06, 14, 10), gm); body.scale.y = 1.2; g.add(body);
    for (const y of [-0.035, 0, 0.035]) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.0585 * Math.sqrt(1 - (y / 0.072) ** 2), 0.004, 5, 18), black()); r.rotation.x = Math.PI / 2; r.position.y = y; g.add(r); }
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.022, 0.045, 10), steel()); cap.position.y = 0.092; g.add(cap);
    const lev = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.09, 0.028), steel()); lev.position.set(0.042, 0.065, 0); lev.rotation.z = -0.12; g.add(lev);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.017, 0.003, 5, 12), steel()); ring.position.set(-0.025, 0.105, 0); g.add(ring);
  } else {   // bat: the long axis is y here; the caller lays it down
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.016, 0.8, 12), wood()); body.position.y = 0.3; g.add(body);
    const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.03, 10), wood()); knob.position.y = -0.11; g.add(knob);
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.036, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), wood()); tip.position.y = 0.7; g.add(tip);
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.0185, 0.0185, 0.2, 10), black()); grip.position.y = -0.0; g.add(grip);
  }
  return g;
}

// a gun from the pack as a THREE group: gun frame +z = barrel, +y = up, origin = grip; null when the pack has no such gun.  kind: pistol revolver smg ak m4 shotgun sniper
const GEO = {}, GMAT = {};
// the detailed guns (Sketchfab, CC BY: see the credits in the pause menu): loaded on first use, then they replace the flat-coloured stand-ins. models/guns/manifest.json holds each gun's frame matrix.
const GLB = {}; let MAN = null;
const glbGun = (kind) => GLB[kind] || (GLB[kind] = (typeof document === 'undefined' ? Promise.resolve(null) : (MAN || (MAN = fetch(av('models/guns/manifest.json')).then((r) => r.json()).catch(() => ({}))))).then((man) => !man || !man[kind] ? null : new Promise((res) => mkLoader().load(av('models/guns/' + kind + '.glb'), (g) => {
  g.scene.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.frustumCulled = false; (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => { if (m && m.map) m.map.colorSpace = THREE.SRGBColorSpace; if (m && m.metalness > 0.6) m.metalness = 0.6; }); } });
  g.scene.applyMatrix4(new THREE.Matrix4().fromArray(man[kind])); res(g.scene);
}, undefined, () => res(null)))));
export const GUN_KINDS = ['pistol', 'revolver', 'smg', 'ak', 'm4', 'shotgun', 'sniper'];
// v391: the ACOG scope ("ACOG Scope" by Mateusz Wolinski, Sketchfab, CC BY-NC) on the M4 and the AK-49. models/guns/acog.glb is the file cut down for phones (one scope, 256 px textures, ~3.7k triangles). It is turned so its optical axis (back lens -> front lens) is the gun's +z, centred and 1 m long; each gun then scales / places it.
let SCOPE = null;
const scopeProto = () => SCOPE || (SCOPE = typeof document === 'undefined' ? Promise.resolve(null) : new Promise((res) => mkLoader().load(av('models/guns/reddot.glb'), (g) => {
  /* v547: the RED-DOT sight (Aimpoint style, your GLB; models/guns/reddot.glb is already turned so the lens frame faces the shooter at -z, the body points along the gun's +z, centred and 1 m long, 256 px textures, 636 triangles) replaces the ACOG on the AK / AK-49 / M4 */
  const sc = g.scene; sc.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.frustumCulled = false; (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => { if (m && m.map) m.map.colorSpace = THREE.SRGBColorSpace; if (m && m.metalness > 0.6) m.metalness = 0.6; if (m && m.emissiveMap) m.emissiveMap.colorSpace = THREE.SRGBColorSpace; }); } });
  const w = new THREE.Group(); w.add(sc); w.userData.len = 1; res(w);
}, undefined, () => res(null))));
const SCOPED = { m4: { y: 0.104, z: 0.105, s: 0.13 }, ak49: { y: 0.126, z: 0.2, s: 0.13, hide: 'Scope' }, ak: { y: 0.126, z: 0.2, s: 0.13, hide: 'Scope' } };   /* v481: the AK-47 carries the same scope */   // y / z: where the scope's centre sits in the gun frame (on the top rail); hide: the AK's own built-in optic
// v392: the real M67 grenade / molotov (your GLB files in models/props) for the grenade in the HAND and the grenade in FLIGHT (both were a code-built olive ball)
const PGLB = {};
const propGlb = (n) => PGLB[n] || (PGLB[n] = typeof document === 'undefined' ? Promise.resolve(null) : new Promise((res) => mkLoader().load(av('models/props/' + n + '.glb'), (g) => { g.scene.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.frustumCulled = false; } }); res(g.scene); }, undefined, () => res(null))));
export function throwModel(kind, tint, onLoad) {   // an empty group that fills itself with the model (origin = the middle of the object, +y = up); onLoad(group) when it is in
  const g = new THREE.Group(), H = kind === 'molotov' ? 0.24 : 0.17;
  propGlb(kind === 'molotov' ? 'molotov' : 'grenade').then((src) => { if (!src) return; const m = skClone(src), bb = new THREE.Box3().setFromObject(m), sz = bb.getSize(new THREE.Vector3()), c = bb.getCenter(new THREE.Vector3()), w = new THREE.Group(); m.position.sub(c); w.add(m); w.scale.setScalar(H / Math.max(0.001, sz.y));
    if (tint) m.traverse((o) => { if (o.isMesh) { o.material = o.material.clone(); o.material.color.multiply(new THREE.Color(tint)); } });
    g.add(w); if (onLoad) onLoad(g); });
  return g;
}
export function holdModel(name, size, alongZ, onLoad) {   // v393: a prop GLB for the hand (heal items): scaled so its longest side = size, centred; alongZ turns the longest side to run along the fingers (+z)
  const g = new THREE.Group();
  propGlb(name).then((src) => { if (!src) return; const m = skClone(src), bb = new THREE.Box3().setFromObject(m), sz = bb.getSize(new THREE.Vector3()), c = bb.getCenter(new THREE.Vector3()), w = new THREE.Group(); m.position.sub(c); w.add(m);
    if (alongZ) { if (sz.x >= sz.y && sz.x >= sz.z) w.rotation.y = Math.PI / 2; else if (sz.y >= sz.x && sz.y >= sz.z) w.rotation.x = Math.PI / 2; }
    w.scale.setScalar(size / Math.max(0.001, sz.x, sz.y, sz.z)); const o = new THREE.Group(); o.add(w); g.add(o); if (onLoad) onLoad(g); });
  return g;
}
// v462 (Android): only the starting pistol, the scope and the two grenades are fetched on the loading screen; the other guns download in the background once the match runs (a gun lying on the ground shows its flat stand-in until its file arrives, then swaps; nothing else changes)
export const preloadGunsCore = () => track(Promise.all([glbGun('pistol'), scopeProto(), propGlb('grenade'), propGlb('molotov')]), 'WEAPONS');
export const preloadGunsRest = () => GUN_KINDS.filter((k) => k !== 'pistol').reduce((p, k) => p.then(() => glbGun(k)), Promise.resolve());
export const preloadGuns = () => track(Promise.all([...GUN_KINDS.map(glbGun), scopeProto(), propGlb('grenade'), propGlb('molotov')]), 'WEAPONS');   // v220: every gun file is loaded on the loading screen, loot never shows a stand-in box first
// v645: all the static parts of a gun that share a material become ONE mesh (same look, 3-10x fewer draw calls and scene nodes per soldier / loot gun). Cached per gun; parts whose name contains `hide` (the AK's built-in optic) are left out. null when the model has skinned / instanced parts (then the plain clone is used).
const MERGED = {};
function mergedGun(key, src, hide) {
  if (MERGED[key] !== undefined) return MERGED[key];
  let ok = true; src.updateMatrixWorld(true); const inv = new THREE.Matrix4().copy(src.matrixWorld).invert(), by = new Map();
  src.traverse((o) => {
    if (!o.isMesh || !ok) return; if (o.isSkinnedMesh || o.isInstancedMesh || Array.isArray(o.material)) { ok = false; return; }
    if (hide && o.name.includes(hide)) return; for (let q = o; q; q = q.parent) if (!q.visible) return;
    const g = o.geometry.clone(); for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
    if (!g.attributes.normal) g.computeVertexNormals(); if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld)); for (const k of ['position', 'normal', 'uv']) { const at = g.attributes[k]; if (at.array.constructor !== Float32Array || at.normalized || at.isInterleavedBufferAttribute) { const n = new Float32Array(at.count * at.itemSize); for (let i = 0; i < at.count; i++) for (let c = 0; c < at.itemSize; c++) n[i * at.itemSize + c] = at.getComponent ? at.getComponent(i, c) : (c === 0 ? at.getX(i) : c === 1 ? at.getY(i) : at.getZ(i)); g.setAttribute(k, new THREE.BufferAttribute(n, at.itemSize)); } }   /* v646: quantised / Uint16 attributes (some GLB guns) are made Float32 so every piece can merge */
    let a = by.get(o.material); if (!a) by.set(o.material, a = []); a.push(g); });
  if (!ok || !by.size) return (MERGED[key] = null);
  const grp = new THREE.Group(); grp.position.copy(src.position); grp.quaternion.copy(src.quaternion); grp.scale.copy(src.scale);
  for (const [mat, gs] of by) { if (gs.some((q) => !q.index) && gs.some((q) => q.index)) for (let i = 0; i < gs.length; i++) if (gs[i].index) gs[i] = gs[i].toNonIndexed(); const geo = mergeGeometries(gs, false); if (!geo) { for (const q of gs) q.dispose(); return (MERGED[key] = null); } const me = new THREE.Mesh(geo, mat); me.frustumCulled = false; me.castShadow = false; grp.add(me); for (const q of gs) q.dispose(); }
  return (MERGED[key] = grp);
}
export function gunMesh(kind) {
  const want = kind; if (kind === 'ak49') kind = 'ak';   // the AK-49 shares the AK-47 model (and gets the ACOG scope, v391)
  const d = GUNS[kind]; if (!d) return null; const g = new THREE.Group(); g.userData.gunKind = want;   /* v687: setGunSil(g, true) fits a suppressor (when the real gun has loaded) */
  if (!GEO[kind]) GEO[kind] = d.g.map(([r, gg, b, s, k]) => { const geo = new THREE.BufferGeometry(); const a = new Float32Array(k * 3); for (let i = 0; i < k * 3; i++) a[i] = d.p[s * 3 + i] / 1000; geo.setAttribute('position', new THREE.BufferAttribute(a, 3)); geo.computeVertexNormals(); return { geo, key: r + ',' + gg + ',' + b, c: [r, gg, b] }; });
  for (const { geo, key, c } of GEO[kind]) { const m = GMAT[key] || (GMAT[key] = new THREE.MeshStandardMaterial({ color: new THREE.Color().setRGB(Math.min(1, c[0] * 1.5 + 0.03), Math.min(1, c[1] * 1.5 + 0.03), Math.min(1, c[2] * 1.5 + 0.03), THREE.LinearSRGBColorSpace), roughness: 0.55, metalness: 0.25, flatShading: true })); const me = new THREE.Mesh(geo, m); me.castShadow = true; g.add(me); }
  glbGun(kind).then((src) => { if (!src) { g.userData.loaded = true; if (g.userData.sil) setGunSil(g, true); return; } g.clear(); const cfg0 = SCOPED[want], mg = mergedGun(want + ':' + kind, src, cfg0 && cfg0.hide), m = mg ? mg.clone(true) : skClone(src); g.add(m); g.userData.loaded = true; if (g.userData.sil) setGunSil(g, true);   /* v645: the gun is ONE mesh per material (a pistol was 24 separate meshes = 24 draw calls per bot, twice with the shadow pass) */
    const cfg = SCOPED[want]; if (!cfg) return;
    if (cfg.hide) m.traverse((o) => { if (o.isMesh && o.name.includes(cfg.hide)) o.visible = false; });
    scopeProto().then((p) => { if (!p) return; const c = p.clone(true); c.scale.setScalar(cfg.s / p.userData.len); c.position.set(0, cfg.y, cfg.z); c.name = 'ACOG'; c.userData.kind = want; g.add(c); }); });
  return g;
}
