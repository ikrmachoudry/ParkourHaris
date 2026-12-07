/* v750 THE PRE-MATCH HALL (Jang team match, 2+ real players).
   Before the plane scene every real player (own team + opponents, never the INTELLIDROID) stands in one big greenhouse / farm hall with grass on the floor.
   They walk, talk (push to talk), chat, punch (a pose and a sound, NO damage: nothing here can be hit) and dance / sad. Meanwhile every phone builds the map and the plane behind it.
   It is a self-contained overlay (own small WebGL scene, like the victory page): there is NO physics world, NO collision with the map, nothing to clip into:
   the walkable area is a plain rectangle (the planters, hay and crates stand OUTSIDE it, along the walls) and players pass through each other.
   The server (server.js startRound) keeps the hall for at least 20 s, waits until every phone answered 'hready', then sends the real 'go' (rel:1) and everybody's plane starts together.
   REMOVE IT: server.js HALL_MIN/startRound wrapper (set room.combat check false) - the client then never sees 'hall' and the old flow runs. */
import * as THREE from 'three';
import { makeHero, makeSkin, loadDance, loadSad, preloadActors, HERO_GLB, JANG_GLB } from './glbactor.js';
import * as A from './audio.js';

const TCOL = ['#ffd23f', '#4aa8ff', '#ff5a5a', '#5ef0a0'];
const DANCES = ['dance0', 'dance1', 'dance2', 'dance3', 'dance4'], SADS = ['sad0', 'sad1', 'sad3'], SAD_DUR = { sad0: 6.27, sad1: 4.8, sad3: 4.17 };
const ACT_NAMES = [null, 'dance0', 'dance1', 'dance2', 'dance3', 'dance4', 'sad0', 'sad1', 'sad3'];   // the 'a' code sent to the others
const HX = 17.5, HZ = 11.5;      // the walkable rectangle (half sizes, metres)
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
let cur = null;

const rnd = (() => { let s = 90210; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; })();

function grassTex() {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
  g.fillStyle = '#4d9a3a'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2600; i++) { const x = rnd() * 256, y = rnd() * 256, l = 3 + rnd() * 6, t = rnd(); g.strokeStyle = t < 0.4 ? '#3f8a2e' : t < 0.75 ? '#5fae48' : '#79c25a'; g.lineWidth = 1 + rnd(); g.beginPath(); g.moveTo(x, y); g.lineTo(x + (rnd() - 0.5) * 3, y - l); g.stroke(); }
  for (let i = 0; i < 40; i++) { g.fillStyle = ['#f4e04d', '#ffffff', '#ff8aa8'][i % 3]; g.beginPath(); g.arc(rnd() * 256, rnd() * 256, 1.2, 0, 6.3); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(12, 9); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
function signTex(text) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 256; const g = c.getContext('2d');
  g.fillStyle = '#6b4a2b'; g.fillRect(0, 0, 1024, 256); g.strokeStyle = '#3c2814'; g.lineWidth = 14; g.strokeRect(10, 10, 1004, 236);
  g.fillStyle = '#f6e7b8'; g.font = '800 120px Arial Black, Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 512, 135);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

function buildHall(scene) {
  scene.background = new THREE.Color('#bfe4ff'); scene.fog = new THREE.Fog('#cfe9ff', 45, 95);
  scene.add(new THREE.HemisphereLight('#ffffff', '#9fd08a', 2.3));
  const sun = new THREE.DirectionalLight('#fff6dd', 2.2); sun.position.set(14, 26, 10); scene.add(sun);
  const std = (color, o) => new THREE.MeshStandardMaterial({ color, roughness: 0.85, metalness: 0, ...(o || {}) });
  // grass floor (the whole hall) + a worn dirt path down the middle
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(46, 32), new THREE.MeshLambertMaterial({ map: grassTex() })); floor.rotation.x = -Math.PI / 2; scene.add(floor);
  const path = new THREE.Mesh(new THREE.PlaneGeometry(40, 3.2), std('#9b7b52')); path.rotation.x = -Math.PI / 2; path.position.y = 0.012; scene.add(path);
  const outer = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), std('#5da04a')); outer.rotation.x = -Math.PI / 2; outer.position.y = -0.05; scene.add(outer);
  // greenhouse frame: steel arches every 4 m, a ridge beam, glass roof + glass walls (see-through), low brick base
  const steel = new THREE.MeshLambertMaterial({ color: '#eef2f5', emissive: '#6d747a' }), glass = new THREE.MeshStandardMaterial({ color: '#cfeaff', transparent: true, opacity: 0.16, roughness: 0.1, side: THREE.DoubleSide, depthWrite: false });
  const R = 15, H = 8.5;
  for (const x of [-20, 20]) {
    const arch = new THREE.Mesh(new THREE.TorusGeometry(R, 0.1, 6, 28, Math.PI), steel); arch.rotation.y = Math.PI / 2; arch.scale.set(1, H / R, 1); arch.position.x = x; scene.add(arch);
  }
  const ridge = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 40.4, 8), steel); ridge.rotation.z = Math.PI / 2; ridge.position.set(0, H, 0); scene.add(ridge);
  for (const a of [-1.1, -0.55, 0.55, 1.1]) { const pur = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 40.2, 6), steel); pur.rotation.z = Math.PI / 2; pur.position.set(0, H * Math.cos(a * 0.9), R * Math.sin(a * 0.9)); scene.add(pur); }
  { const roof = new THREE.Mesh(new THREE.CylinderGeometry(R, R, 40, 28, 1, true, Math.PI, Math.PI), glass); roof.rotation.z = Math.PI / 2; roof.rotation.y = Math.PI / 2; roof.scale.set(1, 1, H / R); roof.rotation.order = 'YXZ'; scene.add(roof); }
  for (const sx of [-20, 20]) { const w = new THREE.Mesh(new THREE.PlaneGeometry(30, 8.6), glass); w.position.set(sx, 4.3, 0); w.rotation.y = Math.PI / 2; scene.add(w); }
  for (const sz of [-15, 15]) { const base = new THREE.Mesh(new THREE.BoxGeometry(40, 0.9, 0.4), std('#a8543a')); base.position.set(0, 0.45, sz); scene.add(base); }
  for (const sx of [-20, 20]) { const base = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.9, 30), std('#a8543a')); base.position.set(sx, 0.45, 0); scene.add(base); }
  // the sign on the far end + hanging lights
  { const sg = new THREE.Mesh(new THREE.PlaneGeometry(9, 2.25), new THREE.MeshBasicMaterial({ map: signTex('JANG FARM HALL') })); sg.position.set(0, 5.2, -14.7); scene.add(sg); }
  { const bulb = new THREE.MeshBasicMaterial({ color: '#fff2b0' }); const bg = new THREE.SphereGeometry(0.14, 8, 6); for (let x = -18; x <= 18; x += 2) for (const z of [-7, 7]) { const b = new THREE.Mesh(bg, bulb); b.position.set(x, 5.6 + 0.35 * Math.cos((x % 4) ? 0 : 3.1), z); scene.add(b); } }
  // planter beds with crops along both long walls (OUTSIDE the walkable rectangle: z 12.4 .. 14.4)
  const bed = std('#6b4a2b'), soil = std('#3b2a1a'), leaf = std('#2f9a3a'), leaf2 = std('#4ab84a'), fruit = std('#e53b2b');
  const crops = new THREE.InstancedMesh(new THREE.ConeGeometry(0.28, 0.8, 6), leaf, 260), crops2 = new THREE.InstancedMesh(new THREE.SphereGeometry(0.25, 7, 6), leaf2, 260), tom = new THREE.InstancedMesh(new THREE.SphereGeometry(0.1, 6, 5), fruit, 120);
  const m4 = new THREE.Matrix4(); let ci = 0, ti = 0;
  for (const sz of [-1, 1]) for (let x = -18; x <= 18; x += 9) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(7.6, 0.6, 1.9), bed); b.position.set(x, 0.3, sz * 13.4); scene.add(b);
    const s = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.08, 1.6), soil); s.position.set(x, 0.62, sz * 13.4); scene.add(s);
    for (let i = 0; i < 12 && ci < 260; i++) for (const dz of [-0.45, 0.45]) { if (ci >= 260) break; const px = x - 3.3 + i * 0.6, pz = sz * 13.4 + dz; m4.makeTranslation(px, 1.0, pz); crops.setMatrixAt(ci, m4); m4.makeTranslation(px, 0.85, pz + 0.05); crops2.setMatrixAt(ci, m4); ci++; if (ti < 120 && i % 2 === 0) { m4.makeTranslation(px + 0.12, 0.92, pz + 0.18); tom.setMatrixAt(ti++, m4); } }
  }
  crops.count = ci; crops2.count = ci; tom.count = ti; scene.add(crops, crops2, tom);
  // hay bales, crates, barrels at the two short ends and in the corners (also outside the walkable rectangle)
  const hay = std('#d9b24a'), band = std('#8a6a22'), wood = std('#b07a3e'), barrel = std('#2f6fb0');
  const bale = (x, z, ry) => { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 1.3, 14), hay); b.rotation.z = Math.PI / 2; b.rotation.y = ry; b.position.set(x, 0.75, z); scene.add(b); const r1 = new THREE.Mesh(new THREE.TorusGeometry(0.76, 0.03, 4, 14), new THREE.MeshStandardMaterial({ color: '#8a6a22' })); r1.rotation.y = Math.PI / 2 + ry; r1.position.copy(b.position); scene.add(r1); };
  for (const [x, z] of [[-19.1, -9], [-19.1, -6.8], [-19.1, 6.8], [-19.1, 9], [19.1, -9], [19.1, 9], [19.1, -6.8], [19.1, 6.8]]) bale(x, z, Math.PI / 2);
  { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 1.3, 14), hay); b.rotation.z = Math.PI / 2; b.rotation.y = Math.PI / 2; b.position.set(-19.1, 2.1, -8); scene.add(b); }
  for (const [x, z] of [[-19, -1.6], [-19, 1.6], [19, -1.6], [19, 1.6]]) { const c = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.1, 1.4), wood); c.position.set(x, 0.55, z); scene.add(c); const l = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.12, 1.5), std('#8a5a2a')); l.position.set(x, 1.15, z); scene.add(l); }
  for (const [x, z] of [[-19.2, 11.8], [19.2, -11.8], [-19.2, -11.8], [19.2, 11.8]]) { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.45, 1.1, 14), barrel); b.position.set(x, 0.55, z); scene.add(b); }
  // a wooden fence row near each end of the walkable area (decoration at the border, not inside it)
  const fenceM = std('#a8793e');
  for (const sz of [-1, 1]) for (let x = -17; x <= 17; x += 1.7) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.0, 0.12), fenceM); p.position.set(x, 0.5, sz * 12.3); scene.add(p); }
  for (const sz of [-1, 1]) for (const y of [0.35, 0.75]) { const r = new THREE.Mesh(new THREE.BoxGeometry(35.2, 0.08, 0.06), fenceM); r.position.set(0, y, sz * 12.3); scene.add(r); }
  // a few flowering shrubs in pots near the walkway ends
  for (const [x, z] of [[-16.5, -12], [16.5, -12], [-16.5, 12], [16.5, 12]]) { const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.35, 0.6, 10), std('#b5532f')); pot.position.set(x, 0.3, z * 0.97); scene.add(pot); const bush = new THREE.Mesh(new THREE.SphereGeometry(0.75, 10, 8), leaf2); bush.position.set(x, 1.1, z * 0.97); scene.add(bush); }
}

export function startHall(o) {
  closeHall();
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ antialias: false, alpha: false, powerPreference: 'low-power' }); } catch (e) { return null; }
  const touch = !!o.isTouch, el = document.createElement('div'); el.id = 'prehall';
  el.innerHTML = '<style>#prehall{position:fixed;inset:0;z-index:150;background:#bfe4ff;color:#fff;font-family:system-ui,sans-serif;overflow:hidden;user-select:none;-webkit-user-select:none;touch-action:none}'
    + '#prehall canvas{position:absolute;inset:0;width:100%;height:100%}'
    + '#prehall .ph-top{position:absolute;left:0;right:0;top:max(8px,env(safe-area-inset-top));text-align:center;pointer-events:none;text-shadow:0 2px 6px rgba(0,0,0,.7)}'
    + '#prehall .ph-ti{font:800 clamp(15px,2.6vw,24px)/1.1 system-ui,sans-serif;letter-spacing:.06em}'
    + '#prehall .ph-st{display:inline-block;margin-top:6px;padding:5px 14px;border-radius:14px;background:rgba(10,22,12,.72);font:800 clamp(12px,1.9vw,16px)/1.2 system-ui,sans-serif}'
    + '#prehall .ph-bar{height:5px;border-radius:3px;background:rgba(255,255,255,.25);margin:6px auto 0;width:min(320px,60vw);overflow:hidden}#prehall .ph-bar i{display:block;height:100%;width:0;background:#6bff8a;transition:width .3s}'
    + '#prehall .ph-nm{position:absolute;transform:translate(-50%,0);font:800 12px/1 system-ui,sans-serif;white-space:nowrap;text-shadow:0 1px 3px #000,0 0 6px #000;pointer-events:none}'
    + '#prehall .ph-nm i{display:inline-block;width:8px;height:8px;border-radius:50%;margin-right:4px;vertical-align:-1px}'
    + '#prehall .ph-btns{position:absolute;right:max(14px,env(safe-area-inset-right));bottom:max(16px,env(safe-area-inset-bottom));display:flex;flex-direction:column;gap:10px;align-items:flex-end}'
    + '#prehall .ph-b{min-width:74px;padding:12px 14px;border-radius:14px;border:2px solid rgba(255,255,255,.85);background:rgba(20,40,24,.78);color:#fff;font:800 14px/1 system-ui,sans-serif;touch-action:none;cursor:pointer}'
    + '#prehall .ph-b.on{background:rgba(255,210,63,.9);color:#111}#prehall .ph-b:active{transform:scale(.95)}'
    + '#prehall .ph-mic{position:absolute;left:max(14px,env(safe-area-inset-left));top:calc(max(8px,env(safe-area-inset-top)) + 8px)}'
    + '#prehall .ph-js{position:absolute;left:max(18px,env(safe-area-inset-left));bottom:max(18px,env(safe-area-inset-bottom));width:128px;height:128px;border-radius:50%;background:rgba(255,255,255,.18);border:2px solid rgba(255,255,255,.55);touch-action:none}#prehall .ph-js i{position:absolute;left:50%;top:50%;width:54px;height:54px;margin:-27px 0 0 -27px;border-radius:50%;background:rgba(255,255,255,.6)}'
    + '#prehall .ph-chat{position:absolute;left:max(14px,env(safe-area-inset-left));bottom:calc(max(18px,env(safe-area-inset-bottom)) + ' + (touch ? '146px' : '8px') + ');width:min(340px,56vw);pointer-events:none}'
    + '#prehall .ph-log{max-height:96px;overflow:hidden;display:flex;flex-direction:column;justify-content:flex-end;gap:2px;font:600 13px/1.25 system-ui,sans-serif;text-shadow:0 1px 3px #000}#prehall .ph-log div{background:rgba(0,0,0,.45);border-radius:6px;padding:2px 7px;width:fit-content;max-width:100%;word-break:break-word}#prehall .ph-log b{color:#ffd23f}#prehall .ph-log .me b{color:#6bff8a}'
    + '#prehall .ph-in{display:flex;gap:6px;margin-top:6px;pointer-events:auto}#prehall .ph-in input{flex:1;min-width:0;padding:8px 10px;border-radius:10px;border:2px solid rgba(255,255,255,.8);background:rgba(10,22,12,.78);color:#fff;font:600 14px system-ui,sans-serif;outline:none}#prehall .ph-in button{padding:8px 12px;border-radius:10px;border:2px solid #fff;background:#2f9a3a;color:#fff;font:800 13px system-ui,sans-serif}'
    + '#prehall .ph-help{position:absolute;left:0;right:0;top:calc(max(8px,env(safe-area-inset-top)) + 74px);text-align:center;font:700 12px/1.3 system-ui,sans-serif;text-shadow:0 1px 3px #000;pointer-events:none;opacity:.95}'
    + '</style>'
    + '<div class="ph-top"><div class="ph-st" id="ph-st">LOADING THE MAP...</div><div class="ph-bar"><i id="ph-bar"></i></div></div>'
    + '<div class="ph-help">' + (touch ? 'Drag the circle to walk. Say hi: nobody can be hurt here.' : 'WASD / arrows walk · F punch (no damage) · G dance · B sad · hold T to talk · Enter to chat') + '</div>'
    + '<button class="ph-b ph-mic" id="ph-mic" style="display:none">\u{1F3A4} TALK</button>'
    + (touch ? '<div class="ph-js" id="ph-js"><i id="ph-jk"></i></div>' : '')
    + '<div class="ph-chat"><div class="ph-log" id="ph-log"></div><div class="ph-in"><input id="ph-ci" maxlength="120" placeholder="Say something..." autocomplete="off"><button id="ph-cs">SEND</button></div></div>'
    + '<div class="ph-btns"><button class="ph-b" id="ph-pu">\u{1F44A} PUNCH</button><button class="ph-b" id="ph-da">\u{1F483} DANCE</button><button class="ph-b" id="ph-sa">\u{1F622} SAD</button></div>';
  document.body.appendChild(el);
  renderer.setPixelRatio(Math.min(touch ? 1.5 : 2, window.devicePixelRatio || 1)); el.insertBefore(renderer.domElement, el.firstChild);
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(48, 1, 0.1, 160);
  buildHall(scene);
  try { Promise.all([loadDance(), loadSad(), preloadActors([...HERO_GLB, ...JANG_GLB])]).catch(() => {}); } catch (e) { /* noop */ }

  const me = (o.ppl || []).find((p) => p.id === o.myId) || { id: o.myId, name: 'YOU', char: 0, skin: 0, tm: 0 };
  const ppl = (o.ppl || []).filter((p) => p.id !== undefined);
  const actors = new Map();
  const mk = (p, i) => {
    const sk = p.skin | 0, c = sk >= 4 ? makeSkin(sk) : makeHero(p.char | 0), ang = (i / Math.max(1, ppl.length)) * 6.283 + 0.4, rr = 4 + (i % 2) * 2.2;
    const x = Math.cos(ang) * rr, z = Math.sin(ang) * rr * 0.7 + 1;
    c.group.position.set(x, 0, z); scene.add(c.group);
    const lab = document.createElement('div'); lab.className = 'ph-nm'; lab.innerHTML = '<i style="background:' + TCOL[p.tm & 3] + '"></i>' + esc(p.name) + (p.id === o.myId ? ' (YOU)' : ''); el.appendChild(lab);
    const a = { id: p.id, c, lab, x, z, tx: x, tz: z, r: p.id === o.myId ? 3.14 : ang + 3.14, tr: 0, act: 0, dance: null, until: 0, t: 0, punchT: -1, pc: 0, spd: 0 };
    c.group.rotation.y = a.r; actors.set(p.id, a); return a;
  };
  ppl.forEach(mk); if (!actors.has(o.myId)) mk(me, ppl.length);
  const my = actors.get(o.myId);

  // ---------- input
  const keys = new Set(); let joy = { x: 0, z: 0 }, chatOpen = false;
  const ci = el.querySelector('#ph-ci'), logEl = el.querySelector('#ph-log');
  const typing = () => document.activeElement === ci;
  const actStart = (code) => { my.act = code; my.dance = ACT_NAMES[code]; my.t = 0; my.until = code >= 6 ? SAD_DUR[ACT_NAMES[code]] + 0.6 : 9; };
  const doPunch = () => { if (my.punchT >= 0) return; my.punchT = 0; my.pc = (my.pc + 1) & 255; my.act = 0; my.dance = null; try { A.sfx.swing && A.sfx.swing(false); } catch (e) { /* noop */ } send(true); };
  const doDance = () => { if (my.act >= 1 && my.act <= 5) { my.act = 0; my.dance = null; } else actStart(1 + Math.floor(Math.random() * 5)); send(true); };
  const doSad = () => { if (my.act >= 6) { my.act = 0; my.dance = null; } else actStart(6 + Math.floor(Math.random() * 3)); send(true); };
  const sendChat = () => { const x = ci.value.replace(/\s+/g, ' ').trim(); if (x && o.send) o.send({ t: 'lchat', x: x.slice(0, 120) }); ci.value = ''; };
  const kd = (e) => {
    if (typing()) { if (e.code === 'Enter') { sendChat(); ci.blur(); } else if (e.code === 'Escape') ci.blur(); e.stopPropagation(); return; }
    const c = e.code; e.stopImmediatePropagation();
    if (e.repeat) { if (c === 'KeyT') e.preventDefault(); return; }
    if (c === 'Enter') { ci.focus(); e.preventDefault(); return; }
    if (c === 'KeyF') doPunch(); else if (c === 'KeyG') doDance(); else if (c === 'KeyB') doSad(); else if (c === 'KeyT') { talk(true); e.preventDefault(); } else keys.add(c);
    if (/^(Arrow|Space|Tab)/.test(c)) e.preventDefault();
  };
  const ku = (e) => { if (typing()) { e.stopPropagation(); return; } e.stopImmediatePropagation(); if (e.code === 'KeyT') talk(false); keys.delete(e.code); };
  window.addEventListener('keydown', kd, true); window.addEventListener('keyup', ku, true);
  const talk = (on) => { try { if (o.talk) o.talk(on); } catch (e) { /* noop */ } const b = el.querySelector('#ph-mic'); if (b) b.classList.toggle('on', !!on); };
  const mic = el.querySelector('#ph-mic'); if (o.canTalk && o.canTalk()) mic.style.display = '';
  { const dn = (e) => { e.preventDefault(); e.stopPropagation(); talk(true); }, up = () => talk(false); mic.addEventListener('touchstart', dn, { passive: false }); mic.addEventListener('mousedown', dn); mic.addEventListener('touchend', up); mic.addEventListener('touchcancel', up); window.addEventListener('mouseup', up); }
  const bind = (id, fn) => { const b = el.querySelector(id); const f = (e) => { e.preventDefault(); e.stopPropagation(); fn(); }; b.addEventListener('touchstart', f, { passive: false }); b.addEventListener('mousedown', f); };
  bind('#ph-pu', doPunch); bind('#ph-da', doDance); bind('#ph-sa', doSad);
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
    if (!o.send) return; const now = performance.now(), s = my.x.toFixed(2) + ',' + my.z.toFixed(2) + ',' + my.r.toFixed(2) + ',' + my.act + ',' + my.pc;
    if (!force && (now - sentAt < 100 || (s === last && now - sentAt < 1500))) return; sentAt = now; last = s;
    o.send({ t: 'hp', x: +my.x.toFixed(2), z: +my.z.toFixed(2), r: +my.r.toFixed(2), a: my.act, pc: my.pc });
  }

  // ---------- frame loop
  const st = { el, renderer, scene, actors, raf: 0, ms: o.ms || 20000, t0: performance.now(), ready: false, rN: 0, nN: ppl.length, msg: '', prog: 0, onResize: null, keys, kd, ku, cam };
  const v = new THREE.Vector3(), camT = new THREE.Vector3(); let prevT = performance.now(), camInit = false;
  const resize = () => { const w = el.clientWidth || window.innerWidth, h = el.clientHeight || window.innerHeight; renderer.setSize(w, h, false); cam.aspect = w / h; cam.fov = w / h < 1 ? 62 : 48; cam.updateProjectionMatrix(); };
  resize(); st.onResize = resize; window.addEventListener('resize', resize); window.addEventListener('orientationchange', resize);
  const stEl = el.querySelector('#ph-st'), barEl = el.querySelector('#ph-bar');
  function frame() {
    st.raf = requestAnimationFrame(frame);
    const now = performance.now(), dt = Math.min(0.06, (now - prevT) / 1000); prevT = now;
    // my movement: a plain rectangle, no obstacles, no physics
    let mx = joy.x, mz = joy.z; if (keys.has('KeyA') || keys.has('ArrowLeft')) mx -= 1; if (keys.has('KeyD') || keys.has('ArrowRight')) mx += 1; if (keys.has('KeyW') || keys.has('ArrowUp')) mz -= 1; if (keys.has('KeyS') || keys.has('ArrowDown')) mz += 1;
    const ml = Math.hypot(mx, mz); let spd = 0;
    if (ml > 0.12) { const k = Math.min(1, ml) / ml; mx *= k; mz *= k; spd = 4.2 * Math.min(1, ml); my.x = Math.max(-HX, Math.min(HX, my.x + mx * 4.2 * dt)); my.z = Math.max(-HZ, Math.min(HZ, my.z + mz * 4.2 * dt)); const want = Math.atan2(mx, mz); my.r += Math.atan2(Math.sin(want - my.r), Math.cos(want - my.r)) * Math.min(1, dt * 12); if (my.act) { my.act = 0; my.dance = null; send(true); } }
    my.spd = spd; send(false);
    for (const a of actors.values()) {
      const me2 = a === my;
      if (!me2) { const dx = a.tx - a.x, dz = a.tz - a.z; a.spd = Math.hypot(dx, dz) / Math.max(dt, 0.001) * Math.min(1, dt * 10); a.x += dx * Math.min(1, dt * 10); a.z += dz * Math.min(1, dt * 10); a.r += Math.atan2(Math.sin(a.tr - a.r), Math.cos(a.tr - a.r)) * Math.min(1, dt * 10); if (a.spd < 0.5) a.spd = 0; a.spd = Math.min(a.spd, 4.6); }
      if (a.dance) { a.t += dt; if (me2 && a.t >= a.until) { a.act = 0; a.dance = null; send(true); } }
      let punch = 0; if (a.punchT >= 0) { a.punchT += dt; if (a.punchT >= 0.55) a.punchT = -1; else punch = a.punchT / 0.55 * 0.95 + 0.001; }
      a.c.group.position.set(a.x, 0, a.z); a.c.group.rotation.y = a.r;
      try { a.c.update(dt, { grounded: true, speed: a.spd, vy: 0, dance: a.dance || undefined, punch }); } catch (e) { /* the clip files may still be loading */ }
    }
    // camera: behind and above me, fixed direction (north up), smooth
    camT.set(my.x * 0.85, 9.4, my.z * 0.85 + 14); if (!camInit) { cam.position.copy(camT); camInit = true; } cam.position.lerp(camT, Math.min(1, dt * 4)); cam.lookAt(my.x * 0.85, 1.0, my.z * 0.85 - 0.5);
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
    setReady(r, n) { st.ready = true; if (r !== undefined) st.rN = r; if (n) st.nN = n; },
    setCount(r, n) { st.rN = r; if (n) st.nN = n; },
    setProg(p) { st.prog = Math.max(st.prog, Math.min(0.97, p)); },
    onPos(m) { const a = actors.get(m.id); if (!a || a === my) return; a.tx = Math.max(-HX, Math.min(HX, +m.x || 0)); a.tz = Math.max(-HZ, Math.min(HZ, +m.z || 0)); a.tr = +m.r || 0; const code = (m.a | 0); if (code !== a.act) { a.act = code; a.dance = ACT_NAMES[code] || null; a.t = 0; } if (((m.pc | 0) & 255) !== a.pc) { a.pc = (m.pc | 0) & 255; if (a.punchT < 0) { a.punchT = 0; a.dance = null; try { A.sfx.swing && A.sfx.swing(false); } catch (e) { /* noop */ } } } },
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
