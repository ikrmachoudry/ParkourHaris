// v739 ICE SHIELD (PUBG-style deployable cover): the thrown item lands and a wall of ice and packed snow rises out of the ground, with Haris's photo
// (the silo picture) on BOTH faces. Look: a frosted, glowing-blue glass slab in a chunky white frost frame, a snow drift along the foot, snow caps and icicles,
// a slow glitter of snow crystals, a burst of snow when it rises and a bigger one when it breaks. No lights, no per-frame allocations beyond the sparkles.
// The collision (bullets, bodies, bots) is a plain box made by combat.js placeShield(); this file is only the picture. ax 1 = the long side runs along z.
import * as THREE from 'three';
import { SH_W, SH_T, SH_H } from './combat.js';

let TX = null;
function mats() {
  if (TX) return TX;
  const ld = new THREE.TextureLoader(), pic = ld.load('models/props/silo-pic.webp'); pic.colorSpace = THREE.SRGBColorSpace; pic.anisotropy = 4;
  // frosted ice: pale blue gradient, soft white mist at the edges, a few crystal scratches
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 256; const c = cv.getContext('2d');
  const g = c.createLinearGradient(0, 0, 256, 256); g.addColorStop(0, '#e9f8ff'); g.addColorStop(0.5, '#b9e4fb'); g.addColorStop(1, '#dff3ff'); c.fillStyle = g; c.fillRect(0, 0, 256, 256);
  let s = 7; const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  c.lineCap = 'round'; for (let i = 0; i < 46; i++) { const x = r() * 256, y = r() * 256, a = r() * 6.28, l = 14 + r() * 50; c.strokeStyle = 'rgba(255,255,255,' + (0.25 + r() * 0.4).toFixed(2) + ')'; c.lineWidth = 0.7 + r() * 1.4; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); c.stroke(); }
  for (let i = 0; i < 40; i++) { const x = r() * 256, y = r() * 256, rr = 4 + r() * 12, q = c.createRadialGradient(x, y, 0, x, y, rr); q.addColorStop(0, 'rgba(255,255,255,0.35)'); q.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = q; c.fillRect(x - rr, y - rr, rr * 2, rr * 2); }
  const ice = new THREE.CanvasTexture(cv); ice.colorSpace = THREE.SRGBColorSpace; ice.wrapS = ice.wrapT = THREE.RepeatWrapping;
  // soft round flake for the sparkles and the snow burst
  const fc = document.createElement('canvas'); fc.width = fc.height = 64; const f = fc.getContext('2d'), fg = f.createRadialGradient(32, 32, 0, 32, 32, 32); fg.addColorStop(0, 'rgba(255,255,255,1)'); fg.addColorStop(0.35, 'rgba(235,248,255,0.8)'); fg.addColorStop(1, 'rgba(220,240,255,0)'); f.fillStyle = fg; f.fillRect(0, 0, 64, 64);
  const flake = new THREE.CanvasTexture(fc);
  TX = {
    pic,
    glass: new THREE.MeshStandardMaterial({ map: ice, color: '#ffffff', roughness: 0.18, metalness: 0.1, emissive: '#7cc8ff', emissiveIntensity: 0.32, transparent: true, opacity: 0.9 }),
    frost: new THREE.MeshStandardMaterial({ color: '#f4fbff', roughness: 0.55, metalness: 0, emissive: '#bfe6ff', emissiveIntensity: 0.18 }),
    snow: new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.95, metalness: 0, emissive: '#dff1ff', emissiveIntensity: 0.12 }),
    icicle: new THREE.MeshStandardMaterial({ color: '#d6f1ff', roughness: 0.12, metalness: 0.15, emissive: '#7cc8ff', emissiveIntensity: 0.4, transparent: true, opacity: 0.88 }),
    photo: new THREE.MeshBasicMaterial({ map: pic, transparent: true, alphaTest: 0.04, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, toneMapped: false }),
    glow: new THREE.MeshBasicMaterial({ color: '#8fd8ff', transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false }),
    flake,
  };
  return TX;
}

export class IceShields {
  constructor(scene, particles) { this.scene = scene; this.pt = particles; this.list = []; this.sp = []; }
  /* a wall at world (x,y,z), long side along z when ax = 1, standing ttl seconds */
  spawn(x, y, z, ax, ttl = 25) {
    const M = mats(), g = new THREE.Group(), L = SH_W, T = SH_T, H = SH_H, add = (m, px, py, pz) => { m.position.set(px, py, pz); g.add(m); return m; };
    const slab = add(new THREE.Mesh(new THREE.BoxGeometry(L - 0.3, H - 0.3, T * 0.62), M.glass), 0, H / 2, 0);                 // the frosted glass
    // chunky white frost frame (bottom beam, top beam, two posts) a little thicker than the glass
    add(new THREE.Mesh(new THREE.BoxGeometry(L, 0.22, T), M.frost), 0, 0.11, 0); add(new THREE.Mesh(new THREE.BoxGeometry(L, 0.18, T), M.frost), 0, H - 0.09, 0);
    add(new THREE.Mesh(new THREE.BoxGeometry(0.2, H, T), M.frost), -L / 2 + 0.1, H / 2, 0); add(new THREE.Mesh(new THREE.BoxGeometry(0.2, H, T), M.frost), L / 2 - 0.1, H / 2, 0);
    // snow cap on top + a drift along the foot (squashed white lumps)
    let sd = 11; const rr = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; };
    for (let i = 0; i < 9; i++) { const u = -L / 2 + 0.2 + (L - 0.4) * (i / 8), m = new THREE.Mesh(new THREE.SphereGeometry(0.2 + rr() * 0.1, 10, 7), M.snow); m.scale.set(1.3, 0.55 + rr() * 0.3, 1.45); add(m, u, H + 0.02, (rr() - 0.5) * 0.08); }
    for (let i = 0; i < 11; i++) { const u = -L / 2 - 0.1 + (L + 0.2) * (i / 10), m = new THREE.Mesh(new THREE.SphereGeometry(0.22 + rr() * 0.16, 10, 7), M.snow); m.scale.set(1.2, 0.62 + rr() * 0.3, 1.9 + rr() * 0.4); add(m, u, 0.12, (i % 2 ? 1 : -1) * (0.12 + rr() * 0.1)); }
    // icicles hanging under the top beam
    for (let i = 0; i < 12; i++) { const u = -L / 2 + 0.25 + (L - 0.5) * (i / 11) + (rr() - 0.5) * 0.12, hh = 0.18 + rr() * 0.3, m = new THREE.Mesh(new THREE.ConeGeometry(0.045 + rr() * 0.03, hh, 6), M.icicle); m.rotation.x = Math.PI; add(m, u, H - 0.18 - hh / 2, (rr() - 0.5) * 0.1); }
    // the photo on BOTH faces (cut-out picture, ratio 480 x 751), with a soft blue glow behind it
    const ph = H - 0.34, pw = ph * 0.639, front = new THREE.Mesh(new THREE.PlaneGeometry(pw, ph), M.photo), back = new THREE.Mesh(new THREE.PlaneGeometry(pw, ph), M.photo);
    add(front, 0, H / 2, T * 0.4); add(back, 0, H / 2, -T * 0.4); back.rotation.y = Math.PI; front.renderOrder = back.renderOrder = 3;
    for (const sg of [1, -1]) { const gl = new THREE.Mesh(new THREE.PlaneGeometry(pw + 0.5, ph + 0.4), M.glow); gl.position.set(0, H / 2, sg * T * 0.34); if (sg < 0) gl.rotation.y = Math.PI; g.add(gl); gl.renderOrder = 2; }
    g.position.set(x, y, z); if (ax) g.rotation.y = Math.PI / 2; g.scale.set(1, 0.001, 1); this.scene.add(g);
    const o = { g, x, y, z, ax, t: 0, life: ttl, dying: 0, glass: slab, gone: false }; this.list.push(o);
    this.burst(x, y + 0.2, z, ax, 26, 3.2);
    return o;
  }
  /* a spray of snow flakes along the wall (flying white sprites that fall slowly) */
  burst(x, y, z, ax, n, v) {
    const M = mats(); for (let i = 0; i < n; i++) {
      const m = new THREE.SpriteMaterial({ map: M.flake, color: '#ffffff', transparent: true, opacity: 0.95, depthWrite: false, fog: true }), sp = new THREE.Sprite(m), u = (Math.random() - 0.5) * SH_W, a = Math.random() * 6.28;
      sp.position.set(x + (ax ? 0 : u), y + Math.random() * 1.8, z + (ax ? u : 0)); const s = 0.18 + Math.random() * 0.3; sp.scale.set(s, s, s); this.scene.add(sp);
      this.sp.push({ sp, vx: Math.cos(a) * v * Math.random(), vy: 1.2 + Math.random() * v * 0.8, vz: Math.sin(a) * v * Math.random(), t: 0, life: 0.9 + Math.random() * 1.1, grow: 1 + Math.random() * 0.6 });
    }
  }
  update(dt, cam) {
    for (let i = this.list.length - 1; i >= 0; i--) {
      const o = this.list[i]; o.t += dt; const g = o.g;
      if (o.dying) {   // it breaks: a burst of snow and ice, the wall sinks and thins away
        o.dying += dt; const k = Math.min(1, o.dying / 0.45); g.scale.y = Math.max(0.001, 1 - k); g.position.y = o.y - k * 0.6; if (k >= 1) { this.scene.remove(g); g.traverse((c) => { if (c.geometry) c.geometry.dispose(); }); this.list.splice(i, 1); } continue;
      }
      const up = Math.min(1, o.t / 0.55), e = 1 - Math.pow(1 - up, 3), ov = up < 1 ? 1 + Math.sin(up * Math.PI) * 0.06 : 1;   // rises out of the ground with a little overshoot
      g.scale.y = Math.max(0.001, e * ov);
      const left = o.life - o.t; if (left < 4) { const f = (Math.sin(o.t * (left < 1.5 ? 22 : 11)) + 1) / 2; o.glass.material.emissiveIntensity = 0.32 + f * 0.7 * (1 - left / 4); }   // the last seconds: it flickers brighter and brighter
      else o.glass.material.emissiveIntensity = 0.32 + Math.sin(o.t * 2.1) * 0.06;
      if (Math.random() < dt * 14 && up >= 1) this.burst(o.x, o.y + 0.1, o.z, o.ax, 1, 0.5);   // slow glitter of crystals drifting off it
      if (left <= 0) { o.dying = 0.0001; this.burst(o.x, o.y + 0.3, o.z, o.ax, 48, 5.5); }
    }
    for (let i = this.sp.length - 1; i >= 0; i--) {
      const p = this.sp[i]; p.t += dt; const sp = p.sp; sp.position.x += p.vx * dt; sp.position.y += p.vy * dt; sp.position.z += p.vz * dt; p.vy -= 3.2 * dt; p.vx *= 1 - dt * 1.4; p.vz *= 1 - dt * 1.4;
      const k = p.t / p.life; sp.material.opacity = Math.max(0, 0.95 * (1 - k * k)); const s = sp.scale.x * (1 + dt * 0.4 * p.grow); sp.scale.set(s, s, s);
      if (k >= 1) { this.scene.remove(sp); sp.material.dispose(); this.sp.splice(i, 1); }
    }
  }
  clear() { for (const o of this.list) this.scene.remove(o.g); for (const p of this.sp) this.scene.remove(p.sp); this.list.length = 0; this.sp.length = 0; }
}
