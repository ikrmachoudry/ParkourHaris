/* v698: THE COW'S LEGS MOVE: no animation file is needed - the legs are found in the model once (by position), every vertex of a leg gets a weight (0 at the hip, 1 at the hoof) and a tiny vertex-shader swings each leg about its hip in a diagonal walk / run gait (calf legs: front-left + back-right together). Only the cow does this; the hen has real clips.
   v697 VILLAGE ANIMALS (client only): draws the cows, oxen and hens that CombatSim simulates (sim.animals; in a team match the server runs them and NetSim glides them).
   v697: REAL MODELS ONLY (no code-made animals any more): public/models/village/cow.glb (static cow: the body bobs and sways while it walks) and chicken.glb (rooster with walk / run / eat clips).
   Both files are tiny (178 KB + 208 KB, meshopt + WebP) and use cheap Lambert materials; every animal is distance-culled and its animation only runs when it is close, so a weak laptop does not pay for far animals.
   An animal appears as soon as its model has loaded (nothing is drawn if a file is missing). Delete this file + the 3 lines in combatscene.js to remove the animals from the scene; village.js VILLAGE_ON = false removes the whole village. */
import * as THREE from 'three';
import { clone as skClone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { cmbH, CMB } from './combat.js';
import { voice as sfx } from './audio.js';   // (the zombie / animal voices live in audio.js voice)
import { mkLoader } from './gltfload.js';
import { av } from './assetver.js';
import { updateVillageParts } from './villagedraw.js';
import { villageGround } from './village.js';

const GLB_FILES = { cow: 'models/village/cow.glb', hen: 'models/village/chicken.glb' };
const GLB_H = { cow: 1.45, hen: 0.6 };       // the model is scaled so its height is this many metres (cow: horns to hooves; hen: comb to feet)
const GLB_YAW = { cow: 0, hen: 0 };           // both files face +Z (glTF's forward); turn a model that does not by this many radians
const CLIP = { walk: /walk/i, run: /run/i, graze: /eat|peck|graze/i, death: /death|die|dead/i };
const FLAME_AT = { cow: [1.3, 0.1], hen: [0.5, 0] }, FLAME_K = { cow: 1, hen: 0.4 }, DEAD_LIFT = { cow: 0.38, hen: 0.2 }, CULL = { cow: 170, hen: 110 }, NEAR = { cow: 90, hen: 60 };

/* v698 LEGS: bake the cow (its nodes carry the dequantisation scale) into plain float geometry in model space and give every vertex legA = (gait sign, weight, hip z).
   The cow stands at x -0.04 (one side) / +0.10 (other side), front legs z 0.03..0.30, back legs z -0.38..-0.08, the belly is at y 0.28 and the legs end at the hooves (y 0). */
const LEG_YP = 0.38, LEG_YF = 0.10, LEG_XS = 0.035, LEG_ZS = -0.025, LEG_ZFRONT = 0.2, LEG_ZREAR = -0.3;
export function bakeLegs(scene) {
  scene.updateMatrixWorld(true); const out = new THREE.Group(), v = new THREE.Vector3(), nrm = new THREE.Matrix3(), meshes = [];
  scene.traverse((c) => { if (c.isMesh && !c.isSkinnedMesh) meshes.push(c); });
  for (const c of meshes) {
    const g0 = c.geometry, pa = g0.attributes.position, na = g0.attributes.normal, ua = g0.attributes.uv, n = pa.count, pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2), leg = new Float32Array(n * 3); nrm.getNormalMatrix(c.matrixWorld);
    for (let i = 0; i < n; i++) {
      v.fromBufferAttribute(pa, i).applyMatrix4(c.matrixWorld); pos[i * 3] = v.x; pos[i * 3 + 1] = v.y; pos[i * 3 + 2] = v.z;
      if (na) { v.fromBufferAttribute(na, i).applyMatrix3(nrm).normalize(); nor[i * 3] = v.x; nor[i * 3 + 1] = v.y; nor[i * 3 + 2] = v.z; } else nor[i * 3 + 1] = 1;
      if (ua) { uv[i * 2] = ua.getX(i); uv[i * 2 + 1] = ua.getY(i); }
      const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2]; let w = 0, sg = 0, cz = 0;
      if (y < LEG_YP && z > -0.43) { const t = Math.min(1, (LEG_YP - y) / (LEG_YP - LEG_YF)), dx = Math.abs(x - LEG_XS), sm = Math.max(0, Math.min(1, dx / 0.04)), hi = Math.max(0, Math.min(1, (y - 0.18) / 0.12)); w = Math.pow(t, 1.2) * (1 - (1 - sm * sm * (3 - 2 * sm)) * hi); const front = z > LEG_ZS, left = x > LEG_XS; sg = (front === left) ? 1 : -1; cz = front ? LEG_ZFRONT : LEG_ZREAR; }   /* v700: a hoof is moved WHOLE (no dead strip down the middle of a leg: that made one front leg stick and stretch); only the belly between the legs fades out */
      leg[i * 3] = sg; leg[i * 3 + 1] = w; leg[i * 3 + 2] = cz;
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('legA', new THREE.BufferAttribute(leg, 3));
    if (g0.index) g.setIndex(new THREE.BufferAttribute(new Uint32Array(g0.index.array), 1)); g.computeBoundingSphere(); g.computeBoundingBox();
    const m = new THREE.Mesh(g, c.material); m.name = c.name; out.add(m);
  }
  return out;
}
const LEG_GLSL = `#include <begin_vertex>
{ float a = legA.x * uLeg * legA.y; float dy = transformed.y - ${LEG_YP.toFixed(3)}, dz = transformed.z - legA.z; float cs = cos(a), sn = sin(a);
  transformed.y = ${LEG_YP.toFixed(3)} + dy * cs - dz * sn; transformed.z = legA.z + dy * sn + dz * cs; }`;
/* a copy of the cow material with its own leg-swing uniform (all of them share one shader program) */
export function legMaterial(base, uni) {
  const m = base.clone(); m.onBeforeCompile = (sh) => { sh.uniforms.uLeg = uni; sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 legA;\nuniform float uLeg;').replace('#include <begin_vertex>', LEG_GLSL); };
  m.customProgramCacheKey = () => 'cowleg698'; return m;
}

const glbP = {};
function loadGLB(kind) {
  if (glbP[kind]) return glbP[kind];
  return (glbP[kind] = new Promise((res) => { try { mkLoader(true).load(av(GLB_FILES[kind]), (g) => { try {
    g.scene.traverse((c) => { if (c.isMesh) { const m = c.material, t = new THREE.MeshLambertMaterial({ map: m.map || null, color: 0xffffff }); if (t.map) t.map.anisotropy = 1; c.material = t; m.dispose && m.dispose(); } });   // cheap Lambert shading (the file ships a PBR material)
    if (kind === 'cow') { try { g.scene = bakeLegs(g.scene); } catch (e) { /* the cow stays a still model */ } }
    const bb = new THREE.Box3().setFromObject(g.scene), h = Math.max(0.01, bb.max.y - bb.min.y); res({ g, k: GLB_H[kind] / h, bb }); } catch (e) { res(null); } }, undefined, () => res(null)); } catch (e) { res(null); } }));
}

export class VillageAnimals {
  constructor(group, sim, q, parts) {
    this.group = new THREE.Group(); this.group.name = 'village-animals'; group.add(this.group); this.sim = sim; this.q = q; this.parts = parts || null; this.items = []; this.t = 0;
    this.flameM = new THREE.MeshBasicMaterial({ color: 0xff4a0a, transparent: true, opacity: 0.92, depthWrite: false });
    this.flameG = new THREE.ConeGeometry(0.28, 0.9, 6); this.flameG.translate(0, 0.45, 0);
    for (const a of sim.animals) this.items.push({ a, wasAlive: a.alive, nextIdle: 2 + Math.random() * 14, hurtAt: 0, root: null, glb: null, mix: null, acts: null, cur: null, fl: [], die: 0, hit: a.hit | 0, jolt: 0, ph: Math.random() * 6, chew: Math.random() * 6, lp: Math.random() * 6, lamp: 0, legU: null });
    for (const kind of ['cow', 'hen']) if (sim.animals.some((a) => a.k === kind)) loadGLB(kind).then((r) => { if (r && !this.dead) this.useGLB(kind, r); });
  }
  useGLB(kind, r) {
    for (const it of this.items) {
      const a = it.a; if (a.k !== kind || it.root) continue;
      const o = skClone(r.g.scene), sc = r.k * (a.ox ? 1.07 : 0.96 + (a.tone | 0) * 0.025); o.scale.setScalar(sc); o.position.y = -r.bb.min.y * sc; o.rotation.y = GLB_YAW[kind];
      if (kind === 'cow') it.legU = { value: 0 };
      o.traverse((c) => { if (c.isMesh) { c.castShadow = kind === 'cow'; c.frustumCulled = false; if (it.legU && c.geometry.attributes.legA) c.material = legMaterial(c.material, it.legU); } });
      const root = new THREE.Group(), holder = new THREE.Group(); holder.add(o); root.add(holder); root.visible = false; this.group.add(root); it.root = root; it.glb = holder;
      if (a.ox) {   // v697 THE YOKE: two wooden pegs either side of the neck, just behind the head; the wheel's beam rests on top of them at 1.50 m (villagedraw.js), so the ox is tied to the harness
        const wm = this.pegM || (this.pegM = new THREE.MeshLambertMaterial({ color: '#5e4529' })), yk = new THREE.Group(); yk.name = 'yoke';
        for (const sx of [-1, 1]) { const pg = new THREE.Mesh(this.pegG || (this.pegG = new THREE.BoxGeometry(0.09, 0.5, 0.09)), wm); pg.position.set(sx * 0.3, 1.2, 0.38); yk.add(pg); }
        const bar = new THREE.Mesh(this.barG || (this.barG = new THREE.BoxGeometry(0.72, 0.1, 0.12)), wm); bar.position.set(0, 1.4, 0.38); yk.add(bar); holder.add(yk); it.yoke = yk; }
      for (let i = 0; i < 2; i++) { const f = new THREE.Mesh(this.flameG, this.flameM); f.position.set(i ? 0.1 : -0.1, FLAME_AT[kind][0], FLAME_AT[kind][1] + (i ? -0.3 : 0.2) * FLAME_K[kind]); f.visible = false; root.add(f); it.fl.push(f); }
      if (r.g.animations.length) {
        const mix = new THREE.AnimationMixer(o), acts = {};
        for (const n of Object.keys(CLIP)) { const c = r.g.animations.find((x) => CLIP[n].test(x.name)); if (c) { const ac = mix.clipAction(c); if (n === 'death') { ac.setLoop(THREE.LoopOnce, 1); ac.clampWhenFinished = true; } acts[n] = ac; } }
        acts.idle = acts.walk || null; if (!acts.run) acts.run = acts.walk; if (!acts.graze) acts.graze = acts.idle;
        it.mix = mix; it.acts = acts; it.cur = null;
      }
    }
  }
  setAct(it, n, ts = 1) { const ac = it.acts && it.acts[n]; if (!ac || (it.cur === ac && it.curN === n)) return; const p = it.cur; ac.reset().setEffectiveTimeScale(n === 'idle' ? 0 : ts).setEffectiveWeight(1).fadeIn(0.25).play(); if (p && p !== ac) p.fadeOut(0.25); it.cur = ac; it.curN = n; }
  /* every frame: place + pose every animal; cam = camera position (x, z) for the distance culling */
  voice(it, mode, d2, rng, panFn) { if (!this.hear) return; /* v750: the animals are only HEARD when the listener is in (or at the edge of) the village, never in the plane / sky / elsewhere on the map */ const a = it.a, v = Math.max(0, 1 - Math.sqrt(d2) / rng); if (v > 0.03 && sfx && sfx.animal) { try { sfx.animal(a.k, mode, v * v * 1.15 + 0.05, panFn ? panFn(a.x + CMB.x, a.z + CMB.z) : 0); } catch (e) { /* no audio */ } } }
  update(dt, cx, cz, panFn) {
    this.t += dt; const sim = this.sim, A = sim.animals;
    this.hear = villageGround(cx, cz) > 0.1 && (this.camY === undefined || this.camY < 30);
    if (this.parts && A.length) updateVillageParts(this.parts, A[0].ph || 0, dt);
    for (const it of this.items) {
      const a = it.a, root = it.root; if (!root) continue;
      const d2 = (a.x - cx) ** 2 + (a.z - cz) ** 2, cull = CULL[a.k], vis = d2 < cull * cull;
      // ---- v697 SOUNDS: a death cry when it dies, a cry when it is hit or panics, and now and then a moo / cluck while it lives (all by distance: cow ~90 m, hen ~55 m for the death; ~55 m / ~28 m for the idle calls)
      { const rD = a.k === 'cow' ? 90 : 55, rI = a.k === 'cow' ? 55 : 28;
        if (it.wasAlive && !a.alive) { it.wasAlive = false; if (d2 < rD * rD) this.voice(it, 'die', d2, rD, panFn); }
        else if (a.alive) {
          if (a.hit !== it.hit && this.t - it.hurtAt > 0.5) { it.hurtAt = this.t; if (d2 < rD * rD) this.voice(it, 'hurt', d2, rD, panFn); }
          else if (a.st === 3 && this.t - it.hurtAt > 3.5) { it.hurtAt = this.t; if (d2 < rI * rI) this.voice(it, 'hurt', d2, rI, panFn); }
          else if (d2 < rI * rI && (it.nextIdle -= dt) <= 0) { it.nextIdle = a.k === 'cow' ? 9 + Math.random() * 20 : 5 + Math.random() * 12; if (this.t - (this.lastIdle || -9) > 0.7) { this.lastIdle = this.t; this.voice(it, 'idle', d2, rI, panFn); } }
        } }
      root.visible = vis; if (!vis) continue;
      if (it.yoke) it.yoke.visible = a.alive && a.mode === 'circle' && a.st !== 3;
      const near = d2 < NEAR[a.k] * NEAR[a.k], y = cmbH(a.x, a.z); root.position.set(a.x, y, a.z); root.rotation.y = a.yaw;
      it.die = a.alive ? 0 : Math.min(1, it.die + dt / 0.8);
      if (a.hit !== it.hit) { it.hit = a.hit; it.jolt = 0.3; }
      if (it.jolt > 0) it.jolt -= dt;
      // ---- fall over when dead: the whole animal tips onto its side
      const e = it.die * it.die * (3 - 2 * it.die), side = (a.id % 2) ? 1 : -1;
      if (it.acts && it.acts.death && !a.alive) this.setAct(it, 'death');
      else { root.rotation.z = side * e * 1.45; root.position.y = y + e * DEAD_LIFT[a.k]; }
      // ---- flames on a burning animal
      for (let i = 0; i < it.fl.length; i++) { const f = it.fl[i], on = a.alive && a.fl; f.visible = !!on; if (on) { const k = FLAME_K[a.k] * (0.8 + 0.4 * Math.sin(this.t * 17 + i * 2 + a.id)); f.scale.set(k, k * (1 + 0.3 * Math.sin(this.t * 23 + i)), k); } }
      if (!near) continue;   // far: pose frozen, no mixer update
      const st = a.alive ? a.st : -1;
      if (it.mix) {   // ---- hen: play the clip of the state
        if (a.alive) { if (st === 3) this.setAct(it, 'run', 1); else if (st === 1) this.setAct(it, 'walk', 1); else if (st === 2) this.setAct(it, 'graze'); else this.setAct(it, 'idle'); }
        it.mix.update(dt); continue;
      }
      // ---- cow: the LEGS swing (vertex shader, diagonal gait), the body bobs and rolls a little with the steps, the head dips when grazing; a jolt when hit
      const h = it.glb, circ = a.mode === 'circle', tgtA = st === 3 ? 0.62 : st === 1 ? 0.42 : 0, spd = st === 3 ? 13 : st === 1 ? (circ ? 5.6 : 6.6) : 0;
      if (!a.alive) { h.rotation.set(0, 0, 0); h.position.y = 0; if (it.legU) it.legU.value = 0; continue; }
      it.lp += dt * spd; it.lamp += (tgtA - it.lamp) * Math.min(1, dt * 7); const s = Math.sin(it.lp), amp = it.lamp / 0.42; it.ph = it.lp;
      if (it.legU) it.legU.value = s * it.lamp;
      let pitch = st === 2 ? 0.22 + 0.03 * Math.sin((it.chew += dt * 5)) : 0.03 * Math.sin(this.t * 1.1 + a.id);   // head-down graze = the nose dips forward
      pitch += st === 3 ? 0.04 * Math.sin(it.lp * 2) : 0.02 * amp * Math.sin(it.lp * 2); if (it.jolt > 0) pitch -= 0.18 * (it.jolt / 0.3);
      h.rotation.x += (pitch - h.rotation.x) * Math.min(1, dt * 8); h.rotation.z = 0.025 * amp * Math.cos(it.lp); h.position.y = 0.025 * amp * Math.abs(Math.sin(it.lp * 2));
    }
  }
  dispose() { this.dead = true; this.group.parent && this.group.parent.remove(this.group); }
}
