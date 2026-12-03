/* v696 VILLAGE ANIMALS (client only): draws the cows, oxen and goats that CombatSim simulates (sim.animals; in a team match the server runs them and NetSim glides them).
   Two looks: (1) real animated GLB models if public/models/village/cow.glb / goat.glb exist (they are tried first, one request each; a 404 is fine), (2) the built-in procedural animals (a zebu cow with a hump, a plain goat) with a walking / grazing / running / falling animation.
   Everything is distance-culled: far animals are hidden, mid-distance ones are drawn without leg animation. Delete this file + the 3 lines in combatscene.js to remove the animals from the scene; village.js VILLAGE_ON = false removes the whole village. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clone as skClone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { cmbH } from './combat.js';
import { mkLoader } from './gltfload.js';
import { av } from './assetver.js';
import { updateVillageParts } from './villagedraw.js';

const GLB_FILES = { cow: 'models/village/cow.glb', goat: 'models/village/goat.glb' };
const GLB_H = { cow: 1.45, goat: 0.88 };      // the model is scaled so its height is this many metres (cow: to the back; goat: to the back)
const GLB_YAW = { cow: 0, goat: 0 };          // turn a model that does not face +Z (glTF's forward) by this many radians
const CLIP = { idle: /idle|stand|rest|breath/i, walk: /walk|move|trot/i, run: /run|gallop|sprint/i, graze: /eat|graze|feed|grass|bite/i, death: /death|die|dead|fall|collaps/i };

const TONES = { cow: ['#ddd6c6', '#8c5c3b', '#2f2b29', '#c8a679'], goat: ['#e9e5db', '#7c502f', '#2b2725', '#b98c5b'] };
let geoCache = new Map(), matC = null;
const colorize = (g, col, jit, seed) => { const c = new THREE.Color(col), p = g.attributes.position, n = p.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const h = ((Math.sin((p.getX(i) * 12.9898 + p.getY(i) * 78.233 + p.getZ(i) * 37.719 + seed) * 43758.5453) % 1) + 1) % 1, k = 1 - jit + h * jit * 2; a[i * 3] = c.r * k; a[i * 3 + 1] = c.g * k; a[i * 3 + 2] = c.b * k; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
const ell = (rx, ry, rz, x, y, z, col, jit = 0.07) => { const g = new THREE.SphereGeometry(1, 10, 7); g.scale(rx, ry, rz); g.translate(x, y, z); return colorize(g, col, jit, x * 3 + y * 5 + z * 7); };
/* a cone / cylinder with its axis along (dx, dy, dz) starting at (x, y, z): rt = radius at the tip, rb = radius at the base */
const lim = (x, y, z, dx, dy, dz, rb, rt, col, jit = 0.05) => { const L = Math.hypot(dx, dy, dz), g = new THREE.CylinderGeometry(rt, rb, L, 7); g.translate(0, L / 2, 0); const up = new THREE.Vector3(0, 1, 0), d = new THREE.Vector3(dx, dy, dz).normalize(); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up, d)); g.translate(x, y, z); return colorize(g, col, jit, x + y + z); };
const mat = () => matC || (matC = new THREE.MeshLambertMaterial({ vertexColors: true }));
const merge = (list) => { const g = mergeGeometries(list, false); for (const l of list) l.dispose(); return g; };

function buildKind(kind, tone, ox) {
  const key = kind + tone + (ox ? 'x' : ''); let r = geoCache.get(key); if (r) return r;
  const base = TONES[kind][tone % 4], dark = '#3a2e28', hoof = '#25201c', pink = '#c9a09a', horn = '#e9e2cf';
  if (kind === 'cow') {
    const bc = ox ? '#e4dfd2' : base, hc = ox ? '#cfc8b8' : base, S = ox ? 1.06 : 1;
    const body = [ell(0.36 * S, 0.4 * S, 0.95 * S, 0, 1.0 * S, 0, bc), ell(0.35 * S, 0.4 * S, 0.45 * S, 0, 1.03 * S, -0.52 * S, bc), ell(0.2 * S, ox ? 0.25 : 0.2, 0.3 * S, 0, (ox ? 1.4 : 1.36) * S, 0.42 * S, hc),
      ell(0.3, 0.2, 0.34, 0, 0.78, 0.18, '#d8b8ae', 0.05), lim(0, 1.2 * S, -0.92 * S, 0, -0.62, -0.1, 0.035, 0.022, dark), ell(0.05, 0.1, 0.05, 0, 0.5, -1.06 * S, dark)];
    const head = [lim(0, -0.02, 0.0, 0, -0.2, 0.62, 0.17, 0.13, hc), ell(0.14, 0.16, 0.24, 0, -0.27, 0.78, hc), ell(0.1, 0.09, 0.12, 0, -0.34, 0.97, ox ? '#bba89a' : pink), ell(0.07, 0.08, 0.2, 0, -0.1, 0.42, bc, 0.05),
      ell(0.06, 0.03, 0.1, 0.19, -0.18, 0.7, hc), ell(0.06, 0.03, 0.1, -0.19, -0.18, 0.7, hc), lim(0.1, -0.12, 0.74, 0.16, 0.2, -0.05, 0.035, 0.012, horn), lim(-0.1, -0.12, 0.74, -0.16, 0.2, -0.05, 0.035, 0.012, horn), ell(0.02, 0.02, 0.02, 0.07, -0.34, 1.06, dark), ell(0.02, 0.02, 0.02, -0.07, -0.34, 1.06, dark)];
    if (ox) { head.push(lim(0.12, -0.1, 0.72, 0.3, 0.14, 0.1, 0.045, 0.02, horn), lim(-0.12, -0.1, 0.72, -0.3, 0.14, 0.1, 0.045, 0.02, horn)); }
    const leg = [lim(0, 0, 0, 0, -0.42, 0, 0.085, 0.06, bc), lim(0, -0.42, 0, 0, -0.34, 0, 0.055, 0.045, bc, 0.03), ell(0.07, 0.04, 0.08, 0, -0.78, 0.01, hoof, 0.02)];
    r = { body: merge(body), head: merge(head), leg: merge(leg), headAt: [0, 1.22 * S, 0.8 * S], legAt: [[0.2, 0.8, 0.55], [-0.2, 0.8, 0.55], [0.2, 0.8, -0.62], [-0.2, 0.8, -0.62]], size: 1, flame: [0, 1.3, 0.1] };
  } else {
    const bc = base, light = '#efe9dd';
    const body = [ell(0.17, 0.2, 0.4, 0, 0.6, 0, bc), ell(0.17, 0.2, 0.24, 0, 0.62, -0.22, bc), ell(0.12, 0.1, 0.22, 0, 0.52, 0.05, tone === 2 ? light : bc, 0.1), lim(0, 0.72, -0.4, 0, 0.18, -0.08, 0.04, 0.015, bc)];
    const head = [lim(0, 0, 0, 0, 0.1, 0.24, 0.08, 0.06, bc), ell(0.07, 0.08, 0.13, 0, 0.12, 0.34, bc), ell(0.05, 0.05, 0.07, 0, 0.07, 0.45, tone === 2 ? light : bc, 0.05), lim(0.04, 0.17, 0.3, 0.07, 0.2, -0.16, 0.022, 0.006, horn), lim(-0.04, 0.17, 0.3, -0.07, 0.2, -0.16, 0.022, 0.006, horn),
      ell(0.1, 0.02, 0.05, 0.11, 0.11, 0.3, bc), ell(0.1, 0.02, 0.05, -0.11, 0.11, 0.3, bc), lim(0, 0.0, 0.46, 0, -0.14, -0.02, 0.018, 0.006, light), ell(0.015, 0.015, 0.015, 0.04, 0.12, 0.47, dark), ell(0.015, 0.015, 0.015, -0.04, 0.12, 0.47, dark)];
    const leg = [lim(0, 0, 0, 0, -0.26, 0, 0.04, 0.03, bc), lim(0, -0.26, 0, 0, -0.22, 0, 0.028, 0.024, bc, 0.03), ell(0.035, 0.022, 0.045, 0, -0.485, 0.005, hoof, 0.02)];
    r = { body: merge(body), head: merge(head), leg: merge(leg), headAt: [0, 0.68, 0.34], legAt: [[0.11, 0.49, 0.26], [-0.11, 0.49, 0.26], [0.11, 0.49, -0.3], [-0.11, 0.49, -0.3]], size: 1, flame: [0, 0.8, 0] };
  }
  geoCache.set(key, r); return r;
}

const glbP = {};
function loadGLB(kind) {
  if (glbP[kind]) return glbP[kind];
  return (glbP[kind] = new Promise((res) => { try { mkLoader().load(av(GLB_FILES[kind]), (g) => { try { const bb = new THREE.Box3().setFromObject(g.scene), h = Math.max(0.01, bb.max.y - bb.min.y); res({ g, k: GLB_H[kind] / h, bb }); } catch (e) { res(null); } }, undefined, () => res(null)); } catch (e) { res(null); } }));
}

export class VillageAnimals {
  constructor(group, sim, q, parts) {
    this.group = new THREE.Group(); this.group.name = 'village-animals'; group.add(this.group); this.sim = sim; this.q = q; this.parts = parts || null; this.items = []; this.t = 0;
    this.flameM = new THREE.MeshBasicMaterial({ color: 0xff4a0a, transparent: true, opacity: 0.92, depthWrite: false });
    this.flameG = new THREE.ConeGeometry(0.28, 0.9, 6); this.flameG.translate(0, 0.45, 0);
    for (const a of sim.animals) this.items.push(this.make(a));
    for (const kind of ['cow', 'goat']) if (sim.animals.some((a) => a.k === kind)) loadGLB(kind).then((r) => { if (r && !this.dead) this.useGLB(kind, r); });
  }
  make(a) {
    const kd = buildKind(a.k, a.tone | 0, a.ox), root = new THREE.Group(), proc = new THREE.Group(); root.add(proc);
    const m = mat(), body = new THREE.Mesh(kd.body, m); body.castShadow = true; proc.add(body);
    const hp = new THREE.Group(); hp.position.set(...kd.headAt); const head = new THREE.Mesh(kd.head, m); head.castShadow = true; hp.add(head); proc.add(hp);
    const legs = kd.legAt.map((p) => { const lg = new THREE.Group(); lg.position.set(...p); lg.add(new THREE.Mesh(kd.leg, m)); proc.add(lg); return lg; });
    const fl = []; for (let i = 0; i < 2; i++) { const f = new THREE.Mesh(this.flameG, this.flameM); f.position.set((i ? 0.1 : -0.1), kd.flame[1], kd.flame[2] + (i ? -0.3 : 0.2)); f.visible = false; f.scale.setScalar(a.k === 'goat' ? 0.5 : 1); proc.add(f); fl.push(f); }
    this.group.add(root);
    return { a, root, proc, hp, legs, fl, ph: Math.random() * 6, die: 0, st: -1, hit: a.hit | 0, jolt: 0, glb: null, mix: null, acts: null, cur: null, chew: Math.random() * 6 };
  }
  useGLB(kind, r) {
    for (const it of this.items) { if (it.a.k !== kind || it.glb) continue; const o = skClone(r.g.scene), sc = r.k * (it.a.ox ? 1.06 : 1); o.scale.setScalar(sc); o.position.y = -r.bb.min.y * sc; o.rotation.y = GLB_YAW[kind]; o.traverse((c) => { if (c.isMesh) { c.castShadow = true; c.frustumCulled = false; } });
      const holder = new THREE.Group(); holder.add(o); it.root.add(holder); it.glb = holder; it.proc.visible = false;
      const mix = new THREE.AnimationMixer(o), acts = {}; for (const n of Object.keys(CLIP)) { const c = r.g.animations.find((x) => CLIP[n].test(x.name)); if (c) { const ac = mix.clipAction(c); if (n === 'death') { ac.setLoop(THREE.LoopOnce, 1); ac.clampWhenFinished = true; } acts[n] = ac; } }
      if (!acts.idle) acts.idle = acts.graze || acts.walk || null; if (!acts.walk) acts.walk = acts.run || acts.idle; if (!acts.run) acts.run = acts.walk; if (!acts.graze) acts.graze = acts.idle;
      it.mix = mix; it.acts = acts; it.cur = null; }
  }
  setAct(it, n, ts = 1) { const ac = it.acts && it.acts[n]; if (!ac || it.cur === ac) return; const p = it.cur; ac.reset().setEffectiveTimeScale(ts).setEffectiveWeight(1).fadeIn(0.25).play(); if (p) p.fadeOut(0.25); it.cur = ac; }
  /* every frame: place + pose every animal; cam = camera position (x, z) for the distance culling */
  update(dt, cx, cz) {
    this.t += dt; const sim = this.sim, A = sim.animals;
    if (this.parts && A.length) updateVillageParts(this.parts, A[0].ph || 0);
    for (const it of this.items) {
      const a = it.a, d2 = (a.x - cx) ** 2 + (a.z - cz) ** 2, near = d2 < 90 * 90, vis = d2 < 170 * 170; it.root.visible = vis; if (!vis) continue;
      const y = cmbH(a.x, a.z); it.root.position.set(a.x, y, a.z); it.root.rotation.y = a.yaw;
      if (a.alive) { it.die = 0; } else it.die = Math.min(1, it.die + dt / 0.8);
      if (a.hit !== it.hit) { it.hit = a.hit; it.jolt = 0.3; }
      if (it.jolt > 0) it.jolt -= dt;
      // ---- fall over when dead: the whole animal tips onto its side (the legs stay stiff)
      const e = it.die * it.die * (3 - 2 * it.die), side = (a.id % 2) ? 1 : -1;
      if (it.glb && it.acts && it.acts.death && !a.alive) { this.setAct(it, 'death'); }
      else { it.root.rotation.z = side * e * 1.45; it.root.position.y = y + e * (a.k === 'goat' ? 0.1 : 0.38); it.root.position.x += Math.cos(a.yaw) * side * e * 0.0; }
      // ---- flames on a burning animal
      for (let i = 0; i < it.fl.length; i++) { const f = it.fl[i], on = a.alive && a.fl; f.visible = !!on; if (on) { const k = (a.k === 'goat' ? 0.55 : 1) * (0.8 + 0.4 * Math.sin(this.t * 17 + i * 2 + a.id)); f.scale.set(k, k * (1 + 0.3 * Math.sin(this.t * 23 + i)), k); } }
      if (!near && !it.glb) continue;   // far: no limb animation (and no mixer update)
      const st = a.alive ? a.st : -1;
      if (it.glb && it.mix) {   // ---- GLB model: play the clip of the state
        if (a.alive) { if (st === 3) this.setAct(it, 'run', 1); else if (st === 1) this.setAct(it, 'walk', a.k === 'goat' ? 1.2 : 1); else if (st === 2) this.setAct(it, 'graze'); else this.setAct(it, 'idle'); }
        if (near) it.mix.update(dt); continue;
      }
      // ---- procedural: diagonal-pair gait, head down to graze, a little jolt when hit
      const sp = st === 3 ? 7.5 : st === 1 ? (a.k === 'goat' ? 5.2 : 3.6) : 0, amp = st === 3 ? 0.85 : st === 1 ? 0.45 : 0;
      it.ph += dt * sp; const sw = Math.sin(it.ph) * amp;
      if (!a.alive) { it.legs.forEach((l, i) => { l.rotation.x = (i % 2 ? 0.35 : -0.25) * e; }); it.hp.rotation.x = 0.3 * e; continue; }
      it.legs[0].rotation.x = sw; it.legs[3].rotation.x = sw; it.legs[1].rotation.x = -sw; it.legs[2].rotation.x = -sw;
      let hx = 0.05 + 0.04 * Math.sin(this.t * 1.1 + a.id);
      if (st === 2) { it.chew += dt * 5; hx = 0.95 + 0.04 * Math.sin(it.chew); } else if (st === 3) hx = -0.12; else if (st === 1) hx = 0.12 + 0.05 * Math.sin(it.ph * 2);
      it.hp.rotation.x += (hx - it.hp.rotation.x) * Math.min(1, dt * 6);
      it.proc.position.y = st === 3 ? Math.abs(Math.sin(it.ph)) * 0.06 : 0; it.proc.rotation.x = it.jolt > 0 ? -0.18 * (it.jolt / 0.3) : 0;
    }
  }
  dispose() { this.dead = true; this.group.parent && this.group.parent.remove(this.group); }
}
