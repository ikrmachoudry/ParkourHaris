/* v750 THE PRE-MATCH HALL (Jang team match, 2+ real players).
   Before the plane scene every real player (own team + opponents, never the INTELLIDROID) stands in one big empty military hangar (v751; was a greenhouse). It also opens for a single player / solo.
   They walk, talk (push to talk), chat, punch (a pose and a sound, NO damage: nothing here can be hit) and dance / sad. Meanwhile every phone builds the map and the plane behind it.
   It is a self-contained overlay (own small WebGL scene, like the victory page): there is NO physics world, NO collision with the map, nothing to clip into:
   the walkable area is a plain rectangle (the planters, hay and crates stand OUTSIDE it, along the walls) and players pass through each other.
   The server (server.js startRound) keeps the hall for at least 10 s, waits until every phone answered 'hready', then sends the real 'go' (rel:1) and everybody's plane starts together.
   REMOVE IT: server.js HALL_MIN/startRound wrapper (set room.combat check false) - the client then never sees 'hall' and the old flow runs. */
import * as THREE from 'three';
import { makeHero, makeSkin, loadDance, loadSad, preloadActors, HERO_GLB, JANG_GLB, isJangSet, setJangSet } from './glbactor.js';
import * as A from './audio.js';

const TCOL = ['#ffd23f', '#4aa8ff', '#ff5a5a', '#5ef0a0'];
const DANCES = ['dance0', 'dance1', 'dance2', 'dance3', 'dance4'], SADS = ['sad0', 'sad1', 'sad3'], SAD_DUR = { sad0: 6.27, sad1: 4.8, sad3: 4.17 };
const ACT_NAMES = [null, 'dance0', 'dance1', 'dance2', 'dance3', 'dance4', 'sad0', 'sad1', 'sad3'];   // the 'a' code sent to the others
const HX = 17.5, HZ = 11.5;      // the walkable rectangle (half sizes, metres)
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
let cur = null;

const rnd = (() => { let s = 90210; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; })();

function floorTex() {
  const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d');
  g.fillStyle = '#7d848a'; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 5000; i++) { const x = rnd() * 512, y = rnd() * 512, t = rnd(); g.fillStyle = t < 0.5 ? 'rgba(60,66,72,.16)' : 'rgba(170,176,182,.14)'; g.fillRect(x, y, 1 + rnd() * 2, 1 + rnd() * 2); }
  g.strokeStyle = 'rgba(40,44,50,.55)'; g.lineWidth = 3; g.strokeRect(0, 0, 512, 512);   // the slab joints
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(9, 6); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
function wallTex() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 128; const g = c.getContext('2d');
  g.fillStyle = '#5b6b57'; g.fillRect(0, 0, 256, 128);
  for (let x = 0; x < 256; x += 16) { g.fillStyle = 'rgba(0,0,0,.22)'; g.fillRect(x, 0, 3, 128); g.fillStyle = 'rgba(255,255,255,.08)'; g.fillRect(x + 3, 0, 2, 128); }   // corrugated steel ribs
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(10, 1); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function signTex(text) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 256; const g = c.getContext('2d');
  g.fillStyle = '#2b3328'; g.fillRect(0, 0, 1024, 256); g.strokeStyle = '#f2c230'; g.lineWidth = 12; g.strokeRect(10, 10, 1004, 236);
  g.fillStyle = '#f2f0dc'; g.font = '800 112px Arial Black, Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 512, 135);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

/* the big empty military hangar: a concrete apron floor with painted lines, ribbed steel walls, roof trusses, flood lights.
   Everything that is not floor stands OUTSIDE the walkable rectangle (x +-17.5, z +-11.5). */
function buildHall(scene) {
  scene.background = new THREE.Color('#202830'); scene.fog = new THREE.Fog('#26303a', 50, 110);
  scene.add(new THREE.HemisphereLight('#dfe9f5', '#59616a', 2.1));
  const sun = new THREE.DirectionalLight('#fff3dd', 1.9); sun.position.set(10, 30, 14); scene.add(sun);
  const std = (color, o) => new THREE.MeshStandardMaterial({ color, roughness: 0.85, metalness: 0.1, ...(o || {}) });
  const W = 30, D = 34, BZ = -22, H = 15;   // half width, front wall z, back wall z, height
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(2 * W, D - BZ), new THREE.MeshLambertMaterial({ map: floorTex() })); floor.rotation.x = -Math.PI / 2; floor.position.z = (D + BZ) / 2; scene.add(floor);
  const wm = new THREE.MeshLambertMaterial({ map: wallTex() });
  const back = new THREE.Mesh(new THREE.BoxGeometry(2 * W, H, 0.6), wm); back.position.set(0, H / 2, BZ); scene.add(back);
  for (const sx of [-W, W]) { const w = new THREE.Mesh(new THREE.BoxGeometry(0.6, H, D - BZ), wm); w.position.set(sx, H / 2, (D + BZ) / 2); scene.add(w); }
  const fr = new THREE.Mesh(new THREE.BoxGeometry(2 * W, H, 0.6), wm); fr.position.set(0, H / 2, D); scene.add(fr);
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(2 * W, D - BZ), new THREE.MeshLambertMaterial({ color: '#3a4350' })); ceil.rotation.x = Math.PI / 2; ceil.position.set(0, H, (D + BZ) / 2); scene.add(ceil);
  // roof trusses every 7 m + long beams
  const steel = std('#454d57', { metalness: 0.4, roughness: 0.6 });
  for (let z = BZ + 4; z < D; z += 7) { const t = new THREE.Mesh(new THREE.BoxGeometry(2 * W, 0.5, 0.5), steel); t.position.set(0, H - 0.5, z); scene.add(t); const t2 = new THREE.Mesh(new THREE.BoxGeometry(2 * W, 0.3, 0.3), steel); t2.position.set(0, H - 2.2, z); scene.add(t2); }
  for (const x of [-20, -10, 0, 10, 20]) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.4, D - BZ), steel); b.position.set(x, H - 0.7, (D + BZ) / 2); scene.add(b); }
  // the big hangar door in the back wall (dark, with panels and hazard stripes) + the sign above it
  { const door = new THREE.Mesh(new THREE.PlaneGeometry(26, 11), std('#2c333b')); door.position.set(0, 5.5, BZ + 0.35); scene.add(door);
    for (let i = -6; i <= 6; i++) { const r = new THREE.Mesh(new THREE.BoxGeometry(0.18, 11, 0.12), steel); r.position.set(i * 2, 5.5, BZ + 0.4); scene.add(r); }
    const hz = document.createElement('canvas'); hz.width = 512; hz.height = 32; const g = hz.getContext('2d'); g.fillStyle = '#f2c230'; g.fillRect(0, 0, 512, 32); g.fillStyle = '#16191d'; for (let x = -32; x < 544; x += 64) { g.beginPath(); g.moveTo(x, 32); g.lineTo(x + 32, 32); g.lineTo(x + 64, 0); g.lineTo(x + 32, 0); g.fill(); }
    const ht = new THREE.CanvasTexture(hz); ht.wrapS = THREE.RepeatWrapping; ht.repeat.set(2, 1); const hm = new THREE.MeshBasicMaterial({ map: ht });
    for (const y of [0.3, 11.2]) { const s2 = new THREE.Mesh(new THREE.PlaneGeometry(26, 0.5), hm); s2.position.set(0, y, BZ + 0.42); scene.add(s2); }
    const sg = new THREE.Mesh(new THREE.PlaneGeometry(10, 2.5), new THREE.MeshBasicMaterial({ map: signTex('JANG AIR BASE') })); sg.position.set(0, 13, BZ + 0.45); scene.add(sg); }
  // painted floor lines: a safety border just outside the walkable area, a centre taxi line and a big circle
  const paint = (w, d, x, z, col) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({ color: col })); m.rotation.x = -Math.PI / 2; m.position.set(x, 0.02, z); scene.add(m); return m; };
  paint(2 * 18.4, 0.28, 0, 12.2, '#f2c230'); paint(2 * 18.4, 0.28, 0, -12.2, '#f2c230'); paint(0.28, 2 * 12.2, 18.4, 0, '#f2c230'); paint(0.28, 2 * 12.2, -18.4, 0, '#f2c230');
  for (let x = -16; x <= 16; x += 4) paint(2.2, 0.3, x, 0, '#e8e8e0');
  { const ring = new THREE.Mesh(new THREE.RingGeometry(4.6, 4.9, 48), new THREE.MeshBasicMaterial({ color: '#e8e8e0', side: THREE.DoubleSide })); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.02; scene.add(ring); }
  // flood lights hanging from the trusses (emissive panels, no extra lights)
  { const lm = new THREE.MeshBasicMaterial({ color: '#fff6d0' }); for (let x = -24; x <= 24; x += 8) for (const z of [-12, 0, 12, 24]) { const l = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.2, 0.7), lm); l.position.set(x, H - 3, z); scene.add(l); } }
  // props along the back wall and in the corners (OUTSIDE the walkable area): fuel drums, crate stacks, sandbags, cones
  const drum = [std('#8a3b2a'), std('#3d5a3a'), std('#4a5058')], crate = std('#6e6a4a'), sand = std('#a89466');
  for (let i = 0; i < 18; i++) { const x = -26 + i * 1.1 + (i > 8 ? 17 : 0), d = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 1.0, 12), drum[i % 3]); d.position.set(x, 0.5, -20.8 + (i % 2) * 0.1); scene.add(d); }
  for (const [x, z] of [[-24, -16], [24, -16], [-24, 20], [24, 20], [-26, 0], [26, 0]]) { for (let k = 0; k < 3; k++) { const c1 = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.6, 2.2), crate); c1.position.set(x + (k % 2) * 0.2, 0.8 + k * 1.6 * (k === 2 ? 1 : 0), z + k * 2.3 * (k < 2 ? 1 : 0)); scene.add(c1); } }
  for (const sx of [-1, 1]) for (let i = 0; i < 14; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.45, 0.6), sand); b.position.set(sx * 21.5, 0.23 + (i % 2) * 0.45 * 0, -19 + i * 1.3); b.rotation.y = 0.04 * (i % 3); scene.add(b); }
  { const cone = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.7, 10), new THREE.MeshStandardMaterial({ color: '#ff7a1a' })); for (let x = -17; x <= 17; x += 3.4) for (const z of [-13.2, 13.2]) { const c2 = cone.clone(); c2.position.set(x, 0.35, z); scene.add(c2); } }
}

export function startHall(o) {
  closeHall();
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ antialias: false, alpha: false, powerPreference: 'low-power' }); } catch (e) { try { renderer = new THREE.WebGLRenderer({ antialias: false }); } catch (e2) { renderer = null; } }
  if (!renderer) { const cv = document.createElement('canvas'); renderer = { domElement: cv, setPixelRatio() {}, setSize() {}, render() {}, dispose() {}, forceContextLoss() {} }; }   // v752: no second WebGL context (some phones): the hall still opens (dark screen, names, chat, status) so the 10 s wait and the held plane still work
  const ico = (id, fb) => { try { const e = document.getElementById(id), sv = e && e.querySelector('svg'); return sv ? sv.outerHTML : fb; } catch (er) { return fb; } };   /* the icons of the real match buttons */
  const touch = !!o.isTouch, el = document.createElement('div'); el.id = 'prehall';
  el.innerHTML = '<style>#prehall{position:fixed;inset:0;z-index:150;background:#202830;color:#fff;font-family:system-ui,sans-serif;overflow:hidden;user-select:none;-webkit-user-select:none;touch-action:none}'
    + '#prehall canvas{position:absolute;inset:0;width:100%;height:100%}'
    + '#prehall .ph-top{position:absolute;left:0;right:0;top:max(8px,env(safe-area-inset-top));text-align:center;pointer-events:none;text-shadow:0 2px 6px rgba(0,0,0,.7)}'
    + '#prehall .ph-ti{font:800 clamp(15px,2.6vw,24px)/1.1 system-ui,sans-serif;letter-spacing:.06em}'
    + '#prehall .ph-st{display:inline-block;margin-top:6px;padding:5px 14px;border-radius:14px;background:rgba(10,12,16,.78);border:1px solid rgba(255,210,63,.6);color:#ffe9a8;font:800 clamp(12px,1.9vw,16px)/1.2 system-ui,sans-serif}'
    + '#prehall .ph-bar{height:11px;border-radius:7px;background:rgba(0,0,0,.62);border:1px solid rgba(255,210,63,.75);margin:7px auto 0;width:min(360px,56vw);overflow:hidden;box-shadow:0 0 10px rgba(255,190,40,.25)}#prehall .ph-bar i{display:block;height:100%;width:0;border-radius:6px;background:linear-gradient(180deg,#fff0a8 0%,#ffd23f 38%,#e39a00 100%);box-shadow:0 0 12px rgba(255,200,60,.85);transition:width .3s;position:relative;overflow:hidden}#prehall .ph-bar i::after{content:"";position:absolute;top:0;bottom:0;width:40%;left:-40%;background:linear-gradient(90deg,transparent,rgba(255,255,255,.55),transparent);animation:phshine 1.6s linear infinite}@keyframes phshine{to{left:110%}}'
    + '#prehall .ph-nm{position:absolute;transform:translate(-50%,0);font:800 12px/1 system-ui,sans-serif;white-space:nowrap;text-shadow:0 1px 3px #000,0 0 6px #000;pointer-events:none}'
    + '#prehall .ph-nm i{display:inline-block;width:8px;height:8px;border-radius:50%;margin-right:4px;vertical-align:-1px}'
    + '#prehall .ph-r{position:absolute;display:grid;place-items:center;border-radius:50%;border:2px solid rgba(255,255,255,.85);background:rgba(90,90,90,.16);color:#fff;transform:translate(-50%,-50%);touch-action:none;cursor:pointer;padding:0;-webkit-tap-highlight-color:transparent}#prehall .ph-r svg{width:62%;height:62%;pointer-events:none}#prehall .ph-r b{font-size:clamp(14px,5.2vmin,26px);line-height:1;pointer-events:none}#prehall .ph-r.on{background:rgba(255,255,255,.5)}#prehall .ph-r:active{filter:brightness(1.5)}#prehall #ph-ju{left:93.72%;top:52.05%;width:15.38vmin;height:15.38vmin}#prehall #ph-cr{left:82.70%;top:91.28%;width:12.82vmin;height:12.82vmin}#prehall #ph-pr{left:92.42%;top:87.95%;width:12.82vmin;height:12.82vmin}#prehall #ph-pu{left:83.29%;top:67.95%;width:29.23vmin;height:29.23vmin}#prehall #ph-pu svg{width:46%;height:46%}#prehall #ph-sp{left:83.29%;top:43.59%;width:11.28vmin;height:11.28vmin}#prehall #ph-da{left:7.94%;top:59.74%;width:10.26vmin;height:10.26vmin}#prehall #ph-sa{left:21.33%;top:61.28%;width:10.26vmin;height:10.26vmin}#prehall #ph-mic{left:29.50%;top:87.95%;width:12.31vmin;height:12.31vmin}#prehall #ph-ct{left:4.62%;top:8.21%;width:10.26vmin;height:10.26vmin}'
    + '#prehall .ph-b{min-width:74px;padding:12px 14px;border-radius:14px;border:2px solid rgba(255,255,255,.85);background:rgba(20,40,24,.78);color:#fff;font:800 14px/1 system-ui,sans-serif;touch-action:none;cursor:pointer}'
    + '#prehall .ph-b.on{background:rgba(255,210,63,.9);color:#111}#prehall .ph-b:active{transform:scale(.95)}'
    + ''
    + '#prehall .ph-js{position:absolute;left:14.57%;top:81.28%;transform:translate(-50%,-50%);width:32.82vmin;height:32.82vmin;border-radius:50%;background:rgba(110,110,110,.28);border:0;touch-action:none}#prehall .ph-js i{position:absolute;left:50%;top:50%;width:54px;height:54px;margin:-27px 0 0 -27px;border-radius:50%;background:rgba(255,255,255,.6)}'
    + '#prehall .ph-chat{position:absolute;left:calc(max(17px,env(safe-area-inset-left)) + 104px);top:10px;width:min(300px,42vw);pointer-events:none}'
    + '#prehall .ph-log{max-height:78px;overflow:hidden;display:flex;flex-direction:column;justify-content:flex-start;gap:2px;font:600 13px/1.25 system-ui,sans-serif;text-shadow:0 1px 3px #000}#prehall .ph-log div{background:rgba(0,0,0,.45);border-radius:6px;padding:2px 7px;width:fit-content;max-width:100%;word-break:break-word}#prehall .ph-log b{color:#ffd23f}#prehall .ph-log .me b{color:#6bff8a}'
    + '#prehall .ph-in{display:none;gap:6px;margin-top:0;margin-bottom:5px;pointer-events:auto}#prehall .ph-in.on{display:flex}#prehall .ph-in input{flex:1;min-width:0;padding:8px 10px;border-radius:10px;border:2px solid rgba(255,255,255,.8);background:rgba(10,22,12,.78);color:#fff;font:600 14px system-ui,sans-serif;outline:none}#prehall .ph-in button{padding:8px 12px;border-radius:10px;border:2px solid #fff;background:#2f9a3a;color:#fff;font:800 13px system-ui,sans-serif}'
    + '#prehall .ph-help{position:absolute;left:0;right:0;bottom:6px;text-align:center;font:700 11px/1.3 system-ui,sans-serif;text-shadow:0 1px 3px #000;pointer-events:none;opacity:.9;transition:opacity 1.2s}'
    + '</style>'
    + '<div class="ph-top"><div class="ph-st" id="ph-st">LOADING THE MAP...</div><div class="ph-bar"><i id="ph-bar"></i></div></div>'
    + '<div class="ph-help" id="ph-help">' + (touch ? 'Stick = walk (push to the edge = sprint) \u00b7 drag the screen = look \u00b7 nobody can be hurt here' : 'WASD walk \u00b7 Shift sprint \u00b7 Space jump \u00b7 Z crouch \u00b7 X prone \u00b7 drag or Q/E turn the view \u00b7 F punch \u00b7 G dance \u00b7 B sad \u00b7 hold T talk \u00b7 Enter chat') + '</div>'
    + '<button class="ph-r" id="ph-mic" style="display:none"><b>\u{1F3A4}</b></button><button class="ph-r" id="ph-ct"><b>\u{1F4AC}</b></button>'
    + (touch ? '<div class="ph-js" id="ph-js"><i id="ph-jk"></i></div>' : '')
    + '<div class="ph-chat"><div class="ph-in" id="ph-in"><input id="ph-ci" maxlength="120" placeholder="Say something..." autocomplete="off"><button id="ph-cs">SEND</button></div><div class="ph-log" id="ph-log"></div></div>'
    + '<button class="ph-r" id="ph-ju">' + ico('a-jump', '<b>\u2B06</b>') + '</button><button class="ph-r" id="ph-cr">' + ico('a-crouch', '<b>\u{1F9CE}</b>') + '</button><button class="ph-r" id="ph-pr">' + ico('a-prone', '<b>\u{1F6CC}</b>') + '</button><button class="ph-r" id="ph-sp"><b>\u{1F3C3}</b></button><button class="ph-r" id="ph-pu">' + ico('a-punch', '<b>\u{1F44A}</b>') + '</button><button class="ph-r" id="ph-da"><b>\u{1F483}</b></button><button class="ph-r" id="ph-sa"><b>\u{1F622}</b></button>';
  document.body.appendChild(el);
  renderer.setPixelRatio(1);   /* v761: the hangar is drawn at 1x (a laptop at 2x was far too slow) */ el.insertBefore(renderer.domElement, el.firstChild);
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(48, 1, 0.1, 160);
  buildHall(scene);
  try { Promise.all([loadDance(), loadSad(), preloadActors([...HERO_GLB, ...JANG_GLB])]).catch(() => {}); } catch (e) { /* noop */ }

  const me = (o.ppl || []).find((p) => p.id === o.myId) || { id: o.myId, name: 'YOU', char: 0, skin: 0, tm: 0 };
  const ppl = (o.ppl || []).filter((p) => p.id !== undefined);
  const actors = new Map();
  const mk = (p, i) => {
    const sk = p.skin | 0, jsOld = isJangSet(); setJangSet(true); let c; try { c = sk >= 4 && sk <= 10 ? makeSkin(sk, undefined, false) : makeHero((p.char | 0) % 4, undefined, false); } finally { setJangSet(jsOld); }   /* v753: the SAME characters as in the match: the Jang models (the hall opens before the match switches the Jang set on, so skins 0-3 used to be the old city heroes) */ const ang = (i / Math.max(1, ppl.length)) * 6.283 + 0.4, rr = 4 + (i % 2) * 2.2;
    const x = Math.cos(ang) * rr, z = Math.sin(ang) * rr * 0.7 + 1;
    c.group.position.set(x, 0, z); scene.add(c.group);
    /* v754: a simple soldier shown at once while the real model is still loading (a phone can take a long time: nothing used to show) */
    const phG = new THREE.Group(), tcol = TCOL[p.tm & 3], pm = new THREE.MeshLambertMaterial({ color: '#5b6b57' }), tm2 = new THREE.MeshLambertMaterial({ color: tcol }), sm = new THREE.MeshLambertMaterial({ color: '#d9a87c' });
    for (const sx of [-0.13, 0.13]) { const lg = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.85, 0.24), pm); lg.position.set(sx, 0.43, 0); phG.add(lg); }
    { const bd = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.7, 0.3), tm2); bd.position.y = 1.2; phG.add(bd); const hd = new THREE.Mesh(new THREE.SphereGeometry(0.19, 10, 8), sm); hd.position.y = 1.72; phG.add(hd); const hl = new THREE.Mesh(new THREE.SphereGeometry(0.21, 10, 6, 0, 6.3, 0, 1.6), pm); hl.position.y = 1.74; phG.add(hl); for (const sx of [-0.37, 0.37]) { const ar = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.62, 0.16), pm); ar.position.set(sx, 1.2, 0); phG.add(ar); } }
    phG.position.set(x, 0, z); scene.add(phG);
    const lab = document.createElement('div'); lab.className = 'ph-nm'; lab.innerHTML = '<i style="background:' + TCOL[p.tm & 3] + '"></i>' + esc(p.name) + (p.id === o.myId ? ' (YOU)' : ''); el.appendChild(lab);
    const a = { y: 0, vy: 0, cr: false, pr: false, jmp: false, id: p.id, c, ph: phG, lab, x, z, tx: x, tz: z, r: p.id === o.myId ? 3.14 : ang + 3.14, tr: 0, act: 0, dance: null, until: 0, t: 0, punchT: -1, pc: 0, spd: 0 };
    c.group.rotation.y = a.r; actors.set(p.id, a); return a;
  };
  ppl.forEach(mk); if (!actors.has(o.myId)) mk(me, ppl.length);
  const my = actors.get(o.myId);

  // ---------- input
  const keys = new Set(); let joy = { x: 0, z: 0 }, chatOpen = false; const st0 = {};
  const ci = el.querySelector('#ph-ci'), logEl = el.querySelector('#ph-log');
  const typing = () => document.activeElement === ci;
  const actStart = (code) => { my.act = code; my.dance = ACT_NAMES[code]; my.t = 0; my.until = code >= 6 ? SAD_DUR[ACT_NAMES[code]] + 0.6 : 9; };
  const doPunch = () => { if (my.punchT >= 0) return; my.punchT = 0; my.pc = (my.pc + 1) & 255; my.act = 0; my.dance = null; try { A.sfx.swing && A.sfx.swing(false); } catch (e) { /* noop */ } send(true); };
  const doDance = () => { if (my.act >= 1 && my.act <= 5) { my.act = 0; my.dance = null; } else actStart(1 + Math.floor(Math.random() * 5)); send(true); };
  const doJump = () => { if (my.y > 0.02 || my.pr) return; my.vy = 6.2; if (my.act) { my.act = 0; my.dance = null; } send(true); };
  let spHeld = false;
  const setPose = (c, pr) => { my.cr = c; my.pr = pr; const a = el.querySelector('#ph-cr'), b2 = el.querySelector('#ph-pr'); if (a) a.classList.toggle('on', c); if (b2) b2.classList.toggle('on', pr); if (my.act) { my.act = 0; my.dance = null; } send(true); };
  const doCrouch = () => setPose(!my.cr, false), doProne = () => setPose(false, !my.pr);
  const doSad = () => { if (my.act >= 6) { my.act = 0; my.dance = null; } else actStart(6 + Math.floor(Math.random() * 3)); send(true); };
  const sendChat = () => { const x = ci.value.replace(/\s+/g, ' ').trim(); if (x && o.send) o.send({ t: 'lchat', x: x.slice(0, 120) }); ci.value = ''; };
  const kd = (e) => {
    if (typing()) { if (e.code === 'Enter') { sendChat(); ci.blur(); } else if (e.code === 'Escape') ci.blur(); e.stopPropagation(); return; }
    const c = e.code; e.stopImmediatePropagation();
    if (e.repeat) { if (c === 'KeyT') e.preventDefault(); return; }
    if (c === 'Enter') { if (st0.openChat) st0.openChat(); else ci.focus(); e.preventDefault(); return; }
    if (c === 'KeyF') doPunch(); else if (c === 'KeyG') doDance(); else if (c === 'KeyB') doSad(); else if (c === 'Space') doJump(); else if (c === 'KeyZ' || c === 'KeyC') doCrouch(); else if (c === 'KeyX') doProne(); else if (c === 'KeyT') { talk(true); e.preventDefault(); } else keys.add(c);
    if (/^(Arrow|Space|Tab)/.test(c)) e.preventDefault();
  };
  const ku = (e) => { if (typing()) { e.stopPropagation(); return; } e.stopImmediatePropagation(); if (e.code === 'KeyT') talk(false); keys.delete(e.code); };
  window.addEventListener('keydown', kd, true); window.addEventListener('keyup', ku, true);
  const talk = (on) => { try { if (o.talk) o.talk(on); } catch (e) { /* noop */ } const b = el.querySelector('#ph-mic'); if (b) b.classList.toggle('on', !!on); };
  const mic = el.querySelector('#ph-mic'); if (o.canTalk && o.canTalk()) mic.style.display = '';
  { const dn = (e) => { e.preventDefault(); e.stopPropagation(); talk(true); }, up = () => talk(false); mic.addEventListener('touchstart', dn, { passive: false }); mic.addEventListener('mousedown', dn); mic.addEventListener('touchend', up); mic.addEventListener('touchcancel', up); window.addEventListener('mouseup', up); }
  const bind = (id, fn) => { const b = el.querySelector(id); const f = (e) => { e.preventDefault(); e.stopPropagation(); fn(); }; b.addEventListener('touchstart', f, { passive: false }); b.addEventListener('mousedown', f); };
  bind('#ph-pu', doPunch); bind('#ph-da', doDance); bind('#ph-sa', doSad); bind('#ph-ju', doJump); bind('#ph-cr', doCrouch); bind('#ph-pr', doProne);
  { const b = el.querySelector('#ph-sp'), dn = (e) => { e.preventDefault(); e.stopPropagation(); spHeld = true; b.classList.add('on'); }, up = () => { spHeld = false; b.classList.remove('on'); }; b.addEventListener('touchstart', dn, { passive: false }); b.addEventListener('mousedown', dn); b.addEventListener('touchend', up); b.addEventListener('touchcancel', up); window.addEventListener('mouseup', up); }
  { const inp = el.querySelector('#ph-in'), ctb = el.querySelector('#ph-ct'); const open = () => { inp.classList.add('on'); ci.focus(); }; const f = (e) => { e.preventDefault(); e.stopPropagation(); if (inp.classList.contains('on') && document.activeElement !== ci) { inp.classList.remove('on'); } else open(); }; ctb.addEventListener('touchstart', f, { passive: false }); ctb.addEventListener('mousedown', f); st0.openChat = open; ci.addEventListener('blur', () => setTimeout(() => { if (!ci.value) inp.classList.remove('on'); }, 150)); }
  if (o.solo) { const c = el.querySelector('#ph-ct'); if (c) c.style.display = 'none'; }
  setTimeout(() => { const h = el.querySelector('#ph-help'); if (h) h.style.opacity = '0'; }, 12000);
  el.querySelector('#ph-cs').addEventListener('click', () => { sendChat(); });
  ci.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.code === 'Enter') { sendChat(); ci.blur(); } });
  if (touch) {   // the walking circle: drag anywhere inside it
    const js = el.querySelector('#ph-js'), jk = el.querySelector('#ph-jk'); let id = null, cx = 0, cz = 0;
    const mv = (t) => { let dx = t.clientX - cx, dz = t.clientY - cz; const l = Math.hypot(dx, dz), m = 52; if (l > m) { dx = dx / l * m; dz = dz / l * m; } jk.style.transform = 'translate(' + dx + 'px,' + dz + 'px)'; joy = { x: dx / m, z: dz / m }; };
    js.addEventListener('touchstart', (e) => { e.preventDefault(); const t = e.changedTouches[0]; id = t.identifier; const r = js.getBoundingClientRect(); cx = r.left + r.width / 2; cz = r.top + r.height / 2; mv(t); }, { passive: false });
    js.addEventListener('touchmove', (e) => { e.preventDefault(); for (const t of e.changedTouches) if (t.identifier === id) mv(t); }, { passive: false });
    const end = (e) => { for (const t of e.changedTouches) if (t.identifier === id) { id = null; joy = { x: 0, z: 0 }; jk.style.transform = ''; } };
    js.addEventListener('touchend', end); js.addEventListener('touchcancel', end);
  }

  // ---------- network pose (10 Hz while it changes, every 1.5 s otherwise)
  let sentAt = 0, last = '';
  function send(force) {
    if (!o.send) return; const now = performance.now(), s = my.x.toFixed(2) + ',' + my.z.toFixed(2) + ',' + my.r.toFixed(2) + ',' + my.act + ',' + my.pc + ',' + (my.cr ? 1 : 0) + (my.pr ? 1 : 0) + (my.y > 0.05 ? 1 : 0);
    if (!force && (now - sentAt < 100 || (s === last && now - sentAt < 1500))) return; sentAt = now; last = s;
    o.send({ t: 'hp', x: +my.x.toFixed(2), z: +my.z.toFixed(2), r: +my.r.toFixed(2), a: my.act, pc: my.pc, s: (my.cr ? 1 : 0) | (my.pr ? 2 : 0) | (my.y > 0.05 ? 4 : 0) });
  }

  // ---------- frame loop
  const st = { el, renderer, scene, actors, raf: 0, ms: o.ms || 10000, t0: performance.now(), ready: false, rN: 0, nN: ppl.length, msg: '', prog: 0, onResize: null, keys, kd, ku, cam };
  const v = new THREE.Vector3(), camT = new THREE.Vector3(); let prevT = performance.now(), camInit = false;
  let camYaw = Math.PI;   /* v753: the same third-person camera as in the match (62 deg, 3.5 m behind, a little above, over the right shoulder); drag (mouse or finger) or Q / E turns it, W / the stick walks where the camera looks */
  { let pid = null, lx = 0; el.addEventListener('pointerdown', (e) => { if (pid !== null || (e.target.closest && e.target.closest('button,input,.ph-js,.ph-chat'))) return; pid = e.pointerId; lx = e.clientX; }); window.addEventListener('pointermove', (e) => { if (e.pointerId !== pid) return; camYaw -= (e.clientX - lx) * 0.0075; lx = e.clientX; }); const pe = (e) => { if (e.pointerId === pid) pid = null; }; window.addEventListener('pointerup', pe); window.addEventListener('pointercancel', pe); }
  const resize = () => { const w = el.clientWidth || window.innerWidth, h = el.clientHeight || window.innerHeight; renderer.setSize(w, h, false); cam.aspect = w / h; cam.fov = 62; cam.updateProjectionMatrix(); };
  resize(); st.onResize = resize; window.addEventListener('resize', resize); window.addEventListener('orientationchange', resize);
  const stEl = el.querySelector('#ph-st'), barEl = el.querySelector('#ph-bar');
  function frame() {
    st.raf = requestAnimationFrame(frame);
    const now = performance.now(), raw = now - prevT, dt = Math.min(0.06, raw / 1000); prevT = now;
    /* v762: LOW-END PCs: when the hangar itself runs under ~30 fps the picture is drawn smaller (1 -> 0.75 -> 0.55) until it is smooth; freezes of the map build (> 200 ms) are not counted */
    if (raw < 200) { st.fa = (st.fa || 0) + raw; st.fn = (st.fn || 0) + 1; if (st.fn >= 40) { const avg = st.fa / st.fn; st.fa = 0; st.fn = 0; const pr = st.pr || 1; if (avg > 34 && pr > 0.56) { st.pr = pr > 0.8 ? 0.75 : 0.55; renderer.setPixelRatio(st.pr); resize(); } } }
    // my movement: a plain rectangle, no obstacles, no physics
    let mx = joy.x, mz = joy.z; if (keys.has('KeyA') || keys.has('ArrowLeft')) mx -= 1; if (keys.has('KeyD') || keys.has('ArrowRight')) mx += 1; if (keys.has('KeyW') || keys.has('ArrowUp')) mz -= 1; if (keys.has('KeyS') || keys.has('ArrowDown')) mz += 1;
    if (keys.has('KeyQ')) camYaw += 1.9 * dt; if (keys.has('KeyE')) camYaw -= 1.9 * dt;
    { const iy = -mz, ix = mx, hx = Math.sin(camYaw), hz = Math.cos(camYaw); mx = hx * iy - hz * ix; mz = hz * iy + hx * ix; }   // camera-relative
    const ml = Math.hypot(mx, mz); let spd = 0;
    const sprintOn = !my.cr && !my.pr && (keys.has('ShiftLeft') || keys.has('ShiftRight') || spHeld || (touch && Math.hypot(joy.x, joy.z) > 0.97)), sp0 = my.pr ? 1.3 : my.cr ? 2.2 : sprintOn ? 7 : 4.2;
    if (ml > 0.12) { const k = Math.min(1, ml) / ml; mx *= k; mz *= k; spd = sp0 * Math.min(1, ml); my.x = Math.max(-HX, Math.min(HX, my.x + mx * sp0 * dt)); my.z = Math.max(-HZ, Math.min(HZ, my.z + mz * sp0 * dt)); const want = Math.atan2(mx, mz); my.r += Math.atan2(Math.sin(want - my.r), Math.cos(want - my.r)) * Math.min(1, dt * 12); if (my.act) { my.act = 0; my.dance = null; send(true); } }
    my.spd = spd; send(false);
    for (const a of actors.values()) {
      const me2 = a === my;
      if (!me2) { const dx = a.tx - a.x, dz = a.tz - a.z; a.spd = Math.hypot(dx, dz) / Math.max(dt, 0.001) * Math.min(1, dt * 10); a.x += dx * Math.min(1, dt * 10); a.z += dz * Math.min(1, dt * 10); a.r += Math.atan2(Math.sin(a.tr - a.r), Math.cos(a.tr - a.r)) * Math.min(1, dt * 10); if (a.spd < 0.5) a.spd = 0; a.spd = Math.min(a.spd, 4.6); }
      if (a.dance) { a.t += dt; if (me2 && a.t >= a.until) { a.act = 0; a.dance = null; send(true); } }
      let punch = 0; if (a.punchT >= 0) { a.punchT += dt; if (a.punchT >= 0.72) a.punchT = -1; else punch = Math.max(0.001, a.punchT / 0.72); }   /* v763: the same 0..1 punch progress over 0.72 s as the match (the hangar used 0..0.95 over 0.55 s) */
      if (a.y > 0 || a.vy > 0) { a.vy -= 17 * dt; a.y += a.vy * dt; if (a.y <= 0) { a.y = 0; a.vy = 0; } }
      a.c.group.position.set(a.x, a.y, a.z); a.c.group.rotation.y = a.r;
      if (a.ph) { const sh = !a.c.ready; if (a.ph.visible !== sh) a.ph.visible = sh; if (sh) { a.ph.position.set(a.x, 0, a.z); a.ph.rotation.y = a.r; } }
      try { a.c.update(dt, { grounded: !(a.y > 0.03), speed: a.spd, vy: a.vy, crouch: !!a.cr, prone: !!a.pr, dance: a.dance || undefined, punch }); } catch (e) { /* the clip files may still be loading */ }
    }
    // camera: the match camera: 3.5 m behind me, pitched 0.17 rad, over the right shoulder
    { const hx = Math.sin(camYaw), hz = Math.cos(camYaw); const rx = -hz, rz = hx, py = 1.45 - (my.cr ? 0.45 : 0) - (my.pr ? 1.0 : 0) + my.y * 0.85, D = 3.5, pc = 0.17;
      camT.set(my.x + rx * 0.62 - hx * D * Math.cos(pc), py + D * Math.sin(pc), my.z + rz * 0.62 - hz * D * Math.cos(pc)); if (!camInit) { cam.position.copy(camT); camInit = true; } cam.position.lerp(camT, Math.min(1, dt * 30));   /* v763: the camera follows almost instantly (it trailed far behind on slow PCs) */
      cam.lookAt(my.x + rx * 0.62 + hx * 8, py - 0.2, my.z + rz * 0.62 + hz * 8); }
    cam.updateMatrixWorld();
    for (const a of actors.values()) { v.set(a.x, 2.15, a.z).project(cam); const l = a.lab; if (v.z > 1) { l.style.display = 'none'; continue; } l.style.display = ''; l.style.left = ((v.x + 1) / 2 * el.clientWidth) + 'px'; l.style.top = ((1 - v.y) / 2 * el.clientHeight) + 'px'; }
    // status line
    const el2 = (now - st.t0) / 1000, left = Math.max(0, Math.ceil(st.ms / 1000 - el2));
    let txt; if (!st.ready) txt = 'LOADING THE MAP AND THE PLANE... ' + Math.round(st.prog * 100) + '%'; else if (st.rN >= st.nN && left <= 0) txt = 'GET READY: THE PLANE IS COMING!'; else if (st.rN < st.nN) txt = 'YOU ARE READY - WAITING FOR OTHERS TO LOAD (' + st.rN + '/' + st.nN + ')' + (left > 0 ? '  -  ' + left + ' s' : ''); else txt = 'THE PLANE STARTS IN ' + left + ' s';
    if (txt !== st.msg) { st.msg = txt; stEl.textContent = txt; }
    barEl.style.width = Math.round(Math.max(st.ready ? 1 : st.prog, Math.min(1, el2 / (st.ms / 1000))) * 100) + '%';
    renderer.render(scene, cam);
  }
  frame();
  cur = st;
  return {
    close: closeHall,
    actorsReady() { for (const a of actors.values()) if (!a.c.ready && !a.c.failed) return false; return true; },
    setReady(r, n) { st.ready = true; if (r !== undefined) st.rN = r; if (n) st.nN = n; },
    setCount(r, n) { st.rN = r; if (n) st.nN = n; },
    setProg(p) { st.prog = Math.max(st.prog, Math.min(0.97, p)); },
    onPos(m) { const a = actors.get(m.id); if (!a || a === my) return; a.tx = Math.max(-HX, Math.min(HX, +m.x || 0)); a.tz = Math.max(-HZ, Math.min(HZ, +m.z || 0)); a.tr = +m.r || 0; { const sb = m.s | 0; a.cr = !!(sb & 1); a.pr = !!(sb & 2); const j = !!(sb & 4); if (j && !a.jmp && a.y <= 0.02) a.vy = 6.2; a.jmp = j; } const code = (m.a | 0); if (code !== a.act) { a.act = code; a.dance = ACT_NAMES[code] || null; a.t = 0; } if (((m.pc | 0) & 255) !== a.pc) { a.pc = (m.pc | 0) & 255; if (a.punchT < 0) { a.punchT = 0; a.dance = null; try { A.sfx.swing && A.sfx.swing(false); } catch (e) { /* noop */ } } } },
    chat(m) { const row = document.createElement('div'); if (m.id === o.myId) row.className = 'me'; row.innerHTML = '<b>' + esc(m.nm || '') + ':</b> ' + esc(m.x || ''); logEl.appendChild(row); while (logEl.children.length > 6) logEl.removeChild(logEl.firstChild); setTimeout(() => { try { row.remove(); } catch (e) { /* noop */ } }, 14000); },
  };
}

export function closeHall() {
  if (!cur) return; const c = cur; cur = null;
  cancelAnimationFrame(c.raf); window.removeEventListener('keydown', c.kd, true); window.removeEventListener('keyup', c.ku, true); window.removeEventListener('resize', c.onResize); window.removeEventListener('orientationchange', c.onResize);
  try { c.actors.forEach((a) => { c.scene.remove(a.c.group); if (a.c.dispose) a.c.dispose(); }); } catch (e) { /* noop */ }
  try { c.scene.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) { const ms = Array.isArray(o.material) ? o.material : [o.material]; for (const m of ms) { if (m.map) m.map.dispose(); m.dispose(); } } }); } catch (e) { /* noop */ }
  try { c.renderer.dispose(); c.renderer.forceContextLoss(); } catch (e) { /* noop */ }
  c.el.remove();
}
export const hallOpen = () => !!cur;
