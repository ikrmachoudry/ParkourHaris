// v740 STEEL SHIELD (PUBG-style deployable cover): the thrown item lands and a wall of scorched riot-shield steel rises out of the ground: dark gunmetal plate with
// bullet holes, scratches and soot, a riveted frame, Haris's soldier photo (models/props/shield-pic.webp) on BOTH faces, and a steel EAGLE statue with spread wings on top.
// Sparks and dust when it rises, a bigger burst when it breaks; the frame glows hot orange in the last seconds. No lights, one rivet draw call, shared geometries and textures.
// The collision (bullets, bodies, bots) is a plain box made by combat.js placeShield(); this file is only the picture. ax is the wall's yaw (long side along (cos ax, -sin ax)), turned to face the thrower.
import * as THREE from 'three';
import { SH_W, SH_T, SH_H } from './combat.js';

let TX = null; const GEO = {};
const shared = (g) => { g.userData.shared = 1; return g; };
function mats() {
  if (TX) return TX;
  const pic = new THREE.TextureLoader().load('models/props/shield-pic.webp'); pic.colorSpace = THREE.SRGBColorSpace; pic.anisotropy = 4;
  // scorched steel plate: gunmetal gradient, brushed streaks, soot, rust, scratches and bullet holes (each hole: dark centre, bright torn rim, cracks)
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 512; const c = cv.getContext('2d');
  const g = c.createLinearGradient(0, 0, 512, 512); g.addColorStop(0, '#8b929a'); g.addColorStop(0.5, '#646b73'); g.addColorStop(1, '#7d848c'); c.fillStyle = g; c.fillRect(0, 0, 512, 512);
  let s = 5; const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  for (let i = 0; i < 260; i++) { const y = r() * 512, x = r() * 512, l = 40 + r() * 220; c.strokeStyle = 'rgba(' + (r() < 0.5 ? '255,255,255' : '0,0,0') + ',' + (0.03 + r() * 0.07).toFixed(3) + ')'; c.lineWidth = 1 + r() * 2; c.beginPath(); c.moveTo(x, y); c.lineTo(x + l, y + (r() - 0.5) * 3); c.stroke(); }   // brushed streaks
  for (let i = 0; i < 22; i++) { const x = r() * 512, y = r() * 512, rr = 30 + r() * 90, q = c.createRadialGradient(x, y, 0, x, y, rr); q.addColorStop(0, 'rgba(18,14,12,' + (0.25 + r() * 0.3).toFixed(2) + ')'); q.addColorStop(1, 'rgba(18,14,12,0)'); c.fillStyle = q; c.fillRect(x - rr, y - rr, rr * 2, rr * 2); }   // soot
  for (let i = 0; i < 14; i++) { const x = r() * 512, y = r() * 512, rr = 12 + r() * 40, q = c.createRadialGradient(x, y, 0, x, y, rr); q.addColorStop(0, 'rgba(150,72,30,' + (0.2 + r() * 0.25).toFixed(2) + ')'); q.addColorStop(1, 'rgba(150,72,30,0)'); c.fillStyle = q; c.fillRect(x - rr, y - rr, rr * 2, rr * 2); }   // rust
  c.lineCap = 'round'; for (let i = 0; i < 36; i++) { const x = r() * 512, y = r() * 512, a = r() * 6.28, l = 20 + r() * 80; c.strokeStyle = 'rgba(200,205,210,' + (0.1 + r() * 0.25).toFixed(2) + ')'; c.lineWidth = 0.8 + r(); c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); c.stroke(); }   // scratches
  for (let i = 0; i < 17; i++) {
    const x = 20 + r() * 472, y = 20 + r() * 472, rr = 5 + r() * 8;
    const q = c.createRadialGradient(x, y, 0, x, y, rr * 2.1); q.addColorStop(0, 'rgba(0,0,0,0.95)'); q.addColorStop(0.45, 'rgba(0,0,0,0.9)'); q.addColorStop(0.5, 'rgba(210,214,220,0.9)'); q.addColorStop(0.75, 'rgba(120,124,130,0.5)'); q.addColorStop(1, 'rgba(60,60,60,0)'); c.fillStyle = q; c.fillRect(x - rr * 2.2, y - rr * 2.2, rr * 4.4, rr * 4.4);
    c.strokeStyle = 'rgba(15,15,15,0.55)'; c.lineWidth = 1; for (let k = 0; k < 5; k++) { const a = r() * 6.28, l = rr * (1.5 + r() * 2.4); c.beginPath(); c.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); c.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); c.stroke(); }
  }
  const plate = new THREE.CanvasTexture(cv); plate.colorSpace = THREE.SRGBColorSpace; plate.wrapS = plate.wrapT = THREE.RepeatWrapping;
  const fc = document.createElement('canvas'); fc.width = fc.height = 64; const f = fc.getContext('2d'), fg = f.createRadialGradient(32, 32, 0, 32, 32, 32); fg.addColorStop(0, 'rgba(255,255,255,1)'); fg.addColorStop(0.3, 'rgba(255,255,255,0.7)'); fg.addColorStop(1, 'rgba(255,255,255,0)'); f.fillStyle = fg; f.fillRect(0, 0, 64, 64);
  const dot = new THREE.CanvasTexture(fc);
  TX = {
    pic, dot,
    plate: new THREE.MeshStandardMaterial({ map: plate, color: '#ffffff', roughness: 0.6, metalness: 0.2, emissive: '#23272c', emissiveIntensity: 0.6 }),
    frame: new THREE.MeshStandardMaterial({ color: '#4d535a', roughness: 0.55, metalness: 0.3, emissive: '#1b1e22', emissiveIntensity: 0.6 }),
    rivet: new THREE.MeshStandardMaterial({ color: '#b4bac2', roughness: 0.4, metalness: 0.35, emissive: '#2a2d31', emissiveIntensity: 0.5 }),
    steel: new THREE.MeshStandardMaterial({ color: '#9aa1a9', roughness: 0.42, metalness: 0.35, emissive: '#2b2f34', emissiveIntensity: 0.55 }),
    brass: new THREE.MeshStandardMaterial({ color: '#e0b24a', roughness: 0.35, metalness: 0.4, emissive: '#4a3510', emissiveIntensity: 0.6 }),
    photo: new THREE.MeshBasicMaterial({ map: pic, toneMapped: false }),
  };
  return TX;
}

// a feather-edged wing outline (shoulder at 0,0 sweeping out to the tip at x = 1): extruded a little so it has thickness
function wingGeo() {
  if (GEO.wing) return GEO.wing; const sh = new THREE.Shape();
  sh.moveTo(0, 0); sh.bezierCurveTo(0.12, 0.22, 0.36, 0.34, 0.62, 0.36);   // leading edge up and out
  sh.lineTo(1.0, 0.5); sh.lineTo(0.9, 0.3); sh.lineTo(0.98, 0.2); sh.lineTo(0.84, 0.1); sh.lineTo(0.9, -0.02); sh.lineTo(0.72, -0.06); sh.lineTo(0.74, -0.2); sh.lineTo(0.55, -0.16); sh.lineTo(0.5, -0.3); sh.lineTo(0.34, -0.2); sh.lineTo(0.2, -0.26); sh.lineTo(0.1, -0.12); sh.lineTo(0, 0);
  return (GEO.wing = shared(new THREE.ExtrudeGeometry(sh, { depth: 0.035, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.008, bevelSegments: 1, curveSegments: 8 })));
}
function tailGeo() {
  if (GEO.tail) return GEO.tail; const sh = new THREE.Shape(); sh.moveTo(-0.07, 0); sh.lineTo(0.07, 0); sh.lineTo(0.15, -0.34); sh.lineTo(0.08, -0.3); sh.lineTo(0.05, -0.4); sh.lineTo(0, -0.32); sh.lineTo(-0.05, -0.4); sh.lineTo(-0.08, -0.3); sh.lineTo(-0.15, -0.34); sh.lineTo(-0.07, 0);
  return (GEO.tail = shared(new THREE.ExtrudeGeometry(sh, { depth: 0.03, bevelEnabled: false })));
}
const G = (k, mk) => GEO[k] || (GEO[k] = shared(mk()));

/* the steel eagle on its plinth: perched, chest out, wings raised in a V, head turned a little, hooked brass beak and talons. Faces local +z. About 0.85 m tall, 1.9 m across. */
function eagle(M) {
  const e = new THREE.Group(), add = (mesh, x, y, z, parent = e) => { mesh.position.set(x, y, z); parent.add(mesh); return mesh; };
  add(new THREE.Mesh(G('plinth', () => new THREE.BoxGeometry(0.62, 0.1, 0.3)), M.frame), 0, 0.05, 0); add(new THREE.Mesh(G('plinth2', () => new THREE.BoxGeometry(0.5, 0.05, 0.22)), M.steel), 0, 0.125, 0);
  const body = add(new THREE.Mesh(G('ebody', () => new THREE.SphereGeometry(0.19, 16, 12)), M.steel), 0, 0.46, -0.02); body.scale.set(0.9, 1.35, 0.85); body.rotation.x = -0.22;
  const chest = add(new THREE.Mesh(G('echest', () => new THREE.SphereGeometry(0.14, 12, 10)), M.steel), 0, 0.45, 0.1); chest.scale.set(1, 1.2, 0.7);
  const neck = add(new THREE.Mesh(G('eneck', () => new THREE.CylinderGeometry(0.07, 0.1, 0.18, 10)), M.steel), 0, 0.66, 0.06); neck.rotation.x = 0.25;
  const head = add(new THREE.Mesh(G('ehead', () => new THREE.SphereGeometry(0.095, 14, 10)), M.steel), 0.01, 0.76, 0.1); head.scale.set(0.95, 0.95, 1.1);
  const brow = add(new THREE.Mesh(G('ebrow', () => new THREE.BoxGeometry(0.2, 0.025, 0.09)), M.frame), 0.01, 0.8, 0.15); brow.rotation.x = 0.35;
  const beak = add(new THREE.Mesh(G('ebeak', () => new THREE.ConeGeometry(0.05, 0.17, 8)), M.brass), 0.01, 0.745, 0.23); beak.rotation.x = Math.PI / 2 + 0.28;
  const hook = add(new THREE.Mesh(G('ehook', () => new THREE.ConeGeometry(0.03, 0.07, 8)), M.brass), 0.01, 0.7, 0.3); hook.rotation.x = Math.PI + 0.1;
  for (const sg of [-1, 1]) { const eye = add(new THREE.Mesh(G('eeye', () => new THREE.SphereGeometry(0.016, 8, 6)), M.brass), sg * 0.07, 0.775, 0.17); eye.scale.z = 0.6; }
  // wings: raised in a V, swept back a little (left + right mirrored)
  for (const sg of [-1, 1]) {
    const w = new THREE.Mesh(wingGeo(), M.steel); w.scale.set(0.95 * sg, 1.05, 1); w.position.set(sg * 0.14, 0.58, -0.07); w.rotation.set(-0.15, sg * -0.22, sg * 0.5); e.add(w);
    const w2 = new THREE.Mesh(wingGeo(), M.frame); w2.scale.set(0.8 * sg, 0.85, 1); w2.position.set(sg * 0.14, 0.55, -0.1); w2.rotation.copy(w.rotation); e.add(w2);   // a darker second layer behind: depth
  }
  const tail = add(new THREE.Mesh(tailGeo(), M.steel), 0, 0.32, -0.2); tail.rotation.set(1.05, 0, 0); tail.scale.set(1.2, 1.1, 1);
  for (const sg of [-1, 1]) { const leg = add(new THREE.Mesh(G('eleg', () => new THREE.CylinderGeometry(0.025, 0.03, 0.2, 8)), M.brass), sg * 0.07, 0.24, 0.04); leg.rotation.x = 0.1; for (let k = -1; k <= 1; k++) { const t = add(new THREE.Mesh(G('etoe', () => new THREE.CylinderGeometry(0.012, 0.018, 0.1, 6)), M.brass), sg * 0.07 + k * 0.025, 0.145, 0.1); t.rotation.x = Math.PI / 2 - 0.2; } }
  return e;
}

export class SteelShields {
  constructor(scene) { this.scene = scene; this.list = []; this.sp = []; }
  /* a wall at world (x,y,z), long side along z when ax = 1, standing ttl seconds */
  spawn(x, y, z, ax, ttl = 40) {
    const M = mats(), g = new THREE.Group(), L = SH_W, T = SH_T, H = SH_H, add = (m, px, py, pz) => { m.position.set(px, py, pz); g.add(m); return m; };
    const frameMat = M.frame.clone();   // its own copy: the frame glows hot in the last seconds
    add(new THREE.Mesh(G('plate', () => new THREE.BoxGeometry(1, 1, 1)), M.plate), 0, H / 2, 0).scale.set(L - 0.2, H - 0.2, T * 0.6);
    // riveted frame: bottom foot, top beam, two posts, and a bevelled steel edge inside
    add(new THREE.Mesh(G('box', () => new THREE.BoxGeometry(1, 1, 1)), frameMat), 0, 0.13, 0).scale.set(L, 0.26, T);
    add(new THREE.Mesh(G('box', () => new THREE.BoxGeometry(1, 1, 1)), frameMat), 0, H - 0.1, 0).scale.set(L, 0.2, T);
    for (const sg of [-1, 1]) add(new THREE.Mesh(G('box', () => new THREE.BoxGeometry(1, 1, 1)), frameMat), sg * (L / 2 - 0.1), H / 2, 0).scale.set(0.2, H, T);
    // rivets: one instanced mesh on both faces along the frame
    const pts = []; for (let i = 0; i <= 10; i++) { const u = -L / 2 + 0.2 + (L - 0.4) * i / 10; pts.push([u, 0.13], [u, H - 0.1]); } for (let j = 1; j < 8; j++) { const v = 0.26 + (H - 0.46) * j / 8; pts.push([-L / 2 + 0.1, v], [L / 2 - 0.1, v]); }
    const rv = new THREE.InstancedMesh(G('rivet', () => new THREE.SphereGeometry(0.024, 8, 6)), M.rivet, pts.length * 2), mt = new THREE.Matrix4(); let n = 0;
    for (const [u, v] of pts) for (const sg of [1, -1]) { mt.makeTranslation(u, v, sg * T * 0.52); rv.setMatrixAt(n++, mt); } rv.position.set(0, 0, 0); g.add(rv);
    // the photo on BOTH faces, in a thin steel border (ratio 634 x 900)
    const ph = H - 0.5, pw = ph * 0.7044, front = new THREE.Mesh(G('photo', () => new THREE.PlaneGeometry(1, 1)), M.photo), back = new THREE.Mesh(G('photo', () => new THREE.PlaneGeometry(1, 1)), M.photo);
    front.scale.set(pw, ph, 1); back.scale.set(pw, ph, 1); add(front, 0, H / 2 - 0.02, T * 0.36); add(back, 0, H / 2 - 0.02, -T * 0.36); back.rotation.y = Math.PI;
    for (const sg of [1, -1]) { const bz = sg * T * 0.345, bw = 0.05, bm = new THREE.Mesh(G('box', () => new THREE.BoxGeometry(1, 1, 1)), M.steel);
      add(bm, 0, H / 2 - 0.02 + ph / 2 + bw / 2, bz).scale.set(pw + bw * 2, bw, 0.03);
      add(new THREE.Mesh(G('box', () => new THREE.BoxGeometry(1, 1, 1)), M.steel), 0, H / 2 - 0.02 - ph / 2 - bw / 2, bz).scale.set(pw + bw * 2, bw, 0.03);
      for (const s2 of [1, -1]) add(new THREE.Mesh(G('box', () => new THREE.BoxGeometry(1, 1, 1)), M.steel), s2 * (pw / 2 + bw / 2), H / 2 - 0.02, bz).scale.set(bw, ph, 0.03); }
    const eg = eagle(M); eg.position.set(0, H, 0); g.add(eg);
    g.position.set(x, y, z); g.rotation.y = ax; g.scale.set(1, 0.001, 1);   /* ax = the yaw (turned to face the thrower) */ this.scene.add(g);
    const o = { g, x, y, z, ax, t: 0, life: ttl, dying: 0, frame: frameMat }; this.list.push(o);
    this.burst(x, y + 0.15, z, ax, 22, 3.4, true); this.burst(x, y + 0.1, z, ax, 10, 1.6, false);
    return o;
  }
  /* sparks (additive orange) or dust (grey puffs) along the wall */
  burst(x, y, z, ax, n, v, spark) {
    const M = mats(); for (let i = 0; i < n; i++) {
      const m = new THREE.SpriteMaterial({ map: M.dot, color: spark ? '#ffae42' : '#8b9096', transparent: true, opacity: spark ? 1 : 0.55, depthWrite: false, blending: spark ? THREE.AdditiveBlending : THREE.NormalBlending, fog: true }), sp = new THREE.Sprite(m), u = (Math.random() - 0.5) * SH_W, a = Math.random() * 6.28;
      sp.position.set(x + Math.cos(ax) * u, y + Math.random() * (spark ? 1.6 : 0.5), z - Math.sin(ax) * u); const s = spark ? 0.07 + Math.random() * 0.1 : 0.5 + Math.random() * 0.7; sp.scale.set(s, s, s); this.scene.add(sp);
      this.sp.push({ sp, spark, vx: Math.cos(a) * v * Math.random(), vy: spark ? 1.5 + Math.random() * v : 0.4 + Math.random() * 0.8, vz: Math.sin(a) * v * Math.random(), t: 0, life: spark ? 0.5 + Math.random() * 0.8 : 1.2 + Math.random() * 0.9 });
    }
  }
  update(dt) {
    for (let i = this.list.length - 1; i >= 0; i--) {
      const o = this.list[i]; o.t += dt; const g = o.g;
      if (o.dying) {   // it breaks: a burst of sparks and dust, the wall sinks into the ground
        o.dying += dt; const k = Math.min(1, o.dying / 0.4); g.scale.y = Math.max(0.001, 1 - k); g.position.y = o.y - k * 0.5;
        if (k >= 1) { this.scene.remove(g); o.frame.dispose(); this.list.splice(i, 1); } continue;
      }
      const up = Math.min(1, o.t / 0.5), e = 1 - Math.pow(1 - up, 3), ov = up < 1 ? 1 + Math.sin(up * Math.PI) * 0.05 : 1;   // rises out of the ground with a little overshoot
      g.scale.y = Math.max(0.001, e * ov);
      const left = o.life - o.t;
      if (left < 4) { const f = (Math.sin(o.t * (left < 1.5 ? 24 : 12)) + 1) / 2; o.frame.emissive.setRGB(1, 0.32, 0.05); o.frame.emissiveIntensity = f * 0.9 * (1 - left / 4); }   // the last seconds: the frame glows hot
      if (up >= 1 && Math.random() < dt * 3) this.burst(o.x, o.y + 0.6 + Math.random(), o.z, o.ax, 1, 0.7, true);   // now and then a spark jumps off the steel
      if (left <= 0) { o.dying = 0.0001; this.burst(o.x, o.y + 0.3, o.z, o.ax, 60, 6, true); this.burst(o.x, o.y + 0.2, o.z, o.ax, 22, 2.4, false); }
    }
    for (let i = this.sp.length - 1; i >= 0; i--) {
      const p = this.sp[i]; p.t += dt; const sp = p.sp; sp.position.x += p.vx * dt; sp.position.y += p.vy * dt; sp.position.z += p.vz * dt; p.vy -= (p.spark ? 7 : -0.3) * dt; p.vx *= 1 - dt * 1.2; p.vz *= 1 - dt * 1.2;
      const k = p.t / p.life; sp.material.opacity = Math.max(0, (p.spark ? 1 : 0.55) * (1 - k * k)); if (!p.spark) { const s = sp.scale.x * (1 + dt * 0.7); sp.scale.set(s, s, s); }
      if (k >= 1) { this.scene.remove(sp); sp.material.dispose(); this.sp.splice(i, 1); }
    }
  }
  clear() { for (const o of this.list) this.scene.remove(o.g); for (const p of this.sp) this.scene.remove(p.sp); this.list.length = 0; this.sp.length = 0; }
}
